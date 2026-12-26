const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const db = require('../db');
const {
  auth,
  optionalAuth,
  role,
  parse,
  idOf,
} = require('../middleware');
const { completeExpiredProjects } = require('../projectExpiry');
const { sendMail } = require('../mailer');

const projectFeedbackLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages. Try again later.' },
});

const projectFeedbackSchema = z.object({
  message: z.string().trim().min(10).max(3000),
});

const projectReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  review: z.string().trim().min(10).max(2000),
});

const projectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Title needs at least 5 characters')
    .max(120),
  description: z
    .string()
    .trim()
    .min(
      20,
      'Describe the project in at least 20 characters',
    )
    .max(3000),
  skills: z.string().trim().max(200).default(''),
  budget: z.coerce.number().int().min(0).max(1_000_000),
  duration_days: z.coerce
    .number()
    .int()
    .min(1, 'Minimum 1 day')
    .max(90, 'Short-term projects run up to 90 days'),
  location: z.string().trim().min(2).max(100),
  remote: z.boolean().default(false),
});

// Public: browse open projects.
// Every value is a bound parameter. LIKE wildcards are escaped.
router.get('/', async (req, res) => {
  await completeExpiredProjects();
  const schema = z.object({
    q: z.string().trim().max(60).default(''),
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(1),
    status: z
      .enum(['open', 'closed', 'in_progress', 'completed'])
      .default('open'),
    remote: z.literal('1').optional(),
  });
  const query = parse(schema, req.query);
  const like =
    '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%';
  const limit = 10;
  const offset = (query.page - 1) * limit;
  // This fragment is a fixed literal chosen by a validated value.
  const remoteFilter = query.remote
    ? 'AND p.remote = 1'
    : '';
  const filter = `p.status = ?
       AND (p.title LIKE ? OR p.skills LIKE ? OR p.location LIKE ?)
       ${remoteFilter}`;
  const [countRows] = await db.query(
    `SELECT COUNT(*) AS total
     FROM projects p
     JOIN users u ON u.id = p.business_id
     WHERE ${filter}`,
    [query.status, like, like, like],
  );
  const [rows] = await db.query(
    `SELECT p.id, p.title, p.description, p.skills, p.budget,
            p.duration_days, p.location, p.remote, p.created_at,
            p.deadline_at,
            u.organization
     FROM projects p
     JOIN users u ON u.id = p.business_id
     WHERE ${filter}
     ORDER BY p.created_at DESC
     LIMIT ? OFFSET ?`,
    [query.status, like, like, like, limit, offset],
  );
  res.json({ projects: rows, total: Number(countRows[0].total) });
});

// Business: my projects with applicant counts
router.get(
  '/mine',
  auth,
  role('business'),
  async (req, res) => {
    await completeExpiredProjects();
    const [rows] = await db.execute(
      `SELECT p.*,
            (SELECT COUNT(*) FROM applications a
             WHERE a.project_id = p.id) AS applicants
     FROM projects p
     WHERE p.business_id = ?
     ORDER BY p.created_at DESC`,
      [req.user.id],
    );
    res.json({ projects: rows });
  },
);

router.get('/:id', async (req, res) => {
  await completeExpiredProjects();
  const [rows] = await db.execute(
    `SELECT p.id, p.title, p.description, p.skills, p.budget,
            p.duration_days, p.location, p.remote, p.status,
            p.created_at, p.deadline_at, u.organization
     FROM projects p
     JOIN users u ON u.id = p.business_id
     WHERE p.id = ?`,
    [idOf(req.params.id)],
  );
  if (!rows[0]) {
    return res
      .status(404)
      .json({ error: 'Project not found' });
  }
  res.json({ project: rows[0] });
});

router.get('/:id/reviews', optionalAuth, async (req, res) => {
  const projectId = idOf(req.params.id);
  await completeExpiredProjects();
  const [projects] = await db.execute(
    'SELECT id, status FROM projects WHERE id = ?',
    [projectId],
  );
  if (!projects[0]) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const [reviews] = await db.execute(
    `SELECT r.rating, r.review, r.created_at, u.name
     FROM project_reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.project_id = ?
     ORDER BY r.created_at DESC`,
    [projectId],
  );
  const [summary] = await db.execute(
    `SELECT AVG(rating) AS average_rating, COUNT(*) AS review_count
     FROM project_reviews
     WHERE project_id = ?`,
    [projectId],
  );
  let myReview = null;
  let hasApplied = false;
  if (req.user?.role === 'student') {
    const [mine] = await db.execute(
      `SELECT rating, review
       FROM project_reviews
       WHERE project_id = ? AND user_id = ?`,
      [projectId, req.user.id],
    );
    myReview = mine[0] || null;
    const [applications] = await db.execute(
      `SELECT 1 FROM applications
       WHERE project_id = ? AND student_id = ? AND status = 'accepted'`,
      [projectId, req.user.id],
    );
    hasApplied = applications.length > 0;
  }
  res.json({
    reviews,
    averageRating: summary[0].average_rating
      ? Number(summary[0].average_rating)
      : null,
    reviewCount: Number(summary[0].review_count),
    myReview,
    canReview:
      projects[0].status === 'completed' && hasApplied,
  });
});

router.get(
  '/:id/feedback',
  auth,
  role('business'),
  async (req, res) => {
    const projectId = idOf(req.params.id);
    const [owned] = await db.execute(
      'SELECT id FROM projects WHERE id = ? AND business_id = ?',
      [projectId, req.user.id],
    );
    if (!owned[0]) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const [feedback] = await db.execute(
      `SELECT f.message, f.created_at, u.name AS student_name, u.email
       FROM project_feedback f
       JOIN users u ON u.id = f.user_id
       WHERE f.project_id = ?
       ORDER BY f.created_at DESC`,
      [projectId],
    );
    const [reviews] = await db.execute(
      `SELECT r.rating, r.review, r.created_at, u.name AS student_name
       FROM project_reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.project_id = ?
       ORDER BY r.created_at DESC`,
      [projectId],
    );
    res.json({ feedback, reviews });
  },
);

router.post(
  '/:id/feedback',
  projectFeedbackLimiter,
  auth,
  role('student'),
  async (req, res) => {
    const projectId = idOf(req.params.id);
    const { message } = parse(projectFeedbackSchema, req.body);
    await completeExpiredProjects();
    const [projects] = await db.execute(
      `SELECT p.title, u.email AS business_email
       FROM projects p
       JOIN users u ON u.id = p.business_id
       JOIN applications a ON a.project_id = p.id
       WHERE p.id = ? AND a.student_id = ?
         AND a.status = 'accepted' AND p.status = 'completed'`,
      [projectId, req.user.id],
    );
    if (!projects[0]) {
      return res.status(403).json({
        error: 'Only accepted students can send feedback after project completion.',
      });
    }

    await db.execute(
      `INSERT INTO project_feedback (project_id, user_id, message)
       VALUES (?, ?, ?)`,
      [projectId, req.user.id, message],
    );

    try {
      await sendMail({
        to: projects[0].business_email,
        replyTo: req.user.email,
        subject: `[SkillBridge project feedback] ${projects[0].title.replace(/[\r\n]+/g, ' ')}`,
        text: [
          `Project: ${projects[0].title} (ID ${projectId})`,
          `From: ${req.user.name} (${req.user.email})`,
          '',
          message,
        ].join('\n'),
      });
    } catch (error) {
      console.error('Could not send project feedback to the business:', error.message);
      return res.status(502).json({
        error: 'Your feedback was saved, but it could not be emailed to the business. Please try again later.',
      });
    }

    res.status(201).json({ ok: true });
  },
);

router.put(
  '/:id/reviews',
  auth,
  role('student'),
  async (req, res) => {
    const projectId = idOf(req.params.id);
    const data = parse(projectReviewSchema, req.body);
    await completeExpiredProjects();

    const [eligible] = await db.execute(
      `SELECT p.status
       FROM projects p
       JOIN applications a ON a.project_id = p.id
       WHERE p.id = ? AND a.student_id = ? AND a.status = 'accepted'`,
      [projectId, req.user.id],
    );
    if (!eligible[0]) {
      return res.status(403).json({
        error: 'Only accepted students can review their completed project.',
      });
    }
    if (eligible[0].status !== 'completed') {
      return res.status(400).json({
        error: 'You can review this project after it is completed.',
      });
    }

    await db.execute(
      `INSERT INTO project_reviews (project_id, user_id, rating, review)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), review = VALUES(review)`,
      [projectId, req.user.id, data.rating, data.review],
    );
    res.status(201).json({ ok: true });
  },
);

router.post(
  '/',
  auth,
  role('business'),
  async (req, res) => {
    const data = parse(projectSchema, req.body);
    const [result] = await db.execute(
      `INSERT INTO projects
       (business_id, title, description, skills, budget,
        duration_days, location, remote, deadline_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))
     `,
      [
        req.user.id,
        data.title,
        data.description,
        data.skills,
        data.budget,
        data.duration_days,
        data.location,
        data.remote ? 1 : 0,
        data.duration_days,
      ],
    );
    res.status(201).json({ id: result.insertId });
  },
);

// Ownership is enforced in SQL (business_id = current user)
router.patch(
  '/:id/status',
  auth,
  role('business'),
  async (req, res) => {
    const schema = z.object({
      status: z.enum([
        'open',
        'closed',
        'in_progress',
        'completed',
      ]),
    });
    const { status } = parse(schema, req.body);
    await completeExpiredProjects();
    const [result] = await db.execute(
      `UPDATE projects
       SET deadline_at = CASE
             WHEN ? = 'open'
               AND (status = 'completed' OR deadline_at <= NOW())
             THEN DATE_ADD(NOW(), INTERVAL duration_days DAY)
             ELSE deadline_at
           END,
           status = ?
       WHERE id = ? AND business_id = ?`,
      [status, status, idOf(req.params.id), req.user.id],
    );
    if (!result.affectedRows) {
      return res
        .status(404)
        .json({ error: 'Project not found' });
    }
    res.json({ ok: true });
  },
);

router.patch(
  '/:id/extend',
  auth,
  role('business'),
  async (req, res) => {
    const schema = z.object({
      days: z.coerce.number().int().min(1).max(90),
    });
    const { days } = parse(schema, req.body);
    await completeExpiredProjects();
    const [result] = await db.execute(
      `UPDATE projects
       SET deadline_at = DATE_ADD(GREATEST(deadline_at, NOW()), INTERVAL ? DAY)
       WHERE id = ? AND business_id = ? AND status <> 'completed'`,
      [days, idOf(req.params.id), req.user.id],
    );
    if (!result.affectedRows) {
      const [rows] = await db.execute(
        'SELECT status FROM projects WHERE id = ? AND business_id = ?',
        [idOf(req.params.id), req.user.id],
      );
      if (!rows[0]) {
        return res.status(404).json({ error: 'Project not found' });
      }
      return res.status(409).json({
        error: 'Reopen the completed project before extending its deadline',
      });
    }
    res.json({ ok: true });
  },
);

router.delete(
  '/:id',
  auth,
  role('business'),
  async (req, res) => {
    const [result] = await db.execute(
      'DELETE FROM projects WHERE id = ? AND business_id = ?',
      [idOf(req.params.id), req.user.id],
    );
    if (!result.affectedRows) {
      return res
        .status(404)
        .json({ error: 'Project not found' });
    }
    res.json({ ok: true });
  },
);

// Business: applicants for one of my projects
router.get(
  '/:id/applications',
  auth,
  role('business'),
  async (req, res) => {
    await completeExpiredProjects();
    const projectId = idOf(req.params.id);
    const [owned] = await db.execute(
      'SELECT id FROM projects WHERE id = ? AND business_id = ?',
      [projectId, req.user.id],
    );
    if (!owned[0]) {
      return res
        .status(404)
        .json({ error: 'Project not found' });
    }
    const [rows] = await db.execute(
      `SELECT a.id, a.message, a.status, a.created_at,
            a.certificate_enabled,
            COALESCE(a.applicant_name, u.name) AS name,
            COALESCE(a.applicant_email, u.email) AS email,
            a.age, a.contact_number, a.course, a.college
     FROM applications a
     JOIN users u ON u.id = a.student_id
     WHERE a.project_id = ?
     ORDER BY a.created_at`,
      [projectId],
    );
    res.json({ applications: rows });
  },
);

module.exports = router;

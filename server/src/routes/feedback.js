const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const db = require('../db');
const { auth, parse } = require('../middleware');
const { sendMail } = require('../mailer');

const limiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages. Try again later.' },
});

const feedbackSchema = z.object({
  kind: z.enum(['feedback', 'contact']),
  subject: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10).max(3000),
});

router.post('/', limiter, auth, async (req, res) => {
  const data = parse(feedbackSchema, req.body);
  const user = req.user;

  if (
    data.kind === 'feedback' &&
    user.role !== 'student' &&
    user.role !== 'business'
  ) {
    return res.status(403).json({
      error: 'Only students and businesses can submit feedback.',
    });
  }

  const [users] = await db.execute(
    `SELECT id, name, email, role
     FROM users
     WHERE id = ? AND email = ?
     LIMIT 1`,
    [user.id, user.email],
  );
  const sender = users[0];
  if (!sender) {
    return res.status(401).json({ error: 'Please sign in again' });
  }

  await db.execute(
    `INSERT INTO feedback (user_id, name, email, role, kind, subject, message)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      sender.id,
      sender.name,
      sender.email,
      sender.role,
      data.kind,
      data.subject,
      data.message,
    ],
  );

  try {
    await sendMail({
      to: process.env.CONTACT_EMAIL || process.env.SMTP_USER,
      replyTo: sender.email,
      subject: `[SkillBridge ${data.kind}] ${data.subject.replace(/[\r\n]+/g, ' ')}`,
      text: [
        `Type: ${data.kind}`,
        `From: ${sender.name} (${sender.email})`,
        `Role: ${sender.role}`,
        '',
        data.message,
      ].join('\n'),
    });
  } catch (error) {
    console.error('Could not send contact or feedback email:', error.message);
    return res.status(502).json({
      error: 'Your message was saved, but email delivery failed. Please try again later.',
    });
  }

  res.status(201).json({ ok: true });
});

module.exports = router;
const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const multer = require('multer');
const crypto = require('node:crypto');
const PDFDocument = require('pdfkit');
const rateLimit = require('express-rate-limit');
const { auth, role, parse, idOf } = require('../middleware');
const { sendMail } = require('../mailer');
const { completeExpiredProjects } = require('../projectExpiry');

const otpLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification codes requested. Try again later.' },
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
const receiveResume = (req, res, next) => {
  upload.single('resume')(req, res, (error) => {
    if (!error) return next();
    const tooLarge =
      error instanceof multer.MulterError &&
      error.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({
      error: tooLarge
        ? 'Resume must be 5 MB or smaller'
        : 'Could not upload resume',
    });
  });
};
const hashOtp = (otp) =>
  crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(otp)
    .digest();
const validOtp = (otp, storedHash) => {
  const actual = hashOtp(otp);
  const expected = Buffer.from(storedHash, 'hex');
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
};
const fitFontSize = (doc, text, font, maxSize, minSize, maxWidth) => {
  let size = maxSize;
  doc.font(font).fontSize(size);
  while (size > minSize && doc.widthOfString(text) > maxWidth) {
    size -= 1;
    doc.fontSize(size);
  }
  return size;
};

const buildCertificatePdf = ({
  studentName,
  projectTitle,
  projectDescription,
  organization,
  completionDate,
}) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
    const chunks = [];
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const centerX = pageWidth / 2;

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const centeredText = (
      text,
      {
        y,
        width,
        font,
        size,
        minSize = size,
        height,
        x: textX,
        fillColor = '#0b3a40',
        ...options
      },
    ) => {
      const fontSize = fitFontSize(doc, text, font, size, minSize, width);
      doc
        .fillColor(fillColor)
        .font(font)
        .fontSize(fontSize)
        .text(text, textX ?? centerX - width / 2, y, {
          width,
          height,
          align: 'center',
          lineBreak: false,
          ellipsis: true,
          ...options,
        });
    };

    doc.fillColor('#f4f3ec').rect(0, 0, pageWidth, pageHeight).fill();
    doc
      .strokeColor('#0b3a40')
      .lineWidth(2)
      .rect(28, 28, pageWidth - 56, pageHeight - 56)
      .stroke();
    doc
      .strokeColor('#1f8a82')
      .lineWidth(1.2)
      .rect(39, 39, pageWidth - 78, pageHeight - 78)
      .stroke();

    const brandMarkX = centerX - 72;
    doc.circle(brandMarkX, 61, 12).strokeColor('#e8922e').lineWidth(2).stroke();
    doc.circle(brandMarkX, 61, 8).strokeColor('#0b3a40').lineWidth(1).stroke();
    doc.fillColor('#0b3a40').font('Courier-Bold').fontSize(6).text(
      'SB',
      brandMarkX - 6,
      58,
      { width: 12, align: 'center', lineBreak: false },
    );
    centeredText('SkillBridge', {
      y: 49,
      width: 140,
      font: 'Times-Bold',
      size: 19,
      minSize: 16,
      height: 25,
      x: centerX - 52,
    });

    centeredText('CERTIFICATE', {
      y: 78,
      width: 680,
      font: 'Times-Roman',
      size: 48,
      minSize: 38,
      height: 58,
      characterSpacing: 4,
    });
    doc.strokeColor('#e8922e').lineWidth(1.5)
      .moveTo(centerX - 105, 143).lineTo(centerX + 105, 143).stroke();
    centeredText('OF COMPLETION', {
      y: 150,
      width: 300,
      font: 'Courier-Bold',
      size: 10,
      height: 15,
      characterSpacing: 2.4,
    });

    centeredText('This certificate is proudly awarded to', {
      y: 176,
      width: 620,
      font: 'Helvetica',
      size: 11,
      height: 16,
      fillColor: '#2d5a60',
    });
    centeredText(studentName, {
      y: 195,
      width: pageWidth - 120,
      font: 'Times-Italic',
      size: 42,
      minSize: 24,
      height: 54,
    });
    doc.strokeColor('#e8922e').lineWidth(1.4)
      .moveTo(96, 258).lineTo(pageWidth - 96, 258).stroke();

    centeredText('for successfully completing the project', {
      y: 270,
      width: 620,
      font: 'Helvetica',
      size: 11,
      height: 16,
      fillColor: '#2d5a60',
    });

    const projectBox = { x: centerX - 256, y: 294, width: 512, height: 66 };
    doc.fillColor('#e1ece4')
      .rect(projectBox.x, projectBox.y, projectBox.width, projectBox.height)
      .fill();
    doc.strokeColor('#5d8f88').lineWidth(1.2)
      .rect(projectBox.x, projectBox.y, projectBox.width, projectBox.height)
      .stroke();
    doc.fillColor('#0b3a40');
    centeredText('PROJECT', {
      y: projectBox.y + 7,
      width: projectBox.width - 24,
      font: 'Courier-Bold',
      size: 8,
      height: 12,
      characterSpacing: 1.2,
    });
    centeredText(projectTitle, {
      y: projectBox.y + 26,
      width: projectBox.width - 32,
      font: 'Times-Bold',
      size: 20,
      minSize: 14,
      height: 28,
    });

    const description = projectDescription?.trim() || 'Project successfully completed.';
    doc.font('Helvetica');
    let descriptionSize = 10;
    const descriptionWidth = pageWidth - 180;
    while (
      descriptionSize > 8 &&
      doc.fontSize(descriptionSize).heightOfString(description, {
        width: descriptionWidth,
        lineGap: 2,
      }) > 37
    ) {
      descriptionSize -= 1;
    }
    doc.fillColor('#2d5a60')
      .font('Helvetica')
      .fontSize(descriptionSize)
      .text(description, centerX - descriptionWidth / 2, 368, {
        width: descriptionWidth,
        height: 38,
        align: 'center',
        lineGap: 2,
        ellipsis: true,
      });

    centeredText(`with ${organization || 'SkillBridge'}`, {
      y: 408,
      width: pageWidth - 160,
      font: 'Helvetica',
      size: 10,
      minSize: 8,
      height: 15,
      fillColor: '#2d5a60',
    });

    doc.strokeColor('#e8922e').lineWidth(1.2)
      .moveTo(75, 424).lineTo(pageWidth - 75, 424).stroke();
    doc.strokeColor('#5d8f88').lineWidth(1)
      .rect(centerX - 70, 434, 140, 30).stroke();

    const sealY = 510;
    doc.circle(centerX, sealY, 31).strokeColor('#e8922e').lineWidth(3).stroke();
    doc.circle(centerX, sealY, 24).strokeColor('#0b3a40').lineWidth(1).stroke();
    doc.circle(centerX, sealY, 17).strokeColor('#0b3a40').lineWidth(1).stroke();
    doc.fillColor('#0b3a40').font('Courier-Bold').fontSize(9).text(
      'SB',
      centerX - 10,
      sealY - 5,
      { width: 20, align: 'center', lineBreak: false },
    );

    const footerWidth = 190;
    const footerLeft = centerX - 326;
    const footerRight = centerX + 136;
    const footerText = (text, x, y, font, size, options = {}) => {
      const fontSize = fitFontSize(doc, text, font, size, 7, footerWidth);
      doc.fillColor('#0b3a40').font(font).fontSize(fontSize).text(text, x, y, {
        width: footerWidth,
        align: 'center',
        lineBreak: false,
        ellipsis: true,
        ...options,
      });
    };
    footerText(completionDate, footerLeft, 490, 'Helvetica-Bold', 8);
    doc.strokeColor('#4b6f73').lineWidth(1)
      .moveTo(footerLeft + 4, 510).lineTo(footerLeft + footerWidth - 4, 510).stroke();
    footerText('ISSUED ON', footerLeft, 516, 'Courier-Bold', 7, {
      characterSpacing: 1.4,
    });
    footerText('SkillBridge', footerRight, 490, 'Times-Bold', 15);
    doc.strokeColor('#4b6f73').lineWidth(1)
      .moveTo(footerRight + 4, 510).lineTo(footerRight + footerWidth - 4, 510).stroke();
    footerText('AUTHORIZED BY', footerRight, 516, 'Courier-Bold', 7, {
      characterSpacing: 1.4,
    });

    doc.end();
  });

const applicationSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(80),
  age: z.coerce.number().int().min(16).max(100),
  email: z.string().trim().toLowerCase().email().max(190),
  contactNumber: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s()-]{7,19}$/, 'Enter a valid contact number'),
  course: z.string().trim().min(2).max(120),
  college: z.string().trim().min(2).max(160),
  message: z.string().trim().min(20).max(2000),
});

router.post(
  '/verify-email',
  auth,
  role('student'),
  otpLimiter,
  receiveResume,
  async (req, res) => {
    const data = parse(applicationSchema, req.body);
    await completeExpiredProjects();
    if (
      !req.file ||
      req.file.mimetype !== 'application/pdf' ||
      req.file.buffer.subarray(0, 5).toString() !== '%PDF-'
    ) {
      return res.status(400).json({
        error: 'Upload a valid PDF resume (up to 5 MB)',
      });
    }

    const [projects] = await db.execute(
      `SELECT id FROM projects
       WHERE id = ? AND status = 'open' AND deadline_at > NOW()`,
      [data.projectId],
    );
    if (!projects[0]) {
      return res.status(404).json({
        error: 'This project is not accepting applications',
      });
    }
    const [existing] = await db.execute(
      'SELECT id FROM applications WHERE project_id = ? AND student_id = ?',
      [data.projectId, req.user.id],
    );
    if (existing[0]) {
      return res.status(409).json({
        error: 'You already applied to this project',
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    await db.execute(
      `INSERT INTO email_verifications
         (student_id, project_id, email, otp_hash, applicant_name, age,
          contact_number, course, college, message, resume, expires_at, attempts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE), 0)
       ON DUPLICATE KEY UPDATE
         email = VALUES(email), otp_hash = VALUES(otp_hash),
         applicant_name = VALUES(applicant_name), age = VALUES(age),
         contact_number = VALUES(contact_number), course = VALUES(course),
         college = VALUES(college), message = VALUES(message),
         resume = VALUES(resume), expires_at = VALUES(expires_at), attempts = 0`,
      [
        req.user.id,
        data.projectId,
        data.email,
        hashOtp(otp).toString('hex'),
        data.name,
        data.age,
        data.contactNumber,
        data.course,
        data.college,
        data.message,
        req.file.buffer,
      ],
    );

    try {
      await sendMail({
        to: data.email,
        subject: 'Verify your SkillBridge application email',
        text: `Your SkillBridge verification code is ${otp}. It expires in 10 minutes.`,
      });
    } catch (error) {
      await db.execute(
        'DELETE FROM email_verifications WHERE student_id = ? AND project_id = ?',
        [req.user.id, data.projectId],
      );
      console.error('Could not send application verification email:', error.message);
      return res.status(503).json({
        error: 'Could not send verification email. Check the mail server configuration and try again.',
      });
    }

    res.json({ ok: true });
  },
);

router.post(
  '/verify-email/confirm',
  auth,
  role('student'),
  async (req, res) => {
    const schema = z.object({
      projectId: z.coerce.number().int().positive(),
      otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
    });
    const { projectId, otp } = parse(schema, req.body);
    await completeExpiredProjects();
    const [verificationRows] = await db.execute(
      `SELECT *, expires_at > NOW() AS is_valid
       FROM email_verifications
       WHERE student_id = ? AND project_id = ?`,
      [req.user.id, projectId],
    );
    const verification = verificationRows[0];
    if (!verification) {
      return res.status(400).json({
        error: 'Request a new verification code to continue',
      });
    }
    if (!verification.is_valid) {
      await db.execute(
        'DELETE FROM email_verifications WHERE student_id = ? AND project_id = ?',
        [req.user.id, projectId],
      );
      return res.status(400).json({
        error: 'Verification code expired. Request a new one.',
      });
    }
    if (verification.attempts >= 5) {
      await db.execute(
        'DELETE FROM email_verifications WHERE student_id = ? AND project_id = ?',
        [req.user.id, projectId],
      );
      return res.status(429).json({
        error: 'Too many incorrect codes. Request a new one.',
      });
    }
    const [attemptResult] = await db.execute(
      `UPDATE email_verifications SET attempts = attempts + 1
       WHERE student_id = ? AND project_id = ? AND attempts < 5`,
      [req.user.id, projectId],
    );
    if (!attemptResult.affectedRows) {
      await db.execute(
        'DELETE FROM email_verifications WHERE student_id = ? AND project_id = ?',
        [req.user.id, projectId],
      );
      return res.status(429).json({
        error: 'Too many incorrect codes. Request a new one.',
      });
    }
    if (!validOtp(otp, verification.otp_hash)) {
      return res.status(400).json({ error: 'Incorrect verification code' });
    }

    const [projects] = await db.execute(
      `SELECT p.title, u.email AS business_email, u.organization
       FROM projects p
       JOIN users u ON u.id = p.business_id
       WHERE p.id = ? AND p.status = 'open' AND p.deadline_at > NOW()`,
      [projectId],
    );
    const project = projects[0];
    if (!project) {
      return res.status(404).json({
        error: 'This project is no longer accepting applications',
      });
    }

    let applicationId;
    try {
      const [result] = await db.execute(
        `INSERT INTO applications
           (project_id, student_id, message, applicant_name, age, applicant_email,
            contact_number, course, college, resume)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         FROM projects p
         WHERE p.id = ? AND p.status = 'open' AND p.deadline_at > NOW()`,
        [
          projectId,
          req.user.id,
          verification.message,
          verification.applicant_name,
          verification.age,
          verification.email,
          verification.contact_number,
          verification.course,
          verification.college,
          verification.resume,
          projectId,
        ],
      );
      if (!result.affectedRows) {
        await db.execute(
          'DELETE FROM email_verifications WHERE student_id = ? AND project_id = ?',
          [req.user.id, projectId],
        );
        return res.status(404).json({
          error: 'This project is no longer accepting applications',
        });
      }
      applicationId = result.insertId;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        await db.execute(
          'DELETE FROM email_verifications WHERE student_id = ? AND project_id = ?',
          [req.user.id, projectId],
        );
        return res.status(409).json({
          error: 'You already applied to this project',
        });
      }
      throw error;
    }

    // Keep the verification row so the full OTP/application verification history
    // is retained in the database while debugging or auditing the flow.
    let notificationSent = true;
    try {
      await sendMail({
        to: project.business_email,
        subject: `New application: ${project.title}`,
        text: [
          `A student applied for "${project.title}".`,
          '',
          `Name: ${verification.applicant_name}`,
          `Age: ${verification.age}`,
          `Email: ${verification.email}`,
          `Contact: ${verification.contact_number}`,
          `Course: ${verification.course}`,
          `College: ${verification.college}`,
          '',
          'Application message:',
          verification.message,
        ].join('\n'),
        attachments: [
          {
            filename: `resume-${applicationId}.pdf`,
            content: verification.resume,
            contentType: 'application/pdf',
          },
        ],
      });
    } catch (error) {
      notificationSent = false;
      console.error('Could not notify project owner:', error.message);
    }

    res.status(201).json({ ok: true, notificationSent });
  },
);

// Student: list my applications
router.get(
  '/mine',
  auth,
  role('student'),
  async (req, res) => {
    const [rows] = await db.execute(
      `SELECT a.id, a.status, a.created_at, a.certificate_enabled,
            p.id AS project_id, p.title, p.status AS project_status,
            u.organization
     FROM applications a
     JOIN projects p ON p.id = a.project_id
     JOIN users u ON u.id = p.business_id
     WHERE a.student_id = ?
     ORDER BY a.created_at DESC`,
      [req.user.id],
    );
    res.json({ applications: rows });
  },
);

router.get(
  '/:id/certificate',
  auth,
  async (req, res) => {
    const [rows] = await db.execute(
            `SELECT a.id, a.status, a.certificate_enabled, a.student_id, p.business_id,
              p.status AS project_status,
              p.title AS project_title, p.description AS project_description,
              s.name AS student_name,
              u.organization AS organization
       FROM applications a
       JOIN projects p ON p.id = a.project_id
       JOIN users s ON s.id = a.student_id
       JOIN users u ON u.id = p.business_id
       WHERE a.id = ?`,
      [idOf(req.params.id)],
    );
    const app = rows[0];
    if (!app) {
      return res.status(404).json({ error: 'Application not found' });
    }
    const isOwner =
      req.user.role === 'business' && app.business_id === req.user.id;
    const isStudent =
      req.user.role === 'student' && app.student_id === req.user.id;
    if (!isOwner && !isStudent) {
      return res.status(403).json({ error: 'Access denied' });
    }
    if (!app.certificate_enabled) {
      return res.status(404).json({ error: 'Certificate not available yet' });
    }
    if (app.status !== 'accepted' || app.project_status !== 'completed') {
      return res.status(400).json({ error: 'Certificate requires a completed project' });
    }

    const date = new Date().toISOString().slice(0, 10);
    const pdf = await buildCertificatePdf({
      studentName: app.student_name,
      projectTitle: app.project_title,
      projectDescription: app.project_description,
      organization: app.organization,
      completionDate: date,
    });
    res
      .type('application/pdf')
      .attachment(`certificate-${app.id}.pdf`)
      .send(pdf);
  },
);

router.get(
  '/:id/resume',
  auth,
  role('business'),
  async (req, res) => {
    const [rows] = await db.execute(
      `SELECT a.resume
       FROM applications a
       JOIN projects p ON p.id = a.project_id
       WHERE a.id = ? AND p.business_id = ?`,
      [idOf(req.params.id), req.user.id],
    );
    if (!rows[0]?.resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }
    res
      .type('application/pdf')
      .attachment(`resume-${req.params.id}.pdf`)
      .send(rows[0].resume);
  },
);

// Business: accept or decline. Ownership is checked inside the SQL.
router.patch(
  '/:id',
  auth,
  role('business'),
  async (req, res) => {
    const schema = z.object({
      status: z.enum(['accepted', 'rejected']),
    });
    const { status } = parse(schema, req.body);
    const [appRows] = await db.execute(
      `SELECT a.id, a.status, p.title, s.name AS student_name, s.email AS student_email
       FROM applications a
       JOIN projects p ON p.id = a.project_id
       JOIN users s ON s.id = a.student_id
       WHERE a.id = ? AND p.business_id = ?`,
      [idOf(req.params.id), req.user.id],
    );
    if (!appRows[0]) {
      return res
        .status(404)
        .json({ error: 'Application not found' });
    }

    const [result] = await db.execute(
      `UPDATE applications a
     JOIN projects p ON p.id = a.project_id
     SET a.status = ?
     WHERE a.id = ? AND p.business_id = ?`,
      [status, idOf(req.params.id), req.user.id],
    );
    if (!result.affectedRows) {
      return res
        .status(404)
        .json({ error: 'Application not found' });
    }

    let notificationSent = true;
    try {
      await sendMail({
        to: appRows[0].student_email,
        subject: `Your SkillBridge application was ${status}`,
        text: [
          `Hello ${appRows[0].student_name},`,
          '',
          `Your application for "${appRows[0].title}" has been ${status}.`,
          status === 'accepted'
            ? 'The business has accepted your application and will contact you by email.'
            : 'The business has declined your application this time. You may still apply to other open projects.',
          '',
          'Best regards,',
          'SkillBridge',
        ].join('\n'),
      });
    } catch (error) {
      notificationSent = false;
      console.error(
        'Could not notify applicant of application status update:',
        error.message,
      );
    }

    res.json({ ok: true, notificationSent });
  },
);

router.patch(
  '/:id/certificate',
  auth,
  role('business'),
  async (req, res) => {
    const schema = z.object({
      enabled: z.boolean().optional(),
      send_email: z.boolean().optional(),
    });
    const { enabled, send_email } = parse(schema, req.body);
    const applicationId = idOf(req.params.id);
    const [appRows] = await db.execute(
      `SELECT a.id, a.status, a.certificate_enabled, p.status AS project_status,
              p.title, p.description AS project_description,
              s.name AS student_name, s.email AS student_email,
              u.organization AS organization
       FROM applications a
       JOIN projects p ON p.id = a.project_id
       JOIN users s ON s.id = a.student_id
       JOIN users u ON u.id = p.business_id
       WHERE a.id = ? AND p.business_id = ?`,
      [applicationId, req.user.id],
    );
    if (!appRows[0]) {
      return res.status(404).json({ error: 'Application not found' });
    }
    if (appRows[0].status !== 'accepted') {
      return res.status(400).json({
        error: 'Only accepted applicants can receive a certificate',
      });
    }
    if (appRows[0].project_status !== 'completed') {
      return res.status(400).json({
        error: 'Mark the project as completed before issuing a certificate',
      });
    }

    const nextEnabled = enabled ?? !Boolean(appRows[0].certificate_enabled);
    await db.execute(
      `UPDATE applications
       SET certificate_enabled = ?,
           certificate_sent_at = CASE WHEN ? = 1 THEN NOW() ELSE certificate_sent_at END
       WHERE id = ? AND project_id IN (SELECT id FROM projects WHERE business_id = ?)`,
      [
        nextEnabled ? 1 : 0,
        nextEnabled ? 1 : 0,
        applicationId,
        req.user.id,
      ],
    );

    let notificationSent = false;
    if (send_email && nextEnabled) {
      try {
        const certPdf = await buildCertificatePdf({
          studentName: appRows[0].student_name,
          projectTitle: appRows[0].title,
          projectDescription: appRows[0].project_description,
          organization: appRows[0].organization,
          completionDate: new Date().toISOString().slice(0, 10),
        });
        await sendMail({
          to: appRows[0].student_email,
          subject: `Your SkillBridge certificate for ${appRows[0].title}`,
          text: [
            `Hello ${appRows[0].student_name},`,
            '',
            `Your certificate for "${appRows[0].title}" is ready.`,
            `The PDF is attached to this email and is also available in your SkillBridge dashboard.`,
            '',
            'Best regards,',
            `${appRows[0].organization} via SkillBridge`,
          ].join('\n'),
          attachments: [
            {
              filename: `certificate-${applicationId}.pdf`,
              content: certPdf,
              contentType: 'application/pdf',
            },
          ],
        });
        notificationSent = true;
      } catch (error) {
        console.error(
          'Could not email certificate to student:',
          error.message,
        );
      }
    }

    res.json({
      ok: true,
      certificateEnabled: nextEnabled,
      notificationSent,
    });
  },
);

// Student: withdraw a pending application
router.delete(
  '/:id',
  auth,
  role('student'),
  async (req, res) => {
    const [result] = await db.execute(
      `DELETE FROM applications
     WHERE id = ? AND student_id = ? AND status = 'pending'`,
      [idOf(req.params.id), req.user.id],
    );
    if (!result.affectedRows) {
      return res.status(404).json({
        error:
          'Only your pending applications can be withdrawn',
      });
    }
    res.json({ ok: true });
  },
);

module.exports = router;

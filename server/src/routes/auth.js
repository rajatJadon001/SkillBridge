const router = require('express').Router();
const bcrypt = require('bcrypt'),
  jwt = require('jsonwebtoken'),
  crypto = require('crypto'),
  { z } = require('zod');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const { auth, optionalAuth, parse } = require('../middleware');
const { sendMail } = require('../mailer');
const { makeResetCodeHash } = require('../resetTokens');

const limiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many attempts. Try again in 15 minutes.',
  },
});
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 12);
const cookieOpts = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 2 * 3600_000,
  path: '/',
};
const issue = (res, u) =>
  res.cookie(
    'token',
    jwt.sign(
      { sub: u.id, sv: u.session_version },
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: '2h',
      },
    ),
    cookieOpts,
  );
const pub = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  organization: u.organization,
});

const verificationSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email')
    .max(190),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});
const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email')
    .max(190),
});
const resetPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email')
    .max(190),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  password: z
    .string()
    .min(10, 'Password needs at least 10 characters')
    .max(72)
    .regex(/[A-Za-z]/, 'Password needs a letter')
    .regex(/\d/, 'Password needs a number'),
});
const profileUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Enter your name')
      .max(80)
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email')
      .max(190)
      .optional(),
    organization: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional(),
    currentPassword: z.string().max(72).nullable().optional(),
    newPassword: z
      .string()
      .min(10, 'Password needs at least 10 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Password needs a letter')
      .regex(/\d/, 'Password needs a number')
      .nullable()
      .optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.email !== undefined ||
      d.organization !== undefined ||
      d.newPassword !== undefined,
    {
      message: 'Choose at least one field to update',
      path: ['name'],
    },
  );
const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(190),
  password: z.string().max(72),
});
const secret =
  process.env.JWT_SECRET ||
  'dev-reset-secret-for-testing-1234567890';
const codeHash = (userId, code) =>
  crypto
    .createHmac('sha256', secret)
    .update(`${userId}:${code}`)
    .digest('hex');
const issuePasswordReset = async (user) => {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(
    6,
    '0',
  );
  await db.execute(
    `INSERT INTO password_reset_tokens
       (user_id, code_hash, expires_at, attempts)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE), 0)
     ON DUPLICATE KEY UPDATE
       code_hash = VALUES(code_hash),
       expires_at = VALUES(expires_at),
       attempts = 0`,
    [user.id, makeResetCodeHash(user.id, code)],
  );
  try {
    await sendMail({
      to: user.email,
      subject: 'Reset your SkillBridge password',
      text: `Your SkillBridge password reset code is ${code}. It expires in 15 minutes.`,
      html: `<p>Your SkillBridge password reset code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 15 minutes.</p>`,
    });
  } catch (error) {
    await db.execute('DELETE FROM password_reset_tokens WHERE user_id = ?', [
      user.id,
    ]);
    throw error;
  }
  return code;
};
const issueVerification = async (user) => {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(
    6,
    '0',
  );
  await db.execute(
    `INSERT INTO user_email_verifications
       (user_id, code_hash, expires_at, attempts)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE), 0)
     ON DUPLICATE KEY UPDATE
       code_hash = VALUES(code_hash),
       expires_at = VALUES(expires_at),
       attempts = 0`,
    [user.id, codeHash(user.id, code)],
  );
  try {
    await sendMail({
      to: user.email,
      subject: 'Your SkillBridge verification code',
      text: `Your SkillBridge verification code is ${code}. It expires in 10 minutes.`,
      html: `<p>Your SkillBridge verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 10 minutes.</p>`,
    });
  } catch (error) {
    await db.execute('DELETE FROM user_email_verifications WHERE user_id = ?', [
      user.id,
    ]);
    throw error;
  }
};

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Enter your name')
      .max(80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email')
      .max(190),
    password: z
      .string()
      .min(10, 'Password needs at least 10 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Password needs a letter')
      .regex(/\d/, 'Password needs a number'),
    role: z.enum(['student', 'business']),
    organization: z.string().trim().max(120).optional(),
  })
  .refine(
    (d) =>
      d.role !== 'business' ||
      (d.organization && d.organization.length >= 2),
    {
      message: 'Enter your business name',
      path: ['organization'],
    },
  );

router.post('/register', limiter, async (req, res) => {
  const data = parse(registerSchema, req.body);
  const hash = await bcrypt.hash(data.password, 12);
  const organization =
    data.role === 'business' ? data.organization : null;
  try {
    const [result] = await db.execute(
      `INSERT INTO users
         (name, email, password_hash, role, organization, email_verified)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [
        data.name,
        data.email,
        hash,
        data.role,
        organization,
      ],
    );
    const user = {
      id: result.insertId,
      name: data.name,
      email: data.email,
      role: data.role,
      organization,
    };
    await issueVerification(user);
    res.status(201).json({
      verificationRequired: true,
      email: user.email,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'An account with this email already exists',
      });
    }
    throw error;
  }
});

router.post('/login', limiter, async (req, res) => {
  const data = parse(credentialsSchema, req.body);
  const [rows] = await db.execute(
    'SELECT * FROM users WHERE email = ?',
    [data.email],
  );
  const user = rows[0];
  // Same bcrypt cost whether or not the user exists.
  const ok = await bcrypt.compare(
    data.password,
    user ? user.password_hash : DUMMY_HASH,
  );
  if (!user || !ok) {
    return res
      .status(401)
      .json({ error: 'Email or password is incorrect' });
  }
  await issueVerification(user);
  res.json({
    verificationRequired: true,
    email: user.email,
  });
});

router.post('/forgot-password', limiter, async (req, res) => {
  const data = parse(forgotPasswordSchema, req.body);
  const [rows] = await db.execute(
    'SELECT * FROM users WHERE email = ?',
    [data.email],
  );
  const user = rows[0];
  if (!user) {
    return res.json({
      ok: true,
      message: 'If an account exists, a reset code has been sent.',
    });
  }

  try {
    await issuePasswordReset(user);
  } catch (error) {
    console.error('Password reset email failed:', error.message);
    return res.status(503).json({
      error: 'Password reset email could not be sent right now. Try again later.',
    });
  }

  res.json({
    ok: true,
    message: 'If an account exists, a reset code has been sent.',
  });
});

router.post('/verify-reset-code', limiter, async (req, res) => {
  const data = parse(verificationSchema, req.body);
  const [rows] = await db.execute(
    `SELECT u.*, p.code_hash, p.attempts,
            p.expires_at > NOW() AS code_is_valid
     FROM users u
     JOIN password_reset_tokens p ON p.user_id = u.id
     WHERE u.email = ?`,
    [data.email],
  );
  const user = rows[0];
  if (!user || !user.code_is_valid || user.attempts >= 5) {
    return res.status(400).json({
      error: 'Reset code is invalid or expired. Request a new one.',
    });
  }

  const submittedHash = Buffer.from(
    makeResetCodeHash(user.id, data.code),
    'hex',
  );
  const savedHash = Buffer.from(user.code_hash, 'hex');
  const matches =
    submittedHash.length === savedHash.length &&
    crypto.timingSafeEqual(submittedHash, savedHash);

  if (!matches) {
    await db.execute(
      `UPDATE password_reset_tokens
       SET attempts = attempts + 1
       WHERE user_id = ? AND attempts < 5 AND expires_at > NOW()`,
      [user.id],
    );
    return res.status(400).json({
      error: 'Reset code is invalid or expired. Request a new one.',
    });
  }

  res.json({ ok: true, message: 'Code verified.' });
});

router.post('/reset-password', limiter, async (req, res) => {
  const data = parse(resetPasswordSchema, req.body);
  const [rows] = await db.execute(
    `SELECT u.*, p.code_hash, p.attempts,
            p.expires_at > NOW() AS code_is_valid
     FROM users u
     JOIN password_reset_tokens p ON p.user_id = u.id
     WHERE u.email = ?`,
    [data.email],
  );
  const user = rows[0];
  if (!user || !user.code_is_valid || user.attempts >= 5) {
    return res.status(400).json({
      error: 'Reset code is invalid or expired. Request a new one.',
    });
  }

  const submittedHash = Buffer.from(
    makeResetCodeHash(user.id, data.code),
    'hex',
  );
  const savedHash = Buffer.from(user.code_hash, 'hex');
  const matches =
    submittedHash.length === savedHash.length &&
    crypto.timingSafeEqual(submittedHash, savedHash);

  if (!matches) {
    await db.execute(
      `UPDATE password_reset_tokens
       SET attempts = attempts + 1
       WHERE user_id = ? AND attempts < 5 AND expires_at > NOW()`,
      [user.id],
    );
    return res.status(400).json({
      error: 'Reset code is invalid or expired. Request a new one.',
    });
  }

  const hash = await bcrypt.hash(data.password, 12);
  await db.execute(
    `UPDATE users
     SET password_hash = ?, session_version = session_version + 1
     WHERE id = ?`,
    [hash, user.id],
  );
  await db.execute('DELETE FROM password_reset_tokens WHERE user_id = ?', [
    user.id,
  ]);
  res.json({
    ok: true,
    message: 'Your password has been updated. Please sign in.',
  });
});

router.post('/resend-verification', limiter, async (req, res) => {
  const data = parse(credentialsSchema, req.body);
  const [rows] = await db.execute(
    'SELECT * FROM users WHERE email = ?',
    [data.email],
  );
  const user = rows[0];
  const ok = await bcrypt.compare(
    data.password,
    user ? user.password_hash : DUMMY_HASH,
  );
  if (!user || !ok) {
    return res
      .status(401)
      .json({ error: 'Email or password is incorrect' });
  }
  await issueVerification(user);
  res.json({ verificationRequired: true });
});

router.post('/verify-email', limiter, async (req, res) => {
  const data = parse(verificationSchema, req.body);
  const [rows] = await db.execute(
    `SELECT u.*, v.code_hash, v.attempts,
            v.expires_at > NOW() AS code_is_valid
     FROM users u
     JOIN user_email_verifications v ON v.user_id = u.id
     WHERE u.email = ?`,
    [data.email],
  );
  const user = rows[0];
  if (
    !user ||
    !user.code_is_valid ||
    user.attempts >= 5
  ) {
    return res.status(400).json({
      error: 'Code is invalid or expired. Request a new one.',
    });
  }

  const submittedHash = Buffer.from(
    codeHash(user.id, data.code),
    'hex',
  );
  const savedHash = Buffer.from(user.code_hash, 'hex');
  const matches =
    submittedHash.length === savedHash.length &&
    crypto.timingSafeEqual(submittedHash, savedHash);
  if (!matches) {
    await db.execute(
      `UPDATE user_email_verifications
       SET attempts = attempts + 1
       WHERE user_id = ? AND attempts < 5 AND expires_at > NOW()`,
      [user.id],
    );
    return res.status(400).json({
      error: 'Code is invalid or expired. Request a new one.',
    });
  }

  // Keep the verification record so the full OTP history remains in the table.
  // This intentionally avoids deleting the row on successful verification.
  await db.execute('UPDATE users SET email_verified = 1 WHERE id = ?', [
    user.id,
  ]);
  issue(res, user);
  res.json({ user: pub(user) });
});

router.get('/profile', auth, async (req, res, next) => {
  try {
    const user = await db.execute(
      `SELECT id, name, email, role, organization, email_verified
       FROM users WHERE id = ?`,
      [req.user.id],
    );
    const [rows] = user;
    res.json({ user: rows[0] ? pub(rows[0]) : null });
  } catch (error) {
    next(error);
  }
});

router.put('/profile', auth, async (req, res, next) => {
  try {
    const data = parse(profileUpdateSchema, req.body);
    const [rows] = await db.execute(
      'SELECT * FROM users WHERE id = ?',
      [req.user.id],
    );
    const existing = rows[0];
    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updates = [];
    const params = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      params.push(data.name.trim());
    }

    if (data.organization !== undefined) {
      const orgName = data.organization ? data.organization.trim() : '';
      if (existing.role === 'business' && orgName.length < 2) {
        return res.status(400).json({
          error: 'Enter your business name',
        });
      }
      updates.push('organization = ?');
      params.push(orgName || null);
    }

    if (data.email !== undefined) {
      const email = data.email.trim().toLowerCase();
      if (email !== existing.email) {
        const [taken] = await db.execute(
          'SELECT id FROM users WHERE email = ? AND id != ?',
          [email, existing.id],
        );
        if (taken[0]) {
          return res.status(409).json({
            error: 'An account with this email already exists',
          });
        }
        if (!data.currentPassword) {
          return res.status(400).json({
            error: 'Enter your current password to change your email',
          });
        }
        const ok = await bcrypt.compare(
          data.currentPassword,
          existing.password_hash,
        );
        if (!ok) {
          return res.status(401).json({
            error: 'Current password is incorrect',
          });
        }
        updates.push('email = ?');
        params.push(email);
        updates.push('email_verified = 0');
      }
    }

    let passwordChanged = false;
    if (data.newPassword !== undefined) {
      if (!data.currentPassword) {
        return res.status(400).json({
          error: 'Enter your current password to change your password',
        });
      }
      const ok = await bcrypt.compare(
        data.currentPassword,
        existing.password_hash,
      );
      if (!ok) {
        return res.status(401).json({
          error: 'Current password is incorrect',
        });
      }
      const hash = await bcrypt.hash(data.newPassword, 12);
      updates.push('password_hash = ?');
      params.push(hash);
      updates.push('session_version = session_version + 1');
      passwordChanged = true;
    }

    if (!updates.length) {
      return res.json({ user: pub(existing) });
    }

    await db.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      [...params, existing.id],
    );

    if (passwordChanged) {
      res.clearCookie('token', cookieOpts);
    }

    if (data.email !== undefined && data.email.trim().toLowerCase() !== existing.email) {
      const updatedUser = {
        ...existing,
        name: data.name !== undefined ? data.name.trim() : existing.name,
        email: data.email.trim().toLowerCase(),
        organization:
          data.organization !== undefined
            ? data.organization
                ? data.organization.trim()
                : null
            : existing.organization,
      };
      await issueVerification(updatedUser);
      return res.json({
        user: pub(updatedUser),
        verificationRequired: true,
        message: 'Profile updated. Please verify your new email address.',
      });
    }

    const [updatedRows] = await db.execute(
      `SELECT id, name, email, role, organization, email_verified
       FROM users WHERE id = ?`,
      [existing.id],
    );
    res.json({ user: pub(updatedRows[0]) });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', {
    ...cookieOpts,
    maxAge: undefined,
  });
  res.json({ ok: true });
});
router.get('/me', optionalAuth, (req, res) => {
  if (!req.user && req.cookies.token) {
    res.clearCookie('token', {
      ...cookieOpts,
      maxAge: undefined,
    });
  }
  res.json({ user: req.user ? pub(req.user) : null });
});
module.exports = router;

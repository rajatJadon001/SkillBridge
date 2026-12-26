require('dotenv').config();
const express = require('express'),
  helmet = require('helmet'),
  cors = require('cors');
const cookieParser = require('cookie-parser'),
  rateLimit = require('express-rate-limit');
const db = require('./db');
const { ensureRequiredTables } = require('./migrations');
const { completeExpiredProjects } = require('./projectExpiry');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error(
    'JWT_SECRET missing or shorter than 32 chars. See .env.example',
  );
  process.exit(1);
}
const ORIGIN =
  process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: ORIGIN, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 200,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

// CSRF defence (with SameSite=Strict cookies): state-changing calls need our Origin + custom header.
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method))
    return next();
  if (
    req.get('origin') !== ORIGIN ||
    req.get('x-requested-with') !== 'skillbridge'
  )
    return res
      .status(403)
      .json({ error: 'Request blocked' });
  next();
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/applications', require('./routes/applications'),);
app.use((req, res) =>
  res.status(404).json({ error: 'Not found' }),
);
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ error: 'Invalid JSON' });
  if (err.status && err.status < 500)
    return res
      .status(err.status)
      .json({ error: err.message });
  console.error(err.message); // never leak internals to the client
  res
    .status(500)
    .json({ error: 'Something went wrong. Try again.' });
});

const cleanExpiredVerifications = async () => {
  try {
    await db.execute(
      'DELETE FROM email_verifications WHERE expires_at <= NOW()',
    );
    await db.execute(
      'DELETE FROM user_email_verifications WHERE expires_at <= NOW()',
    );
    await db.execute(
      'DELETE FROM password_reset_tokens WHERE expires_at <= NOW()',
    );
  } catch (error) {
    console.error(
      'Could not remove expired email verifications:',
      error.message,
    );
  }
};
const runProjectExpiry = async () => {
  try {
    await completeExpiredProjects();
  } catch (error) {
    console.error('Could not complete expired projects:', error.message);
  }
};

ensureRequiredTables().then(async () => {
  await runProjectExpiry();
  cleanExpiredVerifications();
  setInterval(cleanExpiredVerifications, 15 * 60_000).unref();
  setInterval(runProjectExpiry, 60_000).unref();

  app.listen(process.env.PORT || 4000, () =>
    console.log('SkillBridge server running on port', process.env.PORT || 4000),
  );
}).catch((error) => {
  console.error('Could not initialize SkillBridge server:', error.message);
  process.exit(1);
});

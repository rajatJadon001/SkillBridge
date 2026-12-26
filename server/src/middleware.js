const jwt = require('jsonwebtoken');
const { z } = require('zod');
const db = require('./db');

// Validate untrusted input. Throws a 400 with the first problem.
exports.parse = (schema, data) => {
  const result = schema.safeParse(data);
  if (!result.success) {
    const error = new Error(result.error.issues[0].message);
    error.status = 400;
    throw error;
  }
  return result.data;
};

// Ids must be positive integers that fit a MySQL INT UNSIGNED.
exports.idOf = (value) => {
  const schema = z.coerce
    .number({ invalid_type_error: 'Invalid id' })
    .int()
    .positive()
    .max(2147483647);
  return exports.parse(schema, value);
};

const currentUser = async (req) => {
  const token = req.cookies.token;
  if (!token) return null;

  let payload;
  try {
    payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ['HS256'],
      },
    );
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }

  const [rows] = await db.execute(
    `SELECT id, name, email, role, organization, session_version
     FROM users WHERE id = ?`,
    [payload.sub],
  );
  const user = rows[0];
  if (!user || payload.sv !== user.session_version) return null;
  return user;
};

// Reloading the user ensures deleted accounts lose access immediately.
exports.auth = async (req, res, next) => {
  try {
    const user = await currentUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Please sign in' });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

exports.optionalAuth = async (req, res, next) => {
  try {
    req.user = await currentUser(req);
    next();
  } catch (error) {
    next(error);
  }
};

exports.role = (requiredRole) => (req, res, next) => {
  if (req.user.role === requiredRole) return next();
  res
    .status(403)
    .json({ error: 'Not allowed for your account type' });
};

const crypto = require('crypto');

const secret =
  process.env.JWT_SECRET ||
  'dev-reset-secret-for-testing-1234567890';

exports.makeResetCodeHash = (userId, code) =>
  crypto
    .createHmac('sha256', secret)
    .update(`${userId}:${code}`)
    .digest('hex');

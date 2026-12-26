const test = require('node:test');
const assert = require('node:assert/strict');
const { makeResetCodeHash } = require('../src/resetTokens');

test('reset code hashes are stable for the same user and code', () => {
  const first = makeResetCodeHash(42, '123456');
  const second = makeResetCodeHash(42, '123456');
  const third = makeResetCodeHash(42, '654321');

  assert.equal(first, second);
  assert.notEqual(first, third);
});

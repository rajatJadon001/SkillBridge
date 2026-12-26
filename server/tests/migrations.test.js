const test = require('node:test');
const assert = require('node:assert/strict');

const { ensureColumnExists } = require('../src/migrations');

test('ensureColumnExists skips alterations when the column already exists', async () => {
  const calls = [];
  const fakeDb = {
    async execute(sql, params) {
      calls.push({ sql, params });

      if (sql.includes('information_schema.columns')) {
        return [[{ column_name: 'certificate_enabled' }]];
      }

      throw new Error('ALTER TABLE should not run when the column exists');
    },
  };

  const changed = await ensureColumnExists(
    fakeDb,
    'applications',
    'certificate_enabled',
    'TINYINT(1) NOT NULL DEFAULT 0',
  );

  assert.equal(changed, false);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /information_schema\.columns/);
});

test('ensureColumnExists adds the column when it is missing', async () => {
  const calls = [];
  const fakeDb = {
    async execute(sql, params) {
      calls.push({ sql, params });

      if (sql.includes('information_schema.columns')) {
        return [[]];
      }

      return [[]];
    },
  };

  const changed = await ensureColumnExists(
    fakeDb,
    'applications',
    'certificate_enabled',
    'TINYINT(1) NOT NULL DEFAULT 0',
  );

  assert.equal(changed, true);
  assert.equal(calls.length, 2);
  assert.match(calls[1].sql, /ALTER TABLE/);
});

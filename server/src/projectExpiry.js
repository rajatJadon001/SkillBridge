const db = require('./db');

async function completeExpiredProjects() {
  await db.execute(
    `UPDATE projects
     SET status = 'completed'
     WHERE status <> 'completed' AND deadline_at <= NOW()`,
  );
}

module.exports = { completeExpiredProjects };

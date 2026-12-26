const db = require('./db');

async function hasColumn(connection, tableName, columnName) {
  const [rows] = await connection.execute(
    `SELECT 1
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = ?
       AND column_name = ?
     LIMIT 1`,
    [tableName, columnName],
  );

  return rows.length > 0;
}

async function ensureColumnExists(
  connection,
  tableName,
  columnName,
  columnDefinition,
) {
  if (await hasColumn(connection, tableName, columnName)) {
    return false;
  }

  await connection.query(
    `ALTER TABLE ?? ADD COLUMN ?? ${columnDefinition}`,
    [tableName, columnName],
  );

  return true;
}

async function ensureRequiredTables() {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        user_id INT UNSIGNED NOT NULL PRIMARY KEY,
        code_hash CHAR(64) NOT NULL,
        expires_at DATETIME NOT NULL,
        attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_email_verifications (
        user_id INT UNSIGNED NOT NULL PRIMARY KEY,
        code_hash CHAR(64) NOT NULL,
        expires_at DATETIME NOT NULL,
        attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS feedback (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NULL,
        name VARCHAR(80) NOT NULL,
        email VARCHAR(190) NOT NULL,
        role ENUM('student', 'business', 'guest') NOT NULL DEFAULT 'guest',
        kind ENUM('feedback', 'contact') NOT NULL,
        subject VARCHAR(120) NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (created_at),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS project_feedback (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        project_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX (created_at),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS project_reviews (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        project_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        rating TINYINT UNSIGNED NOT NULL,
        review TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY one_review_per_student (project_id, user_id),
        INDEX (created_at),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await ensureColumnExists(
      db,
      'users',
      'session_version',
      'INT UNSIGNED NOT NULL DEFAULT 0',
    );

    const deadlineColumnAdded = await ensureColumnExists(
      db,
      'projects',
      'deadline_at',
      'DATETIME NULL',
    );
    if (deadlineColumnAdded) {
      await db.execute(
        `UPDATE projects
         SET deadline_at = DATE_ADD(created_at, INTERVAL duration_days DAY)
         WHERE deadline_at IS NULL`,
      );
      await db.execute(
        'ALTER TABLE projects MODIFY COLUMN deadline_at DATETIME NOT NULL',
      );
    }

    await ensureColumnExists(
      db,
      'applications',
      'certificate_enabled',
      'TINYINT(1) NOT NULL DEFAULT 0',
    );

    await ensureColumnExists(
      db,
      'applications',
      'certificate_sent_at',
      'TIMESTAMP NULL DEFAULT NULL',
    );
  } catch (error) {
    console.error(
      'Could not ensure required auth tables exist:',
      error.message,
    );
    throw error;
  }
}

module.exports = {
  ensureColumnExists,
  ensureRequiredTables,
  hasColumn,
};

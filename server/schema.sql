
CREATE DATABASE IF NOT EXISTS skillbridge CHARACTER SET utf8mb4;
USE skillbridge;
 
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  session_version INT UNSIGNED NOT NULL DEFAULT 0,
  role ENUM('student', 'business') NOT NULL,
  organization VARCHAR(120) NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
 
CREATE TABLE IF NOT EXISTS user_email_verifications (
  user_id INT UNSIGNED NOT NULL PRIMARY KEY,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  user_id INT UNSIGNED NOT NULL PRIMARY KEY,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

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
);

CREATE TABLE IF NOT EXISTS projects (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  business_id INT UNSIGNED NOT NULL,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  skills VARCHAR(200) NOT NULL DEFAULT '',
  budget INT UNSIGNED NOT NULL DEFAULT 0,
  duration_days SMALLINT UNSIGNED NOT NULL,
  location VARCHAR(100) NOT NULL,
  remote TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('open', 'closed', 'in_progress', 'completed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deadline_at DATETIME NOT NULL,
  FOREIGN KEY (business_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX (status, created_at)
);

CREATE TABLE IF NOT EXISTS project_feedback (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (created_at),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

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
);
 
CREATE TABLE IF NOT EXISTS applications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  message TEXT NOT NULL,
  applicant_name VARCHAR(80) NULL,
  age TINYINT UNSIGNED NULL,
  applicant_email VARCHAR(190) NULL,
  contact_number VARCHAR(30) NULL,
  course VARCHAR(120) NULL,
  college VARCHAR(160) NULL,
  resume MEDIUMBLOB NULL,
  status ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
  certificate_enabled TINYINT(1) NOT NULL DEFAULT 0,
  certificate_sent_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY one_per_student (project_id, student_id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
);
 
CREATE TABLE IF NOT EXISTS email_verifications (
  student_id INT UNSIGNED NOT NULL,
  project_id INT UNSIGNED NOT NULL,
  email VARCHAR(190) NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  applicant_name VARCHAR(80) NOT NULL,
  age TINYINT UNSIGNED NOT NULL,
  contact_number VARCHAR(30) NOT NULL,
  course VARCHAR(120) NOT NULL,
  college VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  resume MEDIUMBLOB NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id, project_id),
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);
 

 ALTER TABLE applications
  ADD COLUMN certificate_enabled TINYINT(1) NOT NULL DEFAULT 0;

ALTER TABLE applications
  ADD COLUMN certificate_sent_at TIMESTAMP NULL DEFAULT NULL;


--   CREATE TABLE IF NOT EXISTS applications (
--   id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
--   project_id INT UNSIGNED NOT NULL,
--   student_id INT UNSIGNED NOT NULL,
--   message TEXT NOT NULL,
--   applicant_name VARCHAR(80) NULL,
--   age TINYINT UNSIGNED NULL,
--   applicant_email VARCHAR(190) NULL,
--   contact_number VARCHAR(30) NULL,
--   course VARCHAR(120) NULL,
--   college VARCHAR(160) NULL,
--   resume MEDIUMBLOB NULL,
--   status ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
--   certificate_enabled TINYINT(1) NOT NULL DEFAULT 0,
--   certificate_sent_at TIMESTAMP NULL DEFAULT NULL,
--   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--   UNIQUE KEY one_per_student (project_id, student_id),
--   FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
--   FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
-- );

-- ============================================================
--  ExamFlow — Complete MySQL Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS `examflow` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `examflow`;

-- ──────────────────────────────────────────────────────────
-- ADMINS
-- ──────────────────────────────────────────────────────────
CREATE TABLE admins (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120)  NOT NULL,
  email         VARCHAR(191)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  avatar_url    MEDIUMTEXT    NULL DEFAULT NULL,
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- INSTITUTIONS
-- ──────────────────────────────────────────────────────────
CREATE TABLE institutions (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  admin_id   INT UNSIGNED NOT NULL,
  name       VARCHAR(191) NOT NULL,
  code       VARCHAR(20)  NOT NULL UNIQUE,
  address    TEXT,
  logo_url   VARCHAR(512),
  created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE,
  INDEX idx_admin (admin_id)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- TEACHERS
-- ──────────────────────────────────────────────────────────
CREATE TABLE teachers (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  institution_id INT UNSIGNED NOT NULL,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(191) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  status         ENUM('pending','approved','rejected') DEFAULT 'pending',
  avatar_url     MEDIUMTEXT   NULL DEFAULT NULL,
  created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
  INDEX idx_institution (institution_id),
  INDEX idx_status (status)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- CLASSES
-- ──────────────────────────────────────────────────────────
CREATE TABLE classes (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  teacher_id     INT UNSIGNED NOT NULL,
  institution_id INT UNSIGNED NOT NULL,
  name           VARCHAR(120) NOT NULL,
  section        VARCHAR(20),
  year           SMALLINT,
  created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (teacher_id)     REFERENCES teachers(id)     ON DELETE CASCADE,
  FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
  INDEX idx_teacher (teacher_id)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- SUBJECTS
-- ──────────────────────────────────────────────────────────
CREATE TABLE subjects (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  class_id   INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED NOT NULL,
  name       VARCHAR(191) NOT NULL,
  code       VARCHAR(30),
  created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (class_id)   REFERENCES classes(id)  ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
  INDEX idx_class   (class_id),
  INDEX idx_teacher (teacher_id)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- STUDENTS
-- ──────────────────────────────────────────────────────────
CREATE TABLE students (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  institution_id INT UNSIGNED NOT NULL,
  class_id       INT UNSIGNED NULL DEFAULT NULL,  -- assigned after registration if unknown
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(191) NOT NULL UNIQUE,
  roll_number            VARCHAR(40),
  password_hash          VARCHAR(255) NOT NULL,
  created_by_teacher_id  INT UNSIGNED NULL DEFAULT NULL,
  is_teacher_created     TINYINT(1)   NOT NULL DEFAULT 0,
  avatar_url             MEDIUMTEXT   NULL DEFAULT NULL,
  created_at             TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (institution_id)        REFERENCES institutions(id) ON DELETE CASCADE,
  FOREIGN KEY (class_id)              REFERENCES classes(id)      ON DELETE CASCADE,
  FOREIGN KEY (created_by_teacher_id) REFERENCES teachers(id)     ON DELETE SET NULL,
  INDEX idx_class           (class_id),
  INDEX idx_institution     (institution_id),
  INDEX idx_teacher_created (created_by_teacher_id)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- QUESTION BANK
-- ──────────────────────────────────────────────────────────
CREATE TABLE questions (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  teacher_id   INT UNSIGNED NOT NULL,
  subject_id   INT UNSIGNED,
  type         ENUM('mcq','short','long','true_false') NOT NULL DEFAULT 'mcq',
  text         TEXT         NOT NULL,
  option_a     TEXT,
  option_b     TEXT,
  option_c     TEXT,
  option_d     TEXT,
  correct_ans  VARCHAR(10),
  marks        DECIMAL(5,2) NOT NULL DEFAULT 1,
  difficulty   ENUM('easy','medium','hard') DEFAULT 'medium',
  tags         VARCHAR(255),
  created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id)  ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id)  ON DELETE SET NULL,
  INDEX idx_teacher (teacher_id),
  INDEX idx_subject (subject_id),
  INDEX idx_type    (type)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- EXAMS
-- ──────────────────────────────────────────────────────────
CREATE TABLE exams (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  teacher_id      INT UNSIGNED NOT NULL,
  subject_id      INT UNSIGNED NOT NULL,
  class_id        INT UNSIGNED NOT NULL,
  title           VARCHAR(255) NOT NULL,
  description     TEXT,
  code            VARCHAR(10)  NOT NULL UNIQUE,
  duration_mins   SMALLINT     NOT NULL DEFAULT 60,
  total_marks     DECIMAL(7,2) NOT NULL DEFAULT 100,
  passing_marks   DECIMAL(7,2) NOT NULL DEFAULT 40,
  status          ENUM('draft','upcoming','live','evaluation','published') DEFAULT 'draft',
  scheduled_at    DATETIME,
  started_at      DATETIME,
  ended_at        DATETIME,
  shuffle_q       TINYINT(1)   DEFAULT 1,
  shuffle_opts    TINYINT(1)   DEFAULT 1,
  allow_review    TINYINT(1)   DEFAULT 0,
  created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id)  ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id)  ON DELETE CASCADE,
  FOREIGN KEY (class_id)   REFERENCES classes(id)   ON DELETE CASCADE,
  INDEX idx_teacher (teacher_id),
  INDEX idx_subject (subject_id),
  INDEX idx_class   (class_id),
  INDEX idx_status  (status),
  INDEX idx_code    (code)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- EXAM ↔ QUESTIONS (junction)
-- ──────────────────────────────────────────────────────────
CREATE TABLE exam_questions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id     INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  order_no    SMALLINT     NOT NULL DEFAULT 0,
  marks       DECIMAL(5,2),            -- override per-exam
  UNIQUE KEY uk_exam_q (exam_id, question_id),
  FOREIGN KEY (exam_id)     REFERENCES exams(id)     ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  INDEX idx_exam (exam_id)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- ATTEMPTS
-- ──────────────────────────────────────────────────────────
CREATE TABLE attempts (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id          INT UNSIGNED NOT NULL,
  student_id       INT UNSIGNED NOT NULL,
  question_order   JSON,                -- shuffled question_id array
  started_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at     DATETIME,
  auto_submitted   TINYINT(1)   DEFAULT 0,
  ip_address       VARCHAR(45),
  tab_switches     SMALLINT     DEFAULT 0,
  total_marks      DECIMAL(7,2),
  obtained_marks   DECIMAL(7,2),
  percentage       DECIMAL(5,2),
  student_rank     SMALLINT,
  status           ENUM('ongoing','submitted','evaluated','published') DEFAULT 'ongoing',
  UNIQUE KEY uk_attempt (exam_id, student_id),
  FOREIGN KEY (exam_id)    REFERENCES exams(id)    ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  INDEX idx_exam    (exam_id),
  INDEX idx_student (student_id),
  INDEX idx_status  (status)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- ANSWERS
-- ──────────────────────────────────────────────────────────
CREATE TABLE answers (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id      INT UNSIGNED NOT NULL,
  question_id     INT UNSIGNED NOT NULL,
  student_id      INT UNSIGNED NOT NULL,
  selected_option VARCHAR(10),
  text_answer     TEXT,
  is_correct      TINYINT(1),
  marks_awarded   DECIMAL(5,2),
  teacher_comment TEXT,
  answered_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_ans (attempt_id, question_id),
  FOREIGN KEY (attempt_id)  REFERENCES attempts(id)  ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id)  REFERENCES students(id)  ON DELETE CASCADE,
  INDEX idx_attempt (attempt_id),
  INDEX idx_student (student_id)
) ENGINE=InnoDB;

-- ──────────────────────────────────────────────────────────
-- SAMPLE SEED DATA
-- ──────────────────────────────────────────────────────────
INSERT INTO admins (name, email, password_hash) VALUES
('Super Admin', 'admin@examflow.com', '$2b$10$YourHashedPasswordHere');

INSERT INTO institutions (admin_id, name, code, address) VALUES
(1, 'Demo University', 'DEMOUNIV', '123 Campus Road, Mumbai');

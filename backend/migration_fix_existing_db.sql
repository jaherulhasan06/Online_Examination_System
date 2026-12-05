-- Run ONCE against an existing `examflow` database created from the old schema.sql
-- (fresh installs do not need this — schema.sql already contains these fixes).
USE `examflow`;

-- 1) Institution logos are uploaded as base64 data URIs, which do not fit in VARCHAR(512)
ALTER TABLE institutions MODIFY logo_url MEDIUMTEXT NULL DEFAULT NULL;

-- 2) Deleting a class must not delete its students (they become "Unassigned")
ALTER TABLE students DROP FOREIGN KEY students_ibfk_2;
ALTER TABLE students ADD CONSTRAINT students_ibfk_2
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL;

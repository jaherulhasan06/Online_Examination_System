require('dotenv').config();
const bcrypt = require('bcryptjs');
const db     = require('../config/db');

async function seed() {
  console.log('🌱  Seeding ExamFlow database…');

  // Admin — ON DUPLICATE KEY so re-running seed always resets the hash correctly
  const adminHash = await bcrypt.hash('admin123', 10);
  await db.query(
    `INSERT INTO admins (id, name, email, password_hash) VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
    ['Super Admin', 'admin@examflow.com', adminHash]
  );
  console.log('✅  Admin: admin@examflow.com / admin123');

  // Institution
  await db.query(
    'INSERT IGNORE INTO institutions (id, admin_id, name, code, address) VALUES (1, 1, ?, ?, ?)',
    ['Demo University', 'DEMOUNIV', '123 Campus Road, Mumbai']
  );

  // Teacher
  const teacherHash = await bcrypt.hash('teacher123', 10);
  await db.query(
    'INSERT IGNORE INTO teachers (id, institution_id, name, email, password_hash, status) VALUES (1, 1, ?, ?, ?, "approved")',
    ['Prof. Alice Smith', 'teacher@examflow.com', teacherHash]
  );
  console.log('✅  Teacher: teacher@examflow.com / teacher123');

  // Class
  await db.query(
    'INSERT IGNORE INTO classes (id, teacher_id, institution_id, name, section, year) VALUES (1, 1, 1, ?, ?, ?)',
    ['Computer Science', 'A', 2024]
  );

  // Subject
  await db.query(
    'INSERT IGNORE INTO subjects (id, class_id, teacher_id, name, code) VALUES (1, 1, 1, ?, ?)',
    ['Object Oriented Programming', 'CS301']
  );

  // Student — must be created by teacher (is_teacher_created=1)
  const studentHash = await bcrypt.hash('student123', 10);
  await db.query(
    `INSERT INTO students (id, institution_id, class_id, name, email, roll_number, password_hash, created_by_teacher_id, is_teacher_created)
     VALUES (1, 1, 1, ?, ?, ?, ?, 1, 1)
     ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash), is_teacher_created=1, created_by_teacher_id=1`,
    ['John Doe', 'student@examflow.com', '2024CS001', studentHash]
  );
  console.log('✅  Student: student@examflow.com / student123 (created by teacher)');

  // Questions
  const questions = [
    ['mcq',  'Which of the following is a feature of OOP?',   'Encapsulation', 'Compilation', 'Interpretation', 'Linking', 'a', 2, 'easy',   'oop,basics'],
    ['mcq',  'What does the "super" keyword refer to?',        'Parent class',  'Child class', 'Interface',       'Object', 'a', 2, 'medium', 'inheritance'],
    ['mcq',  'Which access modifier restricts to the same class?', 'private',  'public',      'protected',       'default','a', 2, 'easy',   'access'],
    ['mcq',  'What is polymorphism?',     'Same name, different behavior', 'Same behavior', 'Only one form', 'None', 'a', 3, 'medium', 'polymorphism'],
    ['mcq',  'Abstract class can be instantiated?', 'True', 'False', null, null, 'b', 1, 'easy', 'abstract'],
    ['short','Explain the concept of inheritance in OOP.', null, null, null, null, null, 5, 'medium', 'inheritance'],
    ['long', 'Write a Java class demonstrating encapsulation with getters and setters.', null, null, null, null, null, 10, 'hard', 'encapsulation,java'],
  ];

  for (const [type, text, a, b, c, d, correct, marks, diff, tags] of questions) {
    await db.query(
      `INSERT IGNORE INTO questions (teacher_id, subject_id, type, text, option_a, option_b, option_c, option_d, correct_ans, marks, difficulty, tags)
       VALUES (1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [type, text, a, b, c, d, correct, marks, diff, tags]
    );
  }
  console.log('✅  7 sample questions added');

  // Exam
  const { v4: uuidv4 } = require('uuid');
  const code = 'DEMO2024';
  await db.query(
    `INSERT IGNORE INTO exams (id, teacher_id, subject_id, class_id, title, description, code, duration_mins, total_marks, passing_marks, status, shuffle_q, shuffle_opts, allow_review)
     VALUES (1, 1, 1, 1, ?, ?, ?, 30, 25, 12, 'upcoming', 1, 1, 1)`,
    ['OOP Midterm Exam', 'Mid-semester examination for OOP course', code]
  );

  // Link questions to exam
  const [qs] = await db.query('SELECT id FROM questions WHERE teacher_id=1 ORDER BY id');
  for (let i = 0; i < qs.length; i++) {
    await db.query(
      'INSERT IGNORE INTO exam_questions (exam_id, question_id, order_no) VALUES (1, ?, ?)',
      [qs[i].id, i + 1]
    );
  }

  console.log(`✅  Sample exam: "${code}" (status: upcoming)`);
  console.log('\n🎉  Seeding complete! You can now log in with the credentials above.');
  process.exit(0);
}

seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });

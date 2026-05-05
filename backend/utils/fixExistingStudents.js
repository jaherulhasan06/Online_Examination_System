/**
 * Run: node utils/fixExistingStudents.js
 * Marks all existing students as teacher-created so they can log in.
 * Use this once after upgrading to v2.
 */
require('dotenv').config();
const db = require('../config/db');

async function fix() {
  // Mark all existing students created_by_teacher_id=1 (first teacher) and is_teacher_created=1
  const [[teacher]] = await db.query('SELECT id FROM teachers WHERE status="approved" LIMIT 1');
  if (!teacher) { console.log('No approved teacher found. Run seed first.'); process.exit(1); }

  const [result] = await db.query(
    'UPDATE students SET is_teacher_created=1, created_by_teacher_id=? WHERE is_teacher_created=0',
    [teacher.id]
  );
  console.log(`✅  Fixed ${result.affectedRows} existing students → marked as teacher-created (teacher id: ${teacher.id})`);
  process.exit(0);
}

fix().catch(err => { console.error('Error:', err.message); process.exit(1); });

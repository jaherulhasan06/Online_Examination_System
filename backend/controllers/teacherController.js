const bcrypt = require('bcryptjs');
const db   = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Total marks = sum of question marks (per-exam override wins over bank value)
const recalcExamTotal = async (examId) => {
  await db.query(
    `UPDATE exams SET total_marks = (
       SELECT COALESCE(SUM(COALESCE(eq.marks, q.marks)), 0)
       FROM exam_questions eq JOIN questions q ON q.id = eq.question_id
       WHERE eq.exam_id = ?) WHERE id = ?`, [examId, examId]);
};

// ── DASHBOARD ─────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  const tid = req.user.id;
  try {
    const [[{ classes }]]   = await db.query('SELECT COUNT(*) AS classes FROM classes WHERE teacher_id=?', [tid]);
    const [[{ subjects }]]  = await db.query('SELECT COUNT(*) AS subjects FROM subjects WHERE teacher_id=?', [tid]);
    const [[{ exams }]]     = await db.query('SELECT COUNT(*) AS exams FROM exams WHERE teacher_id=?', [tid]);
    const [[{ questions }]] = await db.query('SELECT COUNT(*) AS questions FROM questions WHERE teacher_id=?', [tid]);
    const [recent_exams]    = await db.query(
      `SELECT e.id, e.title, e.code, e.status, e.scheduled_at, e.duration_mins,
              s.name AS subject_name, c.name AS class_name,
              COUNT(DISTINCT a.id) AS attempt_count
       FROM exams e
       JOIN subjects s ON e.subject_id=s.id
       JOIN classes c ON e.class_id=c.id
       LEFT JOIN attempts a ON a.exam_id=e.id
       WHERE e.teacher_id=?
       GROUP BY e.id ORDER BY e.created_at DESC LIMIT 5`, [tid]
    );
    res.json({ stats: { classes, subjects, exams, questions }, recent_exams });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── CLASSES ───────────────────────────────────────────────
exports.getClasses = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.*, COUNT(DISTINCT s.id) AS student_count, COUNT(DISTINCT sub.id) AS subject_count
       FROM classes c
       LEFT JOIN students s ON s.class_id=c.id
       LEFT JOIN subjects sub ON sub.class_id=c.id
       WHERE c.teacher_id=?
       GROUP BY c.id ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.createClass = async (req, res) => {
  const { name, section, year } = req.body;
  if (!name) return res.status(400).json({ error: 'Class name required' });
  try {
    const [r] = await db.query(
      'INSERT INTO classes (teacher_id, institution_id, name, section, year) VALUES (?,?,?,?,?)',
      [req.user.id, req.user.institution_id, name, section || null, year || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Class created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.updateClass = async (req, res) => {
  const { name, section, year } = req.body;
  try {
    await db.query(
      'UPDATE classes SET name=?, section=?, year=? WHERE id=? AND teacher_id=?',
      [name, section, year, req.params.id, req.user.id]
    );
    res.json({ message: 'Class updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.deleteClass = async (req, res) => {
  try {
    await db.query('DELETE FROM classes WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Class deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── SUBJECTS ──────────────────────────────────────────────
exports.getSubjects = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT sub.*, sub.class_id, c.name AS class_name, COUNT(DISTINCT e.id) AS exam_count
       FROM subjects sub
       JOIN classes c ON sub.class_id=c.id
       LEFT JOIN exams e ON e.subject_id=sub.id
       WHERE sub.teacher_id=?
       GROUP BY sub.id ORDER BY sub.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.createSubject = async (req, res) => {
  const { class_id, name, code } = req.body;
  if (!class_id || !name) return res.status(400).json({ error: 'class_id and name required' });
  try {
    // ensure teacher owns the class
    const [[cls]] = await db.query('SELECT id FROM classes WHERE id=? AND teacher_id=?', [class_id, req.user.id]);
    if (!cls) return res.status(403).json({ error: 'Class not found or not yours' });
    const [r] = await db.query(
      'INSERT INTO subjects (class_id, teacher_id, name, code) VALUES (?,?,?,?)',
      [class_id, req.user.id, name, code || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Subject created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── QUESTIONS ─────────────────────────────────────────────
exports.getQuestions = async (req, res) => {
  const { subject_id, type, difficulty, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  const where  = ['q.teacher_id=?'];
  const params = [req.user.id];
  if (subject_id)  { where.push('q.subject_id=?');  params.push(subject_id);  }
  if (type)        { where.push('q.type=?');         params.push(type);        }
  if (difficulty)  { where.push('q.difficulty=?');   params.push(difficulty);  }
  try {
    const [rows] = await db.query(
      `SELECT q.*, s.name AS subject_name, c.name AS class_name
       FROM questions q
       LEFT JOIN subjects s ON q.subject_id=s.id
       LEFT JOIN classes c ON s.class_id=c.id
       WHERE ${where.join(' AND ')} ORDER BY q.created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM questions q WHERE ${where.join(' AND ')}`, params
    );
    res.json({ data: rows, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.createQuestion = async (req, res) => {
  const { subject_id, type, text, option_a, option_b, option_c, option_d,
          correct_ans, marks, difficulty, tags } = req.body;
  if (!text) return res.status(400).json({ error: 'Question text required' });
  try {
    if (subject_id) {
      const [[sub]] = await db.query('SELECT id FROM subjects WHERE id=? AND teacher_id=?', [subject_id, req.user.id]);
      if (!sub) return res.status(403).json({ error: 'Subject not found or not yours' });
    }
    const [r] = await db.query(
      `INSERT INTO questions (teacher_id,subject_id,type,text,option_a,option_b,option_c,option_d,
       correct_ans,marks,difficulty,tags) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [req.user.id, subject_id || null, type || 'mcq', text,
       option_a || null, option_b || null, option_c || null, option_d || null,
       correct_ans || null, marks || 1, difficulty || 'medium', tags || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Question created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.updateQuestion = async (req, res) => {
  const { type, text, option_a, option_b, option_c, option_d, correct_ans, marks, difficulty, tags } = req.body;
  try {
    await db.query(
      `UPDATE questions SET type=?,text=?,option_a=?,option_b=?,option_c=?,option_d=?,
       correct_ans=?,marks=?,difficulty=?,tags=? WHERE id=? AND teacher_id=?`,
      [type, text, option_a, option_b, option_c, option_d, correct_ans, marks, difficulty, tags, req.params.id, req.user.id]
    );
    const [ex] = await db.query('SELECT exam_id FROM exam_questions WHERE question_id=?', [req.params.id]);
    for (const { exam_id } of ex) await recalcExamTotal(exam_id);
    res.json({ message: 'Question updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.deleteQuestion = async (req, res) => {
  try {
    const [ex] = await db.query(
      `SELECT eq.exam_id FROM exam_questions eq JOIN questions q ON q.id=eq.question_id
       WHERE q.id=? AND q.teacher_id=?`, [req.params.id, req.user.id]);
    await db.query('DELETE FROM questions WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    for (const { exam_id } of ex) await recalcExamTotal(exam_id);
    res.json({ message: 'Question deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── BULK CSV IMPORT ────────────────────────────────────────
exports.importQuestionsCSV = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'CSV file required' });
  const csv = require('csv-parser');
  const stream = require('stream');
  const rows = [];
  const s = new stream.Readable();
  s.push(req.file.buffer);
  s.push(null);
  s.pipe(csv())
    .on('data', row => rows.push(row))
    .on('error', () => res.status(400).json({ error: 'Could not read CSV file' }))
    .on('end', async () => {
      try {
        const [mySubjects] = await db.query('SELECT id FROM subjects WHERE teacher_id=?', [req.user.id]);
        const mine = new Set(mySubjects.map(r => String(r.id)));
        const validTypes = ['mcq', 'short', 'long', 'true_false'];
        const validDiff  = ['easy', 'medium', 'hard'];
        let inserted = 0, skipped = 0;
        for (const row of rows) {
          if (!row.text) { skipped++; continue; }
          const type = validTypes.includes(row.type) ? row.type : 'mcq';
          const diff = validDiff.includes(row.difficulty) ? row.difficulty : 'medium';
          const subj = row.subject_id && mine.has(String(row.subject_id)) ? row.subject_id : null;
          await db.query(
            `INSERT INTO questions (teacher_id,subject_id,type,text,option_a,option_b,option_c,option_d,correct_ans,marks,difficulty,tags)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
            [req.user.id, subj, type, row.text,
             row.option_a || null, row.option_b || null, row.option_c || null, row.option_d || null,
             row.correct_ans || null, parseFloat(row.marks) || 1, diff, row.tags || null]
          );
          inserted++;
        }
        res.json({ message: `${inserted} questions imported${skipped ? `, ${skipped} skipped` : ''}` });
      } catch (err) { res.status(500).json({ error: err.message }); }
    });
};

// ── EXAMS ─────────────────────────────────────────────────
exports.getExams = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT e.*, s.name AS subject_name, c.name AS class_name,
              COUNT(DISTINCT a.id) AS attempt_count,
              COUNT(DISTINCT eq.id) AS question_count
       FROM exams e
       JOIN subjects s ON e.subject_id=s.id
       JOIN classes c ON e.class_id=c.id
       LEFT JOIN attempts a ON a.exam_id=e.id
       LEFT JOIN exam_questions eq ON eq.exam_id=e.id
       WHERE e.teacher_id=?
       GROUP BY e.id ORDER BY e.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.createExam = async (req, res) => {
  const { subject_id, class_id, title, description, duration_mins,
          passing_marks, scheduled_at, shuffle_q, shuffle_opts, allow_review } = req.body;
  if (!subject_id || !class_id || !title)
    return res.status(400).json({ error: 'subject_id, class_id, title required' });
  try {
    // validate ownership
    const [[sub]] = await db.query(
      'SELECT id FROM subjects WHERE id=? AND teacher_id=?', [subject_id, req.user.id]
    );
    if (!sub) return res.status(403).json({ error: 'Subject not found or not yours' });
    const [[cls]] = await db.query(
      'SELECT id FROM classes WHERE id=? AND teacher_id=?', [class_id, req.user.id]
    );
    if (!cls) return res.status(403).json({ error: 'Class not found or not yours' });
    const code = uuidv4().replace(/-/g, '').substring(0, 8).toUpperCase();
    const [r] = await db.query(
      `INSERT INTO exams (teacher_id,subject_id,class_id,title,description,code,duration_mins,
       total_marks,passing_marks,scheduled_at,shuffle_q,shuffle_opts,allow_review)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [req.user.id, subject_id, class_id, title, description || null, code,
       duration_mins || 60, 0, passing_marks || 40,
       scheduled_at || null, shuffle_q ?? 1, shuffle_opts ?? 1, allow_review ?? 0]
    );
    res.status(201).json({ id: r.insertId, code, message: 'Exam created' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.updateExam = async (req, res) => {
  const allowed = ['title','description','duration_mins','passing_marks',
                   'scheduled_at','shuffle_q','shuffle_opts','allow_review'];
  const fields  = [];
  const values  = [];
  allowed.forEach(k => { if (req.body[k] !== undefined) { fields.push(`${k}=?`); values.push(req.body[k]); } });
  if (!fields.length) return res.status(400).json({ error: 'No fields to update' });
  try {
    await db.query(
      `UPDATE exams SET ${fields.join(',')} WHERE id=? AND teacher_id=?`,
      [...values, req.params.id, req.user.id]
    );
    res.json({ message: 'Exam updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── ADD QUESTIONS TO EXAM ─────────────────────────────────
exports.addExamQuestions = async (req, res) => {
  const { question_ids } = req.body;
  const exam_id = req.params.id;
  if (!Array.isArray(question_ids) || !question_ids.length)
    return res.status(400).json({ error: 'question_ids array required' });
  try {
    const [[exam]] = await db.query('SELECT id FROM exams WHERE id=? AND teacher_id=?', [exam_id, req.user.id]);
    if (!exam) return res.status(403).json({ error: 'Exam not found or not yours' });
    // Only questions that belong to this teacher may be added
    const [owned] = await db.query(
      'SELECT id FROM questions WHERE teacher_id=? AND id IN (?)', [req.user.id, question_ids]
    );
    const ownedIds = owned.map(r => r.id);
    if (!ownedIds.length) return res.status(400).json({ error: 'No valid questions selected' });
    const [[{ max_order }]] = await db.query(
      'SELECT COALESCE(MAX(order_no),0) AS max_order FROM exam_questions WHERE exam_id=?', [exam_id]
    );
    const values = ownedIds.map((qid, i) => [exam_id, qid, max_order + i + 1]);
    const [ins] = await db.query(
      'INSERT IGNORE INTO exam_questions (exam_id, question_id, order_no) VALUES ?', [values]
    );
    await recalcExamTotal(exam_id);
    res.json({ message: `${ins.affectedRows} questions added` });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.removeExamQuestion = async (req, res) => {
  const { exam_id, question_id } = req.params;
  try {
    const [[exam]] = await db.query('SELECT id FROM exams WHERE id=? AND teacher_id=?', [exam_id, req.user.id]);
    if (!exam) return res.status(403).json({ error: 'Unauthorized' });
    await db.query('DELETE FROM exam_questions WHERE exam_id=? AND question_id=?', [exam_id, question_id]);
    await recalcExamTotal(exam_id);
    res.json({ message: 'Question removed from exam' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── CHANGE EXAM STATUS ────────────────────────────────────
exports.updateExamStatus = async (req, res) => {
  const { status } = req.body;
  const valid = ['draft','upcoming','live','evaluation','published'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  try {
    const [[exam]] = await db.query('SELECT * FROM exams WHERE id=? AND teacher_id=?', [req.params.id, req.user.id]);
    if (!exam) return res.status(403).json({ error: 'Exam not found or not yours' });
    if (status === 'live') {
      const [[{ qc }]] = await db.query('SELECT COUNT(*) AS qc FROM exam_questions WHERE exam_id=?', [exam.id]);
      if (!qc) return res.status(400).json({ error: 'Add at least one question before making the exam live' });
    }
    const extra = {};
    if (status === 'live' && !exam.started_at) extra.started_at = new Date();
    if (status === 'evaluation') extra.ended_at = new Date();
    await db.query(
      `UPDATE exams SET status=? ${Object.keys(extra).map(k => `, ${k}=?`).join('')} WHERE id=?`,
      [status, ...Object.values(extra), req.params.id]
    );
    res.json({ message: `Exam status updated to ${status}` });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── EVALUATION ────────────────────────────────────────────
exports.getAttemptForEvaluation = async (req, res) => {
  const { exam_id } = req.params;
  try {
    const [[exam]] = await db.query('SELECT id FROM exams WHERE id=? AND teacher_id=?', [exam_id, req.user.id]);
    if (!exam) return res.status(403).json({ error: 'Unauthorized' });
    const [attempts] = await db.query(
      `SELECT a.*, a.exam_id, s.name AS student_name, s.roll_number
       FROM attempts a JOIN students s ON a.student_id=s.id
       WHERE a.exam_id=? ORDER BY a.submitted_at ASC`,
      [exam_id]
    );
    res.json(attempts);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.getAttemptAnswers = async (req, res) => {
  const { attempt_id } = req.params;
  try {
    const [[attempt]] = await db.query(
      `SELECT a.*, a.exam_id, e.teacher_id FROM attempts a JOIN exams e ON a.exam_id=e.id WHERE a.id=?`, [attempt_id]
    );
    if (!attempt || attempt.teacher_id !== req.user.id)
      return res.status(403).json({ error: 'Unauthorized' });
    const [answers] = await db.query(
      `SELECT ans.*, q.text, q.type, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_ans,
              COALESCE(eq.marks, q.marks) AS marks
       FROM answers ans
       JOIN questions q ON ans.question_id=q.id
       LEFT JOIN exam_questions eq ON eq.exam_id=? AND eq.question_id=q.id
       WHERE ans.attempt_id=? ORDER BY ans.id`,
      [attempt.exam_id, attempt_id]
    );
    res.json({ attempt, answers });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.gradeAnswer = async (req, res) => {
  const { answer_id } = req.params;
  const { marks_awarded, teacher_comment } = req.body;
  try {
    const [[row]] = await db.query(
      `SELECT ans.id, ans.attempt_id, e.teacher_id, COALESCE(eq.marks, q.marks) AS max_marks
       FROM answers ans
       JOIN attempts a ON ans.attempt_id=a.id
       JOIN exams e    ON a.exam_id=e.id
       JOIN questions q ON ans.question_id=q.id
       LEFT JOIN exam_questions eq ON eq.exam_id=e.id AND eq.question_id=q.id
       WHERE ans.id=?`, [answer_id]
    );
    if (!row || row.teacher_id !== req.user.id)
      return res.status(403).json({ error: 'Unauthorized' });
    const marks = parseFloat(marks_awarded);
    if (Number.isNaN(marks) || marks < 0 || marks > parseFloat(row.max_marks))
      return res.status(400).json({ error: `Marks must be between 0 and ${row.max_marks}` });
    await db.query(
      'UPDATE answers SET marks_awarded=?, teacher_comment=? WHERE id=?',
      [marks, teacher_comment || null, answer_id]
    );
    await db.query(
      `UPDATE attempts SET status='evaluated' WHERE id=? AND status='submitted'`, [row.attempt_id]
    );
    res.json({ message: 'Answer graded' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.publishResults = async (req, res) => {
  const { exam_id } = req.params;
  try {
    const [[exam]] = await db.query('SELECT id FROM exams WHERE id=? AND teacher_id=?', [exam_id, req.user.id]);
    if (!exam) return res.status(403).json({ error: 'Unauthorized' });

    // Calculate total marks for all submitted attempts
    const [attempts] = await db.query(
      `SELECT a.id, a.student_id, COALESCE(SUM(ans.marks_awarded), 0) AS total
       FROM attempts a LEFT JOIN answers ans ON ans.attempt_id=a.id
       WHERE a.exam_id=? AND a.status IN ('submitted','evaluated','ongoing')
       GROUP BY a.id`,
      [exam_id]
    );

    if (!attempts.length)
      return res.status(400).json({ error: 'No submissions found to publish. Students must submit the exam first.' });

    // Sort by total desc to assign ranks
    attempts.sort((a, b) => b.total - a.total);
    const [[{ total_marks }]] = await db.query('SELECT total_marks FROM exams WHERE id=?', [exam_id]);

    // Competition ranking: equal marks share a rank (1,2,2,4)
    let rank = 0, prevTotal = null;
    for (let i = 0; i < attempts.length; i++) {
      const total = parseFloat(attempts[i].total);
      if (prevTotal === null || total !== prevTotal) rank = i + 1;
      prevTotal = total;
      const pct = parseFloat(total_marks) > 0 ? (total / parseFloat(total_marks)) * 100 : 0;
      await db.query(
        `UPDATE attempts SET obtained_marks=?, percentage=?, student_rank=?, status="published",
                total_marks=?, submitted_at=COALESCE(submitted_at, NOW()) WHERE id=?`,
        [total, Math.min(pct, 999.99).toFixed(2), rank, total_marks, attempts[i].id]
      );
    }
    await db.query('UPDATE exams SET status="published" WHERE id=?', [exam_id]);
    res.json({ message: `Results published for ${attempts.length} students` });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── ANALYTICS ─────────────────────────────────────────────
exports.getExamAnalytics = async (req, res) => {
  const { exam_id } = req.params;
  try {
    const [[exam]] = await db.query(
      `SELECT e.*, s.name AS subject_name, c.name AS class_name, i.name AS institution_name
       FROM exams e
       JOIN subjects s ON e.subject_id=s.id
       JOIN classes c ON e.class_id=c.id
       JOIN institutions i ON c.institution_id=i.id
       WHERE e.id=? AND e.teacher_id=?`,
      [exam_id, req.user.id]
    );
    if (!exam) return res.status(403).json({ error: 'Unauthorized' });
    const [[stats]] = await db.query(
      `SELECT COUNT(*) AS total, AVG(percentage) AS avg_pct,
              MAX(obtained_marks) AS highest, MIN(obtained_marks) AS lowest,
              SUM(CASE WHEN obtained_marks >= ? THEN 1 ELSE 0 END) AS passed
       FROM attempts WHERE exam_id=? AND status='published'`,
      [exam.passing_marks, exam_id]
    );
    const [distribution] = await db.query(
      `SELECT CASE
         WHEN percentage >= 90 THEN 'A+'
         WHEN percentage >= 80 THEN 'A'
         WHEN percentage >= 70 THEN 'B'
         WHEN percentage >= 60 THEN 'C'
         WHEN percentage >= 50 THEN 'D'
         ELSE 'F'
       END AS grade, COUNT(*) AS count
       FROM attempts WHERE exam_id=? AND status='published'
       GROUP BY grade ORDER BY grade`,
      [exam_id]
    );
    const [ranklist] = await db.query(
      `SELECT a.student_rank, a.obtained_marks, a.percentage, a.tab_switches, s.name, s.roll_number
       FROM attempts a JOIN students s ON a.student_id=s.id
       WHERE a.exam_id=? AND a.status='published'
       ORDER BY a.student_rank ASC LIMIT 50`,
      [exam_id]
    );
    const pass_pct = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : 0;
    res.json({ exam, stats: { ...stats, pass_pct }, distribution, ranklist });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── STUDENTS IN CLASS ─────────────────────────────────────
exports.getClassStudents = async (req, res) => {
  const { class_id } = req.params;
  try {
    const [[cls]] = await db.query('SELECT id FROM classes WHERE id=? AND teacher_id=?', [class_id, req.user.id]);
    if (!cls) return res.status(403).json({ error: 'Unauthorized' });
    const [rows] = await db.query(
      'SELECT id, name, email, roll_number, created_at FROM students WHERE class_id=? ORDER BY name',
      [class_id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ═══════════════════════════════════════════════════════════
// TEACHER STUDENT MANAGEMENT
// ═══════════════════════════════════════════════════════════

// ── List students the teacher created ────────────────────
exports.getMyStudents = async (req, res) => {
  const tid = req.user.id;
  const { class_id, page = 1, limit = 30 } = req.query;
  const offset = (page - 1) * limit;
  const where  = ['s.created_by_teacher_id = ?'];
  const params = [tid];
  if (class_id) { where.push('s.class_id = ?'); params.push(class_id); }
  try {
    const [rows] = await db.query(
      `SELECT s.id, s.name, s.email, s.roll_number, s.created_at,
              COALESCE(c.name,'Unassigned') AS class_name, c.id AS class_id
       FROM students s
       LEFT JOIN classes c ON s.class_id = c.id
       WHERE ${where.join(' AND ')}
       ORDER BY s.name
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM students s WHERE ${where.join(' AND ')}`, params
    );
    res.json({ data: rows, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── Create single student ─────────────────────────────────
exports.createStudent = async (req, res) => {
  const { name, email, password, class_id, roll_number } = req.body;
  const tid = req.user.id;
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email, password required' });
  try {
    // Validate class belongs to this teacher
    if (class_id) {
      const [[cls]] = await db.query('SELECT id FROM classes WHERE id=? AND teacher_id=?', [class_id, tid]);
      if (!cls) return res.status(403).json({ error: 'Class not found or not yours' });
    }
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query(
      `INSERT INTO students (institution_id, class_id, name, email, roll_number, password_hash, created_by_teacher_id, is_teacher_created)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [req.user.institution_id, class_id || null, name, email, roll_number || null, hash, tid]
    );
    res.status(201).json({ id: r.insertId, message: 'Student created successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: err.message });
  }
};

// ── Update student ────────────────────────────────────────
exports.updateStudent = async (req, res) => {
  const { name, email, roll_number, class_id, password } = req.body;
  const tid = req.user.id;
  try {
    if (!name || !email) return res.status(400).json({ error: 'name and email required' });
    const [[stu]] = await db.query('SELECT id FROM students WHERE id=? AND created_by_teacher_id=?', [req.params.id, tid]);
    if (!stu) return res.status(403).json({ error: 'Student not found or not yours' });
    if (class_id) {
      const [[cls]] = await db.query('SELECT id FROM classes WHERE id=? AND teacher_id=?', [class_id, tid]);
      if (!cls) return res.status(403).json({ error: 'Class not yours' });
    }
    const fields = ['name=?', 'email=?', 'roll_number=?', 'class_id=?'];
    const values = [name, email, roll_number || null, class_id || null];
    if (password) { fields.push('password_hash=?'); values.push(await bcrypt.hash(password, 10)); }
    await db.query(`UPDATE students SET ${fields.join(',')} WHERE id=?`, [...values, req.params.id]);
    res.json({ message: 'Student updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already in use' });
    res.status(500).json({ error: err.message });
  }
};

// ── Delete student ────────────────────────────────────────
exports.deleteStudent = async (req, res) => {
  const tid = req.user.id;
  try {
    const [[stu]] = await db.query('SELECT id FROM students WHERE id=? AND created_by_teacher_id=?', [req.params.id, tid]);
    if (!stu) return res.status(403).json({ error: 'Student not found or not yours' });
    await db.query('DELETE FROM students WHERE id=?', [req.params.id]);
    res.json({ message: 'Student deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── Bulk CSV import ───────────────────────────────────────
// CSV format: name,email,class_name,roll_no,password
exports.importStudentsCSV = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'CSV file required' });
  const csv    = require('csv-parser');
  const stream = require('stream');
  const tid    = req.user.id;
  const rows   = [];
  const s = new stream.Readable();
  s.push(req.file.buffer); s.push(null);
  s.pipe(csv())
    .on('data', row => rows.push(row))
    .on('error', () => res.status(400).json({ error: 'Could not read CSV file' }))
    .on('end', async () => {
     try {
      let inserted = 0, skipped = 0, errors = [];
      // Pre-fetch teacher's classes for name→id mapping
      const [myClasses] = await db.query(
        'SELECT id, name FROM classes WHERE teacher_id=?', [tid]
      );
      const classMap = {};
      myClasses.forEach(c => { classMap[c.name.toLowerCase().trim()] = c.id; });

      for (const row of rows) {
        const name      = (row.name || '').trim();
        const email     = (row.email || row.username || '').trim();
        const className = (row.class_name || row.class || '').trim().toLowerCase();
        const roll_no   = (row.roll_no || row.roll_number || '').trim();
        const password  = (row.password || '').trim();
        if (!name || !email || !password) { skipped++; continue; }
        const class_id = classMap[className] || null;
        try {
          const hash = await bcrypt.hash(password, 10);
          await db.query(
            `INSERT INTO students (institution_id, class_id, name, email, roll_number, password_hash, created_by_teacher_id, is_teacher_created)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
            [req.user.institution_id, class_id, name, email, roll_no || null, hash, tid]
          );
          inserted++;
        } catch (e) {
          if (e.code === 'ER_DUP_ENTRY') skipped++;
          else errors.push(`${email}: ${e.message}`);
        }
      }
      res.json({ message: `${inserted} students imported, ${skipped} skipped`, errors });
     } catch (err) { res.status(500).json({ error: err.message }); }
    });
};

// ── Reset student password ────────────────────────────────
exports.resetStudentPassword = async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 4) return res.status(400).json({ error: 'Password min 4 chars' });
  const tid = req.user.id;
  try {
    const [[stu]] = await db.query('SELECT id FROM students WHERE id=? AND created_by_teacher_id=?', [req.params.id, tid]);
    if (!stu) return res.status(403).json({ error: 'Student not found or not yours' });
    const hash = await bcrypt.hash(password, 10);
    await db.query('UPDATE students SET password_hash=? WHERE id=?', [hash, req.params.id]);
    res.json({ message: 'Password reset successfully' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

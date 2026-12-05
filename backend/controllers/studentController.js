const db = require('../config/db');

// ── DASHBOARD ─────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  const sid = req.user.id;
  try {
    const [[{ total_exams }]] = await db.query(
      'SELECT COUNT(*) AS total_exams FROM attempts WHERE student_id=?', [sid]
    );
    const [[{ published }]] = await db.query(
      'SELECT COUNT(*) AS published FROM attempts WHERE student_id=? AND status="published"', [sid]
    );
    const [[{ avg_pct }]] = await db.query(
      'SELECT AVG(percentage) AS avg_pct FROM attempts WHERE student_id=? AND status="published"', [sid]
    );
    const [recent] = await db.query(
      `SELECT a.id AS attempt_id, a.status, a.obtained_marks, a.percentage, a.student_rank, a.submitted_at,
              e.title, e.code, e.total_marks, s.name AS subject_name
       FROM attempts a
       JOIN exams e ON a.exam_id=e.id
       JOIN subjects s ON e.subject_id=s.id
       WHERE a.student_id=? ORDER BY a.started_at DESC LIMIT 5`, [sid]
    );
    res.json({ stats: { total_exams, published, avg_pct: parseFloat(avg_pct || 0).toFixed(1) }, recent });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── ENTER EXAM CODE ───────────────────────────────────────
exports.getExamByCode = async (req, res) => {
  const { code } = req.params;
  try {
    const [[exam]] = await db.query(
      `SELECT e.id, e.title, e.description, e.code, e.duration_mins,
              e.total_marks, e.passing_marks, e.status, e.scheduled_at,
              e.class_id, e.teacher_id, c.institution_id,
              s.name AS subject_name,
              c.name AS class_name
       FROM exams e
       JOIN subjects s ON e.subject_id=s.id
       JOIN classes c ON e.class_id=c.id
       WHERE e.code=?`, [code.toUpperCase()]
    );
    if (!exam) return res.status(404).json({ error: 'Exam not found' });

    // Hierarchy check: student must belong to same institution AND class as exam
    const [[student]] = await db.query(
      `SELECT s.id, s.class_id, s.institution_id, s.created_by_teacher_id
       FROM students s WHERE s.id=?`, [req.user.id]
    );

    // Institution must match
    if (parseInt(student.institution_id) !== parseInt(exam.institution_id)) {
      return res.status(403).json({ error: 'Exam belongs to a different institution.' });
    }

    // Class check: if student has a class assigned, it must match exam class
    // If student has NO class yet, allow access (teacher will assign soon)
    if (student.class_id && exam.class_id) {
      if (parseInt(student.class_id) !== parseInt(exam.class_id)) {
        return res.status(403).json({
          error: 'You are not enrolled in this exam class. Contact your teacher to assign you to the correct class.'
        });
      }
    }

    // Teacher check: exam teacher must be the student's teacher
    if (student.created_by_teacher_id && exam.teacher_id) {
      if (parseInt(student.created_by_teacher_id) !== parseInt(exam.teacher_id)) {
        return res.status(403).json({
          error: 'This exam was not created by your teacher. Contact your teacher for the correct exam code.'
        });
      }
    }

    if (exam.status !== 'live')
      return res.status(400).json({ error: `Exam is "${exam.status}" — not live yet. Ask your teacher to start it.` });

    // Check if already attempted
    const [[existing]] = await db.query(
      'SELECT id, status FROM attempts WHERE exam_id=? AND student_id=?', [exam.id, req.user.id]
    );
    if (existing) {
      if (existing.status !== 'ongoing')
        return res.status(400).json({ error: 'You have already submitted this exam' });
      return res.json({ exam, attempt_id: existing.id, resumed: true });
    }

    res.json({ exam, resumed: false });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── OPTION SHUFFLING (deterministic per attempt) ──────────
// Options are shuffled for display, but the server always knows the real key.
// The same attempt + question always yields the same order, so refreshing or
// resuming never reshuffles, and answers can be mapped back for grading.
function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Returns the ORIGINAL option keys in the order they are displayed (a, b, c, d slots).
function optionOrder(attemptId, q, shuffleOpts) {
  const keys = ['a', 'b', 'c', 'd'].filter(k => q[`option_${k}`]);
  if (!shuffleOpts || q.type !== 'mcq') return keys;
  const rand = mulberry32(Number(attemptId) * 100003 + Number(q.id));
  const arr = [...keys];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// helper: fetch questions in stored order, strip correct_ans, apply per-attempt option shuffle
async function getExamQuestions(exam_id, question_order_json, exam, attempt_id) {
  const order = typeof question_order_json === 'string'
    ? JSON.parse(question_order_json) : question_order_json;
  if (!order || !order.length) return [];

  const [rows] = await db.query(
    `SELECT q.id, q.type, q.text, q.option_a, q.option_b, q.option_c, q.option_d,
            COALESCE(eq.marks, q.marks) AS marks, q.difficulty
     FROM questions q
     JOIN exam_questions eq ON eq.question_id=q.id AND eq.exam_id=?
     WHERE q.id IN (?)`,
    [exam_id, order]
  );
  const map = Object.fromEntries(rows.map(r => [r.id, r]));
  let questions = order.filter(id => map[id]).map(id => map[id]);

  if (exam.shuffle_opts) {
    questions = questions.map(q => {
      if (q.type !== 'mcq') return q;
      const keys = optionOrder(attempt_id, q, true);
      const out  = { ...q, option_a: null, option_b: null, option_c: null, option_d: null };
      keys.forEach((origKey, i) => { out[`option_${'abcd'[i]}`] = q[`option_${origKey}`]; });
      return out;
    });
  }
  return questions;
}

// seconds left for an attempt, computed entirely by the DB clock
async function remainingSeconds(attempt_id, duration_mins) {
  const [[r]] = await db.query(
    'SELECT TIMESTAMPDIFF(SECOND, started_at, NOW()) AS elapsed FROM attempts WHERE id=?', [attempt_id]
  );
  return Math.max(0, duration_mins * 60 - (r?.elapsed || 0));
}

// previously-saved answers, with selected options translated to the displayed slot letters
async function getSavedAnswers(attempt_id, exam) {
  const [rows] = await db.query(
    `SELECT ans.question_id, ans.selected_option, ans.text_answer,
            q.id, q.type, q.option_a, q.option_b, q.option_c, q.option_d
     FROM answers ans JOIN questions q ON ans.question_id=q.id
     WHERE ans.attempt_id=?`, [attempt_id]
  );
  const saved = {};
  for (const r of rows) {
    let sel = r.selected_option;
    if (sel && exam.shuffle_opts && r.type === 'mcq') {
      const idx = optionOrder(attempt_id, r, true).indexOf(sel);
      sel = idx >= 0 ? 'abcd'[idx] : sel;
    }
    saved[r.question_id] = { selected_option: sel, text_answer: r.text_answer };
  }
  return saved;
}

// ── START EXAM ────────────────────────────────────────────
exports.startExam = async (req, res) => {
  const { exam_id } = req.body;
  const student_id  = req.user.id;
  const ip_address  = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
                        .split(',')[0].trim().slice(0, 45);

  try {
    const [[exam]] = await db.query('SELECT id, class_id, teacher_id, duration_mins, shuffle_q, shuffle_opts, total_marks FROM exams WHERE id=? AND status="live"', [exam_id]);
    if (!exam) return res.status(404).json({ error: 'Exam not found or not live' });

    // Check class membership — same hierarchy rules as getExamByCode
    const [[student]] = await db.query(
      'SELECT class_id, institution_id, created_by_teacher_id FROM students WHERE id=?', [student_id]
    );
    if (student.class_id && exam.class_id && parseInt(student.class_id) !== parseInt(exam.class_id))
      return res.status(403).json({ error: 'Not enrolled in this exam class' });
    if (student.created_by_teacher_id && exam.teacher_id &&
        parseInt(student.created_by_teacher_id) !== parseInt(exam.teacher_id))
      return res.status(403).json({ error: 'This exam does not belong to your teacher' });

    const resume = async (existing) => {
      if (existing.status !== 'ongoing')
        return res.status(400).json({ error: 'You have already submitted this exam' });
      const questions = await getExamQuestions(exam_id, existing.question_order, exam, existing.id);
      const remaining_secs = await remainingSeconds(existing.id, exam.duration_mins);
      const saved_answers  = await getSavedAnswers(existing.id, exam);
      return res.json({ attempt_id: existing.id, questions, duration_mins: exam.duration_mins,
                        remaining_secs, saved_answers, resumed: true });
    };

    // Existing attempt → resume with the REMAINING time (never a fresh timer)
    const [[existing]] = await db.query(
      'SELECT id, status, question_order FROM attempts WHERE exam_id=? AND student_id=?', [exam_id, student_id]
    );
    if (existing) return resume(existing);

    // Fetch questions and shuffle if needed
    const [qRows] = await db.query(
      'SELECT question_id FROM exam_questions WHERE exam_id=? ORDER BY order_no', [exam_id]
    );
    if (!qRows.length) return res.status(400).json({ error: 'This exam has no questions yet' });
    let qIds = qRows.map(r => r.question_id);
    if (exam.shuffle_q) qIds = shuffle(qIds);

    let r;
    try {
      [r] = await db.query(
        'INSERT INTO attempts (exam_id, student_id, question_order, ip_address) VALUES (?,?,?,?)',
        [exam_id, student_id, JSON.stringify(qIds), ip_address]
      );
    } catch (e) {
      // double-click / two tabs: the unique key stopped a duplicate attempt — resume the first one
      if (e.code === 'ER_DUP_ENTRY') {
        const [[dup]] = await db.query(
          'SELECT id, status, question_order FROM attempts WHERE exam_id=? AND student_id=?', [exam_id, student_id]
        );
        if (dup) return resume(dup);
      }
      throw e;
    }

    const questions = await getExamQuestions(exam_id, JSON.stringify(qIds), exam, r.insertId);
    res.json({ attempt_id: r.insertId, questions, duration_mins: exam.duration_mins,
               remaining_secs: exam.duration_mins * 60, saved_answers: {}, resumed: false });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── SAVE ANSWER ───────────────────────────────────────────
exports.saveAnswer = async (req, res) => {
  const { attempt_id, question_id, selected_option, text_answer } = req.body;
  try {
    // Validate attempt ownership
    const [[attempt]] = await db.query(
      `SELECT a.id, a.exam_id, a.status, e.status AS exam_status, e.duration_mins, e.shuffle_opts,
              TIMESTAMPDIFF(SECOND, a.started_at, NOW()) AS elapsed
       FROM attempts a JOIN exams e ON a.exam_id=e.id
       WHERE a.id=? AND a.student_id=?`, [attempt_id, req.user.id]
    );
    if (!attempt) return res.status(403).json({ error: 'Attempt not found' });
    if (attempt.status !== 'ongoing') return res.status(400).json({ error: 'Exam already submitted' });
    if (attempt.exam_status !== 'live') return res.status(400).json({ error: 'This exam is no longer live' });
    // 30s grace for network latency on the final autosave
    if (attempt.elapsed > attempt.duration_mins * 60 + 30)
      return res.status(400).json({ error: 'Time is up' });

    // Question must belong to this exam
    const [[q]] = await db.query(
      `SELECT q.id, q.type, q.correct_ans, q.option_a, q.option_b, q.option_c, q.option_d,
              COALESCE(eq.marks, q.marks) AS marks
       FROM questions q JOIN exam_questions eq ON eq.question_id=q.id AND eq.exam_id=?
       WHERE q.id=?`, [attempt.exam_id, question_id]
    );
    if (!q) return res.status(400).json({ error: 'Question is not part of this exam' });

    // Translate the displayed slot back to the real option key, then auto-grade
    let realOption = null;
    let is_correct = null;
    let marks_awarded = null;
    if (q.type === 'mcq' || q.type === 'true_false') {
      if (selected_option) {
        const slot = String(selected_option).toLowerCase();
        if (!['a', 'b', 'c', 'd'].includes(slot))
          return res.status(400).json({ error: 'Invalid option' });
        const order = optionOrder(attempt_id, q, !!attempt.shuffle_opts);
        realOption = (attempt.shuffle_opts && q.type === 'mcq')
          ? order['abcd'.indexOf(slot)] : slot;
        if (!realOption) return res.status(400).json({ error: 'Invalid option' });
        is_correct    = realOption === (q.correct_ans || '').toLowerCase() ? 1 : 0;
        marks_awarded = is_correct ? q.marks : 0;
      }
    }

    await db.query(
      `INSERT INTO answers (attempt_id, question_id, student_id, selected_option, text_answer, is_correct, marks_awarded)
       VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE selected_option=VALUES(selected_option), text_answer=VALUES(text_answer),
       is_correct=VALUES(is_correct), marks_awarded=VALUES(marks_awarded)`,
      [attempt_id, question_id, req.user.id, realOption, text_answer || null, is_correct, marks_awarded]
    );
    res.json({ message: 'Answer saved' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── TRACK TAB SWITCH ──────────────────────────────────────
exports.trackTabSwitch = async (req, res) => {
  const { attempt_id } = req.body;
  try {
    const [[attempt]] = await db.query(
      'SELECT id FROM attempts WHERE id=? AND student_id=? AND status="ongoing"', [attempt_id, req.user.id]
    );
    if (!attempt) return res.status(403).json({ error: 'Invalid attempt' });
    await db.query('UPDATE attempts SET tab_switches=tab_switches+1 WHERE id=?', [attempt_id]);
    res.json({ message: 'Tab switch recorded' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── SUBMIT EXAM ───────────────────────────────────────────
exports.submitExam = async (req, res) => {
  const { attempt_id, auto } = req.body;
  try {
    const [[attempt]] = await db.query(
      'SELECT * FROM attempts WHERE id=? AND student_id=?', [attempt_id, req.user.id]
    );
    if (!attempt) return res.status(403).json({ error: 'Attempt not found' });
    if (attempt.status !== 'ongoing') return res.status(400).json({ error: 'Already submitted' });

    // Sum auto-graded marks (MCQ)
    const [[{ auto_marks }]] = await db.query(
      `SELECT COALESCE(SUM(marks_awarded),0) AS auto_marks FROM answers
       WHERE attempt_id=? AND is_correct IS NOT NULL`, [attempt_id]
    );

    await db.query(
      `UPDATE attempts SET status="submitted", submitted_at=NOW(),
       auto_submitted=?, obtained_marks=? WHERE id=?`,
      [auto ? 1 : 0, auto_marks, attempt_id]
    );
    res.json({ message: 'Exam submitted successfully', auto_marks });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── VIEW RESULTS ──────────────────────────────────────────
exports.getResults = async (req, res) => {
  const student_id = req.user.id;
  try {
    const [rows] = await db.query(
      `SELECT a.id AS attempt_id, a.obtained_marks, a.total_marks, a.percentage, a.student_rank,
              a.status, a.submitted_at, a.tab_switches, e.title, e.code, e.passing_marks,
              s.name AS subject_name
       FROM attempts a
       JOIN exams e ON a.exam_id=e.id
       JOIN subjects s ON e.subject_id=s.id
       WHERE a.student_id=? AND a.status='published'
       ORDER BY a.submitted_at DESC`,
      [student_id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.getResultDetail = async (req, res) => {
  const { attempt_id } = req.params;
  try {
    const [[attempt]] = await db.query(
      `SELECT a.*, e.title, e.total_marks, e.passing_marks, e.allow_review,
              s.name AS subject_name, c.name AS class_name
       FROM attempts a
       JOIN exams e ON a.exam_id=e.id
       JOIN subjects s ON e.subject_id=s.id
       JOIN classes c ON e.class_id=c.id
       WHERE a.id=? AND a.student_id=? AND a.status='published'`,
      [attempt_id, req.user.id]
    );
    if (!attempt) return res.status(404).json({ error: 'Result not found or not published' });

    let answers = [];
    if (attempt.allow_review) {
      [answers] = await db.query(
        `SELECT ans.selected_option, ans.text_answer, ans.is_correct, ans.marks_awarded,
                ans.teacher_comment, q.text, q.type, q.option_a, q.option_b, q.option_c,
                q.option_d, q.correct_ans, COALESCE(eq.marks, q.marks) AS marks
         FROM answers ans JOIN questions q ON ans.question_id=q.id
         LEFT JOIN exam_questions eq ON eq.exam_id=? AND eq.question_id=q.id
         WHERE ans.attempt_id=? ORDER BY ans.id`, [attempt.exam_id, attempt_id]
      );
    }
    res.json({ attempt, answers });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── DELETE ACCOUNT (cascade) ──────────────────────────────
exports.deleteAccount = async (req, res) => {
  try {
    await db.query('DELETE FROM students WHERE id=?', [req.user.id]);
    res.json({ message: 'Account deleted successfully' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── STUDENT REPORT CARD (full detail for PDF) ─────────────
exports.getReportCard = async (req, res) => {
  const { attempt_id } = req.params;
  const student_id = req.user.id;
  try {
    // Full attempt with exam, institution, class, subject info
    const [[attempt]] = await db.query(
      `SELECT a.*,
              e.title AS exam_title, e.code AS exam_code, e.total_marks, e.passing_marks,
              e.duration_mins, e.allow_review, e.description AS exam_description,
              s.name AS subject_name, s.code AS subject_code,
              c.name AS class_name, c.section, c.year,
              i.name AS institution_name, i.address AS institution_address, i.logo_url AS institution_logo,
              t.name AS teacher_name,
              st.name AS student_name, st.email AS student_email,
              st.roll_number, st.avatar_url AS student_avatar
       FROM attempts a
       JOIN exams e        ON a.exam_id = e.id
       JOIN subjects s     ON e.subject_id = s.id
       JOIN classes c      ON e.class_id = c.id
       JOIN institutions i ON c.institution_id = i.id
       JOIN teachers t     ON e.teacher_id = t.id
       JOIN students st    ON a.student_id = st.id
       WHERE a.id=? AND a.student_id=? AND a.status='published'`,
      [attempt_id, student_id]
    );
    if (!attempt) return res.status(404).json({ error: 'Result not found or not published' });

    // All answers with question details.
    // Correct answers / question text are only revealed if the teacher enabled review.
    let answers = [];
    if (attempt.allow_review) {
      [answers] = await db.query(
        `SELECT ans.*, q.text AS question_text, q.type, q.option_a, q.option_b, q.option_c,
                q.option_d, q.correct_ans, COALESCE(eq.marks, q.marks) AS max_marks, q.difficulty
         FROM answers ans
         JOIN questions q ON ans.question_id = q.id
         LEFT JOIN exam_questions eq ON eq.exam_id=? AND eq.question_id=q.id
         WHERE ans.attempt_id = ?
         ORDER BY ans.id`,
        [attempt.exam_id, attempt_id]
      );
    }

    // Class rank list for context
    const [ranklist] = await db.query(
      `SELECT a.student_rank, a.obtained_marks, a.percentage, st.name, st.roll_number
       FROM attempts a JOIN students st ON a.student_id=st.id
       WHERE a.exam_id=? AND a.status='published'
       ORDER BY a.student_rank ASC LIMIT 100`,
      [attempt.exam_id]
    );

    // Stats
    const [[classStats]] = await db.query(
      `SELECT COUNT(*) AS total, AVG(percentage) AS avg_pct,
              MAX(obtained_marks) AS highest, MIN(obtained_marks) AS lowest,
              SUM(CASE WHEN obtained_marks >= ? THEN 1 ELSE 0 END) AS passed
       FROM attempts WHERE exam_id=? AND status='published'`,
      [attempt.passing_marks, attempt.exam_id]
    );

    res.json({ attempt, answers, ranklist, classStats });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

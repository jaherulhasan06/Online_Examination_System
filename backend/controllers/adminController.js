const bcrypt = require('bcryptjs');
const db     = require('../config/db');

// ── DASHBOARD STATS ───────────────────────────────────────
exports.getDashboard = async (req, res) => {
  const aid = req.user.id;          // everything is scoped to this admin's institutions
  try {
    const [[{ institutions }]] = await db.query('SELECT COUNT(*) AS institutions FROM institutions WHERE admin_id=?', [aid]);
    const [[{ teachers }]]     = await db.query(
      `SELECT COUNT(*) AS teachers FROM teachers t JOIN institutions i ON t.institution_id=i.id
       WHERE t.status="approved" AND i.admin_id=?`, [aid]);
    const [[{ pending_teachers_count }]] = await db.query(
      `SELECT COUNT(*) AS pending_teachers_count FROM teachers t JOIN institutions i ON t.institution_id=i.id
       WHERE t.status="pending" AND i.admin_id=?`, [aid]);
    const [[{ students }]]     = await db.query(
      `SELECT COUNT(*) AS students FROM students s JOIN institutions i ON s.institution_id=i.id WHERE i.admin_id=?`, [aid]);
    const [[{ exams }]]        = await db.query(
      `SELECT COUNT(*) AS exams FROM exams e JOIN teachers t ON e.teacher_id=t.id
       JOIN institutions i ON t.institution_id=i.id WHERE i.admin_id=?`, [aid]);
    const [pending]            = await db.query(
      `SELECT t.id, t.name, t.email, t.created_at, i.name AS institution_name
       FROM teachers t JOIN institutions i ON t.institution_id=i.id
       WHERE t.status="pending" AND i.admin_id=? ORDER BY t.created_at DESC LIMIT 10`, [aid]
    );
    const [recent_students]    = await db.query(
      `SELECT s.id, s.name, s.email, s.roll_number, s.created_at,
              COALESCE(c.name,'Unassigned') AS class_name, i.name AS institution_name
       FROM students s
       LEFT JOIN classes c ON s.class_id=c.id
       JOIN institutions i ON s.institution_id=i.id
       WHERE i.admin_id=?
       ORDER BY s.created_at DESC LIMIT 10`, [aid]
    );
    res.json({
      stats: { institutions, teachers, students, exams, pending_teachers: pending_teachers_count },
      pending_teachers: pending,
      recent_students
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── INSTITUTIONS ───────────────────────────────────────────
exports.createInstitution = async (req, res) => {
  const { name, code, address, logo_url } = req.body;
  if (!name || !code) return res.status(400).json({ error: 'Name and code required' });
  try {
    const [r] = await db.query(
      'INSERT INTO institutions (admin_id, name, code, address, logo_url) VALUES (?,?,?,?,?)',
      [req.user.id, name, code.toUpperCase(), address || null, logo_url || null]
    );
    res.status(201).json({ id: r.insertId, message: 'Institution created' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Code already exists' });
    res.status(500).json({ error: err.message });
  }
};

exports.getInstitutions = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT i.*, COUNT(DISTINCT t.id) AS teacher_count, COUNT(DISTINCT s.id) AS student_count
       FROM institutions i
       LEFT JOIN teachers t ON t.institution_id = i.id AND t.status='approved'
       LEFT JOIN students s ON s.institution_id = i.id
       WHERE i.admin_id = ?
       GROUP BY i.id ORDER BY i.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── TEACHER APPROVAL ───────────────────────────────────────
exports.approveTeacher = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status))
    return res.status(400).json({ error: 'Status must be approved or rejected' });
  try {
    const [r] = await db.query(
      `UPDATE teachers t JOIN institutions i ON t.institution_id=i.id
       SET t.status=? WHERE t.id=? AND i.admin_id=?`, [status, id, req.user.id]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Teacher not found in your institutions' });
    res.json({ message: `Teacher ${status}` });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.getTeachers = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT t.id, t.name, t.email, t.status, t.created_at, i.name AS institution_name
       FROM teachers t JOIN institutions i ON t.institution_id=i.id
       WHERE i.admin_id=?
       ORDER BY t.created_at DESC`, [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── STUDENT MANAGEMENT ────────────────────────────────────
exports.getStudents = async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
  const offset = (page - 1) * limit;
  try {
    const [rows] = await db.query(
      `SELECT s.id, s.name, s.email, s.roll_number, s.created_at,
              COALESCE(c.name,'Unassigned') AS class_name, i.name AS institution_name
       FROM students s
       LEFT JOIN classes c ON s.class_id=c.id
       JOIN institutions i ON s.institution_id=i.id
       WHERE i.admin_id=?
       ORDER BY s.created_at DESC LIMIT ? OFFSET ?`,
      [req.user.id, limit, offset]
    );
    const [[{ total }]] = await db.query(
      'SELECT COUNT(*) AS total FROM students s JOIN institutions i ON s.institution_id=i.id WHERE i.admin_id=?',
      [req.user.id]
    );
    res.json({ data: rows, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ error: err.message }); }
};



// ── INSTITUTION HIERARCHY VIEW ────────────────────────────
// Returns: institution → classes → (students + teachers) per class
exports.getInstitutionHierarchy = async (req, res) => {
  const { id } = req.params;
  try {
    // Verify institution belongs to this admin
    const [[inst]] = await db.query(
      'SELECT * FROM institutions WHERE id=? AND admin_id=?', [id, req.user.id]
    );
    if (!inst) return res.status(403).json({ error: 'Institution not found' });

    // Get all classes in institution
    const [classes] = await db.query(
      `SELECT c.*, COUNT(DISTINCT s.id) AS student_count, t.name AS teacher_name, t.email AS teacher_email, t.id AS teacher_id
       FROM classes c
       LEFT JOIN students s ON s.class_id = c.id
       LEFT JOIN teachers t ON c.teacher_id = t.id
       WHERE c.institution_id = ?
       GROUP BY c.id
       ORDER BY c.name, c.section`,
      [id]
    );

    // For each class, get students and teachers
    const result = await Promise.all(classes.map(async cls => {
      const [students] = await db.query(
        `SELECT s.id, s.name, s.email, s.roll_number, s.created_at,
                s.is_teacher_created, t.name AS created_by
         FROM students s
         LEFT JOIN teachers t ON s.created_by_teacher_id = t.id
         WHERE s.class_id = ?
         ORDER BY s.name`,
        [cls.id]
      );
      return { ...cls, students };
    }));

    // Get all teachers in institution
    const [teachers] = await db.query(
      `SELECT t.id, t.name, t.email, t.status,
              COUNT(DISTINCT c.id) AS class_count,
              COUNT(DISTINCT s.id) AS student_count
       FROM teachers t
       LEFT JOIN classes c ON c.teacher_id = t.id
       LEFT JOIN students s ON s.created_by_teacher_id = t.id
       WHERE t.institution_id = ?
       GROUP BY t.id
       ORDER BY t.name`,
      [id]
    );

    // Unassigned students
    const [unassigned] = await db.query(
      `SELECT s.id, s.name, s.email, s.roll_number, s.is_teacher_created, t.name AS created_by
       FROM students s
       LEFT JOIN teachers t ON s.created_by_teacher_id = t.id
       WHERE s.institution_id = ? AND s.class_id IS NULL
       ORDER BY s.name`,
      [id]
    );

    res.json({ institution: inst, classes: result, teachers, unassigned });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// ── ASSIGN STUDENT TO CLASS ───────────────────────────────
exports.assignStudentClass = async (req, res) => {
  const { student_id, class_id } = req.body;
  try {
    const [[stu]] = await db.query(
      `SELECT s.id, s.institution_id FROM students s JOIN institutions i ON s.institution_id=i.id
       WHERE s.id=? AND i.admin_id=?`, [student_id, req.user.id]
    );
    if (!stu) return res.status(404).json({ error: 'Student not found in your institutions' });
    if (class_id) {
      const [[cls]] = await db.query('SELECT id FROM classes WHERE id=? AND institution_id=?', [class_id, stu.institution_id]);
      if (!cls) return res.status(400).json({ error: 'Class does not belong to the student\'s institution' });
    }
    await db.query('UPDATE students SET class_id=? WHERE id=?', [class_id || null, student_id]);
    res.json({ message: 'Student class updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};


// ── UPDATE INSTITUTION ────────────────────────────────────
exports.updateInstitution = async (req, res) => {
  const { name, code, address } = req.body;
  const { id } = req.params;
  if (!name || !code) return res.status(400).json({ error: 'Name and code required' });
  try {
    const [[inst]] = await db.query('SELECT id FROM institutions WHERE id=? AND admin_id=?', [id, req.user.id]);
    if (!inst) return res.status(403).json({ error: 'Institution not found' });
    await db.query(
      'UPDATE institutions SET name=?, code=?, address=? WHERE id=?',
      [name, code.toUpperCase(), address || null, id]
    );
    res.json({ message: 'Institution updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Code already in use' });
    res.status(500).json({ error: err.message });
  }
};

// ── ADMIN: ALL EXAMS & RESULTS (across the admin's institutions) ──
exports.getExams = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT e.id, e.title, e.code, e.status, e.total_marks, e.passing_marks, e.created_at,
              s.name AS subject_name, c.name AS class_name, t.name AS teacher_name,
              i.name AS institution_name,
              COUNT(DISTINCT a.id)  AS attempt_count,
              COUNT(DISTINCT eq.id) AS question_count
       FROM exams e
       JOIN teachers t     ON e.teacher_id=t.id
       JOIN institutions i ON t.institution_id=i.id
       JOIN subjects s     ON e.subject_id=s.id
       JOIN classes c      ON e.class_id=c.id
       LEFT JOIN attempts a        ON a.exam_id=e.id
       LEFT JOIN exam_questions eq ON eq.exam_id=e.id
       WHERE i.admin_id=?
       GROUP BY e.id ORDER BY e.created_at DESC`, [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.getExamResults = async (req, res) => {
  try {
    const [[exam]] = await db.query(
      `SELECT e.id, e.title, e.total_marks, e.passing_marks FROM exams e
       JOIN teachers t ON e.teacher_id=t.id JOIN institutions i ON t.institution_id=i.id
       WHERE e.id=? AND i.admin_id=?`, [req.params.id, req.user.id]);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    const [rows] = await db.query(
      `SELECT st.name, st.roll_number, a.status, a.obtained_marks, a.total_marks,
              a.percentage, a.student_rank
       FROM attempts a JOIN students st ON a.student_id=st.id
       WHERE a.exam_id=? ORDER BY a.student_rank IS NULL, a.student_rank, st.name`, [exam.id]);
    res.json({ exam, results: rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

const sign = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

exports.adminLogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  try {
    const [[admin]] = await db.query('SELECT * FROM admins WHERE email = ?', [email]);
    if (!admin || !(await bcrypt.compare(password, admin.password_hash)))
      return res.status(401).json({ error: 'Invalid credentials' });
    const token = sign({ id: admin.id, role: 'admin', name: admin.name, email: admin.email });
    res.json({ token, user: { id: admin.id, name: admin.name, email: admin.email, role: 'admin' } });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.teacherLogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  try {
    const [[teacher]] = await db.query(
      'SELECT t.*, i.name AS institution_name FROM teachers t JOIN institutions i ON t.institution_id=i.id WHERE t.email=?',
      [email]
    );
    if (!teacher) return res.status(401).json({ error: 'Invalid credentials' });
    if (teacher.status !== 'approved')
      return res.status(403).json({ error: `Account ${teacher.status}. Contact your admin.` });
    if (!(await bcrypt.compare(password, teacher.password_hash)))
      return res.status(401).json({ error: 'Invalid credentials' });
    const token = sign({ id: teacher.id, role: 'teacher', name: teacher.name, email: teacher.email, institution_id: teacher.institution_id });
    res.json({ token, user: { id: teacher.id, name: teacher.name, email: teacher.email, role: 'teacher', institution_id: teacher.institution_id, institution_name: teacher.institution_name } });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// STRICT: only teacher-created students can log in
exports.studentLogin = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  try {
    const [[student]] = await db.query(
      `SELECT s.*, COALESCE(c.name,'Unassigned') AS class_name, i.name AS institution_name, t.name AS teacher_name
       FROM students s
       LEFT JOIN classes c  ON s.class_id=c.id
       JOIN  institutions i ON s.institution_id=i.id
       LEFT JOIN teachers t ON s.created_by_teacher_id=t.id
       WHERE s.email=?`,
      [email]
    );
    if (!student) return res.status(401).json({ error: 'Invalid credentials' });
    if (!student.is_teacher_created)
      return res.status(403).json({ error: 'Access denied. Your account must be created by your teacher. Contact them to get your login credentials.' });
    if (!(await bcrypt.compare(password, student.password_hash)))
      return res.status(401).json({ error: 'Invalid credentials' });
    const token = sign({ id: student.id, role: 'student', name: student.name, email: student.email, class_id: student.class_id, institution_id: student.institution_id, teacher_id: student.created_by_teacher_id });
    res.json({ token, user: { id: student.id, name: student.name, email: student.email, role: 'student', institution_id: student.institution_id, class_id: student.class_id, class_name: student.class_name, institution_name: student.institution_name, teacher_name: student.teacher_name, roll_number: student.roll_number } });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

exports.teacherRegister = async (req, res) => {
  const { name, email, password, institution_code } = req.body;
  if (!name || !email || !password || !institution_code)
    return res.status(400).json({ error: 'All fields required' });
  try {
    const [[inst]] = await db.query('SELECT id FROM institutions WHERE code=?', [institution_code.toUpperCase()]);
    if (!inst) return res.status(404).json({ error: 'Institution code not found' });
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query('INSERT INTO teachers (institution_id,name,email,password_hash) VALUES (?,?,?,?)', [inst.id, name, email, hash]);
    res.status(201).json({ message: 'Registration submitted. Awaiting admin approval.', id: r.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: err.message });
  }
};

exports.getClassesByInstitution = async (req, res) => {
  const { code } = req.params;
  try {
    const [[inst]] = await db.query('SELECT id FROM institutions WHERE code=?', [code.toUpperCase()]);
    if (!inst) return res.status(404).json({ error: 'Institution not found' });
    const [classes] = await db.query('SELECT id, name, section, year FROM classes WHERE institution_id=? ORDER BY name', [inst.id]);
    res.json(classes);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

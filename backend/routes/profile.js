const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const db       = require('../config/db');
const auth     = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Only images allowed'));
    cb(null, true);
  }
});

// ── GET profile (any role) ─────────────────────────────────
router.get('/', auth(['admin','teacher','student']), async (req, res) => {
  const { id, role } = req.user;
  const tableMap = { admin: 'admins', teacher: 'teachers', student: 'students' };
  const table = tableMap[role];
  try {
    const [[user]] = await db.query(`SELECT id, name, email, avatar_url FROM ${table} WHERE id=?`, [id]);
    res.json(user);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── UPLOAD avatar (base64 stored in DB) ────────────────────
router.post('/avatar', auth(['admin','teacher','student']), upload.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
  const { id, role } = req.user;
  const tableMap = { admin: 'admins', teacher: 'teachers', student: 'students' };
  const table = tableMap[role];
  try {
    const b64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    await db.query(`UPDATE ${table} SET avatar_url=? WHERE id=?`, [b64, id]);
    res.json({ avatar_url: b64, message: 'Avatar updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── UPDATE name/email ──────────────────────────────────────
router.put('/', auth(['admin','teacher','student']), async (req, res) => {
  const { name, email } = req.body;
  const { id, role } = req.user;
  const tableMap = { admin: 'admins', teacher: 'teachers', student: 'students' };
  const table = tableMap[role];
  try {
    await db.query(`UPDATE ${table} SET name=?, email=? WHERE id=?`, [name, email, id]);
    res.json({ message: 'Profile updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already in use' });
    res.status(500).json({ error: err.message });
  }
});

// ── UPLOAD institution logo ────────────────────────────────
router.post('/institution-logo/:id', auth(['admin']), upload.single('logo'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });
  try {
    const [[inst]] = await db.query('SELECT id FROM institutions WHERE id=? AND admin_id=?', [req.params.id, req.user.id]);
    if (!inst) return res.status(403).json({ error: 'Institution not found' });
    const b64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    await db.query('UPDATE institutions SET logo_url=? WHERE id=?', [b64, req.params.id]);
    res.json({ logo_url: b64, message: 'Logo updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

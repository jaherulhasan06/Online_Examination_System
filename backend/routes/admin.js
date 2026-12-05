const express  = require('express');
const router   = express.Router();
const ctrl     = require('../controllers/adminController');
const auth     = require('../middleware/auth');

const guard      = auth(['admin']);
const anyGuard   = auth(['admin','teacher','student']);

router.get('/dashboard',                   guard, ctrl.getDashboard);
router.get('/institutions',                guard, ctrl.getInstitutions);
router.post('/institutions',               guard, ctrl.createInstitution);
router.get('/teachers',                    guard, ctrl.getTeachers);
router.put('/teachers/:id/status',         guard, ctrl.approveTeacher);
router.get('/students',                    guard, ctrl.getStudents);
router.get('/exams',                       guard, ctrl.getExams);
router.get('/exams/:id/results',           guard, ctrl.getExamResults);
router.put('/students/assign-class',       guard, ctrl.assignStudentClass);

router.get('/institutions/:id/hierarchy',   guard, ctrl.getInstitutionHierarchy);
router.get('/institutions/:id/public',      anyGuard, async (req, res) => {
  const db = require('../config/db');
  try {
    // teachers/students may only read their own institution; admins their own institutions
    if (req.user.role !== 'admin' && String(req.user.institution_id) !== String(req.params.id))
      return res.status(403).json({ error: 'Forbidden' });
    const [[inst]] = await db.query('SELECT id, name, logo_url, code, address FROM institutions WHERE id=?', [req.params.id]);
    if (!inst) return res.status(404).json({ error: 'Not found' });
    res.json(inst);
  } catch (err) { res.status(500).json({ error: err.message }); }
});
router.put('/institutions/:id',             guard, ctrl.updateInstitution);

module.exports = router;

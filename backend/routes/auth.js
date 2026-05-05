// routes/auth.js
const express = require('express');
const router  = express.Router();
const auth    = require('../controllers/authController');

router.post('/admin/login',      auth.adminLogin);
router.post('/teacher/login',    auth.teacherLogin);
router.post('/student/login',    auth.studentLogin);
router.post('/teacher/register', auth.teacherRegister);
// Student self-registration DISABLED — students created by teachers only
// router.post('/student/register', auth.studentRegister);
router.get('/classes/:code', auth.getClassesByInstitution);

module.exports = router;

const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/studentController');
const auth    = require('../middleware/auth');

const guard = auth(['student']);

router.get('/dashboard',                   guard, ctrl.getDashboard);
router.get('/exam/:code',                  guard, ctrl.getExamByCode);
router.post('/exam/start',                 guard, ctrl.startExam);
router.post('/exam/save-answer',           guard, ctrl.saveAnswer);
router.post('/exam/tab-switch',            guard, ctrl.trackTabSwitch);
router.post('/exam/submit',                guard, ctrl.submitExam);
router.get('/results',                     guard, ctrl.getResults);
router.get('/results/:attempt_id',         guard, ctrl.getResultDetail);
router.get('/report-card/:attempt_id',     guard, ctrl.getReportCard);
router.delete('/account',                  guard, ctrl.deleteAccount);

module.exports = router;

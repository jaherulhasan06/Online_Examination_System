const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/teacherController');
const auth    = require('../middleware/auth');
const multer  = require('multer');

const guard  = auth(['teacher']);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Dashboard
router.get('/dashboard', guard, ctrl.getDashboard);

// Classes
router.get('/classes',        guard, ctrl.getClasses);
router.post('/classes',       guard, ctrl.createClass);
router.put('/classes/:id',    guard, ctrl.updateClass);
router.delete('/classes/:id', guard, ctrl.deleteClass);
router.get('/classes/:class_id/students', guard, ctrl.getClassStudents);

// Subjects
router.get('/subjects',  guard, ctrl.getSubjects);
router.post('/subjects', guard, ctrl.createSubject);

// Questions
router.get('/questions',                  guard, ctrl.getQuestions);
router.post('/questions',                 guard, ctrl.createQuestion);
router.put('/questions/:id',              guard, ctrl.updateQuestion);
router.delete('/questions/:id',           guard, ctrl.deleteQuestion);
router.post('/questions/import-csv',      guard, upload.single('file'), ctrl.importQuestionsCSV);

// Exams
router.get('/exams',                      guard, ctrl.getExams);
router.post('/exams',                     guard, ctrl.createExam);
router.put('/exams/:id',                  guard, ctrl.updateExam);
router.put('/exams/:id/status',           guard, ctrl.updateExamStatus);
router.post('/exams/:id/questions',       guard, ctrl.addExamQuestions);
router.delete('/exams/:exam_id/questions/:question_id', guard, ctrl.removeExamQuestion);

// Evaluation
router.get('/exams/:exam_id/attempts',    guard, ctrl.getAttemptForEvaluation);
router.get('/attempts/:attempt_id',       guard, ctrl.getAttemptAnswers);
router.put('/answers/:answer_id/grade',   guard, ctrl.gradeAnswer);
router.post('/exams/:exam_id/publish',    guard, ctrl.publishResults);

// Analytics
router.get('/exams/:exam_id/analytics',  guard, ctrl.getExamAnalytics);

// Student Management
router.get('/students',                        guard, ctrl.getMyStudents);
router.post('/students',                       guard, ctrl.createStudent);
router.put('/students/:id',                    guard, ctrl.updateStudent);
router.delete('/students/:id',                 guard, ctrl.deleteStudent);
router.post('/students/import-csv',            guard, upload.single('file'), ctrl.importStudentsCSV);
router.put('/students/:id/reset-password',     guard, ctrl.resetStudentPassword);

module.exports = router;

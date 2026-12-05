import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import './assets/styles/global.css';

// Auth
import LoginPage from './pages/LoginPage';

// Admin
import AdminDashboard   from './pages/admin/Dashboard';
import AdminInstitutions from './pages/admin/Institutions';
import AdminTeachers    from './pages/admin/Teachers';
import AdminStudents    from './pages/admin/Students';
import AdminExams       from './pages/admin/Exams';

// Teacher
import TeacherDashboard from './pages/teacher/Dashboard';
import TeacherClasses   from './pages/teacher/Classes';
import TeacherSubjects  from './pages/teacher/Subjects';
import QuestionBank     from './pages/teacher/QuestionBank';
import TeacherExams     from './pages/teacher/Exams';
import ExamWizard       from './pages/teacher/ExamWizard';
import Evaluation       from './pages/teacher/Evaluation';
import Analytics        from './pages/teacher/Analytics';
import TeacherStudents  from './pages/teacher/Students';
import InstitutionView  from './pages/admin/InstitutionView';

// Student
import StudentDashboard from './pages/student/Dashboard';
import EnterExam        from './pages/student/EnterExam';
import ExamInterface    from './pages/student/ExamInterface';
import StudentResults   from './pages/student/Results';
import ReportCard       from './pages/student/ReportCard';

// ── Protected route ────────────────────────────────────────
function Protected({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={`/${user.role}/dashboard`} replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={user ? <Navigate to={`/${user.role}/dashboard`} replace /> : <LoginPage />} />
      <Route path="/" element={<Navigate to={user ? `/${user.role}/dashboard` : '/login'} replace />} />

      {/* Admin */}
      <Route path="/admin/dashboard"    element={<Protected role="admin"><AdminDashboard /></Protected>} />
      <Route path="/admin/institutions" element={<Protected role="admin"><AdminInstitutions /></Protected>} />
      <Route path="/admin/teachers"     element={<Protected role="admin"><AdminTeachers /></Protected>} />
      <Route path="/admin/students"     element={<Protected role="admin"><AdminStudents /></Protected>} />
      <Route path="/admin/exams"        element={<Protected role="admin"><AdminExams /></Protected>} />
      <Route path="/admin/institutions/:id" element={<Protected role="admin"><InstitutionView /></Protected>} />

      {/* Teacher */}
      <Route path="/teacher/dashboard"       element={<Protected role="teacher"><TeacherDashboard /></Protected>} />
      <Route path="/teacher/classes"         element={<Protected role="teacher"><TeacherClasses /></Protected>} />
      <Route path="/teacher/subjects"        element={<Protected role="teacher"><TeacherSubjects /></Protected>} />
      <Route path="/teacher/questions"       element={<Protected role="teacher"><QuestionBank /></Protected>} />
      <Route path="/teacher/exams"           element={<Protected role="teacher"><TeacherExams /></Protected>} />
      <Route path="/teacher/exams/create"    element={<Protected role="teacher"><ExamWizard /></Protected>} />
      <Route path="/teacher/evaluation"      element={<Protected role="teacher"><Evaluation /></Protected>} />
      <Route path="/teacher/evaluation/:exam_id" element={<Protected role="teacher"><Evaluation /></Protected>} />
      <Route path="/teacher/analytics"       element={<Protected role="teacher"><Analytics /></Protected>} />
      <Route path="/teacher/analytics/:exam_id"  element={<Protected role="teacher"><Analytics /></Protected>} />
      <Route path="/teacher/students"            element={<Protected role="teacher"><TeacherStudents /></Protected>} />

      {/* Student */}
      <Route path="/student/dashboard"  element={<Protected role="student"><StudentDashboard /></Protected>} />
      <Route path="/student/enter-exam" element={<Protected role="student"><EnterExam /></Protected>} />
      <Route path="/student/exam"       element={<Protected role="student"><ExamInterface /></Protected>} />
      <Route path="/student/results"    element={<Protected role="student"><StudentResults /></Protected>} />
      <Route path="/student/report-card/:attempt_id" element={<Protected role="student"><ReportCard /></Protected>} />

      {/* 404 */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            style: { fontFamily: 'Sora, sans-serif', fontSize: 13.5, borderRadius: 12 },
            success: { iconTheme: { primary: '#059669', secondary: 'white' } },
            error:   { iconTheme: { primary: '#DC2626', secondary: 'white' } },
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}

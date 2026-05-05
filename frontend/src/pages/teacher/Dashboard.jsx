import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import { useAuth } from 'context/AuthContext';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Users, BookOpen, ClipboardList, Library } from 'lucide-react';

const STATUS_BADGE = {
  draft:      <span className="badge badge-gray">Draft</span>,
  upcoming:   <span className="badge badge-info">Upcoming</span>,
  live:       <span className="badge badge-success">🔴 Live</span>,
  evaluation: <span className="badge badge-warning">Evaluation</span>,
  published:  <span className="badge badge-primary">Published</span>,
};

export default function TeacherDashboard() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const [data, setData] = useState(null);
  const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

  useEffect(() => {
    API.get('/teacher/dashboard')
      .then(r => setData(r.data))
      .catch(() => toast.error('Failed to load'));
  }, []);

  const stats = data?.stats || {};

  const cards = [
    { label:'Classes',   value: stats.classes   || 0, Icon: Users,        color:'#7C3AED', bg:'#EDE9FE', path:'/teacher/classes',  tip:'Manage classes' },
    { label:'Subjects',  value: stats.subjects  || 0, Icon: BookOpen,     color:'#059669', bg:'#D1FAE5', path:'/teacher/subjects', tip:'Manage subjects' },
    { label:'Exams',     value: stats.exams     || 0, Icon: ClipboardList,color:'#2563EB', bg:'#DBEAFE', path:'/teacher/exams',    tip:'View all exams' },
    { label:'Questions', value: stats.questions || 0, Icon: Library,      color:'#D97706', bg:'#FEF3C7', path:'/teacher/questions',tip:'Question bank' },
  ];

  return (
    <Layout>
      {/* Welcome Banner */}
      <div className="welcome-banner">
        <div>
          <div className="banner-date">{today}</div>
          <div className="banner-title">Welcome back, {user?.name}! 👋</div>
          <div className="banner-sub">Always stay updated in your teacher portal</div>
        </div>
      </div>

      {/* Clickable stat cards */}
      <div className="stats-grid">
        {cards.map(({ label, value, Icon, color, bg, path, tip }) => (
          <div
            key={label}
            className="stat-card"
            onClick={() => navigate(path)}
            title={tip}
            style={{ cursor: 'pointer', transition: 'all 0.18s' }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(124,58,237,0.18)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'var(--shadow-card)'; }}
          >
            <div className="stat-icon" style={{ background: bg, color }}><Icon size={22} /></div>
            <div>
              <div className="stat-value" style={{ color }}>{value}</div>
              <div className="stat-label">{label}</div>
              <div style={{ fontSize: 10.5, color: 'var(--primary)', marginTop: 3, opacity: 0.7 }}>Click to open →</div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Exams */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Exams</h3>
          <button className="btn btn-outline btn-sm" onClick={() => navigate('/teacher/exams')}>View all</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Title</th><th>Code</th><th>Subject</th><th>Class</th><th>Status</th><th>Attempts</th><th>Questions</th></tr>
            </thead>
            <tbody>
              {(data?.recent_exams || []).map(e => (
                <tr key={e.id} style={{ cursor:'pointer' }} onClick={() => navigate('/teacher/exams')}>
                  <td className="fw-600">{e.title}</td>
                  <td><code style={{ background:'var(--primary-pale)', padding:'2px 8px', borderRadius:6, fontSize:12, color:'var(--primary)' }}>{e.code}</code></td>
                  <td className="text-muted">{e.subject_name}</td>
                  <td className="text-muted">{e.class_name}</td>
                  <td>{STATUS_BADGE[e.status]}</td>
                  <td>{e.attempt_count}</td>
                  <td>{e.question_count}</td>
                </tr>
              ))}
              {!data?.recent_exams?.length && (
                <tr><td colSpan={7} style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>No exams yet. <span style={{ color:'var(--primary)', cursor:'pointer' }} onClick={() => navigate('/teacher/exams/create')}>Create one →</span></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import { useAuth } from 'context/AuthContext';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { ClipboardList, BarChart2, CheckCircle, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData]   = useState(null);
  const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

  useEffect(() => {
    API.get('/student/dashboard')
      .then(r => setData(r.data))
      .catch(() => toast.error('Failed to load'));
  }, []);

  const stats = data?.stats || {};

  return (
    <Layout>
      <div className="welcome-banner">
        <div>
          <div className="banner-date">{today}</div>
          <div className="banner-title">Welcome back, {user?.name}! 👋</div>
          <div className="banner-sub">Always stay updated in your student portal</div>
        </div>
      </div>

      <div className="stats-grid">
        {[
          { label:'Total Exams',   value: stats.total_exams || 0, path:'/student/enter-exam', Icon: ClipboardList, color:'#7C3AED', bg:'#EDE9FE' },
          { label:'Results Out',   value: stats.published   || 0, path:'/student/results',    Icon: CheckCircle,   color:'#059669', bg:'#D1FAE5' },
          { label:'Average Score', value: `${stats.avg_pct || 0}%`, path:'/student/results',  Icon: TrendingUp,    color:'#2563EB', bg:'#DBEAFE' },
          { label:'Class',         value: user?.class_name  || '—', path:null,                 Icon: BarChart2,     color:'#D97706', bg:'#FEF3C7' },
        ].map(({ label, value, Icon, color, bg, path }) => (
          <div className="stat-card" key={label} onClick={() => path && navigate(path)} style={{ cursor: path ? 'pointer' : 'default', transition: 'all 0.18s' }} onMouseEnter={e => { if(path){ e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(124,58,237,0.18)'; }}} onMouseLeave={e => { e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='var(--shadow-card)'; }}>
            <div className="stat-icon" style={{ background: bg, color }}><Icon size={22}/></div>
            <div>
              <div className="stat-value" style={{ color, fontSize: typeof value === 'string' && value.length > 5 ? 16 : 24 }}>{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid-2" style={{ marginBottom:24 }}>
        <div className="card" style={{ cursor:'pointer', transition:'all 0.2s' }} onClick={() => navigate('/student/enter-exam')}
          onMouseEnter={e => e.currentTarget.style.transform='translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform='none'}
        >
          <div style={{ display:'flex', alignItems:'center', gap:16 }}>
            <div style={{ width:56, height:56, background:'var(--primary)', borderRadius:'var(--radius-lg)', display:'grid', placeItems:'center' }}>
              <ClipboardList size={24} color="white" />
            </div>
            <div>
              <div className="fw-700" style={{ fontSize:16 }}>Enter Exam Code</div>
              <p className="text-muted text-sm" style={{ marginTop:4 }}>Have an exam code? Start your exam here</p>
            </div>
          </div>
        </div>
        <div className="card" style={{ cursor:'pointer', transition:'all 0.2s' }} onClick={() => navigate('/student/results')}
          onMouseEnter={e => e.currentTarget.style.transform='translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform='none'}
        >
          <div style={{ display:'flex', alignItems:'center', gap:16 }}>
            <div style={{ width:56, height:56, background:'#059669', borderRadius:'var(--radius-lg)', display:'grid', placeItems:'center' }}>
              <BarChart2 size={24} color="white" />
            </div>
            <div>
              <div className="fw-700" style={{ fontSize:16 }}>View My Results</div>
              <p className="text-muted text-sm" style={{ marginTop:4 }}>Check your published exam results</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent exams */}
      <div className="card">
        <h3 className="card-title" style={{ marginBottom:16 }}>Recent Activity</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Exam</th><th>Subject</th><th>Status</th><th>Score</th><th>Percentage</th><th>Rank</th></tr>
            </thead>
            <tbody>
              {(data?.recent || []).map(r => (
                <tr key={r.attempt_id}>
                  <td className="fw-600">{r.title}</td>
                  <td className="text-muted">{r.subject_name}</td>
                  <td>
                    {r.status === 'published'
                      ? <span className="badge badge-success">Published</span>
                      : <span className="badge badge-gray">{r.status}</span>}
                  </td>
                  <td>{r.obtained_marks != null ? `${r.obtained_marks} / ${r.total_marks}` : '—'}</td>
                  <td>{r.percentage != null ? `${parseFloat(r.percentage).toFixed(1)}%` : '—'}</td>
                  <td>{r.student_rank != null ? `#${r.student_rank}` : '—'}</td>
                </tr>
              ))}
              {!data?.recent?.length && (
                <tr><td colSpan={6} style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>No exam history yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import { useAuth } from 'context/AuthContext';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { School, Users, GraduationCap, ClipboardList, CheckCircle, XCircle, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const { data: d } = await API.get('/admin/dashboard');
      setData(d);
    } catch { toast.error('Failed to load dashboard'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const approve = async (id, status) => {
    try {
      await API.put(`/admin/teachers/${id}/status`, { status });
      toast.success(`Teacher ${status}`);
      load();
    } catch { toast.error('Action failed'); }
  };

  const stats = data?.stats || {};
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  return (
    <Layout>
      {/* Welcome Banner */}
      <div className="welcome-banner">
        <div>
          <div className="banner-date">{today}</div>
          <div className="banner-title">Welcome back, {user?.name}! 👋</div>
          <div className="banner-sub">Here's your admin overview</div>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        {[
          { label: 'Institutions',      value: stats.institutions || 0,    Icon: School,        color: '#7C3AED', bg: '#EDE9FE' },
          { label: 'Active Teachers',   value: stats.teachers     || 0,    Icon: Users,         color: '#059669', bg: '#D1FAE5' },
          { label: 'Students',          value: stats.students     || 0,    Icon: GraduationCap, color: '#2563EB', bg: '#DBEAFE' },
          { label: 'Total Exams',       value: stats.exams        || 0,    Icon: ClipboardList, color: '#D97706', bg: '#FEF3C7' },
        ].map(({ label, value, Icon, color, bg }) => (
          <div className="stat-card" key={label}
            onClick={() => {
              const routes = { Institutions: '/admin/institutions', 'Active Teachers': '/admin/teachers', Students: '/admin/students', 'Total Exams': '/admin/institutions' };
              if (routes[label]) navigate(routes[label]);
            }}
            style={{ cursor: 'pointer', transition: 'all 0.18s' }}
            onMouseEnter={e => { e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(124,58,237,0.18)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='var(--shadow-card)'; }}
          >
            <div className="stat-icon" style={{ background: bg, color }}>
              <Icon size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color }}>{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ gap: 20 }}>
        {/* Pending Teacher Approvals */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Pending Teacher Approvals</h3>
            <span className="badge badge-warning">
              <Clock size={11} /> {data?.pending_teachers?.length || 0} pending
            </span>
          </div>
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /></div>
          ) : !data?.pending_teachers?.length ? (
            <div className="empty-state" style={{ padding: '32px 0' }}>
              <CheckCircle size={36} style={{ opacity: 0.3, marginBottom: 8 }} />
              <p>No pending approvals</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.pending_teachers.map(t => (
                <div key={t.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px', background: 'var(--bg)',
                  borderRadius: 'var(--radius-md)',
                }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%',
                    background: 'var(--primary-pale)', color: 'var(--primary)',
                    display: 'grid', placeItems: 'center', fontWeight: 700, flexShrink: 0,
                  }}>
                    {t.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="fw-600" style={{ fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</div>
                    <div className="text-sm text-muted">{t.institution_name}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button className="btn btn-sm btn-primary" style={{ padding: '5px 10px' }} onClick={() => approve(t.id, 'approved')}>
                      <CheckCircle size={12} /> Approve
                    </button>
                    <button className="btn btn-sm btn-danger" style={{ padding: '5px 10px' }} onClick={() => approve(t.id, 'rejected')}>
                      <XCircle size={12} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Student Registrations */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Student Registrations</h3>
            <span className="badge badge-info">
              <GraduationCap size={11} /> {data?.recent_students?.length || 0} recent
            </span>
          </div>
          {loading ? (
            <div className="loading-spinner"><div className="spinner" /></div>
          ) : !data?.recent_students?.length ? (
            <div className="empty-state" style={{ padding: '32px 0' }}>
              <GraduationCap size={36} style={{ opacity: 0.3, marginBottom: 8 }} />
              <p>No students registered yet</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.recent_students.map(s => (
                <div key={s.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px', background: 'var(--bg)',
                  borderRadius: 'var(--radius-md)',
                }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%',
                    background: '#DBEAFE', color: '#2563EB',
                    display: 'grid', placeItems: 'center', fontWeight: 700, flexShrink: 0,
                  }}>
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="fw-600" style={{ fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</div>
                    <div className="text-sm text-muted">
                      {s.class_name === 'Unassigned'
                        ? <span style={{ color: '#D97706' }}>⚠️ Class not assigned</span>
                        : s.class_name} · {s.institution_name}
                    </div>
                  </div>
                  <div style={{ flexShrink: 0 }}>
                    <span className={`badge ${s.class_name === 'Unassigned' ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: 11 }}>
                      {s.class_name === 'Unassigned' ? 'Pending Class' : 'Active'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-light)' }}>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              💡 Students are auto-approved on registration. Go to <strong>Students</strong> page to assign classes.
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
}

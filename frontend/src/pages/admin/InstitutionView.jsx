import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Users, GraduationCap, BookOpen, ChevronDown, ChevronRight, CheckCircle, Clock, AlertTriangle } from 'lucide-react';

function ClassAccordion({ cls, onAssign }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', marginBottom: 10 }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', cursor: 'pointer', background: open ? 'var(--primary-pale)' : 'white', borderRadius: open ? 'var(--radius-md) var(--radius-md) 0 0' : 'var(--radius-md)', transition: 'background 0.15s' }}
      >
        {open ? <ChevronDown size={16} color="var(--primary)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
        <div style={{ flex: 1 }}>
          <div className="fw-700" style={{ fontSize: 15 }}>
            {cls.name}{cls.section ? ` — Section ${cls.section}` : ''}{cls.year ? ` (${cls.year})` : ''}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
            Teacher: <strong>{cls.teacher_name || 'Unassigned'}</strong> · {cls.student_count} students
          </div>
        </div>
        <div className="flex gap-8">
          <span className="badge badge-primary"><GraduationCap size={11} /> {cls.student_count}</span>
          {cls.teacher_name
            ? <span className="badge badge-success"><CheckCircle size={11} /> Teacher assigned</span>
            : <span className="badge badge-warning"><AlertTriangle size={11} /> No teacher</span>}
        </div>
      </div>

      {open && (
        <div style={{ borderTop: '1px solid var(--border-light)', padding: '14px 16px' }}>
          <div className="fw-700" style={{ fontSize: 13, marginBottom: 10, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Students ({cls.students.length})
          </div>
          {cls.students.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13, padding: '12px 0' }}>No students in this class yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Roll No</th><th>Created By</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {cls.students.map(s => (
                    <tr key={s.id}>
                      <td className="fw-600">{s.name}</td>
                      <td className="text-muted text-sm">{s.email}</td>
                      <td>{s.roll_number || '—'}</td>
                      <td>{s.created_by || <span className="text-muted">Self-registered</span>}</td>
                      <td>
                        {s.is_teacher_created
                          ? <span className="badge badge-success">✓ Teacher-verified</span>
                          : <span className="badge badge-warning">⚠ Self-registered</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function InstitutionView() {
  const { id }  = useParams();
  const navigate = useNavigate();
  const [data, setData]   = useState(null);
  const [tab, setTab]     = useState('classes');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get(`/admin/institutions/${id}/hierarchy`)
      .then(r => setData(r.data))
      .catch(() => toast.error('Failed to load institution data'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Layout><div className="loading-spinner"><div className="spinner" /></div></Layout>;
  if (!data)   return <Layout><p>Institution not found.</p></Layout>;

  const { institution, classes, teachers, unassigned } = data;

  return (
    <Layout>
      <div style={{ marginBottom: 24 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/admin/institutions')} style={{ marginBottom: 12 }}>
          <ChevronLeft size={14} /> Back to Institutions
        </button>
        <div className="flex-between">
          <div>
            <h1 className="page-title">{institution.name}</h1>
            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <span className="badge badge-primary">{institution.code}</span>
              <span className="badge badge-gray">{classes.length} classes</span>
              <span className="badge badge-gray">{teachers.length} teachers</span>
              <span className="badge badge-gray">{classes.reduce((a, c) => a + c.student_count, 0) + unassigned.length} students</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, background: 'var(--bg)', padding: 4, borderRadius: 'var(--radius-md)', marginBottom: 24, width: 'fit-content' }}>
        {[
          { key: 'classes',   label: `Classes (${classes.length})`,     Icon: BookOpen },
          { key: 'teachers',  label: `Teachers (${teachers.length})`,   Icon: Users },
          { key: 'unassigned',label: `Unassigned (${unassigned.length})`, Icon: AlertTriangle },
        ].map(({ key, label, Icon }) => (
          <button key={key} onClick={() => setTab(key)} style={{
            padding: '8px 16px', border: 'none', borderRadius: 'calc(var(--radius-md) - 2px)',
            background: tab === key ? 'white' : 'transparent',
            color: tab === key ? 'var(--primary)' : 'var(--text-secondary)',
            fontFamily: 'var(--font)', fontWeight: 600, fontSize: 13.5, cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6,
            boxShadow: tab === key ? 'var(--shadow-sm)' : 'none',
          }}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>

      {/* Classes tab */}
      {tab === 'classes' && (
        <div>
          {classes.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
              <BookOpen size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p>No classes yet. Teachers create classes after approval.</p>
            </div>
          ) : (
            classes.map(cls => <ClassAccordion key={cls.id} cls={cls} />)
          )}
        </div>
      )}

      {/* Teachers tab */}
      {tab === 'teachers' && (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Teacher</th><th>Email</th><th>Status</th><th>Classes</th><th>Students Created</th></tr>
              </thead>
              <tbody>
                {teachers.map(t => (
                  <tr key={t.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--primary-pale)', color: 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 700 }}>
                          {t.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="fw-600">{t.name}</span>
                      </div>
                    </td>
                    <td className="text-muted text-sm">{t.email}</td>
                    <td>
                      {t.status === 'approved'
                        ? <span className="badge badge-success"><CheckCircle size={10} /> Approved</span>
                        : t.status === 'pending'
                          ? <span className="badge badge-warning"><Clock size={10} /> Pending</span>
                          : <span className="badge badge-danger">Rejected</span>}
                    </td>
                    <td>{t.class_count}</td>
                    <td>{t.student_count}</td>
                  </tr>
                ))}
                {!teachers.length && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>No teachers yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Unassigned students tab */}
      {tab === 'unassigned' && (
        <div className="card">
          {unassigned.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
              <CheckCircle size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
              <p>All students are assigned to classes.</p>
            </div>
          ) : (
            <>
              <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: 'var(--radius-md)', padding: '10px 14px', marginBottom: 16, fontSize: 13 }}>
                ⚠️ These students have no class assigned. Ask their teacher to assign them via the Students page.
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Created By</th><th>Type</th></tr>
                  </thead>
                  <tbody>
                    {unassigned.map(s => (
                      <tr key={s.id}>
                        <td className="fw-600">{s.name}</td>
                        <td className="text-muted text-sm">{s.email}</td>
                        <td>{s.created_by || '—'}</td>
                        <td>
                          {s.is_teacher_created
                            ? <span className="badge badge-success">Teacher-created</span>
                            : <span className="badge badge-warning">Self-registered</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </Layout>
  );
}

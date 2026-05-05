import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { Plus, Users, BookOpen, Trash2, X, ChevronLeft, GraduationCap } from 'lucide-react';

function ClassModal({ onClose, onSave }) {
  const [form, setForm] = useState({ name:'', section:'', year:'' });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    try { await API.post('/teacher/classes', form); toast.success('Class created'); onSave(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="flex-between" style={{ marginBottom:20 }}>
          <h3 className="modal-title" style={{ margin:0 }}>Create Class</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="form-group"><label className="form-label">Class Name</label><input className="form-control" value={form.name} onChange={set('name')} required placeholder="e.g. Computer Science"/></div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Section</label><input className="form-control" value={form.section} onChange={set('section')} placeholder="A / B"/></div>
            <div className="form-group"><label className="form-label">Year</label><input className="form-control" type="number" value={form.year} onChange={set('year')} placeholder="2024"/></div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Class</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ClassStudentList({ cls, onBack }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading]  = useState(true);

  useEffect(() => {
    API.get(`/teacher/students?class_id=${cls.id}&limit=100`)
      .then(r => setStudents(r.data.data || []))
      .catch(() => toast.error('Failed to load students'))
      .finally(() => setLoading(false));
  }, [cls.id]);

  return (
    <div>
      <div className="flex-between" style={{ marginBottom:20 }}>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom:8 }}><ChevronLeft size={14}/> Back to Classes</button>
          <h2 style={{ fontWeight:800, fontSize:20 }}>{cls.name}{cls.section ? ` — Section ${cls.section}` : ''}</h2>
          <p className="text-muted text-sm">{cls.year ? `Year ${cls.year} · ` : ''}{students.length} students enrolled</p>
        </div>
        <span className="badge badge-primary"><GraduationCap size={12}/> {students.length} Students</span>
      </div>
      {loading ? <div className="loading-spinner"><div className="spinner"/></div> : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>#</th><th>Student</th><th>Email</th><th>Roll No</th><th>Added</th></tr></thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.id}>
                    <td className="text-muted text-sm">{i+1}</td>
                    <td>
                      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                        <div style={{ width:32, height:32, borderRadius:'50%', background:'var(--primary-pale)', color:'var(--primary)', display:'grid', placeItems:'center', fontWeight:700, fontSize:13 }}>
                          {s.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="fw-600">{s.name}</span>
                      </div>
                    </td>
                    <td className="text-muted text-sm">{s.email}</td>
                    <td>{s.roll_number || <span className="text-muted">—</span>}</td>
                    <td className="text-sm text-muted">{new Date(s.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {!students.length && (
                  <tr><td colSpan={5} style={{ textAlign:'center', padding:48, color:'var(--text-muted)' }}>
                    <GraduationCap size={36} style={{ opacity:0.3, marginBottom:8, display:'block', margin:'0 auto 8px' }}/>
                    No students in this class yet. Add them via <strong>My Students</strong>.
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TeacherClasses() {
  const [classes, setClasses]   = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = async () => {
    try { const { data } = await API.get('/teacher/classes'); setClasses(data); }
    catch { toast.error('Failed to load'); }
  };

  useEffect(() => { load(); }, []);

  const del = async id => {
    if (!window.confirm('Delete this class and all its data?')) return;
    try { await API.delete(`/teacher/classes/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  if (selected) return <Layout><ClassStudentList cls={selected} onBack={() => setSelected(null)}/></Layout>;

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Classes</h1>
          <p className="page-subtitle">Click a class to view enrolled students</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus size={15}/> New Class</button>
      </div>

      <div className="grid-3">
        {classes.map(c => (
          <div
            key={c.id}
            className="card"
            style={{ cursor:'pointer', transition:'all 0.18s' }}
            onMouseEnter={e => { e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='var(--shadow-md)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='var(--shadow-card)'; }}
            onClick={() => setSelected(c)}
          >
            <div className="flex-between" style={{ marginBottom:16 }}>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ width:42, height:42, background:'var(--primary-pale)', borderRadius:'var(--radius-md)', display:'grid', placeItems:'center' }}>
                  <Users size={18} color="var(--primary)"/>
                </div>
                <div>
                  <div className="fw-700">{c.name}</div>
                  {c.section && <div className="text-sm text-muted">Section {c.section}</div>}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={e => { e.stopPropagation(); del(c.id); }}><Trash2 size={14} color="var(--danger)"/></button>
            </div>
            <div className="flex gap-12">
              <div><div className="fw-700" style={{ fontSize:20 }}>{c.student_count}</div><div className="text-sm text-muted">Students</div></div>
              <div><div className="fw-700" style={{ fontSize:20 }}>{c.subject_count}</div><div className="text-sm text-muted">Subjects</div></div>
              {c.year && <div><div className="fw-700" style={{ fontSize:20 }}>{c.year}</div><div className="text-sm text-muted">Year</div></div>}
            </div>
            <div style={{ marginTop:12, fontSize:11.5, color:'var(--primary)', opacity:0.7 }}>Click to view students →</div>
          </div>
        ))}
        {!classes.length && (
          <div className="card" style={{ gridColumn:'1/-1', textAlign:'center', padding:60, color:'var(--text-muted)' }}>
            <Users size={48} style={{ opacity:0.3, marginBottom:12 }}/>
            <p>No classes yet. Create your first class!</p>
          </div>
        )}
      </div>

      {showModal && <ClassModal onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }}/>}
    </Layout>
  );
}

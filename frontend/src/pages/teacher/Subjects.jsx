import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { Plus, BookOpen, X, ChevronDown, ChevronRight } from 'lucide-react';

function SubjectModal({ classes, onClose, onSave }) {
  const [form, setForm] = useState({ class_id:'', name:'', code:'' });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    try { await API.post('/teacher/subjects', form); toast.success('Subject created'); onSave(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="flex-between" style={{ marginBottom:20 }}>
          <h3 className="modal-title" style={{ margin:0 }}>Create Subject</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="form-group"><label className="form-label">Class *</label>
            <select className="form-control" value={form.class_id} onChange={set('class_id')} required>
              <option value="">Select class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
            </select>
          </div>
          <div className="form-group"><label className="form-label">Subject Name *</label><input className="form-control" value={form.name} onChange={set('name')} required placeholder="e.g. Data Structures"/></div>
          <div className="form-group"><label className="form-label">Subject Code</label><input className="form-control" value={form.code} onChange={set('code')} placeholder="e.g. CS301"/></div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Subject</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function TeacherSubjects() {
  const [subjects, setSubjects]   = useState([]);
  const [classes,  setClasses]    = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [openClasses, setOpenClasses] = useState({});

  const load = async () => {
    try {
      const [s, c] = await Promise.all([API.get('/teacher/subjects'), API.get('/teacher/classes')]);
      setSubjects(s.data);
      setClasses(c.data);
      // Open all classes by default
      const open = {};
      c.data.forEach(cl => { open[cl.id] = true; });
      setOpenClasses(open);
    } catch { toast.error('Failed to load'); }
  };

  useEffect(() => { load(); }, []);

  // Group subjects by class
  const grouped = classes.map(cls => ({
    ...cls,
    subjects: subjects.filter(s => s.class_id === cls.id)
  })).filter(cls => cls.subjects.length > 0 || classes.length === 1);

  const toggle = id => setOpenClasses(o => ({ ...o, [id]: !o[id] }));

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Subjects</h1>
          <p className="page-subtitle">Organised class-wise</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus size={15}/> New Subject</button>
      </div>

      {grouped.length === 0 && (
        <div className="card" style={{ textAlign:'center', padding:60, color:'var(--text-muted)' }}>
          <BookOpen size={48} style={{ opacity:0.3, marginBottom:12 }}/>
          <p>No subjects yet. Create a class first, then add subjects.</p>
        </div>
      )}

      {grouped.map(cls => (
        <div key={cls.id} style={{ marginBottom:16 }}>
          {/* Class header — clickable accordion */}
          <div
            onClick={() => toggle(cls.id)}
            style={{
              display:'flex', alignItems:'center', gap:12, padding:'14px 18px',
              background:'var(--primary)', borderRadius: openClasses[cls.id] ? '12px 12px 0 0' : '12px',
              cursor:'pointer', color:'white', transition:'border-radius 0.15s',
            }}
          >
            {openClasses[cls.id] ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700, fontSize:15 }}>{cls.name}{cls.section ? ` — Section ${cls.section}` : ''}</div>
              <div style={{ fontSize:12, opacity:0.8 }}>{cls.subjects.length} subject{cls.subjects.length !== 1 ? 's' : ''}{cls.year ? ` · Year ${cls.year}` : ''}</div>
            </div>
            <span style={{ background:'rgba(255,255,255,0.2)', padding:'3px 10px', borderRadius:99, fontSize:12, fontWeight:600 }}>
              {cls.subjects.length}
            </span>
          </div>

          {openClasses[cls.id] && (
            <div style={{ border:'1px solid var(--border)', borderTop:'none', borderRadius:'0 0 12px 12px', overflow:'hidden' }}>
              {cls.subjects.length === 0 ? (
                <div style={{ padding:'24px', textAlign:'center', color:'var(--text-muted)', fontSize:13 }}>
                  No subjects yet for this class.
                </div>
              ) : (
                <table style={{ width:'100%', borderCollapse:'collapse' }}>
                  <thead>
                    <tr>
                      {['Subject', 'Code', 'Exams', 'Created'].map(h => (
                        <th key={h} style={{ padding:'10px 16px', textAlign:'left', fontSize:11.5, fontWeight:700, textTransform:'uppercase', letterSpacing:0.5, color:'var(--text-secondary)', borderBottom:'1px solid var(--border)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cls.subjects.map(s => (
                      <tr key={s.id} style={{ borderBottom:'1px solid var(--border-light)' }}>
                        <td style={{ padding:'12px 16px' }}>
                          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                            <div style={{ width:34, height:34, background:'var(--primary-pale)', borderRadius:'var(--radius-sm)', display:'grid', placeItems:'center' }}>
                              <BookOpen size={15} color="var(--primary)"/>
                            </div>
                            <span style={{ fontWeight:600 }}>{s.name}</span>
                          </div>
                        </td>
                        <td style={{ padding:'12px 16px' }}>{s.code ? <code style={{ background:'var(--bg)', padding:'2px 8px', borderRadius:6, fontSize:12 }}>{s.code}</code> : '—'}</td>
                        <td style={{ padding:'12px 16px' }}><span className="badge badge-primary">{s.exam_count}</span></td>
                        <td style={{ padding:'12px 16px', fontSize:12.5, color:'var(--text-muted)' }}>{new Date(s.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      ))}

      {showModal && <SubjectModal classes={classes} onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }}/>}
    </Layout>
  );
}

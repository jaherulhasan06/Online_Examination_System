import React, { useEffect, useState, useCallback } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { Plus, Upload, Edit2, Trash2, X, Key, Search, Download } from 'lucide-react';

function StudentModal({ student, classes, onClose, onSave }) {
  const [form, setForm] = useState({
    name: student?.name || '',
    email: student?.email || '',
    password: '',
    class_id: student?.class_id || '',
    roll_number: student?.roll_number || '',
  });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    try {
      if (student?.id) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await API.put(`/teacher/students/${student.id}`, payload);
        toast.success('Student updated');
      } else {
        if (!form.password) { toast.error('Password required'); return; }
        await API.post('/teacher/students', form);
        toast.success('Student created');
      }
      onSave();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="flex-between" style={{ marginBottom: 20 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>{student?.id ? 'Edit Student' : 'Add Student'}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input className="form-control" value={form.name} onChange={set('name')} required placeholder="John Doe" />
          </div>
          <div className="form-group">
            <label className="form-label">Email (Login ID) *</label>
            <input className="form-control" type="email" value={form.email} onChange={set('email')} required placeholder="student@email.com" />
          </div>
          <div className="form-group">
            <label className="form-label">
              Password {student?.id && <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(leave blank to keep current)</span>}
            </label>
            <input className="form-control" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" minLength={4} required={!student?.id} />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Class</label>
              <select className="form-control" value={form.class_id} onChange={set('class_id')}>
                <option value="">— Unassigned —</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Roll Number</label>
              <input className="form-control" value={form.roll_number} onChange={set('roll_number')} placeholder="e.g. 2024CS001" />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">{student?.id ? 'Save Changes' : 'Create Student'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordModal({ student, onClose }) {
  const [password, setPassword] = useState('');
  const submit = async e => {
    e.preventDefault();
    try {
      await API.put(`/teacher/students/${student.id}/reset-password`, { password });
      toast.success('Password reset successfully');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 380 }}>
        <div className="flex-between" style={{ marginBottom: 20 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>Reset Password</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 16 }}>
          Reset password for <strong>{student.name}</strong>
        </p>
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input className="form-control" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={4} placeholder="Min 4 characters" autoFocus />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary"><Key size={13} /> Reset Password</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CSVModal({ onClose, onSave }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const submit = async e => {
    e.preventDefault();
    if (!file) { toast.error('Select a CSV file'); return; }
    setLoading(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await API.post('/teacher/students/import-csv', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(data);
      toast.success(data.message);
      onSave();
    } catch (err) { toast.error(err.response?.data?.error || 'Import failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 520 }}>
        <div className="flex-between" style={{ marginBottom: 16 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>Import Students via CSV</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius-md)', padding: 14, marginBottom: 16, fontSize: 13 }}>
          <div className="fw-700" style={{ marginBottom: 8 }}>📋 Required CSV Format:</div>
          <code style={{ fontSize: 12, display: 'block', whiteSpace: 'pre', color: 'var(--primary)' }}>
{`name,email,class_name,roll_no,password
John Doe,john@email.com,Computer Science,2024CS001,pass123
Jane Smith,jane@email.com,Mathematics,2024MA002,pass456`}
          </code>
          <p style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: 12 }}>
            • <strong>class_name</strong> must exactly match your class name<br />
            • <strong>email</strong> is used as the student login<br />
            • All students will be linked to your account
          </p>
        </div>

        {result && (
          <div style={{ background: '#D1FAE5', borderRadius: 'var(--radius-md)', padding: 12, marginBottom: 14, fontSize: 13 }}>
            ✅ {result.message}
            {result.errors?.length > 0 && (
              <div style={{ marginTop: 6, color: '#991B1B' }}>
                Errors: {result.errors.join(', ')}
              </div>
            )}
          </div>
        )}

        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label">CSV File</label>
            <input className="form-control" type="file" accept=".csv" onChange={e => setFile(e.target.files[0])} required />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Upload size={14} /> {loading ? 'Importing…' : 'Import Students'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function TeacherStudents() {
  const [data, setData]         = useState({ data: [], total: 0 });
  const [classes, setClasses]   = useState([]);
  const [classFilter, setClassFilter] = useState('');
  const [search, setSearch]     = useState('');
  const [page, setPage]         = useState(1);
  const [editing, setEditing]   = useState(null);
  const [resetting, setResetting] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showCSV, setShowCSV]   = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page, limit: 20 });
    if (classFilter) params.append('class_id', classFilter);
    try {
      const { data: d } = await API.get(`/teacher/students?${params}`);
      setData(d);
    } catch { toast.error('Failed to load students'); }
  }, [page, classFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    API.get('/teacher/classes').then(r => setClasses(r.data)).catch(() => {});
  }, []);

  const del = async id => {
    if (!window.confirm('Delete this student? All their exam data will be removed.')) return;
    try { await API.delete(`/teacher/students/${id}`); toast.success('Student deleted'); load(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const filtered = data.data.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.email.toLowerCase().includes(search.toLowerCase())
  );

  const downloadTemplate = () => {
    const csv = 'name,email,class_name,roll_no,password\nJohn Doe,john@email.com,Computer Science,2024CS001,pass123';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'students_template.csv'; a.click();
  };

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div className="page-header" style={{ margin: 0 }}>
          <h1 className="page-title">My Students</h1>
          <p className="page-subtitle">{data.total} students · Only you can manage these accounts</p>
        </div>
        <div className="flex gap-8">
          <button className="btn btn-ghost btn-sm" onClick={downloadTemplate}><Download size={13} /> CSV Template</button>
          <button className="btn btn-outline" onClick={() => setShowCSV(true)}><Upload size={14} /> Import CSV</button>
          <button className="btn btn-primary" onClick={() => { setEditing(null); setShowCreate(true); }}><Plus size={14} /> Add Student</button>
        </div>
      </div>

      {/* Info banner */}
      <div style={{ background: 'var(--primary-pale)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: 20, fontSize: 13, color: 'var(--primary-dark)' }}>
        🔐 <strong>Hierarchy enforced:</strong> Only students you create here can log in to ExamFlow. Students cannot self-register. Share each student's email + password directly with them.
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: 14, marginBottom: 16 }}>
        <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="form-control" style={{ paddingLeft: 32 }} placeholder="Search by name or email…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-control" style={{ width: 200 }} value={classFilter} onChange={e => { setClassFilter(e.target.value); setPage(1); }}>
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Student</th><th>Email</th><th>Roll No</th><th>Class</th><th>Added</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map(s => (
                <tr key={s.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--primary-pale)', color: 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>
                        {s.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="fw-600">{s.name}</span>
                    </div>
                  </td>
                  <td className="text-muted" style={{ fontSize: 13 }}>{s.email}</td>
                  <td>{s.roll_number || <span className="text-muted">—</span>}</td>
                  <td>
                    {s.class_name === 'Unassigned'
                      ? <span className="badge badge-warning">Unassigned</span>
                      : <span className="badge badge-primary">{s.class_name}</span>}
                  </td>
                  <td className="text-sm text-muted">{new Date(s.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="flex gap-6">
                      <button className="btn btn-ghost btn-sm" title="Edit" onClick={() => { setEditing(s); setShowCreate(true); }}><Edit2 size={13} /></button>
                      <button className="btn btn-ghost btn-sm" title="Reset Password" onClick={() => setResetting(s)}><Key size={13} color="var(--warning)" /></button>
                      <button className="btn btn-ghost btn-sm" title="Delete" onClick={() => del(s.id)}><Trash2 size={13} color="var(--danger)" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
                    {data.total === 0
                      ? <><div style={{ fontSize: 32, marginBottom: 8 }}>👨‍🎓</div><p>No students yet. Add your first student or import via CSV.</p></>
                      : 'No students match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {data.pages > 1 && (
          <div className="flex gap-8 mt-16" style={{ justifyContent: 'center' }}>
            <button className="btn btn-outline btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span style={{ padding: '6px 12px', fontSize: 13 }}>Page {page} of {data.pages}</span>
            <button className="btn btn-outline btn-sm" disabled={page === data.pages} onClick={() => setPage(p => p + 1)}>Next →</button>
          </div>
        )}
      </div>

      {showCreate && (
        <StudentModal student={editing} classes={classes} onClose={() => { setShowCreate(false); setEditing(null); }} onSave={() => { setShowCreate(false); setEditing(null); load(); }} />
      )}
      {resetting && <ResetPasswordModal student={resetting} onClose={() => setResetting(null)} />}
      {showCSV && <CSVModal onClose={() => setShowCSV(false)} onSave={() => { setShowCSV(false); load(); }} />}
    </Layout>
  );
}

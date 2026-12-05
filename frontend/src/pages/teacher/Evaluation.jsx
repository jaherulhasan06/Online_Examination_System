import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Save, Trophy } from 'lucide-react';

function AttemptView({ attempt, onBack, onSaved }) {
  const [data, setData] = useState(null);
  const [grades, setGrades] = useState({});

  useEffect(() => {
    API.get(`/teacher/attempts/${attempt.id}`)
      .then(r => {
        setData(r.data);
        const g = {};
        r.data.answers.forEach(a => {
          g[a.question_id] = { marks: a.marks_awarded || 0, comment: a.teacher_comment || '' };
        });
        setGrades(g);
      }).catch(() => toast.error('Failed to load'));
  }, [attempt.id]);

  const save = async (answerId, questionId) => {
    const g = grades[questionId] || {};
    try {
      await API.put(`/teacher/answers/${answerId}/grade`, { marks_awarded: g.marks, teacher_comment: g.comment });
      toast.success('Grade saved');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to save'); }
  };

  const publish = async () => {
    // exam_id comes from attempt prop (list) OR from loaded attempt data
    const examId = attempt.exam_id || data?.attempt?.exam_id;
    if (!examId) { toast.error('Cannot determine exam. Please go back and try again.'); return; }
    if (!window.confirm('Publish results for ALL students in this exam? This cannot be undone.')) return;
    try {
      const { data: res } = await API.post(`/teacher/exams/${examId}/publish`);
      toast.success(res.message || 'Results published!');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.error || 'Publish failed'); }
  };

  if (!data) return <div className="loading-spinner"><div className="spinner"/></div>;

  return (
    <div>
      <div className="flex-between" style={{ marginBottom:20 }}>
        <div>
          <button className="btn btn-ghost btn-sm" onClick={onBack}><ChevronLeft size={14}/> Back to attempts</button>
          <h3 style={{ marginTop:8, fontWeight:700 }}>{attempt.student_name} — {attempt.roll_number || 'N/A'}</h3>
          <p className="text-muted text-sm">Tab switches: {attempt.tab_switches} · Auto-submitted: {attempt.auto_submitted ? 'Yes' : 'No'}</p>
        </div>
        <button className="btn btn-primary" onClick={publish}><Trophy size={14}/> Publish All Results</button>
      </div>

      {data.answers.map((ans, i) => (
        <div key={ans.question_id} className="card" style={{ marginBottom:12 }}>
          <div className="flex-between" style={{ marginBottom:10 }}>
            <span className="fw-600" style={{ fontSize:13 }}>Q{i+1} · <span className="badge badge-primary">{ans.type}</span></span>
            <span className="text-muted text-sm">{ans.marks} max marks</span>
          </div>
          <p style={{ marginBottom:12, lineHeight:1.6 }}>{ans.text}</p>

          {(ans.type === 'mcq' || ans.type === 'true_false') && (
            <div style={{ display:'flex', gap:12, marginBottom:12, flexWrap:'wrap' }}>
              {['a','b','c','d'].filter(k => ans[`option_${k}`]).map(k => (
                <span key={k} style={{
                  padding:'4px 12px', borderRadius:99, fontSize:12.5, fontWeight:600,
                  background: k === ans.correct_ans ? '#D1FAE5' : k === ans.selected_option ? '#FEE2E2' : 'var(--bg)',
                  color: k === ans.correct_ans ? '#065F46' : k === ans.selected_option ? '#991B1B' : 'var(--text-secondary)',
                  border: '1.5px solid',
                  borderColor: k === ans.correct_ans ? '#6EE7B7' : k === ans.selected_option ? '#FCA5A5' : 'var(--border)',
                }}>
                  {k.toUpperCase()}: {ans[`option_${k}`]}
                </span>
              ))}
            </div>
          )}

          {(ans.type === 'short' || ans.type === 'long') && (
            <div style={{ background:'var(--bg)', padding:12, borderRadius:'var(--radius-md)', marginBottom:12, fontSize:13.5 }}>
              <strong>Answer:</strong> {ans.text_answer || <em style={{ color:'var(--text-muted)' }}>No answer provided</em>}
            </div>
          )}

          {(ans.type === 'short' || ans.type === 'long') && (
            <div className="grid-2" style={{ gap:12 }}>
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label">Marks Awarded</label>
                <input className="form-control" type="number" step="0.5" min={0} max={ans.marks}
                  value={grades[ans.question_id]?.marks || 0}
                  onChange={e => setGrades(g => ({ ...g, [ans.question_id]: { ...g[ans.question_id], marks: e.target.value } }))}
                />
              </div>
              <div className="form-group" style={{ margin:0 }}>
                <label className="form-label">Comment</label>
                <input className="form-control" value={grades[ans.question_id]?.comment || ''}
                  onChange={e => setGrades(g => ({ ...g, [ans.question_id]: { ...g[ans.question_id], comment: e.target.value } }))}
                  placeholder="Optional feedback…"
                />
              </div>
            </div>
          )}

          {(ans.type === 'short' || ans.type === 'long') && (
            <button className="btn btn-sm btn-outline mt-16" onClick={() => save(ans.id || i, ans.question_id)}>
              <Save size={12}/> Save Grade
            </button>
          )}

          {(ans.type === 'mcq' || ans.type === 'true_false') && (
            <div style={{ fontSize:13 }}>
              {ans.is_correct === 1
                ? <span className="badge badge-success">✓ Correct — {ans.marks_awarded} marks</span>
                : <span className="badge badge-danger">✗ Incorrect — 0 marks</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function EvaluationPage() {
  const { exam_id } = useParams();
  const navigate     = useNavigate();
  const [attempts, setAttempts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [examId, setExamId]     = useState(exam_id);

  // If no exam_id param, show list of evaluation-status exams
  const [exams, setExams]   = useState([]);
  const [classes, setClasses] = useState([]);
  const [classFilter, setClassFilter] = useState('');

  useEffect(() => {
    if (!examId) {
      API.get('/teacher/exams').then(r => setExams(r.data.filter(e => e.status === 'evaluation'))).catch(()=>{});
      API.get('/teacher/classes').then(r => setClasses(r.data)).catch(()=>{});
    } else {
      API.get(`/teacher/exams/${examId}/attempts`)
        .then(r => setAttempts(r.data))
        .catch(() => toast.error('Failed to load attempts'))
        .finally(() => setLoading(false));
    }
  }, [examId]);

  if (!examId) return (
    <Layout>
      <div className="page-header"><h1 className="page-title">Evaluation</h1><p className="page-subtitle">Exams awaiting evaluation</p></div>
      <div className="card" style={{ padding: 14, marginBottom: 14 }}>
        <div className="flex gap-8">
          <span style={{ fontSize:13, fontWeight:600, color:'var(--text-secondary)' }}>Filter by Class:</span>
          <select className="form-control" style={{ width: 200 }} value={classFilter} onChange={e => setClassFilter(e.target.value)}>
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Title</th><th>Code</th><th>Subject</th><th>Class</th><th>Action</th></tr></thead>
            <tbody>
              {exams.filter(e => !classFilter || String(e.class_id) === String(classFilter)).map(e => (
                <tr key={e.id}>
                  <td className="fw-600">{e.title}</td>
                  <td><code style={{ background:'var(--primary-pale)', padding:'2px 8px', borderRadius:6, fontSize:12, color:'var(--primary)' }}>{e.code}</code></td>
                  <td>{e.subject_name}</td>
                  <td><button className="btn btn-sm btn-primary" onClick={() => setExamId(e.id)}>Evaluate</button></td>
                </tr>
              ))}
              {!exams.length && <tr><td colSpan={4} style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>No exams in evaluation stage</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );

  if (selected) return (
    <Layout>
      <AttemptView attempt={selected} onBack={() => setSelected(null)} onSaved={() => { setSelected(null); navigate('/teacher/exams'); }} />
    </Layout>
  );

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Student Attempts</h1>
          <p className="page-subtitle">Click a student to evaluate their answers</p>
        </div>
        <button className="btn btn-ghost" onClick={() => { setExamId(null); setAttempts([]); }}><ChevronLeft size={14}/> All Exams</button>
      </div>
      {loading ? <div className="loading-spinner"><div className="spinner"/></div> : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Roll No</th><th>Submitted</th><th>Tab Switches</th><th>Auto Submit</th><th>Action</th></tr></thead>
              <tbody>
                {attempts.map(a => (
                  <tr key={a.id}>
                    <td className="fw-600">{a.student_name}</td>
                    <td className="text-muted">{a.roll_number || '—'}</td>
                    <td className="text-sm text-muted">{a.submitted_at ? new Date(a.submitted_at).toLocaleString() : 'Not submitted'}</td>
                    <td><span className={`badge ${a.tab_switches > 3 ? 'badge-danger' : 'badge-gray'}`}>{a.tab_switches}</span></td>
                    <td>{a.auto_submitted ? <span className="badge badge-warning">Auto</span> : <span className="badge badge-success">Manual</span>}</td>
                    <td><button className="btn btn-sm btn-primary" onClick={() => setSelected(a)}>Evaluate</button></td>
                  </tr>
                ))}
                {!attempts.length && <tr><td colSpan={6} style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>No submissions yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}

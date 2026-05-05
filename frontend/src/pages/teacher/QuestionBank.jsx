import React, { useEffect, useState, useCallback } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { Plus, Upload, Edit2, Trash2, X, Filter, Download } from 'lucide-react';

const TYPES = ['mcq','short','long','true_false'];
const DIFFS = ['easy','medium','hard'];

function QuestionModal({ question, subjects, onClose, onSave }) {
  const [form, setForm] = useState(question ? {
    ...question,
    subject_id: question.subject_id ? String(question.subject_id) : '',
    marks: question.marks || 1,
  } : {
    type:'mcq', text:'', option_a:'', option_b:'', option_c:'', option_d:'',
    correct_ans:'', marks:1, difficulty:'medium', subject_id:'', tags:''
  });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const isMCQ = form.type === 'mcq' || form.type === 'true_false';

  const submit = async e => {
    e.preventDefault();
    try {
      if (question?.id) { await API.put(`/teacher/questions/${question.id}`, form); toast.success('Updated'); }
      else { await API.post('/teacher/questions', form); toast.success('Created'); }
      onSave();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:640 }}>
        <div className="flex-between" style={{ marginBottom:20 }}>
          <h3 className="modal-title" style={{ margin:0 }}>{question?.id ? 'Edit' : 'Add'} Question</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="form-control" value={form.type} onChange={set('type')}>
                {TYPES.map(t => <option key={t} value={t}>{t.replace('_',' ').toUpperCase()}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <select className="form-control" value={form.subject_id} onChange={set('subject_id')}>
                <option value="">— None —</option>
                {subjects.map(sub => <option key={sub.id} value={String(sub.id)}>{sub.name}{sub.class_name ? ` (${sub.class_name})` : ''}</option>)}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Question Text *</label>
            <textarea className="form-control" value={form.text} onChange={set('text')} required placeholder="Enter question…" style={{ minHeight:90 }}/>
          </div>
          {isMCQ && (
            <div className="grid-2">
              {['a','b','c','d'].map(opt => (
                <div className="form-group" key={opt}>
                  <label className="form-label">Option {opt.toUpperCase()}</label>
                  <input className="form-control" value={form[`option_${opt}`]} onChange={set(`option_${opt}`)} placeholder={`Option ${opt.toUpperCase()}`}/>
                </div>
              ))}
            </div>
          )}
          {isMCQ && (
            <div className="form-group">
              <label className="form-label">Correct Answer</label>
              <select className="form-control" value={form.correct_ans} onChange={set('correct_ans')}>
                <option value="">Select correct answer</option>
                {form.type === 'true_false'
                  ? ['a','b'].map(v => <option key={v} value={v}>{v === 'a' ? 'True' : 'False'}</option>)
                  : ['a','b','c','d'].map(v => <option key={v} value={v}>Option {v.toUpperCase()}</option>)}
              </select>
            </div>
          )}
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Marks</label>
              <input className="form-control" type="number" step="0.5" value={form.marks} onChange={set('marks')} min={0.5}/>
            </div>
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select className="form-control" value={form.difficulty} onChange={set('difficulty')}>
                {DIFFS.map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Tags (comma-separated)</label>
            <input className="form-control" value={form.tags} onChange={set('tags')} placeholder="e.g. loops, recursion"/>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">{question?.id ? 'Save Changes' : 'Add Question'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CSVTemplateModal({ onClose }) {
  const download = () => {
    const csv = [
      'type,text,option_a,option_b,option_c,option_d,correct_ans,marks,difficulty,tags,subject_id',
      'mcq,What is Java?,A language,A coffee,A planet,A bird,a,2,easy,java,',
      'short,Explain OOP.,,,,,,5,medium,oop,',
      'long,Write a Java program.,,,,,,10,hard,java,',
      'true_false,Is Java OOP?,True,False,,,a,1,easy,basics,'
    ].join('\n');
    const blob = new Blob([csv], { type:'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'questions_template.csv'; a.click();
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:560 }}>
        <div className="flex-between" style={{ marginBottom:16 }}>
          <h3 className="modal-title" style={{ margin:0 }}>CSV Import Format</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>
        <div style={{ background:'var(--bg)', borderRadius:'var(--radius-md)', padding:14, marginBottom:12, fontSize:13 }}>
          <div style={{ fontWeight:700, marginBottom:6 }}>Header row (required):</div>
          <code style={{ fontSize:11.5, display:'block', color:'var(--primary)', whiteSpace:'pre', lineHeight:1.8 }}>
{`type,text,option_a,option_b,option_c,option_d,correct_ans,marks,difficulty,tags,subject_id`}
          </code>
        </div>
        <div style={{ background:'var(--bg)', borderRadius:'var(--radius-md)', padding:14, marginBottom:12 }}>
          <div style={{ fontWeight:700, marginBottom:6, fontSize:13 }}>Example rows:</div>
          <code style={{ fontSize:11, display:'block', color:'var(--text-secondary)', whiteSpace:'pre', lineHeight:1.9 }}>
{`mcq,What is Java?,A language,A coffee,A planet,A bird,a,2,easy,java,1
short,Explain OOP.,,,,,,5,medium,oop,1
long,Write a Java program.,,,,,,10,hard,java,1
true_false,Is Java OOP?,True,False,,,a,1,easy,basics,1`}
          </code>
        </div>
        <div style={{ fontSize:12.5, color:'var(--text-secondary)', lineHeight:1.7, marginBottom:16 }}>
          <strong>type:</strong> mcq | short | long | true_false<br/>
          <strong>correct_ans:</strong> a/b/c/d for MCQ · a = True, b = False for true_false · blank for short/long<br/>
          <strong>difficulty:</strong> easy | medium | hard<br/>
          <strong>subject_id:</strong> numeric ID from your subjects (optional, leave blank if unknown)<br/>
          <strong>tags:</strong> comma-separated keywords (optional)
        </div>
        <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
          <button className="btn btn-outline" onClick={download}><Download size={13}/> Download Template</button>
          <button className="btn btn-primary" onClick={onClose}>Got it</button>
        </div>
      </div>
    </div>
  );
}

export default function QuestionBank() {
  const [questions, setQuestions] = useState([]);
  const [classes,   setClasses]   = useState([]);
  const [subjects,  setSubjects]  = useState([]);
  const [total,     setTotal]     = useState(0);
  const [page,      setPage]      = useState(1);
  const [editing,   setEditing]   = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showCSV,   setShowCSV]   = useState(false);

  // Enforced flow: Class → Subject → Questions
  const [selClass,   setSelClass]   = useState('');
  const [selSubject, setSelSubject] = useState('');
  const [selType,    setSelType]    = useState('');
  const [selDiff,    setSelDiff]    = useState('');

  // Subjects filtered by selected class
  const filteredSubjects = selClass
    ? subjects.filter(s => String(s.class_id) === String(selClass))
    : subjects;

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page, limit:15 });
    if (selSubject) params.append('subject_id', selSubject);
    if (selType)    params.append('type', selType);
    if (selDiff)    params.append('difficulty', selDiff);
    try {
      const { data } = await API.get(`/teacher/questions?${params}`);
      setQuestions(data.data); setTotal(data.total);
    } catch { toast.error('Failed to load questions'); }
  }, [page, selSubject, selType, selDiff]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    API.get('/teacher/classes').then(r => setClasses(r.data)).catch(()=>{});
    API.get('/teacher/subjects').then(r => setSubjects(r.data)).catch(()=>{});
  }, []);

  // When class changes, clear subject filter
  const handleClassChange = v => { setSelClass(v); setSelSubject(''); setPage(1); };
  const handleSubjectChange = v => { setSelSubject(v); setPage(1); };

  const del = async id => {
    if (!window.confirm('Delete question?')) return;
    try { await API.delete(`/teacher/questions/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const handleCSVImport = async e => {
    const file = e.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await API.post('/teacher/questions/import-csv', form, { headers:{ 'Content-Type':'multipart/form-data' } });
      toast.success(data.message); load();
    } catch { toast.error('CSV import failed'); }
    e.target.value = '';
  };

  const diffBadge = d => ({
    easy:   <span className="badge badge-success">Easy</span>,
    medium: <span className="badge badge-warning">Medium</span>,
    hard:   <span className="badge badge-danger">Hard</span>
  }[d]);

  const typeBadge = t => ({
    mcq:        <span className="badge badge-primary">MCQ</span>,
    short:      <span className="badge badge-info">Short</span>,
    long:       <span className="badge badge-warning">Long</span>,
    true_false: <span className="badge badge-success">T/F</span>,
  }[t] || <span className="badge badge-gray">{t}</span>);

  const selectedClassName = classes.find(c => String(c.id) === String(selClass))?.name || '';
  const selectedSubjectName = subjects.find(s => String(s.id) === String(selSubject))?.name || '';

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Question Bank</h1>
          <p className="page-subtitle">{total} questions total</p>
        </div>
        <div className="flex gap-8">
          <button className="btn btn-ghost btn-sm" onClick={() => setShowCSV(true)}>📋 CSV Format</button>
          <label className="btn btn-outline" style={{ cursor:'pointer' }}>
            <Upload size={14}/> Import CSV
            <input type="file" accept=".csv" style={{ display:'none' }} onChange={handleCSVImport}/>
          </label>
          <button className="btn btn-primary" onClick={() => { setEditing(null); setShowModal(true); }}>
            <Plus size={15}/> Add Question
          </button>
        </div>
      </div>

      {/* ── Enforced filter flow: Class → Subject → Filters ── */}
      <div className="card" style={{ padding:16, marginBottom:16 }}>
        <div style={{ fontSize:12, fontWeight:700, textTransform:'uppercase', letterSpacing:0.5, color:'var(--text-secondary)', marginBottom:12 }}>
          Filter Questions — Step by step
        </div>
        <div style={{ display:'flex', gap:10, flexWrap:'wrap', alignItems:'flex-end' }}>

          {/* Step 1: Class */}
          <div>
            <div style={{ fontSize:11.5, color:'var(--text-muted)', marginBottom:4, fontWeight:600 }}>① Select Class</div>
            <select
              className="form-control" style={{ width:180 }}
              value={selClass} onChange={e => handleClassChange(e.target.value)}
            >
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
            </select>
          </div>

          {/* Arrow */}
          <div style={{ fontSize:18, color:'var(--text-muted)', paddingBottom:2 }}>→</div>

          {/* Step 2: Subject (filtered by class) */}
          <div>
            <div style={{ fontSize:11.5, color:'var(--text-muted)', marginBottom:4, fontWeight:600 }}>② Select Subject</div>
            <select
              className="form-control" style={{ width:190 }}
              value={selSubject} onChange={e => handleSubjectChange(e.target.value)}
            >
              <option value="">All Subjects</option>
              {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          {/* Arrow */}
          <div style={{ fontSize:18, color:'var(--text-muted)', paddingBottom:2 }}>→</div>

          {/* Step 3: Type filter */}
          <div>
            <div style={{ fontSize:11.5, color:'var(--text-muted)', marginBottom:4, fontWeight:600 }}>③ Type</div>
            <select className="form-control" style={{ width:130 }} value={selType} onChange={e => { setSelType(e.target.value); setPage(1); }}>
              <option value="">All Types</option>
              {TYPES.map(t => <option key={t} value={t}>{t.replace('_',' ').toUpperCase()}</option>)}
            </select>
          </div>

          {/* Step 4: Difficulty */}
          <div>
            <div style={{ fontSize:11.5, color:'var(--text-muted)', marginBottom:4, fontWeight:600 }}>④ Difficulty</div>
            <select className="form-control" style={{ width:120 }} value={selDiff} onChange={e => { setSelDiff(e.target.value); setPage(1); }}>
              <option value="">All</option>
              {DIFFS.map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase()+d.slice(1)}</option>)}
            </select>
          </div>

          {/* Clear */}
          {(selClass || selSubject || selType || selDiff) && (
            <button className="btn btn-ghost btn-sm" style={{ marginBottom:0 }} onClick={() => { setSelClass(''); setSelSubject(''); setSelType(''); setSelDiff(''); setPage(1); }}>
              ✕ Clear all
            </button>
          )}
        </div>

        {/* Active filter breadcrumb */}
        {(selClass || selSubject) && (
          <div style={{ marginTop:10, display:'flex', alignItems:'center', gap:8, fontSize:12.5 }}>
            <span style={{ color:'var(--text-muted)' }}>Showing:</span>
            {selClass && <span className="badge badge-primary">{selectedClassName}</span>}
            {selSubject && <><span style={{ color:'var(--text-muted)' }}>→</span><span className="badge badge-info">{selectedSubjectName}</span></>}
            {selType && <><span style={{ color:'var(--text-muted)' }}>→</span><span className="badge badge-gray">{selType.toUpperCase()}</span></>}
          </div>
        )}
      </div>

      {/* Questions table */}
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>#</th><th>Question</th><th>Type</th><th>Subject</th><th>Class</th><th>Marks</th><th>Difficulty</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {questions.map((q, i) => (
                <tr key={q.id}>
                  <td className="text-muted text-sm">{(page-1)*15+i+1}</td>
                  <td style={{ maxWidth:280, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }} className="fw-600">{q.text}</td>
                  <td>{typeBadge(q.type)}</td>
                  <td className="text-muted text-sm">{q.subject_name || '—'}</td>
                  <td className="text-muted text-sm">{q.class_name || '—'}</td>
                  <td>{q.marks}</td>
                  <td>{diffBadge(q.difficulty)}</td>
                  <td>
                    <div className="flex gap-8">
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(q); setShowModal(true); }}><Edit2 size={13}/></button>
                      <button className="btn btn-ghost btn-sm" onClick={() => del(q.id)}><Trash2 size={13} color="var(--danger)"/></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!questions.length && (
                <tr><td colSpan={8} style={{ textAlign:'center', padding:48, color:'var(--text-muted)' }}>
                  {selClass && !selSubject ? '← Select a subject above to see questions' : 'No questions found. Add some or adjust filters.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        {total > 15 && (
          <div className="flex gap-8 mt-16" style={{ justifyContent:'center' }}>
            <button className="btn btn-outline btn-sm" disabled={page===1} onClick={() => setPage(p=>p-1)}>← Prev</button>
            <span style={{ padding:'6px 12px', fontSize:13 }}>Page {page} of {Math.ceil(total/15)}</span>
            <button className="btn btn-outline btn-sm" disabled={page*15>=total} onClick={() => setPage(p=>p+1)}>Next →</button>
          </div>
        )}
      </div>

      {showModal && (
        <QuestionModal question={editing} subjects={subjects} onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }}/>
      )}
      {showCSV && <CSVTemplateModal onClose={() => setShowCSV(false)}/>}
    </Layout>
  );
}

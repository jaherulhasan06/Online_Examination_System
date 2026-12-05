import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Check, Search } from 'lucide-react';

const STEPS = ['Basic Info', 'Settings', 'Add Questions', 'Review & Launch'];

function StepsIndicator({ current }) {
  return (
    <div className="steps-indicator" style={{ marginBottom: 32 }}>
      {STEPS.map((label, i) => (
        <React.Fragment key={i}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div className={`step-circle ${i < current ? 'done' : i === current ? 'active' : ''}`}>
              {i < current ? <Check size={14} /> : i + 1}
            </div>
            <span className={`step-label ${i === current ? 'active' : i < current ? 'done' : ''}`}>{label}</span>
          </div>
          {i < STEPS.length - 1 && <div className={`step-line${i < current ? ' done' : ''}`} />}
        </React.Fragment>
      ))}
    </div>
  );
}

export default function ExamWizard() {
  const navigate = useNavigate();
  const [step, setStep]         = useState(0);
  const [classes, setClasses]   = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedQs, setSelectedQs] = useState([]);
  const [createdExam, setCreatedExam] = useState(null);
  const [qSearch, setQSearch]   = useState('');
  const [qTypeFilter, setQTypeFilter] = useState('');

  const [form, setForm] = useState({
    title: '', description: '', class_id: '', subject_id: '',
    duration_mins: 60, passing_marks: 40,
    scheduled_at: '', shuffle_q: true, shuffle_opts: true, allow_review: false
  });

  const set = k => e => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(f => ({ ...f, [k]: val }));
  };

  useEffect(() => {
    API.get('/teacher/classes').then(r => setClasses(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (form.class_id) {
      API.get('/teacher/subjects').then(r => {
        setSubjects(r.data.filter(s => s.class_id === parseInt(form.class_id)));
      }).catch(() => {});
    }
  }, [form.class_id]);

  // Step 2: fetch ALL questions (not filtered by subject so nothing is hidden)
  useEffect(() => {
    if (step === 2) {
      API.get('/teacher/questions?limit=500')
        .then(r => setQuestions(r.data.data || []))
        .catch(() => toast.error('Failed to load questions'));
    }
  }, [step]);

  const createExam = async () => {
    try {
      const { data } = await API.post('/teacher/exams', form);
      setCreatedExam(data);
      setStep(2);
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to create exam'); }
  };

  const addQuestions = async () => {
    if (!selectedQs.length) { toast.error('Select at least one question'); return; }
    try {
      await API.post(`/teacher/exams/${createdExam.id}/questions`, { question_ids: selectedQs });
      toast.success(`${selectedQs.length} questions added`);
      setStep(3);
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const publishExam = async (status) => {
    try {
      await API.put(`/teacher/exams/${createdExam.id}/status`, { status });
      toast.success(`Exam set to "${status}"`);
      navigate('/teacher/exams');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const toggleQ = id => setSelectedQs(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const selectAll = () => {
    const visible = filteredQuestions.map(q => q.id);
    const allSelected = visible.every(id => selectedQs.includes(id));
    if (allSelected) setSelectedQs(s => s.filter(id => !visible.includes(id)));
    else setSelectedQs(s => [...new Set([...s, ...visible])]);
  };

  const filteredQuestions = questions.filter(q => {
    const matchSearch = !qSearch || q.text.toLowerCase().includes(qSearch.toLowerCase());
    const matchType   = !qTypeFilter || q.type === qTypeFilter;
    return matchSearch && matchType;
  });

  const typeBadgeColor = t => ({
    mcq: 'badge-primary', short: 'badge-info',
    long: 'badge-warning', true_false: 'badge-success'
  })[t] || 'badge-gray';

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">Create New Exam</h1>
        <p className="page-subtitle">Complete all steps to launch your exam</p>
      </div>

      <div className="card" style={{ maxWidth: 780, margin: '0 auto' }}>
        <StepsIndicator current={step} />

        {/* ── STEP 0: Basic Info ───────────────────────── */}
        {step === 0 && (
          <div>
            <h3 style={{ marginBottom: 20, fontSize: 16, fontWeight: 700 }}>Basic Information</h3>
            <div className="form-group">
              <label className="form-label">Exam Title *</label>
              <input className="form-control" value={form.title} onChange={set('title')} required placeholder="e.g. Midterm Examination 2024" />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-control" value={form.description} onChange={set('description')} placeholder="Optional exam description…" />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Class *</label>
                <select className="form-control" value={form.class_id} onChange={set('class_id')} required>
                  <option value="">Select class</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>
                  ))}
                </select>
                {classes.length === 0 && (
                  <p style={{ fontSize: 11.5, color: '#D97706', marginTop: 4 }}>
                    ⚠️ No classes yet. <a href="/teacher/classes" style={{ color: 'var(--primary)' }}>Create a class first</a>
                  </p>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Subject *</label>
                <select className="form-control" value={form.subject_id} onChange={set('subject_id')} required>
                  <option value="">Select subject</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                {form.class_id && subjects.length === 0 && (
                  <p style={{ fontSize: 11.5, color: '#D97706', marginTop: 4 }}>
                    ⚠️ No subjects for this class yet. <a href="/teacher/subjects" style={{ color: 'var(--primary)' }}>Create a subject first</a>
                  </p>
                )}
              </div>
            </div>
            <div className="flex" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
              <button className="btn btn-primary" onClick={() => {
                if (!form.title || !form.class_id || !form.subject_id) { toast.error('Fill all required fields'); return; }
                setStep(1);
              }}>Next →</button>
            </div>
          </div>
        )}

        {/* ── STEP 1: Settings ─────────────────────────── */}
        {step === 1 && (
          <div>
            <h3 style={{ marginBottom: 20, fontSize: 16, fontWeight: 700 }}>Exam Settings</h3>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Duration (minutes)</label>
                <input className="form-control" type="number" value={form.duration_mins} onChange={set('duration_mins')} min={5} />
              </div>
              <div className="form-group">
                <label className="form-label">Total Marks</label>
                <input className="form-control" type="text" value="Auto — sum of selected questions" readOnly disabled />
              </div>
              <div className="form-group">
                <label className="form-label">Passing Marks</label>
                <input className="form-control" type="number" value={form.passing_marks} onChange={set('passing_marks')} min={0} />
              </div>
              <div className="form-group">
                <label className="form-label">Schedule Date/Time</label>
                <input className="form-control" type="datetime-local" value={form.scheduled_at} onChange={set('scheduled_at')} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
              {[
                { k: 'shuffle_q',    label: 'Shuffle questions per student' },
                { k: 'shuffle_opts', label: 'Shuffle MCQ options per student' },
                { k: 'allow_review', label: 'Allow students to review answers after result' },
              ].map(({ k, label }) => (
                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 14 }}>
                  <input type="checkbox" checked={form[k]} onChange={set(k)} style={{ accentColor: 'var(--primary)', width: 16, height: 16 }} />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex gap-8" style={{ justifyContent: 'flex-end', marginTop: 24 }}>
              <button className="btn btn-ghost" onClick={() => setStep(0)}>← Back</button>
              <button className="btn btn-primary" onClick={createExam}>Create Exam & Add Questions →</button>
            </div>
          </div>
        )}

        {/* ── STEP 2: Add Questions ─────────────────────── */}
        {step === 2 && createdExam && (
          <div>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Select Questions</h3>
              <span className="badge badge-primary">{selectedQs.length} selected</span>
            </div>

            {/* Search + filter bar */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  className="form-control"
                  style={{ paddingLeft: 32 }}
                  placeholder="Search questions…"
                  value={qSearch}
                  onChange={e => setQSearch(e.target.value)}
                />
              </div>
              <select className="form-control" style={{ width: 140 }} value={qTypeFilter} onChange={e => setQTypeFilter(e.target.value)}>
                <option value="">All Types</option>
                <option value="mcq">MCQ</option>
                <option value="short">Short</option>
                <option value="long">Long</option>
                <option value="true_false">True/False</option>
              </select>
              <button className="btn btn-outline btn-sm" onClick={selectAll}>
                {filteredQuestions.every(q => selectedQs.includes(q.id)) ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            {/* Questions list */}
            {questions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ fontWeight: 600, marginBottom: 8 }}>No questions in your question bank yet.</p>
                <p style={{ fontSize: 13 }}>Go to <a href="/teacher/questions" style={{ color: 'var(--primary)' }}>Question Bank</a> to add questions first, then come back.</p>
              </div>
            ) : filteredQuestions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                No questions match your search/filter.
              </div>
            ) : (
              <div style={{ maxHeight: 360, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                {filteredQuestions.map(q => {
                  const isSelected = selectedQs.includes(q.id);
                  return (
                    <label key={q.id} style={{
                      display: 'flex', alignItems: 'flex-start', gap: 12,
                      padding: '12px 16px',
                      borderBottom: '1px solid var(--border-light)',
                      cursor: 'pointer',
                      background: isSelected ? 'var(--primary-pale)' : 'white',
                      transition: 'background 0.15s',
                    }}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleQ(q.id)}
                        style={{ accentColor: 'var(--primary)', width: 16, height: 16, marginTop: 3, flexShrink: 0 }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 500, lineHeight: 1.5, marginBottom: 5 }}>{q.text}</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <span className={`badge ${typeBadgeColor(q.type)}`}>{q.type.replace('_', ' ')}</span>
                          <span className="badge badge-gray">{q.marks} mark{q.marks > 1 ? 's' : ''}</span>
                          {q.subject_name && <span className="badge badge-info">{q.subject_name}</span>}
                          {q.difficulty && <span className="badge badge-gray">{q.difficulty}</span>}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)' }}>
              Showing {filteredQuestions.length} of {questions.length} questions
            </div>

            <div className="flex gap-8" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
              <button className="btn btn-ghost" onClick={() => setStep(1)}>← Back</button>
              <button className="btn btn-primary" onClick={addQuestions} disabled={!selectedQs.length}>
                Add {selectedQs.length || ''} Questions →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Review & Launch ──────────────────── */}
        {step === 3 && createdExam && (
          <div>
            <h3 style={{ marginBottom: 20, fontSize: 16, fontWeight: 700 }}>Review & Launch</h3>
            <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius-md)', padding: 20, marginBottom: 20 }}>
              {[
                ['Title',       form.title],
                ['Class',       classes.find(c => c.id === parseInt(form.class_id))?.name || '—'],
                ['Subject',     subjects.find(s => s.id === parseInt(form.subject_id))?.name || '—'],
                ['Duration',    `${form.duration_mins} minutes`],
                ['Total Marks', questions.filter(q => selectedQs.includes(q.id)).reduce((t, q) => t + parseFloat(q.marks || 0), 0)],
                ['Pass Marks',  form.passing_marks],
                ['Questions',   selectedQs.length],
                ['Exam Code',
                  <code style={{ background: 'var(--primary-pale)', padding: '2px 10px', borderRadius: 6, color: 'var(--primary)', fontWeight: 700, fontSize: 15 }}>
                    {createdExam.code}
                  </code>
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex-between" style={{ padding: '9px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span className="text-muted fw-600" style={{ fontSize: 13 }}>{k}</span>
                  <span className="fw-600">{v}</span>
                </div>
              ))}
            </div>

            <div style={{ background: '#EDE9FE', borderRadius: 'var(--radius-md)', padding: '14px 16px', marginBottom: 20, fontSize: 13 }}>
              📋 Share exam code <strong style={{ fontSize: 15 }}>{createdExam.code}</strong> with students.
              Set to <strong>Live</strong> when ready to start the exam.
            </div>

            <div className="flex gap-8" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => publishExam('upcoming')}>📅 Set as Upcoming</button>
              <button className="btn btn-primary" onClick={() => publishExam('live')}>🚀 Go Live Now</button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

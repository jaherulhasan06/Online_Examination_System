import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Plus, Play, Eye, BarChart2, ArrowRight } from 'lucide-react';

const STATUS_META = {
  draft:      { badge:'badge-gray',    label:'Draft' },
  upcoming:   { badge:'badge-info',    label:'Upcoming' },
  live:       { badge:'badge-success', label:'🔴 Live' },
  evaluation: { badge:'badge-warning', label:'Evaluation' },
  published:  { badge:'badge-primary', label:'Published' },
};

const NEXT_STATUS = { draft:'upcoming', upcoming:'live', live:'evaluation', evaluation:'published' };

export default function TeacherExams() {
  const [exams, setExams]       = useState([]);
  const [classes, setClasses]   = useState([]);
  const [classFilter, setClassFilter] = useState('');
  const navigate = useNavigate();

  const load = async () => {
    try { const { data } = await API.get('/teacher/exams'); setExams(data); }
    catch { toast.error('Failed to load'); }
  };

  useEffect(() => { load(); API.get('/teacher/classes').then(r => setClasses(r.data)).catch(()=>{}); }, []);

  const advance = async (exam) => {
    const next = NEXT_STATUS[exam.status];
    if (!next) { toast('Already at final status'); return; }
    try {
      await API.put(`/teacher/exams/${exam.id}/status`, { status: next });
      toast.success(`Exam moved to ${next}`);
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Exams</h1>
          <p className="page-subtitle">Manage all your exams and their lifecycle</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/teacher/exams/create')}>
          <Plus size={15}/> Create Exam
        </button>
      </div>

      {/* Class filter */}
      <div className="card" style={{ padding: 14, marginBottom: 16 }}>
        <div className="flex gap-8" style={{ alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Filter by Class:</span>
          <select className="form-control" style={{ width: 220 }} value={classFilter} onChange={e => setClassFilter(e.target.value)}>
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
          </select>
          {classFilter && <button className="btn btn-ghost btn-sm" onClick={() => setClassFilter('')}>Clear</button>}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th><th>Code</th><th>Subject</th><th>Class</th>
                <th>Status</th><th>Questions</th><th>Attempts</th><th>Duration</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {exams.filter(e => !classFilter || String(e.class_id) === String(classFilter)).map(e => {
                const meta = STATUS_META[e.status] || {};
                return (
                  <tr key={e.id}>
                    <td className="fw-600">{e.title}</td>
                    <td>
                      <code style={{ background:'var(--primary-pale)', padding:'2px 8px', borderRadius:6, fontSize:12, color:'var(--primary)', fontWeight:700 }}>
                        {e.code}
                      </code>
                    </td>
                    <td className="text-muted">{e.subject_name}</td>
                    <td className="text-muted">{e.class_name}</td>
                    <td><span className={`badge ${meta.badge}`}>{meta.label}</span></td>
                    <td>{e.question_count}</td>
                    <td>{e.attempt_count}</td>
                    <td>{e.duration_mins} min</td>
                    <td>
                      <div className="flex gap-8">
                        {NEXT_STATUS[e.status] && (
                          <button className="btn btn-sm btn-primary" onClick={() => advance(e)}>
                            <ArrowRight size={12}/> {NEXT_STATUS[e.status]}
                          </button>
                        )}
                        {e.status === 'evaluation' && (
                          <button className="btn btn-sm btn-outline" onClick={() => navigate(`/teacher/evaluation/${e.id}`)}>
                            <Eye size={12}/> Evaluate
                          </button>
                        )}
                        {e.status === 'published' && (
                          <button className="btn btn-sm btn-outline" onClick={() => navigate(`/teacher/analytics/${e.id}`)}>
                            <BarChart2 size={12}/> Analytics
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!exams.length && (
                <tr><td colSpan={9} style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>No exams yet. Create your first exam!</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

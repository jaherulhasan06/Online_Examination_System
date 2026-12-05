import React, { useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Search, Clock, BookOpen, Award, ArrowRight } from 'lucide-react';

export default function EnterExam() {
  const navigate = useNavigate();
  const [code, setCode]       = useState('');
  const [exam, setExam]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(false);

  const search = async e => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setExam(null);
    try {
      const { data } = await API.get(`/student/exam/${code.trim().toUpperCase()}`);
      setExam(data);
      if (data.resumed) toast('Resuming your previous session…', { icon: '⏱️' });
    } catch (err) {
      const msg = err.response?.data?.error || 'Exam not found';
      const status = err.response?.status;
      if (status === 404) toast.error('❌ Exam code not found. Check the code and try again.');
      else if (status === 400) toast.error('⏳ ' + msg);
      else if (status === 403) toast.error('🚫 ' + msg);
      else toast.error(msg);
    } finally { setLoading(false); }
  };

  const startExam = async () => {
    setStarting(true);
    try {
      const { data } = await API.post('/student/exam/start', { exam_id: exam.exam.id });
      navigate('/student/exam', { state: { attemptId: data.attempt_id, questions: data.questions, duration: data.duration_mins, remainingSecs: data.remaining_secs, savedAnswers: data.saved_answers || {}, examTitle: exam.exam.title, examDescription: exam.exam.description, totalMarks: exam.exam.total_marks, passingMarks: exam.exam.passing_marks } });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Cannot start exam');
    } finally { setStarting(false); }
  };

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">Enter Exam</h1>
        <p className="page-subtitle">Enter the exam code provided by your teacher</p>
      </div>

      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        <div className="card" style={{ marginBottom: 20 }}>
          <form onSubmit={search}>
            <div className="form-group">
              <label className="form-label">Exam Code</label>
              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  className="form-control"
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. A1B2C3D4"
                  style={{ fontFamily: 'var(--mono)', fontSize: 16, letterSpacing: 2, textTransform: 'uppercase' }}
                  maxLength={10}
                />
                <button className="btn btn-primary" type="submit" disabled={loading || !code.trim()}>
                  {loading ? '…' : <Search size={16} />}
                </button>
              </div>
            </div>
          </form>
        </div>

        {exam && (
          <div className="card" style={{ animation: 'slideUp 0.2s ease' }}>
            <div style={{
              background: 'linear-gradient(135deg, var(--primary) 0%, var(--primary-light) 100%)',
              borderRadius: 'var(--radius-md)',
              padding: '20px',
              color: 'white',
              marginBottom: 20,
            }}>
              <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 4 }}>EXAM FOUND</div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{exam.exam.title}</div>
              <div style={{ fontSize: 13, opacity: 0.85, marginTop: 4 }}>{exam.exam.subject_name} · {exam.exam.class_name}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
              {[
                { icon: <Clock size={16} />,   label: 'Duration',     value: `${exam.exam.duration_mins} minutes` },
                { icon: <BookOpen size={16} />, label: 'Total Marks',  value: exam.exam.total_marks },
                { icon: <Award size={16} />,    label: 'Passing Marks',value: exam.exam.passing_marks },
              ].map(({ icon, label, value }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', fontWeight: 600, fontSize: 13 }}>
                    {icon}{label}
                  </span>
                  <span className="fw-700">{value}</span>
                </div>
              ))}
            </div>

            <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: 20, fontSize: 13 }}>
              ⚠️ <strong>Important:</strong> Do not switch tabs or navigate away. Tab switches are recorded and may auto-submit your exam.
            </div>

            {exam.resumed && (
              <div style={{ background: '#D1FAE5', border: '1px solid #6EE7B7', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: 20, fontSize: 13 }}>
                ⏱️ You have an ongoing session. Clicking Start will resume your exam.
              </div>
            )}

            <button className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center' }}
              onClick={startExam} disabled={starting}>
              {starting ? 'Starting…' : exam.resumed ? 'Resume Exam' : 'Start Exam'} <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}

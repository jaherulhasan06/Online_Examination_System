import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { Trophy, CheckCircle, XCircle, Eye, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function ResultDetail({ attemptId, onClose }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    API.get(`/student/results/${attemptId}`)
      .then(r => setData(r.data))
      .catch(() => toast.error('Failed to load result detail'));
  }, [attemptId]);

  if (!data) return <div className="loading-spinner"><div className="spinner" /></div>;

  const { attempt, answers } = data;
  const passed = parseFloat(attempt.obtained_marks) >= parseFloat(attempt.passing_marks);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 680, maxHeight: '85vh', overflowY: 'auto' }}>
        <div style={{
          background: passed
            ? 'linear-gradient(135deg, #059669, #34D399)'
            : 'linear-gradient(135deg, #DC2626, #F87171)',
          borderRadius: 'var(--radius-lg)',
          padding: '24px',
          color: 'white',
          textAlign: 'center',
          marginBottom: 24,
        }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>{passed ? '🏆' : '📚'}</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{passed ? 'Congratulations!' : 'Better Luck Next Time'}</div>
          <div style={{ opacity: 0.9, marginTop: 4 }}>{attempt.title}</div>
          <div style={{ fontSize: 36, fontWeight: 800, marginTop: 12, fontFamily: 'var(--mono)' }}>
            {attempt.obtained_marks} / {attempt.total_marks}
          </div>
          <div style={{ opacity: 0.85, fontSize: 14 }}>{parseFloat(attempt.percentage).toFixed(1)}% · Rank #{attempt.student_rank}</div>
        </div>

        {attempt.allow_review && answers.length > 0 && (
          <div>
            <h4 style={{ fontWeight: 700, marginBottom: 16 }}>Answer Review</h4>
            {answers.map((ans, i) => (
              <div key={i} style={{
                border: '1.5px solid',
                borderColor: ans.is_correct === 1 ? '#6EE7B7' : ans.is_correct === 0 ? '#FCA5A5' : 'var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
                marginBottom: 10,
                background: ans.is_correct === 1 ? '#F0FDF4' : ans.is_correct === 0 ? '#FFF5F5' : 'white',
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <span style={{ flexShrink: 0, marginTop: 2 }}>
                    {ans.is_correct === 1
                      ? <CheckCircle size={16} color="#059669" />
                      : ans.is_correct === 0
                        ? <XCircle size={16} color="#DC2626" />
                        : <span style={{ width: 16, height: 16, display: 'block', background: 'var(--border)', borderRadius: '50%' }} />
                    }
                  </span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 600, marginBottom: 6, fontSize: 13.5 }}>Q{i + 1}: {ans.text}</p>
                    {ans.selected_option && (
                      <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Your answer: <strong>{ans.selected_option?.toUpperCase()}</strong>
                        {ans.correct_ans && ans.selected_option !== ans.correct_ans &&
                          <> · Correct: <strong style={{ color: '#059669' }}>{ans.correct_ans.toUpperCase()}</strong></>}
                      </p>
                    )}
                    {ans.text_answer && (
                      <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Your answer: {ans.text_answer}</p>
                    )}
                    {ans.teacher_comment && (
                      <p style={{ fontSize: 12, marginTop: 4, padding: '4px 8px', background: '#FFFBEB', borderRadius: 6, color: '#92400E' }}>
                        💬 {ans.teacher_comment}
                      </p>
                    )}
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>
                      {ans.marks_awarded ?? '—'} / {ans.marks} marks
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!attempt.allow_review && (
          <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 13 }}>
            Answer review is not enabled for this exam.
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
          <button className="btn btn-outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function StudentResults() {
  const [results, setResults]     = useState([]);
  const [selected, setSelected]   = useState(null);
  const [loading, setLoading]     = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    API.get('/student/results')
      .then(r => setResults(r.data))
      .catch(() => toast.error('Failed to load results'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">My Results</h1>
        <p className="page-subtitle">View your published exam results</p>
      </div>

      {loading ? (
        <div className="loading-spinner"><div className="spinner" /></div>
      ) : !results.length ? (
        <div className="card" style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
          <Trophy size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p>No published results yet. Complete an exam to see your results here.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {results.map(r => {
            const passed = parseFloat(r.obtained_marks) >= parseFloat(r.passing_marks);
            const pct    = parseFloat(r.percentage).toFixed(1);
            return (
              <div key={r.attempt_id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%',
                  background: passed ? '#D1FAE5' : '#FEE2E2',
                  display: 'grid', placeItems: 'center', flexShrink: 0,
                  fontSize: 22,
                }}>
                  {passed ? '🏆' : '📚'}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{r.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {r.subject_name} · Submitted {new Date(r.submitted_at).toLocaleDateString()}
                  </div>
                </div>

                <div style={{ textAlign: 'center', minWidth: 80 }}>
                  <div style={{ fontWeight: 800, fontSize: 20, color: passed ? '#059669' : '#DC2626' }}>
                    {r.obtained_marks}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>/ {r.total_marks}</div>
                </div>

                <div style={{ textAlign: 'center', minWidth: 60 }}>
                  <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--primary)' }}>{pct}%</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Score</div>
                </div>

                <div style={{ textAlign: 'center', minWidth: 60 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>#{r.student_rank}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Rank</div>
                </div>

                <div style={{ minWidth: 80 }}>
                  <span className={`badge ${passed ? 'badge-success' : 'badge-danger'}`}>
                    {passed ? 'Passed' : 'Failed'}
                  </span>
                </div>

                {/* Progress bar */}
                <div style={{ minWidth: 120 }}>
                  <div style={{ height: 6, background: 'var(--border)', borderRadius: 99 }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: passed ? 'var(--success)' : 'var(--danger)', borderRadius: 99 }} />
                  </div>
                </div>

                <button className="btn btn-outline btn-sm" onClick={() => setSelected(r.attempt_id)}>
                  <Eye size={13} /> Preview
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => navigate(`/student/report-card/${r.attempt_id}`)}>
                  <Download size={13} /> Report Card
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selected && <ResultDetail attemptId={selected} onClose={() => setSelected(null)} />}
    </Layout>
  );
}

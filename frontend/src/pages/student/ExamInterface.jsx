import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { AlertTriangle, Send, Info, X } from 'lucide-react';

function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function ExamInterface() {
  const { state } = useLocation();
  const navigate  = useNavigate();

  const { attemptId, questions = [], duration = 60, examTitle = 'Exam', examDescription = '', totalMarks = 0, passingMarks = 0 } = state || {};

  const [current,   setCurrent]   = useState(0);
  const [showInfo,  setShowInfo]  = useState(!!examDescription); // show description on load
  const [answers,   setAnswers]   = useState({});
  const [timeLeft,  setTimeLeft]  = useState(duration * 60);
  const [submitted, setSubmitted] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [tabCount,  setTabCount]  = useState(0);
  const timerRef = useRef(null);
  const savedRef = useRef({});

  // ── Redirect if no state ───────────────────────────────
  useEffect(() => {
    if (!attemptId || !questions.length) {
      toast.error('Invalid exam session');
      navigate('/student/enter-exam');
    }
  }, [attemptId, questions, navigate]);

  // ── Anti-cheat: tab switch + minimize + blur detection ──
  useEffect(() => {
    let blurTimeout = null;

    const recordSwitch = (reason) => {
      if (submitted) return;
      API.post('/student/exam/tab-switch', { attempt_id: attemptId }).catch(() => {});
      toast(`⚠️ ${reason} detected! This has been recorded.`, {
        icon: '🚨',
        duration: 4000,
        style: { background: '#FEE2E2', color: '#991B1B', fontWeight: 600 }
      });
    };

    // Catches tab switch, minimize via browser, visibility hidden
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') recordSwitch('Tab switch / window minimised');
    };

    // Catches window losing focus (alt+tab, clicking another app)
    const handleBlur = () => {
      blurTimeout = setTimeout(() => {
        recordSwitch('Window focus lost');
      }, 300); // 300ms grace to avoid false positives
    };

    const handleFocus = () => {
      if (blurTimeout) clearTimeout(blurTimeout);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      if (blurTimeout) clearTimeout(blurTimeout);
    };
  }, [attemptId, submitted]);

  // ── Anti-cheat: prevent right-click ──────────────────
  useEffect(() => {
    const prevent = e => e.preventDefault();
    document.addEventListener('contextmenu', prevent);
    return () => document.removeEventListener('contextmenu', prevent);
  }, []);

  // ── Anti-cheat: prevent window resize ─────────────────
  useEffect(() => {
    if (submitted) return;
    // Lock window dimensions at start
    const lockedW = window.outerWidth;
    const lockedH = window.outerHeight;

    const handleResize = () => {
      if (submitted) return;
      const dW = Math.abs(window.outerWidth  - lockedW);
      const dH = Math.abs(window.outerHeight - lockedH);
      // Allow small tolerance (±30px) for OS chrome/taskbar auto-hide
      if (dW > 30 || dH > 30) {
        API.post('/student/exam/tab-switch', { attempt_id: attemptId }).catch(() => {});
        toast('⚠️ Window resize detected! This has been recorded.', {
          icon: '🚨', duration: 5000,
          style: { background: '#FEE2E2', color: '#991B1B', fontWeight: 600 }
        });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [attemptId, submitted]);

  // ── Anti-cheat: lock into fullscreen prompt ────────────
  useEffect(() => {
    if (submitted) return;
    // Encourage fullscreen on exam start
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !submitted) {
        API.post('/student/exam/tab-switch', { attempt_id: attemptId }).catch(() => {});
        toast('⚠️ Fullscreen exited! Please re-enter fullscreen to continue.', {
          icon: '🖥️', duration: 5000,
          style: { background: '#FEF3C7', color: '#92400E', fontWeight: 600 }
        });
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [attemptId, submitted]);

  // ── Countdown timer ───────────────────────────────────
  useEffect(() => {
    if (submitted) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          handleSubmit(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [submitted]); // eslint-disable-line

  // ── Prevent back navigation ───────────────────────────
  useEffect(() => {
    const onPop = () => { window.history.pushState(null, '', window.location.href); };
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const saveAnswer = useCallback(async (questionId, selected_option, text_answer) => {
    const key = `${questionId}-${selected_option || ''}-${text_answer || ''}`;
    if (savedRef.current[questionId] === key) return; // debounce identical saves
    savedRef.current[questionId] = key;
    setSaving(true);
    try {
      await API.post('/student/exam/save-answer', { attempt_id: attemptId, question_id: questionId, selected_option, text_answer });
    } catch { /* silent fail – saved locally */ }
    finally { setSaving(false); }
  }, [attemptId]);

  const selectOption = (qId, option) => {
    setAnswers(a => ({ ...a, [qId]: { type: 'mcq', value: option } }));
    saveAnswer(qId, option, null);
  };

  const setTextAnswer = (qId, text) => {
    setAnswers(a => ({ ...a, [qId]: { type: 'text', value: text } }));
  };

  const blurText = (qId) => {
    const val = answers[qId]?.value || '';
    saveAnswer(qId, null, val);
  };

  const handleSubmit = async (auto = false) => {
    if (submitted) return;
    clearInterval(timerRef.current);
    setSubmitted(true);
    try {
      await API.post('/student/exam/submit', { attempt_id: attemptId, auto });
      toast.success(auto ? 'Time up! Exam auto-submitted.' : 'Exam submitted successfully!');
      navigate('/student/results', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Submission failed');
    }
  };

  const confirmSubmit = () => {
    const answered = Object.keys(answers).length;
    const total    = questions.length;
    if (answered < total) {
      if (!window.confirm(`You have answered ${answered}/${total} questions. Submit anyway?`)) return;
    }
    handleSubmit(false);
  };

  if (!questions.length) return null;

  const DescriptionModal = () => (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
      backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', zIndex: 9999, padding: 20,
    }}>
      <div style={{
        background: 'white', borderRadius: 20, padding: 36,
        width: '100%', maxWidth: 520, boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
        animation: 'slideUp 0.2s ease',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--primary)', display: 'grid', placeItems: 'center' }}>
            <Info size={22} color="white" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, color: 'var(--text-primary)' }}>{examTitle}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              {questions.length} questions · {totalMarks} marks · Pass: {passingMarks}
            </div>
          </div>
        </div>
        {examDescription && (
          <div style={{
            background: 'var(--primary-pale)', borderRadius: 12, padding: '14px 16px',
            fontSize: 14, lineHeight: 1.7, color: 'var(--text-primary)', marginBottom: 20,
          }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>📋 Exam Instructions</div>
            {examDescription}
          </div>
        )}
        <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: 10, padding: '10px 14px', fontSize: 13, marginBottom: 24, lineHeight: 1.6 }}>
          ⚠️ <strong>Anti-cheat active:</strong> Tab switches, window minimize, and focus loss are all recorded. Auto-submit triggers when timer reaches zero.
        </div>
        <button
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center', padding: 14, fontSize: 15 }}
          onClick={() => setShowInfo(false)}
        >
          I understand — Start Exam →
        </button>
      </div>
    </div>
  );

  const q         = questions[current];
  const answered  = Object.keys(answers);
  const isWarning = timeLeft <= 300; // last 5 mins

  const isMCQ = q?.type === 'mcq' || q?.type === 'true_false';
  const opts  = isMCQ ? ['a','b','c','d'].filter(k => q[`option_${k}`]) : [];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', userSelect: 'none' }}>
      {showInfo && <DescriptionModal />}
      {/* Top bar */}
      <div style={{
        background: 'white',
        borderBottom: '1px solid var(--border)',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 50,
      }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 16 }}>{examTitle}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Q{current + 1} of {questions.length} · {answered.length} answered
            {saving && <span style={{ marginLeft: 8, color: 'var(--primary)' }}>Saving…</span>}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            background: isWarning ? 'var(--danger)' : 'var(--primary)',
            color: 'white',
            padding: '8px 20px',
            borderRadius: 99,
            fontFamily: 'var(--mono)',
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: 2,
            animation: isWarning ? 'pulse 1s infinite' : 'none',
          }}>
            {formatTime(timeLeft)}
          </div>
          <button className="btn btn-primary" onClick={confirmSubmit}>
            <Send size={14} /> Submit
          </button>
        </div>
      </div>

      {/* Main area */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: 20, padding: '24px', maxWidth: 1100, margin: '0 auto' }}>

        {/* Question panel */}
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <span style={{
                background: 'var(--primary)', color: 'white',
                width: 32, height: 32, borderRadius: '50%',
                display: 'grid', placeItems: 'center',
                fontWeight: 700, fontSize: 14, flexShrink: 0,
              }}>{current + 1}</span>
              <span className="badge badge-primary">{q?.type?.toUpperCase()}</span>
              <span className="badge badge-gray">{q?.marks} mark{q?.marks > 1 ? 's' : ''}</span>
            </div>

            <p style={{ fontSize: 16, lineHeight: 1.7, fontWeight: 500, marginBottom: 24 }}>{q?.text}</p>

            {isMCQ && opts.map(opt => {
              const isSelected = answers[q.id]?.value === opt;
              return (
                <button key={opt} className={`option-btn${isSelected ? ' selected' : ''}`} onClick={() => selectOption(q.id, opt)}>
                  <span className="option-key">{opt.toUpperCase()}</span>
                  {q[`option_${opt}`]}
                </button>
              );
            })}

            {(q?.type === 'short') && (
              <div className="form-group">
                <label className="form-label">Your Answer</label>
                <input
                  className="form-control"
                  value={answers[q.id]?.value || ''}
                  onChange={e => setTextAnswer(q.id, e.target.value)}
                  onBlur={() => blurText(q.id)}
                  placeholder="Type your answer here…"
                  style={{ fontSize: 14 }}
                />
              </div>
            )}

            {(q?.type === 'long') && (
              <div className="form-group">
                <label className="form-label">Your Answer</label>
                <textarea
                  className="form-control"
                  value={answers[q.id]?.value || ''}
                  onChange={e => setTextAnswer(q.id, e.target.value)}
                  onBlur={() => blurText(q.id)}
                  placeholder="Write your detailed answer here…"
                  style={{ minHeight: 160, fontSize: 14 }}
                />
              </div>
            )}
          </div>

          {/* Prev / Next */}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button className="btn btn-outline" disabled={current === 0} onClick={() => setCurrent(c => c - 1)}>← Previous</button>
            <button className="btn btn-primary" disabled={current === questions.length - 1} onClick={() => setCurrent(c => c + 1)}>Next →</button>
          </div>
        </div>

        {/* Right sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Timer card */}
          <div style={{
            background: isWarning ? 'var(--danger)' : 'var(--primary)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px',
            color: 'white',
            textAlign: 'center',
          }}>
            {isWarning && <AlertTriangle size={18} style={{ marginBottom: 6 }} />}
            <div style={{ fontFamily: 'var(--mono)', fontSize: 34, fontWeight: 700, letterSpacing: 3 }}>{formatTime(timeLeft)}</div>
            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>Time Remaining</div>
          </div>

          {/* Question grid */}
          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12 }}>Questions</div>
            <div className="question-grid">
              {questions.map((qq, i) => {
                const isAnswered = answers[qq.id] !== undefined;
                const isCurrent  = i === current;
                return (
                  <button key={qq.id}
                    className={`q-nav-btn ${isCurrent ? 'current' : isAnswered ? 'answered' : 'unanswered'}`}
                    onClick={() => setCurrent(i)}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { color: 'var(--primary)', label: 'Current' },
                { color: 'var(--success)',  label: `Answered (${answered.length})` },
                { color: 'var(--bg)',        label: `Unanswered (${questions.length - answered.length})`, border: true },
              ].map(({ color, label, border }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: color, border: border ? '1.5px solid var(--border)' : 'none', flexShrink: 0 }} />
                  {label}
                </div>
              ))}
            </div>
          </div>

          <button className="btn btn-primary" style={{ justifyContent: 'center' }} onClick={confirmSubmit}>
            <Send size={14} /> Submit Exam
          </button>
        </div>
      </div>
    </div>
  );
}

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

  const { attemptId, questions = [], duration = 60, remainingSecs, savedAnswers = {}, examTitle = 'Exam', examDescription = '', totalMarks = 0, passingMarks = 0 } = state || {};

  // Time left comes from the server (so resuming/refreshing never gives a fresh timer)
  const startSecs = typeof remainingSecs === 'number' ? remainingSecs : duration * 60;

  const [current,   setCurrent]   = useState(0);
  const [showInfo,  setShowInfo]  = useState(!!examDescription); // show description on load
  const [answers,   setAnswers]   = useState(() => {
    // restore answers already saved on the server when resuming
    const init = {};
    Object.entries(savedAnswers).forEach(([qid, a]) => {
      if (a.selected_option) init[qid] = { type: 'mcq', value: a.selected_option };
      else if (a.text_answer) init[qid] = { type: 'text', value: a.text_answer };
    });
    return init;
  });
  const [timeLeft,  setTimeLeft]  = useState(startSecs);
  const [submitted, setSubmitted] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [tabCount,  setTabCount]  = useState(0);
  const timerRef   = useRef(null);
  const savedRef   = useRef({});
  const answersRef = useRef(answers);
  const submitRef  = useRef(false);
  const endAtRef   = useRef(Date.now() + startSecs * 1000);
  answersRef.current = answers;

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
    let lockedW = window.outerWidth;
    let lockedH = window.outerHeight;

    // Entering/leaving fullscreen legitimately changes the window size — re-lock instead of flagging
    const relock = () => { lockedW = window.outerWidth; lockedH = window.outerHeight; };
    document.addEventListener('fullscreenchange', relock);

    const handleResize = () => {
      if (submitted || document.fullscreenElement) return;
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
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('fullscreenchange', relock);
    };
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

  // ── Countdown timer (deadline based — immune to throttled background tabs) ──
  useEffect(() => {
    if (submitted) return;
    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) {
        clearInterval(timerRef.current);
        handleSubmit(true);
      }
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
    const key = `${selected_option || ''}|${text_answer || ''}`;
    if (savedRef.current[questionId] === key) return true; // identical to what the server already has
    setSaving(true);
    try {
      await API.post('/student/exam/save-answer', { attempt_id: attemptId, question_id: questionId, selected_option, text_answer });
      savedRef.current[questionId] = key; // only remember it once the server confirmed
      return true;
    } catch {
      return false; // not remembered → will be retried on next change / on submit
    } finally { setSaving(false); }
  }, [attemptId]);

  const selectOption = (qId, option) => {
    setAnswers(a => ({ ...a, [qId]: { type: 'mcq', value: option } }));
    saveAnswer(qId, option, null);
  };

  const setTextAnswer = (qId, text) => {
    setAnswers(a => ({ ...a, [qId]: { type: 'text', value: text } }));
  };

  const blurText = (qId) => {
    const val = answersRef.current[qId]?.value || '';
    saveAnswer(qId, null, val);
  };

  // Make sure every answer (esp. text typed but not yet blurred) reaches the server before submitting
  const flushAnswers = async () => {
    const entries = Object.entries(answersRef.current);
    await Promise.all(entries.map(([qid, a]) =>
      a.type === 'text' ? saveAnswer(Number(qid), null, a.value || '') : saveAnswer(Number(qid), a.value, null)
    ));
  };

  const handleSubmit = async (auto = false) => {
    if (submitRef.current) return;
    submitRef.current = true;
    clearInterval(timerRef.current);
    setSubmitted(true);
    await flushAnswers();
    try {
      await API.post('/student/exam/submit', { attempt_id: attemptId, auto });
      toast.success(auto ? 'Time up! Exam auto-submitted.' : 'Exam submitted successfully!');
      navigate('/student/results', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Submission failed';
      if (err.response?.status === 400 && /already submitted/i.test(msg)) {
        navigate('/student/results', { replace: true });
        return;
      }
      toast.error(msg + (auto ? '' : ' — please try again'));
      // let the student retry instead of being stuck on a frozen screen
      submitRef.current = false;
      setSubmitted(false);
    }
  };

  const confirmSubmit = () => {
    const answered = Object.keys(answers).filter(k => (answers[k].value ?? '') !== '').length;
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
  const answered  = Object.keys(answers).filter(k => (answers[k].value ?? '') !== '');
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
                const isAnswered = (answers[qq.id]?.value ?? '') !== '';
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

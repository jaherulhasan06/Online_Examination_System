import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'context/AuthContext';
import toast from 'react-hot-toast';
import API from 'utils/api';

const ROLES = ['admin', 'teacher', 'student'];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate   = useNavigate();
  const [role, setRole]       = useState('student');
  const [mode, setMode]       = useState('login');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name:'', email:'', password:'', institution_code:'' });

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleLogin = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(role, form.email, form.password);
      toast.success('Welcome back, ' + user.name + '!');
      navigate('/' + user.role + '/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally { setLoading(false); }
  };

  const handleRegister = async e => {
    e.preventDefault();
    if (role !== 'teacher') return;
    setLoading(true);
    try {
      const { data } = await API.post('/auth/teacher/register', form);
      toast.success(data.message || 'Registered! Awaiting admin approval.');
      setMode('login');
      setForm(f => ({ ...f, name:'', password:'' }));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Logo */}
        <div className="login-logo">
          <div className="login-logo-icon">🎓</div>
          <h1>ExamFlow</h1>
          <p>Online Examination System</p>
        </div>

        {/* Role tabs */}
        <div className="login-tabs">
          {ROLES.map(r => (
            <button key={r}
              className={'login-tab' + (role === r ? ' active' : '')}
              onClick={() => { setRole(r); setMode('login'); setForm({ name:'', email:'', password:'', institution_code:'' }); }}
            >
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>

        {/* Teacher mode toggle */}
        {role === 'teacher' && (
          <div style={{ display:'flex', gap:8, marginBottom:20 }}>
            {['login','register'].map(m => (
              <button key={m} onClick={() => setMode(m)} style={{
                flex:1, padding:'7px', border:'1.5px solid',
                borderColor: mode===m ? 'var(--primary)' : 'var(--border)',
                borderRadius:'var(--radius-md)',
                background: mode===m ? 'var(--primary-pale)' : 'white',
                color: mode===m ? 'var(--primary)' : 'var(--text-secondary)',
                fontFamily:'var(--font)', fontWeight:600, fontSize:13, cursor:'pointer',
                transition:'all 0.2s',
              }}>
                {m === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>
        )}

        {/* Student info box */}
        {role === 'student' && (
          <div style={{ background:'#EDE9FE', border:'1px solid #C4B5FD', borderRadius:'var(--radius-md)', padding:'12px 14px', marginBottom:20, fontSize:13, color:'#4C1D95' }}>
            🔐 <strong>Student accounts are created by your teacher.</strong><br/>
            Use the email and password given to you by your teacher to log in.
          </div>
        )}

        {/* Form */}
        <form onSubmit={mode === 'login' ? handleLogin : handleRegister}>
          {mode === 'register' && role === 'teacher' && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-control" value={form.name} onChange={set('name')} placeholder="Prof. John Doe" required />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="form-control" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-control" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" required />
          </div>

          {mode === 'register' && role === 'teacher' && (
            <div className="form-group">
              <label className="form-label">Institution Code</label>
              <input className="form-control" value={form.institution_code} onChange={set('institution_code')} placeholder="e.g. DEMOUNIV" required style={{ textTransform:'uppercase', letterSpacing:1 }} />
              <p style={{ fontSize:11.5, color:'var(--text-muted)', marginTop:4 }}>Ask your institution admin for this code.</p>
            </div>
          )}

          <button className="btn btn-primary" style={{ width:'100%', justifyContent:'center', marginTop:8, padding:'12px' }} disabled={loading}>
            {loading ? 'Please wait…' : mode === 'login'
              ? 'Sign In as ' + role.charAt(0).toUpperCase() + role.slice(1)
              : 'Submit Registration'}
          </button>
        </form>

        {/* Admin hint */}
        {role === 'admin' && (
          <div style={{ marginTop:16, padding:'10px 14px', background:'var(--primary-pale)', borderRadius:'var(--radius-md)', fontSize:12.5, color:'var(--primary)' }}>
            💡 Default: <strong>admin@examflow.com</strong> / <strong>admin123</strong><br/>
            Run <code style={{ fontSize:11 }}>node utils/resetAdmin.js</code> if login fails.
          </div>
        )}

        <p style={{ textAlign:'center', marginTop:20, fontSize:12, color:'var(--text-muted)' }}>
          Secured with JWT · ExamFlow v1.0
        </p>
      </div>
    </div>
  );
}

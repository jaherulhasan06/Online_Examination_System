import React, { useState, useEffect, useRef } from 'react';
import { X, Camera, Save, User } from 'lucide-react';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useAuth } from 'context/AuthContext';

export default function ProfileModal({ onClose }) {
  const { user, login } = useAuth();
  const [form, setForm]       = useState({ name: user?.name || '', email: user?.email || '' });
  const [avatar, setAvatar]   = useState(user?.avatar_url || null);
  const [preview, setPreview] = useState(user?.avatar_url || null);
  const [saving, setSaving]   = useState(false);
  const fileRef = useRef();

  useEffect(() => {
    API.get('/profile').then(r => {
      setForm({ name: r.data.name, email: r.data.email });
      setAvatar(r.data.avatar_url);
      setPreview(r.data.avatar_url);
    }).catch(() => {});
  }, []);

  const handleFile = e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Image must be under 2MB'); return; }
    setPreview(URL.createObjectURL(file));
    // Upload immediately
    const fd = new FormData();
    fd.append('avatar', file);
    API.post('/profile/avatar', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then(r => {
        setAvatar(r.data.avatar_url);
        // Update localStorage user
        const stored = JSON.parse(localStorage.getItem('ef_user') || '{}');
        stored.avatar_url = r.data.avatar_url;
        localStorage.setItem('ef_user', JSON.stringify(stored));
        toast.success('Photo updated!');
      })
      .catch(err => toast.error(err.response?.data?.error || 'Upload failed'));
  };

  const save = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.put('/profile', form);
      const stored = JSON.parse(localStorage.getItem('ef_user') || '{}');
      stored.name  = form.name;
      stored.email = form.email;
      localStorage.setItem('ef_user', JSON.stringify(stored));
      toast.success('Profile saved!');
      onClose();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const initials = (form.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="flex-between" style={{ marginBottom: 24 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>Edit Profile</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        {/* Avatar upload */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ position: 'relative', marginBottom: 10 }}>
            <div style={{
              width: 90, height: 90, borderRadius: '50%',
              background: preview ? 'transparent' : 'var(--primary)',
              border: '3px solid var(--primary)',
              overflow: 'hidden', display: 'grid', placeItems: 'center',
            }}>
              {preview
                ? <img src={preview} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <span style={{ color: 'white', fontSize: 28, fontWeight: 700 }}>{initials}</span>}
            </div>
            <button
              onClick={() => fileRef.current.click()}
              style={{
                position: 'absolute', bottom: 0, right: 0,
                width: 30, height: 30, borderRadius: '50%',
                background: 'var(--primary)', border: '2px solid white',
                display: 'grid', placeItems: 'center', cursor: 'pointer',
              }}
              title="Change photo"
            >
              <Camera size={13} color="white" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Click the camera icon to change your photo</p>
          <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Max 2MB · JPG, PNG, WebP</p>
        </div>

        <form onSubmit={save}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-control" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
          </div>
          <div className="flex gap-8" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={14} /> {saving ? 'Saving…' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

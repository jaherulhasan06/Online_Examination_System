import React, { useEffect, useState, useRef } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { Plus, School, X, ChevronRight, Camera } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function InstitutionModal({ onClose, onSave }) {
  const [form, setForm]     = useState({ name:'', code:'', address:'' });
  const [logo, setLogo]     = useState(null);
  const [preview, setPreview] = useState(null);
  const [createdId, setCreatedId] = useState(null);
  const fileRef = useRef();
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    try {
      const { data } = await API.post('/admin/institutions', form);
      setCreatedId(data.id);
      if (logo) {
        // Upload logo after institution created
        const fd = new FormData();
        fd.append('logo', logo);
        await API.post(`/profile/institution-logo/${data.id}`, fd, { headers:{ 'Content-Type':'multipart/form-data' } });
      }
      toast.success('Institution created');
      onSave();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleLogoFile = e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2MB'); return; }
    setLogo(file);
    setPreview(URL.createObjectURL(file));
  };

  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:500 }}>
        <div className="flex-between" style={{ marginBottom:20 }}>
          <h3 className="modal-title" style={{ margin:0 }}>New Institution</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={submit}>
          {/* Logo upload */}
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center', marginBottom:20 }}>
            <div style={{ position:'relative', marginBottom:8 }}>
              <div style={{
                width:80, height:80, borderRadius:16, border:'2px dashed var(--border)',
                display:'grid', placeItems:'center', overflow:'hidden',
                background: preview ? 'transparent' : 'var(--bg)',
                cursor:'pointer',
              }} onClick={() => fileRef.current.click()}>
                {preview
                  ? <img src={preview} alt="logo" style={{ width:'100%', height:'100%', objectFit:'contain' }}/>
                  : <School size={28} color="var(--text-muted)"/>}
              </div>
              <button type="button" onClick={() => fileRef.current.click()} style={{
                position:'absolute', bottom:-4, right:-4, width:26, height:26,
                borderRadius:'50%', background:'var(--primary)', border:'2px solid white',
                display:'grid', placeItems:'center', cursor:'pointer',
              }}><Camera size={11} color="white"/></button>
              <input ref={fileRef} type="file" accept="image/*" style={{ display:'none' }} onChange={handleLogoFile}/>
            </div>
            <p style={{ fontSize:11.5, color:'var(--text-muted)' }}>Upload institution logo (used in result PDFs)</p>
          </div>

          <div className="form-group"><label className="form-label">Institution Name *</label><input className="form-control" value={form.name} onChange={set('name')} required placeholder="e.g. Demo University"/></div>
          <div className="form-group"><label className="form-label">Unique Code *</label><input className="form-control" value={form.code} onChange={set('code')} required placeholder="e.g. DEMOUNIV" style={{ textTransform:'uppercase' }}/></div>
          <div className="form-group"><label className="form-label">Address</label><textarea className="form-control" value={form.address} onChange={set('address')} placeholder="123 Campus Road…"/></div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Institution</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditInstitutionModal({ institution, onClose, onSave }) {
  const [form, setForm]       = useState({ name: institution.name, code: institution.code, address: institution.address || '' });
  const [logo, setLogo]       = useState(null);
  const [preview, setPreview] = useState(institution.logo_url || null);
  const [saving, setSaving]   = useState(false);
  const fileRef = useRef();
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleLogoFile = e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2MB'); return; }
    setLogo(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.put(`/admin/institutions/${institution.id}`, form);
      if (logo) {
        const fd = new FormData();
        fd.append('logo', logo);
        await API.post(`/profile/institution-logo/${institution.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      toast.success('Institution updated');
      onSave();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 500 }}>
        <div className="flex-between" style={{ marginBottom: 20 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>Edit Institution</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          {/* Logo upload */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 20 }}>
            <div style={{ position: 'relative', marginBottom: 8 }}>
              <div
                style={{ width: 80, height: 80, borderRadius: 16, border: '2px dashed var(--border)', display: 'grid', placeItems: 'center', overflow: 'hidden', background: preview ? 'transparent' : 'var(--bg)', cursor: 'pointer' }}
                onClick={() => fileRef.current.click()}
              >
                {preview
                  ? <img src={preview} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  : <School size={28} color="var(--text-muted)" />}
              </div>
              <button type="button" onClick={() => fileRef.current.click()} style={{ position: 'absolute', bottom: -4, right: -4, width: 26, height: 26, borderRadius: '50%', background: 'var(--primary)', border: '2px solid white', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
                <Camera size={11} color="white" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoFile} />
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {preview ? 'Click to change logo' : 'Upload institution logo'} (used in result PDFs)
            </p>
          </div>
          <div className="form-group"><label className="form-label">Institution Name *</label><input className="form-control" value={form.name} onChange={set('name')} required /></div>
          <div className="form-group"><label className="form-label">Unique Code *</label><input className="form-control" value={form.code} onChange={set('code')} required style={{ textTransform: 'uppercase' }} /></div>
          <div className="form-group"><label className="form-label">Address</label><textarea className="form-control" value={form.address} onChange={set('address')} /></div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminInstitutions() {
  const [rows, setRows]       = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]   = useState(null); // institution being edited
  const [showEdit, setShowEdit] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    try { const { data } = await API.get('/admin/institutions'); setRows(data); }
    catch { toast.error('Failed to load'); }
  };

  useEffect(() => { load(); }, []);

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Institutions</h1>
          <p className="page-subtitle">Click an institution to view its full hierarchy</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus size={15}/> New Institution</button>
      </div>

      <div className="grid-3" style={{ marginBottom:24 }}>
        {rows.map(inst => (
          <div
            key={inst.id}
            className="card"
            style={{ cursor:'pointer', transition:'all 0.18s' }}
            onMouseEnter={e => { e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='var(--shadow-md)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform='none'; e.currentTarget.style.boxShadow='var(--shadow-card)'; }}
            onClick={() => navigate(`/admin/institutions/${inst.id}`)}
          >
            <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
              <div style={{ width:52, height:52, borderRadius:12, background:'var(--primary-pale)', overflow:'hidden', display:'grid', placeItems:'center', flexShrink:0 }}>
                {inst.logo_url
                  ? <img src={inst.logo_url} alt="logo" style={{ width:'100%', height:'100%', objectFit:'contain' }}/>
                  : <School size={22} color="var(--primary)"/>}
              </div>
              <div>
                <div className="fw-700" style={{ fontSize:15 }}>{inst.name}</div>
                <span className="badge badge-primary" style={{ marginTop:2 }}>{inst.code}</span>
              </div>
            </div>
            <div style={{ display:'flex', gap:20, marginBottom:12 }}>
              <div><div className="fw-700" style={{ fontSize:18 }}>{inst.teacher_count}</div><div className="text-sm text-muted">Teachers</div></div>
              <div><div className="fw-700" style={{ fontSize:18 }}>{inst.student_count}</div><div className="text-sm text-muted">Students</div></div>
            </div>
            {inst.address && <p className="text-sm text-muted" style={{ marginBottom:10 }}>{inst.address}</p>}
            <div style={{ paddingTop:10, borderTop:'1px solid var(--border-light)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <span className="text-sm text-muted">View hierarchy</span>
              <div className="flex gap-8">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={e => { e.stopPropagation(); setEditing(inst); setShowEdit(true); }}
                  style={{ fontSize: 12 }}
                >
                  ✏️ Edit
                </button>
                <ChevronRight size={14} color="var(--primary)"/>
              </div>
            </div>
          </div>
        ))}
        {!rows.length && (
          <div className="card" style={{ gridColumn:'1/-1', textAlign:'center', padding:60, color:'var(--text-muted)' }}>
            <School size={48} style={{ opacity:0.3, marginBottom:12 }}/>
            <p>No institutions yet. Create your first one!</p>
          </div>
        )}
      </div>

      {showModal && <InstitutionModal onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }}/>}
      {showEdit && editing && <EditInstitutionModal institution={editing} onClose={() => { setShowEdit(false); setEditing(null); }} onSave={() => { setShowEdit(false); setEditing(null); load(); }}/>}
    </Layout>
  );
}

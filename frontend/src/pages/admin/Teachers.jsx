import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { CheckCircle, XCircle, Clock } from 'lucide-react';

const statusBadge = s => ({
  approved: <span className="badge badge-success"><CheckCircle size={10}/> Approved</span>,
  pending:  <span className="badge badge-warning"><Clock size={10}/> Pending</span>,
  rejected: <span className="badge badge-danger"><XCircle size={10}/> Rejected</span>,
}[s] || <span className="badge badge-gray">{s}</span>);

export default function AdminTeachers() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    try { const { data } = await API.get('/admin/teachers'); setRows(data); }
    catch { toast.error('Failed to load'); }
  };

  useEffect(() => { load(); }, []);

  const approve = async (id, status) => {
    try {
      await API.put(`/admin/teachers/${id}/status`, { status });
      toast.success(`Teacher ${status}`);
      load();
    } catch { toast.error('Action failed'); }
  };

  const filtered = filter === 'all' ? rows : rows.filter(r => r.status === filter);

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom:24 }}>
        <div className="page-header" style={{ margin:0 }}>
          <h1 className="page-title">Teachers</h1>
          <p className="page-subtitle">Manage teacher accounts across all institutions</p>
        </div>
        <div className="flex gap-8">
          {['all','pending','approved','rejected'].map(f => (
            <button key={f} className={`btn btn-sm ${filter===f ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase()+f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Institution</th><th>Status</th><th>Joined</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map(t => (
                <tr key={t.id}>
                  <td className="fw-600">{t.name}</td>
                  <td className="text-muted">{t.email}</td>
                  <td>{t.institution_name}</td>
                  <td>{statusBadge(t.status)}</td>
                  <td className="text-sm text-muted">{new Date(t.created_at).toLocaleDateString()}</td>
                  <td>
                    {t.status === 'pending' && (
                      <div className="flex gap-8">
                        <button className="btn btn-sm btn-primary" onClick={() => approve(t.id,'approved')}>Approve</button>
                        <button className="btn btn-sm btn-danger"  onClick={() => approve(t.id,'rejected')}>Reject</button>
                      </div>
                    )}
                    {t.status === 'approved' && (
                      <button className="btn btn-sm btn-outline" onClick={() => approve(t.id,'rejected')}>Revoke</button>
                    )}
                    {t.status === 'rejected' && (
                      <button className="btn btn-sm btn-primary" onClick={() => approve(t.id,'approved')}>Re-approve</button>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr><td colSpan={6} style={{ textAlign:'center', padding:40, color:'var(--text-muted)' }}>No teachers found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { GraduationCap } from 'lucide-react';

export default function AdminStudents() {
  const [data, setData]   = useState({ data: [], total: 0, pages: 1 });
  const [page, setPage]   = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: d } = await API.get(`/admin/students?page=${page}&limit=20`);
      setData(d);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">Students</h1>
        <p className="page-subtitle">{data.total} registered students</p>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Roll No</th><th>Class</th><th>Institution</th><th>Joined</th></tr>
              </thead>
              <tbody>
                {data.data.map(s => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, background: 'var(--primary-pale)', borderRadius: '50%', display: 'grid', placeItems: 'center' }}>
                          <GraduationCap size={16} color="var(--primary)" />
                        </div>
                        <span className="fw-600">{s.name}</span>
                      </div>
                    </td>
                    <td className="text-muted">{s.email}</td>
                    <td>{s.roll_number || '—'}</td>
                    <td>{s.class_name}</td>
                    <td>{s.institution_name}</td>
                    <td className="text-sm text-muted">{new Date(s.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {!data.data.length && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>No students found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {data.pages > 1 && (
          <div className="flex gap-8 mt-16" style={{ justifyContent: 'center' }}>
            <button className="btn btn-outline btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span style={{ padding: '6px 12px', fontSize: 13 }}>Page {page} of {data.pages}</span>
            <button className="btn btn-outline btn-sm" disabled={page === data.pages} onClick={() => setPage(p => p + 1)}>Next →</button>
          </div>
        )}
      </div>
    </Layout>
  );
}

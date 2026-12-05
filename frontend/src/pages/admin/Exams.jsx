import React, { useEffect, useState } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';

export default function AdminExams() {
  const [exams, setExams]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail]   = useState(null);

  useEffect(() => {
    API.get('/admin/exams').then(r => setExams(r.data))
      .catch(() => toast.error('Failed to load exams'))
      .finally(() => setLoading(false));
  }, []);

  const openResults = async (id) => {
    try { const { data } = await API.get(`/admin/exams/${id}/results`); setDetail(data); }
    catch { toast.error('Failed to load results'); }
  };

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">Exams</h1>
        <p className="page-subtitle">{exams.length} exams across all institutions</p>
      </div>

      <div className="card">
        {loading ? <div className="loading-spinner"><div className="spinner" /></div> : (
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>Title</th><th>Institution</th><th>Teacher</th><th>Class</th><th>Subject</th>
                <th>Status</th><th>Questions</th><th>Total</th><th>Attempts</th><th></th>
              </tr></thead>
              <tbody>
                {exams.map(e => (
                  <tr key={e.id}>
                    <td>{e.title}</td><td>{e.institution_name}</td><td>{e.teacher_name}</td>
                    <td>{e.class_name}</td><td>{e.subject_name}</td><td>{e.status}</td>
                    <td>{e.question_count}</td><td>{e.total_marks}</td><td>{e.attempt_count}</td>
                    <td><button className="btn btn-sm" onClick={() => openResults(e.id)}>Results</button></td>
                  </tr>
                ))}
                {!exams.length && <tr><td colSpan={10} style={{ textAlign: 'center' }}>No exams yet</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="flex-between" style={{ marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>{detail.exam.title} — results</h3>
            <button className="btn btn-sm" onClick={() => setDetail(null)}>Close</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Rank</th><th>Student</th><th>Roll No</th><th>Status</th><th>Marks</th><th>%</th></tr></thead>
              <tbody>
                {detail.results.map((r, i) => (
                  <tr key={i}>
                    <td>{r.student_rank ?? '—'}</td><td>{r.name}</td><td>{r.roll_number}</td><td>{r.status}</td>
                    <td>{r.obtained_marks != null ? `${r.obtained_marks} / ${r.total_marks}` : '—'}</td>
                    <td>{r.percentage != null ? `${r.percentage}%` : '—'}</td>
                  </tr>
                ))}
                {!detail.results.length && <tr><td colSpan={6} style={{ textAlign: 'center' }}>No attempts yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}

import React, { useEffect, useState, useRef } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useParams } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Trophy, TrendingUp, Users, Percent, Download, FileText } from 'lucide-react';
// useAuth removed — institution name comes from API data

export default function AnalyticsPage() {
  const { exam_id } = useParams();
  const [data, setData]       = useState(null);
  const [exams, setExams]     = useState([]);
  const [classes, setClasses] = useState([]);
  const [classFilter, setClassFilter] = useState('');
  const [selId, setSelId]     = useState(exam_id || '');
  const [printing, setPrinting] = useState(false);
  const marksheetRef = useRef(null);

  useEffect(() => {
    API.get('/teacher/exams').then(r => setExams(r.data.filter(e => e.status === 'published'))).catch(() => {});
    API.get('/teacher/classes').then(r => setClasses(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selId) return;
    setData(null);
    API.get(`/teacher/exams/${selId}/analytics`)
      .then(r => setData(r.data))
      .catch(() => toast.error('Failed to load analytics'));
  }, [selId]);

  const downloadPDF = async () => {
    if (!data || !marksheetRef.current) return;
    setPrinting(true);
    try {
      // Dynamically import jsPDF and html2canvas
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js').then(() => ({ default: window.jspdf?.jsPDF || window.jsPDF })).catch(() => {
          // fallback: use CDN script tag
          return new Promise(resolve => {
            if (window.jspdf) return resolve({ default: window.jspdf.jsPDF });
            const s = document.createElement('script');
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            s.onload = () => resolve({ default: window.jspdf.jsPDF });
            document.head.appendChild(s);
          });
        }),
        new Promise(resolve => {
          if (window.html2canvas) return resolve({ default: window.html2canvas });
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
          s.onload = () => resolve({ default: window.html2canvas });
          document.head.appendChild(s);
        })
      ]);

      const canvas = await html2canvas(marksheetRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;

      // Add pages if content is longer than A4
      let heightLeft = pdfH;
      let position = 0;
      pdf.addImage(imgData, 'PNG', 0, position, pdfW, pdfH);
      heightLeft -= 297;
      while (heightLeft > 0) {
        position = heightLeft - pdfH;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfW, pdfH);
        heightLeft -= 297;
      }

      const filename = `${data.exam.title.replace(/\s+/g, '_')}_Marksheet.pdf`;
      pdf.save(filename);
      toast.success('PDF downloaded successfully!');
    } catch (err) {
      console.error(err);
      toast.error('PDF generation failed. Try the print button instead.');
    } finally { setPrinting(false); }
  };

  const printMarksheet = () => {
    const content = marksheetRef.current;
    if (!content) return;
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>${data?.exam?.title} — Marksheet</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Georgia', serif; color: #1a1a1a; background: white; }
        @page { margin: 15mm; size: A4; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style></head>
      <body>${content.innerHTML}</body></html>
    `);
    win.document.close();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  const stats = data?.stats || {};
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <Layout>
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div className="page-header" style={{ margin: 0 }}>
          <h1 className="page-title">Analytics & Marksheet</h1>
          <p className="page-subtitle">View performance insights and download official marksheet</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select className="form-control" style={{ width: 180 }} value={classFilter} onChange={e => { setClassFilter(e.target.value); setSelId(''); setData(null); }}>
            <option value="">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}
          </select>
          <select className="form-control" style={{ width: 240 }} value={selId} onChange={e => setSelId(e.target.value)}>
            <option value="">Select a published exam</option>
            {exams.filter(e => !classFilter || String(e.class_id) === String(classFilter)).map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
          {data && (
            <>
              <button className="btn btn-outline" onClick={printMarksheet} title="Print marksheet">
                <FileText size={14} /> Print
              </button>
              <button className="btn btn-primary" onClick={downloadPDF} disabled={printing}>
                <Download size={14} /> {printing ? 'Generating…' : 'Download PDF'}
              </button>
            </>
          )}
        </div>
      </div>

      {!selId && (
        <div className="card" style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
          <Trophy size={48} style={{ opacity: 0.3, margin: '0 auto 12px' }} />
          <p>Select a published exam to view analytics and download marksheet</p>
        </div>
      )}

      {selId && !data && <div className="loading-spinner"><div className="spinner" /></div>}

      {data && (
        <>
          {/* ── Analytics dashboard (screen view) ── */}
          <div className="stats-grid" style={{ marginBottom: 24 }}>
            {[
              { label: 'Total Attempts', value: stats.total || 0,                              Icon: Users,     color: '#7C3AED', bg: '#EDE9FE' },
              { label: 'Average Score',  value: `${parseFloat(stats.avg_pct || 0).toFixed(1)}%`, Icon: TrendingUp, color: '#059669', bg: '#D1FAE5' },
              { label: 'Highest Score',  value: stats.highest || 0,                             Icon: Trophy,    color: '#D97706', bg: '#FEF3C7' },
              { label: 'Pass Rate',      value: `${stats.pass_pct || 0}%`,                      Icon: Percent,   color: '#2563EB', bg: '#DBEAFE' },
            ].map(({ label, value, Icon, color, bg }) => (
              <div className="stat-card" key={label}>
                <div className="stat-icon" style={{ background: bg, color }}><Icon size={22} /></div>
                <div><div className="stat-value" style={{ color }}>{value}</div><div className="stat-label">{label}</div></div>
              </div>
            ))}
          </div>

          <div className="grid-2" style={{ marginBottom: 24 }}>
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 20 }}>Grade Distribution</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.distribution}>
                  <XAxis dataKey="grade" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: 20 }}>Pass vs Fail</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={[
                    { name: 'Passed', value: parseInt(stats.passed || 0) },
                    { name: 'Failed', value: Math.max(0, parseInt(stats.total || 0) - parseInt(stats.passed || 0)) },
                  ]} cx="50%" cy="50%" outerRadius={80} dataKey="value" label>
                    <Cell fill="#059669" /><Cell fill="#EF4444" />
                  </Pie>
                  <Legend /><Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── PROFESSIONAL MARKSHEET (used for PDF/print) ── */}
          <div ref={marksheetRef} style={{
            background: 'white',
            fontFamily: "'Georgia', 'Times New Roman', serif",
            color: '#1a1a1a',
            padding: '48px 52px',
            maxWidth: 900,
            margin: '0 auto',
            border: '1px solid #e5e7eb',
            borderRadius: 8,
          }}>
            {/* Header */}
            <div style={{ textAlign: 'center', borderBottom: '3px solid #7C3AED', paddingBottom: 24, marginBottom: 24 }}>
              {/* Institution logo area */}
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                <div style={{
                  width: 72, height: 72, borderRadius: '50%',
                  background: '#7C3AED', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 28,
                }}>🎓</div>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: '#7C3AED' }}>
                {data?.exam?.institution_name || user?.institution_name || 'ExamFlow Institution'}
              </div>
              <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4, letterSpacing: 0.5 }}>
                Online Examination System — Official Result Sheet
              </div>
            </div>

            {/* Title */}
            <div style={{ textAlign: 'center', marginBottom: 28 }}>
              <div style={{ fontSize: 18, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>
                Result / Marksheet
              </div>
              <div style={{ fontSize: 15, color: '#374151', fontWeight: 500 }}>{data.exam.title}</div>
            </div>

            {/* Exam info grid */}
            <div style={{
              display: 'grid', gridTemplateColumns: '1fr 1fr',
              gap: '8px 32px', marginBottom: 28,
              background: '#f9fafb', padding: '16px 20px', borderRadius: 6,
              border: '1px solid #e5e7eb',
            }}>
              {[
                ['Exam Code',      data.exam.code],
                ['Subject',        data.exam.subject_name || '—'],
                ['Class',          data.exam.class_name || '—'],
                ['Total Marks',    data.exam.total_marks],
                ['Passing Marks',  data.exam.passing_marks],
                ['Duration',       `${data.exam.duration_mins} minutes`],
                ['Total Students', stats.total],
                ['Date Issued',    today],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', gap: 8, fontSize: 13 }}>
                  <span style={{ color: '#6b7280', minWidth: 110, fontFamily: 'Arial, sans-serif' }}>{label}:</span>
                  <span style={{ fontWeight: 600, fontFamily: 'Arial, sans-serif' }}>{value}</span>
                </div>
              ))}
            </div>

            {/* Summary stats bar */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 12, marginBottom: 28,
            }}>
              {[
                { label: 'Class Average', value: `${parseFloat(stats.avg_pct || 0).toFixed(1)}%`, color: '#7C3AED' },
                { label: 'Highest Score', value: stats.highest || 0, color: '#059669' },
                { label: 'Lowest Score',  value: stats.lowest  || 0, color: '#dc2626' },
                { label: 'Pass Rate',     value: `${stats.pass_pct || 0}%`, color: '#d97706' },
              ].map(({ label, value, color }) => (
                <div key={label} style={{
                  textAlign: 'center', padding: '12px 8px',
                  border: `2px solid ${color}20`, borderRadius: 6,
                  background: `${color}08`,
                }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color, fontFamily: 'Arial, sans-serif' }}>{value}</div>
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 3, fontFamily: 'Arial, sans-serif' }}>{label}</div>
                </div>
              ))}
            </div>

            {/* Rank list table */}
            <div style={{ marginBottom: 32 }}>
              <div style={{
                fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8,
                color: '#7C3AED', marginBottom: 10, fontFamily: 'Arial, sans-serif',
              }}>
                Student Performance — Rank List
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, fontFamily: 'Arial, sans-serif' }}>
                <thead>
                  <tr style={{ background: '#7C3AED', color: 'white' }}>
                    {['Rank', 'Student Name', 'Roll No', 'Marks Obtained', 'Total Marks', 'Percentage', 'Grade', 'Result'].map(h => (
                      <th key={h} style={{ padding: '9px 10px', textAlign: h === 'Rank' ? 'center' : 'left', fontSize: 11.5, fontWeight: 600, letterSpacing: 0.3 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.ranklist.map((r, i) => {
                    const pct     = parseFloat(r.percentage).toFixed(1);
                    const passed  = parseFloat(r.obtained_marks) >= parseFloat(data.exam.passing_marks);
                    const grade   = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'F';
                    const rowBg   = i % 2 === 0 ? '#ffffff' : '#f9fafb';
                    const rankStyle = r.student_rank <= 3
                      ? { color: r.student_rank === 1 ? '#d97706' : r.student_rank === 2 ? '#6b7280' : '#92400e', fontWeight: 700 }
                      : {};
                    return (
                      <tr key={r.student_rank} style={{ background: rowBg, borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: 700, ...rankStyle }}>
                          {r.student_rank <= 3 ? ['🥇','🥈','🥉'][r.student_rank - 1] : `#${r.student_rank}`}
                        </td>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>{r.name}</td>
                        <td style={{ padding: '8px 10px', color: '#6b7280' }}>{r.roll_number || '—'}</td>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>{r.obtained_marks}</td>
                        <td style={{ padding: '8px 10px', color: '#6b7280' }}>{data.exam.total_marks}</td>
                        <td style={{ padding: '8px 10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 50, height: 5, background: '#e5e7eb', borderRadius: 99 }}>
                              <div style={{ width: `${pct}%`, height: '100%', background: passed ? '#059669' : '#dc2626', borderRadius: 99 }} />
                            </div>
                            {pct}%
                          </div>
                        </td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-block', padding: '2px 8px', borderRadius: 4, fontSize: 11.5, fontWeight: 700,
                            background: grade === 'F' ? '#fee2e2' : grade.startsWith('A') ? '#d1fae5' : '#fef3c7',
                            color: grade === 'F' ? '#991b1b' : grade.startsWith('A') ? '#065f46' : '#92400e',
                          }}>{grade}</span>
                        </td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-block', padding: '2px 8px', borderRadius: 4, fontSize: 11.5, fontWeight: 700,
                            background: passed ? '#d1fae5' : '#fee2e2',
                            color: passed ? '#065f46' : '#991b1b',
                          }}>{passed ? 'PASS' : 'FAIL'}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Grade scale */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 32, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11.5, color: '#6b7280', fontFamily: 'Arial, sans-serif', marginRight: 4 }}>Grade Scale:</span>
              {[['A+ (90–100%)', '#059669'], ['A (80–89%)', '#059669'], ['B (70–79%)', '#d97706'], ['C (60–69%)', '#d97706'], ['D (50–59%)', '#d97706'], ['F (<50%)', '#dc2626']].map(([g, c]) => (
                <span key={g} style={{ fontSize: 11, padding: '2px 7px', borderRadius: 3, background: `${c}15`, color: c, fontFamily: 'Arial, sans-serif', fontWeight: 600 }}>{g}</span>
              ))}
            </div>

            {/* Footer / Signature area */}
            <div style={{ borderTop: '2px solid #7C3AED', paddingTop: 20, marginTop: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, fontFamily: 'Arial, sans-serif', fontSize: 12 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ borderBottom: '1px solid #374151', paddingBottom: 32, marginBottom: 6 }}></div>
                  <div style={{ color: '#6b7280' }}>Examined by</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>Teacher / Examiner</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ borderBottom: '1px solid #374151', paddingBottom: 32, marginBottom: 6 }}></div>
                  <div style={{ color: '#6b7280' }}>Verified by</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>Head of Department</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ borderBottom: '1px solid #374151', paddingBottom: 32, marginBottom: 6 }}></div>
                  <div style={{ color: '#6b7280' }}>Approved by</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>Principal / Director</div>
                </div>
              </div>
              <div style={{ textAlign: 'center', marginTop: 20, fontSize: 11, color: '#9ca3af', fontFamily: 'Arial, sans-serif' }}>
                This is a computer-generated marksheet issued by {data?.exam?.institution_name || user?.institution_name || 'ExamFlow Institution'} via ExamFlow Online Examination System.
                Issued on {today}. Document is valid without physical signature when digitally certified.
              </div>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}

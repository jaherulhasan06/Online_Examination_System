import React, { useEffect, useState, useRef } from 'react';
import Layout from 'components/shared/Layout';
import API from 'utils/api';
import toast from 'react-hot-toast';
import { useParams, useNavigate } from 'react-router-dom';
import { Download, FileText, ChevronLeft, CheckCircle, XCircle, Minus } from 'lucide-react';

export default function ReportCard() {
  const { attempt_id } = useParams();
  const navigate        = useNavigate();
  const [data, setData] = useState(null);
  const [printing, setPrinting] = useState(false);
  const reportRef = useRef();

  useEffect(() => {
    API.get(`/student/report-card/${attempt_id}`)
      .then(r => setData(r.data))
      .catch(err => {
        toast.error(err.response?.data?.error || 'Failed to load report card');
        navigate('/student/results');
      });
  }, [attempt_id]);

  const printReport = () => {
    const win = window.open('', '_blank');
    win.document.write(`
      <html><head><title>Report Card</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box}
        body{font-family:Arial,sans-serif;color:#1a1a1a;background:white;font-size:12px}
        @page{margin:12mm;size:A4}
        @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
        .no-print{display:none!important}
      </style></head>
      <body>${reportRef.current.innerHTML}</body></html>
    `);
    win.document.close();
    setTimeout(() => { win.print(); win.close(); }, 600);
  };

  const downloadPDF = async () => {
    if (!reportRef.current) return;
    setPrinting(true);
    try {
      await new Promise(resolve => {
        if (window.html2canvas) return resolve();
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
        s.onload = resolve; document.head.appendChild(s);
      });
      await new Promise(resolve => {
        if (window.jspdf) return resolve();
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        s.onload = resolve; document.head.appendChild(s);
      });

      const canvas = await window.html2canvas(reportRef.current, { scale:2, backgroundColor:'#ffffff', useCORS:true });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new window.jspdf.jsPDF({ orientation:'portrait', unit:'mm', format:'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      let pos = 0, left = pdfH;
      pdf.addImage(imgData, 'PNG', 0, pos, pdfW, pdfH);
      left -= 297;
      while (left > 0) { pos = left - pdfH; pdf.addPage(); pdf.addImage(imgData,'PNG',0,pos,pdfW,pdfH); left-=297; }
      pdf.save(`ReportCard_${data.attempt.roll_number||data.attempt.student_name}_${data.attempt.exam_code}.pdf`);
      toast.success('Report card downloaded!');
    } catch { toast.error('PDF failed — use Print instead'); }
    finally { setPrinting(false); }
  };

  if (!data) return <Layout><div className="loading-spinner"><div className="spinner"/></div></Layout>;

  const { attempt, answers, ranklist, classStats } = data;
  const passed    = parseFloat(attempt.obtained_marks) >= parseFloat(attempt.passing_marks);
  const pct       = parseFloat(attempt.percentage || 0).toFixed(1);
  const grade     = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'F';
  const today     = new Date().toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
  const submitted = attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : '—';

  const mcqAnswers   = answers.filter(a => a.type === 'mcq' || a.type === 'true_false');
  const textAnswers  = answers.filter(a => a.type === 'short' || a.type === 'long');
  const mcqCorrect   = mcqAnswers.filter(a => a.is_correct === 1).length;
  const mcqTotal     = mcqAnswers.length;
  const totalObtained= parseFloat(attempt.obtained_marks || 0);
  const totalMarks   = parseFloat(attempt.total_marks || 0);

  return (
    <Layout>
      <div className="flex-between no-print" style={{ marginBottom:20 }}>
        <button className="btn btn-ghost" onClick={() => navigate('/student/results')}><ChevronLeft size={14}/> Back to Results</button>
        <div className="flex gap-8">
          <button className="btn btn-outline" onClick={printReport}><FileText size={14}/> Print</button>
          <button className="btn btn-primary" onClick={downloadPDF} disabled={printing}>
            <Download size={14}/> {printing ? 'Generating…' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* ── REPORT CARD ── */}
      <div ref={reportRef} style={{
        background:'white', fontFamily:'Arial, sans-serif', color:'#1a1a1a',
        maxWidth:800, margin:'0 auto', padding:'40px 48px',
        border:'1px solid #e5e7eb', borderRadius:8,
      }}>

        {/* Header */}
        <div style={{ textAlign:'center', marginBottom:24 }}>
          <div style={{ display:'flex', justifyContent:'center', marginBottom:12 }}>
            {attempt.institution_logo
              ? <img src={attempt.institution_logo} alt="logo" style={{ width:70, height:70, objectFit:'contain', borderRadius:10 }}/>
              : <div style={{ width:70, height:70, borderRadius:10, background:'#7C3AED', display:'grid', placeItems:'center', fontSize:28 }}>🎓</div>}
          </div>
          <div style={{ fontSize:20, fontWeight:700, color:'#7C3AED', letterSpacing:1, textTransform:'uppercase' }}>{attempt.institution_name}</div>
          {attempt.institution_address && <div style={{ fontSize:12, color:'#6b7280', marginTop:3 }}>{attempt.institution_address}</div>}
          <div style={{ fontSize:13, color:'#6b7280', marginTop:4, letterSpacing:0.5 }}>Student Report Card / Marksheet</div>
          <div style={{ width:60, height:3, background:'#7C3AED', margin:'10px auto 0', borderRadius:99 }}/>
        </div>

        {/* Pass / Fail banner */}
        <div style={{
          background: passed ? '#059669' : '#dc2626',
          borderRadius:10, padding:'14px 20px', textAlign:'center', marginBottom:24, color:'white',
        }}>
          <div style={{ fontSize:22, fontWeight:700 }}>{passed ? '✅ PASS' : '❌ FAIL'}</div>
          <div style={{ fontSize:13, opacity:0.9, marginTop:3 }}>{attempt.exam_title}</div>
        </div>

        {/* Student info */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'6px 32px', marginBottom:20, background:'#f9fafb', padding:'14px 18px', borderRadius:8, border:'1px solid #e5e7eb' }}>
          {[
            ['Student Name',  attempt.student_name],
            ['Roll Number',   attempt.roll_number || '—'],
            ['Class',         `${attempt.class_name}${attempt.section ? ` — Section ${attempt.section}` : ''}`],
            ['Subject',       `${attempt.subject_name}${attempt.subject_code ? ` (${attempt.subject_code})` : ''}`],
            ['Email',         attempt.student_email],
            ['Teacher',       attempt.teacher_name],
            ['Exam Code',     attempt.exam_code],
            ['Date Submitted',submitted],
          ].map(([k,v]) => (
            <div key={k} style={{ display:'flex', gap:8, fontSize:12.5 }}>
              <span style={{ color:'#6b7280', minWidth:110 }}>{k}:</span>
              <span style={{ fontWeight:600 }}>{v}</span>
            </div>
          ))}
        </div>

        {/* Score summary */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:10, marginBottom:20 }}>
          {[
            { label:'Marks Obtained', value:`${totalObtained} / ${totalMarks}`, color:'#7C3AED' },
            { label:'Percentage',     value:`${pct}%`,                          color: passed ? '#059669' : '#dc2626' },
            { label:'Grade',          value: grade,                             color:'#d97706' },
            { label:'Class Rank',     value:`#${attempt.student_rank}`,                 color:'#2563EB' },
            { label:'Total Students', value: classStats.total,                  color:'#6b7280' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ textAlign:'center', padding:'12px 8px', border:`2px solid ${color}20`, borderRadius:8, background:`${color}08` }}>
              <div style={{ fontSize:18, fontWeight:700, color, fontFamily:'Georgia, serif' }}>{value}</div>
              <div style={{ fontSize:10.5, color:'#6b7280', marginTop:3 }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Progress bar */}
        <div style={{ marginBottom:20 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, color:'#6b7280', marginBottom:5 }}>
            <span>Score Progress</span>
            <span>{pct}% (Pass: {parseFloat(attempt.passing_marks / attempt.total_marks * 100).toFixed(0)}%)</span>
          </div>
          <div style={{ height:12, background:'#e5e7eb', borderRadius:99, overflow:'hidden' }}>
            <div style={{ height:'100%', width:`${pct}%`, background: passed ? '#059669' : '#dc2626', borderRadius:99, transition:'width 0.5s' }}/>
          </div>
          {/* Passing line marker */}
          <div style={{ position:'relative', height:0 }}>
            <div style={{ position:'absolute', left:`${(attempt.passing_marks/attempt.total_marks*100).toFixed(0)}%`, top:-12, width:2, height:12, background:'#d97706' }}/>
          </div>
        </div>

        {/* Class stats comparison */}
        <div style={{ marginBottom:20, background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:8, padding:'12px 16px' }}>
          <div style={{ fontWeight:700, fontSize:12, textTransform:'uppercase', letterSpacing:0.5, color:'#065f46', marginBottom:8 }}>Performance vs Class</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8, fontSize:12.5 }}>
            {[
              ['Class Average', `${parseFloat(classStats.avg_pct || 0).toFixed(1)}%`],
              ['Class Highest', classStats.highest],
              ['Class Lowest',  classStats.lowest],
              ['Students Passed', `${classStats.passed} / ${classStats.total}`],
            ].map(([k,v]) => (
              <div key={k}>
                <div style={{ color:'#6b7280', fontSize:11 }}>{k}</div>
                <div style={{ fontWeight:700, color:'#065f46' }}>{v}</div>
              </div>
            ))}
          </div>
        </div>

        {/* MCQ summary */}
        {mcqTotal > 0 && (
          <div style={{ marginBottom:20 }}>
            <div style={{ fontWeight:700, fontSize:13, textTransform:'uppercase', letterSpacing:0.5, color:'#7C3AED', marginBottom:10 }}>MCQ Performance</div>
            <div style={{ display:'flex', gap:12 }}>
              <div style={{ flex:1, background:'#d1fae5', border:'1px solid #6ee7b7', borderRadius:8, padding:'10px 14px', textAlign:'center' }}>
                <div style={{ fontSize:22, fontWeight:700, color:'#065f46' }}>{mcqCorrect}</div>
                <div style={{ fontSize:11, color:'#059669' }}>Correct</div>
              </div>
              <div style={{ flex:1, background:'#fee2e2', border:'1px solid #fca5a5', borderRadius:8, padding:'10px 14px', textAlign:'center' }}>
                <div style={{ fontSize:22, fontWeight:700, color:'#991b1b' }}>{mcqTotal - mcqCorrect}</div>
                <div style={{ fontSize:11, color:'#dc2626' }}>Incorrect</div>
              </div>
              <div style={{ flex:1, background:'#f3f4f6', border:'1px solid #d1d5db', borderRadius:8, padding:'10px 14px', textAlign:'center' }}>
                <div style={{ fontSize:22, fontWeight:700, color:'#374151' }}>{mcqTotal}</div>
                <div style={{ fontSize:11, color:'#6b7280' }}>Total MCQ</div>
              </div>
              <div style={{ flex:1, background:'#ede9fe', border:'1px solid #c4b5fd', borderRadius:8, padding:'10px 14px', textAlign:'center' }}>
                <div style={{ fontSize:22, fontWeight:700, color:'#7C3AED' }}>{mcqTotal ? `${(mcqCorrect/mcqTotal*100).toFixed(0)}%` : '—'}</div>
                <div style={{ fontSize:11, color:'#7C3AED' }}>Accuracy</div>
              </div>
            </div>
          </div>
        )}

        {/* Answer review is shown below the PDF card — not in PDF */}

        {/* Anti-cheat note */}
        <div style={{ background:'#fef3c7', border:'1px solid #fde68a', borderRadius:6, padding:'8px 14px', marginBottom:20, fontSize:11.5, color:'#92400e' }}>
          🔒 <strong>Exam Integrity:</strong> Tab switches recorded: <strong>{attempt.tab_switches}</strong> · IP: {attempt.ip_address || 'N/A'} · Auto-submitted: {attempt.auto_submitted ? 'Yes' : 'No'}
        </div>

        {/* Footer */}
        <div style={{ borderTop:'2px solid #7C3AED', paddingTop:16, marginTop:8 }}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:20, fontSize:12, marginBottom:12 }}>
            {['Examined by / Teacher','Verified by / HOD','Approved by / Principal'].map(label => (
              <div key={label} style={{ textAlign:'center' }}>
                <div style={{ borderBottom:'1px solid #374151', paddingBottom:24, marginBottom:6 }}/>
                <div style={{ color:'#6b7280', fontSize:11 }}>{label}</div>
              </div>
            ))}
          </div>
          <div style={{ textAlign:'center', fontSize:11, color:'#9ca3af' }}>
            Official report card issued by <strong>{attempt.institution_name}</strong> via ExamFlow · Generated on {today}
          </div>
        </div>
      </div>
      {/* ── On-screen Answer Review (not in PDF) ── */}
      {attempt.allow_review && answers.length > 0 && (
        <div style={{ maxWidth:800, margin:'24px auto 0' }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">📝 Answer Review</h3>
              <span className="badge badge-primary">{answers.length} questions</span>
            </div>
            <p style={{ fontSize:12.5, color:'var(--text-muted)', marginBottom:16 }}>
              This section is for review only and is <strong>not included</strong> in the downloaded PDF.
            </p>
            {answers.map((ans, i) => {
              const correct = ans.is_correct === 1;
              const skipped = !ans.selected_option && !ans.text_answer;
              return (
                <div key={i} style={{
                  border: '1.5px solid',
                  borderColor: ans.is_correct === 1 ? '#6EE7B7' : ans.is_correct === 0 ? '#FCA5A5' : 'var(--border)',
                  borderRadius: 'var(--radius-md)', padding:'14px 16px', marginBottom:10,
                  background: ans.is_correct === 1 ? '#F0FDF4' : ans.is_correct === 0 ? '#FFF5F5' : 'white',
                }}>
                  <div style={{ display:'flex', gap:10 }}>
                    <span style={{ fontWeight:700, color:'var(--text-muted)', minWidth:24 }}>Q{i+1}</span>
                    <div style={{ flex:1 }}>
                      <p style={{ fontWeight:600, marginBottom:8, fontSize:13.5 }}>{ans.question_text}</p>
                      <div className="flex gap-8" style={{ flexWrap:'wrap', marginBottom:6 }}>
                        <span className="badge badge-primary">{ans.type}</span>
                        <span className="badge badge-gray">{ans.max_marks} marks</span>
                        {ans.difficulty && <span className="badge badge-gray">{ans.difficulty}</span>}
                      </div>
                      {(ans.type === 'mcq' || ans.type === 'true_false') && (
                        <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:6 }}>
                          {['a','b','c','d'].filter(k => ans[`option_${k}`]).map(k => (
                            <span key={k} style={{
                              padding:'3px 10px', borderRadius:99, fontSize:12.5, fontWeight:600,
                              background: k === ans.correct_ans ? '#D1FAE5'
                                : k === ans.selected_option ? '#FEE2E2' : 'var(--bg)',
                              color: k === ans.correct_ans ? '#065F46'
                                : k === ans.selected_option ? '#991B1B' : 'var(--text-secondary)',
                              border: '1.5px solid',
                              borderColor: k === ans.correct_ans ? '#6EE7B7'
                                : k === ans.selected_option ? '#FCA5A5' : 'var(--border)',
                            }}>
                              {k.toUpperCase()}: {ans[`option_${k}`]}
                            </span>
                          ))}
                        </div>
                      )}
                      {(ans.type === 'short' || ans.type === 'long') && ans.text_answer && (
                        <div style={{ background:'var(--bg)', padding:'8px 12px', borderRadius:8, fontSize:13, marginBottom:6 }}>
                          <strong>Your answer:</strong> {ans.text_answer}
                        </div>
                      )}
                      {ans.teacher_comment && (
                        <div style={{ background:'#FFFBEB', padding:'6px 10px', borderRadius:6, fontSize:12, color:'#92400E', marginBottom:6 }}>
                          💬 Teacher: {ans.teacher_comment}
                        </div>
                      )}
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        {skipped
                          ? <span className="badge badge-gray">Skipped</span>
                          : ans.is_correct === 1
                            ? <span className="badge badge-success">✓ Correct</span>
                            : ans.is_correct === 0
                              ? <span className="badge badge-danger">✗ Wrong</span>
                              : <span className="badge badge-warning">Manually graded</span>}
                        <span style={{ fontWeight:700, fontSize:13 }}>
                          {ans.marks_awarded ?? '?'} / {ans.max_marks} marks
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </Layout>
  );
}

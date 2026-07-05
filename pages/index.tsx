// pages/index.tsx
import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { TailoredResume, TailorScore, TailorResponse } from '../types/tailored';
import { extractKeywords, calculateScore } from '../lib/analysis/scoring';

export default function Home() {
  // Inputs
  const [resumeText, setResumeText] = useState('');
  const [jdText, setJdText] = useState('');
  const [mode, setMode] = useState<'llm' | 'fallback'>('llm');

  // Request state
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Results state
  const [result, setResult] = useState<TailorResponse | null>(null);
  const [editingResume, setEditingResume] = useState<TailoredResume | null>(null);
  const [afterScore, setAfterScore] = useState<TailorScore | null>(null);
  const [jdKeywords, setJdKeywords] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'summary' | 'skills' | 'experience' | 'projects' | 'education'>('summary');

  // Trigger loading stepper
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      setLoadingStep(1);
      interval = setInterval(() => {
        setLoadingStep(prev => {
          if (prev < 5) return prev + 1;
          return prev;
        });
      }, 1200);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // Recalculate score whenever editingResume updates
  useEffect(() => {
    if (editingResume) {
      const newScore = calculateScore(editingResume, jdKeywords);
      setAfterScore(newScore);
    }
  }, [editingResume, jdKeywords]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeText.trim() || !jdText.trim()) {
      setError('Please fill in both the original resume and job description.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setEditingResume(null);

    try {
      const response = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume: resumeText, jd: jdText, mode }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to tailor resume');
      }

      const data: TailorResponse = await response.json();
      setResult(data);
      setEditingResume(data.tailored);
      setAfterScore(data.after);
      setJdKeywords(extractKeywords(jdText));
    } catch (err: any) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  // Download logic helper
  const downloadBase64 = (base64: string, mime: string, filename: string) => {
    const chars = atob(base64);
    const bytes = new Uint8Array(chars.length);
    for (let i = 0; i < chars.length; i++) {
      bytes[i] = chars.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = () => {
    if (result?.exports.docxBase64) {
      downloadBase64(result.exports.docxBase64, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', `${result.filenameBase}.docx`);
    }
  };

  const handleDownloadPdf = () => {
    if (result?.exports.pdfBase64) {
      downloadBase64(result.exports.pdfBase64, 'application/pdf', `${result.filenameBase}.pdf`);
    }
  };

  const handleDownloadLatex = () => {
    if (result?.exports.latex) {
      const blob = new Blob([result.exports.latex], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${result.filenameBase}.tex`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  // Edit Handlers
  const updateContact = (key: string, value: string) => {
    if (!editingResume) return;
    setEditingResume({
      ...editingResume,
      contact: {
        ...editingResume.contact,
        [key]: value,
      },
    });
  };

  const updateSummary = (value: string) => {
    if (!editingResume) return;
    setEditingResume({
      ...editingResume,
      summary: value,
    });
  };

  const addSkill = (skill: string) => {
    if (!editingResume || !skill.trim()) return;
    setEditingResume({
      ...editingResume,
      skills: [...editingResume.skills, skill.trim()],
    });
  };

  const removeSkill = (index: number) => {
    if (!editingResume) return;
    setEditingResume({
      ...editingResume,
      skills: editingResume.skills.filter((_, i) => i !== index),
    });
  };

  // Circular score gauge
  const ScoreRing = ({ value, label, color = 'var(--color-indigo)' }: { value: number; label: string; color?: string }) => {
    const radius = 40;
    const stroke = 8;
    const normalizedRadius = radius - stroke * 2;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (value / 100) * circumference;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
        <svg height={radius * 2} width={radius * 2} className="circle-progress">
          <circle
            stroke="rgba(255,255,255,0.05)"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          <circle
            stroke={color}
            fill="transparent"
            strokeWidth={stroke}
            strokeDasharray={circumference + ' ' + circumference}
            style={{ strokeDashoffset }}
            strokeLinecap="round"
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          <text
            x="50%"
            y="50%"
            textAnchor="middle"
            fill="white"
            dy=".3em"
            fontWeight="bold"
            fontSize="14px"
            fontFamily="var(--font-display)"
          >
            {value}%
          </text>
        </svg>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</span>
      </div>
    );
  };

  return (
    <>
      <Head>
        <title>AI Resume Tailor & ATS Optimizer</title>
        <meta name="description" content="Structure, score, optimize, and export your resume to docx, pdf, and latex" />
      </Head>

      <div className="bg-gradient-mesh" />

      {/* Header Banner */}
      <header style={{ borderBottom: '1px solid var(--border-color)', padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backdropFilter: 'blur(8px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'linear-gradient(135deg, var(--color-indigo), var(--color-violet))', width: '36px', height: '36px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1.2rem', color: 'white' }}>R</div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }} className="gradient-text">Resume ATS Checker</h2>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '20px', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>v2.0 Beta</span>
        </div>
      </header>

      <main style={{ maxWidth: '1200px', margin: '40px auto', padding: '0 24px', minHeight: 'calc(100vh - 200px)' }}>

        {/* Step 1: Input Forms */}
        {!result && !loading && (
          <div className="glass-panel" style={{ padding: '32px', maxWidth: '800px', margin: '0 auto' }}>
            <div style={{ marginBottom: '24px', textAlign: 'center' }}>
              <h1 style={{ fontSize: '2rem', marginBottom: '8px' }}>Optimize Your Resume for ATS</h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>Tailor your bullet points, align core skills, and generate premium exports using AI.</p>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Original Resume (Plain Text)</label>
                <textarea
                  className="form-textarea"
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your current resume content here..."
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Target Job Description</label>
                <textarea
                  className="form-textarea"
                  style={{ minHeight: '140px' }}
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  placeholder="Paste the target job description here..."
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '24px', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '6px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                  <button
                    type="button"
                    onClick={() => setMode('llm')}
                    className={`btn btn-small ${mode === 'llm' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 12px' }}
                  >
                    AI Tailor (Groq)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('fallback')}
                    className={`btn btn-small ${mode === 'fallback' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 12px' }}
                  >
                    Rule-Based Parser
                  </button>
                </div>

                <button type="submit" className="btn btn-primary">
                  Tailor My Resume Now
                  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                </button>
              </div>

              {error && (
                <div style={{ marginTop: '20px', padding: '12px 16px', background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.2)', borderRadius: '8px', color: 'var(--color-rose)', fontSize: '0.9rem' }}>
                  {error}
                </div>
              )}
            </form>
          </div>
        )}

        {/* Loading Stepper */}
        {loading && (
          <div className="glass-panel" style={{ padding: '40px', maxWidth: '500px', margin: '40px auto', textAlign: 'center' }}>
            <h3 style={{ fontSize: '1.5rem', marginBottom: '24px' }}>Tailoring Your Resume...</h3>

            <div className="stepper-container">
              <div className={`step-row ${loadingStep === 1 ? 'active' : loadingStep > 1 ? 'completed' : ''}`}>
                <div className="step-icon">{loadingStep > 1 ? '✓' : '1'}</div>
                <div className="step-text">Parsing original resume layout...</div>
              </div>
              <div className={`step-row ${loadingStep === 2 ? 'active' : loadingStep > 2 ? 'completed' : ''}`}>
                <div className="step-icon">{loadingStep > 2 ? '✓' : '2'}</div>
                <div className="step-text">Analyzing job description keywords...</div>
              </div>
              <div className={`step-row ${loadingStep === 3 ? 'active' : loadingStep > 3 ? 'completed' : ''}`}>
                <div className="step-icon">{loadingStep > 3 ? '✓' : '3'}</div>
                <div className="step-text">Rewriting bullet points with XYZ format...</div>
              </div>
              <div className={`step-row ${loadingStep === 4 ? 'active' : loadingStep > 4 ? 'completed' : ''}`}>
                <div className="step-icon">{loadingStep > 4 ? '✓' : '4'}</div>
                <div className="step-text">Calculating compatibility scores...</div>
              </div>
              <div className={`step-row ${loadingStep === 5 ? 'active' : loadingStep > 5 ? 'completed' : ''}`}>
                <div className="step-icon">{loadingStep > 5 ? '✓' : '5'}</div>
                <div className="step-text">Assembling PDF, Word & LaTeX templates...</div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Dashboard Results */}
        {result && editingResume && afterScore && (
          <div className="dashboard-grid">

            {/* Sidebar Scoring & Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

              {/* Score comparisons */}
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ fontSize: '1.1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>ATS Match Score</h3>

                {/* Composite Score Gauge */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Overall ATS Rating</div>
                    <div style={{ fontSize: '2rem', fontWeight: 800 }}>{afterScore.composite}%</div>
                  </div>
                  {/* Score difference indicator */}
                  <div className={`score-diff ${afterScore.composite - result.before.composite >= 0 ? 'diff-positive' : 'diff-neutral'}`}>
                    {afterScore.composite - result.before.composite >= 0 ? '+' : ''}
                    {afterScore.composite - result.before.composite} pts Improvement
                  </div>
                </div>

                {/* Grid of secondary scores */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                  <ScoreRing value={afterScore.matchScore} label="Keyword Match" color="var(--color-violet)" />
                  <ScoreRing value={afterScore.projAvg} label="XYZ Bullets" color="var(--color-emerald)" />
                  <ScoreRing value={afterScore.formatScore} label="Formatting" color="var(--color-amber)" />
                </div>
              </div>

              {/* Keyword Insights */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: '12px' }}>Keyword Coverage</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                  Coverage score: {afterScore.matchedCount} of {jdKeywords.length} skills matched.
                </p>
                <div className="badge-container">
                  {jdKeywords.map((kw, i) => {
                    const isMatched = editingResume.skills.some(s => s.toLowerCase() === kw.toLowerCase());
                    return (
                      <span key={i} className={`badge ${isMatched ? 'badge-matched' : 'badge-missing'}`}>
                        {isMatched ? '✓ ' : ''}{kw}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Exports / Download Panel */}
              <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ fontSize: '1.1rem' }}>Download Center</h3>

                {result.mode === 'fallback' && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-amber)', background: 'rgba(245, 158, 11, 0.08)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                    ⚠️ Note: Fallback rules used for tailoring. Check client credentials.
                  </div>
                )}

                {result.placeholders > 0 && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-rose)', background: 'rgba(244, 63, 94, 0.08)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(244, 63, 94, 0.2)' }}>
                    Fill in the {result.placeholders} remaining bracketed placeholders (e.g. [X]%) to maximize ATS scoring.
                  </div>
                )}

                <button onClick={handleDownloadPdf} className="btn btn-emerald" style={{ width: '100%' }}>
                  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                  Export to PDF
                </button>

                <button onClick={handleDownloadDocx} className="btn btn-secondary" style={{ width: '100%' }}>
                  Export to DOCX
                </button>

                <button onClick={handleDownloadLatex} className="btn btn-secondary" style={{ width: '100%', borderStyle: 'dashed' }}>
                  Copy LaTeX Template
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setEditingResume(null);
                  }}
                  className="btn btn-secondary"
                  style={{ width: '100%', marginTop: '8px', background: 'transparent', borderColor: 'transparent', color: 'var(--text-secondary)' }}
                >
                  ← Start Over
                </button>
              </div>
            </div>

            {/* Resume Editor Area */}
            <div className="glass-panel" style={{ padding: '32px' }}>
              <div className="tabs-header">
                <button onClick={() => setActiveTab('summary')} className={`tab-btn ${activeTab === 'summary' ? 'active' : ''}`}>Summary</button>
                <button onClick={() => setActiveTab('skills')} className={`tab-btn ${activeTab === 'skills' ? 'active' : ''}`}>Skills ({editingResume.skills.length})</button>
                <button onClick={() => setActiveTab('experience')} className={`tab-btn ${activeTab === 'experience' ? 'active' : ''}`}>Experience ({editingResume.experience.length})</button>
                <button onClick={() => setActiveTab('projects')} className={`tab-btn ${activeTab === 'projects' ? 'active' : ''}`}>Projects ({editingResume.projects.length})</button>
                <button onClick={() => setActiveTab('education')} className={`tab-btn ${activeTab === 'education' ? 'active' : ''}`}>Education ({editingResume.education.length})</button>
              </div>

              {/* Tab: Summary */}
              {activeTab === 'summary' && (
                <div>
                  <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Summary Section</h3>
                  <div className="form-group">
                    <label className="form-label">Professional Summary</label>
                    <textarea
                      className="form-textarea"
                      style={{ minHeight: '160px' }}
                      value={editingResume.summary || ''}
                      onChange={(e) => updateSummary(e.target.value)}
                      placeholder="Write a professional summary matching target job roles..."
                    />
                  </div>
                </div>
              )}

              {/* Tab: Skills */}
              {activeTab === 'skills' && (
                <div>
                  <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>Core Skills</h3>

                  {/* Skill Badge List */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '20px 0', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                    {editingResume.skills.length === 0 && <span style={{ color: 'var(--text-muted)' }}>No skills added.</span>}
                    {editingResume.skills.map((skill, index) => (
                      <span key={index} className="badge badge-matched" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', padding: '6px 12px' }}>
                        {skill}
                        <button
                          type="button"
                          onClick={() => removeSkill(index)}
                          style={{ background: 'none', border: 'none', color: '#fda4af', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold' }}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>

                  {/* Add skill input */}
                  <div style={{ display: 'flex', gap: '12px', maxWidth: '400px' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Add a skill (e.g. Kubernetes)"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          addSkill((e.target as HTMLInputElement).value);
                          (e.target as HTMLInputElement).value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={(e) => {
                        const input = e.currentTarget.previousSibling as HTMLInputElement;
                        if (input) {
                          addSkill(input.value);
                          input.value = '';
                        }
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              {/* Tab: Experience */}
              {activeTab === 'experience' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1.25rem' }}>Work History</h3>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => {
                        setEditingResume({
                          ...editingResume,
                          experience: [
                            ...editingResume.experience,
                            { title: 'New Position', company: 'Company Name', dates: '2026 - Present', bullets: ['Accomplished [X] by doing [Y], as measured by [Z].'] },
                          ],
                        });
                      }}
                    >
                      + Add Experience
                    </button>
                  </div>

                  {editingResume.experience.map((exp, expIdx) => (
                    <div key={expIdx} style={{ padding: '20px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: '12px' }}>
                        <div>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Job Title</label>
                          <input
                            type="text"
                            className="form-input"
                            value={exp.title}
                            onChange={(e) => {
                              const list = [...editingResume.experience];
                              list[expIdx].title = e.target.value;
                              setEditingResume({ ...editingResume, experience: list });
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Company</label>
                          <input
                            type="text"
                            className="form-input"
                            value={exp.company}
                            onChange={(e) => {
                              const list = [...editingResume.experience];
                              list[expIdx].company = e.target.value;
                              setEditingResume({ ...editingResume, experience: list });
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Dates</label>
                          <input
                            type="text"
                            className="form-input"
                            value={exp.dates || ''}
                            onChange={(e) => {
                              const list = [...editingResume.experience];
                              list[expIdx].dates = e.target.value;
                              setEditingResume({ ...editingResume, experience: list });
                            }}
                          />
                        </div>
                      </div>

                      {/* Bullets */}
                      <div>
                        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>Bullet Points (XYZ Format)</label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {exp.bullets.map((bullet, bulletIdx) => (
                            <div key={bulletIdx} style={{ display: 'flex', gap: '8px' }}>
                              <textarea
                                className="form-textarea"
                                style={{ minHeight: '60px', padding: '8px 12px' }}
                                value={bullet}
                                onChange={(e) => {
                                  const list = [...editingResume.experience];
                                  list[expIdx].bullets[bulletIdx] = e.target.value;
                                  setEditingResume({ ...editingResume, experience: list });
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '8px 12px', height: 'fit-content', color: 'var(--color-rose)' }}
                                onClick={() => {
                                  const list = [...editingResume.experience];
                                  list[expIdx].bullets = list[expIdx].bullets.filter((_, i) => i !== bulletIdx);
                                  setEditingResume({ ...editingResume, experience: list });
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            style={{ alignSelf: 'flex-start', marginTop: '6px' }}
                            onClick={() => {
                              const list = [...editingResume.experience];
                              list[expIdx].bullets.push('Accomplished [X] by doing [Y], as measured by [Z].');
                              setEditingResume({ ...editingResume, experience: list });
                            }}
                          >
                            + Add Bullet
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        style={{ alignSelf: 'flex-end', color: 'var(--color-rose)', background: 'rgba(244, 63, 94, 0.05)' }}
                        onClick={() => {
                          setEditingResume({
                            ...editingResume,
                            experience: editingResume.experience.filter((_, i) => i !== expIdx),
                          });
                        }}
                      >
                        Remove Position
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab: Projects */}
              {activeTab === 'projects' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1.25rem' }}>Personal Projects</h3>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => {
                        setEditingResume({
                          ...editingResume,
                          projects: [
                            ...editingResume.projects,
                            { title: 'Project Name', bullets: ['Accomplished [X] by doing [Y], as measured by [Z].'] },
                          ],
                        });
                      }}
                    >
                      + Add Project
                    </button>
                  </div>

                  {editingResume.projects.map((proj, projIdx) => (
                    <div key={projIdx} style={{ padding: '20px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div>
                        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Project Name / Title</label>
                        <input
                          type="text"
                          className="form-input"
                          value={proj.title}
                          onChange={(e) => {
                            const list = [...editingResume.projects];
                            list[projIdx].title = e.target.value;
                            setEditingResume({ ...editingResume, projects: list });
                          }}
                        />
                      </div>

                      {/* Bullets */}
                      <div>
                        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '8px' }}>Bullet Points (XYZ Format)</label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {proj.bullets.map((bullet, bulletIdx) => (
                            <div key={bulletIdx} style={{ display: 'flex', gap: '8px' }}>
                              <textarea
                                className="form-textarea"
                                style={{ minHeight: '60px', padding: '8px 12px' }}
                                value={bullet}
                                onChange={(e) => {
                                  const list = [...editingResume.projects];
                                  list[projIdx].bullets[bulletIdx] = e.target.value;
                                  setEditingResume({ ...editingResume, projects: list });
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '8px 12px', height: 'fit-content', color: 'var(--color-rose)' }}
                                onClick={() => {
                                  const list = [...editingResume.projects];
                                  list[projIdx].bullets = list[projIdx].bullets.filter((_, i) => i !== bulletIdx);
                                  setEditingResume({ ...editingResume, projects: list });
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            style={{ alignSelf: 'flex-start', marginTop: '6px' }}
                            onClick={() => {
                              const list = [...editingResume.projects];
                              list[projIdx].bullets.push('Accomplished [X] by doing [Y], as measured by [Z].');
                              setEditingResume({ ...editingResume, projects: list });
                            }}
                          >
                            + Add Bullet
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        style={{ alignSelf: 'flex-end', color: 'var(--color-rose)', background: 'rgba(244, 63, 94, 0.05)' }}
                        onClick={() => {
                          setEditingResume({
                            ...editingResume,
                            projects: editingResume.projects.filter((_, i) => i !== projIdx),
                          });
                        }}
                      >
                        Remove Project
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab: Education */}
              {activeTab === 'education' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1.25rem' }}>Education</h3>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => {
                        setEditingResume({
                          ...editingResume,
                          education: [
                            ...editingResume.education,
                            { degree: 'Degree Name', school: 'University Name', dates: '2022 - 2026', details: '' },
                          ],
                        });
                      }}
                    >
                      + Add Education
                    </button>
                  </div>

                  {editingResume.education.map((edu, eduIdx) => (
                    <div key={eduIdx} style={{ padding: '20px', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: '12px' }}>
                        <div>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Degree</label>
                          <input
                            type="text"
                            className="form-input"
                            value={edu.degree}
                            onChange={(e) => {
                              const list = [...editingResume.education];
                              list[eduIdx].degree = e.target.value;
                              setEditingResume({ ...editingResume, education: list });
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>School / College</label>
                          <input
                            type="text"
                            className="form-input"
                            value={edu.school}
                            onChange={(e) => {
                              const list = [...editingResume.education];
                              list[eduIdx].school = e.target.value;
                              setEditingResume({ ...editingResume, education: list });
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Dates</label>
                          <input
                            type="text"
                            className="form-input"
                            value={edu.dates || ''}
                            onChange={(e) => {
                              const list = [...editingResume.education];
                              list[eduIdx].dates = e.target.value;
                              setEditingResume({ ...editingResume, education: list });
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Details / GPA / Honors</label>
                        <input
                          type="text"
                          className="form-input"
                          value={edu.details || ''}
                          onChange={(e) => {
                            const list = [...editingResume.education];
                            list[eduIdx].details = e.target.value;
                            setEditingResume({ ...editingResume, education: list });
                          }}
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        style={{ alignSelf: 'flex-end', color: 'var(--color-rose)', background: 'rgba(244, 63, 94, 0.05)' }}
                        onClick={() => {
                          setEditingResume({
                            ...editingResume,
                            education: editingResume.education.filter((_, i) => i !== eduIdx),
                          });
                        }}
                      >
                        Remove Education
                      </button>
                    </div>
                  ))}
                </div>
              )}

            </div>
          </div>
        )}

      </main>

      <footer style={{ borderTop: '1px solid var(--border-color)', padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '60px' }}>
        Designed with Antigravity AI IDE • Next.js React Application
      </footer>
    </>
  );
}

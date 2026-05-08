import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { FileText, Plus, Network, MessageSquare, ChevronLeft, ChevronRight, Send, Trash2, Link2, Eye, Edit3, BookOpen, Zap, X } from "lucide-react";
import * as d3 from "d3";

const genId = () => Math.random().toString(36).slice(2, 9);
const parseLinks = (text) => {
  const links = []; const re = /\[\[([^\]]+)\]\]/g; let m;
  while ((m = re.exec(text)) !== null) links.push(m[1]);
  return links;
};

const S = {
  bg: '#0c0b0a', sidebar: '#111009', panel: '#161410', border: '#252220',
  text: '#cdc8bf', muted: '#5e5a54', purple: '#8078e8', teal: '#1fa87c',
  amber: '#c9891a', paperBg: '#f5f1eb', paperText: '#1a1714',
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=JetBrains+Mono:wght@400;500&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${S.bg}; color: ${S.text}; font-family: 'EB Garamond', Georgia, serif; }
  ::-webkit-scrollbar { width: 4px; height: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: ${S.border}; border-radius: 2px; }
  .mono { font-family: 'JetBrains Mono', monospace; }
  .wikilink-found { color: ${S.teal}; border-bottom: 1px solid ${S.teal}44; cursor: pointer; transition: opacity .15s; }
  .wikilink-found:hover { opacity: .7; }
  .wikilink-missing { color: ${S.amber}; border-bottom: 1px dashed ${S.amber}66; cursor: pointer; }
  textarea { resize: none; outline: none; border: none; background: transparent; color: ${S.text}; font-family: 'EB Garamond', Georgia, serif; font-size: 16px; line-height: 1.8; width: 100%; }
  input { outline: none; border: none; background: transparent; color: ${S.text}; font-family: 'EB Garamond', Georgia, serif; }
  button { cursor: pointer; border: none; outline: none; font-family: inherit; }
  .btn { background: ${S.border}; color: ${S.muted}; padding: 5px 12px; border-radius: 5px; font-size: 13px; transition: all .15s; }
  .btn:hover { background: #302c28; color: ${S.text}; }
  .btn-primary { background: ${S.purple}22; color: ${S.purple}; border: 1px solid ${S.purple}33; }
  .btn-primary:hover { background: ${S.purple}33; }
  .btn-teal { background: ${S.teal}22; color: ${S.teal}; border: 1px solid ${S.teal}33; }
  .btn-teal:hover { background: ${S.teal}33; }
  .sidebar-item { padding: 8px 12px; border-radius: 6px; cursor: pointer; transition: all .12s; font-size: 14px; color: ${S.muted}; display: flex; align-items: center; gap: 8px; }
  .sidebar-item:hover { background: #1f1c18; color: ${S.text}; }
  .sidebar-item.active { background: #252118; color: ${S.text}; }
  .tab { padding: 4px 10px; border-radius: 4px; font-size: 12px; cursor: pointer; transition: all .12s; }
  .tab.active { background: #252118; color: ${S.text}; }
  .tab:not(.active) { color: ${S.muted}; }
  .tab:not(.active):hover { color: ${S.text}; }
  .view-btn { padding: 5px 14px; border-radius: 4px; font-size: 12px; cursor: pointer; display: flex; align-items: center; gap: 6px; transition: all .12s; font-family: 'JetBrains Mono', monospace; }
  .view-btn.active { background: #252118; color: ${S.text}; }
  .view-btn:not(.active) { color: ${S.muted}; }
  .view-btn:not(.active):hover { color: ${S.text}; }
  .graph-node-label { font-family: 'JetBrains Mono', monospace; pointer-events: none; }
  .chat-bubble { padding: 10px 14px; border-radius: 8px; font-size: 15px; line-height: 1.7; max-width: 85%; }
  .chat-user { background: ${S.purple}22; border: 1px solid ${S.purple}22; margin-left: auto; }
  .chat-ai { background: ${S.panel}; border: 1px solid ${S.border}; }
  .note-preview { font-size: 16px; line-height: 1.8; white-space: pre-wrap; }
  .pdf-canvas-wrap { display: flex; justify-content: center; }
  canvas { box-shadow: 0 4px 24px #00000066; border-radius: 2px; max-width: 100%; }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
  .loading-dot { display: inline-block; animation: pulse 1.2s ease-in-out infinite; }
  .loading-dot:nth-child(2) { animation-delay: .2s; }
  .loading-dot:nth-child(3) { animation-delay: .4s; }
  .drop-zone { border: 2px dashed ${S.border}; border-radius: 10px; padding: 40px; text-align: center; cursor: pointer; transition: all .2s; }
  .drop-zone:hover { border-color: ${S.purple}66; background: ${S.purple}08; }
  .backlink-chip { background: ${S.teal}11; border: 1px solid ${S.teal}22; color: ${S.teal}; padding: 3px 10px; border-radius: 4px; font-size: 13px; cursor: pointer; transition: all .12s; }
  .backlink-chip:hover { background: ${S.teal}22; }
`;

export default function Scholar() {
  const [papers, setPapers] = useState([]);
  const [notes, setNotes] = useState([
    { id: 'intro', title: 'Welcome to Scholar', content: 'Scholar combines PDF reading, linked notes, and AI synthesis in one place.\n\nUse [[wikilinks]] to connect notes — like this: [[Welcome to Scholar]].\n\nTry the graph view to see connections between your notes and papers.', paperId: null, createdAt: Date.now() }
  ]);
  const [view, setView] = useState('split');
  const [currentPaperId, setCurrentPaperId] = useState(null);
  const [currentNoteId, setCurrentNoteId] = useState('intro');
  const [sideTab, setSideTab] = useState('notes');
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfJsReady, setPdfJsReady] = useState(false);
  const [noteTitle, setNoteTitle] = useState('Welcome to Scholar');
  const [noteContent, setNoteContent] = useState('Scholar combines PDF reading, linked notes, and AI synthesis in one place.\n\nUse [[wikilinks]] to connect notes — like this: [[Welcome to Scholar]].\n\nTry the graph view to see connections between your notes and papers.');
  const [notePreview, setNotePreview] = useState(false);
  const [chatMsgs, setChatMsgs] = useState([{ role: 'assistant', content: "Hi! I'm your research assistant. Upload a paper and ask me anything about it — key arguments, methodology, connections to your notes, or anything else." }]);
  const [chatInput, setChatInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [search, setSearch] = useState('');

  const canvasRef = useRef(null);
  const graphRef = useRef(null);
  const fileRef = useRef(null);
  const chatEndRef = useRef(null);

  // Load PDF.js
  useEffect(() => {
    if (window.pdfjsLib) { setPdfJsReady(true); return; }
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; setPdfJsReady(true); };
    document.head.appendChild(s);
  }, []);

  // Upload PDF
  const handleUpload = useCallback(async (file) => {
    if (!file || !pdfJsReady) return;
    setPdfLoading(true);
    const buf = await file.arrayBuffer();
    const url = URL.createObjectURL(file);
    try {
      const doc = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let text = '';
      for (let i = 1; i <= Math.min(doc.numPages, 20); i++) {
        const pg = await doc.getPage(i);
        const ct = await pg.getTextContent();
        text += ct.items.map(x => x.str).join(' ') + '\n';
      }
      const paper = { id: genId(), name: file.name.replace(/\.pdf$/i, ''), url, numPages: doc.numPages, text: text.slice(0, 7000), createdAt: Date.now() };
      setPapers(p => [...p, paper]);
      setPdfDoc(doc); setCurrentPaperId(paper.id); setPdfPage(1);
      setView('split'); setSideTab('papers');
    } finally { setPdfLoading(false); }
  }, [pdfJsReady]);

  // Render PDF page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || view !== 'split') return;
    let live = true;
    (async () => {
      try {
        const page = await pdfDoc.getPage(pdfPage);
        if (!live || !canvasRef.current) return;
        const vp = page.getViewport({ scale: 1.35 });
        const c = canvasRef.current;
        c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      } catch {}
    })();
    return () => { live = false; };
  }, [pdfDoc, pdfPage, view]);

  const currentPaper = papers.find(p => p.id === currentPaperId);
  const currentNote = notes.find(n => n.id === currentNoteId);

  const openNote = useCallback((note) => {
    setCurrentNoteId(note.id); setNoteTitle(note.title); setNoteContent(note.content);
    setNotePreview(false); if (view !== 'split') setView('split');
  }, [view]);

  const newNote = useCallback(() => {
    const note = { id: genId(), title: 'Untitled note', content: '', paperId: currentPaperId, createdAt: Date.now() };
    setNotes(n => [...n, note]); openNote(note); setSideTab('notes');
  }, [currentPaperId, openNote]);

  // Auto-save
  useEffect(() => {
    if (!currentNoteId) return;
    const t = setTimeout(() => {
      setNotes(ns => ns.map(n => n.id === currentNoteId ? { ...n, title: noteTitle || 'Untitled note', content: noteContent } : n));
    }, 500);
    return () => clearTimeout(t);
  }, [noteTitle, noteContent, currentNoteId]);

  const deleteNote = useCallback((id) => {
    setNotes(ns => ns.filter(n => n.id !== id));
    if (currentNoteId === id) { setCurrentNoteId(null); setNoteTitle(''); setNoteContent(''); }
  }, [currentNoteId]);

  const backlinks = useMemo(() => {
    if (!currentNote) return [];
    return notes.filter(n => n.id !== currentNote.id && parseLinks(n.content).some(l => l.toLowerCase() === currentNote.title.toLowerCase()));
  }, [notes, currentNote]);

  const handleWikilinkClick = useCallback((title) => {
    const existing = notes.find(n => n.title.toLowerCase() === title.toLowerCase());
    if (existing) openNote(existing);
    else { const n = { id: genId(), title, content: '', paperId: currentPaperId, createdAt: Date.now() }; setNotes(ns => [...ns, n]); openNote(n); }
  }, [notes, currentPaperId, openNote]);

  const renderPreview = useCallback((content) => {
    const parts = []; let last = 0; const re = /\[\[([^\]]+)\]\]/g; let m;
    while ((m = re.exec(content)) !== null) {
      if (m.index > last) parts.push(<span key={`t${last}`}>{content.slice(last, m.index)}</span>);
      const title = m[1]; const found = notes.some(n => n.title.toLowerCase() === title.toLowerCase());
      parts.push(<span key={`l${m.index}`} className={found ? 'wikilink-found' : 'wikilink-missing'} onClick={() => handleWikilinkClick(title)}>{m[0]}</span>);
      last = re.lastIndex;
    }
    if (last < content.length) parts.push(<span key={`t${last}`}>{content.slice(last)}</span>);
    return parts;
  }, [notes, handleWikilinkClick]);

  // Insert citation into note
  const insertCitation = useCallback(() => {
    if (!currentPaper) return;
    const cite = `\n\n— from [[${currentPaper.name}]]\n`;
    setNoteContent(c => c + cite);
  }, [currentPaper]);

  // D3 Graph
  useEffect(() => {
    if (view !== 'graph' || !graphRef.current) return;
    const el = graphRef.current; const W = el.clientWidth; const H = el.clientHeight;
    d3.select(el).selectAll('*').remove();
    const allNodes = [
      ...papers.map(p => ({ id: p.id, label: p.name, type: 'paper', r: 20 })),
      ...notes.map(n => ({ id: n.id, label: n.title, type: 'note', r: 13 })),
    ];
    const allLinks = [];
    notes.forEach(n => {
      if (n.paperId && papers.find(p => p.id === n.paperId)) allLinks.push({ source: n.id, target: n.paperId });
      parseLinks(n.content).forEach(lt => { const t = notes.find(x => x.title.toLowerCase() === lt.toLowerCase()); if (t && t.id !== n.id) allLinks.push({ source: n.id, target: t.id }); });
    });

    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H);
    const g = svg.append('g');
    svg.call(d3.zoom().scaleExtent([0.2, 4]).on('zoom', e => g.attr('transform', e.transform)));

    const sim = d3.forceSimulation(allNodes)
      .force('link', d3.forceLink(allLinks).id(d => d.id).distance(140))
      .force('charge', d3.forceManyBody().strength(-280))
      .force('center', d3.forceCenter(W / 2, H / 2))
      .force('collision', d3.forceCollide(d => d.r + 18));

    const link = g.append('g').selectAll('line').data(allLinks).join('line')
      .attr('stroke', S.border).attr('stroke-width', 1.5).attr('stroke-opacity', 0.9);

    const drag = d3.drag()
      .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
      .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
      .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; });

    const node = g.append('g').selectAll('g').data(allNodes).join('g').attr('cursor', 'pointer').call(drag)
      .on('click', (_, d) => { if (d.type === 'note') { const n = notes.find(x => x.id === d.id); if (n) openNote(n); } else { setCurrentPaperId(d.id); setView('split'); } });

    node.append('circle').attr('r', d => d.r)
      .attr('fill', d => d.type === 'paper' ? `${S.purple}33` : `${S.teal}33`)
      .attr('stroke', d => d.type === 'paper' ? S.purple : S.teal).attr('stroke-width', 1.5);

    node.append('text').attr('class', 'graph-node-label').attr('text-anchor', 'middle')
      .attr('y', d => d.r + 15).attr('font-size', 11).attr('fill', S.muted)
      .text(d => d.label.length > 22 ? d.label.slice(0, 22) + '…' : d.label);

    sim.on('tick', () => {
      link.attr('x1', d => d.source.x).attr('y1', d => d.source.y).attr('x2', d => d.target.x).attr('y2', d => d.target.y);
      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });
    return () => sim.stop();
  }, [view, papers, notes, openNote]);

  // AI Chat
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMsgs]);

  const sendChat = useCallback(async () => {
    if (!chatInput.trim() || aiLoading) return;
    const userMsg = { role: 'user', content: chatInput };
    const history = [...chatMsgs, userMsg];
    setChatMsgs(history); setChatInput(''); setAiLoading(true);
    const ctx = [
      currentPaper ? `PAPER: "${currentPaper.name}"\n\nEXCERPT:\n${currentPaper.text.slice(0, 4000)}` : '',
      notes.length ? `NOTES:\n${notes.map(n => `## ${n.title}\n${n.content}`).join('\n\n')}` : '',
    ].filter(Boolean).join('\n\n---\n\n');
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514', max_tokens: 1000,
          system: `You are a sharp research assistant embedded in Scholar, a research note-taking tool. Help the user deeply understand their papers and synthesize ideas across their notes. Be concise, precise, and intellectually rigorous.\n\n${ctx || 'No papers loaded yet. Encourage the user to upload a PDF.'}`,
          messages: history,
        }),
      });
      const data = await res.json();
      setChatMsgs(m => [...m, { role: 'assistant', content: data.content?.[0]?.text || 'Error. Please try again.' }]);
    } catch { setChatMsgs(m => [...m, { role: 'assistant', content: 'Something went wrong. Please try again.' }]); }
    finally { setAiLoading(false); }
  }, [chatInput, chatMsgs, aiLoading, currentPaper, notes]);

  const filteredNotes = useMemo(() => notes.filter(n => !search || n.title.toLowerCase().includes(search.toLowerCase())), [notes, search]);
  const filteredPapers = useMemo(() => papers.filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase())), [papers, search]);

  const totalLinks = useMemo(() => notes.reduce((sum, n) => sum + parseLinks(n.content).length, 0), [notes]);

  return (
    <div style={{ display: 'flex', height: '100vh', background: S.bg, overflow: 'hidden' }}>
      <style>{css}</style>

      {/* Sidebar */}
      <div style={{ width: 240, background: S.sidebar, borderRight: `1px solid ${S.border}`, display: 'flex', flexDirection: 'column', flexShrink: 0, overflow: 'hidden' }}>
        {/* Logo */}
        <div style={{ padding: '18px 16px 12px', borderBottom: `1px solid ${S.border}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 28, height: 28, borderRadius: 6, background: `${S.purple}33`, border: `1px solid ${S.purple}44`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BookOpen size={14} color={S.purple} />
            </div>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: S.text, letterSpacing: '0.05em' }}>scholar</span>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
              <span className="mono" style={{ fontSize: 10, color: S.muted, background: S.panel, padding: '2px 6px', borderRadius: 3 }}>{notes.length}n</span>
              <span className="mono" style={{ fontSize: 10, color: S.muted, background: S.panel, padding: '2px 6px', borderRadius: 3 }}>{totalLinks}l</span>
            </div>
          </div>
          {/* Search */}
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="search…" className="mono"
            style={{ width: '100%', fontSize: 12, padding: '5px 8px', background: S.panel, border: `1px solid ${S.border}`, borderRadius: 5, color: S.muted }} />
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, padding: '10px 12px 6px' }}>
          {['papers', 'notes'].map(t => (
            <button key={t} className={`tab ${sideTab === t ? 'active' : ''}`} onClick={() => setSideTab(t)}>{t}</button>
          ))}
        </div>

        {/* List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '4px 8px' }}>
          {sideTab === 'papers' ? (
            <>
              <div className="drop-zone" onClick={() => fileRef.current?.click()} style={{ margin: '4px 0 8px', padding: 20 }}>
                <div style={{ color: S.muted, fontSize: 13 }}>{pdfLoading ? 'Loading PDF…' : 'Drop PDF or click'}</div>
              </div>
              <input ref={fileRef} type="file" accept=".pdf" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = ''; }} />
              {filteredPapers.map(p => (
                <div key={p.id} className={`sidebar-item ${currentPaperId === p.id ? 'active' : ''}`} onClick={() => { setCurrentPaperId(p.id); setView('split'); setSideTab('papers'); }}>
                  <FileText size={13} color={S.purple} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  <span className="mono" style={{ marginLeft: 'auto', fontSize: 10, color: S.muted, flexShrink: 0 }}>{p.numPages}p</span>
                </div>
              ))}
              {papers.length === 0 && !pdfLoading && (
                <div style={{ fontSize: 12, color: S.muted, padding: '8px 4px', textAlign: 'center' }}>No papers yet</div>
              )}
            </>
          ) : (
            <>
              <button className="btn btn-teal" style={{ width: '100%', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center', padding: '7px 12px' }} onClick={newNote}>
                <Plus size={12} /> New note
              </button>
              {filteredNotes.map(n => (
                <div key={n.id} className={`sidebar-item ${currentNoteId === n.id ? 'active' : ''}`} onClick={() => openNote(n)}
                  style={{ position: 'relative' }}>
                  <Edit3 size={12} color={S.teal} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{n.title}</span>
                  {n.paperId && <span style={{ width: 5, height: 5, borderRadius: '50%', background: S.purple, flexShrink: 0 }} title="linked to paper" />}
                </div>
              ))}
            </>
          )}
        </div>

        {/* View nav */}
        <div style={{ borderTop: `1px solid ${S.border}`, padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[
            { id: 'split', icon: <FileText size={13} />, label: 'PDF + Notes' },
            { id: 'graph', icon: <Network size={13} />, label: 'Graph' },
            { id: 'chat', icon: <MessageSquare size={13} />, label: 'AI Chat' },
          ].map(v => (
            <button key={v.id} className={`view-btn ${view === v.id ? 'active' : ''}`} onClick={() => setView(v.id)}>
              {v.icon} {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Split View */}
        {view === 'split' && (
          <>
            {/* PDF Panel */}
            <div style={{ flex: 1, borderRight: `1px solid ${S.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: S.panel }}>
              <div style={{ padding: '10px 16px', borderBottom: `1px solid ${S.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 12, color: S.muted }}>{currentPaper ? currentPaper.name : 'PDF Viewer'}</span>
                {pdfDoc && (
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button className="btn" style={{ padding: '3px 8px' }} onClick={() => setPdfPage(p => Math.max(1, p - 1))}><ChevronLeft size={12} /></button>
                    <span className="mono" style={{ fontSize: 11, color: S.muted }}>{pdfPage} / {pdfDoc.numPages}</span>
                    <button className="btn" style={{ padding: '3px 8px' }} onClick={() => setPdfPage(p => Math.min(pdfDoc.numPages, p + 1))}><ChevronRight size={12} /></button>
                  </div>
                )}
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
                {pdfLoading && <div style={{ textAlign: 'center', paddingTop: 40, color: S.muted }}>Loading PDF…</div>}
                {!pdfDoc && !pdfLoading && (
                  <div style={{ paddingTop: 60, textAlign: 'center' }}>
                    <div style={{ width: 56, height: 56, borderRadius: 12, background: `${S.purple}22`, border: `1px solid ${S.purple}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                      <FileText size={24} color={S.purple} />
                    </div>
                    <div style={{ color: S.muted, fontSize: 15, marginBottom: 8 }}>No paper loaded</div>
                    <div style={{ color: S.muted, fontSize: 13 }}>Upload a PDF from the sidebar</div>
                    <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => fileRef.current?.click()}>Upload PDF</button>
                  </div>
                )}
                {pdfDoc && (
                  <div className="pdf-canvas-wrap">
                    <canvas ref={canvasRef} />
                  </div>
                )}
              </div>
            </div>

            {/* Note Panel */}
            <div style={{ width: '42%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: S.bg }}>
              {currentNote ? (
                <>
                  <div style={{ padding: '10px 16px', borderBottom: `1px solid ${S.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input value={noteTitle} onChange={e => setNoteTitle(e.target.value)}
                      style={{ flex: 1, fontSize: 14, fontWeight: 500, color: S.text, fontFamily: "'JetBrains Mono', monospace" }} />
                    <button className="btn" style={{ padding: '3px 8px' }} onClick={() => setNotePreview(p => !p)} title={notePreview ? 'Edit' : 'Preview'}>
                      {notePreview ? <Edit3 size={12} /> : <Eye size={12} />}
                    </button>
                    {currentPaper && (
                      <button className="btn" style={{ padding: '3px 8px', fontSize: 11 }} onClick={insertCitation} title="Insert citation">
                        <Link2 size={12} />
                      </button>
                    )}
                    <button className="btn" style={{ padding: '3px 8px' }} onClick={() => deleteNote(currentNote.id)}><Trash2 size={12} /></button>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                    {notePreview ? (
                      <div className="note-preview" style={{ color: S.text }}>
                        {renderPreview(noteContent)}
                      </div>
                    ) : (
                      <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)}
                        style={{ height: '100%', minHeight: 300 }} placeholder="Start writing… use [[note title]] to link notes" />
                    )}
                  </div>
                  {backlinks.length > 0 && (
                    <div style={{ borderTop: `1px solid ${S.border}`, padding: '10px 16px' }}>
                      <div className="mono" style={{ fontSize: 11, color: S.muted, marginBottom: 6 }}>backlinks ({backlinks.length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {backlinks.map(n => <button key={n.id} className="backlink-chip" onClick={() => openNote(n)}>{n.title}</button>)}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
                  <Edit3 size={24} color={S.muted} />
                  <div style={{ color: S.muted, fontSize: 14 }}>No note selected</div>
                  <button className="btn btn-teal" onClick={newNote} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Plus size={12} /> New note</button>
                </div>
              )}
            </div>
          </>
        )}

        {/* Graph View */}
        {view === 'graph' && (
          <div style={{ flex: 1, position: 'relative', background: S.bg }}>
            <div ref={graphRef} style={{ width: '100%', height: '100%' }} />
            <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 16, pointerEvents: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', border: `1.5px solid ${S.purple}`, background: `${S.purple}33` }} />
                <span className="mono" style={{ fontSize: 11, color: S.muted }}>papers</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', border: `1.5px solid ${S.teal}`, background: `${S.teal}33` }} />
                <span className="mono" style={{ fontSize: 11, color: S.muted }}>notes</span>
              </div>
            </div>
            {notes.length === 0 && papers.length === 0 && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: S.muted, fontSize: 14 }}>
                Upload papers and create notes to see the knowledge graph
              </div>
            )}
          </div>
        )}

        {/* Chat View */}
        {view === 'chat' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '10px 20px', borderBottom: `1px solid ${S.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={13} color={S.amber} />
              <span className="mono" style={{ fontSize: 12, color: S.muted }}>AI research assistant</span>
              {currentPaper && <span className="mono" style={{ fontSize: 10, color: S.muted, background: S.panel, padding: '2px 6px', borderRadius: 3, marginLeft: 'auto' }}>using: {currentPaper.name.slice(0, 30)}</span>}
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {chatMsgs.map((m, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                  <div className={`chat-bubble ${m.role === 'user' ? 'chat-user' : 'chat-ai'}`}>
                    {m.role === 'assistant' && <span style={{ color: S.amber, fontSize: 11, fontFamily: 'JetBrains Mono, monospace', display: 'block', marginBottom: 4 }}>scholar ai</span>}
                    <span style={{ color: S.text, fontSize: 15, lineHeight: 1.7 }}>{m.content}</span>
                  </div>
                </div>
              ))}
              {aiLoading && (
                <div style={{ display: 'flex' }}>
                  <div className="chat-bubble chat-ai">
                    <span style={{ color: S.amber, fontSize: 11, fontFamily: 'monospace', display: 'block', marginBottom: 4 }}>scholar ai</span>
                    <span className="loading-dot" style={{ color: S.muted }}>●</span>
                    <span className="loading-dot" style={{ color: S.muted }}>●</span>
                    <span className="loading-dot" style={{ color: S.muted }}>●</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <div style={{ padding: '12px 20px', borderTop: `1px solid ${S.border}`, display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <textarea value={chatInput} onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
                placeholder={currentPaper ? `Ask about "${currentPaper.name}"…` : 'Ask anything about your research…'}
                style={{ flex: 1, fontSize: 14, padding: '8px 12px', background: S.panel, border: `1px solid ${S.border}`, borderRadius: 8, color: S.text, minHeight: 40, maxHeight: 120 }} rows={1} />
              <button className="btn btn-primary" onClick={sendChat} disabled={aiLoading || !chatInput.trim()}
                style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 6, opacity: aiLoading || !chatInput.trim() ? 0.5 : 1 }}>
                <Send size={13} /> Send
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

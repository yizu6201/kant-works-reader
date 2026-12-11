/* ═══════════════════════════════════════════════════════════════════════════
   CONCEPT TIMELINE — how Kant defines a concept, year by year, across everything he wrote:
   the published works, the Reflexionen (dated by Adickes' phases), the letters he wrote (by year),
   the lecture transcripts and the drafts.
     1. every passage where the concept's words occur (all its German and Latin forms, as the search finds them)
        is cut out around the words and dated (data/dating.js; works.js for published works and lectures);
     2. Claude on this Mac reads them in batches and says which define or characterize the concept, quoting
        Kant's words (server.py /api/defs; cached, so a concept is read only once);
     3. they are drawn on a timeline, in Kant's words only: how the definition develops is for the reader to say
        (the machine summary of the development and the one-line glosses were removed 24 Nov. 2026).
   Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const DAT = window.DATING || {};
const TL = { q: '', state: null };
const NOTKANT = /^(BM)$/;                       // Baumgarten's own text in AA 17, not Kant's
const KINDS = { pub: ['published', '#5b3a1e'], refl: ['note (Reflexion)', '#b8860b'], letter: ['letter', '#2f5d8a'], lect: ['lecture transcript', '#3d6b35'], draft: ['draft, Nachlass', '#7a6a5a'] };
function srcKind(p) { const v = p.v; return v <= 9 ? 'pub' : v <= 13 ? 'letter' : v <= 19 ? 'refl' : v <= 23 ? (WORKS[p.w] && WORKS[p.w].abbr === 'BrE' ? 'letter' : 'draft') : 'lect'; }

/* when the words at this place were written */
function dateAt(p, pos) {
  const v = DAT[p.v];
  if (v) {
    let segs = v[p.pg], hit = null;
    if (segs) for (const s of segs) if (s[0] <= pos) hit = s;
    if (!hit) for (let k = p.i - 1, n = 0; k >= 0 && n < 4 && P[k].v === p.v; k--, n++) { const s = v[P[k].pg]; if (s && s.length) { hit = s[s.length - 1]; break; } }
    if (hit) return { from: hit[1], to: hit[2], basis: hit[3] };
  }
  const W = WORKS[p.w]; if (!W) return null;
  const k = srcKind(p);
  return { from: W.year, to: W.year, basis: k === 'pub' ? 'published ' + W.year : k === 'lect' ? 'lecture transcript, ' + W.year + ' (the year of the course)' : k === 'letter' ? 'letter of ' + W.year : W.short + ' (' + W.year + ', approximate)' };
}
/* a letter on this page: written by Kant (An …) or to him (Von …)? */
function letterHead(p, pos) {
  for (let k = p.i, n = 0; k >= 0 && n < 8 && P[k].v === p.v; k--, n++) {
    const t = k === p.i ? P[k].t.slice(0, pos) : P[k].t;
    const ms = [...t.matchAll(/\n\s*(?:\d+\s+)?(An|Von)\s+([A-ZÄÖÜ][^\n]{2,70})/g)];
    if (ms.length) { const m = ms[ms.length - 1]; return { dir: m[1], who: m[2].replace(/[.\s\d]+$/, '') }; }
  }
  return null;
}
const CUE = /\b(ist|sind|heißt|heisst|hei[ßs]en|nennt|nennen|nenne|bedeutet|verstehe|versteht|Erklärung|Erklärung|definition|Begrif|Begriff|est|sunt|dicitur|vocatur|vocant|hoc est|das ist|d\. i\.|=)\b/i;
function candidates(q) {
  const save = { vols: S.vols, works: S.works, ens: S.ens, ctx: S.ctx, y0: S.y0, y1: S.y1, appar: S.appar };
  let res;
  try { S.vols = new Set(KVOLS.filter(v => v !== 13)); S.works = new Set(); S.ens = false; S.ctx = ''; S.y0 = 1740; S.y1 = 1810; S.appar = false; res = run(compile(q), { all: true }); }
  finally { Object.assign(S, save); }
  const out = [];
  for (const r of res) {
    const p = r.p, W = WORKS[p.w]; if (!W || NOTKANT.test(W.abbr) || W.pred) continue;
    const kind = srcKind(p);
    let last = -1e9;
    for (const sp of r.spans) {
      if (sp[0] - last < 700) continue; last = sp[0];
      let lh = null; if (kind === 'letter') { lh = letterHead(p, sp[0]); if (lh && lh.dir === 'Von') continue; }
      const a = Math.max(0, sp[0] - 420), b = Math.min(p.t.length, sp[1] + 520);
      const text = p.t.slice(a, b).replace(/-\n\s*/g, '').replace(/\s+/g, ' ').trim();
      const d = dateAt(p, sp[0]);
      const near = p.t.slice(Math.max(0, sp[0] - 160), sp[1] + 200);
      out.push({ id: p.i + ':' + sp[0], p, pos: sp[0], sp, text, d, kind, lh, cue: CUE.test(near) ? 1 : 0 });
    }
  }
  return out;
}
function pick(cs, max) {
  if (cs.length <= max) return cs;
  // the likeliest definitions first, but keep every kind of source and every decade in
  const by = new Map(); cs.forEach(c => { const k = c.kind + ':' + (c.d ? Math.floor(c.d.from / 5) : 'x'); if (!by.has(k)) by.set(k, []); by.get(k).push(c); });
  for (const xs of by.values()) xs.sort((a, b) => b.cue - a.cue);
  const out = []; let round = 0;
  while (out.length < max) { let added = 0; for (const xs of by.values()) if (xs[round] && out.length < max) { out.push(xs[round]); added++; } if (!added) break; round++; }
  return out;
}
const dateLabel = d => !d ? 'undated' : d.from === d.to ? String(d.from) : 'ca. ' + d.from + '–' + String(d.to).slice(d.from.toString().slice(0, 2) === d.to.toString().slice(0, 2) ? 2 : 0);
const mid = d => d ? (d.from + d.to) / 2 : null;

async function trace(q) {
  TL.q = q; const st = TL.state = { q, phase: 'finding', done: 0, total: 0, items: [], defs: [], dev: '', err: '' };
  draw();
  // the concept's other names: its forms in the term index, and the German and Latin ways Kant writes of it
  // (the finder's search by meaning: only the term itself and its synonyms, not the words that go with it)
  const forms = [q];
  const lowq = q.toLowerCase().replace(/"/g, '');
  for (const E of (window.KANT_TERMS || [])) {
    const names = [E.de, E.en].concat(E.la || [], E.de_alt || []).filter(Boolean).map(x => String(x).toLowerCase());
    if (names.includes(lowq)) [E.de].concat(E.la || []).forEach(f => f && forms.push(f));
  }
  try {
    const m = await fetch('/api/meaning', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q }) }).then(r => r.json());
    (m.terms || []).slice(0, 10).map(t => t.q.trim()).filter(x => /^"[^"]+"$/.test(x) || !/\s/.test(x)).slice(0, 6).forEach(x => forms.push(x));
  } catch (e) {}
  st.forms = [...new Set(forms.map(f => /\s/.test(f) && !/^".*"$/.test(f) ? '"' + f + '"' : f))];
  const cs = [];
  const onPage = new Map();   // one passage per stretch of a page, whichever name found it
  for (const f of st.forms) for (const c of candidates(f)) {
    const xs = onPage.get(c.p.i) || []; if (xs.some(x => Math.abs(x - c.pos) < 700)) continue;
    xs.push(c.pos); onPage.set(c.p.i, xs); c.form = f; cs.push(c);
  }
  st.found = cs.length;
  const take = pick(cs, 240); st.total = take.length; st.phase = 'reading'; draw();
  const batches = []; for (let k = 0; k < take.length; k += 20) batches.push(take.slice(k, k + 20));
  const one = async b => {
    const r = await fetch('/api/defs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ concept: q, items: b.map(c => ({ id: c.id, cite: ref(c.p) + ' · ' + (WORKS[c.p.w] ? WORKS[c.p.w].short : '') + (c.lh ? ' · letter to ' + c.lh.who : ''), date: c.d ? dateLabel(c.d) + ' (' + c.d.basis + ')' : 'undated', text: c.text })) }) }).then(r => r.json());
    if (r.error) throw new Error(r.error);
    for (const c of b) { const x = r.out[c.id]; if (x) { c.k = x.k; c.q = x.q; } }
    st.done += b.length; if (TL.state === st) draw();
  };
  try {
    const queue = batches.slice(); const workers = [0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); });
    await Promise.all(workers);
  } catch (e) { st.err = String(e.message || e); }
  st.items = take; st.defs = take.filter(c => c.k === 'D' || c.k === 'C').sort((a, b) => (mid(a.d) || 9999) - (mid(b.d) || 9999) || a.p.i - b.p.i);
  st.phase = 'done'; draw();
  try { LS.set('tl.last', q); } catch (e) {}
}

/* ── drawing ── */
let filt = { kinds: new Set(Object.keys(KINDS)), D: true, C: true };
function svgTimeline(defs) {
  const W = 1100, H = 150, x0 = 40, x1 = W - 20, y0 = 1745, y1 = 1805, X = y => x0 + (y - y0) / (y1 - y0) * (x1 - x0);
  let h = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="tlsvg" role="img" aria-label="The definitions by year">';
  for (let y = 1750; y <= 1800; y += 10) h += '<line x1="' + X(y) + '" x2="' + X(y) + '" y1="18" y2="' + (H - 22) + '" stroke="rgba(0,0,0,.08)"/><text x="' + X(y) + '" y="' + (H - 6) + '" font-size="12" text-anchor="middle" fill="#777">' + y + '</text>';
  [[1770, 'Dissertation'], [1781, 'KrV A'], [1787, 'KrV B']].forEach(([y, l]) => h += '<line x1="' + X(y) + '" x2="' + X(y) + '" y1="14" y2="' + (H - 22) + '" stroke="rgba(120,60,20,.35)" stroke-dasharray="3 3"/><text x="' + (X(y) + 3) + '" y="12" font-size="10" fill="#8a5a2a">' + l + '</text>');
  const stack = new Map();
  defs.forEach((c, k) => {
    if (!c.d) return; const m = Math.round(mid(c.d)); const lvl = stack.get(m) || 0; stack.set(m, lvl + 1);
    const y = H - 32 - lvl * 9; if (y < 20) return; const col = KINDS[c.kind][1];
    if (c.d.to > c.d.from) h += '<line x1="' + X(c.d.from) + '" x2="' + X(c.d.to + 1) + '" y1="' + y + '" y2="' + y + '" stroke="' + col + '" stroke-opacity=".35" stroke-width="3"/>';
    h += '<circle cx="' + X(mid(c.d) + .5) + '" cy="' + y + '" r="' + (c.k === 'D' ? 4.2 : 3) + '" fill="' + (c.k === 'D' ? col : '#fff') + '" stroke="' + col + '" stroke-width="1.6" data-tlgo="' + k + '" style="cursor:pointer"><title>' + esc(dateLabel(c.d) + ' · ' + ref(c.p) + ' · ' + (c.g || '')) + '</title></circle>';
  });
  return h + '</svg>';
}
function draw() {
  if (S.tab !== 'trends' || drawTrends.mode === 'freq') return;
  const box = document.getElementById('v-trends'); if (!box) return;
  const st = TL.state;
  let h = modeSwitch() + '<h2>How Kant defines a concept, over the years</h2><p class="muted small">Every passage where its words occur, in the published works, his notes (Reflexionen, dated by Adickes’ phases), the letters he wrote, the lecture transcripts and the drafts, read by Claude on this Mac to find where he defines or characterizes it; then laid out by date. A concept is read once and kept, so opening it again is instant.</p>' +
    '<form id="tlform" style="display:flex;gap:6px;margin:6px 0 10px"><input id="tlq" value="' + esc(st ? st.q : (LS.get('tl.last', '') || '')) + '" placeholder="a concept, in any language: nihil negativum · Realgrund · thing in itself · Apperception · synthetic judgment" style="flex:1;border:1px solid var(--line);border-radius:6px;padding:6px 9px;font-size:15px"><button class="btn pri">Trace it</button></form>';
  if (!st) { box.innerHTML = h + '<div class="chips" style="gap:6px">' + ['nihil negativum', 'Realgrund', 'negative Größe', 'thing in itself', 'transcendental', 'Apperception', 'analytic judgment', 'Schema', 'Achtung', 'Autonomie'].map(x => '<span class="chip" data-tlq="' + esc(x) + '"><b>' + esc(x) + '</b></span>').join('') + '</div>'; return; }
  if (!SERVED) { box.innerHTML = h + '<div class="empty">Tracing a concept asks Claude: Live translation and the features that ask Claude are available only in the local app, not in this read-only online copy.</div>'; return; }
  if (st.phase !== 'done') {
    const pct = st.total ? Math.round(st.done / st.total * 100) : 0;
    box.innerHTML = h + '<div class="tlprog"><div class="small">' + (st.phase === 'finding' ? 'Finding every passage…' : st.phase === 'reading' ? 'Reading ' + st.total + ' passages' + (st.found > st.total ? ' (of ' + st.found + ' where the words occur; the likeliest definitions first, every decade and kind of text kept in)' : '') + '… ' + st.done + ' read' : 'Writing how the definition develops…') + '</div><div class="bar"><i style="width:' + (st.phase === 'developing' ? 100 : pct) + '%"></i></div><div class="tiny muted">The first time takes a few minutes; Claude reads in batches of 20, three at a time.</div></div>';
    return;
  }
  const defs = st.defs.filter(c => filt.kinds.has(c.kind) && filt[c.k]);
  const counts = Object.keys(KINDS).map(k => [k, st.defs.filter(c => c.kind === k).length]);
  h += '<div class="small" style="margin-bottom:6px"><b>' + esc(st.q) + '</b>: ' + st.defs.filter(c => c.k === 'D').length + ' definitions and ' + st.defs.filter(c => c.k === 'C').length + ' characterizations, found by reading ' + st.total + ' passages' + (st.found > st.total ? ' (of ' + st.found + ' where its words occur)' : '') + '.' + (st.forms ? '<div class="tiny muted">Searched as: ' + st.forms.map(esc).join(' · ') + '</div>' : '') + (st.err ? ' <span style="color:var(--warn)">Some batches failed: ' + esc(st.err) + '</span>' : '') + '</div>';
  h += '<div class="chips" style="gap:5px;margin-bottom:4px">' + counts.map(([k, n]) => '<span class="chip ' + (filt.kinds.has(k) ? 'on' : 'off') + '" data-tlkind="' + k + '"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + KINDS[k][1] + ';margin-right:4px"></span>' + KINDS[k][0] + ' ' + n + '</span>').join('') +
    ' <span class="chip ' + (filt.D ? 'on' : 'off') + '" data-tlk="D">● definitions</span><span class="chip ' + (filt.C ? 'on' : 'off') + '" data-tlk="C">○ characterizations</span>' +
    ' <span class="lnk small" data-tlexp="1" style="margin-left:8px">download (Markdown)</span> · <span class="lnk small" data-tlsave="1">save all to Research</span> · <span class="lnk small" data-tlredo="1">read again</span></div>';
  h += svgTimeline(defs);
  let dec = null;
  h += defs.map((c, k) => {
    const d = c.d ? Math.floor(mid(c.d) / 10) * 10 : null; let head = '';
    if (d !== dec) { dec = d; head = '<div class="tldec">' + (d ? d + 's' : 'undated') + '</div>'; }
    const mk = c.q ? esc(c.q) : esc(c.text.slice(0, 300));
    return head + '<div class="tlrow" id="tl' + k + '" data-tlopen="' + k + '"><div class="tld"><b>' + dateLabel(c.d) + '</b><div class="tiny muted">' + esc(c.d ? c.d.basis : '') + '</div></div><div class="tlb">' +
      '<div class="small"><span class="tlkind" style="border-color:' + KINDS[c.kind][1] + ';color:' + KINDS[c.kind][1] + '">' + KINDS[c.kind][0] + '</span> <b>' + esc(ref(c.p)) + '</b> <span class="muted">' + esc(WORKS[c.p.w] ? WORKS[c.p.w].short : '') + (c.lh ? ' · to ' + esc(c.lh.who) : '') + '</span> · ' + (c.k === 'D' ? '● definition' : '○ characterization') + '</div>' +
      '<div class="tlq">„' + mk + '“</div></div></div>';
  }).join('');
  if (!defs.length) h += '<div class="empty">No definition found' + (st.defs.length ? ' with these filters' : ': try another form of the word, or its Latin or German') + '.</div>';
  box.innerHTML = h;
}
function modeSwitch() {
  return '<div class="chips" style="margin-bottom:8px"><span class="chip ' + (drawTrends.mode !== 'freq' ? 'on' : '') + '" data-tlmode="tl">Concept timeline</span><span class="chip ' + (drawTrends.mode === 'freq' ? 'on' : '') + '" data-tlmode="freq">How often, work by work</span></div>';
}
const _trends = window.drawTrends;
window.drawTrends = function () {
  if (drawTrends.mode === 'freq') { _trends(); const v = document.getElementById('v-trends'); if (v) v.insertAdjacentHTML('afterbegin', modeSwitch()); return; }
  draw();
};
function markdown(st) {
  let s = '# ' + st.q + ': Kant’s definitions over time\n\n' + '## The passages\n\n';
  st.defs.forEach(c => { s += '- **' + dateLabel(c.d) + '** (' + (c.d ? c.d.basis : '') + ') — ' + ref(c.p) + ', ' + (WORKS[c.p.w] ? WORKS[c.p.w].short : '') + ' — ' + (c.k === 'D' ? 'definition' : 'characterization') + '\n  > „' + (c.q || c.text.slice(0, 300)) + '“\n\n'; });
  return s;
}
document.addEventListener('click', e => {
  const t = e.target, d = k => { const el = t.closest('[data-' + k + ']'); return el ? el.getAttribute('data-' + k) : null; };
  let v; const st = TL.state;
  if ((v = d('tlmode')) != null) { drawTrends.mode = v; drawTrends(); return; }
  if ((v = d('tlq')) != null && !t.closest('form')) { trace(v); return; }
  if ((v = d('tlkind')) != null) { filt.kinds.has(v) ? filt.kinds.delete(v) : filt.kinds.add(v); draw(); return; }
  if ((v = d('tlk')) != null) { filt[v] = !filt[v]; draw(); return; }
  if ((v = d('tlgo')) != null) { const el = document.getElementById('tl' + v); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } return; }
  if ((v = d('tlref')) != null && st) { const c = st.defs.find(c => ref(c.p) === v); if (c) openPage(c.p, [[c.sp[0], c.sp[1]]]); return; }
  if ((v = d('tlopen')) != null && st) { const defs = st.defs.filter(c => filt.kinds.has(c.kind) && filt[c.k]); const c = defs[+v]; if (c) openPage(c.p, [[c.sp[0], c.sp[1]]]); return; }
  if (d('tlexp') && st) { download(st.q.replace(/[^\w\- ]+/g, '') + ' - timeline.md', markdown(st), 'text/markdown'); return; }
  if (d('tlsave') && st) { st.defs.forEach(c => addNote(c.p, c.q || c.text.slice(0, 300), { note: dateLabel(c.d) + ' [timeline: ' + st.q + ']', tags: ['timeline: ' + st.q] })); toast(st.defs.length + ' passages saved to Research, tagged “timeline: ' + st.q + '”'); return; }
  if (d('tlredo') && st) { trace(st.q); return; }
}, false);
window.KTL = { candidates, trace, state: () => TL.state, dateAt };
// a link can open a timeline: #tab=trends&tl=nihil%20negativum
const _st = window.start;
const TLQ = new URLSearchParams(location.hash.slice(1)).get('tl');   // read before the finder rewrites the address
window.start = function () { _st(); const q = TLQ; if (q) { drawTrends.mode = 'tl'; showTab('trends'); trace(q); } };
document.addEventListener('submit', e => { if (e.target && e.target.id === 'tlform') { e.preventDefault(); const q = document.getElementById('tlq').value.trim(); if (q) trace(q); } });
document.head.insertAdjacentHTML('beforeend', '<style>' +
  '.tlsvg{width:100%;height:auto;margin:6px 0 10px;border:1px solid var(--line);border-radius:8px;background:rgba(255,255,255,.4)}' +
  '.tlprog{margin:20px 0;max-width:620px} .tlprog .bar{height:8px;background:rgba(0,0,0,.07);border-radius:9px;margin:8px 0;overflow:hidden} .tlprog .bar i{display:block;height:100%;background:var(--acc,#8b5e3c);transition:width .3s}' +
  '.tldev{margin:8px 0 14px;padding:10px 14px;border-left:3px solid var(--acc,#8b5e3c);background:rgba(139,94,60,.06);border-radius:4px;line-height:1.55;font-size:14px}' +
  '.tlref{color:var(--acc);cursor:pointer;text-decoration:underline dotted}' +
  '.tldec{margin:16px 0 4px;font-size:12px;letter-spacing:.12em;color:var(--mut,#777);border-bottom:1px solid var(--line)}' +
  '.tlrow{display:flex;gap:14px;padding:8px 6px;border-radius:6px;cursor:pointer} .tlrow:hover{background:rgba(0,0,0,.03)} .tlrow.flash{background:rgba(201,162,39,.25)}' +
  '.tld{width:150px;flex:none} .tlb{flex:1;min-width:0} .tlq{font-family:var(--serif,Georgia,serif);margin:3px 0;line-height:1.45} .tlg{color:#2f4b2f}' +
  '.tlkind{font-size:11px;border:1px solid;border-radius:999px;padding:0 6px}' +
  '</style>');
})();

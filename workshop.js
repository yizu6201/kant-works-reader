/* ═══════════════════════════════════════════════════════════════════════════
   APPARATUS (the tab was the Workshop) — aids that find, place and keep; nothing here reads, judges or interprets.
     · System: Kant’s own statements of his system, and the structure of each major work, page by page;
               the reader shows where in the work a page is.
     · Arguments: your reconstruction of an argument, step by step, each step tied to its passages or marked as
                  yours; export it. (No machine probing.)
     · Names: everyone Kant names, how often and where.
     · Literature: your secondary sources, tied to the passages they discuss (shown beside those pages).
   Removed 24 Nov. 2026, as doing the work for the reader: Test a claim (a machine verdict on the evidence), Close
   reading (a tutor's response), Debates (positions to adopt), Probe (machine criticism of your argument).
   Your saved claims, readings and debate notes stay in research/store.json, untouched.
   data/scholar.js (vol-src/build_scholar.py); saved in research/store.json with everything else. Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const K = window.KSCH; if (!K) return;
const WS = { sec: 'system', toc: 'KrV', arg: null, busy: false };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const st = () => { const D = window.KDESK ? KDESK.D : (WS.mem = WS.mem || {}); D.ws = D.ws || {}; ['args', 'lit', 'claims', 'reads', 'debs'].forEach(k => D.ws[k] = D.ws[k] || []); return D.ws; };
const save = () => { if (window.KDESK) KDESK.persist(); };
const html = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = s => html(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
const kantOnly = () => P.filter(p => !isPred(p));
const pg = (v, n) => pageOf(v, n);
const refLab = (v, n) => { const p = pg(v, n); return p ? ref(p) + (abOf(p) ? ' · ' + abOf(p) : '') : 'AA ' + v + ':' + n; };

/* ── finding words on a page, old spelling, OCR long s, line breaks ── */
function rxWord(w) {
  const M = { s: '[sſf]', f: '[fſs]', i: '[iyj]', y: '[iy]', j: '[ij]', k: '[kc]', c: '[ck]', 'ä': '(?:ä|ae|a)', 'ö': '(?:ö|oe|o)', 'ü': '(?:ü|ue|u)', 'ß': '(?:ß|ss|s)' };
  return [...w].map(ch => M[ch.toLowerCase()] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?:-\\s*\\n[\\s\\d]*)?');
}
function locate(text, words) {
  const ws = String(words || '').split(/[^\p{L}]+/u).filter(Boolean).slice(0, 8);
  if (!ws.length || !text) return null;
  const tryWs = L => { try { const m = new RegExp(L.map(rxWord).join('[^\\p{L}]{1,40}?(?:\\p{L}+[^\\p{L}]{1,20}?){0,2}'), 'iu').exec(text); return m ? [m.index, m.index + m[0].length] : null; } catch (e) { return null; } };
  // the whole phrase; else three words of it in a row; else its longest word by its stem (OCR misreads a letter here and there)
  let r = tryWs(ws); if (r) return r;
  for (let k = 0; k + 3 <= ws.length && ws.length > 3; k++) if ((r = tryWs(ws.slice(k, k + 3)))) return r;
  const long = ws.slice().sort((a, b) => b.length - a.length)[0];
  return long.length >= 6 ? tryWs([long.slice(0, Math.max(5, long.length - 3))]) : null;
}
function openAt(v, n, words) {
  const p = pg(v, n); if (!p) { toast('That page is not in the finder'); return; }
  let sp = words ? locate(textOf(p), words) : null;
  if (!sp && words) { const q = pg(v, n + 1); if (q && locate(textOf(q), words)) { openPage(q, [locate(textOf(q), words)]); return; } }
  openPage(p, sp ? [sp] : []);
}
function excerpt(p, words, n) {
  n = n || 700; const t = deOf(p), sp = locate(t, words);
  const a = sp ? Math.max(0, t.lastIndexOf('\n', Math.max(0, sp[0] - 60)) ) : 0;
  let s = t.slice(a, a + n);
  s = s.replace(/-\n\s*/g, '').replace(/\n\s*\d{1,2}\s*\n/g, '\n').replace(/\s+/g, ' ').trim();
  if (sp) { const r = locate(s, words); if (r) return html(s.slice(0, r[0])) + '<mark>' + html(s.slice(r[0], r[1])) + '</mark>' + html(s.slice(r[1])) + ' …'; }
  return html(s) + ' …';
}
const refItem = (r, small) => '<div class="wsref" data-wsopen="' + r[1] + ':' + r[2] + '" data-words="' + html(r[5] || '') + '"><b>' + html(r[0]) + '</b> <span class="muted tiny">' + html(refLab(r[1], r[2])) + (r[4] === 'moved' ? ' · placed by its words' : '') + '</span>' + (r[3] ? '<div class="small">' + html(r[3]) + '</div>' : '') + (small ? '' : '<details class="wsx"><summary class="tiny muted">the text</summary><div class="wsq"></div></details>') + '</div>';

/* ═══ the tab ═══ */
{
  const after = document.querySelector('#tabs [data-tab="compare"]');
  if (after) after.insertAdjacentHTML('afterend', '<button data-tab="workshop" title="The structure of each work, everyone Kant names, your literature by passage, your reconstructions of arguments">Apparatus</button>');
  const mid = document.getElementById('mid'); if (mid) mid.insertAdjacentHTML('beforeend', '<div class="view" id="v-workshop"></div>');
}
const SECS = [['system', 'Kant’s system', 'his own statements, and the structure of each work'], ['args', 'Arguments', 'your reconstructions, tied to the text'],
  ['names', 'Names', 'everyone Kant names'], ['lit', 'Literature', 'your secondary sources, by passage'], ['quotes', 'Check quotations', 'your draft’s quotations, found in the text'], ['method', 'What this is', 'and what it will not do for you']];
function draw() {
  const v = document.getElementById('v-workshop'); if (!v) return;
  v.innerHTML = '<div class="wsgrid"><nav class="wsnav">' + SECS.map(([k, l, d]) => '<div class="wsn' + (WS.sec === k ? ' on' : '') + '" data-wssec="' + k + '"><b>' + l + '</b><div class="tiny muted">' + d + '</div></div>').join('') +
    '</nav><div class="wsmain" id="wsmain">' + (({ system: drawSystem, args: drawArgs, names: drawNames, lit: drawLit, quotes: () => window.KQUOTE ? KQUOTE.draw() : '', method: drawMethod })[WS.sec] || drawSystem)() + '</div></div>';
  if (WS.sec === 'names') countNames();
}
const _show = window.showTab;
window.showTab = function (t) { _show(t); if (t === 'workshop') draw(); };
const _toHash = window.toHash;
window.toHash = function () {
  _toHash();
  if (S.tab !== 'workshop') return;
  const h = new URLSearchParams(location.hash.slice(1)); h.set('ws', WS.sec);
  if (WS.sec === 'system' && WS.toc) h.set('toc', WS.toc);
  history.replaceState(null, '', '#' + h.toString().replace(/%3A/g, ':').replace(/%2C/g, ','));
};
const WQ = new URLSearchParams(location.hash.slice(1));
if (WQ.get('ws')) WS.sec = WQ.get('ws'); if (WQ.get('toc') && K.toc[WQ.get('toc')]) WS.toc = WQ.get('toc');
function go(sec) { WS.sec = sec; if (S.tab !== 'workshop') showTab('workshop'); else draw(); toHash(); const m = document.getElementById('wsmain'); if (m) m.scrollTop = 0; }

/* ═══ 1. Kant's system and the structure of the works ═══ */
function drawSystem() {
  const T = K.toc[WS.toc] || K.toc.KrV, cur = curPage();
  const here = cur ? tocAt(cur) : null;
  let h = '<h2>Kant’s system, in his own words</h2><p class="small muted">The places where Kant says how philosophy, metaphysics and the faculties divide, and how the Critiques fit together. Each is his text: open it and read it in context. A map to the texts, not a summary of them.</p>';
  h += '<div class="wssys">' + K.system.map(n => '<div class="wscard"><div class="wsct">' + html(n.label) + '</div><div class="small muted" style="margin-bottom:6px">' + html(n.en) + '</div>' + n.refs.map(r => refItem(r)).join('') + '</div>').join('') + '</div>';
  h += '<h2 style="margin-top:22px">The structure of the works</h2><div class="chips" style="margin:6px 0 10px">' + Object.entries(K.toc).map(([k, x]) => '<span class="chip' + (k === WS.toc ? ' on' : '') + '" data-wstoc="' + k + '">' + html(k) + '</span>').join('') + '</div>';
  h += '<div class="small"><b>' + html(T.title) + '</b> <span class="muted tiny">· click a heading to open it · the reader shows where you are in the work</span></div><div class="wstoc">' +
    T.items.map((it, k) => '<div class="wsti' + (here && here.T === T && here.k === k ? ' here' : '') + '" style="padding-left:' + (it[0] * 16 + 4) + 'px" data-wsopen="' + it[3] + ':' + it[4] + '" data-words="' + html(it[1].replace(/^[A-Z]:\s*/, '').replace(/^(§\s*[\d–]+\.?|[IVX]+\.|\d\.)\s*/, '').split(/[(.]/)[0].split(' ').slice(0, 4).join(' ')) + '"><span class="wstd">' + html(it[1]) + '</span> <span class="tiny muted">' + html(refLab(it[3], it[4])) + '</span><div class="tiny muted">' + html(it[2]) + '</div></div>').join('') + '</div>';
  return h;
}
/* where a page is in its work: the headings above it */
function tocAt(p) {
  if (isPred(p) || !WORKS[p.w]) return null;
  const ab = WORKS[p.w].abbr;
  for (const T of Object.values(K.toc)) {
    if (!(T.work === ab || (T.work === 'KrV B' && (ab === 'KrV A' || ab === 'KrV B')) || (T.work === 'MS RL' && ab === 'MS TL'))) continue;
    let k = -1; T.items.forEach((it, i) => { if (it[3] === p.v && it[4] <= p.pg) k = i; });
    if (k < 0) continue;
    const path = []; let lvl = T.items[k][0] + 1;
    for (let i = k; i >= 0; i--) if (T.items[i][0] < lvl) { path.unshift(T.items[i]); lvl = T.items[i][0]; if (!lvl) break; }
    return { T, k, path, key: Object.keys(K.toc).find(x => K.toc[x] === T) };
  }
  return null;
}

/* ═══ 3. Arguments ═══ */
const KIND = { kant: ['Kant says', 'a premise you find in the text: cite the passage'], mine: ['my premise', 'not stated by Kant: a premise you supply (say why he needs it)'], inf: ['inferred', 'follows from earlier steps: say which'], concl: ['conclusion', 'what the argument establishes'] };
function drawArgs() {
  const A = st().args;
  if (WS.arg && !A.find(a => a.id === WS.arg)) WS.arg = null;
  if (!WS.arg) return '<h2>Reconstruct an argument</h2><p class="small muted">Lay out an argument of Kant’s step by step — the Refutation of Idealism, the Second Analogy, the argument of Groundwork I. For each step say whether Kant states it (and where), whether it is a premise you supply, or whether it follows from earlier steps. The finder keeps the steps tied to the text; you can have the reconstruction probed for gaps, and export it.</p>' +
    '<button class="btn pri" data-wsact="argnew">New reconstruction</button>' + (A.length ? '<div style="margin-top:14px">' + A.map(a => '<div class="wsrow" data-wsarg="' + a.id + '"><b>' + html(a.title || 'Untitled') + '</b> <span class="tiny muted">' + a.steps.length + ' steps · ' + new Date(a.at).toISOString().slice(0, 10) + '</span></div>').join('') + '</div>' : '');
  const a = A.find(x => x.id === WS.arg);
  const warn = s => s.kind === 'kant' && !(s.ev || []).length ? '<span class="wswarn">no passage cited yet</span>' : s.kind === 'inf' && !s.from ? '<span class="wswarn">from which steps?</span>' : '';
  let h = '<div class="small"><span class="lnk" data-wsact="argback" style="cursor:pointer;color:var(--acc)">← all reconstructions</span></div>' +
    '<input data-wsargf="title" value="' + html(a.title) + '" placeholder="Title (e.g. The Refutation of Idealism, B 275–6)" style="width:100%;font:600 1.2rem var(--serif);border:0;border-bottom:1px solid var(--line);padding:4px 0;margin:6px 0;background:transparent">' +
    '<textarea data-wsargf="note" rows="2" placeholder="What the argument is meant to show, and where it is (optional)" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:5px">' + html(a.note || '') + '</textarea>';
  h += '<div class="wssteps">' + a.steps.map((s, k) => '<div class="wsstep wsk-' + s.kind + '"><div class="wsn1">(' + (k + 1) + ')</div><div style="flex:1">' +
    '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><select data-wsstep="' + k + '" data-f="kind">' + Object.entries(KIND).map(([x, l]) => '<option value="' + x + '"' + (s.kind === x ? ' selected' : '') + ' title="' + l[1] + '">' + l[0] + '</option>').join('') + '</select>' +
    (s.kind === 'inf' || s.kind === 'concl' ? '<span class="tiny">from steps <input data-wsstep="' + k + '" data-f="from" value="' + html(s.from || '') + '" placeholder="1, 2" style="width:60px"></span>' : '') + warn(s) +
    '<span style="margin-left:auto" class="tiny"><span class="lnk" data-wsstepup="' + k + '" style="cursor:pointer">↑</span> <span class="lnk" data-wsstepdel="' + k + '" style="cursor:pointer">✕</span></span></div>' +
    '<textarea data-wsstep="' + k + '" data-f="text" rows="2" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:5px;margin-top:4px;font-family:var(--serif)" placeholder="' + html(KIND[s.kind][1]) + '">' + html(s.text) + '</textarea>' +
    '<div class="tiny">' + (s.ev || []).map((e, j) => '<span class="chip on" title="' + html(e.quote || '') + '"><span data-wsopen="' + e.v + ':' + e.pg + '" data-words="' + html((e.quote || '').split(/\s+/).slice(0, 6).join(' ')) + '" style="cursor:pointer">' + html(e.ref) + '</span> <span data-wsevdel="' + k + ':' + j + '" style="cursor:pointer">×</span></span>').join(' ') +
    ' <span class="lnk" data-wsevadd="' + k + '" style="cursor:pointer;color:var(--acc)">+ passage</span></div></div></div>').join('') + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button class="btn" data-wsact="stepadd">+ step</button><button class="btn" data-wsact="argmd">Download as Markdown</button><button class="btn" data-wsact="argdoc">Download for Word</button>' +
    '<button class="btn" data-wsact="argdel" style="margin-left:auto">Delete</button></div>' +
    '<div id="wsevpick"></div>';
  return h;
}
function argText(a, withQuotes) {
  return '# ' + (a.title || 'Untitled') + '\n\n' + (a.note ? a.note + '\n\n' : '') + a.steps.map((s, k) => '(' + (k + 1) + ') ' + s.text + '  [' + KIND[s.kind][0] + (s.from ? ', from ' + s.from : '') + ']' +
    (s.ev || []).map(e => '\n    — ' + e.ref + (withQuotes && e.quote ? ': “' + e.quote + '”' : '')).join('')).join('\n') + '\n';
}
function evPicker(k) {
  const box = document.getElementById('wsevpick'); if (!box) return;
  const cur = window.KDESK && KDESK.cur ? KDESK.cur() : null;
  const notes = NB.filter(n => !cur || n.proj === cur.id).slice(0, 40);
  box.innerHTML = '<div class="wscard"><b>Add a passage to step ' + (k + 1) + '</b> <span class="tiny muted">· a reference (B 275, AA 4:421, KU § 59, R 4674), or one of your saved quotes' + (cur ? ' in ' + html(cur.name) : '') + '</span>' +
    '<div style="display:flex;gap:6px;margin:6px 0"><input id="wsevref" placeholder="B 275" style="flex:1;border:1px solid var(--line);border-radius:6px;padding:4px 8px"><button class="btn" data-wsevref="' + k + '">Add</button>' + (S.at ? '<button class="btn" data-wsevcur="' + k + '" title="The page open in the reader (with your selection, if any)">The page I’m reading</button>' : '') + '</div>' +
    (notes.length ? notes.map(n => '<div class="wsrow small" data-wsevnote="' + k + ':' + n.id + '"><b>' + html(n.short || n.cite) + '</b> ' + html((n.quote || '').slice(0, 160)) + '</div>').join('') : '<div class="tiny muted">No saved quotes' + (cur ? ' in this project' : '') + ' yet: select words in the reader and Save quote.</div>') + '</div>';
  const i = document.getElementById('wsevref'); if (i) i.focus();
}
function addEv(k, p, quote) {
  const a = st().args.find(x => x.id === WS.arg); if (!a || !p) return;
  a.steps[k].ev = a.steps[k].ev || []; a.steps[k].ev.push({ v: p.v, pg: p.pg, pdf: p.pdf, ref: citeShort(p), quote: (quote || '').replace(/\s+/g, ' ').trim().slice(0, 400) });
  a.at = Date.now(); save(); draw();
}

/* ═══ 6. Names ═══ */
const NAMES = { done: false, rows: {} };
function drawNames() {
  const rows = K.persons.map(x => Object.assign({}, x, NAMES.rows[x.key] || {}));
  if (NAMES.done) rows.sort((a, b) => (b.n || 0) - (a.n || 0));
  return '<h2>Everyone Kant names</h2><p class="small muted">The philosophers and scientists Kant names in his works, notes, letters and lectures (spelled as he spells them: Leibnitz, Cartesius, Wolf), how many pages name them, in how many works, and when. Click a name for every page; where the finder has the author’s own works, read them beside Kant.' + (NAMES.done ? '' : ' <span id="wsncount">Counting…</span>') + '</p>' +
    '<table class="t"><tr><th>Name</th><th>Who</th><th>Pages</th><th>Works</th><th>From–to</th><th></th></tr>' + rows.map(x => {
      const pr = x.pred && PRED.some(c => c.author === x.pred);
      return '<tr><td><b class="lnk" data-wsname="' + x.key + '" style="cursor:pointer">' + html(x.name) + '</b><div class="tiny muted">' + html(x.dates) + '</div></td><td class="small">' + html(x.who) + '</td><td>' + (x.n == null ? '…' : x.n) + '</td><td>' + (x.nw == null ? '' : x.nw) + '</td><td class="small">' + (x.y0 ? x.y0 + (x.y1 !== x.y0 ? '–' + x.y1 : '') : '') + '</td><td class="tiny">' + (pr ? '<span class="lnk" data-cmpall="' + html(x.pred) + '" data-wsauthor="' + html(x.pred) + '" style="cursor:pointer;color:var(--acc)">read ' + html(x.pred) + ' in the finder</span>' : '') + '</td></tr>';
    }).join('') + '</table>';
}
function countNames() {
  if (NAMES.done || NAMES.running) return; NAMES.running = true;
  const L = K.persons.slice(); let k = 0;
  const step = () => {
    const t0 = performance.now(), save0 = { ens: S.ens }; S.ens = false;
    while (k < L.length && performance.now() - t0 < 60) {
      const x = L[k++]; let hits = [];
      try { hits = run(compile(x.q), { all: true }).filter(h => !isPred(h.p) && h.p.w >= 0 && !(window.KEV && ['textbook', 'app'].includes(KEV.status(h.p, 0).k))); } catch (e) {}
      const ws = new Set(hits.map(h => h.p.w)), ys = hits.map(h => WORKS[h.p.w].year).filter(Boolean);
      NAMES.rows[x.key] = { n: hits.length, nw: ws.size, y0: ys.length ? Math.min(...ys) : 0, y1: ys.length ? Math.max(...ys) : 0 };
    }
    Object.assign(S, save0);
    if (k < L.length) { const e = document.getElementById('wsncount'); if (e) e.textContent = 'Counting… ' + k + ' of ' + L.length; setTimeout(step, 10); }
    else { NAMES.done = true; NAMES.running = false; if (S.tab === 'workshop' && WS.sec === 'names') draw(); }
  };
  setTimeout(step, 30);
}

/* ═══ 7. Literature ═══ */
function litRefs(L) {   // its Kant references → pages [{v, a, b, ref}]
  const out = [];
  for (const r of String(L.refs || '').split(/[;,]\s*(?=(?:AA|A|B|KU|KpV|Prol|R|Refl|Br|Logik|MS|GMS|\d)\b)/).map(s => s.trim()).filter(Boolean)) {
    const m = r.match(/^(.*?\d)\s*[–-]\s*(\d+)$/), lo = m ? m[1] : r;
    const f = window.KREF ? KREF.find(lo) : null, p = f && f.ts && f.ts[0] && f.ts[0].p;
    if (!p) continue;
    let b = p.pg;
    if (m) { const hi = lo.replace(/\d+$/, m[2]), g = KREF.find(hi), q = g && g.ts && g.ts[0] && g.ts[0].p; if (q && q.v === p.v) b = q.pg; }
    out.push({ v: p.v, a: p.pg, b, ref: r });
  }
  return out;
}
function litOn(p) { return st().lit.filter(L => litRefs(L).some(x => x.v === p.v && p.pg >= x.a && p.pg <= x.b)); }
const litCite = L => (L.author || '') + (L.year ? ' (' + L.year + ')' : '') + ', ' + (L.title ? (L.kind === 'article' || L.kind === 'chapter' ? '“' + L.title + '”' : '<i>' + html(L.title) + '</i>') : '') + (L.venue ? ', ' + html(L.venue) : '');
function drawLit() {
  const L = st().lit.slice().sort((a, b) => String(a.author).localeCompare(String(b.author)) || (a.year || 0) - (b.year || 0));
  const e = WS.litEdit ? st().lit.find(x => x.id === WS.litEdit) || {} : null;
  let h = '<h2>Your literature</h2><p class="small muted">The secondary works you read, each tied to the passages of Kant it discusses (B 129–169, AA 4:421, KU § 9 …). The reader shows “your literature on this page” beside those passages, so when you come back to a text you see who has written on it and what you noted. Export as BibTeX.</p>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"><button class="btn pri" data-wsact="litnew">Add a work</button><button class="btn" data-wsact="litbib">Paste BibTeX</button><button class="btn" data-wsact="litexp"' + (L.length ? '' : ' disabled') + '>Download BibTeX</button></div><div id="wslitform">' + (e ? litForm(e) : '') + '</div>';
  h += L.length ? L.map(x => { const rs = litRefs(x); return '<div class="wscard"><div><b>' + litCite(x) + '</b> <span class="tiny"><span class="lnk" data-wslitedit="' + x.id + '" style="cursor:pointer;color:var(--acc)">edit</span></span></div>' +
    '<div class="tiny">' + (rs.length ? rs.map(r => '<span class="chip" data-wsopen="' + r.v + ':' + r.a + '">' + html(r.ref) + '</span>').join(' ') : (x.refs ? '<span class="muted">references not recognized: ' + html(x.refs) + '</span>' : '<span class="muted">no Kant passages yet</span>')) + (x.tags ? ' <span class="muted">· ' + html(x.tags) + '</span>' : '') + '</div>' +
    (x.notes ? '<div class="small" style="margin-top:4px;white-space:pre-wrap">' + html(x.notes) + '</div>' : '') + '</div>'; }).join('') : '<div class="tiny muted">Nothing yet. The Debates name the main works on each question: “+ my literature” adds one here.</div>';
  return h;
}
function litForm(e) {
  const f = (k, l, ph, w) => '<label class="small" style="display:block;margin:4px 0">' + l + '<br><input data-wslitf="' + k + '" value="' + html(e[k] || '') + '" placeholder="' + html(ph || '') + '" style="width:' + (w || '100%') + ';border:1px solid var(--line);border-radius:6px;padding:4px 6px"></label>';
  return '<div class="wscard"><div style="display:grid;grid-template-columns:2fr 1fr;gap:8px">' + f('author', 'Author(s)', 'Henry E. Allison') + f('year', 'Year', '2004') + '</div>' + f('title', 'Title', 'Kant’s Transcendental Idealism') +
    '<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px"><label class="small">Kind<br><select data-wslitf="kind">' + ['book', 'article', 'chapter', 'other'].map(k => '<option' + (e.kind === k ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></label>' + f('venue', 'Journal / publisher / volume', 'Yale University Press') + '</div>' +
    f('refs', 'Kant passages it discusses (comma-separated)', 'B 129–169, A 95–130, AA 4:446–463') + f('tags', 'Tags', 'deduction, apperception') +
    '<label class="small">Notes<br><textarea data-wslitf="notes" rows="4" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:5px">' + html(e.notes || '') + '</textarea></label>' +
    '<div style="display:flex;gap:6px;margin-top:6px"><button class="btn pri" data-wsact="litsave">Save</button><button class="btn" data-wsact="litcancel">Cancel</button>' + (e.id ? '<button class="btn" data-wsact="litdel" style="margin-left:auto">Delete</button>' : '') + '</div></div>';
}
function bibKey(x) { return (String(x.author || 'anon').split(/[ ,]/).filter(Boolean).pop() || 'anon').toLowerCase().replace(/[^a-z]/g, '') + (x.year || ''); }
function bibOut() { return st().lit.map(x => '@' + (x.kind === 'article' ? 'article' : x.kind === 'chapter' ? 'incollection' : 'book') + '{' + bibKey(x) + ',\n  author = {' + (x.author || '') + '},\n  title = {' + (x.title || '') + '},\n  year = {' + (x.year || '') + '},\n' + (x.venue ? '  ' + (x.kind === 'article' ? 'journal' : x.kind === 'chapter' ? 'booktitle' : 'publisher') + ' = {' + x.venue + '},\n' : '') + (x.refs ? '  keywords = {Kant: ' + x.refs + '},\n' : '') + (x.notes ? '  annote = {' + x.notes.replace(/[{}]/g, '') + '},\n' : '') + '}').join('\n\n'); }
function bibIn(s) {
  let n = 0;
  for (const m of String(s).matchAll(/@(\w+)\s*\{\s*[^,]*,([\s\S]*?)\n\s*\}/g)) {
    const F = {}; for (const f of m[2].matchAll(/(\w+)\s*=\s*[{"]([\s\S]*?)[}"]\s*,?\s*(?=\n\s*\w+\s*=|\s*$)/g)) F[f[1].toLowerCase()] = f[2].replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    if (!F.title) continue;
    st().lit.push({ id: uid(), author: (F.author || '').replace(/\s+and\s+/g, '; '), year: F.year || '', title: F.title, kind: /article/i.test(m[1]) ? 'article' : /incollection|inbook/i.test(m[1]) ? 'chapter' : 'book', venue: F.journal || F.booktitle || F.publisher || '', refs: '', tags: F.keywords || '', notes: F.annote || F.abstract || '' }); n++;
  }
  save(); return n;
}

/* ═══ What this tab is ═══ */
function drawMethod() {
  return '<div class="help" style="max-width:760px"><h2>Apparatus: what is here, and what is not</h2>' +
    '<p>Aids that find, place and keep: the structure of each work, page by page; everyone Kant names; your secondary literature, tied to the passages it discusses; and your own reconstructions of arguments, each step tied to its passages. Nothing here reads, judges or interprets for you: there is no machine verdict on a claim, no tutor and no list of positions to adopt. The reading and the judging are yours.</p></div>';
}

/* ═══ clicks, typing ═══ */
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-wssec],[data-wstoc],[data-wsopen],[data-wsopenp],[data-wsact],[data-wsarg],[data-wsstepup],[data-wsstepdel],[data-wsevadd],[data-wsevdel],[data-wsevref],[data-wsevcur],[data-wsevnote],[data-wsread],[data-wsdeb],[data-wsname],[data-wslitadd],[data-wslitedit],[data-wsgo],[data-wscrumb]');
  if (!t) return;
  const d = t.dataset;
  if (d.wssec) return go(d.wssec);
  if (d.wstoc) { WS.toc = d.wstoc; draw(); toHash(); return; }
  if (d.wscrumb) { WS.sec = 'system'; WS.toc = d.wscrumb; showTab('workshop'); return; }
  if (d.wsgo) { const [sec, id] = d.wsgo.split(':'); if (sec === 'read') WS.read = id; go(sec); return; }
  if (d.wsopen && !e.target.closest('summary')) { const [v, n] = d.wsopen.split(':').map(Number); openAt(v, n, d.words); return; }
  if (d.wsopenp) { const p = P[+d.wsopenp]; const sp = d.words ? locate(textOf(p), d.words) : null; openPage(p, sp ? [sp] : []); return; }
  if (d.wsarg) { WS.arg = d.wsarg; draw(); return; }
  if (d.wsname) { const x = K.persons.find(y => y.key === d.wsname); S.vols = new Set(KVOLS); drawVols(); $('#q').value = x.q; S.q = x.q; showTab('search'); doSearch(); return; }
  if (d.wslitadd) { const w = JSON.parse(d.wslitadd); const D = st(); if (!D.lit.some(x => x.title === w[2] && x.author === w[0])) { const m = String(w[2]).match(/^“(.+?)”,?\s*(.*)$/); D.lit.push({ id: uid(), author: w[0], year: String(w[1]), title: m ? m[1] : w[2], kind: m ? 'article' : 'book', venue: m ? m[2] : '', refs: '', tags: WS.deb || '', notes: '' }); save(); toast('Added to your literature'); } else toast('Already in your literature'); return; }
  if (d.wslitedit) { WS.litEdit = d.wslitedit; draw(); return; }
  const a = st().args.find(x => x.id === WS.arg);
  if (d.wsstepup && a) { const k = +d.wsstepup; if (k > 0) { [a.steps[k - 1], a.steps[k]] = [a.steps[k], a.steps[k - 1]]; save(); draw(); } return; }
  if (d.wsstepdel && a) { if (confirm('Delete step ' + (+d.wsstepdel + 1) + '?')) { a.steps.splice(+d.wsstepdel, 1); save(); draw(); } return; }
  if (d.wsevadd) return evPicker(+d.wsevadd);
  if (d.wsevdel && a) { const [k, j] = d.wsevdel.split(':').map(Number); a.steps[k].ev.splice(j, 1); save(); draw(); return; }
  if (d.wsevref) { const q = (document.getElementById('wsevref') || {}).value || '', f = window.KREF ? KREF.find(q) : null, p = f && f.ts && f.ts[0] && f.ts[0].p; if (!p) { toast('Not a reference the finder knows: try B 275 or AA 4:421'); return; } addEv(+d.wsevref, p, f.ts[0].sp ? textOf(p).slice(f.ts[0].sp[0], f.ts[0].sp[0] + 200) : ''); return; }
  if (d.wsevcur) { const p = curPage(); if (p) addEv(+d.wsevcur, p, selInReader() || ''); return; }
  if (d.wsevnote) { const [k, id] = d.wsevnote.split(':'); const n = NB.find(x => x.id === id); const p = n && (n.pg != null ? pageOf(n.v, n.pg) : P.find(q => q.v === n.v && q.pdf === n.pdf)); if (p) addEv(+k, p, n.quote); return; }
  const act = d.wsact; if (!act) return;
  if (act === 'argnew') { const x = { id: uid(), title: '', note: '', at: Date.now(), steps: [{ kind: 'kant', text: '', ev: [] }, { kind: 'kant', text: '', ev: [] }, { kind: 'concl', text: '', from: '1, 2', ev: [] }] }; st().args.push(x); WS.arg = x.id; save(); draw(); return; }
  if (act === 'argback') { WS.arg = null; draw(); return; }
  if (act === 'stepadd' && a) { a.steps.push({ kind: 'inf', text: '', from: '', ev: [] }); save(); draw(); return; }
  if (act === 'argdel' && a) { if (confirm('Delete this reconstruction?')) { st().args.splice(st().args.indexOf(a), 1); WS.arg = null; save(); draw(); } return; }
  if (act === 'argmd' && a) return download((a.title || 'argument').replace(/[^\w]+/g, '-') + '.md', argText(a, true), 'text/markdown');
  if (act === 'argdoc' && a) return download((a.title || 'argument').replace(/[^\w]+/g, '-') + '.doc', '<html><head><meta charset="utf-8"></head><body style="font-family:Times New Roman;font-size:12pt"><h2>' + html(a.title) + '</h2>' + (a.note ? '<p><i>' + html(a.note) + '</i></p>' : '') + '<table style="border-collapse:collapse">' + a.steps.map((s, k) => '<tr><td style="vertical-align:top;padding:4px 10px 4px 0">(' + (k + 1) + ')</td><td style="padding:4px 0">' + html(s.text) + ' <span style="color:#666">[' + KIND[s.kind][0] + (s.from ? ', from ' + html(s.from) : '') + ']</span>' + (s.ev || []).map(e => '<br><span style="font-size:10pt">' + html(e.ref) + (e.quote ? ': “' + html(e.quote) + '”' : '') + '</span>').join('') + '</td></tr>').join('') + '</table></body></html>', 'application/msword');
  if (act === 'litnew') { WS.litEdit = 'new'; const D = st(); D._new = { id: '', kind: 'book' }; document.getElementById('wslitform').innerHTML = litForm(D._new); return; }
  if (act === 'litcancel') { WS.litEdit = null; draw(); return; }
  if (act === 'litsave') {
    const F = {}; document.querySelectorAll('[data-wslitf]').forEach(i => F[i.dataset.wslitf] = i.value.trim());
    if (!F.title) { toast('A title, at least'); return; }
    const D = st(); let x = D.lit.find(y => y.id === WS.litEdit); if (!x) { x = { id: uid() }; D.lit.push(x); } Object.assign(x, F); WS.litEdit = null; save(); draw(); return;
  }
  if (act === 'litdel') { const D = st(); const k = D.lit.findIndex(y => y.id === WS.litEdit); if (k >= 0 && confirm('Delete this work?')) { D.lit.splice(k, 1); WS.litEdit = null; save(); draw(); } return; }
  if (act === 'litbib') { const s = prompt('Paste BibTeX entries (from Zotero, PhilPapers, Google Scholar):'); if (s) { const n = bibIn(s); toast(n + ' added'); draw(); } return; }
  if (act === 'litexp') return download('kant-literature.bib', bibOut(), 'text/plain');
});
const excerptText = p => deOf(p).slice(0, 400);
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!d) return;
  const D = st();
  const a = D.args.find(x => x.id === WS.arg);
  if (d.wsargf && a) { a[d.wsargf] = t.value; a.at = Date.now(); save(); }
  if (d.wsstep != null && a && d.f && t.tagName !== 'SELECT') { a.steps[+d.wsstep][d.f] = t.value; a.at = Date.now(); save(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset; if (!d || d.wsstep == null || d.f !== 'kind') return;
  const a = st().args.find(x => x.id === WS.arg); if (a) { a.steps[+d.wsstep].kind = t.value; save(); draw(); }
});
document.addEventListener('toggle', e => {   // a reference's text, when it is opened
  const det = e.target; if (!det.classList || !det.classList.contains('wsx') || !det.open) return;
  const r = det.closest('[data-wsopen]'), q = det.querySelector('.wsq'); if (!r || !q || q.innerHTML) return;
  const [v, n] = r.dataset.wsopen.split(':').map(Number), p = pg(v, n); q.innerHTML = p ? excerpt(p, r.dataset.words, 900) : '';
}, true);

/* ═══ the grammar of a sentence ═══ */
async function parse(text, box) {
  if (!box) return;
  if (!SERVED) { box.innerHTML = '<div class="tiny muted">Live translation and the features that ask Claude are available only in the local app, not in this read-only online copy.</div>'; return; }
  box.innerHTML = '<div class="tiny muted">Taking the sentence apart…</div>';
  try {
    const r = await fetch('/api/parse', post({ text })).then(x => x.json());
    box.innerHTML = r.text ? '<div class="wsprobe"><div class="lab">THE GRAMMAR · by Claude: clauses and what each pronoun could grammatically refer to; which one is meant is for you to decide</div><div style="white-space:pre-wrap;font-size:.92rem">' + html(r.text).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/^(STRUCTURE|REFERENCES|WORD BY WORD|WORDS):/gm, '<b class="lab">$1</b>') + '</div></div>' : '<div class="tiny muted">' + html(r.error || 'No answer') + '</div>';
  } catch (e) { box.innerHTML = '<div class="tiny muted">Could not ask Claude.</div>'; }
}

/* ═══ in the reader: where the page is, core passage, your literature; selection tools ═══ */
const _open = window.openPage;
window.openPage = function (p, hl) {
  _open(p, hl);
  const rh = document.querySelector('#reader .rhead'); if (!rh || rh.querySelector('.wscrumbs')) return;
  let h = '';
  const at = tocAt(p);
  if (at) h += '<div class="wscrumbs tiny">' + at.path.map(it => '<span class="lnk" data-wsopen="' + it[3] + ':' + it[4] + '" title="' + html(it[2]) + '">' + html(it[1].replace(/^[A-Z]: /, '').replace(/^(?:[IVX]+|\d)\.\s+/, '').replace(/^(Erster|Zweiter|Dritter|Vierter|Fünfter|Sechster|Siebenter|Achter|Neunter|Erstes|Zweites|Drittes|Viertes) (Theil|Abschnitt|Abtheilung|Buch|Hauptstück|Stück|Moment)\.\s*/, '').split(/[.(]/)[0].slice(0, 46)) + '</span>').join(' › ') + ' <span class="lnk" data-wscrumb="' + at.key + '" title="The whole structure of the work" style="color:var(--acc)">⌗</span></div>';
  else h += '<div class="wscrumbs"></div>';
  const lit = litOn(p);
  if (lit.length) h += '<div class="tiny" style="margin-top:3px">📚 Your literature on this page: ' + lit.map(L => '<span class="lnk" data-wsgo="lit" title="' + html(L.notes || '') + '">' + html(L.author) + ' ' + html(L.year) + '</span>').join(' · ') + '</div>';
  rh.insertAdjacentHTML('beforeend', h);
};
{ const s = document.getElementById('seltool');
  if (s) s.insertAdjacentHTML('beforeend', (SERVED ? '<button data-wssel="parse" title="The grammar of the selected sentence: its clauses, what each pronoun could refer to, a word-by-word gloss (no reading of the philosophy)">Grammar</button>' : '')); }
document.addEventListener('mousedown', e => { const b = e.target.closest('[data-wssel]'); if (b) e.preventDefault(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-wssel]'); if (!b) return;
  const text = seltool.text || selInReader(); document.getElementById('seltool').style.display = 'none';
  const p = curPage(); if (!text || !p) return;
  if (b.dataset.wssel === 'parse') {
    let box = document.getElementById('wsrparse'); if (!box) { const r = document.getElementById('enbox') || document.getElementById('rbody'); r.insertAdjacentHTML('beforebegin', '<div id="wsrparse"></div>'); box = document.getElementById('wsrparse'); }
    parse(text, box); box.scrollIntoView({ block: 'nearest' }); return;
  }
});

/* help, welcome, ⌘K-free entry */
const _help = window.drawHelp;
window.drawHelp = function () { _help(); const h = document.getElementById('v-help'); if (h && !h.querySelector('#wshelp')) h.insertAdjacentHTML('beforeend', '<div id="wshelp">' + drawMethod() + '</div>'); };
const _welcome = window.welcome;
window.welcome = function () { return _welcome(); };

document.head.insertAdjacentHTML('beforeend', '<style>' +
  '#v-workshop .wsgrid{display:grid;grid-template-columns:200px 1fr;gap:16px;align-items:start}.wsnav{position:sticky;top:0}.wsn{padding:7px 9px;border-radius:8px;cursor:pointer;margin-bottom:3px;border:1px solid transparent}.wsn:hover{border-color:var(--line)}.wsn.on{background:var(--card);border-color:var(--line)}' +
  '.wsmain{min-width:0;max-width:980px}.wsmain h2{font:600 1.25rem var(--serif);margin:4px 0 6px}.wsmain h3{font:.72rem var(--cz);letter-spacing:.1em;text-transform:uppercase;color:var(--mute);margin:16px 0 6px}' +
  '.wscard{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin-bottom:9px}.wsct{font:600 1rem var(--serif);margin-bottom:2px}.wsrow{cursor:pointer}.wsrow:hover{border-color:var(--acc)}div.wsrow:not(.wscard){padding:6px 4px;border-bottom:1px solid var(--line)}' +
  '.wssys{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}.wsgridc{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:9px}' +
  '.wsref{padding:4px 6px;margin:2px -6px;border-radius:6px;cursor:pointer}.wsref:hover{background:rgba(0,0,0,.03)}.wsq{font-family:var(--serif);font-size:.95rem;margin:4px 0 6px;padding:6px 8px;border-left:3px solid var(--line)}' +
  '.wstoc{margin-top:6px;border-top:1px solid var(--line)}.wsti{padding:4px 4px;border-bottom:1px solid var(--line);cursor:pointer}.wsti:hover{background:var(--card)}.wsti.here{background:color-mix(in srgb,var(--acc) 10%,transparent)}.wstd{font-family:var(--serif)}' +
  '.wscols{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.wscol{min-width:0}.wsch{font:600 .8rem var(--cz);letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px}.wsev{border-left:3px solid;padding:5px 8px;margin-bottom:8px;background:var(--card);border-radius:0 8px 8px 0}.wsquote{font-family:var(--serif);font-size:.95rem;margin:4px 0}.wsquote.unv{opacity:.7;font-style:italic}' +
  '.wsstep{display:flex;gap:8px;padding:8px;border:1px solid var(--line);border-left:4px solid var(--line);border-radius:8px;margin-bottom:6px;background:var(--card)}.wsk-kant{border-left-color:#5b3a1e}.wsk-mine{border-left-color:#8b5a8b}.wsk-inf{border-left-color:#2f5d8a}.wsk-concl{border-left-color:#3d6b35}.wsn1{font:600 1rem var(--serif);min-width:30px}.wswarn{font-size:11px;color:#a0302a;border:1px solid #a0302a55;border-radius:999px;padding:0 6px}' +
  '.wsprobe{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:8px;padding:10px 12px;margin:10px 0;font-size:.95rem}.wsprobe .lab,.lab.wsl{font:.62rem var(--cz);letter-spacing:.1em;color:var(--mute);display:block;margin-bottom:4px}' +
  '.wspas{font-family:var(--serif);font-size:1.05rem;line-height:1.6;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;max-height:460px;overflow:auto;white-space:normal}.wscrumbs{margin-top:4px;color:var(--mute)}.wscrumbs .lnk{cursor:pointer}.wscrumbs .lnk:hover{color:var(--acc)}' +
  '@media (max-width:1100px){#v-workshop .wsgrid{grid-template-columns:1fr}.wsnav{position:static;display:flex;flex-wrap:wrap;gap:4px}.wscols{grid-template-columns:1fr}}' +
  '</style>');
window.KWS = { go, draw, tocAt, locate, WS };
})();

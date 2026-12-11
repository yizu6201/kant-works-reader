/* ═══════════════════════════════════════════════════════════════════════════
   DIAGRAMS — draw what you are learning while you read: the Critique open on the right, your diagram in the middle.
   You draw; nothing is drawn for you. Every box can be tied to the passage it comes from (the page you are reading,
   or the words you selected) and opens it again; the reader shows which of your diagrams use a page.
     · boxes, notes, quotations, frames; arrows (follows, is a kind of, both ways, plain line), each with a label
     · quick to build: Tab a box below it in a division, Enter a sibling, drag the small circle to connect
       (or let go on empty space for a new box), double-click to write; ⌘Z undo; arrows nudge; F fit
     · starting points that put no content in your mouth: empty structures (a division, Kant's table form of four
       titles with three moments each, a chain of steps, a contrast), the headings of a section of a work (Kant's
       own headings, with their pages), or one of your own reconstructions from Apparatus → Arguments
     · Practise: the words of a diagram you made are hidden and you write them from memory, then compare
       (retrieval practice: what you recall, you keep); each attempt is logged
     · export as SVG, PNG or an outline (Markdown, with the references)
   Saved with the rest of your research (research/store.json, `ws.dgs`). Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const KS = window.KSCH || { toc: {} };
const DG = { cur: null, sel: new Set(), selE: null, drag: null, hist: [], fut: [], wide: true, quiz: null, newer: null, last: { t: 0, id: '' }, editing: null };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const html = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = () => { const D = window.KDESK ? KDESK.D : (DG.mem = DG.mem || {}); D.ws = D.ws || {}; D.ws.dgs = D.ws.dgs || []; return D.ws.dgs; };
const list = () => store().filter(d => !d.del).sort((a, b) => (b.at || 0) - (a.at || 0));
const cur = () => store().find(d => d.id === DG.cur && !d.del) || null;
const save = () => { const d = cur(); if (d) d.at = Date.now(); if (window.KDESK) KDESK.persist(); };
const byId = id => { const d = cur(); return d && d.nodes.find(n => n.id === id); };

/* colours (fill, stroke): plain parchment, Kant's brown, blue, green, gold, red, violet */
const COL = { '': ['#fffdf8', '#a8957a'], brown: ['#f3e6d6', '#8b5e3c'], blue: ['#e3ecf5', '#2f5d8a'], green: ['#e5efe1', '#3d6b35'], gold: ['#f8efcf', '#b8860b'], red: ['#f6e1dc', '#a0302a'], violet: ['#efe4f0', '#7a4f7f'] };
const SHAPES = { round: 'Box', box: 'Square box', ellipse: 'Concept (oval)', note: 'Note', quote: 'Quotation', title: 'Title', frame: 'Frame (a group)', text: 'Plain text' };
const ESTY = { arrow: ['→', 'follows / leads to'], kind: ['▷', 'is a kind of (open arrow to the genus)'], both: ['↔', 'both ways'], dashed: ['⇢', 'dashed arrow: weaker, disputed, or a later step'], line: ['—', 'plain line'] };
const INK = '#4a3a28';
/* what an arrow says: relations, by kind. g says which end grounds the other, for tracing what rests on what:
   'b' the box it points to ("A depends on B": B grounds A), 'a' the box it starts from ("A makes B possible") */
const FAM = { dep: ['Grounds and conditions', '#2f5d8a'], orig: ['Origin, acts, unity', '#3d6b35'], logic: ['Argument', '#8b5e3c'], kind: ['Kinds, parts, application', '#7a4f7f'], opp: ['Opposition', '#a0302a'], same: ['Sameness', '#8a7550'], own: ['Your own', '#4a3a28'] };
const RELS = [
  ['dep', 'depends on', 'b'], ['dep', 'needs', 'b'], ['dep', 'only because', 'b'], ['dep', 'only if', 'b'], ['dep', 'is possible only through', 'b'], ['dep', 'presupposes', 'b'], ['dep', 'rests on', 'b'],
  ['dep', 'is a condition of', 'a'], ['dep', 'is necessary for', 'a'], ['dep', 'makes possible', 'a'], ['dep', 'grounds', 'a'],
  ['orig', 'arises out of', 'b'], ['orig', 'is produced by', 'b'], ['orig', 'is an act of', 'b'], ['orig', 'is derived from', 'b'], ['orig', 'produces', 'a'], ['orig', 'combines', ''], ['orig', 'unifies', ''], ['orig', 'accompanies', ''],
  ['logic', 'therefore', 'a'], ['logic', 'is a premise of', 'a'], ['logic', 'is shown by', 'b'], ['logic', 'explains', 'a'], ['logic', 'answers', ''], ['logic', 'is an example of', ''],
  ['kind', 'is a kind of', '', 'K'], ['kind', 'falls under', '', 'K'], ['kind', 'stands under', '', 'K'], ['kind', 'is part of', '', 'D'], ['kind', 'is contained in', '', 'D'], ['kind', 'is given in', ''], ['kind', 'is thought through', ''], ['kind', 'applies to', ''],
  ['opp', 'excludes', '', 'T'], ['opp', 'contrasts with', '', 'T'], ['opp', 'is not', '', 'T'], ['opp', 'limits', '', 'T'],
  ['same', 'is the same as', '', ''], ['same', 'in other words', '', ''],
];
const vocab = () => { const D = window.KDESK ? KDESK.D : (DG.mem = DG.mem || {}); D.ws = D.ws || {}; D.ws.dgvocab = D.ws.dgvocab || []; return D.ws.dgvocab; };
function relOf(r) {
  if (!r) return null;
  const x = RELS.find(y => y[1] === r); if (x) return { fam: x[0], label: x[1], g: x[2], head: x[3] != null ? x[3] : 'A', col: FAM[x[0]][1] };
  const o = vocab().find(y => y.label === r); return { fam: 'own', label: r, g: o ? o.g || '' : '', head: 'A', col: FAM.own[1] };
}
const LSG = (k, dflt) => { try { const v = localStorage.getItem('dg.' + k); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } };
const LSS = (k, v) => { try { localStorage.setItem('dg.' + k, JSON.stringify(v)); } catch (e) {} };
DG.arel = LSG('arel', 'ask');
const recent = () => LSG('recent', []);
function useRel(l) { if (!l) return; LSS('recent', [l].concat(recent().filter(x => x !== l)).slice(0, 6)); }
const shortTxt = n => '“' + html(((n && n.text) || 'box').replace(/\s+/g, ' ').slice(0, 38)) + (((n && n.text) || '').length > 38 ? '…' : '') + '”';

/* ── text in boxes ── */
const CTX = document.createElement('canvas').getContext('2d');
let FONT = '';
const font = () => FONT || (FONT = getComputedStyle(document.documentElement).getPropertyValue('--serif').trim() || 'Georgia, serif');
function wrap(text, width, size, italic) {
  CTX.font = (italic ? 'italic ' : '') + size + 'px ' + font();
  const out = [];
  for (const para of String(text || '').split('\n')) {
    const ws = para.split(/\s+/).filter(Boolean); let line = '';
    if (!ws.length) { out.push(''); continue; }
    for (let w of ws) {
      while (CTX.measureText(w).width > width && w.length > 4) {   // a long German compound: break it
        let k = w.length - 1; while (k > 2 && CTX.measureText(w.slice(0, k) + '-').width > width) k--;
        if (line) { out.push(line); line = ''; } out.push(w.slice(0, k) + '-'); w = w.slice(k);
      }
      const t = line ? line + ' ' + w : w;
      if (CTX.measureText(t).width > width && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
const G = new Map();   // node id → geometry of this drawing
function geo(n) {
  const size = n.shape === 'title' ? 21 : n.shape === 'frame' ? 15 : n.shape === 'quote' ? 14 : 15, lh = Math.round(size * 1.3);
  const it = n.shape === 'quote';
  const lines = n.text ? wrap(n.text, n.w - (n.shape === 'ellipse' ? 34 : 20), size, it) : [];
  const rh = n.ref ? 17 : 0;
  let h = Math.max(n.shape === 'text' || n.shape === 'title' ? 28 : 42, Math.max(1, lines.length) * lh + 18 + rh);
  if (n.shape === 'ellipse') h += 14;
  if (n.shape === 'frame') h = Math.max(n.h || 220, lines.length * lh + 40);
  return { lines, size, lh, h, rh, it };
}
function clip(n, g, tx, ty) {
  const cx = n.x + n.w / 2, cy = n.y + g.h / 2, dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return [cx, cy];
  if (n.shape === 'ellipse') { const a = n.w / 2 + 2, b = g.h / 2 + 2, t = 1 / Math.sqrt(dx * dx / (a * a) + dy * dy / (b * b)); return [cx + dx * t, cy + dy * t]; }
  const t = Math.min((n.w / 2 + 3) / Math.abs(dx || 1e-9), (g.h / 2 + 3) / Math.abs(dy || 1e-9));
  return [cx + dx * t, cy + dy * t];
}

/* ── drawing ── */
const mkid = c => c.replace('#', '');
const DEFS = (() => {
  let s = '<defs>';
  for (const c of new Set([INK, '#5c3d1e', ...Object.values(FAM).map(f => f[1])])) {
    const k = mkid(c);
    s += '<marker id="dgA' + k + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="' + c + '"/></marker>' +
      '<marker id="dgK' + k + '" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto"><path d="M1,1 L11,6 L1,11 z" fill="#fffdf8" stroke="' + c + '" stroke-width="1.3"/></marker>' +
      '<marker id="dgD' + k + '" viewBox="0 0 14 10" refX="13" refY="5" markerWidth="13" markerHeight="9" orient="auto"><path d="M1,5 L7,1 L13,5 L7,9 z" fill="' + c + '"/></marker>' +
      '<marker id="dgT' + k + '" viewBox="0 0 6 14" refX="5" refY="7" markerWidth="6" markerHeight="14" orient="auto"><path d="M5,0 V14" stroke="' + c + '" stroke-width="2.4"/></marker>';
  }
  return s + '</defs>';
})();
function dimmed(k, x) {
  if (DG.trace) return k === 'e' ? !DG.trace.edges.has(x.id) : !DG.trace.nodes.has(x.id);
  if (DG.hl) return k === 'e' ? (x.rel || '') !== DG.hl : false;
  return false;
}
function nodeSvg(n, g, ex, sel, q) {
  const [fill, stroke] = COL[n.color || (n.shape === 'note' ? 'gold' : n.shape === 'quote' ? 'brown' : '')] || COL[''];
  const w = n.w, h = g.h, sw = sel ? 2.6 : n.shape === 'title' ? 0 : 1.3, st = sel ? '#5c3d1e' : stroke;
  let s = '<g class="dgn" data-n="' + n.id + '" transform="translate(' + n.x + ',' + n.y + ')"' + (!ex && dimmed('n', n) ? ' opacity=".2"' : '') + '>';
  if (n.shape === 'ellipse') s += '<ellipse cx="' + w / 2 + '" cy="' + h / 2 + '" rx="' + w / 2 + '" ry="' + h / 2 + '" fill="' + fill + '" stroke="' + st + '" stroke-width="' + sw + '"/>';
  else if (n.shape === 'note') s += '<path d="M0,0 H' + (w - 14) + ' L' + w + ',14 V' + h + ' H0 Z" fill="' + fill + '" stroke="' + st + '" stroke-width="' + sw + '"/><path d="M' + (w - 14) + ',0 V14 H' + w + '" fill="none" stroke="' + st + '" stroke-width="1"/>';
  else if (n.shape === 'frame') s += '<rect width="' + w + '" height="' + h + '" rx="12" fill="' + fill + '" fill-opacity=".45" stroke="' + st + '" stroke-width="' + (sel ? 2.4 : 1.4) + '" stroke-dasharray="7 5"/>';
  else if (n.shape === 'text' || n.shape === 'title') { if (sel) s += '<rect width="' + w + '" height="' + h + '" rx="4" fill="none" stroke="#5c3d1e" stroke-width="1.5" stroke-dasharray="3 3"/>'; }
  else if (n.shape === 'quote') s += '<rect width="' + w + '" height="' + h + '" rx="3" fill="' + fill + '" stroke="' + st + '" stroke-width="' + sw + '"/><rect width="4" height="' + h + '" fill="' + stroke + '"/>';
  else s += '<rect width="' + w + '" height="' + h + '" rx="' + (n.shape === 'box' ? 2 : 10) + '" fill="' + fill + '" stroke="' + st + '" stroke-width="' + sw + '"/>';
  if (n.badge) { CTX.font = '600 12px ' + font(); const bw = Math.max(22, CTX.measureText(n.badge).width + 14);
    s += '<rect x="-9" y="-11" width="' + bw + '" height="20" rx="10" fill="#5c3d1e"/><text x="' + (-9 + bw / 2) + '" y="3.5" text-anchor="middle" font-size="12" font-weight="600" fill="#fff" font-family="' + html(font()) + '">' + html(n.badge) + '</text>'; }
  // the words, or in practice what you wrote
  let lines = g.lines, color = INK, italic = g.it, extra = '';
  if (q && q.hide.has(n.id)) {
    const a = q.ans[n.id] || '';
    if (!q.checked) { lines = a ? wrap(a, w - 20, g.size) : ['?']; color = a ? '#2f5d8a' : '#b5a690'; italic = !a; }
    else {
      const sc = q.score[n.id] || 0, c = sc >= .7 ? '#3d6b35' : sc >= .35 ? '#b8860b' : '#a0302a';
      extra = '<rect x="-4" y="-4" width="' + (w + 8) + '" height="' + (h + 8) + '" rx="12" fill="none" stroke="' + c + '" stroke-width="3"/>' +
        '<text x="' + w / 2 + '" y="' + (h + 16) + '" text-anchor="middle" font-size="12" fill="' + c + '" font-style="italic">' + html(a ? 'you: ' + a.slice(0, 60) + (a.length > 60 ? '…' : '') : 'left blank') + '</text>';
    }
  }
  const top = n.shape === 'frame' ? 10 : (h - g.rh - Math.max(1, lines.length) * g.lh) / 2;
  const anchor = n.shape === 'frame' || n.shape === 'quote' || n.shape === 'text' ? 'start' : 'middle', tx = anchor === 'start' ? (n.shape === 'quote' ? 14 : 10) : w / 2;
  if (!lines.length && !ex) s += '<text x="' + w / 2 + '" y="' + (h / 2 + 5) + '" text-anchor="middle" font-size="13" font-style="italic" fill="#b5a690" font-family="' + html(font()) + '">double-click to write</text>';
  s += '<text font-family="' + html(font()) + '" font-size="' + g.size + '" fill="' + color + '"' + (n.shape === 'title' || n.shape === 'frame' ? ' font-weight="600"' : '') + (italic ? ' font-style="italic"' : '') + ' text-anchor="' + anchor + '">' +
    lines.map((l, k) => '<tspan x="' + tx + '" y="' + (top + (k + 1) * g.lh - 4) + '">' + html(l) + '</tspan>').join('') + '</text>';
  if (n.ref) s += '<text class="dgref" data-ref="' + n.id + '" x="' + (anchor === 'start' ? tx : w / 2) + '" y="' + (h - 7) + '" text-anchor="' + anchor + '" font-size="11.5" fill="#8b5e3c" font-family="' + html(font()) + '" style="cursor:pointer;text-decoration:underline">' + html(n.ref.lab || '') + (ex ? '' : ' ↗') + '</text>';
  if (sel && !ex && DG.sel.size === 1) {
    s += '<circle data-h="' + n.id + '" cx="' + (w + 1) + '" cy="' + h / 2 + '" r="7" fill="#5c3d1e" stroke="#fff" stroke-width="2" style="cursor:crosshair"><title>Drag to connect, or let go on empty space for a new box</title></circle>' +
      '<rect data-rz="' + n.id + '" x="' + (w - 6) + '" y="' + (h - 6) + '" width="11" height="11" fill="#fff" stroke="#5c3d1e" stroke-width="1.5" style="cursor:nwse-resize"><title>Drag to resize</title></rect>';
  }
  return s + extra + '</g>';
}
function edgeGeo(d, e) {
  const a = byId(e.a), b = byId(e.b); if (!a || !b) return null;
  const ga = G.get(a.id) || geo(a), gb = G.get(b.id) || geo(b);
  const ca = [a.x + a.w / 2, a.y + ga.h / 2], cb = [b.x + b.w / 2, b.y + gb.h / 2];
  const dx = cb[0] - ca[0], dy = cb[1] - ca[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  let bend = e.bend;
  if (bend == null) {   // arrows between the same two boxes are spread apart
    const par = d.edges.filter(x => (x.a === e.a && x.b === e.b) || (x.a === e.b && x.b === e.a));
    bend = par.length > 1 ? (par.indexOf(e) - (par.length - 1) / 2) * 46 * (e.a < e.b ? 1 : -1) : 0;
  }
  const mx = (ca[0] + cb[0]) / 2, my = (ca[1] + cb[1]) / 2, cx = mx + nx * bend * 2, cy = my + ny * bend * 2;
  const [x1, y1] = bend ? clip(a, ga, cx, cy) : clip(a, ga, cb[0], cb[1]), [x2, y2] = bend ? clip(b, gb, cx, cy) : clip(b, gb, ca[0], ca[1]);
  const lx = bend ? (x1 + 2 * cx + x2) / 4 : (x1 + x2) / 2, ly = bend ? (y1 + 2 * cy + y2) / 4 : (y1 + y2) / 2;
  return { lx, ly, mx, my, nx, ny, bend, path: bend ? 'M' + x1 + ',' + y1 + ' Q' + cx + ',' + cy + ' ' + x2 + ',' + y2 : 'M' + x1 + ',' + y1 + ' L' + x2 + ',' + y2 };
}
function edgeSvg(d, e, ex) {
  const g = edgeGeo(d, e); if (!g) return '';
  const r = relOf(e.rel), q = ex ? null : DG.quiz, qa = !!(q && q.hideE && q.hideE.has(e.id));
  const sel = !ex && DG.selE === e.id, col = sel ? '#5c3d1e' : r ? r.col : INK;
  const st = e.style || 'arrow', head = st === 'line' ? '' : st === 'kind' ? 'K' : r ? r.head : 'A';
  const mk = head ? ' marker-end="url(#dg' + head + mkid(col) + ')"' : '', ms = st === 'both' && head ? ' marker-start="url(#dgA' + mkid(col) + ')"' : '';
  const dash = st === 'dashed' ? ' stroke-dasharray="6 4"' : '';
  let s = '<g class="dge" data-e="' + e.id + '"' + (!ex && dimmed('e', e) ? ' opacity=".14"' : '') + '>' + (ex ? '' : '<path d="' + g.path + '" fill="none" stroke="transparent" stroke-width="14"/>');
  if (r && r.fam === 'same') s += '<path d="' + g.path + '" fill="none" stroke="' + col + '" stroke-width="5.5"' + dash + '/><path d="' + g.path + '" fill="none" stroke="#fffdf8" stroke-width="2"/>';
  else s += '<path d="' + g.path + '" fill="none" stroke="' + col + '" stroke-width="' + (sel ? 2.6 : r ? 1.9 : 1.5) + '"' + dash + mk + ms + '/>';
  // what it says (in practice: your answer)
  let t1 = r ? r.label : '', t2 = e.label || '', c1 = col, c2 = col;
  if (qa) {
    const a = q.ansE[e.id] || '';
    if (!q.checked) { t1 = a || '?'; c1 = a ? '#2f5d8a' : '#b5a690'; t2 = ''; }
    else { const ok = a === e.rel, half = !ok && a && r && relOf(a).fam === r.fam; c1 = ok ? '#3d6b35' : half ? '#b8860b' : '#a0302a'; t2 = ok ? '' : 'you: ' + (a || '—'); c2 = c1; }
  }
  const tf = ' font-family="' + html(font()) + '" paint-order="stroke" stroke="#fffdf8" stroke-width="5" stroke-linejoin="round" text-anchor="middle"';
  if (t1) s += '<text x="' + g.lx + '" y="' + (g.ly + (t2 ? -1 : 4)) + '" font-size="13" font-style="italic" font-weight="600" fill="' + c1 + '"' + tf + '>' + html(t1) + '</text>';
  if (t2) s += '<text x="' + g.lx + '" y="' + (g.ly + (t1 ? 13 : 4)) + '" font-size="11.5" font-style="italic" fill="' + c2 + '"' + tf + '>' + html(t2) + '</text>';
  if (sel) s += '<circle data-bend="' + e.id + '" cx="' + g.lx + '" cy="' + (g.ly + (t1 || t2 ? (t2 ? 26 : 16) : 0)) + '" r="6" fill="#fff" stroke="#5c3d1e" stroke-width="1.8" style="cursor:grab"><title>Drag to bend the arrow</title></circle>';
  return s + '</g>';
}
function legendRels(d) { return [...new Set(d.edges.map(e => e.rel).filter(Boolean))]; }
function sceneSvg(d, ex) {
  G.clear(); d.nodes.forEach(n => G.set(n.id, geo(n)));
  const q = ex ? null : DG.quiz;
  const frames = d.nodes.filter(n => n.shape === 'frame'), rest = d.nodes.filter(n => n.shape !== 'frame');
  return frames.map(n => nodeSvg(n, G.get(n.id), ex, !ex && DG.sel.has(n.id), q)).join('') + d.edges.map(e => edgeSvg(d, e, ex)).join('') +
    rest.map(n => nodeSvg(n, G.get(n.id), ex, !ex && DG.sel.has(n.id), q)).join('');
}
let RAF = 0;
function render() { if (RAF) return; RAF = requestAnimationFrame(() => { RAF = 0; renderNow(); }); }
function renderNow() {
  const d = cur(), svg = document.getElementById('dgsvg'); if (!svg || !d) return;
  const v = d.view || (d.view = { x: 40, y: 40, z: 1 });
  let h = DEFS + '<g transform="translate(' + v.x + ',' + v.y + ') scale(' + v.z + ')">' + sceneSvg(d);
  const D = DG.drag;
  if (D && D.kind === 'link') { const a = byId(D.from), g = G.get(D.from); if (a) h += '<line x1="' + (a.x + a.w) + '" y1="' + (a.y + g.h / 2) + '" x2="' + D.px + '" y2="' + D.py + '" stroke="#5c3d1e" stroke-width="1.8" stroke-dasharray="5 4" marker-end="url(#dgA5c3d1e)"/>'; }
  if (D && D.kind === 'band') { const x = Math.min(D.x0, D.px), y = Math.min(D.y0, D.py); h += '<rect x="' + x + '" y="' + y + '" width="' + Math.abs(D.px - D.x0) + '" height="' + Math.abs(D.py - D.y0) + '" fill="rgba(92,61,30,.06)" stroke="#5c3d1e" stroke-dasharray="4 3"/>'; }
  svg.innerHTML = h + '</g>';
  // the legend: what the arrows of this diagram say; click one to show only those arrows
  const wrapL = document.getElementById('dgwrap'); let lg = document.getElementById('dglegend');
  const used = legendRels(d);
  if (wrapL && used.length && DG.legend !== false && !DG.quiz) {
    if (!lg) { lg = document.createElement('div'); lg.id = 'dglegend'; lg.className = 'dglegend'; wrapL.appendChild(lg); }
    lg.innerHTML = '<div class="tiny muted" style="cursor:default">THE ARROWS SAY · click one to show only it</div>' + used.map(l => { const r = relOf(l), n = d.edges.filter(e => e.rel === l).length;
      return '<div data-dg="hl:' + html(l) + '" class="' + (DG.hl === l ? 'on' : '') + '"><svg width="26" height="10"><line x1="1" y1="5" x2="20" y2="5" stroke="' + r.col + '" stroke-width="2"/><path d="M18,1 L25,5 L18,9 z" fill="' + r.col + '"/></svg> <i style="color:' + r.col + '">' + html(l) + '</i> <span class="muted">' + n + '</span></div>'; }).join('');
  } else if (lg) lg.remove();
  const wrapEl = document.getElementById('dgwrap');
  if (wrapEl) { wrapEl.style.backgroundSize = (22 * v.z) + 'px ' + (22 * v.z) + 'px'; wrapEl.style.backgroundPosition = v.x + 'px ' + v.y + 'px'; }
  if (!DG.noInsp) drawInspector();
}

/* ── history ── */
function snap() { const d = cur(); if (!d) return; DG.hist.push(JSON.stringify({ nodes: d.nodes, edges: d.edges })); if (DG.hist.length > 100) DG.hist.shift(); DG.fut = []; }
function undo(back) {
  const d = cur(); if (!d) return; const from = back ? DG.hist : DG.fut, to = back ? DG.fut : DG.hist;
  if (!from.length) return; to.push(JSON.stringify({ nodes: d.nodes, edges: d.edges }));
  const s = JSON.parse(from.pop()); d.nodes = s.nodes; d.edges = s.edges; DG.sel.clear(); DG.selE = null; save(); render();
}

/* ── making things ── */
function newNode(d, x, y, o) { const n = Object.assign({ id: 'n' + uid(), x: Math.round(x), y: Math.round(y), w: 170, text: '', shape: 'round', color: '' }, o || {}); d.nodes.push(n); return n; }
function newEdge(d, a, b, o) { const rl = (o && o.rel) || ''; if (a === b || d.edges.some(e => e.a === a && e.b === b && (e.rel || '') === rl)) return null; const e = Object.assign({ id: 'e' + uid(), a, b, label: '', style: d.estyle || 'arrow' }, o || {}); d.edges.push(e); return e; }
function blank(title, o) {
  const d = Object.assign({ id: 'd' + uid(), title: title || 'Untitled diagram', at: Date.now(), made: Date.now(), nodes: [], edges: [], view: { x: 40, y: 40, z: 1 }, proj: window.KDESK ? (KDESK.D.cur || '') : '', log: [] }, o || {});
  store().push(d); return d;
}
function childRel(d, id) {   // a new member of a division says what its siblings say
  const c = {}; d.edges.filter(e => e.a === id && e.rel).forEach(e => c[e.rel] = (c[e.rel] || 0) + 1);
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : DG.arel !== 'ask' ? DG.arel : '';
}
const kidsOf = (d, id) => d.edges.filter(e => e.a === id).map(e => byId(e.b)).filter(Boolean);
const parentOf = (d, id) => { const e = d.edges.find(e => e.b === id); return e ? byId(e.a) : null; };
function addChild(dir) {
  const d = cur(); if (!d || DG.sel.size !== 1) return; const p = byId([...DG.sel][0]); if (!p) return;
  snap(); const gp = G.get(p.id) || geo(p), ks = kidsOf(d, p.id);
  let x, y;
  if (dir === 'right') { x = p.x + p.w + 70; y = ks.length ? Math.max(...ks.map(k => k.y + (G.get(k.id) || geo(k)).h)) + 18 : p.y; }
  else { y = p.y + gp.h + 60; x = ks.length ? Math.max(...ks.map(k => k.x + k.w)) + 24 : p.x; }
  const n = newNode(d, x, y, { color: p.shape === 'frame' ? '' : p.color, shape: ['frame', 'title', 'quote', 'note'].includes(p.shape) ? 'round' : p.shape });
  newEdge(d, p.id, n.id, { rel: childRel(d, p.id) }); DG.sel = new Set([n.id]); DG.selE = null; save(); renderNow(); edit(n.id, true);
}
function addSibling() {
  const d = cur(); if (!d || DG.sel.size !== 1) return; const s = byId([...DG.sel][0]); if (!s) return;
  const p = parentOf(d, s.id);
  if (p) { DG.sel = new Set([p.id]); const below = (G.get(p.id) || geo(p)), right = s.x > p.x + p.w; addChild(right ? 'right' : 'down'); return; }
  snap(); const g = G.get(s.id) || geo(s); const n = newNode(d, s.x, s.y + g.h + 24, { shape: s.shape, color: s.color, w: s.w });
  DG.sel = new Set([n.id]); save(); renderNow(); edit(n.id, true);
}
function del() {
  const d = cur(); if (!d) return;
  if (DG.selE) { snap(); d.edges = d.edges.filter(e => e.id !== DG.selE); DG.selE = null; save(); render(); return; }
  if (!DG.sel.size) return; snap();
  d.nodes = d.nodes.filter(n => !DG.sel.has(n.id)); d.edges = d.edges.filter(e => !DG.sel.has(e.a) && !DG.sel.has(e.b)); DG.sel.clear(); save(); render();
}
function dup() {
  const d = cur(); if (!d || !DG.sel.size) return; snap(); const map = {};
  const ns = d.nodes.filter(n => DG.sel.has(n.id)).map(n => { const c = JSON.parse(JSON.stringify(n)); c.id = 'n' + uid(); c.x += 30; c.y += 30; map[n.id] = c.id; return c; });
  d.nodes.push(...ns); d.edges.filter(e => map[e.a] && map[e.b]).forEach(e => newEdge(d, map[e.a], map[e.b], { label: e.label, style: e.style }));
  DG.sel = new Set(ns.map(n => n.id)); save(); render();
}

/* ── layout: your boxes as a tree, downwards or to the right (frames stay) ── */
function layout(dir) {
  const d = cur(); if (!d) return; snap();
  const ns = d.nodes.filter(n => n.shape !== 'frame' && (!DG.sel.size || DG.sel.size < 2 || DG.sel.has(n.id)));
  if (!ns.length) { DG.hist.pop(); return; }
  const ids = new Set(ns.map(n => n.id)), kids = new Map(ns.map(n => [n.id, []])), indeg = new Map(ns.map(n => [n.id, 0]));
  d.edges.forEach(e => { if (ids.has(e.a) && ids.has(e.b) && e.a !== e.b) { kids.get(e.a).push(e.b); indeg.set(e.b, indeg.get(e.b) + 1); } });
  ns.forEach(n => G.set(n.id, geo(n)));
  const pos = id => { const n = byId(id); return dir === 'down' ? n.x : n.y; };
  kids.forEach(a => a.sort((x, y) => pos(x) - pos(y)));
  const seen = new Set(), GB = dir === 'down' ? 28 : 16, GD = dir === 'down' ? 64 : 80;
  const own = id => dir === 'down' ? byId(id).w : G.get(id).h, depth = id => dir === 'down' ? G.get(id).h : byId(id).w;
  const ext = new Map();
  function size(id) { seen.add(id); const ks = kids.get(id).filter(k => !seen.has(k)); kids.set(id, ks); const t = ks.reduce((a, k) => a + size(k), 0) + Math.max(0, ks.length - 1) * GB; const s = Math.max(own(id), t); ext.set(id, s); return s; }
  function place(id, dpos, b0) {
    const n = byId(id), s = ext.get(id), ks = kids.get(id);
    const t = ks.reduce((a, k) => a + ext.get(k), 0) + Math.max(0, ks.length - 1) * GB;
    if (dir === 'down') { n.x = Math.round(b0 + (s - own(id)) / 2); n.y = Math.round(dpos); } else { n.y = Math.round(b0 + (s - own(id)) / 2); n.x = Math.round(dpos); }
    let b = b0 + (s - t) / 2; const lev = dpos + depth(id) + GD;
    for (const k of ks) { place(k, lev, b); b += ext.get(k) + GB; }
  }
  const roots = ns.filter(n => !indeg.get(n.id)).sort((a, b) => pos(a.id) - pos(b.id)).map(n => n.id);
  ns.forEach(n => { if (!roots.includes(n.id) && !seen.has(n.id) && !indeg.get(n.id)) roots.push(n.id); });
  const x0 = Math.min(...ns.map(n => n.x)), y0 = Math.min(...ns.map(n => n.y));
  let b = dir === 'down' ? x0 : y0;
  for (const r of roots) { if (seen.has(r)) continue; size(r); place(r, dir === 'down' ? y0 : x0, b); b += ext.get(r) + GB * 2; }
  ns.forEach(n => { if (!seen.has(n.id)) { size(n.id); place(n.id, dir === 'down' ? y0 : x0, b); b += ext.get(n.id) + GB * 2; } });   // in a circle
  save(); render(); fit();
}
function bbox(d, only) {
  const ns = only || d.nodes; if (!ns.length) return null;
  ns.forEach(n => G.has(n.id) || G.set(n.id, geo(n)));
  const x0 = Math.min(...ns.map(n => n.x)), y0 = Math.min(...ns.map(n => n.y)), x1 = Math.max(...ns.map(n => n.x + n.w)), y1 = Math.max(...ns.map(n => n.y + G.get(n.id).h + 18));
  return { x0, y0, x1, y1 };
}
function fit(only) {
  const d = cur(), w = document.getElementById('dgwrap'); if (!d || !w) return; const B = bbox(d, only); if (!B) { d.view = { x: 40, y: 40, z: 1 }; render(); return; }
  const W = w.clientWidth, H = w.clientHeight, z = Math.max(.25, Math.min(1.4, Math.min((W - 60) / (B.x1 - B.x0 || 1), (H - 60) / (B.y1 - B.y0 || 1))));
  d.view = { z, x: (W - (B.x1 - B.x0) * z) / 2 - B.x0 * z, y: (H - (B.y1 - B.y0) * z) / 2 - B.y0 * z }; render();
}
function zoom(f, cx, cy) {
  const d = cur(), w = document.getElementById('dgwrap'); if (!d || !w) return; const v = d.view;
  if (cx == null) { cx = w.clientWidth / 2; cy = w.clientHeight / 2; }
  const z = Math.max(.2, Math.min(3, v.z * f)); v.x = cx - (cx - v.x) * z / v.z; v.y = cy - (cy - v.y) * z / v.z; v.z = z; render();
}

/* ── templates: structure only, never content (except Kant's own headings, and your own reconstruction) ── */
const TPL = [
  ['blank', 'Blank', 'An empty sheet.'],
  ['division', 'A division', 'One concept and its members: Kant divides constantly (cognition → intuition and concept …). Tab adds a member.'],
  ['table', 'Kant’s table form', 'Four titles with three moments each, in the cross Kant prints his tables in (judgments, categories, principles, nothing): empty, for you to fill from the text or from memory.'],
  ['chain', 'A chain of steps', 'Premises to a conclusion, top to bottom.'],
  ['contrast', 'A contrast', 'Two frames side by side: sensibility and understanding, A and B, Kant and Hume …'],
  ['heads', 'The headings of a section', 'Kant’s own headings of a part of a work, with their pages, as boxes to build on.'],
  ['arg', 'One of your reconstructions', 'The steps of an argument you reconstructed in Apparatus → Arguments, with their passages.'],
];
function fromTemplate(k, opt) {
  let d;
  if (k === 'blank') d = blank('Untitled diagram');
  if (k === 'division') { d = blank('A division'); const r = newNode(d, 300, 40, { color: 'brown', w: 190 }); [0, 1, 2].forEach(i => newEdge(d, r.id, newNode(d, 80 + i * 220, 170).id, { style: 'kind' })); }
  if (k === 'table') {
    d = blank('Table');
    const at = [[330, 30], [60, 250], [600, 250], [330, 470]];
    at.forEach(([x, y], i) => { const f = newNode(d, x, y, { shape: 'frame', w: 230, h: 190, text: String(i + 1) + '.' }); [0, 1, 2].forEach(j => newNode(d, x + 20, y + 40 + j * 48, { w: 190, color: 'brown' })); });
  }
  if (k === 'chain') { d = blank('An argument'); let p = null; for (let i = 0; i < 4; i++) { const n = newNode(d, 120, 30 + i * 110, { w: 300, color: i === 3 ? 'green' : '' }); if (p) newEdge(d, p.id, n.id); p = n; } }
  if (k === 'contrast') { d = blank('A contrast'); [0, 1].forEach(i => { newNode(d, 40 + i * 330, 30, { shape: 'frame', w: 300, h: 330, text: '' }); [0, 1, 2].forEach(j => newNode(d, 70 + i * 330, 80 + j * 80, { w: 240 })); }); }
  if (k === 'heads') {
    const T = KS.toc[opt.toc]; if (!T || !T.items[+opt.at]) return; const it = T.items, i0 = +opt.at, base = it[i0][0];
    d = blank((T.work || opt.toc) + ': ' + (it[i0][2] || it[i0][1]).replace(/^[A-Z]: /, ''));
    const stack = [];
    for (let i = i0; i < it.length && d.nodes.length < 70; i++) {
      const x = it[i]; if (i > i0 && x[0] <= base) break; if (x[0] > base + 2) continue;
      const p = pageOf(x[3], x[4]);
      const n = newNode(d, 0, 0, { w: 230, text: (x[2] || x[1]).replace(/^[A-Z]: /, ''), color: x[0] === base ? 'brown' : '', ref: p ? refOf(p, '') : { v: x[3], pg: x[4], lab: 'AA ' + x[3] + ':' + x[4] }, de: x[1] });
      while (stack.length && stack[stack.length - 1][0] >= x[0]) stack.pop();
      if (stack.length) newEdge(d, stack[stack.length - 1][1], n.id, { style: 'line' });
      stack.push([x[0], n.id]);
    }
    DG.cur = d.id; layout('right'); DG.hist = [];
  }
  if (k === 'arg') {
    const A = ((window.KDESK && KDESK.D.ws && KDESK.D.ws.args) || []).find(a => a.id === opt.arg); if (!A) return;
    d = blank(A.title || 'An argument'); const C = { kant: 'brown', mine: 'violet', inf: 'blue', concl: 'green' }, ids = [];
    A.steps.forEach((s, i) => {
      const e = (s.ev || [])[0], p = e ? pageOf(e.v, e.pg) : null;
      ids.push(newNode(d, 0, 0, { w: 280, text: (i + 1) + '. ' + (s.text || ''), color: C[s.kind] || '', ref: p ? refOf(p, e.quote || '') : null }).id);
    });
    A.steps.forEach((s, i) => {
      const from = String(s.from || '').split(/[^\d]+/).filter(Boolean).map(x => +x - 1).filter(x => x >= 0 && x < ids.length && x !== i);
      if (from.length) from.forEach(f => newEdge(d, ids[f], ids[i])); else if (i && (s.kind === 'inf' || s.kind === 'concl')) newEdge(d, ids[i - 1], ids[i]);
    });
    DG.cur = d.id; layout('down'); DG.hist = [];
  }
  DG.cur = d.id; DG.sel.clear(); DG.selE = null; DG.newer = null; DG.hist = []; DG.fut = []; save(); draw(); setTimeout(() => fit(), 30);
}

/* ── references: the page you are reading, the words you selected ── */
/* the A or B page at the quoted words: the Critique's pages are printed in the margin of the AA ("… zugleich mit 130"),
   so the last such number before the words, if it follows the page's first A/B page, is the one to cite */
function abAt(p, quote) {
  const ab = abOf(p); if (!ab || !quote || !window.KWS) return ab;
  const sp = KWS.locate(textOf(p), quote.split(/\s+/).slice(0, 8).join(' ')); if (!sp) return ab;
  const before = textOf(p).slice(0, sp[0]);
  return ab.split(' / ').map(part => {
    const m = part.match(/^([AB]) (\d+)(?:[–-](\d+))?$/); if (!m) return part;
    const lo = +m[2], hi = +(m[3] || lo + 2); let at = lo;
    for (const x of before.matchAll(/(?:^|\s)(\d{2,3})\s*$/gm)) { const k = +x[1]; if (k > lo && k <= hi + 1) at = Math.max(at, k); }
    return m[1] + ' ' + at;
  }).join(' / ');
}
function refOf(p, quote) { const ab = abAt(p, quote); return { v: p.v, pg: p.pg, pdf: p.pdf, lab: ab ? (ab.length < 22 ? ab : ab.split(' / ').pop()) : ref(p).replace(/^AA /, isPred(p) ? '' : 'AA '), q: (quote || '').slice(0, 400) }; }
function pOfRef(r) { return (r.pdf != null && P.find(q => q.v === r.v && q.pdf === r.pdf)) || (r.pg != null ? pageOf(r.v, r.pg) : null); }
function openRef(r) {
  const p = pOfRef(r); if (!p) { toast(window.KPRED && !KPRED.ready ? 'That page is still loading' : 'That page is not in the finder'); return; }
  const sp = r.q && window.KWS ? KWS.locate(textOf(p), r.q.split(/\s+/).slice(0, 8).join(' ')) : null; openPage(p, sp ? [sp] : []);
}
function addQuote(text) {
  const p = curPage(); if (!p) { toast('Open a page first'); return; }
  let d = cur() || list()[0]; if (!d) d = blank('Notes on ' + (WORKS[p.w] ? WORKS[p.w].short : ref(p)));
  DG.cur = d.id; snap();
  const v = d.view || { x: 40, y: 40, z: 1 }, w = document.getElementById('dgwrap'), W = w ? w.clientWidth : 600, H = w ? w.clientHeight : 400;
  const k = d.nodes.length % 6, x = (W / 2 - v.x) / v.z - 110 + k * 22, y = (H / 3 - v.y) / v.z + k * 22;
  const t = text.replace(/\s+/g, ' ').trim(), short = t.length > 260 ? t.slice(0, 250).replace(/\s\S*$/, '') + ' …' : t;
  const n = newNode(d, x, y, { shape: 'quote', w: 240, text: '„' + short + '“', ref: refOf(p, t) });
  DG.sel = new Set([n.id]); save();
  if (S.tab === 'diagrams') render(); toast('Added to “' + d.title + '”');
}

/* ── writing in a box ── */
function edit(id, fresh, after) {
  const d = cur(), n = byId(id), w = document.getElementById('dgwrap'); if (!d || !n || !w) return;
  const g = G.get(id) || geo(n), v = d.view, q = DG.quiz;
  if (q && !q.hide.has(id)) return; if (q && q.checked) return;
  const ta = document.createElement('textarea'); ta.className = 'dgedit';
  ta.value = q ? (q.ans[id] || '') : n.text || '';
  const fh = n.shape === 'frame' ? 40 : g.h;
  Object.assign(ta.style, { left: (v.x + n.x * v.z) + 'px', top: (v.y + n.y * v.z) + 'px', width: Math.max(140, n.w * v.z) + 'px', height: Math.max(48, fh * v.z) + 'px', fontSize: Math.max(12, g.size * v.z) + 'px' });
  ta.placeholder = q ? 'What was here? Write it from memory' : 'Write; Enter for a new line, ⌘Enter or click outside to finish';
  w.appendChild(ta); ta.focus(); ta.select(); DG.editing = id;
  let done = false;
  const finish = keep => {
    if (done) return; done = true; DG.editing = null; const val = ta.value.replace(/\s+$/, ''); ta.remove();
    if (!keep) { if (fresh && !n.text) { d.nodes = d.nodes.filter(x => x.id !== id); d.edges = d.edges.filter(e => e.a !== id && e.b !== id); DG.sel.clear(); } render(); return; }
    if (q) { q.ans[id] = val; render(); return; }
    if (val !== (n.text || '')) { if (!fresh) snap(); n.text = val; save(); }
    render(); if (after) setTimeout(after, 30);
  };
  ta.addEventListener('blur', () => finish(true));
  ta.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); finish(!fresh || !!ta.value); }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); finish(true); }
    if (e.key === 'Tab' && !q) { e.preventDefault(); finish(true); DG.sel = new Set([id]); addChild(e.shiftKey ? 'right' : 'down'); }
  });
}
function editEdge(id) {
  const d = cur(), e = d && d.edges.find(x => x.id === id), w = document.getElementById('dgwrap'); if (!e || !w) return;
  const lab = prompt('A note on the arrow, under what it says (e.g. “B 132”, “§ 17”, “the weak step”):', e.label || '');
  if (lab != null && lab !== e.label) { snap(); e.label = lab.trim(); save(); render(); }
}

/* ── what an arrow says: the chips, the picker ── */
function relChips(curRel, attr) {
  const chip = l => { const r = relOf(l); return '<span class="dgrel' + (l === curRel ? ' on' : '') + '" data-' + attr + '="' + html(l) + '" style="--c:' + r.col + '">' + html(l) + '</span>'; };
  let h = ''; const rc = recent().filter(l => relOf(l));
  if (rc.length) h += '<div class="dgrrow"><span class="dgrf">Recent</span>' + rc.map(chip).join('') + '</div>';
  for (const [f, [name, col]] of Object.entries(FAM)) {
    const ls = f === 'own' ? vocab().map(v => v.label) : RELS.filter(r => r[0] === f).map(r => r[1]);
    if (ls.length) h += '<div class="dgrrow"><span class="dgrf" style="color:' + col + '">' + name + '</span>' + ls.map(chip).join('') + '</div>';
  }
  return h;
}
const ownRow = () => '<div class="dgrrow"><span class="dgrf">Your own words</span><input class="dgrelin" placeholder="e.g. is the ground of the unity of · Enter" style="width:260px;border:1px solid var(--line);border-radius:6px;padding:2px 6px"> <span class="lnk small" data-dg="relnone" style="cursor:pointer;color:var(--mute)">no relation</span></div>';
function openPick(eid, quiz) {
  const d = cur(), e = d && d.edges.find(x => x.id === eid), w = document.getElementById('dgwrap'); if (!e || !w) return;
  closePick(); renderNow(); const g = edgeGeo(d, e), v = d.view;
  const el = document.createElement('div'); el.id = 'dgpick';
  el.innerHTML = '<div class="small" style="margin-bottom:5px"><b>' + (quiz ? 'What did this arrow say?' : 'What does the arrow say?') + '</b> <span class="muted">' + shortTxt(byId(e.a)) + ' … ' + shortTxt(byId(e.b)) + '</span><span class="lnk" data-dg="pickclose" style="float:right;cursor:pointer;margin-left:8px">✕</span></div>' +
    relChips(quiz ? (DG.quiz.ansE[eid] || '') : (e.rel || ''), quiz ? 'dgqa' : 'dgrel') + (quiz ? '' : ownRow());
  w.appendChild(el);
  const x = v.x + g.lx * v.z + 14, y = v.y + g.ly * v.z + 14;
  el.style.left = Math.max(6, Math.min(x, w.clientWidth - el.offsetWidth - 6)) + 'px'; el.style.top = Math.max(6, Math.min(y, w.clientHeight - el.offsetHeight - 6)) + 'px';
  DG.pick = { e: eid, quiz: !!quiz };
}
function closePick() { const p = document.getElementById('dgpick'); if (p) p.remove(); DG.pick = null; }
function setRel(eid, l) {
  const d = cur(), e = d && d.edges.find(x => x.id === eid); if (!e) return;
  snap(); if (l) e.rel = l; else delete e.rel; useRel(l); save(); closePick(); DG.selE = e.id; DG.sel.clear(); render();
}
function ownRel(label) {
  label = label.trim().replace(/\s+/g, ' ').slice(0, 60); if (!label) return;
  if (!RELS.some(r => r[1] === label) && !vocab().some(v => v.label === label)) { vocab().push({ id: 'v' + uid(), label, g: '' }); }
  const eid = DG.pick ? DG.pick.e : DG.selE; if (eid) setRel(eid, label);
}
/* tracing your own arrows: what a box rests on (its grounds, and theirs), or what rests on it */
function trace(id, dir) {
  const d = cur(); if (!d) return; const nodes = new Set([id]), edges = new Set(), queue = [id];
  while (queue.length) {
    const x = queue.shift();
    for (const e of d.edges) {
      const r = relOf(e.rel); if (!r || !r.g) continue;
      const gr = r.g === 'b' ? e.b : e.a, co = r.g === 'b' ? e.a : e.b, from = dir === 'grounds' ? co : gr, to = dir === 'grounds' ? gr : co;
      if (from === x) { edges.add(e.id); if (!nodes.has(to)) { nodes.add(to); queue.push(to); } }
    }
  }
  DG.trace = { id, dir, nodes, edges }; DG.hl = null; render();
}
function sentences(d) {
  const t = n => '“' + ((n && n.text) || '(empty)').replace(/\s+/g, ' ') + '”' + (n && n.badge ? ' [' + n.badge + ']' : '');
  return d.edges.map(e => { const a = byId(e.a), b = byId(e.b); if (!a || !b) return ''; const r = relOf(e.rel);
    const refs = [a.ref && a.ref.lab, b.ref && b.ref.lab].filter(Boolean);
    return '- ' + t(a) + ' *' + (r ? r.label : '→') + '* ' + t(b) + (e.label ? ' (' + e.label + ')' : '') + (refs.length ? ' — ' + refs.join('; ') : '');
  }).filter(Boolean).join('\n');
}

/* ── practise: the words of your diagram from memory ── */
const STOPQ = new Set('der die das des dem den ein eine und oder the a an of and or to in is are its it as be by for on with not nicht ist sind von zu im in'.split(' '));
const qwords = s => new Set(String(s || '').toLowerCase().replace(/ſ/g, 's').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[„“"'.,;:!?()\[\]…–—-]/g, ' ').split(/\s+/).filter(w => w && !STOPQ.has(w)).map(w => w.replace(/(en|e|s|n)$/, '')));
function practise(mode) {
  const d = cur(); if (!d) return; closePick(); DG.trace = null; DG.hl = null;
  if (mode === 'arrows') {
    const es = d.edges.filter(e => e.rel); if (es.length < 2) { toast('Say what at least two arrows mean first'); return; }
    DG.quiz = { kind: 'arrows', hide: new Set(), hideE: new Set(es.map(e => e.id)), ans: {}, ansE: {}, checked: false, score: {} }; DG.sel.clear(); DG.selE = null; draw(); return;
  }
  const ns = d.nodes.filter(n => n.text && n.text.trim() && n.shape !== 'quote');
  if (ns.length < 2) { toast('Write at least two boxes first'); return; }
  let hide = ns.map(n => n.id); if (mode === 'half') hide = hide.sort(() => Math.random() - .5).slice(0, Math.max(1, Math.ceil(hide.length / 2)));
  DG.quiz = { kind: 'boxes', hide: new Set(hide), hideE: new Set(), ans: {}, ansE: {}, checked: false, score: {} }; DG.sel.clear(); DG.selE = null; draw();
}
function check() {
  const d = cur(), q = DG.quiz; if (!d || !q) return; closePick();
  let good = 0, part = 0, n = 0;
  if (q.kind === 'arrows') {
    for (const id of q.hideE) { const e = d.edges.find(x => x.id === id); if (!e) continue; n++; const a = q.ansE[id], r = relOf(e.rel);
      const sc = a === e.rel ? 1 : a && relOf(a).fam === r.fam ? .5 : 0; q.score[id] = sc; if (sc === 1) good++; else if (sc) part++; }
  } else for (const id of q.hide) {
    const nd = byId(id), A = qwords(q.ans[id]), B = qwords(nd.text); let hit = 0; B.forEach(w => A.has(w) && hit++); n++;
    const sc = B.size ? hit / B.size : 0; q.score[id] = sc; if (sc >= .7) good++; else if (sc >= .35) part++;
  }
  q.checked = true; (d.log = d.log || []).push({ at: Date.now(), n, good, part, kind: q.kind }); save(); draw();
}

/* ── export ── */
function exportSvg() {
  const d = cur(); if (!d) return ''; const B = bbox(d); if (!B) return '';
  const used = legendRels(d), LH = used.length ? 26 + used.length * 19 : 0;
  const pad = 30, W = Math.max(B.x1 - B.x0 + 2 * pad, used.length ? 260 : 0), H = B.y1 - B.y0 + 2 * pad + LH;
  let inner = sceneSvg(d, true);
  if (used.length) inner += '<g transform="translate(' + B.x0 + ',' + (B.y1 + 14) + ')" font-family="' + html(font()) + '"><text font-size="11" fill="#7a6a52" letter-spacing="1">THE ARROWS SAY</text>' +
    used.map((l, k) => { const r = relOf(l), y = 20 + k * 19; return '<line x1="0" y1="' + (y - 4) + '" x2="24" y2="' + (y - 4) + '" stroke="' + r.col + '" stroke-width="2"/><path d="M22,' + (y - 8) + ' L30,' + (y - 4) + ' L22,' + y + ' z" fill="' + r.col + '"/><text x="38" y="' + y + '" font-size="13" font-style="italic" fill="' + r.col + '">' + html(l) + '</text>'; }).join('') + '</g>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(W) + '" height="' + Math.ceil(H) + '" viewBox="0 0 ' + Math.ceil(W) + ' ' + Math.ceil(H) + '"><rect width="100%" height="100%" fill="#fffdf8"/>' + DEFS +
    '<g transform="translate(' + (pad - B.x0) + ',' + (pad - B.y0) + ')">' + inner + '</g></svg>';
}
const fname = d => (d.title || 'diagram').replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'diagram';
function png() {
  const d = cur(), s = exportSvg(); if (!s) return;
  const img = new Image(), url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' }));
  img.onload = () => { const c = document.createElement('canvas'); c.width = img.width * 2; c.height = img.height * 2; const x = c.getContext('2d'); x.scale(2, 2); x.drawImage(img, 0, 0); URL.revokeObjectURL(url);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fname(d) + '.png'; a.click(); }); };
  img.src = url;
}
function outline() {
  const d = cur(); if (!d) return '';
  const seen = new Set(), lab = n => (n.text || '(empty)').replace(/\s+/g, ' ') + (n.ref ? ' (' + n.ref.lab + ')' : '');
  const ins = (f, n) => { const g = geo(n), gf = geo(f); const cx = n.x + n.w / 2, cy = n.y + g.h / 2; return cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + gf.h; };
  let s = '# ' + d.title + '\n\n';
  const tree = (n, k) => { if (seen.has(n.id)) return; seen.add(n.id); s += '  '.repeat(k) + '- ' + lab(n) + '\n'; d.edges.filter(e => e.a === n.id).forEach(e => { const b = byId(e.b); if (b && !seen.has(b.id)) { if (e.label) s += '  '.repeat(k + 1) + '- *' + e.label + ':*\n'; tree(b, k + (e.label ? 2 : 1)); } }); };
  for (const f of d.nodes.filter(n => n.shape === 'frame')) {
    s += '## ' + (f.text || 'Frame') + '\n\n'; seen.add(f.id);
    d.nodes.filter(n => n.shape !== 'frame' && ins(f, n) && !d.edges.some(e => e.b === n.id)).forEach(n => tree(n, 0)); s += '\n';
  }
  const rest = d.nodes.filter(n => !seen.has(n.id) && n.shape !== 'frame');
  rest.filter(n => !d.edges.some(e => e.b === n.id)).forEach(n => tree(n, 0));
  rest.filter(n => !seen.has(n.id)).forEach(n => tree(n, 0));
  const sn = sentences(d); if (sn) s += '\n## What the arrows say\n\n' + sn + '\n';
  return s + '\n_Drawn in Kant Works Reader (J), ' + new Date().toISOString().slice(0, 10) + '._\n';
}

/* ═══ the tab ═══ */
{
  const after = document.querySelector('#tabs [data-tab="workshop"]') || document.querySelector('#tabs [data-tab="compare"]');
  if (after) after.insertAdjacentHTML('afterend', '<button data-tab="diagrams" title="Draw what you are learning, each box tied to its passage; practise it from memory">Diagrams</button>');
  const mid = document.getElementById('mid'); if (mid) mid.insertAdjacentHTML('beforeend', '<div class="view" id="v-diagrams"></div>');
}
function wide() { const m = document.querySelector('main'); if (m) m.classList.toggle('dgwide', S.tab === 'diagrams' && DG.wide && !!cur()); }
function draw() {
  const v = document.getElementById('v-diagrams'); if (!v) return; DG.pick = null;
  if (DG.vers) { wide(); drawVersions(); return; }
  if (DG.newer) { v.innerHTML = drawNew(); wide(); return; }
  const d = cur();
  if (!d) { v.innerHTML = drawList(); wide(); return; }
  const q = DG.quiz;
  const projs = window.KDESK ? KDESK.D.projects || [] : [];
  v.innerHTML = '<div class="dgbar"><span class="lnk small" data-dg="list" style="cursor:pointer;color:var(--acc)">← all diagrams</span>' +
    '<input id="dgtitle" value="' + html(d.title) + '" title="The title" style="flex:1;min-width:160px;font:600 1.1rem var(--serif);border:0;border-bottom:1px solid var(--line);background:transparent;padding:2px 4px">' +
    (projs.length ? '<select id="dgproj" title="The project it belongs to" style="max-width:150px"><option value="">no project</option>' + projs.filter(p => !p.del).map(p => '<option value="' + html(p.id) + '"' + (p.id === d.proj ? ' selected' : '') + '>' + html(p.name) + '</option>').join('') + '</select>' : '') + '<span id="dgsaved" class="tiny">' + savedTxt() + '</span><button class="btn sm" data-dg="vers" title="Every version of this diagram kept on your Mac (one for every ten minutes of work): look back or restore one">Versions</button></div>' +
    (q ? '<div class="dgbar dgq"><b>Practise</b> <span class="small">' + (q.checked ? scoreLine(q) : q.kind === 'arrows' ? 'Click each <b>?</b> on an arrow and choose what it said, from memory. Then check.' : 'Click each <b>?</b> and write what was there, from memory. Then check.') + '</span>' +
      (q.checked ? (q.kind === 'arrows' ? '<button class="btn sm" data-dg="qarrows">Again</button>' : '<button class="btn sm" data-dg="qagain">Again</button><button class="btn sm" data-dg="qhalf">Again, half hidden</button>') : '<button class="btn sm pri" data-dg="qcheck">Check</button>') + '<button class="btn sm" data-dg="qend">End</button></div>'
      : '<div class="dgbar">' +
      '<button class="btn sm" data-dg="add:round" title="A box (or double-click the sheet)">+ Box</button><button class="btn sm" data-dg="add:ellipse" title="A concept">+ Concept</button><button class="btn sm" data-dg="add:note" title="A note of yours">+ Note</button><button class="btn sm" data-dg="add:frame" title="A frame around a group of boxes">+ Frame</button><button class="btn sm" data-dg="add:title">+ Title</button>' +
      '<button class="btn sm" data-dg="quote" title="The words you selected in the reader, as a quotation tied to its page (or use To diagram in the selection tool)">+ Quotation</button>' +
      '<span class="dgsep"></span><button class="btn sm" data-dg="undo" title="Undo (⌘Z)">↶</button><button class="btn sm" data-dg="redo" title="Redo (⇧⌘Z)">↷</button>' +
      '<button class="btn sm" data-dg="lay:down" title="Arrange your boxes as a tree, downwards (the selected ones, or all)">Tidy ↓</button><button class="btn sm" data-dg="lay:right" title="Arrange as a tree, to the right">Tidy →</button>' +
      '<span class="dgsep"></span><button class="btn sm" data-dg="zout">−</button><button class="btn sm" data-dg="fit" title="Fit (F)">Fit</button><button class="btn sm" data-dg="zin">+</button>' +
      '<span class="dgsep"></span><button class="btn sm" data-dg="qall" title="Hide the words of your boxes and write them from memory">Practise boxes</button><button class="btn sm" data-dg="qarrows" title="Hide what your arrows say and choose it from memory">Practise arrows</button>' +
      '<select id="dgexp" title="Export" style="width:auto;flex:none"><option value="">Export…</option><option value="png">PNG</option><option value="svg">SVG</option><option value="md">Outline (Markdown)</option><option value="sent">Arrows as sentences</option><option value="print">Print</option></select>' +
      '<button class="btn sm" data-dg="wide" title="Hide or show the left panel">' + (DG.wide ? 'Show left panel' : 'Hide left panel') + '</button></div>' +
      '<div class="dgbar small"><span class="muted">New arrows say</span> <select id="dgarel" style="width:auto;flex:none;max-width:240px"><option value="ask"' + (DG.arel === 'ask' ? ' selected' : '') + '>(ask me each time)</option><option value=""' + (DG.arel === '' ? ' selected' : '') + '>(nothing: a plain arrow)</option>' +
      Object.entries(FAM).map(([f, [name]]) => { const ls = f === 'own' ? vocab().map(x => x.label) : RELS.filter(r => r[0] === f).map(r => r[1]); return ls.length ? '<optgroup label="' + html(name) + '">' + ls.map(l => '<option' + (DG.arel === l ? ' selected' : '') + '>' + html(l) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select>' +
      ' <span class="lnk" data-dg="legend" style="cursor:pointer;color:var(--acc)">' + (DG.legend === false ? 'show the legend' : 'hide the legend') + '</span></div>') +
    '<div id="dgwrap"><svg id="dgsvg" xmlns="http://www.w3.org/2000/svg"></svg>' + (d.nodes.length ? '' : '<div class="dghint">Double-click anywhere for a box. With a box selected: <b>Tab</b> a box below it in a division, <b>⇧Tab</b> one to its right, <b>Enter</b> a sibling; drag the small circle to connect two boxes (or let go on empty space for a new one). Select words in the reader on the right and choose <b>To diagram</b> to bring a quotation in, tied to its page.</div>') + '</div>' +
    '<div id="dginsp" class="small"></div>';
  wide(); renderNow(); if (d.nodes.length && !d.view) fit();
}
function scoreLine(q) {
  if (q.kind === 'arrows') { const v = [...q.hideE].map(id => q.score[id] || 0), g = v.filter(x => x === 1).length, p = v.filter(x => x === .5).length; return '<b style="color:#3d6b35">' + g + '</b> right, <b style="color:#b8860b">' + p + '</b> of the right kind, <b style="color:#a0302a">' + (v.length - g - p) + '</b> wrong of ' + v.length + '. Each arrow shows what you drew; where you chose otherwise, your choice is under it.'; } const v = [...q.hide].map(id => q.score[id] || 0), g = v.filter(x => x >= .7).length, p = v.filter(x => x >= .35 && x < .7).length; return '<b style="color:#3d6b35">' + g + '</b> right, <b style="color:#b8860b">' + p + '</b> partly, <b style="color:#a0302a">' + (v.length - g - p) + '</b> missed of ' + v.length + ' (by the words they share: a rough measure; you judge). The original words are back; yours are under each box.'; }
function drawInspector() {
  const el = document.getElementById('dginsp'), d = cur(); if (!el || !d) return;
  if (DG.quiz) { el.innerHTML = ''; return; }
  let top = '';
  if (DG.trace) { const n = byId(DG.trace.id); top = '<div class="dgins dgstat">Showing ' + (DG.trace.dir === 'grounds' ? 'what ' + shortTxt(n) + ' rests on' : 'what rests on ' + shortTxt(n)) + ': ' + (DG.trace.nodes.size - 1) + ' box' + (DG.trace.nodes.size === 2 ? '' : 'es') + ', through your arrows of grounds, conditions, origin and argument <span class="tiny muted">(depends on, needs, only because … read in their direction)</span> · <span class="lnk" data-dg="trclear" style="cursor:pointer;color:var(--acc)">show all (Esc)</span></div>'; }
  else if (DG.hl) top = '<div class="dgins dgstat">Showing only the arrows that say <i style="color:' + relOf(DG.hl).col + '">' + html(DG.hl) + '</i> · <span class="lnk" data-dg="trclear" style="cursor:pointer;color:var(--acc)">show all (Esc)</span></div>';
  if (DG.selE) {
    const e = d.edges.find(x => x.id === DG.selE); if (!e) { el.innerHTML = top; return; }
    const r = relOf(e.rel);
    el.innerHTML = top + '<div class="dgins"><span class="dgsent">' + shortTxt(byId(e.a)) + ' <b style="color:' + (r ? r.col : INK) + '"><i>' + html(r ? r.label : '→') + '</i></b> ' + shortTxt(byId(e.b)) + '</span>' +
      ' <button class="btn sm pri" data-dg="erel" title="Choose what the arrow says (R)">' + (r ? 'change what it says' : 'say what it means') + '</button>' +
      ' <span class="lnk" data-dg="erev" style="cursor:pointer;color:var(--acc)" title="Swap the two ends">⇄ reverse</span> · <span class="lnk" data-dg="elabel" style="cursor:pointer;color:var(--acc)">' + (e.label ? 'note: “' + html(e.label) + '”' : 'add a note (B 132, § 17 …)') + '</span>' +
      ' · line ' + Object.entries(ESTY).map(([k, [s2, t]]) => '<span class="chip' + ((e.style || 'arrow') === k ? ' on' : '') + '" data-dg="es:' + k + '" title="' + html(t) + '">' + s2 + '</span>').join('') +
      (e.bend != null ? ' · <span class="lnk" data-dg="eauto" style="cursor:pointer;color:var(--acc)">straighten</span>' : '') + ' · <span class="lnk" data-dg="del" style="cursor:pointer;color:var(--warn)">delete</span></div>' +
      '';
    return;
  }
  if (DG.sel.size) {
    const ns = d.nodes.filter(n => DG.sel.has(n.id)), n = ns[0], p = curPage();
    const tr = ns.length === 1 && d.edges.some(e => { const r = relOf(e.rel); return r && r.g && (e.a === n.id || e.b === n.id); });
    el.innerHTML = top + '<div class="dgins">' + (ns.length > 1 ? '<b>' + ns.length + ' boxes</b> ' : '') +
      (ns.length === 1 ? '<input id="dgbadge" value="' + html(n.badge || '') + '" placeholder="§ / no." title="A number or § on the box (§ 16, 3, P1)" style="width:64px;border:1px solid var(--line);border-radius:6px;padding:1px 5px"> ' : '') +
      '<select id="dgshape" title="Shape" style="width:auto">' + Object.entries(SHAPES).map(([k, l]) => '<option value="' + k + '"' + (n.shape === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select> ' +
      Object.entries(COL).map(([k, [f, s]]) => '<span class="dgsw' + ((n.color || '') === k ? ' on' : '') + '" data-dg="col:' + k + '" style="background:' + f + ';border-color:' + s + '" title="' + (k || 'plain') + '"></span>').join('') +
      (ns.length === 1 ? ' <span class="dgsep"></span>' + (n.ref ? '<span class="lnk" data-dg="openref" style="cursor:pointer;color:var(--acc)">open ' + html(n.ref.lab) + '</span> · <span class="lnk" data-dg="unref" style="cursor:pointer;color:var(--mute)">unlink</span> · ' : '') +
        (p ? '<span class="lnk" data-dg="link" style="cursor:pointer;color:var(--acc)" title="Tie this box to the page open in the reader (and to the words selected there, if any)">' + (n.ref ? 'tie to ' : 'tie to the page you are reading: ') + html(refOf(p).lab) + '</span>' : '<span class="tiny muted">open a page in the reader to tie this box to it</span>') : '') +
      (tr ? ' <span class="dgsep"></span><span class="lnk" data-dg="trace:grounds" style="cursor:pointer;color:var(--acc)" title="Follow your arrows to everything this box rests on">what it rests on</span> · <span class="lnk" data-dg="trace:conseq" style="cursor:pointer;color:var(--acc)" title="Follow your arrows to everything that rests on this box">what rests on it</span>' : '') +
      ' <span class="dgsep"></span><span class="lnk" data-dg="dup" style="cursor:pointer;color:var(--acc)">duplicate</span> · <span class="lnk" data-dg="del" style="cursor:pointer;color:var(--warn)">delete</span>' +
      (ns.length === 1 && n.de ? '<div class="tiny muted" style="margin-top:3px">Kant’s heading: ' + html(n.de) + '</div>' : '') +
      (ns.length === 1 && n.ref && n.ref.q && n.shape !== 'quote' ? '<div class="tiny" style="margin-top:3px;font-family:var(--serif)">„' + html(n.ref.q.slice(0, 220)) + (n.ref.q.length > 220 ? '…' : '') + '“</div>' : '') + '</div>';
    return;
  }
  const log = (d.log || []).slice(-4);
  el.innerHTML = top + '<div class="tiny muted dgins">' + d.nodes.length + ' boxes, ' + d.edges.length + ' arrows · ' + d.nodes.filter(n => n.ref).length + ' tied to passages' +
    (log.length ? ' · practised: ' + log.map(x => new Date(x.at).toISOString().slice(5, 10) + (x.kind === 'arrows' ? ' arrows ' : ' ') + x.good + '/' + x.n).join(', ') : '') +
    ' · <span class="lnk" data-dg="deld" style="cursor:pointer;color:var(--warn)">delete this diagram</span> · keys: Tab, ⇧Tab, Enter, ⌫, ⌘Z, ⌘D, arrows, F; R on an arrow: what it says; pinch or ⌘-scroll to zoom, scroll to move</div>';
}
function thumb(d) {
  const keep = DG.cur; DG.cur = d.id; const s = exportSvg(); DG.cur = keep;
  return s ? s.replace(/^<svg [^>]*viewBox="([^"]+)"/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="$1" preserveAspectRatio="xMidYMid meet" style="width:100%;height:120px"') : '<div class="tiny muted" style="height:120px;display:flex;align-items:center;justify-content:center">empty</div>';
}
/* ── keeping your diagrams: where they are saved, the versions kept, what was deleted ── */
const hm = t => { const x = new Date(t); return x.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' + x.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
function savedTxt() {
  const st = window.KDESK && KDESK.status ? KDESK.status() : null;
  if (!st || !st.served) return '<b style="color:var(--warn)" title="Open the finder with “Open Jesus Kant Works Finder.command” (http://localhost:8765) to save to your Mac">⚠ Saved in this browser only: the finder was opened as a file</b>';
  if (!st.disk) return '<span class="muted">(a test page: not saved)</span>';
  if (st.saveErr) return '<b style="color:var(--warn)" title="' + html(st.saveErr) + '">⚠ Not yet saved to your Mac: ' + html(st.saveErr) + '. Kept in this browser; trying again every 15 s</b>';
  if (st.dirty) return '<span class="muted">Saving…</span>';
  return st.savedAt ? '<span style="color:#3d6b35" title="research/store.json, and research/diagrams/ (this diagram as its own file, with its earlier versions)">✓ Saved on your Mac · ' + new Date(st.savedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) + '</span>' : '<span class="muted">Saving…</span>';
}
document.addEventListener('desk-saved', () => { const el = document.getElementById('dgsaved'); if (el) el.innerHTML = savedTxt(); });
document.addEventListener('desk-dgs', e => {     // a newer copy came from another tab or window
  if (S.tab !== 'diagrams' || DG.editing || DG.drag || DG.quiz) return;
  if (!DG.cur || e.detail.includes(DG.cur)) { if (DG.cur) { DG.hist = []; DG.fut = []; } draw(); }
});
async function drawVersions() {
  const v = document.getElementById('v-diagrams'), id = DG.vers.id, d = store().find(x => x.id === id) || {};
  v.innerHTML = '<div class="help" style="max-width:820px"><div class="small"><span class="lnk" data-dg="vback" style="cursor:pointer;color:var(--acc)">← back</span></div><h2>Versions of “' + html(d.title || '') + '”</h2>' +
    '<p class="small muted">Kept on your Mac, in research/diagrams/versions/: one for every ten minutes in which you changed the diagram, all of them, never thinned out. Restoring one can be undone (⌘Z); “As a new diagram” leaves this one as it is.</p><div id="dgvlist" class="small">Looking…</div></div>';
  let L = [];
  try { L = (await fetch('/api/dgversions?id=' + encodeURIComponent(id)).then(r => r.json())).versions || []; } catch (e) { }
  const el = document.getElementById('dgvlist'); if (!el) return;
  el.innerHTML = !L.length ? 'No versions kept yet (they are kept from today, 24 November 2026, on; the daily copies in research/backups/ go back further).' :
    '<table style="border-collapse:collapse;width:100%">' + L.map((x, i) => '<tr style="border-top:1px solid var(--line)"><td style="padding:5px 6px">' + (x.at ? hm(x.at) : html(x.f)) + (i === 0 ? ' <span class="tiny muted">(latest)</span>' : '') + '</td><td>' + html(x.title || '') + '</td><td class="muted">' + x.nodes + ' boxes, ' + x.edges + ' arrows</td>' +
      '<td style="text-align:right;white-space:nowrap"><button class="btn sm" data-dgver="' + html(x.f) + '" data-how="restore">Restore</button> <button class="btn sm" data-dgver="' + html(x.f) + '" data-how="copy">As a new diagram</button></td></tr>').join('') + '</table>';
}
async function useVersion(f, how) {
  const id = DG.vers.id; let x;
  try { const r = await fetch('/api/dgversion?id=' + encodeURIComponent(id) + '&f=' + encodeURIComponent(f)); if (!r.ok) throw 0; x = await r.json(); } catch (e) { toast('That version could not be read'); return; }
  if (how === 'copy') {
    const n = blank((x.title || 'Untitled diagram') + ' (' + hm(x.at || Date.now()) + ')', { nodes: x.nodes || [], edges: x.edges || [], view: x.view || { x: 40, y: 40, z: 1 }, proj: x.proj || '' });
    DG.vers = null; DG.cur = n.id; DG.hist = []; DG.fut = []; save(); draw(); toHash(); setTimeout(fit, 30); toast('Made a new diagram from that version'); return;
  }
  let d = store().find(y => y.id === id); if (!d) return;
  if (d.del) { delete d.del; delete d.delAt; }
  DG.vers = null; DG.cur = id; snap(); d.nodes = x.nodes || []; d.edges = x.edges || []; if (x.title) d.title = x.title;
  DG.sel.clear(); DG.selE = null; save(); draw(); toHash(); setTimeout(fit, 30); toast('Restored the version of ' + hm(x.at || Date.now()) + ' (⌘Z undoes it)');
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dgver]'); if (b) { useVersion(b.dataset.dgver, b.dataset.how); return; }
  const r = e.target.closest && e.target.closest('[data-dgrestore]');
  if (r) { const d = store().find(x => x.id === r.dataset.dgrestore); if (d) { delete d.del; delete d.delAt; d.at = Date.now(); DG.cur = d.id; DG.hist = []; DG.fut = []; if (window.KDESK) KDESK.persist(true); draw(); toHash(); setTimeout(fit, 30); toast('Restored “' + d.title + '”'); } return; }
  const vv = e.target.closest && e.target.closest('[data-dgvers]'); if (vv) { DG.vers = { id: vv.dataset.dgvers, back: null }; drawVersions(); return; }
});
function drawDeleted() {
  const X = store().filter(d => d.del && d.nodes).sort((a, b) => (b.delAt || b.at || 0) - (a.delAt || a.at || 0));
  if (!X.length) return '';
  return '<details style="margin-top:22px"><summary class="small muted" style="cursor:pointer">Deleted diagrams (' + X.length + '): kept, so that you can restore them</summary><div class="small" style="margin-top:6px">' +
    X.map(d => '<div style="padding:4px 0;border-top:1px solid var(--line)"><b>' + html(d.title) + '</b> <span class="muted">· ' + (d.nodes || []).length + ' boxes · deleted ' + hm(d.delAt || d.at) + '</span> <button class="btn sm" data-dgrestore="' + d.id + '">Restore</button> <button class="btn sm" data-dgvers="' + d.id + '">Versions</button></div>').join('') + '</div></details>';
}
function drawList() {
  const L = list(), P2 = window.KDESK ? KDESK.D.projects || [] : [];
  return '<div class="help" style="max-width:none"><h2>Diagrams</h2><p class="small muted" style="max-width:760px">Draw what you are learning as you read: the text stays open on the right, your diagram in the middle. Every box can be tied to the passage it comes from. Drawing a division, a table or an argument yourself is a way of testing whether you have understood it; <b>Practise</b> then hides the words of your diagram so you can rebuild it from memory. Nothing is drawn for you.</p>' +
    '<button class="btn pri" data-dg="new">New diagram</button>' +
    (L.length ? '<div class="dggrid">' + L.map(d => '<div class="dgcard" data-dgopen="' + d.id + '"><div class="dgth">' + thumb(d) + '</div><b>' + html(d.title) + '</b><div class="tiny muted">' + d.nodes.length + ' boxes · ' + new Date(d.at).toISOString().slice(0, 10) +
      (d.proj ? ' · ' + html((P2.find(p => p.id === d.proj) || {}).name || '') : '') + ((d.log || []).length ? ' · practised ' + d.log.length + '×' : '') + '</div></div>').join('') + '</div>' : '<p class="small" style="margin-top:12px">No diagrams yet.</p>') + drawDeleted() +
    '<p class="tiny muted" style="margin-top:18px">Where your diagrams are kept: on this Mac only, in the finder’s folder: research/store.json with the rest of your research (and a dated copy each day in research/backups/), and each diagram as its own file in research/diagrams/, with a version for every ten minutes of work in research/diagrams/versions/ (open one with <b>Versions</b> in a diagram). <span id="dgsaved">' + savedTxt() + '</span></p></div>';
}
function drawNew() {
  const tocs = Object.entries(KS.toc || {}), A = ((window.KDESK && KDESK.D.ws && KDESK.D.ws.args) || []);
  const t = DG.newer.toc || 'KrV', T = KS.toc[t];
  return '<div class="help" style="max-width:none"><div class="small"><span class="lnk" data-dg="list" style="cursor:pointer;color:var(--acc)">← all diagrams</span></div><h2>A new diagram</h2><div class="dggrid">' +
    TPL.map(([k, l, s]) => '<div class="dgcard' + (k === 'heads' || k === 'arg' ? ' wide2' : '') + '"' + (k === 'heads' || k === 'arg' ? '' : ' data-dgtpl="' + k + '"') + '><b>' + l + '</b><div class="tiny muted" style="margin-top:3px">' + s + '</div>' +
      (k === 'heads' ? '<div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap"><select id="dgtoc">' + tocs.map(([x, T]) => '<option value="' + x + '"' + (x === t ? ' selected' : '') + '>' + html(T.work || x) + '</option>').join('') + '</select>' +
        '<select id="dghead" style="max-width:100%">' + (T ? T.items.map((it, i) => it[0] <= 2 ? '<option value="' + i + '">' + '  '.repeat(it[0]).replace(/ /g, ' ') + html((it[2] || it[1]).slice(0, 80)) + '</option>' : '').join('') : '') + '</select><button class="btn sm pri" data-dg="mkheads">Make</button></div>' : '') +
      (k === 'arg' ? (A.length ? '<div style="margin-top:6px;display:flex;gap:4px"><select id="dgarg">' + A.map(a => '<option value="' + a.id + '">' + html(a.title || 'Untitled') + '</option>').join('') + '</select><button class="btn sm pri" data-dg="mkarg">Make</button></div>' : '<div class="tiny" style="margin-top:6px">You have no reconstructions yet (Apparatus → Arguments).</div>') : '') +
      '</div>').join('') + '</div></div>';
}

/* ── events ── */
const PT = (e, d) => { const r = document.getElementById('dgwrap').getBoundingClientRect(), v = d.view; return { sx: e.clientX - r.left, sy: e.clientY - r.top, x: (e.clientX - r.left - v.x) / v.z, y: (e.clientY - r.top - v.y) / v.z }; };
document.addEventListener('pointerdown', e => {
  const w = e.target.closest && e.target.closest('#dgwrap'); if (!w || e.button !== 0 || e.target.classList.contains('dgedit') || e.target.closest('#dgpick,#dglegend')) return;
  if (DG.pick) closePick();
  const d = cur(); if (!d) return; const pt = PT(e, d), now = Date.now();
  const hnd = e.target.closest('[data-h]'), rz = e.target.closest('[data-rz]'), rf = e.target.closest('[data-ref]'), ng = e.target.closest('.dgn'), eg = e.target.closest('.dge');
  try { w.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
  if (document.activeElement && document.activeElement.blur && document.activeElement !== document.body) document.activeElement.blur();
  const bd = e.target.closest('[data-bend]');
  if (bd && !DG.quiz) { DG.drag = { kind: 'bend', id: bd.dataset.bend, before: JSON.stringify({ nodes: d.nodes, edges: d.edges }) }; return; }
  if (hnd && !DG.quiz) { DG.drag = { kind: 'link', from: hnd.dataset.h, px: pt.x, py: pt.y }; return; }
  if (rz && !DG.quiz) { const n = byId(rz.dataset.rz); DG.drag = { kind: 'resize', id: n.id, w0: n.w, h0: G.get(n.id).h, x0: pt.x, y0: pt.y, before: JSON.stringify({ nodes: d.nodes, edges: d.edges }) }; return; }
  if (rf) { DG.drag = { kind: 'ref', id: rf.dataset.ref, x0: pt.sx, y0: pt.sy }; return; }
  if (ng) {
    const id = ng.dataset.n, dbl = now - DG.last.t < 380 && DG.last.id === id; DG.last = { t: now, id };
    if (DG.quiz) { if (DG.quiz.hide.has(id)) edit(id); return; }
    if (dbl) { DG.sel = new Set([id]); render(); setTimeout(() => edit(id), 0); return; }
    if (e.shiftKey || e.metaKey) { DG.sel.has(id) ? DG.sel.delete(id) : DG.sel.add(id); } else if (!DG.sel.has(id)) DG.sel = new Set([id]);
    DG.selE = null;
    // a frame carries the boxes inside it
    const ids = new Set(DG.sel);
    for (const fid of [...ids]) { const f = byId(fid); if (f && f.shape === 'frame') { const gf = G.get(f.id); d.nodes.forEach(n => { if (n.shape !== 'frame') { const g = G.get(n.id); const cx = n.x + n.w / 2, cy = n.y + g.h / 2; if (cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + gf.h) ids.add(n.id); } }); } }
    DG.drag = { kind: 'move', ids: [...ids], x0: pt.x, y0: pt.y, orig: [...ids].map(i => { const n = byId(i); return [n.x, n.y]; }), moved: false, before: JSON.stringify({ nodes: d.nodes, edges: d.edges }) };
    render(); return;
  }
  if (eg && DG.quiz) { const id = eg.dataset.e; if (DG.quiz.hideE.has(id) && !DG.quiz.checked) openPick(id, true); return; }
  if (eg && !DG.quiz) { const id = eg.dataset.e, dbl = now - DG.last.t < 380 && DG.last.id === id; DG.last = { t: now, id }; DG.selE = id; DG.sel.clear(); render(); if (dbl) setTimeout(() => editEdge(id), 0); return; }
  const dbl = now - DG.last.t < 380 && DG.last.id === '_bg'; DG.last = { t: now, id: '_bg' };
  if (dbl && !DG.quiz) { snap(); const n = newNode(d, pt.x - 85, pt.y - 21); DG.sel = new Set([n.id]); DG.selE = null; save(); renderNow(); edit(n.id, true); return; }
  if (e.shiftKey && !DG.quiz) { DG.drag = { kind: 'band', x0: pt.x, y0: pt.y, px: pt.x, py: pt.y }; return; }
  DG.sel.clear(); DG.selE = null; DG.drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: d.view.x, vy: d.view.y }; render();
});
document.addEventListener('pointermove', e => {
  const D = DG.drag; if (!D) return; const d = cur(); if (!d) return; const pt = PT(e, d);
  if (D.kind === 'pan') { d.view.x = D.vx + e.clientX - D.sx; d.view.y = D.vy + e.clientY - D.sy; render(); }
  else if (D.kind === 'move') {
    const dx = pt.x - D.x0, dy = pt.y - D.y0; if (Math.abs(dx) + Math.abs(dy) > 2) D.moved = true; if (!D.moved) return;
    const sn = e.altKey ? 1 : 10;
    D.ids.forEach((id, k) => { const n = byId(id); if (n) { n.x = Math.round((D.orig[k][0] + dx) / sn) * sn; n.y = Math.round((D.orig[k][1] + dy) / sn) * sn; } }); render();
  }
  else if (D.kind === 'resize') { const n = byId(D.id); n.w = Math.max(60, Math.round(D.w0 + pt.x - D.x0)); if (n.shape === 'frame') n.h = Math.max(60, Math.round(D.h0 + pt.y - D.y0)); render(); }
  else if (D.kind === 'link' || D.kind === 'band') { D.px = pt.x; D.py = pt.y; render(); }
  else if (D.kind === 'bend') { const ed = d.edges.find(x => x.id === D.id); if (!ed) return; const b0 = ed.bend; ed.bend = 0; const g = edgeGeo(d, ed); ed.bend = b0;
    let b = (pt.x - g.mx) * g.nx + (pt.y - g.my) * g.ny; if (Math.abs(b) < 6) b = 0; ed.bend = Math.round(b); D.moved = true; render(); }
});
document.addEventListener('pointerup', e => {
  const D = DG.drag; if (!D) return; DG.drag = null; const d = cur(); if (!d) return; const pt = PT(e, d);
  if (D.kind === 'move' && D.moved) { DG.hist.push(D.before); DG.fut = []; save(); }
  if (D.kind === 'resize' || (D.kind === 'bend' && D.moved)) { DG.hist.push(D.before); DG.fut = []; save(); }
  if (D.kind === 'ref') { if (Math.abs(pt.sx - D.x0) + Math.abs(pt.sy - D.y0) < 5) { const n = byId(D.id); if (n && n.ref) openRef(n.ref); } }
  if (D.kind === 'link') {
    const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest && el.closest('.dgn');
    snap();
    const rl = DG.arel === 'ask' ? '' : DG.arel;
    if (t && t.dataset.n !== D.from) { const ne = newEdge(d, D.from, t.dataset.n, rl ? { rel: rl } : {}); save(); if (ne) { DG.selE = ne.id; DG.sel.clear(); renderNow(); if (DG.arel === 'ask') openPick(ne.id); } return; }
    else if (!t) { const a = byId(D.from), n = newNode(d, pt.x, pt.y - 21, { color: a.shape === 'frame' ? '' : a.color }); const ne = newEdge(d, D.from, n.id, rl ? { rel: rl } : {}); DG.sel = new Set([n.id]); save(); renderNow(); edit(n.id, true, DG.arel === 'ask' && ne ? () => { if (cur() && cur().edges.includes(ne) && byId(n.id)) openPick(ne.id); } : null); return; }
    save();
  }
  if (D.kind === 'band') { const x0 = Math.min(D.x0, pt.x), x1 = Math.max(D.x0, pt.x), y0 = Math.min(D.y0, pt.y), y1 = Math.max(D.y0, pt.y); DG.sel = new Set(d.nodes.filter(n => n.x >= x0 && n.x + n.w <= x1 && n.y >= y0 && n.y + G.get(n.id).h <= y1).map(n => n.id)); }
  render();
});
document.addEventListener('wheel', e => {
  const w = e.target.closest && e.target.closest('#dgwrap'); if (!w) return; const d = cur(); if (!d) return; e.preventDefault();
  const r = w.getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
  else { d.view.x -= e.deltaX; d.view.y -= e.deltaY; render(); }
}, { passive: false });
document.addEventListener('keydown', e => {
  if (S.tab !== 'diagrams' || !cur() || DG.editing) return;
  const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)) return;
  const k = e.key, m = e.metaKey || e.ctrlKey, d = cur();
  if (DG.quiz) { if (k === 'Escape') { if (DG.pick) closePick(); else { DG.quiz = null; draw(); } } return; }
  if (m && k.toLowerCase() === 'z') { e.preventDefault(); undo(!e.shiftKey); return; }
  if (m && k.toLowerCase() === 'y') { e.preventDefault(); undo(false); return; }
  if (m && k.toLowerCase() === 'd') { e.preventDefault(); dup(); return; }
  if (m && k.toLowerCase() === 'a') { e.preventDefault(); DG.sel = new Set(d.nodes.map(n => n.id)); render(); return; }
  if (m) return;
  if (k === 'Tab' && DG.sel.size === 1) { e.preventDefault(); addChild(e.shiftKey ? 'right' : 'down'); return; }
  if (k === 'Enter' && DG.sel.size === 1) { e.preventDefault(); if (e.shiftKey) edit([...DG.sel][0]); else addSibling(); return; }
  if (k === 'F2' && DG.sel.size === 1) { e.preventDefault(); edit([...DG.sel][0]); return; }
  if ((k === 'Backspace' || k === 'Delete') && (DG.sel.size || DG.selE)) { e.preventDefault(); del(); return; }
  if (k === 'Escape') { if (DG.pick) { closePick(); return; } if (DG.trace || DG.hl) { DG.trace = null; DG.hl = null; render(); return; } DG.sel.clear(); DG.selE = null; render(); return; }
  if ((k === 'r' || k === 'R') && DG.selE) { e.preventDefault(); openPick(DG.selE); return; }
  if (k === 'f' || k === 'F') { fit(DG.sel.size ? d.nodes.filter(n => DG.sel.has(n.id)) : null); return; }
  if (k === '+' || k === '=') { zoom(1.2); return; } if (k === '-') { zoom(1 / 1.2); return; }
  const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (mv && DG.sel.size) { e.preventDefault(); snap(); const s = e.shiftKey ? 50 : 10; d.nodes.forEach(n => { if (DG.sel.has(n.id)) { n.x += mv[0] * s; n.y += mv[1] * s; } }); save(); render(); }
});
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('#v-diagrams [data-dg],#seltool [data-dgsel]')) e.preventDefault(); });   // keep the reader's selection
document.addEventListener('click', e => {
  const c = e.target.closest && e.target.closest('[data-dgopen]'); if (c) { DG.cur = c.dataset.dgopen; DG.sel.clear(); DG.selE = null; DG.hist = []; DG.fut = []; DG.quiz = null; draw(); toHash(); setTimeout(() => { const d = cur(); if (d && d.nodes.length) fit(); }, 30); return; }
  const tp = e.target.closest && e.target.closest('[data-dgtpl]'); if (tp) { fromTemplate(tp.dataset.dgtpl); toHash(); return; }
  if (e.target.closest && e.target.closest('[data-dgsel]')) { const t = seltool.text || selInReader(); document.getElementById('seltool').style.display = 'none'; if (t) addQuote(t); return; }
  const rc = e.target.closest && e.target.closest('[data-dgrel]'); if (rc) { const eid = DG.pick ? DG.pick.e : DG.selE; if (eid) setRel(eid, rc.dataset.dgrel); return; }
  const qa = e.target.closest && e.target.closest('[data-dgqa]'); if (qa && DG.quiz && DG.pick) { DG.quiz.ansE[DG.pick.e] = qa.dataset.dgqa; closePick(); render(); return; }
  const b = e.target.closest && e.target.closest('[data-dg]'); if (!b) return;
  const a = b.dataset.dg, d = cur();
  if (a === 'list') { DG.cur = null; DG.newer = null; DG.quiz = null; DG.vers = null; draw(); toHash(); return; }
  if (a === 'vback') { DG.vers = null; draw(); return; }
  if (a === 'vers' && d) { if (window.KDESK && KDESK.saveNow) KDESK.saveNow(); DG.vers = { id: d.id }; setTimeout(drawVersions, 300); return; }
  if (a === 'new') { DG.newer = { toc: 'KrV' }; draw(); return; }
  if (a === 'mkheads') { fromTemplate('heads', { toc: document.getElementById('dgtoc').value, at: document.getElementById('dghead').value }); toHash(); return; }
  if (a === 'mkarg') { fromTemplate('arg', { arg: document.getElementById('dgarg').value }); toHash(); return; }
  if (!d) return;
  const sel = d.nodes.filter(n => DG.sel.has(n.id));
  if (a.startsWith('add:')) {
    const sh = a.slice(4), w = document.getElementById('dgwrap'), v = d.view; snap();
    const x = (w.clientWidth / 2 - v.x) / v.z - 90 + (d.nodes.length % 5) * 20, y = (w.clientHeight / 3 - v.y) / v.z + (d.nodes.length % 5) * 20;
    const n = newNode(d, x, y, sh === 'frame' ? { shape: 'frame', w: 320, h: 240, text: '' } : sh === 'title' ? { shape: 'title', w: 320 } : { shape: sh, w: sh === 'note' ? 200 : 170 });
    DG.sel = new Set([n.id]); DG.selE = null; save(); renderNow(); const hint = d.nodes.length === 1 && document.querySelector('.dghint'); if (hint) hint.remove(); edit(n.id, true); return;
  }
  if (a === 'quote') { const t = seltool.text || selInReader(); if (!t) { toast('Select words in the reader first'); return; } addQuote(t); return; }
  if (a === 'undo') return undo(true); if (a === 'redo') return undo(false);
  if (a.startsWith('lay:')) return layout(a.slice(4));
  if (a === 'fit') return fit(); if (a === 'zin') return zoom(1.2); if (a === 'zout') return zoom(1 / 1.2);
  if (a === 'wide') { DG.wide = !DG.wide; draw(); return; }
  if (a === 'qall' || a === 'qagain') return practise('all'); if (a === 'qhalf') return practise('half'); if (a === 'qarrows') return practise('arrows');
  if (a === 'pickclose') return closePick();
  if (a === 'erel' && DG.selE) return openPick(DG.selE);
  if (a === 'relnone') { const eid = DG.pick ? DG.pick.e : DG.selE; if (eid) setRel(eid, ''); return; }
  if (a.startsWith('trace:') && sel.length === 1) return trace(sel[0].id, a.slice(6));
  if (a === 'trclear') { DG.trace = null; DG.hl = null; render(); return; }
  if (a.startsWith('hl:')) { const l = a.slice(3); DG.trace = null; DG.hl = DG.hl === l ? null : l; render(); return; }
  if (a === 'legend') { DG.legend = DG.legend === false; draw(); return; }
  if (a === 'eauto' && d.edges.find(x => x.id === DG.selE)) { snap(); delete d.edges.find(x => x.id === DG.selE).bend; save(); render(); return; }
  if (a === 'qcheck') return check(); if (a === 'qend') { DG.quiz = null; draw(); return; }
  if (a === 'del') return del(); if (a === 'dup') return dup();
  if (a === 'deld') { if (confirm('Delete the diagram “' + d.title + '”? (You can restore it from “Deleted diagrams” at the foot of the list.)')) { d.del = true; d.delAt = d.at = Date.now(); DG.cur = null; if (window.KDESK) KDESK.persist(); draw(); toHash(); } return; }
  if (a.startsWith('col:')) { snap(); sel.forEach(n => n.color = a.slice(4)); save(); render(); return; }
  if (a === 'link' && sel.length === 1) { const p = curPage(); if (!p) return; snap(); sel[0].ref = refOf(p, seltool.text || selInReader() || ''); save(); render(); toast('Tied to ' + sel[0].ref.lab); return; }
  if (a === 'unref' && sel.length === 1) { snap(); delete sel[0].ref; save(); render(); return; }
  if (a === 'openref' && sel.length === 1 && sel[0].ref) return openRef(sel[0].ref);
  const ed = d.edges.find(x => x.id === DG.selE);
  if (a.startsWith('es:') && ed) { snap(); ed.style = a.slice(3); save(); render(); return; }
  if (a === 'elabel' && ed) return editEdge(ed.id);
  if (a === 'erev' && ed) { snap(); [ed.a, ed.b] = [ed.b, ed.a]; save(); render(); return; }
});
document.addEventListener('change', e => {
  const t = e.target, d = cur(); if (!t || !d) return;
  if (t.id === 'dgshape') { snap(); d.nodes.forEach(n => { if (DG.sel.has(n.id)) { n.shape = t.value; if (t.value === 'frame' && !n.h) { n.w = Math.max(n.w, 300); n.h = 220; } } }); save(); render(); }
  if (t.id === 'dgproj') { d.proj = t.value; save(); }
  if (t.id === 'dgarel') { DG.arel = t.value; LSS('arel', t.value); }
  if (t.id === 'dgexp') {
    const v = t.value; t.value = '';
    if (v === 'svg') download(fname(d) + '.svg', exportSvg(), 'image/svg+xml');
    if (v === 'png') png();
    if (v === 'md') download(fname(d) + '.md', outline(), 'text/markdown');
    if (v === 'sent') download(fname(d) + '-arrows.md', '# ' + d.title + ': what the arrows say\n\n' + (sentences(d) || '(no arrows yet)') + '\n', 'text/markdown');
    if (v === 'print') { const w = window.open('', '_blank'); if (w) { w.document.write('<title>' + html(d.title) + '</title><body style="margin:20px"><h2 style="font-family:Georgia">' + html(d.title) + '</h2>' + exportSvg().replace('<svg ', '<svg style="max-width:100%;height:auto" ') + '</body>'); w.document.close(); setTimeout(() => w.print(), 300); } }
  }
});
document.addEventListener('change', e => { if (e.target && e.target.id === 'dgtoc' && DG.newer) { DG.newer.toc = e.target.value; draw(); } });
document.addEventListener('input', e => { const t = e.target, d = cur(); if (t && t.id === 'dgtitle' && d) { d.title = t.value; save(); }
  if (t && t.id === 'dgbadge' && d && DG.sel.size === 1) { const n = byId([...DG.sel][0]); if (n) { n.badge = t.value.trim().slice(0, 12); if (!n.badge) delete n.badge; save(); DG.noInsp = true; renderNow(); DG.noInsp = false; } } });
document.addEventListener('keydown', e => { const t = e.target; if (t && t.classList && t.classList.contains('dgrelin') && e.key === 'Enter') { e.preventDefault(); ownRel(t.value); } if (t && t.id === 'dgbadge' && (e.key === 'Enter' || e.key === 'Escape')) t.blur(); });

/* the tab, the address, the reader, the selection tool, help */
const _show = window.showTab;
window.showTab = function (t) { if (t !== 'diagrams') { const m = document.querySelector('main'); if (m) m.classList.remove('dgwide'); } _show(t); if (t === 'diagrams') draw(); };
const _toHash = window.toHash;
window.toHash = function () {
  _toHash(); if (S.tab !== 'diagrams' || !DG.cur) return;
  const h = new URLSearchParams(location.hash.slice(1)); h.set('dg', DG.cur);
  history.replaceState(null, '', '#' + h.toString().replace(/%3A/g, ':').replace(/%2C/g, ','));
};
{ const h = new URLSearchParams(location.hash.slice(1)); if (h.get('dg')) DG.cur = h.get('dg'); }
document.addEventListener('desk-loaded', () => { if (S.tab === 'diagrams') draw(); });
const _open = window.openPage;
window.openPage = function (p, hl) {
  _open(p, hl);
  const rh = document.querySelector('#reader .rhead'); if (!rh || rh.querySelector('.dgcrumb')) return;
  const on = list().filter(d => d.nodes.some(n => n.ref && n.ref.v === p.v && (n.ref.pdf === p.pdf || n.ref.pg === p.pg)));
  if (on.length) rh.insertAdjacentHTML('beforeend', '<div class="tiny dgcrumb" style="margin-top:3px">◇ In your diagrams: ' + on.map(d => '<span class="lnk" data-dgopen="' + d.id + '" data-dgtab="1" style="cursor:pointer;color:var(--acc)">' + html(d.title) + '</span>').join(' · ') + '</div>');
};
document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('[data-dgtab]'); if (c && S.tab !== 'diagrams') showTab('diagrams'); }, true);
{ const s = document.getElementById('seltool'); if (s) s.insertAdjacentHTML('beforeend', '<button data-dgsel="1" title="Put the selected words into your diagram as a quotation tied to this page">To diagram</button>'); }
const _help = window.drawHelp;
window.drawHelp = function () {
  _help(); const h = document.getElementById('v-help'); if (!h || h.querySelector('#dghelp')) return;
  h.insertAdjacentHTML('beforeend', '<div id="dghelp" class="help" style="max-width:760px"><h2>Diagrams</h2><ul class="small" style="line-height:1.6">' +
    '<li><b>Draw as you read.</b> The text stays on the right, your diagram in the middle (Hide left panel gives it more room). Double-click the sheet for a box; with a box selected, <b>Tab</b> puts a box below it (a member of a division), <b>⇧Tab</b> one to its right, <b>Enter</b> a sibling; drag the small circle on a box to another to connect them, or onto empty space for a new box. </li>' +
    '<li><b>Say what each arrow means.</b> When you connect two boxes the finder asks what the arrow says: <i>depends on, needs, only because, only if, is possible only through, presupposes, is a condition of, makes possible; arises out of, is produced by, is an act of, combines, unifies, accompanies; therefore, is a premise of, is shown by; is a kind of, falls under, stands under, is part of, is given in, is thought through, applies to; excludes, contrasts with, limits; is the same as</i>, or your own words, which are kept for all your diagrams. Each kind has its colour and its head. Read an arrow as a sentence from the box it leaves to the box it reaches (the panel under the sheet spells it out; ⇄ reverses it). “New arrows say” sets what new arrows say, or asks each time; R changes a selected arrow; a note goes under it (B 132); drag its small circle to bend it. Number boxes (§ 16, 3) in the box’s panel.</li>' +
    '<li><b>Read your map.</b> With a box selected, <b>what it rests on</b> follows your arrows of grounds, conditions, origin and argument to everything it depends on (and what that depends on), <b>what rests on it</b> the other way; the legend shows only the arrows of one kind. Export <b>What the arrows say</b> lists your map as sentences, to check against the text or to write from.</li>' +
    '<li><b>Tie boxes to the text.</b> Select words in the reader and choose <b>To diagram</b>: they come in as a quotation with its reference. Any box can be tied to the page you are reading; its reference (B 130) opens the page again, and the page shows ◇ which of your diagrams use it.</li>' +
    '<li><b>Start from structure, not content:</b> an empty division, Kant’s table form (four titles, three moments each, in his cross), a chain of steps, a contrast, the headings of a section (Kant’s own, with pages), or one of your reconstructions.</li>' +
    '<li><b>Practise.</b> <i>Practise boxes</i> hides the words of your boxes (all, or half at random); write each from memory, then Check: the originals come back with yours beneath. <i>Practise arrows</i> hides what your arrows say: choose each from memory (how does § 17 stand to § 16?). Recalling is what fixes it: practise a diagram again a few days later rather than rereading it.</li>' +
    '<li><b>Keep.</b> Export as PNG or SVG (for slides, papers, Word), as an outline in Markdown with references, or print. Diagrams are saved with your research and can belong to a project.</li></ul></div>');
};
document.head.insertAdjacentHTML('beforeend', '<style>' +
  'main.dgwide{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}main.dgwide.noreader{grid-template-columns:1fr 0}main.dgwide #side{display:none}' +
  '#v-diagrams .dgbar{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:6px}#v-diagrams .dgbar select,#dginsp select{width:auto!important;flex:none}#v-diagrams .dgq{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 8px}' +
  '.dgsep{width:1px;height:18px;background:var(--line);margin:0 3px;display:inline-block;vertical-align:middle}' +
  '#dgwrap{position:relative;height:calc(100vh - 262px);min-height:360px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background-color:#fffdf8;background-image:radial-gradient(circle,rgba(90,70,40,.16) 1px,transparent 1.3px);touch-action:none}' +
  '#dgsvg{width:100%;height:100%;display:block;user-select:none;-webkit-user-select:none}#dgsvg .dgn{cursor:move}#dgsvg .dge{cursor:pointer}' +
  '.dgedit{position:absolute;z-index:3;border:2px solid var(--acc);border-radius:8px;padding:6px 8px;font-family:var(--serif);background:#fff;resize:both;box-shadow:0 4px 16px rgba(0,0,0,.15);line-height:1.3}' +
  '.dghint{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);max-width:470px;text-align:center;color:var(--mute);font-size:14px;line-height:1.5;pointer-events:none}' +
  '.dgins{padding:6px 2px;display:flex;flex-wrap:wrap;gap:5px;align-items:center}.dgins .chip{cursor:pointer;min-width:26px;text-align:center}' +
  '.dgsw{display:inline-block;width:18px;height:18px;border-radius:50%;border:2px solid;cursor:pointer;vertical-align:middle}.dgsw.on{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--acc)}' +
  '.dggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:12px}.dgcard{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:9px 11px;cursor:pointer}.dgcard:hover{border-color:var(--acc)}.dgcard.wide2{cursor:default;grid-column:span 2}.dgth{background:#fffdf8;border:1px solid var(--line2);border-radius:6px;margin-bottom:6px;overflow:hidden}' +
  '@media (max-width:1100px){.dgcard.wide2{grid-column:span 1}}' +
  '.dgrel{display:inline-block;padding:1px 8px;margin:2px 3px 2px 0;border-radius:12px;border:1px solid var(--c);color:var(--c);cursor:pointer;font-style:italic;font-size:13.5px;font-family:var(--serif);background:#fff}.dgrel:hover{background:color-mix(in srgb,var(--c) 12%,#fff)}.dgrel.on{background:var(--c);color:#fff}' +
  '.dgrrow{margin:1px 0;display:flex;flex-wrap:wrap;align-items:center}.dgrf{display:inline-block;width:170px;flex:none;font:.6rem var(--cz);letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}.dgrels{padding:4px 2px 8px}' +
  '#dgpick{position:absolute;z-index:4;background:#fffdf8;border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:9px 11px;width:min(640px,92%);max-height:78%;overflow:auto}' +
  '.dglegend{position:absolute;right:8px;top:8px;z-index:2;background:rgba(255,253,248,.95);border:1px solid var(--line);border-radius:8px;padding:5px 9px;font-size:13px;max-width:260px;font-family:var(--serif)}.dglegend div[data-dg]{cursor:pointer;padding:1px 3px;border-radius:5px}.dglegend div[data-dg]:hover,.dglegend div.on{background:var(--card)}' +
  '.dgsent{font-family:var(--serif);font-size:14.5px}.dgstat{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:4px 8px;margin-top:4px}' +
  '</style>');
window.KDG = { relOf, trace, openPick, setRel, sentences, RELS, abAt, DG, cur, list, fromTemplate, addQuote, layout, practise, check, exportSvg, outline, render: renderNow, draw, edit, newNode, newEdge, fit };
})();

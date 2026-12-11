/* ═══════════════════════════════════════════════════════════════════════════
   TERMS: DEFINITIONS AND EXAMPLES, CLEAREST FIRST (9 Dec. 2026)
   For a term (opposita, Realgrund, Schema …), every place in the corpus where its German and Latin forms occur:
     1. the forms: the word as typed, its stem (opposit*), and the forms the term index gives for the terms that
        match it; each a chip to switch off or on, with the passages it finds;
     2. every passage (cut at sentence ends, Kant's text as the page prints it) is read by Claude on this Mac, in
        batches of 20 (server.py /api/clear; cached, so a term is read only once): does Kant define the term, give
        an example of it, both, characterize it, or only use it; how clearly (1–5); where the defining or example
        sentences begin and end;
     3. the passages that define, exemplify or characterize are shown whole, in Kant's words, clearest first; the
        sentences Claude points to are marked. No summaries: the order is Claude's, the words are Kant's.
   Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const DX = { q: '', forms: [], st: null, inq: '' };
const LIMIT = 2500;                              // passages read per run (all, for most terms); "Read the rest" goes on (cached)
const KIND = { DX: 'definition and example', D: 'definition', X: 'example', C: 'characterization' };
const KRANK = { DX: 0, D: 1, X: 2, C: 3 };
const SRC = { pub: ['published', '#5b3a1e'], refl: ['note (Reflexion)', '#b8860b'], letter: ['letter', '#2f5d8a'], lect: ['lecture transcript (students’ notes)', '#3d6b35'], draft: ['draft, Nachlass', '#7a6a5a'] };
let filt = { src: new Set(Object.keys(SRC)), k: new Set(['DX', 'D', 'X', 'C']) };

const low = s => String(s || '').toLowerCase().normalize('NFC');
const quoteF = f => /\s/.test(f) && !/^".*"$/.test(f) ? '"' + f + '"' : f;
const dateLabel = d => !d ? 'undated' : d.from === d.to ? String(d.from) : 'ca. ' + d.from + '–' + d.to;
function stem(w) {
  if (/[\s*"\/]/.test(w)) return '';
  const s = w.replace(/(ionibus|ionum|ionis|ionem|ione|iones|orum|arum|ibus|io|um|us|ae|am|is|es|em|a|o|e|i|ungen|ung|en|er|es|em|e|t)$/i, '');
  return s.length >= 5 && s !== w ? s + '*' : '';
}
/* the forms to search: the word, its stem, and the forms of the matching terms in the index; forms the stem already
   finds are left out; the index's other forms and the words Claude gives for the idea (server.py /api/meaning) are
   offered switched off; any form can be added by hand */
/* the German participle of a verbal noun: Entgegensetzung → entgegengesetzt*, Vorstellung → vorgestellt* */
function participle(f) {
  const m = /^(.*?)(setzung|stellung|legung|ordnung|bindung)$/i.exec(f); if (!m || /\s/.test(f)) return '';
  const v = { setzung: 'gesetzt', stellung: 'gestellt', legung: 'gelegt', ordnung: 'geordnet', bindung: 'gebunden' }[m[2].toLowerCase()];
  return m[1].toLowerCase() + v + '*';
}
function formsFor(q) {
  const out = [], add = (f, on, why) => { f = quoteF(String(f || '').trim()); if (f && !out.some(x => low(x.f) === low(f))) out.push({ f, on, why, n: null }); };
  add(q, true, 'as typed'); const st = stem(q); if (st) add(st, true, 'every ending');
  const lq = low(q).replace(/"/g, ''), base = st ? low(st.slice(0, -1)) : lq;
  const covered = f => low(f).replace(/"/g, '').split(/\s+/).some(w => w.startsWith(base));
  const core = [], rel = [];
  for (const E of (window.KANT_TERMS || [])) {
    const main = [E.de, ...(E.de_aa || []), ...(E.la || []), ...(E.la_forms || [])].filter(Boolean);
    const names = main.concat(E.en || []).map(low);
    const heads = [E.de, ...(E.de_aa || []), ...(E.la || [])].filter(Boolean).map(low);
    if (names.includes(lq) || heads.some(n => !/\s/.test(n) && n.startsWith(base))) core.push(E);
    else if (names.some(n => n.split(/\s+/).some(w => w.startsWith(base)))) rel.push(E);
  }
  const why = E => 'term index: ' + E.de + (E.la && E.la[0] ? ' / ' + E.la[0] : '');
  for (const E of core) { [E.de, ...(E.de_aa || []), ...(E.la || []), ...(E.la_forms || [])].forEach(f => { if (f && !covered(f)) { add(f, true, why(E)); const s2 = stem(f); if (s2) add(s2, true, why(E) + ', every ending'); const pp = participle(f); if (pp) add(pp, true, why(E) + ', the participle'); } }); }
  for (const E of core) (E.de_alt || []).forEach(f => !covered(f) && add(f, false, why(E) + ' (also)'));
  for (const E of rel) [E.de, ...(E.de_aa || [])].forEach(f => f && !covered(f) && add(f, false, why(E)));
  return out.slice(0, 30);
}
async function meaningForms(q) {   // single words from the searches Claude writes for the idea: offered, switched off
  try {
    const m = await fetch('/api/meaning', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q }) }).then(r => r.json());
    const ws = []; (m.terms || []).forEach(t => String(t.q).replace(/"[^"]*"/g, ' ').split(/\s+/).forEach(w => { if (w.length > 4 && !ws.includes(w)) ws.push(w); }));
    return ws.slice(0, 14);
  } catch (e) { return []; }
}
function count(f) { try { return window.KTL.candidates(f).length; } catch (e) { return 0; } }

/* the passage around a hit, cut at sentence ends: Kant's text as printed (hyphens at line ends joined, spaces kept single) */
function cut(p, sp) {
  const t = p.t; let a = Math.max(0, sp[0] - 520), b = Math.min(t.length, sp[1] + 650);
  const back = t.slice(Math.max(0, a - 300), a), m = back.match(/[.!?:;]\s+(?=[A-ZÄÖÜ„(])[^.!?:;]*$/);
  if (a > 0) a = m ? a - (back.length - m.index - 1) : a;
  const fwd = t.slice(b, Math.min(t.length, b + 300)), n = fwd.search(/[.!?](\s|$)/);
  if (b < t.length && n >= 0) b = b + n + 1;
  return t.slice(a, b).replace(/-\n\s*/g, '').replace(/\s+/g, ' ').trim();
}
/* where the passage begins mid-sentence: the sentence's beginning on the page, shown before it (not sent to Claude:
   the text read and cached stays as cut above) */
function lead(p, sp) {
  const t = p.t; let a = Math.max(0, sp[0] - 520);
  const back = t.slice(Math.max(0, a - 300), a), m = back.match(/[.!?:;]\s+(?=[A-ZÄÖÜ„(])[^.!?:;]*$/);
  if (a === 0 || m) return '';
  const far = t.slice(Math.max(0, a - 700), a), ms = [...far.matchAll(/[.!?]\s+(?=[A-ZÄÖÜ„(])/g)];
  const s = ms.length ? far.slice(ms[ms.length - 1].index + ms[ms.length - 1][0].length) : (a - 700 <= 0 ? far : far.replace(/^\S*\s/, ''));
  return s.replace(/-\n\s*/g, '').replace(/\s+/g, ' ').trim();
}
async function setup(q) {
  q = String(q || '').trim(); if (!q) return;
  DX.q = q; DX.st = null; DX.forms = formsFor(q); draw();
  await new Promise(r => setTimeout(r, 20));
  DX.forms.forEach(x => { x.n = count(x.f); }); draw();
  const ws = await meaningForms(q); if (DX.q !== q) return;
  ws.forEach(w => { if (!DX.forms.some(x => low(x.f) === low(w)) && !low(w).startsWith(low(stem(q) || q).replace('*', '')) && !/^[a-zäöü]+(e|en|er|es|em|is|a|ae)$/.test(w)) { const n = count(w); if (n && n < 900) DX.forms.push({ f: w, on: false, why: 'a word Claude gives for the idea', n }); } });
  draw();
}
function addForm(f) { f = quoteF(f.trim()); if (!f || DX.forms.some(x => low(x.f) === low(f))) return; DX.forms.push({ f, on: true, why: 'added by you', n: count(f) }); draw(); }
async function read(more) {
  const st = DX.st && more ? DX.st : (DX.st = { q: DX.q, phase: 'finding', done: 0, total: 0, all: [], read: new Set(), err: '' });
  draw(); await new Promise(r => setTimeout(r, 20));
  if (!more) {
    const on = DX.forms.filter(x => x.on), onPage = new Map();
    for (const x of on) for (const c of window.KTL.candidates(x.f)) {
      const xs = onPage.get(c.p.i) || []; if (xs.some(y => Math.abs(y - c.pos) < 700)) continue;
      xs.push(c.pos); onPage.set(c.p.i, xs); c.form = x.f; c.text = cut(c.p, c.sp); c.pre = lead(c.p, c.sp); st.all.push(c);
    }
    st.all.sort((a, b) => b.cue - a.cue || a.p.i - b.p.i);     // the likeliest definitions are read first
    st.forms = on.map(x => x.f);
  }
  const todo = st.all.filter(c => !st.read.has(c.id)).slice(0, LIMIT);
  st.total = st.read.size + todo.length; st.phase = 'reading'; draw();
  const batches = []; for (let k = 0; k < todo.length; k += 20) batches.push(todo.slice(k, k + 20));
  const one = async b => {
    const r = await fetch('/api/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ term: st.q, forms: st.forms,
      items: b.map(c => ({ id: c.id, cite: ref(c.p) + ' · ' + (WORKS[c.p.w] ? WORKS[c.p.w].short : '') + (c.lh ? ' · letter to ' + c.lh.who : ''), date: dateLabel(c.d), text: c.text })) }) }).then(r => r.json());
    if (r.error) throw new Error(r.error);
    for (const c of b) { const x = r.out[c.id]; if (x) Object.assign(c, { k: x.k, c: x.c, a: x.a, b: x.b }); st.read.add(c.id); }
    st.done = st.read.size; if (DX.st === st) draw();
  };
  try { const queue = batches.slice(); await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); })); }
  catch (e) { st.err = String(e.message || e); }
  st.phase = 'done'; draw();
}
const ranked = st => st.all.filter(c => KRANK[c.k] != null).sort((a, b) => (b.c || 0) - (a.c || 0) || KRANK[a.k] - KRANK[b.k] || Object.keys(SRC).indexOf(a.kind) - Object.keys(SRC).indexOf(b.kind) || a.p.i - b.p.i);

/* the sentences Claude points to, marked in the passage (found by their first and last words) */
function marked(c) {
  const t = c.text, L = low(t), find = (w, from) => {
    w = low(w).replace(/\s+/g, ' ').replace(/^[„"“‚'(]+|[”"“'‘).,;:]+$/g, '').trim(); if (!w) return -1;
    let i = L.indexOf(w, from); if (i >= 0) return i;
    const ws = w.split(' '); for (let n = ws.length - 1; n >= 2; n--) { i = L.indexOf(ws.slice(0, n).join(' '), from); if (i >= 0) return i; }
    return -1;
  };
  const a = find(c.a, 0); if (a < 0) return esc(t);
  let b = -1; if (c.b) { const w = low(c.b).replace(/^[„"“‚'(]+|[”"“'‘)]+$/g, '').trim(); const i = L.indexOf(w, a); if (i >= 0) b = i + w.length; else { const ws = w.split(' '); for (let n = 2; n < ws.length; n++) { const s = ws.slice(-n + 1).join(' '), j = L.indexOf(s, a); if (j >= 0) { b = j + s.length; break; } } } }
  if (b < 0) { const m = t.slice(a).search(/[.!?](\s|$)/); b = m >= 0 ? a + m + 1 : t.length; }
  return esc(t.slice(0, a)) + '<mark class="dxm">' + esc(t.slice(a, b)) + '</mark>' + esc(t.slice(b));
}

/* ── drawing ── */
function head() {
  return '<div class="dxbox"><b>Definitions and examples in Kant, clearest first</b> <span class="tiny muted">a term in German, Latin or English: every passage where it occurs, read for where Kant says what it is or gives an example, in his words</span>' +
    '<form id="dxform" style="display:flex;gap:6px;margin-top:5px"><input id="dxq" placeholder="opposita · Realgrund · Schema · nihil negativum" value="' + esc(DX.inq || DX.q) + '" style="flex:1;max-width:420px;border:1px solid var(--line);border-radius:6px;padding:5px 9px"><button class="btn pri">Find the passages</button>' +
    (DX.q ? ' <button class="btn" type="button" data-dxclose="1">Back to the term index</button>' : '') + '</form></div>';
}
function draw() {
  const box = document.getElementById('v-terms'); if (!box || !DX.q) return;
  let h = head() + '<h2>' + esc(DX.q) + ': where Kant says what it is, clearest first</h2>';
  const st = DX.st;
  h += '<div class="note small">Searched as: <span class="muted">(click a form to leave it out or put it in; the number is how many passages it finds)</span><div class="chips" style="margin-top:5px">' +
    DX.forms.map((x, i) => '<span class="chip ' + (x.on ? 'on' : 'off') + '" data-dxf="' + i + '" title="' + esc(x.why) + '">' + esc(x.f) + ' <span class="tiny muted">' + (x.n == null ? '…' : x.n.toLocaleString('en')) + '</span></span>').join('') + '</div>' +
    '<form id="dxadd" style="display:inline-flex;gap:4px;margin-top:6px"><input id="dxaddf" placeholder="add a form: entgegengesetzt*" style="border:1px solid var(--line);border-radius:6px;padding:3px 7px;width:220px"><button class="btn sm">Add</button></form>' +
    '<div style="margin-top:6px"><button class="btn pri" data-dxread="1"' + (st && st.phase === 'reading' ? ' disabled' : '') + '>' + (st ? 'Read again with these forms' : 'Read the passages') + '</button> <span class="tiny muted">Claude on this Mac reads every passage once (kept for next time): about a minute per 60 passages.</span></div></div>';
  if (st) {
    if (st.phase === 'finding') h += '<div class="tlprog">Finding the passages…</div>';
    else {
      const pc = st.total ? Math.round(st.done / st.total * 100) : 100;
      if (st.phase === 'reading') h += '<div class="tlprog">Reading <b>' + st.done + '</b> of ' + st.total + ' passages (of ' + st.all.length + ' found)…<div class="bar"><i style="width:' + pc + '%"></i></div></div>';
      if (st.err) h += '<div class="note" style="color:var(--warn)">' + esc(st.err) + '</div>';
      const R = ranked(st), shown = R.filter(c => filt.src.has(c.kind) && filt.k.has(c.k));
      const nU = st.all.filter(c => c.k === 'U').length, nN = st.all.filter(c => c.k === 'N').length, left = st.all.length - st.read.size;
      h += '<div class="small" style="margin:8px 0 4px">' + st.read.size.toLocaleString('en') + ' of ' + st.all.length.toLocaleString('en') + ' passages read: <b>' + R.length + '</b> define, exemplify or characterize it; ' + nU + ' only use it; ' + nN + ' are not about it or not Kant’s words (left out).' +
        (left && st.phase === 'done' ? ' <button class="btn sm" data-dxmore="1">Read the rest (' + left.toLocaleString('en') + ')</button>' : '') + '</div>';
      h += '<div class="chips" style="gap:5px;margin-bottom:4px">' + Object.keys(SRC).map(k => { const n = R.filter(c => c.kind === k).length; return n ? '<span class="chip ' + (filt.src.has(k) ? 'on' : 'off') + '" data-dxsrc="' + k + '"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + SRC[k][1] + ';margin-right:4px"></span>' + SRC[k][0] + ' ' + n + '</span>' : ''; }).join('') +
        ' ' + Object.keys(KIND).map(k => '<span class="chip ' + (filt.k.has(k) ? 'on' : 'off') + '" data-dxk="' + k + '">' + KIND[k] + ' ' + R.filter(c => c.k === k).length + '</span>').join('') +
        (R.length ? ' <span class="lnk small" data-dxexp="1" style="margin-left:8px">download (Markdown)</span> · <span class="lnk small" data-dxsave="1">save these to Research</span>' : '') + '</div>';
      h += '<p class="tiny muted" style="margin:2px 0 8px">The order is Claude’s judgment of how explicitly each passage says what the term is or shows it (5 = an explicit definition with a worked example); the passages are Kant’s words as the page prints them, the marked sentences those Claude points to. Lecture transcripts are students’ notes. Check what matters on the page.</p>';
      let lastC = null;
      shown.forEach((c, k) => {
        if (c.c !== lastC) { h += '<div class="tldec">' + (c.c ? 'CLARITY ' + c.c + ' OF 5' : 'NOT RATED') + '</div>'; lastC = c.c; }
        const W = WORKS[c.p.w];
        h += '<div class="dxrow"><div class="dxh"><b class="tlref" data-dxopen="' + esc(c.id) + '">' + esc(ref(c.p)) + '</b> · ' + esc(W ? W.short : '') + ' · ' + esc(dateLabel(c.d)) +
          ' <span class="tlkind" style="color:' + SRC[c.kind][1] + '">' + SRC[c.kind][0] + '</span> <span class="tlkind">' + KIND[c.k] + '</span>' + (c.lh ? ' <span class="tiny muted">letter to ' + esc(c.lh.who) + '</span>' : '') +
          ' <span class="lnk tiny" data-dxen="' + esc(c.id) + '">English</span> · <span class="lnk tiny" data-dxnote="' + esc(c.id) + '">save</span></div>' +
          '<div class="dxt">' + (c.pre ? esc(c.pre) + ' ' : '') + marked(c) + '</div><div class="dxen" id="dxen-' + esc(c.id.replace(':', '-')) + '"></div></div>';
      });
      if (st.phase === 'done' && !R.length) h += '<div class="empty">No passage that defines, exemplifies or characterizes it' + (left ? ' among those read' : '') + '. Try other forms above.</div>';
    }
  }
  box.innerHTML = h;
}
function markdown(st) {
  let s = '# ' + st.q + ': where Kant says what it is, clearest first\n\nThe order is Claude’s (clarity 1–5); the passages are Kant’s words.\n\n';
  ranked(st).filter(c => filt.src.has(c.kind) && filt.k.has(c.k)).forEach(c => { s += '## ' + ref(c.p) + ', ' + (WORKS[c.p.w] ? WORKS[c.p.w].short : '') + ' (' + dateLabel(c.d) + ') — ' + SRC[c.kind][0] + ', ' + KIND[c.k] + ', clarity ' + (c.c || '–') + '\n\n> ' + (c.pre ? c.pre + ' ' : '') + c.text + '\n\n'; });
  return s;
}

/* the Terms tab: the box above the term index, the button on each term, and this view in place of the index while open */
const _draw = window.drawTerms;
window.drawTerms = function () {
  if (DX.q) return draw();
  _draw.apply(this, arguments);
  const box = document.getElementById('v-terms'); if (box && !box.querySelector('.dxbox')) box.insertAdjacentHTML('afterbegin', head());
};
const _card = window.ktCard;
window.ktCard = function (E, bare) {
  const h = _card.apply(this, arguments);
  return h.replace(/<\/div>$/, '<div class="row small" style="margin-top:3px"><button class="btn sm pri" data-dxq="' + esc(E.de) + '">Definitions and examples in Kant, clearest first</button></div></div>');
};
function find(id) { return DX.st && DX.st.all.find(c => c.id === id); }
document.addEventListener('click', e => {
  const t = e.target, d = k => { const el = t.closest('[data-' + k + ']'); return el ? el.getAttribute('data-' + k) : null; };
  let v;
  if ((v = d('dxq')) != null) { e.preventDefault(); e.stopPropagation(); DX.inq = v; showTab('terms'); setup(v); return; }
  if (d('dxclose')) { DX.q = ''; DX.st = null; DX.inq = ''; window.drawTerms(); return; }
  if ((v = d('dxf')) != null) { const x = DX.forms[+v]; if (x) { x.on = !x.on; draw(); } return; }
  if (d('dxread')) { read(false); return; }
  if (d('dxmore')) { read(true); return; }
  if ((v = d('dxsrc')) != null) { filt.src.has(v) ? filt.src.delete(v) : filt.src.add(v); draw(); return; }
  if ((v = d('dxk')) != null) { filt.k.has(v) ? filt.k.delete(v) : filt.k.add(v); draw(); return; }
  if ((v = d('dxopen')) != null) { const c = find(v); if (c) openPage(c.p, [[c.sp[0], c.sp[1]]]); return; }
  if ((v = d('dxen')) != null) { const c = find(v); const box = document.getElementById('dxen-' + v.replace(':', '-')); if (c && box) translate((c.pre ? c.pre + ' ' : '') + c.text, 'guyer', ref(c.p), box); return; }
  if ((v = d('dxnote')) != null) { const c = find(v); if (c) { addNote(c.p, c.text, { note: KIND[c.k] + ', clarity ' + (c.c || '–') + ' [definitions: ' + DX.st.q + ']', tags: ['definitions: ' + DX.st.q] }); toast('Saved to Research, tagged “definitions: ' + DX.st.q + '”'); } return; }
  if (d('dxexp') && DX.st) { download(DX.st.q.replace(/[^\w\- ]+/g, '') + ' - definitions.md', markdown(DX.st), 'text/markdown'); return; }
  if (d('dxsave') && DX.st) { const R = ranked(DX.st).filter(c => filt.src.has(c.kind) && filt.k.has(c.k)); R.forEach(c => addNote(c.p, (c.pre ? c.pre + ' ' : '') + c.text, { note: KIND[c.k] + ', clarity ' + (c.c || '–') + ' [definitions: ' + DX.st.q + ']', tags: ['definitions: ' + DX.st.q] })); toast(R.length + ' passages saved to Research, tagged “definitions: ' + DX.st.q + '”'); return; }
}, true);
document.addEventListener('input', e => { if (e.target && e.target.id === 'dxq') DX.inq = e.target.value; });
document.addEventListener('submit', e => { if (e.target && e.target.id === 'dxadd') { e.preventDefault(); addForm(document.getElementById('dxaddf').value); } });
document.addEventListener('submit', e => { if (e.target && e.target.id === 'dxform') { e.preventDefault(); const q = document.getElementById('dxq').value.trim(); if (q) setup(q); } });
window.KDX = { setup, read, state: () => DX, formsFor, cut, lead, marked };
document.head.insertAdjacentHTML('beforeend', '<style>' +
  '.dxbox{margin:0 0 12px;padding:8px 11px;border:1px solid var(--line);border-radius:8px;background:rgba(139,94,60,.05)}' +
  '.dxrow{padding:9px 6px 10px;border-bottom:1px solid var(--line)} .dxh{font-size:13px} .dxt{font-family:var(--serif,Georgia,serif);line-height:1.55;margin-top:4px;font-size:15px}' +
  'mark.dxm{background:rgba(201,162,39,.28);padding:0 1px;border-radius:2px} .dxen:empty{display:none} .dxen{margin-top:6px}' +
  '</style>');
})();

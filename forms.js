/* ═══════════════════════════════════════════════════════════════════════════
   FORMS — Kant's logical forms, each with his definition and his own examples, cut from the texts:
   concepts, the twelve forms of judgment, the other kinds of judgment, immediate inferences, syllogisms,
   induction and analogy, chains, fallacies, definition and division, the principles, holding true.
     data/forms.js (vol-src/build_forms.py): the definition and examples from the Logic (Jäsche), the Critique,
       the Prolegomena, the early essays and the lectures, each quotation checked word for word against the text;
     "Find more" reads, with Claude on this Mac, every passage where the form's words occur (lectures, notes,
       all the works) and keeps those where Kant gives an example (server.py /api/examples; cached);
     Quiz: an example of Kant's, and which form is it?
   Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const FD = window.FORMS; if (!FD) return;
const FM = new Map(FD.forms.map(f => [f.key, f]));
// examples gathered from the lectures and notes for the forms whose main passages give none (data/forms-more.js)
FD.forms.forEach(f => { f.more = ((window.FORMS_MORE || {})[f.key] || []); f.all = f.ex.concat(f.more); });
const GR = new Map(FD.groups.map(g => [g.key, g]));
const ST = { key: null, filter: '', en: LS.get('forms.en', true), more: {}, quiz: null, score: LS.get('forms.score', { right: 0, all: 0 }) };
const FQ = new URLSearchParams(location.hash.slice(1)).get('form');   // read before the finder rewrites the address

/* the tab */
{
  const terms = document.querySelector('#tabs [data-tab="terms"]');
  if (terms) terms.insertAdjacentHTML('afterend', '<button data-tab="forms" title="Kant’s logical forms, with his definition and his own examples of each">Forms</button>');
  const v = document.getElementById('v-terms');
  if (v) v.insertAdjacentHTML('afterend', '<div class="view" id="v-forms"></div>');
}
const _show = window.showTab;
window.showTab = function (t) { _show(t); if (t === 'forms') drawForms(); };
const _toHash = window.toHash;
window.toHash = function () {
  _toHash();
  if (S.tab === 'forms' && ST.key) { const h = new URLSearchParams(location.hash.slice(1)); h.set('form', ST.key); history.replaceState(null, '', '#' + h.toString().replace(/%3A/g, ':').replace(/%2C/g, ',')); }
};

/* ── finding the quotation on its page ── */
const KIND = { pub: ['published', '#5b3a1e'], refl: ['note (Reflexion)', '#b8860b'], letter: ['letter', '#2f5d8a'], lect: ['lecture transcript', '#3d6b35'], draft: ['draft, Nachlass', '#7a6a5a'] };
const srcKind = p => { const v = p.v; return v <= 9 ? 'pub' : v <= 13 ? 'letter' : v <= 19 ? 'refl' : v <= 23 ? 'draft' : 'lect'; };
function wordRe(w) { return w.split('').map(c => (c === 's' || c === 'S' ? '[sſfS]' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('(?:[-—¬]\\s*)?'); }
function spanIn(text, q) {
  const ws = (q.match(/[\p{L}\d]+/gu) || []); if (!ws.length) return null;
  const SEP = '[^\\p{L}\\d]+';
  const head = ws.slice(0, 6), tail = ws.length > 12 ? ws.slice(-6) : null;
  let m; try { m = new RegExp(head.map(wordRe).join(SEP), 'iu').exec(text); } catch (e) { return null; }
  if (!m) return null;
  if (!tail) {
    if (ws.length <= 6) return [m.index, m.index + m[0].length];
    try { const r = new RegExp(ws.map(wordRe).join(SEP), 'iu').exec(text.slice(m.index)); if (r && r.index === 0) return [m.index, m.index + r[0].length]; } catch (e) {}
    return [m.index, Math.min(text.length, m.index + q.length + 20)];
  }
  const rest = text.slice(m.index, m.index + q.length * 2 + 200);
  let z; try { z = new RegExp(tail.map(wordRe).join(SEP), 'iu').exec(rest); } catch (e) {}
  return [m.index, z ? m.index + z.index + z[0].length : Math.min(text.length, m.index + q.length + 20)];
}
function goQuote(v, pg, q) {
  const p = pageOf(v, pg); if (!p) return toast('That page is not in the finder');
  let sp = spanIn(textOf(p), q);
  if (!sp && p.c && !S.clean) { const s2 = spanIn(p.c, q); if (s2) { S.clean = true; const c = $('#clean'); if (c) c.checked = true; sp = s2; } }
  if (!sp && S.clean && p.c) { const s2 = spanIn(p.t, q); if (s2) { S.clean = false; const c = $('#clean'); if (c) c.checked = false; sp = s2; } }
  openPage(p, sp ? [sp] : []);
  setTimeout(() => { const m = document.querySelector('#rbody mark'); if (m) m.scrollIntoView({ block: 'center' }); }, 60);
}
const workOfRef = (v, pg) => { const p = pageOf(v, pg); const W = p && WORKS[p.w]; return W ? W.short + ' (' + W.year + ')' : ''; };

/* ── drawing ── */
const formsOf = g => FD.forms.filter(f => f.group === g);
const nEx = f => f.all.length;
function chip(f, on) { return '<span class="chip fchip' + (on ? ' on' : '') + '" data-fopen="' + f.key + '" title="' + esc(f.de + (f.la ? ' · ' + f.la : '')) + '">' + esc(f.en) + (nEx(f) ? ' <span class="muted tiny">' + nEx(f) + '</span>' : '') + '</span>'; }
function nav() {
  const fl = ST.filter.toLowerCase();
  let h = '<input id="ffilter" class="ffilter" placeholder="Find a form: syllogism, unendlich, modus…" value="' + esc(ST.filter) + '">';
  h += '<div class="fnavl"><div class="fng' + (!ST.key ? ' on' : '') + '" data-fopen="">Overview</div><div class="fng" data-fquiz="all">✎ Quiz me</div>';
  for (const g of FD.groups) {
    const fs = formsOf(g.key).filter(f => !fl || (f.en + ' ' + f.de + ' ' + f.la + ' ' + f.key).toLowerCase().includes(fl));
    if (!fs.length) continue;
    h += '<div class="fngh">' + esc(g.en) + '</div>' + fs.map(f => '<div class="fni' + (ST.key === f.key ? ' on' : '') + '" data-fopen="' + f.key + '">' + esc(f.en) + '</div>').join('');
  }
  return h + '</div>';
}
/* the commonest scan misreadings of the long s (ift, fo, find), and words split at a line end, tidied for display only */
const TIDY = { ift: 'ist', fo: 'so', fei: 'sei', find: 'sind', fich: 'sich', fie: 'sie', alfo: 'also', diefe: 'diese', diefes: 'dieses', diefer: 'dieser', felbst: 'selbst', fein: 'sein', feiner: 'seiner', fondern: 'sondern', fofern: 'sofern', fowohl: 'sowohl', defselben: 'desselben', defsen: 'dessen', daß: 'daß' };
const tidy = q => String(q || '').replace(/(\p{Ll})[—¬-]\s+(\p{Ll})/gu, '$1$2').replace(/\s*[|⸗]\s*/g, ' ').replace(/\b([A-Za-zäöüß]+)\b/g, w => TIDY[w] || (TIDY[w.toLowerCase()] && w[0] === w[0].toUpperCase() ? TIDY[w.toLowerCase()][0].toUpperCase() + TIDY[w.toLowerCase()].slice(1) : w));
function quoteCard(x, opts) {
  opts = opts || {};
  const cite = 'AA ' + x.v + ':' + x.pg + (x.src ? ' · ' + x.src : '');
  const work = workOfRef(x.v, x.pg);
  return '<div class="fq' + (opts.def ? ' def' : '') + '">' +
    (opts.badge || '') +
    '<div class="fde">„' + esc(tidy(x.q)) + '“</div>' +
    (ST.en && x.en ? '<div class="fen">' + esc(x.en) + '</div>' : '') +
    (x.why ? '<div class="fwhy">' + esc(x.why) + '</div>' : '') +
    '<div class="fsrc"><span class="lnk" data-fgo="' + x.v + ':' + x.pg + '" data-fqq="' + esc(x.q) + '" title="Open the page, with the words marked">' + esc(cite) + '</span>' + (work ? ' <span class="muted">· ' + esc(work) + '</span>' : '') + (opts.date ? ' <span class="muted">· ' + esc(opts.date) + '</span>' : '') +
    ' · <span class="lnk" data-fsave="' + x.v + ':' + x.pg + '" data-fqq="' + esc(x.q) + '" data-fnote="' + esc((opts.form ? opts.form.en + ': ' : '') + (x.en || '')) + '">save</span></div></div>';
}

/* the table of judgments, with the categories that come from it (KrV A70/B95, A80/B106) */
const TABLE = [['Quantity', 'Quantität', ['universal', 'particular', 'singular'], 'unity · plurality · totality'],
  ['Quality', 'Qualität', ['affirmative', 'negative', 'infinite'], 'reality · negation · limitation'],
  ['Relation', 'Relation', ['categorical', 'hypothetical', 'disjunctive'], 'inherence and subsistence · causality and dependence · community'],
  ['Modality', 'Modalität', ['problematic', 'assertoric', 'apodictic'], 'possibility · existence · necessity']];
function tableHtml() {
  return '<div class="ftable">' + TABLE.map(([en, de, ks, cat], i) => '<div class="ftc"><div class="ftt">' + (i + 1) + '. ' + en + ' <span class="muted">· ' + de + '</span></div>' +
    ks.map(k => { const f = FM.get(k); return f ? '<div class="fti" data-fopen="' + k + '"><b>' + esc(f.en.replace(/ judgment.*/, '')) + '</b>' + (f.all[0] ? '<div class="tiny fteg">„' + esc(tidy(f.all[0].q).slice(0, 90)) + (f.all[0].q.length > 90 ? '…' : '') + '“</div>' : '') + '</div>' : ''; }).join('') +
    '<div class="tiny muted ftcat" title="The categories that Kant derives from these forms (KrV A80/B106)">categories: ' + cat + '</div></div>').join('') + '</div>' +
    '<div class="tiny muted">The table of judgments, KrV A70/B95 (<span class="lnk" data-fgo="3:87" data-fqq="Wenn wir von allem Inhalte eines Urtheils überhaupt abstrahiren">AA 3:87</span>), and the categories drawn from it, A80/B106 (<span class="lnk" data-fgo="3:93" data-fqq="Tafel der Kategorien">AA 3:93</span>). Under each form, one of Kant’s examples.</div>';
}
/* the square of opposition (Logik §§ 46–50) */
function squareHtml() {
  const L = (x, y, k, t) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="fsql" data-fopen="' + k + '">' + t + '</text>';
  return '<svg viewBox="0 0 520 300" class="fsq" role="img" aria-label="The square of opposition">' +
    '<line x1="90" y1="50" x2="430" y2="50"/><line x1="90" y1="250" x2="430" y2="250"/><line x1="90" y1="50" x2="90" y2="250"/><line x1="430" y1="50" x2="430" y2="250"/><line x1="90" y1="50" x2="430" y2="250" class="dg"/><line x1="430" y1="50" x2="90" y2="250" class="dg"/>' +
    '<text x="60" y="45" class="fsqv">A</text><text x="450" y="45" class="fsqv">E</text><text x="60" y="270" class="fsqv">I</text><text x="450" y="270" class="fsqv">O</text>' +
    '<text x="90" y="25" text-anchor="middle" class="fsqs">All S are P</text><text x="430" y="25" text-anchor="middle" class="fsqs">No S is P</text><text x="90" y="290" text-anchor="middle" class="fsqs">Some S are P</text><text x="430" y="290" text-anchor="middle" class="fsqs">Some S are not P</text>' +
    L(260, 42, 'contrary', 'contrary') + L(260, 268, 'subcontrary', 'subcontrary') + L(260, 125, 'contradictory', 'contradictory') +
    '<text x="78" y="150" text-anchor="middle" class="fsql" data-fopen="subalternation" transform="rotate(-90 78 150)">subalternation</text><text x="452" y="150" text-anchor="middle" class="fsql" data-fopen="subalternation" transform="rotate(90 452 150)">subalternation</text></svg>' +
    '<div class="tiny muted">The square of opposition, as Kant’s Logic treats it in §§ 46–50 (immediate inferences by subalternation and opposition). Click a relation for his definition and examples.</div>';
}
function overview() {
  const nf = FD.forms.length, ne = FD.forms.reduce((t, f) => t + f.all.length, 0);
  let h = '<h2>Kant’s logical forms, in his own words</h2>' +
    '<p class="small">Every form Kant’s logic treats, from concepts to syllogisms, fallacies, definitions and the principles of truth: for each, <b>his definition</b> and <b>his own examples</b>, cut from the texts (his Logic, the Critique, the Prolegomena, the early essays, the lectures), with the English and the page. ' + nf + ' forms, ' + ne + ' examples. Under each, <b>Find more</b> reads the lecture transcripts, his notes and all the works for more of his examples.</p>' +
    '<div class="fbtns"><button class="btn pri" data-fquiz="all">✎ Quiz me: which form is this?</button> <button class="btn" data-fquiz="judgments">Quiz: the twelve judgments</button> <button class="btn" data-fquiz="inf">Quiz: inferences</button> <label class="small" style="margin-left:10px"><input type="checkbox" id="fen"' + (ST.en ? ' checked' : '') + '> show the English</label></div>' +
    '<h3 class="fh3">The table of judgments</h3>' + tableHtml() +
    '<div class="fcols"><div><h3 class="fh3">The square of opposition</h3>' + squareHtml() + '</div><div><h3 class="fh3">The syllogisms, by relation</h3>' +
    ['categorical-syll', 'hypothetical-syll', 'disjunctive-syll', 'dilemma', 'figures', 'induction', 'analogy'].map(k => FM.get(k)).filter(Boolean).map(f => '<div class="fti" data-fopen="' + f.key + '"><b>' + esc(f.en) + '</b>' + (f.pattern ? ' <span class="tiny muted">' + esc(f.pattern) + '</span>' : '') + '</div>').join('') + '</div></div>';
  for (const g of FD.groups) h += '<h3 class="fh3">' + esc(g.en) + ' <span class="muted small">· ' + esc(g.de) + '</span></h3><div class="small muted" style="margin-bottom:4px">' + esc(g.about) + '</div><div class="chips">' + formsOf(g.key).map(f => chip(f)).join('') + '</div>';
  return h + '<p class="tiny muted" style="margin-top:18px">How this is made: the passages are cut from the texts on this Mac; Claude picked out Kant’s definition and examples and translated them, and every quotation was checked word for word against the text (one that was not is left out). The plain-English summaries and the formulas are Claude’s, for orientation. Logik = the Logic edited by Jäsche (1800), from Kant’s lecture notes.</p>';
}
function formView(f) {
  const g = GR.get(f.group), sib = formsOf(f.group), i = sib.indexOf(f);
  let h = '<div class="small muted"><span class="lnk" data-fopen="">Forms</span> › ' + esc(g.en) + '</div>' +
    '<h2 style="margin-top:6px">' + esc(f.en) + '</h2><div class="fnames"><b>' + esc(f.de) + '</b>' + (f.la ? ' · <i>' + esc(f.la) + '</i>' : '') + '</div>' +
    (f.pattern ? '<div class="fpat">' + esc(f.pattern) + '</div>' : '') +
    (f.tip ? '<div class="ftip"><span class="lab">IN PLAIN WORDS</span> ' + esc(f.tip) + '</div>' : '') +
    '<label class="small"><input type="checkbox" id="fen"' + (ST.en ? ' checked' : '') + '> show the English</label>';
  h += '<h3 class="fh3">Kant’s definition</h3>' + (f.defn ? quoteCard(f.defn, { def: true, form: f }) : '<div class="small muted">No definition in the passages read; see Find more below.</div>');
  h += '<h3 class="fh3">Kant’s examples</h3>' + (f.all.length ? f.ex.map(x => quoteCard(x, { form: f })).join('') + f.more.map(x => quoteCard(x, { form: f, date: x.date, badge: '<span class="tlkind" style="color:' + KIND[x.kind][1] + '">' + KIND[x.kind][0] + '</span>' })).join('') : '<div class="small muted">The passages read give no concrete example of this form; Find more looks through the lectures and notes.</div>');
  h += moreHtml(f);
  if (f.rel.length) h += '<h3 class="fh3">Related forms</h3><div class="chips">' + f.rel.map(k => FM.get(k)).filter(Boolean).map(x => chip(x)).join('') + '</div>';
  h += '<div class="fbtns" style="margin-top:14px"><button class="btn" data-fsearch="' + f.key + '" title="' + esc(f.q) + '">Search the texts for it</button> <button class="btn" data-ftl="' + f.key + '" title="Concept timeline: how his definition of it changes over the years">How it changes over time</button> <button class="btn" data-fquiz="' + f.group + '">Quiz me on ' + esc(g.en.toLowerCase().replace(/:.*/, '')) + '</button></div>';
  h += '<div class="tiny muted" style="margin-top:10px">Passages read: ' + f.blocks.map(b => esc(b.cite + (b.lab ? ' (' + b.lab + ')' : ''))).join(', ') + '. Search used by Find more: <code>' + esc(f.q) + '</code>.</div>';
  h += '<div class="fpn">' + (i > 0 ? '<span class="lnk" data-fopen="' + sib[i - 1].key + '">‹ ' + esc(sib[i - 1].en) + '</span>' : '<span></span>') + (i < sib.length - 1 ? '<span class="lnk" data-fopen="' + sib[i + 1].key + '">' + esc(sib[i + 1].en) + ' ›</span>' : '') + '</div>';
  return h;
}

/* ── Find more: Claude reads every passage where the form's words occur ── */
function moreHtml(f) {
  const st = ST.more[f.key];
  let h = '<h3 class="fh3">More of Kant’s examples, from the lectures, his notes and all the works</h3>';
  if (!SERVED) return h + '<div class="small muted">Live translation and the features that ask Claude are available only in the local app, not in this read-only online copy.</div>';
  if (!st) return h + '<button class="btn" data-fmore="' + f.key + '">Find more examples</button> <span class="tiny muted">Claude reads the passages where its words occur (up to 60) and keeps Kant’s examples. A few minutes the first time; then saved.</span>';
  if (st.phase !== 'done') return h + '<div class="tlprog small">' + (st.phase === 'finding' ? 'Finding the passages…' : 'Reading ' + st.done + ' of ' + st.total + ' passages…') + '<div class="bar"><i style="width:' + (st.total ? Math.round(100 * st.done / st.total) : 3) + '%"></i></div></div>';
  if (st.err) h += '<div class="small" style="color:var(--warn)">' + esc(st.err) + '</div>';
  const got = st.items.filter(c => c.k === 'E' || c.k === 'D').sort((a, b) => (a.k === 'E' ? 0 : 1) - (b.k === 'E' ? 0 : 1) || (a.y || 9999) - (b.y || 9999));
  const ne = got.filter(c => c.k === 'E').length;
  h += '<div class="small muted" style="margin-bottom:6px">' + st.items.length + ' passages read' + (st.found > st.items.length ? ' (of ' + st.found + ' found)' : '') + ': ' + ne + ' with an example, ' + (got.length - ne) + ' that define or explain it. ' + (got.length ? '<span class="lnk" data-fsaveall="' + f.key + '">save all to Research</span> · ' : '') + '<span class="lnk" data-fmore="' + f.key + '">read again</span></div>';
  h += got.map(c => quoteCard({ q: c.q, en: c.en, why: c.why, v: c.p.v, pg: c.p.pg, src: '' }, { form: f, date: c.date, badge: '<span class="tlkind" style="color:' + KIND[c.kind][1] + '">' + KIND[c.kind][0] + '</span> <span class="tlkind" style="color:' + (c.k === 'E' ? '#3d5a2a' : '#7a6a52') + '">' + (c.k === 'E' ? 'example' : 'definition') + '</span>' })).join('');
  return h;
}
const MAXP = 60;
const dl = d => !d ? '' : d.from === d.to ? String(d.from) : 'ca. ' + d.from + '–' + d.to;
async function findMore(f) {
  const st = ST.more[f.key] = { phase: 'finding', done: 0, total: 0, items: [], found: 0, err: '' }; redraw();
  await new Promise(r => setTimeout(r, 30));
  const KTL = window.KTL; if (!KTL) { st.phase = 'done'; st.err = 'The timeline module is not loaded.'; return redraw(); }
  const shown = new Set([f.defn].concat(f.all).filter(Boolean).map(x => x.v + ':' + x.pg));
  let cs = KTL.candidates(f.q).filter(c => !shown.has(c.p.v + ':' + c.p.pg));
  st.found = cs.length;
  // a mix: the lectures and notes first (where his examples are), every kind of text, the likeliest first
  const by = {}; cs.forEach(c => (by[c.kind] = by[c.kind] || []).push(c));
  Object.values(by).forEach(xs => xs.sort((a, b) => b.cue - a.cue));
  const order = ['lect', 'refl', 'pub', 'draft', 'letter'], take = [];
  for (let r = 0; take.length < MAXP; r++) { let n = 0; for (const k of order) { const xs = by[k] || []; for (let j = 0; j < (k === 'lect' ? 2 : 1); j++) { const x = xs[r * (k === 'lect' ? 2 : 1) + j]; if (x && take.length < MAXP) { take.push(x); n++; } } } if (!n) break; }
  st.total = take.length; st.phase = 'reading'; redraw();
  const form = f.en + ' (' + f.de + (f.la ? ', ' + f.la : '') + ')' + (f.tip ? ': ' + f.tip : '');
  const batches = []; for (let k = 0; k < take.length; k += 20) batches.push(take.slice(k, k + 20));
  const one = async b => {
    const r = await fetch('/api/examples', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ form, items: b.map(c => ({ id: c.id, cite: ref(c.p) + ' · ' + (WORKS[c.p.w] ? WORKS[c.p.w].short : ''), date: c.d ? dl(c.d) : 'undated', text: c.text })) }) }).then(r => r.json());
    if (r.error) throw new Error(r.error);
    for (const c of b) { const x = r.out[c.id]; if (x) Object.assign(c, { k: x.k, q: x.q, en: x.en, why: x.why }); c.date = c.d ? dl(c.d) : ''; c.y = c.d ? (c.d.from + c.d.to) / 2 : null; }
    st.done += b.length; redraw();
  };
  try { const queue = batches.slice(); await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); })); }
  catch (e) { st.err = String(e.message || e); }
  st.items = take.filter(c => c.k); st.phase = 'done'; redraw();
  try { const ran = LS.get('forms.ran', []); if (!ran.includes(f.key)) LS.set('forms.ran', ran.concat(f.key)); } catch (e) {}
}

window.KFORMS = { findMore, ST, FM, spanIn };

/* ── Quiz: one of Kant's examples; which form? ── */
const QUIZ = { judgments: ['judgments'], inf: ['immediate', 'syllogisms', 'judgment-inf', 'chains', 'fallacies'], all: null };
function newQuiz(scope) {
  const groups = QUIZ[scope] !== undefined ? QUIZ[scope] : [scope];
  const pool = FD.forms.filter(f => f.all.length && (!groups || groups.includes(f.group)));
  if (pool.length < 2) return null;
  const f = pool[Math.floor(Math.random() * pool.length)], x = f.all[Math.floor(Math.random() * f.all.length)];
  // wrong answers: forms of the same group first (the hard ones), never a form the same passage also exemplifies
  const same = new Set(FD.forms.filter(g => g.all.some(y => y.q === x.q)).map(g => g.key));
  const near = pool.filter(g => !same.has(g.key) && g.group === f.group), far = pool.filter(g => !same.has(g.key) && g.group !== f.group);
  const shuf = a => a.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  const opts = shuf([f].concat(shuf(near).slice(0, 3), shuf(far)).slice(0, 4));
  return { scope, f, x, opts, ans: null };
}
function quizView() {
  const q = ST.quiz;
  if (!q) return '<div class="small muted">Not enough examples for a quiz here yet.</div>';
  const sc = ST.score;
  let h = '<div class="small muted"><span class="lnk" data-fopen="">Forms</span> › Quiz' + (q.scope !== 'all' ? ' · ' + esc(QUIZ[q.scope] ? (q.scope === 'inf' ? 'inferences' : 'the twelve judgments') : (GR.get(q.scope) || {}).en || '') : '') + '<span style="float:right">' + sc.right + ' of ' + sc.all + ' right · <span class="lnk" data-fqreset="1">reset</span></span></div>' +
    '<h2 style="margin-top:6px">Which form is this an example of?</h2>' +
    '<div class="fq"><div class="fde" style="font-size:1.15rem">„' + esc(tidy(q.x.q)) + '“</div>' + (ST.en || q.ans ? '<div class="fen">' + esc(q.x.en) + '</div>' : '') + '<div class="fsrc muted">AA ' + q.x.v + ':' + q.x.pg + (q.x.src ? ' · ' + esc(q.x.src) : '') + '</div></div>' +
    '<div class="fopts">' + q.opts.map(o => '<button class="btn fopt' + (q.ans ? (o === q.f ? ' right' : o.key === q.ans ? ' wrong' : '') : '') + '" data-fans="' + o.key + '"' + (q.ans ? ' disabled' : '') + '>' + esc(o.en) + '</button>').join('') + '</div>' +
    '<label class="small"><input type="checkbox" id="fen"' + (ST.en ? ' checked' : '') + '> show the English before I answer</label>';
  if (q.ans) h += '<div class="ftip" style="margin-top:12px"><b>' + (q.ans === q.f.key ? 'Right.' : 'Not quite: it is ' + esc(q.f.en) + '.') + '</b> ' + esc(q.x.why || '') + '<div class="small" style="margin-top:6px"><span class="lnk" data-fopen="' + q.f.key + '">' + esc(q.f.en) + ': Kant’s definition and examples</span> · <span class="lnk" data-fgo="' + q.x.v + ':' + q.x.pg + '" data-fqq="' + esc(q.x.q) + '">open the page</span></div></div><button class="btn pri" data-fquiz="' + q.scope + '" style="margin-top:10px">Next →</button>';
  return h;
}

function redraw() { if (S.tab === 'forms') drawForms(); }
function drawForms() {
  const v = document.getElementById('v-forms'); if (!v) return;
  const main = ST.mode === 'quiz' ? quizView() : ST.key && FM.get(ST.key) ? formView(FM.get(ST.key)) : overview();
  const keep = document.activeElement && document.activeElement.id === 'ffilter';
  v.innerHTML = '<div class="fwrap"><aside class="fnav">' + nav() + '</aside><section class="fmain">' + main + '</section></div>';
  if (keep) { const i = document.getElementById('ffilter'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
function openForm(k) { ST.mode = null; ST.key = k || null; drawForms(); toHash(); const m = document.querySelector('#v-forms .fmain'); if (m) m.scrollTop = 0; window.scrollTo(0, 0); }

document.addEventListener('click', e => {
  const t = e.target.closest('[data-fopen],[data-fgo],[data-fsave],[data-fmore],[data-fsaveall],[data-fquiz],[data-fans],[data-fqreset],[data-fsearch],[data-ftl]');
  if (!t || !t.closest('#v-forms')) return;
  const d = t.dataset;
  if (d.fopen != null) return openForm(d.fopen);
  if (d.fgo) { const [v, pg] = d.fgo.split(':').map(Number); return goQuote(v, pg, d.fqq || ''); }
  if (d.fsave) { const [v, pg] = d.fsave.split(':').map(Number); const p = pageOf(v, pg); if (p) addNote(p, d.fqq, { note: d.fnote || '', tags: ['forms'] }); return; }
  if (d.fmore) { const f = FM.get(d.fmore); if (f) findMore(f); return; }
  if (d.fsaveall) { const st = ST.more[d.fsaveall], f = FM.get(d.fsaveall); if (!st) return; const got = st.items.filter(c => c.k === 'E' || c.k === 'D'); got.forEach(c => addNote(c.p, c.q || c.text.slice(0, 300), { note: f.en + (c.k === 'E' ? ' — example' : ' — definition') + (c.en ? ': ' + c.en : ''), tags: ['forms', 'form: ' + f.en] })); toast(got.length + ' passages saved to Research, tagged “form: ' + f.en + '”'); return; }
  if (d.fquiz) { ST.mode = 'quiz'; ST.quiz = newQuiz(d.fquiz); drawForms(); window.scrollTo(0, 0); return; }
  if (d.fans && ST.quiz && !ST.quiz.ans) { ST.quiz.ans = d.fans; ST.score.all++; if (d.fans === ST.quiz.f.key) ST.score.right++; LS.set('forms.score', ST.score); drawForms(); return; }
  if (d.fqreset) { ST.score = { right: 0, all: 0 }; LS.set('forms.score', ST.score); drawForms(); return; }
  if (d.fsearch) { const f = FM.get(d.fsearch); $('#q').value = f.q; S.q = f.q; showTab('search'); doSearch(); return; }
  if (d.ftl) { const f = FM.get(d.ftl); if (window.KTL) { drawTrends.mode = 'tl'; showTab('trends'); window.KTL.trace(f.de.replace(/\s*\(.*\)$/, '').split(/[;:]/)[0].trim()); } return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'ffilter') { ST.filter = e.target.value; drawForms(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'fen') { ST.en = e.target.checked; LS.set('forms.en', ST.en); drawForms(); }
});

/* Help, and a link from the welcome page */
const _help = window.drawHelp;
window.drawHelp = function () {
  _help();
  const v = document.getElementById('v-help'); if (!v) return;
  v.insertAdjacentHTML('afterbegin', '<h2>Forms: Kant’s logical forms, with his examples</h2><ul class="small"><li>The <b>Forms</b> tab has every form of Kant’s logic (concepts; the twelve forms of judgment; analytic and synthetic; immediate inferences; syllogisms; induction and analogy; fallacies; definition and division; the principles of truth; opinion, belief and knowledge), each with <b>his definition</b> and <b>his own examples</b>, in German or Latin and English, with the page. Click a reference to open the page with the words marked.</li><li><b>Find more examples</b> reads every passage where the form’s words occur, in the lecture transcripts, his notes and all the works, and keeps those where he gives an example (Claude on this Mac; a few minutes the first time, then saved).</li><li><b>Quiz me</b> shows one of his examples and asks which form it is.</li></ul>');
};
const _welcome = window.welcome;
window.welcome = function () {
  const h = _welcome();
  return h.replace(/(<\/h2>|<\/h1>)/, '$1<div class="small" style="margin:4px 0 8px">New: <span class="lnk" onclick="showTab(\'forms\')">Kant’s logical forms, with his own examples →</span></div>');
};

const _st = window.start;
window.start = function () { _st(); if (FQ && FM.get(FQ)) { ST.key = FQ; showTab('forms'); } };

document.head.insertAdjacentHTML('beforeend', '<style>' +
  '.fwrap{display:flex;gap:22px;align-items:flex-start} .fnav{width:230px;flex:none;position:sticky;top:8px;max-height:calc(100vh - 140px);overflow:auto;font-size:14px;padding-right:4px} .fmain{flex:1;min-width:0;max-width:900px}' +
  '.ffilter{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:999px;padding:4px 12px;background:var(--card);font:inherit;margin-bottom:6px}' +
  '.fngh{margin:10px 0 2px;font:600 .72rem var(--cz);letter-spacing:.06em;color:var(--mute);text-transform:uppercase} .fni,.fng{padding:2px 8px;border-radius:6px;cursor:pointer;line-height:1.3} .fni:hover,.fng:hover{background:var(--chip)} .fni.on,.fng.on{background:var(--acc);color:var(--bg)} .fng{font-weight:600;color:var(--acc)}' +
  '.fh3{font:600 .9rem var(--cz);letter-spacing:.05em;color:var(--acc2);margin:18px 0 6px;border-bottom:1px solid var(--line2);padding-bottom:2px}' +
  '.fq{border:1px solid var(--line);border-radius:8px;background:var(--card);padding:9px 13px;margin:7px 0} .fq.def{border-left:4px solid var(--acc)}' +
  '.fde{font-size:1.04rem;line-height:1.5} .fen{color:#2f4b2f;margin-top:4px;line-height:1.45} .fwhy{font-size:.88rem;color:var(--mute);margin-top:4px;font-style:italic} .fsrc{font-size:.85rem;margin-top:5px}' +
  '.fnames{font-size:1.02rem;margin:-2px 0 6px} .fpat{display:inline-block;font-family:ui-monospace,Menlo,monospace;font-size:.86rem;background:var(--chip);border-radius:6px;padding:3px 9px;margin:2px 0 8px}' +
  '.ftip{background:rgba(139,94,60,.07);border-left:3px solid var(--acc2);border-radius:4px;padding:8px 12px;margin:4px 0 8px;line-height:1.5} .ftip .lab{font:600 .68rem var(--cz);letter-spacing:.08em;color:var(--acc2);margin-right:4px}' +
  '.ftable{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0} .ftc{border:1px solid var(--line);border-radius:8px;background:var(--card);padding:6px 8px} .ftt{font:600 .8rem var(--cz);color:var(--acc);margin-bottom:4px}' +
  '.fti{padding:4px 6px;border-radius:6px;cursor:pointer} .fti:hover{background:var(--chip)} .fteg{color:var(--mute);line-height:1.3;margin-top:1px} .ftcat{border-top:1px dashed var(--line2);margin-top:4px;padding-top:3px}' +
  '.fcols{display:grid;grid-template-columns:1fr 1fr;gap:18px} .fsq{width:100%;max-width:460px;height:auto} .fsq line{stroke:var(--acc2);stroke-width:1.5} .fsq line.dg{stroke-dasharray:5 4} .fsqv{font:600 20px var(--cz);fill:var(--acc)} .fsqs{font-size:13px;fill:var(--mute)} .fsql{font-size:14px;fill:var(--acc);cursor:pointer;text-decoration:underline} .fsql:hover{fill:var(--warn)}' +
  '.fbtns{margin:8px 0} .fopts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0} .fopt{font-size:1rem;padding:.35rem 1rem} .fopt.right{background:var(--ok);color:#fff;border-color:var(--ok)} .fopt.wrong{background:var(--warn);color:#fff;border-color:var(--warn)}' +
  '.fpn{display:flex;justify-content:space-between;margin-top:18px;border-top:1px solid var(--line2);padding-top:8px} .fchip .tiny{margin-left:2px}' +
  '@media (max-width:900px){.fwrap{flex-direction:column}.fnav{position:static;width:100%;max-height:220px}.ftable{grid-template-columns:1fr 1fr}.fcols{grid-template-columns:1fr}}' +
  '</style>');
})();

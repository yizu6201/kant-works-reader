/* ═══════════════════════════════════════════════════════════════════════════
   WHOSE WORDS — the standing of every passage as evidence for what Kant thought.
   A scholar weighs a sentence differently when it is from a work Kant published, a note in his own hand (and from
   when), a letter he wrote or one written to him, a compilation an editor made from his notes, a student’s
   transcript of his lectures, or the textbook he lectured on. This puts that on every hit and every page:
     · a mark on each result and a line under the page’s heading, with what to keep in mind about such a source;
     · “Whose words” in the side panel: all texts · Kant’s own writing (no transcripts, no textbooks, no
       predecessors) · only what Kant published;
     · KEV.status(p, pos) for the other tools (the Workshop sorts evidence by it).
   Letters: whether a letter is Kant’s or to Kant is read from the letter headings (data/refs.js: “An …” / “Von …”).
   Notes: the date is Adickes’ phase (data/dating.js), when the note can be placed. Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const R = window.REFS || { letter: {} };
const LET = {};     // vol → [[page, offset, who, date, number]] in order
for (const [n, x] of Object.entries(R.letter || {})) (LET[x[0]] = LET[x[0]] || []).push([x[1], x[2], x[3], x[4], n]);
for (const v in LET) LET[v].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
function letterAt(p, pos) {
  const L = LET[p.v]; if (!L) return null;
  let hit = null; for (const x of L) { if (x[0] < p.pg || (x[0] === p.pg && x[1] <= (pos || 0))) hit = x; else break; }
  return hit;
}
const TRANSCRIPT = { LHer: 'Herder’s notes, 1762–64', LBl: 'Blomberg, c. early 1770s', LPh: 'Philippi, 1772', LPö: 'Pölitz, c. 1780s', LBu: 'Busolt, c. 1789–90', LDW: 'Dohna-Wundlacken, 1792', WL: 'Wiener Logik, c. 1780–82', MMr: 'Mrongovius, 1782–83', MK3: 'K3, c. 1794–95', LMr: 'Mrongovius, 1782–83' };
const KINDS = {
  pub:       ['published by Kant', '#5b3a1e', 5, 'A work Kant published (or saw through the press). His considered public statement; still read it in its context and its edition (A or B).'],
  writing:   ['Kant’s own text', '#6b4a2a', 4, 'A finished or nearly finished text by Kant that he did not publish himself, or an official writing. His words, but not his public statement.'],
  letterBy:  ['letter by Kant', '#2f5d8a', 4, 'A letter Kant wrote: his words, to one person, at one moment, often unguarded or tactical.'],
  letterTo:  ['letter to Kant', '#7f95ab', 0.5, 'A letter written TO Kant: not Kant’s words. Evidence of how others read him, or of what he was answering.'],
  refl:      ['Kant’s note', '#b8860b', 3, 'A note in Kant’s hand (Reflexion), private, often an experiment in thought; dated only by Adickes’ handwriting phases, which are uncertain.'],
  textbook:  ['textbook text', '#9a8a70', 0, 'The textbook Kant lectured on (Baumgarten, Meier), printed in the AA with his notes: not Kant’s words.'],
  draft:     ['Kant’s draft', '#7a6a5a', 3, 'Preparatory work, drafts or the Opus postumum: Kant’s words, unfinished, sometimes later rejected by him.'],
  edited:    ['edited for Kant', '#8b5a8b', 2.5, 'Compiled by an editor from Kant’s notes or lecture materials, published with his consent. How far the wording is Kant’s is disputed: check against the notes and transcripts.'],
  transcript:['student transcript', '#3d6b35', 2, 'A student’s notes of Kant’s lectures, often a copy of a copy, sometimes compiled from several years. Evidence of what Kant taught, not his wording; it often follows the textbook.'],
  pred:      ['predecessor', '#555', 0, 'Not Kant: a text by one of the authors he read.'],
  app:       ['editors’ matter', '#999', 0, 'Front matter or the AA editors’ notes: not Kant.'],
};
const EDITED = { Log: 'Jäsche (1800)', PG: 'Rink (1802)', Päd: 'Rink (1803)' };
const WRITING_PUB = { Erkl: 1 };      // public declarations: published in the press by Kant
function status(p, pos) {
  if (isPred(p)) { const c = PREDV.get(p.v); return mk('pred', c.author + ', ' + c.short.replace(/^[^,]*,\s*/, '') + ' (' + c.year + ')'); }
  const W = WORKS[p.w]; if (!W) return mk('app');
  const ab = W.abbr, v = p.v;
  if (v <= 8) return mk('pub', W.short + ' (' + W.year + ')');
  if (EDITED[ab]) return mk('edited', 'ed. ' + EDITED[ab]);
  if (W.kind === 'letters') {
    const L = letterAt(p, pos);
    if (L) return /^Von\b/.test(L[2]) ? mk('letterTo', 'Br. ' + L[4] + ' · ' + L[2] + (L[3] ? ', ' + L[3] : '')) : mk('letterBy', 'Br. ' + L[4] + ' · ' + L[2] + (L[3] ? ', ' + L[3] : ''));
    return mk('letterBy', W.short, 'Whether this is by Kant or to him could not be read from the letter headings: look at the heading above.');
  }
  if (W.kind === 'writing') return WRITING_PUB[ab] ? mk('pub', W.short) : mk('writing', W.short + ' (' + W.year + ')');
  if (ab === 'BM') return mk('textbook', 'Baumgarten, Metaphysica, with Kant’s notes', 'Baumgarten’s Latin text, as Kant’s copy had it, with Kant’s notes printed beside it: check which you are reading.');
  if (W.kind === 'notes' && v >= 14 && v <= 19) {
    const d = window.KTL && KTL.dateAt ? KTL.dateAt(p, pos || 0) : null;
    const when = d && d.from && /Refl/.test(d.basis || '') ? d.basis + ' (' + d.from + (d.to && d.to !== d.from ? '–' + d.to : '') + ')' : '';
    return mk('refl', when || W.short, v === 16 ? 'In AA 16 Kant’s notes are printed with the § of Meier’s Auszug they were written beside: the § text is Meier’s, not Kant’s.' : '');
  }
  if (W.kind === 'notes') return mk('draft', W.short + (W.year ? ' (c. ' + W.year + ')' : ''));
  if (W.kind === 'lecture') return mk('transcript', TRANSCRIPT[ab] || W.short.replace(/^Vorlesungen über \w+: /, ''));
  return mk('pub', W.short);
}
function mk(k, sub, extra) { const K = KINDS[k]; return { k, lab: K[0], col: K[1], w: K[2], tip: K[3] + (extra ? ' ' + extra : ''), sub: sub || '' }; }
const badge = (st, small) => '<span class="evb" style="--ev:' + st.col + '" title="' + esc(st.tip) + '">' + esc(st.lab) + (st.sub && !small ? ' · <span class="evs">' + esc(st.sub) + '</span>' : '') + '</span>';

/* the filter: whose words to search */
const EV = { mode: LS.get('ev', 'all') };
const okKind = { all: () => true, kant: k => !['transcript', 'textbook', 'pred', 'app', 'letterTo'].includes(k), pub: k => k === 'pub' };
const _inScope = window.inScope;
window.inScope = function (p) {
  if (!_inScope(p)) return false;
  if (EV.mode === 'all') return true;
  if (isPred(p)) return false;
  const st = status(p, 0);
  return st.k === 'letterTo' || st.k === 'letterBy' ? EV.mode === 'kant' : okKind[EV.mode](st.k);
};

/* marks on the results */
function decorate() {
  if (!S.flat) return;
  document.querySelectorAll('#hitlist .hit[data-hit]:not([data-ev])').forEach(el => {
    const x = S.flat[+el.dataset.hit]; el.dataset.ev = 1; if (!x) return;
    const st = status(x.h.p, x.sp ? x.sp[0] : 0), c = el.querySelector('.c');
    if (c) c.insertAdjacentHTML('beforeend', badge(st, true));
  });
}
const obs = new MutationObserver(() => decorate());

/* the line under the page's heading */
const _open = window.openPage;
window.openPage = function (p, hl) {
  _open(p, hl);
  const rh = document.querySelector('#reader .rhead'); if (!rh || rh.querySelector('.evline')) return;
  const m = document.querySelector('#rbody mark');
  const pos = m ? (m.textContent && textOf(p).indexOf(m.textContent)) : 0;
  const st = status(p, pos > 0 ? pos : 0);
  rh.insertAdjacentHTML('beforeend', '<div class="evline small">' + badge(st) + ' <span class="tiny muted">' + esc(st.tip) + '</span></div>');
};

/* side panel */
function panel() {
  const side = document.getElementById('side'); if (!side || document.getElementById('evsel')) return;
  const h3 = [...side.querySelectorAll('h3')].find(h => /Sort results/.test(h.textContent));
  const html = '<h3 title="How much a passage can tell you about what Kant himself thought">Whose words</h3>' +
    '<select id="evsel" style="width:100%"><option value="all">All texts</option><option value="kant">Kant’s own writing (no transcripts, textbooks, letters to him)</option><option value="pub">Only what Kant published</option></select>' +
    '<div class="tiny muted" style="margin-top:3px">Every hit says what kind of source it is. <span class="lnk" style="cursor:pointer;color:var(--acc)" id="evhelp">What the marks mean</span></div>';
  if (h3) h3.insertAdjacentHTML('beforebegin', html); else side.insertAdjacentHTML('beforeend', html);
  const sel = document.getElementById('evsel'); sel.value = EV.mode;
  sel.onchange = () => { EV.mode = sel.value; LS.set('ev', EV.mode); if (S.q) doSearch(); };
  document.getElementById('evhelp').onclick = () => { showTab('help'); setTimeout(() => { const e = document.getElementById('evlegend'); if (e) e.scrollIntoView(); }, 50); };
}
function legend() {
  return '<div id="evlegend"><h2>Whose words: the marks on every passage</h2><p class="small">How much a passage can tell you about what Kant himself thought depends on what kind of text it is. The finder marks each:</p><ul class="small">' +
    Object.entries(KINDS).map(([k, K]) => '<li>' + badge({ col: K[1], lab: K[0], tip: K[3], sub: '' }) + ' ' + esc(K[3]) + '</li>').join('') +
    '</ul><p class="small">Use <b>Whose words</b> in the side panel to search only Kant’s own writing, or only what he published. A page of letters or of AA 16 can hold more than one kind: the mark on a hit is for the place of the hit.</p></div>';
}
const _help = window.drawHelp;
window.drawHelp = function () { _help(); const h = document.getElementById('v-help'); if (h && !h.querySelector('#evlegend')) h.insertAdjacentHTML('afterbegin', legend()); };

document.head.insertAdjacentHTML('beforeend', '<style>.evb{display:inline-block;font-size:11px;line-height:1.5;padding:0 7px;border-radius:999px;border:1px solid var(--ev);color:var(--ev);background:color-mix(in srgb,var(--ev) 7%,transparent);white-space:nowrap;margin-left:6px;vertical-align:1px}.evs{opacity:.85}.evline{margin-top:5px}.evline .evb{margin-left:0}</style>');

const _start = window.start;
window.start = function () {
  _start(); panel();
  const r = document.getElementById('results'); if (r) obs.observe(r, { childList: true, subtree: true });
  decorate();
};
window.KEV = { status, badge, KINDS, mode: () => EV.mode };
})();

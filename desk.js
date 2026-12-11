/* ═══════════════════════════════════════════════════════════════════════════
   THE RESEARCH DESK — for working in the finder over years, not minutes.
   Loaded after the finder's own script; it wraps a few of its functions and adds:
     · everything you make is saved to disk (research/store.json, through server.py) with a dated copy each day,
       as well as in the browser, so a cleared browser or a new one loses nothing;
     · projects (a chapter, a paper): what you save goes into the one you are working on, each has a research log,
       and exports to Word or Markdown with its citations and a bibliography;
     · your notes in the margin of the page you read, and marked on the results that have them;
     · citations in the forms you write in: AA and A/B in the text, a Chicago footnote, a quotation with its
       reference, BibTeX;
     · pinned searches that remember their filters and say how many hits they had, a dated history of searches,
       bookmarks, and the pages you read last;
     · ⌘K: go to anything by typing it.
   Local only: nothing here leaves this Mac.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const D = { v: 1, at: 0, projects: [], cur: '', pins: [], hist: [], reads: [], marks: [], prefs: { cite: 'intext' } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const now = () => Date.now();
const day = t => new Date(t).toISOString().slice(0, 10);
const when = t => { const d = new Date(t), s = (now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : s < 86400 * 7 ? Math.round(s / 86400) + ' days ago' : d.toISOString().slice(0, 10); };
const proj = id => D.projects.find(x => x.id === id);
const pageKey = p => p.v + ':' + p.pdf;
const notesOn = p => NB.filter(n => n.v === p.v && n.pdf === p.pdf);
const pOfNote = n => P.find(q => q.v === n.v && q.pdf === n.pdf);

/* ── saving: the browser and the disk ── */
const DISK = SERVED && window.top === window && !/_probe/.test(location.pathname);   // a test page (or the finder inside one) never writes over your research
let lastSaved = '', saveT = 0, savedAt = 0, saveErr = '', dirty = false, retryT = 0;
/* what this tab deleted, so that the server does not keep it (it keeps whatever a tab only does not have) */
const KNOWN = new Set();
function idsNow() { const s = new Set(); NB.forEach(n => s.add(String(n.id))); (D.projects || []).forEach(p => s.add(String(p.id)));
  for (const [k, L] of Object.entries(D.ws || {})) if (k !== 'dgs' && Array.isArray(L)) L.forEach(x => x && s.add(String(x.id != null ? x.id : x.label))); return s; }
function snapshot() {
  const now = idsNow(); D.gone = D.gone || [];
  for (const id of KNOWN) if (!now.has(id)) { D.gone.push(id); KNOWN.delete(id); }
  now.forEach(id => KNOWN.add(id));
  return Object.assign({}, D, { notes: NB, at: D.at });
}
/* what the disk kept that this tab did not have (another tab made it): take it in */
function adoptKept(k) {
  if (!k) return; let n = 0;
  if (k.notes) { const h = new Set(NB.map(x => String(x.id))); for (const x of k.notes) if (!h.has(String(x.id))) { NB.push(x); KNOWN.add(String(x.id)); n++; } }
  if (k.projects) for (const x of k.projects) if (!D.projects.some(p => p.id === x.id)) { D.projects.push(x); KNOWN.add(String(x.id)); n++; }
  for (const [name, L] of Object.entries(k.ws || {})) { const A = (D.ws = D.ws || {})[name] = D.ws[name] || []; for (const x of L) { const id = String(x.id != null ? x.id : x.label); if (!A.some(y => String(y.id != null ? y.id : y.label) === id)) { A.push(x); KNOWN.add(id); n++; } } }
  if (n) { lastSaved = JSON.stringify(NB); LS.set('desk', Object.assign({}, D)); LS.set('notes', NB); if (S.tab === 'notes' && window.drawNotes) window.drawNotes(); }
}
function persist(soon) {
  D.at = now();
  LS.set('desk', Object.assign({}, D));
  LS.set('notes', NB);
  clearTimeout(saveT);
  if (!DISK) return;
  dirty = true;
  saveT = setTimeout(sendNow, soon ? 50 : 1200);
}
function sendNow() {
  clearTimeout(saveT); saveT = 0; const sent = D.at;
  return fetch('/api/store', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snapshot()) })
    .then(r => { if (!r.ok) throw new Error('the server answered ' + r.status); return r.json(); })
    .then(j => { savedAt = now(); saveErr = ''; if (D.at === sent) dirty = false; clearTimeout(retryT); adoptDgs(j.newer); adoptKept(j.kept); drawStatus(); })
    .catch(e => { saveErr = /fetch|network|Load failed/i.test(String(e)) ? 'the finder’s server is not answering' : String(e.message || e); drawStatus();
      clearTimeout(retryT); retryT = setTimeout(() => { if (dirty) sendNow(); }, 15000); });   // and again, until it is saved
}
/* diagrams the disk has newer copies of (changed in another tab or window): take them */
function adoptDgs(list) {
  if (!list || !list.length) return;
  D.ws = D.ws || {}; const L = D.ws.dgs = D.ws.dgs || []; const ch = [];
  for (const d of list) { const i = L.findIndex(x => x.id === d.id); if (i < 0) { L.push(d); ch.push(d.id); } else if ((d.at || 0) > (L[i].at || 0)) { L[i] = d; ch.push(d.id); } }
  if (ch.length) { LS.set('desk', Object.assign({}, D)); document.dispatchEvent(new CustomEvent('desk-dgs', { detail: ch })); }
}
/* the inbox: projects, passages and literature made for you on this Mac (research/inbox/), taken in once, by id:
   nothing you have is replaced, and a file taken in is kept in research/inbox/done/ */
let inboxBusy = false;
async function takeInbox() {
  if (!DISK || !load.done || inboxBusy) return; inboxBusy = true;
  try {
    const j = await fetch('/api/inbox').then(r => r.json()); const said = [];
    for (const it of (j.items || [])) {
      const x = it.data || {}; let n = 0;
      for (const p of (x.projects || [])) if (!D.projects.some(q => q.id === p.id)) { D.projects.push(p); n++; }
      const have = new Set(NB.map(q => q.id));
      for (const q of (x.notes || [])) if (!have.has(q.id)) { NB.push(q); n++; }
      D.ws = D.ws || {};
      for (const [k, L] of Object.entries(x.ws || {})) { const A = D.ws[k] = D.ws[k] || []; for (const y of L) { const o = A.find(z => z.id === y.id); if (!o) { const { fill, ...z } = y; A.push(z); n++; } else if (y.fill) { let c = 0; for (const [f, v] of Object.entries(y)) if (f !== 'fill' && (o[f] === undefined || o[f] === '' || o[f] === null)) { o[f] = v; c++; } if (c) n++; } } }   // fill: add the fields an entry lacks (a judgment, a priority), never change one it has
      if (x.logadd) { const p = D.projects.find(q => q.id === x.logadd.proj); if (p && !(p.log || '').includes(x.logadd.text.trim().slice(0, 60))) { p.log = (p.log || '') + x.logadd.text; n++; } }
      if (n) said.push(x.label || it.name);
      lastSaved = JSON.stringify(NB);
      await sendNow();
      if (!saveErr) await fetch('/api/inbox-done', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: it.name }) });
    }
    if (said.length) { if (S.tab === 'notes' && window.drawNotes) window.drawNotes(); if (window.toast) toast('Added to Research: ' + said.join(', ')); }
  } catch (e) { } finally { inboxBusy = false; }
}
document.addEventListener('desk-loaded', () => setTimeout(takeInbox, 500));
function refetchDgs() {
  takeInbox();
  if (!DISK || !load.done) return;
  fetch('/api/store').then(r => r.json()).then(srv => adoptDgs(((srv || {}).ws || {}).dgs)).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (DISK && dirty) sendNow(); } else refetchDgs(); });
window.addEventListener('focus', refetchDgs);
function watch() {   // the finder changes NB itself (saving, notes, tags): notice and save
  const s = JSON.stringify(NB);
  if (s !== lastSaved) { lastSaved = s; NB.forEach(n => { if (!('proj' in n)) n.proj = D.cur || ''; }); persist(); }
}
async function load() {
  Object.assign(D, LS.get('desk', {}));
  NB.forEach(n => { if (!('proj' in n)) n.proj = ''; });      // what was saved before projects belongs to none
  if (!DISK) { load.done = true; document.dispatchEvent(new Event('desk-loaded')); return; }
  try {
    const srv = await fetch('/api/store').then(r => r.json());
    if (srv && srv.notes) {
      // join the two copies, the browser's and the disk's, so that neither can wipe out the other: the newer
      // copy of a note or project wins, and nothing either has is dropped
      const newer = (srv.at || 0) > (D.at || 0);
      const join = (a, b, key) => { const m = new Map((a || []).map(x => [key(x), x])); for (const x of b || []) if (!m.has(key(x)) || newer) m.set(key(x), x); return [...m.values()]; };
      NB.splice(0, NB.length, ...join(NB, srv.notes, n => n.id).sort((a, b) => String(b.id).localeCompare(String(a.id))));
      D.projects = join(D.projects, srv.projects, x => x.id); D.pins = join(D.pins, srv.pins, x => x.id); D.marks = join(D.marks, srv.marks, pageKeyOf);
      D.reads = join(D.reads, srv.reads, pageKeyOf).sort((a, b) => b.at - a.at).slice(0, 300);
      D.hist = join(D.hist, srv.hist, x => x.at + x.q).sort((a, b) => b.at - a.at).slice(0, 1000);
      if (newer) { if (srv.cur != null) D.cur = srv.cur; if (srv.prefs) D.prefs = srv.prefs; }
      // the Workshop's things (arguments, literature, claims tested, readings): each kind joined by id the same way
      { const w = D.ws || {}, sw = srv.ws || {}; D.ws = {}; for (const k of new Set([...Object.keys(w), ...Object.keys(sw)])) D.ws[k] = join(w[k], sw[k], x => x.id); }
      savedAt = srv.at || 0;
    }
  } catch (e) { saveErr = 'the server did not answer'; }
  lastSaved = JSON.stringify(NB);
  load.done = true; document.dispatchEvent(new Event('desk-loaded'));
  persist(true);
}
const pageKeyOf = x => x.v + ':' + x.pdf;
window.KDESK = { D, persist, proj, status: () => ({ disk: DISK, served: SERVED, savedAt, saveErr, dirty }), saveNow: () => DISK ? sendNow() : Promise.resolve(), cur: () => proj(D.cur), loaded: () => load.done, citeAs: (p, how, q) => citeAs(p, how, q) };
window.addEventListener('beforeunload', () => { if (DISK) navigator.sendBeacon('/api/store', new Blob([JSON.stringify(snapshot())], { type: 'application/json' })); });

/* ── citations ── */
const FULL = { Baumgarten: 'Alexander Gottlieb Baumgarten', Meier: 'Georg Friedrich Meier', Wolff: 'Christian Wolff', Leibniz: 'Gottfried Wilhelm Leibniz' };
// the A/B page: of the words quoted, when there are any (the Critique's page numbers in the AA's margin), else of the AA page
let CQ = '';
const AB = p => ((CQ && window.KDG && KDG.abAt ? KDG.abAt(p, CQ) : abOf(p)) || '').replace(/\s*\/\s*/g, '/');
function workOf(p) { return p.w >= 0 ? WORKS[p.w] : null; }
function citeIn(p) {
  if (isPred(p)) { const c = PREDV.get(p.v); return c.short + ', ' + labShort(p); }
  const W = workOf(p), ab = AB(p);
  if (ab) return 'KrV ' + ab;
  return (W ? W.abbr + ', ' : '') + 'AA ' + p.v + ':' + p.pg;
}
function citeNote(p) {
  if (isPred(p)) { const c = PREDV.get(p.v); return (FULL[c.author] || c.author) + ', *' + c.title.replace(/ \(.*\)$/, '') + '* (' + c.ed + '), ' + labShort(p) + '.'; }
  const W = workOf(p), ab = AB(p);
  return 'Immanuel Kant, ' + (W ? '*' + W.title.replace(/ \(.*?\)$/, '') + '* (' + W.year + '), ' : '') + 'AA ' + p.v + ':' + (p.pg ?? '—') + (ab ? ' (' + ab + ')' : '') + '.';
}
function citeChicago(p) {
  if (isPred(p)) return citeNote(p);
  const W = workOf(p), ab = AB(p);
  return 'Immanuel Kant, ' + (W ? '*' + W.title.replace(/ \(.*?\)$/, '') + '* (' + W.year + '), in ' : '') + '*Kants gesammelte Schriften*, ed. Königlich Preußische Akademie der Wissenschaften (Berlin: Reimer / de Gruyter, 1900–), ' + p.v + ':' + (p.pg ?? '—') + (ab ? ' (' + ab + ')' : '') + '.';
}
function bibKey(p) { const W = workOf(p); return (isPred(p) ? PREDV.get(p.v).author : 'Kant').toLowerCase() + (W ? W.year : '') + (W ? W.abbr.toLowerCase().replace(/[^a-z0-9]/g, '') : ''); }
function bibtex(p) {
  const W = workOf(p);
  if (isPred(p)) { const c = PREDV.get(p.v); return '@book{' + bibKey(p) + ',\n  author = {' + (FULL[c.author] || c.author).split(' ').reverse().join(', ').replace(/^(\S+), (.*)$/, '$1, $2') + '},\n  title = {' + c.title + '},\n  note = {' + c.ed + '},\n  year = {' + c.year + '}\n}'; }
  return '@incollection{' + bibKey(p) + ',\n  author = {Kant, Immanuel},\n  title = {' + (W ? W.title.replace(/ \(.*?\)$/, '') : 'Akademie-Ausgabe') + '},\n  booktitle = {Kants gesammelte Schriften},\n  volume = {' + p.v + '},\n  publisher = {Reimer / de Gruyter},\n  address = {Berlin},\n  year = {' + (W ? W.year : '') + '},\n  note = {Akademie-Ausgabe (AA)}\n}';
}
const plainMd = s => s.replace(/\*([^*]+)\*/g, '$1');
function citeAs(p, how, quote) { CQ = quote && !/…$/.test(quote) ? quote : ''; try { return citeAs1(p, how, quote); } finally { CQ = ''; } }
function citeAs1(p, how, quote) {
  if (how === 'intext') return '(' + citeIn(p) + ')';
  if (how === 'note') return plainMd(citeNote(p));
  if (how === 'chicago') return plainMd(citeChicago(p));
  if (how === 'bib') return bibtex(p);
  if (how === 'quote') return '„' + (quote || '').replace(/\s+/g, ' ').trim() + '“ (' + citeIn(p) + ')';
  return citeFull(p);
}
const CITE_LABEL = [['intext', 'In the text', '(GMS, AA 4:421) · (KrV A 51/B 75)'], ['note', 'Footnote', 'Immanuel Kant, Title (year), AA 4:421.'], ['chicago', 'Chicago, full', 'with the edition, for a first note'], ['quote', 'Quotation with reference', '„…“ (AA 4:421), from what you selected'], ['bib', 'BibTeX', 'for Zotero or LaTeX']];
function citeMenu(p, at, quote) {
  closePop();
  const box = document.createElement('div'); box.id = 'citepop'; box.className = 'deskpop';
  box.innerHTML = '<div class="tiny muted" style="margin-bottom:4px">COPY A CITATION · ' + esc(citeIn(p)) + '</div>' + CITE_LABEL.map(([k, l, d]) =>
    '<div class="citerow' + (D.prefs.cite === k ? ' on' : '') + '" data-citeas="' + k + '"><b>' + l + '</b> <span class="tiny muted">' + esc(d) + '</span><div class="small mono">' + esc(citeAs(p, k, quote || (p.t || '').slice(0, 80) + '…')).replace(/\n/g, '<br>') + '</div></div>').join('') +
    '<div class="tiny muted" style="margin-top:4px">The one you pick becomes the default for “Copy citation”.</div>';
  document.body.appendChild(box);
  const r = at.getBoundingClientRect(); box.style.left = Math.max(8, Math.min(innerWidth - 470, r.left)) + 'px'; box.style.top = (r.bottom + 6 + scrollY) + 'px';
  box._p = p; box._q = quote;
}
function closePop() { ['citepop', 'palette'].forEach(id => { const x = document.getElementById(id); if (x) x.remove(); }); }

/* ── projects ── */
function newProject() {
  const name = prompt('Name of the project (a chapter, a paper, a question):', ''); if (!name) return null;
  const x = { id: uid(), name: name.trim(), desc: '', log: '', created: now() }; D.projects.push(x); D.cur = x.id; persist(); return x;
}
function projChip() {
  const x = proj(D.cur);
  return '<span class="deskproj" data-desk="projects" title="What you save goes into this project. Click to change it.">' + (x ? '✎ Working on: <b>' + esc(x.name) + '</b>' : '✎ No project chosen · <u>choose one</u>') + '</span>';
}

/* ── the reader: your notes in the margin, bookmark, a note on the page ── */
const _open = window.openPage;
window.openPage = function (p, hl) {
  _open(p, hl);
  try { decorateReader(p); } catch (e) { console.error(e); }
  D.reads = [{ v: p.v, pdf: p.pdf, pg: p.pg, at: now() }].concat(D.reads.filter(r => !(r.v === p.v && r.pdf === p.pdf))).slice(0, 300); persist();
};
function decorateReader(p) {
  const head = document.querySelector('#reader .rhead'); if (!head) return;
  document.querySelectorAll('#reader .deskbar, #reader .mynotes, #reader #explainbox').forEach(x => x.remove());
  const marked = D.marks.some(m => m.v === p.v && m.pdf === p.pdf);
  const ns = notesOn(p);
  head.insertAdjacentHTML('beforeend', '<div class="deskbar small">' + projChip() +
    ' <button class="btn sm" data-desk="mark" title="Bookmark this page (b)">' + (marked ? '★ Bookmarked' : '☆ Bookmark') + '</button>' +
    ' <button class="btn sm" data-desk="pagenote" title="A note on the whole page (n)">✎ Note on this page</button>' + '</div>');
  if (ns.length) {
    const box = '<div class="mynotes"><div class="lab">YOUR NOTES ON THIS PAGE · ' + ns.length + '</div>' + ns.map(n => '<div class="mn" data-deskgo="' + n.id + '">' +
      (n.quote && !n.pagenote ? '<div class="small q">„' + esc(n.quote.slice(0, 220)) + (n.quote.length > 220 ? '…' : '') + '“</div>' : '') +
      (n.note ? '<div class="small">' + esc(n.note) + '</div>' : '<div class="tiny muted">no note yet: click to write one</div>') +
      '<div class="tiny muted">' + esc((proj(n.proj) || {}).name || 'no project') + (n.tags && n.tags.length ? ' · ' + esc(n.tags.join(', ')) : '') + ' · ' + esc(n.t || '') + '</div></div>').join('') + '</div>';
    const body = document.getElementById('rbody'); if (body) body.insertAdjacentHTML('beforebegin', box);
    for (const n of ns) if (n.quote && !n.pagenote) markQuote(document.getElementById('rbody'), n.quote, n.note || 'your note');
  }
}
/* mark the stretch of the page a note quotes, across the page's text nodes */
function markQuote(root, quote, title) {
  if (!root) return;
  const words = quote.split(/\s+/).filter(Boolean).slice(0, 14).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (words.length < 2) return;
  const nodes = [], tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n, all = '';
  while ((n = tw.nextNode())) { nodes.push([n, all.length]); all += n.nodeValue; }
  const m = new RegExp(words.join('[\\s\\-‐⸗¬]+'), 'i').exec(all) || new RegExp(words.slice(0, 4).join('[\\s\\-‐⸗¬]+'), 'i').exec(all); if (!m) return;
  let a = m.index; const end = Math.min(all.length, a + Math.max(m[0].length, quote.length + 20));
  const target = quote.replace(/\s+/g, ' ').trim().length;
  let b = a, got = 0; while (b < all.length && got < target) { if (!/\s/.test(all[b]) || (b && !/\s/.test(all[b - 1]))) got++; b++; }
  b = Math.min(b, end);
  for (let k = nodes.length - 1; k >= 0; k--) {
    const [node, off] = nodes[k], len = node.nodeValue.length;
    const s = Math.max(a, off), e = Math.min(b, off + len); if (s >= e) continue;
    const r = document.createRange(); r.setStart(node, s - off); r.setEnd(node, e - off);
    const mk = document.createElement('mark'); mk.className = 'mine'; mk.title = 'Your note: ' + title; r.surroundContents(mk);
  }
}

/* ── results: which pages carry your notes; pin the search ── */
const obs = new MutationObserver(() => { obs.disconnect(); try { decorateResults(); } finally { obs.observe(document.getElementById('results'), { childList: true, subtree: true }); } });
function decorateResults() {
  const res = document.getElementById('results'); if (!res) return;
  const withNotes = new Set(NB.map(n => n.v + ':' + n.pdf)), marks = new Set(D.marks.map(m => m.v + ':' + m.pdf));
  res.querySelectorAll('[data-hit]').forEach(el => {
    if (el.dataset.desk) return; el.dataset.desk = '1';
    const x = S.flat[+el.dataset.hit]; if (!x) return; const k = x.h.p.v + ':' + x.h.p.pdf;
    const c = el.querySelector('.c') || el.querySelector('td.ref');
    if (c && withNotes.has(k)) c.insertAdjacentHTML('beforeend', ' <span class="minetag" title="You have notes on this page">✎ your note</span>');
    if (c && marks.has(k)) c.insertAdjacentHTML('beforeend', ' <span class="minetag" title="Bookmarked">★</span>');
  });
  if (S.q && S.tab === 'search' && !res.querySelector('.pinbar') && S.flat && S.flat.length >= 0 && res.querySelector('[data-hit], .empty')) {
    const pinned = D.pins.find(x => x.hash === location.hash);
    res.insertAdjacentHTML('afterbegin', '<div class="pinbar small">' + projChip() + ' <button class="btn sm" data-desk="pin">' + (pinned ? '📌 Pinned' : '📌 Pin this search') + '</button>' +
      ' <span class="tiny muted">A pinned search keeps its filters and its count, so you see when a new text or translation adds hits.</span></div>');
  }
}
const _search = window.doSearch;
window.doSearch = function () {
  const r = _search.apply(this, arguments);
  try {
    if (S.q) {
      const n = S.flat ? S.flat.length : 0;
      if (!D.hist.length || D.hist[0].q !== S.q || D.hist[0].hash !== location.hash) D.hist.unshift({ q: S.q, hash: location.hash, n, at: now() }); else D.hist[0].n = n;
      D.hist = D.hist.slice(0, 1000);
      const pin = D.pins.find(x => x.hash === location.hash); if (pin) { if (pin.n !== n) { pin.prev = pin.n; pin.n = n; } pin.seen = now(); }
      persist();
    }
  } catch (e) { console.error(e); }
  return r;
};
function runHash(h) { location.hash = h; fromHash(); syncControls(); showTab('search'); doSearch(); }

/* ── the start page: where you were ── */
const _welcome = window.welcome;
const START = [
  ['🔎', 'Find where Kant discusses something', 'Type a word in German, Latin or English — <i>Urtheil</i>, <i>possibile</i>, “thing in itself” — and every form of it is found.', 'search'],
  ['📖', 'Open a page you have a reference for', '4:421 · B 75 · Refl. 3720 · BM § 7 — press ⌘K and type it.', 'palette'],
  ['📚', 'Look up one of Kant’s terms', 'German, Latin and English side by side, with where he defines it.', 'terms'],
  ['⚖️', 'Compare Kant with Baumgarten, Meier, Wolff, Leibniz', 'One question to all five at once.', 'compare'],
  ['🗂', 'Keep what you find', 'Save a passage (☆), note on it, start a project for a paper; it is all kept on this Mac.', 'notes'],
];
window.welcome = function () {
  let h = _welcome().replace('<div style="max-width:720px">', '<div style="max-width:720px"><div class="starthere"><div class="lab">START HERE</div>' +
    START.map(([i, t, d, k]) => '<div class="st" data-deskstart="' + k + '"><span class="si">' + i + '</span><div><b>' + t + '</b><div class="small muted">' + d + '</div></div></div>').join('') + '</div>');
  const reads = D.reads.slice(0, 6).map(r => P.find(q => q.v === r.v && q.pdf === r.pdf) ? [P.find(q => q.v === r.v && q.pdf === r.pdf), r.at] : null).filter(Boolean);
  const pins = D.pins.slice(0, 8), x = proj(D.cur);
  if (!reads.length && !pins.length && !D.projects.length) return h + '<div class="deskwel small muted" style="max-width:720px;margin-top:14px">New: <b>⌘K</b> goes to anything — a page (4:421, B 75), a work, a term, a project. Start a <span class="lnk" data-desk="newproj">project</span> to collect what you save for a chapter or a paper.</div>';
  return h + '<div class="deskwel" style="max-width:760px">' +
    (x ? '<div class="small" style="margin:14px 0 4px">' + projChip() + ' · ' + NB.filter(n => n.proj === x.id).length + ' notes · <span class="lnk" data-desk="projects">open it</span></div>' : '') +
    (reads.length ? '<h3>Continue where you left off</h3>' + reads.map(([p, t]) => '<div class="cn" data-copen="' + p.i + '"><b>' + esc(ref(p)) + '</b> <span class="muted tiny">' + esc(workOf(p) ? workOf(p).short : '') + ' · ' + when(t) + '</span></div>').join('') : '') +
    (pins.length ? '<h3>Pinned searches</h3>' + pins.map(pinRow).join('') : '') +
    '<p class="tiny muted" style="margin-top:10px"><b>⌘K</b> go to anything · <b>b</b> bookmark the page · <b>n</b> a note on the page · everything is saved to research/store.json on this Mac, with a copy each day.</p></div>';
};
function pinRow(x) {
  const diff = x.prev != null && x.n != null && x.n !== x.prev ? ' <span class="minetag">' + (x.n > x.prev ? '+' : '') + (x.n - x.prev) + ' since</span>' : '';
  return '<div class="cn" data-deskpin="' + x.id + '"><b>' + esc(x.label || x.q) + '</b> <span class="muted tiny">' + (x.n != null ? x.n.toLocaleString('en') + ' hits' : '') + diff + (x.seen ? ' · run ' + when(x.seen) : '') + '</span>' +
    '<span style="float:right" class="tiny"><span class="lnk" data-deskunpin="' + x.id + '">unpin</span></span></div>';
}

/* ── the Research view (the Notebook tab) ── */
let view = 'notes', pfilter = '';
const _notes = window.drawNotes;
window.drawNotes = function () {
  const tabs = [['notes', 'Notes ' + NB.length], ['projects', 'Projects ' + D.projects.length], ['pins', 'Pinned ' + D.pins.length], ['hist', 'History'], ['marks', 'Bookmarks ' + D.marks.length], ['reads', 'Read lately'], ['backup', 'Saving & backups']];
  const top = '<div class="desktabs">' + tabs.map(([k, l]) => '<span class="chip ' + (view === k ? 'on' : '') + '" data-deskview="' + k + '">' + esc(l) + '</span>').join('') + '</div>';
  if (view === 'proj' && proj(PV.id)) { drawProject(); return; }
  if (view === 'notes' && pfilter && pfilter !== '-' && proj(pfilter)) { PV.id = pfilter; view = 'proj'; drawProject(); return; }
  if (view === 'notes') {
    const found = NB.filter(n => (n.tags || []).includes('found by Claude'));
    const keepNB = NB.slice(); if (found.length && !pfilter) { NB.splice(0, NB.length, ...NB.filter(n => !(n.tags || []).includes('found by Claude'))); }
    try { _notes(); } finally { if (NB.length !== keepNB.length) NB.splice(0, NB.length, ...keepNB); }
    if (found.length && !pfilter) { const byP = new Map(); found.forEach(n => byP.set(n.proj, (byP.get(n.proj) || 0) + 1));
      document.getElementById('v-notes').insertAdjacentHTML('afterbegin', '<div class="pjfound">' + [...byP].map(([pid, k]) => '<span>' + k + ' passages found by Claude are in the project <span class="lnk" data-deskproj="' + esc(pid) + '"><b>' + esc((proj(pid) || {}).name || 'no project') + '</b> →</span></span>').join('<br>') + '</div>'); }
    const v = document.getElementById('v-notes');
    const intro = v.querySelector('p.muted'); if (intro && /Kept in this browser/.test(intro.textContent)) intro.textContent = 'Passages you saved, with your notes, tags and projects. Saved as you go on this Mac (research/store.json), with a copy each day; see “Saving & backups”.';
    v.insertAdjacentHTML('afterbegin', top + '<div class="small" style="margin:6px 0 10px">' + projChip() + ' · show: ' +
      ['', '-'].concat(D.projects.map(x => x.id)).map(id => '<span class="chip ' + (pfilter === id ? 'on' : '') + '" data-deskpf="' + id + '">' + esc(id === '' ? 'all projects' : id === '-' ? 'no project' : proj(id).name) + '</span>').join('') + '</div>');
    v.querySelectorAll('.nb[data-nb]').forEach(el => {
      const n = NB.find(x => x.id === el.dataset.nb); if (!n) return;
      if (pfilter && (pfilter === '-' ? n.proj : n.proj !== pfilter)) { el.style.display = 'none'; return; }
      el.insertAdjacentHTML('beforeend', '<div class="small" style="margin-top:4px">Project: <select data-nbproj="' + n.id + '"><option value="">none</option>' + D.projects.map(x => '<option value="' + x.id + '"' + (n.proj === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>' +
        ' · <span class="lnk" data-desknbcite="' + n.id + '">cite as…</span></div>');
    });
    return;
  }
  let h = top;
  if (view === 'projects') {
    h += '<h2>Projects</h2><p class="muted small">A project collects what you save for one piece of work. Choose the one you are working on: everything you save goes into it. Each has a research log, and exports to Word or Markdown with its citations and a bibliography.</p><button class="btn sm" data-desk="newproj">+ New project</button>';
    h += D.projects.map(x => { const ns = NB.filter(n => n.proj === x.id);
      return '<div class="projcard' + (x.id === D.cur ? ' cur' : '') + '"><div><b style="font-size:17px">' + esc(x.name) + '</b> <span class="muted small">' + ns.length + ' notes · since ' + day(x.created) + '</span>' +
        '<span style="float:right" class="small"><button class="btn sm pri" data-deskproj="' + x.id + '">Open</button> ' + (x.id === D.cur ? '<b>working on it</b>' : '<span class="lnk" data-deskcur="' + x.id + '">work on this</span>') + ' · <span class="lnk" data-deskren="' + x.id + '">rename</span> · <span class="lnk" data-deskdelp="' + x.id + '" style="color:var(--warn)">delete</span></span></div>' +
        '<input data-deskdesc="' + x.id + '" value="' + esc(x.desc || '') + '" placeholder="The question it pursues, in a line" style="width:100%;margin:6px 0">' +
        '<details' + ((x.log || '').length < 600 ? ' open' : '') + '><summary class="tiny muted" style="cursor:pointer">RESEARCH LOG · what you found, what to look at next</summary><div class="tiny" style="margin:3px 0"><span class="lnk" data-desklogday="' + x.id + '">+ today</span></div><textarea data-desklog="' + x.id + '" style="width:100%;min-height:110px">' + esc(x.log || '') + '</textarea></details>' +
        '<div class="small" style="margin-top:4px">Export: <span class="lnk" data-deskexp="doc:' + x.id + '">Word</span> · <span class="lnk" data-deskexp="md:' + x.id + '">Markdown</span> · <span class="lnk" data-deskexp="bib:' + x.id + '">BibTeX</span> · <span class="lnk" data-deskpf="' + x.id + '" data-deskview="notes">its notes</span></div></div>'; }).join('');
    if (!D.projects.length) h += '<div class="empty">No project yet.</div>';
  } else if (view === 'pins') {
    h += '<h2>Pinned searches</h2><p class="muted small">Pin a search from its results (📌). It keeps the filters it had: volumes, works, predecessors, context. The count tells you when a new text or translation adds hits.</p>' + (D.pins.length ? D.pins.map(pinRow).join('') : '<div class="empty">Nothing pinned yet.</div>');
  } else if (view === 'hist') {
    const by = new Map(); D.hist.forEach(x => { const d = day(x.at); if (!by.has(d)) by.set(d, []); by.get(d).push(x); });
    h += '<h2>Searches, by day</h2><p class="muted small">Every search you ran, with its filters and how many hits it had then. Click one to run it again.</p>' +
      (by.size ? [...by].map(([d, xs]) => '<div class="tiny muted" style="margin-top:8px">' + d + '</div>' + xs.map(x => '<div class="cn" data-deskrun="' + esc(x.hash) + '"><b>' + esc(x.q) + '</b> <span class="tiny muted">' + x.n + ' hits · ' + new Date(x.at).toTimeString().slice(0, 5) + (x.hash.includes('v=') || x.hash.includes('w=') ? ' · filtered' : '') + (x.hash.includes('ctx=') ? ' · in context' : '') + '</span></div>').join('')).join('') : '<div class="empty">No searches yet.</div>');
  } else if (view === 'marks' || view === 'reads') {
    const L = (view === 'marks' ? D.marks : D.reads).map(r => [P.find(q => q.v === r.v && q.pdf === r.pdf), r.at]).filter(x => x[0]);
    h += '<h2>' + (view === 'marks' ? 'Bookmarks' : 'Pages you read lately') + '</h2>' + (L.length ? L.map(([p, t]) => '<div class="cn" data-copen="' + p.i + '"><b>' + esc(ref(p)) + '</b> <span class="muted tiny">' + esc(workOf(p) ? workOf(p).short : '') + ' · ' + when(t) + '</span>' +
      (view === 'marks' ? '<span style="float:right" class="tiny lnk" data-deskunmark="' + pageKey(p) + '">remove</span>' : '') + '<div class="small muted">' + esc((p.t || '').replace(/\s+/g, ' ').slice(0, 160)) + '…</div></div>').join('') : '<div class="empty">None yet. ' + (view === 'marks' ? 'Press b, or ☆ Bookmark, on a page.' : '') + '</div>');
  } else if (view === 'backup') {
    h += '<h2>Saving and backups</h2><div id="deskstatus" class="small"></div><p class="small">Everything you make here (notes, projects, logs, pins, bookmarks, history) is saved as you go, in two places: this browser, and <code>~/Jesus Kant Works Finder/research/store.json</code> on this Mac, with a dated copy each day in <code>research/backups/</code> (the last 90 days). To move to another Mac, copy the <code>research</code> folder. It never goes to GitHub or iCloud.</p>' +
      '<p class="small"><button class="btn sm" data-desk="dljson">Download everything (JSON)</button> <label class="btn sm" style="cursor:pointer">Restore from a file…<input type="file" id="deskimp" accept=".json" hidden></label></p>';
  }
  document.getElementById('v-notes').innerHTML = h; drawStatus();
};
function drawStatus() {
  document.dispatchEvent(new Event('desk-saved'));
  const el = document.getElementById('deskstatus'); if (!el) return;
  el.innerHTML = !SERVED ? '<b>Online copy:</b> your notes are saved in this browser only.'
    : saveErr ? '<b style="color:var(--warn)">Not saved to disk:</b> ' + esc(saveErr) + '. Still saved in this browser.'
    : savedAt ? '✓ Saved to disk ' + when(savedAt) + '.' : 'Saving…';
}

/* ── a project's page: its passages by kind of text and by work, one line each; open a line for the passage ── */
const PV = { id: null, f: '', tag: '', open: new Set(), all: false, unread: false };
const PJKIND = [['pub', 'Published by Kant'], ['edited', 'Edited for Kant (Jäsche, Rink)'], ['writing', 'Kant’s own texts, unpublished'], ['refl', 'Kant’s notes (Reflexionen)'], ['transcript', 'Lectures: student transcripts'],
  ['draft', 'Drafts, Vorarbeiten, Opus postumum'], ['letterBy', 'Letters by Kant'], ['letterTo', 'Letters to Kant'], ['textbook', 'Textbooks printed in the AA (Baumgarten, Meier)'], ['pred', 'Kant’s predecessors'], ['app', 'The AA editors’ notes and front matter']];
function hitRe(q) {     // the words of the search, for marking them in the passage (old and new spellings alike)
  const ch = c => ({ s: '[sſ]', k: '[kc]', c: '[ck]', t: 't[h]?', ä: '(?:ä|ae|a)', ö: '(?:ö|oe|o)', ü: '(?:ü|ue|u)', '*': '\\p{L}*', '?': '\\p{L}' })[c] || c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const word = w => [...w.toLowerCase()].map(ch).join('');
  q = String(q || '');
  // a phrase in quotes is marked as a whole; otherwise each word, but not the short ones (der, an) on their own
  const parts = [...q.matchAll(/"([^"]+)"/g)].map(m => m[1].trim().split(/\s+/).map(word).join('[\\s\\-¬—]+'));
  q.replace(/"[^"]*"/g, ' ').replace(/[()]/g, ' ').split(/\s+/).filter(w => w && !/^(OR|AND|NOT)$/.test(w) && (w.length >= 4 || /\*/.test(w))).forEach(w => parts.push(word(w)));
  if (!parts.length) return null;
  try { return new RegExp('(' + parts.join('|') + ')', 'giu'); } catch (e) { return null; }
}
function snip(n, len) {
  const t = String(n.quote || '').replace(/^…\s*|\s*…$/g, ''), re = hitRe(n.q); let a = 0;
  if (re) { re.lastIndex = 0; const m = re.exec(t); if (m) a = Math.max(0, m.index - 90); }
  let s = t.slice(a, a + (len || 230)); if (a > 0) s = '…' + s.replace(/^\S*\s/, ''); if (a + (len || 230) < t.length) s = s.replace(/\s\S*$/, '') + '…';
  return mark(s, re);
}
const mark = (s, re) => { const e = esc(s); if (!re) return e; re.lastIndex = 0; return e.replace(re, '<mark>$1</mark>'); };
function pjInfo(n) {
  const p = pOfNote(n); const st = p && window.KEV ? KEV.status(p) : null;
  const k = st ? st.k : n.v >= 100 ? 'pred' : n.w < 0 ? 'app' : 'pub';
  const W = WORKS[n.w];
  const work = k === 'pred' ? (PREDV.get(n.v) ? PREDV.get(n.v).author + ', ' + PREDV.get(n.v).short.replace(/^[^,]*,\s*/, '') + ' (' + PREDV.get(n.v).year + ')' : 'Predecessor')
    : k === 'app' ? 'AA ' + n.v + ', editors’ notes' : W ? (W.title || W.short) + (W.year ? ' (' + W.year + ')' : '') : 'AA ' + n.v;
  const where = String(n.short || '').replace(/^[^,]*,\s*(?=AA|§|S\.|p\.)/, '').replace(/^.*?,\s*(?=§)/, '');
  return { k: k === 'letterTo' || k === 'letterBy' ? k : k, work, where, i: p ? p.i : 1e9, author: k === 'pred' && PREDV.get(n.v) ? PREDV.get(n.v).author : '' };
}
function drawProject() {
  const x = proj(PV.id), v = document.getElementById('v-notes');
  const all = NB.filter(n => n.proj === x.id).map(n => Object.assign({ n }, pjInfo(n)));
  const f = PV.f.trim().toLowerCase(), tag = PV.tag;
  const L = all.filter(o => (!PV.unread || !o.n.read) && (!tag || (o.n.tags || []).includes(tag)) && (!f || (o.n.quote + ' ' + o.n.note + ' ' + o.n.cite + ' ' + o.work).toLowerCase().includes(f)));
  const nread = all.filter(o => o.n.read).length;
  const cnt = k => all.filter(o => o.k === k).length, kant = all.filter(o => o.k !== 'pred' && o.k !== 'app').length;
  const tags = [...new Set(all.flatMap(o => o.n.tags || []))].filter(t => t !== 'found by Claude' && t !== 'predecessor' && t !== 'editors’ notes').sort();
  let h = '<div class="desktabs">' + [['notes', 'Notes'], ['projects', 'Projects ' + D.projects.length], ['pins', 'Pinned'], ['hist', 'History'], ['marks', 'Bookmarks'], ['reads', 'Read lately'], ['backup', 'Saving & backups']].map(([k, l]) => '<span class="chip" data-deskview="' + k + '">' + esc(l) + '</span>').join('') + '</div>' +
    '<div class="pjhead"><div class="tiny"><span class="lnk" data-deskview="projects">← all projects</span></div><h2 style="margin:6px 0 2px">' + esc(x.name) + '</h2>' +
    (x.desc ? '<div class="small muted" style="max-width:820px">' + esc(x.desc) + '</div>' : '') +
    '<div class="pjstats"><b>' + all.length + '</b> passages <span class="muted">·</span> <b>' + kant + '</b> in Kant <span class="muted">·</span> <b>' + cnt('pred') + '</b> in his predecessors' + (cnt('app') ? ' <span class="muted">·</span> <b>' + cnt('app') + '</b> in the editors’ notes' : '') +
    ' <span class="muted">·</span> <span title="Passages you have marked as read (the circle at the start of each line)"><b>' + nread + '</b> read</span>' +
    '<span class="pjacts">' + (x.id === D.cur ? '<span class="tiny muted">saving into this project</span>' : '<span class="lnk tiny" data-deskcur="' + x.id + '">save new passages here</span>') + ' · Export <span class="lnk" data-deskexp="doc:' + x.id + '">Word</span> · <span class="lnk" data-deskexp="md:' + x.id + '">Markdown</span> · <span class="lnk" data-deskexp="bib:' + x.id + '">BibTeX</span></span></div>' +
    (x.log ? '<details class="pjlog"><summary>How these passages were found</summary><div class="pjlogt">' + esc(x.log) + '</div><div class="tiny"><span class="lnk" data-deskview="projects">edit the log</span></div></details>' : '') + '</div>' +
    '<div class="pjsub"><span class="' + (PV.sub !== 'lit' ? 'on' : '') + '" data-pjsub="pass">Passages in the texts · ' + all.length + '</span><span class="' + (PV.sub === 'lit' ? 'on' : '') + '" data-pjsub="lit">Secondary literature · ' + pjLit(x).filter(y => !y.unverified).length + '</span></div>';
  if (PV.sub === 'lit') { v.innerHTML = h + drawPjLit(x); return; }
  h += '<div class="pjbar"><input id="pjf" placeholder="Filter these passages: a word, a work, a page…" value="' + esc(PV.f) + '">' +
    '<span class="chip' + (!tag ? ' on' : '') + '" data-pjtag="">all</span>' + tags.map(t => '<span class="chip' + (t === tag ? ' on' : '') + '" data-pjtag="' + esc(t) + '">' + esc(t) + ' <span class="muted">' + all.filter(o => (o.n.tags || []).includes(t)).length + '</span></span>').join('') +
    '<span class="chip' + (PV.unread ? ' on' : '') + '" data-pjunread="1" title="Show only the passages you have not marked as read">unread only <span class="muted">' + (all.length - nread) + '</span></span>' +
    '<span style="margin-left:auto" class="tiny"><span class="lnk" data-pjall="1">open all</span> · <span class="lnk" data-pjall="0">close all</span></span></div>' +
    (f || tag || PV.unread ? '<div class="tiny muted" style="margin:0 0 6px">' + L.length + ' of ' + all.length + ' passages</div>' : '');
  for (const [k, label] of PJKIND) {
    const S1 = L.filter(o => o.k === k); if (!S1.length) continue;
    const works = new Map(); S1.sort((a, b) => a.i - b.i).forEach(o => { if (!works.has(o.work)) works.set(o.work, []); works.get(o.work).push(o); });
    h += '<div class="pjsec"><div class="pjsech">' + label + ' <span class="muted">' + S1.length + '</span></div>';
    let lastA = '';
    for (const [w, os] of works) {
      if (k === 'pred' && os[0].author !== lastA) { lastA = os[0].author; }
      const open = PV.all || PV.open.has(k + '|' + w) || (f || tag || PV.unread) && L.length <= 60, wr = os.filter(o => o.n.read).length;
      h += '<details class="pjwork" data-pjw="' + esc(k + '|' + w) + '"' + (open ? ' open' : '') + '><summary><span class="pjwt">' + esc(w) + '</span> <span class="pjn"' + (wr ? ' title="' + wr + ' of ' + os.length + ' read"' : '') + '>' + (wr ? (wr === os.length ? '✓ ' : wr + ' / ') : '') + os.length + '</span></summary>' +
        (open ? os.map(o => pjRow(o)).join('') : '') + '</details>';
    }
    h += '</div>';
  }
  if (!L.length) h += '<div class="empty">Nothing matches.</div>';
  v.innerHTML = h;
}
const PJLITG = { 1: 'The disjunctive judgment, and community', 2: 'The title of relation; hypothetical and categorical judgments', 3: 'The table of judgments: completeness, derivation, the forms', 4: 'Eighteenth-century logic before Kant', 5: 'The third category of each title; trichotomy', 9: 'Not confirmed, or not yet searched (not in the list above)' };
function pjLit(x) { const L = (D.ws && D.ws.lit) || []; return L.filter(y => y.proj === x.id); }
function drawPjLit(x) {
  const L = pjLit(x); if (!L.length) return '<div class="empty">No literature for this project yet.</div>';
  const f = (PV.lf || '').toLowerCase();
  const G = x.id === 'pdisj6b0e4bfb' ? 'Disjunctive-judgment-reading-guide' : 'Transcendental-Deduction-literature';
  let h = '<div class="pjbar"><input id="pjlf" placeholder="Filter: an author, a word of a title…" value="' + esc(PV.lf || '') + '"><span class="tiny muted" style="margin-left:auto">' + (L.some(y => y.judge) ? 'Each checked against a publisher, journal or library page (“checked at”). “Its reading”: what the work argues; “Why read it”: Claude’s assessment, from what was read. Guide to print: <a href="/research/guides/' + G + '.pdf" target="_blank">PDF</a> · <a href="/research/guides/' + G + '.html" target="_blank">page</a>' : 'Each checked against a publisher, journal or library page (“checked at”). One line on what it is about, not what it argues. Also in Apparatus → Literature, and in the reader beside the passages it treats.') + '</span></div>';
  const PR = { essential: 0, important: 1, specialist: 2 }, pf = PV.lp || '';
  if (L.some(y => y.prio)) h += '<div class="pjbar" style="position:static;margin-top:-6px">' + [['', 'all'], ['essential', 'essential'], ['important', 'important'], ['specialist', 'specialist']].map(([k, l]) => '<span class="chip' + (pf === k ? ' on' : '') + '" data-pjlp="' + k + '">' + l + ' <span class="muted">' + L.filter(y => !k || y.prio === k).length + '</span></span>').join('') + '<span class="tiny muted" style="margin-left:8px">Essential: anyone presenting on it should know it · important · specialist</span></div>';
  const groups = new Map(); L.filter(y => (!pf || y.prio === pf) && (!f || (y.author + ' ' + y.title + ' ' + y.venue + ' ' + y.notes + ' ' + (y.position || '') + ' ' + (y.judge || '')).toLowerCase().includes(f))).sort((a, b) => (PR[a.prio] ?? 3) - (PR[b.prio] ?? 3) || String(a.author).localeCompare(String(b.author)) || String(a.year).localeCompare(String(b.year)))
    .forEach(y => { const g = y.grp || 0; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(y); });
  for (const g of [...groups.keys()].sort()) {
    const ys = groups.get(g);
    h += '<div class="pjsec"><div class="pjsech">' + esc((x.litg && x.litg[g]) || PJLITG[g] || 'Other') + ' <span class="muted">' + ys.length + '</span></div>' + ys.map(y =>
      '<div class="pjlit"><div class="t">' + (y.prio ? '<span class="pjprio pj-' + esc(y.prio) + '">' + esc(y.prio) + '</span> ' : '') + '<b>' + esc(String(y.author).replace(/;\s*/g, ' & ')) + '</b>' + (y.year ? ' (' + esc(y.year) + ')' : '') + '. ' + (y.kind === 'book' ? '<i>' + esc(y.title) + '</i>' : '“' + esc(y.title) + '”') + '. ' + esc(y.venue || '') + '</div>' +
      '<div class="a">' + (y.position ? '<b class="pjlab">Its reading</b> ' + esc(y.position) : esc(y.notes || '')) + (y.pages ? ' <span class="muted">· Where: ' + esc(y.pages) + '</span>' : '') + (y.refs ? ' <span class="muted">· Kant: ' + esc(y.refs) + '</span>' : '') + '</div>' +
      (y.judge ? '<div class="a pjjudge"><b class="pjlab">Why read it (Claude’s assessment, from what was read: ' + esc(y.read || 'abstract and reviews') + ')</b> ' + esc(y.judge) + '</div>' : '') +
      ((y.oa || y.pdf) ? '<div class="m">' + (y.pdf ? '<a href="' + esc(y.pdf) + '" target="_blank">📄 PDF on your Mac</a> ' : '') + (y.oa ? '<a href="' + esc(y.oa) + '" target="_blank" rel="noopener">free full text ↗</a>' : '') + '</div>' : '') +
      '<div class="m">' + esc((y.lang || '').toUpperCase()) + (y.src ? ' · checked at ' + String(y.src).split(/\s*;\s*/).map(u => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) + '</a>').join(', ') : '') + '</div></div>').join('') + '</div>';
  }
  return h;
}
function pjRow(o) {
  const n = o.n, open = PV.open.has('n' + n.id);
  return '<div class="pjrow' + (open ? ' open' : '') + (n.read ? ' read' : '') + '" data-pjrow="' + n.id + '"><span class="pjrd" data-pjread="' + n.id + '" title="' + (n.read ? 'Read ' + new Date(n.read).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ': click to mark as unread' : 'Mark as read') + '">' + (n.read ? '●' : '○') + '</span><span class="pjwhere lnk" data-nbopen="' + n.id + '" title="Open the page">' + esc(o.where || n.short) + '</span><span class="pjsnip">' + snip(n, open ? 2000 : 230) + '</span>' +
    (n.note ? '<span class="pjhasnote" title="You wrote a note">✎</span>' : '') +
    (open ? '<div class="pjmore">' + (n.found ? '<div class="tiny muted">' + esc(n.found) + '</div>' : '') +
      '<textarea placeholder="Your note on this passage…" data-nbnote="' + n.id + '">' + esc(n.note || '') + '</textarea>' +
      '<div class="tiny"><button class="btn sm" data-nbopen="' + n.id + '">Open the page</button> <span class="lnk" data-desknbcite="' + n.id + '">cite as…</span> · <span class="lnk" data-nbcopy="' + n.id + '">copy</span> · Tags: <input data-nbtags="' + n.id + '" value="' + esc((n.tags || []).join(', ')) + '" style="width:45%"> · <span class="lnk" style="color:var(--warn)" data-nbdel="' + n.id + '">remove</span></div></div>' : '') + '</div>';
}
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  const pj = t.closest('[data-deskproj]'); if (pj) { PV.id = pj.dataset.deskproj; PV.f = ''; PV.tag = ''; PV.open = new Set(); PV.all = false; PV.lp = ''; PV.sub = NB.some(n => n.proj === PV.id) ? 'pass' : 'lit'; view = 'proj'; showTab('notes'); window.scrollTo(0, 0); return; }
  if (view !== 'proj') return;
  const sb = t.closest('[data-pjsub]'); if (sb) { PV.sub = sb.dataset.pjsub; drawProject(); return; }
  const rd = t.closest('[data-pjread]'); if (rd) { e.preventDefault(); e.stopPropagation(); const n = NB.find(y => y.id === rd.dataset.pjread); if (n) { n.read = n.read ? 0 : Date.now(); saveNB(); persist(); drawProject(); } return; }
  const ur = t.closest('[data-pjunread]'); if (ur) { PV.unread = !PV.unread; drawProject(); return; }
  const tg = t.closest('[data-pjtag]'); if (tg) { PV.tag = tg.dataset.pjtag; drawProject(); return; }
  const al = t.closest('[data-pjall]'); if (al) { PV.all = al.dataset.pjall === '1'; if (!PV.all) PV.open = new Set([...PV.open].filter(x => x[0] === 'n')); drawProject(); return; }
  const sm = t.closest('.pjwork > summary'); if (sm) { e.preventDefault(); const k = sm.parentElement.dataset.pjw; if (PV.open.has(k) || (PV.all && !PV.open.has('!' + k))) { PV.open.delete(k); if (PV.all) { PV.all = false; } } else PV.open.add(k); drawProject(); return; }
  if (t.closest('[data-nbopen],[data-nbcopy],[data-nbdel],[data-desknbcite],textarea,input,button,a')) return;
  const r = t.closest('[data-pjrow]'); if (r) { const k = 'n' + r.dataset.pjrow; PV.open.has(k) ? PV.open.delete(k) : PV.open.add(k); drawProject(); }
}, true);
document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('[data-pjlp]'); if (c && view === 'proj') { PV.lp = c.dataset.pjlp; drawProject(); } });
document.addEventListener('input', e => { if (e.target.id === 'pjlf') { PV.lf = e.target.value; clearTimeout(PV.ft); PV.ft = setTimeout(() => { const pos = e.target.selectionStart; drawProject(); const i = document.getElementById('pjlf'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }, 250); return; }
  if (e.target.id === 'pjf') { PV.f = e.target.value; clearTimeout(PV.ft); PV.ft = setTimeout(() => { const pos = e.target.selectionStart; drawProject(); const i = document.getElementById('pjf'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }, 250); } });
/* a passage found for you keeps how it was found apart from your own note */
document.addEventListener('desk-loaded', () => { let n = 0; NB.forEach(x => { if (x.note && /^Found by Claude on /.test(x.note)) { x.found = x.note; x.note = ''; n++; } }); if (n) persist(); });

/* ── exports ── */
function projNotes(id) { return NB.filter(n => n.proj === id).map(n => [n, pOfNote(n)]).sort((a, b) => (a[1] ? a[1].i : 1e9) - (b[1] ? b[1].i : 1e9)); }
function bibliography(list) { const seen = new Map(); for (const [, p] of list) if (p) { const k = bibKey(p); if (!seen.has(k)) seen.set(k, p); } return [...seen.values()]; }
function exportProject(kind, id) {
  const x = proj(id); if (!x) return; const L = projNotes(id), safe = x.name.replace(/[^\w\- ]+/g, '').trim() || 'project';
  if (kind === 'bib') return download(safe + '.bib', bibliography(L).map(bibtex).join('\n\n') + '\n', 'text/plain');
  if (kind === 'md') {
    let s = '# ' + x.name + '\n\n' + (x.desc ? '*' + x.desc + '*\n\n' : '') + (x.log ? '## Research log\n\n' + x.log + '\n\n' : '') + '## Passages\n\n';
    L.forEach(([n, p]) => { s += '### ' + (p ? citeIn(p) : n.short) + '\n\n' + (n.quote ? '> ' + n.quote + '\n\n' : '') + (n.en ? '*English (machine translation):* ' + n.en + '\n\n' : '') + (n.note ? n.note + '\n\n' : '') + (p ? '— ' + citeNote(p) + '\n\n' : '') + (n.tags && n.tags.length ? 'Tags: ' + n.tags.join(', ') + '\n\n' : ''); });
    s += '## Works cited\n\n' + bibliography(L).map(p => '- ' + citeChicago(p).replace(/, \d+:[\d—]+.*$/, '.').replace(/, (§|p\.).*$/, '.')).join('\n') + '\n';
    return download(safe + '.md', s, 'text/markdown');
  }
  const md = t => esc(t).replace(/\*([^*]+)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
  let h = '<html><head><meta charset="utf-8"><title>' + esc(x.name) + '</title><style>body{font-family:Georgia,serif;font-size:12pt;line-height:1.45} blockquote{margin:6pt 24pt;font-size:11pt} .en{color:#335;font-size:11pt} .cite{font-size:10pt;color:#444} h3{font-size:12pt;margin-top:18pt}</style></head><body>' +
    '<h1>' + esc(x.name) + '</h1>' + (x.desc ? '<p><i>' + esc(x.desc) + '</i></p>' : '') + (x.log ? '<h2>Research log</h2><p>' + md(x.log) + '</p>' : '') + '<h2>Passages</h2>';
  L.forEach(([n, p], k) => { h += '<h3>' + (k + 1) + '. ' + esc(p ? citeIn(p) : n.short) + '</h3>' + (n.quote ? '<blockquote>' + esc(n.quote) + '</blockquote>' : '') + (n.en ? '<p class="en"><i>English (machine translation):</i> ' + esc(n.en) + '</p>' : '') + (n.note ? '<p>' + md(n.note) + '</p>' : '') + (p ? '<p class="cite">' + md(citeNote(p)) + '</p>' : ''); });
  h += '<h2>Works cited</h2><ul>' + bibliography(L).map(p => '<li>' + md(citeChicago(p).replace(/, \d+:[\d—]+.*$/, '.').replace(/, (§|p\.).*$/, '.')) + '</li>').join('') + '</ul></body></html>';
  download(safe + '.doc', h, 'application/msword');
}

/* ── ⌘K: go to anything ── */
function palette() {
  closePop();
  const box = document.createElement('div'); box.id = 'palette'; box.className = 'deskpal';
  box.innerHTML = '<input id="palq" placeholder="Go to: 4:421 · B 75 · R 3989 · Logik § 21 · BM § 7 · Grundlegung · Realgrund · a project, a pin, a note…" autocomplete="off"><div id="palres"></div><div class="tiny muted" style="padding:4px 8px">↑ ↓ choose · Enter go · Esc close</div>';
  document.body.appendChild(box);
  const q = document.getElementById('palq'); q.focus(); let items = [], sel = 0;
  const draw = () => { document.getElementById('palres').innerHTML = items.map((it, k) => '<div class="palrow' + (k === sel ? ' on' : '') + '" data-pal="' + k + '"><span class="tiny muted" style="display:inline-block;width:78px">' + esc(it[0]) + '</span>' + esc(it[1]) + '</div>').join(''); };
  const go = k => { const it = items[k]; if (!it) return; closePop(); it[2](); };
  const find = s => {
    s = s.trim(); const out = [], low = s.toLowerCase(); if (!s) return out;
    const m = s.match(AAPAGE); if (m) { const p = pageOf(+m[1], +m[2]); if (p) out.push(['page', ref(p) + ' · ' + (workOf(p) ? workOf(p).short : ''), () => openPage(p)]); }
    if (window.KREF) { const r = KREF.find(s); if (r.pure || r.ts.some(t => t.kind === 'Reflexion')) r.ts.slice(0, 6).forEach(t => out.push([t.kind, t.label + ' · ' + t.where, () => KREF.open(t)])); if (r.pure && r.ts.length) return out.concat([['search', 'Search for “' + s + '”', () => { $('#q').value = s; S.q = s; showTab('search'); doSearch(); }]]); }
    const ab = pageOfAB(s); if (ab) out.push(['Critique', s.toUpperCase() + ' → ' + ref(ab), () => openPage(ab)]);
    const pm = s.match(/^([A-Za-z]{1,4}\d?)\s*(?:§\s*)?(\d{1,4})$/); if (pm) { const c = PRED.find(c => c.abbr.toLowerCase() === pm[1].toLowerCase()); const p = c && P.find(q => q.v === c.v && q.pg === +pm[2]); if (p) out.push(['§', ref(p) + ' · ' + c.short, () => openPage(p)]); }
    WORKS.forEach(W => { if (W.first != null && (W.title.toLowerCase().includes(low) || W.short.toLowerCase().includes(low) || W.abbr.toLowerCase() === low || (W.en || '').toLowerCase().includes(low))) out.push(['work', W.short + ' (' + W.year + ')' + (W.pred ? '' : ' · AA ' + W.vol), () => openPage(P[W.first])]); });
    D.projects.forEach(x => { if (x.name.toLowerCase().includes(low)) out.push(['project', 'Work on: ' + x.name, () => { D.cur = x.id; persist(); view = 'projects'; showTab('notes'); }]); });
    D.pins.forEach(x => { if ((x.label || x.q).toLowerCase().includes(low)) out.push(['pinned', x.label || x.q, () => runHash(x.hash)]); });
    (window.KANT_TERMS || []).forEach(E => { if (out.length < 40 && [E.de, E.la, E.en].some(t => t && String(t).toLowerCase().startsWith(low))) out.push(['term', [E.de, E.la, E.en].filter(Boolean).join(' · '), () => { $('#q').value = E.en || E.de; S.q = $('#q').value; showTab('search'); doSearch(); }]); });
    NB.forEach(n => { if (out.length < 60 && ((n.note || '') + ' ' + (n.quote || '')).toLowerCase().includes(low)) out.push(['note', n.short + ' · ' + (n.note || n.quote).slice(0, 70), () => { const p = pOfNote(n); if (p) openPage(p); }]); });
    out.push(['search', 'Search for “' + s + '”', () => { $('#q').value = s; S.q = s; showTab('search'); doSearch(); }]);
    return out.slice(0, 12);
  };
  q.addEventListener('input', () => { items = find(q.value); sel = 0; draw(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') { go(sel); e.preventDefault(); }
    else if (e.key === 'Escape') closePop();
  });
  box.addEventListener('click', e => { const r = e.target.closest('[data-pal]'); if (r) go(+r.dataset.pal); });
}

/* ── clicks, keys, inputs ── */
const curP = () => S.at && P.find(q => q.v === S.at.v && q.pdf === S.at.pdf);
function toggleMark(p) {
  const k = D.marks.findIndex(m => m.v === p.v && m.pdf === p.pdf);
  if (k >= 0) { D.marks.splice(k, 1); toast('Bookmark removed'); } else { D.marks.unshift({ v: p.v, pdf: p.pdf, pg: p.pg, at: now() }); toast('Bookmarked'); }
  persist(); openPage(p);
}
function pageNote(p) {
  const t = prompt('Your note on ' + ref(p) + (proj(D.cur) ? ' (into “' + proj(D.cur).name + '”)' : '') + ':', ''); if (t == null) return;
  addNote(p, '', { note: t, pagenote: true, proj: D.cur || '' }); openPage(p);
}
document.addEventListener('click', e => {
  const t = e.target, d = k => { const el = t.closest('[data-' + k + ']'); return el ? el.getAttribute('data-' + k) : null; };
  let v;
  if (!t.closest('#citepop') && !t.closest('#palette') && !t.closest('[data-desk="cite"]') && !t.closest('[data-r="cite"]') && !t.closest('[data-desknbcite]')) closePop();
  if ((v = d('citeas')) != null) { const box = document.getElementById('citepop'); D.prefs.cite = v; persist(); copy(citeAs(box._p, v, box._q)); closePop(); return; }
  if ((v = d('desk')) != null) {
    e.stopPropagation(); const p = curP();
    if (v === 'projects') { view = 'projects'; showTab('notes'); }
    else if (v === 'newproj') { if (newProject()) { view = 'projects'; showTab('notes'); } }
    else if (v === 'mark' && p) toggleMark(p);
    else if (v === 'pagenote' && p) pageNote(p);
    else if (v === 'cite' && p) citeMenu(p, t.closest('[data-desk]'), selInReader() || '');
    else if (v === 'pin') { const ex = D.pins.findIndex(x => x.hash === location.hash);
      if (ex >= 0) D.pins.splice(ex, 1); else { const label = prompt('A name for this search (optional):', S.q); if (label == null) return; D.pins.unshift({ id: uid(), q: S.q, label: label || S.q, hash: location.hash, n: S.flat.length, seen: now(), at: now() }); }
      persist(); const b = document.querySelector('.pinbar'); if (b) b.remove(); decorateResults(); }
    else if (v === 'dljson') download('kant-research-' + day(now()) + '.json', JSON.stringify(snapshot(), null, 1), 'application/json');
    return;
  }
  // the reader's own Cite button: the formats, with the one you use most first
  if (t.closest('[data-r="cite"]') && curP()) { e.stopPropagation(); e.preventDefault(); citeMenu(curP(), t.closest('[data-r="cite"]'), selInReader() || ''); return; }
  if ((v = d('desknbcite')) != null) { const n = NB.find(x => x.id === v), p = n && pOfNote(n); if (p) citeMenu(p, t, n.quote); return; }
  if ((v = d('deskstart')) != null) { if (v === 'search') { $('#q').focus(); } else if (v === 'palette') palette(); else { if (v === 'notes') view = 'notes'; showTab(v); } return; }
  if ((v = d('deskview')) != null) { view = v; if (t.dataset.deskpf != null) pfilter = t.dataset.deskpf; showTab('notes'); return; }
  if ((v = d('deskpf')) != null) { pfilter = v; drawNotes(); return; }
  if ((v = d('deskcur')) != null) { D.cur = v; persist(); drawNotes(); return; }
  if ((v = d('deskren')) != null) { const x = proj(v), n = prompt('New name:', x.name); if (n) { x.name = n.trim(); persist(); drawNotes(); } return; }
  if ((v = d('deskdelp')) != null) { const x = proj(v); if (confirm('Delete the project “' + x.name + '”? Its notes stay in your notebook, without a project.')) { D.projects = D.projects.filter(y => y.id !== v); NB.forEach(n => { if (n.proj === v) n.proj = ''; }); if (D.cur === v) D.cur = ''; persist(); drawNotes(); } return; }
  if ((v = d('desklogday')) != null) { const ta = document.querySelector('[data-desklog="' + v + '"]'); ta.value = (ta.value ? ta.value.replace(/\s*$/, '') + '\n\n' : '') + day(now()) + ' — '; ta.focus(); proj(v).log = ta.value; persist(); return; }
  if ((v = d('deskexp')) != null) { const [k, id] = v.split(':'); exportProject(k, id); return; }
  if ((v = d('deskpin')) != null && !t.closest('[data-deskunpin]')) { const x = D.pins.find(y => y.id === v); if (x) runHash(x.hash); return; }
  if ((v = d('deskunpin')) != null) { D.pins = D.pins.filter(y => y.id !== v); persist(); S.tab === 'notes' ? drawNotes() : (document.querySelector('.deskwel') && ($('#results').innerHTML = welcome())); return; }
  if ((v = d('deskrun')) != null) { runHash(v); return; }
  if ((v = d('deskunmark')) != null) { D.marks = D.marks.filter(m => pageKey(m) !== v); persist(); drawNotes(); return; }
  if ((v = d('deskgo')) != null) { view = 'notes'; pfilter = ''; showTab('notes'); setTimeout(() => { const el = document.querySelector('.nb[data-nb="' + v + '"]'); if (el) { el.scrollIntoView({ block: 'center' }); const ta = el.querySelector('textarea'); if (ta) ta.focus(); } }, 30); return; }
}, true);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.desklog) { proj(t.dataset.desklog).log = t.value; persist(); }
  if (t.dataset.deskdesc) { proj(t.dataset.deskdesc).desc = t.value; persist(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.nbproj) { const n = NB.find(x => x.id === t.dataset.nbproj); if (n) { n.proj = t.value; persist(); } }
  if (t.id === 'deskimp' && t.files[0]) { t.files[0].text().then(s => { const x = JSON.parse(s); if (!x.notes) return toast('Not a research file'); if (!confirm('Replace everything here with this file? (Today’s copy on disk stays in research/backups.)')) return; NB.splice(0, NB.length, ...x.notes); for (const k of ['projects', 'cur', 'pins', 'hist', 'reads', 'marks', 'prefs']) if (x[k] != null) D[k] = x[k]; persist(true); drawNotes(); toast('Restored'); }); }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); return; }
  if (e.key === 'Escape') closePop();
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  const p = curP();
  if (e.key === 'b' && p) toggleMark(p);
  if (e.key === 'n' && p) { e.preventDefault(); pageNote(p); }
});


/* ── styles ── */
document.head.insertAdjacentHTML('beforeend', '<style>' +
  '.deskbar{margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}' +
  '.deskproj{cursor:pointer;color:var(--acc);font-size:13px}' +
  '.mynotes{margin:10px 0;padding:8px 10px;border-left:3px solid #c9a227;background:rgba(201,162,39,.08);border-radius:4px}' +
  '.mynotes .lab,.desktabs+div .lab{font-size:11px;letter-spacing:.08em;color:#8a6d00}' +
  '.mn{padding:4px 0;cursor:pointer;border-bottom:1px dotted rgba(0,0,0,.08)} .mn:last-child{border:0} .mn .q{font-style:italic}' +
  'mark.mine{background:rgba(201,162,39,.28);border-bottom:2px solid #c9a227}' +
  '.minetag{font-size:11px;color:#8a6d00;border:1px solid rgba(201,162,39,.6);border-radius:999px;padding:0 6px;margin-left:6px}' +
  '.pinbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px}' +
  '.pjhead{border-bottom:1px solid var(--line);padding-bottom:10px;margin-bottom:10px}' +
  '.pjstats{margin-top:8px;font-size:14px;display:flex;flex-wrap:wrap;gap:4px;align-items:baseline}.pjacts{margin-left:auto;font-size:13px}' +
  '.pjlog{margin-top:8px}.pjlog summary{cursor:pointer;font-size:13px;color:var(--acc)}.pjlogt{white-space:pre-wrap;font-size:12.5px;line-height:1.5;color:#555;background:rgba(0,0,0,.025);border-radius:8px;padding:10px 12px;margin:6px 0;max-height:340px;overflow:auto}' +
  '.pjbar{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:0 0 12px;position:sticky;top:0;background:var(--bg,#fbf8f1);padding:6px 0;z-index:2}.pjbar input{flex:1 1 260px;border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-size:14px}' +
  '.pjsub{display:flex;gap:18px;margin:4px 0 10px;border-bottom:1px solid var(--line)}.pjsub span{padding:6px 2px;cursor:pointer;font-size:15px;color:var(--mut,#777);border-bottom:2px solid transparent;margin-bottom:-1px}.pjsub span.on{color:inherit;border-bottom-color:var(--acc);font-weight:600}' +
  '.pjsec{margin:0 0 16px}.pjsech{font:600 12px var(--sans,system-ui);letter-spacing:.07em;text-transform:uppercase;color:var(--mut,#7a6a55);margin:0 0 4px;padding-bottom:3px;border-bottom:1px solid var(--line)}' +
  '.pjwork>summary{cursor:pointer;list-style:none;padding:6px 8px;border-radius:6px;display:flex;align-items:baseline;gap:8px}.pjwork>summary::-webkit-details-marker{display:none}.pjwork>summary:before{content:"▸";color:var(--mut,#999);width:10px}.pjwork[open]>summary:before{content:"▾"}.pjwork>summary:hover{background:rgba(0,0,0,.035)}' +
  '.pjwt{font-family:var(--serif);font-size:16px}.pjn{margin-left:auto;font-size:12px;color:var(--mut,#888);background:rgba(0,0,0,.05);border-radius:10px;padding:0 8px}' +
  '.pjrow{display:grid;grid-template-columns:18px 200px 1fr auto;gap:10px;padding:6px 8px 6px 10px;border-top:1px solid rgba(0,0,0,.05);cursor:pointer;align-items:baseline}.pjrow:hover{background:rgba(0,0,0,.025)}.pjrow.open{background:rgba(139,94,60,.05)}' +
  '.pjwhere{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pjsnip{font-family:var(--serif);font-size:14.5px;line-height:1.45;color:#333}.pjsnip mark{background:#f6e7b8;padding:0 1px}.pjhasnote{color:var(--acc)}.pjprio{font:11px var(--sans,system-ui);text-transform:uppercase;letter-spacing:.05em;border-radius:4px;padding:1px 5px;vertical-align:1px}.pj-essential{background:#8b5e3c;color:#fff}.pj-important{background:#efe3d3;color:#6b4a2a}.pj-specialist{background:#eee;color:#666}.pjlab{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#8b5e3c;margin-right:4px}.pjjudge{color:#333}.pjrd{color:var(--acc);font-size:13px;cursor:pointer;user-select:none}.pjrd:hover{opacity:.6}.pjrow.read .pjsnip{color:#8a8a8a}' +
  '.pjmore{grid-column:2/-1;margin-top:6px}.pjmore textarea{width:100%;min-height:54px;margin:6px 0 4px;border:1px solid var(--line);border-radius:6px;padding:6px;font:14px var(--serif)}' +
  '.pjfound{margin:0 0 12px;padding:8px 12px;border:1px dashed var(--line);border-radius:8px;font-size:14px}' +
  '.pjlit{padding:8px 8px 8px 26px;border-top:1px solid rgba(0,0,0,.05)}.pjlit .t{font-family:var(--serif);font-size:15px}.pjlit .a{font-size:13px;color:#555;margin-top:2px}.pjlit .m{font-size:11.5px;color:var(--mut,#888);margin-top:2px}' +
  '.deskpop{position:absolute;z-index:60;width:460px;background:var(--bg,#fbf8f1);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.18);padding:10px}' +
  '.citerow{padding:6px;border-radius:6px;cursor:pointer} .citerow:hover,.citerow.on{background:rgba(0,0,0,.04)} .mono{font-family:ui-monospace,Menlo,monospace;font-size:12px;word-break:break-word}' +
  '.deskpal{position:fixed;z-index:70;left:50%;top:12vh;transform:translateX(-50%);width:min(680px,92vw);background:var(--bg,#fbf8f1);border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 50px rgba(0,0,0,.25)}' +
  '#palq{width:100%;box-sizing:border-box;border:0;border-bottom:1px solid var(--line);padding:14px 16px;font-size:17px;background:transparent;outline:none}' +
  '.palrow{padding:7px 12px;cursor:pointer} .palrow.on,.palrow:hover{background:rgba(0,0,0,.05)}' +
  '.desktabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}' +
  '.projcard{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:10px 0} .projcard.cur{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc) inset}' +
  '.deskwel h3{font-size:14px;letter-spacing:.06em;text-transform:uppercase;margin:16px 0 4px;color:var(--mut,#777)}' +
  '.explain{margin:10px 0;padding:10px 12px;border-left:3px solid #6a8caf;background:rgba(106,140,175,.08);border-radius:4px;line-height:1.5}' +
  '.explain .lab{font-size:11px;letter-spacing:.08em;color:#46637f;margin-bottom:4px}' +
  '.starthere{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 16px} .starthere .lab{font-size:11px;letter-spacing:.1em;color:var(--mut,#777);margin-bottom:4px}' +
  '.st{display:flex;gap:10px;align-items:flex-start;padding:7px 6px;border-radius:8px;cursor:pointer} .st:hover{background:rgba(0,0,0,.04)} .si{font-size:20px;line-height:1.2;width:26px;text-align:center}' +
  '</style>');

/* Help: how to use the finder for research, first */
const _help = window.drawHelp;
window.drawHelp = function () {
  _help();
  const v = document.getElementById('v-help'); if (!v) return;
  v.insertAdjacentHTML('afterbegin', '<div style="max-width:760px;margin-bottom:18px"><h2>Researching with the finder</h2><ul class="small" style="line-height:1.6">' +
    '<li><b>Go anywhere:</b> ⌘K, then type a reference (4:421, B 75, BM § 7), a work (Grundlegung), a term (Realgrund), a project or a pinned search.</li>' +
    '<li><b>Keep what you find:</b> ☆ Save a result, or select words and choose Save quote. ✎ Note on this page (n) notes a whole page. ☆ Bookmark (b) marks it to come back to. Your notes show in the margin when you open the page again, and ✎ marks the results that have them.</li>' +
    '<li><b>Projects:</b> in Research → Projects, make one for each paper or question and choose the one you are working on; what you save goes into it. Each has a research log, and exports to Word, Markdown or BibTeX with its citations and a list of works cited.</li>' +
    '<li><b>Cite:</b> the Cite button gives the reference in the text (GMS, AA 4:421 · KrV A 51/B 75), a footnote, the full Chicago form, the quotation with its reference, or BibTeX; the one you pick becomes the default.</li>' +
    '<li><b>Searches:</b> 📌 Pin a search to keep it with its filters; the count shows when a new text or translation adds hits. Research → History has every search you ran, by day.</li>' +
    '<li><b>Kant’s sources:</b> Compare puts one question to Kant, Baumgarten, Meier, Wolff and Leibniz at once; under each page, Connections shows the §§ the Academy edition and the Cambridge concordance link it to, and the closest passages in wording.</li>' +
    '<li><b>Safe:</b> everything is saved as you go, on this Mac, in research/store.json, with a dated copy each day (Research → Saving & backups).</li></ul></div>');
};


/* ── start: after the finder's own start ── */
const _start = window.start;
window.start = function () {
  _start();
  load().then(() => {
    const tab = document.querySelector('#tabs [data-tab="notes"]'); if (tab) tab.firstChild.textContent = 'Research ';
    if (!S.q && !S.at && document.getElementById('results')) $('#results').innerHTML = welcome();
    if (S.at && !document.querySelector('#reader .deskbar')) { const p = curP(); if (p) decorateReader(p); }
    obs.observe(document.getElementById('results'), { childList: true, subtree: true }); decorateResults();
    setInterval(watch, 2500);
  });
};
})();

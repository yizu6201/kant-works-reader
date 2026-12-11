/* ═══════════════════════════════════════════════════════════════════════════
   SEARCH BY REFERENCE — type where something is, not only what it says:
     R 3989 · Refl. 3989 · 3989          a Reflexion (AA 14–19), by Adickes' number
     Brief 377 · letter 377 · Br. 28a    a letter (AA 10–13), by its Academy number
     Logik § 21 · KU § 59 · Prol § 18    a § of a work; § 21 alone: that § in every work that has one
     Meier § 100 · BM § 7                the §§ of Meier's Auszug and Baumgarten's Metaphysica
     AA 17:378 · 17:378.4 · XVII 378     a page of the Academy edition
     B 75 · A 51 · KrV A 70/B 95         a page of the Critique
     Grundlegung · KU · Wiener Logik     a work: open it at its start
   data/refs.js (vol-src/build_refs.py): where each Reflexion, letter and § begins. Local only.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
const R = window.REFS || { refl: {}, letter: {}, sec: {} };
const ROMAN = s => { const m = { I: 1, V: 5, X: 10, L: 50 }; let n = 0; for (let i = 0; i < s.length; i++) { const a = m[s[i]], b = m[s[i + 1]] || 0; n += a < b ? -a : a; } return n; };
const low = s => s.toLowerCase().replace(/[.\s]+/g, ' ').replace(/th/g, 't').replace(/ſ/g, 's').replace(/ey/g, 'ei').trim();   // old and new spelling alike
// names people use for the works with §§ (the abbreviations are the finder's own)
const ALIAS = { 'logik': 'Log', 'jäsche': 'Log', 'jaesche': 'Log', 'jasche': 'Log', 'jäsche logik': 'Log', 'log': 'Log', 'meier': 'RL', 'auszug': 'RL', 'vernunftlehre': 'RL', 'refl logik': 'RL',
  'baumgarten': 'BM', 'metaphysica': 'BM', 'kpv': 'KpV', 'ku': 'KU', 'kdu': 'KU', 'prol': 'Prol', 'prolegomena': 'Prol', 'anth': 'Anth', 'anthropologie': 'Anth',
  'rl': 'MS RL', 'rechtslehre': 'MS RL', 'ms rl': 'MS RL', 'tl': 'MS TL', 'tugendlehre': 'MS TL', 'ms tl': 'MS TL', 'krv': 'KrV B', 'krv b': 'KrV B', 'kritik': 'KrV B',
  'pg': 'PG', 'physische geographie': 'PG', 'msi': 'MSI', 'dissertation': 'MSI', 'de mundi': 'MSI', 'lk': 'LK', 'lebendige kräfte': 'LK' };
function workByName(s) {
  const l = low(s); if (!l) return [];
  const ab = ALIAS[l]; const out = [];
  WORKS.forEach((W, k) => { if (W.first == null) return;
    if ((ab && W.abbr === ab) || W.abbr.toLowerCase() === l || low(W.short) === l || low(W.title) === l || (l.length >= 4 && (low(W.short).startsWith(l) || low(W.title).startsWith(l) || low(W.en || '').startsWith(l)))) out.push(k); });
  return out;
}
// the heading of a numbered thing on its page: its place in the text shown (clean text or scan)
function headSpan(p, n, off, lead) {
  const t = textOf(p), re = new RegExp('(^|\\n)[ \\t]*' + (lead || '') + '[ \\t]*' + String(n).replace(/([a-e])$/, '\\s*$1') + '[ \\t]*[.,(\\[]', 'g');
  let best = null, m; while ((m = re.exec(t))) { const a = m.index + m[1].length; if (!best || Math.abs(a - off) < Math.abs(best - off)) best = a; }
  if (best == null) return null;
  const nl = t.indexOf('\n', best); return [best, nl > best ? nl : Math.min(t.length, best + 12)];
}
function extract(p, a, endOff) {
  const t = textOf(p), z = endOff != null && endOff > a ? endOff : Math.min(t.length, a + 900);
  return t.slice(a, Math.min(z, a + 900)).replace(/-\n\s*/g, '').replace(/\s+/g, ' ').trim() + (z - a > 900 || (endOff == null && t.length > a + 900) ? ' …' : '');
}
const page = (v, pg) => pageOf(v, pg);

function reflTarget(n) {
  const x = R.refl[n]; if (!x) return null;
  const p = page(x[0], x[1]); if (!p) return null;
  const sp = headSpan(p, n, x[2]) || [x[2], x[2] + String(n).length];
  const nx = R.refl[n + 1]; const end = nx && nx[0] === x[0] && nx[1] === x[1] ? (headSpan(p, n + 1, nx[2]) || [nx[2]])[0] : null;
  const W = WORKS[p.w], dt = window.KTL && KTL.dateAt ? KTL.dateAt(p, sp[0] + 1) : null;
  return { kind: 'Reflexion', label: 'Refl. ' + n, where: ref(p) + (W ? ' · ' + W.short : ''), sub: (x[3] ? (x[3][0] === '(' ? x[3].slice(1, -1) : 'Adickes’ phase: ' + x[3]) : '') + (dt && dt.from ? (x[3] ? ' · ' : '') + 'ca. ' + dt.from + (dt.to !== dt.from ? '–' + dt.to : '') : ''), p, sp, text: extract(p, sp[0], end), more: end == null };
}
function letterTarget(key) {
  const x = R.letter[key]; if (!x) return null;
  const p = page(x[0], x[1]); if (!p) return null;
  const sp = headSpan(p, key, x[2]) || [x[2], x[2] + key.length];
  return { kind: 'letter', label: 'Letter ' + key + ' · ' + x[3], where: ref(p) + ' · Briefwechsel', sub: x[4], p, sp, text: extract(p, sp[0]) };
}
function secTargets(abbr, n) {
  const out = [];
  const runs = R.sec[abbr] || [];
  runs.forEach(run => {
    if (!run.some(x => x[0] === n)) {   // its heading was not read: between the §§ before and after it
      const lo = [...run].reverse().find(x => x[0] < n), hi = run.find(x => x[0] > n);
      if (lo && hi) { const p = page(lo[1], lo[2]), p2 = page(hi[1], hi[2]); if (p) { const W = WORKS[p.w]; out.push({ kind: '§', label: (W ? W.short : abbr) + ' § ' + n, where: (p2 && p2 !== p ? ref(p) + '–' + p2.pg : ref(p)) + (W ? ' · ' + W.title + ' (' + W.year + ')' : ''), sub: 'Its heading is misread in the scan: it is after § ' + lo[0] + ' (' + ref(p) + ') and before § ' + hi[0] + (p2 ? ' (' + ref(p2) + ')' : '') + '.', p, sp: null, text: extract(p, lo[3]) }); } }
    }
    run.forEach(x => { if (x[0] === n) { const p = page(x[1], x[2]); if (!p) return; const sp = headSpan(p, n, x[3], '(?:\\S{1,3}[ \\t]+)?[§$ꝗ]\\.?') || [x[3], x[3] + 4];
    const W = WORKS[p.w]; out.push({ kind: '§', label: (W ? W.short : abbr) + ' § ' + n, where: ref(p) + (W ? ' · ' + W.title + ' (' + W.year + ')' : ''), sub: '', p, sp, text: extract(p, sp[0]) }); } });
  });
  return out;
}
function predSec(name, n) {
  const out = []; const l = low(name);
  (typeof PRED !== 'undefined' ? PRED : []).forEach(c => {
    const names = [c.abbr, c.author, c.short, c.title].filter(Boolean).map(low);
    if (l && !names.some(x => x === l || (l.length >= 4 && x.startsWith(l)))) return;
    // the page with the §: its own, or the one whose run of §§ (§§ a–b) has it
    let p = null; for (const q of P) if (q.v === c.v && q.pg != null) { if (q.pg === n) { p = q; break; } if (q.pg < n) p = q; else if (p) break; }
    if (!p || (p.pg !== n && !new RegExp('§§?\\s*' + p.pg + '\\s*[–-]\\s*(\\d+)').test(p.lab || '') )) { if (!p || p.pg !== n) { const m = p && String(p.lab || '').match(/(\d+)\s*[–-]\s*(\d+)/); if (!(m && +m[1] <= n && n <= +m[2])) return; } }
    out.push({ kind: '§', label: c.abbr + ' § ' + n, where: (c.author || '') + ', ' + (c.short || c.title || ''), sub: 'predecessor', p, sp: null, text: extract(p, 0) });
  });
  return out;
}

/* what the query names; pure: it is only a reference (so the word search is not run) */
function find(q) {
  q = (q || '').trim(); let m;
  if ((m = q.match(/^(?:r|rx|refl|reflexion|reflexionen|reflection|nr|no)\.?\s*(\d{1,4})$/i))) { const t = reflTarget(+m[1]); return { pure: true, ts: t ? [t] : [], what: 'Reflexion ' + m[1] }; }
  if ((m = q.match(/^(?:br|brief|briefe|letter|ep|epist)\.?\s*(?:nr\.?\s*)?(\d{1,4}\s*[a-e]?)$/i))) { const k = m[1].replace(/\s+/g, ''); const t = letterTarget(k); return { pure: true, ts: t ? [t] : [], what: 'letter ' + k }; }
  if ((m = q.match(/^(.*?)\s*(?:§§?|\$|par\.?|para\.?|paragraph)\s*(\d{1,4})\s*$/i))) {
    const name = m[1].replace(/[,;:]+$/, '').trim(), n = +m[2], ts = [];
    if (name) { const ks = workByName(name); ks.forEach(k => ts.push(...secTargets(WORKS[k].abbr, n))); const ab = ALIAS[low(name)]; if (!ts.length && ab) ts.push(...secTargets(ab, n)); ts.push(...predSec(name, n)); }
    else { Object.keys(R.sec).forEach(ab => ts.push(...secTargets(ab, n))); }
    return { pure: true, ts, what: (name ? name + ' ' : '') + '§ ' + n };
  }
  if ((m = q.match(/^(?:AA|Ak\.?|Akad\.?)?\s*([IVXL]{1,6}|\d{1,2})\s*[:,]\s*(\d{1,4})(?:\s*[.,]\s*(\d{1,2}))?$/i)) || (m = q.match(/^(?:AA|Ak\.?)\s*([IVXL]{1,6}|\d{1,2})\s+(\d{1,4})(?:\s*[.,]\s*(\d{1,2}))?$/i)) || (m = q.match(/^([IVXL]{1,6})\s+(\d{1,4})$/))) {
    const v = /^\d/.test(m[1]) ? +m[1] : ROMAN(m[1].toUpperCase()), p = page(v, +m[2]);
    return { pure: true, ts: p ? [{ kind: 'page', label: 'AA ' + v + ':' + m[2] + (m[3] ? ', line ' + m[3] : ''), where: WORKS[p.w] ? WORKS[p.w].title + ' (' + WORKS[p.w].year + ')' : '', sub: '', p, sp: m[3] ? lineSpan(p, +m[3]) : null, text: extract(p, 0) }] : [], what: 'AA ' + v + ':' + m[2] };
  }
  const ab = pageOfAB(q); if (ab) return { pure: true, ts: [{ kind: 'Critique', label: q.toUpperCase(), where: ref(ab), sub: '', p: ab, sp: null, text: extract(ab, 0) }], what: q };
  const ts = [];
  if ((m = q.match(/^(\d{4})$/))) { const t = reflTarget(+m[1]); if (t) ts.push(t); }
  if (q.length >= 2 && q.length <= 60 && !/["*?|]/.test(q)) workByName(q).slice(0, 4).forEach(k => { const W = WORKS[k], p = P[W.first]; ts.push({ kind: 'work', label: W.title, where: 'AA ' + W.vol + ':' + W.from + '–' + W.to + ' · ' + W.year + (W.en ? ' · ' + W.en : ''), sub: '', p, sp: null, text: extract(p, 0), work: k }); });
  return { pure: false, ts, what: q };
}
// a line of the page, by the Academy edition's line numbers (counted on the lines of the text shown)
function lineSpan(p, n) {
  const ls = textOf(p).split('\n'); let a = 0, k = 0;
  const body = ls.map((l, i) => ({ l, i, a: (a += (i ? ls[i - 1].length + 1 : 0)) })).filter(x => x.l.trim() && !/^\s*\d{1,2}\s*$/.test(x.l));
  const x = body[Math.min(body.length - 1, Math.max(0, n))]; if (!x) return null; k = x.a; return [k, k + x.l.length];
}

function card(t, i) {
  return '<div class="refcard" data-refgo="' + i + '"><div class="refh"><span class="refk">' + esc(t.kind) + '</span> <b>' + esc(t.label) + '</b> <span class="muted small">' + esc(t.where) + '</span></div>' +
    (t.sub ? '<div class="tiny muted">' + esc(t.sub) + '</div>' : '') +
    '<div class="reft">' + esc(t.text) + '</div>' +
    '<div class="small"><span class="lnk">Open ' + esc(t.kind === 'work' ? 'the work' : 'it') + ' →</span>' + (t.more ? ' <span class="tiny muted">(it may go on to the next page)</span>' : '') + (t.work != null ? ' · <span class="lnk" data-refwork="' + t.work + '">search only in this work</span>' : '') + '</div></div>';
}
let LAST = [];
function show(res, words) {
  LAST = res.ts;
  const head = res.ts.length ? '<div class="refbox"><div class="tiny muted" style="margin-bottom:4px">' + (res.pure ? 'Reference: ' : 'Also a reference: ') + esc(res.what) + (res.ts.length > 1 ? ' · ' + res.ts.length + ' places' : '') + '</div>' + res.ts.slice(0, 40).map(card).join('') + '</div>'
    : '<div class="refbox"><div class="small"><b>No ' + esc(res.what) + ' in the finder.</b> ' + esc(missWhy(res.what)) + '</div></div>';
  const el = document.getElementById('results'); if (!el) return;
  if (words) el.insertAdjacentHTML('afterbegin', head); else el.innerHTML = head + helpLine();
  fillChecked();
}
function missWhy(w) {
  if (/^Reflexion/.test(w)) { const n = +w.replace(/\D/g, ''); return n > 8112 ? 'Adickes’ numbers go from 1 to 8112.' : 'Its heading may be misread in the scan (AA 14, 15 and 19 are read by OCR). Try the number as a word in the search, or search the volume: AA 14 has Refl. 1–~1500 on mathematics, physics and geography, AA 15 anthropology, AA 16 logic, 17–18 metaphysics, 19 moral philosophy, law and religion (6456–8112).'; }
  if (/^letter/.test(w)) return 'Its number may be misread in the scan; AA 10–13 have letters 1–~900.';
  if (/§/.test(w)) return 'Works with §§ the finder knows: ' + Object.keys(R.sec).map(ab => { const W = WORKS.find(W => W.abbr === ab); return W ? W.short : ab; }).join(', ') + ', and the predecessors (BM, Meier …).';
  return '';
}
function helpLine() { return '<div class="tiny muted" style="margin:8px 2px">You can search by reference: <b>R 3989</b> · <b>Brief 377</b> · <b>Logik § 21</b> · <b>KU § 59</b> · <b>Meier § 100</b> · <b>AA 17:378</b> · <b>B 75</b> · a work’s name.</div>'; }
// the checked text of the Reflexionen in AA 16–18 (the Kant Lab's transcription), fetched when first needed
let RTXT = null;
function checkedText() { return RTXT || (RTXT = SERVED ? fetch('data/refl-text.json?v=1').then(r => r.json()).catch(() => ({})) : Promise.resolve({})); }
function fillChecked() {
  if (!LAST.some(t => t.kind === 'Reflexion')) return;
  checkedText().then(T => LAST.forEach((t, i) => {
    if (t.kind !== 'Reflexion') return; const n = +t.label.replace(/\D/g, ''), x = T[n]; if (!x) return;
    const el = document.querySelector('#results .refcard[data-refgo="' + i + '"] .reft'); if (!el) return;
    el.outerHTML = '<div class="reft refck">' + esc(x) + '</div><div class="tiny muted">Checked text (the Kant Lab’s transcription of AA ' + R.refl[n][0] + '). The page opens on the scan text. <span class="lnk" data-refmore="' + i + '">show all</span></div>';
  }));
}
function open(t) { openPage(t.p, t.sp ? [t.sp] : undefined); setTimeout(() => { const m = document.querySelector('#rbody mark'); if (m) m.scrollIntoView({ block: 'center' }); }, 60); }

const _search = window.doSearch;
window.doSearch = function (push) {
  const q = ($('#q').value || '').trim(), res = q ? find(q) : null;
  if (res && res.pure) {
    S.q = q; S.cur = -1; S.hits = []; S.flat = [];
    showTab('search'); try { remember(q); } catch (e) {}
    show(res, false);
    if (res.ts.length) open(res.ts[0]);
    toHash(); return;
  }
  const r = _search.apply(this, arguments);
  if (res && res.ts.length) { show(res, true); if (!(S.flat && S.flat.length) && res.ts[0].kind === 'Reflexion') open(res.ts[0]); }
  return r;
};
document.addEventListener('click', e => {
  const w = e.target.closest('[data-refwork]'); if (w) { e.stopPropagation(); S.works = new Set([+w.dataset.refwork]); drawWorkList && drawWorkList(); toast('Searching only in ' + WORKS[+w.dataset.refwork].short + ': type your words'); $('#q').value = ''; $('#q').focus(); return; }
  const mo = e.target.closest('[data-refmore]'); if (mo) { e.stopPropagation(); const r = mo.closest('.refcard').querySelector('.reft'); if (r) r.style.maxHeight = 'none'; mo.remove(); return; }
  const c = e.target.closest('[data-refgo]'); if (c && LAST[+c.dataset.refgo]) open(LAST[+c.dataset.refgo]);
}, true);

window.KREF = { find, open };
{ const q = document.getElementById('q'); if (q) q.placeholder = 'German, Latin or English — or a reference: R 3989, Logik § 21, 17:378, B 75'; }

const _help = window.drawHelp;
window.drawHelp = function () {
  _help(); const v = document.getElementById('v-help'); if (!v) return;
  v.insertAdjacentHTML('afterbegin', '<h2>Search by reference</h2><ul class="small"><li>Type where something is, and it opens there: <b>R 3989</b> or <b>Refl. 3989</b> (a Reflexion, by Adickes’ number) · <b>Brief 377</b> (a letter) · <b>Logik § 21</b>, <b>KU § 59</b>, <b>Prol § 18</b>, <b>MS RL § 46</b>, <b>Anth § 7</b> (a § of a work; <b>§ 21</b> alone lists it in every work) · <b>Meier § 100</b>, <b>BM § 7</b> (the textbooks) · <b>AA 17:378</b>, <b>17:378.4</b>, <b>XVII 378</b> (a page, a line) · <b>B 75</b>, <b>A 51</b> (the Critique) · a work’s name, to open it or search only in it. A bare four-digit number also shows the Reflexion with that number above the word hits.</li><li>The numbers were found in the headings of the texts: the Reflexionen in AA 16–18 from the Kant Lab’s checked list, those in AA 14, 15 and 19 as read by OCR (a misread heading may be missing).</li></ul>');
};

document.head.insertAdjacentHTML('beforeend', '<style>' +
  '.refbox{margin:4px 0 12px} .refcard{border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:8px;background:var(--card);padding:8px 12px;margin:6px 0;cursor:pointer} .refcard:hover{border-color:var(--acc2)}' +
  '.refk{font:600 .7rem var(--cz);letter-spacing:.06em;color:var(--acc2);text-transform:uppercase} .reft{font-size:.95rem;line-height:1.45;margin:5px 0;color:var(--ink);max-height:7.5em;overflow:hidden}' +
  '</style>');
})();

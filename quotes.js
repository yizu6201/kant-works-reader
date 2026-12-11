/* Check quotations (Apparatus → Check quotations).
   Paste a draft: every quotation in it is looked for word for word in the texts (Kant's German and Latin, the
   predecessors, or the English translations), and the page it is on is set beside the page you cite.
   It finds and places only: it says where the words are, never whether your reading of them is right.
   window.KQUOTE.draw() is called by workshop.js for its section; the draft is kept in this browser (kc.qdraft). */
(function () {
  const Q = { draft: localStorage.getItem('kc.qdraft') || '', res: null, busy: false };
  const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const DE = /\b(und|der|die|das|nicht|ist|ein|eine|einen|zu|sich|den|dem|des|von|mit|auf|als|wird|werden|oder|kann|sind|aber|auch|nur|wenn|so|daß|dass|welche[rsnm]?|durch|alle[rsnm]?|keine?)\b/gi;
  const EN = /\b(the|and|of|is|not|to|which|that|be|as|or|this|in|it|an|a|are|by|can|all|only|we|our|its|with|from)\b/gi;
  const LAT = /\b(est|et|non|quod|sunt|ad|cum|vel|aut|esse|qua|quae|quam|ex|ab|seu|sive|ergo|nisi)\b/gi;
  const words = s => (s.match(/[\p{L}][\p{L}'’-]*/gu) || []).map(w => w.replace(/[’']$/, ''));

  /* the quotations: “…” "…" „…“ »…« «…» ‚…‘ of three words or more, with the reference that follows */
  function quotations(text) {
    const out = [], re = /“([^”]{8,}?)”|„([^“”]{8,}?)[“”]|»([^«]{8,}?)«|«([^»]{8,}?)»|"([^"]{8,}?)"/g; let m;
    while ((m = re.exec(text))) {
      const q = m[1] || m[2] || m[3] || m[4] || m[5]; if (words(q).length < 3) continue;
      const after = text.slice(re.lastIndex, re.lastIndex + 160);
      const par = after.match(/^[\s,.;:!?’'”\])\d]{0,12}\(([^()]{1,120})\)/) || after.match(/^[^"“„»«(]{0,60}?\(([^()]{1,120})\)/);
      out.push({ q, at: m.index, cite: par ? par[1].trim() : '' });
    }
    return out;
  }
  /* the pages a reference names: B 95 · A 70/B 95 · A 73–74/B 98–99 · AA 4:421 · 9:107 · R 3063 · Logik § 28 · Brief 377 */
  function citedPages(c) {
    if (!c) return [];
    const ps = new Set(), add = p => p && ps.add(p.i);
    const range = (a, b, f) => { const pa = f(a), pb = f(b || a); if (!pa) return; add(pa); if (pb) for (const p of P) if (p.v === pa.v && p.i > pa.i && p.i <= pb.i) add(p); };
    let m; const s = c.replace(/[‐‑–—]/g, '–');
    const ab = /\b(?:([A])\s?(\d{1,3})(?:\s?–\s?(\d{1,3}))?\s?\/\s?)?B\s?(\d{1,3})(?:\s?–\s?(\d{1,3}))?/g;
    while ((m = ab.exec(s))) { range(+m[4], m[5] ? +m[5] : 0, n => pageOfAB('B ' + n)); if (m[2]) range(+m[2], m[3] ? +m[3] : 0, n => pageOfAB('A ' + n)); }
    if (!ps.size) { const a = /\bA\s?(\d{1,3})(?:\s?–\s?(\d{1,3}))?\b/g; while ((m = a.exec(s))) range(+m[1], m[2] ? +m[2] : 0, n => pageOfAB('A ' + n)); }
    const aa = /(?:\b(?:AA|Ak\.?|KGS|Akad\.?)\s*)?\b(\d{1,2})\s*:\s*(\d{1,4})(?:\s?–\s?(\d{1,4}))?/g;
    while ((m = aa.exec(s))) { const v = +m[1]; range(+m[2], m[3] ? +m[3] : 0, n => pageOf(v, n)); }
    if (window.KREF) {
      const parts = s.split(/[;,]/).map(x => x.trim()).filter(Boolean);
      for (const x of parts) if (/^(?:R|Refl\.?|Reflexion|Br\.?|Brief|letter)\s*\d|§/i.test(x)) { try { (KREF.find(x).ts || []).forEach(t => add(t.p)); } catch (e) { } }
    }
    return [...ps];
  }
  function lang(q) {
    if (/[äöüßſ]/i.test(q)) return 'de';
    const d = (q.match(DE) || []).length + (q.match(LAT) || []).length, e = (q.match(EN) || []).length;
    return e > d ? 'en' : 'de';
  }
  /* a search in the finder's own syntax, on the German (and Latin) or the English, everywhere */
  function find(ws, en) {
    const keep = S.ens; S.ens = !!en;
    try { return run(compile('"' + ws.join(' ') + '"'), { all: true }); } catch (e) { return []; } finally { S.ens = keep; }
  }
  const near = (i, set) => set.some(j => Math.abs(j - i) <= 1);
  function check(item) {
    const en = lang(item.q) === 'en';
    const segs = item.q.replace(/\[[^\]]*\]/g, ' … ').split(/…|\.{3}|\s-\s/).map(words).filter(w => w.length >= 3);
    const cited = citedPages(item.cite);
    const R = { q: item.q, cite: item.cite, cited, en, segs: segs.length, hits: [], part: null, others: [] };
    if (!segs.length) { R.st = 'short'; return R; }
    const main = segs.slice().sort((a, b) => b.length - a.length)[0];
    const qs = main.length > 14 ? main.slice(0, 14) : main;
    R.hits = find(qs, en).map(h => ({ i: h.p.i, sp: h.spans }));
    if (R.hits.length) {
      const at = R.hits.map(h => h.i);
      R.st = !cited.length ? 'found' : at.some(i => near(i, cited)) ? 'ok' : 'moved';
      // the other parts of a quotation with an ellipsis: on the same page (or the next)?
      const base = R.st === 'ok' ? at.filter(i => near(i, cited)) : at;
      for (const sg of segs) if (sg !== main) { const hs = find(sg.slice(0, 14), en).map(h => h.p.i); R.others.push({ w: sg.slice(0, 6).join(' '), ok: hs.some(i => near(i, base)) }); }
      return R;
    }
    // not word for word: which stretches of four words are, and on which page
    const wins = []; for (const sg of segs) for (let k = 0; k + 4 <= sg.length && wins.length < 16; k += 2) wins.push(sg.slice(k, k + 4));
    const cnt = new Map();
    for (const w of wins) for (const h of new Set(find(w, en).map(h => h.p.i))) cnt.set(h, (cnt.get(h) || 0) + 1);
    const best = [...cnt.entries()].sort((a, b) => b[1] - a[1] || (near(a[0], cited) ? -1 : 1)).filter(x => x[1] >= 2 || near(x[0], cited)).slice(0, 3);
    R.part = { n: wins.length, best };
    R.st = best.length ? 'part' : 'none';
    if (cited.length && en) { // how many of its words are in the English of the cited page (a count, nothing more)
      const cw = [...new Set(words(item.q.toLowerCase()).filter(w => w.length > 3))];
      const txt = cited.map(i => (P[i].e || '').toLowerCase()).join(' ');
      R.enCount = [cw.filter(w => txt.includes(w)).length, cw.length];
    }
    return R;
  }
  const label = i => { const p = P[i], c = typeof citeShort === 'function' ? citeShort(p) : ref(p), ab = typeof abOf === 'function' ? abOf(p) : ''; return c + (ab && !c.includes(ab) ? ' · ' + ab : ''); };
  function reads(i, sp, en) {   // the page's own words where the quotation is
    const p = P[i], keep = S.ens; S.ens = !!en; let t; try { t = textOf(p); } finally { S.ens = keep; }
    if (!sp || !sp.length) return '';
    const a = sp[0][0], b = sp[sp.length - 1][1];
    return '…' + H(t.slice(Math.max(0, a - 60), a).replace(/\s+/g, ' ')) + '<mark>' + H(t.slice(a, b).replace(/\s+/g, ' ')) + '</mark>' + H(t.slice(b, b + 60).replace(/\s+/g, ' ')) + '…';
  }
  const ST = { ok: ['✓', 'Word for word at the page you cite', 'qok'], moved: ['≠', 'Word for word, but not at the page you cite', 'qmv'], found: ['·', 'Word for word at', 'qfd'],
    part: ['~', 'Not word for word; stretches of it are at', 'qpt'], none: ['✗', 'Not found word for word', 'qno'], short: ['·', 'Too short to look for', 'qno'] };
  function row(R, k) {
    const [ic, txt, cls] = ST[R.st];
    let h = '<div class="qc ' + cls + '"><div class="qcq"><span class="qci">' + ic + '</span> “' + H(R.q.length > 260 ? R.q.slice(0, 260) + '…' : R.q) + '”' +
      (R.cite ? ' <span class="muted">(' + H(R.cite) + ')</span>' : ' <span class="muted tiny">no reference after it</span>') + '</div><div class="qcr"><b>' + txt + '</b>';
    if (R.cite && !R.cited.length) h += ' <span class="tiny muted">· the finder could not read the reference “' + H(R.cite) + '” as a page</span>';
    if (R.cited.length && R.st !== 'ok') h += ' <span class="tiny">· you cite ' + R.cited.slice(0, 3).map(i => '<span class="lnk" data-qcpage="' + i + '">' + H(label(i)) + '</span>').join(', ') + (R.cited.length > 3 ? ' …' : '') + '</span>';
    h += '</div>';
    const hs = R.st === 'ok' ? R.hits.filter(x => near(x.i, R.cited)) : R.hits;
    if (hs.length) h += hs.slice(0, 5).map((x, j) => '<div class="qch"><span class="lnk" data-qchit="' + k + ':' + R.hits.indexOf(x) + '">' + H(label(x.i)) + '</span> <span class="qcread">' + reads(x.i, x.sp, R.en) + '</span></div>').join('') +
      (hs.length > 5 ? '<div class="tiny muted">and on ' + (hs.length - 5) + ' more pages</div>' : '');
    if (R.others.length) h += '<div class="tiny">The other parts of the quotation (after an ellipsis): ' + R.others.map(o => (o.ok ? '✓ ' : '✗ ') + '“' + H(o.w) + '…” ' + (o.ok ? 'on the same page' : 'not on that page or the next')).join(' · ') + '</div>';
    if (R.part && R.part.best.length) h += R.part.best.map(([i, c]) => '<div class="qch"><span class="lnk" data-qcpage="' + i + '">' + H(label(i)) + '</span> <span class="tiny muted">' + c + ' of ' + R.part.n + ' four-word stretches of it are on this page' + (near(i, R.cited) ? ' (the page you cite)' : '') + '</span></div>').join('');
    if (R.st === 'none' || R.st === 'part') h += '<div class="tiny muted">' + (R.en ? 'Searched the finder’s English: published public-domain translations (Meiklejohn, Abbott …) and machine translation, not the Cambridge Edition, so a quotation from Guyer–Wood or Gregor will not be found word for word.' + (R.enCount ? ' ' + R.enCount[0] + ' of its ' + R.enCount[1] + ' longer words are in the English of the page you cite.' : '') : 'Searched Kant’s German and Latin and the predecessors, in old and new spelling alike. A word changed, left out or misread by the scan’s OCR stops a match.') + '</div>';
    return h + '</div>';
  }
  function results() {
    if (Q.busy) return '<div class="empty">Looking for each quotation…</div>';
    if (!Q.res) return '';
    if (!Q.res.length) return '<div class="empty">No quotations found in the text: put each one in quotation marks (“…”, "…", „…“ or »…«), with its reference after it in parentheses.</div>';
    const c = st => Q.res.filter(r => r.st === st).length;
    return '<div class="small" style="margin:10px 0">' + Q.res.length + ' quotations · <b>' + c('ok') + '</b> at the page cited · <b>' + c('moved') + '</b> elsewhere · <b>' + c('found') + '</b> found, no reference · <b>' + (c('part') + c('none')) + '</b> not word for word</div>' + Q.res.map(row).join('');
  }
  function draw() {
    return '<h2>Check quotations</h2><p class="small muted" style="max-width:760px">Paste a draft. Each quotation in it (in quotation marks, three words or more) is looked for word for word in the texts, and the page it is on is set beside the page you cite (B 95, A 70/B 95, AA 4:421, 9:107, R 3063, Logik § 28 …). It says only where the words are: whether you read them rightly is yours to judge. German and Latin quotations are looked for in the AA and the predecessors, English ones in the finder’s English translations. Your draft stays in this browser.</p>' +
      '<textarea id="qcdraft" placeholder="Paste a paragraph or a whole draft here…" style="width:100%;min-height:170px;border:1px solid var(--line);border-radius:8px;padding:10px;font:14.5px/1.5 var(--serif)">' + H(Q.draft) + '</textarea>' +
      '<div style="margin:8px 0"><button class="btn" data-qcrun="1">Check the quotations</button> <span class="lnk tiny" data-qcclear="1">clear</span></div><div id="qcout">' + results() + '</div>';
  }
  function runAll() {
    Q.draft = document.getElementById('qcdraft').value; localStorage.setItem('kc.qdraft', Q.draft);
    Q.busy = true; const o = document.getElementById('qcout'); if (o) o.innerHTML = results();
    setTimeout(() => { try { Q.res = quotations(Q.draft).map(check); } finally { Q.busy = false; } const o = document.getElementById('qcout'); if (o) o.innerHTML = results(); }, 30);
  }
  document.addEventListener('click', e => {
    const t = e.target; if (!t.closest) return;
    if (t.closest('[data-qcrun]')) return runAll();
    if (t.closest('[data-qcclear]')) { Q.draft = ''; Q.res = null; localStorage.removeItem('kc.qdraft'); const d = document.getElementById('qcdraft'); if (d) d.value = ''; const o = document.getElementById('qcout'); if (o) o.innerHTML = ''; return; }
    const pg = t.closest('[data-qcpage]'); if (pg) { openPage(P[+pg.dataset.qcpage]); return; }
    const hi = t.closest('[data-qchit]'); if (hi) {
      const [k, j] = hi.dataset.qchit.split(':').map(Number), R = Q.res[k], x = R.hits[j]; if (!x) return;
      const keep = S.ens; S.ens = R.en; try { openPage(P[x.i], x.sp); } finally { S.ens = keep; }
      setTimeout(() => { const m = document.querySelector('#rbody mark'); if (m) m.scrollIntoView({ block: 'center' }); }, 60);
    }
  });
  document.addEventListener('input', e => { if (e.target.id === 'qcdraft') { Q.draft = e.target.value; clearTimeout(Q.t); Q.t = setTimeout(() => localStorage.setItem('kc.qdraft', Q.draft), 400); } });
  const css = document.createElement('style');
  css.textContent = '.qc{border-top:1px solid var(--line);padding:9px 2px}.qcq{font-family:var(--serif);font-size:14.5px;line-height:1.45}.qci{display:inline-block;width:18px;font-weight:bold}' +
    '.qok .qci{color:#3a7a3a}.qmv .qci{color:#b5651d}.qpt .qci{color:#8a6d00}.qno .qci{color:#a33}.qfd .qci{color:var(--acc)}.qcr{margin:3px 0 3px 18px;font-size:13px}' +
    '.qch{margin:2px 0 2px 18px;font-size:13px}.qch .lnk{white-space:nowrap}.qcread{font-family:var(--serif);color:#444}.qcread mark{background:#f6e7b8}.qc>.tiny{margin-left:18px}';
  document.head.appendChild(css);
  window.KQUOTE = { draw, quotations, citedPages, check };
})();

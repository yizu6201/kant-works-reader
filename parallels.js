/* Parallel passages in the reader (data/parallels.js, made by vol-src/build_parallels.py).
   Under a page's title: the other pages of the AA that share wording with it (rare runs of four words), each with
   what kind of text it is and the longest stretch of wording the two share. Counted, not judged: shared words may
   be put to different use, and a page that shares none may say the same thing in other words.
   Click one to open it with the shared words marked. */
(function () {
  const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const PAR = () => window.KPAR || {};
  let open = localStorage.getItem('kc.paropen') === '1';
  function list(p) { return isPred(p) ? [] : (PAR()[p.v + ':' + p.pg] || []).map(([v, pg, n, t]) => ({ q: pageOf(v, pg), n, t })).filter(x => x.q); }
  function row(x, k) {
    const q = x.q, st = window.KEV ? KEV.status(q) : null;
    return '<div class="parrow"><span class="lnk" data-paropen="' + k + '">' + H(citeShort(q)) + '</span> ' + (st ? KEV.badge(st, true) : '') +
      ' <span class="tiny muted">' + x.n + ' shared run' + (x.n > 1 ? 's' : '') + '</span><div class="parw">“' + H(x.t) + '”</div></div>';
  }
  let shown = [];
  const _open = window.openPage;
  window.openPage = function (p, hl) {
    _open(p, hl);
    const rh = document.querySelector('#reader .rhead'); if (!rh || rh.querySelector('.parbox')) return;
    shown = list(p); if (!shown.length) return;
    rh.insertAdjacentHTML('beforeend', '<details class="parbox"' + (open ? ' open' : '') + '><summary class="tiny" title="Other pages of the AA that share wording with this one: runs of four words that occur on only a few pages, in old and new spelling alike. Counted, not judged.">≈ Parallels: wording shared with ' +
      shown.length + ' other page' + (shown.length > 1 ? 's' : '') + '</summary>' + shown.map(row).join('') +
      '<div class="tiny muted" style="margin-top:3px">Shared runs of four words, counted, not judged: the same words may be put to other use, and a page that shares none may say the same thing. The words quoted are as this page prints them.</div></details>');
  };
  document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('parbox')) { open = e.target.open; localStorage.setItem('kc.paropen', open ? '1' : '0'); } }, true);
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-paropen]'); if (!a) return;
    const x = shown[+a.dataset.paropen]; if (!x) return;
    // the shared words on the other page: its own spelling may differ, so search them as the finder does
    let sp = [];
    try {
      const w = x.t.replace(/ …$/, '').split(/\s+/).slice(0, 6);
      const keep = S.ens; S.ens = false;
      try { for (let k = w.length; k >= 4 && !sp.length; k--) { const r = run(compile('"' + w.slice(0, k).join(' ') + '"'), { all: true }).find(h => h.p.i === x.q.i); if (r) sp = r.spans; } }
      finally { S.ens = keep; }
      if (!sp.length) { const r2 = run(compile('"' + w.slice(-4).join(' ') + '"'), { all: true }).find(h => h.p.i === x.q.i); if (r2) sp = r2.spans; }
    } catch (err) { sp = []; }
    openPage(x.q, sp);
    setTimeout(() => { const m = document.querySelector('#rbody mark'); if (m) m.scrollIntoView({ block: 'center' }); }, 60);
  });
  const css = document.createElement('style');
  css.textContent = '.parbox{margin-top:4px}.parbox summary{cursor:pointer;color:var(--acc)}.parrow{margin:4px 0 4px 12px;font-size:13px}.parw{font-family:var(--serif);color:#555;font-size:13.5px;margin-left:2px}';
  document.head.appendChild(css);
  window.KPARV = { list };
})();

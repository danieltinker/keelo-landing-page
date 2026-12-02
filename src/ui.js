/* Shared pieces for version 2: avatars, player chips and cards, the engine bar, rolling numbers.
   Built once for the hero; round B uses them in every list and table. Data comes from players.js (K.PLAYERS,
   K.history) and evals.js (K.EVAL); nothing here invents a number. */
(function () {
  const K = (window.K = window.K || {});
  const NS = 'http://www.w3.org/2000/svg';
  const AV = () => window.__AVATARS || {};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lang = () => K.lang || 'en';
  // six brand tints for drawn avatars: [disc, letter]
  const TINTS = [['#147A3D', '#FAF8F2'], ['#1E6B45', '#FAF8F2'], ['#8DA488', '#0E1A13'], ['#17573A', '#C6F135'], ['#2F7A3B', '#FAF8F2'], ['#C9BFA4', '#0E1A13']];
  const tint = p => TINTS[(p.id * 5 + 1) % 6];
  const initial = (p, l) => { const n = K.pname(p, l || lang()); return n.trim().charAt(0).toUpperCase(); };
  const minus = n => (n < 0 ? '−' + Math.abs(n) : '+' + n);

  // built cards, repainted when <html lang> changes (the language switch does not know about them)
  const CARDS = new Set();
  new MutationObserver(() => { CARDS.forEach(el => (el.isConnected ? K.ui.paintCard(el) : CARDS.delete(el))); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  K.ui = {
    photo: p => AV()[p.key] || null,

    // a circle: the photo when present, otherwise a drawn placeholder (tinted disc, first letter, thin ivory ring)
    avatar(p, size) {
      const el = document.createElement('span'); el.className = 'av'; el.style.setProperty('--av', size + 'px'); el.dataset.p = p.key;
      K.ui.paintAvatar(el, p); return el;
    },
    paintAvatar(el, p) {
      const src = K.ui.photo(p);
      if (src) { el.classList.add('has-photo'); el.innerHTML = `<img src="${src}" alt="" width="192" height="192" decoding="async">`; return; }
      const [bg, fg] = tint(p); el.style.setProperty('--av-bg', bg); el.style.setProperty('--av-fg', fg);
      el.innerHTML = `<b aria-hidden="true">${esc(initial(p))}</b>`;
    },
    // the same avatar as SVG markup (for the clock's profile screens)
    avatarSVG(p, cx, cy, r, id) {
      const src = K.ui.photo(p);
      if (src) return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><image class="av-img" href="${src}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/><circle cx="${cx}" cy="${cy}" r="${r - .4}" fill="none" stroke="#FAF8F2" stroke-opacity=".55" stroke-width=".8"/>`;
      const [bg, fg] = tint(p);
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}"/><circle cx="${cx}" cy="${cy}" r="${r - .4}" fill="none" stroke="#FAF8F2" stroke-opacity=".55" stroke-width=".8"/>` +
        `<text class="rd av-l" x="${cx}" y="${cy + r * .36}" text-anchor="middle" fill="${fg}" font-size="${(r * 1.05).toFixed(1)}">${esc(initial(p))}</text>`;
    },

    // compact row: side disc, avatar, name, rating, delta, "to move" pip, clock time. Returns the element; el.set(opts) updates it.
    chip(p, opts = {}) {
      const el = document.createElement('div'); el.className = 'pchip'; el.dataset.p = p.key;
      el.innerHTML = `${opts.side ? `<i class="side ${opts.side}" aria-hidden="true"></i>` : ''}<span class="av-slot"></span>` +
        `<span class="pn"></span><span class="pr mono" dir="ltr"></span><span class="pd mono" dir="ltr"></span><span class="pip" aria-hidden="true"></span>` +
        (opts.time !== undefined ? `<span class="pt mono" dir="ltr"></span>` : '');
      el.querySelector('.av-slot').replaceWith(K.ui.avatar(p, opts.size || 26));
      el._p = p; el._o = {};
      el.set = o => K.ui.setChip(el, o); el.set(Object.assign({ rating: p.rating }, opts));
      return el;
    },
    setChip(el, o) {
      const p = el._p, O = Object.assign(el._o, o), l = lang();
      const nm = el.querySelector('.pn'); const name = K.pname(p, l); if (nm.textContent !== name) nm.textContent = name;
      const av = el.querySelector('.av'); if (av && av.dataset.l !== l) { av.dataset.l = l; K.ui.paintAvatar(av, p); }
      const pr = el.querySelector('.pr'); if (!pr._rolling && pr.textContent !== String(O.rating)) pr.textContent = O.rating;
      const pd = el.querySelector('.pd'); const d = O.delta;
      pd.textContent = d ? (d > 0 ? '▲' : '▼') + minus(d) : '';
      pd.className = 'pd mono' + (d > 0 ? ' up' : d < 0 ? ' down' : '');
      el.classList.toggle('to-move', !!O.toMove);
      const pt = el.querySelector('.pt'); if (pt && O.time !== undefined && pt.textContent !== O.time) pt.textContent = O.time;
      const S = K.STR[l]; el.setAttribute('aria-label', `${name}, ${O.rating}${d ? ' ' + minus(d) : ''}${O.toMove ? ', ' + S.to_move : ''}`);
    },

    // larger card: avatar, name, rating, delta; on hover or focus a panel with the last five results and a sparkline
    card(p, opts = {}) {
      const el = document.createElement('div'); el.className = 'pcard'; el.tabIndex = 0; el.dataset.p = p.key;
      const id = 'pc-' + p.key + '-' + Math.random().toString(36).slice(2, 7), h = K.history(p), l = lang();
      const pts = h.pts, lo = Math.min(...pts), hi = Math.max(...pts), W = 96, H = 26;
      const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, H - 3 - ((v - lo) / Math.max(1, hi - lo)) * (H - 6)]);
      const line = xy.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
      el.innerHTML = `<span class="av-slot"></span><span class="pc-t"><span class="pn"></span><span class="pc-r"><span class="pr mono" dir="ltr">${opts.rating || p.rating}</span><span class="pd mono" dir="ltr"></span></span></span>` +
        `<span class="pc-pop" role="tooltip" id="${id}"><span class="pc-dots" dir="ltr">${h.last.map(r => `<i class="r-${r}"></i>`).join('')}</span>` +
        `<svg class="pc-spark" viewBox="-2 0 ${W + 4} ${H}" aria-hidden="true"><path d="${line}"/><circle cx="${xy[xy.length - 1][0]}" cy="${xy[xy.length - 1][1]}" r="2.2"/></svg>` +
        `<span class="pc-txt mono"></span></span>`;
      el._h = h; el._p = p;
      el.setAttribute('aria-describedby', id);
      el.querySelector('.av-slot').replaceWith(K.ui.avatar(p, opts.size || 48));
      K.ui.paintCard(el);
      const pd = el.querySelector('.pd'); if (opts.delta) { pd.textContent = (opts.delta > 0 ? '▲' : '▼') + minus(opts.delta); pd.classList.add(opts.delta > 0 ? 'up' : 'down'); }
      return el;
    },

    // the card's words in the page language: name, the last five results (S.wdl letters, S.wdl_words titles and
    // accessible names); repainted on every language change for cards already built
    paintCard(el) {
      const l = lang(), S = K.STR[l], h = el._h, p = el._p, pts = h.pts;
      if (el._l === l) return; el._l = l;
      el.querySelector('.pn').textContent = K.pname(p, l);
      el.querySelectorAll('.pc-dots i').forEach((d, i) => { const w = S.wdl_words[h.last[i]]; d.title = w; d.setAttribute('aria-label', w); d.setAttribute('role', 'img'); });
      const t = el.querySelector('.pc-txt');
      t.dir = l === 'he' ? 'rtl' : 'ltr';
      t.innerHTML = `<span>${h.last.map(r => esc(S.wdl[r])).join(' ')}</span> · <span dir="ltr">${pts[0]}→${pts[pts.length - 1]}</span>`;
      t.setAttribute('aria-label', `${h.last.map(r => S.wdl_words[r]).join(', ')}; ${pts[0]}→${pts[pts.length - 1]}`);
      CARDS.add(el);
    },

    // the engine bar, fed with an entry of K.EVAL ({cp, w} or {mate, w}); set(null) hides it. Never invents a number.
    // dir 'h': a split bar across the full width of its host, always left-to-right (White's share ivory on the left,
    //   Black's ink on the right, a lime tick at 50 %), a label at each end: "White 93%" ... "Black 7%"; for a mate
    //   score the mating side's end keeps its percent and the other end reads "Mate in n", or "Checkmate" at mate.
    // dir 'v': a slim vertical bar that fills its host's height; a short label under it: "93%", "M2", "#".
    // labels: false hides the labels in either direction. aria-label carries the same in words.
    evalBar(host, opts = {}) {
      const dir = opts.dir || 'v', el = document.createElement('div');
      el.className = 'evbar ev-' + dir + (opts.labels === false ? ' ev-nolab' : ''); el.setAttribute('role', 'img');
      el.innerHTML = `<span class="ev-track" dir="ltr"><i class="ev-w"></i><i class="ev-mid"></i></span>` + (opts.labels === false ? '' : dir === 'h'
        ? `<span class="ev-labs" dir="ltr"><span class="ev-l mono" dir="auto"></span><span class="ev-r mono" dir="auto"></span></span>`
        : `<span class="ev-lab mono" dir="ltr"><i class="ev-disc" aria-hidden="true"></i><b class="ev-num"></b></span>`);
      host.append(el);
      const put = (sel, v) => { const n = el.querySelector(sel); if (n && n.textContent !== v) n.textContent = v; };
      const api = {
        el, entry: null,
        set(e) {
          api.entry = e; const S = K.STR[lang()];
          if (!e) { el.hidden = true; return; }
          el.hidden = false;
          const w = Math.max(0, Math.min(100, e.w)), wp = Math.round(w), bp = 100 - wp;
          el.style.setProperty('--w', (w / 100).toFixed(4));
          const isMate = e.mate !== undefined, whiteMates = w >= 50;
          const mateTxt = isMate ? (e.mate === 0 ? S.eval_mate : S.eval_mate_in.replace('{n}', Math.abs(e.mate))) : '';
          const wl = `${S.white_word} ${wp}%`, bl = `${S.black_word} ${bp}%`;
          let L, R, short, words;
          if (!isMate) { L = wl; R = bl; short = (whiteMates ? wp : bp) + '%'; words = `${S.eval_label}: ${wl}, ${bl}`; }
          else if (whiteMates) { L = wl; R = mateTxt; short = e.mate === 0 ? '#' : 'M' + Math.abs(e.mate); words = `${S.eval_label}: ${S.white_word}, ${mateTxt}`; }
          else { L = mateTxt; R = bl; short = e.mate === 0 ? '#' : 'M' + Math.abs(e.mate); words = `${S.eval_label}: ${S.black_word}, ${mateTxt}`; }
          put('.ev-l', L); put('.ev-r', R); put('.ev-num', short);
          el.classList.toggle('lead-w', whiteMates); el.classList.toggle('lead-b', !whiteMates);
          el.classList.toggle('mate', isMate); el.classList.toggle('mated', isMate && e.mate === 0);
          el.setAttribute('aria-label', words);
        },
      };
      return api;
    },

    // rolling number: digits roll from one value to the other; under reduced motion it sets the final value
    roll(el, from, to, ms) {
      clearTimeout(el._rt); cancelAnimationFrame(el._ra);
      if (K.reduced || !ms || from === to) { el._rolling = false; el.textContent = to; return; }
      el._rolling = true; const t0 = performance.now();
      const ease = t => 1 - Math.pow(1 - t, 3);
      const tick = now => {
        const t = Math.min(1, (now - t0) / ms), v = Math.round(from + (to - from) * ease(t));
        if (el.textContent !== String(v)) el.textContent = v;
        if (t < 1) el._ra = requestAnimationFrame(tick); else el._rolling = false;
      };
      el._ra = requestAnimationFrame(tick);
    },
    stopRoll(el, v) { cancelAnimationFrame(el._ra); el._rolling = false; el.textContent = v; },
    minus,
  };
})();

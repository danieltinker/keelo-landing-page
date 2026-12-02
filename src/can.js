/* "With Keelo I can": four cards in one rank of the board, each with a small illustration that plays while the card
   is in view (staggered, one loop each, then again), restarts on hover or focus, stops off-screen, and shows its
   finished still frame under reduced motion. Players and portraits are demo data (players.js); the moves are the
   demo game (K.OPERA). */
(function () {
  const K = (window.K = window.K || {});
  const NS = 'http://www.w3.org/2000/svg';
  const E = 'cubic-bezier(.65, 0, .35, 1)';
  const stopAll = root => root.getAnimations({ subtree: true }).forEach(a => a.cancel());
  // a small timeline: steps at times, all cleared at once
  class TL { constructor() { this.t = []; } at(ms, fn) { this.t.push(setTimeout(fn, ms)); } clear() { this.t.forEach(clearTimeout); this.t = []; } }

  // ---------- 1. find my people: five portraits move like pieces until they stand around one square
  function people(host) {
    host.classList.add('ill-people');
    const W = 5, H = 4, T = [2, 1];
    // [start, end, kind]: a bishop slide, a rook slide, two knight hops, a king step; all end next to T
    // the order and the hops' mid-points are chosen so that no portrait ever passes over another: the king step clears
    // (4,2) before the second knight hops, and that knight arcs out to the right of the board's edge column
    const MOVES = [[[0, 0], [2, 2], 'slide'], [[4, 0], [2, 0], 'slide'], [[4, 2], [3, 2], 'step'], [[0, 3], [1, 1], 'hop', [.35, 1.85]], [[4, 3], [3, 1], 'hop', [4.3, 1.9]]];
    let sq = '';
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) sq += `<i class="${(r + c) % 2 ? 'b' : 'a'}${c === T[0] && r === T[1] ? ' t' : ''}"></i>`;
    host.innerHTML = `<span class="pp-board"><span class="pp-sqs">${sq}</span></span>`;
    const board = host.querySelector('.pp-board'), target = host.querySelector('.pp-sqs .t');
    const pcs = MOVES.map(([s], k) => {
      const el = document.createElement('span'); el.className = 'pp-pc'; el.dataset.k = k;
      el.style.left = (s[0] / W * 100) + '%'; el.style.top = (s[1] / H * 100) + '%';
      el.append(K.ui.avatar(K.player([3, 9, 13, 10, 23][k]), 40)); board.append(el); return el;
    });
    const tr = (k, c, r) => `translate(${(c - MOVES[k][0][0]) * 100}%, ${(r - MOVES[k][0][1]) * 100}%)`;
    const api = {
      dur: 7000,
      reset() { stopAll(host); pcs.forEach(p => (p.style.transform = '')); target.classList.remove('on'); board.classList.remove('out'); },
      finish() { stopAll(host); pcs.forEach((p, k) => (p.style.transform = tr(k, ...MOVES[k][1]))); target.classList.add('on'); board.classList.remove('out'); },
      loop(tl) {
        MOVES.forEach(([s, e, kind], k) => tl.at(300 + k * 1000, () => {
          const m = MOVES[k][3], a = tr(k, ...s), b = tr(k, ...e), mid = m ? tr(k, ...m) : `translate(${(e[0] - s[0]) * 50}%, ${(e[1] - s[1]) * 50}%)`;
          const kf = kind === 'hop' ? [{ transform: a }, { transform: mid + ' scale(1.16)' }, { transform: b }] : [{ transform: a }, { transform: b }];
          pcs[k].animate(kf, { duration: kind === 'hop' ? 720 : 620, easing: E, fill: 'forwards' }).onfinish = () => { pcs[k].style.transform = b; };
        }));
        tl.at(5300, () => target.classList.add('on'));
        tl.at(6500, () => board.classList.add('out'));
        tl.at(6900, () => api.reset());
        return api.dur;
      },
    };
    return api;
  }

  // ---------- 2. stream my games: a small broadcast card, the demo game move by move, the PGN typing itself
  function stream(host) {
    host.classList.add('ill-stream');
    host.innerHTML = `<span class="st-card"><span class="st-top"><span class="st-live mono"><i></i><b>LIVE</b></span><span class="st-file mono"><svg viewBox="0 0 16 16"><path d="M4 1.5h5.5L13 5v9.5H4z"/><path d="M9.5 1.5V5H13"/></svg>board-1.pgn</span></span>` +
      `<span class="st-body"><svg class="st-board" viewBox="0 0 8 8"></svg><span class="st-pgn mono" dir="ltr"><span class="st-txt"></span><i class="st-cur"></i></span></span></span>`;
    const d = new K.Diagram(host.querySelector('.st-board'), { trace: true }), txt = host.querySelector('.st-txt');
    const N = 6, tok = i => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + K.OPERA[i][2] + ' ';
    const at = p => { d.set(K.positionAt(K.OPERA, p), p ? K.OPERA[p - 1] : null); let s = ''; for (let i = 0; i < p; i++) s += tok(i); txt.textContent = s.trim(); };
    const api = {
      dur: 6600,
      reset() { at(0); },
      finish() { at(N); },
      loop(tl) {
        for (let p = 1; p <= N; p++) tl.at(400 + (p - 1) * 760, () => {
          d.set(K.positionAt(K.OPERA, p), K.OPERA[p - 1]);
          const base = txt.textContent ? txt.textContent + ' ' : '', add = tok(p - 1).trim();
          for (let j = 1; j <= add.length; j++) tl.at(j * 45, () => { txt.textContent = base + add.slice(0, j); });
        });
        tl.at(6300, () => api.reset());
        return api.dur;
      },
    };
    return api;
  }

  // ---------- 3. a smart clock: the hero's own clock (K.Clock, the final production model) in miniature, its arm
  // leaning towards a small corner of a board. The outer screens count down in turn and the paddles tip with them
  // (the clock's own set() and run()); the middle screen reads 15+10, drawn as segments (no text under 11 px);
  // three dashed lines from the lens sweep the corner; a small evaluation line draws itself.
  function clock(host) {
    host.classList.add('ill-mclock'); host.setAttribute('dir', 'ltr');
    host.innerHTML = `<svg class="mc-over" aria-hidden="true"><g class="mc-corner"></g><g class="mc-rays"><path/><path/><path/></g>` +
      `<g class="mc-eval"><path class="mc-axis"/><path class="mc-mid50"/><path class="mc-ev"/><circle class="mc-evd" r="2.4"/></g></svg><span class="mc-slot"></span>`;
    const over = host.querySelector('.mc-over'), slot = host.querySelector('.mc-slot');
    const c = new K.Clock(slot, 'mc' + Math.random().toString(36).slice(2, 6));
    // the middle screen as 7-segment paths: "15+10" (K.segPath draws digits; the plus is two bars)
    const z = .9, mx = 202, my = 172, x0 = mx + (116 - (2 * 21 * z * 2 + 16)) / 2 + 2, y0 = my + (60 - 28 * z) / 2;
    const plus = `M${x0 + 42 * z + 2} ${y0 + 12.6 * z}h12v2.8h-12z M${x0 + 42 * z + 6.6} ${y0 + 8 * z}h2.8v12h-2.8z`;
    const mid = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    mid.setAttribute('class', 'mc-midscr'); mid.setAttribute('d', K.segPath('15', x0, y0, false, z) + plus + K.segPath('10', x0 + 42 * z + 18, y0, false, z));
    c.svg.querySelector('.lcdtxt').after(mid);
    const rays = [...over.querySelectorAll('.mc-rays path')], rayG = over.querySelector('.mc-rays'), ev = over.querySelector('.mc-ev'), evd = over.querySelector('.mc-evd');
    let L = 60, lens = [0, 0];
    // geometry in px, from where the clock actually is
    const place = () => {
      const H = host.getBoundingClientRect(); if (!H.width) return;
      const l = c.lens.getBoundingClientRect(), body = c.svg.querySelector('.face').getBoundingClientRect();
      lens = [l.left + l.width / 2 - H.left, l.top + l.height / 2 - H.top];
      over.setAttribute('viewBox', `0 0 ${H.width.toFixed(1)} ${H.height.toFixed(1)}`);
      // the board corner: three by three squares under the arm, left of the clock body, resting on the same table line
      const q = Math.min(18, (body.left - H.left) / 3.6), bx = Math.max(2, body.left - H.left - q * 3 - q * .6), by = body.bottom - H.top - q * 3;
      let sq = '';
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) sq += `<rect class="${(r + k) % 2 ? 'b' : 'a'}" x="${(bx + k * q).toFixed(1)}" y="${(by + r * q).toFixed(1)}" width="${q.toFixed(1)}" height="${q.toFixed(1)}"/>`;
      over.querySelector('.mc-corner').innerHTML = sq + `<path class="mc-edge" d="M${bx.toFixed(1)} ${by.toFixed(1)}v${(3 * q).toFixed(1)}h${(3 * q).toFixed(1)}"/>`;
      [[.5, .5], [1.5, 1.5], [2.5, 1]].forEach(([u, v], k) => rays[k].setAttribute('d', `M${lens[0].toFixed(1)} ${lens[1].toFixed(1)}L${(bx + u * q).toFixed(1)} ${(by + v * q).toFixed(1)}`));
      rayG.style.transformOrigin = `${lens[0].toFixed(1)}px ${lens[1].toFixed(1)}px`;
      // the evaluation line, top left, above the corner
      const gx = 4, gw = Math.max(30, body.left - H.left - 14), gy = 6, gh = Math.min(34, (by - 16) * .5);
      over.querySelector('.mc-axis').setAttribute('d', `M${gx} ${gy}v${gh.toFixed(1)}h${gw.toFixed(1)}`);
      over.querySelector('.mc-mid50').setAttribute('d', `M${gx} ${(gy + gh / 2).toFixed(1)}h${gw.toFixed(1)}`);
      const pts = [[0, .52], [.18, .5], [.34, .56], [.5, .44], [.66, .36], [.82, .24], [1, .14]].map(([u, v]) => [gx + 2 + u * (gw - 4), gy + v * gh]);
      ev.setAttribute('d', pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(''));
      evd.setAttribute('cx', pts[6][0].toFixed(1)); evd.setAttribute('cy', pts[6][1].toFixed(1));
      L = Math.ceil(ev.getTotalLength ? ev.getTotalLength() : 60) + 2; ev.style.strokeDasharray = L;
    };
    const api = {
      dur: 6800,
      reset() { stopAll(host); place(); c.set(300, 300); c.run('w'); ev.style.strokeDashoffset = L; evd.style.opacity = 0; rays.forEach(r => (r.style.opacity = 0)); },
      finish() { stopAll(host); place(); c.set(297, 298); c.run('w'); ev.style.strokeDashoffset = 0; evd.style.opacity = 1; rays.forEach(r => (r.style.opacity = 1)); },
      layout() { place(); },
      loop(tl) {
        [299, 298, 297].forEach((t, i) => tl.at(400 + i * 520, () => c.set(t, 300)));
        tl.at(2000, () => c.run('b'));
        [299, 298].forEach((t, i) => tl.at(2500 + i * 520, () => c.set(297, t)));
        tl.at(3600, () => c.run('w'));
        rays.forEach((r, i) => tl.at(700 + i * 160, () => {
          r.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1 }], { duration: 2600, fill: 'forwards' });
          r.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -40 }], { duration: 2600 });
        }));
        tl.at(700, () => rayG.animate([{ transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0deg)' }], { duration: 2800, easing: 'ease-in-out' }));
        tl.at(2400, () => ev.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 1800, easing: 'ease-out', fill: 'forwards' }));
        tl.at(4200, () => evd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' }));
        tl.at(6500, () => api.reset());
        return api.dur;
      },
    };
    return api;
  }

  // ---------- 4. a smart club: a pairing sheet whose rows tick themselves off, and a cup that fills
  function club(host) {
    host.classList.add('ill-club');
    const RES = ['1–0', '½–½', '0–1', '1–0', '½–½'];
    let rows = '';
    RES.forEach((r, i) => {
      const y = 44 + i * 18;
      rows += `<g class="cl-row" data-i="${i}"><circle class="cl-no" cx="44" cy="${y}" r="5"/><rect class="cl-n" x="56" y="${y - 3}" width="${30 + (i * 7) % 14}" height="6" rx="3"/><rect class="cl-n" x="100" y="${y - 3}" width="${26 + (i * 11) % 16}" height="6" rx="3"/>` +
        `<rect class="cl-box" x="138" y="${y - 6.5}" width="24" height="13" rx="2"/><text class="cl-res" x="150" y="${y + 3.2}" text-anchor="middle">${r}</text><path class="cl-tick" d="M168 ${y}l3.5 3.5 7-7"/></g>`;
    });
    host.innerHTML = `<svg viewBox="0 0 240 150"><defs><clipPath id="clcup"><path d="M190 40h34v14q0 17-17 17t-17-17z"/></clipPath></defs>
      <rect class="cl-sheet" x="30" y="14" width="156" height="128" rx="5"/><path class="cl-head" d="M38 30h46"/><path class="cl-rule" d="M30 34h156"/><circle class="cl-dot" cx="176" cy="24" r="3"/>
      ${rows}
      <g class="cl-cup"><g clip-path="url(#clcup)"><rect class="cl-fill" x="188" y="72" width="38" height="34"/></g><path d="M190 40h34v14q0 17-17 17t-17-17z"/><path d="M190 46h-6q0 12 9 14M224 46h6q0 12-9 14M207 71v12M197 92h20M199 83h16v9h-16z"/></g></svg>`;
    const rowsEl = host.querySelectorAll('.cl-row'), fill = host.querySelector('.cl-fill');
    const show = (n) => rowsEl.forEach((r, i) => r.classList.toggle('done', i < n));
    const api = {
      dur: 6600,
      reset() { stopAll(host); show(0); fill.style.transform = 'translateY(0)'; },
      finish() { stopAll(host); show(RES.length); fill.style.transform = 'translateY(-34px)'; },
      loop(tl) {
        RES.forEach((_, i) => tl.at(500 + i * 760, () => show(i + 1)));
        tl.at(500, () => fill.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-34px)' }], { duration: 4100, easing: 'ease-in-out', fill: 'forwards' }));
        tl.at(6300, () => api.reset());
        return api.dur;
      },
    };
    return api;
  }

  const ILL = { people, stream, clock, club };

  K.Can = class {
    constructor(sec) {
      this.sec = sec; this.cards = [...sec.querySelectorAll('.can-card')];
      this.ills = this.cards.map(c => ILL[c.dataset.ill](c.querySelector('.can-ill')));
      this.tls = this.ills.map(() => new TL());
      this.cards.forEach((a, i) => {
        a.addEventListener('click', e => {
          const t = document.querySelector(a.getAttribute('href')); if (!t) return;
          e.preventDefault(); t.scrollIntoView({ behavior: K.reduced ? 'auto' : 'smooth', block: 'start' });
        });
        // hover or focus restarts that card's loop
        const again = () => { if (!K.reduced && this.vis) this.run(i, 0); };
        a.addEventListener('mouseenter', again); a.addEventListener('focus', again);
      });
      this.ills.forEach(x => x.finish());
      new IntersectionObserver(e => { const v = e[e.length - 1].isIntersecting; if (v !== this.vis) { this.vis = v; v ? this.start() : this.stop(); } }, { threshold: .25 })
        .observe(sec.querySelector('.can-rank'));
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); else if (this.vis) this.start(); });
      addEventListener('resize', () => this.layout());
    }
    // one loop, then again after a short rest; the four start 1.7 s apart so they never move in the same instant
    run(i, delay) {
      const tl = this.tls[i], ill = this.ills[i]; tl.clear();
      tl.at(delay, () => { ill.reset(); const d = ill.loop(tl); tl.at(d + 1400, () => this.run(i, 0)); });
    }
    start() { if (K.reduced || document.hidden) return; this.ills.forEach((x, i) => this.run(i, 200 + i * 1700)); }
    stop() { this.tls.forEach(t => t.clear()); this.ills.forEach(x => x.finish()); }
    // squares alternate like a board: dark, light, dark, light; or 2 x 2: dark, light / light, dark
    layout() {
      this.ills.forEach(x => x.layout && x.layout());
      const C = matchMedia('(min-width: 1101px)').matches ? 4 : 2;
      this.cards.forEach((a, i) => { const dk = (Math.floor(i / C) + i % C) % 2 === 0; a.classList.toggle('dk', dk); a.classList.toggle('lt', !dk); });
    }
    render(lang) { this.sec.querySelectorAll('.st-live b').forEach(b => { b.textContent = K.STR[lang].live_word; }); }
  };
})();

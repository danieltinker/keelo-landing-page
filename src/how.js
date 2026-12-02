/* "How it works", version 3: one grid of six tiles, each showing a real thing working (how.css).
   K.How(section) builds and drives them; K.how is the handle the tests use:
   state(), setOption(name), setStage(n), setPly(n), setTab(name), pause(), resume().
   One timer drives the whole section (Timer below); it holds nothing while no tile is in view or the tab is hidden.
   Pictures change with CSS transitions on transform and opacity; the script only switches classes at set times.
   Data: K.DETECT (measured on the real broadcast frame), K.APPVIEW, K.OPERA and K.EVAL.opera, K.PLAYERS. */
(function () {
  const K = (window.K = window.K || {});
  const now = () => performance.now();
  const L = () => K.lang || 'en';
  const S = () => K.STR[L()];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const f1 = n => (+n).toFixed(1);

  // ---------------------------------------------------------------- one timer for the section
  class Timer {
    constructor() { this.q = []; this.t = 0; }
    at(ms, fn, tag) { this.q.push({ due: now() + ms, fn, tag }); this.arm(); }
    cancel(tag) { const n = this.q.length; this.q = this.q.filter(x => x.tag !== tag); if (n !== this.q.length) this.arm(); }
    clear() { this.q = []; this.arm(); }
    arm() {
      clearTimeout(this.t); this.t = 0; if (!this.q.length || this.running) return;
      let d = Infinity; for (const x of this.q) d = Math.min(d, x.due);
      this.t = setTimeout(() => this.run(), Math.max(0, d - now()));
    }
    run() {
      this.t = 0; this.running = true;
      const n = now() + 4, due = this.q.filter(x => x.due <= n).sort((a, b) => a.due - b.due);
      this.q = this.q.filter(x => x.due > n);
      due.forEach(x => x.fn());
      this.running = false; this.arm();
    }
  }

  // ---------------------------------------------------------------- tile base: view, hover, focus
  class Tile {
    constructor(el, H, tag) {
      this.el = el; this.H = H; this.tag = tag; this.vis = false; this.vis40 = false; this.hover = false; this.played = false;
      const io = new IntersectionObserver(e => {
        const x = e[e.length - 1];
        const was = this.vis, was40 = this.vis40;
        this.vis = x.isIntersecting; this.vis40 = x.isIntersecting && x.intersectionRatio >= .4;
        if (!this.vis && was) this.leaveView();
        if (this.vis40 && !was40) H.queueStart(this);
      }, { threshold: [0, .4] });
      io.observe(el);
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { this.hover = true; this.hoverIn(); } });
      el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { this.hover = false; this.hoverOut(); } });
      el.addEventListener('focusin', () => { if (!this.focus) { this.focus = true; this.hoverIn(true); } });
      el.addEventListener('focusout', e => { if (!el.contains(e.relatedTarget)) { this.focus = false; this.hoverOut(true); } });
    }
    get live() { return !K.reduced && !this.H.paused && !document.hidden; }
    at(ms, fn) { this.H.timer.at(ms, fn, this.tag); }
    stop() { this.H.timer.cancel(this.tag); }
    get held() { return this.hover || this.focus; }
    // hooks
    enterView() {} leaveView() { this.stop(); } hoverIn() {} hoverOut() {} finish() {} render() {} layout() {}
  }

  // ---------------------------------------------------------------- 1: where the camera stands
  // A plan from above (viewBox 300 x 236): the board's frame and 64 squares, the device beside the middle of its
  // left side, a fan from the lens over the squares, four corner brackets.
  const PLAN = { x: 100, y: 26, s: 23 }; // squares: 100..284 x 26..210
  const LENS = { clock: [97, 118], phone: [91, 104] };
  class Setup extends Tile {
    constructor(el, H) {
      super(el, H, 't1');
      const svg = el.querySelector('.hx-plan'), { x, y, s } = PLAN, e = x + 8 * s, f = y + 8 * s;
      let sq = '';
      for (let c = 0; c < 8; c++) for (let r = 0; r < 8; r++) sq += `<rect class="${(c + r) % 2 ? 'lt' : 'dk'}" x="${x + c * s}" y="${y + r * s}" width="${s}" height="${s}"/>`;
      const b = 12, g = 5, br = [[x - g, y - g, 1, 1], [e + g, y - g, -1, 1], [e + g, f + g, -1, -1], [x - g, f + g, 1, -1]].map(([px, py, dx, dy]) => `M${px + dx * b} ${py}H${px}V${py + dy * b}`).join('');
      svg.innerHTML =
        `<rect class="fr" x="${x - 9}" y="${y - 9}" width="${8 * s + 18}" height="${8 * s + 18}" rx="4"/><g>${sq}</g>` +
        `<path class="hx-fan"/><path class="hx-rays"/><path class="hx-brk" d="${br}"/>` +
        // the Keelo clock from above: green body, two white paddles, the green arm over the board's edge, a dark lens
        `<g class="hx-dev hx-dev-clock"><rect x="26" y="76" width="44" height="84" rx="9" fill="#1E8F4E"/><rect x="26" y="76" width="44" height="84" rx="9" fill="none" stroke="#0F5A30" stroke-width="1.2"/>` +
        `<rect x="32" y="83" width="32" height="33" rx="5" fill="#FBFBF8" stroke="#C9CFC9" stroke-width=".8"/><rect x="32" y="120" width="32" height="33" rx="5" fill="#FBFBF8" stroke="#C9CFC9" stroke-width=".8"/>` +
        `<rect x="56" y="112" width="44" height="12" rx="6" fill="#1E8F4E" stroke="#0F5A30" stroke-width="1"/><circle cx="${LENS.clock[0]}" cy="${LENS.clock[1]}" r="7.5" fill="#0C1210"/><circle cx="${LENS.clock[0] - 2}" cy="${LENS.clock[1] - 2}" r="2.2" fill="#5E7A6C"/></g>` +
        // a phone on a stand from above: round base, thin neck, the phone held flat over the edge, its lens a small dot
        `<g class="hx-dev hx-dev-phone"><circle cx="40" cy="118" r="19" fill="#3A403D"/><circle cx="40" cy="118" r="12" fill="#2A2F2C"/><rect x="40" y="116" width="46" height="4" rx="2" fill="#3A403D"/>` +
        `<rect x="80" y="92" width="24" height="52" rx="5" fill="#0C1210"/><rect x="80" y="92" width="24" height="52" rx="5" fill="none" stroke="#3B4541" stroke-width="1"/><circle cx="${LENS.phone[0]}" cy="${LENS.phone[1]}" r="3.4" fill="#000" stroke="#55615B" stroke-width="1.2"/></g>`;
      this.fan = svg.querySelector('.hx-fan'); this.rays = svg.querySelector('.hx-rays');
      this.btns = [...el.querySelectorAll('.hx-sw button')];
      this.btns.forEach(bt => bt.addEventListener('click', () => {
        this.set(bt.dataset.opt); this.holdUntil = now() + 12000; this.stop(); this.cycle(12000);
      }));
      this.set('clock');
    }
    set(o) {
      this.opt = o; this.el.dataset.opt = o;
      this.btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.opt === o)));
      const [lx, ly] = LENS[o], { x, y, s } = PLAN, e = x + 8 * s, f = y + 8 * s, C = [[x, y], [e, y], [e, f], [x, f]];
      const P = p => `${p[0]} ${p[1]}`;
      this.fan.style.d = `path("M${lx} ${ly}L${P(C[0])}L${P(C[1])}L${P(C[2])}L${P(C[3])}Z")`;
      this.rays.style.d = `path("${C.map(c => `M${lx} ${ly}L${P(c)}`).join('')}")`;
    }
    cycle(ms) {
      if (!this.live || !this.vis || this.held) return;
      this.stop(); this.at(ms || 4500, () => { this.set(this.opt === 'clock' ? 'phone' : 'clock'); this.cycle(); });
    }
    run(on) { this.el.classList.toggle('hx-run', on && !K.reduced && !this.H.paused); }
    enterView() { this.run(true); this.cycle(Math.max(4500, (this.holdUntil || 0) - now())); }
    leaveView() { this.stop(); this.run(false); }
    hoverIn() { this.stop(); }
    hoverOut() { this.cycle(Math.max(4500, (this.holdUntil || 0) - now())); }
    finish() { this.stop(); this.run(false); this.set('clock'); }
  }

  // ---------------------------------------------------------------- 2: the camera reads the board
  const STEP_MS = [1000, 1200, 1600, 2200];
  class Detect extends Tile {
    constructor(el, H) {
      super(el, H, 't2');
      const D = K.DETECT, W = D.w, Hh = D.h, X = v => f1(v * W), Y = v => f1(v * Hh), G = D.grid;
      this.det = el.querySelector('.hx-det'); this.ov = el.querySelector('.hx-ov'); this.img = el.querySelector('.hx-frame img');
      // the outline of the 64 squares follows the measured edges (9 points a side)
      const pts = [];
      for (let i = 0; i <= 8; i++) pts.push(G[0][i]);
      for (let j = 1; j <= 8; j++) pts.push(G[j][8]);
      for (let i = 7; i >= 0; i--) pts.push(G[8][i]);
      for (let j = 7; j >= 1; j--) pts.push(G[j][0]);
      const ol = 'M' + pts.map(p => X(p[0]) + ' ' + Y(p[1])).join('L') + 'Z';
      // corner brackets, set a little outside the corners
      const cx = D.corners.reduce((a, p) => a + p[0], 0) / 4, cy = D.corners.reduce((a, p) => a + p[1], 0) / 4;
      const E = D.corners.map(([x, y]) => [cx + (x - cx) * 1.035, cy + (y - cy) * 1.06]);
      let brk = '';
      for (let k = 0; k < 4; k++) {
        const p = E[k], a = E[(k + 1) % 4], b = E[(k + 3) % 4];
        const u = q => { const dx = (q[0] - p[0]) * W, dy = (q[1] - p[1]) * Hh, l = Math.hypot(dx, dy), m = 26 / l; return [p[0] * W + dx * m, p[1] * Hh + dy * m]; };
        const A = u(a), B = u(b);
        brk += `M${f1(A[0])} ${f1(A[1])}L${X(p[0])} ${Y(p[1])}L${f1(B[0])} ${f1(B[1])}`;
      }
      // the 14 inner lines: seven along the files, seven along the ranks, through the measured crossings
      let gl = '', gi = 0;
      for (let i = 1; i <= 7; i++) gl += `<path class="hx-gl" pathLength="1" style="--i:${gi++}" d="M${G.map(r => X(r[i][0]) + ' ' + Y(r[i][1])).join('L')}"/>`;
      for (let j = 1; j <= 7; j++) gl += `<path class="hx-gl" pathLength="1" style="--i:${gi++}" d="M${G[j].map(p => X(p[0]) + ' ' + Y(p[1])).join('L')}"/>`;
      // the 28 boxes, left to right
      this.order = D.pieces.slice().sort((a, b) => a.box[0] - b.box[0]);
      const bx = this.order.map((p, k) => { const [x, y, w, h] = p.box; return `<rect class="hx-bx ${p.pc === p.pc.toUpperCase() ? 'w' : 'b'}" data-sq="${p.sq}" style="--i:${k};--k:${k}" x="${X(x)}" y="${Y(y)}" width="${X(w)}" height="${Y(h)}" rx="4"/>`; }).join('');
      this.ov.innerHTML = `<g class="hx-grid-l">${gl}</g><path class="hx-ol" pathLength="1" d="${ol}"/><path class="hx-obrk" d="${brk}"/><g class="hx-bxs">${bx}</g>`;
      // the digital board, filled in the same order as the boxes
      this.dig = new K.Diagram(el.querySelector('.hx-dig'));
      const fm = K.fenMap(D.fen), m = {};
      this.order.forEach(p => { m[p.sq] = fm[p.sq]; });
      this.dig.set(m, null);
      el.querySelectorAll('.hx-dig .pcs use').forEach((u, k) => u.style.setProperty('--k', k));
      // the FEN, one span a character (typed by CSS delays)
      this.fen = el.querySelector('.hx-fen');
      this.fen.innerHTML = '<span class="hx-fen-l">FEN</span>' + [...D.fen].map((c, k) => `<span style="--k:${k}">${esc(c)}</span>`).join('');
      // the rail
      this.rail = el.querySelector('.hx-rail');
      this.rail.innerHTML = ['det_board', 'det_grid', 'det_pieces', 'det_position'].map((k, i) => `<button type="button" class="hx-rb" data-st="${i + 1}" tabindex="${i ? -1 : 0}"><b dir="ltr">${i + 1}</b><span></span></button>`).join('');
      this.rbs = [...this.rail.children];
      this.rbs.forEach(b => {
        const n = +b.dataset.st;
        b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !K.reduced) this.hold(n); });
        b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !K.reduced && !this.clicked) this.unhold(); });
        b.addEventListener('focus', () => { this.hold(n); });
        b.addEventListener('click', () => { this.clicked = true; this.hold(n); });
      });
      this.rail.addEventListener('keydown', e => {
        const i = this.rbs.indexOf(document.activeElement); if (i < 0) return;
        const rtl = document.documentElement.dir === 'rtl';
        let k = null;
        if (e.key === 'ArrowRight') k = rtl ? i - 1 : i + 1; else if (e.key === 'ArrowLeft') k = rtl ? i + 1 : i - 1;
        else if (e.key === 'ArrowDown') k = i + 1; else if (e.key === 'ArrowUp') k = i - 1;
        else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = 3;
        if (k === null) return; e.preventDefault(); k = (k + 4) % 4;
        this.rbs.forEach((b, j) => (b.tabIndex = j === k ? 0 : -1)); this.rbs[k].focus();
      });
      this.rail.addEventListener('focusout', e => { if (!this.rail.contains(e.relatedTarget)) { this.clicked = false; this.unhold(); } });
      this.last = -1e9;
      this.show(K.reduced ? 4 : 0, true, !!K.reduced);
      new ResizeObserver(() => this.layout()).observe(this.ov);
    }
    layout() { const w = this.ov.getBoundingClientRect().width; if (w) this.ov.style.setProperty('--u', (K.DETECT.w / w).toFixed(3)); }
    render() { const s = S(); this.rbs.forEach((b, i) => { b.querySelector('span').textContent = s[['det_board', 'det_grid', 'det_pieces', 'det_position'][i]]; }); }
    // the picture at the end of step n (0..4); rest = the quiet finished look (grid 25 %, boxes 70 %)
    show(n, snap, rest) {
      const d = this.det;
      if (snap) d.classList.add('hx-snap');
      for (let k = 1; k <= 4; k++) d.classList.toggle('s' + k, n >= k);
      d.classList.toggle('rest', !!rest);
      this.stage = n;
      this.rbs.forEach((b, i) => { b.classList.toggle('cur', i + 1 === n); b.classList.toggle('done', i + 1 < n); });
      if (snap) { void d.offsetWidth; d.classList.remove('hx-snap'); }
    }
    play() {
      if (!this.live) return;
      this.stop(); this.last = now(); this.playing = true;
      this.show(0, true, false);
      let t = 60;
      // two frames apart so the cleared state is painted before the first step starts drawing
      this.at(t, () => this.show(1)); t += STEP_MS[0];
      this.at(t, () => this.show(2)); t += STEP_MS[1];
      this.at(t, () => this.show(3)); t += STEP_MS[2];
      this.at(t, () => this.show(4)); t += STEP_MS[3];
      this.at(t, () => { this.playing = false; this.show(4, false, true); });
    }
    hold(n) { this.stop(); this.playing = false; this.holding = n; this.show(n, true, false); }
    unhold() { if (this.holding === undefined) return; this.holding = undefined; this.show(4, true, true); }
    enterView() { if (!this.played || now() - this.last >= 20000) { this.played = true; this.play(); } }
    leaveView() { this.stop(); if (this.playing) { this.playing = false; this.show(4, true, true); } }
    hoverIn(byFocus) { if (!byFocus && !this.playing && this.holding === undefined && now() - this.last >= 8000) this.play(); }
    finish() { this.stop(); this.playing = false; this.show(4, true, true); }
  }

  // ---------------------------------------------------------------- 3: the game in the app
  class App extends Tile {
    constructor(el, H) {
      super(el, H, 't3');
      const fav = document.querySelector('link[rel=icon]'); // the K mark: the page already carries it once
      el.querySelector('.hx-kmark').src = fav ? fav.href : '';
      this.svg = el.querySelector('.hx-app-bd'); this.dig = new K.Diagram(this.svg);
      this.dig.set(K.fenMap(K.APPVIEW.fen), K.APPVIEW.last);
      const [f, r] = K.sq(K.APPVIEW.last[1]);
      this.svg.querySelectorAll('.pcs use').forEach(u => { if (Math.abs(+u.getAttribute('x') - (f + .06)) < .01 && Math.abs(+u.getAttribute('y') - (7 - r - .06)) < .01) u.classList.add('hx-bish'); });
      this.liveEl = el.querySelector('.hx-live'); this.air = el.querySelector('.hx-air');
      this.setBishop(K.reduced ? 'e6' : 'c4', true);
      this.phone = el.querySelector('.hx-phone'); this.pic = el.querySelector('.hx-pic'); this.txt = el.querySelector('.hx-txt');
      new ResizeObserver(() => this.layout()).observe(el);
    }
    // the tile's bottom edge cuts the phone just under the board's last rank; on a short tile the phone shrinks
    // so it never reaches the text
    layout() {
      const ph = this.phone; ph.style.removeProperty('--pw'); ph.style.bottom = '';
      const T = this.el.getBoundingClientRect(), P = ph.getBoundingClientRect(), B = this.svg.getBoundingClientRect(), X = this.txt.getBoundingClientRect();
      if (!P.height || !B.height) return;
      const pad = parseFloat(getComputedStyle(this.el).paddingBottom) || 0, k = (B.bottom - P.top + 6) / P.width; // visible height per unit of width
      const room = T.bottom - X.bottom - 20;
      if (P.width * k > room && room > 80) ph.style.setProperty('--pw', (room / k).toFixed(1) + 'px');
      const w = ph.getBoundingClientRect().width;
      ph.style.bottom = (-(ph.getBoundingClientRect().height - w * k) - pad).toFixed(1) + 'px';
      // the arcs over the phone stay clear of the text
      const air = ph.querySelector('.hx-air'), above = ph.getBoundingClientRect().top - X.bottom - 24;
      const aw = Math.max(0, Math.min(T.width * 1.5, above * 240 / 140));
      air.style.width = aw.toFixed(1) + 'px'; air.style.marginLeft = (-aw / 2).toFixed(1) + 'px';
    }
    setBishop(w, quiet) {
      this.bishop = w;
      this.svg.classList.toggle('back', !!quiet);
      this.svg.classList.toggle('pre', w === 'c4');
      if (w === 'e6' && !quiet && !K.reduced) { [this.liveEl, this.air].forEach(x => { x.classList.remove(x === this.air ? 'go' : 'ping'); void x.getBoundingClientRect(); x.classList.add(x === this.air ? 'go' : 'ping'); }); }
      if (quiet) { void this.svg.getBoundingClientRect(); this.svg.classList.remove('back'); }
    }
    loop(first) {
      if (!this.live || !this.vis) return;
      this.stop();
      this.at(first || 900, () => {
        this.setBishop('e6');
        this.at(5000 + 350, () => { this.setBishop('c4', true); this.loop(1400); });
      });
    }
    enterView() { this.loop(); }
    hoverIn(byFocus) { if (byFocus || !this.live) return; if (this.bishop === 'c4') { this.stop(); this.setBishop('e6'); this.at(5350, () => { this.setBishop('c4', true); this.loop(1400); }); } }
    finish() { this.stop(); this.setBishop('e6', true); }
  }

  // ---------------------------------------------------------------- 4: a real game record
  const N = 33;
  class Record extends Tile {
    constructor(el, H) {
      super(el, H, 't4');
      this.bd = new K.Diagram(el.querySelector('.hx-bd'), { trace: true });
      const pr = K.pairOf(1);
      el.querySelector('.hx-tags').textContent = `[Event "${K.STR.en.demo_event}"]\n[Round "2"]\n[White "${pr[0].en}"]\n[Black "${pr[1].en}"]\n[Result "1-0"]`;
      this.box = el.querySelector('.hx-mv'); const tb = this.box.querySelector('tbody');
      let h = '';
      for (let n = 0; n < 17; n++) { const w = K.OPERA[2 * n], b = K.OPERA[2 * n + 1]; h += `<tr><td>${n + 1}.</td><td class="m" data-p="${2 * n + 1}"><span>${w[2]}</span></td><td class="m"${b ? ` data-p="${2 * n + 2}"` : ''}><span>${b ? b[2] : ''}</span></td></tr>`; }
      tb.innerHTML = h;
      this.cells = [...tb.querySelectorAll('td.m[data-p]')];
      this.cells.forEach(c => c.addEventListener('click', () => this.touch(+c.dataset.p)));
      // the graph: White's share as an ivory area over the ink (Black's share), a dashed 50 % line
      const E = K.EVAL.opera, Wd = 330, Hg = 64, pt = i => [i / N * Wd, Hg - Math.max(0, Math.min(100, E[i].w)) / 100 * Hg];
      const line = E.map((_, i) => pt(i)).map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join('');
      this.graph = el.querySelector('.hx-graph');
      this.graph.querySelector('svg').innerHTML = `<path class="ar" d="${line}L${Wd} ${Hg}L0 ${Hg}Z"/><line class="mid" x1="0" x2="${Wd}" y1="${Hg / 2}" y2="${Hg / 2}"/>`;
      this.cur = this.graph.querySelector('.hx-cur'); this.dot = this.graph.querySelector('.hx-dot'); this.val = this.graph.querySelector('.hx-val');
      const fromX = e => { const r = this.graph.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * N); };
      this.graph.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) this.touch(fromX(e)); });
      this.graph.addEventListener('pointerdown', e => this.touch(fromX(e)));
      this.tape = el.querySelector('.hx-tape');
      this.tape.addEventListener('input', () => this.touch(+this.tape.value));
      this.ply = -1; this.set(K.reduced ? N : 0);
    }
    touch(p) { this.touched = true; this.stop(); this.set(p); }
    set(p) {
      p = Math.max(0, Math.min(N, p | 0));
      if (p === this.ply) return; this.ply = p;
      this.bd.set(K.positionAt(K.OPERA, p), p ? K.OPERA[p - 1] : null);
      this.cells.forEach(c => c.classList.toggle('on', +c.dataset.p === p));
      if (+this.tape.value !== p) this.tape.value = p;
      this.tape.setAttribute('aria-valuetext', p ? (Math.ceil(p / 2) + (p % 2 ? '. ' : '… ') + K.OPERA[p - 1][2]) : '0');
      const e = K.EVAL.opera[p], x = p / N * 100, y = 100 - Math.max(0, Math.min(100, e.w));
      this.cur.style.left = x + '%'; this.dot.style.left = x + '%'; this.dot.style.top = y + '%';
      const disc = this.val.querySelector('i'), txt = this.val.querySelector('span');
      if (e.mate !== undefined) { disc.hidden = true; txt.textContent = e.mate === 0 ? '#' : 'M' + Math.abs(e.mate); }
      else { const w = e.w >= 50; disc.hidden = false; disc.className = w ? 'w' : 'b'; txt.textContent = Math.round(w ? e.w : 100 - e.w) + '%'; }
      this.val.style.left = `clamp(.3rem, calc(${x}% + .5rem), calc(100% - 4.2rem))`;
      // keep the current move in view: scroll only the record's own box
      const on = this.cells.find(c => c.classList.contains('on'));
      if (on) {
        const row = on.parentElement, top = row.offsetTop, bh = this.box.clientHeight, rh = row.offsetHeight;
        const want = Math.max(0, top - bh / 2 + rh / 2);
        if (Math.abs(this.box.scrollTop - want) > 1) this.box.scrollTo({ top: want, behavior: K.reduced ? 'auto' : 'smooth' });
      } else if (p === 0) this.box.scrollTo({ top: 0, behavior: 'auto' });
    }
    playOn() {
      if (!this.live || !this.vis || this.touched || this.ply >= N) return;
      this.stop(); this.at(700, () => { this.set(this.ply + 1); this.playOn(); });
    }
    enterView() { if (!this.done) { if (!this.started) { this.started = true; this.set(0); } this.playOn(); } }
    set ply(v) { this._p = v; if (v >= N) this.done = true; } get ply() { return this._p; }
    finish() { this.stop(); this.set(N); }
  }

  // ---------------------------------------------------------------- 5: the organiser's screen
  const TABS = ['checkin', 'pairings', 'standings'], TAB_MS = { checkin: 5000, pairings: 3500, standings: 3500 };
  const medal = n => { const c = ['#E6B94A', '#C7CDD2', '#C98A4E'][n], d = ['#A27A18', '#8B9299', '#8A5427'][n]; return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 1.5h4l2 6H9zM17 1.5h-4l-2 6h4z" fill="${d}"/><circle cx="12" cy="14.5" r="7.5" fill="${c}"/><circle cx="12" cy="14.5" r="5.3" fill="none" stroke="${d}" stroke-width="1"/><path d="M12 10.6l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="${d}"/></svg><span class="sr">${n + 1}</span>`; };
  class Office extends Tile {
    constructor(el, H) {
      super(el, H, 't5');
      this.bo = el.querySelector('.hx-bo');
      this.bo.innerHTML =
        `<div class="hx-bo-top"><span class="hx-bo-ev"></span><div class="hx-tabs" role="tablist">${TABS.map((t, i) => `<button type="button" class="hx-tab" role="tab" id="hx-tab-${t}" aria-controls="hx-pane-${t}" data-tab="${t}" aria-selected="${!i}" tabindex="${i ? -1 : 0}"></button>`).join('')}</div></div>` +
        `<div class="hx-panes">` +
        `<div class="hx-pane on" role="tabpanel" id="hx-pane-checkin" aria-labelledby="hx-tab-checkin"><div class="hx-ci-h"><span class="hx-open"><i aria-hidden="true"></i><span class="t-open"></span></span><span class="hx-cnt"><b dir="ltr" class="c-n"></b> <span class="t-arr"></span></span></div>` +
        `<div class="hx-ci"><div class="hx-pnl"><div class="hx-pnl-h"><span class="t-arr"></span><span class="hx-badge c-a"></span></div><ul class="hx-names n-a"></ul></div>` +
        `<div class="hx-pnl wt"><div class="hx-pnl-h"><span class="t-wait"></span><span class="hx-badge c-w"></span></div><ul class="hx-names n-w"></ul><p class="hx-empty" hidden></p></div></div></div>` +
        `<div class="hx-pane" role="tabpanel" id="hx-pane-pairings" aria-labelledby="hx-tab-pairings"><div class="hx-prs"></div></div>` +
        `<div class="hx-pane" role="tabpanel" id="hx-pane-standings" aria-labelledby="hx-tab-standings"><div class="hx-st"></div></div></div>`;
      this.tabs = [...this.bo.querySelectorAll('.hx-tab')]; this.panes = [...this.bo.querySelectorAll('.hx-pane')];
      this.tabs.forEach((b, i) => {
        b.addEventListener('click', () => { this.pick(TABS[i]); this.holdUntil = now() + 15000; this.stop(); this.cycle(15000); });
      });
      this.bo.querySelector('.hx-tabs').addEventListener('keydown', e => {
        const i = this.tabs.indexOf(document.activeElement); if (i < 0) return;
        const rtl = document.documentElement.dir === 'rtl'; let k = null;
        if (e.key === 'ArrowRight') k = rtl ? i - 1 : i + 1; else if (e.key === 'ArrowLeft') k = rtl ? i + 1 : i - 1; else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = 2;
        if (k === null) return; e.preventDefault(); k = (k + 3) % 3;
        this.pick(TABS[k]); this.tabs[k].focus(); this.holdUntil = now() + 15000; this.stop();
      });
      // twelve leaders after round 1: points (K.r1), then rating
      this.lead = K.PLAYERS.slice().sort((a, b) => K.r1(b) - K.r1(a) || b.rating - a.rating).slice(0, 12);
      this.arrived = K.reduced ? 24 : 18;
      this.tab = 'checkin';
      this.paint();
    }
    render() {
      const s = S(), l = L(), q = c => this.bo.querySelectorAll(c);
      this.bo.querySelector('.hx-bo-ev').textContent = s.demo_event;
      this.tabs.forEach((b, i) => { b.textContent = s[['bo_checkin', 'bo_pairings', 'bo_standings'][i]]; });
      q('.t-open').forEach(e => (e.textContent = s.bo_open)); q('.t-arr').forEach(e => (e.textContent = s.bo_arrived)); q('.t-wait').forEach(e => (e.textContent = s.bo_waiting));
      this.bo.querySelector('.hx-empty').textContent = s.bo_all_here;
      // pairings: boards 1-6
      this.bo.querySelector('.hx-prs').innerHTML = [1, 2, 3, 4, 5, 6].map(n => {
        const [w, b] = K.pairOf(n);
        return `<div class="hx-pr hx-row" data-b="${n}"><span class="hx-bn" dir="ltr">${n}</span><span class="hx-sd w"><i aria-hidden="true"></i><span>${esc(s.white_word)}</span></span><span class="hx-who"><span class="hx-nm">${esc(K.pname(w, l))}</span><span class="hx-rt" dir="ltr">${w.rating}</span></span><span class="hx-vs" dir="ltr">${esc(s.vs)}</span><span class="hx-who e"><span class="hx-rt" dir="ltr">${b.rating}</span><span class="hx-nm">${esc(K.pname(b, l))}</span></span><span class="hx-sd b"><i aria-hidden="true"></i><span>${esc(s.black_word)}</span></span></div>`;
      }).join('');
      // standings
      this.bo.querySelector('.hx-st').innerHTML = this.lead.map((p, i) =>
        `<div class="hx-sr hx-row" data-id="${p.id}"><span class="hx-pl">${i < 3 ? medal(i) : `<span dir="ltr">${i + 1}</span>`}</span><span class="hx-sn"><b>${esc(K.pname(p, l))}</b><span class="hx-rt" dir="ltr">${p.rating}</span></span><span class="hx-pt"><b dir="ltr">${K.pts(K.r1(p))}</b> ${esc(s.bo_pts)}</span></div>`).join('');
      this.paint(true);
    }
    // check-in lists: players 1..arrived are here, the rest not yet
    paint(all) {
      const l = L(), a = this.arrived, P = K.PLAYERS;
      const nA = this.bo.querySelector('.n-a'), nW = this.bo.querySelector('.n-w');
      const li = (p, isNew) => `<li data-id="${p.id}"${isNew ? ' class="new"' : ''}><i aria-hidden="true"></i><span>${esc(K.pname(p, l))}</span></li>`;
      if (all || nA.children.length > a) nA.innerHTML = P.slice(0, a).map(p => li(p)).join('');
      else while (nA.children.length < a) nA.insertAdjacentHTML('afterbegin', li(P[nA.children.length], true));
      nW.innerHTML = P.slice(a).map(p => li(p)).join('');
      this.bo.querySelector('.c-n').textContent = `${a} / 24`;
      this.bo.querySelector('.c-a').textContent = a; this.bo.querySelector('.c-w').textContent = 24 - a;
      this.bo.querySelector('.hx-empty').hidden = a < 24; nW.hidden = a >= 24;
    }
    pick(t) {
      this.tab = t;
      this.tabs.forEach(b => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      this.panes.forEach(p => p.classList.toggle('on', p.id === 'hx-pane-' + t));
      const tb = this.tabs.find(b => b.dataset.tab === t), row = tb.parentElement;
      if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: tb.offsetLeft - 8, behavior: 'auto' });
    }
    setArrived(n) { const was = this.arrived; this.arrived = n; this.paint(n < was); }
    // in view: check-in 5 s (names crossing every 600 ms), pairings 3.5 s, standings 3.5 s, round again
    cycle(ms) {
      if (!this.live || !this.vis || this.held) return;
      this.stop();
      this.at(ms || TAB_MS[this.tab], () => { this.pick(TABS[(TABS.indexOf(this.tab) + 1) % 3]); this.enterTab(); this.cycle(); });
    }
    enterTab() {
      if (this.tab !== 'checkin') return;
      this.setArrived(18);
      for (let k = 1; k <= 6; k++) this.at(600 * k, () => this.setArrived(18 + k));
    }
    startCheckin() { this.stop(); this.pick('checkin'); this.enterTab(); this.cycle(); }
    enterView() {
      if (!this.live) return;
      const left = (this.holdUntil || 0) - now();
      if (left > 0) return this.cycle(left);
      if (this.tab === 'checkin' && this.arrived < 24) { this.stop(); for (let k = this.arrived + 1, j = 1; k <= 24; k++, j++) this.at(600 * j, () => this.setArrived(k)); this.at(TAB_MS.checkin, () => { this.pick('pairings'); this.cycle(); }); }
      else this.startCheckin();
    }
    leaveView() { this.stop(); if (this.tab === 'checkin' && this.arrived < 24) this.setArrived(24); }
    hoverIn() { this.stop(); if (this.tab === 'checkin' && this.arrived < 24) this.setArrived(24); }
    hoverOut() { this.cycle(Math.max(TAB_MS[this.tab], (this.holdUntil || 0) - now())); }
    finish() { this.stop(); this.pick('checkin'); this.setArrived(24); }
  }

  // ---------------------------------------------------------------- the clock tile: six rings on the real render
  const RINGS = [[0, .345, .147], [1, .321, .468], [1, .673, .49], [2, .229, .625], [2, .443, .656], [2, .667, .697]];
  class ClockTile extends Tile {
    constructor(el, H) {
      super(el, H, 'tc');
      const ck = el.querySelector('.hx-ck');
      ck.insertAdjacentHTML('beforeend', RINGS.map(([g, x, y]) => `<i class="hx-ring" aria-hidden="true" data-g="${g}" style="--g:${g};left:${x * 100}%;top:${y * 100}%"></i>`).join(''));
    }
    enterView() { if (this.played || !this.live) return; this.played = true; this.el.classList.add('hx-go'); this.at(4000, () => this.el.classList.remove('hx-go')); }
    leaveView() {}
  }

  // ---------------------------------------------------------------- the section
  K.How = class {
    constructor(sec) {
      this.sec = sec; this.timer = new Timer(); this.paused = false; this.nextStart = 0;
      const q = c => sec.querySelector(c);
      this.t1 = new Setup(q('.hx-t1'), this);
      this.t2 = new Detect(q('.hx-t2'), this);
      this.t3 = new App(q('.hx-t3'), this);
      this.t4 = new Record(q('.hx-t4'), this);
      this.t5 = new Office(q('.hx-t5'), this);
      this.tc = new ClockTile(q('.hx-tc'), this);
      this.tiles = [this.t1, this.t2, this.t3, this.t4, this.t5, this.tc];
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { this.timer.clear(); this.t1.run(false); }
        else this.tiles.forEach(t => { if (t.vis) { t.enterView(); if (t === this.t1) t.run(true); } });
      });
      K.how = this;
    }
    // a tile that came 40 % into view starts no sooner than 280 ms after the one before
    queueStart(t) {
      if (K.reduced || this.paused) return;
      const d = Math.max(0, this.nextStart - now()); this.nextStart = now() + d + 280;
      if (!d) return t.enterView();
      this.timer.at(d, () => { if (t.vis) t.enterView(); }, t.tag);
    }
    render(lang) { this.tiles.forEach(t => t.render(lang)); this.layout(); }
    layout() { this.t2.layout(); this.t3.layout(); }

    // ---- the handle for the tests
    state() {
      return { option: this.t1.opt, stage: this.t2.stage, bishop: this.t3.bishop, ply: this.t4.ply, tab: this.t5.tab, arrived: this.t5.arrived };
    }
    setOption(o) { this.t1.stop(); this.t1.set(o); }
    setStage(n) { this.t2.stop(); this.t2.playing = false; this.t2.show(n, true, false); }
    setPly(p) { this.t4.touched = true; this.t4.stop(); this.t4.set(p); }
    setTab(t) { this.t5.stop(); this.t5.pick(t); if (t === 'checkin') this.t5.setArrived(24); }
    pause() { this.paused = true; this.timer.clear(); this.t1.run(false); }
    resume() { this.paused = false; this.tiles.forEach(t => { if (t.vis) { t.enterView(); if (t === this.t1) t.run(true); } }); }
  };
})();

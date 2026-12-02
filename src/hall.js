/* The hall (version 3): one screen in the look of Keelo's live tournament screen. A bar (event, round, games
   finished, time to the end of the round), the latest results, eight boards in play as cards (the camera's picture
   beside the digital board), pairings and standings. No evaluation anywhere in this section.
   Board n is K.pairOf(n) playing K.LINES[n-1] (real openings, ten plies). The top boards finish first: boards 1-3
   are finished at load, board 4 finishes 4 s after the section is first in view, boards 5-12 are in play and
   never finish. Results come from K.HALL_RESULTS,
   rating changes from K.elo on the base ratings, points from K.r1 plus this round's result.
   The camera picture is a drawing on a <canvas>: a table, the vinyl board projected into the real camera's
   quadrilateral (K.DETECT.corners, a homography) and the piece sprite stood up on its squares, drawn from twelve
   bitmaps rendered once. A canvas is redrawn only when its board moves (300 ms) or its size changes. */
(function () {
  const K = (window.K = window.K || {});
  K.HALL_RESULTS = ['1–0', '½–½', '0–1', '1–0', '½–½', '0–1', '1–0', '½–½', '1–0', '0–1', '½–½', '1–0'];
  const START = [6, 8, 5, 9, 7, 4, 10, 6]; // boards 5-12: the ply each starts at
  const MOVE = 2100, B4 = 4, GLIDE = 300, CLOCK0 = 25 * 60;
  const scoreOf = r => (r === '1–0' ? 1 : r === '0–1' ? 0 : .5);
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const delta = d => (d > 0 ? '▲+' + d : d < 0 ? '▼−' + Math.abs(d) : '±0');

  // =================================================================== the camera picture
  const FW = 864, FH = 485; // the real frame
  // homography from board units (u: 0 at the rank-8 edge, left .. 8 at the rank-1 edge, right; v: 0 at the far edge
  // beyond the h-file .. 8 at the near edge below the a-file) to frame pixels: eight equations, solved once
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [X, Y] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
    }
    for (let c = 0; c < 8; c++) { // Gauss-Jordan with partial pivoting
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
    }
    const h = b.map((v, i) => v / A[i][i]);
    return (u, v) => { const w = h[6] * u + h[7] * v + 1; return [(h[0] * u + h[1] * v + h[2]) / w, (h[3] * u + h[4] * v + h[5]) / w]; };
  }
  let P = null;
  const proj = (u, v) => { if (!P) P = homography([[0, 0], [8, 0], [8, 8], [0, 8]], K.DETECT.corners.map(([x, y]) => [x * FW, y * FH])); return P(u, v); };
  // a square's centre in board units: rank 8 on the left, the a-file nearest the camera
  const uvOf = sq => { const [f, r] = K.sq(sq); return [8 - (r + 1) + .5, 7 - f + .5]; };

  // the sprite: visible top of each piece (sprite units, viewBox 0 0 100 120, foot at 116.6) and its height as a
  // multiple of the square's width where it stands (measured on the real frame)
  const TOP = { P: 43.5, R: 33, N: 12.4, B: 11.2, Q: 3.6, K: 0 }, FOOT = 116.6;
  const TALL = { P: .80, R: .95, N: 1.06, B: 1.14, Q: 1.46, K: 1.78 };
  const TONES = {
    w: { pa: '#F1ECD8', pb: '#C7B48F', pc: '#FFFCF0', pl: '#8C7A5C', ho: .5, sw: 2.2, fc: .7, spec: .55 }, // cream, warm shade
    b: { pa: '#16181A', pb: '#0A0B0C', pc: '#7C8A98', pl: '#060708', ho: .22, sw: 3, fc: .45, spec: .3 }, // near-black, cool light
  };
  const Z = 2.2, M = 4, BULK = 1.12; // bitmap: sprite units -> px, margin in sprite units
  let BITMAPS = null, SHADOW = null;
  function bitmaps() {
    if (BITMAPS) return BITMAPS;
    const defs = document.querySelector('svg.sprite defs');
    const jobs = [];
    const out = {};
    for (const side of 'wb') for (const t of 'KQRBNP') {
      const c = TONES[side];
      const css = `.o path{fill:${c.pl};stroke:${c.pl};stroke-width:${c.sw};stroke-linejoin:round}.s path{fill:${c.pb}}.b path{fill:${c.pa}}.h path{fill:${c.pc};opacity:${c.ho}}` +
        `.fc ellipse{fill:${c.pc};opacity:${c.fc}}.spec{opacity:${c.spec}}.ln path{fill:none;stroke:${c.pb};stroke-width:1.4;stroke-linecap:round}.cut{fill:none;stroke:${c.pl};stroke-width:2.4;stroke-linecap:round}.dt ellipse{fill:${c.pl}}`;
      const w = (100 + 2 * M) * Z, h = (120 + 2 * M) * Z;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${100 + 2 * M} ${120 + 2 * M}" width="${w}" height="${h}"><style>${css}</style><defs>${defs.innerHTML}</defs><use href="#kp-${t}"/></svg>`;
      const img = new Image();
      jobs.push(new Promise(res => { img.onload = img.onerror = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; if (img.naturalWidth) cv.getContext('2d').drawImage(img, 0, 0, w, h); out[side + t] = cv; res(); }; }));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    // the soft contact shadow under a piece
    SHADOW = document.createElement('canvas'); SHADOW.width = SHADOW.height = 64;
    const x = SHADOW.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(18, 8, 4, .62)'); g.addColorStop(.45, 'rgba(18, 8, 4, .34)'); g.addColorStop(1, 'rgba(18, 8, 4, 0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    BITMAPS = Promise.all(jobs).then(() => out);
    return BITMAPS;
  }

  // the table and the vinyl board, drawn once per canvas size and shared by the eight pictures
  const BG = new Map(), FX = new Map();
  function poly(x, pts) { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); }
  function quadUV(u0, v0, u1, v1) { return [proj(u0, v0), proj(u1, v0), proj(u1, v1), proj(u0, v1)]; }
  function background(cw, ch) {
    const key = cw + 'x' + ch; if (BG.has(key)) return BG.get(key);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d'), R = K.rng(4242);
    x.setTransform(cw / FW, 0, 0, ch / FH, 0, 0);
    // table: warm red-brown wood, lit from the far side, with grain running across the frame
    let g = x.createLinearGradient(0, 0, 0, FH);
    g.addColorStop(0, '#80442A'); g.addColorStop(.35, '#8A4A2B'); g.addColorStop(1, '#5C2E1B');
    x.fillStyle = g; x.fillRect(0, 0, FW, FH);
    for (let i = 0; i < 190; i++) {
      const y0 = R() * (FH + 40) - 20, dark = R() < .62, a = .05 + R() * .11, amp = 2 + R() * 9, ph = R() * 6;
      x.strokeStyle = dark ? `rgba(46, 16, 6, ${a})` : `rgba(255, 196, 150, ${a * .6})`; x.lineWidth = .5 + R() * 2.4;
      x.beginPath(); for (let px = -10; px <= FW + 10; px += 24) { const py = y0 + Math.sin(px / (140 + amp * 20) + ph) * amp + px * (R() - .5) * .01; px === -10 ? x.moveTo(px, py) : x.lineTo(px, py); } x.stroke();
    }
    g = x.createRadialGradient(FW * .52, FH * .18, 20, FW * .52, FH * .18, FW * .62);
    g.addColorStop(0, 'rgba(255, 214, 170, .2)'); g.addColorStop(1, 'rgba(255, 214, 170, 0)');
    x.fillStyle = g; x.fillRect(0, 0, FW, FH);
    // the mat: a little more than half a square beyond the squares on every side, with a soft shadow on the wood
    const mat = quadUV(-.62, -.62, 8.62, 8.62);
    x.save(); x.shadowColor = 'rgba(30, 10, 4, .55)'; x.shadowBlur = 10; x.shadowOffsetY = 3;
    poly(x, mat); x.fillStyle = '#EEECE6'; x.fill(); x.restore();
    g = x.createLinearGradient(0, mat[0][1], 0, mat[3][1]);
    g.addColorStop(0, 'rgba(120, 110, 100, .16)'); g.addColorStop(1, 'rgba(255, 255, 255, .1)');
    poly(x, mat); x.fillStyle = g; x.fill();
    // the mat's printed outer line
    poly(x, quadUV(-.36, -.36, 8.36, 8.36)); x.strokeStyle = 'rgba(40, 32, 32, .55)'; x.lineWidth = 1; x.stroke();
    // the squares: light under all, dark on top, then the thin dark line round them
    poly(x, quadUV(0, 0, 8, 8)); x.fillStyle = '#EDEAE2'; x.fill();
    x.fillStyle = '#3A2B2B';
    for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) {
      const rank = 8 - u, file = 7 - v; // a1 is dark
      if ((file + rank - 1) % 2 === 0) { poly(x, quadUV(u, v, u + 1, v + 1)); x.fill(); }
    }
    poly(x, quadUV(0, 0, 8, 8)); x.strokeStyle = '#2B2020'; x.lineWidth = 1.3; x.stroke();
    // a soft sheen from the ceiling light over the far half of the board
    g = x.createRadialGradient(FW * .5, FH * .3, 10, FW * .5, FH * .3, FW * .4);
    g.addColorStop(0, 'rgba(255, 250, 240, .07)'); g.addColorStop(1, 'rgba(255, 250, 240, 0)');
    x.fillStyle = g; x.fillRect(0, 0, FW, FH);
    // a phone camera's softness
    const s = document.createElement('canvas'); s.width = cw; s.height = ch; const sx = s.getContext('2d');
    sx.filter = `blur(${Math.max(.3, cw / FW * .45).toFixed(2)}px)`; sx.drawImage(c, 0, 0);
    BG.set(key, s); return s;
  }
  // the lens: a slight vignette and a very fine grain, over the pieces
  function lens(cw, ch) {
    const key = cw + 'x' + ch; if (FX.has(key)) return FX.get(key);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
    const g = x.createRadialGradient(cw / 2, ch * .45, Math.min(cw, ch) * .35, cw / 2, ch * .45, Math.hypot(cw, ch) * .62);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)'); g.addColorStop(1, 'rgba(6, 3, 2, .42)');
    x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    const d = x.getImageData(0, 0, cw, ch), R = K.rng(99);
    for (let i = 0; i < d.data.length; i += 4) {
      const n = R() - .5; if (Math.abs(n) < .2) continue;
      const v = n > 0 ? 255 : 0, a = Math.abs(n) * 22;
      const A = d.data[i + 3] / 255, B = a / 255, o = B + A * (1 - B);
      d.data[i] = (v * B + d.data[i] * A * (1 - B)) / o; d.data[i + 1] = (v * B + d.data[i + 1] * A * (1 - B)) / o; d.data[i + 2] = (v * B + d.data[i + 2] * A * (1 - B)) / o; d.data[i + 3] = o * 255;
    }
    x.putImageData(d, 0, 0);
    FX.set(key, c); return c;
  }

  // one camera picture: a canvas that draws a position, and glides one move in 300 ms
  K.HallCam = class {
    constructor(canvas) { this.cv = canvas; this.x = canvas.getContext('2d'); this.map = null; this.anim = null; this.drawn = []; }
    size() {
      const r = this.cv.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (!w || !h) return false;
      if (w !== this.cv.width || h !== this.cv.height) { this.cv.width = w; this.cv.height = h; return true; }
      return false;
    }
    // map: square -> piece id; move: the move just played (glides) or null (snap)
    set(map, move, glide) {
      const prev = this.map; this.map = map;
      cancelAnimationFrame(this.raf); this.anim = null;
      if (glide && prev && move && !K.reduced) {
        const moving = [[move[0], move[1]]]; if (move[3]) moving.push([move[3][0], move[3][1]]);
        this.anim = { t0: performance.now(), moving: moving.map(([a, b]) => ({ id: prev[a], from: uvOf(a), to: uvOf(b) })), gone: prev[move[1]] ? { id: prev[move[1]], at: uvOf(move[1]) } : null };
        const step = now => { const t = Math.min(1, (now - this.anim.t0) / GLIDE); this.draw(t); if (t < 1) this.raf = requestAnimationFrame(step); else this.anim = null; };
        this.raf = requestAnimationFrame(step);
      } else this.draw(1);
    }
    draw(t) {
      if (!this.map || !this.bm || !this.cv.width) return;
      const cw = this.cv.width, ch = this.cv.height, x = this.x, sx = cw / FW, sy = ch / FH;
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
      x.drawImage(background(cw, ch), 0, 0);
      const e = t < 1 ? 1 - Math.pow(1 - t, 3) : 1, list = [];
      const anim = this.anim && t < 1 ? this.anim : null;
      for (const sq in this.map) {
        const id = this.map[sq], m = anim && anim.moving.find(q => q.id === id);
        const uv = m ? [m.from[0] + (m.to[0] - m.from[0]) * e, m.from[1] + (m.to[1] - m.from[1]) * e] : uvOf(sq);
        list.push({ id, sq, uv, a: 1 });
      }
      if (anim && anim.gone) list.push({ id: anim.gone.id, sq: null, uv: anim.gone.at, a: 1 - e });
      list.sort((p, q) => p.uv[1] - q.uv[1] || (p.a - q.a)); // far pieces first
      x.setTransform(sx, 0, 0, sy, 0, 0);
      this.drawn = [];
      for (const p of list) {
        const [u, v] = p.uv, t1 = p.id[1], foot = proj(u, v + .28);
        const l = proj(u - .5, v), r = proj(u + .5, v), n0 = proj(u, v - .5), n1 = proj(u, v + .5);
        const sqW = Math.hypot(r[0] - l[0], r[1] - l[1]), depth = n1[1] - n0[1];
        const H = TALL[t1] * sqW, k = H / (FOOT - TOP[t1]);
        x.globalAlpha = p.a;
        // contact shadow, a little behind the foot's front edge
        const rx = 34 * k * BULK * 1.25, ry = Math.max(depth * .32, rx * .2);
        x.drawImage(SHADOW, foot[0] - rx, foot[1] - depth * .14 - ry, rx * 2, ry * 2);
        const bm = this.bm[p.id[0] + t1];
        const kx = k * BULK; // tournament Staunton pieces are fuller than the sprite: widened, never taller
        x.drawImage(bm, foot[0] - (50 + M) * kx, foot[1] - (FOOT + M) * k, (100 + 2 * M) * kx, (120 + 2 * M) * k);
        if (p.sq) this.drawn.push({ id: p.id, sq: p.sq, x: foot[0] / FW, y: foot[1] / FH, h: H / FH, w: sqW / FW });
      }
      x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(lens(cw, ch), 0, 0);
    }
  };

  // =================================================================== the section
  K.HallBoard = class {
    constructor(sec) {
      this.sec = sec;
      const $ = s => sec.querySelector(s);
      this.el = { done: $('.hv-done'), clock: $('.hv-clock'), chips: $('.hv-chips'), wall: $('.hv-wall'), prows: $('.hv-prows'), srows: $('.hv-srows') };
      this.games = K.LINES.map((line, i) => {
        const [w, b] = K.pairOf(i + 1), g = { i, n: i + 1, line, w, b, p: i >= 4 ? START[i - 4] : line.length, res: null, d: null, held: false, at: 0 };
        if (K.reduced) g.p = line.length;
        if (i <= 2 || (K.reduced && i === 3)) this.finish(g);
        return g;
      });
      this.order = 0; // finishing order, for the latest results
      this.games.slice(0, 4).forEach(g => { if (g.res) g.at = ++this.order; });
      this.sel = null; this.k = 0; this.left = CLOCK0; this.vt = 0;
      this.buildWall(); this.buildPairings(); this.srow = new Map();
      this.el.wall.addEventListener('click', e => { const c = e.target.closest('.hv-card'); if (c) this.select(+c.dataset.n); });
      this.el.prows.addEventListener('click', e => { const b = e.target.closest('button.hv-pn'); if (b) this.select(+b.dataset.n, true); });
      // the cameras: sized by a ResizeObserver, drawn once the twelve piece bitmaps exist
      const ro = new ResizeObserver(() => this.layout()); this.cards.forEach(c => ro.observe(c.camEl));
      bitmaps().then(bm => { this.cards.forEach(c => { c.cam.bm = bm; }); this.layout(true); });
      new IntersectionObserver(e => { this.vis = e[e.length - 1].isIntersecting; this.loop(); }).observe(sec);
      document.addEventListener('visibilitychange', () => this.loop());
    }
    finish(g) { g.res = K.HALL_RESULTS[g.i]; g.d = K.elo(g.w.rating, g.b.rating, scoreOf(g.res)); }
    S() { return K.STR[K.lang || 'en']; }
    san(g) { const i = g.p - 1; if (i < 0) return ''; return (Math.floor(i / 2) + 1) + (i % 2 ? '… ' : '. ') + g.line[i][2]; }
    name(p) { return K.pname(p, K.lang || 'en'); }
    done() { return this.games.filter(g => g.res).length; }
    rating(p) { const g = this.games[Math.ceil(p.id / 2) - 1]; return g.res ? p.rating + g.d[p.id % 2 ? 0 : 1] : p.rating; }
    points(p) { const g = this.games[Math.ceil(p.id / 2) - 1]; let x = K.r1(p); if (g.res) { const s = scoreOf(g.res); x += p.id % 2 ? s : 1 - s; } return x; }

    // ---------- the wall: eight cards, camera beside digital board
    buildWall() {
      this.cards = this.games.slice(4).map(g => {
        const el = document.createElement('button'); el.type = 'button'; el.className = 'hv-card'; el.dataset.n = g.n; el.setAttribute('aria-pressed', 'false');
        el.innerHTML = `<span class="hv-heads"><span class="hv-tag"><i class="hv-dot" aria-hidden="true"></i><span class="hv-tw"></span></span><span class="hv-tag hv-tdg"></span></span>` +
          `<span class="hv-media"><span class="hv-cam"><canvas aria-hidden="true"></canvas><i class="hv-wmk" aria-hidden="true"></i></span>` +
          `<span class="hv-dig"><svg viewBox="0 0 8 8" aria-hidden="true"></svg></span></span>` +
          `<span class="hv-foot"><span class="hv-num"><span class="sr hv-nl"></span><span aria-hidden="true" dir="ltr">${g.n}</span></span>` +
          `<span class="hv-pls"><span class="hv-pl w"><i class="hv-disc w" aria-hidden="true"></i><span class="hv-avs"></span><span class="hv-nm"></span><span class="hv-rt" dir="ltr"></span></span>` +
          `<span class="hv-pl b"><i class="hv-disc b" aria-hidden="true"></i><span class="hv-avs"></span><span class="hv-nm"></span><span class="hv-rt" dir="ltr"></span></span></span>` +
          `<span class="hv-mv mono" dir="ltr"></span></span>`;
        const svg = el.querySelector('svg');
        this.el.wall.append(el);
        const c = { g, el, camEl: el.querySelector('.hv-cam'), cam: new K.HallCam(el.querySelector('canvas')), dia: new K.Diagram(svg), svg, mv: el.querySelector('.hv-mv') };
        el.querySelectorAll('.hv-avs').forEach((s, k) => s.replaceWith(K.ui.avatar(k ? g.b : g.w, 20)));
        return c;
      });
    }
    // ---------- pairings: twelve rows in Keelo's order
    buildPairings() {
      this.prow = this.games.map(g => {
        const li = document.createElement('li'); li.className = 'hv-pr'; li.dataset.n = g.n;
        const num = g.n >= 5 ? `<button type="button" class="hv-pn mono" data-n="${g.n}" aria-pressed="false" dir="ltr">${g.n}</button>` : `<span class="hv-pn mono" dir="ltr">${g.n}</span>`;
        li.innerHTML = '<div class="hv-pri">' + num +
          `<span class="hv-sd w"><span class="hv-pill w"></span><i class="hv-disc w" aria-hidden="true"></i></span><span class="hv-avs w"></span><span class="hv-who w"><span class="hv-nm w"></span><span class="hv-rt w" dir="ltr"><span class="hv-rn"></span><span class="hv-dl"></span></span></span>` +
          `<span class="hv-mid"><span class="hv-play"><b class="hv-vs"></b><span class="hv-lm"><i class="hv-dot" aria-hidden="true"></i><span class="hv-mv mono" dir="ltr"></span></span></span><span class="hv-res" dir="ltr"></span></span>` +
          `<span class="hv-who b"><span class="hv-rt b" dir="ltr"><span class="hv-rn"></span><span class="hv-dl"></span></span><span class="hv-nm b"></span></span><span class="hv-avs b"></span><span class="hv-sd b"><span class="hv-pill b"></span><i class="hv-disc b" aria-hidden="true"></i></span></div>`;
        const aw = K.ui.avatar(g.w, 20), ab = K.ui.avatar(g.b, 20); aw.classList.add('hv-aw'); ab.classList.add('hv-ab');
        li.querySelector('.hv-avs.w').replaceWith(aw); li.querySelector('.hv-avs.b').replaceWith(ab);
        this.el.prows.append(li); return li;
      });
    }

    // ---------- every text of the section, in the page language
    render(lang) {
      const S = K.STR[lang];
      this.sec.querySelectorAll('[data-hv]').forEach(el => { el.textContent = S[el.dataset.hv]; });
      this.cards.forEach(c => {
        const g = c.g;
        c.el.querySelector('.hv-tw').textContent = S.cam_word; c.el.querySelector('.hv-tdg').textContent = S.dig_word;
        c.el.querySelector('.hv-nl').textContent = S.board_n.replace('{n}', g.n);
        c.el.setAttribute('aria-label', `${S.board_n.replace('{n}', g.n)}: ${K.pname(g.w, lang)}, ${K.pname(g.b, lang)}`);
        c.el.querySelectorAll('.hv-pl').forEach((pl, k) => { const p = k ? g.b : g.w; pl.querySelector('.hv-nm').textContent = K.pname(p, lang); pl.querySelector('.hv-rt').textContent = p.rating; K.ui.paintAvatar(pl.querySelector('.av'), p); });
      });
      this.prow.forEach((li, i) => {
        const g = this.games[i];
        const b = li.querySelector('button.hv-pn'); if (b) b.setAttribute('aria-label', S.board_n.replace('{n}', g.n));
        li.querySelector('.hv-pill.w').textContent = S.white_word; li.querySelector('.hv-pill.b').textContent = S.black_word;
        li.querySelector('.hv-disc.w').setAttribute('title', S.white_word); li.querySelector('.hv-disc.b').setAttribute('title', S.black_word);
        li.querySelector('.hv-nm.w').textContent = K.pname(g.w, lang); li.querySelector('.hv-nm.b').textContent = K.pname(g.b, lang);
        li.querySelector('.hv-vs').textContent = S.vs;
        li.querySelectorAll('.av').forEach((a, k) => K.ui.paintAvatar(a, k ? g.b : g.w));
      });
      this.games.forEach(g => this.paint(g, false));
      this.paintBar(); this.paintChips(false); this.paintStandings(false); this.paintClock();
    }
    paintBar() {
      const S = this.S(), t = S.hall_done, a = this.done();
      const parts = t.split(/(\{a\}|\{b\})/).map(s => (s === '{a}' ? `<b class="hv-n" dir="ltr">${a}</b>` : s === '{b}' ? `<b class="hv-n" dir="ltr">12</b>` : esc(s)));
      this.el.done.innerHTML = '<span>' + parts.join('') + '</span>';
    }
    paintClock() { const s = Math.max(0, this.left), t = pad(Math.floor(s / 60)) + ':' + pad(s % 60); if (this.el.clock.textContent !== t) this.el.clock.textContent = t; }

    // one board: its card (camera, digital board, last move) and its pairing row
    paint(g, glide) {
      const map = K.positionAt(g.line, g.p), last = g.p ? g.line[g.p - 1] : null, a = this.san(g);
      const c = this.cards[g.i - 4];
      if (c) {
        const was = c.map; c.map = map;
        c.dia.set(map, last); c.svg.dataset.ply = g.p;
        if (glide && last && !K.reduced) this.glideDiagram(c, was, last);
        c.cam.set(map, last, glide);
        c.el.dataset.ply = g.p;
        if (c.mv.textContent !== a) c.mv.textContent = a;
      }
      const li = this.prow[g.i]; if (!li) return;
      li.classList.toggle('fin', !!g.res); li.dataset.ply = g.p;
      const mv = li.querySelector('.hv-play .hv-mv'); if (mv.textContent !== a) mv.textContent = a;
      li.querySelector('.hv-res').textContent = g.res || '';
      [['w', g.w, 0], ['b', g.b, 1]].forEach(([s, p, k]) => {
        const rn = li.querySelector(`.hv-rt.${s} .hv-rn`), dl = li.querySelector(`.hv-rt.${s} .hv-dl`);
        const r = g.res ? p.rating + g.d[k] : p.rating;
        if (!rn._rolling && rn.textContent !== String(r)) rn.textContent = r;
        dl.textContent = g.res ? delta(g.d[k]) : ''; dl.className = 'hv-dl' + (g.res ? (g.d[k] > 0 ? ' up' : g.d[k] < 0 ? ' down' : '') : '');
      });
    }
    // the digital board's move: the piece glides from its square in 300 ms; a captured piece fades out
    glideDiagram(c, was, last) {
      const pg = c.svg.querySelector('.pcs'), [ff, fr] = K.sq(last[0]), [tf, tr] = K.sq(last[1]);
      const at = (f, r) => [...pg.children].find(u => Math.abs(+u.getAttribute('x') - (f + .06)) < .01 && Math.abs(+u.getAttribute('y') - (7 - r - .06)) < .01);
      const mover = at(tf, tr); if (!mover) return;
      const cap = was && was[last[1]];
      if (cap) {
        const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        ghost.setAttribute('href', '#kp-' + cap[1]); ghost.setAttribute('class', cap[0] === 'w' ? 'pw' : 'pb');
        ['x', 'y', 'width', 'height'].forEach(k => ghost.setAttribute(k, mover.getAttribute(k)));
        pg.insertBefore(ghost, mover); ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GLIDE, easing: 'ease-out', fill: 'forwards' }).onfinish = () => ghost.remove();
      }
      mover.animate([{ transform: `translate(${ff - tf}px, ${tr - fr}px)` }, { transform: 'translate(0px, 0px)' }], { duration: GLIDE, easing: 'cubic-bezier(.33, 0, .2, 1)' });
      if (last[3]) {
        const [a, b] = [K.sq(last[3][0]), K.sq(last[3][1])], rook = at(b[0], b[1]);
        if (rook) rook.animate([{ transform: `translate(${a[0] - b[0]}px, ${b[1] - a[1]}px)` }, { transform: 'translate(0px, 0px)' }], { duration: GLIDE, easing: 'cubic-bezier(.33, 0, .2, 1)' });
      }
    }

    // ---------- latest results: finished games, newest first
    paintChips(slide) {
      const S = this.S(), lang = K.lang || 'en', box = this.el.chips;
      const fin = this.games.filter(g => g.res).sort((a, b) => b.at - a.at);
      box.innerHTML = fin.map(g => `<li class="hv-chip" data-n="${g.n}"><span class="hv-cn mono" dir="ltr"><span class="sr">${esc(S.board_n.replace('{n}', g.n))}</span><span aria-hidden="true">${g.n}</span></span>` +
        `<span class="hv-cw">${esc(K.pname(g.w, lang))}</span><b class="hv-cr" dir="ltr">${g.res}</b><span class="hv-cb">${esc(K.pname(g.b, lang))}</span></li>`).join('');
      if (slide && box.firstChild && !K.reduced) {
        const f = box.firstChild, w = f.offsetWidth;
        f.animate([{ marginInlineEnd: -w + 'px', opacity: 0, transform: 'translateY(-6px)' }, { marginInlineEnd: getComputedStyle(f).marginInlineEnd, opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      }
    }

    // ---------- standings: the twelve leaders, by points then rating; rows glide to new places (400 ms)
    leaders() { return K.PLAYERS.slice().sort((a, b) => this.points(b) - this.points(a) || this.rating(b) - this.rating(a) || a.id - b.id).slice(0, 12); }
    paintStandings(glide) {
      const S = this.S(), lang = K.lang || 'en', box = this.el.srows, top = this.leaders();
      const first = new Map(); if (glide) this.srow.forEach((li, id) => first.set(id, li.getBoundingClientRect()));
      const keep = new Set(top.map(p => p.id));
      this.srow.forEach((li, id) => { if (!keep.has(id)) { li.remove(); this.srow.delete(id); } });
      top.forEach((p, i) => {
        let li = this.srow.get(p.id);
        if (!li) {
          li = document.createElement('li'); li.className = 'hv-sr'; li.dataset.p = p.id;
          li.innerHTML = `<span class="hv-pl0"></span><span class="hv-avs"></span><span class="hv-who"><span class="hv-nm"></span><span class="hv-rt" dir="ltr"></span></span><span class="hv-pt"><b dir="ltr"></b><span class="hv-pu"></span></span>`;
          li.querySelector('.hv-avs').replaceWith(K.ui.avatar(p, 20)); this.srow.set(p.id, li);
          if (glide && !K.reduced) li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 200, fill: 'backwards' });
        }
        const place = i + 1, pl = li.querySelector('.hv-pl0');
        if (pl.dataset.v !== String(place)) { pl.dataset.v = place; pl.className = 'hv-pl0' + (place <= 3 ? ' medal m' + place : ''); pl.innerHTML = place <= 3 ? medal(place) : `<span dir="ltr">${place}</span>`; }
        li.querySelector('.hv-nm').textContent = K.pname(p, lang);
        li.querySelector('.hv-rt').textContent = this.rating(p);
        li.querySelector('.hv-pt b').textContent = K.pts(this.points(p)); li.querySelector('.hv-pu').textContent = S.bo_pts;
        K.ui.paintAvatar(li.querySelector('.av'), p);
        if (box.children[i] !== li) box.insertBefore(li, box.children[i] || null);
      });
      if (glide && !K.reduced) this.srow.forEach((li, id) => {
        const a = first.get(id); if (!a) return; const b = li.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) > .5 || Math.abs(dy) > .5) li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.65, 0, .35, 1)' });
      });
    }

    // ---------- selection: a card and its pairing row
    select(n, fromRow) {
      n = n && n >= 5 && n <= 12 ? n : null;
      this.sel = this.sel === n ? null : n;
      this.cards.forEach(c => c.el.setAttribute('aria-pressed', String(c.g.n === this.sel)));
      this.prow.forEach((li, i) => { li.classList.toggle('on', i + 1 === this.sel); const b = li.querySelector('button.hv-pn'); if (b) b.setAttribute('aria-pressed', String(i + 1 === this.sel)); });
      if (!this.sel) return this.sel;
      // the row into view inside its own box (only when that box scrolls)
      const li = this.prow[this.sel - 1], box = this.el.prows;
      if (box.scrollHeight > box.clientHeight + 1) { const r = li.getBoundingClientRect(), B = box.getBoundingClientRect(); if (r.top < B.top || r.bottom > B.bottom) box.scrollTop += r.top - B.top - (B.height - r.height) / 2; }
      // on a phone, from the pairings: the card into view inside the wall's row (never the page)
      const wall = this.el.wall;
      if (fromRow && wall.scrollWidth > wall.clientWidth + 1) {
        const r = this.cards[this.sel - 5].el.getBoundingClientRect(), W = wall.getBoundingClientRect();
        wall.scrollTo({ left: wall.scrollLeft + (r.left - W.left) - (W.width - r.width) / 2, behavior: K.reduced ? 'auto' : 'smooth' });
      }
      return this.sel;
    }
    selected() { return this.sel; }

    // ---------- what moves
    tick(glide) {
      const i = 4 + this.k % 8; this.k++;
      const g = this.games[i];
      if (g.p < g.line.length) g.p++;
      else if (!g.held) { g.held = true; return; }
      else { g.held = false; g.p = 4; glide = false; }
      this.paint(g, glide);
    }
    fastForward(n) { for (let j = 0; j < n; j++) this.tick(false); }
    finish4() {
      const g = this.games[3]; if (g.res) return;
      this.finish(g); g.at = ++this.order;
      this.paint(g, false);
      const li = this.prow[3];
      if (!K.reduced) {
        [['w', g.w, 0], ['b', g.b, 1]].forEach(([s, p, k]) => K.ui.roll(li.querySelector(`.hv-rt.${s} .hv-rn`), p.rating, p.rating + g.d[k], 700));
        li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
      }
      this.paintBar(); this.paintChips(true); this.paintStandings(true);
    }
    loop() {
      clearTimeout(this.mvT); clearInterval(this.ckT);
      if (K.reduced || !this.vis || document.hidden) return;
      const mv = () => { this.tick(true); this.mvT = setTimeout(mv, MOVE); };
      this.mvT = setTimeout(mv, 900);
      this.ckT = setInterval(() => { if (this.left > 0) this.left--; this.paintClock(); if (++this.vt === B4) this.finish4(); }, 1000);
    }
    layout(force) {
      this.cards.forEach(c => { const changed = c.cam.size(); if ((changed || force) && c.map) c.cam.draw(1); });
    }

    // ---------- for the tests
    state() { return this.games.map(g => ({ n: g.n, ply: g.p, res: g.res, d: g.d || null })); }
    clock() { return this.left; }
    cams() { return this.cards.map(c => c.cam.drawn.slice()); }
  };

  // a drawn medal: ribbon, disc, place number
  function medal(n) {
    const c = [['#F4D774', '#B8872A', '#6B4A0E'], ['#E9ECEF', '#9AA3AB', '#3C444B'], ['#E9A66B', '#A0592A', '#4F2710']][n - 1];
    return `<span class="sr">${n}</span><svg viewBox="0 0 24 26" aria-hidden="true"><path d="M6 1h5l3 8H9z" fill="#1F6B43"/><path d="M18 1h-5l-3 8h5z" fill="#2E8F59"/>` +
      `<circle cx="12" cy="16" r="8.4" fill="${c[1]}"/><circle cx="12" cy="16" r="7" fill="${c[0]}"/><text x="12" y="19.6" text-anchor="middle" font-size="11" font-weight="700" font-family="Heebo, system-ui, sans-serif" fill="${c[2]}">${n}</text></svg>`;
  }
})();

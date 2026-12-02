/* The board in CSS 3D (tilted 26.5° on x, 4° of yaw), a thick slab with a front face, a side face and a bevel, laid
   out at twice its size and scaled down inside the transform so the tilted layer is rasterised sharp. Pieces stand on it as 2D sprites; their positions come from
   projected anchor squares inside the tilted board, so pieces, trace, brackets and the mate overlay stay locked to
   the squares at any size. */
(function () {
  const K = (window.K = window.K || {});
  const NS = 'http://www.w3.org/2000/svg';
  let SURF = null, used = 0;
  function surface() { if (!SURF) { SURF = document.createElement('canvas'); K.drawWood(SURF); } return SURF; }
  const f2 = n => n.toFixed(1);

  // four corner brackets around a quad (same command structure for any quad, so CSS can transition `d`)
  function brackets(E, len) {
    let d = '';
    for (let i = 0; i < 4; i++) {
      const p = E[i], a = E[(i + 1) % 4], b = E[(i + 3) % 4];
      const u = q => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, k = Math.min(len, l * .42); return [p[0] + dx / l * k, p[1] + dy / l * k]; };
      const A = u(a), B = u(b);
      d += `M${f2(A[0])} ${f2(A[1])}L${f2(p[0])} ${f2(p[1])}L${f2(B[0])} ${f2(B[1])}`;
    }
    return d;
  }
  // convex hull (monotone chain) of a few points
  function hull(P) {
    const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  const grow = (P, s) => { const cx = P.reduce((a, p) => a + p[0], 0) / 4, cy = P.reduce((a, p) => a + p[1], 0) / 4; return P.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]); };

  K.Board3D = class {
    constructor(scene, boardEl, opts = {}) {
      this.scene = scene; this.el = boardEl; this.opts = opts;
      this.layer = scene.querySelector('.pieces'); this.hud = scene.querySelector('.hud');
      this.liveTag = scene.querySelector('.live-tag'); this.moveTag = scene.querySelector('.move-tag'); this.mateChip = scene.querySelector('.mchip.c1');
      const { F, T } = K.WOOD, fr = F / T * 100, sq = (100 - 2 * fr) / 8;
      this.fr = fr; this.sqp = sq;
      // the surface: the first board takes the drawn canvas itself, later boards copy it
      const src = surface(); let cv;
      if (!used++) cv = src; else { cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); }
      cv.className = 'wood'; boardEl.append(cv);
      ['edge', 'edge-l', 'edge-r'].forEach(c => { const e = document.createElement('div'); e.className = c; boardEl.append(e); });
      const light = document.createElement('div'); light.className = 'boardlight'; boardEl.append(light);
      // the camera's scan band (crosses the surface once at the mate)
      const scan = document.createElement('div'); scan.className = 'scan'; boardEl.append(scan);
      const co = document.createElement('div'); co.className = 'coords'; co.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 8; i++) {
        const a = document.createElement('span'); a.textContent = K.FILES[i]; a.className = 'cf'; a.style.left = (fr + sq * (i + .5)) + '%'; co.append(a);
        const b = document.createElement('span'); b.textContent = String(i + 1); b.className = 'cr'; b.style.top = (fr + sq * (7 - i + .5)) + '%'; co.append(b);
      }
      boardEl.append(co);
      // the trace layer, on the surface
      const tr = document.createElementNS(NS, 'svg'); tr.setAttribute('class', 'trace'); tr.setAttribute('viewBox', '0 0 8 8');
      tr.style.left = tr.style.top = fr + '%'; tr.style.width = tr.style.height = (100 - 2 * fr) + '%';
      tr.innerHTML = '<defs><pattern id="hx-' + boardEl.id + '" width=".16" height=".16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".055" height=".16" fill="#C6F135"/></pattern><radialGradient id="mg-' + boardEl.id + '"><stop offset="0" stop-color="#FF6B4A" stop-opacity=".95"/><stop offset=".55" stop-color="#FF6B4A" stop-opacity=".55"/><stop offset="1" stop-color="#FF6B4A" stop-opacity="0"/></radialGradient></defs><g class="tr-move"></g><g class="tr-mate"></g>';
      boardEl.append(tr); this.trace = tr; this.trMove = tr.querySelector('.tr-move'); this.trMate = tr.querySelector('.tr-mate');
      // anchors: one per square (for pieces), a 9 x 9 lattice of square corners, the board's outer corners
      this.anchors = {};
      const an = document.createElement('div'); an.className = 'anchors';
      for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
        const d = document.createElement('i'); d.style.left = (fr + sq * f) + '%'; d.style.top = (fr + sq * (7 - r)) + '%'; d.style.width = d.style.height = sq + '%';
        an.append(d); this.anchors[K.FILES[f] + (r + 1)] = d;
      }
      this.lat = [];
      for (let f = 0; f <= 8; f++) { this.lat[f] = []; for (let r = 0; r <= 8; r++) { const d = document.createElement('b'); d.style.left = (fr + sq * f) + '%'; d.style.top = (fr + sq * (8 - r)) + '%'; an.append(d); this.lat[f][r] = d; } }
      this.corners = ['0% 0%', '100% 0%', '100% 100%', '0% 100%'].map(p => { const d = document.createElement('b'); const [x, y] = p.split(' '); d.style.left = x; d.style.top = y; an.append(d); return d; });
      boardEl.append(an);
      // pieces
      this.pcs = {};
      Object.values(K.initial()).forEach(id => {
        const el = document.createElement('div'); el.className = 'pc ' + (id[0] === 'w' ? 'pw' : 'pb');
        el.dataset.piece = id.slice(0, 2);
        el.innerHTML = `<svg class="rf" viewBox="0 0 100 120" aria-hidden="true"><use href="#kp-${id[1]}"/></svg><i class="sh"></i><i class="ao"></i><svg viewBox="0 0 100 120"><use href="#kp-${id[1]}"/></svg>`;
        this.layer.append(el); this.pcs[id] = el;
      });
      this.map = null; this.last = null; this.mate = null; this.check = null;
    }

    layout() {
      const S = this.scene.getBoundingClientRect(); this.S = S;
      const g = {}; let w0 = 0;
      for (const k in this.anchors) { const r = this.anchors[k].getBoundingClientRect(); g[k] = { x: r.left + r.width / 2 - S.left, y: r.top + r.height / 2 - S.top, w: r.width, h: r.height }; w0 = Math.max(w0, r.width); }
      if (!w0) return;
      this.g = g; this.w0 = w0;
      // piece size follows depth: the far rank is drawn at 87 % of the near rank (the projection alone gives ~95 %)
      const avg = r => { let a = 0; for (const f of K.FILES) a += g[f + r].w; return a / 8; };
      this.nat = avg(8) / avg(1);
      this.layer.style.setProperty('--w0', w0 + 'px');
      const pt = c => { const r = c.getBoundingClientRect(); return [r.left - S.left, r.top - S.top]; };
      this.cornersXY = this.corners.map(pt);
      this.latXY = this.lat.map(col => col.map(pt));
      const B = this.el.getBoundingClientRect(); this.box = { x: B.left - S.left, y: B.top - S.top, w: B.width, h: B.height };
      if (this.map) this.place(false);
      this.drawHud();
    }
    // a square's four projected corners, clockwise from top-left
    quad(sq) { const [f, r] = K.sq(sq), L = this.latXY; return [L[f][r + 1], L[f + 1][r + 1], L[f + 1][r], L[f][r]]; }

    lightCenter() { const b = this.box; return [b.x + b.w * .5, b.y + b.h * .46, Math.max(b.w, b.h) * .9]; }

    target(sq) {
      const a = this.g[sq], far = (+sq[1] - 1) / 7, e = 1 - (1 - Math.min(1, .87 / (this.nat || 1))) * far;
      const k = a.w / this.w0 * e, W = this.w0 * k, H = W * 1.2;
      return { x: a.x - W / 2, y: a.y + a.h * .2 - H * (113 / 120), k, rank: +sq[1] };
    }

    // map: square -> piece id; last: the move; animate: one step; check: the checked king's square or null
    set(map, last, animate, check) {
      const prev = this.map; this.map = map; this.last = last; this.check = check || null;
      this.place(animate, prev);
      this.drawTrace(last, animate);
      if (this.moveTag) this.moveTag.textContent = last ? (last[0] + ' → ' + last[1]) : '';
    }

    place(animate, prev) {
      if (!this.g) return;
      const where = {}; for (const s in this.map) where[this.map[s]] = s;
      const was = {}; if (prev) for (const s in prev) was[prev[s]] = s;
      if (!animate) this.layer.classList.add('snap');
      for (const id in this.pcs) {
        const el = this.pcs[id], sq = where[id];
        if (!sq) { el.classList.add('gone'); el.dataset.gone = '1'; continue; }
        const t = this.target(sq);
        const moved = animate && prev && was[id] && was[id] !== sq;
        el.classList.remove('gone'); el.dataset.gone = '0';
        el.dataset.sq = sq;
        el.style.transform = `translate3d(${t.x.toFixed(2)}px,${t.y.toFixed(2)}px,0) scale(${t.k.toFixed(4)})`;
        if (moved) {
          el.style.zIndex = 300; el.classList.remove('lift'); void el.offsetWidth; el.classList.add('lift');
          clearTimeout(el._z); el._z = setTimeout(() => { el.style.zIndex = 100 - t.rank * 10; el.classList.remove('lift'); el._z = 0; }, 700);
        } else if (!el._z || !animate) { clearTimeout(el._z); el._z = 0; el.style.zIndex = 100 - t.rank * 10; el.classList.remove('lift'); }
      }
      if (!animate) { void this.layer.offsetWidth; this.layer.classList.remove('snap'); }
    }

    drawTrace(last, animate) {
      const tr = this.trMove; tr.innerHTML = '';
      const c = s => { const [f, r] = K.sq(s); return [f + .5, 7 - r + .5]; };
      let h = '';
      if (this.check) { const [f, r] = K.sq(this.check); h += `<rect class="chk" x="${f + .06}" y="${7 - r + .06}" width=".88" height=".88" rx=".06"/>`; }
      if (last) {
        const sqr = (s, cls) => { const [f, r] = K.sq(s); return `<rect class="${cls}" x="${f}" y="${7 - r}" width="1" height="1"/>`; };
        const seg = (a, b, main) => {
          const [x1, y1] = c(a), [xb, yb] = c(b), dl = Math.hypot(xb - x1, yb - y1), cut = Math.min(.44, dl - .2) / dl;
          const x2 = +(xb - (xb - x1) * cut).toFixed(3), y2 = +(yb - (yb - y1) * cut).toFixed(3), len = Math.hypot(x2 - x1, y2 - y1);
          const [tf, trk] = K.sq(b), x0 = tf, y0 = 7 - trk, L = .2, P = .06;
          const ticks = `M${x0 + P} ${y0 + P + L}V${y0 + P}H${x0 + P + L}M${x0 + 1 - P - L} ${y0 + P}H${x0 + 1 - P}V${y0 + P + L}M${x0 + 1 - P} ${y0 + 1 - P - L}V${y0 + 1 - P}H${x0 + 1 - P - L}M${x0 + P + L} ${y0 + 1 - P}H${x0 + P}V${y0 + 1 - P - L}`;
          return `<g class="mv${main ? '' : ' sec'}${animate ? ' draw' : ''}">${sqr(a, 'fr')}${sqr(b, 'to')}<path class="under" d="M${x1} ${y1}L${x2} ${y2}"/><path class="line" d="M${x1} ${y1}L${x2} ${y2}" style="--len:${len.toFixed(3)}"/><circle class="from" cx="${x1}" cy="${y1}" r=".1"/><path class="ticks" d="${ticks}"/></g>`;
        };
        h += seg(last[0], last[1], true);
        if (last[3]) h += seg(last[3][0], last[3][1], false);
      }
      tr.innerHTML = h;
    }

    // the mate overlay: info { king, lines: [[from, to], ...], flights: [...] } or null. Shown by the scene's m1..m7 classes.
    setMate(info) {
      if (info === this.mate) return; this.mate = info;
      const t = this.trMate; t.innerHTML = '';
      if (info) {
        const c = s => { const [f, r] = K.sq(s); return [f + .5, 7 - r + .5]; };
        const [kf, kr] = K.sq(info.king);
        let h = `<rect class="m-glow" x="${kf - .55}" y="${7 - kr - .55}" width="2.1" height="2.1" fill="url(#mg-${this.el.id})"/><rect class="m-king" x="${kf + .04}" y="${7 - kr + .04}" width=".92" height=".92" rx=".05"/>`;
        info.lines.forEach(([a, b], i) => {
          const [x1, y1] = c(a), [x2, y2] = c(b), len = Math.hypot(x2 - x1, y2 - y1);
          h += `<path class="m-line m-line${i}" d="M${x1} ${y1}L${x2} ${y2}" style="--len:${len.toFixed(3)}"/><circle class="m-dot m-dot${i}" cx="${x1}" cy="${y1}" r=".07"/>`;
        });
        info.flights.forEach((s, i) => {
          const [f, r] = K.sq(s), x = f + .25, y = 7 - r + .25, k = .1;
          h += `<rect class="m-hx m-hx${i}" x="${f + .02}" y="${7 - r + .02}" width=".96" height=".96" fill="url(#hx-${this.el.id})"/><rect class="m-ht" x="${f}" y="${7 - r}" width="1" height="1"/>` +
            `<circle class="m-xb" cx="${x}" cy="${y}" r=".15"/><path class="m-x m-x${i}" d="M${x - k} ${y - k}L${x + k} ${y + k}M${x + k} ${y - k}L${x - k} ${y + k}"/>`;
        });
        t.innerHTML = h;
      }
      this.drawHud();
    }

    drawHud() {
      const h = this.hud; if (!h || !this.cornersXY) return;
      const S = this.S; h.setAttribute('viewBox', `0 0 ${S.width} ${S.height}`);
      const E = grow(this.cornersXY, 1.045);
      const len = Math.max(16, Math.min(34, this.box.w * .06));
      const wide = brackets(E, len);
      let tight = wide, kingC = null, Et = E;
      if (this.mate) { const q = this.quad(this.mate.king); Et = grow(q, 1.32); tight = brackets(Et, len * .42); kingC = [q.reduce((a, p) => a + p[0], 0) / 4, q.reduce((a, p) => a + p[1], 0) / 4]; }
      const lens = this.opts.lens && this.opts.lens();
      const fr = P => P.map(p => `M${f2(lens[0])} ${f2(lens[1])}L${f2(p[0])} ${f2(p[1])}`).join('');
      if (!this.hudEls) {
        h.innerHTML = '<path class="cone"/><path class="frustum"/><path class="view"/><path class="pulse" pathLength="100"/><path class="brk"/>';
        this.hudEls = { cone: h.querySelector('.cone'), fr: h.querySelector('.frustum'), view: h.querySelector('.view'), pulse: h.querySelector('.pulse'), brk: h.querySelector('.brk') };
      }
      const H = this.hudEls;
      this.brkWide = wide; this.brkTight = tight;
      H.brk.style.d = `path("${this.tightOn ? tight : wide}")`;
      if (lens) {
        // the view lines from the lens to the board's four corners, and the faint cone they span (a convex hull)
        this.frWide = fr(E); this.frTight = this.frWide; H.fr.setAttribute('d', this.frWide); H.fr.style.display = H.cone.style.display = '';
        H.cone.setAttribute('d', hull([lens, ...E]).map((p, i) => (i ? 'L' : 'M') + f2(p[0]) + ' ' + f2(p[1])).join('') + 'Z');
      } else H.fr.style.display = H.cone.style.display = 'none';
      if (lens && kingC) { const d = `M${f2(kingC[0])} ${f2(kingC[1] - this.w0 * .9)}L${f2(lens[0])} ${f2(lens[1])}`; H.view.setAttribute('d', d); H.pulse.setAttribute('d', d); H.view.style.display = H.pulse.style.display = ''; }
      else { H.view.style.display = H.pulse.style.display = 'none'; }
      const rtl = document.documentElement.dir === 'rtl', tl = rtl ? E[1] : E[0], br = rtl ? E[3] : E[2];
      if (this.liveTag) { this.liveTag.style.left = tl[0] + 'px'; this.liveTag.style.top = (tl[1] - 10) + 'px'; this.liveTag.classList.toggle('rt', rtl); }
      if (this.moveTag) { this.moveTag.style.left = br[0] + 'px'; this.moveTag.style.top = (br[1] + 10) + 'px'; this.moveTag.classList.toggle('rt', rtl); }
      if (this.mateChip && kingC) { this.mateChip.style.left = (Et[1][0] + 8) + 'px'; this.mateChip.style.top = (kingC[1] - this.w0 * 1.3) + 'px'; }
      this.kingXY = kingC;
      this.E = E;
    }
    // brackets: false = around the board, true = tight on the mated king
    tighten(on) {
      if (on === this.tightOn) return; this.tightOn = on;
      if (!this.hudEls) return;
      this.hudEls.brk.style.d = `path("${on ? this.brkTight : this.brkWide}")`;
    }
  };

  // flat diagram renderer (card, pinned stage, hall minis)
  K.Diagram = class {
    constructor(svg, opts = {}) {
      this.svg = svg; this.opts = opts;
      let sq = '';
      for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) { const dark = (f + r) % 2 === 0; sq += `<rect class="${dark ? 'dk' : 'lt'}" x="${f}" y="${7 - r}" width="1" height="1"/>`; }
      let co = '';
      if (opts.coords) for (let i = 0; i < 8; i++) co += `<text class="co" x="${i + .5}" y="8.42">${K.FILES[i]}</text><text class="co" x="-.3" y="${7 - i + .62}">${i + 1}</text>`;
      svg.innerHTML = `<g class="sqs">${sq}</g>${co}<g class="hl"></g><g class="pcs"></g><g class="tr"></g>`;
      this.hl = svg.querySelector('.hl'); this.pg = svg.querySelector('.pcs'); this.tr = svg.querySelector('.tr');
    }
    set(map, last, mateSq) {
      let h = '';
      for (const s in map) { const id = map[s], [f, r] = K.sq(s); h += `<use href="#kp-${id[1]}" class="${id[0] === 'w' ? 'pw' : 'pb'}" x="${f + .06}" y="${7 - r - .06}" width=".88" height="1.056"/>`; }
      this.pg.innerHTML = h;
      let hl = '', tr = '';
      if (last) {
        const c = s => { const [f, r] = K.sq(s); return [f + .5, 7 - r + .5]; };
        [last[0], last[1]].forEach(s => { const [f, r] = K.sq(s); hl += `<rect x="${f}" y="${7 - r}" width="1" height="1"/>`; });
        if (this.opts.trace) { const [x1, y1] = c(last[0]), [x2, y2] = c(last[1]); tr = `<path d="M${x1} ${y1}L${x2} ${y2}"/><circle cx="${x1}" cy="${y1}" r=".12"/><circle class="end" cx="${x2}" cy="${y2}" r=".09"/>`; }
      }
      if (mateSq) { const [f, r] = K.sq(mateSq); hl += `<rect class="mt" x="${f}" y="${7 - r}" width="1" height="1"/>`; }
      this.hl.innerHTML = hl; this.tr.innerHTML = tr;
    }
  };
})();

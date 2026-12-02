/* The hero, version 3: one chain, board -> clock -> phone. The last five plies of the game (from 14... Qe6 to 17. Rd8#).
   For each ply: the piece moves and the paddles swap (0 s), the camera scans the board and the lens flashes (0.25 s),
   a move chip appears at the camera head (0.45 s), travels along the dotted link to the phone (0.45-1.15 s) and lands:
   the move enters the phone's list, the phone's board plays it, the meter moves (1.15 s). The chips of the last two
   moves stay on the link, smaller and fainter, drifting towards the phone. Then the finish (mate marks on the board,
   CHECKMATE then 1-0 on the clock, the result sheet on the phone), a hold and a soft reset.
   Every visible state is a pure function of the timeline g, so pausing freezes a coherent picture. Deterministic. */
(function () {
  const K = (window.K = window.K || {});
  const START = 28, N = 5, LEAD = 1.2, STEP = 2.1, FIN = 3.5, HOLD = 4, RESET = .8;
  const T = k => (k <= 0 ? 0 : LEAD + STEP * (k - 1)), TM = T(N), END = TM + FIN + HOLD + RESET;   // mate at 9.6 s, 17.9 s a loop
  const SCAN = .25, CHIP = .45, LAND = 1.15, SETTLE = 1.6;
  // the finish, seconds after the rook starts to move: brackets and glow, guard lines and flights, CHECKMATE, the sheet, 1-0
  const F = { m1: .5, m2: 1.0, mate: .6, sheet: 1.6, score: 2.0 };
  const W0 = 8 * 60 + 41, B0 = 6 * 60 + 12, INC = 10;      // 15+10, White 08:41, Black 06:12 at the start
  const MATE = (K.MATE = { king: 'e8', lines: [['d8', 'e8'], ['g5', 'd8']], flights: ['d7', 'e7'] });
  K.HERO_T = { START, N, LEAD, STEP, FIN, HOLD, RESET, TM, END, SCAN, CHIP, LAND, F };
  const ease = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const clamp01 = t => Math.max(0, Math.min(1, t));

  K.Hero = class {
    constructor(root) {
      this.root = root; this.scene = root.querySelector('#scene');
      this.clock = new K.Clock(root.querySelector('.clock-slot'), 'hc');
      this.board = new K.Board3D(this.scene, root.querySelector('#board3d'), { lens: () => this.lensXY() });
      this.base = K.positionAt(K.OPERA, START);
      this.phone = new K.Phone(root.querySelector('.phone'));
      this.tape = new K.Tape(root.querySelector('.tape-win'));
      this.meter = root.querySelector('.meter');
      this.ev = K.ui.evalBar(root.querySelector('.meter-host'), { dir: 'v' });
      this.playBtn = root.querySelector('[data-act=play]');
      this.links = root.querySelector('.chain-svg'); this.link = this.links.querySelector('.link'); this.leads = this.links.querySelector('.leads');
      this.ichips = [...root.querySelectorAll('.ichip')];
      // three move chips, reused by ply
      const box = root.querySelector('.mchips');
      this.mchips = [0, 1, 2].map(() => { const c = document.createElement('span'); c.className = 'mchip mono'; c.dir = 'ltr'; box.append(c); return c; });
      this.measureChip = () => { const c = this.mchips[2], keep = [c.innerHTML, c.style.opacity, c.style.transform]; c.innerHTML = `<b>16...</b>${K.figurine('Nxb8', false)}`; c.style.transform = 'none'; this.dockW = c.offsetWidth * .86; this.dockH = c.offsetHeight * .86; [c.innerHTML, c.style.opacity, c.style.transform] = keep; };
      this.g = K.reduced ? TM + FIN : 0; this.playing = !K.reduced; this.stop = -1; this.level = -1;
      this.render(true);
      this.playBtn.addEventListener('click', () => (this.playing ? this.pause() : this.play()));
      document.addEventListener('keydown', e => this.key(e));
      new ResizeObserver(() => this.layout()).observe(this.scene);
      new IntersectionObserver(e => { this.visible = e[e.length - 1].isIntersecting; if (this.visible) this.kick(); }).observe(root);
      document.addEventListener('visibilitychange', () => this.kick());
      this.visible = true; this.prevT = performance.now(); this.sync(); this.kick();
    }

    lensXY() {
      const r = this.clock.lens.getBoundingClientRect(), S = this.scene.getBoundingClientRect();
      if (!r.width) return null;
      return [r.left + r.width / 2 - S.left, r.top + r.height / 2 - S.top];
    }
    layout() {
      this.board.layout(); this.placeMeter(); if (this.measureChip) this.measureChip(); this.placeChain(); this.placeChips(); this.tape.fit(); this.phone.scroll();
      this._light = this.lightForWorld();
      this.paintChips();
      if (K.world) K.world.kick();
    }
    // the meter stands against the board's outer side (left in English, right in Hebrew), as tall as the board
    placeMeter() {
      const C = this.board.cornersXY; if (!C) return;
      const rtl = document.documentElement.dir === 'rtl', m = this.meter.style, w = this.meter.offsetWidth || 14;
      const top = Math.min(C[0][1], C[1][1]), bot = Math.max(C[2][1], C[3][1]);
      const x = rtl ? Math.max(C[1][0], C[2][0]) + 12 : Math.min(C[0][0], C[3][0]) - 12 - w;
      m.left = x + 'px'; m.top = top + 'px'; m.height = (bot - top) + 'px';
    }
    // the dotted link from the camera head to the phone, an arc over the clock
    placeChain() {
      const S = this.scene.getBoundingClientRect(), h = this.clock.head.getBoundingClientRect(), p = this.root.querySelector('.phone').getBoundingClientRect();
      if (!h.width || !p.width) return;
      this.links.setAttribute('viewBox', `0 0 ${S.width} ${S.height}`);
      const x0 = h.left + h.width / 2 - S.left, y0 = h.top + h.height * .45 - S.top;
      const rtl = document.documentElement.dir === 'rtl', cw = this.dockW || 96, ch = this.dockH || 28;
      // the dock: just outside the phone's edge facing the clock, below the information chips, above the paddles
      const pads = this.clock.svg.querySelector('.pad-b').getBoundingClientRect(), chips = this.root.querySelector('.ichips').getBoundingClientRect();
      const x3 = (rtl ? p.right + 10 + cw * .43 : p.left - 10 - cw * .43) - S.left;
      const y3 = Math.max(chips.bottom - S.top + ch * .5 + 10, Math.min(p.top - S.top + p.height * .14, pads.top - S.top - ch * .5 - 8));
      const top = Math.min(y0, y3) - Math.max(18, S.height * .035);
      const d = `M${x0.toFixed(1)} ${y0.toFixed(1)}C${(x0 + (x3 - x0) * .3).toFixed(1)} ${top.toFixed(1)} ${(x0 + (x3 - x0) * .75).toFixed(1)} ${top.toFixed(1)} ${x3.toFixed(1)} ${y3.toFixed(1)}`;
      this.link.setAttribute('d', d); this.linkLen = this.link.getTotalLength();
      this.links.classList.toggle('off', innerWidth <= 760);
    }
    // the three information chips in a row above their objects, each tied to it by a leader line with a ring
    placeChips() {
      const S = this.scene.getBoundingClientRect(), phoneView = innerWidth <= 760;
      if (phoneView) { this.ichips.forEach(c => { c.style.left = c.style.top = ''; }); this.leads.innerHTML = ''; return; }
      const h = this.clock.head.getBoundingClientRect(), pad = this.clock.svg.querySelector('.pad-b').getBoundingClientRect(), p = this.root.querySelector('.phone').getBoundingClientRect();
      const rings = { cam: [h.left + h.width / 2, h.top], clock: [pad.left + pad.width * .6, pad.top], phone: [p.left + p.width * .78, p.top] };
      const list = this.ichips.map(c => ({ c, w: c.offsetWidth, h: c.offsetHeight, rx: rings[c.dataset.at][0] - S.left, ry: rings[c.dataset.at][1] - S.top })).sort((a, b) => a.rx - b.rx);
      const gap = 12; let x = -Infinity;
      list.forEach(o => { o.x = Math.max(o.rx - o.w / 2, x + gap); x = o.x + o.w; });
      const over = x - S.width; if (over > 0) list.forEach(o => (o.x -= over));
      let min = 0; list.forEach(o => { if (o.x < min) o.x = min; min = o.x + o.w + gap; });
      let lead = '';
      list.forEach(o => {
        o.c.style.left = o.x + 'px'; o.c.style.top = '0px';
        const bx = Math.max(o.x + 14, Math.min(o.x + o.w - 14, o.rx)), by = o.h;
        lead += `<path d="M${bx.toFixed(1)} ${by.toFixed(1)}L${o.rx.toFixed(1)} ${(o.ry - 5).toFixed(1)}"/><circle cx="${o.rx.toFixed(1)}" cy="${o.ry.toFixed(1)}" r="4.5"/>`;
      });
      this.leads.innerHTML = lead;
    }
    lightForWorld() {
      if (!this.board.box) return [innerWidth * .6, innerHeight * .5, 400, innerHeight * .4];
      const H = this.root.getBoundingClientRect(), S = this.scene.getBoundingClientRect(), L = this.board.lightCenter(), b = this.board.box;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      let hz;
      if (innerWidth <= 760) {
        // phones: the edge sits just above the top of the clock's arm
        hz = this.clock.arm.getBoundingClientRect().top - H.top - .5 * rem;
      } else {
        // the table's far edge: one level line about 2.2rem above the board's far edge, above the meter's label
        const lab = this.root.querySelector('.meter-lab').getBoundingClientRect();
        hz = Math.min(b.y + S.top - H.top - 2.2 * rem, lab.height ? lab.top - H.top - .5 * rem : 1e9);
      }
      return [L[0] + S.left - H.left, L[1] + S.top - H.top, L[2], Math.max(H.height * .08, hz)];
    }
    light() { return this._light || (this._light = this.lightForWorld()); }

    key(e) {
      const a = document.activeElement, inHero = a && this.root.contains(a);
      if (!(a === document.body || inHero)) return;
      if (a && a.tagName === 'BUTTON' && e.key === ' ') return;
      const r = this.root.getBoundingClientRect(); if (!inHero && (r.bottom < innerHeight * .4 || r.top > innerHeight * .6)) return;
      if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); this.playing ? this.pause() : this.play(); }
    }
    play() { if (this.g >= TM + FIN + HOLD) { this.g = 0; this.render(true); } this.playing = true; this.sync(); this.prevT = performance.now(); this.kick(); }
    pause() { this.playing = false; this.root.classList.remove('resetting'); this.sync(); }
    // a stop shown by hand (play-through and screenshots): the move has landed on the phone; the last stop is the finish
    seek(k) { this.g = k >= N ? TM + FIN : k <= 0 ? 0 : T(k) + SETTLE; this.render(false); }
    sync() {
      this.playBtn.setAttribute('aria-pressed', String(this.playing));
      const S = K.STR[K.lang || 'en']; this.playBtn.setAttribute('aria-label', this.playing ? S.a_pause : S.a_play);
      this.root.classList.toggle('is-playing', this.playing);
      // the headline: two phrases, broken after the comma, never inside a phrase
      const h = S.h1, i = h.indexOf(','), a = i < 0 ? h : h.slice(0, i + 1), b = i < 0 ? '' : h.slice(i + 1).trim();
      this.root.querySelector('.h1a').textContent = a; this.root.querySelector('.h1b').textContent = b;
      this.ev.set(this.ev.entry);
    }

    kick() { if (!this.raf && this.playing && this.visible && !document.hidden) { this.prevT = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); } }
    frame(now) {
      this.raf = 0;
      if (!this.playing || !this.visible || document.hidden) return;
      const dt = Math.max(0, Math.min(.25, (now - this.prevT) / 1000)); this.prevT = Math.max(now, this.prevT);
      this.g += dt;
      if (this.g >= END) { this.g = 0; this.root.classList.remove('resetting'); this.render(true); }
      else this.render(false, true);
      this.kick();
    }

    times(g) {
      g = Math.min(g, TM); let w = W0, b = B0;
      for (let k = 1; k <= N; k++) {
        const a = T(k - 1), z = T(k), mover = (START + k) % 2 ? 'w' : 'b';
        const used = Math.max(0, Math.min(g, z) - a);
        if (mover === 'w') { w -= used; if (g >= z) w += INC; } else { b -= used; if (g >= z) b += INC; }
      }
      return [w, b];
    }
    stopAt(g) { let k = 0; while (k < N && g >= T(k + 1) - 1e-9) k++; return k; }

    // reset: a jump (no piece animation); live: the frame loop (pieces animate when a stop is reached)
    render(reset, live) {
      const g = this.g, k = this.stopAt(g), ph = g - T(k), mate = k === N;
      const [wt, bt] = this.times(g);
      this.clock.set(wt, bt);
      this.root.classList.toggle('resetting', this.playing && mate && ph >= FIN + HOLD);
      if (k !== this.stop || reset) {
        const step = !!live && k === this.stop + 1;
        this.stop = k;
        const p = START + k, map = K.positionAt(K.OPERA.slice(START), k, this.base), last = K.OPERA[p - 1];
        this.check = /\+$/.test(last[2]);
        this.board.set(map, last, step, this.check ? MATE.king : null);
        this.board.setMate(mate ? MATE : null);
        this.clock.run(mate ? null : (p % 2 === 0 ? 'w' : 'b'));
      }
      // the finish
      const level = mate ? (ph >= F.m2 ? 2 : ph >= F.m1 ? 1 : 0) : 0;
      if (level !== this.level) { this.level = level; this.scene.classList.toggle('m1', level >= 1); this.scene.classList.toggle('m2', level >= 2); this.board.tighten(level >= 1); }
      this.clock.screen(mate ? (ph >= F.score ? '1-0' : ph >= F.mate ? 'CHECKMATE' : 'CHECK') : (k > 0 && this.check ? 'CHECK' : '15+10'));
      // the camera: a scan and a lens flash on every move
      this.scene.classList.toggle('scan', k > 0 && ph >= SCAN && ph < SCAN + .7);
      // the chain: what has landed on the phone
      let L = 0; for (let j = 1; j <= k; j++) if (g >= T(j) + LAND - 1e-9) L = j;
      this.landed = L;
      this.phone.set(START + L, mate && ph >= F.sheet);
      this.ev.set(K.EVAL.opera[START + L] || null);
      this.tape.set(START + k - 1, mate && ph >= F.score);
      this.paintChips();
    }

    // the move chips on the link: one travelling from the camera head to the dock just before the phone, at most one
    // docked there (at 86 % of its size); when the next one lands the docked one fades out in 250 ms. Left-to-right.
    paintChips() {
      if (!this.linkLen) { this.mchips.forEach(c => (c.style.opacity = 0)); return; }
      const g = this.g, k = this.stop, phoneView = innerWidth <= 760, show = new Map();
      for (const j of [k, k - 1]) {
        if (j < 1) continue;
        const p = g - T(j);
        let u = 1, sc = .86, op = 1;
        if (j === k) {
          if (p < CHIP) op = 0;
          else if (p < LAND) { u = ease(clamp01((p - CHIP) / (LAND - CHIP))); sc = 1; }
          else sc = 1 - .14 * ease(clamp01((p - LAND) / .25));
        } else {
          const q = clamp01((g - T(k) - LAND) / .25);
          op = 1 - q;
        }
        if (phoneView) { u = 0; sc = 1; op = j === k && p >= CHIP && p < LAND + .6 ? 1 : 0; }
        if (op > 0) show.set(j, { u, sc, op });
      }
      this.mchips.forEach(c => { if (c._j !== undefined && !show.has(c._j)) { c.style.opacity = 0; c._j = undefined; } });
      show.forEach((v, j) => {
        let c = this.mchips.find(e => e._j === j) || this.mchips.find(e => e._j === undefined);
        if (c._j !== j) { const san = K.OPERA[START + j - 1][2], n = Math.ceil((START + j) / 2), w = (START + j) % 2 === 1; c.innerHTML = `<b>${n}.${w ? '' : '..'}</b>${K.figurine(san, w)}`; c._j = j; c.dataset.ply = START + j; c.dir = 'ltr'; }
        const pt = this.link.getPointAtLength(v.u * this.linkLen);
        c.style.transform = `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px) translate(-50%, -50%) scale(${v.sc.toFixed(3)})`;
        c.style.opacity = v.op.toFixed(3);
        c.classList.toggle('landed', v.u >= 1);
      });
    }
  };
})();

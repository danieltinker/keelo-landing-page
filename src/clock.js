/* The Keelo clock, the final production model (keelo-ref/clock-final-*.jpg): a wide, low green wedge whose front
   face leans back; on top two white paddles with a raised hinge between them; on the front face a recessed panel with
   three reflective LCD screens (grey-green glass, dark segments, no glow); under them three black keys (play/pause,
   "who won", "enter") and a green knob with two curved arrows; a white K with the knight at the left of the face; a
   camera on a green arm that rises behind the hinge and leans over the board, a dark dome lens under its head.
   Seen from the front, a little from the left (the right side face shows). The device's own words stay English and
   the body is never mirrored: only the arm turns towards the board (CSS flips .arm alone).
   Screens: left White's time, right Black's time (7-segment), middle the status: 15+10, CHECK, CHECKMATE, 1-0.
   The paddle of the side to move is up; at mate both are level. viewBox 0 -50 520 400; the body spans x 34..504. */
(function () {
  const K = (window.K = window.K || {});
  K.fmt = s => { s = Math.max(0, Math.ceil(s - 1e-6)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  // 7-segment digits: a 16 x 28 cell, 21 apart, at scale z
  const SEG = { a: [2.6, 0, 10.8, 2.8], b: [13.6, 2.4, 2.8, 10.6], c: [13.6, 15, 2.8, 10.6], d: [2.6, 25.2, 10.8, 2.8], e: [-.4, 15, 2.8, 10.6], f: [-.4, 2.4, 2.8, 10.6], g: [2.6, 12.6, 10.8, 2.8] };
  const DIG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const f1 = n => n.toFixed(1);
  const r = (x, y, w, h) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}z`;
  function segPath(str, x0, y0, all, z = 1) {
    let d = '', x = x0;
    for (const ch of str) {
      if (ch === ':') { d += r(x + z, y0 + 8 * z, 2.6 * z, 2.6 * z) + r(x + z, y0 + 17 * z, 2.6 * z, 2.6 * z); x += 7 * z; continue; }
      const on = all ? 'abcdefg' : (DIG[+ch] || '');
      for (const s of on) { const [a, b, w, h] = SEG[s]; d += r(x + a * z, y0 + b * z, w * z, h * z); }
      x += 21 * z;
    }
    return d;
  }
  K.segPath = segPath;

  const LCD = { y: 172, h: 60, w: 116, x: [76, 202, 328] };
  const DZ = 1.02, DW = (4 * 21 + 7) * DZ;
  K.CLOCK = { W: 520, H: 400, Y0: -50, body: [34, 504] };

  K.Clock = class {
    constructor(host, id) {
      this.id = id;
      const lcd = (x, cls) => `<g class="lcd lcd-${cls}">
  <rect x="${x - 3}" y="${LCD.y - 3}" width="${LCD.w + 6}" height="${LCD.h + 6}" rx="4" fill="#0B5A2A"/>
  <rect x="${x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" rx="2.5" fill="url(#${id}-lcd)"/>
  <rect x="${x}" y="${LCD.y}" width="${LCD.w}" height="${LCD.h}" rx="2.5" fill="url(#${id}-lcdsh)"/>
  <path d="M${x + 6} ${LCD.y + LCD.h - 4} L${x + LCD.w * .62} ${LCD.y + 4} L${x + LCD.w * .74} ${LCD.y + 4} L${x + 20} ${LCD.y + LCD.h - 4}Z" fill="#fff" opacity=".08"/>
 </g>`;
      const timer = (x, cls) => `<g class="tm" transform="translate(${(x + (LCD.w - DW) / 2 + 1).toFixed(1)} ${LCD.y + 15.5}) skewX(-6)"><path class="seg-off" d="${segPath('88:88', 0, 0, true, DZ)}"/><path class="seg-on ${cls}" d=""/></g>`;
      const paddle = (x0, x1, cls) => `<g class="pad pad-${cls}">
  <path d="M${x0} 100 L${x1} 100 L${x1 + 1} 124 Q${x1 + 1} 130 ${x1 - 6} 130 L${x0 + 5} 130 Q${x0 - 1} 130 ${x0 - 1} 124Z" fill="url(#${id}-padf)"/>
  <path d="M${x0 + 12} 76 L${x1 - 12} 76 Q${x1} 76 ${x1} 88 L${x1} 100 L${x0} 100 L${x0} 88 Q${x0} 76 ${x0 + 12} 76Z" fill="url(#${id}-padt)"/>
  <path d="M${x0 + 12} 77.4 L${x1 - 12} 77.4" stroke="#fff" stroke-width="1.6" opacity=".95"/>
  <path d="M${x0 + 2} 100.5 Q${(x0 + x1) / 2} 102 ${x1 - 2} 100.5" fill="none" stroke="#BEBEB5" stroke-width="1.2" opacity=".85"/>
 </g>`;
      const face = 'M58 146 L462 146 Q468 146 469 152 L486 312 Q487 320 479 320 L41 320 Q33 320 34 312 L51 152 Q52 146 58 146Z';
      host.innerHTML = `
<svg class="clock" viewBox="0 -50 520 400" overflow="visible" direction="ltr">
 <defs>
  <linearGradient id="${id}-fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22B457"/><stop offset=".55" stop-color="#18A04A"/><stop offset="1" stop-color="#128C40"/></linearGradient>
  <linearGradient id="${id}-frx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
  <linearGradient id="${id}-tp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2CBB5E"/><stop offset="1" stop-color="#3ACB6B"/></linearGradient>
  <linearGradient id="${id}-sd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0F7C39"/><stop offset="1" stop-color="#0B6630"/></linearGradient>
  <linearGradient id="${id}-pn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E7E3D"/><stop offset=".14" stop-color="#139148"/><stop offset="1" stop-color="#17994C"/></linearGradient>
  <linearGradient id="${id}-padt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFD"/><stop offset="1" stop-color="#ECECE6"/></linearGradient>
  <linearGradient id="${id}-padf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4E4DD"/><stop offset="1" stop-color="#C6C6BD"/></linearGradient>
  <linearGradient id="${id}-hg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#EFEFE9"/><stop offset=".45" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D3D3CA"/></linearGradient>
  <linearGradient id="${id}-lcd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#BCC5AA"/><stop offset="1" stop-color="#A8B295"/></linearGradient>
  <linearGradient id="${id}-lcdsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A3522" stop-opacity=".3"/><stop offset=".16" stop-color="#2A3522" stop-opacity="0"/></linearGradient>
  <linearGradient id="${id}-arm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#20AF55"/><stop offset="1" stop-color="#12893F"/></linearGradient>
  <linearGradient id="${id}-armt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ACB6B"/><stop offset="1" stop-color="#1FA753"/></linearGradient>
  <linearGradient id="${id}-key" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C302D"/><stop offset=".35" stop-color="#161917"/><stop offset="1" stop-color="#0B0D0C"/></linearGradient>
  <radialGradient id="${id}-kn" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#46D276"/><stop offset=".6" stop-color="#1AA24C"/><stop offset="1" stop-color="#0E7A37"/></radialGradient>
  <radialGradient id="${id}-dome" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#55616C"/><stop offset=".45" stop-color="#15191C"/><stop offset="1" stop-color="#050607"/></radialGradient>
  <filter id="${id}-bl" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="${id}-bl2" x="-20%" y="-300%" width="140%" height="700%"><feGaussianBlur stdDeviation="3"/></filter>
 </defs>
 <g class="cast"><ellipse cx="300" cy="332" rx="250" ry="16" fill="#000" opacity=".5" filter="url(#${id}-bl)"/>
  <path d="M30 318 H492 L508 328 H40Z" fill="#000" opacity=".72" filter="url(#${id}-bl2)"/></g>
 <g class="arm">
  <!-- the post (about 11 % of the body's width) with a rounded elbow, the tapered beam, the hood, the dome lens -->
  <path d="M284 128 L284 20 Q284 4 268 4 L150 0 L150 -34 L284 -42 Q336 -44 336 4 L336 128Z" fill="url(#${id}-arm)"/>
  <path d="M336 128 L336 4 Q336 -44 300 -43 Q328 -38 327 6 L327 128Z" fill="#0C6A31" opacity=".85"/>
  <path d="M284 126 L284 20 Q284 12 279 8 L290 14 L291 126Z" fill="#fff" opacity=".12"/>
  <path d="M152 -33 L284 -41 Q304 -42 316 -36" fill="none" stroke="#86EAA4" stroke-width="1.6" opacity=".6"/>
  <path d="M152 0 L266 3" stroke="#0A5E2C" stroke-width="2" opacity=".55"/>
  <g class="head">
   <path d="M40 -32 Q40 -50 60 -50 L150 -50 Q170 -50 170 -32 L170 10 Q170 26 152 26 L58 26 Q40 26 40 10Z" fill="url(#${id}-armt)"/>
   <path d="M40 8 L170 8 L170 10 Q170 26 152 26 L58 26 Q40 26 40 10Z" fill="#0E7A37"/>
   <path d="M58 -48 L152 -48" stroke="#8BEBA8" stroke-width="1.6" opacity=".65"/>
   <path d="M44 -26 Q44 -44 60 -46" fill="none" stroke="#B5F5C8" stroke-width="2" opacity=".35"/>
   <ellipse cx="88" cy="28" rx="25" ry="12" fill="#0A0C0D"/>
   <ellipse cx="88" cy="31" rx="20" ry="11" fill="url(#${id}-dome)"/>
   <ellipse cx="88" cy="31" rx="20" ry="11" fill="none" stroke="#5E6873" stroke-width="1.4"/>
   <ellipse cx="81" cy="27" rx="6" ry="3" fill="#fff" opacity=".6"/>
   <circle class="lens" cx="88" cy="32" r="12" fill="none" stroke="none"/>
   <circle class="lens-flash" cx="88" cy="32" r="20" fill="none" stroke="#C6F135" stroke-width="3"/></g>
 </g>
 <path d="M51 152 L70 112 L452 112 L469 152Z" fill="url(#${id}-tp)"/>
 <path d="M452 112 L469 152 L486 312 L502 300 L486 148 L468 110Z" fill="url(#${id}-sd)"/>
 <path d="M486 312 Q487 320 479 320 L494 310 L502 300Z" fill="#0A5E2C"/>
 <path class="face" d="${face}" fill="url(#${id}-fr)"/>
 <path d="${face}" fill="url(#${id}-frx)"/>
 <path d="M58 147 L462 147" stroke="#7DE59C" stroke-width="1.6" opacity=".7"/>
 <path d="M41 320 H479 L476 328 Q474 332 468 332 H52 Q46 332 44 328Z" fill="#0C6E34"/>
 ${paddle(62, 254, 'w')}${paddle(266, 458, 'b')}
 <g class="hinge"><path d="M234 104 C242 90 278 90 286 104 L288 130 L232 130Z" fill="url(#${id}-hg)"/><path d="M242 98 C252 93 268 93 278 98" fill="none" stroke="#fff" stroke-width="1.6" opacity=".9"/></g>
 <rect x="64" y="160" width="392" height="84" rx="8" fill="url(#${id}-pn)"/>
 <path d="M68 161 H452" stroke="#063D1C" stroke-width="2" opacity=".45"/>
 ${lcd(LCD.x[0], 'w')}${lcd(LCD.x[1], 'm')}${lcd(LCD.x[2], 'b')}
 ${timer(LCD.x[0], 'sw')}${timer(LCD.x[2], 'sb')}
 <g class="rd lcdtxt"><text class="lm" x="${LCD.x[1] + LCD.w / 2}" y="${LCD.y + 38}" text-anchor="middle"></text></g>
 <g class="keys">
  ${[[118, 78], [206, 108], [324, 78]].map(([x, w]) => `<rect x="${x}" y="255" width="${w}" height="24" rx="5" fill="#062A13" opacity=".5"/><rect x="${x}" y="252" width="${w}" height="24" rx="5" fill="url(#${id}-key)"/><path d="M${x + 5} 253.4 H${x + w - 5}" stroke="#fff" stroke-width=".9" opacity=".22"/>`).join('')}
  <path class="rd" d="M146 258.5 v11 l8.6 -5.5z M158.5 258.5 v11 M162.5 258.5 v11" fill="#F4F6EF" stroke="#F4F6EF" stroke-width="1.6"/>
  <text class="rd kt" x="260" y="268.5" text-anchor="middle">who won</text>
  <text class="rd kt" x="363" y="268.5" text-anchor="middle">enter</text>
 </g>
 <g class="knob"><ellipse cx="260" cy="304" rx="15" ry="13" fill="#0B6630"/><circle cx="260" cy="300" r="13" fill="url(#${id}-kn)"/>
  <circle cx="260" cy="300" r="13" fill="none" stroke="#0B6630" stroke-width="1" stroke-dasharray="1.4 2.2" opacity=".6"/>
  <path class="rd" d="M233 306 q-3 -7 1 -13 M231.6 294.4 l2.6 -1.8 l.9 3.1 M287 306 q3 -7 -1 -13 M288.4 294.4 l-2.6 -1.8 l-.9 3.1" fill="none" stroke="#F4F6EF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>
 <g class="rd kmark" transform="translate(60 260) scale(.86)"><path d="M0 0 h8 v15 l13.5 -15 h10 l-15 16.4 l16.4 20.6 h-10.2 l-12 -15 l-2.7 3 v12 h-8z" fill="#F7F8F3"/>
  <path d="M34 17 q1.3 -6.6 6.6 -8 l2.1 -2.7 l1 3.2 q4.6 2.1 4 8 l-2.1 5.3 h-9.9 q2.7 -4 -.5 -5.8z" fill="#F7F8F3"/></g>
</svg>`;
      this.svg = host.firstElementChild;
      this.sw = this.svg.querySelector('.seg-on.sw'); this.sb = this.svg.querySelector('.seg-on.sb');
      this.lm = this.svg.querySelector('.lm');
      this.lens = this.svg.querySelector('.lens'); this.head = this.svg.querySelector('.head'); this.arm = this.svg.querySelector('.arm');
      this.screens = [...this.svg.querySelectorAll('.lcd')];
      this.side = undefined; this.vals = ['', '']; this.msg = null;
      this.screen('15+10');
      this.run('w');
    }
    set(w, b) {
      const a = K.fmt(w), c = K.fmt(b);
      if (a !== this.vals[0]) { this.sw.setAttribute('d', segPath(a, 0, 0, false, DZ)); this.vals[0] = a; this.svg.dataset.w = a; }
      if (c !== this.vals[1]) { this.sb.setAttribute('d', segPath(c, 0, 0, false, DZ)); this.vals[1] = c; this.svg.dataset.b = c; }
    }
    // side to move: 'w' | 'b' | null (both paddles level). The side to move has its paddle up.
    run(side) { if (side === this.side) return; this.side = side; this.svg.dataset.run = side || 'none'; }
    // the middle screen, the device's own words: '15+10', 'CHECK', 'CHECKMATE', '1-0'
    screen(msg) {
      if (msg === this.msg) return; this.msg = msg; this.lm.textContent = msg; this.svg.dataset.msg = msg;
      this.lm.setAttribute('class', 'lm' + (msg === '1-0' ? ' big' : msg.length > 6 ? ' long' : ''));
    }
    screenRects() { return this.screens.map(s => s.getBoundingClientRect()); }
  };
})();

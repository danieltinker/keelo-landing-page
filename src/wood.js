/* The board's surface, drawn once into a canvas at twice the old size: Keelo's emerald and ivory squares with a fine,
   quiet matte texture (not wood grain), a near-black green frame with a hairline lime inlay. Deterministic (seeded). */
(function () {
  const K = (window.K = window.K || {});
  K.rng = function (seed) { return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // geometry shared with board.js: square size and frame width in texture px
  K.WOOD = { S: 256, F: 124 };
  K.WOOD.T = K.WOOD.S * 8 + K.WOOD.F * 2;

  // a tileable noise tile: fine speckle plus faint horizontal fibres, centred on mid grey (for 'overlay')
  function noiseTile(n, R) {
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
    const row = new Float32Array(n); for (let y = 0; y < n; y++) row[y] = (R() - .5) * 7;
    for (let i = 0, p = 0; i < n * n; i++, p += 4) {
      const y = (i / n) | 0, v = 128 + (R() - .5) * 18 + row[y];
      d.data[p] = d.data[p + 1] = d.data[p + 2] = v; d.data[p + 3] = 255;
    }
    x.putImageData(d, 0, 0); return c;
  }

  const DARK = ['#1E6B45', '#17573A'], LIGHT = ['#F1EAD6', '#E6DCC2'];

  K.drawWood = function (canvas) {
    const { S, F, T } = K.WOOD, R = K.rng(1858);
    canvas.width = T; canvas.height = T;
    const ctx = canvas.getContext('2d');
    const tile = noiseTile(256, R), pat = ctx.createPattern(tile, 'repeat');
    // frame: near-black green with a soft top-light and a bevel
    const fg = ctx.createLinearGradient(0, 0, 0, T); fg.addColorStop(0, '#142A1F'); fg.addColorStop(.5, '#0F1F17'); fg.addColorStop(1, '#0B1811');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, T, T);
    ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .55; ctx.fillStyle = pat; ctx.fillRect(0, 0, T, T); ctx.restore();
    // outer bevel: a light far edge, a dark near edge
    ctx.strokeStyle = 'rgba(214,240,200,.14)'; ctx.lineWidth = 5; ctx.strokeRect(2.5, 2.5, T - 5, T - 5);
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, T - 2, T - 2);
    // inner bevel toward the squares
    const g2 = ctx.createLinearGradient(0, F - 30, 0, F); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,.35)');
    // the lime inlay at 35 %, a hairline
    ctx.strokeStyle = 'rgba(198,241,53,.35)'; ctx.lineWidth = 2.4; ctx.strokeRect(F - 30, F - 30, S * 8 + 60, S * 8 + 60);
    // squares: two tones each, a soft per-square gradient, matte texture
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const rankIdx = 7 - r, dark = (c + rankIdx) % 2 === 0, x = F + c * S, y = F + r * S, P = dark ? DARK : LIGHT;
      const g = ctx.createLinearGradient(x, y, x + S * (.6 + R() * .4), y + S);
      g.addColorStop(0, P[0]); g.addColorStop(1, P[1]);
      ctx.fillStyle = g; ctx.fillRect(x, y, S, S);
      ctx.fillStyle = R() < .5 ? `rgba(255,255,240,${(R() * .035).toFixed(3)})` : `rgba(0,20,10,${(R() * .035).toFixed(3)})`;
      ctx.fillRect(x, y, S, S);
    }
    ctx.save(); ctx.beginPath(); ctx.rect(F, F, S * 8, S * 8); ctx.clip();
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .5; ctx.fillStyle = pat; ctx.fillRect(F, F, S * 8, S * 8);
    ctx.restore();
    // hairline seams and a thin shadow line where the squares meet the frame
    ctx.strokeStyle = 'rgba(8,30,18,.16)'; ctx.lineWidth = 1.2;
    for (let i = 1; i < 8; i++) {
      ctx.beginPath(); ctx.moveTo(F + i * S, F); ctx.lineTo(F + i * S, F + 8 * S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(F, F + i * S); ctx.lineTo(F + 8 * S, F + i * S); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 4; ctx.strokeRect(F - 2, F - 2, S * 8 + 4, S * 8 + 4);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 2; ctx.strokeRect(F - 6, F - 6, S * 8 + 12, S * 8 + 12);
    return canvas;
  };
})();

/* Keelo concept: piece silhouettes. Each piece is a lathe profile (right half, mirrored) on a shared turned base,
   drawn as a two-tone silhouette: body tone, a crescent of shade that follows the contour, lit top faces, an outline.
   Colours come from CSS custom properties on the <use> element (--pa body, --pb shade, --pc light, --pl line). */
(function () {
  const K = (window.K = window.K || {});
  const f = n => +n.toFixed(2);

  // base for a body that ends at y=93; s scales the widths (pawn uses a smaller base)
  const base = s => [
    ['L', 22 * s, 93],
    ['Q', 28 * s, 93.4, 28 * s, 96.8],
    ['Q', 28 * s, 99.8, 24 * s, 100.4],
    ['L', 29.5 * s, 101.4],
    ['Q', 33 * s, 102.4, 33 * s, 105.6],
    ['L', 33.4 * s, 110.2],
    ['C', 33.4 * s, 114.6, 18 * s, 116.6, 0, 116.6],
  ];

  // build a closed symmetric path from a right-half profile (x as offset from the axis at 50)
  function lathe(segs) {
    const X = (dx, side) => f(50 + side * dx);
    let d = `M${X(segs[0][1], 1)} ${f(segs[0][2])}`;
    for (let i = 1; i < segs.length; i++) {
      const s = segs[i];
      if (s[0] === 'L') d += `L${X(s[1], 1)} ${f(s[2])}`;
      if (s[0] === 'Q') d += `Q${X(s[1], 1)} ${f(s[2])} ${X(s[3], 1)} ${f(s[4])}`;
      if (s[0] === 'C') d += `C${X(s[1], 1)} ${f(s[2])} ${X(s[3], 1)} ${f(s[4])} ${X(s[5], 1)} ${f(s[6])}`;
    }
    // mirrored, walked back to the top
    const end = i => { const s = segs[i]; return s[0] === 'M' || s[0] === 'L' ? [s[1], s[2]] : s[0] === 'Q' ? [s[3], s[4]] : [s[5], s[6]]; };
    for (let i = segs.length - 1; i >= 1; i--) {
      const s = segs[i], p = end(i - 1);
      if (s[0] === 'L') d += `L${X(p[0], -1)} ${f(p[1])}`;
      if (s[0] === 'Q') d += `Q${X(s[1], -1)} ${f(s[2])} ${X(p[0], -1)} ${f(p[1])}`;
      if (s[0] === 'C') d += `C${X(s[3], -1)} ${f(s[4])} ${X(s[1], -1)} ${f(s[2])} ${X(p[0], -1)} ${f(p[1])}`;
    }
    return d + 'Z';
  }

  const P = {};
  P.P = {
    parts: [lathe([
      ['M', 0, 43.5],
      ['C', 6.8, 43.5, 11.8, 48.6, 11.8, 55.2],
      ['C', 11.8, 59.8, 9.4, 63.2, 6.2, 64.8],
      ['L', 12.8, 66.2], ['Q', 15.6, 67.2, 15, 69.3], ['Q', 14.3, 71, 10.2, 71.4],
      ['C', 10.8, 79.6, 13.6, 87.4, 19.4, 93],
      ...base(0.88),
    ])],
    faces: [[50, 66.9, 13.4, 1.9], [50, 101.6, 25.5, 2.3], [50, 93.6, 18, 1.5]],
  };
  P.R = {
    parts: [lathe([
      ['M', 0, 33],
      ['L', 4.6, 33], ['L', 4.6, 39.4], ['L', 11.4, 39.4], ['L', 11.4, 33], ['L', 19.2, 33],
      ['Q', 20.4, 33, 20.4, 34.2],
      ['L', 20.4, 48.2], ['Q', 20.4, 51.2, 16.8, 52.2],
      ['L', 14.4, 53.2],
      ['C', 14.8, 67, 16.2, 81, 18.4, 89.4],
      ['L', 21, 92.4],
      ...base(1),
    ])],
    faces: [[50, 52.8, 15, 1.7], [50, 101.6, 29, 2.5], [50, 93.6, 21, 1.6]],
    lines: ['M31 47.6H69'],
  };
  P.B = {
    parts: [lathe([
      ['M', 0, 11.2],
      ['C', 2.7, 11.2, 4.8, 13.3, 4.8, 15.9],
      ['C', 4.8, 18.1, 3.4, 19.7, 1.9, 20.2],
      ['C', 8.4, 24.8, 14, 31.6, 14, 39.6],
      ['C', 14, 46.2, 10.8, 50.8, 7.6, 52.8],
      ['L', 13.8, 54.3], ['Q', 17, 55.4, 16.2, 57.3], ['Q', 15.4, 58.8, 11.2, 59.2],
      ['L', 8.4, 60], ['L', 12.2, 61.5], ['Q', 14.2, 62.5, 12.2, 63.6], ['L', 8.6, 64],
      ['C', 9.4, 75.6, 13.6, 86.8, 20.6, 93],
      ...base(1),
    ])],
    faces: [[50, 54.6, 14.2, 1.6], [50, 101.6, 29, 2.5], [50, 93.6, 21, 1.6]],
    cut: 'M56.6 28.4 L47.4 41.6',
  };
  P.Q = {
    parts: [
      lathe([
        ['M', 0, 14.6],
        ['L', 4.8, 23.4], ['L', 10.4, 14.2], ['L', 15.2, 24], ['L', 21.6, 15.4],
        ['C', 18.6, 26, 14.2, 34, 11.6, 41],
        ['L', 14.8, 42.4], ['Q', 17.2, 43.5, 16.2, 45.3], ['Q', 15.2, 46.6, 11.6, 47],
        ['L', 15.8, 48.5], ['Q', 19.4, 49.8, 18.4, 52], ['Q', 17.4, 53.5, 11.2, 53.8],
        ['L', 9.2, 54.6],
        ['C', 10.2, 74, 15.2, 86.2, 23.2, 93],
        ...base(1.02),
      ]),
      'M50 3.6a5.6 5.6 0 1 1 0 11.2a5.6 5.6 0 1 1 0-11.2Z',
      'M60.4 10.2a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2Z', 'M39.6 10.2a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2Z',
      'M71.6 11.4a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2Z', 'M28.4 11.4a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2Z',
    ],
    faces: [[50, 42.2, 12.4, 1.4], [50, 48.8, 16, 1.6], [50, 101.6, 29.6, 2.5], [50, 93.6, 21.5, 1.6]],
  };
  P.K = {
    parts: [lathe([
      ['M', 0, 0],
      ['L', 3.2, 0], ['L', 3.2, 4.6], ['L', 9.4, 4.6], ['L', 9.4, 10.2], ['L', 3.2, 10.2], ['L', 3.2, 15.8],
      ['C', 10.2, 15.8, 16.8, 21, 16.8, 29],
      ['C', 16.8, 35, 14.2, 38.6, 11.6, 40.6],
      ['L', 15.2, 41.9], ['Q', 17.8, 43.1, 16.8, 44.9], ['Q', 15.8, 46.2, 12.2, 46.5],
      ['L', 16.2, 48], ['Q', 19.8, 49.4, 18.8, 51.7], ['Q', 17.8, 53.2, 11.6, 53.5],
      ['L', 9.6, 54.2],
      ['C', 10.6, 74, 15.8, 86.2, 23.8, 93],
      ...base(1.03),
    ])],
    faces: [[50, 41.4, 13, 1.4], [50, 48.4, 16.2, 1.6], [50, 101.6, 30, 2.5], [50, 93.6, 22, 1.6]],
    lines: ['M50 17.4V39.4', 'M42.6 19.6Q44.4 30 46 39.6', 'M57.4 19.6Q55.6 30 54 39.6'],
  };
  P.N = {
    parts: [
      lathe([
        ['M', 0, 80.4],
        ['L', 17.4, 80.4], ['Q', 20.6, 81.8, 19, 83.8], ['L', 16.4, 84.4],
        ['C', 17.2, 88, 19, 90.8, 21.4, 93],
        ...base(1),
      ]),
      // head facing the start side (left): chest, jaw, muzzle, forehead, ear, crest, mane
      'M32.6 83C31.4 74.6 34.4 67.4 40.6 61.6C36.4 62.2 31.6 64.2 27.4 65.6C22.4 67.2 17.4 64.6 16.4 59.8' +
      'C15.6 56 17.4 52.6 20.2 50.4C26 41.6 33 33.6 41 28.6L42.6 21.8L47.4 26.2L52.2 12.4L56.6 25' +
      'C67.6 27.6 76.8 37.2 79 51.2C81.2 65.4 77.6 76 71.2 83Z',
    ],
    faces: [[50, 82.2, 16.2, 1.5], [50, 101.6, 29, 2.5], [50, 93.6, 21, 1.6]],
    lines: ['M59.6 30.2C68 35 72.6 44 73.4 54', 'M66.2 58.4C67.6 66.6 66.2 74 62.8 80.6', 'M18.2 58.6L24.6 58'],
    dots: [[37.6, 39.6, 2.3, 1.5], [21.4, 52.6, 1.3, 1]],
  };

  // shared silhouette clip ids, defined once in the sprite
  function symbol(k) {
    const p = P[k], all = p.parts.map(d => `<path d="${d}"/>`).join('');
    const faces = p.faces.map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`).join('');
    const lines = (p.lines || []).map(d => `<path d="${d}"/>`).join('');
    const dots = (p.dots || []).map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`).join('');
    return `<clipPath id="kc-${k}">${all}</clipPath>` +
      `<symbol id="kp-${k}" viewBox="0 0 100 120" overflow="visible">` +
      `<g class="o">${all}</g>` +
      `<g class="s">${all}</g>` +
      `<g clip-path="url(#kc-${k})"><g class="b" transform="translate(50 0) scale(.82 1) translate(-57 0)">${all}</g>` +
      `<g class="h" transform="translate(50 0) scale(.34 1) translate(-77 0)">${all}</g>` +
      `<g class="fc">${faces}</g><ellipse class="spec" cx="41" cy="${k === 'N' ? 50 : 74}" rx="6.5" ry="${k === 'N' ? 14 : 12}" fill="url(#kspec)"/></g>` +
      (lines ? `<g class="ln">${lines}</g>` : '') +
      (p.cut ? `<path class="cut" d="${p.cut}"/>` : '') +
      (dots ? `<g class="dt">${dots}</g>` : '') +
      `</symbol>`;
  }

  K.injectPieceSprite = function () {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'sprite');
    svg.innerHTML = '<defs><radialGradient id="kspec"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' + 'KQRBNP'.split('').map(symbol).join('') + '</defs>';
    document.body.prepend(svg);
  };
})();

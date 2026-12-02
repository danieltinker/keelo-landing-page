/* Boot: language, toast, grain, the world, the hero, the sections. */
(function () {
  const K = window.K;
  K.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('rm', K.reduced);
  K.injectPieceSprite();

  // film grain: a small seeded noise tile
  (function grain() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128), R = K.rng(7);
    for (let i = 0; i < d.data.length; i += 4) { const v = 96 + R() * 128 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`);
  })();

  // the park beyond the table (media/park-pano.webp: trees, water, lawn, a bench at 37 % of its width). Drawn once into
  // a canvas the size of its section: its bottom edge sits on the table's far edge, its top at the section's top
  // (phones: a band about 11rem tall); scaled up to the width if needed (the top is cropped); slid so the bench
  // stands at 38 % of the width (62 % in Hebrew, where the picture is mirrored); a light blur (0.3 % of the width).
  // Not darkened or tinted. Redrawn when the edge moves, the size changes or the language changes.
  const img = new Image();
  function drawPark(c, o) {
    if (!img.complete || !img.naturalWidth || !o.edge) return;
    const W = c.clientWidth, H = c.clientHeight; if (!W || !H) return;
    const k = Math.min(1.5, devicePixelRatio || 1), x = c.getContext('2d'), rtl = document.documentElement.dir === 'rtl';
    c.width = Math.round(W * k); c.height = Math.round(H * k); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), phone = innerWidth <= 760;
    const edge = o.edge, band = phone ? Math.min(edge, 11 * rem) : edge, ar = img.naturalWidth / img.naturalHeight;
    let ih = band, iw = ih * ar; if (iw < W) { iw = W; ih = iw / ar; }
    let left = .38 * W - .37 * iw; left = Math.min(0, Math.max(W - iw, left));
    const top = edge - ih, blur = Math.max(2, W * .003);
    x.save(); x.beginPath(); x.rect(0, edge - band, W, band); x.clip();
    if (rtl) { x.translate(W, 0); x.scale(-1, 1); }
    x.filter = `blur(${blur.toFixed(1)}px)`;
    // drawn a little larger than its box so the blur does not fade the picture at the clip
    x.drawImage(img, left - blur * 2, top - blur * 2, iw + blur * 4, ih + blur * 4);
    x.restore();
    if (phone) {   // the band fades softly into the forest above it
      const g = x.createLinearGradient(0, edge - band, 0, edge - band + band * .35);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, edge - band, W, band * .35); x.globalCompositeOperation = 'source-over';
    }
    o.drawn = [W, H, edge, rtl, phone].join();
  }
  const parks = [[document.querySelector('.hero .bokeh'), {}], [document.querySelector('.close .bokeh'), {}]];
  const repaint = i => { const [c, o] = parks[i]; const key = [c.clientWidth, c.clientHeight, o.edge, document.documentElement.dir === 'rtl', innerWidth <= 760].join(); if (o.drawn !== key) drawPark(c, o); };
  K.drawBokeh = () => { parks.forEach((_, i) => repaint(i)); };
  const edgeAt = (i, frac, y) => { parks[i][1].edge = y; repaint(i); };
  parks.forEach(([c], i) => new ResizeObserver(() => repaint(i)).observe(c));
  img.onload = () => K.drawBokeh();
  img.src = '../media/park-pano.webp';

  const hero = new K.Hero(document.querySelector('.hero'));
  K.hero = hero;
  const secs = K.bootSections();
  // the close: the final position and the new clock after the mate (both paddles level, 1-0)
  const cc = new K.Clock(document.querySelector('.close-clock'), 'cc');
  const fin = hero.times(1e9); cc.set(fin[0], fin[1]); cc.run(null); cc.screen('1-0');
  const closeScene = document.getElementById('scene-close');
  const close = new K.Board3D(document.getElementById('scene-close'), document.getElementById('board3d-close'), { lens: () => { const l = cc.lens.getBoundingClientRect(), S = document.getElementById('scene-close').getBoundingClientRect(); return l.width ? [l.left + l.width / 2 - S.left, l.top + l.height / 2 - S.top] : null; } });
  close.set(K.positionAt(K.OPERA, 33), K.OPERA[32], false); close.setMate(K.MATE);
  new ResizeObserver(() => { close.layout(); closeL = null; }).observe(closeScene);

  // the hero's table and hall; the horizon also moves the bokeh's mask (set only when it changes)
  const heroEl = document.querySelector('.hero'); let hz0 = -1;
  K.world = new K.World(heroEl.querySelector('.world'), () => hero.light());
  K.world.onHorizon = y => { y = Math.round(y); if (y !== hz0) { hz0 = y; heroEl.style.setProperty('--hz', y + 'px'); edgeAt(0, y / heroEl.offsetHeight, y); } };
  // the close: the same table and backdrop, quieter
  const closeSec = document.querySelector('.close'); let closeL = null, hz1 = -1;
  const closeLight = () => { const H = closeSec.getBoundingClientRect(), S = closeScene.getBoundingClientRect(); if (!close.box) return [H.width * .7, H.height * .5, 400, H.height * .5]; const L = close.lightCenter(), b = close.box; const rem = parseFloat(getComputedStyle(document.documentElement).fontSize); return [L[0] + S.left - H.left, L[1] + S.top - H.top, L[2], Math.max(H.height * .06, b.y + S.top - H.top - 2.2 * rem)]; };
  K.world2 = new K.World(closeSec.querySelector('.world'), () => closeL || (closeL = closeLight()), { quiet: true });
  K.world2.onHorizon = y => { y = Math.round(y); if (y !== hz1) { hz1 = y; closeSec.style.setProperty('--hz', y + 'px'); edgeAt(1, y / closeSec.offsetHeight, y); } };
  new ResizeObserver(() => { closeL = null; K.world2.kick(); }).observe(closeSec);

  function setLang(lang) {
    const S = K.STR[lang], html = document.documentElement;
    html.lang = lang; html.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => { const v = S[el.dataset.i18n]; if (typeof v === 'string') el.textContent = v; });
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.querySelectorAll('[data-aria]').forEach(el => el.setAttribute('aria-label', S[el.dataset.aria]));
    document.querySelectorAll('[data-th]').forEach(el => { el.textContent = S.th[+el.dataset.th]; });
    K.lang = lang; hero.sync(); K.drawBokeh();
    secs.render(lang);
    requestAnimationFrame(() => { hero.layout(); close.layout(); secs.layout(); });
  }
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  setLang('en');
  K.setLang = setLang;

  // unwired buttons
  const toast = document.querySelector('.toast'); let tt = 0;
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-toast]')) return;
    toast.textContent = K.STR[K.lang || 'en'].toast; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2600);
  });

  if (document.fonts) document.fonts.ready.then(() => { hero.layout(); close.layout(); secs.layout(); });
  addEventListener('load', () => { hero.layout(); close.layout(); secs.layout(); });
})();

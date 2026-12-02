// Drives the Keelo hero (version 3: board -> clock -> phone, the move tape) and asserts its states.
// Usage: node tests/play.mjs [path/to/index.html]   (default: dist/index.html; set CHROME to use your own Chrome)
import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(process.argv[2] || path.join(here, '..', 'dist', 'index.html'));
const url = 'file://' + file;
let fails = 0;
const ok = (c, name, detail = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };

// typed here independently of the page
const FINAL = {
  c1: 'wK', d8: 'wR', g5: 'wB', a2: 'wP', b2: 'wP', c2: 'wP', e4: 'wP', f2: 'wP', g2: 'wP', h2: 'wP',
  e8: 'bK', e6: 'bQ', b8: 'bN', f8: 'bB', h8: 'bR', a7: 'bP', e5: 'bP', f7: 'bP', g7: 'bP', h7: 'bP',
};
const START = {   // after 14... Qe6 (ply 28)
  c1: 'wK', d1: 'wR', b3: 'wQ', b5: 'wB', g5: 'wB', a2: 'wP', b2: 'wP', c2: 'wP', e4: 'wP', f2: 'wP', g2: 'wP', h2: 'wP',
  e8: 'bK', e6: 'bQ', d7: 'bR', h8: 'bR', f8: 'bB', f6: 'bN', a7: 'bP', e5: 'bP', f7: 'bP', g7: 'bP', h7: 'bP',
};
const PLIES = ['Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#'];          // 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#
const METER = ['93%', '93%', 'M2', 'M1', 'M1', '#'];              // Stockfish: 93.0 %, 93.4 %, mate in 2, 1, 1, mated
const SCREEN = ['15+10', 'CHECK', null, 'CHECK', null, '1-0'];    // the clock's middle screen at the stops that matter
const NAMES = ['Noa L.', 'Itai M.', 'נועה ל׳', 'איתי מ׳'];
const same = (a, b) => { const ka = Object.keys(a).sort(), kb = Object.keys(b).sort(); return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]); };
const diff = (a, b) => { const out = []; new Set([...Object.keys(a), ...Object.keys(b)]).forEach(k => { if (a[k] !== b[k]) out.push(`${k}: got ${a[k] || '-'} want ${b[k] || '-'}`); }); return out.slice(0, 6).join(', '); };

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
const open = async (vp, opts = {}) => { const p = await b.newPage({ viewport: vp, ...opts }); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(700); return p; };
const p = await open({ width: 1440, height: 900 });

const board = pg => pg.evaluate(() => { const m = {}; document.querySelectorAll('.hero .pc').forEach(el => { if (el.dataset.gone === '0') m[el.dataset.sq] = el.dataset.piece; }); return m; });
const state = pg => pg.evaluate(() => {
  const c = document.querySelector('.hero .clock'), ph = document.querySelector('.hero .phone'), t = K.hero.tape.rects();
  const list = [...ph.querySelectorAll('.ph-list li')].map(li => [...li.children].map(s => s.textContent).join(' ').trim());
  const cur = document.querySelector('.tape-in .tm.cur');
  return { stop: K.hero.stop, g: K.hero.g, screen: c.querySelector('.lm').textContent, w: c.dataset.w, b: c.dataset.b, run: c.dataset.run,
    meter: document.querySelector('.hero .meter .ev-lab').textContent, meterAria: document.querySelector('.hero .meter .evbar').getAttribute('aria-label'),
    sheet: ph.classList.contains('done'), list, newest: (ph.querySelector('.ph-list .m.new') || {}).textContent || '',
    pill: { left: t.pill.left, right: t.pill.right, bottom: t.pill.bottom }, bead: { left: t.bead.left, right: t.bead.right, top: t.bead.top }, curIdx: cur ? +cur.dataset.i : -1,
    overlay: document.querySelector('#scene').classList.contains('m1'), playing: document.querySelector('[data-act=play]').getAttribute('aria-pressed') === 'true' };
});
const still = pg => pg.addStyleTag({ content: '.hero *, .hero *::before, .hero *::after { transition: none !important; }' });
const boxes = pg => pg.evaluate(() => { const r = s => { const q = document.querySelector(s).getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(v => Math.round(v * 10) / 10).join(','); }; return { caption: r('.hero .caption'), tape: r('.hero .tape'), copy: r('.hero .hero-copy'), scene: r('#scene') }; });

// 1. what left the hero, what is in it
const gone = await p.evaluate(names => { const h = document.querySelector('.hero'); return { card: !!h.querySelector('.card, .pchip, .ev-cap'), scrub: !!h.querySelector('input[type=range], .scrub, [data-act=back], [data-act=fwd], [data-act=restart], .count'), mchipNumbered: !!h.querySelector('.mate-chip'), names: names.filter(n => h.textContent.includes(n)), ctl: h.querySelectorAll('button.ctl').length, h1: [h.querySelector('.h1a').textContent, h.querySelector('.h1b').textContent], btns: [...h.querySelectorAll('.ctas .pill')].map(x => x.textContent), presale: h.querySelector('.presale').textContent }; }, NAMES);
ok(!gone.card && !gone.scrub && !gone.mchipNumbered, 'no broadcast card, no scrubber or step buttons, no numbered mate chips in the hero');
ok(gone.names.length === 0, 'no player names in the hero', gone.names.join(', '));
ok(gone.ctl === 1, 'one transport control: the pause / play button', String(gone.ctl));
ok(gone.h1[0] === 'Your Board,' && gone.h1[1] === 'Our Technology', 'the headline breaks after the comma', JSON.stringify(gone.h1));
const S0 = await p.evaluate(() => K.STR.en);
ok(gone.btns.join('|') === 'Order now|Book a demo' && gone.presale.includes(S0.presale) && gone.presale.includes(S0.presale_delivery) && /\$60/.test(S0.presale), 'buttons "Order now" / "Book a demo" and the presale line (S.presale, S.presale_delivery)', `${gone.btns.join(' | ')} · ${gone.presale}`);

// 2. attract mode: the chain, live
ok((await state(p)).playing, 'attract mode is playing on load');
ok(same(await board(p), START) && (await state(p)).stop === 0, 'starts from the position after 14... Qe6 (ply 28)', diff(await board(p), START));
const s0 = await state(p), box0 = await boxes(p);
ok(s0.screen === '15+10' && (s0.w === '08:41' || s0.w === '08:40') && s0.b === '06:12', 'at rest the clock reads 08:41, 15+10, 06:12', `${s0.w} ${s0.screen} ${s0.b}`);
ok(s0.run === 'w', 'White to move: White\'s paddle is up', s0.run);
// record, frame by frame, when each move's chip appears at the camera head and when it lands in the phone's list
await p.evaluate(() => {
  const L = window.__chain = { seen: {}, landed: {} }, t0 = performance.now();
  const tick = () => {
    const head = document.querySelector('.hero .clock .head').getBoundingClientRect(), hx = head.left + head.width / 2, hy = head.top + head.height / 2;
    document.querySelectorAll('.hero .mchip').forEach(c => {
      const ply = +c.dataset.ply; if (!ply || +c.style.opacity < .5) return;
      const r = c.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - hx, r.top + r.height / 2 - hy);
      if (!L.seen[ply]) L.seen[ply] = { t: performance.now() - t0, d: Math.round(d), txt: c.textContent };
    });
    const nw = document.querySelector('.hero .ph-list .m.new'), n = K.hero.landed + 28;
    if (nw && n > 28 && !L.landed[n]) L.landed[n] = { t: performance.now() - t0, txt: nw.textContent };
    if (!L.landed[33]) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
await p.waitForFunction(() => K.hero.stop === 5, null, { timeout: 40000, polling: 'raf' });
const gMate = await p.evaluate(() => K.hero.g);
ok(gMate >= 9.6 && gMate < 9.9, 'the mate lands at 9.6 s of the timeline', `timeline ${gMate.toFixed(2)} s`);
await p.waitForFunction(() => document.querySelector('.hero .clock .lm').textContent === '1-0' && document.querySelector('.hero .phone').classList.contains('done'), null, { timeout: 20000, polling: 'raf' });
const chain = await p.evaluate(() => window.__chain);
const order = [29, 30, 31, 32, 33].map(ply => ({ ply, seen: chain.seen[ply], landed: chain.landed[ply] }));
ok(order.every(o => o.seen && o.seen.d < 60), 'each move\'s chip appears at the camera head (px from the head\'s centre)', JSON.stringify(order.map(o => o.seen && o.seen.d)));
ok(order.every((o, i) => o.seen && o.landed && o.seen.t <= o.landed.t && (!i || order[i - 1].landed.t < o.landed.t) && o.landed.txt === PLIES[i] && o.seen.txt.includes(PLIES[i].slice(1))), 'each chip lands in the phone\'s list after it appears, in order (15. Bxd7+ ... 17. Rd8#)', JSON.stringify(order.map(o => [o.ply, o.seen && o.seen.txt, o.landed && o.landed.txt])));
const fin = await state(p);
ok(same(await board(p), FINAL), 'final position is exactly the brief\'s', diff(await board(p), FINAL));
ok(fin.list[fin.list.length - 1] === '17. Rd8#' && fin.newest === 'Rd8#', 'the phone\'s list ends with 17. Rd8#', fin.list.slice(-2).join(' | '));
ok(fin.screen === '1-0' && fin.run === 'none', 'at the end the clock reads 1-0 and both paddles are level', `${fin.screen} ${fin.run}`);
const t1 = await state(p); await p.waitForTimeout(1500); const t2 = await state(p);
ok(t1.w === t2.w && t1.b === t2.b, 'both timers stop at mate', `${t2.w} ${t2.b}`);
const box5 = await boxes(p);
ok(JSON.stringify(box0) === JSON.stringify(box5), 'nothing outside the scene moves during a loop (copy, caption, tape and scene boxes)', JSON.stringify([box0, box5]));
await p.waitForFunction(() => K.hero.stop === 0, null, { timeout: 25000 });
ok((await p.evaluate(() => K.hero.g)) < 2, 'holds, then soft-resets to the start');

// 3. pause freezes everything, play resumes
await p.click('[data-act=play]');
const snap = () => p.evaluate(() => ({ g: K.hero.g, clock: document.querySelector('.hero .clock').dataset.w + document.querySelector('.hero .clock').dataset.b, chips: [...document.querySelectorAll('.hero .mchip')].map(c => c.style.transform + c.style.opacity).join('|'), list: document.querySelector('.hero .ph-list').textContent, tape: document.querySelector('.tape-in').style.transform, board: [...document.querySelectorAll('.hero .pc')].map(e => e.style.transform).join('|') }));
const pa = await snap(); await p.waitForTimeout(2500); const pb = await snap();
ok(!(await state(p)).playing && JSON.stringify(pa) === JSON.stringify(pb), 'pause freezes everything (timeline, clock, chips, phone, tape, pieces)', `g ${pa.g.toFixed(2)} -> ${pb.g.toFixed(2)}`);
await p.click('[data-act=play]'); await p.waitForTimeout(1500);
ok((await state(p)).playing && (await p.evaluate(() => K.hero.g)) > pb.g + .3, 'play resumes');
await p.evaluate(() => { document.activeElement && document.activeElement.blur(); scrollTo(0, 0); });
await p.keyboard.press('Space'); await p.waitForTimeout(300);
ok(!(await state(p)).playing, 'Space pauses');
await p.keyboard.press('Space'); await p.waitForTimeout(300);
ok((await state(p)).playing, 'Space plays');

// 4. every stop: meter, clock, sheet, tape (transitions off so each stop's end state is read)
const st = await still(p);
const bad = { meter: [], screen: [], sheet: [], tape: [] };
for (let k = 0; k <= 5; k++) {
  await p.evaluate(k => { K.hero.pause(); K.hero.seek(k); }, k); await p.waitForTimeout(300);
  const s = await state(p);
  if (s.meter !== METER[k]) bad.meter.push(`${k}: ${s.meter}`);
  if (SCREEN[k] && s.screen !== SCREEN[k]) bad.screen.push(`${k}: ${s.screen}`);
  if (s.sheet !== (k === 5)) bad.sheet.push(`${k}: ${s.sheet}`);
  const mid = (s.pill.left + s.pill.right) / 2, bx = (s.bead.left + s.bead.right) / 2;
  if (s.curIdx !== 27 + k || Math.abs(mid - bx) > 2 || s.bead.top < s.pill.bottom - 2) bad.tape.push(`${k}: idx ${s.curIdx} pill ${mid.toFixed(0)} bead ${bx.toFixed(0)}`);
}
ok(!bad.meter.length, 'the meter reads 93%, 93%, M2, M1, M1, # at the six stops', bad.meter.join(' ; '));
ok(!bad.screen.length, 'the middle screen reads 15+10 at rest, CHECK on the two checks, 1-0 at the end', bad.screen.join(' ; '));
ok(!bad.sheet.length, 'the result sheet is on the phone only at the end', bad.sheet.join(' ; '));
ok(!bad.tape.length, 'the tape\'s lime pill is on the current move at every stop and the bead is under it', bad.tape.join(' ; '));
await p.evaluate(() => K.hero.seek(0)); await p.waitForTimeout(200);
ok(/Engine evaluation: White 93%/.test((await state(p)).meterAria), 'the meter has an accessible name in words', (await state(p)).meterAria);
// the information chips
const ich = await p.evaluate(() => {
  const R = e => e.getBoundingClientRect(), H = R(document.querySelector('.hero'));
  const chips = [...document.querySelectorAll('.hero .ichip')].map(R), avoid = [R(document.querySelector('#board3d')), ...K.hero.clock.screenRects(), R(document.querySelector('.hero .ph-screen'))];
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  return { n: chips.length, inside: chips.every(c => c.left >= H.left && c.right <= H.right && c.top >= H.top && c.bottom <= H.bottom), clash: chips.some(c => avoid.some(a => hit(c, a))), apart: chips.every((c, i) => chips.every((d, j) => i === j || !hit(c, d))), lead: document.querySelectorAll('.hero .chain-svg .leads circle').length };
});
ok(ich.n === 3 && ich.inside && !ich.clash && ich.apart && ich.lead === 3, 'three information chips, inside the hero, each with a leader and ring, apart, clear of the board, the clock\'s screens and the phone\'s screen', JSON.stringify(ich));
// the move chips: never more than one docked, none on the clock's arm or head, the information chips or the phone's screen
const chipRule = pg => pg.evaluate(() => {
  const R = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const vis = [...document.querySelectorAll('.hero .mchip')].filter(c => +c.style.opacity > .05);
  const avoid = [['arm', R(document.querySelector('.hero .clock .arm'))], ['head', R(document.querySelector('.hero .clock .head'))], ['phone screen', R(document.querySelector('.hero .ph-screen'))], ...[...document.querySelectorAll('.hero .ichip')].map((e, i) => ['info chip ' + (i + 1), R(e)])];
  const bad = [];
  vis.forEach(c => { const r = R(c); avoid.forEach(([n, b]) => { if (n === 'arm') return; if (hit(r, b)) bad.push(c.textContent + ' on ' + n); }); });
  // the arm: its post and its beam (the svg paths), not the empty box under the beam
  const armPaths = [...document.querySelectorAll('.hero .clock .arm > path')].slice(0, 2).map(R);
  vis.forEach(c => { const r = R(c); armPaths.forEach(b => { if (hit(r, b)) bad.push(c.textContent + ' on arm'); }); });
  return { docked: vis.filter(c => c.classList.contains('landed')).length, bad, dirs: vis.map(c => getComputedStyle(c).direction) };
});
const chipBad = [];
for (let k = 1; k <= 5; k++) { await p.evaluate(k => { K.hero.seek(k); }, k); await p.waitForTimeout(150); const c = await chipRule(p); if (c.docked > 1 || c.bad.length) chipBad.push(`stop ${k}: docked ${c.docked} ${c.bad.join(', ')}`); }
// mid-flight: the instant the next chip lands, the old one is still docked, and 0.3 s later it is gone
await p.evaluate(() => { K.hero.g = K.HERO_T.LEAD + K.HERO_T.STEP * 2 + K.HERO_T.LAND + .3; K.hero.render(false); }); await p.waitForTimeout(100);
const mid = await chipRule(p); if (mid.docked > 1) chipBad.push('after a landing: ' + mid.docked + ' docked');
ok(!chipBad.length, 'one chip travelling, at most one docked; no chip on the clock\'s arm or head, the information chips or the phone\'s screen (stops 1..5, English)', chipBad.join(' ; '));
// the phone's title is not cut
const title = await p.evaluate(() => { const t = document.querySelector('.hero .ph-title'); return { sw: t.scrollWidth, cw: t.clientWidth, sh: t.scrollHeight, ch: t.clientHeight, px: parseFloat(getComputedStyle(t).fontSize) }; });
ok(title.sw <= title.cw && title.sh <= title.ch + 1 && title.px >= 11, 'the phone\'s title line shows in full (not under 11 px)', JSON.stringify(title));
// the place: the table's far edge above the board's far edge and below the information chips' bottom; the park above it is a picture
const place = await p.evaluate(() => {
  const H = document.querySelector('.hero').getBoundingClientRect(), edge = parseFloat(getComputedStyle(document.querySelector('.hero')).getPropertyValue('--hz')) + H.top;
  const board = document.querySelector('#board3d .wood').getBoundingClientRect(), chips = Math.max(...[...document.querySelectorAll('.hero .ichip')].map(e => e.getBoundingClientRect().bottom));
  const c = document.querySelector('.hero .bokeh'), k = c.width / c.clientWidth, x = c.getContext('2d'), e = edge - H.top;
  const at = (fx, fy) => [...x.getImageData(Math.round(c.width * fx), Math.round(e * fy * k), 1, 1).data].slice(0, 3);
  const pts = [at(.62, .12), at(.62, .44), at(.62, .86)];   // trees, water, lawn (the picture's bands, bottom on the edge)
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  return { edge: Math.round(edge), boardTop: Math.round(board.top), chips: Math.round(chips), pts, d: [dist(pts[0], pts[1]), dist(pts[1], pts[2]), dist(pts[0], pts[2])] };
});
ok(place.edge < place.boardTop && place.edge > place.chips, 'the table\'s far edge is above the board\'s far edge and below the information chips', JSON.stringify({ edge: place.edge, board: place.boardTop, chips: place.chips }));
ok(place.d.every(v => v > 24), 'the park above the edge is a picture, not one flat colour (trees, water and lawn differ)', JSON.stringify(place.pts));
await st.evaluate(n => n.remove());

// 5. Hebrew
await p.click('[data-lang=he]'); await p.waitForTimeout(600);
const he = await p.evaluate(() => ({ dir: document.documentElement.dir, h1: [document.querySelector('.h1a').textContent, document.querySelector('.h1b').textContent], over: document.documentElement.scrollWidth - document.documentElement.clientWidth, tape: getComputedStyle(document.querySelector('.tape')).direction, phone: document.querySelector('.hero .phone').getAttribute('aria-label') }));
ok(he.dir === 'rtl' && he.h1[0] === 'הלוח שלכם,' && he.h1[1] === 'הטכנולוגיה שלנו', 'Hebrew: dir=rtl and the headline breaks after the comma', he.h1.join(' / '));
ok(he.tape === 'ltr' && he.phone === 'המשחק באפליקציית Keelo' && he.over <= 1, 'Hebrew: the tape stays left-to-right, the phone is named in Hebrew, no overflow', `${he.tape} | ${he.phone} | ${he.over}`);
const mir = await p.evaluate(() => { const bad = []; document.querySelectorAll('.clock-slot .clock, .close-clock .clock').forEach(svg => { svg.querySelectorAll('.rd').forEach(el => { let neg = false, n = el; while (n && n !== svg.parentNode) { const t = getComputedStyle(n).transform; if (t && t !== 'none') { const m = new DOMMatrixReadOnly(t); if (m.a < 0) neg = !neg; } n = n.parentNode; } if (neg) bad.push(el.getAttribute('class')); }); }); return bad; });
ok(mir.length === 0, 'Hebrew: no readable part of the clock is mirrored', mir.slice(0, 4).join(' | '));
const armT = await p.evaluate(() => { const lens = document.querySelector('.hero .clock .lens').getBoundingClientRect(), body = document.querySelector('.hero .clock .face').getBoundingClientRect(), bd = document.querySelector('#board3d').getBoundingClientRect(); return { lens: Math.round(lens.left), mid: Math.round((body.left + body.right) / 2), board: Math.round((bd.left + bd.right) / 2) }; });
ok((armT.lens - armT.mid) * (armT.board - armT.mid) > 0, 'Hebrew: the camera arm leans towards the board', JSON.stringify(armT));
const heStill = await still(p);
const heChips = [];
for (let k = 1; k <= 5; k++) { await p.evaluate(k => { K.hero.pause(); K.hero.seek(k); }, k); await p.waitForTimeout(150); const c = await chipRule(p); if (c.docked > 1 || c.bad.length || c.dirs.some(d => d !== 'ltr')) heChips.push(`stop ${k}: ${c.dirs.join(',')} docked ${c.docked} ${c.bad.join(', ')}`); }
const heTxt = await p.evaluate(() => [...document.querySelectorAll('.hero .mchip')].filter(c => +c.style.opacity > .05).map(c => c.textContent));
ok(!heChips.length && heTxt.every(t => /^\d+\.+/.test(t)), 'Hebrew: the move chips read left-to-right ("17. Rd8#"), one docked at most, clear of the arm, head, chips and screen', heChips.concat(heTxt).join(' ; '));
await heStill.evaluate(n => n.remove());
await p.click('[data-lang=en]'); await p.waitForTimeout(400);

// 6. the scene never overlaps the copy (2rem clear), never leaves the hero, never touches the tape
const overlap = q => q.evaluate(() => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), H = document.querySelector('.hero').getBoundingClientRect();
  const R = r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  const union = (...rs) => rs.reduce((a, c) => ({ l: Math.min(a.l, c.l), t: Math.min(a.t, c.t), r: Math.max(a.r, c.r), b: Math.max(a.b, c.b) }));
  const text = el => { const rg = document.createRange(); rg.selectNodeContents(el); return union(R(el.getBoundingClientRect()), R(rg.getBoundingClientRect())); };
  const copy = { headline: text(document.querySelector('.hero h1')), sub: text(document.querySelector('.hero .sub')), presale: text(document.querySelector('.hero .presale')) };
  document.querySelectorAll('.hero .ctas .pill').forEach((e, i) => (copy['button ' + (i + 1)] = R(e.getBoundingClientRect())));
  const sc = document.querySelector('#scene');
  const scene = { board: union(R(sc.querySelector('.board-slot').getBoundingClientRect()), R(sc.querySelector('.board3d').getBoundingClientRect()), R(sc.querySelector('.hud .brk').getBoundingClientRect())), meter: union(R(sc.querySelector('.meter').getBoundingClientRect()), R(sc.querySelector('.meter-lab').getBoundingClientRect()), R(sc.querySelector('.meter .ev-lab').getBoundingClientRect())), clock: R(sc.querySelector('.clock').getBoundingClientRect()), phone: R(sc.querySelector('.phone').getBoundingClientRect()) };
  sc.querySelectorAll('.ichip').forEach((e, i) => (scene['chip ' + (i + 1)] = R(e.getBoundingClientRect())));
  const tape = R(document.querySelector('.hero .hero-bar').getBoundingClientRect());
  const hit = (a, b, m) => a.l < b.r + m && b.l < a.r + m && a.t < b.b + m && b.t < a.b + m;
  const inside = a => a.l >= H.left - .5 && a.r <= H.right + .5 && a.t >= H.top - .5 && a.b <= H.bottom + .5;
  const bad = [];
  for (const [sn, s] of Object.entries(scene)) {
    for (const [cn, c] of Object.entries(copy)) if (hit(s, c, 2 * rem - .5)) bad.push(`${sn} within 2rem of ${cn}`);
    if (hit(s, tape, 0)) bad.push(`${sn} touches the tape`);
    if (!inside(s)) bad.push(`${sn} leaves the hero`);
  }
  for (const [cn, c] of Object.entries(copy)) if (!inside(c)) bad.push(`${cn} leaves the hero`);
  return bad;
});
const sizes = [[1280, 720], [1366, 768], [1440, 900], [1536, 864], [1680, 1050], [1920, 1080], [2560, 1440], [3840, 2160]];
const ovBad = [], fold = [], chipSizes = [];
for (const [lang, list] of [['en', sizes], ['he', [[1440, 900], [1920, 1080]]]]) {
  for (const [w, h] of list) {
    const q = await open({ width: w, height: h });
    if (lang === 'he') { await q.click('[data-lang=he]'); await q.waitForTimeout(400); }
    for (const k of [0, 3, 5]) { await q.evaluate(k => { K.hero.pause(); K.hero.seek(k); }, k); await q.waitForTimeout(350); (await overlap(q)).forEach(x => ovBad.push(`${lang} ${w}x${h} stop ${k}: ${x}`)); if (k && w <= 2560) { const c = await chipRule(q); if (c.docked > 1 || c.bad.length || c.dirs.some(d => d !== 'ltr')) chipSizes.push(`${lang} ${w}x${h} stop ${k}: docked ${c.docked} ${c.bad.join(', ')}`); } }
    if (lang === 'en' && [1440, 1920].includes(w)) fold.push([`${w}x${h}`, Math.round(await q.evaluate(() => document.querySelector('.hero .tape').getBoundingClientRect().bottom)), h]);
    await q.close();
  }
}
ok(!ovBad.length, 'at 1280x720 .. 3840x2160 (and Hebrew at 1440 and 1920) board, meter, clock, phone and chips stay 2rem clear of the copy, inside the hero and off the tape', ovBad.slice(0, 5).join(' | '));
ok(!chipSizes.length, 'the move chips stay clear of the arm, head, information chips and phone screen from 1280 to 2560 wide, English and Hebrew (stops 3 and 5)', chipSizes.slice(0, 4).join(' | '));
ok(fold.every(f => f[1] <= f[2]), 'the tape is inside the first screen at 1440x900 and 1920x1080', fold.map(f => f[0] + ' ' + f[1]).join(', '));

// 7. phones
for (const w of [390, 360]) {
  const m = await open({ width: w, height: 800 }, { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const r = await m.evaluate(() => {
    const clock = document.querySelector('.hero .clock').getBoundingClientRect(), bd = document.querySelector('#board3d').getBoundingClientRect(), out = [], hero = document.querySelector('.hero');
    hero.querySelectorAll('*').forEach(el => {
      if (el.closest('svg')) return;
      if (![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim().length > 0)) return;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || !el.getClientRects().length) return;
      const k0 = el.offsetHeight ? el.getBoundingClientRect().height / el.offsetHeight : 1, k = k0 < .9 ? k0 : 1, px = parseFloat(cs.fontSize) * k; // < .9: a scaled layer (the 2x board), not offsetHeight's rounding
      if (px < 11) out.push(el.className + ' ' + px.toFixed(1));
    });
    hero.querySelectorAll('svg.clock text').forEach(t => { const svg = t.ownerSVGElement, k = svg.getBoundingClientRect().width / 520, px = parseFloat(getComputedStyle(t).fontSize) * k; if (t.textContent.trim() && px < 11) out.push('clock ' + t.getAttribute('class') + ' ' + px.toFixed(1)); });
    return { clockTop: Math.round(clock.top), boardTop: Math.round(bd.top), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, tiny: out };
  });
  ok(r.clockTop < r.boardTop, `phone ${w}: the clock stands above the board`, `clock ${r.clockTop}, board ${r.boardTop}`);
  ok(r.over <= 1, `phone ${w}: no sideways overflow`, 'overflow ' + r.over);
  ok(!r.tiny.length, `phone ${w}: nothing in the hero under 11 px (HTML and the clock's own text)`, r.tiny.slice(0, 5).join(' | '));
  if (w === 390) {
    const at = async k => { await m.evaluate(k => { K.hero.pause(); K.hero.seek(k); }, k); await m.waitForTimeout(1200); return m.evaluate(() => { const r = s => { const q = document.querySelector(s).getBoundingClientRect(); return [q.top + scrollY, q.height].map(Math.round).join(','); }; return { scene: r('#scene'), tape: r('.hero .tape'), copy: r('.hero .hero-copy'), y: scrollY }; }); };
    const a0 = await at(0), a5 = await at(5);
    ok(JSON.stringify(a0) === JSON.stringify(a5), 'phone: the page does not jump during a loop', JSON.stringify([a0, a5]));
  }
  await m.close();
}

// 8. reduced motion: the finished state, still
const rm = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' });
const r1 = await state(rm); await rm.waitForTimeout(1500); const r2 = await state(rm);
ok(r1.screen === '1-0' && r1.sheet && r1.meter === '#' && r1.curIdx === 32 && same(await board(rm), FINAL) && r1.overlay, 'reduced motion: the finished state (mate on the board, 1-0, the result sheet, the meter at #, the tape at its last move)', JSON.stringify([r1.screen, r1.sheet, r1.meter, r1.curIdx]));
ok(r1.g === r2.g && !r1.playing, 'reduced motion: nothing plays');
await rm.close();

ok(!errs.length, 'no page errors during the run', errs.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} assertion(s) FAILED` : '\nPLAY: ALL ASSERTIONS PASS');
await b.close(); process.exit(fails ? 1 : 0);

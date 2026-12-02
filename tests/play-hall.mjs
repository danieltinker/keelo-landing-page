// Drives the hall ("One screen for the whole hall", version 3) and asserts the checks of the brief's section 5.
// Usage: node play-hall.mjs [path/to/keelo-hall.html]
import { chromium } from 'playwright';
import path from 'path'; import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(process.argv[2] || path.join(here, '..', 'dist', 'index.html'));
const url = 'file://' + file;
let fails = 0;
const ok = (c, name, detail = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };

// typed here independently of the page
const BASE = { 1: 1642, 2: 1598, 3: 1811, 4: 1790, 5: 1705, 6: 1688, 7: 1523, 8: 1560, 9: 1934, 10: 1902, 11: 1477, 12: 1466, 13: 2014, 14: 1986, 15: 1381, 16: 1402, 17: 1620, 18: 1655, 19: 1749, 20: 1731, 21: 1299, 22: 1334, 23: 1867, 24: 1845 };
const EN = ['Noa L.', 'Itai M.', 'Shira B.', 'Guy O.', 'Lior C.', 'Yonatan S.', 'Maya P.', 'Uri L.', 'Roni K.', 'Amit G.', 'Dana R.', 'Adam G.', 'Tamar S.', 'Ido M.', 'Ella D.', 'Omer N.', 'Hila T.', 'Boaz S.', 'Keren A.', 'Ziv G.', 'Paz K.', 'Roy L.', 'Vered S.', 'Chen B.'];
const HE = ['נועה ל׳', 'איתי מ׳', 'שירה ב׳', 'גיא א׳', 'ליאור ח׳', 'יונתן ש׳', 'מאיה פ׳', 'אורי ל׳', 'רוני כ׳', 'עמית ג׳', 'דנה ר׳', 'אדם ג׳', 'תמר ש׳', 'עידו מ׳', 'אלה ד׳', 'עומר נ׳', 'הילה ט׳', 'בועז ס׳', 'קרן א׳', 'זיו ג׳', 'פז כ׳', 'רועי ל׳', 'ורד ש׳', 'חן ב׳'];
const RESULTS = ['1–0', '½–½', '0–1', '1–0', '½–½', '0–1', '1–0', '½–½', '1–0', '0–1', '½–½', '1–0'];
const START = [6, 8, 5, 9, 7, 4, 10, 6];
const sc = r => (r === '1–0' ? 1 : r === '0–1' ? 0 : .5);
const elo = (ra, rb, s) => { const ea = 1 / (1 + Math.pow(10, (rb - ra) / 400)); const d = Math.round(32 * (s - ea)); return [d, -d]; };
const r1 = id => { const n = Math.ceil(id / 2); return n <= 5 ? 1 : n <= 7 ? .5 : 0; };
const ptsTxt = x => (Math.floor(x) || (x % 1 ? '' : '0')) + (x % 1 ? '½' : '');
const dTxt = d => (d > 0 ? '▲+' + d : '▼−' + Math.abs(d));
// the standings, worked out here: points (round 1 + this round once finished), then rating (the new one once finished)
function standings(finished) {
  const pts = {}, rat = {};
  for (let id = 1; id <= 24; id++) { pts[id] = r1(id); rat[id] = BASE[id]; }
  finished.forEach(n => { const w = 2 * n - 1, b = 2 * n, s = sc(RESULTS[n - 1]), [dw, db] = elo(BASE[w], BASE[b], s); pts[w] += s; pts[b] += 1 - s; rat[w] += dw; rat[b] += db; });
  return Object.keys(pts).map(Number).sort((a, b) => pts[b] - pts[a] || rat[b] - rat[a] || a - b).slice(0, 12).map(id => ({ id, name: EN[id - 1], pts: ptsTxt(pts[id]), rating: rat[id] }));
}
// positions from the page's K.LINES, applied here
const START_POS = () => { const m = {}, back = 'RNBQKBNR'; for (let i = 0; i < 8; i++) { const f = 'abcdefgh'[i]; m[f + '1'] = 'w' + back[i]; m[f + '2'] = 'wP'; m[f + '7'] = 'bP'; m[f + '8'] = 'b' + back[i]; } return m; };
const posAt = (line, n) => { const m = START_POS(); for (let i = 0; i < n; i++) { const [a, b, , c] = line[i]; m[b] = m[a]; delete m[a]; if (c) { m[c[1]] = m[c[0]]; delete m[c[0]]; } } return m; };
const sanAt = (line, p) => { const i = p - 1; return (Math.floor(i / 2) + 1) + (i % 2 ? '… ' : '. ') + line[i][2]; };

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [], failed = [], ext = [];
const page = async (o = {}) => {
  const p = await b.newPage(Object.assign({ viewport: { width: 1440, height: 900 } }, o));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('requestfailed', r => failed.push(r.url().slice(0, 80))); p.on('request', r => { const u = r.url(); if (!/^(file|data|blob|about):/.test(u)) ext.push(u.slice(0, 80)); });
  await p.goto(url); await p.waitForTimeout(900); return p;
};
const toHall = (p, off = 0) => p.evaluate(off => { const e = document.getElementById('hall'); scrollTo({ top: e.getBoundingClientRect().top + scrollY + off, behavior: 'instant' }); }, off);
const prow = (p, n) => p.evaluate(n => { const li = document.querySelectorAll('.hv-pr')[n - 1]; const t = s => [...li.querySelectorAll(s)].map(e => e.textContent.trim()); return { names: t('.hv-nm'), rn: t('.hv-rn').map(Number), dl: t('.hv-dl'), res: li.querySelector('.hv-res').textContent.trim(), fin: li.classList.contains('fin'), on: li.classList.contains('on') }; }, n);
const stand = p => p.evaluate(() => [...document.querySelectorAll('.hv-srows .hv-sr')].map(li => ({ id: +li.dataset.p, name: li.querySelector('.hv-nm').textContent, rating: +li.querySelector('.hv-rt').textContent, pts: li.querySelector('.hv-pt b').textContent })));
const STRS = await (async () => { const p = await page(); const s = await p.evaluate(() => ({ en: K.STR.en, he: K.STR.he, lines: K.LINES })); await p.close(); return s; })();
const LINES = STRS.lines;

// ---------------- no evaluation, in both languages
{
  const p = await page();
  for (const lang of ['en', 'he']) {
    await p.evaluate(l => K.setLang(l), lang); await p.waitForTimeout(300);
    const S = STRS[lang], words = [S.eval_label, S.eval_mate, S.eval_mate_in.split('{n}')[0].trim(), 'Mate in'];
    const r = await p.evaluate(words => {
      const h = document.getElementById('hall');
      const old = [...h.querySelectorAll('*')].filter(e => /(^|\s)(hl-ev|hl-trk|hl-pc|hl-disc|hl-mev|hf-ev|hf-num|evbar|ev-[a-z]+)(\s|$)/.test(e.getAttribute('class') || '')).length;
      const text = h.textContent + ' ' + [...h.querySelectorAll('[aria-label],[title],[alt]')].map(e => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('alt')].join(' ')).join(' ');
      const tokens = text.split(/[\s.,:;!?()׳"'·–—\-]+/);
      const hits = words.filter(w => (w.includes(' ') ? text.includes(w) : tokens.includes(w)));
      return { old, pct: text.includes('%'), hits };
    }, words);
    ok(r.old === 0 && !r.pct && !r.hits.length, `no evaluation in the hall (${lang}): no old evaluation classes, no "%", none of the evaluation words`, `classes ${r.old}, % ${r.pct}, words ${r.hits.join(' | ')}`);
  }
  await p.close();
}

// ---------------- the bar, the cards, the camera pictures, fast-forward (the hall stays out of view: nothing moves by itself)
{
  const p = await page();
  const S = STRS.en;
  const bar = await p.evaluate(() => ({ ev: document.querySelector('.hv-ev').textContent, round: document.querySelector('.hv-round').textContent, done: document.querySelector('.hv-done').textContent.replace(/\s+/g, ' ').trim(), clock: document.querySelector('.hv-clock').textContent, dir: document.querySelector('.hv-clock').closest('[dir]').getAttribute('dir'), k: K.hall.clock() }));
  const want = S.hall_done.replace('{a}', 3).replace('{b}', 12);
  ok(bar.ev === S.demo_event && bar.round === S.hall_round && bar.done === want, 'bar: event, round, games finished at load', `"${bar.ev}" | "${bar.round}" | "${bar.done}"`);
  ok(bar.clock === '25:00' && bar.k === 1500 && bar.dir === 'ltr', 'bar: the clock starts at 25:00, left-to-right', `${bar.clock} (${bar.k} s), dir ${bar.dir}`);

  const cards = await p.evaluate(() => [...document.querySelectorAll('.hv-card')].map(c => { const a = c.querySelector('.hv-cam').getBoundingClientRect(), d = c.querySelector('.hv-dig').getBoundingClientRect(); return { cw: a.width, ch: a.height, dw: d.width, dh: d.height }; }));
  ok(cards.length === 8, 'eight cards on the wall', String(cards.length));
  const geo = cards.map(c => ({ same: Math.abs(c.ch - c.dh) <= 1, cam: Math.abs(c.cw / c.ch / (16 / 9) - 1) <= .02, sq: Math.abs(c.dw / c.dh - 1) <= .02 }));
  ok(geo.every(g => g.same && g.cam && g.sq), 'every card: camera and digital board the same height (1 px), camera 16 : 9 and board square (2 %)', cards.map(c => `${c.cw.toFixed(1)}x${c.ch.toFixed(1)}|${c.dw.toFixed(1)}`).slice(0, 3).join(' '));

  // the digital boards: every square of boards 1-8, and three named squares on boards 1, 4, 7, against K.LINES applied here
  const boardsNow = () => p.evaluate(() => [...document.querySelectorAll('.hv-card .hv-dig svg')].map(svg => { const m = {}; svg.querySelectorAll('.pcs use').forEach(u => { const f = Math.round(+u.getAttribute('x') - .06), r = 7 - Math.round(+u.getAttribute('y') + .06); m['abcdefgh'[f] + (r + 1)] = (u.classList.contains('pw') ? 'w' : 'b') + u.getAttribute('href').slice(-1); }); return m; }));
  const st0 = (await p.evaluate(() => K.hall.state())).slice(4); // boards 5-12, the wall's order
  const LW = LINES.slice(4);
  ok(st0.every((s, i) => s.ply === START[i] && !s.res), 'boards 5-12 are in play and start at plies 6, 8, 5, 9, 7, 4, 10, 6', st0.map(s => s.ply).join(','));
  const d0 = await boardsNow();
  const three = [[0, ['e4', 'e7', 'e5']], [3, ['g8', 'f6', 'c3']], [6, ['d5', 'c6', 'c4']]];
  const det = three.map(([i, sqs]) => { const want = posAt(LW[i], st0[i].ply); return sqs.map(s => `${i + 5}:${s}=${d0[i][s] || '-'}/${want[s] || '-'}`).join(' '); });
  const allSame = d0.every((m, i) => { const w = posAt(LW[i], st0[i].ply); return JSON.stringify(Object.entries(m).sort()) === JSON.stringify(Object.entries(w).sort()); });
  ok(three.every(([i, sqs]) => { const w = posAt(LW[i], st0[i].ply); return sqs.every(s => (d0[i][s] || '-') === (w[s] || '-')); }) && allSame, 'digital boards show the position of K.LINES at their ply (three squares on boards 5, 8, 11; and every square of all eight)', det.join(' | '));
  await p.waitForFunction(() => K.hall.cams().every(c => c.length > 0), null, { timeout: 5000 }).catch(() => {});
  const cams = await p.evaluate(() => K.hall.cams().map(c => c.length));
  ok(cams.every((n, i) => n === Object.keys(posAt(LW[i], st0[i].ply)).length), 'each camera picture holds as many standing pieces as its position', cams.join(','));

  await p.evaluate(() => K.hall.fastForward(8)); await p.waitForTimeout(150);
  const st1 = (await p.evaluate(() => K.hall.state())).slice(4), mv1 = await p.evaluate(() => [...document.querySelectorAll('.hv-card .hv-mv')].map(e => e.textContent));
  // a board already at the end of its line (board 7, ply 10) holds for one turn instead of moving: the brief's rule
  const exp = st0.map(s => (s.ply < 10 ? s.ply + 1 : s.ply));
  ok(st1.every((s, i) => s.ply === exp[i]), 'fastForward(8): every board advanced by one ply (board 11, at the end of its line, holds one turn as the rule says)', st1.map(s => s.ply).join(','));
  ok(mv1.every((t, i) => t === sanAt(LW[i], st1[i].ply)), 'fastForward(8): each card\'s last move matches the line', mv1.join(' | '));
  const d1 = await boardsNow(), c1 = await p.evaluate(() => K.hall.cams().map(c => c.length));
  ok(d1.every((m, i) => Object.keys(m).length === Object.keys(posAt(LW[i], st1[i].ply)).length && m[LW[i][st1[i].ply - 1][1]] === posAt(LW[i], st1[i].ply)[LW[i][st1[i].ply - 1][1]]) && c1.every((n, i) => n === Object.keys(posAt(LW[i], st1[i].ply)).length), 'after the moves: digital boards and camera pictures follow (piece counts, the moved piece on its square)');

  // the renderer on the start position: near pawn larger and lower than the far one; White to the right
  const geo2 = await p.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 864; cv.height = 485; const cam = new K.HallCam(cv); cam.bm = K.hall.cards[0].cam.bm; cam.set(K.initial(), null, false);
    const d = cam.drawn, at = s => d.find(q => q.sq === s), mx = c => { const a = d.filter(q => q.id[0] === c); return a.reduce((s, q) => s + q.x, 0) / a.length; };
    const px = cv.getContext('2d').getImageData(0, 0, 864, 485).data; let ink = 0; for (let i = 0; i < px.length; i += 4 * 97) if (px[i] + px[i + 1] + px[i + 2] < 120) ink++;
    return { n: d.length, a2: at('a2'), h2: at('h2'), a7: at('a7'), h7: at('h7'), wx: mx('w'), bx: mx('b'), ink };
  });
  ok(geo2.n === 32 && geo2.a2.h > geo2.h2.h && geo2.a2.y > geo2.h2.y && geo2.a7.h > geo2.h7.h && geo2.a7.y > geo2.h7.y, 'camera: a pawn on the near row (a-file) is drawn larger and lower than one on the far row (h-file)', `a2 h ${geo2.a2.h.toFixed(3)} y ${geo2.a2.y.toFixed(3)} / h2 h ${geo2.h2.h.toFixed(3)} y ${geo2.h2.y.toFixed(3)}`);
  ok(geo2.wx > geo2.bx && geo2.ink > 50, 'camera: at the start position White\'s pieces stand to the right (mean x), and the picture is drawn', `white ${geo2.wx.toFixed(3)}, black ${geo2.bx.toFixed(3)}, dark samples ${geo2.ink}`);

  // selection
  await p.evaluate(() => { K.hall.loop = () => {}; }); // keep still during the clicks
  await p.click('.hv-card[data-n="7"]'); await p.waitForTimeout(150);
  let s = await p.evaluate(() => ({ pr: document.querySelector('.hv-card[data-n="7"]').getAttribute('aria-pressed'), sel: K.hall.selected(), others: [...document.querySelectorAll('.hv-card[aria-pressed=true]')].length }));
  const r3 = await prow(p, 7);
  ok(s.pr === 'true' && s.sel === 7 && s.others === 1 && r3.on, 'pressing card 7 selects it (aria-pressed, selected() = 7) and marks pairing row 7', JSON.stringify(s));
  await p.click('.hv-card[data-n="7"]'); await p.waitForTimeout(150);
  s = await p.evaluate(() => ({ pr: document.querySelector('.hv-card[data-n="7"]').getAttribute('aria-pressed'), sel: K.hall.selected(), on: document.querySelectorAll('.hv-pr.on').length }));
  ok(s.pr === 'false' && s.sel === null && s.on === 0, 'pressing it again clears the selection', JSON.stringify(s));
  await p.click('.hv-pr:nth-child(9) button.hv-pn'); await p.waitForTimeout(150);
  s = await p.evaluate(() => ({ pr: document.querySelector('.hv-card[data-n="9"]').getAttribute('aria-pressed'), sel: K.hall.selected(), on: document.querySelector('.hv-pr:nth-child(9)').classList.contains('on') }));
  ok(s.pr === 'true' && s.sel === 9 && s.on, 'pressing pairing row 9\'s number selects card 9', JSON.stringify(s));
  await p.close();
}

// ---------------- pairings, results, standings; board 12 finishes
{
  const p = await page();
  const rows = await p.evaluate(() => document.querySelectorAll('.hv-prows .hv-pr').length);
  const a = await prow(p, 1), a5 = await prow(p, 5);
  ok(rows === 12 && a.names.join() === 'Noa L.,Itai M.' && a5.names.join() === 'Roni K.,Amit G.' && a5.rn.join() === '1934,1902' && !a5.fin, 'pairings: twelve rows; row 1 shows Noa L. and Itai M. (K.pairOf(1)); row 5, in play, Roni K. 1934 and Amit G. 1902 (K.pairOf(5))', `${rows} rows; ${a.names.join(' / ')} | ${a5.names.join(' / ')} ${a5.rn.join(' / ')}`);
  for (const n of [1, 2, 3]) {
    const r = await prow(p, n), w = 2 * n - 1, k = 2 * n, [dw, db] = elo(BASE[w], BASE[k], sc(RESULTS[n - 1]));
    ok(r.fin && r.res === RESULTS[n - 1] && r.rn[0] === BASE[w] + dw && r.rn[1] === BASE[k] + db && r.dl[0] === dTxt(dw) && r.dl[1] === dTxt(db), `pairings: row ${n} shows ${RESULTS[n - 1]} and the new ratings with their change (Elo here)`, `${r.res} ${r.rn.join(' ')} ${r.dl.join(' ')} want ${BASE[w] + dw} ${dTxt(dw)} / ${BASE[k] + db} ${dTxt(db)}`);
  }
  const chips0 = await p.evaluate(() => [...document.querySelectorAll('.hv-chip')].map(c => +c.dataset.n));
  ok(chips0.join() === '3,2,1', 'latest results at load: boards 3, 2, 1, newest first', chips0.join());
  const s0 = await stand(p), w0 = standings([1, 2, 3]);
  ok(s0.length === 12 && s0.every((r, i) => r.id === w0[i].id && r.rating === w0[i].rating && r.pts === w0[i].pts), 'standings before board 4: twelve rows by points then rating (worked out here)', s0.slice(0, 5).map(r => `${r.name} ${r.pts} ${r.rating}`).join(', '));
  await p.evaluate(() => K.hall.finish4()); await p.waitForTimeout(1000);
  const r12 = await prow(p, 4), [d12w, d12b] = elo(BASE[7], BASE[8], 1);
  const bar = await p.evaluate(() => document.querySelector('.hv-done').textContent.replace(/\s+/g, ' ').trim()), chips1 = await p.evaluate(() => [...document.querySelectorAll('.hv-chip')].map(c => +c.dataset.n));
  ok(r12.fin && r12.res === '1–0' && r12.rn[0] === BASE[7] + d12w && r12.rn[1] === BASE[8] + d12b, 'finish4(): row 4 shows 1–0 and the ratings rolled to their new values', `${r12.res} ${r12.rn.join(' ')}`);
  ok(bar === STRS.en.hall_done.replace('{a}', 4).replace('{b}', 12) && chips1[0] === 4, 'finish4(): the bar reads 4 of 12 and the latest results start with board 4', `"${bar}" | ${chips1.join(',')}`);
  const s1 = await stand(p), w1 = standings([1, 2, 3, 4]);
  ok(s1.every((r, i) => r.id === w1[i].id && r.rating === w1[i].rating && r.pts === w1[i].pts) && s1[2].id === 7 && s1[2].pts === '2', 'standings after board 4: re-ordered by points then rating; Maya P. (White on board 4) third with 2 points', s1.slice(0, 4).map(r => `${r.name} ${r.pts} ${r.rating}`).join(', '));
  // names, both languages
  for (const [lang, list] of [['en', EN], ['he', HE]]) {
    await p.evaluate(l => K.setLang(l), lang); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ names: [...document.querySelectorAll('#hall .hv-nm, #hall .hv-cw, #hall .hv-cb')].map(e => e.textContent.trim()), ev: document.querySelector('.hv-ev').textContent }));
    const bad = r.names.filter(n => !list.includes(n));
    ok(r.names.length >= 16 + 24 + 12 && !bad.length && r.ev === STRS[lang].demo_event, `every name in the hall (${lang}) is one of the 24 demo players; the event is S.demo_event`, `${r.names.length} names; bad: ${bad.slice(0, 3).join(', ')}; event "${r.ev}"`);
  }
  await p.close();
}

// ---------------- no name cut short, at every width, in both languages
{
  const bad = [];
  for (const w of [1920, 1440, 1300, 1180, 1100, 980, 800, 600, 390, 360]) {
    const p = await page(w < 760 ? { viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: w, height: 900 } });
    for (const lang of ['en', 'he']) {
      await p.evaluate(l => K.setLang(l), lang); await p.evaluate(() => K.hall.finish4()); await p.waitForTimeout(250);
      const r = await p.evaluate(() => [...document.querySelectorAll('#hall .hv-nm, #hall .hv-cw, #hall .hv-cb')].filter(e => e.getClientRects().length && !e.closest('.hv-chips')).map(e => {
        const box = e.closest('.hv-pr, .hv-sr, .hv-card'), r = e.getBoundingClientRect(), b = box.getBoundingClientRect(), cs = getComputedStyle(e);
        return { t: e.textContent, sw: e.scrollWidth, cw: e.clientWidth, ell: cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible', out: r.left < b.left - .5 || r.right > b.right + .5, boxOver: box.scrollWidth > box.clientWidth + 1 };
      }));
      r.filter(x => x.sw > x.cw || x.ell || x.out || x.boxOver).forEach(x => bad.push(`${w} ${lang} "${x.t}" ${x.sw}/${x.cw}${x.out ? ' outside its row' : ''}${x.boxOver ? ' row overflows' : ''}`));
    }
    await p.close();
  }
  ok(!bad.length, 'no name cut short: at 1920 to 360, EN and HE, every name in cards, pairings and standings shows in full (scrollWidth = clientWidth, no ellipsis, inside its row)', bad.slice(0, 4).join(' | '));
}

// ---------------- the clock in view; the rest of the page stays still while the hall plays
{
  const p = await page();
  const boxes = () => p.evaluate(() => { const h = document.getElementById('hall'); const out = []; let i = 0; document.querySelectorAll('body *').forEach(e => { if (h.contains(e) || e.closest('.hero, .close, .nav, .toast, .sprite') || !(e instanceof HTMLElement)) return; out.push([i++, e.tagName, e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight].join(',')); }); out.push('hall ' + h.offsetHeight + ' ' + h.offsetTop); return out; });
  await toHall(p, 600); await p.waitForTimeout(200);
  const b0 = await boxes();
  await p.waitForTimeout(3200);
  const c = await p.evaluate(() => ({ t: document.querySelector('.hv-clock').textContent, k: K.hall.clock() }));
  ok(c.k < 1500 && c.t < '25:00', 'the clock counts down while the hall is in view', `${c.t} after ~3 s`);
  await p.waitForTimeout(6900);
  const b1 = await boxes(), moved = b0.filter((x, i) => x !== b1[i]);
  const st = await p.evaluate(() => K.hall.state());
  ok(!moved.length && b0.length === b1.length, 'while the hall plays for 10 s (board 4 finishes, boards move) no element outside #hall changes its box', `${b0.length} boxes, ${moved.length} moved ${moved.slice(0, 2).join(' | ')}; board 4 ${st[3].res}`);
  await p.close();
}

// ---------------- Hebrew
for (const w of [1440, 390]) {
  const p = await page(w === 390 ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {});
  await p.evaluate(() => K.setLang('he')); await toHall(p, 300); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const h = document.getElementById('hall'), ltr = s => [...h.querySelectorAll(s)].filter(e => e.textContent.trim()).every(e => e.closest('[dir]').getAttribute('dir') === 'ltr');
    const marks = [...h.querySelectorAll('.hv-cam')].map(c => { const a = c.getBoundingClientRect(), m = c.querySelector('.hv-wmk').getBoundingClientRect(); return (m.left - a.left) / a.width < .1 && (m.top - a.top) / a.height < .12; });
    return { dir: document.documentElement.dir, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, ltr: ltr('.hv-res') && ltr('.hv-cr') && ltr('.hv-mv') && ltr('.hv-clock') && ltr('.hv-rt'), marks: marks.every(Boolean) && marks.length === 8 };
  });
  ok(r.dir === 'rtl' && r.over <= 1, `Hebrew at ${w}: dir="rtl" and no sideways overflow`, `dir ${r.dir}, overflow ${r.over}`);
  if (w === 1440) {
    ok(r.ltr, 'Hebrew: results, moves, ratings and the clock inside dir="ltr"');
    ok(r.marks, 'Hebrew: camera pictures not mirrored (the wordmark in the top left corner of each)');
    const cams = await p.evaluate(() => { const cv = document.createElement('canvas'); cv.width = 864; cv.height = 485; const c = new K.HallCam(cv); c.bm = K.hall.cards[0].cam.bm; c.set(K.initial(), null, false); const d = c.drawn, m = s => d.filter(q => q.id[0] === s).reduce((a, q) => a + q.x, 0) / 16; return [m('w'), m('b')]; });
    ok(cams[0] > cams[1], 'Hebrew: White still stands on the right of the camera picture', cams.map(x => x.toFixed(3)).join(' > '));
  }
  await p.close();
}

// ---------------- a 390 px phone
{
  const p = await page({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluate(() => { const r = document.querySelector('.hv-pair').getBoundingClientRect(); scrollTo({ top: r.top + scrollY - 100, behavior: 'instant' }); }); await p.waitForTimeout(300);
  const before = await p.evaluate(() => ({ y: scrollY, wall: (w => ({ sw: w.scrollWidth, cw: w.clientWidth, sl: w.scrollLeft }))(document.querySelector('.hv-wall')), over: document.documentElement.scrollWidth - document.documentElement.clientWidth, cards: [...document.querySelectorAll('.hv-card')].map(c => Math.round(c.getBoundingClientRect().top)) }));
  ok(before.wall.sw > before.wall.cw + 50 && new Set(before.cards).size === 1 && before.over <= 1, 'phone 390: the wall is one row that scrolls sideways; the page does not', `wall ${before.wall.sw}/${before.wall.cw}, card tops ${[...new Set(before.cards)].join(',')}, page overflow ${before.over}`);
  await p.tap('.hv-pr:nth-child(5) button.hv-pn'); await p.waitForTimeout(1100);
  const after = await p.evaluate(() => { const w = document.querySelector('.hv-wall').getBoundingClientRect(), c = document.querySelector('.hv-card[data-n="5"]').getBoundingClientRect(); return { y: scrollY, inView: c.left >= w.left - 1 && c.right <= w.right + 1, sel: K.hall.selected() }; });
  ok(after.inView && after.y === before.y && after.sel === 5, 'phone 390: choosing board 5 in the pairings brings its card into view in the row; page scrollY unchanged', `in view ${after.inView}, scrollY ${before.y} -> ${after.y}`);
  const tiny = await p.evaluate(() => { const out = []; document.querySelectorAll('#hall *').forEach(e => { if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return; const r = e.getBoundingClientRect(); if (!r.width && !e.closest('svg')) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 11) out.push(e.tagName + ' "' + e.textContent.trim().slice(0, 12) + '" ' + f); }); return out; });
  ok(!tiny.length, 'phone 390: nothing in the section under 11 px', tiny.slice(0, 4).join(' | '));
  await p.close();
}

// ---------------- reduced motion
{
  const p = await page({ reducedMotion: 'reduce' });
  await toHall(p, 500); await p.waitForTimeout(600);
  const snap = () => p.evaluate(() => { const h = document.getElementById('hall'); let px = 0; h.querySelectorAll('canvas').forEach(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4 * 61) px = (px * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1e9; }); return { text: h.innerText, px, st: JSON.stringify(K.hall.state()), clock: K.hall.clock(), anim: document.getAnimations().filter(a => h.contains(a.effect && a.effect.target) && a.playState === 'running').length }; });
  const a = await snap();
  const st = JSON.parse(a.st), chips = await p.evaluate(() => [...document.querySelectorAll('.hv-chip')].map(c => +c.dataset.n).join());
  ok(st.slice(4).every((s, i) => s.ply === LINES[i + 4].length && !s.res) && st.slice(0, 4).every(s => s.res) && a.clock === 1500 && a.text.includes('25:00') && chips === '4,3,2,1', 'reduced motion: every board in play at the last ply, boards 1 to 4 finished, the clock at 25:00', `plies ${st.slice(4).map(s => s.ply).join(',')}, chips ${chips}`);
  await p.waitForTimeout(3000);
  const b2 = await snap();
  ok(a.text === b2.text && a.px === b2.px && a.st === b2.st && b2.anim === 0, 'reduced motion: nothing changes over 3 s (text, camera pixels, state), no running animation', `pixels ${a.px} / ${b2.px}`);
  await p.close();
}

ok(!errs.length, 'no page errors', errs.slice(0, 3).join(' | '));
ok(!failed.length, 'no failed requests', failed.slice(0, 3).join(' | '));
ok(!ext.length, 'no external requests', ext.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} check(s) FAILED` : '\nALL HALL CHECKS PASS');
await b.close(); process.exit(fails ? 1 : 0);

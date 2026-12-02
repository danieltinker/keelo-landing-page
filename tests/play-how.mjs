// Drives the "How it works" grid (version 3) and asserts the brief's checks (keelo-v3-how.md, section 6).
// Usage: node play-how.mjs [path/to/keelo-how.html]
import { chromium } from 'playwright';
import path from 'path'; import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(process.argv[2] || path.join(here, '..', 'dist', 'index.html'));
const url = 'file://' + file;
let fails = 0;
const ok = (c, name, detail = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };

// typed here independently of the page
const TITLES = {
  en: ['Set it by the board', 'The camera reads the board', 'The game goes live', 'Every game is saved', 'The tournament runs itself', 'The Keelo clock'],
  he: ['מציבים ליד הלוח', 'המצלמה קוראת את הלוח', 'המשחק עולה לשידור', 'כל משחק נשמר', 'התחרות מנהלת את עצמה', 'שעון Keelo'],
};
const HEAD = { en: ['Play on a real board. Keelo handles the rest.', 'Any phone becomes a live broadcast, a scorekeeper and an analyst.'], he: ['שחקו על לוח אמיתי. Keelo דואגת לכל השאר.', 'כל טלפון הופך לשידור חי, לרושם מהלכים ולמנתח.'] };
const FEN = '1r2r1k1/ppp2ppp/2n2n2/3pp3/1PP3q1/P2PP1P1/1BQ1NPKP/R4R2';
const DIG = { a1: 'pw:R', g8: 'pb:K', c6: 'pb:N', g4: 'pb:Q' }; // the digital board, read off the photograph
const MATE = { d8: 'pw:R', b8: 'pb:N', e8: 'pb:K' };            // after 17. Rd8#
const ROWS = { 15: '15. Bxd7+ Nxd7', 16: '16. Qb8+ Nxb8', 17: '17. Rd8#' };
const TAGS = ['[Event "Demo Open"]', '[Round "2"]', '[White "Noa L."]', '[Black "Itai M."]', '[Result "1-0"]'];
const PLAYERS = { 1: ['Noa L.', 'נועה ל׳', 1642], 2: ['Itai M.', 'איתי מ׳', 1598], 3: ['Shira B.', 'שירה ב׳', 1811], 4: ['Guy O.', 'גיא א׳', 1790], 5: ['Lior C.', 'ליאור ח׳', 1705], 6: ['Yonatan S.', 'יונתן ש׳', 1688], 7: ['Maya P.', 'מאיה פ׳', 1523], 8: ['Uri L.', 'אורי ל׳', 1560], 9: ['Roni K.', 'רוני כ׳', 1934], 10: ['Amit G.', 'עמית ג׳', 1902], 11: ['Dana R.', 'דנה ר׳', 1477], 12: ['Adam G.', 'אדם ג׳', 1466], 13: ['Tamar S.', 'תמר ש׳', 2014], 14: ['Ido M.', 'עידו מ׳', 1986], 15: ['Ella D.', 'אלה ד׳', 1381], 16: ['Omer N.', 'עומר נ׳', 1402], 17: ['Hila T.', 'הילה ט׳', 1620], 18: ['Boaz S.', 'בועז ס׳', 1655], 19: ['Keren A.', 'קרן א׳', 1749], 20: ['Ziv G.', 'זיו ג׳', 1731], 21: ['Paz K.', 'פז כ׳', 1299], 22: ['Roy L.', 'רועי ל׳', 1334], 23: ['Vered S.', 'ורד ש׳', 1867], 24: ['Chen B.', 'חן ב׳', 1845] };
const r1 = id => { const n = Math.ceil(id / 2); return n <= 5 ? 1 : n <= 7 ? .5 : 0; }; // points after round 1, as the brief defines them
const ptsText = x => (Math.floor(x) || (x % 1 ? '' : '0')) + (x % 1 ? '½' : '');
const LEAD = Object.keys(PLAYERS).map(Number).sort((a, b) => r1(b) - r1(a) || PLAYERS[b][2] - PLAYERS[a][2]).slice(0, 12);
const RINGS_N = 6;

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [], failed = [], ext = [];
const page = async (o = {}) => {
  const p = await b.newPage(Object.assign({ viewport: { width: 1440, height: 900 } }, o));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('requestfailed', r => failed.push(r.url().slice(0, 60))); p.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) ext.push(r.url().slice(0, 60)); });
  await p.goto(url); await p.waitForTimeout(800); return p;
};
const center = (p, sel) => p.evaluate(sel => { document.querySelector(sel).scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel);
const box = (p, sel) => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const st = p => p.evaluate(() => K.how.state());
const near = (a, c, d) => Math.abs(a - c) <= d;

// ---------------------------------------------------------------- head, titles, no old scroller (EN and HE)
{
  const p = await page();
  for (const lang of ['en', 'he']) {
    if (lang === 'he') { await p.evaluate(() => K.setLang('he')); await p.waitForTimeout(300); }
    const r = await p.evaluate(() => { const s = document.getElementById('how'); return { h2: [...s.querySelectorAll('h2')].map(h => h.textContent), sub: s.querySelector('.hx-sub').textContent, tiles: [...s.querySelectorAll('.hx-t')].map(t => t.querySelector('h3').textContent), old: s.querySelectorAll('.pin, .stage, .steps').length, cls: s.className, eyebrow: s.querySelectorAll('.eyebrow').length }; });
    ok(r.h2.length === 1 && r.h2[0] === HEAD[lang][0] && r.sub === HEAD[lang][1], `head (${lang}): one h2 with how_h and the line how_sub`, r.h2.join(' | '));
    ok(r.tiles.length === 6 && r.tiles.every((t, i) => t === TITLES[lang][i]), `six tiles with the six titles in order (${lang})`, r.tiles.join(' / '));
    ok(r.old === 0 && r.eyebrow === 0 && r.cls === 'sec hx', `no element of the old scroller in #how, no eyebrow, class "sec hx" (${lang})`, `old ${r.old}, class "${r.cls}"`);
  }
  await p.close();
}

// ---------------------------------------------------------------- the grid at 1440 and at 390 / 360
{
  const p = await page();
  await p.evaluate(() => K.how.pause());
  const T = await p.evaluate(() => [...document.querySelectorAll('#how .hx-t')].map(t => { const r = t.getBoundingClientRect(); return { l: r.left, t: r.top + scrollY, r: r.right, b: r.bottom + scrollY, w: r.width }; }));
  const [t1, t2, t3, t4, t5, tc] = T;
  ok(t2.l > t1.r && t2.w > t1.w * 1.6 && near(t1.t, t2.t, 1) && near(t1.b, t2.b, 1), 'at 1440: tile 2 is to the inline-end of tile 1, wider, same rows', `t1 ${Math.round(t1.w)} px, t2 ${Math.round(t2.w)} px`);
  ok(near(t3.t, t4.t, 1) && near(t3.b, t4.b, 1) && t4.b < t5.t && near(t4.t, tc.t, 1) && tc.l > t4.r && t4.l > t3.r && near(t5.l, t3.l, 1) && near(t5.r, tc.r, 1), 'at 1440: tiles 3, 4 and the clock share one row; tile 5 runs under all three, the full width', `t3 ${Math.round(t3.b - t3.t)} px tall`);
  await p.close();
  for (const w of [390, 360]) {
    const m = await page({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await m.evaluate(() => K.how.pause());
    const r = await m.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, T: [...document.querySelectorAll('#how .hx-t')].map(t => { const r = t.getBoundingClientRect(); return { l: Math.round(r.left), t: r.top + scrollY, b: r.bottom + scrollY, n: t.querySelector('h3').textContent }; }) }));
    const col = r.T.every((t, i) => !i || (t.t >= r.T[i - 1].b - .5 && t.l === r.T[0].l));
    ok(col && r.over <= 1, `at ${w}: one column in the order 1, 2, 3, 4, 5, clock; no sideways overflow`, `overflow ${r.over}; ${r.T.map(t => t.n.split(' ')[1] || t.n).join(', ')}`);
    if (w === 390) {
      const tiny = await m.evaluate(() => { const out = []; const w = document.createTreeWalker(document.getElementById('how'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const el = n.parentElement; if (el.closest('.sr') || !el.getClientRects().length) continue; const fs = parseFloat(getComputedStyle(el).fontSize); let k = 1, sv = el.closest('svg'); if (sv) { const s = sv.getBoundingClientRect(), vb = sv.viewBox.baseVal; k = vb && vb.width ? s.width / vb.width : 1; } if (fs * k < 11) out.push(`"${n.textContent.trim().slice(0, 14)}" ${(fs * k).toFixed(1)}px`); } return out; });
      ok(!tiny.length, 'at 390: no text in the section under 11 px (every text node\'s parent, svg text scaled)', tiny.slice(0, 5).join(' | '));
    }
    await m.close();
  }
}

// ---------------------------------------------------------------- tile 1
{
  const p = await page();
  await center(p, '.hx-t1'); await p.waitForTimeout(400);
  await p.evaluate(() => K.how.pause());
  const d0 = await p.evaluate(() => getComputedStyle(document.querySelector('.hx-fan')).d);
  await p.click('.hx-sw button[data-opt=phone]'); await p.waitForTimeout(700);
  const r = await p.evaluate(() => ({ o: K.how.state().option, d: getComputedStyle(document.querySelector('.hx-fan')).d, pressed: document.querySelector('.hx-sw button[data-opt=phone]').getAttribute('aria-pressed'), ph: +getComputedStyle(document.querySelector('.hx-dev-phone')).opacity, ck: +getComputedStyle(document.querySelector('.hx-dev-clock')).opacity }));
  ok(r.o === 'phone' && r.pressed === 'true' && r.d !== d0 && r.ph > .95 && r.ck < .05, 'tile 1: the switch changes state().option, the device drawn and the fan from its lens', `option ${r.o}, phone ${r.ph}, clock ${r.ck}`);
  await p.close();
  const q = await page();
  await q.mouse.move(5, 5); await center(q, '.hx-t1');
  const o0 = (await st(q)).option;
  const changed = await q.waitForFunction(o => K.how.state().option !== o, o0, { timeout: 7000 }).then(() => true).catch(() => false);
  ok(changed, 'tile 1: in view it changes by itself (within 4.5 s plus the start)');
  const bx = await box(q, '.hx-t1'); await q.mouse.move(bx.l + bx.w / 2, bx.t + 40); await q.waitForTimeout(200);
  const o1 = (await st(q)).option; await q.waitForTimeout(5600); const o2 = (await st(q)).option;
  ok(o1 === o2, 'tile 1: hovering stops the changing (5.6 s under the pointer)', `${o1} -> ${o2}`);
  await q.close();
}

// ---------------------------------------------------------------- tile 2
{
  const p = await page();
  await center(p, '.hx-t2'); await p.waitForTimeout(300); await p.evaluate(() => K.how.pause());
  const [im, sv] = [await box(p, '.hx-frame img'), await box(p, '.hx-ov')];
  ok(['l', 't', 'w', 'h'].every(k => near(im[k], sv[k], 1)), 'tile 2: the overlay svg has the same box as the picture (within 1 px)', `img ${im.w.toFixed(1)}x${im.h.toFixed(1)}, svg ${sv.w.toFixed(1)}x${sv.h.toFixed(1)}`);
  await p.evaluate(() => K.how.setStage(2));
  const g = await p.evaluate(() => [...document.querySelectorAll('.hx-gl')].filter(e => parseFloat(getComputedStyle(e).strokeDashoffset) === 0 && +getComputedStyle(e).opacity > .4).length);
  ok(g === 14, 'tile 2: after setStage(2) the 14 inner lines are drawn', `${g} drawn`);
  await p.evaluate(() => K.how.setStage(3));
  const bx = await p.evaluate(() => { const ib = document.querySelector('.hx-frame img').getBoundingClientRect(); return { ib: { l: ib.left, t: ib.top, w: ib.width, h: ib.height }, on: [...document.querySelectorAll('.hx-bx')].filter(e => +getComputedStyle(e).opacity > .95).length, c: Object.fromEntries(['a1', 'g8', 'c6'].map(s => { const r = document.querySelector(`.hx-bx[data-sq="${s}"]`).getBoundingClientRect(); return [s, [r.left + r.width / 2, r.top + r.height / 2]]; })), D: Object.fromEntries(K.DETECT.pieces.map(x => [x.sq, x.box])) }; });
  const off = ['a1', 'g8', 'c6'].map(s => { const [x, y, w, h] = bx.D[s], ex = bx.ib.l + (x + w / 2) * bx.ib.w, ey = bx.ib.t + (y + h / 2) * bx.ib.h; return Math.hypot(bx.c[s][0] - ex, bx.c[s][1] - ey); });
  ok(bx.on === 28, 'tile 2: after setStage(3) 28 boxes are on', `${bx.on}`);
  ok(off.every(o => o <= 2), 'tile 2: the boxes of a1, g8, c6 sit where K.DETECT puts them on the picture (within 2 px)', off.map(o => o.toFixed(2)).join(', ') + ' px');
  await p.evaluate(() => K.how.setStage(4));
  const dg = await p.evaluate(() => { const u = [...document.querySelectorAll('.hx-dig .pcs use')]; const at = {}; u.forEach(e => { const f = Math.round(+e.getAttribute('x') - .06), r = 7 - Math.round(+e.getAttribute('y') + .06); at['abcdefgh'[f] + (r + 1)] = e.getAttribute('class') + ':' + e.getAttribute('href').slice(4); }); return { n: u.filter(e => +getComputedStyle(e).opacity > .95).length, at, fen: [...document.querySelectorAll('.hx-fen span:not(.hx-fen-l)')].map(s => s.textContent).join(''), fenOn: [...document.querySelectorAll('.hx-fen span')].every(s => +getComputedStyle(s).opacity > .95) }; });
  ok(dg.n === 28 && Object.keys(DIG).every(s => dg.at[s] === DIG[s]), 'tile 2: after setStage(4) the digital board shows 28 pieces, and on a1, g8, c6, g4 the pieces typed here', Object.keys(DIG).map(s => s + '=' + dg.at[s]).join(' '));
  ok(dg.fen === FEN && dg.fenOn, 'tile 2: the FEN under the board equals the string typed here', dg.fen);
  // rail: hover holds, arrows move focus
  const rb = await box(p, '.hx-rb[data-st="2"]'); await p.mouse.move(rb.l + rb.w / 2, rb.t + rb.h / 2); await p.waitForTimeout(1500);
  const held = (await st(p)).stage, cls = await p.evaluate(() => document.querySelector('.hx-rb[data-st="2"]').classList.contains('cur'));
  ok(held === 2 && cls, 'tile 2: hovering rail button 2 holds the picture at step 2 (1.5 s)', `stage ${held}`);
  await p.mouse.move(5, 5); await p.focus('.hx-rb[data-st="1"]'); await p.keyboard.press('ArrowRight');
  const f1 = await p.evaluate(() => document.activeElement.dataset.st); await p.keyboard.press('ArrowRight'); const f2 = await p.evaluate(() => [document.activeElement.dataset.st, K.how.state().stage]);
  ok(f1 === '2' && f2[0] === '3' && f2[1] === 3, 'tile 2: arrow keys move focus along the rail (and show that step)', `${f1}, ${f2[0]} (stage ${f2[1]})`);
  await p.close();
}

// ---------------------------------------------------------------- tile 3
{
  const p = await page();
  await p.mouse.move(5, 5);
  await p.evaluate(() => document.querySelector('.hx-t3').scrollIntoView({ block: 'end', behavior: 'instant' }));
  const r = await p.evaluate(() => { const t = document.querySelector('.hx-t3').getBoundingClientRect(), ph = document.querySelector('.hx-phone'), pr = ph.getBoundingClientRect(), im = document.querySelector('.hx-cam img'); return { cut: pr.bottom - t.bottom, nat: im.naturalWidth, n: document.querySelectorAll('.hx-app-bd .pcs use').length, role: ph.getAttribute('role'), label: ph.getAttribute('aria-label'), hid: ph.querySelector('.hx-scr').getAttribute('aria-hidden') }; });
  ok(r.cut > 10, 'tile 3: the phone runs past the tile\'s bottom edge (cut)', `${r.cut.toFixed(0)} px below`);
  ok(r.nat === 603 && r.n === 24, 'tile 3: the camera picture is loaded (603 px) and the board has 24 pieces', `naturalWidth ${r.nat}, pieces ${r.n}`);
  ok(r.role === 'img' && r.label === 'The live view in the Keelo app: the camera, the board, the moves.' && r.hid === 'true', 'tile 3: the phone is role="img" with app_cap, its inside hidden from assistive technology');
  // the drawn state: where the bishop stands (board units, x = file, y = 7 - rank index) and how many yellow squares show
  const look = `(() => { const u = document.querySelector('.hx-app-bd use.hx-bish'), m = new DOMMatrix(getComputedStyle(u).transform); return { b: K.how.state().bishop, at: [Math.round(+u.getAttribute('x') + m.e - .06), Math.round(+u.getAttribute('y') + m.f + .06)].join(), y: [...document.querySelectorAll('.hx-app-bd .hl rect')].filter(e => +getComputedStyle(e).opacity > .95).length }; })()`;
  const waitLook = (bishop, at, y) => p.waitForFunction(([L, bishop, at, y]) => { const r = eval(L); return r.b === bishop && r.at === at && r.y === y ? r : false; }, [look, bishop, at, y], { timeout: 9000, polling: 100 }).then(h => h.jsonValue()).catch(() => p.evaluate(L => eval(L), look));
  const c4 = await waitLook('c4', '2,4', 0), e6 = await waitLook('e6', '4,2', 2);
  ok(c4.at === '2,4' && c4.y === 0 && e6.at === '4,2' && e6.y === 2, 'tile 3: in the loop the bishop stands on c4 (no yellow), then on e6 with two yellow squares', `c4: at ${c4.at}, ${c4.y} yellow; e6: at ${e6.at}, ${e6.y} yellow`);
  await p.close();
}

// ---------------------------------------------------------------- tile 4
{
  const p = await page();
  await p.mouse.move(5, 5);
  await center(p, '.hx-t4');
  const y0 = await p.evaluate(() => scrollY);
  const played = await p.waitForFunction(() => K.how.state().ply >= 12, null, { timeout: 15000 }).then(() => true).catch(() => false);
  const sc = await p.evaluate(() => [scrollY, document.querySelector('.hx-mv').scrollTop]);
  ok(played && sc[0] === y0 && sc[1] > 20, 'tile 4: in view it plays through; the move list scrolls itself and the page does not', `scrollY ${y0} -> ${sc[0]}, list scrollTop ${Math.round(sc[1])}`);
  await p.evaluate(() => K.how.pause());
  await p.evaluate(() => K.how.setPly(0));
  const z = await p.evaluate(() => ({ n: document.querySelectorAll('.hx-bd .pcs use').length, pill: document.querySelectorAll('.hx-mv td.on').length }));
  ok(z.n === 32 && z.pill === 0, 'tile 4: setPly(0) shows the start position (32 pieces) and no pill', `${z.n} pieces, ${z.pill} pill`);
  await p.evaluate(() => K.how.setPly(33)); await p.waitForTimeout(500);
  const m = await p.evaluate(() => { const at = {}; document.querySelectorAll('.hx-bd .pcs use').forEach(e => { const f = Math.round(+e.getAttribute('x') - .06), r = 7 - Math.round(+e.getAttribute('y') + .06); at['abcdefgh'[f] + (r + 1)] = e.getAttribute('class') + ':' + e.getAttribute('href').slice(4); }); const on = document.querySelector('.hx-mv td.on'); const rows = [...document.querySelectorAll('.hx-mv tr')].map(tr => [...tr.cells].map(c => c.textContent.trim()).filter(Boolean).join(' ')); const bx = document.querySelector('.hx-mv').getBoundingClientRect(), orr = on.getBoundingClientRect(); return { at, pill: on && on.textContent.trim(), rows, vis: orr.top >= bx.top - 1 && orr.bottom <= bx.bottom + 1, tags: document.querySelector('.hx-tags').textContent }; });
  ok(Object.keys(MATE).every(s => m.at[s] === MATE[s]) && m.pill === 'Rd8#' && m.vis, 'tile 4: setPly(33) shows the mate (d8, b8, e8 as typed here) and the pill on Rd8#, in view in its box', Object.keys(MATE).map(s => s + '=' + m.at[s]).join(' ') + ', pill ' + m.pill);
  ok(m.rows.length === 17 && [15, 16, 17].every(n => m.rows[n - 1] === ROWS[n]), 'tile 4: the table has 17 rows; moves 15 to 17 read as typed here', m.rows.slice(14).join(' | '));
  ok(TAGS.every(t => m.tags.includes(t)), 'tile 4: the header shows the five PGN tags', m.tags.replace(/\n/g, ' '));
  const gb = await box(p, '.hx-graph'); await p.mouse.move(gb.l + gb.w / 2, gb.t + gb.h / 2); await p.waitForTimeout(200);
  const mid = (await st(p)).ply;
  ok(mid >= 14 && mid <= 19, 'tile 4: the pointer at the middle of the graph sets a ply between 14 and 19', `ply ${mid}`);
  await p.mouse.move(5, 5);
  await p.focus('.hx-tape'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft');
  const k = (await st(p)).ply;
  ok(k === mid - 2, 'tile 4: the range input changes the ply from the keyboard', `${mid} -> ${k}`);
  let toasts = 0;
  for (const sel of ['.hx-ft .hx-btn:nth-of-type(1)', '.hx-ft .hx-btn:nth-of-type(2)', '.hx-ft .hx-btn:nth-of-type(3)']) { await p.evaluate(() => document.querySelector('.toast').classList.remove('on')); await p.click(sel); await p.waitForTimeout(150); if (await p.evaluate(() => document.querySelector('.toast').classList.contains('on') && /not wired/.test(document.querySelector('.toast').textContent))) toasts++; }
  ok(toasts === 3, 'tile 4: Copy PGN, Lichess and Chess.com show the toast', `${toasts} of 3`);
  await p.close();
}

// ---------------------------------------------------------------- tile 5
{
  const p = await page();
  await p.mouse.move(5, 5);
  const names = await p.evaluate(() => [...document.querySelectorAll('.hx-tab')].map(t => t.textContent));
  ok(names.join('|') === 'Check-in|Pairings|Standings' && await p.evaluate(() => document.querySelector('.hx-tabs').getAttribute('role') === 'tablist'), 'tile 5: three tabs with the right names in a tablist', names.join(', '));
  await center(p, '.hx-t5');
  const seen = await p.evaluate(() => new Promise(res => { const out = []; const t0 = performance.now(); const f = () => { const s = K.how.state(); if (s.tab === 'checkin' && out[out.length - 1] !== s.arrived) out.push(s.arrived); if (s.arrived === 24 || performance.now() - t0 > 7000) res(out); else requestAnimationFrame(f); }; f(); }));
  await p.waitForTimeout(150);
  const all = await p.evaluate(() => { const e = document.querySelector('.hx-empty'); return !e.hidden && e.getClientRects().length > 0 && e.textContent; });
  ok(seen[0] === 18 && seen[seen.length - 1] === 24 && all === 'Everyone is here', 'tile 5: check-in goes from 18 to 24, then shows "Everyone is here"', seen.join(' → ') + ' / ' + all);
  await p.evaluate(() => K.how.pause());
  await p.evaluate(() => K.how.setTab('pairings'));
  const pr = await p.evaluate(() => [...document.querySelectorAll('#hx-pane-pairings .hx-pr')].map(r => [...r.querySelectorAll('.hx-nm')].map(n => n.textContent).concat([...r.querySelectorAll('.hx-rt')].map(n => +n.textContent))));
  ok(pr.length === 6 && pr[0].join() === ['Noa L.', 'Itai M.', 1642, 1598].join(), 'tile 5: pairings shows six rows; row 1 is Noa L. 1642 against Itai M. 1598', pr[0].join(' '));
  await p.evaluate(() => K.how.setTab('standings'));
  const sr = await p.evaluate(() => [...document.querySelectorAll('#hx-pane-standings .hx-sr')].map(r => ({ id: +r.dataset.id, n: r.querySelector('.hx-sn b').textContent, pt: r.querySelector('.hx-pt b').textContent })));
  const want = LEAD[0];
  const sumShown = sr.reduce((a, r) => a + (r.pt === '½' ? .5 : parseFloat(r.pt.replace('½', '.5'))), 0), sumWant = LEAD.reduce((a, id) => a + r1(id), 0);
  ok(sr.length === 12 && sr[0].n === PLAYERS[want][0] && sr[0].pt === '1', 'tile 5: standings shows twelve rows; the first is the highest-rated player with 1 point', `${sr[0].n} (${PLAYERS[want][0]} worked out here)`);
  ok(sr.every((r, i) => r.id === LEAD[i] && r.pt === ptsText(r1(r.id))) && sumShown === sumWant, 'tile 5: the order and the points follow r1 as worked out here', `points shown add up to ${sumShown}, want ${sumWant}`);
  // every name shown on every tab, in both languages, is a demo name; the event is demo_event; no other words
  const allowed = { en: new Set(Object.values(PLAYERS).map(x => x[0])), he: new Set(Object.values(PLAYERS).map(x => x[1])) };
  const bad = [];
  for (const lang of ['en', 'he']) {
    if (lang === 'he') { await p.evaluate(() => K.setLang('he')); await p.waitForTimeout(200); await p.evaluate(() => K.how.pause()); }
    for (const tab of ['checkin', 'pairings', 'standings']) {
      await p.evaluate(t => { K.how.setTab(t); if (t === 'checkin') K.how.t5.setArrived(18); }, tab);
      const r = await p.evaluate(() => { const S = K.STR[K.lang]; const known = new Set([S.demo_event, S.bo_checkin, S.bo_pairings, S.bo_standings, S.bo_open, S.bo_arrived, S.bo_waiting, S.bo_all_here, S.white_word, S.black_word, S.vs, S.bo_pts]); const names = [...document.querySelectorAll('.hx-bo .hx-names li span, .hx-bo .hx-nm, .hx-bo .hx-sn b')].map(e => e.textContent); const other = []; const w = document.createTreeWalker(document.querySelector('.hx-bo'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (!t) continue; if (known.has(t) || /^[\d\s/½]+$/.test(t) || names.includes(t)) continue; other.push(t); } return { names, ev: document.querySelector('.hx-bo-ev').textContent, evWant: S.demo_event, other }; });
      r.names.filter(n => !allowed[lang].has(n)).forEach(n => bad.push(`${lang}/${tab}: name "${n}"`));
      if (r.ev !== r.evWant) bad.push(`${lang}: event "${r.ev}"`);
      r.other.forEach(t => bad.push(`${lang}/${tab}: "${t}"`));
    }
  }
  ok(!bad.length, 'tile 5: every name on every tab in both languages is one of the 24 demo names; the event is demo_event; nothing else', bad.slice(0, 4).join(' | '));
  await p.close();
}

// ---------------------------------------------------------------- the clock tile
{
  const p = await page();
  await center(p, '.hx-tc'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => { const im = document.querySelector('.hx-ck img'), b = im.getBoundingClientRect(); const rings = [...document.querySelectorAll('.hx-ck .hx-ring')].map(x => { const q = x.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); return { nat: im.naturalWidth, done: im.complete, n: rings.length, inside: rings.every(([x, y]) => x > b.left && x < b.right && y > b.top && y < b.bottom), alt: im.alt }; });
  ok(r.done && r.nat === 840 && r.n === RINGS_N && r.inside && r.alt.length > 20, 'the clock tile: the render is loaded, six rings, all inside the picture, with alt text', `${r.n} rings, naturalWidth ${r.nat}`);
  await p.close();
}

// ---------------------------------------------------------------- reduced motion
{
  const p = await page({ reducedMotion: 'reduce' });
  const s0 = await st(p);
  const fin = { option: 'clock', stage: 4, bishop: 'e6', ply: 33, tab: 'checkin', arrived: 24 };
  for (const t of ['.hx-t1', '.hx-t3', '.hx-t5']) { await center(p, t); await p.waitForTimeout(500); }
  const r = await p.evaluate(async () => { const a = JSON.stringify(K.how.state()); const mo = new MutationObserver(() => n++); let n = 0; mo.observe(document.getElementById('how'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-opt'] }); await new Promise(r => setTimeout(r, 3000)); mo.disconnect(); return { same: a === JSON.stringify(K.how.state()), n, run: document.getAnimations().filter(x => x.playState === 'running' && x.effect && x.effect.target && x.effect.target.closest && x.effect.target.closest('#how')).length }; });
  const rest = await p.evaluate(() => document.querySelector('.hx-det').classList.contains('rest'));
  ok(Object.keys(fin).every(k => s0[k] === fin[k]) && rest, 'reduced motion: every tile is in its finished state at once', JSON.stringify(s0));
  ok(r.same && r.n === 0 && r.run === 0, 'reduced motion: nothing animates (no running animations in #how, no change in 3 s)', `changes ${r.n}, running ${r.run}`);
  await p.close();
}

// ---------------------------------------------------------------- the section plays 10 s; nothing outside #how moves
{
  const p = await page({ viewport: { width: 1440, height: 2200 } });
  const boxes = () => p.evaluate(() => ['.hero', '#community', '#can', '#hall', '#voices', '.close', 'footer.foot'].filter(s => document.querySelector(s)).map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [s, Math.round((r.top + scrollY) * 10) / 10, Math.round(r.height * 10) / 10]; }));
  await p.evaluate(() => { const e = document.getElementById('how'); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 20, behavior: 'instant' }); });
  await p.waitForTimeout(300);
  const a = await boxes(), h0 = await box(p, '#how');
  await p.waitForTimeout(10000);
  const c = await boxes(), h1 = await box(p, '#how'), s1 = await st(p);
  const moved = a.filter((x, i) => x[1] !== c[i][1] || x[2] !== c[i][2]).map(x => x[0]);
  ok(!moved.length && near(h0.h, h1.h, .5), 'while the section plays 10 s, no element outside #how changes its box (hero, community, With Keelo, hall, voices, close, footer)', moved.join(', ') + ` | section height ${h0.h.toFixed(1)} -> ${h1.h.toFixed(1)}; ply ${s1.ply}`);
  await p.close();
}

ok(!errs.length, 'no page errors', errs.slice(0, 3).join(' | '));
ok(!failed.length, 'no failed requests', failed.slice(0, 3).join(' | '));
ok(!ext.length, 'no external requests', ext.slice(0, 3).join(' | '));
await b.close();
console.log(fails ? `\n${fails} assertion(s) FAILED` : '\nPLAY-HOW: ALL ASSERTIONS PASS');
process.exit(fails ? 1 : 0);

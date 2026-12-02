// Version 3: checks for the hall of fame (#community), "With Keelo I can" (#can), voices (#voices) and the nav.
// The checks for #how and #hall live with the builder of those sections. Usage: node play-sections.mjs [page.html]
import { chromium } from 'playwright';
import path from 'path'; import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.resolve(process.argv[2] || path.join(here, '..', 'dist', 'index.html'));
const url = 'file://' + file;
let fails = 0;
const ok = (c, name, detail = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };

// typed here independently of the page
const FACTS = { players: 854, clubs: 5, tournaments: 50, ios: '5.0', android: '4.7' };
const HREF = { ios: 'https://apps.apple.com/il/app/keelo-chess/id6763722537', android: 'https://play.google.com/store/apps/details?id=com.elokehila.app' };
const BASE = { 1: 1642, 2: 1598, 3: 1811, 4: 1790, 5: 1705, 6: 1688, 7: 1523, 8: 1560, 9: 1934, 10: 1902, 11: 1477, 12: 1466, 13: 2014, 14: 1986, 15: 1381, 16: 1402, 17: 1620, 18: 1655, 19: 1749, 20: 1731, 21: 1299, 22: 1334, 23: 1867, 24: 1845 };
const TOP16 = Object.keys(BASE).map(Number).sort((a, b) => BASE[b] - BASE[a] || a - b).slice(0, 16);
const GMS = ['Carlsen', 'Nakamura', 'Magnus', 'Hikaru', 'Kasparov', 'Polgar', 'Caruana', 'Firouzja', 'Gukesh', 'Nepomniachtchi'];

const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [], ext = [];
const page = async (o = {}) => {
  const p = await b.newPage(Object.assign({ viewport: { width: 1440, height: 900 } }, o));
  p.on('pageerror', e => errs.push(e.message));
  p.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) ext.push(r.url().slice(0, 80)); });
  await p.goto(url); await p.waitForTimeout(700); return p;
};
const toSel = (p, sel, block = 'center') => p.evaluate(([s, bl]) => document.querySelector(s).scrollIntoView({ block: bl, behavior: 'instant' }), [sel, block]);
const S = (p, k) => p.evaluate(k => K.STR[K.lang || 'en'][k], k);

// ---------------- community: the hall of fame
{
  const p = await page();
  await toSel(p, '.hof-stats'); await p.waitForTimeout(400);
  // the count-up starts when the row comes into view: wait for it to finish (up to 6 s on a busy machine) instead of a fixed pause
  await p.waitForFunction(() => [...document.querySelectorAll('.hof-num')].map(e => +e.textContent).join() === [K.FACTS.players, K.FACTS.clubs, K.FACTS.tournaments].join(), null, { timeout: 6000 }).catch(() => {});
  const nums = await p.evaluate(() => [...document.querySelectorAll('.hof-num')].map(e => +e.textContent));
  ok(nums.join() === [FACTS.players, FACTS.clubs, FACTS.tournaments].join(), 'community: the three numbers equal K.FACTS after the count-up', nums.join(', '));
  const tiles = await p.evaluate(() => [...document.querySelectorAll('.hof-board .hof-t')].map(t => ({ id: +t.dataset.id, n: +t.querySelector('.hof-n').textContent, r: +t.querySelector('.hof-r').textContent, pressed: t.getAttribute('aria-pressed') })));
  ok(tiles.length === 16 && tiles.every((t, i) => t.id === TOP16[i] && t.n === i + 1 && t.r === BASE[t.id]), 'community: 16 face tiles in rating order with places 1-16', tiles.slice(0, 3).map(t => `${t.n}:${t.id}`).join(' '));
  ok(tiles[0].pressed === 'true' && tiles.filter(t => t.pressed === 'true').length === 1 && (await p.evaluate(() => K.community.state().selected)) === TOP16[0], 'community: place 1 is selected at load');
  const ov = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.hof-t .av')].map(a => { const r = a.getBoundingClientRect(); return Math.abs(r.width - r.height); })));
  ok(ov <= .5, 'community: portraits are circles', ov.toFixed(2));
  // select place 7
  await toSel(p, '.hof-frame');
  await p.click('.hof-board .hof-t:nth-of-type(7)'); await p.waitForTimeout(500);
  const p7 = TOP16[6];
  const card = await p.evaluate(() => ({ name: document.querySelector('.hof-cname').textContent, rate: +document.querySelector('.hof-crate').textContent, title: document.querySelector('.hof-vtitle').textContent, sel: K.community.state().selected, pressed: document.querySelector('.hof-board .hof-t:nth-of-type(7)').getAttribute('aria-pressed') }));
  const name7 = await p.evaluate(id => K.player(id).en, p7);
  ok(card.sel === p7 && card.pressed === 'true' && card.name === name7 && card.rate === BASE[p7] && card.title === `${name7}: games montage`, 'community: selecting place 7 updates the card\'s name and rating and the poster title', `${card.name} ${card.rate} | ${card.title}`);
  await p.screenshot({ path: path.join(here, 'shots', 'sec-community-place7-d.jpg'), type: 'jpeg', quality: 82 });
  // keyboard: one tab stop, arrows move, Enter selects
  const stops = await p.evaluate(() => document.querySelectorAll('.hof-board [tabindex="0"]').length);
  await p.evaluate(() => document.querySelector('.hof-board [tabindex="0"]').focus());
  const f0 = await p.evaluate(() => +document.activeElement.querySelector('.hof-n').textContent);
  await p.keyboard.press('ArrowRight'); const f1 = await p.evaluate(() => +document.activeElement.querySelector('.hof-n').textContent);
  await p.keyboard.press('ArrowDown'); const f2 = await p.evaluate(() => +document.activeElement.querySelector('.hof-n').textContent);
  await p.keyboard.press('Home'); const f3 = await p.evaluate(() => +document.activeElement.querySelector('.hof-n').textContent);
  await p.keyboard.press('End'); const f4 = await p.evaluate(() => +document.activeElement.querySelector('.hof-n').textContent);
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const sel16 = await p.evaluate(() => K.community.state().selected);
  ok(stops === 1 && f1 === f0 + 1 && f2 === f1 + 8 && f3 === 1 && f4 === 16 && sel16 === TOP16[15], 'community: the 16 faces are one tab stop; arrows, Home and End move; Enter selects', `${f0}→${f1}→${f2}, Home ${f3}, End ${f4}`);
  await p.keyboard.press('Tab'); const nextFocus = await p.evaluate(() => document.activeElement.className);
  ok(/hof-play/.test(nextFocus), 'community: Tab from the faces reaches the play button', nextFocus);
  // play: an honest placeholder, back to the poster after about 3 s
  const soon = await S(p, 'vid_soon');
  await p.click('.hof-play'); await p.waitForTimeout(300);
  const n1 = await p.evaluate(() => { const v = document.querySelector('.hof-video'); return { on: v.classList.contains('soon'), txt: v.querySelector('.hof-soon').textContent.trim(), vis: getComputedStyle(v.querySelector('.hof-soon')).visibility }; });
  await p.waitForTimeout(3200);
  const n2 = await p.evaluate(() => document.querySelector('.hof-video').classList.contains('soon'));
  ok(n1.on && n1.vis === 'visible' && n1.txt === soon && !n2, 'community: play shows "Video montage to come", then returns to the poster', n1.txt);
  const vids = await p.evaluate(() => document.querySelectorAll('video, iframe').length);
  ok(vids === 0, 'community: no <video> or <iframe> element');
  // stores
  const st = await p.evaluate(() => [...document.querySelectorAll('.hof-store')].map(a => ({ k: a.dataset.store, href: a.getAttribute('href'), r: a.querySelector('.hof-rate b').textContent, label: a.getAttribute('aria-label') })));
  ok(st.length === 2 && st[0].r === FACTS.ios && st[1].r === FACTS.android && st[0].href === HREF.ios && st[1].href === HREF.android && /18 ratings/.test(st[0].label) && /11 reviews/.test(st[1].label), 'community: the store pills show 5.0 and 4.7, keep their exact hrefs, and say the count in words', st.map(x => x.label).join(' | '));
  // the old loop is gone
  const r0 = await p.evaluate(() => [...document.querySelectorAll('.hof-r')].map(e => e.textContent).join());
  await p.waitForTimeout(8000);
  const r1 = await p.evaluate(() => [...document.querySelectorAll('.hof-r')].map(e => e.textContent).join());
  ok((await p.evaluate(() => typeof K.FEED)) === 'undefined' && r0 === r1 && !(await p.evaluate(() => document.querySelector('.cm-lines, .cm-pop, .cm-latest'))), 'community: nothing from the old loop remains (no K.FEED, no rating changes in 8 s)');
  // the live-numbers hook repaints without any request
  await p.evaluate(() => K.community.setStats({ players: 900, clubs: 6, tournaments: 51 })); await p.waitForTimeout(900);
  const hook = await p.evaluate(() => [...document.querySelectorAll('.hof-num')].map(e => +e.textContent).join());
  ok(hook === '900,6,51', 'community: the live-numbers hook repaints the three values (no request while liveStatsUrl is null)', hook);
  await p.close();
}
{
  const p = await page({ reducedMotion: 'reduce' });
  const nums = await p.evaluate(() => [...document.querySelectorAll('.hof-num')].map(e => +e.textContent));
  ok(nums.join() === [FACTS.players, FACTS.clubs, FACTS.tournaments].join(), 'community under reduced motion: the numbers are final at once', nums.join(', '));
  await toSel(p, '.can-rank'); await p.waitForTimeout(2500);
  const running = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.can-ill, #community, #voices')).length);
  const ills = await p.evaluate(() => [...document.querySelectorAll('.can-ill')].map(e => e.children.length > 0));
  const done = await p.evaluate(() => ({ people: !!document.querySelector('.pp-sqs .t.on'), club: document.querySelectorAll('.cl-row.done').length, pgn: document.querySelector('.st-txt').textContent }));
  ok(ills.length === 4 && ills.every(Boolean) && running === 0 && done.people && done.club === 5 && done.pgn.length > 10, 'can under reduced motion: four illustrations, finished still frames, no running animation', `running ${running}`);
  await p.close();
}
{
  const p = await page({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const t = await p.evaluate(() => [...document.querySelectorAll('.hof-board .hof-t')].map(e => Math.round(e.getBoundingClientRect().left)));
  ok(t.length === 16 && new Set(t).size === 4, 'community at 390: 16 faces in 4 columns', `${t.length} tiles, ${new Set(t).size} columns`);
  await toSel(p, '.hof-frame');
  const box0 = await p.evaluate(() => { const r = document.querySelector('.hof-frame').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  await p.click('.hof-board .hof-t:nth-of-type(5)'); await p.waitForTimeout(500);
  const v = await p.evaluate(() => { const r = document.querySelector('.hof-frame').getBoundingClientRect(), st = document.querySelector('.hof-stage').getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height], mode: K.community.state().mode, stageIn: st.top >= r.top - 1 && st.bottom <= r.bottom + 1, focus: document.activeElement.className, vis: getComputedStyle(document.querySelector('.hof-stage')).visibility }; });
  const same = v.box.every((x, i) => Math.abs(x - box0[i]) <= 2);
  ok(v.mode === 'video' && v.vis === 'visible' && same && v.stageIn && /hof-back/.test(v.focus), 'community at 390: a tap turns the board into the video view in the same frame box (within 2 px), focus on the back button', `${box0.map(Math.round)} → ${v.box.map(Math.round)}`);
  await p.screenshot({ path: path.join(here, 'shots', 'sec-community-video-m.jpg'), type: 'jpeg', quality: 82 });
  await p.click('.hof-back'); await p.waitForTimeout(400);
  const back = await p.evaluate(() => ({ mode: K.community.state().mode, focus: document.activeElement === document.querySelector('.hof-board .hof-t:nth-of-type(5)'), box: (r => [r.left, r.top, r.width, r.height])(document.querySelector('.hof-frame').getBoundingClientRect()) }));
  ok(back.mode === 'faces' && back.focus && back.box.every((x, i) => Math.abs(x - box0[i]) <= 2), 'community at 390: the back button returns to the faces, focus on the tapped face');
  const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(over <= 0, 'community at 390: no sideways overflow', 'overflow ' + over);
  const ov = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.hof-t .av')].map(a => { const r = a.getBoundingClientRect(); return Math.abs(r.width - r.height); })));
  ok(ov <= .5, 'community at 390: portraits are circles', ov.toFixed(2));
  await p.close();
}

// ---------------- with Keelo I can
{
  const p = await page();
  const links = await p.evaluate(() => [...document.querySelectorAll('#can a.can-card')].map(a => a.getAttribute('href')));
  ok(links.join() === '#community,#how,#how,#hall', 'can: four links with the right targets', links.join());
  await toSel(p, '#can', 'start');
  await p.click('#can a.can-card >> nth=3'); await p.waitForTimeout(1600);
  const top = await p.evaluate(() => document.getElementById('hall').getBoundingClientRect().top);
  ok(Math.abs(top) < 40, 'can: the fourth card brings #hall into view', 'top ' + Math.round(top));
  await toSel(p, '.can-rank'); await p.waitForTimeout(4000);
  const moving = await p.evaluate(() => document.querySelector('.ill-people').getAnimations({ subtree: true }).length + document.querySelector('.ill-stream .st-txt').textContent.length);
  ok(moving > 0, 'can: the illustrations play while the cards are in view');
  // card 1: no portrait overlaps another at any moment of a whole loop (sampled every 40 ms)
  await p.hover('#can a.can-card >> nth=0'); await p.waitForTimeout(60);
  const minGap = await p.evaluate(async () => {
    const pcs = [...document.querySelectorAll('.ill-people .pp-pc .av')]; let worst = 1e9;
    const t0 = performance.now();
    while (performance.now() - t0 < 7200) {
      const r = pcs.map(e => e.getBoundingClientRect());
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const d = Math.hypot((r[i].left + r[i].width / 2) - (r[j].left + r[j].width / 2), (r[i].top + r[i].height / 2) - (r[j].top + r[j].height / 2));
        worst = Math.min(worst, d - (r[i].width + r[j].width) / 2);
      }
      await new Promise(res => setTimeout(res, 40));
    }
    return worst;
  });
  ok(minGap >= 0, 'can: card 1, no portrait overlaps another during a whole loop', 'closest gap ' + minGap.toFixed(1) + ' px');
  // card 3: the hero's clock in miniature, no text in it (key labels and the middle screen are paths or hidden)
  const mc = await p.evaluate(() => { const c = document.querySelector('.ill-mclock .clock'); return { clock: !!c, mid: !!c.querySelector('.mc-midscr'), txt: [...c.querySelectorAll('text')].filter(t => t.getBoundingClientRect().width > 0 && t.textContent.trim()).length, w: c.getBoundingClientRect().width / document.querySelector('.ill-mclock').getBoundingClientRect().width }; });
  ok(mc.clock && mc.mid && mc.txt === 0 && Math.abs(mc.w - .62) < .03, 'can: card 3 shows the K.Clock miniature at 62 % width, 15+10 drawn as segments, no text rendered inside', `width ${(mc.w * 100).toFixed(0)} %, visible text ${mc.txt}`);
  await p.close();
  const q = await page({ viewport: { width: 800, height: 900 } });
  const cols = await q.evaluate(() => [...document.querySelectorAll('#can a.can-card')].map(a => ({ x: Math.round(a.getBoundingClientRect().left), y: Math.round(a.getBoundingClientRect().top), dk: a.classList.contains('dk'), bg: getComputedStyle(a).backgroundColor })));
  const grid = new Set(cols.map(c => c.x)).size === 2 && new Set(cols.map(c => c.y)).size === 2;
  ok(grid && cols[0].dk && !cols[1].dk && !cols[2].dk && cols[3].dk && cols[0].bg === cols[3].bg && cols[1].bg === cols[2].bg && cols[0].bg !== cols[1].bg, 'can at 800: 2 x 2 and the squares checker (dark, light / light, dark)');
  await q.close();
}

// ---------------- voices
{
  const p = await page();
  const r = await p.evaluate(() => [...document.querySelectorAll('.vc-rate')].map(li => ({ src: li.querySelector('.vc-src').textContent, score: (li.querySelector('.vc-score') || {}).textContent || '', text: li.textContent, blank: li.classList.contains('vc-blank') })));
  ok(r.length === 3 && r[0].score === FACTS.ios && r[1].score === FACTS.android && /18/.test(r[0].text) && /11/.test(r[1].text), 'voices: the two store rows show the scores from K.FACTS', r.slice(0, 2).map(x => x.src + ' ' + x.score).join(', '));
  const tocome = await S(p, 'rate_tocome');
  ok(r[2].blank && r[2].text.includes(tocome) && !/\d/.test(r[2].text), 'voices: the Google row shows "Score to come" and no digit', r[2].text);
  const qs = await p.evaluate(() => { const S = K.STR[K.lang || 'en']; return [...document.querySelectorAll('.vc-q')].map(c => { const rest = c.textContent.replace(S.q_slot, '').replace(S.q_wait, '').replace('“', ''); const roleless = S.q_roles.reduce((t, x) => t.replace(x, ''), rest).trim(); return { slot: c.textContent.includes(S.q_slot), extra: roleless, img: c.querySelectorAll('img').length }; }); });
  ok(qs.length >= 16 && qs.every(q => q.slot && !q.extra && !q.img), 'voices: every quote card holds the slot line and no other sentence, no photo', `${qs.length} cards (each column twice)`);
  const txt = await p.evaluate(() => document.body.innerText + ' ' + document.body.textContent);
  const hit = GMS.filter(w => txt.includes(w));
  ok(!hit.length, 'voices: no grandmaster\'s name anywhere on the page', hit.join(', '));
  await toSel(p, '.vc-quotes'); await p.waitForTimeout(600);
  const pos = () => p.evaluate(() => getComputedStyle(document.querySelector('.vc-col')).transform);
  const a0 = await pos(); await p.waitForTimeout(1200); const a1 = await pos();
  await p.hover('.vc-quotes'); await p.waitForTimeout(300); const h0 = await pos(); await p.waitForTimeout(1500); const h1 = await pos();
  ok(a0 !== a1 && h0 === h1, 'voices: the quote columns drift, and pause on hover');
  const imgs = await p.evaluate(() => [...document.querySelectorAll('#voices img')].map(i => i.alt));
  await p.evaluate(() => K.setLang('he')); await p.waitForTimeout(400);
  const imgsHe = await p.evaluate(() => [...document.querySelectorAll('#voices img')].map(i => i.alt));
  ok(imgs.length === 6 && imgs.every(Boolean) && imgsHe.every((a, i) => a && a !== imgs[i]), 'voices: exactly six photos with alt text in both languages');
  const heSlot = await p.evaluate(() => [...document.querySelectorAll('.vc-q')].every(c => c.textContent.includes(K.STR.he.q_slot)));
  ok(heSlot, 'voices in Hebrew: the slots switch language');
  await p.close();
}
{
  const p = await page({ reducedMotion: 'reduce' });
  await toSel(p, '.vc-quotes'); await p.waitForTimeout(300);
  const a0 = await p.evaluate(() => getComputedStyle(document.querySelector('.vc-col')).transform); await p.waitForTimeout(1500);
  const a1 = await p.evaluate(() => getComputedStyle(document.querySelector('.vc-col')).transform);
  ok(a0 === a1, 'voices under reduced motion: the quotes stand still');
  await p.close();
}

// ---------------- nav
{
  const p = await page();
  const nav = await p.evaluate(() => [...document.querySelectorAll('.links > a, .links > button')].map(e => (e.getAttribute('href') || 'button') + ' ' + e.textContent));
  ok(nav.length === 5 && nav[0].startsWith('#community') && nav[1].startsWith('#can') && nav[2].startsWith('#how') && nav[3].startsWith('#hall') && /Log in/.test(nav[4]), 'nav: five entries in the right order', nav.join(' | '));
  const pill = await p.evaluate(() => document.querySelector('.nav-end .pill').textContent);
  ok(pill === 'Order now', 'nav: the pill says "Order now"', pill);
  ok((await p.title()) === 'Keelo Chess · Your Board, Our Technology (draft)', 'nav: the title', await p.title());
  await p.close();
  const m = await page({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const st = () => m.evaluate(() => ({ hidden: document.getElementById('nav-sheet').hidden, inSheet: document.getElementById('nav-sheet').contains(document.activeElement), onBtn: document.activeElement === document.querySelector('.nav-menu') }));
  ok((await st()).hidden, 'menu at 390: closed by default');
  await m.click('.nav-menu'); await m.waitForTimeout(300);
  const o = await st(), btns = await m.evaluate(() => [...document.querySelectorAll('#nav-sheet button')].map(b => b.textContent)), links = await m.evaluate(() => [...document.querySelectorAll('#nav-sheet a')].map(a => a.getAttribute('href')));
  ok(!o.hidden && o.inSheet && btns.join() === 'Order now,Book a demo' && links.join() === '#community,#can,#how,#hall', 'menu at 390: opens with focus inside, four links and both buttons', btns.join(', '));
  await m.screenshot({ path: path.join(here, 'shots', 'menu-open-m.jpg'), type: 'jpeg', quality: 82 });
  await m.keyboard.press('Escape'); await m.waitForTimeout(200);
  const c = await st();
  ok(c.hidden && c.onBtn, 'menu at 390: Escape closes it and focus returns to the button');
  await m.click('.nav-menu'); await m.waitForTimeout(200); await m.click('#nav-sheet a[href="#hall"]'); await m.waitForTimeout(1600);
  const top = await m.evaluate(() => document.getElementById('hall').getBoundingClientRect().top);
  ok((await st()).hidden && Math.abs(top) < 40, 'menu at 390: "Tournaments" scrolls to #hall and closes the sheet', 'top ' + Math.round(top));
  await m.close();
}

// ---------------- Hebrew
{
  const p = await page();
  await p.evaluate(() => K.setLang('he')); await p.waitForTimeout(500);
  const h = await p.evaluate(() => ({ dir: document.documentElement.dir, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ltr: [...document.querySelectorAll('.hof-r, .hof-crate, .hof-num, .hof-rate, .vc-score, .vc-count [dir]')].filter(e => !e.closest('[dir=ltr]')).map(e => e.className) }));
  ok(h.dir === 'rtl', 'Hebrew: dir="rtl"');
  ok(h.over <= 0, 'Hebrew: no sideways overflow at 1440', 'overflow ' + h.over);
  ok(!h.ltr.length, 'Hebrew: ratings, numbers and scores sit inside dir="ltr" elements', h.ltr.slice(0, 3).join(' | '));
  await p.close();
  const m = await page({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await m.evaluate(() => K.setLang('he')); await m.waitForTimeout(400);
  for (const id of ['community', 'can', 'voices']) { await toSel(m, '#' + id, 'start'); await m.waitForTimeout(150); }
  const mo = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(mo <= 0, 'Hebrew: no sideways overflow at 390', 'overflow ' + mo);
  await m.close();
}

ok(!ext.length, 'no network request during the run', ext.slice(0, 3).join(' | '));
ok(!errs.length, 'no page errors during the run', errs.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} check(s) FAILED` : '\nALL SECTION CHECKS PASS');
await b.close(); process.exit(fails ? 1 : 0);

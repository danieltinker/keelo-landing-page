// v7 page checker. Usage: node check.mjs <file.html> [--shots <dir>] [--links host1,host2] [--strip "words the strip must contain"] [--max-kb N] [--quick]
// --strip: unsolicited concept pages must say "Concept by Halom" (the default). A client draft names its own strip text.
// Prints one line per check, PASS or FAIL, and exits 1 if anything failed. --shots also writes review screenshots.
import { chromium } from 'playwright';
import fs from 'fs'; import path from 'path';
const file = path.resolve(process.argv[2]); const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const shots = arg('--shots'); const links = (arg('--links') || '').split(',').filter(Boolean); const quick = process.argv.includes('--quick'); const stripWords = arg('--strip') || 'Concept by Halom'; const maxKb = +(arg('--max-kb') || 2600); // a page with an inlined hero film names a higher limit
const url = 'file://' + file; let fails = 0; const say = (ok, name, detail = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : '')); };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (shots) fs.mkdirSync(shots, { recursive: true });
const shot = (p, n, o = {}) => shots ? p.screenshot({ path: path.join(shots, n + '.jpg'), type: 'jpeg', quality: 78, ...o }) : null;
const AUDIT = () => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) { const k = c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/); return k ? [k[1] * 255, k[2] * 255, k[3] * 255, k[4] === undefined ? 1 : +k[4]] : null; } const v = m[1].split(/[ ,/]+/).map(Number); return [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const over = (t, u) => { const a = t[3]; return [t[0] * a + u[0] * (1 - a), t[1] * a + u[1] * (1 - a), t[2] * a + u[2] * (1 - a), 1]; };
  // background under an element: walk up; an image, canvas or video behind it means "over art" (not measurable here)
  const bgOf = el => { const st = []; let e = el; while (e && e !== document.documentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none' || e.dataset.art !== undefined) return null; const c = parse(cs.backgroundColor); if (c && c[3] > 0) { st.push(c); if (c[3] >= .99) break; } e = e.parentElement; } if (!st.length || st[st.length - 1][3] < .99) { if (el.closest('[data-art]')) return null; } let base = parse(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1]; if (base[3] < 1) base = over(base, [255, 255, 255, 1]); for (let i = st.length - 1; i >= 0; i--) base = over(st[i], base); return base; };
  const bad = {}; let n = 0, art = 0;
  document.querySelectorAll('body *').forEach(el => {
    if (![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim().length > 1)) return;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || !el.offsetParent || el.closest('[aria-hidden=true]')) return;
    let op = 1, e = el; while (e && e !== document.body) { op *= +getComputedStyle(e).opacity; e = e.parentElement; } if (op < .6) return;
    const fg0 = parse(cs.color), bg = bgOf(el); if (!fg0) return; if (!bg) { art++; return; } const fg = over(fg0, bg);
    const L1 = lum(fg), L2 = lum(bg), r = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); const px = parseFloat(cs.fontSize), large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700), need = large ? 3 : 4.5; n++;
    if (r < need) { const k = el.tagName.toLowerCase() + '.' + String(el.className).split(' ').slice(0, 2).join('.') + ' "' + el.textContent.trim().slice(0, 24) + '"'; if (!bad[k] || bad[k] > r) bad[k] = +r.toFixed(2); }
  });
  return { n, art, bad: Object.entries(bad).sort((a, b) => a[1] - b[1]).slice(0, 10) };
};
// A. desktop load
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [], ext = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob|about):/.test(u)) ext.push(u.slice(0, 70)); });
  await p.goto(url); await p.waitForTimeout(2200); await shot(p, 'd-hero-02s');
  const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, strip: document.body.innerText.slice(0, 600), robots: (document.querySelector('meta[name=robots]') || {}).content || '', out: [...document.querySelectorAll('a[href^="http"]')].map(a => new URL(a.href).host), gl: [...document.querySelectorAll('canvas')].length, h: document.documentElement.scrollHeight, lang: document.documentElement.lang, title: document.title }));
  say(!errs.length, 'no page or console errors', errs.slice(0, 3).join(' | '));
  say(!ext.length, 'no external requests', ext.slice(0, 3).join(' | '));
  say(r.over <= 1, 'no horizontal overflow at 1440', 'overflow ' + r.over);
  say(r.strip.toLowerCase().includes(stripWords.toLowerCase()), `strip present in the first screen and says "${stripWords}"`);
  say(/noindex/.test(r.robots), 'meta robots noindex');
  const badOut = r.out.filter(h => !links.some(l => h.endsWith(l))); say(!badOut.length, 'no outbound links beyond the allowed list', badOut.slice(0, 4).join(', '));
  const kb = Math.round(fs.statSync(file).size / 1024); say(kb <= maxKb, 'file size', kb + ' KB (limit ' + maxKb + ')');
  console.log(`INFO  title "${r.title}" | lang ${r.lang} | page height ${r.h}px at 1440 | canvases ${r.gl}`);
  const a1 = await p.evaluate(AUDIT); say(!a1.bad.length, `text contrast at rest (${a1.n} measured, ${a1.art} sit over art and need a scrim you check by eye)`, a1.bad.map(x => x[1] + ' ' + x[0]).join(' | '));
  if (!quick) { await p.waitForTimeout(7000); await shot(p, 'd-hero-09s'); await p.waitForTimeout(11000); await shot(p, 'd-hero-20s'); const a2 = await p.evaluate(AUDIT); say(!a2.bad.length, `text contrast after 20 s of play (${a2.n} measured)`, a2.bad.map(x => x[1] + ' ' + x[0]).join(' | ')); }
  if (shots) { const h = r.h; for (let y = 0; y < h; y += 500) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(260); } const n = Math.ceil(h / 900); for (let i = 1; i < Math.min(n, 12); i++) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), i * 900); await p.waitForTimeout(900); await shot(p, 'd-scroll-' + String(i).padStart(2, '0')); } }
  // keyboard
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300); const seen = new Set(), noRing = [];
  for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const f = await p.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return null; const cs = getComputedStyle(el); el.dataset.kb = el.dataset.kb || String(Math.random()).slice(2, 8); return { id: el.dataset.kb, ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || /\d+px \d+px \d+px [2-9]px|inset/.test(cs.boxShadow), name: el.tagName.toLowerCase() + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20) + '"' }; }); if (!f || seen.has(f.id)) continue; seen.add(f.id); if (!f.ring) noRing.push(f.name); }
  say(seen.size >= 3 && !noRing.length, `keyboard: ${seen.size} controls reached by Tab, each with a visible focus ring`, noRing.slice(0, 5).join(' | '));
  await p.close();
}
// B. mobile
for (const w of [390, 360]) {
  const p = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); await p.goto(url); await p.waitForTimeout(2000);
  if (w === 390) await shot(p, 'm-hero');
  const r = await p.evaluate(() => { const cw = document.documentElement.clientWidth; const o = { over: document.documentElement.scrollWidth - cw, small: [], tiny: [] }; const nm = el => el.tagName.toLowerCase() + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 18) + '"';
    document.querySelectorAll('button, a[href], input, summary, [role=button], [tabindex="0"]').forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !el.offsetParent || el.closest('p, li') && el.tagName === 'A') return; if (r.height < 36 || r.width < 36) o.small.push(nm(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
    document.querySelectorAll('body *').forEach(el => { if (![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim().length > 1) || !el.offsetParent || el.closest('[aria-hidden=true]')) return; if (parseFloat(getComputedStyle(el).fontSize) < 11) o.tiny.push(nm(el)); });
    return { over: o.over, small: [...new Set(o.small)].slice(0, 6), tiny: [...new Set(o.tiny)].slice(0, 6) }; });
  say(r.over <= 1, `mobile ${w}: no horizontal overflow`, 'overflow ' + r.over); say(!r.small.length, `mobile ${w}: touch targets at least 36 px`, r.small.join(' | ')); say(!r.tiny.length, `mobile ${w}: no text under 11 px`, r.tiny.join(' | '));
  if (w === 390 && shots) { const h = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += 400) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(200); } for (let i = 1; i < Math.min(Math.ceil(h / 800), 10); i++) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), i * 800); await p.waitForTimeout(700); await shot(p, 'm-scroll-' + String(i).padStart(2, '0')); } }
  await p.close();
}
// C. reduced motion: nothing plays itself
{
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await p.goto(url); await p.waitForTimeout(2500);
  const r = await p.evaluate(async () => { let n = 0; const mo = new MutationObserver(m => n += m.length); mo.observe(document.body, { subtree: true, childList: true, characterData: true }); await new Promise(r => setTimeout(r, 4000)); mo.disconnect(); const run = document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations === Infinity).length; return { n, run }; });
  await shot(p, 'reduced-motion-hero'); say(r.n === 0 && r.run === 0, 'reduced motion: nothing plays itself (no text changes in 4 s, no endless animation)', `text changes ${r.n}, endless animations ${r.run}`); await p.close();
}
// D. main-thread cost
if (!quick) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const c = await p.context().newCDPSession(p); await c.send('Performance.enable'); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.goto(url); await p.waitForTimeout(3000);
  const m = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const win = async (ms, act) => { const a = await m(), t0 = Date.now(); if (act) await act(); const left = ms - (Date.now() - t0); if (left > 0) await p.waitForTimeout(left); const z = await m(), dt = (Date.now() - t0) / 1000; return Math.round((z.ScriptDuration - a.ScriptDuration + z.LayoutDuration - a.LayoutDuration + z.RecalcStyleDuration - a.RecalcStyleDuration) / dt * 100 / 4 * 10) / 10; };
  const idle = await win(6000); const scroll = await win(6000, async () => { const h = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += 110) { await p.mouse.wheel(0, 110); await p.waitForTimeout(45); } });
  say(idle <= 30 && scroll <= 30, 'main-thread cost (script + layout + style, % of one core, unthrottled equivalent)', `playing ${idle}%, scrolling ${scroll}% (limit 30; GPU cost of shaders is not measured here)`); await p.close();
}
console.log(fails ? `\n${fails} check(s) FAILED` : '\nALL CHECKS PASS'); await b.close(); process.exit(fails ? 1 : 0);

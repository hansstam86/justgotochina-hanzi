// Checks every line, station and word card, plays one word per station from line 2 on, and passes one sign test per line.
// Also checks that progress from the first version (80 words) survives. Run: node tools/test_lines.mjs <url> <folder for screenshots>
import { chromium } from '/Users/hansstam/.claude/skills/gstack/node_modules/playwright-core/index.mjs';
import { ALL, LINES, STATIONS } from '../js/words.js';
const [url, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const p = await ctx.newPage(), errors = [], overflow = [];
p.on('pageerror', e => errors.push(e.message)); p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
const shot = (n, o = {}) => p.screenshot({ path: `${out}/l-${n}.png`, ...o });
await p.goto(url + '?debug');
await p.evaluate(() => localStorage.setItem('zou1', JSON.stringify({ stars: { 0: 3, 1: 2, 79: 1 }, stamps: { 0: 1 }, music: true, taught: true })));
await p.reload(); await p.waitForTimeout(500);
console.log('old progress kept:', await p.textContent('#count'), '|', await p.textContent('#go')); await shot('menu', { fullPage: true });

const openLine = async (li) => { if (await p.isVisible('#card')) await p.click('#card-x'); if (await p.isVisible('#station')) await p.click('[data-home]'); await p.waitForSelector('#menu:not([hidden])'); if (!(await p.$(`[data-l="${li}"][aria-pressed=true]`))) await p.click(`[data-l="${li}"]`); };
for (let i = 0; i < ALL.length; i++) { // every word card
  const si = Math.floor(i / 10), li = STATIONS[si].li;
  if (i % 10 === 0) { await openLine(li); await p.click(`[data-s="${si}"]`); await p.waitForSelector('#station:not([hidden])'); if (i % 40 === 0) await shot('station' + si); }
  await p.click(`[data-w="${i}"]`); await p.waitForSelector('#card:not([hidden])');
  const r = await p.evaluate(() => { const l = document.querySelector('#card .lcd'), c = document.querySelector('#c-body canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let k = 3; k < d.length; k += 4) ink += d[k] > 0; return { over: l.scrollHeight - l.clientHeight, side: document.documentElement.scrollWidth - innerWidth, ink }; });
  if (r.over > 0 || r.side > 0 || r.ink < 50) overflow.push([ALL[i].zh, r]);
  await p.click('#card-x'); await p.waitForSelector('#station:not([hidden])');
}
console.log('word cards checked:', ALL.length, 'problems:', JSON.stringify(overflow));

for (let si = 8; si < STATIONS.length; si++) { // write one word per new station, with the space bar
  const i = si * 10 + (si * 3) % 10; await openLine(STATIONS[si].li); await p.click(`[data-s="${si}"]`); await p.click(`[data-w="${i}"]`); await p.click('#c-btns .key');
  await p.waitForSelector('#play:not([hidden])'); if (si === 19) { await p.waitForTimeout(600); await shot('play'); }
  for (let n = 0; n < 900 && await p.isVisible('#play'); n++) { await p.keyboard.press('Space'); await p.waitForTimeout(35); }
  await p.waitForSelector('.opts');
  for (let g = 0; g < 4 && !(await p.$('.opts .ok')); g++) { await (await p.$$('.opts button:not(.no)'))[0].click(); await p.waitForTimeout(100); }
  await p.waitForSelector('.res-stars');
}
console.log('one word written in each new station');
for (const [li, l] of LINES.entries()) { // last station of each line: sign test
  const si = l.from + l.n - 1; await openLine(li); await p.click(`[data-s="${si}"]`); await p.click('#test');
  for (let k = 0; k < 10; k++) {
    await p.waitForFunction(k => document.querySelector('#c-pos').textContent.includes(`${k} of 10`), k + 1);
    await p.evaluate(() => { const el = document.querySelector('#c-body'), A = window.zou.ALL, big = [...el.querySelectorAll('canvas')].find(c => !c.closest('.opts'))?.dataset.zh, q = el.querySelector('.q').textContent, say = el.querySelector('[data-say]')?.dataset.say, plain = t => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
      const w = big ? A.find(w => w.zh === big) : say ? A[+say] : A.find(w => q.includes(`"${plain(w.en)}"`));
      [...el.querySelectorAll('.opts button')].find(b => big ? b.textContent === plain(w.en) : b.firstChild.dataset.zh === w.zh).click(); });
  }
  await p.waitForSelector('.bigstamp'); console.log(l.en, '→', await p.textContent('.note')); if (li === 3) { await p.waitForTimeout(500); await shot('end'); }
}
await openLine(3); await shot('menu-tech');
console.log('errors:', [...new Set(errors)]); await b.close();

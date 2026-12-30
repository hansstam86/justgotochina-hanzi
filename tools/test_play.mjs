// Plays all 80 words in a phone-sized Chrome. Run: node tools/test_play.mjs <url> <folder for screenshots>
import { chromium } from '/Users/hansstam/.claude/skills/gstack/node_modules/playwright-core/index.mjs';
const [url, out, count = 80] = process.argv.slice(2); // optional: how many words to play
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message));
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const shot = (n, o = {}) => p.screenshot({ path: `${out}/s-${n}.png`, ...o });

/** Draws strokes with the mouse until the check card shows. */
async function write(tag) {
  let n = 0;
  while (await p.isVisible('#play')) {
    const pts = await p.evaluate(() => {
      const z = window.zou, r = z.run; if (!r || !r.trace) return null;
      const c = document.getElementById('cv').getBoundingClientRect();
      return Array.from({ length: 9 }, (_, i) => { const q = z.at(r.trace.m, i / 8); return [c.left + z.box.x + q[0] * z.box.s, c.top + z.box.y + q[1] * z.box.s]; });
    });
    if (!pts) { await p.waitForTimeout(60); continue; }
    if (tag && n === 0) { await p.waitForTimeout(700); await shot(tag + '-a'); }
    await p.mouse.move(...pts[0]); await p.mouse.down();
    for (let i = 1; i < 9; i++) { await p.mouse.move(...pts[i]); if (tag && i === 5 && n === 3) await shot(tag + '-b'); if (tag && i === 5 && await p.evaluate(() => window.zou.run.round === 3 && window.zou.run.k === 2)) await shot(tag + '-c'); }
    await p.mouse.up(); n++;
    if (n > 400) throw new Error('stuck');
    await p.waitForTimeout(30);
  }
  return n;
}
async function answer() {
  for (let g = 0; g < 6; g++) {
    if (!(await p.$('.opts'))) return;
    await (await p.$$('.opts button:not(.no)'))[0].click(); await p.waitForTimeout(120);
    if (await p.$('.opts .ok')) { await p.waitForTimeout(1050); return; }
  }
}

await p.goto(url + '?debug'); await p.waitForTimeout(600); await shot('01menu');
await p.click('#go'); await p.waitForTimeout(400); await shot('02intro');
await p.click('#c-btns .key'); await p.waitForTimeout(200);
console.log('first word, strokes:', await write('03play')); await p.waitForTimeout(300); await shot('04check');
await answer(); await p.waitForTimeout(300); await shot('05result');
await p.click('#card-x'); await p.waitForTimeout(200); await shot('06station');
let total = 0; const t0 = Date.now();
for (let i = 1; i < +count; i++) {
  if (await p.isVisible('#card')) await p.click('#card-x');
  await p.click('[data-home]'); await p.waitForSelector('#menu:not([hidden])');
  await p.click(`[data-s="${Math.floor(i / 10)}"]`); await p.click(`[data-w="${i}"]`); await p.click('#c-btns .key'); await p.waitForTimeout(80);
  total += await write(i === 46 || i === +count - 1 ? '07word' : null); await answer();
}
console.log('other words, strokes:', total, 'seconds:', Math.round((Date.now() - t0) / 1000));
await shot('08last'); await p.click('#card-x'); await p.click('#test'); await p.waitForTimeout(200); await shot('09test');
for (let k = 0; k < 10; k++) {
  await p.waitForFunction(k => document.querySelector('#c-pos').textContent.includes(`${k} of 10`), k + 1);
  await p.evaluate(() => {
    const el = document.querySelector('#c-body'), A = window.zou.ALL, big = [...el.querySelectorAll('canvas')].find(c => !c.closest('.opts'))?.dataset.zh, q = el.querySelector('.q').textContent, say = el.querySelector('[data-say]')?.dataset.say;
    const w = big ? A.find(w => w.zh === big) : say ? A[+say] : A.find(w => q.includes(`"${w.en}"`));
    [...el.querySelectorAll('.opts button')].find(b => big ? b.textContent === w.en : b.firstChild.dataset.zh === w.zh).click();
  });
}
await p.waitForSelector('.bigstamp'); await p.waitForTimeout(500); await shot('10stamp'); await p.click('text=Back to the words'); await p.click('[data-home]'); await p.waitForTimeout(200); await shot('11done', { fullPage: true });
await p.reload(); await p.waitForTimeout(2000);
console.log('after reload:', await p.textContent('#tally'), '|', await p.textContent('#offline'));
await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(700);
await p.click('#go'); await p.click('#c-btns .key'); await p.waitForTimeout(500);
console.log('offline, game opens:', await p.isVisible('#play'));
console.log('errors:', [...new Set(errors)]);
await browser.close();

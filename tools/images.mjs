// Renders the PNG icons and the share image from our own files. Run: node tools/images.mjs
import fs from 'node:fs';
import { chromium } from '/Users/hansstam/.claude/skills/gstack/node_modules/playwright-core/index.mjs';
const icon = fs.readFileSync('icon.svg', 'utf8'), data = JSON.parse(fs.readFileSync('data/strokes.json', 'utf8'));
const font = fs.readFileSync('fonts/sg.woff2').toString('base64'), ext = fs.readFileSync('fonts/sg-ext.woff2').toString('base64');
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage();
for (const n of [180, 192, 512]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${icon}`);
  await p.screenshot({ path: `icon-${n}.png` });
}
const box = (c, red) => `<svg viewBox="0 0 1024 1024" class="b"><rect x="6" y="6" width="1012" height="1012" fill="#fbfbf6" stroke="#d6402f" stroke-width="12"/><path d="M0 0L1024 1024M1024 0L0 1024M512 0V1024M0 512H1024" stroke="#d6402f" stroke-opacity=".35" stroke-width="5" stroke-dasharray="26 22"/><g transform="translate(0 900) scale(1 -1)">${data[c].s.map((s, i) => `<path d="${s}" fill="${i >= red ? '#d6402f' : '#15211d'}"/>`).join('')}</g></svg>`;
await p.setViewportSize({ width: 1200, height: 630 });
await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font});font-weight:300 700}@font-face{font-family:S;src:url(data:font/woff2;base64,${ext});font-weight:300 700;unicode-range:U+0100-02BA}
body{margin:0;width:1200px;height:630px;background:#15211d;color:#f3f2ec;font-family:S;display:flex;align-items:center;gap:56px;padding:0 64px;box-sizing:border-box}
h1{font-size:120px;line-height:1;margin:0 0 22px;letter-spacing:-.03em}p{font-size:38px;line-height:1.25;margin:0;color:#d5ddd7}small{display:block;margin-top:34px;font-size:27px;color:#a9b8b0}.g{display:grid;grid-template-columns:250px 250px;gap:16px;flex:none}.b{width:250px;display:block}</style>
<div><h1>Zǒu!</h1><p>Learn to read China before you land.</p><small>hanzi.justgotochina.com</small></div><div class="g">${box('出', 5)}${box('口', 2)}${box('不', 4)}${box('辣', 9)}</div>`);
await p.waitForTimeout(400); await p.screenshot({ path: 'og.png' });
await b.close();

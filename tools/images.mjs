// Renders the icons and the share image with the game's own LCD code. Serve the folder first. Run: node tools/images.mjs http://localhost:8123/
import fs from 'node:fs';
import { chromium } from '/Users/hansstam/.claude/skills/gstack/node_modules/playwright-core/index.mjs';
const url = process.argv[2], b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(url + 'licenses/FusionPixel-OFL.txt'); // same origin, no game running
const cells = await p.evaluate(async (url) => { const l = await import(url + 'js/lcd.js'); l.setData(await (await fetch(url + 'data/strokes.json')).json());
  document.body.innerHTML = l.pix('走', 40, 1); l.paint(document.body); const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, 40, 40).data; return Array.from({ length: 1600 }, (_, i) => d[i * 4 + 3] > 0); }, url);
let path = ''; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (cells[y * 40 + x]) { let w = 1; while (x + w < 40 && cells[y * 40 + x + w]) w++; path += `M${x} ${y}h${w}v1h-${w}z`; x += w - 1; }
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#45443d"/><rect x="36" y="36" width="440" height="440" rx="14" fill="#a8b58b"/><path transform="translate(76 76) scale(9)" d="${path}" fill="#1b2415" shape-rendering="crispEdges"/></svg>`;
fs.writeFileSync('icon.svg', svg);
await p.evaluate(async ({ url }) => {
  const l = await import(url + 'js/lcd.js');
  document.head.innerHTML = `<link rel="stylesheet" href="${url}style.css"><style>body{width:1200px;height:630px;overflow:hidden;display:flex;align-items:center;gap:50px;padding:0 60px;white-space:normal}h1{font-size:128px;line-height:1;letter-spacing:-.03em;margin-bottom:20px}.t{font-size:40px;line-height:1.25;font-weight:500}.s{font-size:27px;margin-top:34px;color:#5b574b}.lcd{flex:none;width:560px;padding:26px 22px 20px;border-width:16px;border-radius:22px;text-align:center;font-size:36px}.lcd canvas{margin:0 auto 12px}</style>`;
  document.body.innerHTML = `<div><h1>Zǒu!</h1><p class="t">Learn to read China before you land.</p><p class="s">hanzi.justgotochina.com</p></div><div class="lcd">${l.pix('出口', 60, 4)}<p style="font-size:48px">chū kǒu</p><p>exit</p></div>`;
  l.paint(document.body); await document.fonts.ready;
}, { url });
await p.waitForTimeout(900); await p.evaluate(async (url) => (await import(url + 'js/lcd.js')).paint(document.body), url); await p.screenshot({ path: 'og.png' });
for (const n of [180, 192, 512]) { const q = await b.newPage({ viewport: { width: 800, height: 800 } }); await q.setContent(`<style>body{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`); await q.screenshot({ path: `icon-${n}.png`, clip: { x: 0, y: 0, width: n, height: n } }); }
await b.close();

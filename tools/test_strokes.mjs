// Every stroke must accept an honest, slightly shaky trace, and refuse a backwards one or a tap. Run: node tools/test_strokes.mjs
import fs from 'node:fs';
import { median, at, Trace } from '../js/geom.js';
const data = JSON.parse(fs.readFileSync('data/strokes.json', 'utf8'));
const failed = [], backwards = [], taps = []; let n = 0;
for (const c in data) data[c].m.forEach((raw, k) => {
  n++; const m = median(raw), id = `${c}${k + 1}(${m.len.toFixed(2)})`;
  for (const [steps, shake] of [[30, 0.03], [6, 0.03], [12, 0.05]]) {
    const j = () => (Math.random() - 0.5) * 2 * shake, t = new Trace(m);
    t.down(...at(m, 0).map(v => v + j()));
    for (let i = 1; i <= steps; i++) t.move(...at(m, i / steps).map(v => v + j()));
    if (!t.up()) failed.push(id);
  }
  const r = new Trace(m); r.down(...at(m, 1)); for (let i = 1; i <= 20; i++) r.move(...at(m, 1 - i / 20)); if (r.up()) backwards.push(id);
  const z = new Trace(m); z.down(...at(m, 0)); z.move(...at(m, 0.02)); if (z.up()) taps.push(id);
});
console.log(n, 'strokes');
console.log('honest traces refused:', failed.length, failed.slice(0, 15).join(' '));
console.log('backwards accepted:', backwards.length, backwards.slice(0, 15).join(' '));
console.log('taps accepted:', taps.length, taps.slice(0, 15).join(' '));

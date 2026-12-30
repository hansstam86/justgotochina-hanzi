// The LCD: everything Chinese is drawn as cells on a small grid, straight from the stroke data.
import { median, SVG, BASE } from './geom.js';
export const N = 96; // cells across the writing area
export const C = { off: 0, grid: 1, faint: 2, light: 3, mid: 4, ink: 5 };
const HEX = ['#a8b58b', '#9aa77d', '#95a279', '#808d65', '#5c6945', '#1b2415'];
const RGBA = new Uint32Array(HEX.map(h => { const v = parseInt(h.slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0; }));

let DATA = null; const glyphs = new Map();
export const setData = (d) => { DATA = d; }; export const hasData = () => !!DATA;
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const scratch = canvas(N), sg = scratch.getContext('2d', { willReadFrequently: true });
function raster(g, paths, n, x = 0) { g.save(); g.translate(x, 0); g.scale(n / SVG, -n / SVG); g.translate(0, -BASE); for (const p of paths) g.fill(p); g.restore(); }

/** Strokes of one character: path, middle line, its cells, and how far along the stroke each cell lies (0..1). */
export function glyph(ch) {
  if (glyphs.has(ch)) return glyphs.get(ch);
  const out = DATA[ch].s.map((s, k) => {
    const path = new Path2D(s), m = median(DATA[ch].m[k]); sg.clearRect(0, 0, N, N); raster(sg, [path], N);
    const px = sg.getImageData(0, 0, N, N).data, cells = [], along = [], last = m.pts.length - 1;
    for (let i = 0; i < N * N; i++) if (px[i * 4 + 3] > 110) {
      const x = (i % N + 0.5) / N, y = (Math.floor(i / N) + 0.5) / N; let best = 9, bi = 0;
      m.pts.forEach((p, j) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; bi = j; } }); cells.push(i); along.push(bi / last);
    }
    return { path, m, cells, along };
  });
  glyphs.set(ch, out); return out;
}

/** HTML for a word in pixels: n cells per character, each `scale` CSS pixels wide. paint() fills it in. */
export const pix = (zh, n, scale) => { const c = [...zh].length; return `<canvas class="px" role="img" aria-label="${zh}" data-zh="${zh}" data-n="${n}" width="${n * c}" height="${n}" style="width:${n * c * scale}px"></canvas>`; };
export function paint(root) {
  if (!DATA) return;
  for (const el of root.querySelectorAll('canvas[data-zh]')) {
    const n = +el.dataset.n, g = el.getContext('2d', { willReadFrequently: true }), cs = [...el.dataset.zh]; g.clearRect(0, 0, el.width, el.height); g.fillStyle = getComputedStyle(el).color;
    cs.forEach((c, i) => raster(g, glyph(c).map(s => s.path), n, i * n));
    const d = g.getImageData(0, 0, el.width, el.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 105 ? 255 : 0; g.putImageData(d, 0, 0); // no grey edges
  }
}

/** The writing area. Draw into cells, then flush() puts them on screen with the gaps between the dots. */
export class Panel {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.lo = canvas(N); this.lg = this.lo.getContext('2d'); this.img = this.lg.createImageData(N, N); this.buf = new Uint32Array(this.img.data.buffer); this.box = { x: 0, y: 0, s: 0 }; }
  resize(r) {
    if (!r.width || !r.height) return null; const dpr = Math.min(3, devicePixelRatio || 1); this.dpr = dpr;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    const cell = this.cell = Math.max(1, Math.floor(Math.min(r.width - 12, r.height - 8, 480) * dpr / N)), s = cell * N; this.s = s; this.x = Math.floor((this.cv.width - s) / 2); this.y = Math.floor((this.cv.height - s) / 2);
    this.gap = canvas(s); const g = this.gap.getContext('2d'); g.fillStyle = HEX[0]; g.globalAlpha = 0.5; if (cell > 2) for (let i = 0; i < N; i++) { g.fillRect(i * cell, 0, 1, s); g.fillRect(0, i * cell, s, 1); }
    return this.box = { x: this.x / dpr, y: this.y / dpr, s: s / dpr };
  }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) this.buf[y * N + x] = RGBA[c]; }
  paper() { // the practice square: border, cross and diagonals
    this.buf.fill(RGBA[C.off]);
    for (let i = 0; i < N; i++) { if (i % 4 < 2) { this.set(i, i, C.grid); this.set(N - 1 - i, i, C.grid); this.set(i, N / 2, C.light); this.set(N / 2, i, C.light); } for (const e of [0, N - 1]) { this.set(i, e, C.mid); this.set(e, i, C.mid); } }
  }
  stroke(s, c, upTo = 1) { for (let i = 0; i < s.cells.length; i++) if (s.along[i] <= upTo) this.buf[s.cells[i]] = RGBA[c]; }
  block(x, y, r, c) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) this.set(x + i, y + j, c); }
  start([x, y], on) { x = Math.round(x * N); y = Math.round(y * N); this.block(x, y, 4, C.off); this.block(x, y, 3, on ? C.ink : C.mid); if (!on) this.block(x, y, 2, C.off); }
  ring([x, y], r, c) { const n = Math.ceil(r * 7); for (let i = 0; i < n; i++) this.set(x * N + Math.cos(i / n * 6.2832) * r, y * N + Math.sin(i / n * 6.2832) * r, c); }
  arrow([x, y], a, b) {
    const an = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const [w, c] of [[1, C.ink], [0, C.off]]) for (const side of [-1, 1]) for (let i = 0; i <= 10; i++) { const u = i / 2, q = an + side * 2.45; this.block(x * N + Math.cos(an) * 2 + Math.cos(q) * u, y * N + Math.sin(an) * 2 + Math.sin(q) * u, w, c); }
  }
  trail(pts) { for (const [x, y] of pts) this.set(x * N, y * N, C.mid); }
  flush() {
    this.lg.putImageData(this.img, 0, 0); const g = this.g; g.imageSmoothingEnabled = false; g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.drawImage(this.lo, this.x, this.y, this.s, this.s); g.drawImage(this.gap, this.x, this.y);
  }
}

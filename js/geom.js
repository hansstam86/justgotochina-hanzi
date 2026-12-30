// Stroke geometry. Data box: 1024 units, y up, baseline at 900. Everything here uses 0..1 with y down.
export const SVG = 1024, BASE = 900;
export function median(pts, n = 48) {
  const p = pts.map(([x, y]) => [x / SVG, (BASE - y) / SVG]), cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = cum[cum.length - 1] || 1e-6, out = [];
  for (let k = 0, i = 1; k < n; k++) {
    const d = L * k / (n - 1); while (i < p.length - 1 && cum[i] < d) i++;
    const t = Math.min(1, Math.max(0, (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1e-6)));
    out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
  }
  return { pts: out, len: L };
}
export const at = (m, t) => { const f = Math.min(1, Math.max(0, t)) * (m.pts.length - 1), i = Math.min(m.pts.length - 2, Math.floor(f)), u = f - i, a = m.pts[i], b = m.pts[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };

const TOL = 0.115;
/** Follows a finger along one stroke. Progress only grows, so a backwards trace gets nowhere. */
export class Trace {
  constructor(m) { this.m = m; this.p = 0; this.on = false; this.last = null; this.stray = 0; }
  down(x, y) {
    let best = 9, bi = 0; const n = this.m.pts.length, max = Math.ceil(n * 0.35);
    for (let i = 0; i < max; i++) { const d = Math.hypot(this.m.pts[i][0] - x, this.m.pts[i][1] - y); if (d < best) { best = d; bi = i; } }
    const e = this.m.pts[n - 1], s = this.m.pts[0], nearEnd = Math.hypot(e[0] - x, e[1] - y) < Math.hypot(s[0] - x, s[1] - y);
    this.on = best < 0.16 && !(nearEnd && this.m.len > 0.15 && this.m.len < 0.4); this.p = 0; this.stray = 0; this.last = [x, y];
    return this.on;
  }
  move(x, y) {
    if (!this.on) return;
    const [lx, ly] = this.last, d = Math.hypot(x - lx, y - ly), steps = Math.max(1, Math.ceil(d / 0.02));
    for (let i = 1; i <= steps; i++) this.sample(lx + (x - lx) * i / steps, ly + (y - ly) * i / steps);
    this.last = [x, y];
  }
  sample(x, y) {
    const n = this.m.pts.length, from = Math.floor(this.p * (n - 1)), to = Math.min(n - 1, from + Math.ceil(n * Math.min(1, 0.1 / this.m.len + 0.06)));
    let best = 9, bi = from;
    for (let i = from; i <= to; i++) { const d = Math.hypot(this.m.pts[i][0] - x, this.m.pts[i][1] - y); if (d < best) { best = d; bi = i; } }
    if (best < TOL) this.p = Math.max(this.p, bi / (n - 1)); else this.stray++;
  }
  up() { const ok = this.on && this.p >= (this.m.len < 0.22 ? 0.55 : 0.75); this.on = false; return ok; }
}

// All music is made here, live, with Web Audio. Every station has its own tempo, key and pattern; layers join as the streak grows.
const PENTA = [0, 2, 4, 7, 9];
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const KITS = [ // root note, bass steps (16ths), hat steps, melody of scale degrees (one per 8th, null = rest)
  { root: 50, bass: [0, 8], hat: [4, 12], mel: [0, null, 2, null, 4, null, 2, null] },
  { root: 53, bass: [0, 6, 8], hat: [2, 6, 10, 14], mel: [0, 2, null, 4, null, 3, 2, null] },
  { root: 48, bass: [0, 6, 10], hat: [2, 6, 10, 14], mel: [4, null, 3, 2, null, 0, 2, null] },
  { root: 55, bass: [0, 3, 8, 11], hat: [2, 6, 10, 14], mel: [0, null, 4, null, 5, 4, null, 2] },
  { root: 52, bass: [0, 6, 8, 14], hat: [0, 2, 4, 6, 8, 10, 12, 14], mel: [2, 4, 5, null, 4, 2, null, 0] },
  { root: 50, bass: [0, 3, 6, 10], hat: [2, 6, 10, 14, 15], mel: [5, null, 4, 2, 4, null, 0, 2] },
  { root: 57, bass: [0, 4, 7, 10], hat: [2, 4, 6, 10, 12, 14], mel: [0, 2, 4, 5, null, 5, 4, 2] },
  { root: 53, bass: [0, 3, 6, 8, 11, 14], hat: [0, 2, 4, 6, 8, 10, 12, 14], mel: [4, 5, 7, 5, 4, null, 2, 4] },
];
export class Sound {
  constructor() { this.ctx = null; this.clips = new Map(); this.level = 0; this.playing = false; this.music = true; }
  async unlock() {
    if (!this.ctx) {
      const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      this.out = C.createDynamicsCompressor(); this.out.connect(C.destination);
      this.band = C.createGain(); this.band.gain.value = 0.55; this.band.connect(this.out);
      this.fx = C.createGain(); this.fx.gain.value = 0.7; this.fx.connect(this.out);
      this.voice = C.createGain(); this.voice.gain.value = 1.5; this.voice.connect(this.out);
      const b = this.noise = C.createBuffer(1, C.sampleRate / 2, C.sampleRate), d = b.getChannelData(0); for (let i = 0, v = 0; i < d.length; i++) { if (i % 5 === 0) v = Math.random() * 2 - 1; d[i] = v; } // held samples: crunchy, like an old sound chip
    }
    // iOS can leave resume() pending: never wait longer than a moment
    if (this.ctx.state !== 'running') await Promise.race([this.ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]);
  }
  get now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  /** The moment the player is hearing right now. */
  get heard() { return this.now - (this.ctx?.outputLatency || this.ctx?.baseLatency || 0); }
  async clip(i) {
    if (!this.clips.has(i)) this.clips.set(i, fetch(`audio/${String(i).padStart(2, '0')}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => this.ctx.decodeAudioData(b)).catch(() => { this.clips.delete(i); return null; }));
    return this.clips.get(i);
  }
  async say(i) {
    await this.unlock(); const b = await this.clip(i); if (!b) return 0;
    this.saying?.stop(); const s = this.saying = this.ctx.createBufferSource(), t = this.ctx.currentTime; s.buffer = b; s.connect(this.voice); s.start();
    const g = this.band.gain, full = 0.55; g.cancelScheduledValues(t); g.setTargetAtTime(full * 0.3, t, 0.03); g.setTargetAtTime(full, t + b.duration, 0.15);
    return b.duration;
  }
  start(kit, bpm) {
    this.stop(); this.kit = KITS[kit % KITS.length]; this.spb = 60 / bpm; this.t0 = this.now + 0.12; this.step = 0; this.level = 0; this.playing = true;
    this.timer = setInterval(() => this.pump(), 25); this.pump();
  }
  stop() { clearInterval(this.timer); this.playing = false; }
  pump() {
    if (!this.ctx) return; const s16 = this.spb / 4;
    let t = this.t0 + this.step * s16;
    if (t < this.now - 0.2) { this.step = Math.ceil((this.now - this.t0) / s16); t = this.t0 + this.step * s16; } // woke up after a pause
    while (t < this.now + 0.12) { if (this.music) this.play(this.step, Math.max(t, this.now)); this.step++; t = this.t0 + this.step * s16; }
  }
  play(n, t) {
    const k = this.kit, s = n % 16, bar = Math.floor(n / 16), L = this.level, shift = [0, 0, -3, -5][bar % 4];
    if (s % 8 === 0) this.kick(t); else if (L >= 3 && s % 4 === 0) this.kick(t, 0.5);
    if (s % 8 === 4) this.block(t);
    if (L >= 1 && k.bass.includes(s)) this.tone(hz(k.root - 12 + shift), t, 0.26, 'triangle', 0.5, this.band);
    if (L >= 2 && k.hat.includes(s)) this.hiss(t, 0.035, 7500, 0.16);
    if (L >= 2 && s % 2 === 0) { const d = k.mel[(s / 2 + (bar % 2 ? 3 : 0)) % 8]; if (d !== null) this.pluck(this.note(d + (L >= 5 ? 5 : 0)), t, 0.16); }
    if (L >= 4 && s % 8 === 4) this.hiss(t, 0.14, 1800, 0.35);
    if (L >= 4 && s === 0) for (let i = 0; i < 16; i++) this.tone(hz(k.root + 12 + shift + PENTA[[0, 2, 4, 2][i % 4]]), t + i * this.spb / 4, this.spb / 5, 'pulse', 0.05, this.band); // fast chip arpeggio
  }
  note(d) { return hz(this.kit.root + 12 + 12 * Math.floor(d / 5) + PENTA[((d % 5) + 5) % 5]); }
  env(g, t, len, v) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); }
  tone(f, t, len, type, v, to) { const C = this.ctx, o = C.createOscillator(), g = C.createGain(); if (type === 'pulse') o.setPeriodicWave(this.pulse ||= this.makePulse(0.25)); else o.type = type; o.frequency.value = f; this.env(g, t, len, v); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02); return o; }
  kick(t, v = 0.9) { const o = this.tone(120, t, 0.24, 'sine', v, this.band); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11); }
  block(t) { this.tone(880, t, 0.05, 'pulse', 0.16, this.band); } // blip on 2 and 4
  hiss(t, len, f, v) { const C = this.ctx, s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = this.noise; q.type = 'highpass'; q.frequency.value = f; this.env(g, t, len, v); s.connect(q).connect(g).connect(this.band); s.start(t); s.stop(t + len + 0.02); }
  /** A 25% pulse wave, the voice of 8-bit game music. */
  makePulse(d) { const n = 24, a = new Float32Array(n), b = new Float32Array(n); for (let k = 1; k < n; k++) { a[k] = 2 / (k * Math.PI) * Math.sin(2 * Math.PI * k * d); b[k] = 2 / (k * Math.PI) * (1 - Math.cos(2 * Math.PI * k * d)); } return this.ctx.createPeriodicWave(a, b); }
  pluck(f, t, v, to = this.band) { this.tone(f, t, 0.32, 'pulse', v * 0.5, to); this.tone(f, t + 0.13, 0.2, 'pulse', v * 0.14, to); }
  /** Each stroke plays the next note, so every character has its own little tune. */
  stroke(i, q) { if (!this.ctx || !this.kit) return; const d = [0, 1, 2, 3, 4, 5, 4, 3, 2, 4, 5, 6, 7, 5][i % 14]; this.pluck(this.note(d + 5), this.now, q > 0.9 ? 0.5 : 0.35, this.fx); if (q > 0.9) this.pluck(this.note(d + 7), this.now + 0.03, 0.25, this.fx); }
  miss() { if (this.ctx) this.tone(140, this.now, 0.14, 'triangle', 0.3, this.fx); }
  win() { if (!this.ctx) return; this.kit ||= KITS[0]; [0, 2, 4, 5, 7].forEach((d, i) => this.pluck(this.note(d + 5), this.now + i * 0.08, 0.35, this.fx)); }
}

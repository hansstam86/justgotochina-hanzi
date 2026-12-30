import { STATIONS, ALL } from './words.js';
import { median, at, Trace, SVG, BASE } from './geom.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id), sound = new Sound();
const RED = '#d6402f', INK = '#15211d';
const idx = (si, wi) => si * 10 + wi;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- progress ----------
const KEY = 'zou1'; let save = { stars: {}, stamps: {}, music: true, taught: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };
const learned = () => ALL.filter((_, i) => save.stars[i]).length;
const inStation = (si) => STATIONS[si].words.filter((_, wi) => save.stars[idx(si, wi)]).length;
const nextWord = () => { const i = ALL.findIndex((_, i) => !save.stars[i]); return i; };

// ---------- helpers ----------
const TONES = [[1, /[āēīōūǖ]/], [2, /[áéíóúǘ]/], [3, /[ǎěǐǒǔǚ]/], [4, /[àèìòùǜ]/]];
const tone = (s) => (TONES.find(([, r]) => r.test(s)) || [0])[0];
const pinyin = (py) => py.split(' ').map(s => `<span class="t${tone(s)}">${s}</span>`).join(' ');
const stars = (n) => [1, 2, 3].map(k => k <= n ? '★' : '<i>★</i>').join('');
const len = (w) => 'w' + [...w.zh].length;
const zh = (t, c = '') => `<span class="zh ${c}" lang="zh-CN">${t}</span>`;

let screen = 'menu', curStation = 0;
function show(id) { for (const s of ['menu', 'station', 'play', 'card']) $(s).hidden = s !== id; screen = id; if (id !== 'play') { sound.stop(); run = null; } scrollTo(0, 0); }
// The phone's back button goes one screen up instead of leaving the game.
function open(id) { if (history.state?.s !== id) history[screen === 'menu' ? 'pushState' : 'replaceState']({ s: id }, ''); show(id); }
addEventListener('popstate', () => menu());
const home = () => history.state?.s ? history.back() : menu();

// ---------- menu ----------
function menu() {
  const n = learned(), nx = nextWord();
  $('go').textContent = n === 0 ? 'Start with one stroke' : nx < 0 ? 'Practise a word' : `Next word: ${ALL[nx].en}`;
  $('tally').textContent = n === 0 ? 'Free, no account. Best with sound on.' : n === 80 ? 'All 80 words. You can read more of China than most visitors.' : `${n} of 80 words written`;
  $('line').innerHTML = STATIONS.map((s, si) => {
    const k = inStation(si);
    return `<li class="${k === 10 ? 'done' : k ? 'some' : ''}"><button class="stop" type="button" data-s="${si}"><span class="dot">${si + 1}</span><span class="tx"><b>${s.en} ${zh(s.zh)}</b><small>${s.sub}</small></span>${save.stamps[si] ? `<span class="stamp" lang="zh-CN" aria-label="Test passed">通过</span>` : `<span class="n">${k}/10</span>`}</button></li>`;
  }).join('');
  show('menu');
}
$('line').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) station(+b.dataset.s); };
$('go').onclick = () => { const i = nextWord(); intro(i < 0 ? Math.floor(Math.random() * 80) : i); };
let sure = false;
$('reset').onclick = (e) => { if (!sure) { sure = true; e.target.textContent = 'Tap again to erase everything'; return; } sure = false; save = { stars: {}, stamps: {}, music: save.music, taught: false }; store(); e.target.textContent = 'Erase my progress'; menu(); };

// ---------- station ----------
function station(si) {
  curStation = si; const s = STATIONS[si];
  $('st-en').textContent = s.en; $('st-zh').textContent = s.zh;
  $('words').innerHTML = s.words.map((_, wi) => { const w = ALL[idx(si, wi)]; return `<li class="${len(w)}"><button type="button" data-w="${idx(si, wi)}">${zh(w.zh)}<span><span class="en">${w.en}</span><span class="py">${pinyin(w.py)}</span></span><span class="stars" aria-label="${save.stars[idx(si, wi)] || 0} of 3 stars">${stars(save.stars[idx(si, wi)] || 0)}</span></button></li>`; }).join('');
  $('test').textContent = save.stamps[si] ? 'Take the sign test again' : 'Sign test: earn the stamp';
  open('station');
}
$('words').onclick = (e) => { const b = e.target.closest('[data-w]'); if (b) intro(+b.dataset.w); };
$('test').onclick = () => test(curStation);
document.querySelector('[data-home]').onclick = home;

// ---------- cards ----------
function card(pos, body, btns) {
  $('c-pos').textContent = pos; $('c-body').innerHTML = body; $('c-btns').innerHTML = '';
  for (const [label, fn, red] of btns) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (red ? ' red' : ''); b.textContent = label; b.onclick = fn; $('c-btns').append(b); }
  open('card');
}
const back = () => station(curStation);
$('card-x').onclick = back;
$('c-body').addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) sound.say(+b.dataset.say); });

function intro(i) {
  const w = ALL[i]; curStation = w.si;
  card(`${STATIONS[w.si].en}, word ${w.wi + 1} of 10`,
    `<div class="big ${len(w)}" lang="zh-CN">${w.zh}</div><div class="pinyin">${pinyin(w.py)}</div><div class="mean">${w.en}</div><button class="say" type="button" data-say="${i}">▶ Hear it</button><p class="note">${w.note}</p>`,
    [['Write it', () => play(i), true]]);
  sound.say(i); strokes();
}

// ---------- stroke data ----------
let DATA = null, loading = null;
const strokes = () => loading ||= fetch('data/strokes.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => DATA = d).catch(() => { loading = null; });
const glyphs = new Map();
function glyph(c) {
  if (!glyphs.has(c)) glyphs.set(c, DATA[c].s.map((s, k) => ({ path: new Path2D(s), m: median(DATA[c].m[k]) })));
  return glyphs.get(c);
}

// ---------- play ----------
let run = null; const cv = $('cv'), g = cv.getContext('2d');
let box = { x: 0, y: 0, s: 100 }, dpr = 1;
function size() {
  const r = $('paper').getBoundingClientRect(); if (!r.width) return; dpr = Math.min(3, devicePixelRatio || 1);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const s = Math.min(r.width - 32, r.height - 24, 520); box = { x: (r.width - s) / 2, y: (r.height - s) / 2, s };
}
new ResizeObserver(size).observe($('paper'));

async function play(i) {
  await Promise.all([strokes(), sound.unlock()]);
  if (!DATA) { card('', '<p class="q">The characters did not load.</p><p class="note">Check your connection and try again.</p>', [['Try again', () => play(i), true]]); return; }
  const w = ALL[i], cs = [...w.zh], total = cs.reduce((n, c) => n + glyph(c).length, 0), rounds = total > 15 ? 2 : 3;
  run = { i, w, cs, rounds, round: 0, ci: 0, k: 0, streak: 0, best: 0, hits: 0, q: 0, slips: 0, miss: 0, total: total * rounds, trace: null, wait: 0, fx: [], openAt: 0, judgeUntil: 0 };
  open('play'); size(); judge('', '');
  sound.music = save.music; sound.start(w.si, STATIONS[w.si].bpm);
  if (!save.taught) judge('Follow the stroke from the red dot', 'c', 6);
  begin(); loop();
}
/** Opens the next stroke. */
function begin() { const r = run; r.trace = new Trace(glyph(r.cs[r.ci])[r.k].m); r.openAt = sound.heard; hud(); }
function hud() {
  const r = run, cs = r.cs.map((c, j) => j === r.ci ? `<b>${c}</b>` : c).join('');
  $('h-zh').innerHTML = r.cs.length > 1 ? cs : `<b>${cs}</b>`; $('h-py').innerHTML = `${pinyin(r.w.py)} &nbsp;${r.w.en}`;
  const names = r.rounds === 3 ? ['With a guide', 'Faint outline', 'From memory'] : ['With a guide', 'From memory'];
  $('round').textContent = names[r.round]; $('streak').textContent = r.streak > 1 ? `${r.streak} in a row` : '';
}
function judge(t, c, secs = 0.9) { const j = $('judge'); j.className = 'judge ' + c; j.textContent = t; if (t) { void j.offsetWidth; j.classList.add('pop'); } if (run) run.judgeUntil = sound.now + secs; }

function lift(ok) {
  const r = run; if (!r || r.wait) return;
  if (!ok) { r.miss++; r.slips++; r.trace.p = 0; r.streak = Math.max(0, Math.floor(r.streak / 2)); sound.level = layer(r.streak); sound.miss(); judge(r.miss > 1 ? 'Start at the red dot, follow the arrow' : 'Almost. Trace it to the end', 'c', 1.6); hud(); return; }
  // How far from the nearest beat, as the player hears it
  const spb = sound.spb, t = sound.heard - sound.t0, off = Math.abs(t - Math.round(t / spb) * spb);
  const q = !save.music ? 1 : off < 0.1 ? 1 : off < 0.185 ? 0.75 : 0.45;
  r.hits++; r.q += r.miss ? q * 0.6 : q; r.streak++; r.best = Math.max(r.best, r.streak);
  sound.level = layer(r.streak); sound.stroke(r.k, q);
  if (r.hits > 2 || q === 1) judge(!save.music ? 'Good' : q === 1 ? 'On the beat!' : q > 0.7 ? 'Close' : 'Good stroke', q === 1 ? 'a' : q > 0.7 ? 'b' : 'c');
  if (!save.taught && r.hits === 2) { save.taught = true; store(); }
  const e = at(r.trace.m, 1); r.fx.push({ x: e[0], y: e[1], t: performance.now(), q }); navigator.vibrate?.(q === 1 ? 18 : 8);
  r.miss = 0; r.k++;
  const gl = glyph(r.cs[r.ci]);
  if (r.k < gl.length) return begin();
  r.trace = null; const lastC = r.ci === r.cs.length - 1, lastR = r.round === r.rounds - 1;
  r.wait = sound.now + (lastC ? Math.max(spb * 2, 0.9) : spb); // let the finished character stand for a moment
  if (lastC && !lastR) sound.say(r.i);
}
const layer = (s) => s < 2 ? 0 : s < 4 ? 1 : s < 8 ? 2 : s < 13 ? 3 : s < 20 ? 4 : 5;
function advance() {
  const r = run; r.wait = 0; r.k = 0;
  if (r.ci < r.cs.length - 1) r.ci++; else { r.ci = 0; r.round++; if (r.round >= r.rounds) return check(); }
  begin();
}

const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - box.x) / box.s, (e.clientY - r.top - box.y) / box.s]; };
let finger = null;
cv.addEventListener('pointerdown', (e) => {
  if (!run || run.wait || finger !== null) return; e.preventDefault(); finger = e.pointerId; try { cv.setPointerCapture(finger); } catch { /* synthetic */ }
  if (sound.ctx.state !== 'running') sound.unlock();
  const [x, y] = pos(e); run.ink = [[x, y]]; if (!run.trace.down(x, y)) { run.far = true; judge('Start at the red dot', 'c', 1.4); run.miss++; } else run.far = false;
});
cv.addEventListener('pointermove', (e) => { if (!run || e.pointerId !== finger || !run.trace) return; for (const v of (e.getCoalescedEvents?.() || []).concat(e)) { const p = pos(v); run.trace.move(...p); run.ink?.push(p); } });
const end = (e) => { if (e.pointerId !== finger) return; finger = null; if (!run?.trace) return; run.ink = null; const was = run.far; const ok = run.trace.up(); if (e.type === 'pointercancel') { run.trace.p = 0; return; } if (!was) lift(ok); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
for (const ev of ['touchstart', 'touchend', 'contextmenu']) cv.addEventListener(ev, (e) => e.preventDefault(), { passive: false }); // no magnifier on iOS
addEventListener('keydown', (e) => { if (screen !== 'play' || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); if (run && !run.wait) { run.trace.p = 1; lift(true); } } else if (e.code === 'Escape') back(); });
$('quit').onclick = back;
$('mute').onclick = () => { save.music = !save.music; sound.music = save.music; store(); $('mute').setAttribute('aria-pressed', save.music); $('mute').blur(); judge(save.music ? 'Music on' : 'Music off, no beat to follow', 'c', 1.4); };
$('mute').setAttribute('aria-pressed', save.music);
document.addEventListener('visibilitychange', () => { if (!sound.ctx) return; if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume().catch(() => {}); });

// ---------- drawing ----------
function loop() { if (!run || screen !== 'play') return; if (run.wait && sound.now >= run.wait) { advance(); if (!run) return; } draw(); requestAnimationFrame(loop); }
function glyphSpace(f) { g.save(); g.translate(box.x, box.y); g.scale(box.s / SVG, -box.s / SVG); g.translate(0, -BASE); f(); g.restore(); }
function line(m, a, b, w) { g.beginPath(); const n = 24; for (let i = 0; i <= n; i++) { const p = at(m, a + (b - a) * i / n); g[i ? 'lineTo' : 'moveTo'](box.x + p[0] * box.s, box.y + p[1] * box.s); } g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); }
function draw() {
  const r = run, { x, y, s } = box, gl = glyph(r.cs[r.ci]), now = performance.now(), spb = sound.spb, t = Math.max(0, sound.heard - sound.t0), phase = (t / spb) % 1;
  if (sound.now > r.judgeUntil && $('judge').textContent) judge('', '');
  const bi = Math.floor(t / spb) % 4; if (bi !== r.bi) { r.bi = bi; [...$('beat').children].forEach((el, j) => el.classList.toggle('on', save.music && j === bi)); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  // practice paper
  g.fillStyle = '#fbfbf6'; g.fillRect(x, y, s, s); g.strokeStyle = 'rgba(214,64,47,.75)'; g.lineWidth = 3; g.strokeRect(x, y, s, s);
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(214,64,47,.32)'; g.setLineDash([7, 6]); g.beginPath();
  g.moveTo(x, y); g.lineTo(x + s, y + s); g.moveTo(x + s, y); g.lineTo(x, y + s); g.moveTo(x + s / 2, y); g.lineTo(x + s / 2, y + s); g.moveTo(x, y + s / 2); g.lineTo(x + s, y + s / 2); g.stroke(); g.setLineDash([]);
  // how much help: round by round less, and it returns when the player is stuck
  const memory = r.round === r.rounds - 1, stuck = r.trace && (r.miss > 0 || sound.heard - r.openAt > 4), guide = r.round === 0 || stuck;
  glyphSpace(() => {
    g.fillStyle = INK;
    if (!memory) { g.globalAlpha = r.round === 0 ? 0.15 : 0.09; for (let k = r.k; k < gl.length; k++) g.fill(gl[k].path); }
    g.globalAlpha = 1; for (let k = 0; k < r.k; k++) g.fill(gl[k].path);
  });
  if (r.trace) {
    const c = gl[r.k], m = c.m;
    glyphSpace(() => { g.fillStyle = RED; g.globalAlpha = guide ? 0.26 : memory ? 0 : 0.14; g.fill(c.path); g.globalAlpha = 1; });
    if (r.trace.p > 0) { g.save(); glyphPathClip(c.path); g.strokeStyle = RED; line(m, 0, r.trace.p, s * 0.22); g.restore(); }
    if (r.ink && r.ink.length > 1) { g.strokeStyle = 'rgba(214,64,47,.35)'; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round'; g.beginPath(); r.ink.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x + p[0] * s, y + p[1] * s)); g.stroke(); }
    const a = at(m, 0), e = at(m, 1), px = (p) => [x + p[0] * s, y + p[1] * s];
    if (guide && finger === null) { // arrow running along the stroke
      const u = Math.min(1, ((now / 1000) % 1.5) / 1.1), p = px(at(m, u)), p2 = px(at(m, Math.min(1, u + 0.03))), p1 = px(at(m, Math.max(0, u - 0.03))), an = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      g.save(); g.translate(...p); g.rotate(an); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; const A = () => { g.beginPath(); g.moveTo(-7, -9); g.lineTo(4, 0); g.lineTo(-7, 9); g.stroke(); }; A(); g.strokeStyle = RED; g.lineWidth = 4.5; A(); g.restore();
    }
    if (!memory || guide) { const p = px(a); g.beginPath(); g.arc(...p, 11, 0, 7); g.fillStyle = RED; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    if (save.music && (!memory || guide || r.trace.on)) { // the ring closes on every beat
      const p = px(e); g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(...p, 9, 0, 7); g.stroke(); g.globalAlpha = 0.25 + 0.6 * phase; g.beginPath(); g.arc(...p, 9 + 30 * (1 - phase), 0, 7); g.stroke(); g.globalAlpha = 1;
    }
  }
  r.fx = r.fx.filter(f => now - f.t < 420);
  for (const f of r.fx) { const u = (now - f.t) / 420; g.globalAlpha = 1 - u; g.strokeStyle = f.q === 1 ? RED : '#1f7a5e'; g.lineWidth = f.q === 1 ? 7 * (1 - u) + 1 : 3; g.beginPath(); g.arc(x + f.x * s, y + f.y * s, 12 + u * (f.q === 1 ? 62 : 34), 0, 7); g.stroke(); g.globalAlpha = 1; }
}
function glyphPathClip(path) { g.translate(box.x, box.y); g.scale(box.s / SVG, -box.s / SVG); g.translate(0, -BASE); g.clip(path); g.translate(0, BASE); g.scale(SVG / box.s, -SVG / box.s); g.translate(-box.x, -box.y); }

// ---------- quick check after writing ----------
const CLASH = [['元', '块']]; // same meaning, never offered against each other
function wrong(i, n) {
  const w = ALL[i], bad = (o) => o.zh === w.zh || o.en === w.en || CLASH.some(c => c.includes(o.zh) && c.includes(w.zh)), near = STATIONS[w.si].words.map((_, k) => ALL[idx(w.si, k)]).filter(o => !bad(o));
  const same = shuffle(near.filter(o => o.zh.length === w.zh.length)), rest = shuffle(near.filter(o => o.zh.length !== w.zh.length));
  return [...same, ...rest].slice(0, n);
}
function ask(pos, i, kind, done) {
  const w = ALL[i], opts = shuffle([w, ...wrong(i, 3)]), read = kind === 'read';
  const q = read ? `<div class="big ${len(w)}" lang="zh-CN">${w.zh}</div><p class="q">What does it say?</p>` : kind === 'hear' ? `<p class="q">Which one do you hear?</p><button class="say" style="margin:0 auto 22px" type="button" data-say="${i}">▶ Play again</button>` : `<p class="q">Which one is “${w.en}”?</p>`;
  card(pos, q + `<div class="opts">${opts.map((o, k) => `<button type="button" data-k="${k}">${read ? o.en : zh(o.zh, len(o))}</button>`).join('')}</div>`, []);
  if (kind === 'hear') sound.say(i);
  let first = true, over = false;
  $('c-body').querySelector('.opts').onclick = (e) => {
    const b = e.target.closest('[data-k]'); if (!b || over) return;
    if (opts[+b.dataset.k] === w) { over = true; b.classList.add('ok'); if (kind !== 'hear') sound.say(i); setTimeout(() => { if (b.isConnected && screen === 'card') done(first); }, 1000); }
    else { first = false; b.classList.add('no'); sound.miss(); }
  };
}
function check() { const r = run, w = r.w; const res = { i: r.i, q: r.q / r.total, best: r.best, total: r.total }; ask('Quick check', r.i, w.wi % 2 ? 'find' : 'hear', (ok) => result(res, ok)); }

function result({ i, q, best, total }, ok) {
  const w = ALL[i], n = q >= 0.78 && ok ? 3 : q >= 0.58 ? 2 : 1; save.stars[i] = Math.max(save.stars[i] || 0, n); store(); sound.win();
  const full = inStation(w.si) === 10 && !save.stamps[w.si], nx = i + 1 < 80 ? i + 1 : null;
  const btns = [];
  if (full) btns.push(['Take the sign test', () => test(w.si), true]);
  else if (nx !== null) btns.push([`Next: ${ALL[nx].en}`, () => intro(nx), true]);
  btns.push(['Write it again', () => play(i), !btns.length]);
  card(`${STATIONS[w.si].en}, word ${w.wi + 1} of 10`, `<div class="res-stars" aria-label="${n} of 3 stars">${stars(n)}</div><div class="big ${len(w)}" lang="zh-CN">${w.zh}</div><div class="pinyin">${pinyin(w.py)}</div><div class="mean">${w.en}</div><button class="say" type="button" data-say="${i}">▶ Hear it</button><p class="res">Longest streak: ${best} of ${total} strokes</p><p class="note">${n === 3 ? 'That one is yours now.' : 'For more stars, lift when the ring closes.'}</p>`, btns);
}

// ---------- sign test: ten questions, eight right earns the stamp ----------
function test(si) {
  curStation = si; const order = shuffle([...Array(10).keys()]); let k = 0, right = 0;
  const step = () => { if (k === 10) return finish(); const i = idx(si, order[k]), kind = ['read', 'hear', 'find'][k % 3]; k++; ask(`Sign test, ${k} of 10`, i, kind, (ok) => { if (ok) right++; step(); }); };
  const finish = () => {
    const pass = right >= 8; if (pass) { save.stamps[si] = 1; store(); sound.win(); }
    const s = STATIONS[si], n = Object.keys(save.stamps).length, btns = [];
    if (pass && si < 7) btns.push([`Next stop: ${STATIONS[si + 1].en}`, () => station(si + 1), true]);
    if (!pass) btns.push(['Try the test again', () => test(si), true]);
    if (pass) btns.push(['Share my stamp', share, si === 7]);
    btns.push(['Back to the words', () => station(si)]);
    card(s.en, pass ? `<div class="bigstamp thump"><b lang="zh-CN">通过</b><span>${s.en}</span></div><p class="q">${right} of 10. You passed!</p><p class="note">${n === 8 ? 'All eight stamps. Now book the flight.' : `通过 means “passed”. You have ${n} of 8 stamps.`}</p>` : `<p class="q">${right} of 10. You need 8 for the stamp.</p><p class="note">Write the ones you missed once more, then come back.</p>`, btns);
    async function share(e) {
      const text = `I can read ${learned()} Chinese words and have ${n} of 8 stamps in Zǒu! 走`, url = 'https://hanzi.justgotochina.com/';
      try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); e.target.textContent = 'Copied, paste it anywhere'; } } catch { /* closed the share sheet */ }
    }
  };
  step();
}

// ---------- start ----------
history.replaceState(null, ''); menu();
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { $('offline').textContent = 'Saved on this phone. It now works on the plane and in China, without internet or a VPN.'; }).catch(() => {});
}
if (new URLSearchParams(location.search).has('debug')) window.zou = { get run() { return run; }, sound, get box() { return box; }, at, ALL, get save() { return save; } };

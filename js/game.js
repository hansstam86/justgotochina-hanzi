import { LINES, STATIONS, ALL } from './words.js';
import { at, Trace } from './geom.js';
import { N, C, glyph, setData, hasData, paint, pix, Panel } from './lcd.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id), sound = new Sound();
const idx = (si, wi) => si * 10 + wi;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- progress ----------
const KEY = 'zou1'; let save = { stars: {}, stamps: {}, music: true, taught: false, line: 0 };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* private mode: play without saving */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };
const learned = () => ALL.filter((_, i) => save.stars[i]).length;
const inStation = (si) => STATIONS[si].words.filter((_, wi) => save.stars[idx(si, wi)]).length;
const lineOf = (i) => STATIONS[Math.floor(i / 10)].li, last = (li) => (LINES[li].from + LINES[li].n) * 10 - 1;
const inLine = (li) => { let n = 0; for (let i = LINES[li].from * 10; i <= last(li); i++) if (save.stars[i]) n++; return n; };
/** First word not written yet: on the open line, else anywhere. */
const nextWord = () => { for (let i = LINES[save.line].from * 10; i <= last(save.line); i++) if (!save.stars[i]) return i; return ALL.findIndex((_, i) => !save.stars[i]); };

// ---------- helpers ----------
const plain = (t) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); // curly quotes are double width in the pixel font
const stars = (n) => [1, 2, 3].map(k => k <= n ? '★' : '<i>★</i>').join('');
const len = (w) => 'w' + [...w.zh].length;
const big = (w) => pix(w.zh, 60, [0, 3, 2.4, 1.7][[...w.zh].length]);
const zh = (t) => `<span lang="zh-CN">${t}</span>`;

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
  $('tally').textContent = n === 0 ? 'Sound on!' : n === ALL.length ? 'All of them! Go to China.' : 'Words written'; $('count').textContent = `${n}/${ALL.length}`;
  $('lines').innerHTML = LINES.map((l, li) => `<li><button type="button" data-l="${li}" aria-pressed="${li === save.line}"><span class="ln">${li + 1}</span><b>${l.en}</b><span class="n">${inLine(li)}/${l.n * 10}</span></button></li>`).join('');
  const l = LINES[save.line];
  $('line-name').textContent = `Line ${save.line + 1}: ${l.en}`;
  $('line').innerHTML = STATIONS.slice(l.from, l.from + l.n).map((s, x) => {
    const si = l.from + x, c = inStation(si);
    return `<li class="${c === 10 ? 'done' : c ? 'some' : ''}"><button class="stop" type="button" data-s="${si}"><span class="dot">${s.no}</span><span class="tx"><b>${s.en}</b><small>${s.sub}</small></span>${save.stamps[si] ? `<span class="n inv" lang="zh-CN" aria-label="Test passed">通过</span>` : `<span class="n">${c}/10</span>`}</button></li>`;
  }).join('');
  show('menu');
}
$('lines').onclick = (e) => { const b = e.target.closest('[data-l]'); if (!b) return; save.line = +b.dataset.l; store(); menu(); $('stops').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); };
$('line').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) station(+b.dataset.s); };
$('go').onclick = () => { const i = nextWord(); intro(i < 0 ? Math.floor(Math.random() * ALL.length) : i); };
let sure = false;
$('reset').onclick = (e) => { if (!sure) { sure = true; e.target.textContent = 'Tap again to erase everything'; return; } sure = false; save = { stars: {}, stamps: {}, music: save.music, taught: false, line: 0 }; store(); e.target.textContent = 'Erase my progress'; menu(); };

// ---------- station ----------
async function station(si) {
  curStation = si; const s = STATIONS[si]; if (save.line !== s.li) { save.line = s.li; store(); } await strokes();
  $('st-en').textContent = s.en; $('st-zh').textContent = s.zh;
  $('words').innerHTML = s.words.map((_, wi) => { const w = ALL[idx(si, wi)]; return `<li class="${len(w)}"><button type="button" data-w="${idx(si, wi)}"><span class="g">${pix(w.zh, 44, 1)}</span><span><span class="en">${plain(w.en)}</span><span class="py">${w.py}</span></span><span class="stars" aria-label="${save.stars[idx(si, wi)] || 0} of 3 stars">${stars(save.stars[idx(si, wi)] || 0)}</span></button></li>`; }).join('');
  $('words').style.setProperty('--g', Math.max(...s.words.map(w => w[0].length)) * 44 + 'px');
  $('test').textContent = save.stamps[si] ? 'Take the sign test again' : 'Sign test: earn the stamp';
  open('station'); paint($('words'));
}
$('words').onclick = (e) => { const b = e.target.closest('[data-w]'); if (b) intro(+b.dataset.w); };
$('test').onclick = () => test(curStation);
document.querySelector('[data-home]').onclick = home;

// ---------- cards ----------
function card(pos, body, btns) {
  $('c-pos').textContent = pos; $('c-body').innerHTML = body.replace(/>[^<]+/g, plain); $('c-btns').innerHTML = '';
  for (const [label, fn, red] of btns) { const b = document.createElement('button'); b.type = 'button'; b.className = 'key' + (red ? ' red' : ''); b.textContent = label; b.onclick = fn; $('c-btns').append(b); }
  open('card'); paint($('c-body')); $('c-body').parentElement.scrollTop = 0;
}
const back = () => station(curStation);
$('card-x').onclick = back;
$('c-body').addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) sound.say(+b.dataset.say); });

async function intro(i) {
  const w = ALL[i]; curStation = w.si; const spoken = sound.say(i); await strokes(); // the tap itself has to start the sound on iOS
  card(`${STATIONS[w.si].en}, word ${w.wi + 1} of 10`,
    `${big(w)}<div class="pinyin">${w.py}</div><div class="mean">${w.en}</div><button class="say" type="button" data-say="${i}">▶ Hear it</button><p class="note">${w.note}</p>`,
    [['Write it', () => play(i), true]]);
  await spoken;
}

// ---------- stroke data ----------
let loading = null;
const strokes = () => loading ||= fetch('data/strokes.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(setData).catch(() => { loading = null; });

// ---------- play ----------
let run = null; const cv = $('cv'), panel = new Panel(cv);
let box = { x: 0, y: 0, s: 100 };
const size = () => { const b = panel.resize($('paper').getBoundingClientRect()); if (b) box = b; };
new ResizeObserver(size).observe($('paper'));
// Twice with a guide, twice with a faint outline, then from memory. Long words skip one outline round.
const PLAN = ['guide', 'guide', 'faint', 'faint', 'memory'], LONG = ['guide', 'guide', 'faint', 'memory'];
const HELP = { guide: 'Guide', faint: 'Outline', memory: 'Memory' };

async function play(i) {
  await Promise.all([strokes(), sound.unlock()]);
  if (!hasData()) { card('', '<p class="q">The characters did not load.</p><p class="note">Check your connection and try again.</p>', [['Try again', () => play(i), true]]); return; }
  const w = ALL[i], cs = [...w.zh], total = cs.reduce((n, c) => n + glyph(c).length, 0), plan = [...(total > 15 ? LONG : PLAN)];
  run = { i, w, cs, plan, size: total, helped: 0, extra: false, round: 0, ci: 0, k: 0, streak: 0, best: 0, hits: 0, q: 0, slips: 0, miss: 0, trace: null, wait: 0, fx: [], openAt: 0, judgeUntil: 0 };
  open('play'); size(); judge('', '');
  sound.music = save.music; sound.start(w.si, STATIONS[w.si].bpm);
  if (!save.taught) judge('Trace from the blinking square', 'c', 6);
  begin(); loop();
}
/** Opens the next stroke. */
function begin() { const r = run; r.trace = new Trace(glyph(r.cs[r.ci])[r.k].m); r.openAt = sound.heard; hud(); }
function hud() {
  const r = run, key = r.ci + '/' + r.i;
  if (r.hudKey !== key) { r.hudKey = key; $('now').innerHTML = `<b lang="zh-CN">${r.cs.map((c, j) => j === r.ci && r.cs.length > 1 ? `<span class="inv">${c}</span>` : c).join('')}</b><span>${r.w.py}</span><span>${plain(r.w.en)}</span>`; }
  $('round').textContent = `Round ${r.round + 1} of ${r.plan.length}`; $('help').textContent = HELP[r.plan[r.round]]; $('streak').textContent = r.streak > 1 ? `${r.streak} in a row` : '';
}
function judge(t, c, secs = 0.9) { const j = $('judge'); j.className = 'judge ' + c; j.innerHTML = t ? `<span>${t}</span>` : ''; if (run) run.judgeUntil = sound.now + secs; }

function lift(ok) {
  const r = run; if (!r || r.wait) return;
  if (!ok) { r.miss++; r.slips++; r.trace.p = 0; r.streak = Math.max(0, Math.floor(r.streak / 2)); sound.level = layer(r.streak); sound.miss(); judge(r.miss > 1 ? 'Start at the blinking square' : 'Almost! Trace to the end', 'c', 1.6); hud(); return; }
  // How far from the nearest beat, as the player hears it
  const spb = sound.spb, t = sound.heard - sound.t0, off = Math.abs(t - Math.round(t / spb) * spb);
  const q = !save.music ? 1 : off < 0.1 ? 1 : off < 0.185 ? 0.75 : 0.45;
  r.hits++; r.q += r.miss ? q * 0.6 : q; r.streak++; r.best = Math.max(r.best, r.streak);
  sound.level = layer(r.streak); sound.stroke(r.k, q);
  if (r.hits > 2 || q === 1) judge(!save.music ? 'Good' : q === 1 ? 'On the beat!' : q > 0.7 ? 'Close' : 'Good stroke', q === 1 ? 'a' : q > 0.7 ? 'b' : 'c');
  if (!save.taught && r.hits === 2) { save.taught = true; store(); }
  if (r.plan[r.round] === 'memory' && r.stuck) r.helped++;
  const e = at(r.trace.m, 1); r.fx.push({ x: e[0], y: e[1], t: performance.now(), q }); navigator.vibrate?.(q === 1 ? 18 : 8);
  r.miss = 0; r.k++;
  const gl = glyph(r.cs[r.ci]);
  if (r.k < gl.length) return begin();
  r.trace = null; const lastC = r.ci === r.cs.length - 1, lastR = r.round === r.plan.length - 1;
  if (lastC && lastR && !r.extra && r.helped >= Math.max(1, r.size * 0.25)) { r.extra = true; r.plan.push('faint', 'memory'); judge('Once more, with the outline', 'c', 2); } // not there yet: practise instead of moving on
  r.wait = sound.now + (lastC ? Math.max(spb * 2, 0.9) : spb); // let the finished character stand for a moment
  if (lastC && r.round < r.plan.length - 1) sound.say(r.i);
}
const layer = (s) => s < 2 ? 0 : s < 4 ? 1 : s < 8 ? 2 : s < 13 ? 3 : s < 20 ? 4 : 5;
function advance() {
  const r = run; r.wait = 0; r.k = 0;
  if (r.ci < r.cs.length - 1) r.ci++; else { r.ci = 0; r.round++; r.helped = 0; if (r.round >= r.plan.length) return check(); }
  if (!r.ci && !r.k && r.plan[r.round] !== r.plan[r.round - 1]) judge({ faint: 'Less help now', memory: 'Now from memory!' }[r.plan[r.round]] || '', 'b', 1.6);
  begin();
}

const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - box.x) / box.s, (e.clientY - r.top - box.y) / box.s]; };
let finger = null;
cv.addEventListener('pointerdown', (e) => {
  if (!run || run.wait || finger !== null) return; e.preventDefault(); finger = e.pointerId; try { cv.setPointerCapture(finger); } catch { /* synthetic */ }
  if (sound.ctx.state !== 'running') sound.unlock();
  const [x, y] = pos(e); run.ink = [[x, y]]; if (!run.trace.down(x, y)) { run.far = true; judge('Start at the blinking square', 'c', 1.4); run.miss++; } else run.far = false;
});
cv.addEventListener('pointermove', (e) => { if (!run || e.pointerId !== finger || !run.trace) return; for (const v of (e.getCoalescedEvents?.() || []).concat(e)) { const p = pos(v); run.trace.move(...p); run.ink?.push(p); } });
const end = (e) => { if (e.pointerId !== finger) return; finger = null; if (!run?.trace) return; run.ink = null; const was = run.far; const ok = run.trace.up(); if (e.type === 'pointercancel') { run.trace.p = 0; return; } if (!was) lift(ok); };
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
for (const ev of ['touchstart', 'touchend', 'contextmenu']) cv.addEventListener(ev, (e) => e.preventDefault(), { passive: false }); // no magnifier on iOS
addEventListener('keydown', (e) => { if (screen !== 'play' || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); if (run && !run.wait) { run.trace.p = 1; lift(true); } } else if (e.code === 'Escape') back(); });
$('quit').onclick = back;
$('mute').onclick = () => { save.music = !save.music; sound.music = save.music; store(); $('mute').setAttribute('aria-pressed', save.music); $('mute').blur(); judge(save.music ? 'Music on' : 'Music off, no beat', 'c', 1.4); };
$('mute').setAttribute('aria-pressed', save.music);
document.addEventListener('visibilitychange', () => { if (!sound.ctx) return; if (document.hidden) sound.ctx.suspend(); else sound.ctx.resume().catch(() => {}); });

// ---------- drawing ----------
function loop() { if (!run || screen !== 'play') return; if (run.wait && sound.now >= run.wait) { advance(); if (!run) return; } draw(); requestAnimationFrame(loop); }
function draw() {
  const r = run, gl = glyph(r.cs[r.ci]), now = performance.now(), spb = sound.spb, t = Math.max(0, sound.heard - sound.t0), phase = (t / spb) % 1;
  if (sound.now > r.judgeUntil && $('judge').textContent) judge('', '');
  const bi = Math.floor(t / spb) % 4; if (bi !== r.bi) { r.bi = bi; [...$('beat').children].forEach((el, j) => el.classList.toggle('on', save.music && j === bi)); }
  // The help shrinks round by round and comes back when the player is stuck
  const mode = r.plan[r.round]; r.stuck = !!r.trace && (r.miss > 0 || r.stuck && r.stuckAt === r.hits || sound.heard - r.openAt > 4 && !r.trace.on); if (r.stuck) r.stuckAt = r.hits;
  const guide = mode === 'guide' || r.stuck, p = panel; p.paper();
  if (mode !== 'memory') for (let k = r.k; k < gl.length; k++) p.stroke(gl[k], mode === 'guide' ? C.light : C.faint);
  for (let k = 0; k < r.k; k++) p.stroke(gl[k], C.ink);
  if (r.trace) {
    const g = gl[r.k], m = g.m, a = at(m, 0), e = at(m, 1), blink = (now % 600) < 380;
    if (guide || mode === 'faint') p.stroke(g, guide ? C.mid : C.light);
    if (r.ink) p.trail(r.ink);
    if (r.trace.p > 0) p.stroke(g, C.ink, r.trace.p);
    if (guide && finger === null) { const u = ((now / 1000) % 1.4) / 1.1; if (u < 0.85) p.arrow(at(m, u), at(m, Math.max(0, u - 0.04)), at(m, Math.min(1, u + 0.04))); }
    if ((guide || mode === 'faint') && !r.trace.on) p.start(a, blink);
    if (save.music && (guide || mode === 'faint' || r.trace.on)) { p.ring(e, 3, C.ink); p.ring(e, 3 + 9 * (1 - phase), C.ink); }
  }
  r.fx = r.fx.filter(f => now - f.t < 360);
  for (const f of r.fx) { const u = (now - f.t) / 360; p.ring([f.x, f.y], 4 + u * (f.q === 1 ? 20 : 9), C.ink); if (f.q === 1) p.ring([f.x, f.y], 2 + u * 13, C.mid); }
  p.flush();
}

// ---------- quick check after writing ----------
const CLASH = [['元', '块'], ['他', '她']]; // same meaning or same sound, never offered against each other
function wrong(i, n) {
  const w = ALL[i], bad = (o) => o.zh === w.zh || o.en === w.en || CLASH.some(c => c.includes(o.zh) && c.includes(w.zh)), near = STATIONS[w.si].words.map((_, k) => ALL[idx(w.si, k)]).filter(o => !bad(o));
  const same = shuffle(near.filter(o => o.zh.length === w.zh.length)), rest = shuffle(near.filter(o => o.zh.length !== w.zh.length));
  return [...same, ...rest].slice(0, n);
}
function ask(pos, i, kind, done) {
  const w = ALL[i], opts = shuffle([w, ...wrong(i, 3)]), read = kind === 'read';
  const q = read ? `${big(w)}<p class="q">What does it say?</p>` : kind === 'hear' ? `<p class="q">Which one do you hear?</p><button class="say" style="margin:0 auto 22px" type="button" data-say="${i}">▶ Play again</button>` : `<p class="q">Which one is “${w.en}”?</p>`;
  card(pos, q + `<div class="opts">${opts.map((o, k) => `<button type="button" data-k="${k}">${read ? o.en : pix(o.zh, 48, [0, 1.5, 1.25, 0.9][[...o.zh].length])}</button>`).join('')}</div>`, []);
  if (kind === 'hear') sound.say(i);
  let first = true, over = false;
  $('c-body').querySelector('.opts').onclick = (e) => {
    const b = e.target.closest('[data-k]'); if (!b || over) return;
    if (opts[+b.dataset.k] === w) { over = true; b.classList.add('ok'); paint(b); if (kind !== 'hear') sound.say(i); setTimeout(() => { if (b.isConnected && screen === 'card') done(first); }, 1000); }
    else { first = false; b.classList.add('no'); sound.miss(); }
  };
}
function check() { const r = run, w = r.w; const res = { i: r.i, q: r.q / r.hits, best: r.best, total: r.hits }; ask('Quick check', r.i, w.wi % 2 ? 'find' : 'hear', (ok) => result(res, ok)); }

function result({ i, q, best, total }, ok) {
  const w = ALL[i], n = q >= 0.78 && ok ? 3 : q >= 0.58 ? 2 : 1; save.stars[i] = Math.max(save.stars[i] || 0, n); store(); sound.win();
  const full = inStation(w.si) === 10 && !save.stamps[w.si], nx = i < last(lineOf(i)) ? i + 1 : null;
  const btns = [];
  if (full) btns.push(['Take the sign test', () => test(w.si), true]);
  else if (nx !== null) btns.push([`Next: ${ALL[nx].en}`, () => intro(nx), true]);
  btns.push(['Write it again', () => play(i), !btns.length]);
  card(`${STATIONS[w.si].en}, word ${w.wi + 1} of 10`, `<div class="res-stars" aria-label="${n} of 3 stars">${stars(n)}</div>${big(w)}<div class="pinyin">${w.py}</div><div class="mean">${w.en}</div><button class="say" type="button" data-say="${i}">▶ Hear it</button><p class="res">Longest streak: ${best} of ${total} strokes</p><p class="note">${n === 3 ? 'That one is yours now.' : 'For more stars, lift when the ring closes.'}</p>`, btns);
}

// ---------- sign test: ten questions, eight right earns the stamp ----------
function test(si) {
  curStation = si; const order = shuffle([...Array(10).keys()]); let k = 0, right = 0;
  const step = () => { if (k === 10) return finish(); const i = idx(si, order[k]), kind = ['read', 'hear', 'find'][k % 3]; k++; ask(`Sign test, ${k} of 10`, i, kind, (ok) => { if (ok) right++; step(); }); };
  const finish = () => {
    const pass = right >= 8; if (pass) { save.stamps[si] = 1; store(); sound.win(); }
    const s = STATIONS[si], n = Object.keys(save.stamps).length, btns = [];
    const more = si + 1 < STATIONS.length && STATIONS[si + 1].li === s.li; if (pass && more) btns.push([`Next stop: ${STATIONS[si + 1].en}`, () => station(si + 1), true]);
    if (!pass) btns.push(['Try the test again', () => test(si), true]);
    if (pass) btns.push(['Share my stamp', share, !more]);
    btns.push(['Back to the words', () => station(si)]);
    card(s.en, pass ? `<div class="bigstamp thump"><b lang="zh-CN">通过</b><span>${s.en}</span></div><p class="q">${right} of 10. You passed!</p><p class="note">${n === STATIONS.length ? 'Every stamp on the map. Now book the flight.' : !more ? `End of the line: ${LINES[s.li].en}. Pick another one in the menu.` : `通过 means “passed”. You have ${n} of ${STATIONS.length} stamps.`}</p>` : `<p class="q">${right} of 10. You need 8 for the stamp.</p><p class="note">Write the ones you missed once more, then come back.</p>`, btns);
    async function share(e) {
      const text = `I can read ${learned()} Chinese words and have ${n} of ${STATIONS.length} stamps in Zǒu! 走`, url = 'https://hanzi.justgotochina.com/';
      try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); e.target.textContent = 'Copied, paste it anywhere'; } } catch { /* closed the share sheet */ }
    }
  };
  step();
}

// ---------- start ----------
history.replaceState(null, ''); menu(); strokes().then(() => { const l = $('logo'); l.dataset.zh = '走'; l.dataset.n = 40; paint(l.parentElement); });
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
  navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { $('offline').textContent = 'Saved on this phone. It now works on the plane and in China, without internet or a VPN.'; }).catch(() => {});
}
if (new URLSearchParams(location.search).has('debug')) window.zou = { get run() { return run; }, sound, get box() { return box; }, at, ALL, get save() { return save; } };

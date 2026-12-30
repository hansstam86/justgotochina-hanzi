// Builds data/strokes.json and audio/*.mp3. Needs network and ffmpeg. Run: node tools/build_data.mjs
import fs from 'node:fs'; import { execFileSync as x } from 'node:child_process';
import { ALL } from '../js/words.js';
const chars = [...new Set(ALL.flatMap(w => [...w.zh]))], out = {};
for (const c of chars) {
  const r = await fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/' + encodeURIComponent(c) + '.json');
  if (!r.ok) throw new Error('strokes ' + c); const d = await r.json(); out[c] = { s: d.strokes, m: d.medians };
}
fs.writeFileSync('data/strokes.json', JSON.stringify(out));
const B = 'https://raw.githubusercontent.com/hugolpz/audio-cmn/master/64k/';
// Not in the word list: joined from single recorded syllables, with tone changes as spoken.
const JOIN = { 你好: ['ni2', 'hao3'], 扫码: ['sao2', 'ma3'], 高铁: ['gao1', 'tie3'], 手机: ['shou3', 'ji1'], 中国: ['zhong1', 'guo2'] };
fs.mkdirSync('.tmp', { recursive: true });
const get = async (p, f) => { const r = await fetch(B + p); if (!r.ok) throw new Error('audio ' + p); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); };
const trim = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
for (const [i, w] of ALL.entries()) {
  const f = `audio/${String(i).padStart(2, '0')}.mp3`, src = [];
  if (JOIN[w.zh]) for (const s of JOIN[w.zh]) { await get(`syllabs/cmn-${s}.mp3`, `.tmp/${s}.mp3`); src.push(`.tmp/${s}.mp3`); }
  else { await get('hsk/cmn-' + encodeURIComponent(w.zh) + '.mp3', `.tmp/w${i}.mp3`); src.push(`.tmp/w${i}.mp3`); }
  const n = src.length, pace = { 手机: 1.45, 扫码: 1.3, 中国: 1.15, 你好: 1.15, 高铁: 1.1 }[w.zh] || 1; // syllables are recorded slowly, words are said faster
  const cut = n > 1 ? trim.replaceAll('-42dB', '-34dB') + `,atempo=${pace}` : trim, fc = src.map((_, k) => `[${k}]aresample=44100,${cut}[a${k}]`).join(';') +
    (n > 1 ? `;[a0][a1]acrossfade=d=0.05[j]` : ';[a0]anull[j]') + ';[j]loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.05[o]';
  x('ffmpeg', ['-y', '-loglevel', 'error', ...src.flatMap(s => ['-i', s]), '-filter_complex', fc, '-map', '[o]', '-ac', '1', '-ar', '44100', '-b:a', '56k', f]);
}
fs.rmSync('.tmp', { recursive: true });
console.log(chars.length, 'characters,', ALL.length, 'words');

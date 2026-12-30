// Builds data/strokes.json and audio/*.mp3. Needs network and ffmpeg. Run: node tools/build_data.mjs
import fs from 'node:fs'; import { execFileSync as x } from 'node:child_process';
import { ALL } from '../js/words.js';
const chars = [...new Set(ALL.flatMap(w => [...w.zh]))], out = fs.existsSync('data/strokes.json') ? JSON.parse(fs.readFileSync('data/strokes.json')) : {}; // keeps what is there
for (const c of chars) {
  if (out[c]) continue;
  const r = await fetch('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/' + encodeURIComponent(c) + '.json');
  if (!r.ok) throw new Error('strokes ' + c); const d = await r.json(); out[c] = { s: d.strokes, m: d.medians };
}
fs.writeFileSync('data/strokes.json', JSON.stringify(out));
const B = 'https://raw.githubusercontent.com/hugolpz/audio-cmn/master/64k/';
// Not in the word list: joined from single recorded syllables, with tone changes as spoken.
const JOIN = { 你好: ['ni2', 'hao3'], 扫码: ['sao2', 'ma3'], 高铁: ['gao1', 'tie3'], 手机: ['shou3', 'ji1'], 中国: ['zhong1', 'guo2'] };
// Any other missing word: joined from its pinyin syllables.
const have = new Set((await (await fetch('https://api.github.com/repos/hugolpz/audio-cmn/git/trees/master?recursive=1')).json()).tree.map(t => t.path));
const MARK = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ', BASEV = 'aeiouv';
const numbered = (s) => { let t = 0; const b = [...s].map(c => { const i = MARK.indexOf(c); if (i < 0) return c; t = i % 4 + 1; return BASEV[Math.floor(i / 4)]; }).join(''); return b + (t || 4); }; // light syllables are recorded with a falling tone
for (const w of ALL) if (!JOIN[w.zh] && !have.has(`64k/hsk/cmn-${w.zh}.mp3`)) { JOIN[w.zh] = w.py.split(' ').map(numbered); console.log('joined', w.zh, JOIN[w.zh].join(' ')); }
fs.mkdirSync('.tmp', { recursive: true });
const get = async (p, f) => { const r = await fetch(B + p); if (!r.ok) throw new Error('audio ' + p); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); };
const trim = 'silenceremove=start_periods=1:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse';
for (const [i, w] of ALL.entries()) {
  const f = `audio/${String(i).padStart(2, '0')}.mp3`, src = [];
  if (fs.existsSync(f) && !(JOIN[w.zh] && process.argv.includes('--rejoin'))) continue; // delete a file to rebuild it
  if (JOIN[w.zh]) for (const s of JOIN[w.zh]) { await get(`syllabs/cmn-${s}.mp3`, `.tmp/${s}.mp3`); src.push(`.tmp/${s}.mp3`); }
  else { await get('hsk/cmn-' + encodeURIComponent(w.zh) + '.mp3', `.tmp/w${i}.mp3`); src.push(`.tmp/w${i}.mp3`); }
  const n = src.length; let pace = 1;
  if (n > 1) { // even out and trim each syllable, then bring the word to a natural 0.36 s per syllable (never slower than recorded)
    let total = 0;
    src.forEach((p, k) => { const o = `.tmp/t${i}-${k}.wav`; x('ffmpeg', ['-y', '-loglevel', 'error', '-i', p, '-af', 'loudnorm=I=-18:TP=-2,aresample=44100,' + trim.replaceAll('-42dB', '-36dB'), '-ac', '1', o]); src[k] = o; total += +x('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', o]); });
    pace = Math.min(1.5, Math.max(1, total / (n * 0.36)));
  }
  const cut = n > 1 ? `atempo=${pace.toFixed(3)}` : trim, fc = src.map((_, k) => `[${k}]aresample=44100,${cut}[a${k}]`).join(';') +
    (n === 3 ? ';[a0][a1]acrossfade=d=0.04[b];[b][a2]acrossfade=d=0.04[j]' : n === 2 ? ';[a0][a1]acrossfade=d=0.04[j]' : ';[a0]anull[j]') + ';[j]loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.05[o]';
  x('ffmpeg', ['-y', '-loglevel', 'error', ...src.flatMap(s => ['-i', s]), '-filter_complex', fc, '-map', '[o]', '-ac', '1', '-ar', '44100', '-b:a', '56k', f]);
}
fs.rmSync('.tmp', { recursive: true });
console.log(chars.length, 'characters,', ALL.length, 'words');

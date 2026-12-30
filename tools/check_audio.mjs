// Lists clip lengths and loudness, to spot words that were cut or are too quiet. Run: node tools/check_audio.mjs
import { spawnSync } from 'node:child_process'; import { ALL } from '../js/words.js';
const rows = ALL.map((w, i) => { const f = `audio/${String(i).padStart(2, '0')}.mp3`;
  const e = spawnSync('ffmpeg', ['-i', f, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const t = e.match(/time=00:00:([\d.]+)/g)?.pop().slice(11), mean = e.match(/mean_volume: ([-\d.]+)/)[1], max = e.match(/max_volume: ([-\d.]+)/)[1];
  return [w.zh, +t, +mean, +max]; });
rows.sort((a, b) => a[1] - b[1]); console.log('shortest', JSON.stringify(rows.slice(0, 14))); console.log('longest', JSON.stringify(rows.slice(-6)));
rows.sort((a, b) => a[2] - b[2]); console.log('quietest', JSON.stringify(rows.slice(0, 8))); console.log('loudest', JSON.stringify(rows.slice(-4)));

// Run before every commit: gives sw.js a version made from the files, so phones pick up the change.
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const h = createHash('sha1'); for (const f of ['index.html', 'style.css', 'data/strokes.json', ...fs.readdirSync('js').map(f => 'js/' + f), ...fs.readdirSync('audio').map(f => 'audio/' + f)]) h.update(fs.readFileSync(f));
const v = h.digest('hex').slice(0, 8); fs.writeFileSync('sw.js', fs.readFileSync('sw.js', 'utf8').replace(/const V = '[^']*'/, `const V = '${v}'`)); console.log(v);

// Alza la versione ovunque, così il browser non mescola file vecchi e nuovi: node tools/versione.mjs 7
import { readFileSync as r, writeFileSync as w, readdirSync } from 'fs';
const n = +process.argv[2]; if (!n) throw Error('manca il numero'); const f = (p, g) => { const a = r(p, 'utf8'), b = g(a); if (a !== b) w(p, b); };
for (const x of readdirSync('js')) f('js/' + x, s => s.replace(/(['"]\.\/\w+\.js)(\?v=\d+)?(['"])/g, `$1?v=${n}$3`).replace(/VER = \d+/, `VER = ${n}`));
f('index.html', s => s.replace(/main\.js(\?v=\d+)?/, 'main.js?v=' + n)); w('version.json', JSON.stringify({ v: n }) + '\n');

// Crea l'app per Quest dallo stesso gioco: node tools/apk.mjs [cartella di lavoro] [file.apk]
// Usa @iwer/native-metavr (Meta, sperimentale), che fa girare il gioco senza browser. Serve la stessa chiave di firma per aggiornare l'app già installata:
// sta in ~/.config/iwer-native/debug-key (mai nel repo).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(import.meta.dirname, '..'), work = resolve(process.argv[2] || '/tmp/housecars-apk'), out = resolve(process.argv[3] || join(work, 'Housecars.apk')), V = JSON.parse(readFileSync(join(root, 'version.json'))).v;
mkdirSync(work, { recursive: true }); const run = (c, a) => execFileSync(c, a, { cwd: work, stdio: 'inherit', shell: process.platform === 'win32' }), edit = (f, a, b) => { const s = readFileSync(f, 'utf8'); if (s.includes(b)) return; if (!s.includes(a)) throw Error('non trovo il punto da cambiare in ' + f); writeFileSync(f, s.replace(a, b)); };
writeFileSync(join(work, 'package.json'), JSON.stringify({ name: 'housecars', version: `1.${V}.0`, private: true }));
if (!existsSync(join(work, 'node_modules/@iwer/native-metavr'))) run('npm', ['i', '--ignore-scripts', '--no-audit', '--no-fund', '@iwer/native-metavr@2.11.0', 'esbuild@0.25.0']);
// 1. niente confine: lo strumento non ha ancora questa voce
edit(join(work, 'node_modules/@iwer/native/lib/src/config/features.js'), "usesFeatures: ['com.oculus.feature.PASSTHROUGH'],", "usesFeatures: ['com.oculus.feature.PASSTHROUGH', 'com.oculus.feature.BOUNDARYLESS_APP'],");
// 2. filtri, riverbero e stereo: presenti nel motore ma spenti
edit(join(work, 'node_modules/@iwer/native-metavr/lib/packager/src/runtime-config.js'), '        stats: {', '        glue: { audio: { experimental: true } },\n        stats: {');
// 3. il gioco in un solo modulo (il motore non conosce le import map), più il calcolo delle piste a parte
const dist = join(work, 'dist'); rmSync(dist, { recursive: true, force: true }); mkdirSync(join(dist, 'js'), { recursive: true });
const { build } = await import(pathToFileURL(join(work, 'node_modules/esbuild/lib/main.js'))), plain = { name: 'senza-versione', setup(b) { b.onResolve({ filter: /\?v=\d+$/ }, a => ({ path: resolve(a.resolveDir, a.path.replace(/\?.*/, '')) })); } };
for (const f of ['main', 'worker']) await build({ entryPoints: [join(root, 'js', f + '.js')], outfile: join(dist, 'js', f + '.js'), bundle: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'none', alias: { three: join(root, 'vendor/three.module.js') }, plugins: [plain], banner: { js: 'globalThis.PISTA_APP=1;' }, logLevel: 'warning' });
cpSync(join(root, 'assets'), join(dist, 'assets'), { recursive: true }); cpSync(join(root, 'version.json'), join(dist, 'version.json'));
writeFileSync(join(dist, 'index.html'), readFileSync(join(root, 'index.html'), 'utf8').replace(/<script type="importmap">.*?<\/script>\n/, '').replace(/<link rel="(preconnect|stylesheet|icon)".*\n/g, ''));
writeFileSync(join(work, 'iwsdk.config.json'), JSON.stringify({ native: { packageId: 'io.github.mizioromano.housecars', appName: 'Housecars', version: `1.${V}.0`, features: { planeDetection: true, meshDetection: true, anchors: true, passthrough: 'required' } } }));
run('npx', ['iwer-native', 'pack', '--release', '--out', process.platform === 'win32' ? `"${out}"` : out]);

import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { NAME, SHOP, STEAM } from '../src/data/name';
import { ico, png } from './icon';

/**
 * Baut die Desktop-Version nach desktop/out: `npm run desktop` oder `npm run desktop -- demo`.
 * Ohne Angabe für Windows, `linux` dahinter baut für Linux (zum Testen).
 * `steamprobe` packt die Steam-Bibliothek mit Valves Testnummer 480 ein, um den Weg ohne eigene Nummer zu prüfen.
 */
const demo = process.argv.includes('demo');
const platform = process.argv.includes('linux') ? 'linux' : 'win32';
const here = fileURLToPath(new URL('.', import.meta.url));
const app = join(here, demo ? 'app-demo' : 'app');
const steamId = process.argv.includes('steamprobe') ? 480 : demo ? STEAM.demo : STEAM.full;
const title = demo ? `${NAME} Demo` : NAME;
const { version } = JSON.parse(readFileSync(join(here, '../package.json'), 'utf8')) as { version: string };

rmSync(app, { recursive: true, force: true });
mkdirSync(app, { recursive: true });
await build({ mode: demo ? 'demo' : 'production', logLevel: 'warn', build: { outDir: join(app, 'web'), emptyOutDir: true, target: 'chrome116' } });
for (const f of ['main.cjs', 'preload.cjs', 'store.cjs', 'steam.cjs', 'window.cjs']) cpSync(join(here, f), join(app, f));
writeFileSync(join(app, 'game.json'), JSON.stringify({ name: title, demo, shop: SHOP, steam: steamId, fullId: STEAM.full }));
writeFileSync(join(app, 'icon.png'), png(256));
writeFileSync(join(here, 'icon.ico'), ico());
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: demo ? 'spiel-demo' : 'spiel', productName: title, version, main: 'main.cjs' }));

const need = createRequire(join(here, 'package.json'));
// Ohne App-Nummer kommt nichts von Steam ins Paket.
if (steamId) {
  const from = dirname(need.resolve('steamworks.js'));
  const to = join(app, 'node_modules/steamworks.js');
  const bin = platform === 'linux' ? 'linux64' : 'win64';
  for (const f of ['index.js', 'package.json', 'LICENSE']) cpSync(join(from, f), join(to, f));
  for (const f of readdirSync(join(from, 'dist', bin))) if (/\.(node|dll|so)$/.test(f)) cpSync(join(from, 'dist', bin, f), join(to, 'dist', bin, f));
}
const { version: electronVersion } = need('electron/package.json') as { version: string };
const { packager } = (await import(pathToFileURL(need.resolve('@electron/packager')).href)) as { packager: (o: object) => Promise<string[]> };
const [out] = await packager({
  dir: app, out: join(here, 'out'), overwrite: true, platform, arch: 'x64', electronVersion, asar: { unpack: '**/*.{node,dll,so}' }, prune: false,
  name: title, executableName: title.replaceAll(' ', '-'), icon: join(here, 'icon.ico'), appCopyright: 'SGNemo',
  win32metadata: { CompanyName: 'SGNemo', FileDescription: title, ProductName: title },
});
// Electron bringt über 50 Sprachen für seine eigenen Menüs mit. Zwei reichen.
for (const f of readdirSync(join(out!, 'locales'))) if (!/^(de|en-US)\.pak$/.test(f)) rmSync(join(out!, 'locales', f));
// Übersetzer für WebGPU, das Spiel zeichnet mit WebGL. Ältere Fassungen haben sie noch nicht.
for (const f of ['dxcompiler.dll', 'dxil.dll']) rmSync(join(out!, f), { force: true });
// Die Lizenzen von Chrome sind viele MB Text. Sie müssen mit, aber gepackt.
writeFileSync(join(out!, 'LICENSES.chromium.html.gz'), gzipSync(readFileSync(join(out!, 'LICENSES.chromium.html')), { level: 9 }));
rmSync(join(out!, 'LICENSES.chromium.html'));
// Ins Paket gehören die Lizenzen sichtbar daneben, nicht nur versteckt im Archiv.
cpSync(join(app, 'web/lizenzen.txt'), join(out!, 'LIZENZEN.txt'));
console.log(out);
if (process.argv.includes('zip')) execFileSync('zip', ['-qr9', `${out}.zip`, '.'], { cwd: out! });

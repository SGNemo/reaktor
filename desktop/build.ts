import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { build } from 'vite';
import { NAME, SHOP } from '../src/data/name';
import { ico, png } from './icon';

/**
 * Baut die Desktop-Version nach desktop/out: `npm run desktop` oder `npm run desktop -- demo`.
 * Ohne Angabe für Windows, `linux` dahinter baut für Linux (zum Testen).
 */
const demo = process.argv.includes('demo');
const platform = process.argv.includes('linux') ? 'linux' : 'win32';
const here = fileURLToPath(new URL('.', import.meta.url));
const app = join(here, demo ? 'app-demo' : 'app');
const title = demo ? `${NAME} Demo` : NAME;
const { version } = JSON.parse(readFileSync(join(here, '../package.json'), 'utf8')) as { version: string };

rmSync(app, { recursive: true, force: true });
mkdirSync(app, { recursive: true });
await build({ mode: demo ? 'demo' : 'production', logLevel: 'warn', build: { outDir: join(app, 'web'), emptyOutDir: true } });
for (const f of ['main.cjs', 'preload.cjs', 'store.cjs']) cpSync(join(here, f), join(app, f));
writeFileSync(join(app, 'game.json'), JSON.stringify({ name: title, demo, shop: SHOP }));
writeFileSync(join(app, 'icon.png'), png(256));
writeFileSync(join(here, 'icon.ico'), ico());
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: demo ? 'spiel-demo' : 'spiel', productName: title, version, main: 'main.cjs' }));

const need = createRequire(join(here, 'package.json'));
const { version: electronVersion } = need('electron/package.json') as { version: string };
const { packager } = (await import(pathToFileURL(need.resolve('@electron/packager')).href)) as { packager: (o: object) => Promise<string[]> };
const [out] = await packager({
  dir: app, out: join(here, 'out'), overwrite: true, platform, arch: 'x64', electronVersion, asar: true, prune: false,
  name: title, executableName: title.replaceAll(' ', '-'), icon: join(here, 'icon.ico'), appCopyright: 'SGNemo',
  win32metadata: { CompanyName: 'SGNemo', FileDescription: title, ProductName: title },
});
// Electron bringt über 50 Sprachen für seine eigenen Menüs mit. Zwei reichen.
for (const f of readdirSync(join(out!, 'locales'))) if (!/^(de|en-US)\.pak$/.test(f)) rmSync(join(out!, 'locales', f));
// Ins Paket gehören die Lizenzen sichtbar daneben, nicht nur versteckt im Archiv.
cpSync(join(app, 'web/lizenzen.txt'), join(out!, 'LIZENZEN.txt'));
console.log(out);
if (process.argv.includes('zip')) execFileSync('zip', ['-qr9', `${out}.zip`, '.'], { cwd: out! });

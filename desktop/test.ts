import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { _electron, type ElectronApplication, type Page } from '@playwright/test';
import { NAME } from '../src/data/name';

/** Startet die fertig gepackten Programme (Vollversion und Demo) wie ein Spieler und spielt sie an: `npx tsx desktop/test.ts`. Bilder in desktop/out/shots. */
const here = fileURLToPath(new URL('.', import.meta.url));
const os = process.platform === 'win32' ? 'win32' : 'linux';
const shots = join(here, 'out/shots');
mkdirSync(shots, { recursive: true });
const data = mkdtempSync(join(tmpdir(), 'spiel-'));
const saves = join(data, 'SGNemo/reaktor/saves');
const exe = (title: string) => join(here, 'out', `${title}-${os}-x64`, title.replaceAll(' ', '-') + (os === 'win32' ? '.exe' : ''));
const errors: string[] = [];

async function start(title: string, more: string[] = [], env: Record<string, string> = {}): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await _electron.launch({ executablePath: exe(title), args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...more], env: { ...process.env, SPIEL_DATEN: data, ...env } as Record<string, string>, timeout: 60_000 });
  const page = await app.firstWindow();
  page.setDefaultTimeout(15_000);
  page.on('console', (m) => { if (m.type() === 'error') { console.error(m.text()); errors.push(m.text()); } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.waitForSelector('body.ready', { state: 'attached' });
  await page.goto('app://spiel/index.html?test&seed=3');
  await page.waitForSelector('body.ready', { state: 'attached' });
  return { app, page };
}
const full = (app: ElectronApplication) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isFullScreen());
const until = async (what: string, ok: () => Promise<unknown> | unknown, ms = 20_000) => { for (const end = Date.now() + ms; !(await ok());) { if (Date.now() > end) throw new Error('Warte vergeblich: ' + what); await new Promise((r) => setTimeout(r, 150)); } };
const game = (page: Page) => page.evaluate(() => { const { d } = (window as any).reaktor; return { run: d.g.run, total: d.g.total, left: d.left, mode: d.mode, quarter: d.g.quarter }; });
const quit = async (app: ElectronApplication, page: Page) => {
  const closed = app.waitForEvent('close');
  if (!(await page.locator('#menu').evaluate((e) => e.classList.contains('on')))) await page.keyboard.press('Escape');
  await page.locator('#bQuit').click({ noWaitAfter: true });
  await closed;
};
const step = (s: string) => console.log('ok:', s);

// 1. Demo: startet im Vollbild, spielt, beendet sich über das Menü, Stand liegt auf der Platte.
let { app, page } = await start(`${NAME} Demo`);
assert.equal(await page.title(), NAME);
assert.equal(await page.locator('#bQuit').textContent(), await page.evaluate(() => navigator.language.startsWith('de')) ? 'Spiel beenden' : 'Quit game');
await until('Vollbild beim ersten Start', () => full(app));
// Playwright schickt Tasten an der Hülle vorbei, darum hier wie von der Tastatur.
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'F11' }));
await until('F11 schaltet auf Fenster', async () => !(await full(app)));
step('Vollbild und F11');
// Playwright spielt der Seite immer Fokus vor, darum zählt hier das Fenster selbst.
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize());
await until('Fenster ist klein', () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMinimized()));
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.restore());
await until('Fenster hat nach dem Zurückholen den Fokus', () => app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]!; return !w.isMinimized() && w.isFocused() && w.webContents.isFocused(); }));
step('Minimieren und zurückholen');
const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!; return g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER) as string; });
step(`WebGL 2: ${gpu}`);
await until('Zielen', async () => { await page.evaluate(() => (window as any).reaktor.step(0.5)); return (await game(page)).mode === 'aim'; });
await page.screenshot({ path: join(shots, 'demo-start.png') });
const spot = await page.evaluate(() => { const { d } = (window as any).reaktor; const v = d.fx.view; const p = d.field.ps[0]; return { x: v.ox + p.x * v.s, y: v.oy + p.y * v.s }; });
await page.mouse.move(spot.x, spot.y);
await page.mouse.down();
await page.mouse.up();
await until('Kette fertig', async () => { await page.evaluate(() => (window as any).reaktor.step(1)); const s = await game(page); return s.left === 4 && s.mode === 'aim'; });
const played = await game(page);
assert.ok(played.total > 0);
await page.keyboard.press('Escape');
await page.locator('#menu.on').waitFor();
await page.screenshot({ path: join(shots, 'demo-menue.png') });
await quit(app, page);
const demoFile = join(saves, 'reaktor-demo-spielstand.json');
assert.equal(JSON.parse(readFileSync(demoFile, 'utf8')).game.total, played.total);
assert.ok(!existsSync(join(saves, 'reaktor-spielstand.json')));
step('Beenden im Menü, Stand der Demo liegt auf der Platte');

// 2. Demo: Stand ist wieder da, eine kaputte Datei wird aus der Sicherung geholt, das Ende kommt nach dem Hafen.
({ app, page } = await start(`${NAME} Demo`));
assert.equal((await game(page)).total, played.total);
await quit(app, page);
writeFileSync(demoFile, '{"v":3,"ga');
({ app, page } = await start(`${NAME} Demo`));
assert.equal((await game(page)).total, played.total);
step('kaputte Datei: Sicherung übernimmt');
const won = await page.evaluate(() => {
  const r = (window as any).reaktor;
  const g = JSON.parse(atob(r.exportText().slice(8)));
  Object.assign(g.game, { run: 90, total: 30e6, quarter: 'hafen', current: null, quarters: { altstadt: { total: 1e9, wonAt: 40 }, hafen: { total: 18.9e6, wonAt: 0 } } });
  r.load('REAKTOR:' + btoa(JSON.stringify(g)));
  r.d.g.quarters.hafen.total = 19e6 - 1;
  return r.d.g.quarters.hafen.total as number;
});
assert.equal(won, 19e6 - 1);
await until('Zielen im Hafen', async () => { await page.evaluate(() => (window as any).reaktor.step(1)); return (await game(page)).mode === 'aim'; });
await page.evaluate(() => { const { d } = (window as any).reaktor; const v = d.fx.view; const p = d.field.ps[0]; d.move(v.ox + p.x * v.s, v.oy + p.y * v.s); d.press(); });
await until('Ende der Demo', async () => { await page.evaluate(() => { const r = (window as any).reaktor; if (!r.ending.open) r.step(0.5); }); return page.locator('#demoEnd.on').count(); }, 60_000);
await new Promise((r) => setTimeout(r, 5000));
await page.screenshot({ path: join(shots, 'demo-ende.png') });
await page.locator('#demoGo').click();
assert.equal(await page.locator('#demoEnd.on').count(), 0);
step('Ende der Demo nach dem Hafen');

// 3. Vollversion: startet, während die Demo noch offen ist, schließt sie und macht mit ihrem Stand weiter.
const total = (await game(page)).total;
const demoClosed = app.waitForEvent('close');
({ app, page } = await start(NAME));
await demoClosed;
assert.ok(total >= 30e6);
assert.equal((await game(page)).total, total);
assert.ok(existsSync(join(exe(NAME), '../LIZENZEN.txt')));
await page.screenshot({ path: join(shots, 'voll-start.png') });
step('Vollversion schließt die offene Demo und macht mit dem Stand der Demo weiter');
const text = 'REAKTOR:' + Buffer.from(JSON.stringify({ v: 3, game: { run: 321, strom: 5, total: 777, quarter: 'altstadt', quarters: { altstadt: { total: 777, wonAt: 0, lit: 2 } } } })).toString('base64');
if (!(await page.locator('#menu.on').count())) await page.locator('#bMenu').click();
await page.locator('#bImport').click();
await page.locator('#saveText').fill(text);
await page.locator('#bImport').click();
assert.equal((await game(page)).run, 321);
await quit(app, page);
({ app, page } = await start(NAME));
assert.equal((await game(page)).run, 321);
await quit(app, page);
step('Text aus dem Browser geladen und behalten');

// 4. Von Steam gestartet, aber Steam antwortet nicht: Mit den Schaltern fürs Overlay läuft das Bild, der Rest geht ohne Steam.
({ app, page } = await start(NAME, [], { SteamAppId: '480', SteamGameId: '480' }));
const steam = await app.evaluate(({ app }) => ({ ...(globalThis as any).steam, overlay: app.commandLine.hasSwitch('in-process-gpu') }));
assert.equal(steam.on, false);
await page.evaluate(() => (window as any).desktop.award(['TEST']));
await until('Zielen mit den Schaltern fürs Overlay', async () => { await page.evaluate(() => (window as any).reaktor.step(0.5)); return (await game(page)).mode === 'aim'; });
await page.screenshot({ path: join(shots, 'steam-start.png') });
if (steam.why !== 'keine App-Nummer') { assert.ok(steam.overlay); assert.match(steam.why, /steam/i); assert.doesNotMatch(steam.why, /Cannot find module|steamworksjs|specified module/i); }
await quit(app, page);
step(`Ohne laufendes Steam normal gestartet (${steam.why})`);

// 5. Die Grafik fällt aus: Das Spiel lädt neu und macht weiter.
({ app, page } = await start(NAME));
await page.evaluate(() => { (window as any).alt = true; const c = document.querySelector<HTMLCanvasElement>('#stage canvas')!; c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(); });
await until('Neu geladen', () => page.evaluate(() => !(window as any).alt && document.body.classList.contains('ready')).catch(() => false));
assert.equal((await game(page)).run, 321);
await quit(app, page);
step('Grafik ausgefallen und wieder da');

// 6. Ganz ohne WebGL: eine Meldung in einem eigenen Fenster, danach ist das Programm zu.
app = await _electron.launch({ executablePath: exe(NAME), args: ['--no-sandbox'], env: { ...process.env, SPIEL_DATEN: data, SPIEL_OHNE_GRAFIK: '1' } as Record<string, string> });
let said = '';
await until('Meldung ohne Grafikkarte', async () => { said = await app.evaluate(() => (globalThis as any).said ?? ''); return said; });
assert.match(said, /WebGL 2/);
const gone = app.waitForEvent('close');
await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined);
await gone;
step(`Ohne Grafikkarte: ${said}`);
assert.deepEqual(errors, []);
console.log('Alles gut.');
// Unter Windows hält sonst eine offene Leitung zum letzten Programm den Test am Leben.
process.exit(0);

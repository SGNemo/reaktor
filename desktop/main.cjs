const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, screen, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { makeStore } = require('./store.cjs');
const { makeSteam, startedBySteam } = require('./steam.cjs');
const { place } = require('./window.cjs');
const { name, demo, shop, steam: steamId, fullId } = require('./game.json');

const WEB = path.join(__dirname, 'web');
const HOME = 'app://spiel/index.html';
// Hier liegen die Stände (Windows: %APPDATA%\SGNemo\reaktor\saves). Nie ändern, auch wenn das Spiel anders heißt.
// Demo und Vollversion teilen sich den Ordner, so findet die Vollversion den Stand der Demo.
const DATA = path.join(process.env.SPIEL_DATEN || app.getPath('appData'), 'SGNemo', 'reaktor');

const SAVES = path.join(DATA, 'saves');
// Jede Fassung hat ihren eigenen Platz für Chromes Zwischenablage. An ihm hängt auch die Sperre gegen doppeltes Starten,
// sonst käme die Vollversion nicht hoch, solange die Demo offen ist.
app.setPath('userData', path.join(DATA, demo ? 'demo' : 'voll'));
app.setName(name);
// Laptops mit zwei Grafikchips: den schnellen nehmen.
app.commandLine.appendSwitch('force_high_performance_gpu');
// Nichts im Hintergrund nachladen oder melden.
for (const s of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(s);
// Ohne brauchbare Grafikkarte rechnet der Prozessor das Bild. Langsam, aber besser als gar kein Spiel, und das Spiel sagt es dann.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
// Das Overlay von Steam braucht zwei Schalter, die Leistung kosten können. Darum nur, wenn Steam das Spiel gestartet hat.
// Macht es bei jemandem Ärger: Startoption --ohne-overlay in Steam eintragen.
if (steamId && startedBySteam(process.env) && !app.commandLine.hasSwitch('ohne-overlay')) for (const s of ['in-process-gpu', 'disable-direct-composition']) app.commandLine.appendSwitch(s);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const store = makeStore(SAVES);
let win = null;
let warned = false;
let steam = null;
const german = () => app.getLocale().startsWith('de');

function view() { try { return JSON.parse(store.read('fenster') ?? '{}'); } catch { return {}; } }
function keepView() {
  if (!win || win.isDestroyed()) return;
  const b = win.getNormalBounds();
  try { store.write('fenster', JSON.stringify({ full: win.isFullScreen(), max: win.isMaximized(), x: b.x, y: b.y, width: b.width, height: b.height })); } catch { /* nur die Fenstergröße */ }
}
/** Schreiben schlägt fehl (Platte voll, Ordner gesperrt): einmal sagen, das Spiel läuft weiter. */
function failed(e) {
  console.error(e);
  if (warned || !win) return;
  warned = true;
  const de = german();
  dialog.showMessageBox(win, { type: 'warning', title: name, message: de ? 'Der Spielstand lässt sich nicht speichern.' : 'Your game could not be saved.', detail: `${de ? 'Ist die Festplatte voll oder der Ordner gesperrt?' : 'Is the disk full or the folder locked?'}\n${SAVES}\n\n${e.message}` });
}

/** Hier geht es nicht weiter (keine Grafikkarte, Grafik stürzt immer wieder ab): sagen, warum, und schließen. */
let ended = false;
async function giveUp(message, detail) {
  if (ended) return;
  ended = true;
  console.error(message, detail);
  if (process.env.SPIEL_DATEN) global.said = `${message} ${detail}`;
  // Im Vollbild läge die Meldung sonst auf einem schwarzen Bild.
  win?.setFullScreen(false);
  await dialog.showMessageBox({ type: 'error', title: name, message, detail, buttons: [german() ? 'Beenden' : 'Quit'] });
  app.quit();
}

/** Nutzbare Flächen aller Bildschirme, der Hauptbildschirm zuerst. */
const areas = () => { const main = screen.getPrimaryDisplay(); return [main, ...screen.getAllDisplays().filter((d) => d.id !== main.id)].map((d) => d.workArea); };
/** Bildschirm abgezogen oder umgestellt: Das Fenster darf nicht im Nichts liegen. */
function rescue() {
  if (!win || win.isDestroyed()) return;
  const p = place(win.getNormalBounds(), areas());
  win.setMinimumSize(p.minWidth, p.minHeight);
  if (!win.isFullScreen() && !win.isMaximized() && !win.isMinimized()) win.setBounds({ x: p.x, y: p.y, width: p.width, height: p.height });
}

function open() {
  const v = view();
  win = new BrowserWindow({
    ...place(v, areas()), useContentSize: false,
    title: name, icon: path.join(__dirname, 'icon.png'), backgroundColor: '#0b0818', show: false, autoHideMenuBar: true,
    // Beim ersten Start gleich Vollbild, danach so, wie man es zuletzt hatte.
    fullscreen: v.full ?? true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, spellcheck: false, webgl: !process.env.SPIEL_OHNE_GRAFIK },
  });
  if (v.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  const tell = () => { win.webContents.send('fullscreen', win.isFullScreen()); keepView(); };
  win.on('enter-full-screen', tell);
  win.on('leave-full-screen', tell);
  // Aus der Leiste zurückgeholt, kommt der Fokus nicht immer mit. Ohne ihn blieben Ton und Tasten aus.
  win.on('restore', () => setTimeout(() => { if (win && !win.isMinimized() && !win.isFocused()) win.focus(); }, 100));
  win.on('close', keepView);
  win.on('closed', () => { win = null; });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || i.isAutoRepeat) return;
    if (i.key === 'F11' || (i.key === 'Enter' && i.alt)) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => { if (!e.url.startsWith('app://spiel/')) e.preventDefault(); });
  // Stürzt die Grafik ab, lädt das Spiel neu. Der Stand ist nach jeder Kette gespeichert.
  let crashes = 0;
  win.webContents.on('render-process-gone', (_, d) => { console.error(d); 
    if (d.reason === 'clean-exit') return;
    if (++crashes < 3) win.loadURL(HOME);
    else giveUp(german() ? 'Das Spiel ist mehrmals abgestürzt.' : 'The game crashed several times.', german() ? 'Dein Spielstand ist sicher. Oft hilft ein neuer Grafiktreiber.' : 'Your save is safe. Updating your graphics driver often helps.');
  });
  win.loadURL(HOME);
}

const answer = (channel, run, bad) => ipcMain.on(channel, (e, ...a) => { try { e.returnValue = run(...a) ?? null; } catch (x) { e.returnValue = null; bad?.(x); } });
answer('read', (key) => store.read(String(key)));
answer('write', (key, value) => store.write(String(key), String(value)), failed);
answer('drop', (key) => store.drop(String(key)));
answer('isFullscreen', () => !!win?.isFullScreen());
ipcMain.on('setFullscreen', (_, on) => win?.setFullScreen(!!on));
ipcMain.on('award', (_, ids) => steam?.award(ids));
ipcMain.on('giveUp', (_, message, detail) => giveUp(String(message), String(detail)));
ipcMain.on('shop', () => { if (steam?.on && fullId) shell.openExternal(`steam://store/${fullId}`); else if (shop.startsWith('https://store.steampowered.com/')) shell.openExternal(shop); });
ipcMain.on('quit', () => win?.close());

// ---------- Von der Demo zur Vollversion ----------
// Startet die Vollversion, während die Demo offen ist, schließt sich die Demo, sichert dabei ihren Stand, und erst dann geht es los.
// Die Demo hinterlässt dafür ihre Prozessnummer, die Vollversion legt daneben eine Bitte ab.
const RUNS = path.join(DATA, 'demo-laeuft');
const ASK = path.join(DATA, 'demo-schliessen');
const remove = (file) => { try { fs.rmSync(file, { force: true }); } catch { /* bleibt eben liegen */ } };
const alive = () => { try { process.kill(Number(fs.readFileSync(RUNS, 'utf8')) || -1e9, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function announce() {
  try { fs.mkdirSync(DATA, { recursive: true }); remove(ASK); fs.writeFileSync(RUNS, String(process.pid)); } catch { return; }
  const look = setInterval(() => { if (fs.existsSync(ASK)) { clearInterval(look); win?.close(); } }, 250);
  app.on('will-quit', () => { remove(RUNS); remove(ASK); });
}
async function relieve() {
  if (!alive()) return;
  try { fs.writeFileSync(ASK, ''); } catch { return; }
  for (const end = Date.now() + 5000; Date.now() < end && alive();) await new Promise((r) => setTimeout(r, 100));
  remove(ASK);
}

// Zweimal starten hieße, dass zwei Fenster denselben Stand überschreiben.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    if (demo) announce(); else await relieve();
    steam = makeSteam(steamId, () => require('steamworks.js'));
    if (process.env.SPIEL_DATEN) global.steam = { on: steam.on, why: steam.why };
    Menu.setApplicationMenu(null);
    protocol.handle('app', (req) => {
      const file = path.normalize(path.join(WEB, decodeURIComponent(new URL(req.url).pathname)));
      if (!file.startsWith(WEB + path.sep)) return new Response('', { status: 404 });
      return net.fetch(pathToFileURL(file).href);
    });
    // Ohne Rechtschreibprüfung, sonst holt Chrome dafür Wörterbücher von Google.
    session.defaultSession.setSpellCheckerLanguages([]);
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'clipboard-sanitized-write' || what === 'fullscreen'));
    // Das Spiel braucht kein Netz. Was nicht aus dem Paket kommt, wird abgelehnt.
    session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(app|blob|data|file|devtools):/.test(d.url) }));
    open();
    for (const e of ['display-removed', 'display-added', 'display-metrics-changed']) screen.on(e, () => setTimeout(rescue, 500));
  });
}

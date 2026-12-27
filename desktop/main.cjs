const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { makeStore } = require('./store.cjs');
const { name, demo, shop } = require('./game.json');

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
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const store = makeStore(SAVES);
let win = null;
let warned = false;

function view() { try { return JSON.parse(store.read('fenster') ?? '{}'); } catch { return {}; } }
function keepView() {
  if (!win || win.isDestroyed()) return;
  const b = win.getNormalBounds();
  try { store.write('fenster', JSON.stringify({ full: win.isFullScreen(), max: win.isMaximized(), width: b.width, height: b.height })); } catch { /* nur die Fenstergröße */ }
}
/** Schreiben schlägt fehl (Platte voll, Ordner gesperrt): einmal sagen, das Spiel läuft weiter. */
function failed(e) {
  console.error(e);
  if (warned || !win) return;
  warned = true;
  const de = app.getLocale().startsWith('de');
  dialog.showMessageBox(win, { type: 'warning', title: name, message: de ? 'Der Spielstand lässt sich nicht speichern.' : 'Your game could not be saved.', detail: `${de ? 'Ist die Festplatte voll oder der Ordner gesperrt?' : 'Is the disk full or the folder locked?'}\n${SAVES}\n\n${e.message}` });
}

function open() {
  const v = view();
  win = new BrowserWindow({
    width: v.width || 1280, height: v.height || 760, minWidth: 800, minHeight: 600, useContentSize: false,
    title: name, icon: path.join(__dirname, 'icon.png'), backgroundColor: '#0b0818', show: false, autoHideMenuBar: true,
    // Beim ersten Start gleich Vollbild, danach so, wie man es zuletzt hatte.
    fullscreen: v.full ?? true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, spellcheck: false },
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
  win.webContents.on('render-process-gone', (_, d) => { console.error(d); if (d.reason !== 'clean-exit' && ++crashes < 3) win.loadURL(HOME); });
  win.loadURL(HOME);
}

const answer = (channel, run, bad) => ipcMain.on(channel, (e, ...a) => { try { e.returnValue = run(...a) ?? null; } catch (x) { e.returnValue = null; bad?.(x); } });
answer('read', (key) => store.read(String(key)));
answer('write', (key, value) => store.write(String(key), String(value)), failed);
answer('drop', (key) => store.drop(String(key)));
answer('isFullscreen', () => !!win?.isFullScreen());
ipcMain.on('setFullscreen', (_, on) => win?.setFullScreen(!!on));
ipcMain.on('shop', () => { if (shop.startsWith('https://store.steampowered.com/')) shell.openExternal(shop); });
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
  });
}

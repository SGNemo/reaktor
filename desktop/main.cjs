const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { makeStore } = require('./store.cjs');
const { name } = require('./game.json');

const WEB = path.join(__dirname, 'web');
const HOME = 'app://spiel/index.html';
// Hier liegen die Stände (Windows: %APPDATA%\SGNemo\reaktor\saves). Nie ändern, auch wenn das Spiel anders heißt.
// Demo und Vollversion teilen sich den Ordner, so findet die Vollversion den Stand der Demo.
const DATA = path.join(process.env.SPIEL_DATEN || app.getPath('appData'), 'SGNemo', 'reaktor');

app.setPath('userData', DATA);
app.setName(name);
// Laptops mit zwei Grafikchips: den schnellen nehmen.
app.commandLine.appendSwitch('force_high_performance_gpu');
// Nichts im Hintergrund nachladen oder melden.
for (const s of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(s);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const store = makeStore(path.join(DATA, 'saves'));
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
  dialog.showMessageBox(win, { type: 'warning', title: name, message: de ? 'Der Spielstand lässt sich nicht speichern.' : 'Your game could not be saved.', detail: `${de ? 'Ist die Festplatte voll oder der Ordner gesperrt?' : 'Is the disk full or the folder locked?'}\n${path.join(DATA, 'saves')}\n\n${e.message}` });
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
ipcMain.on('quit', () => win?.close());

// Zweimal starten hieße, dass zwei Fenster denselben Stand überschreiben.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', (req) => {
      const file = path.normalize(path.join(WEB, decodeURIComponent(new URL(req.url).pathname)));
      if (!file.startsWith(WEB + path.sep)) return new Response('', { status: 404 });
      return net.fetch(pathToFileURL(file).href);
    });
    session.defaultSession.setSpellCheckerEnabled(false);
    session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'clipboard-sanitized-write' || what === 'fullscreen'));
    // Das Spiel braucht kein Netz. Was nicht aus dem Paket kommt, wird abgelehnt.
    session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(app|blob|data|file|devtools):/.test(d.url) }));
    open();
  });
}

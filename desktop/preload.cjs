// Das Einzige, was das Spiel von der Hülle sieht. Passt zu Desktop in src/view/edition.ts.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  // Sofort und nacheinander, damit beim Schließen nichts verloren geht. Die Dateien sind winzig.
  read: (key) => ipcRenderer.sendSync('read', key),
  write: (key, value) => { ipcRenderer.sendSync('write', key, value); },
  drop: (key) => { ipcRenderer.sendSync('drop', key); },
  isFullscreen: () => ipcRenderer.sendSync('isFullscreen'),
  setFullscreen: (on) => ipcRenderer.send('setFullscreen', on),
  onFullscreen: (run) => { ipcRenderer.on('fullscreen', (_, on) => run(on)); },
  award: (ids) => ipcRenderer.send('award', ids),
  giveUp: (message, detail) => ipcRenderer.send('giveUp', message, detail),
  shop: () => ipcRenderer.send('shop'),
  quit: () => ipcRenderer.send('quit'),
});

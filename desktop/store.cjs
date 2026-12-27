/**
 * Spielstände als Dateien, eine je Schlüssel. Geschrieben wird erst daneben und dann getauscht, damit ein Absturz
 * oder Stromausfall nie eine halbe Datei hinterlässt. Dazu bleibt der Stand vom letzten Start als .bak liegen.
 */
const fs = require('node:fs');
const path = require('node:path');

const KEY = /^[a-z-]{1,60}$/;
const valid = (text) => { try { JSON.parse(text); return true; } catch { return false; } };

exports.makeStore = (dir) => {
  const fileOf = (key) => { if (!KEY.test(key)) throw new Error('Unbekannter Schlüssel'); return path.join(dir, key + '.json'); };
  const get = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
  const saved = new Set();
  const read = (key) => {
    const file = fileOf(key);
    const text = get(file);
    if (text !== null && valid(text)) return text;
    const old = get(file + '.bak');
    return old !== null && valid(old) ? old : text;
  };
  const put = (file, text) => {
    fs.mkdirSync(dir, { recursive: true });
    const fd = fs.openSync(file + '.neu', 'w');
    try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(file + '.neu', file);
  };
  const write = (key, text) => {
    const file = fileOf(key);
    if (!saved.has(key)) {
      saved.add(key);
      const before = get(file);
      if (before !== null && valid(before)) put(file + '.bak', before);
    }
    put(file, text);
  };
  const drop = (key) => { for (const f of [fileOf(key), fileOf(key) + '.bak']) fs.rmSync(f, { force: true }); };
  return { read, write, drop };
};

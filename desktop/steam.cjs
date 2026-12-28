/**
 * Verbindung zu Steam. Ohne App-Nummer, ohne Steam oder bei einem Fehler darin läuft das Spiel einfach ohne weiter.
 * Die Nummern stehen in src/data/name.ts (STEAM), die Bibliothek liegt nur im Paket, wenn eine Nummer da ist.
 */
const ID = /^[A-Z0-9_]{1,60}$/;

/** Hat Steam das Spiel gestartet? Dann gibt es das Overlay. */
exports.startedBySteam = (env) => Number(env.SteamGameId || env.SteamAppId) > 0;

exports.makeSteam = (appId, load, { log = console.error, every = 3000, tries = 20 } = {}) => {
  let client = null;
  let why = appId ? '' : 'keine App-Nummer';
  if (appId) try { client = load().init(appId); } catch (e) { why = String(e?.message ?? e); log(`Ohne Steam: ${why}`); }
  const open = new Set();
  const done = new Set();
  let timer = null;
  let left = 0;
  // Direkt nach dem Start kennt Steam die Erfolge manchmal noch nicht. Darum ein paar Mal nachfassen.
  const push = () => {
    for (const id of open) {
      try { if (client.achievement.isActivated(id) || client.achievement.activate(id)) { open.delete(id); done.add(id); } } catch (e) { log(`Erfolg ${id}: ${e?.message ?? e}`); }
    }
    if (timer && (!open.size || --left <= 0)) { clearInterval(timer); timer = null; }
  };
  return {
    on: !!client,
    /** Warum es ohne Steam läuft. */
    why,
    /** Alle bisher erreichten Erfolge, gern jedes Mal die ganze Liste. */
    award(ids) {
      if (!client || !Array.isArray(ids)) return;
      let fresh = false;
      for (const id of ids) if (typeof id === 'string' && ID.test(id) && !done.has(id) && !open.has(id)) { open.add(id); fresh = true; }
      if (!open.size || (!fresh && timer)) return;
      left = tries;
      push();
      if (open.size && !timer) { timer = setInterval(push, every); timer.unref?.(); }
    },
  };
};

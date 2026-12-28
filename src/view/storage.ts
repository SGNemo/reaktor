import { newGame, type GameState } from '../core/game';
import { isLang, type Lang } from '../lang';
import { deserialize, serialize } from '../core/save';
import { DEMO, DESKTOP } from './edition';
import { DETAILS, type Detail } from './pace';

/** Die Demo hat eigene Einträge. Die Vollversion fängt mit ihnen an, solange sie selbst noch keinen Stand hat. */
const DEMO_KEY = 'reaktor-demo-spielstand';
const KEY = DEMO ? DEMO_KEY : 'reaktor-spielstand';
const LOST = KEY + '-alt';
const OLD = KEY + '-vorher';
const SAFE = KEY + '-sicher';
/** So oft wird beim Speichern der letzte gute Stand zur Sicherung (ms). */
const SAFE_EVERY = 180_000;
const DEMO_SETTINGS = 'reaktor-demo-einstellungen';
const SETTINGS = DEMO ? DEMO_SETTINGS : 'reaktor-einstellungen';
/** music und effects sind Lautstärken von 0 bis 1. */
export interface Settings { sound: boolean; calm: boolean; /** Große Schrift */ large: boolean; /** Wie viel Aufwand das Bild treibt */ detail: Detail; music: number; effects: number; /** Fehlt, solange niemand gewählt hat. */ lang?: Lang }

function read(key: string): string | null {
  if (DESKTOP) return DESKTOP.read(key);
  try { return localStorage.getItem(key); } catch { return null; }
}
/** false = Der Browser hat nichts gespeichert (gesperrt oder voll). Das Spiel läuft trotzdem. In der Desktop-Version meldet die Hülle Fehler selbst. */
function write(key: string, value: string): boolean {
  if (DESKTOP) { DESKTOP.write(key, value); return true; }
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
function drop(key: string): void {
  if (DESKTOP) return DESKTOP.drop(key);
  try { localStorage.removeItem(key); } catch { /* egal */ }
}

/** Kam der Stand gerade aus der Sicherung, weil der eigentliche nicht zu lesen war? */
export let rescued = false;
export function loadGame(): GameState {
  const text = read(KEY);
  let g = deserialize(text ?? '');
  // Nicht lesbar (kaputt oder aus einer neueren Version, während der Browser noch die alte Seite zeigt): aufheben statt überschreiben.
  if (text && !g) write(LOST, text);
  // Kaputt oder verschwunden: weiter mit der Sicherung.
  const safe = g ? null : safeGame();
  rescued = !!safe;
  g ??= safe ?? deserialize((text === null && read(DEMO_KEY)) || '');
  // Ein aufgehobener Stand kommt zurück, sobald ihn diese Version lesen kann und er weiter ist.
  const lost = deserialize(read(LOST) ?? '');
  if (lost) drop(LOST);
  if (lost && lost.total > (g?.total ?? 0)) { if (g) keepOld(g); rescued = false; return lost; }
  return g ?? newGame();
}
export const safeGame = (): GameState | null => deserialize(read(SAFE) ?? '');
/** Was zuletzt gespeichert wurde, Wort für Wort, auch wenn das Spiel es nicht mehr lesen kann. */
export const savedText = (): string => read(KEY) ?? read(SAFE) ?? '';
/** Der gespeicherte Stand bringt das Spiel zum Absturz: zurück zur Sicherung, der jetzige bleibt als voriger liegen. */
export function useSafe(): void {
  const safe = read(SAFE);
  if (!safe) return;
  const now = deserialize(read(KEY) ?? '');
  if (now) keepOld(now);
  write(KEY, safe);
}
/** Hebt den Stand auf, der gleich ersetzt wird. Ein Stand ohne Strom ist nichts wert und verdrängt keinen. */
export const keepOld = (g: GameState): void => { if (g.total) write(OLD, serialize(g)); };
export const oldGame = (): GameState | null => deserialize(read(OLD) ?? '');

let locked = false;
/** Ab jetzt wird nichts mehr gespeichert: Nach einem Fehler oder neben einem zweiten Fenster wäre dieser Stand schlechter als der gespeicherte. */
export const lockSave = (): void => { locked = true; };
let safeAt = -Infinity;
/** false = Es ließ sich nicht speichern. */
export function saveGame(g: GameState): boolean {
  if (locked) return true;
  // Kaputte Zahlen würden beim Laden zu 0. Dann lieber laut scheitern, der letzte gute Stand bleibt.
  if (![g.run, g.strom, g.total, ...Object.values(g.quarters).map((q) => q.total)].every(Number.isFinite)) throw new Error('Spielstand mit kaputten Zahlen');
  // Der vorige Stand wird zur Sicherung, wenn er lesbar ist und seit der letzten genug Zeit vergangen ist.
  if (Date.now() - safeAt > SAFE_EVERY) {
    safeAt = Date.now();
    const before = read(KEY);
    if (before && deserialize(before)) write(SAFE, before);
  }
  const ok = write(KEY, serialize(g));
  if (!ok) onFail?.();
  return ok;
}
let onFail: (() => void) | null = null;
/** Meldet einmal, dass der Browser nichts speichert. */
export function onSaveFail(run: () => void): void { onFail = () => { onFail = null; run(); }; }
/** Ein zweites Fenster hat gespeichert. Dessen Stand ist neuer als der hier. */
export function onOtherWindow(run: () => void): void {
  if (!DESKTOP) addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) run(); });
}

export function loadSettings(): Settings {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s: Settings = { sound: true, calm, large: false, detail: 'auto', music: 0.7, effects: 0.8 };
  try { Object.assign(s, JSON.parse(read(SETTINGS) ?? read(DEMO_SETTINGS) ?? '{}')); } catch { /* kaputte Einstellungen: Standard nehmen */ }
  for (const k of ['music', 'effects'] as const) s[k] = Number.isFinite(s[k]) ? Math.min(1, Math.max(0, s[k])) : 0.7;
  if (!DETAILS.includes(s.detail)) s.detail = 'auto';
  if (!isLang(s.lang)) delete s.lang;
  return s;
}
export const saveSettings = (s: Settings): boolean => write(SETTINGS, JSON.stringify(s));

import { newGame, type GameState } from '../core/game';
import { isLang, type Lang } from '../lang';
import { deserialize, serialize } from '../core/save';

const KEY = 'reaktor-spielstand';
const LOST = KEY + '-alt';
const OLD = KEY + '-vorher';
const SETTINGS = 'reaktor-einstellungen';
/** music und effects sind Lautstärken von 0 bis 1. */
export interface Settings { sound: boolean; calm: boolean; music: number; effects: number; /** Fehlt, solange niemand gewählt hat. */ lang?: Lang }

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* Speicher gesperrt oder voll: Spiel läuft trotzdem */ }
}
function drop(key: string): void {
  try { localStorage.removeItem(key); } catch { /* egal */ }
}

export function loadGame(): GameState {
  const text = read(KEY);
  const g = text ? deserialize(text) : null;
  // Nicht lesbar (zum Beispiel aus einer neueren Version, während der Browser noch die alte Seite zeigt): aufheben statt überschreiben.
  if (text && !g) write(LOST, text);
  // Ein aufgehobener Stand kommt zurück, sobald ihn diese Version lesen kann und er weiter ist.
  const lost = deserialize(read(LOST) ?? '');
  if (lost) drop(LOST);
  if (lost && lost.total > (g?.total ?? 0)) { if (g) keepOld(g); return lost; }
  return g ?? newGame();
}
/** Hebt den Stand auf, der gleich ersetzt wird. Ein Stand ohne Strom ist nichts wert und verdrängt keinen. */
export const keepOld = (g: GameState): void => { if (g.total) write(OLD, serialize(g)); };
export const oldGame = (): GameState | null => deserialize(read(OLD) ?? '');
export const saveGame = (g: GameState): void => write(KEY, serialize(g));

export function loadSettings(): Settings {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s: Settings = { sound: true, calm, music: 0.7, effects: 0.8 };
  try { Object.assign(s, JSON.parse(read(SETTINGS) ?? '{}')); } catch { /* kaputte Einstellungen: Standard nehmen */ }
  for (const k of ['music', 'effects'] as const) s[k] = Number.isFinite(s[k]) ? Math.min(1, Math.max(0, s[k])) : 0.7;
  if (!isLang(s.lang)) delete s.lang;
  return s;
}
export const saveSettings = (s: Settings): void => write(SETTINGS, JSON.stringify(s));

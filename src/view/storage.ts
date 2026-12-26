import { newGame, type GameState } from '../core/game';
import { deserialize, serialize } from '../core/save';

const KEY = 'reaktor-spielstand';
const SETTINGS = 'reaktor-einstellungen';
/** music und effects sind Lautstärken von 0 bis 1. */
export interface Settings { sound: boolean; calm: boolean; music: number; effects: number }

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* Speicher gesperrt oder voll: Spiel läuft trotzdem */ }
}

export function loadGame(): GameState {
  const text = read(KEY);
  if (!text) return newGame();
  const g = deserialize(text);
  if (g) return g;
  // Nicht lesbar (zum Beispiel aus einer neueren Version): aufheben statt überschreiben.
  write(KEY + '-alt', text);
  return newGame();
}
export const saveGame = (g: GameState): void => write(KEY, serialize(g));

export function loadSettings(): Settings {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s: Settings = { sound: true, calm, music: 0.7, effects: 0.8 };
  try { Object.assign(s, JSON.parse(read(SETTINGS) ?? '{}')); } catch { /* kaputte Einstellungen: Standard nehmen */ }
  for (const k of ['music', 'effects'] as const) s[k] = Number.isFinite(s[k]) ? Math.min(1, Math.max(0, s[k])) : 0.7;
  return s;
}
export const saveSettings = (s: Settings): void => write(SETTINGS, JSON.stringify(s));

import { newGame, type GameState } from '../core/game';
import { deserialize, serialize } from '../core/save';

const KEY = 'reaktor-spielstand';
const SETTINGS = 'reaktor-einstellungen';
export interface Settings { sound: boolean; calm: boolean }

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
  try { return { sound: true, calm, ...(JSON.parse(read(SETTINGS) ?? '{}') as Partial<Settings>) }; } catch { return { sound: true, calm }; }
}
export const saveSettings = (s: Settings): void => write(SETTINGS, JSON.stringify(s));

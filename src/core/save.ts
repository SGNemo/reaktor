import { COMBOS, NODES } from '../data/balance';
import { newGame, type ComboId, type GameState } from './game';

/**
 * Version des Spielstands. Ändert sich der Aufbau: hochzählen und in MIGRATIONS
 * den Schritt von der alten zur neuen Version ergänzen. Alte Stände müssen immer ladbar bleiben.
 */
export const SAVE_VERSION = 1;
const PREFIX = 'REAKTOR:';
type Raw = Record<string, unknown>;
const MIGRATIONS: Record<number, (g: Raw) => Raw> = {};

export function serialize(g: GameState): string {
  return JSON.stringify({ v: SAVE_VERSION, game: g });
}

const num = (v: unknown, min = 0, fallback = min) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback);

/** Liest einen Spielstand. null = kein gültiger Stand. */
export function deserialize(text: string): GameState | null {
  let data: { v?: unknown; game?: unknown } | null;
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || !Number.isInteger(data.v) || !data.game || typeof data.game !== 'object') return null;
  let v = data.v as number;
  if (v < 1 || v > SAVE_VERSION) return null;
  let r = data.game as Raw;
  for (; v < SAVE_VERSION; v++) r = MIGRATIONS[v]!(r);

  const g = newGame();
  g.run = Math.floor(num(r.run, 1));
  g.strom = Math.round(num(r.strom));
  g.total = Math.round(num(r.total));
  g.best = num(r.best);
  g.wonAt = num(r.wonAt);
  for (const id of Object.keys((r.own as object) ?? {})) if (NODES[id]) g.own[id] = 1;
  for (const id of Object.keys((r.seen as object) ?? {})) g.seen[id] = 1;
  if (Array.isArray(r.found)) g.found = (Object.keys(COMBOS) as ComboId[]).filter((id) => (r.found as unknown[]).includes(id));
  if (Array.isArray(r.hist)) g.hist = r.hist.map((x) => num(x)).slice(-100);
  const c = r.current as { left?: unknown; sum?: unknown } | null | undefined;
  if (c && typeof c === 'object' && num(c.left) >= 1) g.current = { left: Math.floor(num(c.left)), sum: num(c.sum) };
  return g;
}

/** Text zum Sichern, ohne Umbrüche und Sonderzeichen. */
export function exportText(g: GameState): string {
  return PREFIX + btoa(serialize(g));
}
export function importText(text: string): GameState | null {
  const t = text.replace(/\s+/g, '');
  if (!t.startsWith(PREFIX)) return null;
  try {
    return deserialize(atob(t.slice(PREFIX.length)));
  } catch {
    return null;
  }
}

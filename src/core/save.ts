import { COMBO_IDS, KINDS, QUARTER_IDS, QUARTERS, SKILLS, type Kind } from '../content';
import { goalOf, isQuarterOpen, maxLevel, newGame, stats, type GameState } from './game';

/**
 * Version des Spielstands. Ändert sich der Aufbau: hochzählen und in MIGRATIONS
 * den Schritt von der alten zur neuen Version ergänzen. Alte Stände müssen immer ladbar bleiben.
 */
export const SAVE_VERSION = 2;
const PREFIX = 'REAKTOR:';
type Raw = Record<string, unknown>;
const MIGRATIONS: Record<number, (g: Raw) => Raw> = {
  // 1 -> 2: Bisher gab es nur die Altstadt. Ihr Strom steht jetzt unter quarters. Gekaufte Knoten (1) sind Stufe 1.
  1: (g) => ({ ...g, quarter: 'altstadt', quarters: { altstadt: { total: g.total, wonAt: g.wonAt } } }),
};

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
  g.idleAt = num(r.idleAt);
  for (const [id, lv] of Object.entries((r.own as object) ?? {})) if (Object.hasOwn(SKILLS, id) && num(lv) >= 1) g.own[id] = Math.min(maxLevel(id), Math.floor(num(lv)));
  for (const id of QUARTER_IDS) {
    const q = (r.quarters as Record<string, { total?: unknown; wonAt?: unknown } | null> | undefined)?.[id];
    // Was einmal ganz hell war, bleibt es, auch wenn das Balancing die Ziele später anhebt.
    if (q) g.quarters[id] = { total: Math.max(Math.round(num(q.total)), num(q.wonAt) ? goalOf(id) : 0), wonAt: num(q.wonAt) };
  }
  if (typeof r.quarter === 'string' && Object.hasOwn(QUARTERS, r.quarter)) g.quarter = r.quarter as GameState['quarter'];
  if (!isQuarterOpen(g, g.quarter)) g.quarter = 'altstadt';
  if (Array.isArray(r.plugged)) g.plugged = [...new Set(r.plugged.filter((id): id is string => typeof id === 'string' && !!g.own[id] && !!SKILLS[id]?.switch))].slice(0, stats(g).slots);
  if (Array.isArray(r.mix)) g.mix = [...new Set(r.mix.filter((k): k is Kind => typeof k === 'string' && Object.hasOwn(KINDS, k)))];
  for (const id of QUARTER_IDS) {
    const w = (r.wishes as Record<string, { done?: unknown; have?: unknown; run?: unknown } | null> | undefined)?.[id];
    if (w) g.wishes[id] = { done: Math.floor(num(w.done)), have: num(w.have), run: num(w.run) };
  }
  for (const id of Object.keys((r.seen as object) ?? {})) g.seen[id] = 1;
  if (Array.isArray(r.found)) g.found = COMBO_IDS.filter((id) => (r.found as unknown[]).includes(id));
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

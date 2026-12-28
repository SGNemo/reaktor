import { COMBO_IDS, KINDS, QUARTER_IDS, QUARTERS, SKILLS, type Kind } from '../content';
import { cityProgress, goalOf, isQuarterOpen, litBy, maxLevel, newGame, stats, totalAt, type GameState } from './game';

/**
 * Version des Spielstands. Ändert sich der Aufbau: hochzählen und in MIGRATIONS
 * den Schritt von der alten zur neuen Version ergänzen. Alte Stände müssen immer ladbar bleiben.
 */
export const SAVE_VERSION = 3;
const PREFIX = 'REAKTOR:';
type Raw = Record<string, unknown>;
type Quarters = Record<string, { total?: unknown; wonAt?: unknown; lit?: unknown } | null>;
/** Ziele der Häuser, als Version 2 galt. Nie ändern, alte Stände werden damit umgerechnet. */
const GOALS_V2: Record<string, number[]> = {
  altstadt: [60, 200, 450, 950, 1900, 3400, 5600, 9000, 14000, 21000, 28000, 37000],
  hafen: [25000, 54000, 87000, 120000, 170000, 220000, 270000, 340000, 410000, 490000, 590000, 700000],
};
const MIGRATIONS: Record<number, (g: Raw) => Raw> = {
  // 1 -> 2: Bisher gab es nur die Altstadt. Ihr Strom steht jetzt unter quarters. Gekaufte Knoten (1) sind Stufe 1.
  1: (g) => ({ ...g, quarter: 'altstadt', quarters: { altstadt: { total: g.total, wonAt: g.wonAt } } }),
  // 2 -> 3: Neben dem Strom steht, wie viele Häuser leuchten (lit). So geht keins aus, wenn das Balancing die Ziele ändert.
  2: (g) => ({
    ...g,
    quarters: Object.fromEntries(Object.entries((g.quarters ?? {}) as Quarters).map(([id, q]) => [id, q && { ...q, lit: litBy(num(q.total), GOALS_V2[id] ?? []) }])),
  }),
};

export function serialize(g: GameState): string {
  const quarters = Object.fromEntries(Object.entries(g.quarters).map(([id, q]) => [id, { ...q, lit: cityProgress(q.total, id as GameState['quarter']) }]));
  return JSON.stringify({ v: SAVE_VERSION, game: { ...g, quarters } });
}

function num(v: unknown, min = 0, fallback = min): number { return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, v) : fallback; }

/** Liest einen Spielstand. null = kein gültiger Stand. Wirft nie, egal was darin steht. */
export function deserialize(text: string): GameState | null {
  try { return parse(text); } catch { return null; }
}
function parse(text: string): GameState | null {
  const data = JSON.parse(text) as { v?: unknown; game?: unknown } | null;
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
    const q = (r.quarters as Quarters | undefined)?.[id];
    // Was einmal hell war, bleibt es, auch wenn das Balancing die Ziele später anhebt.
    if (q) g.quarters[id] = { total: Math.max(Math.round(num(q.total)), num(q.wonAt) ? goalOf(id) : totalAt(num(q.lit), QUARTERS[id].goals)), wonAt: num(q.wonAt) };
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
export const exportText = (g: GameState): string => wrapText(serialize(g));
export const wrapText = (saved: string): string => PREFIX + btoa(saved);
export function importText(text: string): GameState | null {
  const t = text.replace(/\s+/g, '');
  if (!t.startsWith(PREFIX)) return null;
  try {
    return deserialize(atob(t.slice(PREFIX.length)));
  } catch {
    return null;
  }
}

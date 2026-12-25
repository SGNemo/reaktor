import { BASE, COMBOS, HOUSES, NODES } from '../data/balance';

export type ComboId = keyof typeof COMBOS;
export type NodeId = string;
export type Stats = { -readonly [K in keyof typeof BASE]: number };

/** Alles, was gespeichert wird. Neue Felder nur ergänzen, nie umdeuten (siehe save.ts). */
export interface GameState {
  run: number;
  /** Strom zum Ausgeben. */
  strom: number;
  /** Insgesamt verdient. Nur das zählt für das Licht der Stadt. */
  total: number;
  own: Record<NodeId, 1>;
  found: ComboId[];
  /** Ergebnisse der letzten Runs. */
  hist: number[];
  best: number;
  /** Schon vorgestellte Teilchenarten. */
  seen: Record<string, 1>;
  /** Angefangener Run: übrige Funken und bisheriger Strom. */
  current: { left: number; sum: number } | null;
  /** Run, in dem das Viertel komplett hell wurde. */
  wonAt: number;
}

export function newGame(): GameState {
  return { run: 1, strom: 0, total: 0, own: {}, found: [], hist: [], best: 0, seen: {}, current: null, wonAt: 0 };
}

export function stats(g: Pick<GameState, 'own'>): Stats {
  const st: Stats = { ...BASE };
  for (const [id, n] of Object.entries(NODES)) {
    if (!g.own[id]) continue;
    for (const [k, v] of Object.entries(n.set ?? {})) st[k as keyof Stats] = v;
    for (const [k, v] of Object.entries(n.add ?? {})) st[k as keyof Stats] += v;
    for (const [k, v] of Object.entries(n.mul ?? {})) st[k as keyof Stats] *= v;
  }
  return st;
}

/** Kombi-Knoten bleiben unsichtbar, bis die Kombi entdeckt ist. */
export function isVisible(g: GameState, id: NodeId): boolean {
  const n = NODES[id];
  return !!n && (!n.combo || g.found.includes(n.combo));
}
export function isOpen(g: GameState, id: NodeId): boolean {
  const n = NODES[id];
  return !!n && !g.own[id] && isVisible(g, id) && (!n.need || !!g.own[n.need]);
}
export function canBuy(g: GameState, id: NodeId): boolean {
  return isOpen(g, id) && g.strom >= NODES[id]!.cost;
}
export function buy(g: GameState, id: NodeId): boolean {
  if (!canBuy(g, id)) return false;
  g.strom -= NODES[id]!.cost;
  g.own[id] = 1;
  return true;
}

export function earn(g: GameState, strom: number): void {
  g.strom += strom;
  g.total += strom;
}
export function finishRun(g: GameState, sum: number): void {
  g.hist.push(sum);
  if (g.hist.length > 100) g.hist.shift();
  g.best = Math.max(g.best, sum);
  g.run++;
  g.current = null;
}

/** Fortschritt der Stadt: 3,5 = drei Häuser am Netz, das vierte halb. */
export function cityProgress(total: number): number {
  let from = 0;
  for (let i = 0; i < HOUSES.length; i++) {
    const to = HOUSES[i]!.at;
    if (total < to) return i + (total - from) / (to - from);
    from = to;
  }
  return HOUSES.length;
}

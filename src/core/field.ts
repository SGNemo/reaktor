import { RULES, type Stat } from '../data/balance';
import { COMBO_IDS, COMBOS, KIND_IDS, KINDS, QUARTERS, type Kind, type QuarterId, type Zone } from '../content';
import type { Stats } from './game';
import type { Rng } from './rng';

export type { Kind };

export interface Particle {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  alive: boolean;
  /** Getroffen, platzt gleich. */
  due: boolean;
  /** Eigener Zustand mancher Arten, zum Beispiel Ladung oder Stockwerke. Bleibt zwischen den Funken. */
  data?: Record<string, number>;
}

export interface Field {
  w: number;
  h: number;
  clusters: { x: number; y: number }[];
  ps: Particle[];
  nextId: number;
  quarter: QuarterId;
  /** Flächen der Feldregel, zum Beispiel Wasserbecken. */
  zones: Zone[];
  /** So viele Funken sind in diesem Run schon gefallen. */
  turn: number;
  /** So oft gab es in diesem Run schon einen Funken zurück. */
  back?: number;
  /** So viele Teilchen liegen gerade über voll. */
  over?: number;
  /** Ab diesem Funken darf der Jackpot kommen. Sonst käme er spät im Spiel immer gleich beim ersten. */
  lucky?: number;
  /** Den Jackpot gab es in diesem Run schon, 'neu' = gerade eben. */
  won?: 'neu' | 'alt';
}

/** Radius des nächsten Funkens. */
export const sparkRadius = (f: Field, st: Stats): number => RULES.sparkRadius * st.spark * (f.turn ? 1 : st.firstSpark);

export function fieldSize(aspect: number, area: number): { w: number; h: number } {
  const w = Math.sqrt(area * aspect);
  return { w, h: area / w };
}

export function makeField(st: Stats, w: number, h: number, rng: Rng, quarter: QuarterId = 'altstadt'): Field {
  const m = RULES.margin;
  const n = Math.round((w * h) / RULES.areaPerCluster) + Math.floor(rng() * 2);
  const clusters = Array.from({ length: n }, () => ({
    x: m + 50 + rng() * (w - 2 * m - 100),
    y: m + 50 + rng() * (h - 2 * m - 100),
  }));
  const f: Field = { w, h, clusters, ps: [], nextId: 0, quarter, turn: 0, zones: QUARTERS[quarter].field?.zones?.(st, w, h, rng) ?? [] };
  for (const k of RARE) for (let i = 0; i < st.goldkStart; i++) add(f, st, rng, k);
  fill(f, st, rng);
  f.lucky = Math.floor(rng() * st.sparks);
  return f;
}

/** Nach jedem Funken: räumt Geplatztes weg, lädt auf, was sich auflädt, und füllt auf. Gibt die neuen Teilchen zurück. */
export function refill(f: Field, st: Stats, rng: Rng): Particle[] {
  f.turn++;
  f.ps = f.ps.filter((p) => p.alive);
  for (const p of f.ps) KINDS[p.kind].onTurn?.(p, f, st);
  QUARTERS[f.quarter].field?.onTurn?.(f, st);
  if (st.overfill) f.over = Math.min(st.overMax, (f.over ?? 0) + st.overfill);
  const rare = RARE.flatMap((k) => {
    const chance = st[KINDS[k].chance!];
    return chance > 0 && rng() < chance && f.ps.filter((p) => p.kind === k).length < (KINDS[k].most ?? 1) ? add(f, st, rng, k) : [];
  });
  if (f.won === 'neu') {
    f.won = 'alt';
    for (const k of RARE) for (let i = 0; i < st.jackpotBall; i++) rare.push(...add(f, st, rng, k));
  }
  return [...rare, ...fill(f, st, rng)];
}
/** Freifahrt: Feld leer heißt, der Funke kommt zurück, höchstens st.freeRide-mal pro Run. Sagt, ob es so ist. */
export function sparkBack(f: Field, st: Stats, cleared: boolean): boolean {
  if (!cleared || (f.back ?? 0) >= st.freeRide) return false;
  f.back = (f.back ?? 0) + 1;
  return true;
}
/** Seltene Arten, die nur mit eigener Chance kommen. */
const RARE = KIND_IDS.filter((k) => KINDS[k].chance);
/** Legt ein Teilchen samt allem, was dazugehört. */
function add(f: Field, st: Stats, rng: Rng, kind: Kind): Particle[] {
  const fresh: Particle[] = [];
  const lay = (k: Kind): Particle => {
    const p = place(f, k, st, rng);
    f.ps.push(p);
    fresh.push(p);
    return p;
  };
  const p = lay(kind);
  KINDS[p.kind].onPlace?.(p, f, st, rng, lay);
  return fresh;
}
function fill(f: Field, st: Stats, rng: Rng): Particle[] {
  const fresh: Particle[] = [];
  const spare = Math.min(st.spare, f.ps.filter((p) => p.data?.spalt).length);
  while (f.ps.length < Math.round(st.hand) + spare + (f.over ?? 0)) fresh.push(...add(f, st, rng, pickKind(f, st, rng)));
  return fresh;
}

/** Alle Arten außer dem normalen Teilchen, und der Wert mit ihrem Anteil am Nachschub. */
export const SPECIAL = KIND_IDS.filter((k) => k !== 'n');
export const shareOf = (k: Kind) => `share_${k}` as Stat;

function pickKind(f: Field, st: Stats, rng: Rng): Kind {
  const must = QUARTERS[f.quarter].field?.kind?.(f, st);
  if (must) return must;
  const all = SPECIAL.map((k): [Kind, number] => [k, st[shareOf(k)]]).filter(([, share]) => share > 0);
  const squeeze = Math.min(1, RULES.maxSpecial / all.reduce((sum, [, share]) => sum + share, 1e-9));
  const shares = all.map(([k, share]): [Kind, number] => [k, share * squeeze]);
  // Von jeder freigeschalteten Sonderart liegt immer mindestens eins im Feld.
  for (const [k] of shares) if (!f.ps.some((p) => p.kind === k)) return k;
  let x = rng();
  for (const [k, share] of shares) {
    if (x < share) return f.ps.filter((p) => p.kind === k).length < (KINDS[k].most ?? Infinity) ? k : 'n';
    x -= share;
  }
  return 'n';
}

/** Womit die Heimart eines Viertels eine Kombi bildet. */
const matesOf = (kind: Kind): Kind[] => COMBO_IDS.flatMap((id): Kind[] => { const parts: readonly Kind[] = COMBOS[id].parts ?? []; return parts.includes(kind) ? parts.filter((k) => k !== kind) : []; });
function place(f: Field, kind: Kind, st: Stats, rng: Rng): Particle {
  const m = RULES.margin;
  const r = KINDS[kind].r;
  let x = 0;
  let y = 0;
  let ok = false;
  const { field, home, partner } = QUARTERS[f.quarter];
  const hint = field?.spot;
  const mates = kind === home && partner && rng() < partner ? f.ps.filter((q) => matesOf(kind).includes(q.kind)) : [];
  const mate = mates[Math.floor(rng() * mates.length)];
  for (let tries = 0; !ok; tries++) {
    // Feldregel zuerst: Sie darf Plätze vorschlagen, zum Beispiel auf dem Gleis.
    const a = rng() * Math.PI * 2;
    const d = RULES.comboDistance * (0.55 + 0.4 * rng());
    const spot = mate && tries < 12 ? { x: mate.x + Math.cos(a) * d, y: mate.y + Math.sin(a) * d } : tries < 30 ? hint?.(f, rng, st) : undefined;
    if (spot) ({ x, y } = spot);
    else if (tries < 60 && rng() < RULES.clusterShare) {
      const c = f.clusters[Math.floor(rng() * f.clusters.length)]!;
      const a = rng() * Math.PI * 2;
      const d = RULES.clusterNear + Math.pow(rng(), RULES.clusterPow) * RULES.clusterSpread;
      x = c.x + Math.cos(a) * d;
      y = c.y + Math.sin(a) * d;
    } else {
      x = m + rng() * (f.w - 2 * m);
      y = m + rng() * (f.h - 2 * m);
    }
    x = Math.min(f.w - m, Math.max(m, x));
    y = Math.min(f.h - m, Math.max(m, y));
    ok = tries > 400 || f.zones.every((z) => !z.solid || Math.hypot(z.x - x, z.y - y) >= z.solid + r) && f.ps.every((q) => Math.hypot(q.x - x, q.y - y) >= r + KINDS[q.kind].r + RULES.gap);
  }
  return { id: f.nextId++, kind, x, y, alive: true, due: false };
}

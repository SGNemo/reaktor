import { KINDS, RULES } from '../data/balance';
import type { Stats } from './game';
import type { Rng } from './rng';

export type Kind = keyof typeof KINDS;

export interface Particle {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  alive: boolean;
  /** Getroffen, platzt gleich. */
  due: boolean;
}

export interface Field {
  w: number;
  h: number;
  clusters: { x: number; y: number }[];
  ps: Particle[];
  nextId: number;
}

export function fieldSize(aspect: number, area: number): { w: number; h: number } {
  const w = Math.sqrt(area * aspect);
  return { w, h: area / w };
}

export function makeField(st: Stats, w: number, h: number, rng: Rng): Field {
  const m = RULES.margin;
  const n = Math.round((w * h) / RULES.areaPerCluster) + Math.floor(rng() * 2);
  const clusters = Array.from({ length: n }, () => ({
    x: m + 50 + rng() * (w - 2 * m - 100),
    y: m + 50 + rng() * (h - 2 * m - 100),
  }));
  const f: Field = { w, h, clusters, ps: [], nextId: 0 };
  refill(f, st, rng);
  return f;
}

/** Räumt Geplatztes weg und füllt auf. Gibt die neuen Teilchen zurück. */
export function refill(f: Field, st: Stats, rng: Rng): Particle[] {
  f.ps = f.ps.filter((p) => p.alive);
  const fresh: Particle[] = [];
  while (f.ps.length < st.hand) {
    const p = place(f, pickKind(f, st, rng), rng);
    f.ps.push(p);
    fresh.push(p);
  }
  return fresh;
}

function pickKind(f: Field, st: Stats, rng: Rng): Kind {
  const shares: [Kind, number][] = [['b', st.shareB], ['s', st.shareS], ['m', st.shareM]];
  // Von jeder freigeschalteten Sonderart liegt immer mindestens eins im Feld.
  for (const [k, share] of shares) if (share > 0 && !f.ps.some((p) => p.kind === k)) return k;
  let x = rng();
  for (const [k, share] of shares) {
    if (x < share) return k;
    x -= share;
  }
  return 'n';
}

function place(f: Field, kind: Kind, rng: Rng): Particle {
  const m = RULES.margin;
  const r = KINDS[kind].r;
  let x = 0;
  let y = 0;
  let ok = false;
  for (let tries = 0; !ok; tries++) {
    if (tries < 60 && rng() < RULES.clusterShare) {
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
    ok = tries > 400 || f.ps.every((q) => Math.hypot(q.x - x, q.y - y) >= r + KINDS[q.kind].r + RULES.gap);
  }
  return { id: f.nextId++, kind, x, y, alive: true, due: false };
}

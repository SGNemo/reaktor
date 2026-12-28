import type { BranchId, QuarterId, SkillDef, SkillId } from '../content';

export interface Spot { x: number; y: number; ring: number }
export interface Edge { from: SkillId | null; to: SkillId; d: string }
export interface Ring { quarter: QuarterId; rx: number; ry: number; outerX: number; outerY: number }
export interface TreeLayout { spots: Map<SkillId, Spot>; edges: Edge[]; rings: Ring[] }

/** Abstand zweier Skills, ohne die Streckung in die Breite. Bildschirme und Namen sind breiter als hoch. */
const STEP = 120;
export const WIDE = 1.45;
const FIRST = 150;
/** Zusätzlicher Platz zwischen zwei Ringen. */
const GAP = 46;
/** Abstand von der Mitte auf einer Platine mit schrägen Ecken statt auf einem Kreis. x ohne Streckung. */
export const norm = (x: number, y: number): number => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) / 1.6);
const round = (v: number) => Math.round(v / 4) * 4;

/**
 * Ordnet beliebig viele Skills selbst an: jeder Ast eine Richtung, jedes Viertel ein Ring weiter außen.
 * Neue Skills brauchen darum keinen Platz in den Daten.
 */
export function layoutTree(skills: Record<SkillId, SkillDef>, branches: readonly BranchId[], quarters: readonly QuarterId[]): TreeLayout {
  const spots = new Map<SkillId, Spot>();
  const edges: Edge[] = [];
  const rings: Ring[] = [];
  const turn = new Map<SkillId, number>();
  const sector = (Math.PI * 2) / branches.length;
  let start = FIRST;
  quarters.forEach((quarter, ring) => {
    let last = start;
    const ringLine = ring ? start - (STEP + GAP) / 2 - 6 : 58;
    for (const [b, branch] of branches.entries()) {
      let rest = inOrder(skills, branch, quarter, ring === 0);
      for (let r = start; rest.length; r += STEP) {
        const row = rest.slice(0, Math.max(1, Math.floor((sector * r) / STEP)));
        rest = rest.slice(row.length);
        // Kinder liegen möglichst hinter ihren Eltern, damit sich Leitungen nicht kreuzen.
        const lean = (id: SkillId) => { const p = parents(skills, id).map((n) => turn.get(n)).filter((v) => v !== undefined); return p.length ? p.reduce((s, v) => s + v, 0) / p.length : 0; };
        const sorted = row.map((id, i) => ({ id, i, lean: lean(id) })).sort((p, q) => p.lean - q.lean || p.i - q.i);
        sorted.forEach(({ id }, i) => {
          const off = ((i - (row.length - 1) / 2) * sector) / row.length;
          const a = -Math.PI / 2 + b * sector + off;
          turn.set(id, off);
          const far = r / norm(Math.cos(a), Math.sin(a));
          spots.set(id, { x: round(Math.cos(a) * far * WIDE), y: round(Math.sin(a) * far), ring });
        });
        last = Math.max(last, r);
      }
    }
    const outer = last + (STEP + GAP) / 2;
    rings.push({ quarter, rx: ringLine * WIDE, ry: ringLine, outerX: outer * WIDE, outerY: outer });
    start = last + STEP + GAP;
  });
  for (const [id, to] of spots) {
    const own = parents(skills, id);
    if (own.length) for (const from of own) edges.push({ from, to: id, d: trace(spots.get(from)!, to) });
    else {
      const k = rings[to.ring]!.ry / norm(to.x / WIDE, to.y);
      // Läge ein anderer Skill auf dem Weg, sähe es aus wie dessen Leitung. Dann lieber keine.
      if ([...spots].some(([other, q]) => other !== id && between({ x: to.x * k, y: to.y * k }, to, q))) continue;
      edges.push({ from: null, to: id, d: trace({ x: to.x * k, y: to.y * k }, to) });
    }
  }
  return { spots, edges, rings };
}

/** Voraussetzungen im selben Ast. Nur sie bekommen eine feste Leitung, der Rest steht in der Karte. */
function parents(skills: Record<SkillId, SkillDef>, id: SkillId): SkillId[] {
  const s = skills[id]!;
  return Object.keys({ ...s.need, ...s.needAny }).filter((n) => skills[n]?.branch === s.branch);
}
/** Skills eines Astes in einem Ring: erst die ohne Voraussetzung im Ring, dann ihre Kinder, sonst wie in der Datei. */
function inOrder(skills: Record<SkillId, SkillDef>, branch: BranchId, quarter: QuarterId, first: boolean): SkillId[] {
  const ids = Object.keys(skills).filter((id) => skills[id]!.branch === branch && (skills[id]!.quarter ? skills[id]!.quarter === quarter : first));
  const depth = (id: SkillId, seen: SkillId[] = []): number =>
    1 + Math.max(-1, ...parents(skills, id).filter((n) => ids.includes(n) && !seen.includes(n)).map((n) => depth(n, [...seen, id])));
  return ids.map((id, i) => ({ id, i, d: depth(id) })).sort((a, b) => a.d - b.d || a.i - b.i).map((q) => q.id);
}
/** Liegt q nah an der Strecke von a nach b? */
function between(a: { x: number; y: number }, b: { x: number; y: number }, q: { x: number; y: number }): boolean {
  const len = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const k = Math.min(1, Math.max(0, ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / len));
  return Math.hypot(a.x + (b.x - a.x) * k - q.x, a.y + (b.y - a.y) * k - q.y) < 46;
}
/** Leiterbahn mit 45-Grad-Knicken. */
function trace(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const slant = Math.min(Math.abs(dx), Math.abs(dy));
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const lead = (Math.max(Math.abs(dx), Math.abs(dy)) - slant) / 2;
  const flat = Math.abs(dx) > Math.abs(dy);
  const p = [a.x + (flat ? sx * lead : 0), a.y + (flat ? 0 : sy * lead)] as const;
  const n = (v: number) => Math.round(v);
  return `M${n(a.x)} ${n(a.y)}L${n(p[0])} ${n(p[1])}l${n(sx * slant)} ${n(sy * slant)}L${n(b.x)} ${n(b.y)}`;
}

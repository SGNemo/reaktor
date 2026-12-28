import type { City } from './city';
import { PIXEL } from './style';

export type Path = [number, number][];
/** Eine Verbindung vom Auslöser zum Teilchen, in Bildschirmpixeln. group = gemeinsamer Auslöser. */
export interface Link { x1: number; y1: number; x2: number; y2: number; group: number; /** Fester Weg dazwischen, zum Beispiel am Gleis entlang. */ way?: Path }
interface Segment { x1: number; y1: number; x2: number; y2: number; group: number }

const snap = (v: number) => Math.round(v / PIXEL) * PIXEL;
/** So nah gelten zwei parallele Leitungen als aufeinander. */
const NEAR = 9;

function segments(p: Path, group: number): Segment[] {
  const out: Segment[] = [];
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1]!, p[i]!];
    if (a[0] === b[0] && a[1] === b[1]) continue;
    out.push({ x1: Math.min(a[0], b[0]), y1: Math.min(a[1], b[1]), x2: Math.max(a[0], b[0]), y2: Math.max(a[1], b[1]), group });
  }
  return out;
}
const flat = (s: Segment) => s.y1 === s.y2;

/** Wie sehr stören sich zwei Stücke? Aufeinander liegen ist schlimm, kreuzen etwas. */
export function conflict(a: Segment, b: Segment): { overlap: number; cross: number } {
  const [ha, hb] = [flat(a), flat(b)];
  if (ha !== hb) {
    const [h, v] = ha ? [a, b] : [b, a];
    return { overlap: 0, cross: v.x1 > h.x1 + 2 && v.x1 < h.x2 - 2 && h.y1 > v.y1 + 2 && h.y1 < v.y2 - 2 ? 1 : 0 };
  }
  const gap = ha ? Math.abs(a.y1 - b.y1) : Math.abs(a.x1 - b.x1);
  if (gap >= NEAR) return { overlap: 0, cross: 0 };
  return { overlap: Math.max(0, ha ? Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) : Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)), cross: 0 };
}

/**
 * Verlegt alle Leitungen einer Kette wie auf einer Platine: rechte Winkel, möglichst ohne Kreuzung,
 * nie auf einer fremden Leitung und nicht durch fremde Teilchen. Liegt eine Straße günstig, nimmt sie die Straße.
 * Jede Leitung hängt nur von den früheren ab, darum sehen Vorschau und Kette gleich aus.
 */
export function layWires(city: Pick<City, 'runs'>, links: Link[], dots: { x: number; y: number }[]): Path[] {
  const laid: Segment[] = [];
  return links.map((l) => {
    const [x1, y1, x2, y2] = [snap(l.x1), snap(l.y1), snap(l.x2), snap(l.y2)];
    if (l.way) {
      const path = [[x1, y1], ...l.way.map(([x, y]) => [snap(x), snap(y)]), [x2, y2]].filter((p, i, all) => !i || p[0] !== all[i - 1]![0] || p[1] !== all[i - 1]![1]) as Path;
      laid.push(...segments(path, l.group).filter((s) => s.x1 === s.x2 || s.y1 === s.y2));
      return path;
    }
    // Straßen quer zum Weg, die den größten Teil der Strecke wirklich da sind. Je mehr davon, desto lieber.
    const between = (vertical: boolean, p: number, q: number, a: number, b: number) => {
      const [lo, hi] = [Math.min(p, q) + 6, Math.max(p, q) - 6];
      const [from, to] = [Math.min(a, b), Math.max(a, b)];
      return city.runs.filter((s) => s.vertical === vertical && s.at * PIXEL > lo && s.at * PIXEL < hi)
        .map((s) => ({ at: s.at * PIXEL, part: Math.min(1, Math.max(0, Math.min(to, s.to * PIXEL) - Math.max(from, s.from * PIXEL)) / Math.max(1, to - from)) }))
        .filter((s) => s.part > 0.6).sort((s, t) => t.part - s.part).slice(0, 4);
    };
    const options: { path: Path; bonus: number }[] = [
      { path: [[x1, y1], [x2, y1], [x2, y2]], bonus: 6 },
      { path: [[x1, y1], [x1, y2], [x2, y2]], bonus: 6 },
    ];
    if (Math.abs(x2 - x1) > 16) {
      for (const k of [0.3, 0.5, 0.7]) { const x = snap(x1 + (x2 - x1) * k); options.push({ path: [[x1, y1], [x, y1], [x, y2], [x2, y2]], bonus: 0 }); }
      for (const { at: x, part } of between(true, x1, x2, y1, y2)) options.push({ path: [[x1, y1], [x, y1], [x, y2], [x2, y2]], bonus: 9 * part });
    }
    if (Math.abs(y2 - y1) > 16) {
      for (const k of [0.3, 0.5, 0.7]) { const y = snap(y1 + (y2 - y1) * k); options.push({ path: [[x1, y1], [x1, y], [x2, y], [x2, y2]], bonus: 0 }); }
      for (const { at: y, part } of between(false, y1, y2, x1, x2)) options.push({ path: [[x1, y1], [x1, y], [x2, y], [x2, y2]], bonus: 9 * part });
    }
    const others = dots.filter((d) => Math.hypot(d.x - x1, d.y - y1) > 12 && Math.hypot(d.x - x2, d.y - y2) > 12);
    let best = options[0]!.path;
    let least = Infinity;
    for (const { path, bonus } of options) {
      let cost = -bonus;
      for (const s of segments(path, l.group)) {
        for (const o of laid) {
          const c = conflict(s, o);
          // Leitungen vom selben Auslöser dürfen ein Stück gemeinsam laufen.
          cost += o.group === l.group ? c.cross * 20 : c.cross * 45 + (c.overlap > 0 ? 40 + c.overlap * 2 : 0);
        }
        for (const d of others) {
          const dx = Math.max(s.x1 - d.x, 0, d.x - s.x2);
          const dy = Math.max(s.y1 - d.y, 0, d.y - s.y2);
          if (Math.hypot(dx, dy) < 15) cost += 60;
        }
        if (cost >= least) break;
      }
      if (cost < least) { least = cost; best = path; }
    }
    laid.push(...segments(best, l.group));
    return best;
  });
}

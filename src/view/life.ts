import type { Painter } from './painter';
import { PIXEL } from './style';

/** Bausteine für das Eigenleben der Viertel. Orte in Stadtpixeln, now ist im ruhigen Modus 0: Dann steht alles still da. */

/** Rauchfahne, die aufsteigt und mit dem Wind nach rechts zieht. glow färbt den Anfang wie Glut. */
export function smoke(p: Painter, x: number, y: number, now: number, seed: number, color: string, size = 1, glow = ''): void {
  for (let i = 0; i < 9; i++) {
    const k = (now * 0.13 + i / 9 + seed * 0.37) % 1;
    const drift = k * 26 + Math.sin(seed * 5 + k * 5) * 5;
    p.cars.dot((x + drift * size) * PIXEL, (y - k * 22 * size) * PIXEL, (3 + k * 6) * size, glow && k < 0.18 ? glow : color, 0.42 * Math.sin(Math.min(1, k * 5) * Math.PI / 2) * (1 - k));
  }
}

/** Wagen hintereinander auf einer geraden Linie, vorn ein Scheinwerfer, der die Stadt vor sich beleuchtet. */
export function train(p: Painter, o: { at: number; line: number; vertical: boolean; dir: 1 | -1; wagons: number; size: [number, number]; body: string; roof: string; lamp: number; shine: (x: number, y: number) => number }): void {
  const [long, wide] = o.size;
  // Wo die Stadt dunkel ist, fährt nichts: Jeder Wagen taucht am Rand des Lichts auf und wieder unter.
  const seen = (along: number) => { const s = o.at + along * o.dir; return Math.min(1, o.vertical ? o.shine(o.line + wide / 2, s) * 1.6 : o.shine(s, o.line + wide / 2) * 1.6); };
  const put = (along: number, off: number, l: number, w: number, c: string, a = 1) => {
    const s = Math.round(o.dir > 0 ? o.at + along : o.at - along - l);
    const t = Math.round(o.line + off);
    if (o.vertical) p.cars.rect(t * PIXEL, s * PIXEL, w * PIXEL, l * PIXEL, c, a);
    else p.cars.rect(s * PIXEL, t * PIXEL, l * PIXEL, w * PIXEL, c, a);
  };
  const lit = (along: number, r: number) => {
    const s = (o.at + along * o.dir) * PIXEL;
    const t = (o.line + wide / 2) * PIXEL;
    p.light(o.vertical ? t : s, o.vertical ? s : t, r);
  };
  for (let k = 0; k < o.wagons; k++) {
    const from = -k * (long + 1) - long;
    const a = seen(from + long / 2);
    if (a <= 0.05) continue;
    put(from, 0, long, wide, o.body, a);
    put(from + 1, 1, long - 2, wide - 2, o.roof, a);
    for (let j = 2; j < long - 1; j += 3) { put(from + j, 0, 1, 1, '#fff3b0', a); put(from + j, wide - 1, 1, 1, '#fff3b0', a); }
    lit(from + long / 2, o.lamp * 0.8 * a);
  }
  const a = seen(0);
  if (a <= 0.05) return;
  put(-1, 0, 1, 1, '#ffffff', a); put(-1, wide - 1, 1, 1, '#ffffff', a);
  lit(9, o.lamp * a); lit(22, o.lamp * 0.75 * a);
}

/** Läuft von -pad bis len + pad und dann wieder von vorn. */
export const loop = (v: number, len: number, pad: number) => { const n = len + 2 * pad; return (((v % n) + n) % n) - pad; };

/** Speichen um eine Nabe: Mühlrad, Windmühle. n Arme, Länge r in Stadtpixeln, wide = Breite am Ende. */
export function spokes(p: Painter, x: number, y: number, r: number, n: number, turn: number, color: string, wide = 1): void {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let d = 1; d <= r; d++) for (let q = 0; q < (d > r * 0.35 ? wide : 1); q++) p.cars.rect(Math.round(x + c * d - s * q) * PIXEL, Math.round(y + s * d + c * q) * PIXEL, PIXEL, PIXEL, color, q ? 0.7 : 1);
  }
}

/** Fährt eine Punktreihe hin und zurück ab. t = 1 ist einmal hin. Sagt auch, wohin es gerade geht. */
export function along(way: readonly { x: number; y: number }[], t: number): { x: number; y: number; dx: number; dy: number } {
  const u = Math.abs((((t % 2) + 2) % 2) - 1) * (way.length - 1);
  const i = Math.min(way.length - 2, Math.floor(u));
  const [a, b] = [way[i]!, way[i + 1]!];
  return { x: a.x + (b.x - a.x) * (u - i), y: a.y + (b.y - a.y) * (u - i), dx: b.x - a.x, dy: b.y - a.y };
}

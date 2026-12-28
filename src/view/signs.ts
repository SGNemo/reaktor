import type { Painter } from './painter';

/** Ein Zeichen aus Strichen, Größe 1 = Radius. Kombis zeichnen es als Licht in die Stadt. */
export type Sign = readonly (readonly (readonly [number, number])[])[];

const TAU = Math.PI * 2;
const curve = (n: number, f: (t: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
const circle = (r: number, x = 0, y = 0, n = 28) => curve(n, (t) => { const [u, v] = polar(r, t * TAU - TAU / 4); return [x + u, y + v]; });
const around = <T>(n: number, f: (a: number, i: number) => T) => Array.from({ length: n }, (_, i) => f((i / n) * TAU - TAU / 4, i));

/** Strudel mit so vielen Armen. */
export const swirl = (arms: number, turns: number, from = 1, to = 0.12): Sign => around(arms, (a) => curve(26, (t) => polar(from + (to - from) * t, a + t * turns * TAU)));
/** Strahlen aus der Mitte, abwechselnd lang und kurz. */
export const burst = (n: number, short = 0.6, inner = 0.22): Sign => around(n, (a, i) => [polar(inner, a), polar(i % 2 ? short : 1, a)]);
/** Karussell: Ring, Speichen, Gondeln. */
export const carousel: Sign = [circle(0.8), ...around(6, (a) => { const [x, y] = polar(0.8, a); return [[0, 0], [x, y]] as [number, number][]; }), ...around(6, (a) => { const [x, y] = polar(0.98, a); return circle(0.13, x, y, 8); })];
/** Drei Wellen. */
export const waves: Sign = [-0.55, 0, 0.55].map((y) => curve(30, (t) => [t * 2.6 - 1.3, y + 0.2 * Math.sin(t * TAU * 2)]));
/** Ringe ineinander. */
export const rings = (...r: number[]): Sign => r.map((q) => circle(q));
/** Windrose: vier lange Zacken, vier kurze. */
export const compass: Sign = [curve(16, (t) => polar((t * 16) % 2 ? 0.26 : (t * 16) % 4 ? 0.55 : 1, t * TAU - TAU / 4)), circle(0.72)];
/** Schienen mit Schwellen. */
export const rails: Sign = [[[-1.4, -0.34], [1.4, -0.34]], [[-1.4, 0.34], [1.4, 0.34]], ...Array.from({ length: 6 }, (_, i): [number, number][] => [[-1.2 + i * 0.48, -0.58], [-1.2 + i * 0.48, 0.58]])];
/** Ausgeschnittener Stern. */
export const star = (n: number, inner: number): Sign => [curve(n * 2, (t) => polar(Math.round(t * n * 2) % 2 ? inner : 1, t * TAU - TAU / 4))];
/** Blitz. */
export const bolt: Sign = [[[0.28, -1], [-0.5, 0.12], [-0.02, 0.12], [-0.28, 1], [0.5, -0.16], [0.02, -0.16], [0.28, -1]]];
/** Konfetti: verstreute kurze Striche. */
export const confetti: Sign = Array.from({ length: 22 }, (_, i) => { const [x, y] = polar(Math.sqrt((i + 0.5) / 22) * 1.1, i * 2.4); const [u, v] = polar(0.09, i * 1.7); return [[x - u, y - v], [x + u, y + v]]; });
/** Vorhang: zwei geraffte Bahnen. */
export const curtain: Sign = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => curve(18, (t): [number, number] => [s * (0.15 + i * 0.36 + (0.95 - i * 0.2) * t * t), t * 1.7 - 0.85])));
/** Umlaufbahnen um einen Kern. */
export const orbits: Sign = [circle(0.16, 0, 0, 10), ...[0, 1, 2].map((i) => curve(30, (t) => { const [c, s] = [Math.cos((i * TAU) / 6), Math.sin((i * TAU) / 6)]; const [x, y] = [Math.cos(t * TAU), 0.34 * Math.sin(t * TAU)]; return [x * c - y * s, x * s + y * c]; }))];
/** Einschlag von oben: Blitz auf Ringen. */
export const impact: Sign = [[[0.1, -1.2], [-0.2, -0.5], [0.12, -0.45], [0, 0.25]], curve(24, (t) => [0.55 * Math.cos(t * TAU), 0.3 + 0.18 * Math.sin(t * TAU)]), curve(30, (t) => [Math.cos(t * TAU), 0.3 + 0.36 * Math.sin(t * TAU)])];
/** Alles aus einem Punkt: Ringe und Strahlen. */
export const bigbang: Sign = [...rings(0.3, 0.7), ...around(12, (a): [number, number][] => [polar(0.86, a), polar(1.3, a)])];
/** Warnzeichen aus drei Keilen. */
export const trefoil: Sign = [circle(0.16, 0, 0, 10), ...around(3, (a) => [polar(0.32, a - 0.5), ...curve(8, (t) => polar(1, a - 0.5 + t)), polar(0.32, a + 0.5), polar(0.32, a - 0.5)])];
/** Sonne: Scheibe mit Strahlen. */
export const sun: Sign = [circle(0.5), ...around(8, (a): [number, number][] => [polar(0.74, a), polar(1.15, a)])];
/** Liegende Acht. */
export const endless: Sign = [curve(48, (t) => { const a = t * TAU; const d = 1 + Math.sin(a) ** 2; return [(1.25 * Math.cos(a)) / d, (1.25 * Math.sin(a) * Math.cos(a)) / d]; })];

/** Länge jedes Strichs, damit das Licht überall gleich schnell läuft und die Punkte gleich dicht sitzen. */
const spread = new WeakMap<Sign, readonly { x: number; y: number; at: number }[]>();
function dotsOf(sign: Sign): readonly { x: number; y: number; at: number }[] {
  let dots = spread.get(sign);
  if (dots) return dots;
  const list: { x: number; y: number; at: number }[] = [];
  for (const line of sign) {
    let total = 0;
    for (let i = 1; i < line.length; i++) total += Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]);
    let done = 0;
    let next = 0;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; next <= done + len + 1e-9 && len; next += 0.085) { const q = (next - done) / len; list.push({ x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * q, at: next / total }); }
      done += len;
    }
  }
  dots = list;
  spread.set(sign, dots);
  return dots;
}
/** So lange zeichnet sich ein Zeichen, so lange glüht es danach. */
export const DRAW = 0.38;
export const GLOW = 0.75;
/** Das Zeichen brennt sich als Licht in die Straßen: Der Strich läuft los, leuchtet weiß auf und glüht in der Farbe der Kombi nach. */
export function drawSign(p: Painter, sign: Sign, o: { x: number; y: number; r: number; t: number; color: string; calm: boolean }): void {
  const wide = Math.max(11, o.r * 0.072);
  dotsOf(sign).forEach((q, i) => {
    const age = o.t - q.at * DRAW;
    if (age <= 0 || age > GLOW) return;
    const a = 1 - age / GLOW;
    const [x, y] = [o.x + q.x * o.r, o.y + q.y * o.r];
    if (i % 2 === 0) p.light(x, y, wide * (1.5 + a), o.color, a);
    const hot = !o.calm && age < 0.09;
    p.fxGlow.dot(x, y, hot ? 12 : 4 + 4 * a, hot ? '#ffffff' : o.color, a * (o.calm ? 0.5 : 0.9));
  });
}

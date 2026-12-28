import type { QuarterId } from '../content';
import { QUARTER_LOOKS } from '../content/looks';
import { makeRng } from '../core/rng';
import { mix } from './parts';
import { norm, WIDE, type TreeLayout } from './treeLayout';

/** Die Platine unter dem Skilltree: Jedes Viertel ist eine eigene Fläche in seiner Farbe, dazwischen Leiterbahnen, Lötpunkte und Kleinteile. Nur Bild. */

/** Ein Pixel der Platine ist so viele Punkte im Baum groß. */
const PX = 3;
const NIGHT = '#0b0818';

/** Aufdruck, 3 x 5 Pixel je Zeichen. */
const FONT: Record<string, readonly string[]> = {
  C: ['###', '#..', '#..', '#..', '###'], R: ['##.', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'], D: ['##.', '#.#', '#.#', '#.#', '##.'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
};

export interface Zone { quarter: QuarterId; /** Offen = in der Farbe des Viertels, sonst nur vorgezeichnet. */ open: boolean; /** Anteil der Häuser, die leuchten: So viele Lämpchen sind an. */ lit: number }

/** Malt die ganze Platine. at = linke obere Ecke im Baum. */
export function drawBoard(layout: TreeLayout, zones: readonly Zone[]): { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number } {
  const last = layout.rings.at(-1)!;
  const w = Math.ceil((last.outerX * 2 + 60) / PX);
  const h = Math.ceil((last.outerY * 2 + 60) / PX);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { alpha: true })!;
  const box = (x: number, y: number, bw: number, bh: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), bw, bh); };
  const cx = w / 2;
  const cy = h / 2;
  /** Achteckige Fläche bis zum Abstand r, Zeile für Zeile. */
  const area = (r: number, c: string) => {
    g.fillStyle = c;
    for (let y = -Math.floor(r); y <= r; y++) {
      const x = Math.floor(span(r, Math.abs(y)) * WIDE);
      g.fillRect(Math.round(cx) - x, Math.round(cy) + y, x * 2, 1);
    }
  };
  const nodes = [...layout.spots.values()];
  const tones = zones.map(({ quarter, open }) => {
    const { accent, night } = QUARTER_LOOKS[quarter].style;
    const base = open ? mix(night, accent, 0.11) : '#0d0a18';
    return { base, accent, edge: open ? mix(base, accent, 0.5) : '#231b38', copper: open ? mix(base, accent, 0.17) : '#151024', print: open ? mix(base, accent, 0.42) : '#1f1833', metal: open ? mix('#8d7f9a', accent, 0.25) : '#2a2140' };
  });

  // Von außen nach innen, jede Fläche liegt auf der nächstgrößeren.
  for (let i = zones.length - 1; i >= 0; i--) {
    const outer = (layout.rings[i + 1]?.ry ?? last.outerY) / PX;
    const tone = tones[i]!;
    area(outer + 1, zones[i]!.open ? '#05030c' : '#0b0818');
    area(outer - 1, tone.edge);
    area(outer - 2, tone.base);
  }
  zones.forEach(({ quarter, open, lit }, i) => {
    const tone = tones[i]!;
    const inner = (i ? layout.rings[i]!.ry : 0) / PX;
    const outer = (layout.rings[i + 1]?.ry ?? last.outerY) / PX;
    const rng = makeRng(QUARTER_LOOKS[quarter].city.seed + 7);
    const within = (x: number, y: number, m: number) => { const n = norm(x / WIDE, y); return n > inner + m && n < outer - m; };
    const free = (x: number, y: number, m: number) => nodes.every((q) => Math.abs(q.x / PX - x) > 15 + m || y - q.y / PX > 26 + m || q.y / PX - y > 15 + m);
    const spot = (m: number, clear: number): [number, number] | null => {
      for (let k = 0; k < 12; k++) {
        const x = Math.round((rng() * 2 - 1) * outer * WIDE);
        const y = Math.round((rng() * 2 - 1) * outer);
        if (within(x, y, m) && (clear < 0 || free(x, y, clear)) && !(Math.abs(x) < 46 && norm(x / WIDE, y) - inner < 16)) return [x, y];
      }
      return null;
    };
    const size = (outer * outer - inner * inner) * WIDE;
    // Raster aus Bohrungen, wie auf einer Lochplatine.
    g.fillStyle = tone.copper;
    for (let y = -Math.floor(outer / 9) * 9; y < outer; y += 9) for (let x = -Math.floor((outer * WIDE) / 9) * 9; x < outer * WIDE; x += 9) if (within(x, y, 4)) g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    // Bündel dünner Leiterbahnen, laufen gerade und knicken einmal ab. Beide Enden sitzen auf einem Lötpunkt.
    for (let n = size / 1500; n > 0; n--) {
      const at = spot(6, -1);
      if (!at) continue;
      const lanes = 2 + Math.floor(rng() * 4);
      const flat = rng() < 0.5;
      const long = 14 + Math.floor(rng() * 34);
      const slant = 6 + Math.floor(rng() * 14);
      const rest = 8 + Math.floor(rng() * 24);
      const s = rng() < 0.5 ? 1 : -1;
      for (let l = 0; l < lanes; l++) {
        let x = at[0] + (flat ? 0 : l * 3);
        let y = at[1] + (flat ? l * 3 : 0);
        const dots: [number, number][] = [];
        const walk = (steps: number, dx: number, dy: number) => { for (let k = 0; k < steps; k++) { x += dx; y += dy; dots.push([x, y]); } };
        const bend = -s * l;
        walk(long + bend, flat ? 1 : 0, flat ? 0 : 1);
        walk(slant, flat ? 1 : s, flat ? s : 1);
        walk(rest - bend, flat ? 1 : 0, flat ? 0 : 1);
        if (!dots.every(([a, b]) => within(a, b, 3))) continue;
        for (const [a, b] of dots) box(cx + a, cy + b, 1, 1, tone.copper);
        for (const [a, b] of [dots[0]!, dots.at(-1)!]) { box(cx + a - 1, cy + b - 1, 3, 3, tone.print); box(cx + a, cy + b, 1, 1, NIGHT); }
      }
    }
    // Kleinteile auf den freien Stellen. Je heller das Viertel, desto mehr Lämpchen sind an.
    let part = 1;
    for (let n = size / 620; n > 0; n--) {
      const at = spot(9, 4);
      if (!at) continue;
      const x = cx + at[0];
      const y = cy + at[1];
      const what = rng();
      const dark = mix(tone.base, '#05030c', 0.6);
      if (what < 0.3) { // Widerstand
        const flat = rng() < 0.6;
        if (flat) { box(x - 5, y - 2, 11, 5, tone.metal); box(x - 3, y - 2, 7, 5, dark); box(x - 1, y - 1, 1, 3, tone.print); box(x + 1, y - 1, 1, 3, tone.print); } else { box(x - 2, y - 5, 5, 11, tone.metal); box(x - 2, y - 3, 5, 7, dark); box(x - 1, y - 1, 3, 1, tone.print); }
      } else if (what < 0.48) { // Kondensator von oben
        box(x - 4, y - 2, 9, 5, tone.metal); box(x - 2, y - 4, 5, 9, tone.metal); box(x - 3, y - 3, 7, 7, tone.metal); box(x - 2, y - 2, 5, 5, dark); box(x - 2, y - 2, 2, 1, tone.print);
      } else if (what < 0.62) { // Kleiner Baustein
        for (let k = -6; k <= 6; k += 3) { box(x + k, y - 6, 1, 13, tone.metal); }
        box(x - 8, y - 4, 17, 9, dark); box(x - 8, y - 4, 17, 1, tone.edge); box(x - 6, y - 1, 1, 2, tone.print);
      } else if (what < 0.86) { // Lämpchen
        const on = open && rng() < lit;
        if (on) { g.globalAlpha = 0.16; box(x - 5, y - 5, 11, 11, tone.accent); g.globalAlpha = 0.28; box(x - 3, y - 3, 7, 7, tone.accent); g.globalAlpha = 1; }
        box(x - 2, y - 2, 5, 5, tone.metal); box(x - 1, y - 1, 3, 3, on ? tone.accent : dark); if (on) box(x - 1, y - 1, 2, 1, '#ffffff');
        continue;
      } else { // Bohrung mit Ring
        box(x - 3, y - 2, 7, 5, tone.metal); box(x - 2, y - 3, 5, 7, tone.metal); box(x - 1, y - 1, 3, 3, NIGHT);
        continue;
      }
      if (rng() < 0.5) {
        const text = 'CRLD'[Math.floor(rng() * 4)]! + part++;
        [...text].forEach((ch, k) => FONT[ch]?.forEach((row, j) => [...row].forEach((c, m) => { if (c === '#') box(x + 10 + k * 4 + m, y - 2 + j, 1, 1, tone.print); })));
      }
    }
    // Kontakte am Rand, dort steckt die nächste Platine an.
    if (open) {
      const r = outer - 2;
      for (let x = -r * WIDE * 0.55; x < r * WIDE * 0.55; x += 7) if (Math.abs(x) > 60) { box(cx + x, cy - r, 4, 4, mix(tone.edge, '#ffb255', 0.35)); box(cx + x, cy + r - 4, 4, 4, mix(tone.edge, '#ffb255', 0.35)); }
    }
  });
  return { canvas, x: -(w * PX) / 2, y: -(h * PX) / 2, w: w * PX, h: h * PX };
}
/** Halbe Breite des Achtecks mit Abstand r in der Höhe y, ohne Streckung. */
function span(r: number, y: number): number {
  let lo = 0;
  let hi = r;
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (norm(m, y) <= r) lo = m; else hi = m; }
  return lo;
}

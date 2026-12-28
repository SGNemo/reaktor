import type { QuarterId } from '../content';
import { QUARTER_LOOKS } from '../content/looks';
import { makeRng } from '../core/rng';
import { mix } from './parts';
import { norm, WIDE, type TreeLayout } from './treeLayout';

/** Die Platine unter dem Skilltree: Jedes Viertel ist eine eigene Fläche in seiner Farbe, dazwischen wenige dunkle Leiterbahnen. Nichts darauf darf aussehen wie ein Skill. Nur Bild. */

/** Ein Pixel der Platine ist so viele Punkte im Baum groß. */
const PX = 3;

export interface Zone { quarter: QuarterId; /** Offen = in der Farbe des Viertels, sonst nur vorgezeichnet. */ open: boolean; }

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
  const tones = zones.map(({ quarter, open }) => {
    const { accent, night } = QUARTER_LOOKS[quarter].style;
    const base = open ? mix(night, accent, 0.11) : '#0d0a18';
    return { base, accent, edge: open ? mix(base, accent, 0.5) : '#231b38', copper: open ? mix(base, accent, 0.09) : '#151024' };
  });

  // Von außen nach innen, jede Fläche liegt auf der nächstgrößeren.
  for (let i = zones.length - 1; i >= 0; i--) {
    const outer = (layout.rings[i + 1]?.ry ?? last.outerY) / PX;
    const tone = tones[i]!;
    area(outer + 1, zones[i]!.open ? '#05030c' : '#0b0818');
    area(outer - 1, tone.edge);
    area(outer - 2, tone.base);
  }
  zones.forEach(({ quarter, open }, i) => {
    const tone = tones[i]!;
    const inner = (i ? layout.rings[i]!.ry : 0) / PX;
    const outer = (layout.rings[i + 1]?.ry ?? last.outerY) / PX;
    const rng = makeRng(QUARTER_LOOKS[quarter].city.seed + 7);
    const within = (x: number, y: number, m: number) => { const n = norm(x / WIDE, y); return n > inner + m && n < outer - m; };
    const spot = (m: number): [number, number] | null => {
      for (let k = 0; k < 12; k++) {
        const x = Math.round((rng() * 2 - 1) * outer * WIDE);
        const y = Math.round((rng() * 2 - 1) * outer);
        if (within(x, y, m) && !(Math.abs(x) < 46 && norm(x / WIDE, y) - inner < 16)) return [x, y];
      }
      return null;
    };
    const size = (outer * outer - inner * inner) * WIDE;
    // Raster aus Bohrungen, wie auf einer Lochplatine.
    g.fillStyle = tone.copper;
    for (let y = -Math.floor(outer / 9) * 9; y < outer; y += 9) for (let x = -Math.floor((outer * WIDE) / 9) * 9; x < outer * WIDE; x += 9) if (within(x, y, 4)) g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    // Bündel dünner Leiterbahnen, laufen gerade und knicken einmal ab. Beide Enden sitzen auf einem Lötpunkt.
    for (let n = size / 3200; n > 0; n--) {
      const at = spot(6);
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
        for (const [a, b] of [dots[0]!, dots.at(-1)!]) { box(cx + a - 1, cy + b - 1, 3, 3, tone.copper); }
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

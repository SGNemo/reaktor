import { FONT } from './style';

/** Feinheit: ein Schriftpixel ist eine Wohnung aus 4 x 4 Bildpunkten, CSS zeigt sie doppelt so groß. */
const CELL = 4;
const PAD = 4;
/** Schriftpixel pro Geviert in Jersey 15 und Höhe der Großbuchstaben. */
const EM = 27, CAP = 15;
/** Dauer, bis alle Fenster an sind, in Sekunden. */
const TIME = 1.5;

const NIGHT = { dark: '#1b2450', pane: '#2b3875', face: '#7b93f5', light: '#e3eaff', base: '#31407e' };
const WATT = { dark: '#3d2115', pane: '#5b3420', face: '#ffb255', light: '#fff1d6', base: '#a34a12' };

/** Liest aus der Schrift, welche Schriftpixel ein Buchstabe hat. */
function cellsOf(letter: string): boolean[][] {
  const c = document.createElement('canvas');
  const big = 8;
  c.width = EM * big;
  c.height = CAP * big;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = `${EM * big}px '${FONT}'`;
  const wide = Math.max(1, Math.round(g.measureText(letter).width / big));
  g.fillText(letter, 0, CAP * big);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  return Array.from({ length: CAP }, (_, y) => Array.from({ length: wide }, (_, x) => data[((y + 0.5) * big * c.width + (x + 0.5) * big) * 4 + 3]! > 127));
}

/**
 * Der Name als Häuserzeile: Jeder Buchstabe ist ein Haus, von links nach rechts gehen die Fenster an.
 * Die erste Hälfte leuchtet im Blau der Nacht, WATT im Bernstein der Leitungen, wie auf den Bildern im Shop.
 */
export function drawLogo(box: HTMLElement, name: string, calm: boolean): void {
  const letters = [...name.toUpperCase()];
  const split = Math.max(0, name.toUpperCase().indexOf('WATT'));
  const all = letters.map((letter, i) => {
    const cells = cellsOf(letter);
    const canvas = document.createElement('canvas');
    canvas.width = cells[0]!.length * CELL + PAD * 2;
    canvas.height = CAP * CELL + PAD * 2 + 2;
    canvas.style.setProperty('--w', String(canvas.width));
    canvas.style.cssText += `;--x:${(i - (letters.length - 1) / 2) * 90}px;--y:${-60 + (i * 53) % 140}px;--r:${(i % 2 ? 1 : -1) * (40 + i * 25)}deg`;
    // Wann welches Fenster angeht: von links nach rechts, jedes ein bisschen früher oder später.
    const on = cells.map((row, y) => row.map((_, x) => 0.12 + 0.6 * (i / letters.length) + 0.28 * (((x * 7 + y * 13 + i * 5) % 17) / 17)));
    return { cells, canvas, on, look: i < split ? NIGHT : WATT };
  });
  box.replaceChildren(...all.map((l) => l.canvas));
  const paint = (k: number) => {
    for (const { cells, canvas, on, look } of all) {
      const g = canvas.getContext('2d')!;
      g.clearRect(0, 0, canvas.width, canvas.height);
      const each = (draw: (x: number, y: number, u: number, v: number) => void) => cells.forEach((row, v) => row.forEach((full, u) => { if (full) draw(PAD + u * CELL, PAD + v * CELL, u, v); }));
      // Dunkler Rand, darunter der Sockel.
      g.fillStyle = '#0b0616';
      each((x, y) => g.fillRect(x - 3, y - 3, CELL + 6, CELL + 8));
      g.fillStyle = look.base;
      each((x, y) => g.fillRect(x, y + 2, CELL, CELL));
      each((x, y, u, v) => {
        const lit = k >= on[v]![u]!;
        g.fillStyle = lit ? look.face : look.dark;
        g.fillRect(x, y, CELL, CELL);
        // Oben viele Fenster hell, unten weniger: So wirkt die Zeile wie im Licht des Monds.
        g.fillStyle = lit ? (v < CAP * 0.55 || (u * 3 + v * 5) % 4 === 0 ? look.light : look.face) : look.pane;
        g.fillRect(x + 1, y + 1, 2, 2);
      });
    }
  };
  if (calm) return paint(1);
  const from = performance.now();
  const step = () => {
    if (box.hidden || !box.isConnected) return;
    const k = (performance.now() - from) / 1000 / TIME;
    paint(k);
    if (k < 1) requestAnimationFrame(step);
  };
  step();
}

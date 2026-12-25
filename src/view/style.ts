import type { Kind } from '../core/field';

/**
 * Farben, Formen und Schrift an einer Stelle. Spätere Viertel bekommen eine eigene QuarterStyle.
 */
export interface QuarterStyle {
  night: string;
  street: string;
  accent: string;
  ink: string;
  outline: string;
  gold: string;
  unknown: string;
  kinds: Record<Kind, string>;
  /** Eine Dachfarbe pro Haus. */
  roofs: string[];
}

export const ALTSTADT: QuarterStyle = {
  night: '#0b0818',
  street: '#f08a3e',
  accent: '#ffb255',
  ink: '#fff1d6',
  outline: '#080512',
  gold: '#ffd23c',
  unknown: '#ff7ae0',
  kinds: { n: '#5fe3ff', b: '#ff8a3c', s: '#ff6ac8', m: '#ff4f5e' },
  roofs: ['#ff9440', '#ffd27a', '#59e08a', '#ff5fc4', '#ffe9b0', '#ff4d4d', '#ffffff', '#a06bff', '#5fe3ff', '#fff3c4', '#ff6a5a', '#ffc857'],
};

/** Ein Bildpixel der Stadt ist so viele Bildschirmpixel groß. */
export const PIXEL = 2;
/** Deckkraft vom Dauerlicht fertiger Häuser. Mehr macht Teilchen unlesbar. */
export const LIT = 0.46;
export const FONT = 'Jersey 15';

/** Teilchen als Pixelbilder: Lampe, Block mit Blitz, Stern, Hufeisen. */
export const SPRITES: Record<Kind, { rows: string[]; colors: Record<string, string> }> = {
  n: {
    rows: ['...aaa...', '..abbba..', '.abbbbba.', 'abbwwbbba', 'abbwwbbba', 'abbbbbbca', '.abbbbca.', '..abcca..', '...aaa...'],
    colors: { a: '#0f5f86', b: '#5fe3ff', w: '#ffffff', c: '#2aa9d0' },
  },
  b: {
    rows: ['..aaaaaaaaa..', '.abbbbbbbbba.', 'abbwwbbbkkbba', 'abwwbbbkkbbba', 'abbbbbkkbbbba', 'abbbbkkkkkbba', 'abbbbbbkkbbba', 'abbbbbkkbbbca', 'abbbbkkbbbcca', 'abbbbkbbbbcca', 'abbbbbbbbccca', '.abbbbbcccca.', '..aaaaaaaaa..'],
    colors: { a: '#7a2f0c', b: '#ff8a3c', w: '#ffe3c2', c: '#d2601c', k: '#fff3c4' },
  },
  s: {
    rows: ['.....a.....', '.....a.....', '..a.aba.a..', '...abbba...', '..abwwbba..', 'aabbwwbbbaa', '..abbbbca..', '...abbca...', '..a.aca.a..', '.....a.....', '.....a.....'],
    colors: { a: '#ffa8e2', b: '#ff6ac8', w: '#ffffff', c: '#c42f8c' },
  },
  m: {
    rows: ['..aaaaaaa..', '.abbbbbbba.', 'abbwbbbbbca', 'abwbaaabbca', 'abba...abca', 'abba...abca', 'abba...abca', 'awwa...awwa', 'awwa...awwa', 'aaaa...aaaa'],
    colors: { a: '#7e1220', b: '#ff4f5e', w: '#ffffff', c: '#cc2f3a' },
  },
};

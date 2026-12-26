import type { Combo } from '../core/chain';
import type { ComboId, Kind, Zone } from '../content';
import type { City } from './city';
import type { Effects } from './effects';
import type { Painter } from './painter';

/** Farben eines Viertels. */
export interface QuarterStyle {
  night: string;
  street: string;
  accent: string;
  ink: string;
  outline: string;
  gold: string;
  unknown: string;
  kinds: Record<Kind, string>;
}
/** Farbe im Dunkeln und im Licht. */
export type Pair = readonly [dark: string, lit: string];
/** Bauplan der Stadt eines Viertels. Alles wird daraus gezeichnet, zweimal: dunkel und beleuchtet. */
export interface CityPlan {
  seed: number;
  /** Eine Dachfarbe für jedes der zwölf Häuser. */
  signs: readonly string[];
  roofs: readonly Pair[];
  lane: Pair;
  lot: Pair;
  /** Block mit einem der zwölf Häuser. */
  plaza: Pair;
  wall: Pair;
  rim: Pair;
  side: Pair;
  shadow: Pair;
  park: Pair;
  tree: Pair;
  treeTop: Pair;
  node: Pair;
  nodeCore: Pair;
  windows: readonly [string, string, string];
  /** Wasser von oben nach unten. at = linker Rand als Anteil der Breite. */
  water: { at: number; width: number; sway: readonly [number, number]; bridges: boolean; color: Pair; shore: Pair; glint: Pair };
  /** Zum Schluss: Kräne, Schiffe, Gleise ... draw malt ein Rechteck in beide Fassungen. */
  decorate?(draw: Draw, city: Pick<City, 'w' | 'h' | 'streetsX' | 'streetsY'> & { waterAt(y: number): number }, rng: () => number): void;
}
export type Draw = (x: number, y: number, w: number, h: number, color: Pair) => void;
/** Pixelbild: Jedes Zeichen ist ein Pixel, Punkt bleibt leer. */
export interface PixelArt { rows: readonly string[]; colors: Record<string, string> }
export interface KindLook extends PixelArt { color: string }

/** Aussehen eines Viertels, liegt in src/content/<viertel>/look.ts. */
export interface QuarterLook {
  style: Omit<QuarterStyle, 'kinds'>;
  city: CityPlan;
  /** Kleines Andenken für jeden erfüllten Wunsch, der Reihe nach. Steht auf einer Kreuzung, etwa 9 x 9 Stadtpixel. */
  keepsakes?: readonly PixelArt[];
  /** Zeichnet eine Fläche der Feldregel, unter den Teilchen. Alles in Bildschirmpixeln. */
  zone?(p: Painter, z: { zone: Zone; x: number; y: number; r: number; scale: number; now: number }): void;
}
/** Auftritt einer Kombi. Ändert nur Bild und Ton, nie das Ergebnis. */
export interface ComboLook {
  color: string;
  /** Ein Punkt markiert, wo sie gleich zündet. */
  spot: { glow: string; core: string };
  /** Ton, wenn beide Teile geplatzt sind. */
  arm(): void;
  /** So dunkel wird die Stadt, und so lange steht die Zeit (beim ersten Mal, danach). */
  shade: number;
  stop: readonly [number, number];
  /** Tempo, 1 = normal. */
  rate(fx: Effects): number;
  /** Großer Moment. t = Zeit in der Kette. */
  play(fx: Effects, combo: Combo, t: number, rockets: readonly { from: { x: number; y: number }; to: { x: number; y: number }; wait: number; time: number }[]): void;
}
export type ComboLooks = Partial<Record<ComboId, ComboLook>>;

/** Ein Bildpixel der Stadt ist so viele Bildschirmpixel groß. */
export const PIXEL = 2;
/** Deckkraft vom Dauerlicht fertiger Häuser. Mehr macht Teilchen unlesbar. */
export const LIT = 0.46;
export const FONT = 'Jersey 15';

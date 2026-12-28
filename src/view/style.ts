import type { Blast, Combo } from '../core/chain';
import type { Particle } from '../core/field';
import type { ComboId, Kind, Zone } from '../content';
import type { Kit } from './mapkit';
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
/** Farben und Grundriss eines Viertels. Farben gelten im Licht, die dunkle Fassung rechnet der Baukasten (mapkit.ts) selbst aus. */
export interface CityPlan {
  seed: number;
  ground: string;
  /** Breite Straße, normale Straße, Gasse. */
  main: string;
  road: string;
  alley: string;
  kerb: string;
  /** Brückengeländer. */
  rail: string;
  lane: string;
  node: string;
  /** Sockel der zwölf Häuser und seine Beinchen. */
  plaza: string;
  pin: string;
  wall: string;
  park: string;
  tree: string;
  windows: readonly [string, string, string];
  /** So lang werden Schatten höchstens. */
  shadow?: number;
  /** reach = so weit reichen Spiegelbilder ins Wasser. */
  water: { color: string; shore: string; glint: string; reach?: number };
  /** Der Grundriss. Er malt alles und setzt genau zwölf Häuser. */
  build(k: Kit): void;
}
/** Alter Bauplan: ein Raster für alle. */
export interface OldPlan {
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
  water: { at: number; width: number; sway: readonly [number, number]; bridges: boolean; color: Pair; shore: Pair; glint: Pair; /** Kein Wasser, zum Beispiel Gleise oder eine Autobahn: nichts spiegelt sich. */ dry?: boolean };
  /** Zum Schluss: Kräne, Schiffe, Gleise ... draw malt ein Rechteck in beide Fassungen. */
  decorate?(draw: Draw, city: { w: number; h: number; streetsX: number[]; streetsY: number[]; spots: { x: number; y: number }[] } & { waterAt(y: number): number }, rng: () => number): void;
}
export type Draw = (x: number, y: number, w: number, h: number, color: Pair) => void;
/** Pixelbild: Jedes Zeichen ist ein Pixel, Punkt bleibt leer. */
export interface PixelArt { rows: readonly string[]; colors: Record<string, string> }
export interface KindLook extends PixelArt {
  color: string;
  /** Zeichnet Zustand (data) oder Zubehör. Die Ebene wählt man selbst: p.fx liegt über, p.wires unter den Teilchen, zum Beispiel Ladung oder Stockwerke. Bildschirmpixel, size = Breite des Bildes. */
  mark?(p: Painter, m: { q: Particle; x: number; y: number; size: number; px: number; alpha: number; now: number; fx: Effects; /** Alles, was gerade noch zu sehen ist. */ ps: readonly Particle[] }): void;
}
/**
 * Auftritt einer Meldung aus der Kette. data ist, was chain.say mitgibt. Gilt in jedem Viertel, denn Teilchen wandern mit.
 * Steht im look.ts des Viertels unter `export const specials`, der Name ist der aus chain.say.
 */
export interface SpecialLook {
  /** So lange dauert er. Was das meldende Teilchen auslöst, kommt nicht schneller an. */
  time?: number;
  /** Bleibt danach stehen (k = 1), bis die Kette vorbei ist. */
  hold?: boolean;
  /** Einmal, wenn es losgeht: Blitz, Wackeln. Ton steht in content/sounds.ts. */
  play?(fx: Effects, data: any): void;
  /** Jedes Bild. k läuft in time Sekunden von 0 bis 1. */
  draw?(p: Painter, fx: Effects, data: any, k: number): void;
  /** Blasse Andeutung in der Vorschau. */
  hint?(p: Painter, fx: Effects, data: any): void;
}
/** Auftritt einer Explosion. i zählt die Explosionen derselben Kombi, ab 0. */
export type BlastLook = (fx: Effects, blast: Blast, i: number) => void;

/** Aussehen eines Viertels, liegt in src/content/<viertel>/look.ts. */
export interface QuarterLook {
  style: Omit<QuarterStyle, 'kinds'>;
  city: CityPlan | OldPlan;
  /** Leben in der Stadt, jedes Bild, unter dem Feld: Schiffe, Züge, Leuchtfeuer. lit = so viele Häuser leuchten. Orte in Stadtpixeln mal PIXEL. */
  life?(p: Painter, c: { lit: number; now: number; on: (x: number, y: number) => boolean }): void;
  /** Kleines Andenken für jeden erfüllten Wunsch, der Reihe nach. Steht auf einer Kreuzung, etwa 9 x 9 Stadtpixel. */
  keepsakes?: readonly PixelArt[];
  /** Zeichnet eine Fläche der Feldregel, unter den Teilchen. Alles in Bildschirmpixeln. soon = dieselbe Fläche, wie sie nach der gezielten Kette aussieht. */
  zone?(p: Painter, z: { zone: Zone; soon?: Zone | undefined; x: number; y: number; r: number; scale: number; now: number; /** Strom, der gerade durchs Wasser zuckt, 0 bis 1. */ power?: number }): void;
  /** Die Flächen der Feldregel sind Wasser: Teilchen spiegeln sich darin. */
  pools?: boolean;
}
/** Auftritt einer Kombi. Ändert nur das Bild, nie das Ergebnis. Der Ton steht in content/sounds.ts. */
export interface ComboLook {
  color: string;
  /** Ein Punkt markiert, wo sie gleich zündet. */
  spot: { glow: string; core: string };
  /** Zusatz, wenn beide Teile geplatzt sind. Der Ton steht in content/sounds.ts. */
  arm?(): void;
  /** So dunkel wird die Stadt, und so lange steht die Zeit (beim ersten Mal, danach). */
  shade: number;
  stop: readonly [number, number];
  /** Tempo, 1 = normal. */
  rate(fx: Effects): number;
  /** Großer Moment. t = Zeit in der Kette. */
  play(fx: Effects, combo: Combo, t: number, rockets: readonly { from: { x: number; y: number }; to: { x: number; y: number }; wait: number; time: number }[]): void;
  /** Explosion der Kombi. Fehlt es, sieht sie aus wie beim Schwarzen Loch. */
  boom?: BlastLook;
  /** Jedes Bild, solange die Kombi läuft. t = Sekunden seit dem Zünden. x, y in Bildschirmpixeln, scale = Pixel je Feldeinheit. */
  draw?(p: Painter, c: { combo: Combo; x: number; y: number; scale: number; t: number; now: number; fx: Effects; /** Was die Kombi mit chain.say gemeldet hat, at = Sekunden seit dem Zünden. */ said: readonly { name: string; data: any; at: number }[] }): void;
  /** So viele Sekunden läuft draw. */
  length?: number;
}
export type ComboLooks = Partial<Record<ComboId, ComboLook>>;

/** Ein Bildpixel der Stadt ist so viele Bildschirmpixel groß. */
export const PIXEL = 2;
/** Deckkraft vom Dauerlicht fertiger Häuser. Mehr macht Teilchen unlesbar. */
export const LIT = 0.58;
/** So viel bleibt von den Farben der unversorgten Stadt. */
export const NIGHT = 0.55;
export const FONT = 'Jersey 15';

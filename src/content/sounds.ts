import type { Mood } from '../view/music';
import { bell, boom, chord, hiss, step, tone } from '../view/sound';
import { DARK_VOICES, HOUSE_VOICES, THEMES } from './cityVoices';
import type { QuarterId } from './types';

/**
 * Klang aller Inhalte, nachgeschlagen über ihre id. Hier steht auch schon, was laut docs/DESIGN.md erst noch kommt.
 * Fehlt ein Eintrag, klingt ein Standard, stumm ist also nichts.
 * step(i) = Ton der Leiter, die zur Musik des Viertels passt. 0 ist tief, 5 eine Oktave höher, -5 eine tiefer.
 */

/** Was das Finale einer Kombi über den Moment weiß. */
export interface Shot {
  /** Kettenlänge bisher. */
  len: number;
  /** Echte Sekunden, bis die Kette t Sekunden weiter ist. Zeitstopp und Zeitlupe sind schon eingerechnet. */
  at(t: number): number;
  /** Echte Sekunden bis zur Explosion Nummer i dieser Kombi. t gilt, wenn sie keine hat. */
  boom(i: number, t: number): number;
  booms: number;
  /** Geschosse, die dabei losfliegen. */
  rockets: readonly { wait: number; time: number }[];
}
export type ComboSound = (s: Shot) => void;

const MOLL = [0, 2, 3, 5, 7, 8, 10];
const DUR = [0, 2, 4, 5, 7, 9, 11];
const DORISCH = [0, 2, 3, 5, 7, 9, 10];
const LYDISCH = [0, 2, 4, 6, 7, 9, 11];
const FIVE_MOLL = [0, 3, 5, 7, 10];
const FIVE_DUR = [0, 2, 4, 7, 9];

type Base = Omit<Mood, 'theme' | 'city' | 'dark'>;
const BASES: Record<QuarterId, Base> = {
  // Nacht in der alten Stadt: warm, langsam, E-Piano.
  altstadt: {
    root: 57, scale: MOLL, five: FIVE_MOLL, bpm: 66, beats: 4, chords: [[0, 5, 2, 6], [3, 0, 5, 4]],
    pad: { type: 'triangle', cut: 1100 }, bass: [0, 2.5], arp: { voice: 'zupf', at: [0.5, 1.5, 2, 3, 3.5] }, lead: 'epiano',
    kick: [0, 2.5], hat: [1, 3], air: { from: 420, q: 0.6, gain: 0.012, speed: 0.05 },
  },
  // Wasser: weit, hell, Wellen kommen und gehen.
  hafen: {
    root: 62, scale: DORISCH, five: [0, 2, 5, 7, 10], bpm: 58, beats: 4, chords: [[0, 3, 0, 6], [2, 3, 5, 0]],
    pad: { type: 'triangle', cut: 1500 }, bass: [0], arp: { voice: 'glas', at: [0, 0.75, 1.5, 2.25, 3] }, lead: 'glas',
    kick: [0], hat: [2, 3.5], air: { from: 650, q: 0.4, gain: 0.034, speed: 0.11 },
  },
  // Schienen: ein ruhiges Rollen, ta-dam, ta-dam.
  bahnhof: {
    root: 55, scale: DUR, five: FIVE_DUR, bpm: 76, beats: 4, chords: [[0, 5, 3, 4], [1, 4, 0, 5]],
    pad: { type: 'triangle', cut: 1200 }, bass: [0, 1.5, 2, 3.5], arp: { voice: 'epiano', at: [0, 1, 1.5, 2.5, 3] }, lead: 'zupf',
    kick: [0, 0.25, 2, 2.25], hat: [1, 1.25, 3, 3.25], air: { from: 240, q: 0.8, gain: 0.018, speed: 0.08 },
  },
  // Maschinen in der Ferne: tief, mit Metall.
  fabrik: {
    root: 52, scale: MOLL, five: FIVE_MOLL, bpm: 72, beats: 4, chords: [[0, 0, 5, 6], [3, 3, 6, 0]],
    pad: { type: 'sawtooth', cut: 520 }, bass: [0, 1, 2, 3], arp: { voice: 'metall', at: [0.5, 1.5, 2.75, 3.5] }, lead: 'epiano',
    kick: [0, 2], hat: [0.5, 1.5, 2.5, 3.5], air: { from: 180, q: 1.2, gain: 0.03, speed: 0.4 },
  },
  // Karussell bei Nacht: Dreivierteltakt und Spieluhr.
  rummel: {
    root: 60, scale: LYDISCH, five: FIVE_DUR, bpm: 92, beats: 3, chords: [[0, 1, 4, 0], [5, 1, 3, 4]],
    pad: { type: 'triangle', cut: 1400 }, bass: [0], arp: { voice: 'spieluhr', at: [1, 1.5, 2, 2.5] }, lead: 'spieluhr',
    kick: [0], hat: [1, 2], air: { from: 900, q: 0.5, gain: 0.008, speed: 0.07 },
  },
  // Über den Dächern: kühl, viel Luft, Wind.
  hochhaus: {
    root: 59, scale: DORISCH, five: FIVE_MOLL, bpm: 60, beats: 4, chords: [[0, 2, 6, 3], [5, 6, 2, 3]],
    pad: { type: 'sawtooth', cut: 760 }, bass: [0, 3], arp: { voice: 'epiano', at: [0, 1.5, 3] }, lead: 'glas',
    kick: [0, 2.75], hat: [1, 2, 3], air: { from: 1100, q: 1.6, gain: 0.02, speed: 0.06 },
  },
  // Der Kern: ein tiefes, ruhiges Pulsieren.
  reaktor: {
    root: 54, scale: MOLL, five: FIVE_MOLL, bpm: 63, beats: 4, chords: [[0, 5, 0, 2], [3, 5, 6, 0]],
    pad: { type: 'sawtooth', cut: 640 }, bass: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], arp: { voice: 'glas', at: [0.5, 1.25, 2, 3.25] }, lead: 'metall',
    kick: [0, 2], hat: [1.5, 3.5], air: { from: 140, q: 2, gain: 0.05, speed: 0.525 },
  },
};
/** Musik, Melodie und Straßengeräusche jedes Viertels. */
export const MOODS: Record<string, Mood> = Object.fromEntries((Object.keys(BASES) as QuarterId[]).map((id) => [id, { ...BASES[id], theme: THEMES[id], city: HOUSE_VOICES[id], dark: DARK_VOICES[id] }]));
/** Musik zum großen Ende: Alles leuchtet, warm und in Dur. */
export const ENDING: Mood = {
  root: 57, scale: DUR, five: FIVE_DUR, bpm: 70, beats: 4, chords: [[0, 4, 5, 3], [3, 0, 1, 4]],
  pad: { type: 'triangle', cut: 1700 }, bass: [0, 2, 3], arp: { voice: 'spieluhr', at: [0, 0.75, 1.5, 2.25, 3] }, lead: 'epiano',
  kick: [0, 2], hat: [1, 3], air: { from: 700, q: 0.5, gain: 0.01, speed: 0.06 },
  // Aus jedem Viertel ein Haus: Die ganze Stadt ist wach.
  theme: THEMES.altstadt, city: Object.values(HOUSE_VOICES).map((v) => v[9]!), dark: [],
};

/** Zusatz zum Kettenton, wenn diese Art platzt. */
export const KIND_SOUNDS: Record<string, () => void> = {
  b: () => boom(0.34, 140, 0.3),
  s: () => { for (let i = 0; i < 3; i++) bell(step(12 + i * 2), 0.028, 0.22, i * 0.03, 3.5, 1); },
  m: () => tone('sine', 180, 520, 0.12, 0.2, 0, 0.03),
  aal: () => { for (let i = 0; i < 3; i++) tone('sawtooth', 1500 - i * 300, 500, 0.03, 0.05, i * 0.045, 0.002, 3000); },
  zwil: () => { bell(step(8), 0.05, 0.3, 0, 2, 0.8); bell(step(8), 0.05, 0.3, 0.09, 2, 0.8); },
  pfeil: () => { hiss(1200, 5200, 0.09, 0.2, 0, 2.5, 0.03); tone('triangle', 500, 1300, 0.05, 0.16); },
  akku: () => { tone('sawtooth', 110, 440, 0.06, 0.24, 0, 0.02, 1400); tone('sine', 90, 45, 0.2, 0.3, 0.05); },
  disco: () => [10, 13, 11, 14].forEach((n, i) => bell(step(n), 0.03, 0.2, i * 0.05, 1, 1)),
  goldk: () => [10, 12, 14, 15].forEach((n, i) => bell(step(n), 0.05, 0.6, i * 0.05, 3.01, 0.6)),
  ant: () => [0, 0.09, 0.18].forEach((w, i) => tone('sine', step(14), 0, 0.05 - i * 0.014, 0.06, w)),
  spalt: () => { hiss(3200, 900, 0.1, 0.09, 0, 3); [6, 9, 12].forEach((n, i) => tone('triangle', step(n), 0, 0.05, 0.16, 0.04 + i * 0.035)); },
};
/** Strom, der auf besondere Weise ankommt (from.source), zum Beispiel übers Wasser. */
export const SOURCE_SOUNDS: Record<string, () => void> = {
  water: () => { hiss(500, 1900, 0.1, 0.2, 0, 1.4, 0.05); tone('sine', 320, 760, 0.06, 0.14); },
  rocket: () => { boom(0.4, 170 + Math.random() * 60, 0.55); hiss(6500, 2200, 0.08, 0.7, 0.12, 1.5, 0.05); },
};
/** Großer Auftritt der Feldregel (id des Viertels) oder einer Meldung aus der Kette (Name aus chain.say oder source aus explode). Klingt von selbst. */
export const RULE_SOUNDS: Record<string, () => void> = {
  absorb: () => { tone('triangle', step(5), step(8), 0.07, 0.12); tone('sine', 120, 80, 0.14, 0.12); },
  spawn: () => bell(step(10), 0.04, 0.25, 0, 3.01, 0.6),
  hafen: () => hiss(400, 1500, 0.16, 0.5, 0, 0.9, 0.15),
  bahnhof: () => { [0, 0.07, 0.24, 0.31, 0.48, 0.55].forEach((w) => { tone('sine', 150, 60, 0.18, 0.07, w); hiss(2400, 1200, 0.07, 0.04, w, 2); }); chord([392, 494], 0.05, 0, 0.5); },
  fabrik: () => { boom(0.55, 170, 0.7); hiss(2500, 5200, 0.14, 0.8, 0.08, 0.8, 0.1); bell(step(0), 0.1, 0.8, 0, 2.76, 2); },
  einschlag: () => { boom(0.6, 180, 0.7); hiss(9000, 500, 0.28, 0.5); chord([220, 330, 440, 660], 0.08, 0, 0.7); },
  rummel: () => { bell(step(10), 0.06, 0.5, 0, 3.01, 0.6); bell(step(10), 0.045, 0.5, 0.12, 3.01, 0.6); },
  hochhaus: () => { tone('sine', 110, 50, 0.22, 0.16); hiss(1500, 500, 0.09, 0.14, 0, 0.8); },
  // Der Kern holt Luft, dann knallt er mit dem Klang des Viertels.
  kernladen: () => { tone('sawtooth', step(-10), step(3), 0.09, 0.75, 0, 0.35, 900); hiss(220, 3000, 0.1, 0.75, 0, 0.8, 0.4); [0, 2, 5, 7, 10].forEach((n, i) => tone('triangle', step(n), 0, 0.045, 0.14, 0.13 * i + 0.05)); },
  reaktor: () => { boom(0.6, 120, 1.1); tone('sawtooth', step(-10), step(-5), 0.12, 0.9, 0, 0.1, 700); chord([220, 330, 440], 0.08, 0, 1.2); },
};
RULE_SOUNDS.spiegel = RULE_SOUNDS.rummel!;
// Hochhäuser: Ein Stockwerk fällt, die Antenne geht auf Sendung, ein Akku ist mit einem Schlag voll.
KIND_SOUNDS.turm = RULE_SOUNDS.hochhaus!;
RULE_SOUNDS.funk = () => { [0, 0.08, 0.16].forEach((w, i) => tone('sine', step(9 + i * 2), step(10 + i * 2), 0.06, 0.12, w)); hiss(2600, 5200, 0.05, 0.35, 0.05, 3, 0.1); };
RULE_SOUNDS.zelle = () => { tone('sawtooth', step(-5), step(5), 0.09, 0.3, 0, 0.02, 1600); bell(step(10), 0.07, 0.5, 0.22, 2, 0.8); };
RULE_SOUNDS.bahn = RULE_SOUNDS.bahnhof!;

const run = (from: number, to: number, count: number, gap: number, play: (n: number, wait: number) => void) => {
  for (let i = 0; i < count; i++) play(Math.round(from + ((to - from) * i) / Math.max(1, count - 1)), i * gap);
};
/** Finale jeder Kombi. Sie laufen über eine eigene Spur, die beim nächsten Knall ausblendet. */
export const COMBO_SOUNDS: Record<string, ComboSound> = {
  feuer: (s) => {
    hiss(900, 7000, 0.12, 0.42, 0, 3, 0.3);
    chord([392, 523, 659, 784], 0.1, 0.05, 0.8, s.at(0));
    for (const r of s.rockets) tone('sine', 500 + Math.random() * 200, 1900 + Math.random() * 500, 0.045, 0.5, s.at(r.wait), 0.05);
  },
  loch: (s) => {
    const end = s.at(1.25);
    tone('sawtooth', 150, 28, 0.18, 0.12, 0, end - 0.12, 900);
    tone('sine', 74, 30, 0.38, 0.12, 0, end - 0.12);
    hiss(180, 2800, 0.22, 0.12, 0, 1.4, end - 0.12);
  },
  karu: (s) => {
    const t = s.at(0.9) / 18;
    for (let i = 0; i < 18; i++) { bell(step(8 + (i % 6)), 0.05 + i * 0.002, 0.3, i * t, 4.02, 0.6); if (i % 3 === 0) tone('triangle', step(-2 + (i % 2) * 2), 0, 0.12, 0.2, i * t); }
  },
  flut: (s) => { const t = s.at(1); hiss(160, 1700, 0.42, 0.7, 0, 0.5, t * 0.7); tone('sine', 50, 95, 0.32, 0.6, 0, t * 0.6); chord([294, 440, 587], 0.07, 0.12, 1, t * 0.6); },
  echo: (s) => { for (let i = 0; i < (s.booms || 5); i++) { const g = 0.8 ** i; const w = s.boom(i, 0.2 + i * 0.1); boom(0.42 * g, 150, 0.3, w); bell(step(5), 0.1 * g, 0.4, w, 2, 1); } },
  wind: (s) => { hiss(500, 3800, 0.24, 0.6, 0, 4, s.at(0.3)); run(5, 13, 8, 0.045, (n, w) => tone('triangle', step(n), 0, 0.08, 0.3, s.at(0.15) + w)); },
  walze: (s) => { const t = s.at(1); tone('sawtooth', 48, 62, 0.22, 0.4, 0, t, 320); for (let w = 0; w < t; w += 0.13) { boom(0.24, 90, 0.12, w); hiss(1800, 3600, 0.05, 0.08, w + 0.06, 1); } },
  super: (s) => { const t = s.boom(0, 0.35); tone('sine', 110, 880, 0.14, 0.05, 0, t); boom(0.6, 220, 1, t); chord([262, 392, 523, 784, 1047], 0.09, 0.02, 1.3, t); hiss(7000, 700, 0.16, 1, t); },
  kurz: (s) => { for (let i = 0; i < 9; i++) { const w = s.at(0) * 0.5 + i * 0.05 + Math.random() * 0.03; tone('sawtooth', 2200 - i * 150, 200, 0.05, 0.05, w, 0.002, 3500); hiss(5000, 2500, 0.1, 0.04, w, 1.5); } tone('square', 100, 50, 0.12, 0.4, s.at(0.2), 0.004, 600); },
  konf: (s) => { hiss(2500, 6500, 0.14, 0.16); boom(0.25, 260, 0.15); for (let i = 0; i < 12; i++) bell(step(16 - Math.floor(Math.random() * 7)), 0.04, 0.35, s.at(0) * 0.5 + i * 0.055, 3.01, 0.5); if (s.booms) boom(0.4, 180, 0.6, s.boom(0, 0)); },
  zug: (s) => { const t = s.boom(0, 0); for (let i = 0; i < 9; i++) hiss(1500 + Math.random() * 900, 1100, 0.09, 0.05, i * 0.06, 1.2); chord([262, 330, 392], 0.1, 0, 0.18, t); chord([392, 523, 659, 784], 0.12, 0, 0.9, t + 0.2); },
  satel: (s) => { for (let i = 0; i < (s.booms || 3); i++) { const w = s.boom(i, 0.15 + i * 0.25); tone('sine', 2400, 180, 0.07, 0.3, Math.max(0, w - 0.3), 0.01); boom(0.42, 160, 0.4, w); } },
  voll2: (s) => { const t = s.at(0.4); tone('sawtooth', step(-10), step(0), 0.16, 0.25, 0, t, 1300); tone('sawtooth', step(-10) * 1.01, step(0) * 1.01, 0.12, 0.25, 0, t, 1300); chord([220, 330, 440, 660], 0.1, 0, 0.9, t); },
  kspalt: (s) => { const t = s.boom(0, 0.4); hiss(3500, 700, 0.22, 0.12, 0, 2.5); for (let i = 0; i < 14; i++) tone('triangle', step(4 + (i % 10)), 0, 0.055, 0.12, (t * (1 - 0.82 ** i)) / 0.94); boom(0.55, 170, 0.8, t); },
  sonne: (s) => { const t = s.boom(0, 0.5); [0, 3, 5, 8, 10].forEach((n) => tone('triangle', step(n) * 0.97, step(n), 0.09, 1.2, 0, t)); boom(0.6, 130, 1.3, t); hiss(300, 5000, 0.16, 0.9, 0, 0.7, t); },
  urknall: (s) => { const t = s.boom(0, 0.8); tone('sawtooth', 220, 24, 0.24, 0.05, 0, t, 1000); hiss(150, 5500, 0.28, 0.05, 0, 1.2, t); boom(0.75, 240, 1.5, t + 0.12); chord([110, 220, 330, 440, 660, 880], 0.1, 0.03, 1.6, t + 0.12); },
  sturm: (s) => { const t = s.at(0.8); hiss(140, 1400, 0.36, 0.8, 0, 0.5, t); hiss(1800, 300, 0.2, 0.8, 0, 0.6, t); for (let w = 0; w < t; w += 0.16) boom(0.24, 80, 0.14, w); chord([196, 294, 440, 587], 0.09, 0, 1.2, t); },
  dauer: (s) => { for (let i = 0; i < 7; i++) { const w = s.at(0) + i * 0.13; boom(0.36, 130 + i * 18, 0.22, w); chord([262 * 2 ** (i / 5), 392 * 2 ** (i / 5)], 0.08, 0, 0.25, w); } },
};
/** Zu leise oder zu laut im Vergleich? Hier angleichen, `npm run klang` zeigt es. Ohne Eintrag 1. */
export const COMBO_LEVEL: Record<string, number> = { karu: 2.6, wind: 2.4, kurz: 3.4, konf: 2.6, feuer: 1.5, zug: 1.4, echo: 1.3, satel: 1.3, urknall: 0.7, sturm: 1.2, super: 0.85, sonne: 0.85 };
/** Für Kombis ohne eigenen Eintrag. */
export const COMBO_DEFAULT: ComboSound = (s) => { const t = s.boom(0, 0); hiss(600, 4500, 0.14, 0.2, 0, 2, Math.max(0.1, t)); boom(0.5, 160, 0.6, t); chord([262, 392, 523, 784], 0.1, 0.04, 0.9, t); };
/** Vorahnung, wenn beide Teile geplatzt sind. Sonst ein fragender Zweiklang. */
export const ARM_SOUNDS: Record<string, () => void> = {
  loch: () => tone('sine', 82, 55, 0.2, 0.5),
  feuer: () => tone('sine', step(8), step(11), 0.12, 0.45, 0, 0.03),
};
export const ARM_DEFAULT = () => { bell(step(5), 0.07, 0.4, 0, 2, 0.8); bell(step(9), 0.07, 0.6, 0.1, 2, 0.8); };

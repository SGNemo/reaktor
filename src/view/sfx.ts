/** Alle Klänge des Spiels mit Namen. Der Ablauf (director.ts) ruft nur diese hier auf. */
import { ARM_DEFAULT, ARM_SOUNDS, COMBO_DEFAULT, COMBO_LEVEL, COMBO_SOUNDS, ENDING, KIND_SOUNDS, MOODS, RULE_SOUNDS, SOURCE_SOUNDS, type Shot } from '../content/sounds';
import { bell, boom, chord, dip, duck, hiss, hum, humOff, hush, inChain, lifted, muffle, nextSlot, note, onStage, panned, rare, riseNote, step, tone } from './sound';
import { setLevel, setMood } from './music';

/** Wucht einer Kette, 0 bis 1: 10 Glieder 0,33, 30 Glieder 0,55, 100 Glieder 0,86, 200 Glieder 1. */
export const power = (len: number) => Math.min(1, Math.log1p(len / 4) / Math.log(51));
/** Einzelne Glieder treten in sehr langen Ketten zurück: Wucht kommt dann aus Akkorden und Kombis, nicht aus Dauerfeuer. */
export const linkLevel = (i: number) => (i <= 30 ? 1 : Math.max(0.5, 1 - 0.3 * Math.log2(i / 30)));
/** Bei diesen Längen kommt ein großer Akkord. Erst dicht, dann immer seltener, damit jeder etwas Besonderes bleibt. */
export const TIERS = [10, 20, 30, 45, 65, 90, 120, 160, 210, 280, 370, 500];
/** Kombis in dieser Kette, und wie oft jede Art und Gold schon dran waren. */
let streak = 0;
let golds = 0;
let lastAim = 0;
const often = new Map<string, number>();
function fresh(): void { streak = 0; golds = 0; often.clear(); }

// ---------- Viertel ----------
/** Musik und Tonart eines Viertels. progress = wie viele Häuser leuchten, 0 bis 1. */
export function place(id: string, progress: number): void {
  setLevel(progress);
  setMood(MOODS[id] ?? MOODS.altstadt!);
}
export const cityLevel = setLevel;

/** Erste Ankunft in einem Viertel: Es wird hell, der Name schlägt ein, die Zonen blitzen auf, die Teilchen kommen. Zeiten wie arrive() in director.ts. */
export function arrive(zones: number): void {
  humOff();
  hush();
  duck(0.35, 2.4);
  onStage(1, () => {
    hiss(180, 2200, 0.11, 0.65, 0, 0.7, 0.5);
    tone('sine', step(-10), step(-5), 0.16, 0.7, 0, 0.3);
    boom(0.62, 150, 1.1, 0.25);
    chord([-5, 0, 2, 5].map(step), 0.1, 0.02, 1.5, 0.25);
    [0, 2, 5].forEach((n) => tone('sawtooth', step(n), 0, 0.035, 1.7, 0.3, 0.7, 1400));
    [7, 9, 10].forEach((n, k) => bell(step(n), 0.08, 1.2, 0.6 + k * 0.09, 2, 0.7));
    for (let k = 0; k < zones; k++) { bell(step(5 + k), 0.09, 0.8, 1.1 + k * 0.18, 2, 0.9); tone('sine', 140, 60, 0.14, 0.2, 1.1 + k * 0.18); }
    [0, 2, 4, 5, 7].forEach((n, k) => bell(step(n + 5), 0.06, 0.6, 2.05 + k * 0.09, 2, 0.6));
  });
}
/** Weggeklickt: Der Rest klingt aus. */
export const arriveCut = () => hush(0.15);

// ---------- Zielen und zünden ----------
/** Run beginnt: Die Stadt leuchtet auf, das Feld geht von innen nach außen an. */
export function runStart(): void {
  humOff();
  hush();
  tone('sine', 90, 220, 0.12, 0.3);
  hiss(300, 2600, 0.05, 0.8, 0, 0.8, 0.25);
  [0, 2, 4, 5, 7].forEach((n, k) => bell(step(n), 0.075, 0.6, 0.1 + k * 0.1, 2, 0.6));
}
/** Tickt nur, wenn sich die Länge spürbar ändert. Sonst rattert es auf vollen Feldern bei jeder Mausbewegung. */
export function aim(len: number, more: boolean): void {
  const n = Math.round(2.4 * Math.log2(len + 1));
  if (n === lastAim || !rare('aim', 0.045)) return;
  lastAim = n;
  tone('triangle', note(n), 0, more ? 0.05 : 0.022, 0.04);
}
export const miss = () => tone('square', 110, 80, 0.05, 0.08, 0, 0.004, 900);
/** Der Funke schlägt ein. w von 0 bis 1 ist die Kette, die die Vorschau versprochen hat. */
export function ignite(w = 0.3): void {
  fresh();
  duck(0.45, 2);
  hiss(5200, 500, 0.16 + 0.08 * w, 0.14 + 0.1 * w);
  boom(0.36 + 0.3 * w, 200, 0.3 + 0.4 * w);
  tone('sine', 70, 34, 0.12 + 0.16 * w, 0.35 + 0.35 * w);
  bell(step(5), 0.05, 0.4, 0.01, 2.76, 1);
}
/** Der Nachzünder schlägt noch einmal ein. */
export function relight(): void {
  hiss(3400, 500, 0.18, 0.16);
  tone('sine', 300, 55, 0.32, 0.22);
  bell(step(7), 0.08, 0.5, 0.02, 2, 1);
  bell(step(10), 0.07, 0.6, 0.08, 2, 1);
}

// ---------- Kette ----------
/** Eine Welle läuft los. */
export function wave(n: number, length: number): void {
  if (rare('welle', 0.16)) tone('sine', 90 + Math.min(12, n) * 9, 46, 0.18 + Math.min(0.14, n * 0.012), length * 0.7);
}
export interface PopSound { i: number; kind: string; source: string; pulled: boolean; gold: boolean; pan: number }
/** Glied Nummer i der Kette platzt. Je länger die Kette, desto mehr Schichten: Ton, Schlag, Brummen, Akkorde, Becken. */
export function pop(p: PopSound): void {
  const { i } = p;
  const w = power(i);
  if (rare('platz', 0.25)) duck(0.5 - 0.2 * w, 1.6);
  hum(w);
  const level = linkLevel(i);
  panned(p.pan * 0.7, level, () => {
    const wait = nextSlot();
    if (wait !== null) {
      riseNote(i - 1, w, wait);
      if (i % 4 === 1) tone('sine', 120 + 40 * w, 44, 0.22 + 0.2 * w, 0.15 + 0.1 * w, wait);
      if (i > 24 && i % 2) hiss(5200, 7500, 0.018 + 0.03 * w, 0.05, wait, 1);
    }
  });
  // Sonderarten: Die ersten sind deutlich, danach werden sie leiser statt zu nerven.
  if (KIND_SOUNDS[p.kind] && rare('art:' + p.kind, 0.12) && rare('art', 0.04)) {
    const n = often.get(p.kind) ?? 0;
    often.set(p.kind, n + 1);
    panned(p.pan * 0.7, 1 / (1 + 0.14 * n), KIND_SOUNDS[p.kind]!);
  }
  panned(p.pan * 0.7, Math.max(0.6, level), () => {
    if (rare('quelle:' + p.source, p.source === 'rocket' ? 0.04 : 0.09)) SOURCE_SOUNDS[p.source]?.();
    if (p.pulled && p.source === 'hole') tone('sine', Math.max(80, 420 - i * 4), 60, 0.12, 0.2);
  });
  if (p.gold) gold(p.pan);
  const at = TIERS.indexOf(i);
  if (at >= 0) inChain(() => tier(at + 1));
}
/** Gold: Jedes weitere in der Kette klingelt eine Stufe höher. Viele auf einmal verschmelzen. */
function gold(pan: number): void {
  if (!rare('gold', 0.13)) return;
  const n = golds++;
  panned(pan * 0.7, Math.max(0.45, 1 - n * 0.06), () => { bell(step(10 + (n % 6)), 0.07, 0.4, 0, 3.01, 0.6); bell(step(13 + (n % 6)), 0.07, 0.7, 0.07, 3.01, 0.6); });
}
/** Großer Akkord an den Marken aus TIERS. Jeder ist größer als der davor. */
function tier(n: number): void {
  const w = Math.min(1, n / 8);
  const base = n % 5;
  chord([base, base + 2, base + 4, ...(n > 2 ? [base + 5] : []), ...(n > 5 ? [base + 7] : [])].map(step), 0.07 + 0.045 * w, n > 3 ? 0.02 : 0, 0.5 + 0.6 * w);
  boom(0.3 + 0.28 * w, 120 + 40 * w, 0.35 + 0.4 * w);
  if (n > 2) hiss(8500, 4200, 0.03 + 0.06 * w, 0.5 + 0.6 * w, 0, 0.7);
  if (n > 4) tone('sawtooth', step(base - 10), 0, 0.12 * w, 0.7, 0, 0.01, 500 + 900 * w);
}
export function jackpot(): void {
  duck(0.12, 2.6);
  // Der eine große Moment im Run: erst Schlag, dann Lauf nach oben, dann alles zusammen.
  boom(0.75, 180, 1);
  hiss(9000, 2500, 0.16, 1, 0, 0.6);
  [0, 2, 4, 5, 7, 9, 10, 12, 14, 15].forEach((n, k) => { bell(step(n + 3), 0.13, 0.5, k * 0.055, 3.01, 0.7); tone('triangle', step(n - 2), 0, 0.13, 0.35, k * 0.055); });
  for (let k = 0; k < 14; k++) bell(step(12 + Math.floor(Math.random() * 6)), 0.03, 0.25, 0.5 + k * 0.05 + Math.random() * 0.03, 3.5, 1);
  boom(0.7, 150, 0.9, 0.55);
  chord([131, 262, 392, 523, 659, 784], 0.14, 0, 1.4, 0.55);
  [-5, 0, 2].forEach((n) => tone('sawtooth', step(n), 0, 0.06, 1.3, 0.55, 0.01, 1600));
}

// ---------- Kombis und Feldregeln ----------
export const arm = (id: string) => (ARM_SOUNDS[id] ?? ARM_DEFAULT)();
/** Kombi ohne Ziel: nur ein Blitz mit Namen. */
export const dry = (_id: string) => { if (rare('leer', 0.15)) { hiss(4200, 1500, 0.07, 0.12, 0, 2); bell(step(7), 0.05, 0.3, 0.02, 2, 0.8); } };
/** Finale. freeze = so lange steht die Zeit noch, rate = Tempo danach. */
export function combo(id: string, isNew: boolean, len: number, freeze: number, rate: number, rockets: Shot['rockets'], booms: readonly number[] = []): void {
  duck(0.2, freeze + 1.6 / rate);
  // Kombis laufen auch übereinander: Die alte klingt aus, statt abzubrechen.
  hush(0.4);
  // Jede weitere Kombi in derselben Kette schlägt höher und härter ein.
  const n = streak++;
  dip(0.32, freeze + 0.35);
  boom(0.5 + Math.min(0.2, n * 0.05), 190 + n * 15, 0.5);
  hiss(6000, 900, 0.12, 0.14, 0, 0.7);
  onStage(COMBO_LEVEL[id] ?? 1, () => lifted(n ? Math.min(6, n) : Math.floor(Math.random() * 3) - 1, () => (COMBO_SOUNDS[id] ?? COMBO_DEFAULT)({ len, rockets, at: (t) => freeze + t / rate, boom: (i, t) => freeze + (booms[i] ?? t) / rate, booms: booms.length })));
  // Neu entdeckt: eine kleine Fanfare obendrauf.
  if (isNew) [5, 7, 9, 10].forEach((n, k) => bell(step(n + 3), 0.08, k === 3 ? 1.4 : 0.35, 0.1 + k * 0.1, 2, 0.8));
}
/** Kette ist weitergespult: Das Finale klingt nicht nach. */
export const skip = () => hush(0.04);
/** Großer Knall am Ende eines Finales. */
export function blast(len: number): void {
  const w = power(len);
  hush(0.15);
  dip(0.25, 0.5);
  boom(0.55 + 0.2 * w, 190, 1.1);
  hiss(4000, 90, 0.3 + 0.12 * w, 1.3);
  chord([110, 165, 220, 330, 440], 0.1, 0, 1.4);
}
/** Feldregel oder Meldung (chain.say) mit eigenem Klang, sonst still. */
export const rule = (id: string) => { if (rare('regel:' + id, 0.12)) RULE_SOUNDS[id]?.(); };
/** Eine Fläche explodiert, zum Beispiel ein Kessel. */
export function relay(source: string, quarter: string): void {
  const own = RULE_SOUNDS[source] ?? RULE_SOUNDS[quarter];
  if (own) { if (rare('regel:' + source, 0.12)) own(); } else boom(0.45, 140, 0.5);
}

// ---------- Ende der Kette ----------
export const cleared = () => { chord([392, 523, 659, 784, 1047], 0.1, 0.05, 0.9); bell(step(15), 0.06, 1.2, 0.25, 3.01, 0.5); };
export const circuit = (len: number) => { if (len > 3) chord([0, 3, 5, 7].map((n) => step(n + (len > 20 ? 2 : 0))), 0.06, 0.05, 0.6); };
export function payout(len: number): void {
  const w = power(len);
  humOff();
  hush(0.2);
  duck(0.5, 0.9);
  boom(0.25 + 0.4 * w, 110 + 60 * w, 0.35 + 0.5 * w);
  count(0.32, 0);
}
/** Eine Zahl zählt hoch. */
export const count = (length: number, from: number) => { for (let k = 0; k < 7; k++) tone('triangle', step(from + k), 0, 0.035 + k * 0.006, 0.05, (k * length) / 7); };
/** Die Zahl rastet ein. */
export function locked(len: number): void {
  const w = power(len);
  // Nicht jede Auszahlung mit demselben Akkord.
  const turn = [0, 2, 0, 1][len % 4]!;
  tone('square', 1500, 700, 0.03, 0.02, 0, 0.001, 5000);
  boom(0.16 + 0.3 * w, 150, 0.2 + 0.3 * w);
  if (len > 7) chord([0, 2, 4, 5, ...(len > 20 ? [7] : []), ...(len > 45 ? [9, 10] : [])].map((n) => step(n + turn)), 0.05 + 0.055 * w, 0.02, 0.5 + 0.5 * w);
  else bell(step(5 + turn), 0.06, 0.4, 0, 2, 0.7);
  if (len > 30) hiss(9000, 3500, 0.07 * w, 1.2, 0, 0.6);
}
/** Sie kommt im Haus an. */
export const land = (big: number) => { tone('sine', 190, 70, 0.1 + 0.12 * big, 0.2); bell(step(10), 0.03 + 0.03 * big, 0.45, 0.02, 2, 0.7); hiss(1800, 5200, 0.03 + 0.03 * big, 0.18, 0, 1); };
/** Summe des Runs, mit Fanfare beim Rekord. */
export function total(best: boolean): void {
  boom(0.45, 150, 0.6);
  // Kommt nach jedem Run, darum jedes Mal in einer etwas anderen Lage.
  const turn = Math.floor(Math.random() * 3);
  chord([-5, 0, 2, 5, 7].map((n) => step(n + turn)), 0.075, 0.015, 0.9);
  if (!best) return;
  duck(0.35, 1.5);
  [5, 7, 9, 10, 12].forEach((n, k) => { bell(step(n), 0.11, 0.8, 0.1 + k * 0.07, 3.01, 0.7); tone('triangle', step(n - 5), 0, 0.08, 0.4, 0.1 + k * 0.07); });
}
/** Die übrigen Teilchen gehen aus. */
export function lightsOut(length: number): void {
  tone('sine', step(3), step(-5), 0.09, length + 0.15, 0, 0.03);
  hiss(2200, 300, 0.05, length, 0, 0.8);
  [7, 5, 2, 0].forEach((n, k) => tone('triangle', step(n), 0, 0.035, 0.12, (k * length) / 4));
}

// ---------- Stadt ----------
/** Ein paar Fenster gehen an. */
export const windows = (n: number) => { if (rare('fenster', 0.045)) bell(step(8 + (n % 8)), 0.035, 0.16, 0, 4.02, 0.4); };
/** Ein Haus ist am Netz: Schalter, Summen, Dreiklang. Je weiter das Viertel, desto höher. */
export function house(i: number, of: number): void {
  const up = Math.floor((i / Math.max(1, of)) * 5);
  tone('square', 70, 70, 0.08, 0.05, 0, 0.002, 1200);
  boom(0.42, 130, 0.6, 0.03);
  // Die Welle läuft durch die Stadt.
  hiss(500, 3200, 0.06, 1, 0.1, 0.7, 0.3);
  [0, 2, 5].forEach((n, k) => { bell(step(n + up), 0.11, 1.1, 0.05 + k * 0.08, 2, 0.7); tone('triangle', step(n + up - 5), 0, 0.07, 0.7, 0.05 + k * 0.08); });
}
/** Ein Wunsch ist erfüllt: vier freundliche Glocken, etwas nach dem Kettenknall. */
export const wish = () => [5, 7, 8, 11].forEach((n, k) => { bell(step(n), 0.11, 0.9, 0.12 + k * 0.09, 2, 0.7); tone('triangle', step(n - 5), 0, 0.06, 0.45, 0.12 + k * 0.09); });
/** Das ganze Viertel leuchtet. */
export function win(): void {
  duck(0.15, 5);
  boom(0.7, 160, 1.2);
  [0, 2, 4, 5, 7, 9, 10, 12, 14, 15].forEach((n, k) => { bell(step(n), 0.12, 2.2, k * 0.11, 2, 0.8); tone('triangle', step(n - 5), 0, 0.08, 1.4, k * 0.11); });
  [0, 5, 7, 10].forEach((n) => tone('sawtooth', step(n - 5), 0, 0.05, 2.6, 1.2, 0.3, 1500));
  boom(0.5, 120, 1.2, 1.2);
  hiss(9000, 3000, 0.1, 2.2, 1.2, 0.6);
}
/** Großes Ende, erster Schritt: Die Kamera steigt auf, alles hält den Atem an. */
export function sunrise(): void {
  muffle(false);
  setLevel(1);
  setMood(ENDING);
  duck(0.12, 9);
  hiss(200, 1600, 0.09, 1.3, 0, 0.7, 0.9);
  [-5, 0].forEach((n) => tone('sawtooth', step(n), 0, 0.05, 1.6, 0, 0.8, 700));
}
/** Großes Ende: Raketen über der Stadt. Erst ein richtiges Feuerwerk, danach nur noch ab und zu und weit weg. */
export function firework(near: boolean): void {
  if (!rare('rakete', near ? 0.3 : 2.4)) return;
  const g = near ? 1 : 0.4;
  tone('sine', 420 + Math.random() * 160, 1500 + Math.random() * 500, 0.03 * g, 0.22, 0, 0.03);
  boom(0.3 * g, 110 + Math.random() * 60, 0.6, 0.2);
  hiss(6500, 2400, 0.07 * g, 0.8, 0.26, 1.4, 0.04);
}
/** Großes Ende: Ein Viertel geht ans Netz. Jedes klingt höher und voller als das davor. */
export function cityOn(i: number, of: number): void {
  boom(0.42 + (0.2 * i) / of, 130, 0.7);
  hiss(700, 5200, 0.07, 0.5, 0, 0.8, 0.12);
  [0, 2, 5, 7].forEach((n, k) => { bell(step(n + i), 0.09, 1.5, 0.04 + k * 0.07, 2, 0.8); tone('triangle', step(n + i - 5), 0, 0.06, 1, 0.04 + k * 0.07); });
}
/** Großes Ende: Die ganze Stadt leuchtet. */
export function cityFull(): void {
  duck(0.12, 7);
  boom(0.8, 170, 1.6);
  hiss(9000, 1500, 0.12, 2.4, 0, 0.6);
  // Drei Akkorde nach Hause, darüber eine Leiter aus Glocken.
  [[-5, 0, 2, 5], [-4, 1, 3, 6], [-5, 0, 5, 7, 10]].forEach((c, k) => {
    const at = k * 0.75;
    if (k) boom(0.5, 140, 0.9, at);
    c.forEach((n) => tone('sawtooth', step(n), 0, 0.04, k === 2 ? 4.5 : 1.1, at, 0.05, 1800));
  });
  [0, 2, 4, 5, 7, 9, 10, 12, 14, 15].forEach((n, k) => bell(step(n), 0.1, 2.4, 1.5 + k * 0.09, 2, 0.8));
}

// ---------- Baum ----------
export const openTree = () => { tone('sine', step(2), step(4), 0.07, 0.16); };
export const deny = () => { if (rare('nein', 0.12)) tone('square', 120, 70, 0.05, 0.09, 0, 0.004, 900); };
/** Kauf. Jede Stufe klingt höher, die letzte und alles Neue bekommen einen vollen Akkord. */
export function buy(level: number, max: number, big: boolean): void {
  const n = Math.min(10, Math.round((level / Math.max(1, max)) * 7));
  tone('square', 1800, 900, 0.03, 0.02, 0, 0.001, 5000);
  boom(big ? 0.42 : 0.24, 150, big ? 0.4 : 0.2);
  bell(step(n + 5), 0.1, 0.5, 0.02, 2, 0.8);
  if (big) chord([0, 3, 5, 7, 10].map(step), 0.09, 0.045, 0.7, 0.04);
  else bell(step(n + 7), 0.07, 0.4, 0.07, 2, 0.8);
}
/** Schalter oder Kiste rastet ein. */
export const plug = () => { hiss(2600, 1400, 0.12, 0.03, 0, 1.5); tone('square', step(0), step(2), 0.06, 0.07, 0.03, 0.002, 1800); boom(0.22, 170, 0.14, 0.03); bell(step(7), 0.06, 0.3, 0.05, 2, 0.8); };
export const travel = () => { hiss(300, 2400, 0.12, 0.5, 0, 0.8, 0.3); chord([0, 2, 5, 7].map(step), 0.09, 0.07, 0.9); };
/** Probe beim Verstellen der Lautstärke. */
export const sample = () => { if (rare('probe', 0.15)) { bell(step(5), 0.1, 0.4, 0, 2, 0.8); boom(0.25, 130, 0.25); } };
/** Freifahrt: Der Funke kommt zurück. */
export function back(): void {
  [5, 7, 9, 12].forEach((n, k) => { bell(step(n), 0.09, 0.5, k * 0.07, 3.01, 0.7); tone('triangle', step(n - 5), 0, 0.08, 0.2, k * 0.07); });
}

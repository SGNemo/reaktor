// Zielkurve für das ganze Spiel. Herleitung und Regeln: docs/BALANCING.md.
// Aufruf: npm run ziel   druckt die Tabelle neu, wenn sich eine Vorgabe ändert.
import { fileURLToPath } from 'node:url';

export interface Ziel {
  name: string;
  /** Aktive Spielzeit im Viertel. */
  minutes: number;
  /** Kaufbare Stufen, die im Viertel neu dazukommen. */
  levels: number;
  /** Dauer eines Runs in Sekunden, wächst mit Funken und Kettenlänge. */
  runSeconds: number;
}

/** Ein Eintrag pro Viertel, in Spielreihenfolge. */
export const ZIELE: Ziel[] = [
  { name: 'Altstadt', minutes: 25, levels: 28, runSeconds: 42 },
  { name: 'Hafen', minutes: 65, levels: 38, runSeconds: 50 },
  { name: 'Bahnhof', minutes: 90, levels: 50, runSeconds: 56 },
  { name: 'Fabrik', minutes: 110, levels: 53, runSeconds: 60 },
  { name: 'Rummel', minutes: 130, levels: 56, runSeconds: 65 },
  { name: 'Hochhäuser', minutes: 145, levels: 51, runSeconds: 70 },
  { name: 'Reaktor', minutes: 155, levels: 52, runSeconds: 72 },
];
/** Strom pro Run ganz am Anfang und am Ende der Altstadt (vom Bot gemessen). */
export const START = 110;
export const ALTSTADT_END = 12000;
/** So viel mal mehr Strom pro Run bringt jedes weitere Viertel, vom Betreten bis zum letzten Haus. */
export const GROWTH = 20;
/** Davon gibt es so viel sofort beim Betreten, den Rest bringen die Skills. */
export const ARRIVAL = 2;
/** Anteil vom Strom eines Viertels, der bei normalem Spiel in Skills geht. */
export const SPEND = 0.95;
/** Idle: Anteil vom aktiven Einkommen am Ende des Viertels, und wie lange es sich ansammelt (per Skill bis 8). */
export const IDLE_SHARE = 0.02;
export const IDLE_HOURS = 2;

export interface Phase { from: number; to: number; runs: number; goal: number; idle: number; price(x: number): number }

export function phase(i: number): Phase {
  const z = ZIELE[i]!;
  const to = ALTSTADT_END * GROWTH ** i;
  const from = i ? (to / GROWTH) * ARRIVAL : START;
  const k = to / from;
  const runs = (z.minutes * 60) / z.runSeconds;
  // Einkommen wächst exponentiell von from nach to, das Ziel ist die Fläche darunter.
  const goal = (runs * (to - from)) / Math.log(k);
  return { from, to, runs, goal, idle: (to / z.runSeconds) * IDLE_SHARE, price: (x) => from * k ** x * SPEND * (runs / z.levels) };
}

/** Preisfaktor je Stufe, wenn die Stufen eines Skills von Stelle a bis b im Viertel verteilt sind. */
export function growFor(i: number, a: number, b: number, max: number): number {
  const { from, to } = phase(i);
  return max < 2 ? 1 : (to / from) ** ((b - a) / (max - 1));
}
/** Preise haben zwei zählende Stellen, damit man sie auf einen Blick liest. */
export function roundPrice(n: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.round(n / unit) * unit;
}

const UNITS = ['', ' Tsd.', ' Mio.', ' Mrd.', ' Bio.', ' Brd.'];
export function kurz(n: number): string {
  let u = 0;
  while (n >= 1000 && u < UNITS.length - 1) { n /= 1000; u++; }
  return `${n >= 100 || (u === 0 && n >= 10) ? Math.round(n) : n.toPrecision(2)}${UNITS[u]}`.replace('.', ',').replace(/(Tsd|Mio|Mrd|Bio|Brd),/, '$1.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let sum = 0;
  console.log('| Viertel | Minuten | Ende bei | Runs | Strom pro Run | Ziel (letztes Haus) | Stufen | Preis Anfang / Mitte / Ende | Idle pro Minute |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  ZIELE.forEach((z, i) => {
    const p = phase(i);
    sum += z.minutes;
    console.log(`| ${z.name} | ${z.minutes} | ${(sum / 60).toFixed(1).replace('.', ',')} h | ${Math.round(p.runs)} | ${kurz(p.from)} bis ${kurz(p.to)} | ${kurz(p.goal)} | ${z.levels} | ${[0, 0.5, 1].map((x) => kurz(p.price(x))).join(' / ')} | ${kurz(p.idle * 60)} |`);
  });
  console.log(`\nZusammen ${(sum / 60).toFixed(1)} h, ${ZIELE.reduce((s, z) => s + z.levels, 0)} Stufen, ${Math.round(ZIELE.reduce((s, _, i) => s + phase(i).runs, 0))} Runs.`);
}

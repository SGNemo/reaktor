// npm run bot                     Bericht je Viertel, alle Spiel- und Kaufweisen
// npm run bot -- kurz            nur das normale Spiel, zum schnellen Ausprobieren
// npm run bot -- schnell          derselbe Bericht mit nur einem Spiel je Weise, für die Prüfung bei GitHub
// npm run bot -- skills           was jeder Skill wirklich bringt (Ladenhüter, Pflichtkäufe)
// npm run bot -- schalter         vergleicht alle Schalter, keiner soll mehr als 30 % vor dem zweiten liegen
// npm run bot -- eichen           Grundwert und Ziel je Viertel passend zur Zielkurve suchen
// Zusatz "probe": dasselbe mit den 7 erfundenen Vierteln aus probe.ts
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { adjust, minutesFor, quarterSum, type QuarterSum } from './eichen';
import { BUYERS, income, playGame, quantile as q, STYLES, trial, type Buyer, type GameLog, type RunLog, type Style } from './play';
import type { Stats } from '../../src/core/game';
import { Probe } from './probe';
import { Spiel } from './spiel';
import type { Tune, Welt } from './welt';
import { kurz } from './ziel';

interface Job { probe: boolean; seed: number; style: Style; buyer: Buyer; tune?: Tune[] | undefined; aim?: boolean; skills?: boolean; switches?: boolean; hours?: number }
interface Worth { id: string; quarter: number; levels: number; gain: number; paid: number; perRun: number; other: boolean }
interface Plug { quarter: number; id: string; perMinute: number; cleared: number }
interface Result { plugs: Plug[]; log: GameLog; aim: number[]; worth: Worth[] }

/** Zusatz "ab=5": Schalter erst ab dem 5. Viertel vergleichen. */
const FROM = Number(process.argv.find((a) => a.startsWith('ab='))?.slice(3) ?? 1);

const make = (probe: boolean): Welt => (probe ? new Probe() : new Spiel());

function work(j: Job): Result {
  const w = make(j.probe);
  j.tune?.forEach((t, i) => w.tune(i, t));
  const aim: number[] = [];
  const worth: Worth[] = [];
  const plugs: Plug[] = [];
  const before = new Map<string, number>();
  const spent: Record<string, number> = {};
  const log = playGame(w, {
    seed: j.seed, aims: STYLES[j.style], buyer: j.buyer, maxHours: j.hours ?? 40,
    onBuy: (id, cost) => { spent[id] = (spent[id] ?? 0) + cost; },
    onQuarterEnd: (_, quarter) => {
      const st = w.stats();
      if (j.aim) aim.push(income(w, st, STYLES.locker, 25, 9) / income(w, st, STYLES.blind, 60, 9));
      const ids = j.switches && quarter + 1 >= FROM ? w.switches() : [];
      if (ids.length) for (const id of [null, ...ids]) {
        // Die Automatik mischt jeden Run anders, darum über mehrere Runs mitteln.
        for (const later of [0, 1, 2, 3]) {
          const t = trial(w, w.statsPlugged(id, later), STYLES.locker, 15, j.seed);
          plugs.push({ quarter, id: id ?? 'ohne', perMinute: t.perMinute, cleared: t.cleared });
        }
      }
      if (!j.skills) return;
      const RUNS = 40;
      const full = income(w, st, 4, RUNS, j.seed);
      for (const [id, n] of w.owned()) {
        const levels = n - (before.get(id) ?? 0);
        before.set(id, n);
        if (!levels || w.switches().includes(id)) continue;
        const less = income(w, w.statsWith(id, -levels), 4, RUNS, j.seed);
        worth.push({ id, quarter, levels, gain: full / less - 1, paid: spent[id] ?? 0, perRun: less, other: aside(st, w.statsWith(id, -levels)) });
        spent[id] = 0;
      }
    },
  });
  return { log, aim, worth, plugs };
}

/** Rechnet Aufträge auf allen Kernen. */
async function all(jobs: Job[]): Promise<Result[]> {
  const out: Result[] = [];
  let next = 0;
  const lane = async () => {
    while (next < jobs.length) {
      const i = next++;
      out[i] = await new Promise<Result>((ok, bad) => {
        const kid = fork(fileURLToPath(import.meta.url), ['--arbeiter', ...process.argv.filter((a) => a.startsWith('ab='))], { execArgv: process.execArgv });
        kid.once('message', (r) => ok(r as Result));
        kid.once('exit', (c) => { if (c) bad(new Error(`Bot-Lauf abgebrochen (${c})`)); });
        kid.send(jobs[i]!);
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(cpus().length, jobs.length) }, lane));
  return out;
}

/** Unterscheiden sich zwei Ausbauten nur in Werten, die ein Run nicht spürt? */
const aside = (a: Stats, b: Stats): boolean => (Object.keys(a) as (keyof Stats)[]).every((k) => a[k] === b[k] || ['idle', 'idleHours', 'slots', 'mix'].includes(k));
const pct = (n: number) => `${Math.round(n * 100)} %`;
const de = (n: number, d = 1) => n.toFixed(d).replace('.', ',');

async function report(probe: boolean, tune?: Tune[], mode?: 'kurz' | 'schnell'): Promise<number> {
  const [short, quick] = [mode === 'kurz', mode === 'schnell'];
  const SEEDS = quick ? [1] : short ? [1, 2, 3, 4] : [1, 2, 3];
  const ways: { style: Style; buyer: Buyer }[] = short ? [{ style: 'locker', buyer: 'billig' }] : [
    ...BUYERS.map((buyer) => ({ style: 'locker' as const, buyer })),
    { style: 'blind', buyer: 'billig' }, { style: 'gut', buyer: 'billig' },
  ];
  const res = await all(ways.flatMap((way, i) => SEEDS.map((seed) => ({ probe, seed, ...way, tune, aim: i === 0 }))));
  const of = (i: number) => res.slice(i * SEEDS.length, (i + 1) * SEEDS.length);
  const { quarters: names, levels } = make(probe);
  const mid = (rs: Result[], k: number, f: (s: QuarterSum) => number) => q(rs.map((r) => quarterSum(r.log, k)).filter((x) => x !== null).map(f));

  console.log('Normales Spiel (zielt locker, kauft das Billigste), je Viertel:\n');
  const notes: string[] = [];
  names.forEach((name, k) => {
    const m = (f: (s: QuarterSum) => number) => mid(of(0), k, f);
    if (!m((s) => s.runs)) { notes.push(`${name}: nie erreicht`); return; }
    const goal = Math.round(minutesFor(k, levels[k]!));
    const min = m((s) => s.minutes);
    const aim = q(of(0).map((r) => r.aim[k]).filter((x) => x !== undefined));
    const grow = m((s) => s.to / s.from);
    console.log(
      `${name.padEnd(11)} ${String(Math.round(min)).padStart(4)} Min. (Ziel ${goal}), ${m((s) => s.runs)} Runs je ${Math.round(m((s) => s.runSeconds))} s, ` +
        `${kurz(m((s) => s.from))} bis ${kurz(m((s) => s.to))} pro Run (x${Math.round(grow)}), ${m((s) => s.bought)} Käufe, längste Pause ${m((s) => s.dryRuns)} Runs (${de(m((s) => s.dryMinutes))} Min.), ` +
        `räumt ${pct(m((s) => s.share))}, leer ${pct(m((s) => s.cleared))}, am Ende ${pct(m((s) => s.clearedEnd))}, Zielen bringt x${de(aim)}`,
    );
    if (min > goal * 1.3) notes.push(`${name}: zu zäh, ${Math.round(min)} statt ${goal} Min.`);
    if (min < goal * 0.7) notes.push(`${name}: zu schnell, ${Math.round(min)} statt ${goal} Min.`);
    if (m((s) => s.dryRuns) > 6) notes.push(`${name}: stockt, ${m((s) => s.dryRuns)} Runs ohne Kauf`);
    if (aim < 1.5) notes.push(`${name}: Zielen lohnt sich kaum (x${de(aim)}, soll 1,5)`);
    if (m((s) => s.clearedEnd) > 0.15) notes.push(`${name}: Feld am Ende zu oft leer (${pct(m((s) => s.clearedEnd))})`);
  });

  if (short) {
    console.log('\nVerlauf (erstes Spiel): Strom pro Run in Zehnteln des Viertels, dahinter Pausen ab 5 Runs mit ihrer Stelle:');
    names.forEach((name, k) => {
      const runs = of(0)[0]!.log.runs.filter((r) => r.quarter === k);
      const steps = Array.from({ length: 10 }, (_, i) => kurz(q(runs.slice(Math.floor((i * runs.length) / 10), Math.max(1, Math.floor(((i + 1) * runs.length) / 10))).map((r) => r.sum))));
      const gaps: string[] = [];
      let dry = 0;
      runs.forEach((r, i) => {
        if (!r.bought.length && i < runs.length - 1) { dry++; return; }
        if (dry >= 5) gaps.push(`${dry} bei ${pct((i - dry) / runs.length)}${r.bought[0] ? ` vor ${r.bought[0]}` : ' am Schluss'}`);
        dry = 0;
      });
      console.log(`  ${name.padEnd(11)} ${steps.join(' | ')}   ${gaps.join(', ')}`);
    });
    console.log('\nGlück und Kombis, je Anfang / Mitte / Ende des Viertels (Mittel aller Spiele):');
    names.forEach((name, k) => {
      const part = (i: number) => of(0).flatMap((r) => { const runs = r.log.runs.filter((x) => x.quarter === k); return runs.slice(Math.floor((i * runs.length) / 3), Math.floor(((i + 1) * runs.length) / 3)); });
      const sum = (i: number, f: (r: RunLog) => number) => part(i).reduce((s, r) => s + f(r), 0);
      const three = (f: (i: number) => string) => [0, 1, 2].map(f).join(' / ');
      console.log(`  ${name.padEnd(11)} Gold ${three((i) => pct(1 - sum(i, (r) => r.sure) / sum(i, (r) => r.sum)))}, Jackpots pro Run ${three((i) => de(sum(i, (r) => r.jackpots) / part(i).length))}, Kombis pro Kette ${three((i) => de(sum(i, (r) => r.combos) / sum(i, (r) => r.shots)))}`);
    });
  }

  console.log('\nGanzes Spiel je Spielweise:');
  let lies = 0;
  ways.forEach((way, i) => {
    const rs = of(i);
    const tooHigh = rs.reduce((s, r) => s + r.log.tooHigh, 0);
    lies += tooHigh;
    const undone = rs.filter((r) => !r.log.done).length;
    console.log(
      `  zielt ${way.style.padEnd(6)} kauft ${way.buyer.padEnd(6)} ${de(q(rs.map((r) => r.log.seconds)) / 3600)} h, ${q(rs.map((r) => r.log.runs.length))} Runs, je Viertel ` +
        `${names.map((_, k) => Math.round(mid(rs, k, (s) => s.minutes))).join(' / ')} Min., Feld am Ende leer ${names.map((_, k) => Math.round(mid(rs, k, (s) => s.clearedEnd) * 100)).join(' / ')} %${undone ? `, ${undone} von ${rs.length} nicht fertig` : ''}`,
    );
  });
  // Längste Zeit ohne etwas Neues. Das Ende des Spiels zählt als neu.
  const stale = (r: Result, k: number): number => {
    const list = [{ at: 0, quarter: 0 }, ...r.log.news, { at: r.log.seconds, quarter: names.length - 1 }];
    return Math.max(0, ...list.slice(1).map((n, i) => (n.quarter === k ? n.at - list[i]!.at : 0))) / 60;
  };
  console.log('\nLängste Zeit ohne etwas Neues (Art, Kombi, Viertel, Skill mit neuer Wirkung), je Viertel in Minuten, jeweils das schlechteste Spiel:');
  ways.forEach((way, i) => {
    const worst = names.map((_, k) => Math.max(...of(i).map((r) => stale(r, k))));
    console.log(`  zielt ${way.style.padEnd(6)} kauft ${way.buyer.padEnd(6)} ${worst.map((m) => Math.round(m)).join(' / ')}`);
    if (i === 0 && !probe) worst.forEach((m, k) => { if (m > 40) notes.push(`${names[k]}: ${Math.round(m)} Min. ohne etwas Neues`); });
  });
  console.log(`\nKombis gefunden je Spiel: ${res.map((r) => r.log.found.length).join(', ')}`);
  console.log(`\nVorschau zu hoch ${lies} von ${res.reduce((s, r) => s + r.log.shots, 0)}`);
  console.log(notes.length ? `Auffällig:\n${notes.map((n) => `  ${n}`).join('\n')}` : 'Nichts auffällig.');
  return lies;
}

async function skills(probe: boolean, tune?: Tune[]): Promise<void> {
  const res = await all([1, 2, 3, 4].map((seed) => ({ probe, seed, style: 'locker', buyer: 'billig', tune, skills: true })));
  const map = new Map<string, Worth[]>();
  for (const w of res.flatMap((r) => r.worth)) map.set(`${w.quarter} ${w.id}`, [...(map.get(`${w.quarter} ${w.id}`) ?? []), w]);
  const names = make(probe).quarters;
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const rows = [...map.values()].map((ws) => {
    const gain = mean(ws.map((w) => w.gain));
    const error = Math.sqrt(mean(ws.map((w) => (w.gain - gain) ** 2)) / Math.max(1, ws.length - 1));
    return { ...ws[0]!, gain, error, back: mean(ws.map((w) => w.paid / w.perRun)) / Math.max(gain, 0.001) };
  });
  console.log('Strom, der ohne die im Viertel gekauften Stufen fehlen würde, gemessen am Ende des Viertels.');
  names.forEach((name, k) => {
    const mine = rows.filter((r) => r.quarter === k).sort((a, b) => a.back - b.back);
    if (!mine.length) return;
    const usual = q(mine.filter((r) => !r.other).map((r) => r.back));
    console.log(`\n${name} (üblich: nach ${Math.round(usual)} Runs bezahlt)`);
    for (const r of mine) {
      // Nur urteilen, wenn der Unterschied größer ist als das Messrauschen.
      const verdict = r.other ? 'wirkt nicht auf den Run (Idle, Plätze)' : r.gain + 2 * r.error < 0 ? 'SCHADET' : (r.gain + 2 * r.error) / r.levels < 0.01 ? 'LADENHÜTER' : r.back < usual / 5 && r.gain > 2 * r.error ? 'PFLICHT' : '';
      console.log(`  ${r.id.padEnd(12)} ${String(r.levels).padStart(2)} Stufen  ${r.gain < 0 ? '' : '+'}${pct(r.gain)} (± ${pct(r.error)})  bezahlt nach ${r.back > 999 ? 'nie' : `${Math.round(r.back)} Runs`}  ${verdict}`);
    }
  });
}

async function switches(probe: boolean): Promise<void> {
  const res = await all([1, 2, 3, 4].map((seed) => ({ probe, seed, style: 'locker', buyer: 'billig', switches: true })));
  const plugs = res.flatMap((r) => r.plugs);
  console.log('Strom pro Minute am Ende des Viertels, wenn nur dieser Schalter steckt, gegen keinen Schalter.');
  make(probe).quarters.forEach((name, k) => {
    const mine = plugs.filter((p) => p.quarter === k);
    if (!mine.length) return;
    const mean = (id: string, f: (p: Plug) => number) => { const a = mine.filter((p) => p.id === id).map(f); return a.reduce((s, x) => s + x, 0) / a.length; };
    const none = mean('ohne', (p) => p.perMinute);
    const rows = [...new Set(mine.map((p) => p.id))].map((id) => ({ id, gain: mean(id, (p) => p.perMinute) / none, cleared: mean(id, (p) => p.cleared) })).sort((a, b) => b.gain - a.gain);
    console.log(`\n${name}`);
    for (const r of rows) console.log(`  ${r.id.padEnd(12)} x${de(r.gain, 2)}  Feld leer ${pct(r.cleared)}`);
    const real = rows.filter((r) => r.id !== 'ohne');
    if (real.length > 1 && real[0]!.gain > real[1]!.gain * 1.3) console.log(`  ZU STARK: ${real[0]!.id}`);
    for (const r of real) if (r.gain < 1.05) console.log(`  LOHNT NICHT: ${r.id}`);
  });
}

async function calibrate(probe: boolean): Promise<Tune[]> {
  const w = make(probe);
  let tune = w.quarters.map((_, i) => w.tuning(i));
  for (let round = 0; round < 4; round++) {
    const res = await all([1, 2, 3, 4].map((s) => ({ probe, seed: round * 10 + s, style: 'locker', buyer: 'billig', tune, hours: 20 })));
    tune = adjust(tune, res.map((r) => r.log), w);
  }
  console.log('Vorschlag für balance.ts:');
  tune.forEach((t, i) => console.log(`  ${w.quarters[i]!.padEnd(11)} Grundwert x${t.base.toPrecision(3)}, letztes Haus bei ${kurz(t.goal)}, alle Preise x${de(t.price, 2)}, Idle ${kurz(t.idle)} pro Sekunde`));
  console.log('');
  return tune;
}

if (process.argv.includes('--arbeiter')) {
  process.once('message', (j) => process.send!(work(j as Job), () => process.exit(0)));
} else {
  const args = process.argv.slice(2);
  const probe = args.includes('probe');
  const tune = args.includes('eichen') || probe ? await calibrate(probe) : undefined;
  if (args.includes('schalter')) await switches(probe);
  else if (args.includes('skills')) await skills(probe, tune);
  else if (await report(probe, tune, (['kurz', 'schnell'] as const).find((m) => args.includes(m)))) process.exitCode = 1;
}

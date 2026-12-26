import { Chain, type Blast, type ChainOptions, type Combo, type Popped } from '../core/chain';
import type { Particle } from '../core/field';
import type { Link } from './wiring';

/** Ein geplatztes Teilchen als Knoten im Auslöser-Baum: Wer hat wen gezündet, und wann ist es zu sehen? */
export interface Node {
  q: Popped;
  /** null = Funke oder Kombi. */
  parent: Node | null;
  /** 0 = normale Kette, danach zählt jede Kombi eins hoch. */
  act: number;
  /** Welle: 1 = direkt vom Funken oder der Kombi. */
  wave: number;
  /** Strom läuft los, kommt an (Teilchen platzt). In Sekunden der Wiedergabe. */
  start: number;
  hit: number;
  /** Strom, den dieses Teilchen samt Glück gebracht hat. */
  gain: number;
}
export interface Rocket { from: { x: number; y: number }; to: Particle; wait: number; time: number }
export type Moment = { t: number } & (
  | { kind: 'wave'; cause: Node | null; wave: number; length: number }
  | { kind: 'pop'; node: Node; arm: Combo[]; jackpot: number }
  | { kind: 'finale'; combo: Combo; rockets: Rocket[]; pulled: Node[]; gain: number }
  | { kind: 'boom'; blast: Blast }
  | { kind: 'calm' }
  | { kind: 'clear' }
);
export interface Replay { chain: Chain; nodes: Node[]; moments: Moment[]; end: number; waves: number }

/** Takt der Wellen: erst gemächlich, dann schneller. */
const beat = (n: number) => Math.max(0.3, 0.43 - n * 0.015);
/** Auslöser derselben Welle starten kurz nacheinander, damit das Auge jeden einzeln sieht. */
const STEP = 0.11;
const STEPS = 0.45;
/** Anteil eines Takts, in dem der Strom läuft. Danach platzt die Welle. */
const RUN = 0.6;
const SPREAD = 0.28;

/**
 * Rechnet die Kette sofort fertig aus und macht daraus einen Ablauf in Wellen: Erst läuft der Strom
 * von allen Teilchen einer Welle los, dann platzt die nächste. Das Ergebnis bleibt das der echten Kette,
 * nur Tempo und Reihenfolge auf dem Bildschirm sind andere.
 */
export function record(options: Omit<ChainOptions, 'listener'>): Replay {
  type Log = { at: number; strom: number } & (
    | { k: 'pop'; q: Popped; arm: Combo[]; jackpot: number }
    | { k: 'finale'; c: Combo; rockets: Rocket[] }
    | { k: 'boom'; b: Blast }
    | { k: 'clear' });
  const log: Log[] = [];
  const last = <K extends Log['k']>(k: K) => { for (let i = log.length - 1; i >= 0; i--) if (log[i]!.k === k) return log[i] as Extract<Log, { k: K }>; return undefined; };
  const chain: Chain = new Chain({
    ...options,
    listener: {
      pop: (q) => log.push({ k: 'pop', at: chain.t, strom: chain.strom, q, arm: [], jackpot: 0 }),
      arm: (c) => last('pop')!.arm.push(c),
      jackpot: (n) => { last('pop')!.jackpot = n; },
      finale: (c) => log.push({ k: 'finale', at: chain.t, strom: chain.strom, c, rockets: [] }),
      shard: (from, to, wait, time, rocket) => { if (rocket) last('finale')!.rockets.push({ from, to: { ...to }, wait, time }); },
      blast: (b) => { if (b.source === 'hole') log.push({ k: 'boom', at: chain.t, strom: chain.strom, b }); },
      clear: () => log.push({ k: 'clear', at: chain.t, strom: chain.strom }),
    },
  });
  chain.advance();

  // Auslöser-Baum. Teilchen platzen nie am selben Ort, darum findet der Ort den Auslöser.
  const nodes: Node[] = [];
  const byPlace = new Map<string, Node>();
  const place = (x: number, y: number) => x + '|' + y;
  let act = 0;
  log.forEach((e) => {
    if (e.k === 'finale') act++;
    if (e.k !== 'pop') return;
    const { from } = e.q;
    const parent = ['spark', 'rocket', 'hole'].includes(from.source) ? null : byPlace.get(place(from.x, from.y)) ?? null;
    // Was die Explosion des Schwarzen Lochs trifft, kommt nach dem Ansaugen.
    const wave = parent ? parent.wave + 1 : from.source === 'hole' && !from.pulled ? 2 : 1;
    const node: Node = { q: e.q, parent, act, wave, start: 0, hit: 0, gain: e.q.strom + e.jackpot };
    nodes.push(node);
    byPlace.set(place(e.q.x, e.q.y), node);
  });
  const pops = log.filter((e) => e.k === 'pop');

  const moments: Moment[] = [];
  let t = 0;
  let waves = 0;
  const popMoment = (n: Node) => { const e = pops[nodes.indexOf(n)]!; moments.push({ t: n.hit, kind: 'pop', node: n, arm: e.arm, jackpot: e.jackpot }); };
  for (let a = 0; a <= act; a++) {
    const mine = nodes.filter((n) => n.act === a);
    let wave = 1;
    if (a > 0) {
      // Auftritt der Kombi: Raketen und Sog behalten ihr eigenes Tempo.
      const f = log.filter((e) => e.k === 'finale')[a - 1]!;
      if (f.k !== 'finale') continue;
      const flying = mine.filter((n) => n.wave === 1);
      t += 0.35;
      // Trifft das Finale nichts mehr, steht danach nichts im Protokoll.
      const next = log[log.indexOf(f) + 1];
      const bonus = (next?.k === 'pop' ? next.strom - next.q.strom : next?.strom ?? chain.strom) - f.strom;
      moments.push({ t, kind: 'finale', combo: f.c, rockets: f.rockets, pulled: flying.filter((n) => n.q.from.pulled), gain: bonus });
      let done = t + 0.3;
      for (const n of flying) {
        n.start = t;
        n.hit = t + (pops[nodes.indexOf(n)]!.at - f.at);
        done = Math.max(done, n.hit + 0.12);
        popMoment(n);
      }
      const own = log.slice(log.indexOf(f) + 1);
      const until = own.findIndex((e) => e.k === 'finale');
      const b = own.slice(0, until < 0 ? undefined : until).find((e) => e.k === 'boom');
      if (b?.k === 'boom') { done = t + (b.at - f.at); moments.push({ t: done, kind: 'boom', blast: b.b }); done += 0.3; }
      moments.push({ t: done, kind: 'calm' });
      t = done;
      wave = 2;
    }
    for (; ; wave++) {
      const group = mine.filter((n) => n.wave === wave);
      if (!group.length) { if (mine.some((n) => n.wave > wave)) continue; break; }
      const length = beat(waves++);
      const causes = [...new Set(group.map((n) => n.parent))];
      const step = Math.min(STEP, STEPS / causes.length);
      causes.forEach((cause, k) => {
        const own = group.filter((n) => n.parent === cause);
        const from = t + k * step;
        moments.push({ t: from, kind: 'wave', cause, wave, length });
        own.forEach((n, i) => {
          n.start = from;
          n.hit = from + length * (RUN + (SPREAD * i) / own.length);
          popMoment(n);
        });
      });
      t += length + step * (causes.length - 1);
    }
  }
  if (chain.cleared) moments.push({ t: t + 0.05, kind: 'clear' });
  moments.sort((a, b) => a.t - b.t);
  return { chain, nodes, moments, end: t, waves };
}

/** Leitungen zu einer Liste geplatzter Teilchen. Was fliegt oder angesaugt wird, braucht keine. */
export function linksOf(popped: Popped[], X: (x: number) => number, Y: (y: number) => number): { q: Popped; link: Link }[] {
  const groups = new Map<string, number>();
  return popped.filter(({ from }) => from.source !== 'rocket' && !(from.source === 'hole' && from.pulled)).map((q) => {
    const key = q.from.x + '|' + q.from.y;
    if (!groups.has(key)) groups.set(key, groups.size);
    return { q, link: { x1: X(q.from.x), y1: Y(q.from.y), x2: X(q.homeX), y2: Y(q.homeY), group: groups.get(key)!, ...(q.from.way ? { way: q.from.way.map((p): [number, number] => [X(p.x), Y(p.y)]) } : {}) } };
  });
}

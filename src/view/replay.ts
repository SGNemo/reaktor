import { COMBOS } from '../content';
import { Chain, type Blast, type ChainOptions, type Combo, type Popped, type Source, type Spawn } from '../core/chain';
import type { Particle } from '../core/field';
import type { Link } from './wiring';

/** Ein geplatztes Teilchen als Knoten im Auslöser-Baum: Wer hat wen gezündet, und wann ist es zu sehen? */
export interface Node {
  q: Popped;
  /** null = Funke oder Kombi. */
  parent: Node | Relay | null;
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
/** Etwas zwischen zwei Teilchen, das selbst explodiert, zum Beispiel ein Kessel. */
export interface Relay { blast: Blast; parent: Node; act: number; wave: number; start: number; hit: number }
export interface Rocket { from: { x: number; y: number }; to: Particle; wait: number; time: number }
export type Moment = { t: number } & (
  | { kind: 'wave'; cause: Node | Relay | null; /** Womit gezündet wurde. */ source: Source; wave: number; length: number }
  | { kind: 'pop'; node: Node; arm: Combo[]; jackpot: number }
  | { kind: 'finale'; combo: Combo; rockets: Rocket[]; pulled: Node[]; gain: number; said: { name: string; data: unknown; at: number }[] }
  | { kind: 'boom'; blast: Blast; i: number }
  | { kind: 'relay'; blast: Blast }
  | { kind: 'special'; name: string; data: unknown; /** So lange läuft der Auftritt. */ time: number }
  | { kind: 'state'; of: 'zone' | 'particle'; id: number; data: Record<string, number> }
  | { kind: 'spawn'; spawn: Spawn }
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
/** Fährt etwas eine Strecke ab, ist es in diesem Teil seines Auftritts unterwegs. Treffer platzen, wenn es vorbeikommt. */
export const RIDE = { from: 0.12, to: 0.88 };
const sourceOf = (n: Node | Relay): Source => ('blast' in n ? n.blast.source : n.q.from.source);

/**
 * Rechnet die Kette sofort fertig aus und macht daraus einen Ablauf in Wellen: Erst läuft der Strom
 * von allen Teilchen einer Welle los, dann platzt die nächste. Das Ergebnis bleibt das der echten Kette,
 * nur Tempo und Reihenfolge auf dem Bildschirm sind andere.
 */
export function record(options: Omit<ChainOptions, 'listener'>, timeOf: (special: string) => number = () => 0): Replay {
  type Side = { at: number } & ({ k: 'special'; name: string; data: unknown } | { k: 'state'; of: 'zone' | 'particle'; id: number; data: Record<string, number> });
  type Log = { at: number; strom: number } & (
    | { k: 'pop'; q: Popped; arm: Combo[]; jackpot: number; side: Side[] }
    | { k: 'finale'; c: Combo; rockets: Rocket[]; side: Side[] }
    | { k: 'boom'; b: Blast }
    | { k: 'relay'; b: Blast }
    | { k: 'spawn'; s: Spawn }
    | { k: 'clear' });
  const log: Log[] = [];
  const last = <K extends Log['k']>(k: K) => { for (let i = log.length - 1; i >= 0; i--) if (log[i]!.k === k) return log[i] as Extract<Log, { k: K }>; return undefined; };
  // Meldungen hängen an dem, was gerade passiert: am letzten Teilchen oder an der Kombi.
  const aside = (s: Side) => { for (let i = log.length - 1; i >= 0; i--) { const e = log[i]!; if (e.k === 'pop' || e.k === 'finale') { e.side.push(s); return; } } early.push(s); };
  const early: Side[] = [];
  const place = (x: number, y: number) => x + '|' + y;
  const chain: Chain = new Chain({
    ...options,
    listener: {
      pop: (q) => log.push({ k: 'pop', at: chain.t, strom: chain.strom, q, arm: [], jackpot: 0, side: [] }),
      arm: (c) => last('pop')!.arm.push(c),
      jackpot: (n) => { last('pop')!.jackpot = n; },
      finale: (c) => log.push({ k: 'finale', at: chain.t, strom: chain.strom, c, rockets: [], side: [] }),
      shard: (from, to, wait, time, rocket) => { if (rocket) { const f = last('finale')!; f.rockets.push({ from, to: { ...to }, wait: wait + chain.t - f.at, time }); } },
      blast: (b) => {
        if (b.via) log.push({ k: 'relay', at: chain.t, strom: chain.strom, b });
        else if (b.source === 'hole' || b.source in COMBOS) log.push({ k: 'boom', at: chain.t, strom: chain.strom, b });
      },
      special: (name, data) => aside({ k: 'special', at: chain.t, name, data }),
      state: (of, id, data) => aside({ k: 'state', at: chain.t, of, id, data }),
      spawn: (s) => log.push({ k: 'spawn', at: chain.t, strom: chain.strom, s: { ...s, p: { ...s.p } } }),
      clear: () => log.push({ k: 'clear', at: chain.t, strom: chain.strom }),
    },
  });
  chain.advance();

  // Auslöser-Baum. Teilchen platzen nie am selben Ort, darum findet der Ort den Auslöser.
  const nodes: Node[] = [];
  const relays: Relay[] = [];
  const byPlace = new Map<string, Node | Relay>();
  /** Neue Teilchen: aus welchem Teilchen, oder zu welcher Kombi und wie viele Sekunden nach ihrem Zünden. */
  const births: { s: Spawn; parent: Node | undefined; act: number; after: number }[] = [];
  const bornOf = new Map<number, Node>();
  let act = 0;
  let began = 0;
  log.forEach((e) => {
    if (e.k === 'finale') { act++; began = e.at; }
    if (e.k === 'spawn') {
      const parent = e.s.from && byPlace.get(place(e.s.from.x, e.s.from.y));
      const node = parent && 'q' in parent ? parent : undefined;
      births.push({ s: e.s, parent: node, act, after: e.at - began });
      if (node) bornOf.set(e.s.p.id, node);
    }
    if (e.k === 'relay') {
      const parent = byPlace.get(place(e.b.via!.x, e.b.via!.y)) as Node;
      const relay: Relay = { blast: e.b, parent, act, wave: parent.wave + 1, start: 0, hit: 0 };
      relays.push(relay);
      byPlace.set(place(e.b.x, e.b.y), relay);
    }
    if (e.k !== 'pop') return;
    const { from } = e.q;
    const parent = ['spark', 'rocket', 'hole'].includes(from.source) || from.source in COMBOS ? null : byPlace.get(place(from.x, from.y)) ?? null;
    // Was die Explosion des Schwarzen Lochs trifft, kommt nach dem Ansaugen.
    let wave = parent ? parent.wave + 1 : from.source === 'hole' && !from.pulled ? 2 : 1;
    // Ein neues Teilchen platzt erst, wenn das alte weg ist.
    const old = bornOf.get(e.q.p.id);
    if (old?.act === act) wave = Math.max(wave, old.wave + 1);
    const node: Node = { q: e.q, parent, act, wave, start: 0, hit: 0, gain: e.q.strom + e.jackpot };
    nodes.push(node);
    byPlace.set(place(e.q.x, e.q.y), node);
  });
  const pops = log.filter((e) => e.k === 'pop');

  const moments: Moment[] = [];
  let t = 0;
  let waves = 0;
  const sides = (list: Side[], at: (s: Side) => number) => {
    for (const s of list) moments.push(s.k === 'special' ? { t: at(s), kind: 'special', name: s.name, data: s.data, time: timeOf(s.name) } : { t: at(s), kind: 'state', of: s.of, id: s.id, data: s.data });
  };
  sides(early, () => 0);
  const late: { n: Node; shows: Side[] }[] = [];
  const showTime = (c: Node | Relay | null) => (c && 'q' in c ? pops[nodes.indexOf(c)]!.side.reduce((m, s) => Math.max(m, s.k === 'special' ? timeOf(s.name) : 0), 0) : 0);
  const popMoment = (n: Node) => {
    const e = pops[nodes.indexOf(n)]!;
    moments.push({ t: n.hit, kind: 'pop', node: n, arm: e.arm, jackpot: e.jackpot });
    // Ein Auftritt mit Dauer beginnt, wenn das Teilchen seinen Strom weitergibt.
    const shows = e.side.filter((s) => s.k === 'special' && timeOf(s.name));
    sides(e.side.filter((s) => !shows.includes(s)), () => n.hit);
    if (shows.length) late.push({ n, shows });
  };
  for (let a = 0; a <= act; a++) {
    const mine = [...nodes, ...relays].filter((n) => n.act === a);
    let wave = 1;
    if (a > 0) {
      // Auftritt der Kombi: Raketen und Sog behalten ihr eigenes Tempo.
      const f = log.filter((e) => e.k === 'finale')[a - 1]!;
      if (f.k !== 'finale') continue;
      const flying = nodes.filter((n) => n.act === a && n.wave === 1);
      t += 0.35;
      const next = log[log.indexOf(f) + 1];
      const bonus = (!next ? chain.strom : next.k === 'pop' ? next.strom - next.q.strom - next.jackpot : next.strom) - f.strom;
      moments.push({ t, kind: 'finale', combo: f.c, rockets: f.rockets, pulled: flying.filter((n) => n.q.from.pulled), gain: bonus, said: f.side.flatMap((s) => (s.k === 'special' ? [{ name: s.name, data: s.data, at: s.at - f.at }] : [])) });
      sides(f.side, (s) => t + (s.at - f.at));
      let done = t + 0.3;
      const own = log.slice(log.indexOf(f) + 1);
      const until = own.findIndex((e) => e.k === 'finale');
      const booms = own.slice(0, until < 0 ? undefined : until).filter((e) => e.k === 'boom');
      for (const n of flying) {
        // Was eine Explosion der Kombi trifft, bekommt erst Strom, wenn sie knallt.
        const cause = n.q.from.pulled ? undefined : booms.find((e) => e.b.x === n.q.from.x && e.b.y === n.q.from.y && e.at <= pops[nodes.indexOf(n)]!.at);
        n.start = t + (cause ? cause.at - f.at : 0);
        n.hit = t + (pops[nodes.indexOf(n)]!.at - f.at);
        done = Math.max(done, n.hit + 0.12);
        popMoment(n);
      }
      booms.forEach((b, i) => {
        const at = t + (b.at - f.at);
        moments.push({ t: at, kind: 'boom', blast: b.b, i });
        done = Math.max(done, at + 0.3);
      });
      for (const b of births) if (b.act === a && !b.parent) moments.push({ t: t + b.after, kind: 'spawn', spawn: b.s });
      moments.push({ t: done, kind: 'calm' });
      t = done;
      wave = 2;
    }
    for (; ; wave++) {
      const group = mine.filter((n) => n.wave === wave);
      if (!group.length) { if (mine.some((n) => n.wave > wave)) continue; break; }
      const causes = [...new Set(group.map((n) => n.parent))];
      const length = Math.max(beat(waves++), ...causes.map(showTime));
      const step = Math.min(STEP, STEPS / causes.length);
      causes.forEach((cause, k) => {
        const own = group.filter((n) => n.parent === cause);
        const from = t + k * step;
        moments.push({ t: from, kind: 'wave', cause, source: sourceOf(own[0]!), wave, length });
        own.forEach((n, i) => {
          n.start = from;
          const share = 'q' in n ? n.q.from.share : undefined;
          n.hit = share === undefined ? from + length * (RUN + (SPREAD * i) / own.length)
            : from + (showTime(cause) || length) * (RIDE.from + (RIDE.to - RIDE.from) * share);
          if ('blast' in n) moments.push({ t: n.hit, kind: 'relay', blast: n.blast });
          else popMoment(n);
        });
      });
      t += length + step * (causes.length - 1);
    }
  }
  for (const { n, shows } of late) {
    const from = Math.min(...[...nodes, ...relays].filter((k) => k.parent === n).map((k) => k.start));
    const at = Number.isFinite(from) ? from : n.hit;
    sides(shows, () => at);
    t = Math.max(t, at + Math.max(...shows.map((s) => (s.k === 'special' ? timeOf(s.name) : 0))));
  }
  // Aus einem Teilchen: sobald es platzt.
  for (const b of births) if (b.parent) moments.push({ t: b.parent.hit, kind: 'spawn', spawn: b.s });
  else if (!b.act) moments.push({ t: Math.min(b.after, t), kind: 'spawn', spawn: b.s });
  if (chain.cleared) moments.push({ t: t + 0.05, kind: 'clear' });
  moments.sort((a, b) => a.t - b.t);
  return { chain, nodes, moments, end: t, waves };
}

/** Leitungen zu einer Liste geplatzter Teilchen. Was fliegt oder angesaugt wird, braucht keine. */
export function linksOf(popped: Popped[], X: (x: number) => number, Y: (y: number) => number): { q: Popped; link: Link }[] {
  const groups = new Map<string, number>();
  return popped.filter(({ from }) => !from.loose && from.source !== 'rocket' && !(from.source === 'hole' && from.pulled)).map((q) => {
    const key = q.from.x + '|' + q.from.y;
    if (!groups.has(key)) groups.set(key, groups.size);
    return { q, link: { x1: X(q.from.x), y1: Y(q.from.y), x2: X(q.homeX), y2: Y(q.homeY), group: groups.get(key)!, ...(q.from.way ? { way: q.from.way.map((p): [number, number] => [X(p.x), Y(p.y)]) } : {}) } };
  });
}

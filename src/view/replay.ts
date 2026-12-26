import { COMBOS } from '../content';
import { Chain, type Blast, type ChainOptions, type Combo, type Popped, type Source, type Spawn } from '../core/chain';
import type { Particle } from '../core/field';
import type { Link } from './wiring';

/** Ein geplatztes Teilchen als Knoten im Auslöser-Baum: Wer hat wen gezündet, und wann ist es zu sehen? */
export interface Node {
  q: Popped;
  /** null = Funke oder Kombi. */
  parent: Node | Relay | null;
  /** 0 = normale Kette, sonst die Nummer der Kombi, die es direkt oder über andere gezündet hat. */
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
  | { kind: 'finale'; combo: Combo; rockets: Rocket[]; pulled: Node[]; gain: number; act: number; said: { name: string; data: unknown; at: number }[] }
  | { kind: 'boom'; blast: Blast; i: number; act: number }
  | { kind: 'relay'; blast: Blast }
  | { kind: 'special'; name: string; data: unknown; /** So lange läuft der Auftritt. */ time: number }
  | { kind: 'state'; of: 'zone' | 'particle'; id: number; data: Record<string, number> }
  | { kind: 'spawn'; spawn: Spawn }
  /** Der Auftritt dieser Kombi ist vorbei. */
  | { kind: 'calm'; act: number }
  | { kind: 'clear' }
);
export interface Replay { chain: Chain; nodes: Node[]; moments: Moment[]; end: number; waves: number; /** So viel schneller läuft eine lange Kette ab, damit sie nicht zu lange dauert. */ pace: number }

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
/** Eine Kombi hält die übrige Kette kurz an, dann läuft alles gleichzeitig weiter. */
const HOLD = 0.3;
/** So viel Zeit liegt mindestens zwischen zwei Kombis, damit man jede erkennt. Trifft eine nichts mehr, reicht ein Blitz. */
const NEXT = 0.7;
const FLASH = 0.3;
/** Takt der Wellen, die eine Kombi auslöst. */
const AFTER = 0.3;
/** Bis hierhin läuft eine Kette in ihrem eigenen Tempo, darüber immer schneller. Länger als LONGEST wird keine. */
const EASY = 3;
const LONGEST = 9;
export const paceOf = (end: number): number => (end <= EASY ? 1 : end / (LONGEST - (LONGEST - EASY) ** 2 / (end - EASY + LONGEST - EASY)));
const sourceOf = (n: Node | Relay): Source => ('blast' in n ? n.blast.source : n.q.from.source);

/**
 * Rechnet die Kette sofort fertig aus und macht daraus einen Ablauf in Wellen: Erst läuft der Strom
 * von allen Teilchen einer Welle los, dann platzt die nächste. Das Ergebnis bleibt das der echten Kette,
 * nur Tempo und Reihenfolge auf dem Bildschirm sind andere.
 */
export function record(options: Omit<ChainOptions, 'listener'>, timeOf: (special: string) => number = () => 0): Replay {
  type Side = { at: number } & ({ k: 'special'; name: string; data: unknown } | { k: 'state'; of: 'zone' | 'particle'; id: number; data: Record<string, number> });
  type Log = { at: number; strom: number; /** Laufende Nummer. */ no: number } & (
    | { k: 'pop'; q: Popped; arm: Combo[]; jackpot: number; side: Side[] }
    | { k: 'finale'; c: Combo; rockets: Rocket[]; side: Side[] }
    | { k: 'boom'; b: Blast; c: Combo | null }
    | { k: 'relay'; b: Blast }
    | { k: 'spawn'; s: Spawn; c: Combo | null }
    | { k: 'clear' });
  const log: Log[] = [];
  const last = <K extends Log['k']>(k: K) => { for (let i = log.length - 1; i >= 0; i--) if (log[i]!.k === k) return log[i] as Extract<Log, { k: K }>; return undefined; };
  // Meldungen hängen an dem, was gerade passiert: an der Kombi, die sie selbst schickt, sonst am letzten Teilchen.
  const aside = (e: Side) => {
    const { combo, direct } = chain.stage;
    const own = combo && direct ? log.find((l) => l.k === 'finale' && l.c === combo) : undefined;
    const at = own ?? log.findLast((l) => l.k === 'pop' || l.k === 'finale');
    if (at && 'side' in at) at.side.push(e); else early.push(e);
  };
  const early: Side[] = [];
  const place = (x: number, y: number) => x + '|' + y;
  const chain: Chain = new Chain({
    ...options,
    listener: {
      pop: (q) => log.push({ k: 'pop', at: chain.t, strom: chain.strom, no: log.length, q, arm: [], jackpot: 0, side: [] }),
      arm: (c) => last('pop')!.arm.push(c),
      jackpot: (n) => { last('pop')!.jackpot = n; },
      finale: (c) => log.push({ k: 'finale', at: chain.t, strom: chain.strom, no: log.length, c, rockets: [], side: [] }),
      shard: (from, to, wait, time, rocket) => { if (rocket) { const f = last('finale')!; f.rockets.push({ from, to: { ...to }, wait: wait + chain.t - f.at, time }); } },
      blast: (b) => {
        if (b.via) log.push({ k: 'relay', at: chain.t, strom: chain.strom, no: log.length, b });
        else if (b.source === 'hole' || b.source in COMBOS) log.push({ k: 'boom', at: chain.t, strom: chain.strom, no: log.length, b, c: chain.stage.combo });
      },
      special: (name, data) => aside({ k: 'special', at: chain.t, name, data }),
      state: (of, id, data) => aside({ k: 'state', at: chain.t, of, id, data }),
      spawn: (s) => log.push({ k: 'spawn', at: chain.t, strom: chain.strom, no: log.length, s: { ...s, p: { ...s.p } }, c: chain.stage.direct ? chain.stage.combo : null }),
      clear: () => log.push({ k: 'clear', at: chain.t, strom: chain.strom, no: log.length }),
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
  const finales = log.filter((e) => e.k === 'finale');
  const actOf = (c: Combo | null) => (c ? finales.findIndex((f) => f.c === c) + 1 : 0);
  log.forEach((e) => {
    if (e.k === 'spawn') {
      const parent = e.s.from && byPlace.get(place(e.s.from.x, e.s.from.y));
      const node = parent && 'q' in parent ? parent : undefined;
      const act = actOf(e.c);
      births.push({ s: e.s, parent: node, act, after: e.at - (act ? finales[act - 1]!.at : 0) });
      if (node) bornOf.set(e.s.p.id, node);
    }
    if (e.k === 'relay') {
      const parent = byPlace.get(place(e.b.via!.x, e.b.via!.y)) as Node;
      const relay: Relay = { blast: e.b, parent, act: parent.act, wave: parent.wave + 1, start: 0, hit: 0 };
      relays.push(relay);
      byPlace.set(place(e.b.x, e.b.y), relay);
    }
    if (e.k !== 'pop') return;
    const { from } = e.q;
    const parent = ['spark', 'rocket', 'hole'].includes(from.source) || from.source in COMBOS ? null : byPlace.get(place(from.x, from.y)) ?? null;
    let wave = parent ? parent.wave + 1 : 1;
    // Ein neues Teilchen platzt erst, wenn das alte weg ist.
    const act = actOf(e.q.act);
    const old = bornOf.get(e.q.p.id);
    if (old?.act === act) wave = Math.max(wave, old.wave + 1);
    const node: Node = { q: e.q, parent, act, wave, start: 0, hit: 0, gain: e.q.strom + e.jackpot };
    nodes.push(node);
    byPlace.set(place(e.q.x, e.q.y), node);
  });
  const pops = log.filter((e) => e.k === 'pop');

  const moments: Moment[] = [];
  const popOf = new Map(nodes.map((n, i) => [n, pops[i]!]));
  const showTime = (c: Node | Relay | null) => (c && 'q' in c ? popOf.get(c)!.side.reduce((m, s) => Math.max(m, s.k === 'special' ? timeOf(s.name) : 0), 0) : 0);
  /** Wer wann auslöst. Die Zeiten stehen erst fest, wenn alle Kombis ihren Platz haben. */
  const calls: { from: number; cause: Node | Relay | null; source: Source; wave: number; length: number; act: number }[] = [];
  /** Lässt cause zum Zeitpunkt from los: Der Strom läuft zu allen in own, dann platzen sie. */
  const call = (own: (Node | Relay)[], cause: Node | Relay | null, from: number, length: number) => {
    calls.push({ from, cause, source: sourceOf(own[0]!), wave: own[0]!.wave, length, act: own[0]!.act });
    own.forEach((n, i) => {
      n.start = from;
      const share = 'q' in n ? n.q.from.share : undefined;
      n.hit = share === undefined ? from + length * (RUN + (SPREAD * i) / own.length)
        : from + (showTime(cause) || length) * (RIDE.from + (RIDE.to - RIDE.from) * share);
    });
  };
  const all = [...nodes, ...relays];
  const kids = (list: (Node | Relay)[]) => [...new Set(list.map((n) => n.parent))].map((cause) => ({ cause, own: list.filter((n) => n.parent === cause) }));

  // Normale Kette: Welle für Welle, alle im selben Takt.
  let t = 0;
  let waves = 0;
  const normal = all.filter((n) => !n.act);
  for (let wave = 1; wave <= Math.max(0, ...normal.map((n) => n.wave)); wave++) {
    const groups = kids(normal.filter((n) => n.wave === wave));
    if (!groups.length) continue;
    const length = Math.max(beat(waves++), ...groups.map((g) => showTime(g.cause)));
    const step = Math.min(STEP, STEPS / groups.length);
    groups.forEach((g, k) => call(g.own, g.cause, t + k * step, length));
    t += length + step * (groups.length - 1);
  }

  // Kombis: Jede zündet, sobald alles zu sehen war, was vor ihr geplatzt ist. Danach läuft sie neben der übrigen Kette her.
  const acts: { f: (typeof finales)[number]; at: number; done: number }[] = [];
  finales.forEach((f, k) => {
    const act = k + 1;
    const mine = all.filter((n) => n.act === act);
    const before = nodes.filter((n) => popOf.get(n)!.no < f.no);
    const last = acts[k - 1];
    const at = Math.max(0.35 + Math.max(0, ...before.map((n) => n.hit)), last ? last.at + (last.f.c.dry ? FLASH : NEXT) : 0);
    if (mine.length) {
      for (const n of normal) if (n.start >= at) { n.start += HOLD; n.hit += HOLD; }
      for (const c of calls) if (!c.act && c.from >= at) c.from += HOLD;
      if (t > at) t += HOLD;
    }
    const mineBooms = log.filter((e) => e.k === 'boom' && e.c === f.c) as Extract<Log, { k: 'boom' }>[];
    let done = at + FLASH;
    // Raketen, Sog und alles andere, was die Kombi selbst trifft, behält sein eigenes Tempo.
    for (const n of mine) {
      if (n.parent || !('q' in n)) continue;
      // Was eine Explosion der Kombi trifft, bekommt erst Strom, wenn sie knallt.
      const e = popOf.get(n)!;
      const cause = n.q.from.pulled ? undefined : mineBooms.find((b) => b.b.x === n.q.from.x && b.b.y === n.q.from.y && b.at <= e.at);
      n.start = at + (cause ? cause.at - f.at : 0);
      n.hit = at + (e.at - f.at);
      done = Math.max(done, n.hit + 0.12);
    }
    mineBooms.forEach((b, i) => {
      const hit = at + (b.at - f.at);
      moments.push({ t: hit, kind: 'boom', blast: b.b, i, act });
      done = Math.max(done, hit + 0.3);
    });
    for (let wave = 2; wave <= Math.max(0, ...mine.map((n) => n.wave)); wave++)
      for (const { cause, own } of kids(mine.filter((n) => n.wave === wave && n.parent))) {
        const old = own.map((n) => ('q' in n ? bornOf.get(n.q.p.id)?.hit ?? 0 : 0));
        call(own, cause, Math.max(cause!.hit + 0.05, ...old), Math.max(AFTER, showTime(cause)));
      }
    acts.push({ f, at, done });
  });

  // Alles hat seine Zeit, jetzt die Momente.
  const sides = (list: Side[], at: (s: Side) => number) => {
    for (const s of list) moments.push(s.k === 'special' ? { t: at(s), kind: 'special', name: s.name, data: s.data, time: timeOf(s.name) } : { t: at(s), kind: 'state', of: s.of, id: s.id, data: s.data });
  };
  sides(early, () => 0);
  for (const { from, act: _, ...c } of calls) moments.push({ t: from, kind: 'wave', ...c });
  for (const r of relays) moments.push({ t: r.hit, kind: 'relay', blast: r.blast });
  acts.forEach(({ f, at, done }, k) => {
    const act = k + 1;
    const pulled = nodes.filter((n) => n.act === act && !n.parent && n.q.from.pulled);
    moments.push({ t: at, kind: 'finale', combo: f.c, rockets: f.rockets, pulled, gain: f.c.gain ?? 0, act, said: f.side.flatMap((s) => (s.k === 'special' ? [{ name: s.name, data: s.data, at: s.at - f.at }] : [])) });
    sides(f.side, (s) => at + (s.at - f.at));
    moments.push({ t: done, kind: 'calm', act });
    t = Math.max(t, done);
  });
  for (const n of nodes) {
    const e = popOf.get(n)!;
    moments.push({ t: n.hit, kind: 'pop', node: n, arm: e.arm, jackpot: e.jackpot });
    t = Math.max(t, n.hit + 0.12);
    // Ein Auftritt mit Dauer beginnt, wenn das Teilchen seinen Strom weitergibt.
    const shows = e.side.filter((s) => s.k === 'special' && timeOf(s.name));
    sides(e.side.filter((s) => !shows.includes(s)), () => n.hit);
    if (!shows.length) continue;
    const from = Math.min(...all.filter((k) => k.parent === n).map((k) => k.start));
    const at = Number.isFinite(from) ? from : n.hit;
    sides(shows, () => at);
    t = Math.max(t, at + Math.max(...shows.map((s) => (s.k === 'special' ? timeOf(s.name) : 0))));
  }
  // Aus einem Teilchen: sobald es platzt.
  for (const b of births) moments.push({ t: b.parent ? b.parent.hit : b.act ? acts[b.act - 1]!.at + b.after : Math.min(b.after, t), kind: 'spawn', spawn: b.s });
  if (chain.cleared) moments.push({ t: t + 0.05, kind: 'clear' });
  moments.sort((a, b) => a.t - b.t);
  return { chain, nodes, moments, end: t, waves, pace: paceOf(t) };
}

/** Ab so vielen Gliedern oder Teilchen im Feld zeichnet das Bild nur noch den Hauptweg groß. */
export const CROWD = 100;
/** Hauptweg: alles in kurzen Ketten, in langen nur, was selbst noch mehrere andere auslöst. */
export function mainPath(nodes: readonly Node[]): Set<Node> {
  if (nodes.length <= CROWD) return new Set(nodes);
  const after = new Map<Node, number>();
  for (const n of nodes) for (let up = n.parent; up; up = up.parent) if ('q' in up) after.set(up, (after.get(up) ?? 0) + 1);
  return new Set(nodes.filter((n) => (after.get(n) ?? 0) >= 3));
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

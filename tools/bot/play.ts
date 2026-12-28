// Der Bot: spielt ganze Spiele durch und rechnet die echte Spielzeit mit.
import type { Chain } from '../../src/core/chain';
import type { Stats } from '../../src/core/game';
import { makeRng, type Rng } from '../../src/core/rng';
import type { Welt } from './welt';

/** aims = wie viele Stellen pro Funke probiert werden. */
export const STYLES = { blind: 1, locker: 8, gut: 24 } as const;
export type Style = keyof typeof STYLES;

/** Sekunden, die ein Mensch neben der Kette braucht. */
export const HUMAN = {
  aim: 3.5, run: 2.5, shop: 4, buy: 2.5,
  /** So lange schaut man einer Kette zu, dann spult man vor (Tempo aus director.ts). */
  patience: 7, fast: 3.2,
};
export const watched = (s: number): number => Math.min(s, HUMAN.patience) + Math.max(0, s - HUMAN.patience) / HUMAN.fast;

export const quantile = (a: readonly number[], p = 0.5) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;

export interface Shot { chain: Chain; strom: number; length: number; hand: number; seconds: number; cleared: boolean; lied: boolean; fired: readonly string[] }

export function shoot(w: Welt, f: ReturnType<Welt['field']>, st: Stats, aims: number, rng: Rng): Shot {
  let best: { v: number; x: number; y: number; p: Chain } | undefined;
  for (let i = 0; i < aims; i++) {
    const at = f.ps[Math.floor(rng() * f.ps.length)]!;
    const x = at.x + (rng() - 0.5) * 90;
    const y = at.y + (rng() - 0.5) * 90;
    const p = w.aim(f, st, x, y);
    // "+ ???" macht neugierig.
    const v = p.sure * (p.hasUnknown ? 1.6 : 1);
    if (!best || v > best.v) best = { v, x, y, p };
  }
  const { x, y, p } = best!;
  const hand = f.ps.length;
  const { chain: c, seconds } = w.fire(f, st, x, y, rng);
  return { chain: c, strom: c.strom, length: c.length, hand, seconds: watched(seconds), cleared: c.cleared, lied: c.sure < p.sure || c.length < p.length, fired: c.fired };
}

/** Mittlerer Strom pro Run bei festen Werten, immer auf denselben Feldern (dadurch gut vergleichbar). */
export function income(w: Welt, st: Stats, aims: number, runs: number, seed = 1): number {
  return trial(w, st, aims, runs, seed).sum;
}
/** Wie income, dazu Strom pro Minute und Anteil der Funken, die das Feld leeren. */
export function trial(w: Welt, st: Stats, aims: number, runs: number, seed = 1): { sum: number; perMinute: number; cleared: number } {
  let sum = 0;
  let seconds = 0;
  let cleared = 0;
  let shots = 0;
  for (let i = 0; i < runs; i++) {
    const rng = makeRng(seed * 1000 + i);
    const f = w.field(st, rng);
    for (let left = st.sparks; left > 0; left--) {
      const s = shoot(w, f, st, aims, rng);
      if (w.back(f, st, s.cleared)) left++;
      shots++;
      sum += s.strom;
      seconds += s.seconds + HUMAN.aim;
      cleared += s.cleared ? 1 : 0;
      w.refill(f, st, rng);
    }
  }
  return { sum: sum / runs, perMinute: (sum / (seconds + runs * HUMAN.run)) * 60, cleared: cleared / shots };
}

export interface RunLog { quarter: number; start: number; seconds: number; sum: number; shots: number; length: number; hand: number; cleared: number; /** Garantierter Strom ohne Glück. */ sure: number; jackpots: number; combos: number; bought: string[] }
export interface GameLog { runs: RunLog[]; shots: number; tooHigh: number; done: boolean; seconds: number; found: string[]; /** Alles Neue: Kombi, Art, Viertel, Skill mit neuer Wirkung. at = Sekunde im Spiel. */ news: { at: number; quarter: number; id: string }[] }

/**
 * Kaufweisen:
 * billig  nimmt immer das Billigste (so kaufen die meisten)
 * klug    nimmt, was sich am schnellsten bezahlt macht, und spart auch mal darauf
 * sparer  spart auf das Teuerste, das in Reichweite ist
 * zufall  kauft irgendetwas
 */
export const BUYERS = ['billig', 'klug', 'sparer', 'zufall'] as const;
export type Buyer = (typeof BUYERS)[number];

class Shopper {
  private gain = new Map<string, number>();
  private plan: string | null = null;
  private at = -1;
  constructor(private w: Welt, private how: Buyer, private rng: Rng) {}

  /** Nächster Kauf oder null, wenn gewartet wird. perRun = Strom pro Run zuletzt. */
  pick(perRun: number): string | null {
    const { w, rng } = this;
    const open = w.open().map((id) => ({ id, cost: w.cost(id) })).sort((a, b) => a.cost - b.cost);
    const can = open.filter((o) => o.cost <= w.cash());
    if (this.how === 'klug') return this.smart(open, perRun);
    if (!can.length) return null;
    if (this.how === 'billig') return can[0]!.id;
    if (this.how === 'zufall') return can[Math.floor(rng() * can.length)]!.id;
    const near = open.filter((o) => o.cost <= w.cash() + perRun * 3);
    const top = near[near.length - 1]!;
    return top.cost <= w.cash() ? top.id : null;
  }

  private smart(open: { id: string; cost: number }[], perRun: number): string | null {
    const { w } = this;
    if (!open.length) return null;
    if (this.at !== w.quarter()) { this.at = w.quarter(); this.gain.clear(); this.plan = null; }
    if (!this.plan || !open.some((o) => o.id === this.plan)) {
      let base = 0;
      let best = Infinity;
      for (const o of open) {
        if (o.cost > w.cash() + perRun * 6) continue;
        let g = this.gain.get(o.id);
        if (g === undefined) {
          base ||= income(w, w.stats(), 3, 5);
          g = income(w, w.statsWith(o.id, 1), 3, 5) / base - 1;
          this.gain.set(o.id, g);
        }
        // Runs, bis der Skill sein Geld wieder drin hat, plus Runs, die man noch sparen muss.
        const wait = Math.max(0, o.cost - w.cash()) / perRun;
        const score = o.cost / perRun / Math.max(0.004, g) + wait * 10;
        if (score < best) { best = score; this.plan = o.id; }
      }
    }
    if (!this.plan || w.cost(this.plan) > w.cash()) return null;
    const id = this.plan;
    this.plan = null;
    return id;
  }
}

export interface PlayOptions { seed: number; aims: number; buyer: Buyer; maxHours?: number; onBuy?: (id: string, cost: number) => void; onQuarterEnd?: (w: Welt, q: number) => void }

export function playGame(w: Welt, o: PlayOptions): GameLog {
  const rng = makeRng(o.seed);
  const shop = new Shopper(w, o.buyer, makeRng(o.seed + 7777));
  const out: GameLog = { runs: [], shots: 0, tooHigh: 0, done: false, seconds: 0, found: [], news: [] };
  const known = new Set<string>();
  const recent: number[] = [];
  let st = w.stats();
  while (out.seconds < (o.maxHours ?? 40) * 3600) {
    const f = w.field(st, rng);
    const log: RunLog = { quarter: w.quarter(), start: out.seconds, seconds: HUMAN.run, sum: 0, shots: 0, length: 0, hand: 0, cleared: 0, sure: 0, jackpots: 0, combos: 0, bought: [] };
    for (let left = st.sparks; left > 0; left--) {
      const s = shoot(w, f, st, o.aims, rng);
      if (w.back(f, st, s.cleared)) left++;
      log.shots++;
      log.sum += s.strom;
      log.sure += s.chain.sure;
      log.jackpots += s.chain.jackpots;
      log.combos += s.fired.length;
      log.length += s.length;
      log.hand += s.hand;
      log.cleared += s.cleared ? 1 : 0;
      log.seconds += s.seconds + HUMAN.aim;
      out.shots++;
      if (s.lied) out.tooHigh++;
      w.discover(s.fired);
      for (const id of s.fired) if (!out.found.includes(id)) out.found.push(id);
      w.bank(s.chain);
      w.refill(f, st, rng);
    }
    w.endRun(log.sum);
    recent.push(log.sum);
    if (recent.length > 5) recent.shift();
    const perRun = recent.reduce((a, b) => a + b, 0) / recent.length;
    let end = false;
    if (w.progress() >= 1) {
      o.onQuarterEnd?.(w, w.quarter());
      end = !w.next();
      st = w.stats();
    }
    for (let id = end ? null : shop.pick(perRun); id; id = shop.pick(perRun)) {
      const cost = w.cost(id);
      if (!w.buy(id)) break;
      log.bought.push(id);
      o.onBuy?.(id, cost);
    }
    if (log.bought.length) {
      log.seconds += HUMAN.shop + log.bought.length * HUMAN.buy;
    }
    // Auch ein neues Haus ändert die Werte.
    st = w.stats();
    w.idle(log.seconds);
    out.seconds += log.seconds;
    out.runs.push(log);
    for (const id of [...out.found, ...log.bought.filter((x) => w.fresh(x)), `viertel ${w.quarter()}`]) {
      if (known.has(id)) continue;
      known.add(id);
      out.news.push({ at: out.seconds, quarter: log.quarter, id });
    }
    if (end) { out.done = true; break; }
  }
  return out;
}

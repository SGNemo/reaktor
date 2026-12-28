// Probebaum: 7 erfundene Viertel, deren Preise nur aus der Zielkurve kommen.
// Prüft, ob Kurve und Preisformel zusammen aufgehen, auch ohne echten Content.
import { predict, type Chain } from '../../src/core/chain';
import { fieldSize, makeField, refill, sparkBack, type Field } from '../../src/core/field';
import type { ComboId, Stats } from '../../src/core/game';
import type { Rng } from '../../src/core/rng';
import { BASE } from '../../src/data/balance';
import { show } from './spiel';
import type { Shown, Tune, Welt } from './welt';
import { growFor, phase, roundPrice, ZIELE } from './ziel';

type Key = keyof Stats;
interface Skill { id: string; quarter: number; max: number; cost: number; grow: number; mul?: Partial<Record<Key, number>>; add?: Partial<Record<Key, number>> }

const HAND = [[25, 50], [45, 60], [55, 70], [65, 80], [75, 90], [80, 95], [90, 100]] as const;

function build(): Skill[] {
  const out: Skill[] = [];
  ZIELE.forEach((_, i) => {
    const p = phase(i);
    const add = (id: string, from: number, to: number, max: number, effect: Pick<Skill, 'mul' | 'add'>) =>
      out.push({ id: `${id}${i + 1}`, quarter: i, max, cost: roundPrice(p.price(from)), grow: growFor(i, from, to, max), ...effect } as Skill);
    const n = ZIELE[i]!.levels;
    const hand = (HAND[i]![1] - HAND[i]![0]) / 5;
    add('feld', 0.1, 0.9, 5, { add: { hand } });
    add('welle', 0.05, 0.8, i ? 3 : 4, { mul: { blast: i ? 1.012 : 1.03 } });
    add('gold', 0.2, 0.95, 4, { add: { gold: 0.006 } });
    add('funke', 0, 0.7, 4, { mul: { spark: 1.08 } });
    if (i === 0) {
      add('splitter', 0.15, 0.15, 1, { add: { share_s: 0.07 } });
      add('magnet', 0.4, 0.4, 1, { add: { share_m: 0.06 } });
      add('volt', 0.1, 1, 5, { mul: { volt: 1.08 } });
      add('brocken', 0.3, 0.9, 4, { mul: { brock: 1.04 } });
    } else {
      add('volt', 0, 1, 10, { mul: { volt: 1.06 } });
      add('wert', 0.1, 0.9, 8, { mul: { volt: 1.06 } });
      add('kette', 0.2, 0.8, n - 34, { mul: { volt: 1.06 } });
    }
    if (i === 1 || i === 4) add('extra', 0.5, 0.5, 1, { add: { sparks: 1 } });
  });
  return out;
}

export class Probe implements Welt {
  readonly quarters = ZIELE.map((z) => z.name);
  readonly levels = ZIELE.map((z) => z.levels);
  private q = 0;
  private money = 0;
  private here = 0;
  private own = new Map<string, number>();
  private found: ComboId[] = [];
  private skills = build();
  private byId = new Map(this.skills.map((s) => [s.id, s]));
  private idleRate = 0;
  private tunes: Tune[] = ZIELE.map((_, i) => ({ base: 2 ** i, goal: phase(i).goal, price: 1, idle: phase(i).idle }));

  tune(q: number, t: Tune): void { this.tunes[q] = t; }
  tuning(q: number): Tune { return this.tunes[q]!; }
  treeCost(q: number): number {
    return this.skills.filter((s) => s.quarter === q).reduce((sum, s) => { for (let k = 0; k < s.max; k++) sum += s.cost * s.grow ** k; return sum; }, 0);
  }
  quarter(): number { return this.q; }
  progress(): number { return this.here / this.tunes[this.q]!.goal; }
  next(): boolean {
    if (this.q + 1 >= this.quarters.length) return false;
    this.idleRate += this.tunes[this.q]!.idle;
    this.q++;
    this.here = 0;
    return true;
  }
  cash(): number { return this.money; }
  bank(c: Chain): void { this.money += c.strom; this.here += c.strom; }
  idle(seconds: number): void { this.money += this.idleRate * seconds; }
  discover(ids: readonly string[]): void { for (const id of ids as ComboId[]) if (!this.found.includes(id)) this.found.push(id); }
  open(): string[] { return this.skills.filter((s) => s.quarter <= this.q && this.level(s.id) < s.max).map((s) => s.id); }
  owned(): [string, number][] { return [...this.own]; }
  private level(id: string): number { return this.own.get(id) ?? 0; }
  cost(id: string): number { const s = this.byId.get(id)!; return roundPrice(s.cost * s.grow ** this.level(id) * this.tunes[s.quarter]!.price); }
  buy(id: string): boolean {
    const c = this.cost(id);
    if (c > this.money) return false;
    this.money -= c;
    this.own.set(id, this.level(id) + 1);
    return true;
  }
  stats(): Stats { return this.sum(this.own); }
  statsWith(id: string, delta: number): Stats {
    const own = new Map(this.own);
    own.set(id, this.level(id) + delta);
    return this.sum(own);
  }
  private sum(own: Map<string, number>): Stats {
    const st: Stats = { ...BASE, hand: HAND[this.q]![0] };
    st.volt = this.tunes[this.q]!.base;
    for (const s of this.skills) {
      const n = own.get(s.id) ?? 0;
      if (!n) continue;
      if (s.add?.hand && s.quarter !== this.q) continue;
      for (const [k, v] of Object.entries(s.mul ?? {})) st[k as Key] *= v ** n;
      for (const [k, v] of Object.entries(s.add ?? {})) st[k as Key] += v * n;
    }
    st.area = st.hand * 16800;
    return st;
  }
  fresh(): boolean { return false; }
  switches(): string[] { return []; }
  statsPlugged(): Stats { return this.stats(); }
  endRun(): void {}
  field(st: Stats, rng: Rng): Field { const { w, h } = fieldSize(1.7, st.area); return makeField(st, w, h, rng); }
  refill(f: Field, st: Stats, rng: Rng): void { refill(f, st, rng); }
  back(f: Field, st: Stats, cleared: boolean): boolean { return sparkBack(f, st, cleared); }
  aim(f: Field, st: Stats, x: number, y: number): Chain { return predict(f, st, this.found, x, y); }
  fire(f: Field, st: Stats, x: number, y: number, rng: Rng): Shown { return show(f, st, this.found, x, y, rng); }
}

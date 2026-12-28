// Das echte Spiel aus Sicht des Bots. Kennt keine einzelnen Skills, neuer Inhalt läuft ohne Änderung mit.
import { QUARTER_IDS, QUARTERS, SKILLS, type ComboId, type SkillId } from '../../src/content';
import { SPECIAL_LOOKS } from '../../src/content/looks';
import { predict, type Chain } from '../../src/core/chain';
import { fieldSize, makeField, refill, sparkBack, type Field } from '../../src/core/field';
import { buy, costOf, finishRun, goalOf, idleRate, isOpen, level, maxLevel, newGame, nextQuarter, quarterTotal, stats, travel, type GameState, type Stats } from '../../src/core/game';
import { BASE, type Stat } from '../../src/data/balance';
import { bank } from '../../src/core/wishes';
import type { Rng } from '../../src/core/rng';
import { record } from '../../src/view/replay';
import type { Shown, Tune, Welt } from './welt';

export const quarterOf = (id: SkillId): number => Math.max(0, QUARTER_IDS.indexOf(SKILLS[id]!.quarter ?? QUARTER_IDS[0]!));

export class Spiel implements Welt {
  readonly quarters = QUARTER_IDS.map((id) => QUARTERS[id].name);
  readonly levels = QUARTER_IDS.map((_, q) => Object.keys(SKILLS).filter((id) => quarterOf(id) === q).reduce((s, id) => s + maxLevel(id), 0));
  private g: GameState = newGame();

  quarter(): number { return QUARTER_IDS.indexOf(this.g.quarter); }
  progress(): number { return quarterTotal(this.g, this.g.quarter) / goalOf(this.g.quarter); }
  next(): boolean { const id = nextQuarter(this.g.quarter); return !!id && travel(this.g, id); }
  tuning(q: number): Tune {
    const id = QUARTER_IDS[q]!;
    return { base: QUARTERS[id].mul?.volt ?? 1, goal: goalOf(id), price: 1, idle: QUARTERS[id].idle };
  }
  tune(q: number, t: Tune): void {
    const d = QUARTERS[QUARTER_IDS[q]!];
    const k = t.goal / d.goals[d.goals.length - 1]!;
    d.goals = d.goals.map((x) => x * k);
    d.wishes = d.wishes.map((w) => ({ ...w, reward: w.reward * k }));
    d.mul = { ...d.mul, volt: t.base };
    d.idle = t.idle;
    for (const [id, s] of Object.entries(SKILLS)) if (quarterOf(id) === q) s.cost *= t.price;
  }
  treeCost(q: number): number {
    let sum = 0;
    for (const id of Object.keys(SKILLS)) if (quarterOf(id) === q) for (let lv = 0; lv < maxLevel(id); lv++) sum += costOf({ own: { [id]: lv } }, id);
    return sum;
  }
  cash(): number { return this.g.strom; }
  bank(c: Chain): void { bank(this.g, c); }
  idle(seconds: number): void { this.g.strom += idleRate(this.g) * seconds; }
  discover(ids: readonly string[]): void { for (const id of ids as ComboId[]) if (!this.g.found.includes(id)) this.g.found.push(id); }
  open(): string[] { return Object.keys(SKILLS).filter((id) => isOpen(this.g, id)); }
  owned(): [string, number][] { return Object.entries(this.g.own); }
  cost(id: string): number { return costOf(this.g, id); }
  buy(id: string): boolean { return buy(this.g, id); }
  stats(): Stats { return stats(this.g); }
  statsWith(id: string, delta: number): Stats {
    const isSwitch = SKILLS[id]!.switch && delta > 0;
    return stats({ ...this.g, own: { ...this.g.own, [id]: level(this.g, id) + delta }, plugged: isSwitch ? [...this.g.plugged, id] : this.g.plugged });
  }
  fresh(id: string): boolean {
    const s = SKILLS[id]!;
    if (s.switch || s.unlocks || s.add?.slots || s.add?.mix) return true;
    // Sonst: ein einmaliger Skill, der etwas einschaltet oder verdoppelt, was es vorher so nicht gab. Größer, stärker, mehr zählt nicht.
    // Die Liste am Ende sind Skills, denen man das an den Zahlen nicht ansieht.
    return maxLevel(id) === 1 && !s.combo && Object.keys(s.set ?? {}).some((k) => (BASE[k as Stat] ?? 0) <= 2) || ['rausch', 'atem1', 'zurueck', 'disco_x', 'akku_x'].includes(id);
  }
  switches(): string[] { return Object.keys(SKILLS).filter((id) => SKILLS[id]!.switch && quarterOf(id) <= this.quarter()); }
  statsPlugged(id: string | null, later = 0): Stats { return stats({ ...this.g, run: this.g.run + later, own: id ? { ...this.g.own, [id]: 1 } : this.g.own, plugged: id ? [id] : [] }); }
  endRun(sum: number): void { finishRun(this.g, sum); }
  field(st: Stats, rng: Rng): Field { const { w, h } = fieldSize(1.7, st.area); return makeField(st, w, h, rng, this.g.quarter); }
  refill(f: Field, st: Stats, rng: Rng): void { refill(f, st, rng); }
  back(f: Field, st: Stats, cleared: boolean): boolean { return sparkBack(f, st, cleared); }
  aim(f: Field, st: Stats, x: number, y: number): Chain { return predict(f, st, this.g.found, x, y); }
  fire(f: Field, st: Stats, x: number, y: number, rng: Rng): Shown { return show(f, st, this.g.found, x, y, rng); }
}

/** Echte Kette samt ihrer Dauer auf dem Bildschirm: Wiedergabe, Zeitlupe der Kombis, Schlusslicht. */
export function show(f: Field, st: Stats, known: readonly ComboId[], x: number, y: number, rng: Rng): Shown {
  const r = record({ field: f, stats: st, known: [...known], x, y, rng }, (name) => SPECIAL_LOOKS[name]?.time ?? 0);
  return { chain: r.chain, seconds: r.end / r.pace + r.moments.filter((m) => m.kind === 'finale' && !m.combo.dry).length * 0.13 + 0.2 + Math.min(0.6, 0.3 + r.chain.length * 0.012) };
}

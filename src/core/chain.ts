import { COMBOS, KINDS, RULES } from '../data/balance';
import type { Field, Kind, Particle } from './field';
import type { ComboId, Stats } from './game';
import type { Rng } from './rng';

export interface Combo { id: ComboId; x: number; y: number }
export interface Blast { x: number; y: number; r: number; source: 'spark' | 'hole' | Kind }
/** Wer hat gezündet, und wo lag das Teilchen vorher? Nur zum Zeichnen der Leitungen. */
export interface Origin { x: number; y: number; source: Blast['source'] | 'rocket'; pulled: boolean }
export interface Popped { p: Particle; x: number; y: number; homeX: number; homeY: number; from: Origin; order: number; strom: number; gold: boolean }

/** Meldungen an Grafik und Ton. Sie dürfen am Ergebnis nichts ändern. */
export interface ChainListener {
  blast?(b: Blast): void;
  /** Getroffen: Der Strom läuft los und kommt nach time Sekunden an, dann platzt das Teilchen. */
  hit?(p: Particle, from: Origin, time: number): void;
  pop?(p: Popped): void;
  shard?(from: { x: number; y: number }, to: Particle, wait: number, time: number, rocket: boolean): void;
  pull?(p: Particle, to: { x: number; y: number }, time: number, hole: boolean): void;
  arm?(c: Combo): void;
  finale?(c: Combo): void;
  jackpot?(strom: number, at: Popped): void;
  clear?(): void;
}

/** Eigene Feldregel eines Viertels, zum Beispiel Wasser im Hafen. Die Altstadt hat keine. */
export interface QuarterRule {
  onPop?(chain: Chain, p: Popped): void;
}

export interface ChainOptions {
  particles: Particle[];
  stats: Stats;
  /** Entdeckte Kombis. */
  known: readonly ComboId[];
  x: number;
  y: number;
  /** Fehlt der Zufall, ist es die Vorschau: kein Glück, unbekannte Kombis werden nur gemeldet. */
  rng?: Rng;
  listener?: ChainListener;
  rule?: QuarterRule;
}

type Event = { t: number; run: () => void };

/**
 * Die eine Kettenreaktion für Spiel, Vorschau und Bot.
 * Kombis zünden erst, wenn die normale Kette durch ist, bekannte vor unbekannten.
 * Dadurch ist die Vorschau ein Anfangsstück der echten Kette und nie zu hoch.
 */
export class Chain {
  readonly st: Stats;
  t = 0;
  length = 0;
  popped: Popped[] = [];
  fired: ComboId[] = [];
  hasUnknown = false;
  cleared = false;
  done = false;
  private raw = 0;
  private luck = 0;
  private golds = 0;
  private events: Event[] = [];
  private waiting: Combo[] = [];
  private origins = new Map<number, Origin>();

  constructor(private o: ChainOptions) {
    this.st = o.stats;
    this.explode(0, { x: o.x, y: o.y, r: RULES.sparkRadius * this.st.spark, source: 'spark' });
  }

  /** Garantierter Strom, ohne Glück. */
  get sure(): number {
    return this.raw + (this.cleared ? Math.round(this.raw * this.st.clearBonus) : 0);
  }
  /** Alles zusammen. */
  get strom(): number {
    return this.sure + this.luck;
  }

  /** Rechnet alles aus, was bis zum Zeitpunkt now passiert. */
  advance(now = Infinity): this {
    while (!this.done) {
      while (this.events.length && this.events[0]!.t <= now) {
        const e = this.events.shift()!;
        this.t = e.t;
        e.run();
      }
      if (this.events.length) break;
      if (this.waiting.length) {
        const i = Math.max(0, this.waiting.findIndex((c) => this.o.known.includes(c.id)));
        const c = this.waiting.splice(i, 1)[0]!;
        this.at(this.t + RULES.comboDelay, () => this.finale(c));
        continue;
      }
      this.done = true;
      if (this.o.particles.every((p) => !p.alive)) {
        this.cleared = true;
        this.o.listener?.clear?.();
      }
    }
    return this;
  }

  /** Markiert ein Teilchen als getroffen und lässt es später platzen. */
  hit(p: Particle, t: number, from: Origin, to?: { x: number; y: number }): void {
    p.due = true;
    this.origins.set(p.id, from);
    this.o.listener?.hit?.(p, from, t - this.t);
    this.at(t, () => this.pop(p, to));
  }

  explode(t: number, b: Blast): void {
    this.at(t, () => {
      this.o.listener?.blast?.(b);
      for (const p of this.o.particles) {
        if (!p.alive || p.due) continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d <= b.r + KINDS[p.kind].r * RULES.hitShare)
          this.hit(p, t + RULES.popDelay + d / RULES.waveSpeed, { x: b.x, y: b.y, source: b.source, pulled: false });
      }
    });
  }

  private at(t: number, run: () => void): void {
    let i = this.events.length;
    while (i > 0 && this.events[i - 1]!.t > t) i--;
    this.events.splice(i, 0, { t, run });
  }

  private pop(p: Particle, to?: { x: number; y: number }): void {
    const kind = KINDS[p.kind];
    const homeX = p.x;
    const homeY = p.y;
    if (to) ({ x: p.x, y: p.y } = to);
    p.alive = false;
    this.length++;
    const base = Math.max(1, Math.round(kind.value * this.length * this.st.volt));
    this.raw += base;
    const gold = !!this.o.rng && this.o.rng() < this.st.gold;
    if (gold) {
      this.golds++;
      this.luck += base * RULES.goldExtra;
    }
    const me: Popped = {
      p, x: p.x, y: p.y, homeX, homeY, from: this.origins.get(p.id)!,
      order: this.length, strom: gold ? base * (1 + RULES.goldExtra) : base, gold,
    };
    this.o.listener?.pop?.(me);
    if (gold && this.golds === this.st.jackpotAt) {
      const extra = this.raw;
      this.luck += extra;
      this.o.listener?.jackpot?.(extra, me);
    }
    this.findCombos(me);
    this.popped.push(me);
    this.o.rule?.onPop?.(this, me);
    if (p.kind === 's') this.shoot(p, this.st.shards, KINDS.s.blast * this.st.blast + 8, false);
    if (p.kind === 'm') this.pull(p, this.st.magnetRadius, this.st.magnetCount, false);
    this.explode(this.t + 0.02, {
      x: p.x, y: p.y, r: kind.blast * this.st.blast * (p.kind === 'b' ? this.st.brock : 1), source: p.kind,
    });
  }

  private findCombos(me: Popped): void {
    for (const id of Object.keys(COMBOS) as ComboId[]) {
      const pair: readonly Kind[] = COMBOS[id].pair;
      if (this.fired.includes(id) || !pair.includes(me.p.kind)) continue;
      const other = pair[0] === me.p.kind ? pair[1] : pair[0];
      const q = this.popped.find((o) => o.p.kind === other && Math.hypot(o.x - me.x, o.y - me.y) <= RULES.comboDistance);
      if (!q) continue;
      this.fired.push(id);
      if (!this.o.rng && !this.o.known.includes(id)) {
        this.hasUnknown = true;
        continue;
      }
      const c = { id, x: (me.x + q.x) / 2, y: (me.y + q.y) / 2 };
      this.waiting.push(c);
      this.o.listener?.arm?.(c);
    }
  }

  private near(x: number, y: number) {
    return this.o.particles
      .filter((q) => q.alive && !q.due)
      .map((q) => ({ q, d: Math.hypot(q.x - x, q.y - y) }))
      .sort((a, b) => a.d - b.d);
  }

  private shoot(from: { x: number; y: number }, n: number, min: number, rocket: boolean): void {
    const all = this.near(from.x, from.y);
    const far = all.filter((o) => o.d > min);
    (far.length >= n ? far : all).slice(0, n).forEach(({ q, d }, i) => {
      const wait = rocket ? i * 0.07 : 0;
      const time = (rocket ? 0.32 : 0.14) + d / 950;
      this.o.listener?.shard?.({ x: from.x, y: from.y }, q, wait, time, rocket);
      this.hit(q, this.t + wait + time, { x: from.x, y: from.y, source: rocket ? 'rocket' : 's', pulled: false });
    });
  }

  private pull(c: { x: number; y: number }, radius: number, n: number, hole: boolean): void {
    this.near(c.x, c.y).filter((o) => o.d <= radius).slice(0, n).forEach(({ q }, i) => {
      const a = Math.atan2(q.y - c.y, q.x - c.x);
      const to = { x: c.x + Math.cos(a) * 26, y: c.y + Math.sin(a) * 26 };
      const time = 0.38 + i * 0.05;
      this.o.listener?.pull?.(q, to, time, hole);
      this.hit(q, this.t + time, { x: c.x, y: c.y, source: hole ? 'hole' : 'm', pulled: true }, to);
    });
  }

  private finale(c: Combo): void {
    this.o.listener?.finale?.(c);
    this.raw += Math.round(RULES.comboBonus * this.length * this.st.volt);
    if (c.id === 'feuer') this.shoot(c, this.st.rockets, 0, true);
    else {
      this.pull(c, this.st.holeRadius, this.st.holeCount, true);
      this.explode(this.t + RULES.holeDelay, { x: c.x, y: c.y, r: RULES.holeBlast * this.st.blast, source: 'hole' });
    }
  }
}

/** Vorschau: dieselbe Kette auf einer Kopie des Feldes, ohne Glück. */
export function predict(f: Field, st: Stats, known: readonly ComboId[], x: number, y: number, rule?: QuarterRule): Chain {
  const particles = f.ps.filter((p) => p.alive).map((p) => ({ ...p, due: false }));
  return new Chain({ particles, stats: st, known, x, y, ...(rule ? { rule } : {}) }).advance();
}

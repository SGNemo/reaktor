import { COMBOS, GOAL, HOUSES, NODES, RULES } from '../data/balance';
import { Chain, predict, type ChainListener } from '../core/chain';
import { fieldSize, makeField, refill, type Field, type Kind, type Particle } from '../core/field';
import { buy, canBuy, cityProgress, earn, finishRun, isOpen, newGame, stats, type ComboId, type GameState, type Stats } from '../core/game';
import type { Rng } from '../core/rng';
import { clamp, ease, Effects, laneOf } from './effects';
import type { Painter } from './painter';
import { route } from './city';
import { LIT, PIXEL } from './style';
import { boom, chord, hiss, note, popNote, tone } from './sound';
import { saveGame } from './storage';
import * as ui from './ui';

type Mode = 'aim' | 'chain' | 'win' | 'flow' | 'shop';
interface Aim { x: number; y: number; chain: Chain; hits: Set<number>; paths: [number, number][][] }
/** Was nur die Grafik über ein Teilchen wissen muss. */
interface Look { born: number; phase: number; pull?: { x0: number; y0: number; to: { x: number; y: number }; t0: number; d: number; hole: boolean }; rocket?: boolean }

const TOP = 56;
const BOTTOM = 44;
/** So lange dauert der große Moment, wenn das Viertel fertig ist. */
const WIN_TIME = 6;

/** Ablauf eines Runs, Regie der Ketten und Eingaben. Ändert nur Tempo und Bild, nie das Ergebnis. */
export class Director {
  mode: Mode = 'aim';
  field!: Field;
  st: Stats;
  left = 0;
  sum = 0;
  chain: Chain | null = null;
  now = 0;
  private fx: Effects;
  private looks = new Map<number, Look>();
  private chainTime = 0;
  private settle = 0;
  private fast = false;
  private finale: ComboId | null = null;
  private seen: Partial<Record<ComboId, number>> = {};
  private aim: Aim | null = null;
  private aimKey = '';
  private aimX = 0;
  private aimY = 0;
  private bestAim = 0;
  private pointer = { on: false, x: 0, y: 0 };
  private fresh: Kind | null = null;
  private counter = 0;
  /** Was die Stadt gerade zeigt und wohin sie will. */
  private city = 0;
  private cityTo = 0;
  private reach: number[] = [];
  private winT = -1;
  private shown = 0;
  private wasRecord = 0;

  constructor(private p: Painter, public g: GameState, private rng: Rng, calm: boolean) {
    this.fx = new Effects(p);
    this.fx.calm = calm;
    this.st = stats(g);
    this.city = this.cityTo = cityProgress(g.total);
    this.reach = HOUSES.map((_, i) => (this.city >= i + 1 ? 1 : 0));
  }
  set calm(v: boolean) { this.fx.calm = v; }
  get cityShown(): number { return this.city; }

  // ---------- Run ----------
  start(): void {
    this.st = stats(this.g);
    this.fx.clear();
    this.sum = this.g.current?.sum ?? 0;
    this.left = Math.min(this.g.current?.left ?? this.st.sparks, this.st.sparks);
    this.seen = {};
    this.chain = null;
    this.counter = 0;
    this.shown = this.sum;
    this.fresh = null;
    this.newField();
    this.toAim();
    tone('sine', 90, 220, 0.12, 0.25);
    if (this.g.run === 1 && this.g.total === 0) ui.tip('Die Stadt ist dunkel', 'Zielen und klicken. Die Vorschau zeigt, was dein Funke mindestens bringt.', 6500);
    for (const id of Object.keys(this.g.own)) {
      const k = NODES[id]?.unlocks;
      if (k && !this.g.seen[k]) { this.g.seen[k] = 1; this.fresh = k; ui.introduce(k); }
    }
  }
  private toAim(): void {
    this.mode = 'aim';
    this.aim = null;
    this.aimKey = '';
    this.bestAim = 0;
    document.body.classList.remove('wait');
    ui.$('shop').classList.remove('on');
  }
  private box() { return { x: 10, y: TOP, w: this.p.w - 20, h: Math.max(120, this.p.h - TOP - BOTTOM) }; }
  private newField(): void {
    const b = this.box();
    const { w, h } = fieldSize(clamp(b.w / b.h, 0.6, 2.6), this.st.area);
    this.field = makeField(this.st, w, h, this.rng);
    this.looks.clear();
    this.appear(this.field.ps, 0.007);
    this.fit();
  }
  private appear(ps: Particle[], step: number): void {
    ps.forEach((p, i) => this.looks.set(p.id, { born: this.now + i * step, phase: Math.random() * 7 }));
  }
  fit(): void {
    if (!this.field) return;
    const b = this.box();
    const s = Math.min(b.w / this.field.w, b.h / this.field.h);
    this.fx.view = { s, ox: b.x + (b.w - this.field.w * s) / 2, oy: b.y + (b.h - this.field.h * s) / 2 };
    this.aimKey = '';
    for (const w of this.fx.wires) w.fade ??= 1;
  }

  // ---------- Zielen ----------
  private takeAim(): Aim | null {
    if (this.mode !== 'aim' || !this.pointer.on) return (this.aim = null);
    const f = this.field;
    const { s } = this.fx.view;
    const px = clamp((this.pointer.x - this.fx.view.ox) / s, 0, f.w);
    const py = clamp((this.pointer.y - this.fx.view.oy) / s, 0, f.h);
    const key = [Math.round(px / 3), Math.round(py / 3), f.nextId].join();
    if (key === this.aimKey && this.aim) return this.aim;
    this.aimKey = key;
    // Zielhilfe: nimmt im kleinen Umkreis des Zeigers den besten Punkt.
    const r = 16 / s;
    const worth = (c: Chain) => c.sure * (c.hasUnknown ? 1.3 : 1);
    let chain = predict(f, this.st, this.g.found, px, py);
    let best = worth(chain);
    let at = { x: px, y: py };
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const q = i % 2 ? r : r * 0.55;
      const x = clamp(px + Math.cos(a) * q, 0, f.w);
      const y = clamp(py + Math.sin(a) * q, 0, f.h);
      const c = predict(f, this.st, this.g.found, x, y);
      if (worth(c) * 0.97 > best) { best = worth(c) * 0.97; chain = c; at = { x, y }; }
    }
    const old = this.aim?.chain.length ?? 0;
    const { X, Y } = this.fx;
    this.aim = {
      ...at, chain, hits: new Set(chain.popped.map((q) => q.p.id)),
      paths: chain.popped.map((q) => route(this.p.city, PIXEL, X(q.from.x), Y(q.from.y), X(q.homeX), Y(q.homeY), laneOf(q.p.id))),
    };
    this.bestAim = Math.max(this.bestAim, chain.length);
    if (chain.length !== old && chain.length) tone('square', 300 + Math.min(40, chain.length) * 34, 0, chain.length > old ? 0.028 : 0.012, 0.03);
    return this.aim;
  }
  private inField(x: number, y: number): boolean {
    return y > 0 && x > 0 && x < this.p.w && y < this.p.h;
  }
  move(x: number, y: number, visible = true): void { this.pointer = { on: visible && this.inField(x, y), x, y }; }
  leave(): void { this.pointer.on = false; }
  nudge(dx: number, dy: number): void {
    if (!this.pointer.on) this.pointer = { on: true, x: this.p.w / 2, y: this.p.h / 2 };
    this.pointer.x = clamp(this.pointer.x + dx, 1, this.p.w - 1);
    this.pointer.y = clamp(this.pointer.y + dy, 1, this.p.h - 1);
  }
  /** Ein Klick: zündet beim Zielen, spult sonst vor. */
  press(): void {
    if (this.mode === 'aim') return this.ignite();
    if (this.mode === 'chain' && this.chainTime > 0.3) { this.fast = true; this.fx.freeze = 0; }
    else if (this.mode === 'flow' && this.settle > 0.25) this.settle = 9;
    else if (this.mode === 'win' && this.settle > 2) this.settle = WIN_TIME;
  }
  private ignite(): void {
    const a = this.takeAim();
    if (!a || !this.left) return;
    if (!a.chain.length) {
      tone('square', 110, 80, 0.05, 0.08);
      this.fx.float('trifft nichts', this.pointer.x, this.pointer.y - 26, 20, '#ffffff', 0.6, true);
      return;
    }
    this.left--;
    this.counter = 0;
    this.chainTime = 0;
    this.settle = 0;
    this.fast = false;
    this.finale = null;
    this.mode = 'chain';
    this.fresh = null;
    this.fx.payout = null;
    this.fx.wires = [];
    this.aim = null;
    this.chain = new Chain({ particles: this.field.ps, stats: this.st, known: [...this.g.found], x: a.x, y: a.y, rng: this.rng, listener: this.listener });
    ui.hideTip();
    hiss(3000, 600, 0.16, 0.12);
    tone('sine', 240, 60, 0.3, 0.16);
    this.fx.lamp(a.x, a.y, 120, 0.5);
    // Die Stadt tritt etwas zurück, damit die Leitungen herausstechen.
    this.fx.shadeTo = 0.3;
  }

  // ---------- Regie der Kette ----------
  private listener: ChainListener = {
    blast: (b) => {
      const { fx } = this;
      const c = b.source === 'spark' || b.source === 'hole' ? this.p.style.ink : this.p.style.kinds[b.source];
      const big = b.source === 'hole';
      const swallowed = this.finale === 'loch' && !big;
      fx.ring(b.x, b.y, b.r * (swallowed ? 0.4 : 1), big ? 0.9 : 0.4, c, big ? 12 : b.source === 'b' ? 6 : 3.5);
      if (!swallowed) fx.lamp(b.x, b.y, b.r * 1.25, big ? 1.6 : 0.7);
      if (!big) return;
      fx.shade = fx.shadeTo = 0;
      fx.zoom = 0.1;
      fx.blink(0.62);
      fx.kick(22);
      boom(0.7, 190, 1.1);
      hiss(4000, 90, 0.4, 1.3);
      chord([110, 165, 220, 330, 440], 0.12, 0, 1.4);
      fx.shocks.push({ x: b.x, y: b.y, t: 0, d: 0.75, r: Math.max(this.p.w, this.p.h) * 0.8, w: 26, screen: false });
      fx.burst(b.x, b.y, this.p.style.accent, 90, 2.4);
      fx.burst(b.x, b.y, '#ffffff', 50, 1.6);
    },
    hit: (q, from, time) => {
      const { ink, gold, kinds } = this.p.style;
      if (from.source === 'hole' && from.pulled) return;
      this.fx.wire(this.p.city, q, from, time, from.source === 'spark' ? ink : from.source === 'rocket' || from.source === 'hole' ? gold : kinds[from.source]);
    },
    pop: (q) => {
      const { fx } = this;
      const { style } = this.p;
      const i = (this.counter = q.order);
      const look = this.looks.get(q.p.id);
      const c = q.gold ? style.gold : style.kinds[q.p.kind];
      fx.punch = 1;
      fx.burst(q.x, q.y, c, q.gold ? 24 : 8 + Math.min(8, i >> 2));
      fx.lamp(q.x, q.y, 34 + Math.min(30, i), 1, 0.8, true);
      if (look?.rocket) {
        fx.shadeTo = 0.28;
        const k = fx.blooms.length % 3;
        const color = [style.gold, style.kinds.s, style.kinds.n][k]!;
        fx.bloom(q.x, q.y, color, k === 1 ? style.gold : '#ffffff');
        fx.lamp(q.x, q.y, 260, 1.1);
        boom(0.42, 170 + Math.random() * 60, 0.55);
        hiss(6500, 2200, 0.09, 0.7, 0.12, 1.5, 0.05);
        fx.kick(9);
        fx.blink(k ? 0.05 : 0.16);
        fx.stop(0.03);
      } else if (q.p.kind === 'b') {
        boom(0.34, 140, 0.3);
        fx.kick(5);
        fx.stop(0.035);
      } else fx.kick(1.2 + i * 0.05);
      if (look?.pull?.hole) tone('sine', Math.max(80, 420 - i * 4), 60, 0.12, 0.2);
      if (q.gold) {
        fx.float('Gold +' + ui.fmt(q.strom), q.x, q.y - 10, 28, style.gold, 1.2);
        tone('square', 1318, 0, 0.05, 0.25);
        tone('square', 1976, 0, 0.05, 0.4, 0.07);
        fx.stop(0.05);
      }
      popNote(i);
      if (i % 10 === 0 && i <= 60) {
        const k = i / 10;
        chord([note(i - 1) / 2, note(i + 1) / 2, note(i + 3) / 2], 0.07 + 0.012 * Math.min(4, k), 0, 0.5);
        boom(0.3, 120, 0.35);
        fx.ring(q.x, q.y, 260 + k * 40, 0.6, style.accent, 6);
        fx.kick(5 + k);
        fx.punch = 1.8;
      }
    },
    jackpot: (strom, q) => {
      const { fx } = this;
      const { gold, ink } = this.p.style;
      fx.stop(0.5);
      fx.blink(0.5, gold);
      fx.kick(16);
      fx.banner = { text: 'Jackpot', sub: `+${ui.fmt(strom)} kW`, t: 0, d: 1.9, color: gold };
      fx.coins(this.field.w, this.field.h, [gold, ink]);
      fx.lamp(q.x, q.y, 520, 1.4);
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => { tone('square', f, 0, 0.07, 0.3, i * 0.055); tone('triangle', f / 2, 0, 0.1, 0.4, i * 0.055); });
      boom(0.5, 130, 0.6);
    },
    shard: (from, q, wait, time, rocket) => {
      if (rocket) this.looks.get(q.id)!.rocket = true;
      // Splitter laufen als Strom durch die Leitung, nur Raketen fliegen.
      if (rocket) this.fx.streak(from, q, wait, time, this.p.style.gold, true);
      if (rocket) tone('sine', 500 + Math.random() * 200, 1900 + Math.random() * 500, 0.045, 0.5, wait / 0.5, 0.05);
      else hiss(5000, 1800, 0.05, 0.12, 0, 3);
    },
    pull: (q, to, d, hole) => {
      this.looks.get(q.id)!.pull = { x0: q.x, y0: q.y, to, t0: this.chain?.t ?? this.chainTime, d, hole };
      if (!hole) tone('sine', 160, 480, 0.05, 0.3);
    },
    arm: (c) => {
      this.fx.holes.push({ ...c, armed: true, t: 0, start: 0 });
      tone('sine', c.id === 'loch' ? 82 : 660, c.id === 'loch' ? 55 : 990, 0.14, 0.5);
    },
    finale: (c) => {
      const { fx } = this;
      const { gold, ink } = this.p.style;
      const isNew = !this.g.found.includes(c.id);
      const again = (this.seen[c.id] = (this.seen[c.id] ?? 0) + 1) > 1;
      this.finale = c.id;
      fx.holes = fx.holes.filter((h) => h.id !== c.id);
      if (isNew) this.g.found.push(c.id);
      if (c.id === 'loch') {
        fx.holes.push({ ...c, armed: false, t: 0, start: this.chain!.t });
        fx.stop(again ? 0.12 : 0.32);
        fx.shadeTo = 0.78;
        tone('sawtooth', 150, 28, 0.2, 2.7, 0.3, 0.2);
        tone('sine', 70, 30, 0.4, 2.8, 0.2, 0.4);
        hiss(180, 2800, 0.22, 2.4, 0.3, 1.4, 1.9);
      } else {
        fx.stop(again ? 0.15 : 0.45);
        fx.shadeTo = 0.62;
        hiss(900, 7000, 0.13, 0.42, 0, 3, 0.3);
        boom(0.45, 120, 0.5, 0.45);
        chord([392, 523, 659, 784], 0.1, 0.05, 0.8);
        fx.burst(c.x, c.y, gold, 46, 1.4);
      }
      fx.kick(7);
      fx.banner = { text: COMBOS[c.id].name, sub: isNew ? 'Neue Kombi entdeckt!' : '', t: 0, d: isNew ? 2.6 : 1.7, color: c.id === 'loch' ? ink : gold };
      if (isNew) ui.tip('Geheime Kombi', COMBOS[c.id].text + ' Im Baum ist ein Knoten aufgetaucht.', 7000);
    },
    clear: () => {
      this.fx.blink(0.5);
      this.fx.kick(12);
      chord([392, 523, 659, 784, 1047], 0.1, 0.05, 0.9);
      this.fx.float(`Feld leer! +${Math.round(this.st.clearBonus * 100)} %`, this.field.w / 2, this.field.h * 0.72, 44, this.p.style.accent, 1.8);
    },
  };
  /** Ketten starten gemächlich und ziehen an, Kombis laufen in Zeitlupe. */
  private rate(): number {
    if (this.fast) return 3.2;
    const again = this.finale && (this.seen[this.finale] ?? 0) > 1 ? 1.7 : 1;
    if (this.finale === 'loch') return 0.5 * again;
    if (this.finale === 'feuer') return (this.fx.streaks.some((s) => s.rocket && s.t < s.d) ? 0.5 : 0.9) * again;
    return clamp(0.72 + this.counter * 0.035, 0.72, 1.5);
  }

  /** Kette fertig: Der Strom fließt sofort in die Stadt. */
  private payOut(): void {
    const { fx } = this;
    const c = this.chain!;
    const got = c.strom;
    const n = c.length;
    const big = clamp(n / 30, 0.15, 1);
    this.sum += got;
    earn(this.g, got);
    fx.banner = null;
    fx.payout = { text: `+${ui.fmt(got)} kW`, n, t: 0, big, low: this.pointer.on && this.pointer.y < this.p.h * 0.55 };
    boom(0.25 + 0.4 * big, 110 + 60 * big, 0.35 + 0.4 * big);
    if (n > 7) chord([262, 330, 392, 523].map((f) => f * (n > 20 ? 1.5 : 1)), 0.05 + 0.05 * big, 0.03, 0.5);
    fx.kick(3 + 9 * big);
    if (n > 14) fx.blink(0.18 * big, this.p.style.accent);
    this.chain = null;
    this.finale = null;
    fx.shadeTo = 0;
    fx.holes = [];
    for (const w of fx.wires) w.fade = 1;
    const spot = this.p.city.spots[Math.min(HOUSES.length - 1, Math.floor(this.city + 1e-6))]!;
    fx.flow(this.p.city, c.popped.map((q) => ({ x: fx.X(q.x), y: fx.Y(q.y) })), { x: spot.x * PIXEL, y: spot.y * PIXEL }, Math.min(fx.calm ? 6 : 26, 4 + n), this.p.style.accent);
    this.cityTo = cityProgress(this.g.total);
    for (const l of fx.lamps) if (l.hold) { l.hold = false; l.t = 0; l.d = 0.9 + Math.random() * 0.5; }
    if (this.g.total >= GOAL && !this.g.wonAt) {
      this.g.wonAt = this.g.run;
      this.mode = 'win';
      this.settle = 0;
      document.body.classList.add('wait');
    }
    if (this.left) {
      const fresh = refill(this.field, this.st, this.rng);
      const keep = new Set(this.field.ps.map((p) => p.id));
      for (const id of this.looks.keys()) if (!keep.has(id)) this.looks.delete(id);
      this.appear(fresh, 0.02);
      this.g.current = { left: this.left, sum: this.sum };
      if (this.mode !== 'win') this.toAim();
    } else {
      this.wasRecord = this.g.best;
      finishRun(this.g, this.sum);
      if (this.mode !== 'win') this.toFlow();
    }
    saveGame(this.g);
  }
  private toFlow(): void {
    this.mode = 'flow';
    this.settle = 0;
    document.body.classList.add('wait');
  }
  /** Nach dem Run: Baum zeigen. Gibt es nichts zu kaufen, geht es direkt weiter. */
  private afterRun(): void {
    if (Object.keys(NODES).some((id) => canBuy(this.g, id))) return this.openShop();
    const last = this.g.hist[this.g.hist.length - 1] ?? 0;
    const next = Object.entries(NODES).filter(([id]) => isOpen(this.g, id)).sort((a, b) => a[1].cost - b[1].cost)[0];
    this.start();
    ui.tip(`Run ${this.g.run}`, `Eben ${ui.fmt(last)} kW${last > this.wasRecord ? ', neuer Rekord' : ''}.` + (next ? ` Für „${next[1].name}“ fehlen noch ${ui.fmt(next[1].cost - this.g.strom)} kW.` : ''), 4500);
  }

  // ---------- Baum ----------
  get midRun(): boolean { return this.left > 0 && this.left < this.st.sparks; }
  openShop(hit = ''): void {
    if (this.mode === 'chain' || this.mode === 'win') return;
    if (this.mode !== 'shop') tone('sine', 330, 495, 0.07, 0.16);
    this.mode = 'shop';
    this.aim = null;
    document.body.classList.add('wait');
    ui.hideTip();
    const h = this.g.hist;
    ui.shop(this.g, { last: h[h.length - 1] ?? 0, previous: h[h.length - 2] ?? 0, record: this.wasRecord, midRun: this.midRun }, (id) => {
      if (!buy(this.g, id)) { tone('square', 120, 70, 0.05, 0.09); return; }
      saveGame(this.g);
      boom(0.4, 150, 0.35);
      chord([392, 523, 784, 1047], 0.09, 0.045, 0.6);
      this.fx.kick(6);
      this.fx.blink(0.18, this.p.style.accent);
      this.openShop(id);
      ui.$('n-' + id).focus({ preventScroll: true });
    }, hit);
    if (!hit) ui.$('shop').scrollTop = 0;
    ui.$('shop').classList.add('on');
  }
  closeShop(): void {
    if (this.mode !== 'shop') return;
    if (this.midRun) this.toAim();
    else this.start();
  }
  replaceGame(g: GameState): void {
    this.g = g;
    this.city = this.cityTo = cityProgress(g.total);
    this.reach = HOUSES.map((_, i) => (this.city >= i + 1 ? 1 : 0));
    this.winT = -1;
    this.wasRecord = g.best;
    saveGame(g);
    this.start();
  }
  reset(): void { this.replaceGame(newGame()); }

  // ---------- Zeit ----------
  update(dt: number): void {
    const { fx } = this;
    this.now += dt;
    const frozen = fx.freeze > 0;
    const cd = frozen ? 0 : dt * this.rate();
    if (this.mode === 'chain' && this.chain) {
      this.chainTime += cd;
      this.chain.advance(this.chainTime);
      if (this.chain.done && fx.freeze <= 0) {
        this.settle += dt;
        if (this.settle > (this.fast ? 0.05 : this.finale === 'loch' ? 0.8 : this.finale ? 0.65 : 0.16)) this.payOut();
      }
    } else if (this.mode === 'flow') {
      this.settle += dt;
      if (this.settle > 1.15) this.afterRun();
    } else if (this.mode === 'win') {
      this.settle += dt;
      if (this.settle > WIN_TIME) { if (this.left) this.toAim(); else this.toFlow(); }
    }
    this.lightCity(dt);
    fx.update(dt, cd);
    if (this.mode === 'aim' && this.counter && !fx.wires.length && !fx.payout) this.counter = 0;
    const target = this.sum + (this.chain?.strom ?? 0);
    this.shown = target < this.shown ? target : target - this.shown < 1 ? target : this.shown + (target - this.shown) * Math.min(1, dt * 22);
    ui.hud(this.shown, this.left, this.st.sparks);
    ui.nextHouse(this.city, this.g.total);
  }
  private lightCity(dt: number): void {
    const { fx, p } = this;
    if (this.cityTo > this.city && !fx.pulses.some((q) => q.t < q.d * 0.9)) {
      const was = this.city;
      this.city = Math.min(this.cityTo, was + dt * Math.max(0.5, (this.cityTo - was) * 2.4));
      if (Math.floor(was * 12) !== Math.floor(this.city * 12)) tone('square', note(6 + (Math.floor(this.city * 12) % 12)), 0, 0.03, 0.05);
      const i = Math.floor(was + 1e-6);
      if (Math.floor(this.city + 1e-6) > i) {
        const s = p.city.spots[i]!;
        const x = s.x * PIXEL;
        const y = s.y * PIXEL;
        const all = this.city >= HOUSES.length;
        chord(all ? [523, 659, 784, 1047, 1319, 1568] : [523, 784, 1047], 0.1, 0.06, 0.9);
        boom(0.3, 120, 0.4);
        fx.float(HOUSES[i]!.name + ' am Netz', clamp(x, 100, p.w - 100), y - 34, 27, p.style.accent, 2, true);
        fx.shocks.push({ x, y, t: 0, d: 0.5, r: 90, w: 6, screen: true });
        if (this.mode !== 'chain') fx.kick(5);
        if (all) this.winMoment();
      }
    }
    this.reach.forEach((r, i) => { const to = this.city >= i + 1 - 1e-6 ? 1 : 0; this.reach[i] = to > r ? Math.min(1, r + dt * 1.6) : to; });
    if (this.winT >= 0) this.winT += dt;
  }
  private winMoment(): void {
    const { fx, p } = this;
    this.winT = 0;
    this.settle = 0;
    fx.payout = null;
    fx.floats = [];
    fx.blink(0.5, p.style.accent);
    fx.kick(18);
    fx.banner = { text: 'Die Altstadt leuchtet', sub: 'Als Nächstes kommt der Hafen', t: 0, d: WIN_TIME - 0.6, color: p.style.gold };
    boom(0.7, 160, 1.2);
    chord([262, 392, 523, 659, 784, 1047, 1319, 1568], 0.12, 0.11, 2);
    for (let i = 0; i < 9; i++)
      fx.shocks.push({ x: p.w / 2, y: p.h / 2, t: -i * 0.22, d: 1.1, r: Math.max(p.w, p.h) * 0.75, w: 14, screen: true });
  }

  // ---------- Bild ----------
  draw(): void {
    const { fx, p, field: f, now } = this;
    const { X, Y, view } = fx;
    const { style } = p;
    const u = clamp(Math.min(p.w / 900, p.h / 600), 0.62, 1.15);
    p.begin();

    // Stadt: Dauerlicht um fertige Häuser, einzelne Fenster beim nächsten.
    p.city.spots.forEach((s, i) => p.keep(s.x, s.y, this.reach[i]! ? 14 + ease(this.reach[i]!) * p.city.reach : 0));
    p.windows(p.city.windows.map((w, i) => Math.floor(clamp(this.city - i, 0, 1) * w.length + 1e-6)));
    // Beim großen Moment leuchtet die Stadt kurz voll auf und bleibt dann gedimmt.
    p.keepAlpha = this.winT < 0 ? LIT : LIT + (1 - LIT) * clamp(this.winT * 1.5, 0, 1) * clamp((WIN_TIME - this.winT) / 1.2, 0, 1);
    this.drawCars();
    if (this.city < HOUSES.length) this.drawTarget();

    const a = this.takeAim();
    fx.drawLights();
    if (a) {
      const x = X(a.x);
      const y = Y(a.y);
      const k = Math.hypot(x - this.aimX, y - this.aimY) > 90 ? 1 : 0.45;
      this.aimX += (x - this.aimX) * k;
      this.aimY += (y - this.aimY) * k;
      p.light(this.aimX, this.aimY, RULES.sparkRadius * this.st.spark * view.s * 1.1);
      // Erst fließt der Strom der letzten Kette ab, dann kommen die blassen Leitungen der Vorschau.
      if (!fx.payout || fx.payout.t > 0.6) for (const path of a.paths) p.wire(path, 1, [[6, style.outline, 0.4], [2, style.ink, 0.65]]);
    }
    if (this.counter > 1 && this.finale !== 'loch' && (this.chain || fx.wires.length)) {
      const b = this.box();
      const size = Math.min(b.h * 0.42, b.w * 0.34) * (1 + fx.punch * 0.09);
      p.big.put(String(this.counter), b.x + b.w / 2, b.y + b.h * 0.5, size, style.accent, this.chain ? 0.26 + fx.punch * 0.24 : 0.12);
    }
    fx.drawWires();
    if (this.mode !== 'win') for (const q of f.ps) if (q.alive) this.drawParticle(q, a);
    fx.draw(now, u, this.chainTime, RULES.holeDelay);
    this.drawPayout(u);
    this.drawBanner(u);
    if (a) this.drawAim(a, u);

    const sh = fx.shake;
    p.end({
      x: sh ? (Math.random() - 0.5) * sh : 0, y: sh ? (Math.random() - 0.5) * sh : 0,
      zoom: 1 + fx.zoom + sh * 0.0012, shade: fx.shade, flash: Math.min(0.62, fx.flash), flashColor: fx.flashColor,
    });
  }
  private drawCars(): void {
    const { city, cars } = this.p;
    if (this.city < 0.9) return;
    for (const c of city.cars) {
      const len = (c.vertical ? city.h : city.w) + 20;
      const q = ((((c.phase + this.now * c.speed) % len) + len) % len) - 10;
      const x = c.vertical ? c.line : q;
      const y = c.vertical ? q : c.line;
      if (!city.spots.some((s, i) => this.reach[i]! > 0.9 && Math.hypot(s.x - x, s.y - y) < city.reach * 0.75)) continue;
      cars.rect((x | 0) * PIXEL, (y | 0) * PIXEL, c.vertical ? PIXEL : PIXEL * 2, c.vertical ? PIXEL * 2 : PIXEL, c.speed > 0 ? '#fff6d8' : '#ff5a4a');
    }
  }
  /** Klammern um das Haus, das als Nächstes ans Netz geht. */
  private drawTarget(): void {
    const s = this.p.city.spots[Math.floor(this.city + 1e-6)]!;
    const z = Math.round((30 + 3 * Math.sin(this.now * 4)) / 2) * 2;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const x = s.x * PIXEL + i * z;
      const y = s.y * PIXEL + j * z;
      this.p.cars.rect(i > 0 ? x - 10 : x, y, 12, 2, this.p.style.accent, 0.8);
      this.p.cars.rect(x, j > 0 ? y - 10 : y, 2, 12, this.p.style.accent, 0.8);
    }
  }
  private drawParticle(q: Particle, a: Aim | null): void {
    const { fx, p, now } = this;
    const look = this.looks.get(q.id)!;
    const age = (now - look.born) / 0.26;
    if (age <= 0) return;
    const grow = age >= 1 ? 1 : 1 + Math.sin(age * Math.PI) * 0.35 - (1 - age) ** 2;
    if (grow <= 0) return;
    let x = q.x;
    let y = q.y + (fx.calm ? 0 : Math.sin(now * 1.3 + look.phase) * 2);
    const pull = look.pull;
    if (pull && this.mode === 'chain') {
      const k = clamp((this.chainTime - pull.t0) / pull.d, 0, 1) ** 2;
      const dx = pull.x0 - pull.to.x;
      const dy = pull.y0 - pull.to.y;
      const w = pull.hole ? k * 2.4 : 0;
      x = pull.to.x + (dx * Math.cos(w) - dy * Math.sin(w)) * (1 - k);
      y = pull.to.y + (dx * Math.sin(w) + dy * Math.cos(w)) * (1 - k);
    }
    const hit = !!a?.hits.has(q.id) || (q.due && this.mode === 'chain');
    const sx = fx.X(x);
    const sy = fx.Y(y);
    const tex = p.sprites[q.kind];
    const color = p.style.kinds[q.kind];
    const px = (fx.view.s > 0.78 ? 3 : 2) * (p.w < 640 && fx.view.s < 0.5 ? 0.75 : 1);
    const e = grow * px * (hit ? 1.25 : 1);
    p.light(sx, sy, (hit ? 42 : 20) * Math.max(0.6, fx.view.s));
    p.addDisc(p.yards, '#06040f', sx, sy, tex.width * e * 0.66, 0.72);
    p.addHalo(p.glow, color, sx, sy, tex.width * e * (hit ? 1.7 : 1.15), hit ? 1 : 0.6);
    p.bodies.put(tex, sx - (tex.width * e) / 2, sy - (tex.height * e) / 2, tex.width * e, tex.height * e);
    if (this.fresh === q.kind && this.mode === 'aim') {
      const k = (now * 1.2) % 1;
      p.ring(p.fx, sx, sy, 20 + 12 * k, 4, color, 1 - k);
    }
  }
  private drawPayout(u: number): void {
    const { p, fx } = this;
    const pay = fx.payout;
    if (!pay) return;
    const b = this.box();
    const size = (46 + 50 * pay.big) * u * (pay.t < 0.12 ? 1.7 - pay.t * 5.8 : 1);
    const y = b.y + b.h * ((pay.low ? 0.78 : 0.2) - (this.mode === 'aim' ? 0.06 * ease(pay.t) : 0));
    const a = pay.t < 0.75 ? 1 : 1 - (pay.t - 0.75) / 0.4;
    p.text.put(pay.text, p.w / 2, y, size, p.style.accent, a);
    if (pay.n > 1) p.text.put(`Kette ${pay.n}`, p.w / 2, y + size * 0.72, size * 0.45, p.style.ink, a);
  }
  private drawBanner(u: number): void {
    const { p, fx, now } = this;
    const b = fx.banner;
    if (!b) return;
    const y = this.box().y + this.box().h * 0.22;
    const alpha = clamp((b.d - b.t) * 3.5, 0, 1);
    const width = (s: string) => [...s].reduce((w, c) => w + (c === ' ' ? 0.3 : 'il.!'.includes(c) ? 0.24 : 'mwMW'.includes(c) ? 0.62 : 0.44), 0);
    const size = Math.min(p.w * 0.17, 116 * u, (p.w - 40) / width(b.text));
    let x = p.w / 2 - (width(b.text) * size) / 2;
    [...b.text].forEach((c, i) => {
      const w = width(c) * size;
      const q = clamp((b.t - i * 0.028) / 0.13, 0, 1);
      if (q > 0 && c !== ' ') {
        p.addHalo(p.fxGlow, b.color, x + w / 2, y, size * 0.8, 0.35 * alpha);
        p.text.put(c, x + w / 2, y + (b.t > 0.3 && !fx.calm ? Math.sin(now * 7 + i * 0.6) * 3 : 0), size * (2.4 - 1.4 * ease(q)), q < 0.9 ? '#ffffff' : b.color, alpha * q);
      }
      x += w;
    });
    if (b.sub && b.t > 0.25) p.text.put(b.sub, p.w / 2, y + size * 0.75, 38 * u, p.style.ink, alpha);
  }
  private drawAim(a: Aim, u: number): void {
    const { p, fx, now } = this;
    const { style } = p;
    const { aimX: x0, aimY: y0 } = this;
    const c = a.chain;
    const r = RULES.sparkRadius * this.st.spark * fx.view.s;
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2 + (fx.calm ? 0 : now * 0.9); p.over.dot(x0 + Math.cos(t) * r, y0 + Math.sin(t) * r, 5, '#ffffff', 0.95); }
    p.addHalo(p.fxGlow, style.accent, x0, y0, 18, 1);
    p.over.dot(x0, y0, 7, '#ffffff');
    if (!c.length) return;
    const top = c.length >= this.bestAim && this.bestAim > 2;
    const lines: [string, string][] = [[`Kette ${c.length}`, '#ffffff']];
    if (c.hasUnknown) lines.push(['+ ???', style.unknown]);
    const known = c.fired.filter((id) => this.g.found.includes(id));
    if (known.length) lines.push([known.map((id) => COMBOS[id].name).join(' + '), style.gold]);
    if (c.cleared) lines.push(['räumt alles ab', style.gold]);
    const size = (34 + 28 * Math.min(1, c.length / 24)) * u * (top ? 1.12 : 1);
    const step = 23 * u;
    const need = size * 0.5 + size * 0.68 + lines.length * step;
    const up = y0 - r - need > TOP;
    const x = clamp(x0, 90, p.w - 90);
    const y = up ? y0 - r - size * 0.75 : y0 + r + size * 0.8;
    p.text.put(ui.fmt(c.sure) + ' kW', x, y, size, top ? style.accent : '#ffffff');
    lines.forEach(([text, color], i) => p.text.put(text, x, y + (up ? -1 : 1) * (size * 0.68 + i * step), (i ? 27 : 24) * u, color));
  }
}

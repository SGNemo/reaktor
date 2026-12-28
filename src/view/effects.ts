import type { ComboId } from '../content';
import { COMBO_LOOKS } from '../content/looks';
import type { Painter } from './painter';
import { routeToHouse, type City } from './city';
import { PIXEL } from './style';
import { BOLT, SPLASH } from './water';
import type { Pop, PopLook } from './pops';
import { DRAW, GLOW, drawSign, type Sign } from './signs';

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ease = (k: number) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const TAU = Math.PI * 2;
const rnd = Math.random;
/** Laufzeit des Stroms von der Kette ins Haus. */
const FLOW = 0.55;

/** Lage des Feldes auf dem Bildschirm. */
export interface View { s: number; ox: number; oy: number }
type Point = { x: number; y: number };
interface Timed { t: number; d: number }
interface Ring extends Timed, Point { r: number; color: string; w: number }
interface Bit extends Timed, Point { vx: number; vy: number; color: string; coin: boolean }
interface Streak extends Timed { a: Point; b: Point; color: string; rocket: boolean }
interface Float extends Timed, Point { text: string; color: string; size: number; screen: boolean }
interface Lamp extends Timed, Point { r: number; a: number; hold: boolean; color: string | undefined }
interface Bloom extends Timed, Point { kind: number; color: string; core: string; r: number; turn: number; glow: number }
interface Shock extends Timed, Point { r: number; w: number; screen: boolean }
interface Pulse extends Timed { path: [number, number][] }
/** d = so lange läuft der Strom, bis er ankommt. hold = so lange bleibt die Leitung danach. */
export interface Wire extends Timed { path: [number, number][]; color: string; hold: number; fade: number | null }
/** Die Zahl nach einer Kette: Sie zählt hoch, steht kurz und fliegt dann ins Haus. Beim letzten Funken zählt sie vorher weiter zur Summe des Runs. */
export interface Payout {
  got: number;
  n: number;
  t: number;
  big: number;
  low: boolean;
  /** Steht über der Zahl. */
  top: string;
  /** Hier kommt die Zahl an, in Bildschirmpixeln. */
  to: Point;
  /** Summe des ganzen Runs, nur nach dem letzten Funken. */
  run: { sum: number; label: string; note: string; /** Reicht der Strom für nichts, zeigt ein Balken den Weg zum nächsten Skill. Anteile von 0 bis 1. */ goal: { text: string; from: number; to: number } | null } | null;
  /** Kommt ohne eigene Lichtwelle an. */
  calm?: boolean;
  /** Ab dann fliegt sie. */
  fly: number;
}
/** So lange zählt eine Zahl hoch, und so lange fliegt sie ins Haus. */
export const COUNT = 0.32;
export const FLY = 0.3;
/** Ab hier zählt die Zahl der letzten Kette weiter zur Summe des Runs. */
export const TOTAL = 0.75;
export interface Hole extends Point { id: ComboId; armed: boolean; t: number; start: number }

/** Alle laufenden Effekte. Zeitangaben in Sekunden, Orte in Feldeinheiten, außer screen = true. */
export class Effects {
  calm = false;
  /** Schwacher Rechner: weniger Funkenflug. */
  lean = false;
  /** Sehr lange Kette: Kleine Auftritte, die oft vorkommen, werden schmaler, damit der Hauptweg zu sehen bleibt. */
  crowded = false;
  rings: Ring[] = [];
  bits: Bit[] = [];
  streaks: Streak[] = [];
  floats: Float[] = [];
  lamps: Lamp[] = [];
  blooms: Bloom[] = [];
  shocks: Shock[] = [];
  /** Platzende Teilchen. Wie, bestimmt ihre Art. */
  pops: (Timed & Point & { size: number; color: string; seed: number; look: PopLook })[] = [];
  /** Lichtwellen, die durch die Stadt laufen. */
  surges: (Timed & Point & { r: number; color: string; a: number })[] = [];
  /** Zeichen der Kombis, als Licht in den Straßen. r in Bildschirmpixeln. */
  signs: (Timed & Point & { r: number; color: string; sign: Sign })[] = [];
  /** Diese Farbe hat Licht, das keine eigene mitbringt, zum Beispiel während eine Kombi auftritt. */
  tone: string | undefined;
  /** Wellen auf dem Wasser. Sieht man nur dort, wo Wasser ist. */
  splashes: (Timed & Point & { power: number })[] = [];
  /** Strom, der durchs Becken springt. */
  bolts: (Timed & { a: Point; b: Point; pool?: Point & { r: number }; seed: number })[] = [];
  strikes: (Timed & Point & { r: number; color: string })[] = [];
  pulses: Pulse[] = [];
  wires: Wire[] = [];
  holes: Hole[] = [];
  /** Strom schießt von hier durch alle Straßen der Stadt, auch durch die dunklen. x und y im Feld. */
  rush: (Timed & { x: number; y: number; color: string; a: number }) | null = null;
  /** Schluss einer langen Kette: Alles Licht läuft an einem Ort zusammen, dann bricht es als eine Welle durch die ganze Stadt. */
  gather: (Timed & Point & { from: (Point & { color: string })[] }) | null = null;
  tide: (Timed & Point & { r: number; color: string; a: number }) | null = null;
  banner: (Timed & { text: string; sub: string; color: string }) | null = null;
  /** Namen von Kombis, die gerade von einer neueren abgelöst wurden. Sie bleiben klein darunter stehen. */
  past: (Timed & { text: string; color: string; /** Zum wievielten Mal in diesem Run. */ n?: number })[] = [];
  payout: Payout | null = null;
  shake = 0;
  flash = 0;
  flashColor = '#ffffff';
  shade = 0;
  shadeTo = 0;
  zoom = 0;
  punch = 0;
  freeze = 0;
  view: View = { s: 1, ox: 0, oy: 0 };

  constructor(private p: Painter) {}
  X = (x: number) => this.view.ox + x * this.view.s;
  Y = (y: number) => this.view.oy + y * this.view.s;

  clear(): void {
    this.splashes = []; this.bolts = [];
    this.rings = []; this.bits = []; this.streaks = []; this.floats = []; this.lamps = []; this.blooms = [];
    this.shocks = []; this.strikes = []; this.pops = []; this.pulses = []; this.wires = []; this.holes = [];
    this.surges = []; this.signs = []; this.tone = undefined;
    this.past = [];
    this.called.clear();
    this.banner = this.payout = this.rush = this.gather = this.tide = null;
    this.shake = this.flash = this.shade = this.shadeTo = this.zoom = this.punch = this.freeze = 0;
    this.seen = { flash: 0, shade: 0 };
  }
  /** Neuer Name groß, der alte rutscht klein darunter, damit man jeden lesen kann. */
  name(text: string, sub: string, d: number, color: string): void {
    const old = this.banner;
    if (old && old.t < old.d - 0.3) this.past = [{ text: old.text, color: old.color, t: 0, d: 1.5 }, ...this.past].slice(0, 4);
    this.banner = { text, sub, t: 0, d, color };
  }
  /** Dieselbe Kombi noch einmal im Run: nur klein, mit Zähler. */
  again(text: string, n: number, color: string): void {
    const old = this.past.find((o) => o.text === text);
    if (old) { old.n = n; old.t = 0; old.d = 1.3; } else this.past = [{ text, color, n, t: 0, d: 1.3 }, ...this.past].slice(0, 4);
  }
  /** Wie oft ein Gerät im Viertel in diesem Run schon mit Namen dran war. */
  private called = new Map<string, number>();
  /** Name für ein Gerät im Viertel: einmal pro Run groß, danach klein mit Zähler. */
  call(text: string, d: number, color: string): void {
    const n = (this.called.get(text) ?? 0) + 1;
    this.called.set(text, n);
    if (n > 1) this.again(text, n, color); else this.name(text, '', d, color);
  }
  kick(n: number): void { if (!this.calm) this.shake = Math.min(22, Math.max(this.shake, n)); }
  blink(v: number, color = '#ffffff'): void {
    v *= this.beat() * (this.calm ? 0.2 : 1);
    if (v > this.flash) this.flashColor = color;
    this.flash = Math.max(this.flash, v);
  }
  /**
   * Große helle Momente sind gezählt, damit das Bild nie flackert: höchstens drei pro Sekunde, im ruhigen Modus einer.
   * 1 = er darf voll leuchten, sonst bleibt nur ein Schimmer. Was gleichzeitig kommt, zählt als einer.
   */
  private beat(): number {
    const now = this.clock;
    this.beats = this.beats.filter((t) => now - t < 1.05);
    if (this.beats.some((t) => now - t < 0.09)) return 1;
    if (this.beats.length >= (this.calm ? 1 : 3)) return 0.15;
    this.beats.push(now);
    return 1;
  }
  /** Darf dieser Einschlag voll zuschlagen, also das Dunkel wegreißen und heranzoomen? Sonst war gerade schon genug los. */
  loud(): boolean { return this.beat() === 1; }
  private beats: number[] = [];
  private clock = 0;
  /** Startet ihn. Er zählt als großer heller Moment: Läuft schon einer oder ist gerade genug los, fällt er aus. Im ruhigen Modus langsam und matt. */
  race(x: number, y: number, color: string): void {
    if (this.rush || this.beat() < 1) return;
    this.rush = { x, y, t: 0, d: this.calm ? 2.2 : 1.1, color, a: this.calm ? 0.3 : 0.7 };
    // Er macht jede Straße einmal hell und wieder dunkel, darum zählt er doppelt.
    this.beats.push(this.clock - 0.1);
  }
  /** Die große Welle am Schluss, r = bis in die fernste Ecke. force von 0 bis 1 ist die Länge der Kette. */
  crest(x: number, y: number, r: number, force: number, color: string): void {
    this.gather = null;
    this.tide = { x, y, r, color, t: 0, d: this.calm ? 2.4 : 1.5, a: (this.calm ? 0.45 : 0.8 + 0.2 * force) * this.beat() };
    if (this.loud()) { this.shade = 0; this.zoom = 0.03 + 0.05 * force; }
    this.blink(0.2 + 0.2 * force, color);
    this.race(x, y, color);
    this.shocks.push({ x, y, t: 0, d: 0.9, r: r * this.view.s * 0.7, w: 18, screen: false });
    this.burst(x, y, '#ffffff', 40, 2.2);
    this.burst(x, y, color, 60, 1.8);
  }
  /** Was die Kamera zeigt. Im ruhigen Modus blenden Licht und Dunkel weich über, statt zu springen. */
  seen = { flash: 0, shade: 0 };
  stop(s: number): void { if (!this.calm) this.freeze = Math.max(this.freeze, s); }
  lamp(x: number, y: number, r: number, d: number, a = 1, hold = false, color = this.tone): void {
    this.lamps.push({ x, y, r, d, a, hold, color, t: 0 });
    if (!hold) this.splash(x, y, clamp(r / 110, 0.25, 1));
    if (this.lamps.length > 110) this.lamps.shift();
  }
  /** Eine Lichtwelle läuft von hier durch die Straßen. Große zählen als heller Moment. r in Feldeinheiten. */
  surge(x: number, y: number, r: number, color: string, a = 1, d = 0.8): void {
    this.surges.push({ x, y, r, color, t: 0, d: this.calm ? d * 1.6 : d, a: a * this.beat() * (this.calm ? 0.45 : 1) });
  }
  /** Das Zeichen einer Kombi. */
  mark(x: number, y: number, r: number, sign: Sign, color: string): void { this.signs = [...this.signs.slice(-2), { x, y, r, sign, color, t: 0, d: DRAW + GLOW }]; }
  splash(x: number, y: number, power: number): void { this.splashes.push({ x, y, power, t: 0, d: SPLASH }); if (this.splashes.length > 40) this.splashes.shift(); }
  /** Strom springt übers Wasser von a nach b. */
  bolt(a: Point, b: Point, pool?: Point & { r: number }): void { this.bolts.push({ a, b, ...(pool ? { pool } : {}), seed: rnd() * 100, t: 0, d: BOLT * 2.6 }); this.splash(a.x, a.y, 1); this.splash(b.x, b.y, 0.8); }
  ring(x: number, y: number, r: number, d: number, color: string, w: number): void { this.rings.push({ x, y, r, d, color, w, t: 0 }); }
  float(text: string, x: number, y: number, size: number, color: string, d: number, screen = false): void { this.floats.push({ text, x, y, size, color, d, t: 0, screen }); }
  burst(x: number, y: number, color: string, n: number, v = 1): void {
    if (this.calm || this.lean) n = Math.ceil(n / (this.calm ? 3 : 2));
    for (let i = 0; i < n && this.bits.length < 650; i++) {
      const a = rnd() * TAU;
      const q = (60 + rnd() * 250) * v;
      this.bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 0, d: 0.3 + rnd() * 0.5, color, coin: false });
    }
  }
  coins(w: number, h: number, colors: string[]): void {
    for (let i = 0; i < (this.calm ? 16 : 80); i++)
      this.bits.push({ x: w * rnd(), y: -h * (0.05 + rnd() * 0.7), vx: 0, vy: h * (1 + rnd() * 0.5), t: 0, d: 1.7, color: colors[i % 3 ? 0 : 1]!, coin: true });
  }
  streak(a: Point, b: Point, wait: number, d: number, color: string, rocket: boolean): void {
    this.streaks.push({ a, b: { x: b.x, y: b.y }, t: -wait, d, color, rocket });
  }
  bloom(x: number, y: number, color: string, core: string): void {
    this.blooms.push({ x, y, t: 0, d: 1.5, glow: this.beat(), kind: this.blooms.length % 3, color, core, r: 185 + 60 * rnd(), turn: rnd() * 9 });
  }
  /** Strom fließt über die Straßen zum Haus: ein paar Zuleitungen, eine gemeinsame Leitung, viele Funken. Ziel in Bildschirmpixeln. */
  flow(city: City, from: { x: number; y: number }[], to: Point, n: number, color: string): void {
    const paths = Array.from({ length: Math.min(6, from.length) }, (_, i) => {
      const q = from[Math.floor(((i + 0.5) * from.length) / Math.min(6, from.length))]!;
      return routeToHouse(city, PIXEL, q.x, q.y, to.x, to.y);
    });
    for (const path of paths) this.wires.push({ path, color, t: 0, d: FLOW * 0.7, hold: 0.45, fade: null });
    for (let k = 0; k < n; k++) this.pulses.push({ path: paths[k % paths.length]!, t: -k * 0.015, d: FLOW });
  }

  /** Zündung: Der Funke schlägt ein. power von 0 bis 1 ist die versprochene Kette. */
  strike(x: number, y: number, r: number, power: number, color: string): void {
    const z = this.view.s;
    this.stop(0.05 + 0.03 * power);
    this.kick(5 + 7 * power);
    this.blink(0.06 + 0.06 * power, color);
    this.zoom = this.calm ? 0 : 0.02 + 0.03 * power;
    this.ring(x, y, r, 0.36, '#ffffff', 8);
    this.ring(x, y, r * 0.6, 0.24, color, 6);
    this.shocks.push({ x, y, t: 0, d: 0.42, r: r * z * (1.7 + 1.3 * power), w: 16 + 10 * power, screen: false });
    this.lamp(x, y, r * (2 + power), 0.75, 1, false, color);
    this.surge(x, y, r * (3 + 4 * power), color, 0.8, 0.6 + 0.3 * power);
    this.burst(x, y, '#ffffff', 10 + Math.round(10 * power), 1.5);
    this.burst(x, y, color, 14 + Math.round(16 * power), 1.1);
    this.strikes.push({ x, y, t: 0, d: 0.34, r: r * z * (1.5 + power), color });
  }
  /** Die Zahl ist im Haus angekommen. */
  private land(pay: Payout): void {
    if (this.calm) return;
    const { x, y } = pay.to;
    const [fx, fy] = [(x - this.view.ox) / this.view.s, (y - this.view.oy) / this.view.s];
    this.shocks.push({ x, y, t: 0, d: 0.35, r: 50 + 40 * pay.big, w: 9, screen: true });
    this.lamp(fx, fy, (110 + 90 * pay.big) / this.view.s, 0.7, 1, false, this.p.style.accent);
    // Nach der großen Welle kommt keine zweite, die Zahl soll in Ruhe ankommen.
    if (!pay.calm) this.surge(fx, fy, (260 + 900 * pay.big) / this.view.s, this.p.style.accent, 0.6 + 0.4 * pay.big, 0.7 + 0.6 * pay.big);
    this.burst(fx, fy, this.p.style.accent, 10 + Math.round(14 * pay.big), 0.8);
    this.kick(2 + 3 * pay.big);
  }

  /** dt = echte Zeit, chainDt = Zeit der Kette (Zeitlupe). */
  update(dt: number, chainDt: number): void {
    const slow = this.freeze > 0;
    const fd = slow ? dt * 0.2 : dt;
    for (const list of [this.rings, this.bits, this.floats, this.blooms, this.lamps, this.shocks, this.strikes, this.pops, this.splashes, this.bolts, this.surges, this.signs] as Timed[][]) for (const o of list) o.t += fd;
    for (const h of this.holes) h.t += fd;
    for (const w of this.wires) {
      w.t += fd;
      if (w.t > w.d + w.hold) w.fade ??= 1;
      if (w.fade !== null) w.fade -= dt * 2.2;
    }
    for (const p of this.pulses) p.t += dt;
    for (const s of this.streaks) s.t += s.rocket ? chainDt : slow ? 0 : Math.max(chainDt, dt * 0.4);
    const hole = this.holes.find((h) => !h.armed);
    const drag = Math.pow(0.955, fd * 60);
    for (const b of this.bits) {
      if (hole) {
        const dx = hole.x - b.x;
        const dy = hole.y - b.y;
        const q = Math.hypot(dx, dy) + 30;
        b.vx += ((dx * 26 - dy * 16) / q) * 60 * fd;
        b.vy += ((dy * 26 + dx * 16) / q) * 60 * fd;
      }
      b.x += b.vx * fd;
      b.y += b.vy * fd;
      if (!b.coin) { b.vx *= drag; b.vy *= drag; }
    }
    for (const f of this.floats) f.y -= (f.screen ? 9 : 30) * fd;
    const live = <T extends Timed>(a: T[], extra = 0) => a.filter((o) => o.t < o.d + extra);
    this.rings = live(this.rings); this.bits = live(this.bits); this.floats = live(this.floats); this.blooms = live(this.blooms);
    this.lamps = this.lamps.filter((o) => o.hold || o.t < o.d); this.shocks = live(this.shocks); this.strikes = live(this.strikes); this.pops = live(this.pops); this.surges = live(this.surges); this.signs = live(this.signs); this.splashes = live(this.splashes); this.bolts = live(this.bolts); this.pulses = live(this.pulses); this.streaks = live(this.streaks, 0.15);
    this.wires = this.wires.filter((w) => w.fade === null || w.fade > 0);
    if (this.rush && (this.rush.t += dt) > this.rush.d) this.rush = null;
    if (this.gather) this.gather.t = Math.min(this.gather.d, this.gather.t + dt);
    if (this.tide && (this.tide.t += dt) > this.tide.d) this.tide = null;
    if (this.banner && (this.banner.t += dt) > this.banner.d) this.banner = null;
    for (const o of this.past) o.t += dt;
    this.past = this.past.filter((o) => o.t < o.d);
    if (this.payout && (this.payout.t += dt) > this.payout.fly + FLY) { this.land(this.payout); this.payout = null; }
    this.shake *= Math.pow(0.0012, dt);
    if (this.shake < 0.25) this.shake = 0;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.punch = Math.max(0, this.punch - dt * 5);
    this.zoom *= Math.pow(0.004, dt);
    this.shade += (this.shadeTo - this.shade) * Math.min(1, dt * 7);
    this.freeze = Math.max(0, this.freeze - dt);
    this.clock += dt;
    if (this.calm) this.zoom = 0;
    const to = (from: number, goal: number, speed: number) => (this.calm ? from + clamp(goal - from, -speed * dt, speed * dt) : goal);
    this.seen = { flash: to(this.seen.flash, this.flash, 0.4), shade: to(this.seen.shade, this.shade, 0.9) };
  }

  drawLights(): void {
    for (const l of this.lamps) {
      const k = l.hold ? 1 : 1 - l.t / l.d;
      this.p.light(this.X(l.x), this.Y(l.y), l.r * this.view.s * (l.r > 70 ? ease(l.t * (this.calm ? 2.5 : 7)) : 1) * l.a * Math.sqrt(Math.max(0, k)), l.color);
    }
    for (const s of this.surges) { const k = s.t / s.d; this.p.lightRing(this.X(s.x), this.Y(s.y), s.r * this.view.s * ease(k), s.color, s.a * (1 - k) * Math.min(1, s.t / 0.06)); }
    if (this.gather) {
      const { x, y, from, t, d } = this.gather;
      const k = (t / d) ** 2;
      for (const q of from) this.p.light(this.X(q.x + (x - q.x) * k), this.Y(q.y + (y - q.y) * k), 62 - 22 * k, q.color, 0.9);
      this.p.light(this.X(x), this.Y(y), 60 + 150 * k, this.p.style.accent, k);
    }
    // Vorn ein Kamm in der Farbe des Viertels, dahinter steht die ganze Stadt kurz in vollem Licht, so wie sie einmal aussehen wird.
    if (this.tide) {
      const { x, y, r, t, d, color, a } = this.tide;
      const k = t / d;
      const R = r * this.view.s * (0.1 + 1.25 * ease(k * 1.3));
      this.p.light(this.X(x), this.Y(y), R * 1.1, '#ffffff', a * 0.9 * (1 - k) ** 1.4 * Math.min(1, t / 0.08));
      if (k < 0.75) this.p.lightRing(this.X(x), this.Y(y), R, color, a * (1 - k / 0.75));
    }
    // Der laufende Strom beleuchtet die Straße.
    for (const w of this.wires) if (w.t < w.d) this.p.light(...along(w.path, w.t / w.d), 44, w.color);
  }
  /**
   * Frische Leitungen sind dick, hell und liegen oben. Danach werden sie zu schmalen Leiterbahnen,
   * damit auch in langen Ketten der neueste Schritt heraussticht. Der dunkle Rand trennt sie von hellen Straßen.
   */
  drawWires(): void {
    const { p } = this;
    const rest = Math.max(0.4, 0.75 - this.wires.length * 0.008);
    const old = (w: Wire) => clamp((w.t - w.d - 0.2) / 0.35, 0, 1);
    for (const w of [...this.wires].sort((a, b) => old(b) - old(a))) {
      const k = old(w);
      const a = (w.fade === null ? 1 : clamp(w.fade, 0, 1)) * (1 + (rest - 1) * k);
      const size = k < 0.5 ? 8 : 4;
      p.wire(w.path, 1, [[size + 6, p.style.outline, a * 0.75], [2, w.color, a * 0.5]]);
      p.wire(w.path, clamp(w.t / w.d, 0, 1), [[size, w.color, a], [2, '#ffffff', a * (1 - 0.6 * k)]]);
      const [from, to] = [w.path[0]!, w.path[w.path.length - 1]!];
      p.wires.dot(from[0], from[1], size + 6, w.color, a);
      if (w.t >= w.d) {
        p.wires.dot(to[0], to[1], size + 10, p.style.outline, a);
        p.wires.dot(to[0], to[1], size + 6, w.color, a);
        p.wires.dot(to[0], to[1], size - 2, '#ffffff', a);
      } else {
        const [x, y] = along(w.path, w.t / w.d);
        p.addHalo(p.fxGlow, w.color, x, y, 30, 1);
        p.fxGlow.dot(x, y, 12, '#ffffff', 1);
      }
    }
  }
  draw(now: number, u: number, chainTime: number, holeDelay: number): void {
    const { p, X, Y, view } = this;
    for (const r of this.rings) {
      if (r.t < 0) continue;
      const k = r.t / r.d;
      p.ring(p.fx, X(r.x), Y(r.y), r.r * view.s * ease(k), (k < 0.4 ? 6 : 4) * (r.w > 5 ? 1.35 : 1), r.color, 1 - k * 0.8);
    }
    for (const o of this.pops) {
      const k = o.t / o.d;
      const [x, y] = [X(o.x), Y(o.y)];
      const R = o.size * Math.max(0.7, view.s);
      o.look(p, { x, y, R, k, color: o.color, seed: o.seed, calm: this.calm } satisfies Pop);
      p.addDisc(p.over, '#ffffff', x, y, R * 0.34 * (1 - k * 2.6));
    }
    if (this.gather) {
      // Von jedem Glied fliegt ein Funke mit Schweif zur Mitte, dort wächst ein greller Kern.
      const { x, y, from, t, d } = this.gather;
      from.forEach((q, i) => {
        for (let j = 0; j < 5; j++) {
          const k = clamp((t / d) * 1.25 - (i % 7) * 0.035 - j * 0.022, 0, 1) ** 2;
          if (k >= 1) break;
          p.fxGlow.dot(X(q.x + (x - q.x) * k), Y(q.y + (y - q.y) * k), 7 - j, q.color, 0.75 - j * 0.13);
        }
      });
      const k = (t / d) ** 3;
      p.addHalo(p.fxGlow, p.style.accent, X(x), Y(y), 40 + 150 * k, 0.3 + 0.7 * k);
      p.addDisc(p.over, '#ffffff', X(x), Y(y), 4 + 20 * k);
    }
    for (const o of this.signs) drawSign(p, o.sign, { x: X(o.x), y: Y(o.y), r: o.r, t: o.t, color: o.color, calm: this.calm });
    // Der Einschlag ist ein Kreuz aus Licht entlang der Straßen, wie alles auf dieser Platine.
    for (const o of this.strikes) {
      const k = o.t / o.d;
      const long = o.r * (0.5 + 0.5 * ease(k * 2)) * (1 - k * k);
      const w = Math.max(2, Math.round(5 * (1 - k)) * 2);
      const [x, y] = [X(o.x), Y(o.y)];
      p.addHalo(p.fxGlow, o.color, x, y, o.r * 0.9, 0.9 * (1 - k));
      p.fxGlow.rect(x - long, y - w / 2, long * 2, w, '#ffffff', 1 - k * 0.5);
      p.fxGlow.rect(x - w / 2, y - long, w, long * 2, '#ffffff', 1 - k * 0.5);
      p.addDisc(p.over, '#ffffff', x, y, 15 * (1 - k));
    }
    for (const o of this.streaks) {
      if (o.t < 0) continue;
      const k = clamp(o.t / o.d, 0, 1);
      const f = o.t > o.d ? 1 - (o.t - o.d) / 0.15 : 1;
      const lift = o.rocket ? 90 : 0;
      const at = (q: number) => [X(o.a.x + (o.b.x - o.a.x) * q), Y(o.a.y + (o.b.y - o.a.y) * q - lift * Math.sin(q * Math.PI))] as const;
      const n = o.rocket ? 16 : 9;
      for (let j = 0; j < n; j++) {
        const q = k - j * (o.rocket ? 0.022 : 0.035);
        if (q < 0) break;
        const [x, y] = at(q);
        p.fxGlow.dot(x + (o.rocket ? Math.sin(j * 9 + now * 40) * j * 0.25 : 0), y, (o.rocket ? 9 : 6) - j * 0.4, j < 2 ? '#ffffff' : o.color, f * (1 - j / n));
      }
      if (o.rocket && k < 1) p.addHalo(p.fxGlow, o.color, ...at(k), 34, 0.9);
    }
    for (const b of this.bits) p.fx.dot(X(b.x), Y(b.y), b.coin ? 9 : b.t < b.d * 0.4 ? 6 : 4, b.color, b.coin ? 1 : 1 - b.t / b.d);
    for (const b of this.blooms) this.drawBloom(b, now);
    p.setWarp(false);
    for (const h of this.holes) this.drawHole(h, now, chainTime, holeDelay);
    for (const s of this.shocks) {
      if (s.t < 0) continue;
      const k = s.t / s.d;
      const x = s.screen ? s.x : X(s.x);
      const y = s.screen ? s.y : Y(s.y);
      const r = s.r * ease(k);
      for (let i = 0; i < 3; i++) p.ring(p.fxGlow, x, y, Math.max(1, r - i * s.w * (1 - k)), Math.max(4, s.w * (1 - k)), '#ffffff', (this.calm ? 0.4 : 1) * (1 - k) * (0.9 - i * 0.25));
    }
    for (const q of this.pulses) {
      if (q.t < 0) continue;
      const k = q.t / q.d;
      const [x, y] = along(q.path, k * k * (3 - 2 * k));
      p.addHalo(p.fxGlow, p.style.accent, x, y, 20, 0.9);
      p.fxGlow.dot(x, y, 6, '#ffffff', 1);
    }
    for (const f of this.floats) {
      const k = f.t / f.d;
      p.inside(p.text.put(f.text, f.screen ? f.x : X(f.x), f.screen ? f.y : Y(f.y), f.size * 1.12 * u * (k < 0.1 ? 0.5 + k * 5 : 1), f.color, k < 0.7 ? 1 : (1 - k) / 0.3));
    }
  }
  private drawBloom(b: Bloom, now: number): void {
    const { p } = this;
    const k = b.t / b.d;
    const e = 1 - Math.pow(1 - Math.min(1, k * 1.25), 3);
    const x = this.X(b.x);
    const y = this.Y(b.y);
    const willow = b.kind === 2;
    const r = b.r * Math.max(0.6, this.view.s) * (willow ? 1.1 : 1);
    const a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
    p.addHalo(p.fxGlow, b.color, x, y, r * 1.5, (1 - k) * 0.7 * b.glow);
    const n = willow ? 22 : 30;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU + b.turn;
      const len = b.kind === 1 ? 1 : b.kind === 0 ? (i % 2 ? 1 : 0.55) : 0.65 + (0.35 * ((i * 7) % 5)) / 5;
      const flicker = k > 0.6 && !this.calm && (i + Math.floor(now * 24)) % 3 === 0 ? 0.25 : 1;
      for (let j = 0; j < 5; j++) {
        const q = r * len * Math.max(0, e - j * 0.055);
        p.fxGlow.dot(x + Math.cos(t) * q, y + Math.sin(t) * q + (willow ? 70 : 26) * k * k * (1 - j * 0.06), j ? 5 - j * 0.7 : 7, j ? b.color : b.core, a * (1 - j * 0.17) * flicker);
      }
    }
  }
  private drawHole(h: Hole, now: number, chainTime: number, delay: number): void {
    const { p } = this;
    const x = this.X(h.x);
    const y = this.Y(h.y);
    if (h.armed) {
      const r = 13 + 4 * Math.sin(h.t * 18);
      const { glow, core } = COMBO_LOOKS[h.id].spot;
      p.addHalo(p.fxGlow, glow, x, y, r * 4, 0.9);
      p.addDisc(p.over, core, x, y, r * 0.7);
      return;
    }
    if (chainTime >= h.start + delay) return;
    const k = clamp((chainTime - h.start) / delay, 0, 1);
    const z = Math.max(0.6, this.view.s);
    const r = z * (10 + 46 * ease(k * 1.3)) * (k > 0.9 ? 1 - (k - 0.9) * 7 : 1);
    if (!this.calm) p.setWarp(true, x, y, z * (170 + 150 * ease(k)), k);
    p.addHalo(p.fxGlow, p.style.kinds.b, x, y, r * 4.2, 0.9);
    for (let i = 0; i < 150; i++) {
      const lane = i % 9;
      const t = i * 2.4 + now * (9 - lane * 0.6);
      const q = r * (1.08 + lane * 0.16 + 0.05 * Math.sin(i));
      p.over.dot(x + Math.cos(t) * q, y + Math.sin(t) * q * 0.92, 4, lane < 2 ? '#ffffff' : lane < 5 ? p.style.gold : p.style.kinds.b, 1 - lane * 0.09);
    }
    p.addDisc(p.over, '#ffffff', x, y, r + 2.5);
    p.addDisc(p.over, '#000000', x, y, r);
  }
}

export function along(path: [number, number][], k: number): [number, number] {
  const size = (i: number) => Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
  let total = 0;
  for (let i = 1; i < path.length; i++) total += size(i);
  let left = total * k;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const len = size(i);
    if (left <= len && len) return [a[0] + ((b[0] - a[0]) * left) / len, a[1] + ((b[1] - a[1]) * left) / len];
    left -= len;
  }
  return path[path.length - 1]!;
}

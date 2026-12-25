import type { Origin } from '../core/chain';
import type { Particle } from '../core/field';
import type { ComboId } from '../core/game';
import type { Painter } from './painter';
import { route, routeToHouse, type City } from './city';
import { PIXEL } from './style';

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
interface Lamp extends Timed, Point { r: number; a: number; hold: boolean }
interface Bloom extends Timed, Point { kind: number; color: string; core: string; r: number; turn: number }
interface Shock extends Timed, Point { r: number; w: number; screen: boolean }
interface Pulse extends Timed { path: [number, number][] }
/** d = so lange läuft der Strom, bis er ankommt. hold = so lange bleibt die Leitung danach, null = bis zum Ende der Kette. */
export interface Wire extends Timed { path: [number, number][]; color: string; hold: number | null; fade: number | null }
/** Versatz der Leitung auf der Straße. Vorschau und Kette nehmen denselben. */
export const laneOf = (id: number) => ((id % 3) - 1) * 6;
export interface Hole extends Point { id: ComboId; armed: boolean; t: number; start: number }

/** Alle laufenden Effekte. Zeitangaben in Sekunden, Orte in Feldeinheiten, außer screen = true. */
export class Effects {
  calm = false;
  rings: Ring[] = [];
  bits: Bit[] = [];
  streaks: Streak[] = [];
  floats: Float[] = [];
  lamps: Lamp[] = [];
  blooms: Bloom[] = [];
  shocks: Shock[] = [];
  pulses: Pulse[] = [];
  wires: Wire[] = [];
  holes: Hole[] = [];
  banner: (Timed & { text: string; sub: string; color: string }) | null = null;
  payout: { text: string; n: number; t: number; big: number; low: boolean } | null = null;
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
    this.rings = []; this.bits = []; this.streaks = []; this.floats = []; this.lamps = []; this.blooms = [];
    this.shocks = []; this.pulses = []; this.wires = []; this.holes = [];
    this.banner = this.payout = null;
    this.shake = this.flash = this.shade = this.shadeTo = this.zoom = this.punch = this.freeze = 0;
  }
  kick(n: number): void { if (!this.calm) this.shake = Math.min(22, Math.max(this.shake, n)); }
  blink(v: number, color = '#ffffff'): void { this.flash = Math.max(this.flash, this.calm ? v * 0.2 : v); this.flashColor = color; }
  stop(s: number): void { if (!this.calm) this.freeze = Math.max(this.freeze, s); }
  lamp(x: number, y: number, r: number, d: number, a = 1, hold = false): void {
    this.lamps.push({ x, y, r, d, a, hold, t: 0 });
    if (this.lamps.length > 110) this.lamps.shift();
  }
  ring(x: number, y: number, r: number, d: number, color: string, w: number): void { this.rings.push({ x, y, r, d, color, w, t: 0 }); }
  float(text: string, x: number, y: number, size: number, color: string, d: number, screen = false): void { this.floats.push({ text, x, y, size, color, d, t: 0, screen }); }
  burst(x: number, y: number, color: string, n: number, v = 1): void {
    if (this.calm) n = Math.ceil(n / 3);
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
  streak(a: Point, b: Particle, wait: number, d: number, color: string, rocket: boolean): void {
    this.streaks.push({ a, b: { x: b.x, y: b.y }, t: -wait, d, color, rocket });
  }
  bloom(x: number, y: number, color: string, core: string): void {
    this.blooms.push({ x, y, t: 0, d: 1.5, kind: this.blooms.length % 3, color, core, r: 185 + 60 * rnd(), turn: rnd() * 9 });
  }
  /** Leitung vom Auslöser zum Teilchen. Der Strom kommt genau an, wenn es platzt. */
  wire(city: City, q: Particle, from: Origin, time: number, color: string): void {
    this.wires.push({
      path: route(city, PIXEL, this.X(from.x), this.Y(from.y), this.X(q.x), this.Y(q.y), laneOf(q.id)),
      color, t: 0, d: from.pulled ? Math.min(0.15, time) : time, hold: null, fade: null,
    });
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

  /** dt = echte Zeit, chainDt = Zeit der Kette (Zeitlupe). */
  update(dt: number, chainDt: number): void {
    const slow = this.freeze > 0;
    const fd = slow ? dt * 0.2 : dt;
    for (const list of [this.rings, this.bits, this.floats, this.blooms, this.lamps, this.shocks] as Timed[][]) for (const o of list) o.t += fd;
    for (const h of this.holes) h.t += fd;
    for (const w of this.wires) {
      w.t += w.t < w.d ? chainDt : fd;
      if (w.hold !== null && w.t > w.d + w.hold) w.fade ??= 1;
      if (w.fade !== null) w.fade -= dt * 2.2;
    }
    for (const p of this.pulses) p.t += dt;
    for (const s of this.streaks) s.t += s.rocket ? chainDt : slow ? 0 : Math.max(chainDt, dt * 0.4);
    const hole = this.holes.find((h) => h.id === 'loch' && !h.armed);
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
    this.lamps = this.lamps.filter((o) => o.hold || o.t < o.d); this.shocks = live(this.shocks); this.pulses = live(this.pulses); this.streaks = live(this.streaks, 0.15);
    this.wires = this.wires.filter((w) => w.fade === null || w.fade > 0);
    if (this.banner && (this.banner.t += dt) > this.banner.d) this.banner = null;
    if (this.payout && (this.payout.t += dt) > 1.15) this.payout = null;
    this.shake *= Math.pow(0.0012, dt);
    if (this.shake < 0.25) this.shake = 0;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.punch = Math.max(0, this.punch - dt * 5);
    this.zoom *= Math.pow(0.004, dt);
    this.shade += (this.shadeTo - this.shade) * Math.min(1, dt * 7);
    this.freeze = Math.max(0, this.freeze - dt);
  }

  drawLights(): void {
    for (const l of this.lamps) {
      const k = l.hold ? 1 : 1 - l.t / l.d;
      this.p.light(this.X(l.x), this.Y(l.y), l.r * this.view.s * (l.r > 70 ? ease(l.t * 7) : 1) * l.a * Math.sqrt(Math.max(0, k)));
    }
    // Der laufende Strom beleuchtet die Straße.
    for (const w of this.wires) if (w.t < w.d) this.p.light(...along(w.path, w.t / w.d), 34);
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
      const k = r.t / r.d;
      p.ring(p.fx, X(r.x), Y(r.y), r.r * view.s * ease(k), (k < 0.4 ? 6 : 4) * (r.w > 5 ? 1.35 : 1), r.color, 1 - k * 0.8);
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
      for (let i = 0; i < 3; i++) p.ring(p.fxGlow, x, y, Math.max(1, r - i * s.w * (1 - k)), Math.max(4, s.w * (1 - k)), '#ffffff', (1 - k) * (0.9 - i * 0.25));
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
      p.text.put(f.text, f.screen ? f.x : clamp(X(f.x), 80, p.w - 80), f.screen ? f.y : Y(f.y), f.size * 1.12 * u * (k < 0.1 ? 0.5 + k * 5 : 1), f.color, k < 0.7 ? 1 : (1 - k) / 0.3);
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
    p.addHalo(p.fxGlow, b.color, x, y, r * 1.5, (1 - k) * 0.7);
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
    const dark = h.id === 'loch';
    if (h.armed) {
      const r = 13 + 4 * Math.sin(h.t * 18);
      p.addHalo(p.fxGlow, dark ? '#b9a5ff' : p.style.gold, x, y, r * 4, 0.9);
      p.addDisc(p.over, dark ? '#000000' : '#fff3c4', x, y, r * 0.7);
      return;
    }
    if (!dark || chainTime >= h.start + delay) return;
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

function along(path: [number, number][], k: number): [number, number] {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.abs(path[i]![0] - path[i - 1]![0]) + Math.abs(path[i]![1] - path[i - 1]![1]);
  let left = total * k;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
    if (left <= len && len) return [a[0] + ((b[0] - a[0]) * left) / len, a[1] + ((b[1] - a[1]) * left) / len];
    left -= len;
  }
  return path[path.length - 1]!;
}

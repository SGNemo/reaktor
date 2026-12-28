import { makeRng } from '../core/rng';
import type { CityPlan, PixelArt, QuarterStyle } from './style';

/** Baukasten für die Stadtpläne der Viertel. Alles in Stadtpixeln, alles wird zugleich dunkel und beleuchtet gemalt. */

/** Was an einem Stadtpixel liegt. */
export const GROUND = 0;
export const ROAD = 1;
export const WATER = 2;
export const BUILT = 3;
export const OPEN = 4;
/** Gleise: Straßen führen darüber wie über Wasser. */
export const RAIL = 5;

/** Kurzform für ein Pixelbild auf einem Dach. */
export const art = (colors: Record<string, string>, ...rows: string[]): PixelArt => ({ rows, colors });

export interface Box { x: number; y: number; w: number; h: number }
/** Gerades Stück Straße. at = Mitte, immer gerade Zahl, damit der Strom genau darauf liegt. */
export interface Run { vertical: boolean; at: number; from: number; to: number; size: number }
export interface Light { x: number; y: number; color: string }
export interface Spot { x: number; y: number; /** Halbe Breite und Höhe, für die Klammern um das nächste Haus. */ w: number; h: number }
/** Farbe im Licht. Die dunkle Fassung entsteht daraus, außer man gibt beide an. */
export type Hue = string | readonly [dark: string, lit: string];

const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
const parse = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const pack = (r: number, g: number, b: number) => ((255 << 24) | (clamp(b) << 16) | (clamp(g) << 8) | clamp(r)) >>> 0;
const even = (v: number) => Math.round(v / 2) * 2;
const shades = new Map<string, string>();
/** Heller (über 1) oder dunkler. */
export function tint(c: string, f: number): string {
  const key = c + f;
  let q = shades.get(key);
  if (!q) shades.set(key, (q = '#' + parse(c).map((v) => clamp(v * f).toString(16).padStart(2, '0')).join('')));
  return q;
}

export class Kit {
  readonly dark: Uint32Array;
  readonly lit: Uint32Array;
  readonly kind: Uint8Array;
  readonly r: () => number;
  readonly runs: Run[] = [];
  readonly rings: { x: number; y: number; r: number; size: number }[] = [];
  /** Krumme Wege, auf denen Autos fahren. */
  readonly trails: { pts: [number, number][]; size: number }[] = [];
  readonly lamps: { x: number; y: number }[] = [];
  readonly keeps: { x: number; y: number }[] = [];
  readonly spots: Spot[] = [];
  readonly own: Light[][] = Array.from({ length: 12 }, () => []);
  readonly windows: Light[] = [];
  /** Orte, die das Eigenleben des Viertels später braucht: Schornsteine, Gleise, Fahrwasser. */
  readonly marks: Record<string, { x: number; y: number }[]> = {};
  private owner = -1;
  private inks = new Map<string, [number, number]>();
  private night: [number, number, number];
  private paved = 0;
  private pavedRings = 0;

  constructor(readonly w: number, readonly h: number, readonly plan: CityPlan, readonly style: Pick<QuarterStyle, 'night' | 'street'>) {
    this.dark = new Uint32Array(w * h);
    this.lit = new Uint32Array(w * h);
    this.kind = new Uint8Array(w * h);
    this.r = makeRng(plan.seed);
    this.night = parse(style.night);
    this.rect(0, 0, w, h, plan.ground);
  }

  // Zufall
  int(a: number, b: number): number { return a + Math.floor(this.r() * (b - a + 1)); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.r() * list.length)]!; }

  // Farbe und Fläche
  private ink(c: Hue): [number, number] {
    const key = typeof c === 'string' ? c : c[0] + c[1];
    let q = this.inks.get(key);
    if (!q) {
      const [r, g, b] = parse(typeof c === 'string' ? c : c[1]);
      const l = pack(r, g, b);
      if (typeof c === 'string') {
        // Nachts bleibt nur ein Hauch der Farbe übrig, eher grau als bunt.
        const grey = r * 0.3 + g * 0.55 + b * 0.15;
        const [nr, ng, nb] = this.night;
        const n = (v: number, base: number) => base + (grey * 0.6 + v * 0.4 - base) * 0.12;
        q = [pack(n(r, nr), n(g, ng), n(b, nb)), l];
      } else q = [pack(...parse(c[0])), l];
      this.inks.set(key, q);
    }
    return q;
  }
  rect(x: number, y: number, w: number, h: number, c: Hue, kind = -1): void {
    x = Math.floor(x); y = Math.floor(y); w = Math.floor(w); h = Math.floor(h);
    const [d, l] = this.ink(c);
    const [x0, x1, y1] = [Math.max(0, x), Math.min(this.w, x + w), Math.min(this.h, y + h)];
    if (x1 <= x0) return;
    // Wege und Linien setzen fast nur einzelne Pixel, da ist fill() viel langsamer als eine Schleife.
    if (x1 - x0 < 24) {
      for (let j = Math.max(0, y); j < y1; j++) for (let o = j * this.w + x0, e = j * this.w + x1; o < e; o++) {
        this.dark[o] = d;
        this.lit[o] = l;
        if (kind >= 0) this.kind[o] = kind;
      }
      return;
    }
    for (let j = Math.max(0, y); j < y1; j++) {
      const o = j * this.w;
      this.dark.fill(d, o + x0, o + x1);
      this.lit.fill(l, o + x0, o + x1);
      if (kind >= 0) this.kind.fill(kind, o + x0, o + x1);
    }
  }
  /** Schatten: macht dunkler, was schon da ist. */
  shade(x: number, y: number, w: number, h: number, f = 0.6): void {
    x = Math.floor(x); y = Math.floor(y);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
      const o = j * this.w + i;
      if (this.kind[o] === WATER) continue;
      for (const a of [this.dark, this.lit]) { const v = a[o]!; a[o] = pack((v & 255) * f, ((v >> 8) & 255) * f, ((v >> 16) & 255) * f); }
    }
  }
  at(x: number, y: number): number { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.kind[Math.floor(y) * this.w + Math.floor(x)]!; }
  /** Ist hier alles nur Boden? */
  free(x: number, y: number, w: number, h: number, also = -9): boolean {
    for (let j = y; j <= y + h; j += Math.min(3, Math.max(1, h))) for (let i = x; i <= x + w; i += Math.min(3, Math.max(1, w))) { const k = this.at(i, j); if (k > 0 && k !== also) return false; }
    return true;
  }
  /** Anteil Wasser in einem Kasten. */
  wet(b: Box): number {
    let [n, k] = [0, 0];
    for (let y = b.y; y < b.y + b.h; y += 3) for (let x = b.x; x < b.x + b.w; x += 3) { n++; if (this.at(x, y) === WATER) k++; }
    return n ? k / n : 0;
  }
  disc(x: number, y: number, r: number, c: Hue, kind = -1, squash = 1): void {
    for (let j = Math.ceil(-r * squash); j <= r * squash; j++) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - (j / squash) ** 2)));
      this.rect(x - half, y + j, half * 2 + 1, 1, c, kind);
    }
  }
  hoop(x: number, y: number, r: number, size: number, c: Hue, kind = -1): void {
    const o = r - size;
    for (let j = -r; j <= r; j++) {
      const out = Math.round(Math.sqrt(r * r - j * j));
      const inn = Math.abs(j) < o ? Math.round(Math.sqrt(o * o - j * j)) : 0;
      if (!inn) this.rect(x - out, y + j, out * 2 + 1, 1, c, kind);
      else { this.rect(x - out, y + j, out - inn, 1, c, kind); this.rect(x + inn + 1, y + j, out - inn, 1, c, kind); }
    }
  }
  /** Schräge Linie aus Pixeln. */
  line(x1: number, y1: number, x2: number, y2: number, size: number, c: Hue, kind = -1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
    for (let i = 0; i <= n; i++) this.rect(x1 + ((x2 - x1) * i) / n - (size - 1) / 2, y1 + ((y2 - y1) * i) / n - (size - 1) / 2, size, size, c, kind);
  }
  /** Weicher Zug durch alle Punkte, zum Beispiel ein Fluss oder ein Parkweg. */
  curve(pts: readonly (readonly [number, number])[], step: (x: number, y: number) => void): void {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b, c, d] = [pts[Math.max(0, i - 1)]!, pts[i]!, pts[i + 1]!, pts[Math.min(pts.length - 1, i + 2)]!];
      const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
        step(f(0), f(1));
      }
    }
  }
  river(pts: readonly (readonly [number, number])[], width: number): void {
    const { water } = this.plan;
    this.curve(pts, (x, y) => this.disc(x, y, width / 2 + 2, water.shore));
    this.curve(pts, (x, y) => this.disc(x, y, width / 2, water.color, WATER));
  }
  /** Eckiges Becken mit Kaimauer. */
  basin(x: number, y: number, w: number, h: number, wall = 2): void {
    const { water } = this.plan;
    for (let j = Math.floor(y) - wall; j < y + h + wall; j++) for (let i = Math.floor(x) - wall; i < x + w + wall; i++) if (this.at(i, j) !== WATER) this.rect(i, j, 1, 1, water.shore);
    this.rect(x, y, w, h, water.color, WATER);
  }
  /** Fester Boden im Wasser: Pier, Mole, Insel. */
  pier(x: number, y: number, w: number, h: number, c: Hue): void {
    this.rect(x, y, w, h + 3, tint(this.plan.water.shore, 0.45), BUILT);
    this.rect(x, y, w, h, this.plan.water.shore, OPEN);
    this.rect(x + 2, y + 2, w - 4, h - 4, c, OPEN);
  }

  // Straßen
  /** Merkt sich eine Straße. dry = endet am Wasser statt eine Brücke zu schlagen. */
  street(vertical: boolean, at: number, from: number, to: number, size: number, dry = true): void {
    at = even(at);
    const lim = vertical ? this.h : this.w;
    from = Math.max(-4, Math.round(from)); to = Math.min(lim + 4, Math.round(to));
    if (!dry) { if (to > from) this.runs.push({ vertical, at, from, to, size }); return; }
    let start = from;
    const half = size / 2 + 2;
    const end = (q: number) => { if (q - start > 14) this.runs.push({ vertical, at, from: start, to: q, size }); };
    for (let q = from; q <= to; q++) {
      const hit = [-half, 0, half].some((o) => { const k = vertical ? this.at(at + o, q) : this.at(q, at + o); return k === WATER || k === BUILT || k === RAIL; });
      if (hit) { end(q - 2); start = q + 3; }
    }
    end(to);
  }
  ring(x: number, y: number, r: number, size: number): void { this.rings.push({ x: even(x), y: even(y), r: Math.round(r), size }); }
  /** Malt alles, was seit dem letzten Mal an Straßen dazugekommen ist: Rand, Belag, Brücken, Mittelstreifen, Lötpunkte. */
  pave(o: { lane?: boolean; nodes?: boolean } = {}): void {
    const { plan } = this;
    const runs = this.runs.slice(this.paved);
    const rings = this.rings.slice(this.pavedRings);
    const put = (q: Run, a: number, len: number, off: number, size: number, c: Hue, kind = -1) => (q.vertical ? this.rect(q.at + off, a, size, len, c, kind) : this.rect(a, q.at + off, len, size, c, kind));
    const over = runs.map((q) => { const at: number[] = []; for (let a = q.from; a < q.to; a++) { const k = q.vertical ? this.at(q.at, a) : this.at(a, q.at); if (k === WATER || k === RAIL) at.push(a); } return at; });
    for (const q of runs) if (q.size >= 6) put(q, q.from - 1, q.to - q.from + 2, -q.size / 2 - 1, q.size + 2, plan.kerb);
    for (const q of rings) this.hoop(q.x, q.y, q.r + q.size / 2 + 1, q.size + 2, plan.kerb);
    for (const q of runs) put(q, q.from, q.to - q.from, -q.size / 2, q.size, q.size < 6 ? plan.alley : q.size > 8 ? plan.main : plan.road, ROAD);
    for (const q of rings) this.hoop(q.x, q.y, q.r + q.size / 2, q.size, q.size > 8 ? plan.main : plan.road, ROAD);
    runs.forEach((q, i) => over[i]!.forEach((a) => {
      put(q, a, 1, -q.size / 2 - 2, 2, plan.rail);
      put(q, a, 1, q.size / 2, 2, plan.rail);
      if (q.vertical) this.shade(q.at + q.size / 2 + 2, a, 3, 1, 0.55); else this.shade(a, q.at + q.size / 2 + 2, 1, 3, 0.55);
      if (a % 9 === 0) { put(q, a, 2, -q.size / 2 - 3, 2, tint(plan.rail, 1.3)); put(q, a, 2, q.size / 2 + 1, 2, tint(plan.rail, 1.3)); }
    }));
    if (o.lane !== false) {
      for (const q of runs) if (q.size >= 6) for (let a = Math.ceil(q.from / 8) * 8; a < q.to - 3; a += 8) {
        put(q, a, 4, 0, 1, plan.lane);
        if (q.size >= 14) for (const s of [-q.size / 4, q.size / 4]) put(q, a, 3, Math.round(s), 1, plan.lane);
      }
    }
    if (o.nodes !== false) for (const q of runs) if (q.vertical && q.size >= 6) for (const p of this.runs) {
      if (p.vertical || p.size < 6 || p.at < q.from - 5 || p.at > q.to + 5 || q.at < p.from - 5 || q.at > p.to + 5) continue;
      // Lötpunkte an den Kreuzungen: Die Stadt ist eine Platine.
      const z = Math.min(p.size, q.size) >= 10 ? 5 : 3;
      this.rect(q.at - (z >> 1), p.at - (z >> 1), z, z, plan.node);
      this.rect(q.at - (z >> 2), p.at - (z >> 2), z >> 1, z >> 1, plan.road);
    }
    this.paved = this.runs.length;
    this.pavedRings = this.rings.length;
  }
  /** Teilt eine Fläche in ungleiche Blöcke. Jeder Schnitt endet an der vorigen Straße, so entstehen Gassen statt eines Rasters. */
  split(b: Box, o: { min: number; max: number; size: (depth: number) => number; skew?: number }, depth = 0): Box[] {
    const s = o.size(depth);
    const tall = b.h > b.w * (0.8 + this.r() * 0.4);
    const long = tall ? b.h : b.w;
    if (long < o.min * 2 + s || (long < o.max && this.r() < 0.55)) return [b];
    const skew = o.skew ?? 0.18;
    const cut = Math.max(o.min, Math.min(long - o.min - s, long * (0.5 + (this.r() - 0.5) * 2 * skew) - s / 2));
    const mid = even((tall ? b.y : b.x) + cut + s / 2);
    const half = s / 2;
    if (tall) {
      this.street(false, mid, b.x - 1, b.x + b.w + 1, s);
      return [...this.split({ ...b, h: mid - half - b.y }, o, depth + 1), ...this.split({ ...b, y: mid + half, h: b.y + b.h - mid - half }, o, depth + 1)];
    }
    this.street(true, mid, b.y - 1, b.y + b.h + 1, s);
    return [...this.split({ ...b, w: mid - half - b.x }, o, depth + 1), ...this.split({ ...b, x: mid + half, w: b.x + b.w - mid - half }, o, depth + 1)];
  }

  /** Gleis durch alle Punkte: Schotter, Schwellen, zwei Schienen. Mehrere Gleise zusammen übergeben, dann liegen die Weichen sauber. */
  tracks(list: readonly (readonly [number, number])[][], c: { bed: string; tie: string; rail: string }): void {
    const walk = (pts: readonly (readonly [number, number])[], step: (x: number, y: number, nx: number, ny: number, i: number) => void) => {
      let n = 0;
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1]!, pts[i]!];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        for (let d = 0; d < len; d += 0.8, n++) step(a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len, -(b[1] - a[1]) / len, (b[0] - a[0]) / len, n);
      }
    };
    for (const t of list) walk(t, (x, y, nx, ny) => { for (let o = -5; o <= 5; o++) this.rect(x + nx * o, y + ny * o, 1, 1, c.bed, RAIL); });
    for (const t of list) walk(t, (x, y, nx, ny, i) => { if (i % 5 === 0) for (let o = -4; o <= 4; o++) this.rect(x + nx * o, y + ny * o, 1, 1, c.tie); });
    for (const t of list) walk(t, (x, y, nx, ny) => { for (const o of [-2.5, 2.5]) this.rect(x + nx * o, y + ny * o, 1, 1, c.rail); });
  }
  /** Krumme Straße auf Stelzen, wirft Schatten. */
  highway(pts: readonly (readonly [number, number])[], size: number, c: { deck: string; edge: string; lane: string }): void {
    const all: [number, number][] = [];
    this.curve(pts, (x, y) => { all.push([x, y]); });
    all.forEach(([x, y], i) => { if (i % 2 === 0) this.shade(x + size * 0.2, y + size * 0.4, size * 0.8, size * 0.8, 0.86); });
    for (const [x, y] of all) this.disc(x, y, size / 2, c.edge, OPEN);
    for (const [x, y] of all) this.disc(x, y, size / 2 - 1, c.deck, OPEN);
    all.forEach(([x, y], i) => { if (i % 7 < 3) this.rect(x, y, 1, 1, c.lane); });
    this.trails.push({ pts: all.filter((_, i) => i % 4 === 0), size });
  }

  // Häuser
  private window(x: number, y: number, on: boolean, c: string): void {
    this.rect(x, y, 2, 2, ['#080512', on ? c : '#241230']);
    if (x < 1 || y < 1 || x > this.w - 3 || y > this.h - 3) return;
    if (this.owner >= 0) this.own[this.owner]!.push({ x: Math.floor(x), y: Math.floor(y), color: c });
    else if (on) this.windows.push({ x: Math.floor(x), y: Math.floor(y), color: c });
  }
  /** Fensterreihen auf einer Wand. */
  panes(x: number, y: number, w: number, h: number, step = 4, rise = 4): void {
    const { windows } = this.plan;
    for (let j = y; j <= y + h - 2; j += rise) for (let i = x; i <= x + w - 2; i += step) { const q = this.r(); this.window(i, j, q < 0.72, windows[q < 0.1 ? 0 : q < 0.4 ? 1 : 2]); }
  }
  private body(x: number, y: number, w: number, d: number, h: number, wall?: string): void {
    // Der Schatten fällt nach rechts unten, je höher, desto länger.
    const far = Math.min(this.plan.shadow ?? 7, 2 + h * 0.45);
    for (let i = 0; i < far; i++) this.shade(x + w + i, y - h * 0.5 + i, 1, d + h * 0.5, 0.62);
    this.shade(x + 1, y + d, w + far - 2, 2, 0.6);
    this.rect(x, y + d - h, w, h, wall ?? this.plan.wall, BUILT);
    this.rect(x + w - 1, y + d - h, 1, h, tint(wall ?? this.plan.wall, 0.7), BUILT);
  }
  /** Haus mit flachem Dach. x, y, w, d = Grundriss am Boden, h = Höhe. */
  flat(x: number, y: number, w: number, d: number, h: number, roof: string, o: { wall?: string; blind?: boolean; plain?: boolean } = {}): void {
    [x, y, w, d, h] = [x, y, w, d, h].map(Math.round) as [number, number, number, number, number];
    this.body(x, y, w, d, h, o.wall);
    const ry = y - h;
    this.rect(x, ry, w, d, roof, BUILT);
    this.rect(x, ry, w, 1, tint(roof, 1.45));
    this.rect(x, ry, 1, d, tint(roof, 1.2));
    this.rect(x, ry + d - 1, w, 1, tint(roof, 0.7));
    if (!o.blind) this.panes(x + 2, ry + d + 2, w - 3, h - 3);
    if (o.plain || w < 10 || d < 9) return;
    const q = this.r();
    if (q < 0.3) { this.rect(x + 3, ry + 3, 4, 3, tint(roof, 1.3)); this.rect(x + 3, ry + 6, 4, 1, tint(roof, 0.55)); }
    else if (q < 0.5) { this.rect(x + w - 7, ry + 3, 4, 4, tint(roof, 0.65)); this.rect(x + w - 6, ry + 4, 2, 2, tint(roof, 1.4)); }
    else if (q < 0.62) for (let i = 3; i < w - 4; i += 4) this.rect(x + i, ry + 3, 2, d - 6, tint(roof, 0.75));
  }
  /** Haus mit Satteldach. First waagerecht (quer) oder senkrecht. */
  gable(x: number, y: number, w: number, d: number, h: number, roof: string, across = w >= d, o: { wall?: string; blind?: boolean } = {}): void {
    [x, y, w, d, h] = [x, y, w, d, h].map(Math.round) as [number, number, number, number, number];
    this.body(x, y, w, d, h, o.wall);
    const ry = y - h;
    if (across) {
      const m = d >> 1;
      this.rect(x, ry, w, m, tint(roof, 1.12), BUILT);
      this.rect(x, ry + m, w, d - m, tint(roof, 0.78), BUILT);
      for (let j = 2; j < d - 1; j += 3) this.rect(x + 1, ry + j, w - 2, 1, tint(roof, j < m ? 1.02 : 0.7));
      this.rect(x, ry + m, w, 1, tint(roof, 1.5));
    } else {
      const m = w >> 1;
      this.rect(x, ry, m, d, tint(roof, 1.12), BUILT);
      this.rect(x + m, ry, w - m, d, tint(roof, 0.78), BUILT);
      for (let i = 2; i < w - 1; i += 3) this.rect(x + i, ry + 1, 1, d - 2, tint(roof, i < m ? 1.02 : 0.7));
      this.rect(x + m, ry, 1, d, tint(roof, 1.5));
    }
    this.rect(x, ry + d - 1, w, 1, tint(roof, 0.55));
    if (!o.blind) this.panes(x + 2, ry + d + 1, w - 3, h - 2);
  }
  /** Walmdach: vier Seiten laufen zur Spitze oder zum First. */
  hip(x: number, y: number, w: number, d: number, h: number, roof: string, o: { wall?: string; blind?: boolean } = {}): void {
    [x, y, w, d, h] = [x, y, w, d, h].map(Math.round) as [number, number, number, number, number];
    this.body(x, y, w, d, h, o.wall);
    const ry = y - h;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const [a, b, c, e] = [j, i, w - 1 - i, d - 1 - j];
      const m = Math.min(a, b, c, e);
      this.rect(x + i, ry + j, 1, 1, tint(roof, m === 0 ? 0.85 : a === m ? 1.2 : b === m ? 1.05 : c === m ? 0.75 : 0.68), BUILT);
    }
    const t = Math.min(w, d) >> 1;
    this.rect(x + t, ry + t, Math.max(1, w - 2 * t), Math.max(1, d - 2 * t), tint(roof, 1.6));
    if (!o.blind) this.panes(x + 2, ry + d + 1, w - 3, h - 2);
  }
  /** Runder Bau: Turm, Tank, Kuppel. */
  drum(x: number, y: number, r: number, h: number, top: string, o: { wall?: string; dome?: boolean; panes?: boolean } = {}): void {
    [x, y, r, h] = [x, y, r, h].map(Math.round) as [number, number, number, number];
    const wall = o.wall ?? tint(top, 0.6);
    for (let i = 0; i < Math.min(this.plan.shadow ?? 7, 3 + h * 0.5); i++) this.shade(x + r + i - 2, y - r * 0.6 - h * 0.4 + i, 1, r * 1.3 + h * 0.4, 0.65);
    for (let j = 0; j <= h; j++) this.disc(x, y - j, r, wall, BUILT);
    for (let j = 0; j < h; j++) { this.rect(x - r, y - j, Math.max(1, r >> 2), 1, tint(wall, 1.35)); this.rect(x + r - (r >> 1), y - j, (r >> 1) + 1, 1, tint(wall, 0.72)); }
    if (o.panes) for (let j = 3; j < h - 1; j += 4) for (let i = -r + 3; i < r - 2; i += 4) this.window(x + i, y + Math.round(Math.sqrt(r * r - i * i) * 0.8) - j, this.r() < 0.8, this.pick(this.plan.windows));
    this.disc(x, y - h, r, tint(top, 0.75), BUILT);
    this.disc(x, y - h, r - 1, top, BUILT);
    if (o.dome) { this.disc(x - r * 0.18, y - h - r * 0.2, r * 0.66, tint(top, 1.2)); this.disc(x - r * 0.32, y - h - r * 0.36, r * 0.28, tint(top, 1.6)); }
  }
  /** Sägezahndach: Halle mit Oberlichtern. */
  saw(x: number, y: number, w: number, d: number, h: number, roof: string, teeth = 8): void {
    [x, y, w, d, h] = [x, y, w, d, h].map(Math.round) as [number, number, number, number, number];
    this.body(x, y, w, d, h);
    const ry = y - h;
    this.rect(x, ry, w, d, roof, BUILT);
    for (let i = 0; i < w; i += teeth) {
      const t = Math.min(teeth, w - i);
      this.rect(x + i, ry + 1, 1, d - 1, tint(roof, 0.5));
      this.rect(x + i + 1, ry + 1, Math.min(2, t - 1), d - 2, ['#141014', this.plan.windows[1]]);
      for (let j = 4; j < d - 2; j += 5) this.rect(x + i + 1, ry + j, 2, 1, tint(roof, 0.5));
      this.rect(x + i + 3, ry + 1, t - 3, d - 1, tint(roof, 1.12));
      this.rect(x + i + t - 2, ry + 1, 2, d - 1, tint(roof, 0.85));
    }
    this.rect(x, ry, w, 1, tint(roof, 1.5));
    this.panes(x + 2, ry + d + 2, w - 3, h - 3);
  }
  /** Zelt oder Karussell von oben: Streifen laufen vom Rand zur Spitze. */
  tent(x: number, y: number, r: number, a: string, b: string, slices = 12): void {
    x = Math.round(x); y = Math.round(y); r = Math.round(r);
    for (let i = 0; i < 4; i++) this.shade(x + r + i - 1, y - r * 0.5 + i, 1, r * 1.3, 0.6);
    this.shade(x - r * 0.6, y + r + 1, r * 1.4, 2, 0.6);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j);
      if (d > r + 0.3) continue;
      const s = Math.floor(((Math.atan2(j, i) + Math.PI) / (Math.PI * 2)) * slices);
      this.rect(x + i, y + j, 1, 1, d < 1.6 ? '#fff4d8' : tint(s % 2 ? a : b, d > r - 1 ? 0.6 : i + j > r * 0.5 ? 0.8 : i + j < -r * 0.5 ? 1.08 : 0.95), BUILT);
    }
  }
  /** Pixelbild direkt in die Stadt, zum Beispiel ein Zeichen auf dem Dach. x, y = Mitte. */
  stamp(x: number, y: number, art: PixelArt): void {
    const [w, h] = [art.rows[0]!.length, art.rows.length];
    art.rows.forEach((row, j) => [...row].forEach((ch, i) => { const c = art.colors[ch]; if (c) this.rect(x - (w >> 1) + i, y - (h >> 1) + j, 1, 1, c); }));
  }
  chimney(x: number, y: number, h = 5, c = this.plan.wall): void {
    this.rect(x, y - h, 3, h + 2, tint(c, 1.5)); this.rect(x + 2, y - h, 1, h + 2, tint(c, 0.8)); this.rect(x, y - h, 3, 1, tint(c, 2.4));
    this.mark('chimney', x + 1, y - h);
  }
  mark(name: string, x: number, y: number): void { (this.marks[name] ??= []).push({ x: Math.round(x), y: Math.round(y) }); }
  lamp(x: number, y: number): void { this.lamps.push({ x: Math.round(x), y: Math.round(y) }); }

  // Grün
  tree(x: number, y: number, r: number): void {
    const { tree } = this.plan;
    x = Math.round(x); y = Math.round(y);
    this.shade(x - r + 2, y - r + 2, r * 2 + 1, r * 2 + 1, 0.7);
    this.disc(x, y, r, tint(tree, 0.75));
    this.disc(x - (r > 2 ? 1 : 0), y - 1, Math.max(1, r - 1), tree);
    this.rect(x - (r >> 1), y - (r >> 1) - 1, Math.max(1, r >> 1), Math.max(1, r >> 1), tint(tree, 1.45));
  }
  /** Bäume in lockeren Gruppen statt gleichmäßig verstreut. */
  grove(b: Box, n: number): void {
    for (let k = 0; k < n; k++) {
      const [cx, cy] = [b.x + 4 + this.r() * (b.w - 8), b.y + 4 + this.r() * (b.h - 8)];
      for (let i = 0; i < 2 + this.r() * 4; i++) {
        const [x, y, r] = [cx + (this.r() - 0.5) * 14, cy + (this.r() - 0.5) * 11, this.int(2, 4)];
        if (x - r > b.x && y - r > b.y && x + r < b.x + b.w && y + r < b.y + b.h && this.free(x - r, y - r, r * 2, r * 2)) this.tree(x, y, r);
      }
    }
  }
  /** Allee: gleiche Bäume in einer Reihe. */
  avenue(x1: number, y1: number, x2: number, y2: number, step = 9, r = 2): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    for (let d = step / 2; d < len; d += step) { const [x, y] = [x1 + ((x2 - x1) * d) / len, y1 + ((y2 - y1) * d) / len]; if (this.free(x - r, y - r, r * 2, r * 2, OPEN)) this.tree(x, y, r); }
  }
  /** Rasen nur dort, wo kein Wasser und keine Straße ist. */
  lawn(b: Box, c: Hue = this.plan.park): void {
    for (let y = Math.floor(b.y); y < b.y + b.h; y++) for (let x = Math.floor(b.x); x < b.x + b.w; x++) if (this.at(x, y) === GROUND) this.rect(x, y, 1, 1, c);
    for (let i = 0; i < (b.w * b.h) / 60; i++) { const [x, y] = [b.x + this.r() * b.w, b.y + this.r() * b.h]; if (this.at(x, y) === GROUND) this.rect(x, y, 2, 1, typeof c === 'string' ? tint(c, this.r() < 0.5 ? 1.18 : 0.85) : c); }
  }
  /** Platz mit Pflastermuster. */
  square(b: Box, c: string, step = 4): void {
    this.rect(b.x, b.y, b.w, b.h, c, OPEN);
    for (let y = 1; y < b.h - 1; y += step) for (let x = ((y / step) & 1) * (step >> 1) + 1; x < b.w - 1; x += step) this.rect(b.x + x, b.y + y, 1, 1, tint(c, 1.25));
  }

  // Die zwölf Häuser
  /** Nimmt den Block aus der Liste, der am besten passt: nah am Wunschort (Anteile von Breite und Höhe), groß genug, trocken. */
  seat(blocks: Box[], fx: number, fy: number, w: number, d: number): Box {
    if (this.w < this.h) [fx, fy] = [fy, fx];
    const [x, y] = [fx * this.w, 26 + fy * (this.h - 40)];
    const cost = (b: Box) => {
      const [mx, my] = [b.x + b.w / 2, b.y + b.h / 2];
      const off = Math.max(0, w / 2 + 3 - mx, mx + w / 2 + 3 - this.w) + Math.max(0, d / 2 + 24 - my, my + d / 2 + 8 - this.h);
      return Math.hypot(mx - x, my - y) + 6 * Math.max(0, w - b.w) + 6 * Math.max(0, d - b.h) + 5 * off + 500 * this.wet(b);
    };
    let best = 0;
    blocks.forEach((b, i) => { if (cost(b) < cost(blocks[best]!)) best = i; });
    return blocks.splice(best, 1)[0] ?? { x: x - w / 2, y: y - d / 2, w, h: d };
  }
  /** Nimmt den trockenen Block, der dem Wunschort am nächsten liegt und groß genug ist. null = passt nirgends. */
  take(list: Box[], fx: number, fy: number, minW: number, minH: number): Box | null {
    let best = -1;
    let cost = 1e9;
    list.forEach((b, i) => {
      if (b.w < minW || b.h < minH || this.wet(b) > 0.01) return;
      const d = Math.hypot(b.x + b.w / 2 - fx * this.w, b.y + b.h / 2 - fy * this.h);
      if (d < cost) { cost = d; best = i; }
    });
    return best < 0 ? null : list.splice(best, 1)[0]!;
  }
  /**
   * Eins der zwölf Häuser. Steht auf einem eigenen Sockel, erkennen soll man es an seiner Form.
   * Gemalt wird es in paint, x und y sind dort die Mitte. Fenster darin gehören diesem Haus.
   */
  house(i: number, x: number, y: number, w: number, d: number, paint: (x: number, y: number) => void, base: boolean | 'round' = true): void {
    x = Math.round(Math.min(this.w - w / 2 - 3, Math.max(w / 2 + 3, x)));
    y = Math.round(Math.min(this.h - d / 2 - 8, Math.max(d / 2 + 24, y)));
    const [l, t] = [Math.round(x - w / 2), Math.round(y - d / 2)];
    if (base === 'round') {
      const r = Math.round(Math.max(w, d) / 2);
      this.disc(x, y, r, tint(this.plan.plaza, 0.6), BUILT); this.disc(x, y, r - 1, this.plan.plaza, BUILT);
    } else if (base) {
      this.rect(l - 1, t - 1, w + 2, d + 2, tint(this.plan.plaza, 0.6), BUILT);
      this.rect(l, t, w, d, this.plan.plaza, BUILT);
    }
    this.spots[i] = { x, y, w: w / 2, h: d / 2 };
    this.owner = i;
    paint(x, y);
    this.owner = -1;
  }
}

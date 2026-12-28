import { makeCanvas, type City } from './city';
import type { Painter } from './painter';
import { PIXEL } from './style';

/** Was das Licht je Feld kostet: Hof, Straße, Haus, Wasser. Straßen sind am billigsten, darum läuft es dort voraus. */
const COST = [15, 10, 16, 18] as const;
/** So breit ist der Rand, an dem ein heller Stadtteil ins Dunkle ausläuft. */
const SOFT = 120;
/** Größe eines Stadtteils: höchstens so weit im Vergleich zum Lichtradius der Häuser, und höchstens dieser Teil des Viertels. */
const SPAN = 4.2;
const SHARE = 0.15;
const NEVER = 65535;

/** Ein Stadtteil: alles, was ein Haus mit Strom versorgt. Ein Feld ist 2 x 2 Stadtpixel. */
interface District {
  /** Wann das Licht jedes Feld erreicht. NEVER = gehört nicht dazu. */
  at: Uint16Array;
  /** Weg zum Haus durch die Straßen. */
  way: Uint16Array;
  far: number;
  /** Alle Felder, dann nur die Straßen, beide in der Reihenfolge, in der sie hell werden. */
  cells: number[];
  roads: number[];
  lamps: { i: number; at: number }[];
  /** Wann die Fenster der Nachbarn angehen, in der Reihenfolge der Liste in city.windows. */
  windows: number[];
}

/**
 * Welche Stadtteile leuchten. Geht ein Haus ans Netz, läuft sein Licht durch die Straßen und von dort in die Höfe,
 * und der erreichte Teil bleibt hell. Alles andere bleibt dunkel und still.
 */
export class Districts {
  private city: City | null = null;
  private w = 0;
  private h = 0;
  private all: (District | null)[] = [];
  private reach: number[] = [];
  /** Licht aller fertigen Stadtteile, und dasselbe samt denen, die gerade angehen. */
  private done = new Uint8Array(0);
  private now = new Uint8Array(0);
  private next = new Uint8Array(0);
  private nextKey = '';
  private doneKey = '';
  private key = '';
  private canvas = makeCanvas(1, 1);
  private image: ImageData | null = null;
  private version = 0;
  /** Das ganze Viertel ist hell. */
  whole = false;

  use(city: City): void {
    if (city === this.city) return;
    this.city = city;
    [this.w, this.h] = [Math.ceil(city.w / 2), Math.ceil(city.h / 2)];
    this.all = city.spots.map(() => null);
    this.done = new Uint8Array(this.w * this.h);
    this.now = new Uint8Array(this.w * this.h);
    this.canvas = makeCanvas(this.w, this.h);
    this.image = this.canvas.getContext('2d')!.createImageData(this.w, this.h);
    this.doneKey = this.nextKey = this.key = '';
  }
  private cell(x: number, y: number): number {
    return Math.min(this.h - 1, Math.max(0, y >> 1)) * this.w + Math.min(this.w - 1, Math.max(0, x >> 1));
  }
  private of(i: number): District {
    const old = this.all[i];
    if (old) return old;
    const { w, h } = this;
    const city = this.city!;
    const spot = city.spots[i]!;
    const way = new Uint16Array(w * h).fill(NEVER);
    const most = w * h * SHARE;
    let far = Math.round(city.reach * SPAN);
    const cells: number[] = [];
    const roads: number[] = [];
    const lanes: number[][] = [[]];
    // Es beginnt am ganzen Haus zugleich, nicht in seiner Mitte.
    for (let y = spot.y - spot.h; y <= spot.y + spot.h; y += 2) for (let x = spot.x - spot.w; x <= spot.x + spot.w; x += 2) { const j = this.cell(x, y); if (way[j]) { way[j] = 0; lanes[0]!.push(j); } }
    for (let d = 0; d < lanes.length; d++) for (const j of lanes[d] ?? []) {
      if (way[j] !== d) continue;
      const x = j % w;
      const y = (j - x) / w;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if ((!ox && !oy) || x + ox < 0 || x + ox >= w || y + oy < 0 || y + oy >= h) continue;
        const n = j + oy * w + ox;
        const step = d + (ox && oy ? Math.round(COST[city.way[n] as 0]! * 1.4) : COST[city.way[n] as 0]!);
        if (step <= far * 1.2 && step < way[n]!) { way[n] = step; (lanes[step] ??= []).push(n); }
      }
    }
    // Nur nach Weglänge hätte der Stadtteil schnurgerade Kanten. Halb Weg, halb Luftlinie, und jeder Winkel etwas anders: So sieht es gewachsen aus.
    const at = new Uint16Array(w * h).fill(NEVER);
    const order: number[][] = [];
    for (let j = 0; j < at.length; j++) {
      if (way[j] === NEVER) continue;
      const [x, y] = [j % w, Math.floor(j / w)];
      const air = Math.hypot(Math.max(0, Math.abs(x * 2 - spot.x) - spot.w), Math.max(0, Math.abs(y * 2 - spot.y) - spot.h)) * 7;
      const wild = 26 * (Math.sin(x * 0.11 + i * 2) * Math.sin(y * 0.13 + i) + Math.sin(x * 0.047 - y * 0.061 + i * 5));
      const v = way[j]! ? Math.max(1, Math.round(way[j]! * 0.5 + air * 0.5 + (wild * Math.min(way[j]!, 200)) / 200)) : 0;
      if (v > far) continue;
      at[j] = v;
      (order[v] ??= []).push(j);
    }
    order.every((list, v) => {
      for (const j of list ?? []) { cells.push(j); if (city.way[j] === 1) roads.push(j); }
      if (cells.length <= most) return true;
      far = v;
      return false;
    });
    for (let v = far + 1; v < order.length; v++) for (const j of order[v] ?? []) at[j] = NEVER;
    const lamps = city.lamps.map((q, k) => ({ i: k, at: at[this.cell(q.x, q.y)]! })).filter((q) => q.at < NEVER);
    // Die Fenster im Haus zeigen den Fortschritt, die der Nachbarn folgen dem Licht.
    const own = city.own[i]!;
    const near = city.windows[i]!.slice(own).map((q) => ({ q, at: at[this.cell(q.x, q.y)]! })).sort((a, b) => a.at - b.at);
    city.windows[i] = [...city.windows[i]!.slice(0, own), ...near.map((n) => n.q)];
    return (this.all[i] = { at, way, far, cells, roads, lamps, windows: near.map((n) => n.at) });
  }
  private front(i: number, reach: number): number { return reach * (this.of(i).far + SOFT); }

  /** Füllt dunkle Zwickel, die fast ganz von Licht umgeben sind. Sonst stehen sie wie Flecken in der hellen Stadt. */
  private close(from: Uint8Array, to: Uint8Array): void {
    const { w, h } = this;
    const sum = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += from[y * w + x]!; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + row; }
    const R = 17;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (from[y * w + x]! > 250) continue;
      const [x0, y0, x1, y1] = [Math.max(0, x - R), Math.max(0, y - R), Math.min(w, x + R + 1), Math.min(h, y + R + 1)];
      const part = (sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!) / ((x1 - x0) * (y1 - y0) * 255);
      const v = Math.min(1, Math.max(0, (part - 0.5) * 6)) * 255;
      if (v > to[y * w + x]!) to[y * w + x] = v;
    }
  }
  /** Neuer Stand. reach = wie weit jeder Stadtteil schon hell ist, 0 bis 1. */
  update(city: City, reach: readonly number[]): void {
    this.use(city);
    this.reach = [...reach];
    this.whole = reach.length > 0 && reach.every((r) => r >= 1);
    const key = reach.map((r) => r.toFixed(3)).join();
    if (key === this.key) return;
    this.key = key;
    const pour = (to: Uint8Array, i: number, front: number) => {
      const { at, cells } = this.of(i);
      for (const j of cells) {
        const v = ((front - at[j]!) / SOFT) * 255;
        if (v <= 0) break;
        if (v > to[j]!) to[j] = Math.min(255, v);
      }
    };
    const full = reach.map((r) => (r >= 1 ? 1 : 0)).join('');
    if (full !== this.doneKey) {
      this.doneKey = full;
      this.done.fill(0);
      reach.forEach((r, i) => { if (r >= 1) pour(this.done, i, this.front(i, 1)); });
      this.close(this.done, this.done);
    }
    this.now.set(this.done);
    const grows = reach.filter((r) => r > 0 && r < 1);
    // Zwickel zwischen zwei Stadtteilen gehen mit an, sobald das neue Licht fast da ist.
    const late = grows.length ? Math.min(1, Math.max(0, (Math.min(...grows) - 0.75) * 4)) : 0;
    if (late > 0) {
      const next = reach.map((r) => (r > 0 ? 1 : 0)).join('');
      if (next !== this.nextKey) {
        this.nextKey = next;
        this.next = this.done.slice();
        reach.forEach((r, i) => { if (r > 0 && r < 1) pour(this.next, i, this.front(i, 1)); });
        const all = this.next.slice();
        this.next.fill(0);
        this.close(all, this.next);
      }
      for (let j = 0; j < this.next.length; j++) if (this.next[j]! * late > this.now[j]!) this.now[j] = this.next[j]! * late;
    }
    reach.forEach((r, i) => { if (r > 0 && r < 1) pour(this.now, i, this.front(i, r)); });
    const px = new Uint32Array(this.image!.data.buffer);
    for (let j = 0; j < px.length; j++) { const v = this.now[j]!; px[j] = ((255 << 24) | (v << 16) | (v << 8) | v) >>> 0; }
    this.canvas.getContext('2d')!.putImageData(this.image!, 0, 0);
    this.version++;
  }
  /** Wie hell ist es an dieser Stelle der Stadt? 0 bis 1. */
  lit(x: number, y: number): number {
    if (!this.city || x < 0 || y < 0 || x >= this.city.w || y >= this.city.h) return 0;
    return this.whole ? 1 : this.now[this.cell(x, y)]! / 255;
  }
  /** So viele Fenster leuchten rund um Haus i. part = wie weit das Haus selbst ist, 0 bis 1. */
  windows(i: number, part: number): number {
    const own = this.city!.own[i]!;
    const r = this.reach[i] ?? 0;
    if (!r) return Math.floor(own * part + 1e-6);
    if (this.whole) return this.city!.windows[i]!.length;
    const front = this.front(i, r) - SOFT * 0.6;
    const at = this.of(i).windows;
    let n = 0;
    while (n < at.length && at[n]! < front) n++;
    return own + n;
  }
  /** Laternen, die das Licht zwischen zwei Ständen erreicht. */
  passed(i: number, from: number, to: number): number[] {
    const [a, b] = [this.front(i, from), this.front(i, to)];
    return this.of(i).lamps.filter((q) => q.at >= a && q.at < b).map((q) => q.i);
  }
  /** Weg vom Haus durch die Straßen seines Stadtteils, in Stadtpixeln. pick = welcher, 0 bis 1. */
  route(i: number, pick: number): { x: number; y: number }[] {
    const { roads, way: at } = this.of(i);
    const { w } = this;
    if (!roads.length) return [];
    let j: number = roads[Math.floor(roads.length * (0.55 + 0.44 * pick))]!;
    const path: { x: number; y: number }[] = [];
    while (at[j]! > 0 && path.length < 2000) {
      path.push({ x: (j % w) * 2 + 1, y: Math.floor(j / w) * 2 + 1 });
      let best: number = j;
      const x = j % w;
      for (const o of [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1]) {
        const n = j + o;
        if (n < 0 || n >= at.length || Math.abs((n % w) - x) > 1) continue;
        if (at[n]! < at[best]!) best = n;
      }
      if (best === j) break;
      j = best;
    }
    // Bis zur ersten Straße zählt der Hof, dort fährt niemand.
    path.reverse();
    const first = path.findIndex((q) => this.city!.way[this.cell(q.x, q.y)] === 1);
    return first > 0 ? path.slice(first) : path;
  }

  /** Ein Ring aus Strom läuft durch alle Straßen der Stadt. r = wie weit er schon ist, in Stadtpixeln. */
  surge(p: Painter, x: number, y: number, r: number): void {
    const { way } = this.city!;
    const wide = 80;
    for (let j = 0; j < way.length; j++) {
      if (way[j] !== 1) continue;
      const [cx, cy] = [(j % this.w) * 2, Math.floor(j / this.w) * 2];
      const back = r - Math.hypot(cx - x, cy - y);
      if (back < 0 || back > wide) continue;
      const k = 1 - back / wide;
      p.cars.rect(cx * PIXEL, cy * PIXEL, 2 * PIXEL, 2 * PIXEL, back < 20 ? '#ffffff' : p.style.gold, k);
      if (j % 9 === 0) p.light(cx * PIXEL, cy * PIXEL, 34 * PIXEL * k);
      if (j % 4 === 0 && back < 24) p.addHalo(p.glow, p.style.gold, cx * PIXEL, cy * PIXEL, 20 * PIXEL, 0.6);
    }
  }
  draw(p: Painter): void {
    p.shine(this.canvas, this.version, this.w * 2, this.h * 2);
    // An der Spitze läuft gleißender Strom durch die Straßen.
    this.reach.forEach((r, i) => {
      if (r <= 0 || r >= 1) return;
      const { roads, at, far } = this.of(i);
      const front = this.front(i, r);
      const fade = Math.min(1, (1 - r) * 5);
      let n = 0;
      for (const j of roads) {
        const back = front - at[j]!;
        if (back < 0) break;
        if (back > 130) continue;
        const [x, y] = [(j % this.w) * 2 * PIXEL, Math.floor(j / this.w) * 2 * PIXEL];
        const k = (1 - back / 130) * fade;
        p.cars.rect(x, y, 2 * PIXEL, 2 * PIXEL, back < 55 ? '#ffffff' : p.style.accent, k);
        if (n++ % 5 === 0) p.light(x, y, (20 + 18 * k) * PIXEL);
        if (back < 45 && n % 3 === 0) p.addHalo(p.glow, p.style.accent, x + PIXEL, y + PIXEL, 15 * PIXEL, 0.6 * k * Math.min(1, at[j]! / far + 0.4));
      }
    });
  }
}

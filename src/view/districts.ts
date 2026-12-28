import { makeCanvas, type City } from './city';
import type { Painter } from './painter';
import { PIXEL } from './style';

/** Was das Licht je Feld kostet: Hof, Straße, Haus, Wasser. Straßen sind am billigsten, darum läuft es dort voraus. */
const COST = [15, 10, 16, 18] as const;
const ACROSS = COST.map((c) => Math.round(c * 1.4));
/** So breit ist der Rand, an dem ein heller Stadtteil ins Dunkle ausläuft. */
const SOFT = 120;
/** Größe eines Stadtteils: höchstens so weit im Vergleich zum Lichtradius der Häuser, und höchstens dieser Teil des Viertels. */
const SPAN = 4.2;
const SHARE = 0.15;
const NEVER = 65535;
/** Größer wird ein Grundstück nicht, als Teil des Viertels. Hell oder dunkel ist immer ein ganzes. */
const PLOT = 0.012;
/** So viel verliert das Licht je Feld hinter der Grenze eines Stadtteils: Hof, Straße, Haus, Wasser. */
const FADE = [16, 9, 24, 8] as const;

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
  /** Zu welchem Grundstück jedes Feld gehört, 0 = Straße oder Wasser. */
  private plot = new Uint16Array(0);
  private plots = 0;
  private doneKey = '';
  private key = '';
  private canvas = makeCanvas(1, 1);
  private image: ImageData | null = null;
  private version = 0;
  private rest = 0;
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
    this.doneKey = this.key = '';
    this.divide();
  }
  /** Teilt die Blöcke zwischen den Straßen in Grundstücke. Geschnitten wird, wo am wenigsten Haus im Weg steht, also in den Gassen. */
  private divide(): void {
    const { w, h } = this;
    const way = this.city!.way;
    const most = w * h * PLOT;
    this.plot = new Uint16Array(w * h);
    this.plots = 0;
    const cut = (cells: number[], whole = false): void => {
      let [x0, y0, x1, y1] = [w, h, 0, 0];
      for (const j of cells) { const x = j % w; const y = (j - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      // Runde Plätze bleiben ganz, ein halb helles Riesenrad sähe kaputt aus.
      const [bw, bh] = [x1 - x0 + 1, y1 - y0 + 1];
      const round = whole && Math.abs(bw - bh) < 5 && Math.abs(cells.length / (bw * bh) - Math.PI / 4) < 0.07;
      if (round || cells.length <= most || Math.max(x1 - x0, y1 - y0) < 8) { this.plots++; for (const j of cells) this.plot[j] = this.plots; return; }
      const wide = x1 - x0 >= y1 - y0;
      const [from, size] = wide ? [x0, x1 - x0 + 1] : [y0, y1 - y0 + 1];
      const built = new Array<number>(size).fill(0);
      const place = (j: number) => (wide ? j % w : Math.floor(j / w)) - from;
      for (const j of cells) if (way[j] === 2) built[place(j)]!++;
      const across = wide ? y1 - y0 + 1 : x1 - x0 + 1;
      let at = size >> 1;
      let least = Infinity;
      for (let k = Math.ceil(size * 0.25); k <= size * 0.75; k++) {
        const cost = built[k]! / across + (Math.abs(k - size / 2) / size) * 0.5;
        if (cost < least) [least, at] = [cost, k];
      }
      cut(cells.filter((j) => place(j) < at));
      cut(cells.filter((j) => place(j) >= at));
    };
    const seen = new Uint8Array(w * h);
    const land = (j: number) => way[j] !== 1 && way[j] !== 3;
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || !land(s)) continue;
      seen[s] = 1;
      const block = [s];
      for (const j of block) for (const o of [-1, 1, -w, w]) {
        const n = j + o;
        if (n < 0 || n >= w * h || Math.abs((n % w) - (j % w)) > 1 || seen[n] || !land(n)) continue;
        seen[n] = 1;
        block.push(n);
      }
      cut(block, true);
    }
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
    const limit = far * 1.2;
    // Es beginnt am ganzen Haus zugleich, nicht in seiner Mitte.
    for (let y = spot.y - spot.h; y <= spot.y + spot.h; y += 2) for (let x = spot.x - spot.w; x <= spot.x + spot.w; x += 2) { const j = this.cell(x, y); if (way[j]) { way[j] = 0; lanes[0]!.push(j); } }
    for (let d = 0; d < lanes.length; d++) for (const j of lanes[d] ?? []) {
      if (way[j] !== d) continue;
      const x = j % w;
      const y = (j - x) / w;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (x + ox < 0 || x + ox >= w || y + oy < 0 || y + oy >= h) continue;
        const n = j + oy * w + ox;
        // Die meisten Nachbarn sind schon erreicht, die müssen gar nicht erst gerechnet werden.
        if (way[n]! <= d + 10) continue;
        const step = d + (ox && oy ? ACROSS : COST)[city.way[n]!]!;
        if (step <= limit && step < way[n]!) { way[n] = step; (lanes[step] ??= []).push(n); }
      }
    }
    // Nur nach Weglänge hätte der Stadtteil schnurgerade Kanten. Halb Weg, halb Luftlinie, und jeder Winkel etwas anders: So sieht es gewachsen aus.
    const at = new Uint16Array(w * h).fill(NEVER);
    const order: number[][] = [];
    // Die Wellen je Spalte und Zeile einmal: sin(x + i * 2) * sin(y + i) + sin(x - y).
    const wave = (n: number, f: (q: number) => number) => Float64Array.from({ length: n }, (_, q) => f(q));
    const [sx, sy] = [wave(w, (x) => Math.sin(x * 0.11 + i * 2)), wave(h, (y) => Math.sin(y * 0.13 + i))];
    const [ax, bx] = [wave(w, (x) => Math.sin(x * 0.047 + i * 5)), wave(w, (x) => Math.cos(x * 0.047 + i * 5))];
    const [ay, by] = [wave(h, (y) => Math.sin(y * 0.061)), wave(h, (y) => Math.cos(y * 0.061))];
    for (let j = 0; j < at.length; j++) {
      if (way[j] === NEVER) continue;
      const x = j % w;
      const y = (j - x) / w;
      const dx = Math.max(0, Math.abs(x * 2 - spot.x) - spot.w);
      const dy = Math.max(0, Math.abs(y * 2 - spot.y) - spot.h);
      const air = Math.sqrt(dx * dx + dy * dy) * 7;
      // Weiter als 52 rückt die Unruhe unten nichts, was so weit draußen liegt, gehört nie dazu.
      if (way[j]! * 0.5 + air * 0.5 - 53 > far) continue;
      const wild = 26 * (sx[x]! * sy[y]! + ax[x]! * by[y]! - bx[x]! * ay[y]!);
      const v = way[j]! ? Math.max(1, Math.round(way[j]! * 0.5 + air * 0.5 + (wild * Math.min(way[j]!, 200)) / 200)) : 0;
      if (v > far) continue;
      at[j] = v;
      (order[v] ??= []).push(j);
    }
    let full = 0;
    order.every((list, v) => {
      full += list?.length ?? 0;
      if (full <= most) return true;
      far = v;
      return false;
    });
    this.settle(i, at, far);
    cells.length = roads.length = 0;
    const sorted: number[][] = [];
    for (let j = 0; j < at.length; j++) if (at[j]! < NEVER) (sorted[at[j]!] ??= []).push(j);
    for (const list of sorted) for (const j of list ?? []) { cells.push(j); if (city.way[j] === 1 && way[j]! < NEVER) roads.push(j); }
    const lamps = city.lamps.map((q, k) => ({ i: k, at: at[this.cell(q.x, q.y)]! })).filter((q) => q.at < NEVER);
    // Die Fenster im Haus zeigen den Fortschritt, die der Nachbarn folgen dem Licht.
    const own = city.own[i]!;
    const near = city.windows[i]!.slice(own).map((q) => ({ q, at: at[this.cell(q.x, q.y)]! })).sort((a, b) => a.at - b.at);
    city.windows[i] = [...city.windows[i]!.slice(0, own), ...near.map((n) => n.q)];
    return (this.all[i] = { at, way, far, cells, roads, lamps, windows: near.map((n) => n.at) });
  }
  /** Das Licht schießt los und wird zum Rand hin langsamer. */
  private front(i: number, reach: number): number { return (1 - (1 - reach) ** 1.8) * (this.of(i).far + SOFT); }

  /**
   * Die Grenze eines Stadtteils: Ein Grundstück gehört ganz dazu oder gar nicht, und das eines anderen Hauses bleibt dunkel,
   * bis dieses selbst angeht. Dahinter läuft das Licht nach wenigen Feldern aus.
   */
  private settle(i: number, at: Uint16Array, far: number): void {
    const { w, h, plot } = this;
    const { way, spots } = this.city!;
    const all = new Uint32Array(this.plots + 1);
    const lit = new Uint32Array(this.plots + 1);
    for (let j = 0; j < at.length; j++) { all[plot[j]!]!++; if (at[j]! <= far) lit[plot[j]!]!++; }
    const mine = Array.from(all, (n, k) => k > 0 && lit[k]! * 4 >= n);
    spots.forEach((q, k) => { if (k !== i) mine[plot[this.cell(q.x, q.y)]!] = false; });
    mine[plot[this.cell(spots[i]!.x, spots[i]!.y)]!] = true;
    const rim: number[][] = [[]];
    for (let j = 0; j < at.length; j++) {
      const inside = plot[j] ? mine[plot[j]!]! : at[j]! <= far;
      at[j] = inside ? Math.min(at[j]!, far) : NEVER;
      if (inside) rim[0]!.push(j);
    }
    for (let d = 0; d < rim.length; d++) for (const j of rim[d] ?? []) {
      if (d && at[j] !== far + d) continue;
      for (const o of [-1, 1, -w, w]) {
        const n = j + o;
        if (n < 0 || n >= w * h || Math.abs((n % w) - (j % w)) > 1) continue;
        const next = d + FADE[way[n] as 0]!;
        if (next < SOFT && far + next < at[n]! && at[n]! > far) { at[n] = far + next; (rim[next] ??= []).push(n); }
      }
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
    }
    this.now.set(this.done);
    reach.forEach((r, i) => { if (r > 0 && r < 1) pour(this.now, i, this.front(i, r)); });
    const px = new Uint32Array(this.image!.data.buffer);
    for (let j = 0; j < px.length; j++) { const v = this.now[j]!; px[j] = ((255 << 24) | (v << 16) | (v << 8) | v) >>> 0; }
    this.canvas.getContext('2d')!.putImageData(this.image!, 0, 0);
    this.version++;
  }
  /** Rechnet einen Stadtteil voraus, der noch dunkel ist. Alle zusammen wären beim Wechsel ins Viertel ein Ruck. */
  prepare(): void {
    if (++this.rest % 5) return;
    const next = this.all.indexOf(null);
    if (next >= 0) this.of(next);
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
  surge(p: Painter, x: number, y: number, r: number, color: string, wide = 80, a = 1): void {
    const { way } = this.city!;
    for (let j = 0; j < way.length; j++) {
      if (way[j] !== 1) continue;
      const [cx, cy] = [(j % this.w) * 2, Math.floor(j / this.w) * 2];
      const back = r - Math.hypot(cx - x, cy - y);
      if (back < 0 || back > wide) continue;
      const k = 1 - back / wide;
      p.cars.rect(cx * PIXEL, cy * PIXEL, 2 * PIXEL, 2 * PIXEL, back < 20 && a > 0.5 ? '#ffffff' : color, k * a);
      if (j % 9 === 0) p.light(cx * PIXEL, cy * PIXEL, 34 * PIXEL * k, undefined, a);
      if (j % 4 === 0 && back < 24) p.addHalo(p.glow, color, cx * PIXEL, cy * PIXEL, 20 * PIXEL, 0.6 * a);
    }
  }
  /** Hebt den schon erreichten Teil eines Stadtteils an, als stünde er unter Überspannung. k = wie stark, 0 bis 1. */
  blaze(p: Painter, i: number, reach: number, k: number): void {
    const { cells, at } = this.of(i);
    const front = this.front(i, reach);
    const step = Math.max(1, Math.round(cells.length / 260));
    for (let n = 0; n < cells.length; n += step) {
      const j = cells[n]!;
      if (at[j]! > front - SOFT / 2) break;
      // Verteilt statt in Reihen, sonst sähe man das Raster.
      p.light((j % this.w) * 2 * PIXEL, Math.floor(j / this.w) * 2 * PIXEL, 46 * PIXEL * Math.sqrt(k));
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

import { makeRng } from '../core/rng';
import { BUILT, GROUND, Kit, OPEN, RAIL, ROAD, WATER, type Light, type Run, type Spot } from './mapkit';
import { TILE, tiles, type Rect } from './tiles';
import type { CityPlan, QuarterStyle } from './style';

export type { Light, Run };
type Point = [number, number];
/** Fährt eine Strecke ab und fängt am Ende von vorn an. */
export interface Car { path: Point[]; len: number; phase: number; speed: number }
/** Alles in Stadtpixeln (ein Stadtpixel = PIXEL Bildschirmpixel). */
export interface City {
  w: number;
  h: number;
  dark: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  /** Wo Wasser ist: rot = Wasser, grün = Richtung zum nächsten Ufer (voller Kreis = 256), blau = Abstand dorthin. */
  wet: HTMLCanvasElement;
  /** Rechtecke, in denen Wasser liegt. Nur dort rechnet der Shader. */
  bank: Rect[];
  /** Gerade Straßenstücke. Auf ihnen läuft der Strom. */
  runs: Run[];
  /** Straßenmitten als Karte, ein Feld = 2 x 2 Stadtpixel. */
  way: Uint8Array;
  /** Wege zum Haus, einmal gerechnet: je Ziel der Abstand jedes Feldes. */
  far: Map<number, Int32Array>;
  /** Die zwölf Häuser. */
  spots: Spot[];
  /** Kreuzungen, auf denen die Andenken der erfüllten Wünsche stehen. */
  keepsakes: { x: number; y: number }[];
  /** Fenster je Haus samt Nachbarschaft, in der Reihenfolge, in der sie angehen. Die ersten own[i] gehören dem Haus selbst. */
  windows: Light[][];
  own: number[];
  lamps: { x: number; y: number }[];
  /** Wie das Licht fällt: rot = Straße (dort läuft es zuerst entlang), grün = Helligkeit unter Laternen und an Häusern. */
  map: HTMLCanvasElement;
  /** Lichtradius eines fertigen Hauses. */
  reach: number;
  cars: Car[];
  /** Orte für das Eigenleben des Viertels, siehe Kit.mark. */
  marks: Record<string, { x: number; y: number }[]>;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
function canvasOf(w: number, h: number, data: Uint32Array): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data.buffer as ArrayBuffer), w, h), 0, 0);
  return c;
}

/** Baut die Stadt zweimal: dunkel und beleuchtet. Licht deckt später die beleuchtete Fassung auf. */
export function buildCity(w: number, h: number, style: QuarterStyle, plan: CityPlan): City {
  const k = new Kit(w, h, plan, style);
  plan.build(k);
  const r = makeRng(plan.seed + 1);
  const { spots } = k;

  // Das Licht der zwölf Häuser muss zusammen die ganze Stadt bedecken.
  const gaps: number[] = [];
  for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) gaps.push(Math.min(...spots.map((s) => Math.hypot(s.x - x, s.y - y))));
  gaps.sort((a, b) => a - b);
  const reach = gaps[Math.floor(gaps.length * 0.985)]! * 1.28;

  // Erst gehen die Fenster im Haus selbst an, dann die der Nachbarn, von innen nach außen.
  const around: (Light & { d: number })[][] = spots.map(() => []);
  for (const q of k.windows) {
    if (r() > 0.5) continue;
    let best = 0;
    let d = Infinity;
    spots.forEach((s, i) => { const e = Math.hypot(s.x - q.x, s.y - q.y); if (e < d) { d = e; best = i; } });
    if (d < reach * 0.6) around[best]!.push({ ...q, d: d * (0.8 + r() * 0.4) });
  }
  const windows = spots.map((_, i) => // Das Haus selbst geht reihenweise an, von unten nach oben.
    [...k.own[i]!.sort(() => r() - 0.5).sort((p, q) => q.y - p.y), ...around[i]!.sort((p, q) => p.d - q.d)]);

  // Laternen stehen an Kreuzungen und dazwischen, in Gassen seltener.
  const lamps: { x: number; y: number }[] = [];
  const used = new Map<string, { x: number; y: number }[]>();
  const place = (x: number, y: number, gap: number) => {
    if (x < 2 || y < 2 || x > w - 3 || y > h - 3) return;
    const [cx, cy] = [Math.floor(x / 24), Math.floor(y / 24)];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (used.get(`${cx + i},${cy + j}`)?.some((q) => Math.hypot(q.x - x, q.y - y) < gap)) return;
    const q = { x, y };
    lamps.push(q);
    const key = `${cx},${cy}`;
    used.set(key, [...(used.get(key) ?? []), q]);
  };
  for (const q of k.lamps) place(q.x, q.y, 10);
  for (const a of k.runs) if (a.vertical) for (const b of k.runs) if (!b.vertical && b.at >= a.from - 4 && b.at <= a.to + 4 && a.at >= b.from - 4 && a.at <= b.to + 4) place(a.at, b.at, a.size < 6 && b.size < 6 ? 22 : 15);
  for (const { vertical, at, from, to, size } of k.runs) for (let q = from + 14; q < to; q += 7) place(vertical ? at : q, vertical ? q : at, size < 6 ? 23 : 21);
  for (const { x, y, r: R } of k.rings) { const n = Math.max(6, Math.round((R * 6.28) / 24)); for (let i = 0; i < n; i++) place(Math.round(x + Math.cos((i / n) * 6.283) * R), Math.round(y + Math.sin((i / n) * 6.283) * R), 15); }

  // Andenken stehen verteilt, je auf der nächsten freien Kreuzung eines Hauses.
  const free = [...k.keeps, ...lamps].filter((c) => c.x > 12 && c.x < w - 12 && c.y > 34 && c.y < h - 34);
  const keepsakes = [1, 5, 8, 3, 10].map((i) => {
    const s = spots[i]!;
    const cost = (c: { x: number; y: number }) => Math.abs(Math.hypot(c.x - s.x, c.y - s.y) - 34) + (k.keeps.includes(c) ? -400 : 0);
    let best = 0;
    free.forEach((c, j) => { if (cost(c) < cost(free[best]!)) best = j; });
    const [c] = free.splice(best, 1);
    for (let j = free.length - 1; c && j >= 0; j--) if (Math.hypot(free[j]!.x - c.x, free[j]!.y - c.y) < 16) free.splice(j, 1);
    return c ?? s;
  });

  const { wet, bank } = shores(k);
  return {
    w, h, dark: canvasOf(w, h, k.dark), lit: canvasOf(w, h, k.lit), wet, bank, spots, keepsakes, windows, own: k.own.map((q) => q.length), reach, lamps, map: lightOf(k, lamps), marks: k.marks,
    ...finish(w, h, k.runs, k.rings, k, r),
  };
}

/** Ausschnitt eines Viertels für die Karten am Ende: Winzig nachgebaut hätte es keinen Platz für seine Bauten. at = welcher Teil, 0 bis 1. */
export function pieceOf(w: number, h: number, style: QuarterStyle, plan: CityPlan, at: readonly [number, number] = [0.5, 0.5]): City & { cx: number; cy: number } {
  const city = buildCity(Math.max(w, 440), Math.max(h, 270), style, plan);
  poseWater(city, plan);
  plan.poster?.(city.lit.getContext('2d')!, city);
  const [cx, cy] = [Math.round((city.w - w) * at[0]), Math.round((city.h - h) * at[1])];
  const cut = (from: HTMLCanvasElement) => { const c = makeCanvas(w, h); c.getContext('2d')!.drawImage(from, -cx, -cy); return c; };
  return { ...city, dark: cut(city.dark), lit: cut(city.lit), cx, cy };
}

/** Wasser fürs Schlussbild: Schaum am Ufer, dunkle Tiefe, kurze Glanzstriche. Im Spiel macht das der Shader. */
function poseWater({ w, h, lit, wet, bank }: City, { water: q }: CityPlan): void {
  if (!bank.length) return;
  const g = lit.getContext('2d')!;
  const mask = wet.getContext('2d')!.getImageData(0, 0, w, h).data;
  const put = (x: number, y: number, c: string, a: number) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!mask[i]) continue;
    const depth = mask[i + 2]!;
    const swell = Math.sin(y * 0.33 + Math.sin(x * 0.045) * 2.4) + Math.sin(x * 0.06 - y * 0.12);
    const star = Math.sin(Math.floor((x + Math.floor(y / 3) * 3) / 8) * 127.1 + Math.floor(y / 3) * 311.7) * 43758.5;
    if (depth < 1) put(x, y, q.glint, 0.45);
    else if (y % 3 === 0 && (x + y) % 8 < 5 && star - Math.floor(star) > 0.86) put(x, y, q.glint, 0.75);
    else if (depth > 3 && swell > 0.7 && (x + y) % 2) put(x, y, '#000000', 0.32);
    else if (swell < -1.1 && (x + y) % 2) put(x, y, q.glint, 0.14);
  }
  g.globalAlpha = 1;
}

/** Straßenkarte und Autos. */
export function finish(w: number, h: number, runs: Run[], rings: Kit['rings'], k: Kit | null, r: () => number): Pick<City, 'runs' | 'way' | 'far' | 'cars'> {
  const [cw, ch] = [Math.ceil(w / 2), Math.ceil(h / 2)];
  const way = new Uint8Array(cw * ch);
  const set = (x: number, y: number) => { x >>= 1; y >>= 1; if (x >= 0 && y >= 0 && x < cw && y < ch) way[y * cw + x] = 1; };
  if (k) for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const q = k.at(x, y); if (q === WATER) way[(y >> 1) * cw + (x >> 1)] = 3; else if (q === BUILT) way[(y >> 1) * cw + (x >> 1)] = 2; }
  for (const { vertical, at, from, to } of runs) for (let q = from; q <= to; q++) if (vertical) set(at, q); else set(q, at);
  for (const { x, y, r: R } of rings) for (let i = 0; i < R * 7; i++) set(Math.round(x + Math.cos(i / R) * R), Math.round(y + Math.sin(i / R) * R));

  const wide = runs.filter((q) => q.size >= 6 && q.to - q.from > 50);
  const sum = wide.reduce((n, q) => n + q.to - q.from, 0);
  const cars: Car[] = [];
  if (sum) for (let i = 0; i < Math.round(Math.min(150, sum / 26)); i++) {
    let at = r() * sum;
    const q = wide.find((a) => (at -= a.to - a.from) < 0) ?? wide[0]!;
    // Rechtsverkehr, auf breiten Straßen in mehreren Spuren.
    const right = i % 2 === 0;
    const off = Math.max(2, Math.round(q.size / 4) + (q.size > 12 && r() < 0.5 ? 2 : 0)) * (right ? 1 : -1);
    const ends = right ? [q.from, q.to] : [q.to, q.from];
    const line = q.at + (q.vertical ? -off : off) - (off * (q.vertical ? -1 : 1) > 0 ? 0 : 1);
    cars.push({ path: ends.map((e): Point => (q.vertical ? [line, e] : [e, line])), len: q.to - q.from, phase: r() * 1000, speed: 9 + r() * 14 });
  }
  for (const { x, y, r: R } of rings) for (let i = 0; i < Math.min(8, R / 8); i++) {
    const [turn, rr] = i % 2 ? [1, R + 2] : [-1, R - 2];
    const path = Array.from({ length: 49 }, (_, j): Point => [x + Math.cos((j / 48) * 6.2832 * turn) * rr, y + Math.sin((j / 48) * 6.2832 * turn) * rr]);
    cars.push({ path, len: 6.2832 * rr, phase: r() * 1000, speed: 8 + r() * 9 });
  }
  for (const { pts, size } of k?.trails ?? []) for (let i = 0; i < 26; i++) {
    const side = (i % 2 ? -1 : 1) * (size * (i % 4 < 2 ? 0.16 : 0.32));
    const path = pts.map(([x, y], j): Point => { const [a, b] = [pts[Math.max(0, j - 1)]!, pts[Math.min(pts.length - 1, j + 1)]!]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * side, y + ((b[0] - a[0]) / l) * side]; });
    if (i % 2) path.reverse();
    cars.push({ path, len: path.reduce((n, q, j) => (j ? n + Math.hypot(q[0] - path[j - 1]![0], q[1] - path[j - 1]![1]) : 0), 0), phase: r() * 2000, speed: 18 + r() * 14 });
  }
  return { runs, way, far: new Map(), cars };
}
/** Wo ist das Auto gerade? flat = fährt eher waagerecht. */
export function carAt(c: Car, now: number): { x: number; y: number; flat: boolean; ahead: boolean } {
  let d = (c.phase + now * c.speed) % c.len;
  for (let i = 1; i < c.path.length; i++) {
    const [a, b] = [c.path[i - 1]!, c.path[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === c.path.length - 1) {
      const t = l ? Math.min(1, d / l) : 0;
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, flat: Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), ahead: b[0] - a[0] + b[1] - a[1] > 0 };
    }
    d -= l;
  }
  return { x: 0, y: 0, flat: true, ahead: true };
}

/** Lichtkegel statt gleichmäßiger Farbe: hell unter Laternen und vor den zwölf Häusern, dazwischen Schatten. */
function lightOf(k: Kit, lamps: { x: number; y: number }[]): HTMLCanvasElement {
  const { w, h } = k;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const base = new Uint32Array(img.data.buffer);
  const rg = (r: number, v: number) => ((255 << 24) | (v << 8) | r) >>> 0;
  // Über Straßen läuft das Licht zuerst, dann über Plätze und Wasser, zuletzt über Höfe und Dächer.
  const by = { [GROUND]: rg(0, 0x46), [ROAD]: rg(255, 0x5a), [WATER]: rg(150, 0x50), [BUILT]: rg(0, 0x4c), [OPEN]: rg(110, 0x48), [RAIL]: rg(140, 0x4a) } as Record<number, number>;
  for (let i = 0; i < base.length; i++) base[i] = by[k.kind[i]!]!;
  g.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'lighter';
  const pool = (x: number, y: number, r: number, a: number) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(0,255,0,${a})`);
    q.addColorStop(0.35, `rgba(0,255,0,${a * 0.55})`);
    q.addColorStop(1, 'rgba(0,255,0,0)');
    g.fillStyle = q;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  for (const q of lamps) pool(q.x, q.y, 18, 0.5);
  for (const q of k.spots) pool(q.x, q.y + 4, Math.max(q.w, q.h) * 1.5 + 10, 0.75);
  g.fillStyle = '#0000ff';
  // w und h sind halbe Maße.
  for (const q of k.spots) g.fillRect(Math.round(q.x - q.w), Math.round(q.y - q.h), Math.round(q.w * 2), Math.round(q.h * 2));
  return c;
}

/** Zu jedem Wasserpixel: wie weit und in welche Richtung liegt das nächste Ufer? Daraus entstehen Spiegelbild und Schaum. */
function shores(k: Kit): { wet: HTMLCanvasElement; bank: City['bank'] } {
  const { w, h, kind } = k;
  const wet = makeCanvas(w, h);
  const [dx, dy] = [new Int16Array(w * h), new Int16Array(w * h)];
  const FAR = 9999;
  const cells = new Set<number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (kind[y * w + x] === WATER) { dx[y * w + x] = FAR; cells.add(Math.floor(y / TILE) * 1000 + Math.floor(x / TILE)); }
  const bank = tiles(w, h, (x, y) => cells.has((y / TILE) * 1000 + x / TILE));
  if (!bank.length) return { wet, bank };
  const from = (i: number, x: number, y: number, ox: number, oy: number) => {
    const [nx, ny] = [x + ox, y + oy];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) return;
    const j = ny * w + nx;
    if (dx[j] === FAR) return;
    const [a, b] = [dx[j]! + ox, dy[j]! + oy];
    if (dx[i] === FAR || a * a + b * b < dx[i]! ** 2 + dy[i]! ** 2) { dx[i] = a; dy[i] = b; }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) { const i = y * w + x; if (kind[i] === WATER) { from(i, x, y, -1, 0); from(i, x, y, 0, -1); from(i, x, y, -1, -1); from(i, x, y, 1, -1); } }
    for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (kind[i] === WATER) from(i, x, y, 1, 0); }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (kind[i] === WATER) { from(i, x, y, 1, 0); from(i, x, y, 0, 1); from(i, x, y, 1, 1); from(i, x, y, -1, 1); } }
    for (let x = 0; x < w; x++) { const i = y * w + x; if (kind[i] === WATER) from(i, x, y, -1, 0); }
  }
  const g = wet.getContext('2d')!;
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) if (kind[i] === WATER) {
    const [a, b] = dx[i] === FAR ? [0, 254] : [dx[i]!, dy[i]!];
    img.data.set([255, Math.round((Math.atan2(b, a) / (Math.PI * 2)) * 256) & 255, Math.min(255, Math.hypot(a, b) - 1), 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  return { wet, bank };
}

/** Kosten je Feld: Straße, Hof, Haus, Wasser. Der Strom nimmt lieber einen Umweg über die Straße. */
const COST = [5, 1, 9, 14];
/** Weg zu einem Haus: durch die Straßen, in rechten Winkeln. Alles in Bildschirmpixeln. */
export function routeToHouse(city: Pick<City, 'w' | 'h' | 'way' | 'far'>, scale: number, x1: number, y1: number, x2: number, y2: number): Point[] {
  const [w, h] = [Math.ceil(city.w / 2), Math.ceil(city.h / 2)];
  const cell = (x: number, y: number) => Math.min(h - 1, Math.max(0, Math.floor(y / scale / 2))) * w + Math.min(w - 1, Math.max(0, Math.floor(x / scale / 2)));
  const goal = cell(x2, y2);
  let far = city.far.get(goal);
  if (!far) {
    far = new Int32Array(w * h).fill(1e9);
    far[goal] = 0;
    const lanes: number[][] = [[goal]];
    for (let d = 0; d < lanes.length; d++) for (const i of lanes[d] ?? []) {
      if (far[i] !== d) continue;
      const step = d + COST[city.way[i]!]!;
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < far.length && step < far[j]!) { far[j] = step; (lanes[step] ??= []).push(j); }
    }
    city.far.set(goal, far);
  }
  let i = cell(x1, y1);
  const mid = (j: number): Point => [(j % w) * 2 * scale, Math.floor(j / w) * 2 * scale];
  const path: Point[] = [[x1, y1], [mid(i)[0], y1], mid(i)];
  let dir = 0;
  for (let n = 0; i !== goal && n < w * h; n++) {
    let best = 0;
    // Geradeaus, solange es nicht länger ist: So bleiben es wenige klare Ecken.
    for (const o of [dir, 1, -1, w, -w]) {
      const x = i % w;
      if (!o || (o === 1 && x === w - 1) || (o === -1 && !x) || i + o < 0 || i + o >= far.length) continue;
      if (far[i + o]! < far[i]! && (!best || far[i + o]! + COST[city.way[i + o]!]! < far[i + best]! + COST[city.way[i + best]!]!)) best = o;
    }
    if (!best) break;
    if (best !== dir) path.push(mid(i));
    dir = best;
    i += best;
  }
  path.push(mid(i), [x2, mid(i)[1]], [x2, y2]);
  return path.filter((p, j) => !j || p[0] !== path[j - 1]![0] || p[1] !== path[j - 1]![1]);
}

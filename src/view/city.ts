import { HOUSES } from '../data/balance';
import { makeRng } from '../core/rng';
import type { QuarterStyle } from './style';

export interface Lane { at: number; size: number }
export interface Car { vertical: boolean; line: number; phase: number; speed: number }
export interface Light { x: number; y: number; color: string }
/** Alles in Stadtpixeln (ein Stadtpixel = PIXEL Bildschirmpixel). */
export interface City {
  w: number;
  h: number;
  dark: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  /** Straßenmitten. Auf ihnen läuft der Strom. */
  streetsX: number[];
  streetsY: number[];
  /** Mittelpunkte der zwölf Häuser. */
  spots: { x: number; y: number }[];
  /** Fenster je Haus samt Nachbarschaft, in der Reihenfolge, in der sie angehen. */
  windows: Light[][];
  /** Lichtradius eines fertigen Hauses. */
  reach: number;
  cars: Car[];
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

const ROOFS = [['#1a1530', '#8a4a58'], ['#161229', '#6f3e5c'], ['#1d1733', '#9c5a55'], ['#141026', '#5c3866']] as const;

/** Baut die Stadt zweimal: dunkel und beleuchtet. Licht deckt später die beleuchtete Fassung auf. */
export function buildCity(w: number, h: number, style: QuarterStyle): City {
  const r = makeRng(11);
  const dark = makeCanvas(w, h);
  const lit = makeCanvas(w, h);
  const a = dark.getContext('2d')!;
  const l = lit.getContext('2d')!;
  const px = (x: number, y: number, ww: number, hh: number, dc: string, lc: string) => {
    x |= 0; y |= 0; ww |= 0; hh |= 0;
    if (ww <= 0 || hh <= 0) return;
    a.fillStyle = dc; a.fillRect(x, y, ww, hh);
    l.fillStyle = lc; l.fillRect(x, y, ww, hh);
  };

  // Straßenraster
  px(0, 0, w, h, style.night, style.street);
  const cols: Lane[] = [];
  const rows: Lane[] = [];
  for (let x = -10; x < w; ) { const s = (38 + r() * 30) | 0; cols.push({ at: x, size: s }); x += s + (r() < 0.25 ? 9 : 6); }
  for (let y = -6; y < h + 30; ) { const s = (34 + r() * 20) | 0; rows.push({ at: y, size: s }); y += s + (r() < 0.3 ? 9 : 6); }
  for (const { at, size } of rows) for (let x = 0; x < w; x += 8) px(x, at + size + 3, 4, 1, '#1b1530', '#ffe0a0');
  for (const { at, size } of cols) for (let y = 0; y < h; y += 8) px(at + size + 3, y, 1, 4, '#1b1530', '#ffe0a0');

  // Fluss mit Brücken
  const river = (y: number) => w * 0.66 + Math.sin(y / 38) * 20 + Math.sin(y / 15) * 4;
  for (let y = 0; y < h; y++) {
    const x = river(y);
    px(x - 2, y, 36, 1, '#1b1630', '#c96a3c');
    px(x, y, 32, 1, '#050a1c', '#17345e');
    if ((y * 7) % 5 < 2) px(x + 4 + ((y * 13) % 22), y, 5, 1, '#0a1330', '#ffb86a');
  }
  for (const { at, size } of rows) {
    const x0 = river(at + size) - 3;
    px(x0, at + size, 38, 1, '#251e3c', '#ffcf8a');
    px(x0, at + size + 1, 38, 4, '#120d22', style.street);
    px(x0, at + size + 5, 38, 1, '#251e3c', '#ffcf8a');
  }
  // Lötpunkte an den Kreuzungen: Die Stadt ist eine Platine.
  for (const c of cols) for (const q of rows) {
    const x = c.at + c.size + 2;
    const y = q.at + q.size + 2;
    if (Math.abs(x - river(y) - 16) < 24) continue;
    px(x, y, 3, 3, '#2c2348', '#fff1d6');
    px(x + 1, y + 1, 1, 1, '#0b0818', '#c96a3c');
  }

  const windowsOf: Light[] = [];
  const house = (x: number, y: number, bw: number, bd: number, bh: number, roof: number, sign?: string) => {
    const [d, li] = ROOFS[roof % ROOFS.length]!;
    const ry = y - bh;
    px(x + 2, y + bd, bw, 2, '#06040f', '#a04a30');
    px(x, ry + bd, bw, bh, '#0f0b1e', '#3a1f40');
    px(x, ry, bw, bd, d, li);
    px(x, ry, bw, 1, '#2a2344', '#ffc48a');
    px(x, ry, 1, bd, '#2a2344', '#d98a70');
    for (let yy = ry + bd + 2; yy < y + bd - 2; yy += 4) for (let xx = x + 2; xx < x + bw - 2; xx += 4) {
      const q = r();
      const on = q < 0.72;
      const c = q < 0.1 ? '#9fefff' : q < 0.4 ? '#ffe3a0' : '#ffc05a';
      px(xx, yy, 2, 2, '#080512', on ? c : '#241230');
      if (on || sign) windowsOf.push({ x: xx, y: yy, color: c });
    }
    if (sign) {
      px(x + 3, ry + 3, bw - 6, bd - 6, '#2b2249', sign);
      px(x + 5, ry + 5, bw - 10, bd - 10, '#17122a', '#2a1530');
      px(x + 7, ry + 7, Math.max(2, bw - 14), Math.max(2, bd - 14), '#2b2249', sign);
      // Beinchen links und rechts, wie bei einem Chip
      for (let yy = ry + 2; yy < ry + bd - 1; yy += 4) { px(x - 2, yy, 2, 2, '#33294f', '#ffe0a0'); px(x + bw, yy, 2, 2, '#33294f', '#ffe0a0'); }
    } else if (bw > 9 && bd > 8) {
      const q = r();
      if (q < 0.35) px(x + 3, ry + 3, 4, 3, '#241d3c', '#c07a68');
      else if (q < 0.55) { px(x + bw - 7, ry + 3, 3, 3, '#241d3c', '#ffe3a0'); px(x + bw - 6, ry + 1, 1, 2, '#241d3c', '#ff5a4a'); }
    }
  };
  const trees = (x: number, y: number, bw: number, bs: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const tx = x + 3 + r() * (bw - 9);
      const ty = y + 3 + r() * (bs - 8);
      if (tx > river(ty) - 10 && tx < river(ty) + 38) continue;
      px(tx, ty, 4, 3, '#142428', '#8a9040');
      px(tx + 1, ty, 2, 1, '#1c3236', '#cfc060');
    }
  };

  // Zwölf Häuser in Schlangenlinie über die Stadt. Jedes bekommt den nächsten freien Block abseits vom Fluss.
  const blocks = rows.flatMap((q) => cols.map((c) => {
    const mx = c.at + c.size / 2;
    const my = q.at + q.size / 2;
    const rv = river(my);
    return { x: c.at, y: q.at, w: c.size, h: q.size, mx, my, wet: mx > rv - c.size / 2 - 8 && mx < rv + 40 + c.size / 2 - 8, spot: -1 };
  }));
  const wide = w > h;
  const gc = wide ? 4 : 3;
  const gr = wide ? 3 : 4;
  const top = 26;
  const spots = HOUSES.map((_, i) => {
    const row = Math.floor(i / gc);
    const c = row % 2 ? gc - 1 - (i % gc) : i % gc;
    const x = ((c + 0.5) * w) / gc;
    const y = top + ((row + 0.5) * (h - top - 16)) / gr;
    const free = blocks.filter((b) => !b.wet && b.spot < 0 && b.x > 2 && b.x + b.w < w - 2 && b.y > top && b.y + b.h < h - 10);
    const b = (free.length ? free : blocks.filter((q) => q.spot < 0)).sort((p, q) => Math.hypot(p.mx - x, p.my - y) - Math.hypot(q.mx - x, q.my - y))[0];
    if (!b) return { x, y };
    b.spot = i;
    return { x: b.mx, y: b.my };
  });
  const reach = Math.hypot(w / gc, h / gr) * 0.66;

  const own: Light[][] = spots.map(() => []);
  for (const b of blocks) {
    if (b.spot >= 0) {
      px(b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#15102a', '#7a3f3c');
      const from = windowsOf.length;
      house(b.x + 6, b.y + 12, b.w - 12, b.h - 18, 14, b.spot, style.roofs[b.spot]);
      own[b.spot] = windowsOf.splice(from);
      continue;
    }
    if (b.wet) {
      for (let y = b.y + 1; y < b.y + b.h - 1; y++) {
        const q = river(y);
        for (const [u, v] of [[b.x + 1, Math.min(b.x + b.w - 1, q - 4)], [Math.max(b.x + 1, q + 37), b.x + b.w - 1]] as const)
          px(u, y, v - u, 1, '#0d1618', '#4d5c30');
      }
      trees(b.x, b.y, b.w, b.h, 16);
      continue;
    }
    if (r() < 0.08) {
      px(b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#0d1618', '#4d5c30');
      trees(b.x, b.y, b.w, b.h, 14);
      continue;
    }
    px(b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#120e22', '#7a3f3c');
    const nx = b.w > 50 ? 3 : 2;
    const hh = ((b.h - 6) / 2) | 0;
    const ww = (((b.w - 4) / nx) | 0) - 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < nx; i++) {
      const bh = 5 + ((r() * 13) | 0);
      house(b.x + 2 + i * (ww + 2), b.y + 2 + j * (hh + 1) + Math.min(5, (bh / 3) | 0) + 2, ww, hh - 6, bh, (r() * 4) | 0);
    }
  }

  // Erst gehen die Fenster im Haus selbst an, dann die der Nachbarn, von innen nach außen.
  const around: (Light & { d: number })[][] = spots.map(() => []);
  for (const q of windowsOf) {
    if (r() > 0.5) continue;
    let best = 0;
    let d = Infinity;
    spots.forEach((s, i) => { const e = Math.hypot(s.x - q.x, s.y - q.y); if (e < d) { d = e; best = i; } });
    if (d < reach * 0.8) around[best]!.push({ ...q, d: d * (0.8 + r() * 0.4) });
  }
  const windows = spots.map((_, i) => [...own[i]!.sort(() => r() - 0.5), ...around[i]!.sort((p, q) => p.d - q.d)]);

  const cars = Array.from({ length: 46 }, (_, i): Car => {
    const vertical = r() < 0.5;
    const lanes = vertical ? cols : rows;
    const k = lanes[Math.floor(r() * lanes.length)]!;
    return { vertical, line: k.at + k.size + (i % 2 ? 1 : 4), phase: r() * 1000, speed: (i % 2 ? 1 : -1) * (9 + r() * 14) };
  });
  return {
    w, h, dark, lit, spots, windows, reach, cars,
    streetsX: cols.map((c) => c.at + c.size + 3),
    streetsY: rows.map((c) => c.at + c.size + 3),
  };
}

/**
 * Weg des Stroms von Punkt zu Punkt: nur rechte Winkel und, wenn eine dazwischen liegt, über eine Straße.
 * lane versetzt die Leitung auf der Straße, damit mehrere nebeneinander liegen wie auf einer Platine.
 * Koordinaten in Bildschirmpixeln, scale = PIXEL.
 */
export function route(city: City, scale: number, x1: number, y1: number, x2: number, y2: number, lane = 0): [number, number][] {
  const snap = (v: number) => Math.round(v / scale) * scale;
  [x1, y1, x2, y2] = [snap(x1), snap(y1), snap(x2), snap(y2)];
  const between = (l: number[], p: number, q: number) => {
    const lo = Math.min(p, q);
    const hi = Math.max(p, q);
    const mid = (lo + hi) / 2;
    let best: number | undefined;
    for (const s of l) { const v = s * scale; if (v > lo + 6 && v < hi - 6 && (best === undefined || Math.abs(v - mid) < Math.abs(best - mid))) best = v; }
    return best;
  };
  const sy = between(city.streetsY, y1, y2);
  const sx = between(city.streetsX, x1, x2);
  if (sy !== undefined && (sx === undefined || Math.abs(x2 - x1) >= Math.abs(y2 - y1))) return [[x1, y1], [x1, sy + lane], [x2, sy + lane], [x2, y2]];
  if (sx !== undefined) return [[x1, y1], [sx + lane, y1], [sx + lane, y2], [x2, y2]];
  return [[x1, y1], [x2, y1], [x2, y2]];
}

/** Weiter Weg zu einem Haus: erst zur nächsten Straße, dann als gemeinsame Leitung bis vor die Tür. */
export function routeToHouse(city: City, scale: number, x1: number, y1: number, x2: number, y2: number): [number, number][] {
  const near = (l: number[], v: number) => l.reduce((a, b) => (Math.abs(b * scale - v) < Math.abs(a * scale - v) ? b : a)) * scale;
  const sy = near(city.streetsY, y1);
  const sx = near(city.streetsX, x2 + Math.sign(x1 - x2) * 40);
  return [[x1, y1], [x1, sy], [sx, sy], [sx, y2], [x2, y2]];
}

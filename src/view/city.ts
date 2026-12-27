import { makeRng } from '../core/rng';
import type { CityPlan, Pair, QuarterStyle } from './style';

export interface Lane { at: number; size: number }
export interface Car { vertical: boolean; line: number; phase: number; speed: number }
export interface Light { x: number; y: number; color: string }
/** Alles in Stadtpixeln (ein Stadtpixel = PIXEL Bildschirmpixel). */
export interface City {
  w: number;
  h: number;
  dark: HTMLCanvasElement;
  lit: HTMLCanvasElement;
  /** Wo Wasser ist: rot = Wasser, grün = Abstand zum Spiegelbild am Ufer (+128), blau = Abstand zum Ufer. */
  wet: HTMLCanvasElement;
  /** Straßenmitten. Auf ihnen läuft der Strom. */
  streetsX: number[];
  streetsY: number[];
  /** Mittelpunkte der zwölf Häuser. */
  spots: { x: number; y: number }[];
  /** Kreuzungen, auf denen die Andenken der erfüllten Wünsche stehen. */
  keepsakes: { x: number; y: number }[];
  /** Fenster je Haus samt Nachbarschaft, in der Reihenfolge, in der sie angehen. */
  windows: Light[][];
  /** Laternen an den Kreuzungen und auf langen Straßen dazwischen. */
  lamps: { x: number; y: number }[];
  /** Wie das Licht fällt: rot = Straße (dort läuft es zuerst entlang), grün = Helligkeit unter Laternen und an Häusern. */
  map: HTMLCanvasElement;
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

/** Baut die Stadt zweimal: dunkel und beleuchtet. Licht deckt später die beleuchtete Fassung auf. */
export function buildCity(w: number, h: number, style: QuarterStyle, plan: CityPlan): City {
  const r = makeRng(plan.seed);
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
  const draw = (x: number, y: number, ww: number, hh: number, c: Pair) => px(x, y, ww, hh, c[0], c[1]);

  // Straßenraster
  px(0, 0, w, h, style.night, style.street);
  const cols: Lane[] = [];
  const rows: Lane[] = [];
  for (let x = -10; x < w; ) { const s = (38 + r() * 30) | 0; cols.push({ at: x, size: s }); x += s + (r() < 0.25 ? 9 : 6); }
  for (let y = -6; y < h + 30; ) { const s = (34 + r() * 20) | 0; rows.push({ at: y, size: s }); y += s + (r() < 0.3 ? 9 : 6); }
  for (const { at, size } of rows) for (let x = 0; x < w; x += 8) draw(x, at + size + 3, 4, 1, plan.lane);
  for (const { at, size } of cols) for (let y = 0; y < h; y += 8) draw(at + size + 3, y, 1, 4, plan.lane);

  // Fluss mit Brücken
  const { water } = plan;
  const river = (y: number) => w * water.at + Math.sin(y / 38) * water.sway[0] + Math.sin(y / 15) * water.sway[1];
  for (let y = 0; y < h; y++) {
    const x = river(y);
    draw(x - 2, y, water.width + 4, 1, water.shore);
    draw(x, y, water.width, 1, water.color);
    if ((y * 7) % 5 < 2) draw(x + 4 + ((y * 13) % (water.width - 10)), y, 5, 1, water.glint);
  }
  if (water.bridges) for (const { at, size } of rows) {
    const x0 = river(at + size) - 3;
    px(x0, at + size, 38, 1, '#251e3c', '#ffcf8a');
    px(x0, at + size + 1, 38, 4, '#120d22', style.street);
    px(x0, at + size + 5, 38, 1, '#251e3c', '#ffcf8a');
  }
  // Lötpunkte an den Kreuzungen: Die Stadt ist eine Platine.
  for (const c of cols) for (const q of rows) {
    const x = c.at + c.size + 2;
    const y = q.at + q.size + 2;
    if (Math.abs(x - river(y) - water.width / 2) < water.width / 2 + 8) continue;
    draw(x, y, 3, 3, plan.node);
    draw(x + 1, y + 1, 1, 1, plan.nodeCore);
  }

  const windowsOf: Light[] = [];
  const house = (x: number, y: number, bw: number, bd: number, bh: number, roof: number, sign?: string) => {
    const [d, li] = plan.roofs[roof % plan.roofs.length]!;
    const ry = y - bh;
    draw(x + 2, y + bd, bw, 2, plan.shadow);
    draw(x, ry + bd, bw, bh, plan.wall);
    px(x, ry, bw, bd, d, li);
    draw(x, ry, bw, 1, plan.rim);
    draw(x, ry, 1, bd, plan.side);
    for (let yy = ry + bd + 2; yy < y + bd - 2; yy += 4) for (let xx = x + 2; xx < x + bw - 2; xx += 4) {
      const q = r();
      const on = q < 0.72;
      const c = plan.windows[q < 0.1 ? 0 : q < 0.4 ? 1 : 2];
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
      if (tx > river(ty) - 10 && tx < river(ty) + water.width + 6) continue;
      draw(tx, ty, 4, 3, plan.tree);
      draw(tx + 1, ty, 2, 1, plan.treeTop);
    }
  };

  // Zwölf Häuser in Schlangenlinie über die Stadt. Jedes bekommt den nächsten freien Block abseits vom Fluss.
  const blocks = rows.flatMap((q) => cols.map((c) => {
    const mx = c.at + c.size / 2;
    const my = q.at + q.size / 2;
    const rv = river(my);
    return { x: c.at, y: q.at, w: c.size, h: q.size, mx, my, wet: mx > rv - c.size / 2 - 8 && mx < rv + water.width + 8 + c.size / 2 - 8, spot: -1 };
  }));
  const wide = w > h;
  const gc = wide ? 4 : 3;
  const gr = wide ? 3 : 4;
  const top = 26;
  const spots = plan.signs.map((_, i) => {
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
  // Andenken stehen verteilt über die Stadt, je auf der nächsten freien Kreuzung eines Hauses.
  const crossings = cols.flatMap((c) => rows.map((q) => ({ x: c.at + c.size + 3, y: q.at + q.size + 3 })))
    .filter((c) => c.x > 12 && c.x < w - 12 && c.y > top + 8 && c.y < h - 34 && Math.abs(c.x - river(c.y) - water.width / 2) > water.width / 2 + 12);
  const keepsakes = [1, 5, 8, 3, 10].flatMap((i) => {
    const s = spots[i]!;
    crossings.sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y));
    return crossings.splice(0, 1);
  });
  const reach = Math.hypot(w / gc, h / gr) * 0.66;

  const own: Light[][] = spots.map(() => []);
  for (const b of blocks) {
    if (b.spot >= 0) {
      draw(b.x + 1, b.y + 1, b.w - 2, b.h - 2, plan.plaza);
      const from = windowsOf.length;
      house(b.x + 6, b.y + 12, b.w - 12, b.h - 18, 14, b.spot, plan.signs[b.spot]);
      own[b.spot] = windowsOf.splice(from);
      continue;
    }
    if (b.wet) {
      for (let y = b.y + 1; y < b.y + b.h - 1; y++) {
        const q = river(y);
        for (const [u, v] of [[b.x + 1, Math.min(b.x + b.w - 1, q - 4)], [Math.max(b.x + 1, q + water.width + 5), b.x + b.w - 1]] as const)
          draw(u, y, v - u, 1, plan.park);
      }
      trees(b.x, b.y, b.w, b.h, 16);
      continue;
    }
    if (r() < 0.08) {
      draw(b.x + 1, b.y + 1, b.w - 2, b.h - 2, plan.park);
      trees(b.x, b.y, b.w, b.h, 14);
      continue;
    }
    draw(b.x + 1, b.y + 1, b.w - 2, b.h - 2, plan.lot);
    const nx = b.w > 50 ? 3 : 2;
    const hh = ((b.h - 6) / 2) | 0;
    const ww = (((b.w - 4) / nx) | 0) - 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < nx; i++) {
      const bh = 5 + ((r() * 13) | 0);
      house(b.x + 2 + i * (ww + 2), b.y + 2 + j * (hh + 1) + Math.min(5, (bh / 3) | 0) + 2, ww, hh - 6, bh, (r() * 4) | 0);
    }
  }

  plan.decorate?.(draw, { w, h, spots, streetsX: cols.map((c) => c.at + c.size + 3), streetsY: rows.map((c) => c.at + c.size + 3), waterAt: river }, r);

  // Wasser ist, was nach Brücken, Kränen und Schiffen noch Wasserfarbe hat.
  const wet = makeCanvas(w, h);
  if (!water.dry) {
    const m = wet.getContext('2d')!;
    const [da, li] = [a.getImageData(0, 0, dark.width, dark.height).data, l.getImageData(0, 0, dark.width, dark.height).data];
    const mask = m.createImageData(dark.width, dark.height);
    const same = (i: number, c: Pair) => [1, 3, 5].every((k, j) => da[i + j] === parseInt(c[0].slice(k, k + 2), 16) && li[i + j] === parseInt(c[1].slice(k, k + 2), 16));
    for (let y = 0; y < dark.height; y++) {
      const x0 = river(y) | 0;
      for (let x = Math.max(0, x0); x < Math.min(dark.width, x0 + water.width); x++) {
        const i = (y * dark.width + x) * 4;
        if (!same(i, water.color) && !same(i, water.glint)) continue;
        const [left, right] = [x - x0, x0 + water.width - 1 - x];
        mask.data.set([255, 128 + (left < right ? -(2 * left + 4) : 2 * right + 4), Math.min(left, right), 255], i);
      }
    }
    m.putImageData(mask, 0, 0);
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
  const windows = spots.map((_, i) => // Das Haus selbst geht reihenweise an, von unten nach oben.
    [...own[i]!.sort(() => r() - 0.5).sort((p, q) => q.y - p.y), ...around[i]!.sort((p, q) => p.d - q.d)]);

  // Laternen stehen an jeder Kreuzung und auf halber Strecke, nur nicht im Wasser.
  const lanesX = cols.map((c) => c.at + c.size + 3);
  const lanesY = rows.map((c) => c.at + c.size + 3);
  const dry = (x: number, y: number) => Math.abs(x - river(y) - water.width / 2) > water.width / 2 + 4;
  const lamps = lanesX.flatMap((x, i) => lanesY.flatMap((y, j) => [{ x, y }, { x: x - cols[i]!.size / 2 - 3, y }, { x, y: y - rows[j]!.size / 2 - 3 }]))
    .filter((q) => q.x > 0 && q.x < w && q.y > 0 && q.y < h && dry(q.x, q.y));
  const map = lightMapOf(w, h, cols, rows, lamps, spots);

  const cars = Array.from({ length: 46 }, (_, i): Car => {
    const vertical = r() < 0.5;
    const lanes = vertical ? cols : rows;
    const k = lanes[Math.floor(r() * lanes.length)]!;
    return { vertical, line: k.at + k.size + (i % 2 ? 1 : 4), phase: r() * 1000, speed: (i % 2 ? 1 : -1) * (9 + r() * 14) };
  });
  return {
    w, h, dark, lit, wet, spots, keepsakes, windows, reach, cars, lamps, map,
    streetsX: lanesX,
    streetsY: lanesY,
  };
}

/** Lichtkegel statt gleichmäßiger Farbe: hell unter Laternen und vor den zwölf Häusern, dazwischen Schatten. */
function lightMapOf(w: number, h: number, cols: Lane[], rows: Lane[], lamps: { x: number; y: number }[], spots: { x: number; y: number }[]): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d')!;
  g.fillStyle = '#ff5a00';
  g.fillRect(0, 0, w, h);
  // Blöcke haben kein Rot und liegen im Halbdunkel.
  g.fillStyle = '#004a00';
  for (const x of cols) for (const y of rows) g.fillRect(x.at, y.at, x.size, y.size);
  g.globalCompositeOperation = 'lighter';
  const pool = (x: number, y: number, r: number, a: number) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(0,255,0,${a})`);
    q.addColorStop(0.35, `rgba(0,255,0,${a * 0.55})`);
    q.addColorStop(1, 'rgba(0,255,0,0)');
    g.fillStyle = q;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  for (const q of lamps) pool(q.x, q.y, 17, 0.5);
  for (const q of spots) pool(q.x, q.y + 6, 34, 0.7);
  return c;
}

/** Weiter Weg zu einem Haus: erst zur nächsten Straße, dann als gemeinsame Leitung bis vor die Tür. */
export function routeToHouse(city: City, scale: number, x1: number, y1: number, x2: number, y2: number): [number, number][] {
  const near = (l: number[], v: number) => l.reduce((a, b) => (Math.abs(b * scale - v) < Math.abs(a * scale - v) ? b : a)) * scale;
  const sy = near(city.streetsY, y1);
  const sx = near(city.streetsX, x2 + Math.sign(x1 - x2) * 40);
  return [[x1, y1], [x1, sy], [sx, sy], [sx, y2], [x2, y2]];
}

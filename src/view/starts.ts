import { smoke } from './life';
import type { Painter } from './painter';
import { PIXEL } from './style';

/** So lange dauert der Auftritt eines Hauses, das gerade ans Netz geht. Danach macht es leise weiter. */
export const START = 3.2;

/**
 * Womit ein Haus anspringt. Jedes Viertel sagt in seinem look.ts zu jedem der zwölf Häuser, was zu ihm passt.
 * sign Leuchtreklame läuft um · chimney der Schornstein raucht · ember Glut und Funkenflug · weld Schweißfunken ·
 * floors Licht fährt Stockwerk für Stockwerk hoch · van ein Wagen fährt los · crowd Leute kommen heraus ·
 * birds Vögel fliegen auf · beam Scheinwerfer dreht sich · waves Funkwellen · bell Uhr und Glocke ·
 * spin Lichterkranz dreht sich · party Konfetti · crane der Kran hebt etwas · spray Wasser spritzt ·
 * steam weißer Dampf · arcs Lichtbögen · ticker Kurven und Zahlen laufen · core der Kern pulst.
 */
export type StartKind = 'sign' | 'chimney' | 'ember' | 'weld' | 'floors' | 'van' | 'crowd' | 'birds' | 'beam' | 'waves' | 'bell' | 'spin' | 'party' | 'crane' | 'spray' | 'steam' | 'arcs' | 'ticker' | 'core';
/** Ein Haus kann zwei Dinge zugleich tun. color färbt das erste. */
export interface Start { does: readonly StartKind[]; color?: string }

export interface Act {
  p: Painter;
  i: number;
  /** Fassade in Stadtpixeln: links, oben, Breite, Höhe. */
  x: number; y: number; w: number; h: number;
  /** Sekunden, seit das Haus am Netz ist. */
  t: number;
  /** Uhr fürs Weitermachen. */
  now: number;
  calm: boolean;
  color: string;
  /** Weg vom Haus durch die hellen Straßen. */
  route: (pick: number) => readonly { x: number; y: number }[];
}

const TAU = Math.PI * 2;
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const px = (p: Painter, x: number, y: number, w: number, h: number, c: string, a = 1) => p.cars.rect(Math.round(x) * PIXEL, Math.round(y) * PIXEL, w * PIXEL, h * PIXEL, c, a);
/** 1 während des Auftritts, läuft am Ende aus. */
const show = (t: number) => Math.min(1, Math.max(0, (START - t) / 0.6));
const at = (way: readonly { x: number; y: number }[], d: number) => way[Math.max(0, Math.min(way.length - 1, Math.floor(d)))]!;

/** Leute im Gänsemarsch oder lose verteilt, zwei Punkte hoch: Kopf und Jacke. */
const COATS = ['#c85a48', '#5a94c8', '#d8b050', '#6a9a5c', '#9a74b8', '#c8c4bc'];
export function walker(p: Painter, x: number, y: number, seed: number, a = 1): void {
  px(p, x, y - 1, 1, 1, '#e8c8a8', a);
  px(p, x, y, 1, 1, COATS[Math.floor(hash(seed) * COATS.length)]!, a);
}
/** Kleiner Wagen von oben. flat = fährt waagerecht, dir = nach rechts oder unten. */
export function wagon(p: Painter, x: number, y: number, flat: boolean, dir: number, body: string, long = 4, a = 1): void {
  const [w, h] = flat ? [long, 2] : [2, long];
  px(p, x - w / 2, y - h / 2, w, h, body, a);
  const nose = (dir * long) / 2 - (dir > 0 ? 1 : 0);
  const tail = (-dir * long) / 2 - (dir > 0 ? 0 : 1);
  px(p, flat ? x + nose : x - 1, flat ? y - 1 : y + nose, flat ? 1 : 2, flat ? 2 : 1, '#fff6d8', a);
  px(p, flat ? x + tail : x - 1, flat ? y - 1 : y + tail, flat ? 1 : 2, flat ? 2 : 1, '#ff4a3a', a);
}

const acts: Record<StartKind, (a: Act) => void> = {
  sign({ p, x, y, w, h, t, now, color }) {
    const [l, o, b, d] = [x - 2, y - 2, w + 4, h + 4];
    const all = 2 * (b + d);
    const lit = Math.min(1, t / 0.7);
    const k = show(t);
    for (let q = 0, j = 0; q < all * lit; q += 3, j++) {
      const [u, v] = q < b ? [l + q, o] : q < b + d ? [l + b, o + q - b] : q < 2 * b + d ? [l + b - (q - b - d), o + d] : [l, o + d - (q - 2 * b - d)];
      const hot = (j + Math.floor((t < START ? t * 14 : now * 3))) % 4 === 0;
      px(p, u, v, 1, 1, hot ? '#ffffff' : color, hot ? 1 : 0.45 + 0.4 * k);
      if (hot && k > 0) p.addHalo(p.glow, color, u * PIXEL, v * PIXEL, 9 * PIXEL, 0.5 * k);
    }
  },
  chimney({ p, i, x, y, w, t, now }) {
    const [cx, cy] = [x + w * 0.7, y - 2];
    if (t < START) for (let j = 0; j < 14; j++) {
      const k = (t - j * 0.12) / 1.7;
      if (k > 0 && k < 1) p.cars.dot((cx + k * 20 + Math.sin(j * 2.1) * 5 * k) * PIXEL, (cy - k * 34) * PIXEL, (4 + k * 11) * PIXEL * 0.6, '#fff0dc', 0.75 * (1 - k));
    }
    smoke(p, cx, cy, now, i, '#f0dccb', 0.9);
  },
  ember({ p, x, y, w, h, t, now, color, calm }) {
    const k = show(t);
    const breath = 0.5 + 0.5 * Math.sin(now * 1.7);
    p.addHalo(p.glow, color, (x + w / 2) * PIXEL, (y + h * 0.6) * PIXEL, Math.max(w, h) * PIXEL * (0.75 + 0.5 * k), 0.22 + 0.1 * breath + 0.4 * k);
    const n = calm ? 0 : Math.round(7 + 30 * k);
    for (let j = 0; j < n; j++) {
      const u = (now * (0.35 + 0.3 * hash(j)) + hash(j + 9)) % 1;
      px(p, x + w * (0.2 + 0.6 * hash(j + 3)) + Math.sin(u * 7 + j) * 4 + u * 8, y + 2 - u * (18 + 26 * k), 1, 1, u < 0.4 ? '#fff0b0' : color, 1 - u);
    }
  },
  weld({ p, x, y, w, h, t, now, calm }) {
    if (calm) return;
    // Zwei Schweißer: im Auftritt ununterbrochen, danach nur ab und zu.
    for (const s of [0, 1]) {
      const beat = (now * 0.21 + s * 0.5) % 1;
      if (t > START && beat > 0.16) continue;
      const [cx, cy] = [x + w * (s ? 0.78 : 0.24), y + h * (s ? 0.35 : 0.72)];
      p.addHalo(p.glow, '#9fd8ff', cx * PIXEL, cy * PIXEL, (13 + 2 * hash(Math.floor(now * 9) + s)) * PIXEL, 0.75);
      px(p, cx, cy, 2, 2, '#ffffff');
      for (let j = 0; j < 12; j++) {
        const u = (now * 2.1 + hash(j + s * 20)) % 1;
        const a = -Math.PI * hash(j * 3 + s + Math.floor(now * 2.1 + hash(j + s * 20)));
        px(p, cx + Math.cos(a) * 15 * u, cy + Math.sin(a) * 13 * u + 22 * u * u, 1, 1, u < 0.5 ? '#fff4c0' : '#ff9a3c', 1 - u * 0.7);
      }
    }
  },
  floors({ p, x, y, w, h, t, color }) {
    if (t > START) return;
    // Von unten nach oben, Stockwerk für Stockwerk, dann läuft ein Glanz hinterher.
    const n = Math.max(3, Math.floor(h / 4));
    for (let j = 0; j < n; j++) {
      const u = t * 1.1 - (j / n) * 1.2;
      if (u < 0) continue;
      const a = Math.max(0, 1 - u * 1.4) + (((t * 1.4 - j / n) % 1) < 0.14 ? 0.35 * show(t) : 0);
      px(p, x, y + h - (j + 1) * (h / n), w, 2, u < 0.15 ? '#ffffff' : color, Math.min(1, a));
    }
    const top = y + h - Math.min(1, t * 0.92) * h;
    p.addHalo(p.glow, color, (x + w / 2) * PIXEL, top * PIXEL, w * PIXEL * 0.8, 0.6 * show(t));
  },
  van({ p, i, t, now, color, route, calm }) {
    if (calm) return;
    const trip = (pick: number, d: number, k: number) => {
      const way = route(pick);
      if (way.length < 8 || d < 0 || d >= way.length * 2) return;
      const back = d >= way.length;
      const at0 = back ? way.length * 2 - d : d;
      const [a, b] = [at(way, at0), at(way, at0 + 2)];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const flat = Math.abs(dx) >= Math.abs(dy);
      const dir = Math.sign(flat ? dx : dy) * (back ? -1 : 1) || 1;
      const off = dir;
      wagon(p, a.x + (flat ? 0 : -off), a.y + (flat ? off : 0), flat, dir, color, 6, k);
      p.light((a.x + (flat ? dir * 8 : 0)) * PIXEL, (a.y + (flat ? 0 : dir * 8)) * PIXEL, 9 * PIXEL * k);
      // Blaulicht oder Blinker, je nach Farbe des Wagens.
      if (color === '#f8fbff' && Math.floor(now * 4) % 2) { px(p, a.x - 1, a.y - 1, 2, 2, '#4aa8ff'); p.addHalo(p.glow, '#4aa8ff', a.x * PIXEL, a.y * PIXEL, 12 * PIXEL, 0.8); }
    };
    for (let j = 0; j < 3; j++) trip(hash(i * 7 + j), (t - 0.5 - j * 0.45) * 34, 1);
    if (t > START + 9) { const lap = now / 19 + hash(i); trip(hash(i * 5 + Math.floor(lap)), (lap % 1) * 19 * 17, 1); }
  },
  crowd({ p, i, t, now, route, calm }) {
    if (calm) return;
    for (let j = 0; j < 22; j++) {
      const way = route(hash(i * 13 + (j % 5)));
      if (way.length < 8) return;
      const side = (j % 2 ? 1 : -1) * (2 + hash(j) * 2);
      // Erst strömen alle heraus, danach gehen einzelne weiter ein und aus.
      const d = t < 14 ? (t - 0.3 - j * 0.13) * (8 + 5 * hash(j + 2)) : Math.abs(((now * (0.05 + 0.02 * hash(j)) + hash(j + 4)) % 2) - 1) * Math.min(way.length, 46);
      if (d < 0 || (t >= 14 && j > 9)) continue;
      const q = at(way, Math.min(d, 46 + 20 * hash(j)));
      const b = at(way, Math.min(d, 60) + 2);
      const flat = Math.abs(b.x - q.x) >= Math.abs(b.y - q.y);
      walker(p, q.x + (flat ? 0 : side), q.y + (flat ? side : 0), i * 31 + j);
    }
  },
  birds({ p, i, x, y, w, t, now, calm }) {
    if (calm) return;
    const fly = (j: number, u: number, a: number) => {
      const turn = hash(j + i) * TAU + u * 3.4;
      const r = 5 + u * 34;
      const [bx, by] = [x + w / 2 + Math.cos(turn) * r, y - u * 26 + Math.sin(turn) * r * 0.5];
      const up = Math.floor(now * 7 + j) % 2;
      px(p, bx - 1, by - up, 1, 1, '#ffffff', a); px(p, bx, by, 1, 1, '#d8e4ee', a); px(p, bx + 1, by - up, 1, 1, '#ffffff', a);
    };
    if (t < 5) for (let j = 0; j < 14; j++) { const u = t * 0.5 - hash(j) * 0.35; if (u > 0) fly(j, u, Math.min(1, 2.2 - u)); }
    else for (let j = 0; j < 3; j++) fly(j, 0.45 + 0.1 * Math.sin(now * 0.3 + j), 0.9 * Math.min(1, (t - 5) / 2));
  },
  beam({ p, x, y, w, t, now, color }) {
    const k = show(t);
    const turn = t < START ? -Math.PI / 2 + TAU * 1.5 * (1 - (1 - t / START) ** 2) : now * 0.55;
    const [cx, cy] = [(x + w / 2) * PIXEL, (y + 2) * PIXEL];
    const far = (70 + 90 * k) * PIXEL;
    for (const side of [0, Math.PI]) for (let d = 8 * PIXEL; d < far; d *= 1.24) p.light(cx + Math.cos(turn + side) * d, cy + Math.sin(turn + side) * d, 5 * PIXEL + d * 0.13);
    p.addHalo(p.glow, color, cx, cy, (12 + 12 * k) * PIXEL, 0.6 + 0.3 * k);
  },
  waves({ p, x, y, w, t, now, color, calm }) {
    const [cx, cy] = [x + w / 2, y];
    const list = t < START ? [t, t - 0.45, t - 0.9, t - 1.35, t - 1.8] : [(now % 5) - 0.2];
    for (const q of list) {
      const u = q / 1.4;
      if (u <= 0 || u >= 1 || (calm && t > START)) continue;
      const r = 5 + u * 46;
      for (const side of [0, Math.PI]) for (let a = -0.75; a <= 0.75; a += 2.2 / r) px(p, cx + Math.cos(a + side) * r, cy + Math.sin(a + side) * r, 1 + (u < 0.4 ? 1 : 0), 1, color, (1 - u) * (t < START ? 1 : 0.6));
    }
    p.addHalo(p.glow, color, cx * PIXEL, cy * PIXEL, 9 * PIXEL, 0.35 + 0.35 * Math.sin((t < START ? t * 6 : now * 1.6)));
  },
  bell({ p, x, y, w, t, color }) {
    if (t > START) return;
    const [cx, cy] = [x + w / 2, y];
    const k = show(t);
    // Die Zeiger holen die verlorenen Stunden nach, dann schlägt es.
    const r = 7;
    p.addDisc(p.cars, '#fff6dc', cx * PIXEL, cy * PIXEL, (r + 1) * PIXEL, k);
    const turn = TAU * 4 * (1 - Math.min(1, t / 1.5)) ** 2 - Math.PI / 2;
    for (let d = 0; d < r; d++) { px(p, cx + Math.cos(turn) * d, cy + Math.sin(turn) * d, 1, 1, '#3a2430', k); if (d < 4) px(p, cx + Math.cos(turn / 12 - 1.4) * d, cy + Math.sin(turn / 12 - 1.4) * d, 1, 1, '#3a2430', k); }
    for (const hit of [1.4, 1.95, 2.5]) { const u = (t - hit) / 0.9; if (u > 0 && u < 1) p.ring(p.fx, cx * PIXEL, cy * PIXEL, (8 + 34 * u) * PIXEL, PIXEL * 2, color, 0.9 * (1 - u)); }
  },
  spin({ p, x, y, w, h, t, now, color }) {
    const k = show(t);
    const [cx, cy, r] = [x + w / 2, y + h / 2, Math.max(w, h) / 2 + 3];
    const turn = t < START ? 5 * t - 0.75 * t * t : 8.3 + now * 0.5;
    const n = Math.max(10, Math.round(r / 2.2)) * 2;
    for (let j = 0; j < n * Math.min(1, t * 2); j++) {
      const a = (j / n) * TAU + turn;
      const c = j % 4 === 0 ? '#ffffff' : j % 2 ? color : p.style.accent;
      px(p, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, c, 0.7 + 0.3 * k);
      if (j % 4 === 0 && k > 0) p.addHalo(p.glow, color, (cx + Math.cos(a) * r) * PIXEL, (cy + Math.sin(a) * r) * PIXEL, 8 * PIXEL, 0.55 * k);
    }
  },
  party({ p, x, y, w, t, calm }) {
    if (t > START + 1 || calm) return;
    const tints = ['#ff5fc8', '#ffd23c', '#5fd8ff', '#a4ff7a', '#ffffff', '#ff8a4a'];
    for (let j = 0; j < 90; j++) {
      const u = t - 0.1 - hash(j) * 0.9;
      if (u < 0 || u > 2.6) continue;
      const a = -Math.PI / 2 + (hash(j + 5) - 0.5) * 1.9;
      const v = 38 + 44 * hash(j + 8);
      const slow = 1 - Math.exp(-u * 2.2);
      px(p, x + w / 2 + Math.cos(a) * v * slow + Math.sin(u * 5 + j) * 2, y + Math.sin(a) * v * slow + 15 * u * u, 1, Math.floor(u * 9 + j) % 2 ? 2 : 1, tints[j % 6]!, Math.min(1, 2.6 - u));
    }
  },
  crane({ p, i, x, y, w, h, t, now, color }) {
    // Haken fährt am Ausleger entlang, setzt die Last ab und holt die nächste.
    const u = t < START ? t / 1.6 : now * 0.16 + hash(i);
    const lap = u % 2;
    const go = lap < 1 ? lap : 2 - lap;
    const soft = go * go * (3 - 2 * go);
    const dip = Math.sin(go * Math.PI);
    const [lx, ly] = [x + 2 + (w - 4) * soft, y - 7];
    const drop = 4 + (1 - dip) * Math.min(16, h * 0.6);
    px(p, x - 3, ly - 1, w + 6, 1, '#ffd45a'); px(p, lx - 2, ly, 4, 2, '#ffffff');
    px(p, lx, ly + 2, 1, drop, '#d8dce4');
    if (lap < 1) px(p, lx - 4, ly + 2 + drop, 8, 4, color);
    px(p, x - 3, ly - 2, 1, 1, Math.floor(now * 1.5) % 2 ? '#ff4d5e' : '#6a2030');
    if (show(t) > 0) p.light(lx * PIXEL, (ly + drop) * PIXEL, 13 * PIXEL * show(t));
  },
  spray({ p, x, y, w, h, t, now, color, calm }) {
    const k = 0.4 + 0.6 * show(t);
    for (let j = 0; j < (calm ? 0 : 34 * k); j++) {
      const u = (now * 0.9 + hash(j)) % 1;
      const side = j % 2 ? 1 : -1;
      const v = (6 + 14 * hash(j + 4)) * k;
      px(p, x + w / 2 + side * v * u, y + h * 0.55 - Math.sin(u * Math.PI) * (12 + 16 * hash(j + 7)) * k, 1, 1, j % 3 ? color : '#ffffff', 0.9);
    }
  },
  steam({ p, i, x, y, w, t, now }) {
    const k = show(t);
    for (let j = 0; j < 8 + 8 * k; j++) {
      const u = (now * (0.16 + 0.22 * k) + hash(j + i)) % 1;
      p.cars.dot((x + w / 2 + (hash(j) - 0.5) * 8 + u * 16) * PIXEL, (y - 2 - u * (26 + 22 * k)) * PIXEL, (4 + u * 13) * PIXEL * 0.7, '#eafff4', (0.28 + 0.3 * k) * (1 - u) * Math.min(1, u * 6));
    }
  },
  arcs({ p, x, y, w, h, t, now, color, calm }) {
    // Lichtbögen springen zwischen den Spulen.
    const beat = Math.floor(now * 11);
    const rare = Math.floor(now * 0.4 + hash(x)) % 3 === 0 && (now * 0.4) % 1 < 0.12;
    if (calm || (t > START && !rare)) return;
    for (let s = 0; s < (t < START ? 3 : 1); s++) {
      let [cx, cy] = [x + 2, y + h * (0.2 + 0.3 * s)];
      for (let q = 1; q <= 9; q++) {
        const [nx, ny] = [x + 2 + ((w - 4) * q) / 9, y + h * (0.2 + 0.3 * s) + (hash(beat * 7 + q + s * 31) - 0.5) * 9];
        px(p, Math.min(cx, nx), cy, Math.max(1, Math.round(Math.abs(nx - cx))), 1, '#ffffff');
        px(p, nx, Math.min(cy, ny), 1, Math.max(1, Math.round(Math.abs(ny - cy))), color);
        [cx, cy] = [nx, ny];
      }
    }
    p.addHalo(p.glow, color, (x + w / 2) * PIXEL, (y + h / 2) * PIXEL, w * PIXEL * 0.8, 0.5);
  },
  ticker({ p, i, x, y, w, t, now }) {
    // Der Kurs läuft über die Fassade, zum Auftritt steil nach oben.
    const k = show(t);
    const step = Math.floor((t < START ? t * 16 : now * 4));
    let last = 0;
    for (let q = 0; q < w; q += 2) {
      const v = Math.round((hash(step + q + i) - 0.4) * 4 + (k * q * 9) / w);
      px(p, x + q, y - 5 - v, 2, 2, v >= last ? '#7dffb0' : '#ff6a7a');
      last = v;
    }
    px(p, x, y - 1, w, 1, '#1a2438');
  },
  core({ p, x, y, w, h, t, now, color }) {
    const [cx, cy] = [(x + w / 2) * PIXEL, (y + h / 2) * PIXEL];
    const k = show(t);
    p.addHalo(p.glow, color, cx, cy, Math.max(w, h) * PIXEL * (0.8 + 0.1 * Math.sin(now * 1.4) + 0.5 * k), 0.4 + 0.3 * k);
    for (let j = 0; j < 4; j++) { const u = (t - j * 0.5) / 1.5; if (u > 0 && u < 1) p.ring(p.fx, cx, cy, (w * 0.4 + 60 * u) * PIXEL, PIXEL * 2, j % 2 ? '#ffffff' : color, 0.9 * (1 - u)); }
  },
};

/** Zeichnet, was ein Haus am Netz tut: erst sein Auftritt, danach sein Alltag. */
export function perform(start: Start, a: Act): void { for (const kind of start.does) acts[kind](a); }

import { art, type Box, BUILT, type Kit, OPEN, tint, WATER } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';

const TAU = Math.PI * 2;
const ROOF = ['#3c7a55', '#2f6650', '#52886a', '#4a6e70'] as const;
const PIPE = ['#a8d8b8', '#7ab0c0', '#d8c878'] as const;
const GATE = art({ r: '#ff6a5a', w: '#ffffff' }, 'rrwwrrwwrrwwrrww', 'rrwwrrwwrrwwrrww');
const HELMET = art({ y: '#ffd23c', k: '#5a4a18' }, '...yyy...', '..yyyyy..', '.yyykyyy.', '.yyykyyy.', 'yyyyyyyyy', '.kkkkkkk.');
const WAVE = art({ g: '#7dffb0' }, '....g......', '...g.g.....', 'ggg..g..ggg', '......gg...', '......g....');
const FLASK = art({ w: '#dffcff', c: '#4ad0c0' }, '.wwwww.', '..w.w..', '..w.w..', '.w...w.', '.wcccw.', 'wcccccw', 'wwwwwww');
const DROP = art({ b: '#5fe3ff', w: '#ffffff' }, '...b...', '..bbb..', '..bbb..', '.bbbbb.', 'bwbbbbb', 'bbwbbbb', '.bbbbb.');
const BOLT = art({ y: '#ffe14a' }, '...yy', '..yy.', '.yyyy', '..yy.', '.yy..', 'yy...');
const WRENCH = art({ w: '#ffd8a0' }, 'ww...ww..', '.ww..www.', '.wwwwwww.', '..wwwwww.', '......wwww', '.......www');
const ATOM = art({ g: '#c8ff6a', w: '#ffffff' }, '..ggggg..', '.g.....g.', 'g.ggggg.g', 'g.g.w.g.g', 'g.ggggg.g', '.g.....g.', '..ggggg..');
const SIGN = art({ y: '#ffd23c', k: '#1c2418' }, '..yyyyy..', '.yykykyy.', 'yykkykkyy', 'yyyykyyyy', 'yyykkkyyy', '.yykkkyy.', '..yyyyy..');

/** Rohr mit Glanz, Schatten und Flanschen. */
function pipe(k: Kit, x1: number, y1: number, x2: number, y2: number, size = 5, c: string = PIPE[0]): void {
  const flat = Math.abs(x2 - x1) > Math.abs(y2 - y1);
  const [x, y, len] = flat ? [Math.min(x1, x2), y1, Math.abs(x2 - x1)] : [x1, Math.min(y1, y2), Math.abs(y2 - y1)];
  const put = (a: number, off: number, l: number, s: number, col: string) => (flat ? k.rect(x + a, y + off, l, s, col, BUILT) : k.rect(x + off, y + a, s, l, col, BUILT));
  if (flat) k.shade(x, y + size, len, 3, 0.55); else k.shade(x + size, y, 3, len, 0.55);
  put(0, 0, len, size, tint(c, 0.75)); put(0, 1, len, 1, tint(c, 1.35)); put(0, size - 1, len, 1, tint(c, 0.45));
  for (let a = 5; a < len - 2; a += 18) put(a, -1, 3, size + 2, c);
}
/** Kühlturm: tailliert, oben ein dunkler Schlund, langer Schatten. */
function cooler(k: Kit, x: number, y: number, r: number, h: number): void {
  for (let i = 0; i < h * 0.8; i++) k.disc(x + r * 0.4 + i * 0.7, y - r * 0.1 + i * 0.3, 0, tint(k.plan.ground, 0.6));
  for (let i = 0; i < h * 0.7; i += 2) k.shade(x + r * 0.7 + i, y - r * 0.8 + i * 0.4, 2, r * 1.5, 0.55);
  const at = (j: number) => { const q = (j / h - 0.72) / 0.72; return Math.round(r * (0.7 + 0.3 * q * q)); };
  k.disc(x, y, r + 2, '#1c4a38', BUILT);
  for (let j = 0; j <= h; j++) {
    const g = at(j);
    k.disc(x, y - j, g, '#9cbcaa', BUILT);
    const low = y - j + Math.round(g * 0.72);
    for (let i = -g; i <= g; i++) { const f = i < -g * 0.55 ? 1.25 : i < g * 0.15 ? 1.05 : i < g * 0.6 ? 0.82 : 0.6; const d = Math.sqrt(Math.max(0, g * g - i * i)); k.rect(x + i, y - j + d - 1, 1, 2, tint(j % 11 === 10 ? '#86a896' : '#9cbcaa', f)); }
    if (j < 5 && j > 0) for (let i = -g + 3; i < g - 2; i += 4) k.rect(x + i, low - 1, 2, 1, '#143a2c');
  }
  const g = at(h);
  k.disc(x, y - h, g, '#d8f4e4', BUILT); k.disc(x, y - h, g - 2, '#143026', BUILT); k.disc(x + 1, y - h + 2, g - 5, '#1f5a44'); k.disc(x + 2, y - h + 4, g - 9, '#3f9a78');
  k.rect(x - g + 1, y - h - 1, 2, 2, '#ff5a4a'); k.rect(x + g - 2, y - h - 1, 2, 2, '#ff5a4a');
  k.mark('steam', x, y - h);
}
/** Trafo mit Isolatoren, mehrere davon ergeben ein Umspannwerk. */
function coil(k: Kit, x: number, y: number): void {
  k.shade(x + 2, y + 2, 9, 9, 0.6);
  k.rect(x, y, 9, 8, '#4a7480', BUILT); k.rect(x, y, 9, 2, '#7ab0c0'); for (let i = 0; i < 4; i++) k.rect(x + i * 2 + 1, y + 3, 1, 5, '#2c4a54');
  for (const i of [1, 4, 7]) { k.rect(x + i, y - 3, 1, 3, '#e0ffff', BUILT); }
}
function mast(k: Kit, x: number, y: number): void {
  k.shade(x + 2, y + 1, 7, 2, 0.6); k.rect(x - 4, y, 9, 1, '#c8e0d8', BUILT); k.rect(x - 3, y - 5, 7, 1, '#c8e0d8', BUILT); k.rect(x, y - 8, 1, 9, '#eafff4', BUILT);
}
function yard(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#2a4a44', OPEN);
  for (let i = 0; i < b.w * b.h * 0.06; i++) k.rect(b.x + k.r() * b.w, b.y + k.r() * b.h, 1, 1, '#3f6a60');
  for (let y = b.y + 12; y < b.y + b.h - 6; y += 22) {
    for (const o of [-7, -5]) k.rect(b.x + 2, y + o, b.w - 4, 1, '#d8e08a');
    for (let x = b.x + 6; x < b.x + b.w - 6; x += 30) mast(k, x, y);
    for (let x = b.x + 13; x < b.x + b.w - 12; x += 30) { coil(k, x, y); if (x + 21 < b.x + b.w) k.rect(x + 11, y + 5, 3, 1, '#ffe14a'); }
  }
}
function tanks(k: Kit, b: Box): void {
  const r = Math.max(5, Math.min(13, Math.floor(b.h / 2) - 5));
  k.rect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#2c5a48', OPEN);
  for (let x = b.x + r + 4; x + r + 3 < b.x + b.w; x += r * 2 + 8) { k.drum(x, b.y + b.h / 2 + 3, r, 8, k.pick(['#c8dcd0', '#8ab8c0', '#b8c88a'])); k.rect(x - 1, b.y + b.h / 2 - 5 - r + 3, 2, r * 2 - 6, '#5a8a78'); }
}
function works(k: Kit, b: Box, i: number): void {
  if (b.w < 26 || b.h < 26) { k.lawn(b); k.grove(b, 2); return; }
  if (i % 4 === 1) { tanks(k, { ...b, h: Math.min(b.h, 36) }); if (b.h > 60) { k.lawn({ ...b, y: b.y + 36, h: b.h - 36 }); k.grove({ ...b, y: b.y + 36, h: b.h - 36 }, 5); } return; }
  if (i % 4 === 3) { yard(k, b); return; }
  k.square(b, '#275c3e', 6);
  const n = Math.max(1, Math.round(b.w / 56));
  for (let q = 0; q < n; q++) { const [w, d] = [Math.min(b.w / n - 8, 48), Math.min(26, b.h - 20)]; k.flat(b.x + 4 + (q * b.w) / n, b.y + b.h - d - 5, w, d, Math.min(12, b.h - d - 6), k.pick(ROOF)); }
  k.avenue(b.x + 3, b.y + 4, b.x + b.w - 3, b.y + 4, 9, 2);
}

function build(k: Kit): void {
  const { w, h } = k;
  const turn = w < h;
  const [cx, cy] = [Math.round(w / 2), Math.round(h / 2) + 3];
  const S = Math.min(w, h);
  // Alles kreist um den Kern: Schutzbau, innerer Ring, Graben mit Ringleitung, äußerer Ring.
  const R = Math.round(Math.min(S * 0.285, 104));
  const [moat, wide] = [R - 10, Math.max(8, Math.round(R * 0.22))];
  const inner = moat - wide - 7;
  const P = moat - (wide >> 1) + 1;
  k.disc(cx, cy, moat + 2, k.plan.water.shore, WATER);
  k.disc(cx, cy, moat, k.plan.water.color, WATER);
  k.disc(cx, cy, moat - wide, k.plan.water.shore, OPEN);
  k.disc(cx, cy, moat - wide - 2, '#2e6b48', OPEN);
  // Der Kühlkanal führt aus dem Graben schnurgerade hinaus.
  const canal = turn ? { x: -4, y: cy + R * 0.42, w: cx - moat * 0.8, h: 14 } : { x: cx + R * 0.42, y: cy + moat * 0.8, w: 14, h: h - cy };
  k.basin(canal.x, canal.y, canal.w, canal.h);
  k.ring(cx, cy, R, 10); k.ring(cx, cy, inner, 6);
  const I = inner + 2;
  const [vx, vy] = turn ? [0, R + 16] : [R + 16, 0];
  k.street(false, cy, -4, cx - I, 10, false); k.street(false, cy, cx + I, w + 4, 10, false);
  k.street(true, cx, -4, cy - I, 10, false); k.street(true, cx, cy + I, h + 4, 10, false);
  // Das Werksgelände daneben: rechteckig, mit wenigen Zufahrten.
  for (const s of [-1, 1]) k.street(!turn, turn ? cy + s * vy : cx + s * vx, -4, S + 4, 8, false);
  const long = Math.max(w, h);
  const mid = turn ? cy : cx;
  const cross = turn ? cx : cy;
  const box = (u: number, v: number, lu: number, lv: number): Box => (turn ? { x: v, y: u, w: lv, h: lu } : { x: u, y: v, w: lu, h: lv });
  const side = mid - R - 21;
  const right = mid + R + 21;
  const blocks: Box[] = [];
  const lots = (b: Box) => blocks.push(...k.split(b, { min: 64, max: 118, size: (d) => (d ? 4 : 6), skew: 0.1 }));
  lots(box(0, 0, side, cross - 6)); lots(box(0, cross + 6, side, S - cross - 6));
  const cool = box(right, 0, long - right, cross - 6);
  const low = box(right, cross + 6, long - right, S - cross - 6);
  if (low.w > 150 && low.h > 120) { const m = Math.round((low.y + low.h * 0.5) / 2) * 2; k.street(false, m, low.x, low.x + low.w + 4, 6); blocks.push({ ...low, h: m - 3 - low.y }); lots({ ...low, y: m + 3, h: low.y + low.h - m - 3 }); } else lots(low);
  k.pave();
  // Zwischen Ring und Zaun: Rasen, Bäume, ein paar Lampen.
  const garden = box(side + 4, 0, right - side - 8, S);
  k.lawn(garden);

  const todo: (() => void)[] = [];
  const seat = (i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void, fill = true) => {
    const b = k.seat(blocks, fx, fy, bw, bd);
    if (fill) k.square(b, k.pick(['#275c3e', '#2a5c4a', '#2f6044']), 6);
    todo.push(() => {
      const left = i % 2 === 1;
      const room = b.w - bw - 10;
      const x = room > 20 ? (left ? b.x + b.w - bw / 2 - 4 : b.x + bw / 2 + 4) : b.x + b.w / 2;
      const y = Math.min(b.y + b.h - bd / 2 - 5, h - bd / 2 - 9);
      if (room > 26) works(k, { x: left ? b.x + 1 : b.x + bw + 9, y: b.y + 1, w: room, h: b.h - 2 }, i);
      if (y - bd / 2 - b.y > 24) k.avenue(x - bw / 2 + 3, b.y + 8, x + bw / 2 - 3, b.y + 8, 8, 3);
      k.house(i, x, y, bw, bd, paint);
    });
  };
  /** Häuser, die ihren festen Platz am Ring haben. */
  const fixed = (i: number, u: number, v: number, bw: number, bd: number, paint: (x: number, y: number) => void, base: boolean | 'round' = true) => todo.push(() => (turn ? k.house(i, v, u, bw, bd, paint, base) : k.house(i, u, v, bw, bd, paint, base)));

  seat(6, 0.84, 0.62, 92, 48, (x, y) => { k.flat(x - 42, y - 2, 84, 24, 16, '#8a8a4a', { plain: true }); for (let i = 0; i < 4; i++) { k.drum(x - 30 + i * 20, y + 0, 6, 17, '#d8dca0'); k.rect(x - 33 + i * 20, y - 18, 7, 1, '#fffff0'); } k.rect(x - 42, y - 5, 84, 2, '#ffd23c', BUILT); }); // Turbinenhalle
  seat(7, 0.75, 0.93, 58, 46, (x, y) => { yard(k, { x: x - 26, y: y - 20, w: 52, h: 24 }); k.flat(x - 25, y + 9, 50, 11, 8, '#a06a3c', { plain: true }); k.stamp(x, y + 5, BOLT); }); // Trafostation
  seat(4, 0.1, 0.12, 52, 46, (x, y) => { k.flat(x - 22, y + 1, 26, 19, 14, '#3f7f92', { plain: true }); k.flat(x + 3, y + 7, 19, 13, 8, '#4a94a0', { plain: true }); k.stamp(x - 9, y - 5, FLASK); for (const s of [7, 13]) k.disc(x + s, y + 5, 2, '#4ad0c0'); }); // Labor
  seat(9, 0.27, 0.12, 60, 52, (x, y) => { k.flat(x - 26, y + 5, 52, 18, 12, '#5a8a48', { plain: true }); k.drum(x - 11, y + 5, 12, 18, '#a8d06a', { panes: true, dome: true }); k.stamp(x + 14, y + 1, ATOM); }); // Forschungsbau
  seat(1, 0.1, 0.38, 50, 40, (x, y) => { k.gable(x - 21, y - 2, 42, 18, 8, '#a08a3c'); k.stamp(x, y - 6, HELMET); k.rect(x - 20, y + 15, 41, 1, '#ffd23c'); }); // Umkleide
  seat(8, 0.27, 0.38, 54, 42, (x, y) => { k.saw(x - 23, y - 2, 46, 19, 9, '#94703f', 11); k.stamp(x - 11, y + 13, WRENCH); }); // Werkstatt
  seat(10, 0.27, 0.64, 56, 56, (x, y) => { k.flat(x - 24, y + 8, 48, 17, 10, '#4a6e70', { plain: true }); k.flat(x - 13, y - 3, 26, 14, 20, '#5a7f92', { plain: true }); k.rect(x - 15, y - 13, 31, 6, '#0c2a24', BUILT); k.panes(x - 13, y - 12, 27, 5, 3); k.rect(x, y - 34, 1, 10, '#eafff4', BUILT); k.disc(x + 7, y - 19, 3, '#eafff4'); k.mark('top', x, y - 27); }); // Kontrollraum
  seat(0, 0.1, 0.92, 48, 36, (x, y) => { k.hip(x - 19, y - 2, 18, 16, 8, '#6a9a78'); k.panes(x - 17, y + 9, 15, 4, 4); k.rect(x + 1, y + 2, 2, 12, '#eafff4', BUILT); k.stamp(x + 11, y + 4, GATE); k.rect(x + 2, y + 14, 18, 1, '#ffffff'); }); // Pförtnerloge
  const band = cross - R - 8;
  fixed(2, mid - R * 0.52, Math.max(20, band * 0.46), 46, Math.min(44, S * 0.13 + 6), (x, y) => { k.drum(x, y + 5, 14, 10, '#4ab088', { panes: true, dome: false }); k.disc(x, y - 5, 11, '#1a3a30'); k.stamp(x, y - 5, WAVE); k.panes(x - 18, y + 15, 37, 3, 5); }); // Messwarte
  fixed(5, mid + R * 0.79, S - 30, 44, 38, (x, y) => { k.flat(x - 18, y + 1, 36, 14, 10, '#3c8a98', { plain: true }); k.stamp(x - 9, y - 3, DROP); for (const s of [3, 11]) k.drum(x + s, y - 2, 3, 6, '#d0f0f4'); for (const s of [-12, 0, 12]) pipe(k, x + s, y + 14, x + s, y + 19, 3, PIPE[1]); }); // Pumpenhaus
  fixed(11, mid - R * 0.52, S - 34, 68, 52, (x, y) => { k.flat(x - 31, y + 6, 62, 16, 11, '#6a8a78', { plain: true }); k.drum(x, y + 9, 16, 17, '#e4f4e8', { dome: true, panes: true }); for (const s of [-23, 23]) { k.disc(x + s, y + 2, 5, '#3a5a4c'); k.stamp(x + s, y + 2, SIGN); } }); // Reaktorblock

  // Drei Kühltürme: das Erkennungszeichen des Viertels.
  k.square(cool, '#2a5c46', 6);
  const [tr, th] = [Math.max(13, Math.min(33, cool.w * 0.17, cool.h * 0.2)), Math.max(12, Math.min(46, cool.h * 0.27))];
  if (cool.w > 130) { cooler(k, cool.x + cool.w * 0.24, cool.y + cool.h - tr - 12, tr, th); cooler(k, cool.x + cool.w * 0.52, cool.y + cool.h * 0.52, tr * 0.86, th * 0.86); }
  todo.push(() => {
    const [bw, bd] = [Math.round(tr * 2 + 12), Math.round(tr * 2 + th + 6)];
    k.house(3, cool.x + cool.w - bw / 2 - 6, cool.y + cool.h - bd / 2 - 5, bw, bd, (x, y) => { cooler(k, x, y + (bd >> 1) - Math.round(tr) - 5, tr, th); k.panes(x - tr * 0.6, y + (bd >> 1) - 5, tr * 1.2, 4, 4); });
  });
  blocks.forEach((b, i) => works(k, b, i));

  // Ringleitung mitten im Graben, vier dicke Rohre tragen den Dampf hinaus.
  k.hoop(cx + 1, cy + 3, P + 3, 6, tint(k.plan.water.color, 0.6));
  k.hoop(cx, cy, P + 3, 6, '#3f8a64', BUILT); k.hoop(cx, cy, P + 2, 4, '#7ac49a', BUILT); k.hoop(cx, cy, P + 1, 1, '#dcffe4', BUILT);
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; k.rect(cx + Math.cos(a) * P - 2, cy + Math.sin(a) * P - 2, 5, 5, i % 3 ? '#4a9a74' : '#eaffe8', BUILT); }
  k.mark('ring', cx, cy); k.mark('ring', P, P);
  const o = Math.round(P * 0.72);
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (const [i, off] of [0, 8].entries()) {
    const e = o - off * (i ? 1 : 0);
    const c = t < 0 && s > 0 ? PIPE[1] : t > 0 && s > 0 ? PIPE[2] : PIPE[0];
    if (turn) pipe(k, cx + t * e, cy + s * (P * 0.78 - 2), cx + t * e, cy + s * (R + 23), 5, c);
    else pipe(k, cx + s * (P * 0.78 - 2), cy + t * e, cx + s * (R + 23), cy + t * e, 5, c);
  }
  k.grove(garden, Math.round((garden.w * garden.h) / 620));
  for (const f of todo) f();
  // Der Schutzbau um den Kern: Betonring mit Ankern, darin steht das Becken.
  const c = Math.min(44, inner - 5);
  k.hoop(cx, cy, c, 4, '#5aa87a', BUILT); k.hoop(cx, cy, c, 1, '#c0ffcf', BUILT); k.disc(cx, cy, c - 4, '#173f2c', BUILT);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.rect(cx + Math.cos(a) * (c - 2) - 1, cy + Math.sin(a) * (c - 2) - 1, 3, 3, '#eaffe8'); }
}

export const map: CityPlan = {
  seed: 83,
  ground: '#275c3e',
  main: '#1f9a4a', road: '#1f8a46', alley: '#1c6f3c', kerb: '#123524', rail: '#c0ffcf', lane: '#d8ffd0', node: '#eaffe8',
  plaza: '#2e6b48', pin: '#c0ffcf', wall: '#173c2a', park: '#2a5a34', tree: '#4a9a50',
  windows: ['#c8ffd8', '#f4ffa0', '#7dffb0'],
  shadow: 12,
  water: { color: '#0f6a58', shore: '#6ab89a', glint: '#6affd0', reach: 8 },
  build,
};

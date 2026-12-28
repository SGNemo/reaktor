import { art, type Box, BUILT, GROUND, type Kit, OPEN, tint } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';

const BRICK = ['#8a5244', '#7a4842', '#94604a', '#6f4a4e'] as const;
const SLATE = ['#3f6f78', '#4a7a78', '#386472', '#55807a'] as const;
const CARGO = ['#c4644a', '#3f9c94', '#c8a04a', '#6a72b8', '#8f9a9c', '#a8504a'] as const;
const FISH = art({ f: '#ff9a6c', w: '#ffffff', k: '#12303a' }, '....fff....', 'f..fffffff.', 'ffffffffkff', 'f..fffffff.', '....fff....');
const MUG = art({ y: '#ffc84a', w: '#ffffff' }, 'wwwww..', 'wwwwwww', 'yyyyy.w', 'yyyyy.w', 'yyyyyww', 'yyyyy..');
const ANCHOR = art({ w: '#e8fff6' }, '...w...', '..w.w..', '...w...', '.wwwww.', '...w...', 'w..w..w', '.wwwww.');
const FLAKE = art({ w: '#dffcff' }, 'w..w..w', '.w.w.w.', '..www..', 'wwwwwww', '..www..', '.w.w.w.', 'w..w..w');

/** Container in ordentlichen Reihen, mal eins, mal drei hoch. */
function stacks(k: Kit, b: Box): void {
  for (let y = b.y; y + 7 <= b.y + b.h; y += 9) for (let x = b.x; x + 13 <= b.x + b.w; x += 14) {
    if (k.r() < 0.12) continue;
    const up = k.int(1, 3);
    const c = k.pick(CARGO);
    k.shade(x + 13, y - up, 2, 6 + up, 0.6);
    k.rect(x, y + 6 - up, 13, up, tint(c, 0.55), BUILT);
    k.rect(x, y - up, 13, 6, c, BUILT);
    k.rect(x, y - up, 13, 1, tint(c, 1.3));
    for (let i = 2; i < 12; i += 3) k.rect(x + i, y - up + 1, 1, 4, tint(c, 0.85));
  }
}
/** Schiff von oben. flat = liegt waagerecht, Bug rechts. */
function ship(k: Kit, x: number, y: number, len: number, wide: number, flat: boolean, hull: string, cargo: boolean): void {
  const put = (a: number, b: number, l: number, w: number, c: string) => (flat ? k.rect(x + a, y + b, l, w, c, BUILT) : k.rect(x + b, y + len - a - l, w, l, c, BUILT));
  const nose = wide * 0.9;
  for (let a = 0; a < len; a++) {
    const q = a > len - nose ? Math.round((wide / 2) * ((a - len + nose) / nose) ** 2) : a < 2 ? 1 : 0;
    if (wide - 2 * q <= 0) continue;
    put(a, q, 1, wide - 2 * q, hull);
    if (wide - 2 * q > 4) put(a, q + 1, 1, wide - 2 * q - 2, '#5c7a80');
  }
  const deck = tint(hull, 1.25);
  if (cargo) for (let a = 20; a < len - nose - 6; a += 9) for (let b = 2; b + 3 < wide - 1; b += 4) if (k.r() < 0.88) { const c = k.pick(CARGO); put(a, b, 8, 3, c); put(a, b, 8, 1, tint(c, 1.25)); }
  else for (let a = 20; a < len - nose - 8; a += 15) { put(a, 3, 11, wide - 6, '#46626a'); put(a + 1, 4, 9, 1, '#87a8aa'); }
  put(5, 2, 9, wide - 4, '#b8ccc8'); put(6, 3, 7, wide - 6, '#d8e8e0'); put(12, 3, 1, wide - 6, '#27404e'); put(3, wide / 2 - 1, 2, 3, deck);
}
/** Portalkran, dessen Ausleger übers Wasser ragt. down = nach unten. */
function crane(k: Kit, x: number, y: number, reach: number, down: boolean): void {
  const s = down ? 1 : -1;
  const [c, l] = ['#c89a3c', '#ffd45a'];
  k.shade(x + 6, down ? y : y - reach, 3, reach, 0.6);
  k.rect(x - 5, y - 6, 3, 12, c, BUILT); k.rect(x + 4, y - 6, 3, 12, c, BUILT);
  k.rect(x - 1, down ? y - 10 : y - reach, 4, reach + 10, c, BUILT);
  for (let i = 0; i < reach + 8; i += 4) k.rect(x, (down ? y - 9 : y - reach + 1) + i, 2, 2, l);
  k.rect(x - 2, y - 4, 6, 7, l, BUILT); k.rect(x - 1, y - 3, 3, 3, '#27404e');
  k.rect(x - 2, y + s * (reach - 9) - 2, 6, 4, '#c4644a', BUILT);
}
function yacht(k: Kit, x: number, y: number): void { const c = k.pick(['#dfeeea', '#c8dcd8', '#d8b890']); k.rect(x, y + 1, 9, 3, c, BUILT); k.rect(x + 9, y + 2, 2, 1, c, BUILT); k.rect(x + 2, y + 2, 4, 1, '#3f6f78'); }

/** Speicher: lange Backsteinhäuser, Giebel an Giebel. */
function stores(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#23484c');
  const rows = Math.max(1, Math.round((b.h - 4) / 26));
  const d = Math.min(17, Math.floor((b.h - 6) / rows) - 9);
  for (let j = 0; j < rows; j++) {
    const y = b.y + 10 + (j * (b.h - 6)) / rows;
    const roof = k.pick(k.r() < 0.6 ? BRICK : SLATE);
    for (let x = b.x + 2; x < b.x + b.w - 12; ) { const w = Math.min(b.x + b.w - 2 - x, k.int(20, 34)); if (w < 12) break; k.gable(x, y, w - 1, d, 8, tint(roof, 0.9 + k.r() * 0.2), true); k.rect(x + w / 2 - 1, y - 9, 3, 4, tint(roof, 1.4)); x += w; }
  }
}
function town(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#23484c');
  for (let y = b.y + 7; y + 10 < b.y + b.h; y += 20) for (let x = b.x + 2; x < b.x + b.w - 9; ) {
    let w = k.int(10, 18);
    if (b.x + b.w - 2 - x - w < 9) w = b.x + b.w - 2 - x;
    if (k.r() < 0.1) k.tree(x + w / 2, y + 5, 3); else k.gable(x, y, w - 1, Math.min(11, b.y + b.h - y - 1), k.int(5, 7), k.pick(k.r() < 0.35 ? BRICK : SLATE), k.r() < 0.6);
    x += w;
  }
}
// Orte, die es nur einmal gibt. Jeder hat im Hafen eine Aufgabe.
type Place = (k: Kit, b: Box, x: number, y: number) => void;
/** Tanklager: Tanks in ihrer Wanne, Rohre dazwischen, eine Fackel. */
const tanks: Place = (k, b) => {
  k.square(b, '#2c5558', 6);
  const [nx, ny] = [Math.max(1, Math.floor((b.w - 6) / 24)), Math.max(1, Math.floor((b.h - 8) / 24))];
  for (let j = 0; j < ny; j++) k.rect(b.x + 6, b.y + 24 + j * 24, nx * 24 - 6, 2, '#c8a04a');
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const [x, y] = [b.x + 15 + i * 24, b.y + 15 + j * 24]; k.hoop(x, y, 11, 1, '#4a8080'); k.drum(x, y, 8, 6, (i + j) % 3 ? '#8fb0a8' : '#c8d8d0'); k.rect(x - 1, y - 6, 2, 1, '#e8fff6'); k.rect(x + 5, y - 4, 1, 10, '#4a6a70'); }
};
/** Autoverladung: hunderte neue Autos in Reih und Glied. */
const autos: Place = (k, b) => {
  k.rect(b.x, b.y, b.w, b.h, '#34525a', OPEN);
  for (let y = b.y + 4, j = 0; y + 7 < b.y + b.h; y += j % 2 ? 12 : 8, j++) { const c = k.pick(['#d8e0e0', '#c4544a', '#4a8ac0', '#d8b04a', '#5aa88a']); for (let x = b.x + 4; x < b.x + b.w - 5; x += 5) if (k.r() < 0.92) { k.rect(x, y, 3, 6, k.r() < 0.7 ? c : '#8f9a9c'); k.rect(x, y + 2, 3, 1, '#14262e'); } }
};
/** Holzplatz: Stämme in Stapeln, daneben das Sägewerk. */
const timber: Place = (k, b) => {
  k.square(b, '#4a4c3e', 6);
  k.saw(b.x + 4, b.y + 12, Math.min(b.w - 8, 34), 12, 8, '#7a6a4a', 8);
  for (let y = b.y + 31; y + 9 < b.y + b.h; y += 13) for (let x = b.x + 5; x + 15 < b.x + b.w; x += 20) { k.shade(x + 2, y + 3, 16, 8); for (let i = 0; i < 4; i++) { k.rect(x, y + i * 2, 16, 2, i % 2 ? '#a87a4a' : '#8c623a'); k.rect(x + 15, y + i * 2, 1, 1, '#f0d0a0'); } }
};
/** Getreidespeicher: hohe Silos, Förderturm, Band zum Kai. */
const silo: Place = (k, b, x) => {
  k.square(b, '#2c5558', 6);
  const n = Math.max(2, Math.min(5, Math.floor((b.w - 14) / 12)));
  const l = x - n * 6;
  for (const row of [0, 1]) for (let i = 0; i < n; i++) k.drum(l + 6 + i * 12, b.y + 27 + row * 11, 6, 20, '#c8b88c', { wall: '#8f8468' });
  k.flat(l + n * 12 + 1, b.y + 20, 9, 18, 28, '#a89a70', { wall: '#6f6650', plain: true }); k.rect(l, b.y + 14, n * 12 + 2, 3, '#e0d0a0');
};
/** Schüttgut: Kohle, Sand und Salz, dazwischen das Förderband. */
const heaps: Place = (k, b, x, y) => {
  k.rect(b.x, b.y, b.w, b.h, '#2a4850', OPEN);
  const n = Math.max(1, Math.floor(b.w / 30));
  for (let i = 0; i < n; i++) { const [cx, c] = [b.x + (b.w * (i + 0.5)) / n, ['#3a3a48', '#d8b070', '#e0ecec'][i % 3]!]; for (let r = 11; r > 0; r--) k.disc(Math.round(cx), Math.round(y + 2 - (11 - r) * 0.8), r, tint(c, 0.65 + (11 - r) * 0.05), -1, 0.7); }
  k.line(b.x + 3, b.y + b.h - 4, x + b.w * 0.25, b.y + 6, 2, '#d8a83c'); for (let i = 0; i < 5; i++) k.rect(b.x + 6 + i * (b.w * 0.14), b.y + b.h - 7 - i * ((b.h - 10) / 5), 1, 4, '#8a6a2c');
};
/** Speditionshof: Laster an der Rampe. */
const trucks: Place = (k, b) => {
  k.square(b, '#30545a', 6);
  k.flat(b.x + 4, b.y + 12, b.w - 8, 10, 8, '#4f8f94', { plain: true, blind: true });
  for (let x = b.x + 7; x + 6 < b.x + b.w; x += 9) { k.rect(x, b.y + 16, 6, 5, '#1a343c'); if (k.r() < 0.75) { const c = k.pick(CARGO); k.rect(x, b.y + 22, 5, 13, c); k.rect(x, b.y + 22, 5, 1, tint(c, 1.3)); k.rect(x, b.y + 36, 5, 4, '#dfe8e0'); k.rect(x + 1, b.y + 37, 3, 1, '#27404e'); } }
};
const depot: Place = (k, b) => { k.square(b, '#2c5558', 6); stacks(k, { x: b.x + 4, y: b.y + 7, w: b.w - 8, h: b.h - 11 }); };
/** Schrottplatz: Autowracks, Magnetkran. */
const scrap: Place = (k, b, x, y) => {
  k.rect(b.x, b.y, b.w, b.h, '#3f4a48', OPEN);
  for (let i = 0; i < (b.w * b.h) / 34; i++) { const [q, a] = [Math.sqrt(k.r()), k.r() * 6.28]; k.rect(x - 1 + Math.cos(a) * q * b.w * 0.4, y + 3 + Math.sin(a) * q * b.h * 0.33, k.int(2, 5), k.int(2, 3), k.pick(['#8a5a44', '#a8704c', '#6f7a7c', '#8f9a9c', '#a8504a', '#4a6a80'])); }
  crane(k, Math.round(x - b.w * 0.2), b.y + 12, Math.min(26, b.h - 16), true);
};
/** Konzerthaus: Glas auf altem Speicher, das Dach schlägt Wellen. */
const hall: Place = (k, b, x, y) => {
  k.square(b, '#3a6c6a'); const [w, l] = [Math.min(46, b.w - 6), x - Math.min(46, b.w - 6) / 2];
  k.flat(l, y - 1, w, 17, 9, '#7a4842', { plain: true, wall: '#6f4038' }); k.flat(l, y - 10, w, 14, 13, '#8fc8d8', { plain: true, wall: '#2f6a88' });
  for (let i = 0; i < w; i++) { const q = Math.round(Math.abs(Math.sin((i / w) * Math.PI * 3)) * 6); k.rect(l + i, y - 24 - q, 1, q + 3, '#c8f0f4', BUILT); k.rect(l + i, y - 24 - q, 1, 1, '#ffffff'); }
  k.lamp(x - w / 2 + 4, y + 20); k.lamp(x + w / 2 - 4, y + 20);
};
/** Kirche der Seeleute mit Friedhofsgrün. */
const church: Place = (k, b, x, y) => {
  k.lawn(b); k.gable(x - 8, y - 3, 24, 13, 11, '#4a7a78', true, { wall: '#3a5a60' }); k.flat(x - 15, y - 3, 9, 12, 20, '#8fa8a0', { wall: '#4a6a6c', plain: true }); k.hip(x - 15, y - 23, 9, 9, 0, '#3f8f8a', { blind: true }); k.rect(x - 11, y - 31, 1, 8, '#ffd45a');
  k.avenue(b.x + 2, b.y + b.h - 4, b.x + b.w - 2, b.y + b.h - 4, 9, 3);
};
/** Kleiner Marktplatz mit Fischständen und Laternen. */
const plaza: Place = (k, b, x, y) => {
  k.square(b, '#3a6c6a'); k.rect(x - 1, y - 9, 2, 11, '#8fa8a0'); k.stamp(x, y - 11, ANCHOR); k.disc(x, y + 3, 4, '#4a7a78');
  for (let i = b.x + 4; i + 8 < b.x + b.w; i += 11) for (let j = 0; j < 8; j++) k.rect(i + j, b.y + b.h - 9, 1, 5, j % 2 ? '#4ad0c0' : '#f0fff8');
  k.lamp(x - 11, y); k.lamp(x + 11, y);
};
/** Park mit Teich und Rundweg. */
const park: Place = (k, b, x, y) => {
  k.lawn(b); const [a, d] = [b.w / 2 - 7, b.h / 2 - 7]; for (let t = 0; t < 6.28; t += 0.04) k.rect(x + Math.cos(t) * a, y + Math.sin(t) * d, 2, 2, '#8aa078');
  k.disc(x, y, Math.round(Math.min(a, d) * 0.5), '#2a7a90', -1, 0.7); for (let t = 0.2; t < 6.28; t += 0.7) { const [i, j] = [x + Math.cos(t) * a * 0.72, y + Math.sin(t) * d * 0.72]; k.tree(i, j, 3); }
};
/** Umspannwerk: Der Kran braucht Strom, die Stadt auch. */
const power: Place = (k, b, x, y) => {
  k.rect(b.x, b.y, b.w, b.h, '#34525a', OPEN);
  for (const s of [-1, 0, 1]) { const q = x + s * Math.min(14, b.w * 0.3); k.rect(q - 4, y - 2, 8, 9, '#7f9c9c', BUILT); k.rect(q - 4, y - 2, 8, 1, '#c8e0dc'); for (const d of [-3, 0, 3]) { k.rect(q + d, y - 7, 1, 5, '#a8c0b8'); k.rect(q + d, y - 8, 1, 1, '#ffd45a'); } }
  k.rect(b.x + 3, y - 12, b.w - 6, 1, '#8fd8c4'); k.rect(b.x + 3, y + 12, b.w - 6, 1, '#4a8080');
};
/** Kapitänsviertel: Häuschen mit Garten, dazwischen Bäume. */
function village(k: Kit, b: Box): void {
  k.lawn(b);
  const n = Math.max(1, Math.floor(b.w / 21));
  const rows = Math.max(1, Math.floor(b.h / 21));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const [x, y] = [b.x + ((i + 0.5) * b.w) / n, b.y + 11 + (j * (b.h - 4)) / rows];
    k.gable(x - 8, y, 12, 9, 6, k.pick(k.r() < 0.5 ? BRICK : SLATE), i % 2 > 0); k.tree(x + 8, y + 6, 3); k.rect(x - 3, y + 9, 2, 4, '#8aa078');
  }
}
/** Kreuzfahrtschiff: Sonnendeck mit Pool, Schornstein, Reihen von Kabinen. */
function liner(k: Kit, x: number, y: number, len: number): void {
  ship(k, x, y, len, 24, true, '#e8f0f0', false);
  k.rect(x + 8, y + 4, len - 38, 16, '#c8dcdc'); k.rect(x + 8, y + 4, len - 38, 1, '#ffffff');
  k.panes(x + 10, y + 16, len - 44, 4, 4); k.panes(x + 10, y + 5, len - 44, 3, 4);
  k.rect(x + len * 0.3, y + 9, 16, 6, '#2f9fc8'); k.rect(x + len * 0.3 + 2, y + 10, 5, 1, '#d8f8ff');
  k.rect(x + 14, y + 7, 9, 9, '#d8504a', BUILT); k.rect(x + 14, y + 7, 9, 2, '#ffffff'); k.mark('funnel', x + 18, y + 6);
  k.disc(Math.round(x + len * 0.62), y + 12, 5, '#3f6a7c'); k.hoop(Math.round(x + len * 0.62), y + 12, 5, 1, '#ffd45a');
}

function build(k: Kit): void {
  const { w, h } = k;
  const even = (v: number) => Math.round(v / 2) * 2;
  const C = even(w * 0.57); // Kaikante
  const F = even(w * 0.37); // Fleet
  const pierA = { y: even(h * 0.17), d: Math.max(50, even(h * 0.155)), to: w * 0.815 };
  const pierB = { y: even(h * 0.5), d: Math.max(46, even(h * 0.145)), to: w * 0.785 };
  const S = tint(k.plan.water.shore, 0.9);

  // Wasser zuerst: das Hafenbecken rechts, dazu ein schmales Fleet zwischen den Speichern.
  k.basin(C, -6, w, h + 12);
  k.basin(F - 6, -6, 12, h * 0.875);
  k.basin(F - 6, h * 0.84, C - F + 8, 13);
  const wideMap = w > 500 && h > 330;
  // Das andere Ufer: Dünen, Tanklager, ein paar Fischerhäuser
  const far: Box = { x: even(w * 0.945), y: -4, w, h: h + 8 };
  k.curve([[far.x + 6, -12], [far.x - 4, h * 0.14], [far.x + 9, h * 0.34], [far.x - 2, h * 0.52], [far.x + 8, h * 0.74], [far.x - 3, h + 12]], (x, y) => { k.rect(x - 2, y, w, 2, '#b8a878', GROUND); k.rect(x + 3, y, w, 2, '#4a6a50', GROUND); });
  // Zwei Piers und eine Mole
  for (const p of [pierA, pierB]) k.pier(C - 3, p.y, p.to - C, p.d, '#2f5c60');
  const mx = even(w * 0.9);
  k.pier(mx - 5, h * 0.76, 10, h, '#3f6a6c');
  k.disc(mx, h * 0.76, 19, tint(S, 0.45), BUILT); k.disc(mx, h * 0.76 - 3, 19, S, OPEN); k.disc(mx, h * 0.76 - 3, 17, '#3f6a6c', OPEN);
  for (let i = 0; i < 40; i++) { const a = k.r() * 6.28; k.rect(mx + Math.cos(a) * 20, h * 0.76 - 1 + Math.sin(a) * 19, k.int(2, 4), k.int(2, 3), k.pick(['#4a6a6c', '#38585e', '#5c7a78']), BUILT); }

  // Kaistraße, Zufahrten, Speicherstraßen
  const [A, B] = [pierA.y + pierA.d - 9, pierB.y + pierB.d - 9].map(even) as [number, number];
  const V = even(w * 0.17);
  k.street(true, C - 12, 0, h * 0.84 - 4, 10);
  k.street(false, A, 0, pierA.to - 10, 8, false);
  k.street(false, B, 0, pierB.to - 10, 8, false);
  k.street(true, V, 0, h, 8);
  k.street(false, h * 0.93, 0, C - 6, 6);
  const o = { min: 34, max: 78, size: (d: number) => (d < 2 ? 6 : 4) };
  // Umschlagplätze brauchen mehr Raum als Wohnhäuser.
  const big = { min: wideMap ? 54 : 34, max: 112, size: (d: number) => (d < 2 ? 6 : 4) };
  const [L1, R1] = [F - 9, F + 9];
  // Platz für das Trockendock, gleich hinter der Kaistraße
  const slip: Box = { x: R1, y: even(h * 0.84 - 52), w: C - 17 - R1, h: 48 };
  const west: Box[] = [];
  const east: Box[] = [];
  for (const [y0, y1] of [[0, A - 4], [A + 4, B - 4], [B + 4, h * 0.93 - 3]] as const) {
    west.push(...k.split({ x: 0, y: y0, w: V - 4, h: y1 - y0 }, o), ...k.split({ x: V + 4, y: y0, w: L1 - V - 4, h: y1 - y0 }, big));
    east.push(...k.split({ x: R1, y: y0, w: C - 17 - R1, h: Math.min(y1, slip.y - 6) - y0 }, o));
  }
  k.street(false, slip.y - 3, R1, C - 12, 6);
  k.pave();

  const todo: (() => void)[] = [];
  const seat = (from: Box[], i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void) => {
    const b = k.seat(from, fx, fy, bw, bd);
    k.square(b, '#2c5558', 5);
    todo.push(() => k.house(i, b.x + b.w / 2, b.y + b.h / 2, bw, bd, paint));
  };
  seat(west, 0, 0.07, 0.1, 32, 28, (x, y) => { // Fischbude
    k.gable(x - 12, y, 24, 11, 8, '#c87a5a', true); k.stamp(x, y - 3, FISH); for (let i = 0; i < 24; i += 2) k.rect(x - 12 + i, y + 11, 2, 3, i % 4 ? '#4ad0c0' : '#f0fff8');
  });
  seat(west, 1, 0.27, 0.1, 38, 34, (x, y) => { // Bootshaus: offenes Tor, davor ein Boot auf der Rampe
    k.gable(x - 15, y - 4, 19, 15, 8, '#3f8f8a', false); k.rect(x - 10, y + 5, 9, 6, '#12262e'); k.rect(x + 6, y - 8, 11, 22, '#8a7050'); for (let j = 0; j < 22; j += 3) k.rect(x + 6, y - 8 + j, 11, 1, '#6a5440');
    k.rect(x + 9, y - 4, 5, 12, '#f0e8d0'); k.rect(x + 10, y - 6, 3, 2, '#f0e8d0'); k.rect(x + 10, y - 2, 3, 8, '#c4644a');
  });
  seat(west, 2, 0.08, 0.42, 36, 34, (x, y) => { // Netzlager: Netze zum Trocknen
    k.gable(x - 14, y - 4, 28, 10, 7, '#7a6a4a', true);
    for (const s of [-13, 1]) { k.rect(x + s, y + 7, 12, 8, '#1c3f46'); for (let i = 0; i < 12; i += 3) k.rect(x + s + i, y + 7, 1, 8, '#8fe0c0'); for (let j = 0; j < 8; j += 3) k.rect(x + s, y + 7 + j, 12, 1, '#8fe0c0'); k.disc(x + s + 3, y + 9, 1, '#ff8a5c'); k.disc(x + s + 9, y + 12, 1, '#ff8a5c'); }
  });
  seat(west, 3, 0.27, 0.42, 36, 32, (x, y) => { // Hafenkneipe
    k.gable(x - 14, y - 1, 28, 13, 11, '#9a5a4a', true); k.disc(x - 1, y - 6, 6, '#4a2a2a'); k.stamp(x, y - 6, MUG); k.chimney(x + 9, y - 10, 5); k.panes(x - 12, y + 10, 25, 3, 3);
  });
  seat(west, 4, 0.28, 0.76, 46, 38, (x, y) => { // Zollhaus: strenges Walmdach, Fahne
    k.hip(x - 19, y - 3, 38, 16, 11, '#7f9c8a'); k.flat(x - 6, y + 3, 12, 11, 13, '#a8c0a8', { plain: true }); k.stamp(x, y - 5, ANCHOR); k.rect(x + 15, y - 22, 1, 12, '#e8fff6'); k.rect(x + 16, y - 22, 6, 4, '#ff6a5a');
  });
  seat(west, 5, 0.08, 0.78, 62, 48, (x, y) => { // Werft: Halle und ein Rumpf im Bau
    k.saw(x - 28, y - 6, 34, 24, 9, '#5a8a8a', 8); k.rect(x + 9, y - 20, 18, 40, '#1f3f46');
    for (let j = 0; j < 36; j += 4) { const g = Math.min(7, 2 + j * 0.5); k.rect(x + 18 - g, y - 18 + j, g * 2, 2, '#c4644a'); } k.rect(x + 17, y - 18, 2, 36, '#e8a07a');
    k.rect(x + 7, y - 21, 2, 42, '#ffd45a'); k.rect(x + 27, y - 21, 2, 42, '#ffd45a'); k.rect(x + 7, y - 4, 22, 3, '#ffd45a');
  });
  seat(east, 8, 0.45, 0.42, 40, 44, (x, y) => { // Reederei: hohes Kontorhaus, spitz wie ein Bug
    k.flat(x - 16, y + 1, 32, 15, 17, '#8a5a4e', { plain: true }); for (let i = 0; i < 8; i++) k.rect(x + 16 + i, y - 16 + i, 1, 15 - i * 2 + 14, '#7a4c44', BUILT); k.flat(x - 10, y - 1, 18, 9, 23, '#a87060', { plain: true });
    k.stamp(x - 1, y - 20, ANCHOR); k.rect(x - 1, y - 33, 1, 9, '#e8fff6'); k.rect(x, y - 33, 5, 3, '#5fe3ff');
  });
  // Trockendock: ein Becken im Land, darin ein Schiff ohne Wasser
  k.square(slip, '#2c5558', 5);
  // Links die Stahlplatten, rechts Schiffsschrauben und Anker, fertig zum Einbau
  for (let x = slip.x + 6; x < slip.x + slip.w / 2 - 58; x += 18) for (const y of [slip.y + 8, slip.y + 27]) { k.shade(x + 2, y + 3, 14, 12); k.rect(x, y, 14, 12, '#7f9ca0'); for (let j = 2; j < 12; j += 3) k.rect(x, y + j, 14, 1, '#4f6c74'); }
  for (let x = slip.x + slip.w / 2 + 54, i = 0; x < slip.x + slip.w - 10; x += 20, i++) { const y = slip.y + 14 + (i % 2) * 14; if (i % 2) k.stamp(x, y, ANCHOR); else { for (let a = 0; a < 4; a++) k.disc(Math.round(x + Math.cos(a * 1.57 + 0.6) * 5), Math.round(y + Math.sin(a * 1.57 + 0.6) * 5), 3, '#d8a83c'); k.disc(x, y, 2, '#8a6a2c'); } }
  k.house(9, slip.x + slip.w / 2, slip.y + 25, 74, 38, (x, y) => {
    k.rect(x - 34, y - 14, 68, 28, '#1a3a42'); k.rect(x - 32, y - 12, 64, 24, '#25505a'); for (let i = 0; i < 64; i += 6) { k.rect(x - 32 + i, y - 12, 1, 3, '#5a8a8a'); k.rect(x - 32 + i, y + 9, 1, 3, '#5a8a8a'); }
    ship(k, x - 28, y - 7, 56, 14, true, '#c4544a', false); crane(k, x + 6, y - 14, 14, true); k.panes(x - 30, y + 15, 60, 3);
  });

  const at = (list: Box[], fx: number, fy: number, minW: number, minH: number, paint: Place) => { const b = k.take(list, fx, fy, minW, minH); if (b) paint(k, b, Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2)); };
  // Vorn am Fleet wird umgeschlagen, hinten wohnen die Leute.
  const [hub, homes] = [west.filter((b) => b.x > V), west.filter((b) => b.x < V)];
  at(hub, 0.2, 0.02, 50, 44, tanks); at(hub, 0.33, 0.3, 34, 40, trucks); at(hub, 0.2, 0.4, 40, 40, autos); at(hub, 0.33, 0.7, 50, 34, heaps); at(hub, 0.2, 0.7, 40, 44, timber); at(hub, 0.33, 0.9, 34, 38, scrap); at(hub, 0.2, 0.9, 40, 40, depot); at(hub, 0.25, 0.25, 34, 30, power);
  at(east, 0.52, 0.3, 40, 44, silo); at(east, 0.54, 0.02, 40, 38, hall); at(east, 0.42, 0.62, 34, 34, plaza);
  at(homes, 0.05, 0.3, 36, 38, church); at(homes, 0.12, 0.55, 40, 40, park); at(homes, 0.12, 0.2, 34, 34, plaza);
  homes.forEach((b, i) => { if (k.wet(b) > 0.05) k.lawn(b); else if (i % 3 === 1) village(k, b); else town(k, b); });
  for (const b of east) if (k.wet(b) > 0.05) k.lawn(b); else stores(k, b);
  hub.forEach((b, i) => { if (k.wet(b) > 0.05) k.lawn(b); else if (i % 3 === 1) at([b], 0, 0, 0, 0, depot); else if (i % 3 === 2) at([b], 0, 0, 0, 0, tanks); else stores(k, b); });
  // Uferweg hinter dem Fleet
  k.lawn({ x: F + 2, y: h * 0.84 + 16, w: C - F - 10, h: h * 0.09 - 21 }); k.avenue(F + 12, h * 0.885 + 4, C - 14, h * 0.885 + 4, 14, 4);
  // Hafenbahn: Gleise ganz unten, darauf warten die Güterzüge.
  const by = Math.round(h * 0.93) + 6;
  k.rect(0, by - 2, C - 6, h - by + 2, '#2b4a4c', OPEN);
  const lines: [number, number][][] = [];
  for (let y = by + 6; y < h + 3; y += 12) lines.push([[-6, y], [C - 14, y]]);
  k.tracks(lines, { bed: '#3a4e50', tie: '#54524c', rail: '#a8c4bc' });
  lines.forEach((q, j) => { for (let x = 14 + j * 37; x < C - 60; ) { const n = k.int(3, 7); for (let i = 0; i < n && x < C - 34; i++, x += 18) { const c = k.pick(CARGO); k.shade(x + 2, q[0]![1] + 3, 16, 3); k.rect(x, q[0]![1] - 3, 16, 7, tint(c, 0.9), BUILT); k.rect(x, q[0]![1] - 3, 16, 1, tint(c, 1.35)); k.rect(x + 7, q[0]![1] - 2, 1, 5, tint(c, 0.6)); } x += k.int(30, 90); } });

  // Containerpier mit Kranbahn, davor das große Schiff
  const top = pierA.y;
  stacks(k, { x: C + 8, y: top + 9, w: pierA.to - C - 92, h: pierA.d - 26 });
  k.rect(C, A + 7, pierA.to - C - 8, 1, '#8fb0a8');
  const long = Math.min(150, pierA.to - C - 30);
  ship(k, C + 12, top + pierA.d + 6, long, 21, true, '#b8584a', true);
  for (let i = 0; i < 3; i++) crane(k, C + 40 + i * (long * 0.27), top + pierA.d - 1, 26, true);
  if (top > 34) { ship(k, C + 26, top - 18, 84, 14, true, '#3f7f94', false); crane(k, C + 96, top + 5, 18, false); }
  // Fischereipier
  ship(k, C + 20, pierB.y - 19, 66, 13, true, '#5a7ab0', false);
  for (let x = C + 96; x < pierB.to - 20; x += 17) yacht(k, x, pierB.y - 8);
  if (wideMap) liner(k, C + 14, pierB.y + pierB.d + 6, Math.min(190, pierB.to - C - 24)); else ship(k, C + 14, pierB.y + pierB.d + 8, 96, 16, true, '#4a8a78', true);
  // Auf dem Pier: Kisten mit dem Fang, Netze zum Trocknen, ein Eisturm
  for (let x = C + 74; x < pierB.to - 80; x += 24) {
    for (let i = 0; i < 6; i++) k.rect(x + (i % 3) * 5, pierB.y + 8 + Math.floor(i / 3) * 4, 4, 3, i % 2 ? '#4ad0c0' : '#d8b04a');
    k.rect(x, pierB.y + pierB.d - 30, 16, 9, '#1c3f46'); for (let i = 0; i < 16; i += 3) k.rect(x + i, pierB.y + pierB.d - 30, 1, 9, '#8fe0c0'); for (let j = 0; j < 9; j += 3) k.rect(x, pierB.y + pierB.d - 30 + j, 16, 1, '#8fe0c0');
  }
  // Jachthafen: Stege mit kleinen Booten
  const my = h * 0.86;
  if (h - my > 24) for (let i = 0; i < 4; i++) {
    const x = C + 24 + i * 27;
    k.rect(C, my - 2, 4, 1, S);
    k.rect(x, my - 8, 2, h - my, '#a8906a', BUILT);
    for (let y = my - 6; y < h - 12; y += 6) { if (k.r() < 0.75) yacht(k, x + 3, y); if (k.r() < 0.6) { const c = '#dfeeea'; k.rect(x - 10, y + 1, 9, 3, c, BUILT); k.rect(x - 7, y + 2, 4, 1, '#3f6f78'); } }
  }
  k.rect(C, my - 9, 24 + 3 * 27 + 2, 2, '#a8906a', BUILT);
  // Tonnen markieren die Fahrrinne
  for (let y = 24; y < h; y += 58) for (const [x, c] of [[w * 0.825, '#ff6a5a'], [w * 0.878, '#7dff9a']] as const) { k.rect(x, y, 3, 3, c, BUILT); k.rect(x + 1, y - 2, 1, 2, '#ffffff', BUILT); }

  // Drüben: Windräder in den Dünen, Strandkörbe, ein Fischerdorf
  for (let i = 0; i < 3; i++) { const [x, y] = [far.x + 26 + (i % 2) * 12, h * (0.12 + i * 0.13)]; k.shade(x + 2, y + 1, 9, 2); k.rect(x, y - 26, 2, 28, '#dfeeea', BUILT); k.disc(x, y + 1, 2, '#8fb0a8'); k.mark('rotor', x + 1, y - 26); }
  for (let y = h * 0.44, i = 0; y < h * 0.58; y += 7, i++) { k.rect(far.x + 8 + (i % 2) * 6, y, 4, 4, ['#ff8a5c', '#f0fff8', '#4ad0c0'][i % 3]!); k.rect(far.x + 8 + (i % 2) * 6, y, 4, 1, '#ffffff'); }
  for (let y = h * 0.62; y < h - 20; y += 30) { k.gable(far.x + 15, y, 13, 10, 5, k.pick(BRICK)); }
  k.grove({ x: far.x + 14, y: h * 0.5, w: w - far.x - 14, h: h * 0.5 }, 9);
  for (const f of todo) f();
  k.house(6, C + 34, pierB.y + pierB.d * 0.42, 46, 32, (x, y) => { // Kühlhaus
    k.flat(x - 19, y - 1, 38, 13, 12, '#b8d4d8', { plain: true, wall: '#2c5a68' }); k.stamp(x - 10, y - 7, FLAKE); for (let i = 0; i < 3; i++) { k.disc(x + 3 + i * 7, y - 7, 3, '#6f98a0'); k.rect(x + 2 + i * 7, y - 7, 3, 1, '#dffcff'); }
  });
  k.house(7, Math.max(C + 90, pierB.to - 38), pierB.y + pierB.d * 0.4, 56, 32, (x, y) => { // Fischmarkt: lange Halle mit Glasdach
    k.gable(x - 24, y - 1, 48, 14, 9, '#4f8f94', true); k.rect(x - 22, y - 5, 44, 3, '#bff4ec'); for (let i = 0; i < 44; i += 5) k.rect(x - 22 + i, y - 5, 1, 3, '#3a6a72'); k.stamp(x, y + 1, FISH);
  });
  k.house(10, pierA.to - 42, top + pierA.d * 0.42, 60, 38, (x, y) => { // Containerkran: der größte im Hafen
    stacks(k, { x: x - 26, y: y + 6, w: 54, h: 10 });
    for (const s of [-20, 16]) { k.rect(x + s, y - 16, 4, 32, '#c89a3c', BUILT); for (let j = 0; j < 30; j += 5) k.rect(x + s + 1, y - 15 + j, 2, 2, '#ffe37a'); }
    k.rect(x - 28, y - 12, 62, 6, '#c89a3c', BUILT); for (let i = 0; i < 60; i += 5) k.rect(x - 27 + i, y - 11, 3, 1, '#ffe37a'); k.rect(x - 28, y - 7, 62, 1, '#7a5a24');
    k.rect(x - 4, y - 15, 13, 11, '#ffd45a', BUILT); k.panes(x - 3, y - 13, 12, 7, 3, 3); k.rect(x + 2, y - 4, 1, 6, '#fff3c4'); k.rect(x - 4, y + 1, 13, 6, '#c4544a', BUILT); k.panes(x - 26, y + 15, 52, 3, 5);
    k.mark('top', x + 30, y - 12);
  });
  k.house(11, mx, h * 0.76 - 3, 34, 32, (x, y) => { // Leuchtturm: rot-weiß geringelt
    k.disc(x, y, 14, '#5a7a74'); k.hip(x + 3, y + 3, 11, 8, 4, '#a85a4a');
    for (let j = 0; j < 30; j++) { const g = 7 - Math.floor(j / 9); k.rect(x - 4 - g / 2, y + 10 - j, g + 4, 1, Math.floor(j / 6) % 2 ? '#d84f4a' : '#f0f4ec', BUILT); k.rect(x - 1 + g / 2, y + 10 - j, 2, 1, Math.floor(j / 6) % 2 ? '#9a3640' : '#b8c8c4'); }
    k.rect(x - 7, y - 21, 11, 2, '#27404e'); k.rect(x - 5, y - 27, 7, 6, '#fff3c4'); k.rect(x - 5, y - 28, 7, 2, '#d84f4a'); k.rect(x - 2, y - 31, 1, 3, '#e8fff6');
    k.panes(x - 4, y - 25, 7, 4, 3); k.panes(x + 4, y + 7, 9, 3); for (let j = 0; j < 4; j++) k.panes(x - 3, y + 6 - j * 6, 3, 2);
    k.mark('beam', x - 2, y - 24);
  }, false);
  for (const f of [0.1, 0.4, 0.6]) k.mark('sail', (C + w * 0.8) / 2 + 40, h * f + 4);
  k.mark('lane', w * 0.846, 0); k.mark('lane', w * 0.862, 0); k.mark('lane', w * 0.835, 0);
  for (const [x, y] of [[C + 6, my - 8], [C + 60, my - 8], [mx, h * 0.9]] as const) k.lamp(x, y);
}

export const map: CityPlan = {
  seed: 29,
  zoom: 1.51,
  ground: '#274e52',
  main: '#2f9c96', road: '#2a8a86', alley: '#256f70', kerb: '#1c3f46', rail: '#8fd8c4', lane: '#a8e8d8', node: '#d8fff0',
  plaza: '#3a6c6a', wall: '#16343e', park: '#24504a', tree: '#4c8a64',
  windows: ['#9fefff', '#ffe3a0', '#ffc05a'],
  shadow: 9,
  water: { color: '#0f4d6e', shore: '#7fb8a8', glint: '#5fd6e0', reach: 20, still: true },
  build,
};

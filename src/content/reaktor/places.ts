import { type Box, BUILT, type Kit, OPEN, tint, WATER } from '../../view/mapkit';

/** Orte auf dem Reaktorgelände, die es nur einmal gibt. x und y sind die Mitte des Felds. */
export type Place = (k: Kit, b: Box, x: number, y: number) => void;
const CARS = ['#c8dcd0', '#d86a5a', '#5a9ab8', '#d8c050', '#3a4a48'] as const;

/** Solarfeld: schräge Reihen, dazwischen ein Fahrweg. */
export const solar: Place = (k, b, x) => {
  k.lawn(b, '#2c5636');
  for (let y = b.y + 7; y < b.y + b.h - 10; y += 13) for (const [l, r] of [[b.x + 6, x - 5], [x + 5, b.x + b.w - 6]] as const) { k.shade(l + 2, y + 7, r - l, 3); k.rect(l, y, r - l, 7, '#1c3f6a', BUILT); k.rect(l, y, r - l, 1, '#8fd0e8'); k.rect(l, y + 3, r - l, 1, '#2f6a9a'); for (let i = l + 7; i < r - 1; i += 8) k.rect(i, y, 1, 7, '#8fb8c8'); }
  k.rect(x - 3, b.y + 3, 6, b.h - 6, '#4a6e52', OPEN); k.flat(x - 7, b.y + b.h - 13, 14, 8, 7, '#d8dca0', { plain: true });
};
/** Zwischenlager: weiße Behälter in Reih und Glied, ein Portalkran fährt darüber. */
export const casks: Place = (k, b, x, y) => {
  k.square(b, '#3a5a54', 6); k.rect(b.x + 3, b.y + 3, b.w - 6, 1, '#ffd23c'); k.rect(b.x + 3, b.y + b.h - 4, b.w - 6, 1, '#ffd23c'); k.rect(b.x + 3, b.y + 3, 1, b.h - 6, '#ffd23c'); k.rect(b.x + b.w - 4, b.y + 3, 1, b.h - 6, '#ffd23c');
  for (let r = b.y + 27; r < b.y + b.h - 8; r += 22) for (let q = b.x + 14; q < b.x + b.w - 10; q += 17) { if (Math.abs(r - y) < 10 && q > x) continue; k.drum(q, r, 5, 11, '#e8f4ec', { wall: '#a8c4b8' }); k.disc(q, r - 11, 2, '#9ab8ac'); k.rect(q - 1, r - 3, 3, 2, '#ffd23c'); }
  const c = Math.round(x + b.w * 0.18); k.shade(c + 6, b.y + 10, 5, b.h - 18); for (const o of [0, 9]) k.rect(c + o, b.y + 6, 3, b.h - 12, '#ffb52e', BUILT); k.rect(c - 4, y - 5, 20, 9, '#d87a2c', BUILT); k.rect(c - 1, y - 3, 6, 4, '#ffe9a8');
};
/** Fusionslabor: Das Dach ist offen, darin glüht der Ring. */
export const torus: Place = (k, b, x, y) => {
  k.square(b, '#2a5a50', 6); const r = Math.round(Math.min(b.w, b.h) * 0.34);
  k.shade(x - r - 4, y + r + 2, r * 2 + 18, 10); k.rect(x - r - 8, y - r - 6, r * 2 + 16, r * 2 + 16, '#4a7a80', BUILT); k.rect(x - r - 8, y - r - 6, r * 2 + 16, 2, '#9ad0d0'); k.rect(x - r - 8, y + r + 3, r * 2 + 16, 7, '#12302c', BUILT); k.panes(x - r - 5, y + r + 5, r * 2 + 10, 4);
  k.disc(x, y - 1, r, '#0e2a26', BUILT); k.hoop(x, y - 1, Math.round(r * 0.78), Math.max(6, Math.round(r * 0.4)), '#7a5ab8', BUILT); k.hoop(x, y - 1, Math.round(r * 0.72), Math.max(3, Math.round(r * 0.2)), '#d88aff'); k.hoop(x, y - 1, Math.round(r * 0.66), 1, '#ffffff');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.line(x + Math.cos(a) * r * 0.32, y - 1 + Math.sin(a) * r * 0.32, x + Math.cos(a) * r * 0.86, y - 1 + Math.sin(a) * r * 0.86, 3, '#c8dcd0', BUILT); } k.disc(x, y - 1, Math.round(r * 0.22), '#eafff4', BUILT); k.lamp(x, y - r * 0.5); k.lamp(x, y + r * 0.5);
};
/** Teilchenbeschleuniger: eine schnurgerade Röhre mit Messhäusern. */
export const linac: Place = (k, b, x, y) => {
  k.lawn(b); const wide = b.w >= b.h; const len = (wide ? b.w : b.h) - 14; const [l, t] = wide ? [b.x + 7, y + 4] : [x - 5, b.y + 10];
  const seg = (a: number, off: number, s: number, d: number, c: string) => (wide ? k.rect(l + a, t + off, s, d, c, BUILT) : k.rect(l + off, t + a, d, s, c, BUILT));
  seg(2, 11, len, 3, tint(k.plan.ground, 0.6)); seg(0, 0, len, 11, '#8ab8c0'); seg(0, 0, len, 2, '#dffcff'); seg(0, 8, len, 3, '#3f6a78'); for (let a = 6; a < len - 4; a += 14) { seg(a, 0, 4, 11, '#c8dcd0'); seg(a + 7, 4, 4, 2, '#5fe3ff'); }
  for (const f of [0.18, 0.5, 0.82]) { const [q, r] = wide ? [l + len * f - 13, t - 16] : [l + 20, t + len * f - 8]; k.flat(q, r, 26, 13, 11, '#4a8a9a', { plain: true }); k.disc(Math.round(q + 7), Math.round(r - 5), 3, '#dffcff'); }
};
/** Werkfeuerwehr mit Übungsturm und drei roten Wagen. */
export const brigade: Place = (k, b, x, y) => {
  k.square(b, '#33604c', 6); const f = Math.min(b.y + b.h - 26, y + 12);
  k.flat(x - 36, f - 18, 52, 18, 14, '#b84a40', { plain: true, blind: true, wall: '#4a1c1c' }); for (let i = 0; i < 4; i++) { k.rect(x - 34 + i * 13, f - 10, 10, 10, '#ffe0b0'); for (let j = 0; j < 3; j++) k.rect(x - 34 + i * 13, f - 8 + j * 3, 10, 1, '#a86a50'); }
  k.flat(x + 20, f - 12, 12, 12, 40, '#c86a50', { wall: '#5a2622', plain: true }); k.rect(x + 25, f - 60, 1, 9, '#ffffff');
  for (let i = 0; i < 3; i++) { const q = x - 32 + i * 21; k.shade(q + 1, f + 14, 16, 2); k.rect(q, f + 7, 16, 7, '#e0483c', BUILT); k.rect(q + 12, f + 7, 4, 7, '#ffd8c8', BUILT); k.rect(q + 1, f + 9, 10, 2, '#f0f4f0'); k.rect(q + 11, f + 6, 2, 1, '#5fb0ff'); }
};
/** Gewächshäuser: Die Abwärme zieht hier Tomaten groß. */
export const glass: Place = (k, b) => {
  k.lawn(b, '#3a5a30'); const n = Math.max(2, Math.floor((b.h - 8) / 27));
  for (let i = 0; i < n; i++) { const [l, t, w] = [b.x + 6, b.y + 7 + i * ((b.h - 8) / n), b.w - 12]; k.shade(l + 3, t + 19, w, 4); k.rect(l, t, w, 19, '#a8c85a', BUILT); for (let j = 0; j < 9; j++) k.rect(l + 1, t + 1 + j, w - 2, 1, tint('#d8f07a', 1.1 - j * 0.05)); k.rect(l, t + 9, w, 1, '#ffffff'); for (let q = l; q < l + w; q += 9) k.rect(q, t, 1, 19, '#eaffd0'); for (let q = l + 4; q < l + w - 3; q += 9) { k.rect(q, t + 4, 3, 2, '#4a8a3a'); k.rect(q, t + 13, 3, 2, '#3a7a34'); if (((q * 7 + i) | 0) % 3) k.rect(q + 1, t + 13, 1, 1, '#ff5a3c'); } k.rect(l, t + 17, w, 2, '#6a8a3a'); k.lamp(l + w * 0.3, t + 9); k.lamp(l + w * 0.7, t + 9); }
};
/** Fischzucht im warmen Kühlwasser: runde Becken mit Stegen. */
export const fish: Place = (k, b) => {
  k.square(b, '#33604c', 6); const s = Math.min(40, (b.h - 10) / 2); const r = Math.round(s / 2 - 4);
  for (let y = b.y + 6 + s / 2, j = 0; y + r < b.y + b.h - 4; y += s, j++) for (let x = b.x + 6 + s / 2, i = 0; x + r < b.x + b.w - 4; x += s, i++) { const [q, t] = [Math.round(x), Math.round(y)]; k.disc(q, t, r + 2, '#8ab8a0', BUILT); k.disc(q, t, r, '#1f8a88', BUILT); k.disc(q - 1, t - 1, Math.round(r * 0.6), '#2aa8a0'); for (let f = 0; f < 7; f++) { const a = f * 0.9 + i + j; k.rect(q + Math.cos(a) * r * 0.6, t + Math.sin(a) * r * 0.6, 2, 1, (i + j) % 2 ? '#ff9a5a' : '#eafff4'); } k.rect(q, t - r, 1, r, '#d8c878'); }
};
/** Deichschafe halten den Rasen kurz. */
export const sheep: Place = (k, b, x, y) => {
  k.lawn(b, '#356a38'); for (let i = b.x + 4; i < b.x + b.w - 4; i += 7) for (const t of [b.y + 4, b.y + b.h - 6]) k.rect(i, t, 2, 3, '#a88a5a'); for (const t of [b.y + 5, b.y + b.h - 5]) k.rect(b.x + 4, t, b.w - 8, 1, '#8a7048');
  k.gable(b.x + 9, b.y + 22, 24, 15, 7, '#a0643c'); k.disc(Math.round(b.x + b.w - 20), Math.round(b.y + b.h - 18), 8, '#1f6a68', OPEN, 0.6);
  for (let i = 0; i < 13; i++) { const [q, r] = [x + Math.cos(i * 2.4) * Math.sqrt(i) * b.w * 0.085 + 8, y + Math.sin(i * 2.4) * Math.sqrt(i) * b.h * 0.075 + 8]; k.shade(q + 1, r + 4, 7, 1); k.rect(q, r, 6, 4, '#f0f4e8'); k.rect(q + 1, r - 1, 4, 1, '#f0f4e8'); k.rect(i % 2 ? q + 6 : q - 2, r, 2, 2, '#2a2a28'); } k.tree(b.x + b.w - 16, b.y + 18, 7);
};
/** Fasslager: gelbe Fässer auf Paletten, eins leuchtet verdächtig. */
export const barrels: Place = (k, b) => {
  k.square(b, '#3f5a48', 6); let n = 0;
  for (let r = b.y + 12; r < b.y + b.h - 34; r += 19) for (let q = b.x + 8; q < b.x + b.w - 20; q += 21) { k.shade(q + 2, r + 12, 15, 2); k.rect(q - 1, r - 1, 16, 14, '#6a5434'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const odd = n++ === 26; k.disc(q + 3 + i * 8, r + 3 + j * 6, 3, odd ? '#7dff6a' : '#e0b830', BUILT); k.disc(q + 3 + i * 8, r + 3 + j * 6, 1, odd ? '#ffffff' : '#7a5c14'); if (odd) k.lamp(q + 3 + i * 8, r + 3 + j * 6); } }
  k.gable(b.x + 6, b.y + b.h - 18, b.w - 12, 13, 8, '#8a7a3c', true);
};
/** Parkplatz der Belegschaft mit Bäumen zwischen den Reihen. */
export const cars: Place = (k, b) => {
  k.square(b, '#34504a', 6);
  for (let y = b.y + 5; y < b.y + b.h - 18; y += 26) { k.rect(b.x + 5, y + 8, b.w - 10, 2, '#7a9a88'); for (let x = b.x + 6, i = 0; x < b.x + b.w - 8; x += 6, i++) { if (i % 9 === 8) { k.tree(x + 2, y + 9, 4); continue; } for (const t of [y, y + 11]) if (k.r() < 0.72) { const c = k.pick(CARS); k.rect(x, t, 4, 7, c, BUILT); k.rect(x, t + 2, 4, 2, '#16302a'); } } }
};
/** Schaltanlage: Von hier gehen die Leitungen über Land. */
export const grid: Place = (k, b) => {
  k.square(b, '#2a4a44', 5);
  const pylon = (q: number, r: number) => { k.shade(q + 3, r + 1, 16, 3); k.line(q - 6, r, q, r - 30, 1, '#dff4ea', BUILT); k.line(q + 6, r, q, r - 30, 1, '#dff4ea', BUILT); for (let j = 4; j < 24; j += 6) k.rect(q - 5 + j / 5, r - j, 11 - (j / 5) * 2, 1, '#dff4ea', BUILT); for (const j of [20, 27]) k.rect(q - 11, r - j, 23, 1, '#dff4ea', BUILT); };
  const xs = [0.16, 0.5, 0.84].map((f) => Math.round(b.x + b.w * f)); const [t, m] = [b.y + 38, b.y + b.h - 8];
  for (let i = 0; i < 2; i++) for (const o of [-10, 10]) for (const j of [20, 27]) for (let d = 0; d <= 30; d++) { const f = d / 30; const [q, r] = [xs[i]! + o + (xs[i + 1]! - xs[i]!) * f, t - j + Math.sin(f * Math.PI) * 6]; k.rect(q, r, (xs[i + 1]! - xs[i]!) / 30 + 1, 1, '#d8e08a'); }
  for (const q of xs) pylon(q, t);
  for (let q = b.x + 9; q < b.x + b.w - 18; q += 24) { k.shade(q + 3, m - 2, 16, 4); k.rect(q, m - 14, 15, 14, '#5a8a98', BUILT); k.rect(q, m - 14, 15, 3, '#a8d8e0'); for (let i = 2; i < 14; i += 3) k.rect(q + i, m - 9, 1, 8, '#24464e'); for (const i of [2, 7, 12]) { k.rect(q + i, m - 21, 2, 7, '#e0ffff', BUILT); k.rect(q + i, m - 22, 2, 1, '#ffd23c'); } k.rect(q + 15, m - 6, 4, 6, '#d8c878', BUILT); }
 
};
/** Notstrom: vier Diesel unter eigenen Hauben, davor der Tank. */
export const diesel: Place = (k, b) => {
  k.square(b, '#2f5a48', 6); const n = Math.max(2, Math.floor((b.h - 20) / 24));
  for (let i = 0; i < n; i++) { const t = b.y + 14 + i * 24; const w = Math.min(54, b.w - 40); k.flat(b.x + 7, t, w, 11, 8, '#d8a83c', { plain: true, blind: true, wall: '#5a4418' }); for (let q = 4; q < w - 12; q += 4) k.rect(b.x + 7 + q, t + 5, 2, 4, '#2a2010'); k.disc(b.x + w, t - 3, 3, '#3a3020'); k.disc(b.x + w, t - 4, 1, '#8a8070'); }
  k.rect(b.x + b.w - 26, b.y + 12, 16, b.h - 26, '#c8dcd0', BUILT); k.rect(b.x + b.w - 26, b.y + 12, 4, b.h - 26, '#eefaf0'); k.rect(b.x + b.w - 13, b.y + 12, 3, b.h - 26, '#7a9a8c');
};
/** Wetterstation: Messmast, Schüssel und ein Ballon an der Schnur. */
export const weather: Place = (k, b, x, y) => {
  k.lawn(b); k.disc(x, y + 6, 26, '#3a6a44', OPEN, 0.7); 
  for (let j = 0; j < 52; j++) k.rect(x - 1, y + 14 - j, 3, 1, j % 12 < 6 ? '#ff6a5a' : '#ffffff', BUILT); for (const j of [16, 30, 44]) { k.rect(x - 7, y + 14 - j, 14, 1, '#dff4ea', BUILT); k.rect(x - 8, y + 12 - j, 2, 3, '#ffd23c'); }
  k.flat(x + 14, y + 12, 20, 12, 8, '#6a9a78', { plain: true }); k.disc(x + 24, y - 1, 7, '#eafff4', BUILT); k.disc(x + 25, y - 2, 4, '#9ac0b0'); k.line(x - 24, y + 18, x - 30, y - 16, 1, '#c8dcd0'); k.disc(x - 30, y - 22, 7, '#ffe9b0', BUILT); k.disc(x - 32, y - 24, 3, '#ffffff');
  for (const [q, r] of [[-12, 22], [-4, 24], [6, 22]] as const) { k.rect(x + q, y + r, 4, 4, '#ffffff', BUILT); k.rect(x + q, y + r + 1, 4, 1, '#9ac0b0'); }
};
/** Froschteich: Seerosen, Schilf und ein Steg. */
export const pond: Place = (k, b, x, y) => {
  k.lawn(b); const [rx, ry] = [b.w * 0.34, b.h * 0.3];
  for (let j = -ry; j <= ry; j++) { const s = Math.sqrt(1 - (j / ry) ** 2) * rx * (1 + Math.sin(j * 0.13) * 0.12); k.rect(x - s - 2, y + j, s * 2 + 4, 1, '#6a8a4a', OPEN); k.rect(x - s, y + j, s * 2, 1, k.plan.water.color, WATER); }
  for (let i = 0; i < 9; i++) { const [q, r] = [Math.round(x + Math.cos(i * 2.4) * rx * 0.62), Math.round(y + Math.sin(i * 2.4) * ry * 0.6)]; k.disc(q, r, 3, '#5ab85a', OPEN, 0.7); if (i % 3 === 0) k.rect(q, r - 1, 2, 2, '#ff9ad0'); } for (let i = 0; i < 16; i++) { const a = 0.4 + i * 0.13; k.rect(x + Math.cos(a) * rx * 1.02, y + Math.sin(a) * ry * 1.05 - 6, 1, 7, i % 2 ? '#8ac05a' : '#a88a4a'); }
  k.rect(x - rx - 8, y - 2, rx * 0.9, 4, '#b8905a', BUILT); k.disc(Math.round(x + rx * 0.3), Math.round(y - 3), 2, '#c8ff6a'); k.tree(b.x + 13, b.y + 13, 7); k.tree(b.x + 26, b.y + 10, 6); k.tree(b.x + b.w - 14, b.y + b.h - 14, 7);
};
/** Tulpenfeld in Streifen, mitten auf dem Werksgelände. */
export const tulips: Place = (k, b) => {
  const c = ['#ff6a8a', '#ffd23c', '#f4f0ff', '#ff8a4a', '#c08aff'];
  for (let y = b.y + 3, i = 0; y < b.y + b.h - 6; y += 9, i++) { k.rect(b.x, y, b.w, 6, '#2f7a3a', OPEN); for (let x = b.x + 1; x < b.x + b.w - 2; x += 4) { k.rect(x, y + (x % 3 ? 0 : 1), 2, 2, c[i % 5]!); k.rect(x + 2, y + 3, 2, 2, tint(c[i % 5]!, 0.85)); } }
};

import { type Box, BUILT, type Kit, OPEN, tint } from '../../view/mapkit';

/** Orte im Bahnhofsviertel, die es nur einmal gibt. */
export type Place = (k: Kit, b: Box, x: number, y: number) => void;
const SAND = '#8a7248';
const range = (n: number) => Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => i);

/** Zoo: Gehege an einem gewundenen Weg, jedes mit eigenen Bewohnern. */
export const zoo: Place = (k, b, x, y) => {
  k.lawn(b, '#55602e');
  k.rect(b.x + 3, y - 2, b.w - 6, 4, SAND); k.rect(x - 2, b.y + 3, 4, b.h - 6, SAND);
  const [w, h] = [(b.w - 14) / 2, (b.h - 14) / 2];
  const pen = (i: number, j: number, ground: string, paint: (l: number, t: number) => void) => {
    const [l, t] = [b.x + 4 + i * (w + 6), b.y + 4 + j * (h + 6)];
    k.rect(l, t, w, h, '#c8a868'); k.rect(l + 1, t + 1, w - 2, h - 2, ground); paint(l, t);
  };
  const beast = (px: number, py: number, c: string, long = 5, tall = 3) => { k.shade(px + 1, py + tall, long, 1); k.rect(px, py, long, tall, c); k.rect(px + long, py - 1, 2, 2, c); };
  pen(0, 0, '#a88a50', (l, t) => { for (const i of range(4)) beast(l + 8 + (i * w) / 5, t + 9 + (i % 2) * (h * 0.4), '#a0a0a8', 7, 5); k.disc(Math.round(l + w * 0.78), Math.round(t + h * 0.7), 6, '#4a86a8', -1, 0.6); }); // Elefanten am Wasserloch
  pen(1, 0, '#7f8a40', (l, t) => { for (const i of range(5)) { const [q, r] = [l + 8 + (i * w) / 6, t + 14 + (i % 3) * 7]; beast(q, r, '#e0b050', 5, 3); k.rect(q + 5, r - 7, 1, 7, '#e0b050'); k.rect(q + 5, r - 8, 3, 2, '#c08a3a'); } }); // Giraffen
  pen(0, 1, '#dfe8ec', (l, t) => { k.disc(Math.round(l + w * 0.55), Math.round(t + h * 0.55), Math.round(Math.min(w, h) * 0.32), '#5aa8c8', -1, 0.8); for (const i of range(9)) { const [q, r] = [l + 5 + (i * (w - 10)) / 9, t + 5 + (i % 2) * 3]; k.rect(q, r, 2, 4, '#1c2029'); k.rect(q, r + 1, 1, 2, '#ffffff'); } }); // Pinguine
  pen(1, 1, '#4f6a34', (l, t) => { const [cx, cy] = [Math.round(l + w / 2), Math.round(t + h / 2)]; k.hoop(cx, cy, Math.round(Math.min(w, h) * 0.38), 1, '#d8e8e0'); for (let a = 0; a < 6.2; a += 0.52) k.line(cx, cy - 6, cx + Math.cos(a) * Math.min(w, h) * 0.38, cy + Math.sin(a) * Math.min(w, h) * 0.38, 1, '#a8c0b8'); for (const i of range(5)) k.rect(cx - 9 + i * 4, cy + (i % 2) * 4, 2, 2, ['#ff6a4d', '#ffd23c', '#4fa8d8'][i % 3]!); }); // Vogelvoliere
  k.flat(x - 9, b.y + b.h - 13, 18, 9, 9, '#b0603a', { plain: true }); k.rect(x - 9, b.y + b.h - 13, 18, 2, '#ffe9a8');
};
/** Stadion: Ränge rund um den Rasen, vier Masten. */
export const stadium: Place = (k, b, x, y) => {
  k.square(b, '#5e4c30');
  const [rx, ry] = [Math.min(b.w / 2 - 5, 82), Math.min(b.h / 2 - 6, 56)];
  const oval = (a: number, d: number, c: string, kind = -1) => { for (let j = -Math.floor(d); j <= d; j++) { const q = 1 - (j / d) ** 4; const s = Math.round(a * q ** 0.32); k.rect(x - s, y + j, s * 2, 1, c, kind); } };
  k.shade(x - rx + 6, y + ry - 2, rx * 2 - 6, 8);
  oval(rx, ry, '#3a3f4c', BUILT); oval(rx - 1, ry - 2, '#8a9098', BUILT);
  for (let r = 4; r < 15; r += 3) { oval(rx - r, ry - r, r % 2 ? '#b84a3a' : '#5c6674', BUILT); oval(rx - r - 1, ry - r - 1, r % 2 ? '#a03e30' : '#4c5664', BUILT); }
  oval(rx - 17, ry - 17, '#4f7a3a', OPEN);
  const [fw, fh] = [Math.round(rx * 1.24), Math.round((ry - 20) * 1.7)];
  for (let i = 0; i < fw; i += 9) if ((i / 9) % 2) k.rect(x - fw / 2 + i, y - fh / 2, Math.min(9, fw - i), fh, '#5a8842');
  const c = '#e8f4d8';
  k.rect(x - fw / 2, y - fh / 2, fw, 1, c); k.rect(x - fw / 2, y + fh / 2, fw, 1, c); k.rect(x - fw / 2, y - fh / 2, 1, fh, c); k.rect(x + fw / 2, y - fh / 2, 1, fh, c); k.rect(x, y - fh / 2, 1, fh, c); k.hoop(x, y, 7, 1, c);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const [q, r] = [x + i * (rx - 2), y + j * (ry - 5)]; k.rect(q, r - 18, 2, 20, '#c8c0a8', BUILT); k.rect(q - 4, r - 21, 10, 4, '#fff8dc', BUILT); k.lamp(q, r); }
};
/** Museum: Tempelfront, Freitreppe, Skulpturengarten. */
export const museum: Place = (k, b, x) => {
  k.square(b, '#6e5a3a');
  const w = Math.min(b.w - 12, 86);
  const y = b.y + 26;
  k.flat(x - w / 2, y - 6, w, 26, 13, '#a89878', { wall: '#6a5c46' }); k.hip(x - 14, y - 14, 28, 18, 14, '#5f8a78', { wall: '#6a5c46', blind: true });
  k.gable(x - 19, y + 6, 38, 17, 14, '#c8b48a', false, { wall: '#3a3020', blind: true });
  for (const i of range(6)) k.rect(x - 17 + i * 7, y + 9, 3, 14, '#f0e4c0');
  for (const i of range(4)) k.rect(x - 20 - i, y + 23 + i * 2, 40 + i * 2, 2, i % 2 ? '#b8a478' : '#d8c898');
  for (const s of [-1, 1]) for (const i of range((b.h - 74) / 22)) { const [q, r] = [x + s * (w / 2 - 10), y + 44 + i * 20]; k.lawn({ x: q - 9, y: r - 7, w: 18, h: 14 }); k.rect(q - 9, r - 7, 18, 14, '#5c6632'); k.rect(q - 2, r - 1, 5, 4, '#b0a890'); k.rect(q - 1, r - 8, 3, 7, ['#5f9a88', '#e0d8c0', '#b0783c'][i % 3]!); }
};
/** Oper: rundes Haus mit Kuppel und Vorfahrt. */
export const opera: Place = (k, b, x, y) => {
  k.square(b, '#6a4a3a');
  k.drum(x, y + 4, 21, 15, '#a0483a', { wall: '#7a5a48', panes: true }); k.drum(x, y - 11, 13, 7, '#5f8a78', { dome: true, wall: '#c8a468' }); k.rect(x, y - 32, 1, 6, '#ffe14a');
  k.flat(x - 12, y + 18, 24, 9, 12, '#c8a468', { wall: '#3a2a28', plain: true, blind: true }); for (const i of range(5)) k.rect(x - 11 + i * 5, y + 16, 2, 11, '#fff0c8');
  for (const s of [-1, 1]) if (b.w > 96) { k.avenue(x + s * 40, b.y + 8, x + s * 40, b.y + b.h - 4, 14, 4); k.disc(x + s * 40, y + 6, 9, '#6a4a3a'); k.disc(x + s * 40, y + 6, 7, '#a89880'); k.disc(x + s * 40, y + 6, 5, '#4a86a0'); }
  k.rect(x - 3, y + 27, 6, b.y + b.h - y - 27, '#b0302c'); k.lamp(x - 12, y + 31); k.lamp(x + 12, y + 31);
};
/** Palmenhaus: Glasschiffe, davor Beete. */
export const palms: Place = (k, b, x) => {
  k.lawn(b, '#55602e');
  const w = Math.min(b.w - 12, 74);
  const y = b.y + 22;
  const glass = (l: number, t: number, a: number, d: number, up: number) => { k.shade(l + 3, t + d, a, 4); k.rect(l, t + d - up, a, up, '#3a5a50', BUILT); for (let j = 0; j < d; j++) { const v = Math.abs(j / d - 0.4); k.rect(l, t - up + j, a, 1, tint('#8fc8a8', 1.3 - v * 1.1), BUILT); } for (let i = 0; i < a; i += 5) k.rect(l + i, t - up, 1, d + up, '#4a6a5c'); };
  glass(x - w / 2, y, w, 18, 7); glass(x - 13, y - 5, 26, 26, 14);
  k.panes(x - 11, y + 13, 22, 6);
  for (let j = y + 34, r = 0; j + 8 < b.y + b.h; j += 12, r++) for (let i = b.x + 7; i + 14 < b.x + b.w; i += 18) { k.rect(i, j, 14, 8, SAND); k.rect(i + 1, j + 1, 12, 6, ['#d85a7a', '#e8c04a', '#8a6ac8', '#e88a4a'][(i + r) % 4]!); k.rect(i + 1, j + 3, 12, 1, '#5c7a34'); }
};
/** Universität: Hörsäle um einen Hof mit gekreuzten Wegen. */
export const campus: Place = (k, b, x, y) => {
  k.lawn(b);
  k.line(b.x + 6, b.y + 16, b.x + b.w - 6, b.y + b.h - 6, 3, SAND); k.line(b.x + b.w - 6, b.y + 16, b.x + 6, b.y + b.h - 6, 3, SAND); k.disc(x, y + 4, 9, SAND); k.disc(x, y + 4, 4, '#5a86a0');
  k.hip(b.x + 8, b.y + 14, b.w - 16, 13, 12, '#7a4c38'); k.flat(x - 6, b.y + 12, 12, 13, 26, '#a8885a', { plain: true }); k.hip(x - 6, b.y - 14, 12, 12, 0, '#5f8a78', { blind: true });
  for (const l of [b.x + 4, b.x + b.w - 18]) k.gable(l, b.y + 34, 14, b.h - 46, 10, '#8a5638', false);
  for (const [i, j] of [[-1, 0], [1, 0], [0, 1]] as const) k.tree(x + i * 24, y + 4 + j * 22, 5);
};
/** Eisenbahnersiedlung: immer zwei Häuschen Wand an Wand, hinten Beet und Schuppen. */
export const colony: Place = (k, b) => {
  k.lawn(b, '#565a2c');
  for (let y = b.y + 12; y + 24 < b.y + b.h; y += 32) {
    k.rect(b.x, y + 19, b.w, 3, SAND);
    for (let x = b.x + 5, i = 0; x + 24 < b.x + b.w; x += 34, i++) { k.gable(x, y, 12, 11, 7, '#9a5038', true); k.gable(x + 12, y, 12, 11, 7, '#a85c40', true); k.chimney(x + 11, y - 5, 4); k.rect(x + 5, y + 11, 2, 8, SAND); k.rect(x + 17, y + 11, 2, 8, SAND); if (i % 2) k.tree(x + 29, y + 5, 3); else for (const j of range(3)) k.rect(x + 26, y + 2 + j * 3, 6, 1, j % 2 ? '#a8b84a' : '#4a3420'); }
  }
};
/** Bauernhof an der Strecke: Äcker in Streifen, Scheune, Heuballen, Trecker. */
export const farm: Place = (k, b) => {
  const crops = ['#7a7430', '#5f6e2c', '#a08a3a', '#4f5f2c', '#8a6a34'];
  let i = 0;
  for (let y = b.y; y < b.y + b.h; ) {
    const h = Math.min(k.int(16, 30), b.y + b.h - y);
    for (let x = b.x; x < b.x + b.w; i++) { const w = Math.min(k.int(46, 90), b.x + b.w - x); const c = crops[i % 5]!; for (let r = 0; r < h - 1; r++) for (let q = 0; q < w - 1; q += 1) if (k.at(x + q, y + r) === 0) k.rect(x + q, y + r, 1, 1, r % 3 ? c : tint(c, 0.8)); x += w; }
    y += h;
  }
  const [fx, fy] = [Math.round(b.x + b.w * 0.55), Math.round(b.y + b.h * 0.62)];
  if (!k.free(fx - 32, fy - 20, 62, 44)) return;
  k.rect(fx - 32, fy - 18, 62, 42, '#7a6440', OPEN); k.gable(fx - 26, fy - 4, 30, 15, 11, '#a03c30', true); k.gable(fx + 10, fy, 12, 16, 8, '#8a5638', false); k.drum(fx + 25, fy - 6, 4, 14, '#b0b8b8');
  for (const q of [0, 1, 2, 3]) k.disc(fx - 22 + q * 7, fy + 19, 2, '#e0c060'); k.rect(fx + 12, fy + 19, 7, 4, '#c8402c'); k.rect(fx + 11, fy + 22, 3, 2, '#1c2029');
};
/** Umschlagbahnhof: Container stehen unter zwei Brückenkränen. */
export const cargo: Place = (k, b) => {
  k.rect(b.x, b.y, b.w, b.h, '#4a4438', OPEN);
  for (let y = b.y + 9; y + 7 < b.y + b.h; y += 10) for (let x = b.x + 6; x + 15 < b.x + b.w; x += 17) if (k.r() < 0.72) { const [c, up] = [k.pick(['#b84a3a', '#4a86a8', '#b08a3a', '#8a9098', '#5f7a58']), k.int(1, 3)]; k.shade(x + 15, y - up, 2, 6 + up); k.rect(x, y + 6 - up, 15, up, tint(c, 0.55), BUILT); k.rect(x, y - up, 15, 6, c, BUILT); k.rect(x, y - up, 15, 1, tint(c, 1.35)); }
  for (const s of [0.28, 0.7]) { const x = Math.round(b.x + b.w * s); k.shade(x + 5, b.y + 4, 4, b.h - 6); k.rect(x - 2, b.y + 1, 6, b.h - 4, '#d8a02c', BUILT); for (let j = b.y + 3; j < b.y + b.h - 5; j += 5) k.rect(x, j, 2, 2, '#fff0b8'); k.rect(x - 5, Math.round(b.y + b.h * (0.3 + s * 0.4)), 12, 8, '#c8402c', BUILT); }
};
/** Busbahnhof: schräge Buchten unter einem langen Dach. */
export const buses: Place = (k, b) => {
  k.square(b, '#5a5040');
  for (let y = b.y + 22; y + 20 < b.y + b.h; y += 46) {
    for (let q = b.x + 8, i = 0; q + 10 < b.x + b.w; q += 14, i++) for (const j of [0, 1]) if (k.r() < 0.7) { const t = y + (j ? 7 : -17); k.shade(q + 6, t + 1, 2, 12); k.rect(q, t, 6, 13, (i + j) % 3 ? '#d8402c' : '#e8d8b0', BUILT); k.rect(q + 1, t + (j ? 11 : 1), 4, 1, '#bfe8ff'); k.rect(q + 1, t + 4, 4, 5, '#f4ead0'); }
    k.shade(b.x + 6, y + 4, b.w - 8, 4); k.rect(b.x + 4, y - 3, b.w - 8, 8, '#8fa8a0', BUILT); k.rect(b.x + 4, y - 3, b.w - 8, 1, '#e0f0e8'); for (let q = b.x + 10; q < b.x + b.w - 8; q += 16) k.lamp(q, y);
  }
};
/** Stadtpark: See mit Insel, Musikpavillon, Alleen. */
export const park: Place = (k, b, x, y) => {
  k.lawn(b);
  const [a, d] = [b.w / 2 - 9, b.h / 2 - 9];
  for (let t = 0; t < 6.29; t += 0.012) k.rect(x + Math.cos(t) * a, y + Math.sin(t) * d, 3, 3, SAND);
  k.rect(b.x, y - 1, b.w * 0.2, 3, SAND); k.rect(b.x + b.w * 0.8, y - 1, b.w * 0.2, 3, SAND);
  for (let t = 0.15; t < 6.28; t += 14 / Math.max(a, d)) k.tree(x + Math.cos(t) * (a - 8), y + Math.sin(t) * (d - 8), 4);
  k.disc(Math.round(x - a * 0.2), y, Math.round(d * 0.5), SAND, -1, 0.7); k.disc(Math.round(x - a * 0.2), y, Math.round(d * 0.5) - 2, '#4a86a0', -1, 0.7); k.disc(Math.round(x - a * 0.2), y, 4, '#6a7a3a'); k.tree(x - a * 0.2, y - 2, 3);
  k.rect(x - a * 0.05, y + d * 0.1, 4, 2, '#ffffff'); k.tent(Math.round(x + a * 0.45), y - 2, 9, '#b84a3a', '#f0e4c0', 8);
};
/** Bekohlung: Kohlebunker, Wasserturm und Lokomotiven, die Pause haben. */
export const engines: Place = (k, b, x) => {
  k.rect(b.x, b.y, b.w, b.h, '#3e3526', OPEN);
  for (let r = 13; r > 0; r--) k.disc(b.x + 18, Math.round(b.y + 28 - (13 - r) * 0.8), r, tint('#33333c', 0.7 + (13 - r) * 0.06), -1, 0.7);
  k.line(b.x + 20, b.y + 24, x + 12, b.y + 14, 2, '#a88a50'); k.flat(x + 8, b.y + 16, 13, 12, 18, '#6a5a48', { plain: true });
  k.drum(b.x + b.w - 14, b.y + 26, 8, 22, '#9a5038', { wall: '#7a6a50', dome: true });
  for (let y = b.y + 48; y + 9 < b.y + b.h; y += 14) { k.rect(b.x, y + 1, b.w, 1, '#a8a090'); k.rect(b.x, y + 6, b.w, 1, '#a8a090'); for (let i = b.x + 8; i + 27 < b.x + b.w; i += 34) { const c = k.pick(['#2c3a34', '#7a2c28', '#2a3444']); k.rect(i, y, 18, 7, c, BUILT); k.rect(i + 18, y - 1, 7, 9, tint(c, 1.4), BUILT); k.rect(i + 2, y + 2, 13, 2, tint(c, 1.6)); k.disc(i + 4, y + 3, 1, '#0c0c10'); k.rect(i, y + 2, 1, 3, '#fff0b8'); } }
};

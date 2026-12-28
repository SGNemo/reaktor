import { type Box, BUILT, type Kit, OPEN, tint } from '../../view/mapkit';

/** Orte im Fabrikviertel, die es nur einmal gibt. */
export type Place = (k: Kit, b: Box, x: number, y: number) => void;
const DIRT = '#5a2e26';

/** Tagebau: Terrassen hinab ins Loch, unten steht Wasser, am Rand frisst sich der Schaufelradbagger vor. */
export const quarry: Place = (k, b, x, y) => {
  k.rect(b.x, b.y, b.w, b.h, '#6a3a2a', OPEN);
  const [a, d] = [b.w / 2 - 6, b.h / 2 - 6];
  const steps = ['#7a4630', '#6a3a2a', '#5a3026', '#4a2822', '#3a201e', '#2c1a1a'];
  steps.forEach((c, i) => {
    const f = 1 - i * 0.15;
    for (let j = -Math.floor(d * f); j <= d * f; j++) { const s = a * f * Math.sqrt(Math.max(0, 1 - (j / (d * f)) ** 2)) ** 0.6 + Math.sin(j * 0.21 + i * 2) * 3; k.rect(x - s, y + j, s * 2, 1, c); if (j < 0) k.rect(x - s, y + j, s * 2, j === -Math.floor(d * f) ? 1 : 0, tint(c, 1.5)); k.rect(x + s - 2, y + j, 2, 1, tint(c, 1.35)); }
  });
  k.disc(Math.round(x + a * 0.04), Math.round(y + d * 0.06), Math.round(Math.min(a, d) * 0.2), '#2f5a58', -1, 0.6);
  // Rampe für die Laster
  k.line(b.x + 8, b.y + b.h - 9, x - a * 0.5, y + d * 0.42, 4, '#8a5a40'); k.line(x - a * 0.5, y + d * 0.42, x - a * 0.12, y + d * 0.3, 4, '#8a5a40');
  for (const [q, r] of [[0.2, 0.86], [0.36, 0.72]] as const) { const [l, t] = [b.x + b.w * q, b.y + b.h * r]; k.rect(l, t - 4, 9, 5, '#ffb04a', BUILT); k.rect(l + 7, t - 3, 3, 4, '#ffe3a0', BUILT); k.rect(l + 1, t + 1, 2, 1, '#1a1010'); }
  // Bagger mit Schaufelrad
  const [q, r] = [Math.round(x + a * 0.42), Math.round(y - d * 0.5)];
  k.shade(q - 6, r + 8, 40, 5); k.rect(q, r, 24, 9, '#d8823c', BUILT); k.rect(q + 3, r - 6, 9, 6, '#ffb04a', BUILT); k.panes(q + 4, r - 5, 8, 3, 3); k.line(q, r + 3, q - 26, r + 8, 3, '#a85a34', BUILT); k.line(q + 12, r - 6, q - 20, r + 5, 1, '#ffd27a'); k.rect(q + 1, r + 9, 22, 3, '#241a1c');
  k.disc(q - 30, r + 9, 7, '#7a4438', BUILT); k.mark('wheel', q - 30, r + 9);
};
/** Zeche: Förderturm mit Rad, Kaue, dahinter die Halde. */
export const mine: Place = (k, b) => {
  k.square(b, DIRT, 6);
  // Halde: ein Kegel aus Abraum mit Weg hinauf
  const R = Math.round(Math.min(b.w * 0.3, b.h * 0.42));
  const [hx, hy] = [Math.round(b.x + b.w - R - 5), Math.round(b.y + b.h * 0.52)];
  k.shade(hx - R + 10, hy + R * 0.5, R * 2, R * 0.35);
  for (let r = R; r > 1; r--) { const t = 1 - r / R; const c = tint('#3a2c2e', 0.8 + t * 0.9); k.disc(Math.round(hx - t * 5), Math.round(hy - t * R * 0.55), r, c, BUILT, 0.72); }
  for (let t = 0; t < 1; t += 0.006) { const a = 2.4 + t * 9; const r = R * (1 - t * 0.9); k.rect(hx - t * 5 + Math.cos(a) * r, hy - t * R * 0.55 + Math.sin(a) * r * 0.72, 2, 1, '#8a6a5c'); }
  // Schachthalle und Turm
  const [x, y] = [b.x + 34, b.y + Math.min(64, b.h - 26)];
  k.flat(x - 26, y, 48, 17, 12, '#7a3c34', { plain: true }); k.gable(x + 26, y + 4, 22, 13, 9, '#8a4030', true);
  k.line(x - 13, y - 8, x - 4, y - 44, 3, '#c87a4a', BUILT); k.line(x + 9, y - 8, x, y - 44, 3, '#c87a4a', BUILT); for (let j = 0; j < 4; j++) k.line(x - 12 + j * 2, y - 14 - j * 8, x + 8 - j * 2, y - 18 - j * 8, 1, '#ffb07a');
  k.line(x + 1, y - 44, x + 30, y - 6, 2, '#8a5a48', BUILT); k.hoop(x - 2, y - 46, 8, 2, '#ffb04a', BUILT); k.mark('wheel', x - 2, y - 46);
  k.line(x + 22, y - 8, hx - R * 0.2, hy - R * 0.42, 3, '#6a4034', BUILT);
  for (let q = b.x + 8; q + 8 < hx - R; q += 9) if (k.r() < 0.7) { k.rect(q, y + 24, 7, 4, '#6a4034', BUILT); k.rect(q + 1, y + 24, 5, 2, '#1c1416'); }
};
/** Walzwerk: lange Halle, daneben kühlen glühende Brammen aus. */
export const mill: Place = (k, b) => {
  k.square(b, DIRT, 6);
  const w = b.w - 16;
  k.gable(b.x + 8, b.y + 16, w, 24, 14, '#7a3c34', true); for (let i = 6; i < w - 12; i += 16) k.rect(b.x + 8 + i, b.y + 12, 9, 2, '#ffd27a');
  k.gable(b.x + 14, b.y + 44, w - 20, 13, 9, '#94502f', true);
  for (let y = b.y + 66, j = 0; y + 5 < b.y + b.h - 2; y += 8, j++) { k.rect(b.x + 10, y + 3, w - 4, 2, '#2a1210'); for (let i = 0; i < w - 20; i += 27) { const heat = i / w; const c = heat < 0.25 ? '#ffd98a' : heat < 0.5 ? '#ff8a3a' : heat < 0.75 ? '#c8442a' : '#7a4a44'; k.rect(b.x + 12 + i + (j % 2) * 6, y, 20, 4, c, BUILT); k.rect(b.x + 12 + i + (j % 2) * 6, y, 20, 1, tint(c, 1.25)); if (heat < 0.4 && j % 2) k.lamp(b.x + 22 + i, y); } }
};
/** Chemiewerk: Kugeltanks, Kolonnen, Rohrbündel, eine Fackel. */
export const chemistry: Place = (k, b) => {
  k.square(b, '#4a2c2a', 6);
  const y = b.y + 32;
  for (let i = 0, x = b.x + 18; x + 14 < b.x + b.w * 0.55; x += 27, i++) { k.shade(x + 6, y + 6, 14, 8); for (const s of [-8, 0, 8]) k.rect(x + s, y + 5, 1, 9, '#6a5a58', BUILT); k.disc(x, y, 11, '#a89a94', BUILT); k.disc(x - 3, y - 3, 6, '#d8ccc4'); k.disc(x - 4, y - 5, 2, '#fff6ee'); k.rect(x - 11, y, 23, 1, '#7a6a66'); }
  for (let i = 0; i < 5; i++) { const [x, u] = [Math.round(b.x + b.w * 0.62 + i * 10), [30, 40, 24, 36, 20][i]!]; if (x + 8 > b.x + b.w) break; k.shade(x + 5, y - 4, 9, 20); k.rect(x, y + 14 - u, 6, u, '#8a9a8c', BUILT); k.rect(x, y + 14 - u, 2, u, '#c8d8c8'); for (let j = 4; j < u; j += 7) { k.rect(x - 1, y + 14 - j, 8, 1, '#5a6a60'); k.rect(x + 6, y + 13 - j, 1, 2, '#ffe3a0'); } }
  for (let j = 0; j < 4; j++) k.rect(b.x + 6, y + 22 + j * 3, b.w - 12, 2, ['#c8783c', '#8a9a8c', '#d8b04a', '#a08878'][j]!, BUILT);
  for (let r = y + 46, i = 0; r + 12 < b.y + b.h; r += 25, i++) for (let x = b.x + 15; x + 12 < b.x + b.w; x += 26) { k.hoop(x, r, 11, 1, '#8a5a48'); k.drum(x, r, 8, 7, i % 2 ? '#c8a03c' : '#a08478'); }
  k.rect(b.x + b.w - 9, b.y + 12, 2, 44, '#c8a898', BUILT); k.mark('stack', b.x + b.w - 8, b.y + 12);
};
/** Klärwerk: runde Becken mit Räumern. */
export const basins: Place = (k, b) => {
  k.lawn(b);
  const r = Math.floor(Math.min(b.h / 2 - 8, b.w / 4 - 6, 26));
  const [n, m] = [Math.floor((b.w - 6) / (r * 2 + 8)), Math.floor((b.h - 6) / (r * 2 + 8))];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const [x, y] = [Math.round(b.x + ((i + 0.5) * b.w) / n), Math.round(b.y + ((j + 0.5) * b.h) / m)]; k.disc(x, y, r + 1, '#a8806a', OPEN); k.disc(x, y, r - 1, (i + j) % 2 ? '#3a5a50' : '#4a6a48', OPEN); k.hoop(x, y, Math.round(r * 0.55), 1, '#5f8468'); k.line(x, y, x + Math.cos(i * 2 + j) * (r - 1), y + Math.sin(i * 2 + j) * (r - 1), 2, '#d8a88a'); k.disc(x, y, 2, '#ffd27a'); }
};
/** Ziegelei: Ringofen mit einem Schlot, davor stehen Ziegel zum Trocknen. */
export const bricks: Place = (k, b, x) => {
  k.square(b, '#6a3426', 6);
  const [w, y] = [Math.min(b.w - 16, 92), b.y + 30];
  k.shade(x - w / 2 + 6, y + 14, w, 6); k.disc(x - w / 2 + 14, y, 14, '#a0462e', BUILT); k.disc(x + w / 2 - 14, y, 14, '#a0462e', BUILT); k.rect(x - w / 2 + 14, y - 14, w - 28, 29, '#a0462e', BUILT); k.rect(x - w / 2 + 14, y - 2, w - 28, 4, '#c8643c'); for (let i = 0; i < w - 14; i += 10) k.rect(x - w / 2 + 7 + i, y + 9, 5, 5, i % 30 ? '#2a1210' : '#ff9a4a');
  for (let r = y + 28; r + 8 < b.y + b.h; r += 11) for (let q = b.x + 8; q + 18 < b.x + b.w; q += 22) { k.shade(q + 2, r + 4, 18, 3); k.rect(q, r, 17, 5, '#b8583a', BUILT); k.rect(q, r, 17, 1, '#e08a5a'); for (let i = 3; i < 17; i += 4) k.rect(q + i, r + 1, 1, 4, '#8a3c2a'); }
};
/** Werkssiedlung: Backsteinzeilen, Wäsche im Hof, ein Bolzplatz in der Mitte. */
export const settlement: Place = (k, b, x, y) => {
  k.rect(b.x, b.y, b.w, b.h, '#4e3428', OPEN);
  for (let r = b.y + 12, j = 0; r + 14 < b.y + b.h; r += 30, j++) {
    for (let q = b.x + 5; q + 15 < b.x + b.w; q += 15) { if (Math.abs(q + 7 - x) < 30 && Math.abs(r + 6 - y) < 24) continue; k.gable(q, r, 14, 11, 8, j % 2 ? '#8a4030' : '#7a3c34', false); if ((q - b.x) % 30 < 15) k.chimney(q + 10, r - 5, 4); }
    for (let q = b.x + 8; q + 22 < b.x + b.w; q += 30) { if (Math.abs(q + 7 - x) < 40 && Math.abs(r + 20 - y) < 24) continue; k.rect(q, r + 15, 20, 1, '#a08878'); for (let i = 0; i < 4; i++) k.rect(q + 2 + i * 5, r + 16, 3, 3, ['#e8d8cc', '#c86a4a', '#8ab0b8'][(i + j) % 3]!); }
  }
  k.rect(x - 26, y - 16, 52, 34, '#7a5238'); k.rect(x - 24, y - 14, 48, 30, '#8a6040'); k.rect(x, y - 14, 1, 30, '#e8c8a0'); k.hoop(x, y, 5, 1, '#e8c8a0'); for (const s of [-24, 21]) k.rect(x + s, y - 4, 3, 9, '#fff0e0');
};
/** Teststrecke: Asphaltoval, in der Mitte die Boxen. */
export const track: Place = (k, b, x, y) => {
  k.rect(b.x, b.y, b.w, b.h, '#4a3a2a', OPEN); k.rect(b.x, b.y, b.w, b.h, k.plan.park, OPEN);
  const r = Math.min(b.h / 2 - 5, 40);
  const [l, q] = [Math.round(b.x + r + 6), Math.round(b.x + b.w - r - 6)];
  const lane = (g: number, c: string) => { k.disc(l, y, Math.round(r - g), c); k.disc(q, y, Math.round(r - g), c); k.rect(l, y - Math.round(r - g), q - l, Math.round(r - g) * 2 + 1, c); };
  lane(0, '#e8d8c8'); lane(1, '#3a2c2c'); lane(13, '#e8d8c8'); lane(14, k.plan.park);
  for (let i = l; i < q; i += 8) { k.rect(i, y - r + 7, 4, 1, '#ffd27a'); k.rect(i, y + r - 7, 4, 1, '#ffd27a'); }
  for (let j = 0; j < 12; j++) k.rect(x + (j % 2) * 2, y + r - 12 + j, 2, 1, '#ffffff');
  if (r > 26) { k.flat(x - 30, y + 2, 60, 9, 7, '#8a6a5c', { plain: true, blind: true }); for (let i = 0; i < 6; i++) k.rect(x - 27 + i * 10, y + 5, 7, 6, i % 2 ? '#3a2020' : '#ffd27a'); }
  for (const [d, c] of [[-0.3, '#ff4d4d'], [0.1, '#5fb0c8'], [0.32, '#ffd27a']] as const) k.rect(x + d * (q - l), y - r + 4, 6, 3, c, BUILT);
};
/** Trafos und Turbinenhaus: hier wird aus Dampf Strom. */
export const turbines: Place = (k, b, x) => {
  k.square(b, '#4a302c', 6);
  const w = Math.min(b.w - 14, 100);
  k.flat(x - w / 2, b.y + 24, w, 22, 18, '#8a6a5c', { plain: true, wall: '#3a2422' }); for (let i = 6; i < w - 12; i += 15) { k.rect(x - w / 2 + i, b.y + 10, 9, 13, '#5a4440'); k.disc(Math.round(x - w / 2 + i + 4), b.y + 16, 4, '#c8b0a0'); k.disc(Math.round(x - w / 2 + i + 4), b.y + 16, 1, '#2a1a1a'); }
  for (let y = b.y + 60, j = 0; y + 14 < b.y + b.h; y += 24, j++) { k.rect(b.x + 6, y - 5, b.w - 12, 1, '#c8a898'); for (let q = b.x + 12; q + 10 < b.x + b.w; q += 20) { k.rect(q, y, 9, 9, '#8a9a9c', BUILT); k.rect(q, y, 9, 1, '#d8e4e4'); for (const s of [1, 4, 7]) { k.rect(q + s, y - 4, 1, 4, '#d8c0b0'); k.rect(q + s, y - 5, 1, 1, '#ffd23c'); } } }
};

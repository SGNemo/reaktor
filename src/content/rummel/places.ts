import { BUILT, type Kit, OPEN, tint } from '../../view/mapkit';

/** Fahrgeschäfte und Plätze auf dem Rummel. Jedes gibt es genau einmal, x und y sind die Mitte. */
type Ride = (k: Kit, x: number, y: number) => void;
const PAINT = ['#d84a78', '#d8a83c', '#4aa8c8', '#8a68c8', '#5aa878'] as const;
const WHITE = '#ece0ea';
const paint = (i: number) => PAINT[((i % 5) + 5) % 5]!;
const ring = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i); };

/** Heckenlabyrinth mit einem Turm in der Mitte. */
export const maze: Ride = (k, x, y) => {
  const [n, s] = [6, 5];
  k.rect(x - n * s - 2, y - n * s - 2, n * s * 2 + 5, n * s * 2 + 5, '#6a5a4a', OPEN);
  for (let r = n; r > 0; r--) { const q = r * s; for (const [a, b, w, h] of [[-q, -q, q * 2 + 2, 2], [-q, q, q * 2 + 2, 2], [-q, -q, 2, q * 2 + 2], [q, -q, 2, q * 2 + 2]] as const) { k.shade(x + a + 1, y + b + 2, w, h); k.rect(x + a, y + b, w, h, '#3a7a52', BUILT); k.rect(x + a, y + b, w, 1, '#5aa878'); } const g = ((r * 7) % (q * 2 - 3)) - q + 2; if (r % 2) k.rect(x + g, y - q, 4, 2, '#6a5a4a', OPEN); else k.rect(x + g, y + q, 4, 2, '#6a5a4a', OPEN); }
  k.rect(x - 1, y - 9, 3, 11, '#d8a83c', BUILT); k.rect(x - 3, y - 11, 7, 3, '#d84a78', BUILT);
};
/** Krake: acht Arme, an jedem dreht sich eine Gondel. */
export const kraken: Ride = (k, x, y) => {
  k.disc(x, y, 30, '#2a2048', OPEN); k.hoop(x, y, 30, 1, '#8a68c8');
  ring(8, (a, i) => { const [c, s] = [Math.cos(a + 0.2), Math.sin(a + 0.2)]; for (let d = 6; d < 24; d++) { const b = Math.sin(d * 0.25) * 2; k.rect(x + c * d - s * b, y + s * d + c * b, 3, 3, d % 6 < 3 ? '#8a68c8' : '#a98ae0', BUILT); } k.shade(x + c * 24 - 2, y + s * 24 + 4, 9, 3); k.disc(Math.round(x + c * 24), Math.round(y + s * 24), 4, paint(i), BUILT); k.disc(Math.round(x + c * 24), Math.round(y + s * 24), 2, WHITE); });
  k.disc(x, y - 1, 8, '#8a68c8', BUILT); k.disc(x - 2, y - 4, 4, '#b99af0'); for (const s of [-3, 3]) { k.rect(x + s - 1, y - 2, 3, 3, '#ffffff'); k.rect(x + s, y - 1, 1, 2, '#1a1028'); }
};
/** Freifallturm: hoch, schmal, oben ein Stern. */
export const tower: Ride = (k, x, y) => {
  k.disc(x, y, 17, '#3a2450', OPEN); k.hoop(x, y, 17, 1, '#4aa8c8'); k.shade(x + 3, y - 2, 34, 6);
  for (let j = 0; j < 74; j++) { k.rect(x - 3, y - j, 6, 1, (j >> 2) % 2 ? '#4aa8c8' : '#2f6a88', BUILT); if (j % 8 === 0) k.rect(x - 3, y - j, 6, 1, '#dff6ff'); }
  k.rect(x - 5, y - 77, 10, 4, '#d84a78', BUILT); k.disc(x, y - 81, 3, '#ffd23c', BUILT); k.mark('drop', x, y - 66); k.mark('drop', x, y - 10);
};
/** Teetassen auf einer Drehscheibe. */
export const cups: Ride = (k, x, y) => {
  k.disc(x, y, 25, '#a8609c', OPEN); k.disc(x, y, 23, '#5c3a78', OPEN); k.hoop(x, y, 13, 1, '#8a5aa0');
  ring(7, (a, i) => { const [q, r] = [Math.round(x + Math.cos(a) * 15), Math.round(y + Math.sin(a) * 15)]; k.disc(q, r + 1, 6, WHITE, BUILT); k.disc(q, r, 5, paint(i), BUILT); k.disc(q, r, 3, '#4a2a3a'); k.rect(q + 5, r - 1, 3, 3, WHITE, BUILT); });
  k.drum(x, y + 1, 5, 5, WHITE, { dome: true }); k.rect(x - 1, y - 9, 3, 2, '#d84a78');
};
/** Schiffschaukel: Piratenschiff zwischen zwei Böcken. */
export const ship: Ride = (k, x, y) => {
  k.rect(x - 27, y - 5, 54, 24, '#3a2450', OPEN); k.shade(x - 20, y + 13, 44, 4);
  for (const s of [-1, 1]) { k.line(x, y - 32, x + s * 17, y + 14, 3, '#d8a83c', BUILT); k.line(x, y - 32, x + s * 10, y + 2, 1, '#ffe9a8'); }
  for (let j = 0; j < 9; j++) { const g = 23 - j * 1.3; k.rect(x - g, y + 1 + j, g * 2, 1, j < 2 ? '#d8a83c' : j % 3 ? '#8a4a38' : '#a85a42', BUILT); } for (const s of [-1, 1]) k.rect(x + s * 23 - 2, y - 5, 4, 7, '#a85a42', BUILT);
  for (let i = -16; i < 17; i += 5) k.rect(x + i, y - 1, 2, 3, paint(i)); k.disc(x, y - 32, 3, '#ffd23c', BUILT);
};
/** Riesenrutsche: Turm und fünf Bahnen. */
export const slide: Ride = (k, x, y) => {
  k.flat(x - 13, y - 14, 26, 9, 16, '#d84a78', { plain: true }); k.shade(x + 14, y - 4, 7, 30);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 30; j++) { const v = Math.sin(j * 0.42); k.rect(x - 13 + i * 5, y - 5 + j, 5, 1, tint(paint(i), 1.05 + v * 0.22), BUILT); k.rect(x - 13 + i * 5, y - 5 + j, 1, 1, WHITE); }
  k.rect(x - 14, y + 25, 28, 4, '#4a2a68', BUILT);
};
/** Fesselballon: hängt hoch über seinem Schatten. */
export const balloon: Ride = (k, x, y) => {
  k.disc(x + 10, y + 22, 15, '#1d1826', -1, 0.5); k.disc(x, y + 20, 5, '#8a6a4a', OPEN, 0.6);
  for (const s of [-6, 6]) k.line(x + s, y + 2, x, y + 20, 1, '#c8b090');
  for (let j = -20; j <= 20; j++) { const g = j < 6 ? Math.max(3, Math.sqrt(400 - j * j) * 0.95) : Math.max(4, 18 - (j - 6) * 0.95); for (let i = -Math.floor(g); i <= g; i++) { const c = paint(Math.floor(((i / g + 1) / 2) * 6)); k.rect(x + i, y - 14 + j, 1, 1, tint(c, 1.25 - ((i / g + 1) / 2) * 0.5), BUILT); } }
  k.rect(x - 11, y - 30, 5, 5, '#ffd8ee'); k.rect(x - 3, y + 9, 7, 5, '#a8784a', BUILT); k.rect(x - 1, y + 6, 3, 3, '#ffd23c');
};
/** Hüpfburg mit vier Türmen. */
export const castle: Ride = (k, x, y) => {
  k.rect(x - 22, y - 12, 44, 34, '#4a2a68', OPEN); k.rect(x - 18, y - 8, 36, 26, '#d84a78', BUILT); for (let i = -16; i < 16; i += 6) k.rect(x + i, y - 6, 2, 22, '#ff8ab0');
  for (const [a, b] of [[-18, -8], [18, -8], [-18, 17], [18, 17]] as const) k.drum(x + a, y + b, 5, 9, '#4aa8c8', { dome: true, wall: '#d8a83c' });
};
/** Kinderbahn: kleines Gleisoval um Bäume und einen Tunnel. */
export const rail: Ride = (k, x, y) => {
  const [a, b] = [38, 20];
  for (let t = 0; t < 6.29; t += 0.02) k.rect(x + Math.cos(t) * a - 2, y + Math.sin(t) * b - 2, 5, 5, '#4a3448', OPEN);
  for (let t = 0; t < 6.29; t += 0.012) for (const g of [-1.5, 1.5]) k.rect(x + Math.cos(t) * (a + g), y + Math.sin(t) * (b + g), 1, 1, '#c8a8c0');
  for (const [i, t] of [0.6, 0.85, 1.1, 1.35].entries()) { const [q, r] = [x + Math.cos(t) * a, y + Math.sin(t) * b]; k.rect(q - 4, r - 3, 8, 6, i ? paint(i) : '#d84a78', BUILT); k.rect(q - 2, r - 2, 4, 3, i ? '#3a1a4c' : '#ffd23c'); }
  k.disc(x - 18, Math.round(y - b + 4), 9, '#5a7a5a', BUILT, 0.8); k.disc(x - 20, Math.round(y - b + 1), 5, '#7a9a6a'); for (const [q, r] of [[0, 2], [9, -3], [-6, 6]] as const) k.tree(x + q, y + r, 4);
};
/** Wildwasserbahn: eine Rinne schlängelt sich vom Felsen hinunter. */
export function flume(k: Kit, pts: [number, number][]): void {
  const way: [number, number][] = [];
  k.curve(pts, (x, y) => { way.push([x, y]); });
  way.forEach(([x, y], i) => { if (i % 3 === 0) k.shade(x + 2, y + 6, 5, 3, 0.75); });
  for (const [x, y] of way) k.disc(x, y, 5, '#a8784a', BUILT);
  for (const [x, y] of way) k.disc(x, y, 3, '#2f7fc0', BUILT);
  way.forEach(([x, y], i) => { if (i % 5 === 0) k.rect(x - 1, y, 3, 1, '#a8e8ff'); });
  for (let i = 12; i < way.length; i += 46) { const [x, y] = way[i]!; k.rect(x - 4, y - 2, 9, 5, '#8a5a38', BUILT); k.rect(x - 2, y - 1, 2, 2, '#ffd23c'); k.rect(x + 1, y - 1, 2, 2, '#ff8ab0'); }
  const [x, y] = [Math.round(pts[0]![0]), Math.round(pts[0]![1])];
  k.shade(x + 6, y + 8, 26, 12); for (let r = 20; r > 2; r -= 1) k.disc(x - (20 - r) * 0.2, Math.round(y - (20 - r) * 0.8), r, tint('#7a6a80', 0.6 + (20 - r) * 0.04), BUILT, 0.75); k.rect(x - 3, y - 6, 6, 18, '#5fb8e8', BUILT); k.rect(x - 2, y - 6, 2, 18, '#dff6ff'); k.disc(x, y + 13, 7, '#dff6ff', BUILT, 0.5);
}
/** Freilichtbühne: Traversen, Lautsprecher und das Publikum im Halbkreis davor. */
export const stage: Ride = (k, x, y) => {
  k.shade(x - 34, y - 14, 74, 8); k.rect(x - 36, y - 34, 72, 20, '#2a1a40', BUILT); k.rect(x - 36, y - 36, 72, 3, '#a98ae0', BUILT); for (const s of [-36, 33]) k.rect(x + s, y - 36, 3, 26, '#8a68c8', BUILT);
  for (let i = -30; i < 32; i += 8) { k.rect(x + i, y - 33, 3, 2, i % 16 ? '#ff9ad8' : '#9fefff'); k.lamp(x + i, y - 22); }
  k.rect(x - 26, y - 14, 52, 4, '#5c3a78', BUILT); for (const s of [-32, 25]) { k.rect(x + s, y - 27, 7, 15, '#1a1028', BUILT); k.disc(x + s + 3, y - 23, 2, '#6a5a80'); k.disc(x + s + 3, y - 17, 2, '#6a5a80'); }
  for (const [i, c] of [[-14, '#ffd23c'], [0, '#ff5fc8'], [12, '#5fe3ff']] as const) { k.rect(x + i, y - 20, 3, 6, c); k.rect(x + i, y - 22, 3, 2, '#ffe0c8'); }
  for (let r = 14; r < 52; r += 5) for (let a = 0.35; a < 2.8; a += 4.2 / r) if (k.r() < 0.8) { const [q, t] = [x + Math.cos(a) * r * 1.15, y - 10 + Math.sin(a) * r]; if (k.free(q, t, 2, 2, OPEN)) { k.rect(q, t, 2, 3, paint(k.int(0, 4))); k.rect(q, t - 1, 2, 1, '#e8c8b0'); } }
};
/** Biergarten: lange Tische unter Lichterketten. */
export const garden: Ride = (k, x, y) => {
  k.rect(x - 40, y - 26, 80, 58, '#5a4038', OPEN); k.gable(x - 24, y - 20, 48, 12, 9, '#a85a38', true); for (let i = 0; i < 46; i += 4) k.rect(x - 23 + i, y - 8, 2, 2, i % 8 ? WHITE : '#d84a78');
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const [q, t] = [x - 36 + i * 19, y + r * 8]; k.rect(q, t, 15, 3, '#c8965a', BUILT); k.rect(q, t - 2, 15, 1, '#8a5a38'); k.rect(q, t + 4, 15, 1, '#8a5a38'); for (let j = 1; j < 14; j += 5) k.rect(q + j, t + 1, 1, 1, '#ffd23c'); }
  for (let i = -36; i < 40; i += 18) k.lamp(x + i, y + 13);
};
/** Zeltplatz: runde Zelte im Kreis ums Lagerfeuer. */
export const camp: Ride = (k, x, y) => {
  k.disc(x, y, 7, '#5a4038'); k.disc(x, y, 3, '#ff8a3a'); k.disc(x, y, 1, '#fff0b0'); k.lamp(x, y);
  ring(9, (a, i) => { const [q, r] = [Math.round(x + Math.cos(a) * 30), Math.round(y + Math.sin(a) * 19)]; if (k.free(q - 6, r - 5, 12, 11, OPEN)) { k.shade(q - 4, r + 4, 14, 3); k.gable(q - 5, r, 11, 7, 3, paint(i), false, { blind: true }); k.rect(q, r + 5, 1, 2, '#1a1028'); } });
};
/** Zirkuswagen im Bogen und die Koppel der Pferde. */
export const wagons: Ride = (k, x, y) => {
  k.rect(x - 24, y - 15, 48, 30, '#c8a88a'); k.rect(x - 23, y - 14, 46, 28, '#6a5a3a');
  for (const [i, c] of ['#ece0ea', '#a8704a', '#3a2a38', '#d8b080'].entries()) { const [q, r] = [x - 17 + i * 11, y - 6 + (i % 2) * 9]; k.shade(q + 1, r + 4, 7, 1); k.rect(q, r, 6, 4, c); k.rect(q + 5, r - 2, 3, 3, c); }
  for (let i = 0; i < 4; i++) { const q = x - 30 + i * 17; k.shade(q + 1, y + 28, 14, 2); k.rect(q, y + 20, 14, 8, paint(i), BUILT); k.rect(q, y + 20, 14, 2, WHITE); k.panes(q + 3, y + 24, 9, 2, 4); }
};
/** Essenswagen, Klappe offen, davor zwei Stehtische. */
export const trucks: Ride = (k, x, y) => {
  for (let i = -1; i < 2; i++) { const q = x + i * 24; k.shade(q - 8, y + 5, 20, 2); k.rect(q - 9, y - 5, 18, 10, paint(i + 4), BUILT); k.rect(q - 9, y - 5, 18, 2, WHITE); k.rect(q - 6, y + 1, 10, 3, '#ffe3a0', BUILT); k.rect(q - 7, y + 5, 12, 2, i ? '#d84a78' : '#4aa8c8', BUILT); k.disc(q - 5, y + 13, 2, WHITE, OPEN); k.disc(q + 5, y + 14, 2, WHITE, OPEN); k.lamp(q, y + 6); }
};

import { art, type Box, BUILT, type Kit, OPEN, ROAD, tint, WATER } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';

const BRICK = ['#8c4a42', '#7c3e40', '#96594a', '#713a46', '#86503c', '#8c4a42', '#5d4866'] as const;
const ROOFS = [
  BRICK,
  ['#a8643a', '#9a5a3a', '#b4744a', '#8c5038', '#a86a48'],
  ['#6a4a6a', '#7a4a5c', '#5d4866', '#845068', '#6e4258'],
  ['#a04c44', '#b05a4c', '#8c4040', '#a8604a', '#9a4a50'],
] as const;
const SLATE = ['#5f5a78', '#54627a', '#6a5568', '#4f5f70'] as const;
const OCHRE = ['#a8683c', '#94583e', '#b07a48'] as const;
const PRETZEL = art({ b: '#ffc26a', d: '#b8702e' }, '.bbb.bbb.', 'b...b...b', 'b..bdb..b', '.bb...bb.', '..bb.bb..', '...ddd...');
const REEL = art({ w: '#ffe9c4', k: '#3a1f30' }, '..www..', '.wkwkw.', 'wwwwwww', 'wkwkwkw', 'wwwwwww', '.wkwkw.', '..www..');
const CROSS = art({ r: '#ff4d4d' }, '..rrr..', '..rrr..', 'rrrrrrr', 'rrrrrrr', '..rrr..', '..rrr..');
const JOY = art({ r: '#ff5fc4', w: '#ffffff', k: '#4a2a68', y: '#ffd23c' }, '...rrr...', '...rwr...', '....w....', '....w....', '.kkkwkkk.', 'kykkkkkyk', 'kkkkkkkkk');
const STAR = art({ y: '#ffd98a' }, '...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.', 'y.....y');

/** Reihenhäuser rund um einen Hof: jedes anders breit, anders hoch, mit eigenem Dach. */
function terrace(k: Kit, b: Box, roofs: readonly string[] = BRICK): void {
  k.rect(b.x, b.y, b.w, b.h, '#5a3032');
  const row = (y: number, d: number) => {
    const across = k.r() < 0.6;
    for (let x = b.x + 1; x < b.x + b.w - 7; ) {
      let w = k.int(9, 17);
      if (b.x + b.w - 1 - x - w < 8) w = b.x + b.w - 1 - x;
      const h = k.int(5, 9);
      if (k.wet({ x: x - 1, y: y - h, w: w + 1, h: d + h + 2 })) { k.lawn({ x, y, w, h: d }); x += w; continue; }
      const roof = k.pick(roofs);
      if (k.r() < 0.12) k.flat(x, y, w - 1, d, h + 2, tint(roof, 0.85)); else k.gable(x, y, w - 1, d, h, roof, w < 11 ? false : across);
      if (k.r() < 0.35) k.chimney(x + k.int(2, Math.max(2, w - 6)), y - h + 3, 3);
      x += w;
    }
  };
  if (b.h < 34) { row(b.y + 7, b.h - 9); return; }
  const d = Math.min(15, Math.floor((b.h - 15) / 2));
  row(b.y + 7, d);
  // Hof mit Bäumen, manchmal gepflastert.
  const [top, low] = [b.y + 7 + d + 2, b.y + b.h - d - 9];
  if (low - top > 6) { k.lawn({ x: b.x + 2, y: top, w: b.w - 4, h: low - top }, k.r() < 0.6 ? k.plan.park : '#6a3c38'); for (let x = b.x + 7; x < b.x + b.w - 6; x += k.int(9, 16)) k.tree(x, (top + low) / 2, k.int(2, 3)); }
  row(b.y + b.h - d - 1, d);
}
/** Hinterhof: Werkstatt, Garagen, Wäscheleinen oder Beete, je nachdem, wie viel Platz ist. */
function court(k: Kit, y: Box): void {
  if (y.h < 6 || y.w < 8) return;
  k.rect(y.x, y.y, y.w, y.h, '#6a5a50');
  const g: Box = { x: y.x + 2, y: y.y + 2, w: y.w - 4, h: y.h - 4 };
  const [cx, cy] = [Math.round(y.x + y.w / 2), Math.round(y.y + y.h / 2)];
  const q = k.r();
  if (y.h > 26 && y.w > 22 && q < 0.45) { // Werkstatt mit Schornstein, davor Kisten
    k.saw(g.x + 1, g.y + 10, Math.min(g.w - 2, 30), 13, 8, '#8a6450', 8); k.chimney(g.x + g.w - 6, g.y + 8, 8);
    for (let i = 0; i < 4; i++) k.rect(g.x + 2 + i * 5, g.y + 27 + (i % 2) * 2, 3, 3, i % 2 ? '#c89a5c' : '#a8784a');
    return;
  }
  k.rect(g.x, g.y, g.w, g.h, k.plan.park);
  if (q < 0.7 && g.h > 8) { // Wäsche zwischen zwei Stangen, Baum daneben
    k.rect(g.x + 2, g.y + 3, g.w - 5, 1, '#c8b8a8'); for (let i = 0; i < (g.w - 9) / 4; i++) k.rect(g.x + 4 + i * 4, g.y + 4, 3, 3, ['#e8e0d8', '#6ab0d0', '#e88a7a'][i % 3]!);
    if (g.h > 14) { k.tree(cx, cy + 4, 4); if (g.h > 26) for (const d of [-1, 1]) k.tree(cx + d * (g.w / 2 - 5), g.y + g.h - 6, 3); }
  } else { // Gemeinschaftsgarten
    for (let i = 3; i < g.h - 3; i += 4) { k.rect(g.x + 2, g.y + i, (g.w >> 1) - 4, 2, i % 8 === 3 ? '#93a548' : '#5a3a28'); k.rect(cx + 2, g.y + i, (g.w >> 1) - 4, 2, i % 8 === 3 ? '#c8784a' : '#7a9a44'); }
    if (g.w > 14) k.rect(cx - 1, g.y, 2, g.h, '#9a7a50');
  }
}
/** Gründerzeit: ein geschlossener Block um einen Hof, alle Häuser unter einem Dach, die Ecken mit Türmchen. */
function closed(k: Kit, b: Box): void {
  const [x, y, w, h] = [b.x + 1, b.y + 11, b.w - 2, b.h - 12];
  if (w < 34 || h < 34) { terrace(k, b); return; }
  const roof = k.pick(k.r() < 0.6 ? SLATE : OCHRE);
  k.rect(b.x, b.y, b.w, b.h, '#5a3a40');
  k.gable(x, y, w, 11, 10, roof, true);
  k.gable(x, y + 11, 11, h - 22, 9, tint(roof, 0.94), false, { blind: true }); k.gable(x + w - 11, y + 11, 11, h - 22, 9, tint(roof, 0.94), false, { blind: true });
  court(k, { x: x + 12, y: y + 12, w: w - 24, h: h - 32 });
  k.gable(x, y + h - 11, w, 11, 10, roof, true);
  for (const cx of [x, x + w - 9]) k.hip(cx, y + h - 10, 9, 10, 13, tint(roof, 1.25));
  for (let i = 14; i < w - 12; i += 19) k.chimney(x + i, y - 8, 3);
}
/** Vorstadt: jedes Haus hat einen Zaun, einen Weg zur Straße und hinten den Garten mit Baum oder Beet. */
function gardens(k: Kit, b: Box, hold: Box[] = []): void {
  k.lawn(b);
  const n = Math.max(1, Math.floor(b.w / 29));
  const step = b.w / n;
  const rows = Math.max(1, Math.floor(b.h / 36));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const [x, y] = [Math.round(b.x + i * step), Math.round(b.y + (j * b.h) / rows)];
    const [w, h] = [Math.round(step), Math.round(b.h / rows)];
    if (hold.some((q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y)) continue;
    if (!k.free(x + 1, y + 1, w - 2, h - 2)) { if (k.wet({ x, y, w, h }) < 0.05) k.tree(x + w / 2, y + h / 2, 4); continue; }
    k.rect(x, y, 1, h, '#7a6a48'); k.rect(x, y + h - 1, w, 1, '#7a6a48');
    const hx = x + 4 + (i % 2) * Math.max(0, w - 25);
    k.rect(hx + 7, y + h - 9, 2, 9, '#a8805a');
    k.hip(hx, y + h - 20, 16, 11, 6, k.pick(BRICK));
    if (i % 3 === 1) for (let q = 0; q < 3; q++) k.rect(x + 4, y + 4 + q * 3, w - 9, 1, q % 2 ? '#8a9a4a' : '#5a3a28'); else k.tree(i % 2 ? x + 6 : x + w - 7, y + 7, 3);
  }
}

// Orte, die es nur einmal gibt
/** Schloss am Fluss: drei Flügel um den Ehrenhof, dahinter der Garten mit Buchsbeeten und Wasserbecken. */
function palace(k: Kit, b: Box): void {
  k.lawn(b, '#55642f');
  const [cx, w] = [Math.round(b.x + b.w / 2), Math.min(120, b.w - 8)];
  const top = b.y + 30;
  k.rect(cx - w / 2, b.y, w, 56, '#a8845a', OPEN);
  k.flat(cx - w / 2, top - 8, 14, 32, 12, '#b08a4c', { wall: '#6a4a44', plain: true }); k.flat(cx + w / 2 - 14, top - 8, 14, 32, 12, '#b08a4c', { wall: '#6a4a44', plain: true });
  k.hip(cx - w / 2 + 12, top - 8, w - 24, 13, 13, '#4f7a6c', { wall: '#6a4a44' });
  k.flat(cx - 8, top - 6, 16, 14, 19, '#c8a058', { wall: '#7a5648', plain: true }); k.drum(cx, top - 24, 6, 5, '#5a9080', { dome: true, wall: '#7a5648' }); k.rect(cx, top - 38, 1, 5, '#ffd27a');
  k.disc(cx, top + 18, 4, '#c8a890'); k.disc(cx, top + 18, 3, '#3f7f9c');
  // Garten: Beete spiegelbildlich um den Mittelweg
  const g: Box = { x: b.x + 4, y: b.y + 58, w: b.w - 8, h: b.h - 62 };
  // Zu beiden Seiten Park: Rundweg, Teich, Teehaus
  const side = cx - w / 2 - b.x;
  if (side > 60) for (const s of [-1, 1]) {
    const [x, y] = [Math.round(cx + s * (w / 2 + side / 2)), Math.round(b.y + 30)];
    for (let a = 0; a < 6.28; a += 0.03) k.rect(x + Math.cos(a) * side * 0.4, y + Math.sin(a) * 20, 2, 2, '#b89468');
    if (s < 0) { k.disc(x, y, 15, '#a8905a', -1, 0.6); k.disc(x, y, 13, '#2f6a88', -1, 0.6); k.rect(x - 4, y - 2, 3, 2, '#f4ece4'); k.rect(x + 3, y + 2, 3, 2, '#f4ece4'); } else k.tent(x, y, 8, '#c85a4a', '#f0dcc0', 8);
    for (let a = 0.3; a < 6.28; a += 0.62) k.tree(x + Math.cos(a) * (side * 0.4 + 6), y + Math.sin(a) * 26, 3);
  }
  if (g.h < 14) return;
  k.rect(cx - 2, g.y, 4, g.h, '#b89468');
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const x = cx + s * (16 + i * 23) - 9;
    if (x < g.x || x + 18 > g.x + g.w) continue;
    k.rect(x, g.y + 1, 18, Math.min(18, g.h - 2), '#b89468'); k.rect(x + 1, g.y + 2, 16, Math.min(16, g.h - 4), '#6f8a3c');
    k.rect(x + 4, g.y + 5, 10, Math.max(1, Math.min(10, g.h - 10)), i % 2 ? '#c85a6a' : '#d8a04a'); k.rect(x + 7, g.y + 8, 4, Math.max(1, Math.min(4, g.h - 14)), '#6f8a3c');
  }
  k.avenue(g.x, g.y + 24, cx - 4, g.y + 24, 9, 3); k.avenue(cx + 4, g.y + 24, g.x + g.w, g.y + 24, 9, 3);
}
/** Friedhof: Kapelle, Hauptweg, Grabreihen, ringsum Hecke. */
function graves(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#4a5a34'); k.lawn({ x: b.x + 1, y: b.y + 1, w: b.w - 2, h: b.h - 2 }, '#3f5230');
  k.rect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#3f5230');
  const cx = Math.round(b.x + b.w / 2);
  k.rect(cx - 1, b.y + 20, 3, b.h - 20, '#a8906a');
  const my = Math.round(b.y + 24 + (b.h - 24) / 2);
  k.rect(b.x + 1, my, b.w - 2, 3, '#a8906a');
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.tree(cx + s * b.w * 0.25, my + t * (b.h - 24) * 0.25, 5);
  for (let y = b.y + 27; y < b.y + b.h - 4; y += 9) for (let x = b.x + 5; x < b.x + b.w - 5; x += 6) if (Math.abs(x + 1 - cx) > 4 && Math.abs(y - my) > 4 && Math.abs(Math.abs(x - cx) - b.w * 0.25) + Math.abs(Math.abs(y - my) - (b.h - 24) * 0.25) > 11) { k.rect(x, y, 2, 3, '#b8b0b0'); k.rect(x, y + 3, 2, 1, '#2a3a22'); }
  k.gable(cx - 7, b.y + 12, 15, 11, 7, '#54627a', false, { wall: '#6a5a5c' }); k.rect(cx, b.y - 1, 1, 7, '#ffd27a'); k.rect(cx - 1, b.y + 1, 3, 1, '#ffd27a');
  k.avenue(b.x + 2, b.y + 5, cx - 10, b.y + 5, 8, 3); k.avenue(cx + 10, b.y + 5, b.x + b.w - 2, b.y + 5, 8, 3);
}
/** Schrebergärten: schmale Parzellen am Weg, jede mit Laube und Beeten. */
function allotments(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#8a6a48');
  const [n, m] = [Math.max(1, Math.round(b.w / 21)), Math.max(1, Math.round(b.h / 24))];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const [x, y] = [Math.round(b.x + (i * b.w) / n) + 1, Math.round(b.y + (j * b.h) / m) + 1];
    const [w, h] = [Math.round(b.w / n) - 2, Math.round(b.h / m) - 4];
    k.rect(x, y, w, h, k.pick(['#56682f', '#4c6030', '#5f6f34']));
    for (let q = 3; q < h - 2; q += 3) k.rect(x + w / 2 + 1, y + q, w / 2 - 3, 1, k.pick(['#5a3a28', '#93a548', '#c8784a']));
    k.gable(x + 2, y + 7, 7, 5, 4, k.pick(['#b85a48', '#4f8a80', '#c89a4c']), true, { blind: true }); k.rect(x + 4, y + 9, 1, 2, '#ffe3a0');
    if ((i + j) % 2) k.tree(x + 5, y + h - 3, 2);
  }
}
/** Schule mit Sportplatz: rote Laufbahn um den Rasen. */
function school(k: Kit, b: Box): void {
  k.square(b, '#7c5448');
  const [w, y] = [Math.min(b.w - 6, 58), b.y + 15];
  k.gable(b.x + 3, y, w, 11, 11, '#a8604a'); k.gable(b.x + 3, y + 8, 12, 14, 11, '#a8604a', false); k.flat(b.x + 3 + w / 2 - 4, y + 1, 9, 11, 17, '#d8b070', { plain: true });
  const f: Box = { x: b.x + 4, y: y + 24, w: b.w - 8, h: b.h - 41 };
  if (f.h > 17) {
    const r = Math.min(f.h / 2, 18);
    for (const [q, c] of [[0, '#b0503c'], [4, '#e8b090'], [5, '#4f7a3a']] as const) { k.disc(f.x + r, f.y + f.h / 2, r - q, c); k.disc(f.x + f.w - r, f.y + f.h / 2, r - q, c); k.rect(f.x + r, f.y + f.h / 2 - r + q, f.w - 2 * r, 2 * (r - q) + 1, c); }
    k.rect(f.x + f.w / 2, f.y + f.h / 2 - r + 6, 1, 2 * r - 11, '#cfe0b0'); k.hoop(Math.round(f.x + f.w / 2), Math.round(f.y + f.h / 2), 5, 1, '#cfe0b0');
  }
}
/** Depot: Gleisfächer, Wagenhalle und die Bahnen, die gerade Pause haben. */
function depot(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#5c4a4c', OPEN);
  const n = Math.max(2, Math.floor((b.h - 8) / 12));
  const hall = Math.min(56, Math.round(b.w * 0.45));
  for (let i = 0; i < n; i++) {
    const y = b.y + 14 + i * 12;
    if (y + 6 > b.y + b.h) break;
    k.rect(b.x + hall, y, b.w - hall, 1, '#c8a088'); k.rect(b.x + hall, y + 4, b.w - hall, 1, '#c8a088');
    for (let x = b.x + hall + 2 + (i % 3) * 7; x < b.x + b.w - 17; x += 18) if (k.r() < 0.7) { k.rect(x, y - 1, 16, 6, '#ffd27a'); k.rect(x + 1, y, 14, 4, i % 2 ? '#4fa8a0' : '#d8463a'); for (let q = 2; q < 15; q += 3) k.rect(x + q, y + 4, 1, 1, '#fff3b0'); }
  }
  k.saw(b.x + 3, b.y + 13, hall - 4, b.h - 17, 9, '#8a5a50', 11);
}
/** Brauerei: Sudhaus mit Kupferhauben, Malzturm, Fässer im Hof, Biergarten unter Kastanien. */
function brewery(k: Kit, b: Box): void {
  k.square(b, '#80543c');
  k.gable(b.x + 3, b.y + 17, Math.min(44, b.w - 8), 15, 13, '#9a4c3c', true); k.flat(b.x + 4, b.y + 11, 12, 12, 24, '#a8604a', { plain: true }); k.chimney(b.x + 34, b.y + 6, 16, '#8c4a42');
  for (let i = 0; i < 3; i++) if (i * 13 + 24 < b.w) { k.drum(b.x + 11 + i * 13, b.y + 43, 5, 5, '#e08a48', { dome: true, wall: '#8a4a34' }); k.rect(b.x + 11 + i * 13, b.y + 31, 1, 4, '#ffd8a0'); }
  for (let i = 0; i < 9; i++) k.disc(b.x + b.w - 12 + (i % 3) * 4, b.y + 38 + Math.floor(i / 3) * 5, 1, '#c8843c');
  for (let y = b.y + 56; y < b.y + b.h - 5; y += 9) for (let x = b.x + 6; x < b.x + b.w - 8; x += 12) { k.rect(x, y, 7, 2, '#e8c890'); if ((x + y) % 2) k.tree(x + 9, y + 3, 3); }
}
/** Mühle am Wasser. Das Rad dreht sich, sobald dort Licht ist. */
function mill(k: Kit, x: number, y: number): void {
  k.rect(x - 24, y - 6, 26, 22, '#7a6a58', OPEN);
  k.gable(x - 22, y, 21, 13, 12, '#8a6a3c', true, { wall: '#6a5a50' }); k.disc(x - 17, y + 15, 2, '#e8d8b0');
  k.mark('mill', x + 4, y + 5);
}
/** Windmühle auf dem Hügel zwischen Feldern. */
function windmill(k: Kit, b: Box): void {
  for (let i = 0, y = b.y; y < b.y + b.h; i++, y += 13) for (let j = 0, x = b.x; x < b.x + b.w; j++, x += 37) {
    const [w, h] = [Math.min(36, b.x + b.w - x), Math.min(12, b.y + b.h - y)];
    const c = ['#8a7a34', '#5f7a34', '#a88a3c', '#4f6a30'][(i * 3 + j) % 4]!;
    if (!k.free(x, y, w, h)) continue;
    k.rect(x, y, w, h, c); for (let q = 2; q < h; q += 3) k.rect(x, y + q, w, 1, tint(c, 0.8));
  }
  const [x, y] = [Math.round(b.x + b.w * 0.5), Math.round(b.y + b.h * 0.55)];
  k.disc(x, y + 4, 15, '#6a7a3a'); k.drum(x, y + 5, 7, 16, '#b0764a', { wall: '#d8c8b0', panes: true }); k.mark('vanes', x, y - 11);
}
/** Fußballplatz mit Tribüne und Flutlicht. */
function pitch(k: Kit, b: Box): void {
  const [w, h] = [Math.min(b.w - 8, 84), Math.min(b.h - 20, 50)];
  const [x, y] = [Math.round(b.x + (b.w - w) / 2), Math.round(b.y + (b.h - h) / 2 + 5)];
  k.lawn(b);
  k.flat(x + 6, y - 9, w - 12, 7, 6, '#b8503c', { plain: true });
  k.rect(x - 2, y - 1, w + 4, h + 3, '#a8604a', OPEN);
  for (let i = 0; i < w; i += 8) k.rect(x + i, y, Math.min(8, w - i), h, (i / 8) % 2 ? '#4f8a3c' : '#5a9844');
  const c = '#dff0c8';
  k.rect(x + 2, y + 2, w - 4, 1, c); k.rect(x + 2, y + h - 3, w - 4, 1, c); k.rect(x + 2, y + 2, 1, h - 4, c); k.rect(x + w - 3, y + 2, 1, h - 4, c); k.rect(x + w / 2, y + 2, 1, h - 4, c);
  k.hoop(Math.round(x + w / 2), Math.round(y + h / 2), 6, 1, c);
  for (const s of [0, 1]) { const gx = s ? x + w - 11 : x + 2; k.rect(gx, y + h / 2 - 8, 9, 1, c); k.rect(gx, y + h / 2 + 7, 9, 1, c); k.rect(s ? gx : gx + 8, y + h / 2 - 8, 1, 16, c); }
  for (const [a, d] of [[x - 4, y - 3], [x + w + 3, y - 3], [x - 4, y + h + 2], [x + w + 3, y + h + 2]] as const) { k.rect(a, d - 7, 1, 8, '#d8c8b0'); k.rect(a - 1, d - 9, 3, 2, '#fff8d8'); k.lamp(a, d); }
}
/** Flussbad: Becken mit Bahnen, Umkleiden, Liegewiese mit Handtüchern. */
function baths(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#d8b888', OPEN);
  k.flat(b.x + 2, b.y + 7, b.w - 4, 5, 5, '#3f8f9c', { plain: true });
  k.rect(b.x + 3, b.y + 16, b.w - 16, 15, '#e8f0f0'); k.rect(b.x + 4, b.y + 17, b.w - 18, 13, '#2f9fc8'); for (let i = 0; i < 3; i++) for (let x = 0; x < b.w - 20; x += 4) k.rect(b.x + 5 + x, b.y + 20 + i * 3, 2, 1, '#ffd8c8');
  for (let i = 0; i < 4; i++) { k.rect(b.x + b.w - 10, b.y + 15 + i * 4, 3, 2, ['#e8504a', '#ffd23c', '#5fb8d8', '#ffffff'][i]!); k.rect(b.x + b.w - 5, b.y + 16 + i * 4, 3, 2, ['#5fb8d8', '#ffffff', '#e8504a', '#ffd23c'][i]!); }
}
/** Bootshaus: offene Tore, davor liegen die Ruderboote auf Böcken. */
function boats(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#8a6a4c', OPEN);
  k.gable(b.x + 2, b.y + 8, b.w - 4, 9, 7, '#4f8a80', true, { wall: '#7a5a48' });
  for (let i = 0; i < 2; i++) { k.rect(b.x + 4, b.y + 19 + i * 4, b.w - 8, 2, i ? '#e8d0a8' : '#d8584a'); k.rect(b.x + 6, b.y + 20 + i * 4, b.w - 12, 1, '#4a2a28'); }
}
/** Kleine Plätze, jeder nur einmal. */
const NOOKS: ((k: Kit, b: Box, x: number, y: number) => void)[] = [
  (k, b, x, y) => { // Denkmal: Reiter auf dem Sockel
    k.square(b, '#8a5a48'); k.rect(x - 5, y - 1, 11, 7, '#a89a90'); k.shade(x + 6, y + 1, 4, 6); k.rect(x - 4, y - 6, 8, 3, '#5a9080'); k.rect(x - 4, y - 3, 1, 3, '#5a9080'); k.rect(x + 3, y - 3, 1, 3, '#5a9080'); k.rect(x + 3, y - 9, 2, 4, '#5a9080'); k.rect(x - 1, y - 10, 2, 5, '#7ab0a0');
    k.avenue(b.x + 2, b.y + 4, b.x + b.w - 2, b.y + 4); k.avenue(b.x + 2, b.y + b.h - 4, b.x + b.w - 2, b.y + b.h - 4); k.lamp(x - 9, y); k.lamp(x + 9, y);
  },
  (k, b, x, y) => { // Spielplatz: Sandkasten, Rutsche, Schaukel
    k.lawn(b); k.rect(x - 9, y - 1, 10, 8, '#d8b878'); k.rect(x - 9, y - 1, 10, 1, '#a87a48'); k.rect(x - 9, y + 6, 10, 1, '#a87a48'); k.line(x + 4, y - 7, x + 10, y + 3, 2, '#e85a4a'); k.rect(x + 3, y - 9, 3, 3, '#ffd23c');
    k.rect(x - 9, y - 10, 9, 1, '#5fb8d8'); for (const d of [-9, -1]) k.rect(x + d, y - 10, 1, 5, '#5fb8d8'); k.rect(x - 6, y - 6, 2, 1, '#e85a4a'); k.tree(b.x + 5, b.y + b.h - 5, 3); k.tree(b.x + b.w - 6, b.y + b.h - 5, 4);
  },
  (k, b, _, y) => { // Parkplatz
    k.rect(b.x, b.y, b.w, b.h, '#4e4048', OPEN);
    for (const y0 of [y - 11, y + 4]) for (let i = b.x + 3; i < b.x + b.w - 6; i += 6) { k.rect(i - 1, y0, 1, 8, '#c8b8b0'); if (k.r() < 0.75) { const c = k.pick(['#c8504a', '#4a8ab0', '#d8b04a', '#b8b0b8', '#5a9a6a']); k.rect(i + 1, y0 + 1, 3, 6, c); k.rect(i + 1, y0 + 3, 3, 1, '#241a28'); } }
  },
  (k, b, x, y) => { // Klostergarten: Kreuzgang um den Brunnen
    k.rect(b.x, b.y, b.w, b.h, '#6a4a40'); const s = Math.min(b.w, b.h - 6) >> 1; k.gable(x - s, y - s + 8, s * 2, 7, 6, '#9a5a48', true); k.gable(x - s, y + s - 6, s * 2, 7, 6, '#9a5a48', true); k.gable(x - s, y - s + 9, 7, s * 2 - 9, 6, '#905042', false, { blind: true }); k.gable(x + s - 7, y - s + 9, 7, s * 2 - 9, 6, '#905042', false, { blind: true });
    k.rect(x - 5, y - 2, 11, 7, '#5f7a38'); k.disc(x, y + 1, 2, '#6ab0c8');
  },
  (k, b, x, y) => { // Tennis
    k.lawn(b); const v = b.h > b.w; const [w, h] = v ? [18, Math.min(30, b.h - 4)] : [Math.min(30, b.w - 4), 18]; k.rect(x - w / 2, y - h / 2, w, h, '#c8643c', OPEN); k.rect(x - w / 2 + 3, y - h / 2 + 3, w - 6, 1, '#ffe8d8'); k.rect(x - w / 2 + 3, y + h / 2 - 4, w - 6, 1, '#ffe8d8'); k.rect(x - w / 2 + 3, y - h / 2 + 3, 1, h - 6, '#ffe8d8'); k.rect(x + w / 2 - 4, y - h / 2 + 3, 1, h - 6, '#ffe8d8'); if (v) k.rect(x - w / 2, y, w, 1, '#ffffff'); else k.rect(x, y - h / 2, 1, h, '#ffffff');
  },
  (k, b, x, y) => { // Synagoge mit Kuppel
    k.square(b, '#8a5a48'); k.flat(x - 10, y - 1, 20, 14, 11, '#b0845c', { plain: true, wall: '#7a5648' }); k.drum(x, y - 6, 7, 4, '#d8a04a', { dome: true, wall: '#8a6450' }); k.rect(x, y - 21, 1, 4, '#ffe9c4');
  },
  (k, b, x, y) => { // Theater: Säulen, roter Teppich
    k.square(b, '#8a5a48'); k.gable(x - 11, y - 6, 22, 13, 13, '#8a3c4c', false, { wall: '#e0c8a0', blind: true }); for (let i = 0; i < 5; i++) k.rect(x - 10 + i * 5, y - 4, 2, 11, '#fff1d6'); k.rect(x - 11, y - 6, 22, 2, '#ffd98a'); k.rect(x - 2, y + 7, 4, b.y + b.h - y - 7, '#c83a4a'); k.lamp(x - 8, y + 10); k.lamp(x + 8, y + 10);
  },
  (k, b, x, y) => { // Markthalle: Glasdach auf grünem Eisen
    k.square(b, '#7c5040'); const w = Math.min(b.w - 4, 40); k.flat(x - w / 2, y - 2, w, 16, 9, '#3f8a78', { plain: true }); for (let i = 2; i < w - 2; i += 4) k.rect(x - w / 2 + i, y - 10, 3, 14, '#a8e0d0'); k.rect(x - w / 2, y - 4, w, 2, '#3f8a78'); for (let i = 0; i < w - 4; i += 6) k.rect(x - w / 2 + i + 1, y + 16, 4, 2, i % 4 ? '#e8804a' : '#8ab84a');
  },
  (k, b, x, y) => { // Feuerwache: drei Tore, Schlauchturm
    k.rect(b.x, b.y, b.w, b.h, '#6a4a48', OPEN); k.flat(x - 13, y - 3, 26, 11, 10, '#a83c34', { plain: true, blind: true }); for (let i = 0; i < 3; i++) { k.rect(x - 11 + i * 8, y + 1, 6, 7, i === 1 ? '#ffd8a0' : '#e8e0d0'); } k.flat(x + 7, y - 7, 6, 8, 20, '#c04a3c', { plain: true }); k.rect(x - 3, y + 10, 6, 8, '#e8403a'); k.rect(x - 2, y + 12, 4, 1, '#bfe8ff');
  },
];

function build(k: Kit): void {
  const { w, h } = k;
  const even = (v: number) => Math.round(v / 2) * 2;
  // Der Fluss legt sich wie eine Schleife um die Altstadt.
  const bend: [number, number][] = [[-14, h * 0.93], [w * 0.16, h * 0.9], [w * 0.4, h * 0.97], [w * 0.62, h * 0.88], [w * 0.735, h * 0.66], [w * 0.765, h * 0.4], [w * 0.725, h * 0.18], [w * 0.8, -14]];
  k.river(bend, 27);
  const V = even(w * 0.29);
  const H = even(h * 0.44);
  const E = even(w * 0.86);
  k.street(false, H, 0, w, 10, false);
  k.street(true, V, 0, h, 10, false);
  k.street(true, E, 0, h, 6);
  k.street(false, even(h * 0.8), E, w, 6);
  // Die Altstadt liegt in ihrer Stadtmauer. Davor der grüne Wall, dann die Ringstraße.
  const [L, R, T, B] = [even(w * 0.115), even(w * 0.56), even(h * 0.2), even(h * 0.75)];
  k.street(false, T, L - 3, R + 3, 6); k.street(false, B, L - 3, R + 3, 6);
  k.street(true, L, T, B, 6); k.street(true, R, T, B, 6);
  k.street(true, L, 0, T, 6); k.street(true, R, 0, T, 6); k.street(false, B, 0, L, 6);
  const belt = w > 420 && h > 300 ? 13 : 4;
  const core: Box = { x: L + 3 + belt, y: T + 3 + belt, w: R - L - 6 - 2 * belt, h: B - T - 6 - 2 * belt };
  // Marktplatz mit Kirche und Rathaus, die Mitte von allem.
  const m: Box = { x: V + 5, y: H + 5, w: Math.min(118, Math.round(w * 0.2)), h: Math.min(74, Math.round(h * 0.23)) };
  const low = core.y + core.h;
  const far = core.x + core.w;
  k.street(true, m.x + m.w + 3, m.y - 4, low, 6);
  if (low - m.y - m.h > 20) k.street(false, m.y + m.h + 3, V, m.x + m.w + 6, 6);
  const old = { min: 23, max: 46, size: (d: number) => (d < 1 ? 4 : 3) };
  const wide = { min: 40, max: 62, size: (d: number) => (d < 2 ? 6 : 4) };
  const right = m.x + m.w + 6;
  const box = (x0: number, y0: number, x1: number, y1: number): Box => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  const cut = (b: Box, o: Parameters<Kit['split']>[1]) => (b.w > 14 && b.h > 14 ? k.split(b, o) : []);
  const blocks = [
    ...cut(box(core.x, core.y, V - 5, H - 5), old),
    ...cut(box(V + 5, core.y, far, H - 5), old),
    ...cut(box(core.x, H + 5, V - 5, low), old),
    ...cut(box(V + 5, m.y + m.h + 6, m.x + m.w, low), old),
    ...cut(box(right, H + 5, far, low), old),
  ];
  // Vor der Mauer: Gründerzeit im Norden, zwischen Ring und Fluss und im Westen.
  const outer = [
    ...cut(box(V + 5, 0, R - 3, T - 3), wide),
    ...cut(box(R + 3, 0, E - 3, H - 5), wide),
    ...cut(box(R + 3, H + 5, E - 3, h), wide),
    ...cut(box(0, H + 5, L - 3, B - 3), wide),
    ...cut(box(V + 5, B + 3, R + 3, h), wide),
  ];
  const west = cut(box(0, 0, L - 3, H - 5), { min: 60, max: 90, size: () => 4 });
  const north = box(L + 3, 0, V - 5, T - 3);
  const south = box(0, B + 3, V - 5, h * 0.885);
  const out = [box(E + 5, 0, w, H - 7), box(E + 5, H + 7, w, even(h * 0.8) - 5), box(E + 5, even(h * 0.8) + 5, w, h)];
  k.pave();
  k.square(m, '#8a5a44');
  if (belt > 4) wall(k, core, belt, V, H);

  // Zwölf Häuser suchen sich ihren Platz, bevor die Nachbarn kommen.
  const seat = (i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void, list = blocks) => {
    const b = k.seat(list, fx, fy, bw, bd);
    k.rect(b.x, b.y, b.w, b.h, '#6a3c38');
    todo.push(() => { k.avenue(b.x + 2, b.y + 4, b.x + b.w - 2, b.y + 4, 8); k.house(i, b.x + b.w / 2, b.y + b.h / 2, bw, bd, paint); });
  };
  const todo: (() => void)[] = [];
  seat(0, 0.1, 0.16, 32, 30, (x, y) => { // Bäckerei
    k.gable(x - 13, y - 2, 26, 14, 10, '#b06a3c'); k.stamp(x, y - 5, PRETZEL);
    for (let i = 0; i < 26; i += 2) k.rect(x - 13 + i, y + 12, 2, 3, i % 4 ? '#ff9440' : '#ffe9c4');
    k.chimney(x + 7, y - 10, 6);
  });
  seat(1, 0.42, 0.1, 48, 38, (x, y) => { // Wohnblock: drei Zeilen
    for (const d of [-10, 2, 14]) { k.flat(x - 21, y + d, 42, 6, 9, '#a88a5c', { plain: true }); for (let i = 0; i < 5; i++) k.rect(x - 18 + i * 9, y + d - 7, 3, 2, '#d8b070'); }
  }, outer);
  seat(2, 0.62, 0.14, 26, 26, (x, y) => { // Kiosk mit Schirmen
    k.disc(x, y, 10, '#7a5a40'); k.tent(x, y - 3, 7, '#59c07a', '#e8dcb8', 8); k.panes(x - 5, y + 5, 11, 3);
    for (const [a, b] of [[-9, 8], [9, 8], [9, -8]] as const) k.tent(x + a, y + b, 3, '#e06a5a', '#ffe9c4', 6);
  });
  seat(5, 0.6, 0.45, 40, 38, (x, y) => { // Hotel: Winkelbau mit Hof und Stern
    k.flat(x - 17, y - 8, 34, 11, 13, '#c0a878', { plain: true }); k.stamp(x + 8, y - 15, STAR); k.flat(x - 17, y + 3, 13, 14, 11, '#b09868', { plain: true });
    k.rect(x + 1, y + 7, 13, 8, '#3f8fb0'); k.rect(x + 3, y + 9, 6, 1, '#a8e8f4');
  });
  seat(6, 0.05, 0.56, 48, 44, (x, y) => { // Krankenhaus in Kreuzform
    k.flat(x - 21, y - 2, 42, 14, 11, '#b8aaa0', { plain: true }); k.flat(x - 7, y - 10, 14, 30, 13, '#c8bcb0', { plain: true });
    k.disc(x, y - 9, 6, '#f4ece4'); k.stamp(x, y - 9, CROSS);
    k.disc(x + 16, y - 14, 5, '#5a4a58'); k.hoop(x + 16, y - 14, 5, 1, '#ffd27a'); k.rect(x + 14, y - 16, 1, 5, '#ffffff'); k.rect(x + 18, y - 16, 1, 5, '#ffffff'); k.rect(x + 14, y - 14, 4, 1, '#ffffff');
  }, outer);
  seat(7, 0.12, 0.84, 34, 30, (x, y) => { // Spielhalle
    k.flat(x - 14, y - 1, 28, 14, 9, '#5a3a7a', { plain: true }); k.stamp(x, y - 3, JOY);
    for (let i = 0; i < 28; i += 3) { k.rect(x - 14 + i, y - 10, 2, 1, i % 2 ? '#ff5fc4' : '#5fe3ff'); k.rect(x - 14 + i, y + 3, 2, 1, i % 2 ? '#5fe3ff' : '#ff5fc4'); }
  });
  seat(8, 0.34, 0.86, 38, 38, (x, y) => { // Bürohaus: zwei Glastürme
    k.flat(x - 15, y - 2, 13, 16, 24, '#6f7f9c', { wall: '#2c3552' }); k.flat(x + 1, y + 4, 14, 12, 15, '#8494b0', { wall: '#2c3552' });
  }, outer);
  seat(11, 0.63, 0.8, 44, 44, (x, y) => { // Funkturm: Gittermast mit Schüsseln
    k.lawn({ x: x - 21, y: y - 21, w: 42, h: 42 }); k.disc(x, y + 8, 13, '#7a5a48', -1, 0.6);
    for (const s of [-1, 1]) k.line(x + s * 11, y + 14, x + s * 2, y - 14, 2, '#d85a4a');
    for (let j = 0; j < 7; j++) { const g = 10 - j * 1.4; k.line(x - g, y + 12 - j * 4, x + g - 1, y + 8 - j * 4, 1, j % 2 ? '#ffe9c4' : '#d85a4a'); }
    k.drum(x, y - 8, 7, 3, '#e8d8c0', { panes: true }); k.panes(x - 6, y - 7, 13, 3, 3);
    k.rect(x - 1, y - 32, 2, 18, '#ffe9c4'); for (let j = 0; j < 18; j += 6) k.rect(x - 1, y - 32 + j, 2, 3, '#ff4d4d');
    k.disc(x - 7, y + 2, 3, '#fff1d6'); k.disc(x + 7, y - 2, 3, '#fff1d6'); k.panes(x - 5, y + 14, 11, 5);
    k.mark('top', x, y - 32);
  }, outer);

  seat(10, 0.82, 0.93, 36, 36, (x, y) => { // Hochhaus
    k.flat(x - 14, y + 4, 28, 11, 5, '#8a6a64', { plain: true }); k.flat(x - 9, y - 1, 18, 12, 38, '#a8747c', { wall: '#3c2440' }); k.rect(x - 4, y - 37, 8, 6, '#6a4452'); k.rect(x - 1, y - 48, 1, 12, '#fff1d6'); k.mark('top', x - 1, y - 48);
  }, outer);

  // Die besonderen Orte bekommen die passenden Blöcke, der Rest wird Wohnhaus.
  const special = (list: Box[], fx: number, fy: number, minW: number, minH: number, paint: (k: Kit, b: Box) => void) => { const b = k.take(list, fx, fy, minW, minH); if (b) paint(k, b); };
  if (north.h > 34) graves(k, north); else gardens(k, north);
  if (south.h > 44) palace(k, south); else gardens(k, south);
  special(west, 0, 0, 40, 40, allotments);
  special(west, 0, 0.4, 40, 34, depot);
  special(outer, 0.66, 0.05, 44, 58, school);
  special(outer, 0.45, 0.85, 40, 40, brewery);
  NOOKS.forEach((paint, i) => {
    const [fx, fy] = [[0.42, 0.3], [0.6, 0.6], [0.2, 0.6], [0.2, 0.32], [0.66, 0.3], [0.48, 0.3], [0.33, 0.3], [0.22, 0.45], [0.36, 0.7]][i]!;
    special(blocks, fx!, fy!, 26, 26, (_, b) => paint(k, b, Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2)));
  });
  // Jede Ecke der Altstadt hat ihre eigenen Ziegel.
  for (const b of blocks) terrace(k, b, ROOFS[(b.x > V ? 1 : 0) + (b.y > H ? 2 : 0)]);
  const shore: Box[] = [];
  for (const b of [...west, ...outer]) {
    const wet = k.wet(b);
    // Am Ufer bleibt Wiese, damit man ans Wasser kommt.
    if (wet > 0.03) { k.lawn(b); shore.push(b); } else closed(k, b);
  }
  const sub = E + 3 + (w - E) / 2;
  const hold: Box[] = [{ x: sub - 25, y: h * 0.25 - 26, w: 50, h: 48 }, { x: sub - 24, y: h * 0.63 - 26, w: 48, h: 50 }];
  if (out[0]!.h > 90) { windmill(k, { ...out[0]!, h: Math.round(out[0]!.h * 0.42) }); gardens(k, { ...out[0]!, y: Math.round(out[0]!.h * 0.42) + 1, h: Math.round(out[0]!.h * 0.58) - 1 }, hold); } else gardens(k, out[0]!, hold);
  gardens(k, out[1]!, hold);
  // Um Kino und Altbau stehen Obstbäume in Reihen.
  if (out[0]!.w > 60) for (const q of hold) for (let y = q.y - 22; y < q.y + q.h + 24; y += 13) for (let x = E + 12; x < w - 6; x += 13) if (k.free(x - 4, y - 5, 8, 8) && (x < q.x - 6 || x > q.x + q.w + 6)) k.tree(x, y, 3);
  if (out[2]!.w > 70 && out[2]!.h > 70) pitch(k, out[2]!); else gardens(k, out[2]!);
  k.lawn(box(0, h * 0.885, V - 5, h));
  // Auf zwei Uferwiesen: das Flussbad und das Bootshaus.
  for (const [fx, fy, paint, sw, sh] of [[0.66, 0.78, baths, 46, 34], [0.72, 0.1, boats, 34, 26], [0.45, 0.93, boats, 34, 26]] as const) {
    let best: [number, number] | null = null;
    let cost = 1e9;
    for (const b of shore) for (let y = b.y + 2; y + sh < b.y + b.h - 1; y += 4) for (let x = b.x + 2; x + sw < b.x + b.w - 1; x += 4) {
      const d = Math.hypot(x - fx * w, y - fy * h);
      if (d < cost && k.free(x, y, sw, sh)) { cost = d; best = [x, y]; }
    }
    if (best && cost < w * 0.2) paint(k, { x: best[0], y: best[1], w: sw, h: sh });
  }
  banks(k, bend);
  for (const f of todo) f();

  // Vorstadt
  k.house(3, E + 3 + (w - E) / 2, h * 0.25, 46, 40, (x, y) => { // Kino: große Halle, vorn die Lichtwand
    k.flat(x - 20, y - 3, 40, 18, 12, '#7a3f58', { plain: true, blind: true }); k.rect(x - 13, y - 13, 26, 13, '#5a2c48'); k.stamp(x, y - 7, REEL);
    k.rect(x - 20, y + 4, 40, 2, '#ffe3a0'); k.rect(x - 14, y + 6, 28, 5, '#fff3d0'); for (let i = 0; i < 8; i++) k.rect(x - 12 + i * 3, y + 8, 2, 1, '#5a2c48'); k.panes(x - 18, y + 12, 38, 3);
  });
  k.house(4, E + 3 + (w - E) / 2, h * 0.63, 44, 42, (x, y) => { // Altbau: Gründerzeit rund um einen Hof
    k.hip(x - 18, y - 9, 36, 10, 9, '#a05a44'); k.gable(x - 18, y + 1, 10, 14, 9, '#96503e', false); k.gable(x + 8, y + 1, 10, 14, 9, '#96503e', false);
    k.lawn({ x: x - 8, y: y + 2, w: 16, h: 14 }, k.plan.park); k.tree(x, y + 10, 4);
  });
  market(k, m);
}

/** Stadtmauer mit Türmen, davor der Wall mit Bäumen und Spazierweg. An den Hauptstraßen stehen Tore. */
function wall(k: Kit, c: Box, belt: number, V: number, H: number): void {
  const [x0, y0, x1, y1] = [c.x - 4, c.y - 4, c.x + c.w + 2, c.y + c.h + 2];
  for (const b of [{ x: c.x - belt, y: c.y - belt, w: c.w + 2 * belt, h: belt - 1 }, { x: c.x - belt, y: c.y + c.h + 1, w: c.w + 2 * belt, h: belt - 1 }, { x: c.x - belt, y: c.y - 1, w: belt - 1, h: c.h + 2 }, { x: c.x + c.w + 1, y: c.y - 1, w: belt - 1, h: c.h + 2 }]) k.lawn(b);
  const stone = '#a08a7c';
  const put = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = k.at(x + i, y + j); if (q === ROAD || q === WATER) continue; k.rect(x + i, y + j, 1, 1, (w > h ? j === 0 && i % 4 < 2 : i === 0 && j % 4 < 2) ? '#d8c4b0' : j === h - 1 && w > h ? '#5a4848' : stone, BUILT); }
  };
  put(x0, y0, x1 - x0 + 3, 5); put(x0, y1, x1 - x0 + 3, 5); put(x0, y0, 3, y1 - y0); put(x1, y0, 3, y1 - y0);
  k.avenue(c.x - 4, y0 - 5, x1, y0 - 5, 11, 2); k.avenue(c.x - 4, y1 + 9, x1, y1 + 9, 11, 2);
  k.avenue(x0 - 5, y0 + 6, x0 - 5, y1, 11, 2); k.avenue(x1 + 7, y0 + 6, x1 + 7, y1, 11, 2);
  const tower = (x: number, y: number) => k.drum(x, y + 4, 5, 11, '#b0503c', { wall: '#7a6660', panes: true });
  for (const [x, y] of [[x0 + 1, y0], [x1 + 1, y0], [x0 + 1, y1], [x1 + 1, y1]] as const) tower(x, y);
  for (const y of [y0, y1]) for (const s of [-1, 1]) k.flat(V + s * 10 - 4, y - 3, 8, 9, 13, '#b0503c', { wall: '#7a6660', plain: true });
  for (const x of [x0, x1]) for (const s of [-1, 1]) k.flat(x - 3, H + s * 10 - 4, 9, 7, 12, '#b0503c', { wall: '#7a6660', plain: true });
}
/** Uferweg mit Weiden, Stege mit Ruderbooten, die Mühle. */
function banks(k: Kit, bend: [number, number][]): void {
  const pts: [number, number][] = [];
  k.curve(bend, (x, y) => { pts.push([x, y]); });
  pts.forEach(([x, y], i) => { if (i % 6 === 0) k.mark('ferry', x, y); });
  let last: [number, number] = [-99, -99];
  let n = 0;
  pts.forEach(([x, y], i) => {
    const q = pts[Math.min(pts.length - 1, i + 3)]!;
    const len = Math.hypot(q[0] - x, q[1] - y) || 1;
    const [nx, ny] = [-(q[1] - y) / len, (q[0] - x) / len];
    if (Math.hypot(x - last[0], y - last[1]) < 13) return;
    last = [x, y]; n++;
    for (const s of [-1, 1]) {
      const [a, b] = [Math.round(x + nx * 23 * s), Math.round(y + ny * 23 * s)];
      if (k.free(a - 3, b - 3, 6, 6)) k.tree(a, b, 3);
    }
    if (n % 9 === 4 && x > 20 && x < k.w - 20 && y > 20 && y < k.h - 20) {
      // Steg mit zwei Booten
      const [a, b] = [Math.round(x + nx * 9), Math.round(y + ny * 9)];
      if (k.at(a, b) === WATER) { k.line(x + nx * 15, y + ny * 15, a, b, 2, '#a8784a'); for (const s of [-1, 1]) { const [c, d] = [Math.round(a - ny * 5 * s), Math.round(b + nx * 5 * s)]; k.rect(c - 1, d - 2, 3, 5, '#e8d0a8'); k.rect(c, d - 1, 1, 3, '#8a4a34'); } }
    }
  });
  const at = pts.reduce((a, q) => (Math.abs(q[1] - k.h * 0.6) < Math.abs(a[1] - k.h * 0.6) ? q : a));
  if (k.w > 420 && k.h > 300) mill(k, Math.round(at[0]) - 16, Math.round(at[1]));
}

function market(k: Kit, m: Box): void {
  const [cx, cy] = [m.x + m.w / 2, m.y + m.h / 2];
  // Kirche mit Kreuzgrundriss und spitzem Turm
  const x = m.x + m.w - 50;
  const y = m.y + 24;
  k.rect(x - 4, y - 20, 52, 46, '#6c5a40'); k.lawn({ x: x - 4, y: y - 20, w: 52, h: 46 });
  k.gable(x + 24, y - 11, 11, 34, 13, '#4f7a6c', false, { wall: '#5a4a50' }); k.gable(x + 6, y, 38, 13, 13, '#4f7a6c', true, { wall: '#5a4a50' });
  k.drum(x + 44, y + 7, 6, 12, '#4f7a6c', { wall: '#5a4a50' });
  k.flat(x - 2, y - 1, 13, 14, 25, '#7a6a68', { wall: '#6a5a5c', plain: true }); k.hip(x - 2, y - 26, 13, 14, 0, '#5a9080', { blind: true }); k.rect(x + 4, y - 36, 1, 14, '#ffd27a'); k.rect(x + 2, y - 33, 5, 1, '#ffd27a');
  k.disc(x + 4, y - 7, 3, '#fff1d6'); k.rect(x + 4, y - 9, 1, 3, '#3a1f40'); k.rect(x + 4, y - 7, 2, 1, '#3a1f40');
  k.house(9, m.x + 25, m.y + m.h - 21, 46, 34, (a, b) => { // Rathaus: breite Front, Uhrturm in der Mitte
    k.hip(a - 20, b - 3, 40, 16, 11, '#a8764a'); k.flat(a - 5, b - 2, 10, 16, 21, '#c89a5c', { plain: true, wall: '#5a3a38' }); k.hip(a - 5, b - 23, 10, 10, 0, '#e0b060', { blind: true });
    k.disc(a, b - 3, 3, '#fff3d0'); k.rect(a, b - 5, 1, 3, '#3a1f40'); k.rect(a, b - 3, 2, 1, '#3a1f40'); k.rect(a, b - 32, 1, 8, '#fff1d6'); k.rect(a + 1, b - 32, 4, 2, '#ff6a5a');
    for (let i = 0; i < 6; i++) k.rect(a - 18 + i * 7, b + 13, 3, 3, '#d8a868');
  });
  // Brunnen und Marktstände
  const [bx, by] = [cx + 2, cy + 8];
  k.disc(bx, by, 7, '#b08a70'); k.disc(bx, by, 5, '#3f7f9c'); k.disc(bx, by, 2, '#c8a890'); k.rect(bx, by - 3, 1, 3, '#dff4ff');
  const cloth = ['#c85a4a', '#d8a04a', '#6a9a6a', '#7a6ab0'] as const;
  for (let i = 0; i < 7; i++) { const [sx, sy] = [m.x + 5 + i * 9, m.y + 6]; if (sx < x - 14) for (let j = 0; j < 7; j++) k.rect(sx + j, sy, 1, 5, j % 2 ? cloth[i % 4]! : '#f0dcc0'); }
  for (let i = 0; i < 5; i++) { const sx = m.x + m.w - 44 + i * 9; for (let j = 0; j < 7; j++) k.rect(sx + j, m.y + m.h - 8, 1, 5, j % 2 ? cloth[(i + 1) % 4]! : '#f0dcc0'); }
  for (const [a, b] of [[bx - 14, by - 8], [bx + 14, by - 8], [bx - 14, by + 12], [bx + 14, by + 12], [m.x + 6, m.y + 18], [m.x + m.w - 6, m.y + m.h - 14]] as const) k.lamp(a, b);
}

export const map: CityPlan = {
  seed: 11,
  zoom: 1.63,
  ground: '#6a3c38',
  main: '#f08a3e', road: '#d87a3a', alley: '#a85a34', kerb: '#5a3230', rail: '#e8a868', lane: '#ffc88a', node: '#ffe6c0',
  plaza: '#8a5444', wall: '#3a1f40', park: '#48572e', tree: '#6f7c38',
  windows: ['#9fefff', '#ffe3a0', '#ffc05a'],
  shadow: 9,
  water: { color: '#17345e', shore: '#a8603c', glint: '#ffb86a' },
  build,
};

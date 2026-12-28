import { type Box, BUILT, type Kit, OPEN, tint } from '../../view/mapkit';

/** Türme und Orte im Hochhausviertel. Jeden Ort gibt es genau einmal, x und y sind die Mitte des Blocks. */
export type Place = (k: Kit, b: Box, x: number, y: number) => void;
export type Free = (x: number, y: number, w: number, h: number) => boolean;
const NEON = ['#ff5f9a', '#ffd23c', '#5fe3ff', '#8aff9a', '#c08aff', '#ff8a4a'] as const;
const CARS = ['#d8606a', '#c8d8f0', '#e8b860', '#5a8ad0'] as const;
const BRICK = ['#8a6068', '#7a5a78', '#94705f', '#6f6480'] as const;
/** Dachfarbe und Wand gehören zusammen: Glas, Sandstein, schwarzes Glas, Türkis, Bronze. */
const SKIN = [['#54709e', '#1a2f60'], ['#a89888', '#4c465c'], ['#39425f', '#10162c'], ['#4a9098', '#154a5c'], ['#94705c', '#40303f'], ['#6480ac', '#223a6c']] as const;

const cab = (k: Kit, x: number, y: number, c: string, wide = true) => { k.rect(x, y, wide ? 6 : 3, wide ? 3 : 6, c, BUILT); k.rect(x + (wide ? 2 : 0), y + (wide ? 0 : 2), wide ? 2 : 3, wide ? 3 : 2, '#1a2444'); };
/** Wassertank auf Stelzen, wie auf alten Dächern. */
function tank(k: Kit, x: number, y: number): void { k.rect(x - 2, y - 2, 1, 4, '#2a2230'); k.rect(x + 2, y - 2, 1, 4, '#2a2230'); k.rect(x - 3, y - 7, 7, 5, '#a8785a', BUILT); k.rect(x - 2, y - 9, 5, 2, '#6a4a40', BUILT); }

/**
 * Ein Wolkenkratzer, x ist die linke Kante, foot der Fuß, h die Höhe der Fassade.
 * Acht Bauarten, damit eine Skyline entsteht und keine Reihe gleicher Kästen.
 */
export function sky(k: Kit, x: number, foot: number, w: number, d: number, h: number, kind: number, skin: number): void {
  [x, foot, w, d, h] = [x, foot, w, d, h].map(Math.round) as [number, number, number, number, number];
  const [roof, wall] = SKIN[skin % SKIN.length]!;
  const y = foot - d;
  const mid = x + (w >> 1);
  const top = y - h;
  if (h < 34 || w < 20) kind = kind % 2 ? 6 : 0;
  if (kind === 1) { // Stufenturm mit Nadel
    const steps = [[0, 0.5], [4, 0.76], [8, 0.92]] as const;
    for (const [s, f] of steps) k.flat(x + s, y - s * 0.4, w - s * 2, d - s * 0.6, h * f, tint(roof, 1 + s * 0.03), { plain: true, wall });
    const t = Math.round(y - 3 - h * 0.92); k.hip(mid - 4, t + 5, 8, 7, 6, tint(roof, 1.25), { blind: true }); k.rect(mid, t - 12, 1, 14, '#ffffff'); k.mark('top', mid, t - 12);
  } else if (kind === 2) { // Rundturm
    const r = Math.min(13, w >> 1); k.drum(mid, foot - r, r, h - 6, roof, { wall, panes: true }); k.disc(mid, foot - r - h + 6, r - 4, tint(roof, 0.7)); k.disc(mid, foot - r - h + 6, 3, '#dceaff');
  } else if (kind === 3) { // Kreuzstreben über der ganzen Fassade
    k.flat(x, y, w, d, h, roof, { plain: true, wall }); const c = tint(roof, 1.35); const n = Math.max(1, Math.round(h / w)); const s = h / n;
    for (let i = 0; i < n; i++) { k.line(x + 1, foot - h + i * s, x + w - 2, foot - h + (i + 1) * s, 1, c); k.line(x + w - 2, foot - h + i * s, x + 1, foot - h + (i + 1) * s, 1, c); k.rect(x, foot - h + i * s, w, 1, c); }
    for (const o of [5, w - 6]) k.rect(x + o, top - 9, 1, 14, '#eef5ff'); k.mark('top', x + 5, top - 9);
  } else if (kind === 4) { // schräges Dach
    k.flat(x, y, w, d, h - 12, roof, { plain: true, wall }); for (let i = 0; i < w; i++) { const g = Math.round((i / w) * 15); k.rect(x + i, foot - h + 12 - g, 1, g, wall, BUILT); k.rect(x + i, top + 13 - g, 1, d, tint(roof, 1.45 - (i / w) * 0.5), BUILT); }
  } else if (kind === 5) { // Geschossbänder
    k.flat(x, y, w, d, h, roof, { plain: true, wall: tint(roof, 0.8), blind: true }); for (let j = foot - h + 3; j < foot - 5; j += 5) { k.rect(x, j - 1, w - 1, 3, wall); k.panes(x + 1, j - 1, w - 2, 2, 3); }
    k.rect(x + 4, top + 4, w - 8, d - 8, '#3f9cc0'); k.rect(x + 5, top + 5, w - 14, 1, '#c8f0ff');
  } else if (kind === 6) { // alter Backsteinbau mit Wassertank
    const c = BRICK[skin % 4]!; k.flat(x, y, w, d, h, c, { plain: true, wall: tint(c, 0.42) }); k.rect(x, foot - h, w, 1, tint(c, 1.5)); tank(k, x + 7, top + 8); if (w > 22) { k.rect(x + w - 10, top + 5, 6, 4, tint(c, 0.7)); k.rect(x + w - 10, top + 5, 6, 1, tint(c, 1.3)); }
  } else if (kind === 7) { // Krone aus Licht
    k.flat(x, y, w, d, h, roof, { plain: true, wall }); for (let i = 0; i < 4; i++) { const l = x + 3 + i * 3; k.rect(l, top - 1 - i * 4, w - 6 - i * 6, d - 2 - i, i % 2 ? '#e8c878' : tint(roof, 1.3), BUILT); k.rect(l, top + d - 6 - i * 5, w - 6 - i * 6, 4, '#8a6a48', BUILT); for (let q = 2; q < w - 8 - i * 6; q += 3) k.rect(l + q, top + d - 5 - i * 5, 1, 2, '#ffe9b8'); } k.rect(mid, top - 24, 1, 12, '#ffe9b8'); k.mark('top', mid, top - 24);
  } else { // Glaskasten mit senkrechten Rippen, Dach mal Garten, mal Technik
    k.flat(x, y, w, d, h, roof, { plain: true, wall }); for (let i = x + 4; i < x + w - 2; i += 8) k.rect(i, foot - h + 1, 1, h - 1, tint(roof, 0.85));
    if (skin % 2) { k.rect(x + 3, top + 3, w - 6, d - 6, '#3a6a5c'); for (let i = x + 6; i < x + w - 4; i += 6) k.disc(i, top + (d >> 1), 2, '#5a9a78'); } else for (let i = x + 4; i < x + w - 6; i += 7) { k.rect(i, top + (d >> 1) - 2, 5, 5, '#3a4c84'); k.rect(i + 1, top + (d >> 1) - 1, 3, 3, '#1a2648'); }
  }
}
/** Dichter Büroblock: Türme Schulter an Schulter, hinten hoch, vorn niedriger. */
export function core(k: Kit, b: Box, free: Free, top = 1): void {
  if (b.w < 22 || b.h < 30) return;
  // In manchen Blöcken steht ein einziger Riese, um ihn herum bleibt es niedrig.
  if (top === 1 && b.w > 52 && b.h > 84 && k.r() < 0.45) {
    const w = k.int(32, 40); const x = b.x + (b.w - w) * (0.3 + k.r() * 0.4); const h = b.h - 34;
    if (free(x, b.y, w, b.h)) {
      sky(k, x, b.y + b.h - 6, w, 20, h, k.pick([0, 1, 3, 4, 5, 7]), k.int(0, 5));
      for (const [l, r] of [[b.x + 3, x - 4], [x + w + 4, b.x + b.w - 3]] as const) if (r - l > 19) { const u = Math.min(r - l, 32); if (free(l, b.y + b.h - 60, u, 56)) sky(k, l, b.y + b.h - 5, u, 15, k.int(18, 34), 6, k.int(0, 3)); }
      k.avenue(b.x + 4, b.y + 7, b.x + b.w - 4, b.y + 7, 11, 3); return;
    }
  }
  const rows = b.h > 74 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const foot = rows === 1 || r ? b.y + b.h - 5 : b.y + b.h * 0.56;
    const room = foot - b.y - 22;
    let last = -1;
    for (let x = b.x + 3 + k.int(0, 3); x < b.x + b.w - 20; ) {
      const w = Math.min(b.x + b.w - 3 - x, k.int(22, 36));
      const h = r ? Math.min(room, k.int(24, 58) * top) : room * (0.62 + k.r() * 0.38);
      const d = k.int(14, 18);
      let kind = k.int(0, 7); if (kind === last) kind = (kind + 3) % 8; last = kind;
      if (h > 8 && free(x, foot - d - h, w, h + d)) sky(k, x, foot, w, d, h, kind, k.int(0, 5));
      x += w + (k.r() < 0.25 ? k.int(12, 20) : k.int(2, 5));
    }
  }
}
/** Wohnblock: Backsteinhäuser rund um einen grünen Hof. */
export function homes(k: Kit, b: Box, free: Free): void {
  if (b.w < 40 || b.h < 50 || !free(b.x, b.y, b.w, b.h)) return core(k, b, free, 0.6);
  const c = k.pick(BRICK);
  k.lawn({ x: b.x, y: b.y, w: 0, h: 0 }); k.rect(b.x + 14, b.y + 26, b.w - 28, b.h - 48, '#2c5a58');
  const row = (y: number, h: number) => { let x = b.x + 3; while (x < b.x + b.w - 14) { const w = Math.min(b.x + b.w - 3 - x, k.int(16, 25)); const q = tint(c, 0.85 + k.r() * 0.35); k.flat(x, y, w, 13, h + k.int(-2, 4), q, { plain: true, wall: tint(q, 0.4) }); if (k.r() < 0.3) tank(k, x + 6, y - h + 6); x += w; } };
  row(b.y + 22, 14);
  for (const x of [b.x + 3, b.x + b.w - 16]) k.flat(x, b.y + 34, 13, b.h - 66, 13, tint(c, 0.95), { plain: true, blind: true, wall: tint(c, 0.4) });
  k.avenue(b.x + 20, b.y + b.h * 0.52, b.x + b.w - 20, b.y + b.h * 0.52, 10, 4); k.rect(b.x + b.w / 2 - 5, b.y + 42, 10, 6, '#c8a878');
  row(b.y + b.h - 19, 14);
}

/** Arena: rundes Dach mit Speichen, Leuchtband und Schlangen vor den Toren. */
export const arena: Place = (k, b, x, y) => {
  k.square(b, '#2c3e74', 6); const r = Math.min(52, b.w / 2 - 6, b.h / 2 - 10);
  k.drum(x, y + 4, r, 14, '#8a9cc8', { wall: '#1a2448', panes: true }); for (let a = 0; a < 6.28; a += 0.262) k.line(x, y - 10, x + Math.cos(a) * (r - 2), y - 10 + Math.sin(a) * (r - 2), 1, '#c8d8f8');
  k.disc(x, y - 10, Math.round(r * 0.36), '#5a6ca0'); k.hoop(x, y - 10, Math.round(r * 0.7), 1, '#c8d8f8'); k.disc(x, y - 10, 5, '#eef5ff');
  for (let a = 0.35; a < 2.8; a += 0.09) k.rect(x + Math.cos(a) * r - 2, y - 2 + Math.sin(a) * r, 4, 3, NEON[Math.floor(a * 3) % 6]!);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) k.rect(x + s * (r * 0.7 + i * 2.5), y + r * 0.86 + (i % 2), 1, 2, CARS[i % 4]!);
};
/** Leuchtreklamen: ein Platz, um den jede Wand ein Bildschirm ist. */
export const signs: Place = (k, b, x) => {
  k.square(b, '#3a3f6c', 5); const foot = b.y + b.h - 6;
  const screen = (l: number, t: number, w: number, h: number, i: number) => { const c = NEON[i % 6]!; k.rect(l - 1, t - 1, w + 2, h + 2, '#0a0e1c', BUILT); k.rect(l, t, w, h, tint(c, 0.75)); if (i % 3 === 0) for (let j = 2; j < h; j += 4) k.rect(l + 2, t + j, w - 4 - (j % 3) * 2, 2, tint(c, 1.4)); else if (i % 3 === 1) { k.disc(Math.round(l + w / 2), Math.round(t + h / 2), Math.max(2, Math.min(w, h) / 2 - 3), '#ffffff'); k.disc(Math.round(l + w / 2), Math.round(t + h / 2), Math.max(1, Math.min(w, h) / 2 - 5), c); } else for (let j = 0; j < w - 2; j += 4) k.rect(l + 1 + j, t + h - 2 - ((j * 7) % (h - 4)), 3, ((j * 7) % (h - 4)) + 1, '#ffffff'); k.lamp(l + w / 2, t + h / 2); };
  const back = b.y + b.h * 0.56; const n = Math.max(2, Math.floor((b.w - 6) / 34)); const w = (b.w - 8) / n;
  for (let i = 0; i < n; i++) { const h = Math.max(20, (back - b.y - 22) * (0.7 + ((i * 5) % 4) * 0.1)); const l = Math.round(b.x + 4 + i * w); k.flat(l, back - 15, w - 3, 15, h, '#4a5488', { plain: true, wall: '#161c38' }); const hh = Math.round(h * 0.3); screen(l + 3, Math.round(back - h + 4), Math.round(w - 9), hh, i); screen(l + 5, Math.round(back - h + hh + 9), Math.round(w - 13), Math.max(6, Math.round(h * 0.22)), i + 4); }
  for (let j = 0; j < 9; j++) k.rect(x - 14, foot - 26 + j * 2, 28, 2, j % 2 ? '#a83a48' : '#d8505c', BUILT); // die rote Treppe
  for (let i = 0; i < b.w / 3; i++) { const [q, r] = [b.x + 4 + k.r() * (b.w - 8), back + 4 + k.r() * (foot - back - 8)]; if (Math.abs(q - x) > 16) k.rect(q, r, 1, 2, k.pick(CARS)); }
  for (let i = 0; i < 4; i++) cab(k, b.x + 6 + i * 9, foot, '#ffd23c');
};
/** Neugotische Kirche, die zwischen den Türmen klein aussieht. */
export const minster: Place = (k, b, x, y) => {
  k.lawn(b); k.rect(x - 24, b.y + b.h - 18, 48, 14, '#5a688c', OPEN); const f = Math.min(b.y + b.h - 12, y + 40);
  k.gable(x - 11, f - 62, 22, 62, 14, '#8a98a8', false, { wall: '#4a4e68' }); k.gable(x - 27, f - 46, 54, 13, 11, '#8a98a8', true, { wall: '#4a4e68' });
  for (const s of [-15, 5]) { k.flat(x + s, f - 8, 10, 9, 34, '#a8b0c0', { plain: true, wall: '#5a5f7c', blind: true }); k.panes(x + s + 4, f - 28, 2, 18, 4, 6); k.hip(x + s, f - 42, 10, 9, 16, '#5f8a88', { blind: true }); k.rect(x + s + 5, f - 64, 1, 6, '#ffe9b8'); }
  k.disc(x, f - 14, 4, '#ffd98a'); k.disc(x, f - 14, 2, '#c86a8a'); k.rect(x - 2, f - 6, 4, 7, '#ffb86a');
  k.avenue(b.x + 5, b.y + 8, b.x + 5, b.y + b.h - 8, 11, 4); k.avenue(b.x + b.w - 6, b.y + 8, b.x + b.w - 6, b.y + b.h - 8, 11, 4);
};
/** Baustelle: Gerippe eines Turms, Baugrube und zwei Kräne. */
export const site: Place = (k, b, x, y) => {
  k.square(b, '#5a4c48', 5); for (let i = b.x; i < b.x + b.w; i += 6) k.rect(i, b.y + b.h - 2, 3, 2, '#ffb52e');
  const [l, foot] = [Math.round(x - 30), b.y + b.h - 10]; const h = Math.min(86, b.h - 40);
  k.shade(l + 34, foot - h * 0.4, 20, h * 0.5); k.rect(l, foot - h, 34, h, '#1a1c2c', BUILT);
  for (let j = 0; j <= h; j += 7) { k.rect(l, foot - j, 34, 2, j > h - 20 ? '#d8703c' : '#9aa0b0'); if (j % 14 === 0) k.rect(l + 5 + (j % 21), foot - j - 4, 2, 2, '#ffd98a'); } for (let i = 0; i <= 33; i += 11) k.rect(l + i, foot - h - (i % 2 ? 7 : 4), 2, h + 5, '#c8784a');
  for (let i = 0; i < 4; i++) k.rect(x + 14 + i * 2, y - 6 + i * 3, Math.max(8, b.w / 2 - 22 - i * 4), 28 - i * 6, tint('#4a3a36', 1 - i * 0.18), OPEN); cab(k, x + 24, y + 2, '#ffb52e');
  const crane = (cx: number, cy: number, tall: number, arm: number) => { k.shade(cx + 4, cy - 4, 20, 3); for (let j = 0; j < tall; j++) k.rect(cx - 1, cy - j, 4, 1, j % 4 < 2 ? '#ffb52e' : '#8a5a20', BUILT); const t = cy - tall; k.line(cx + 1, t - 7, cx + arm, t, 1, '#ffe08a', BUILT); k.rect(Math.min(cx - Math.sign(arm) * 12, cx + arm), t, Math.abs(arm) + 12, 2, '#ffb52e', BUILT); k.rect(cx - Math.sign(arm) * 12 - 2, t, 5, 6, '#8a94a8', BUILT); k.rect(cx + arm * 0.75, t + 2, 1, 16, '#eef5ff'); k.rect(cx + arm * 0.75 - 4, t + 18, 9, 2, '#d8703c', BUILT); k.mark('top', cx + arm, t); };
  crane(Math.round(l - 8), foot, h - 6, 46); crane(Math.round(b.x + b.w - 12), foot - 4, Math.min(66, b.h - 34), -40);
};
/** Museum als weiße Spirale, daneben ein Garten mit Skulpturen. */
export const spiral: Place = (k, b, _x, y) => {
  k.lawn(b); const [c, f] = [Math.round(b.x + Math.min(34, b.w * 0.36)), Math.round(y + 14)];
  for (let i = 0; i < 5; i++) { const r = 18 + i * 2; k.drum(c, f - i * 7, r, 5, i % 2 ? '#cfd8ea' : '#eef3ff', { wall: '#8a98b8' }); k.hoop(c, f - i * 7 - 1, r, 1, '#ffd98a'); } k.disc(c, f - 34, 12, '#7fb8d8'); for (let a = 0; a < 6.2; a += 0.785) k.line(c, f - 34, c + Math.cos(a) * 12, f - 34 + Math.sin(a) * 12, 1, '#eef3ff');
  const g = c + 36; k.avenue(b.x + 6, b.y + 6, b.x + b.w - 6, b.y + 6, 11, 4); k.rect(g, b.y + 14, Math.max(4, b.x + b.w - g - 6), b.h - 24, '#5a6c8c', OPEN);
  for (const [i, s] of ['#ff7a5a', '#ffd23c', '#5fe3c8', '#c08aff'].entries()) { const [q, r] = [g + 10 + (i % 2) * Math.max(14, (b.x + b.w - g) * 0.42), b.y + 24 + Math.floor(i / 2) * b.h * 0.42]; if (q > b.x + b.w - 10) continue; k.shade(q - 4, r + 6, 12, 2); if (i === 0) { k.disc(Math.round(q), Math.round(r), 5, s, BUILT); k.disc(Math.round(q), Math.round(r), 2, '#5a6c8c'); } else if (i === 1) { k.line(q - 5, r + 6, q, r - 7, 2, s, BUILT); k.line(q + 5, r + 6, q, r - 7, 2, s, BUILT); } else if (i === 2) for (let j = 0; j < 4; j++) k.rect(q - 4 + j, r + 4 - j * 4, 7, 3, s, BUILT); else { k.disc(Math.round(q), Math.round(r + 2), 5, s, BUILT); k.disc(Math.round(q + 2), Math.round(r - 5), 3, tint(s, 1.3), BUILT); } }
};
/** Klinik in Kreuzform. Nur hier landet der Hubschrauber. */
export const clinic: Place = (k, b, x, y) => {
  k.square(b, '#33508c', 6); const f = y + 18;
  k.flat(x - 34, f - 14, 68, 16, 24, '#b8c8e0', { plain: true, wall: '#3a4a70' }); k.flat(x - 13, f - 34, 26, 50, 30, '#cfdcf0', { plain: true, wall: '#3a4a70' });
  k.disc(x, f - 44, 11, '#3a5080'); k.hoop(x, f - 44, 11, 1, '#ffe9b8'); k.rect(x - 4, f - 49, 2, 11, '#ffffff'); k.rect(x + 3, f - 49, 2, 11, '#ffffff'); k.rect(x - 2, f - 45, 5, 2, '#ffffff');
  for (const s of [-26, 22]) { k.rect(x + s, f - 32, 5, 1, '#e8505c'); k.rect(x + s + 2, f - 34, 1, 5, '#e8505c'); k.rect(x + s - 1, f - 33, 7, 3, '#e8505c'); k.rect(x + s + 1, f - 35, 3, 7, '#e8505c'); }
  for (let i = 0; i < 3; i++) { const q = x + 18 + i * 9; k.rect(q, f + 8, 7, 4, '#ffffff', BUILT); k.rect(q, f + 10, 7, 1, '#e8505c'); k.rect(q + 5, f + 7, 1, 1, '#5fb0ff'); } k.avenue(b.x + 4, b.y + b.h - 6, b.x + b.w - 4, b.y + b.h - 6, 12, 3);
};
/** Baseballplatz im Käfig zwischen den Wohnblocks. */
export const diamond: Place = (k, b, x, y) => {
  k.lawn(b, '#2c6a54'); const r = Math.min(b.w, b.h) - 18; const [hx, hy] = [Math.round(x - r * 0.42), Math.round(y + r * 0.42)];
  for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) { const d = Math.hypot(i, j); if (d > r) continue; k.rect(hx + i, hy - j, 1, 1, d < r * 0.52 && !(i > 7 && j > 7 && i < r * 0.36 && j < r * 0.36) ? '#a87858' : (Math.floor((i + j) / 9) % 2 ? '#3a8060' : '#347658'), OPEN); }
  const s = r * 0.38; for (const [i, j] of [[0, 0], [s, 0], [s, s], [0, s]] as const) k.rect(hx + i, hy - j, 3, 3, '#ffffff'); k.line(hx + 1, hy, hx + r, hy, 1, '#eef5ff'); k.line(hx, hy, hx, hy - r, 1, '#eef5ff'); k.disc(Math.round(hx + s / 2), Math.round(hy - s / 2), 3, '#a87858');
  for (let j = 0; j < 4; j++) { k.rect(hx + 8, hy + 4 + j * 2, r * 0.6, 1, j % 2 ? '#8a9cc8' : '#5a6ca0', BUILT); } for (const [i, j] of [[-4, -r], [r, 3]] as const) { k.rect(hx + i, hy + j - 12, 2, 14, '#c8d8f8', BUILT); k.rect(hx + i - 3, hy + j - 14, 8, 3, '#fff6d8', BUILT); k.lamp(hx + i, hy + j - 12); }
};
/** Marktgasse mit Tor und Laternen, quer durch den Block. */
export const lanterns: Place = (k, b, x) => {
  k.square(b, '#4a3a5c', 5); const n = Math.max(2, Math.floor(b.h / 34));
  for (let j = 0; j < n; j++) for (const s of [0, 1]) { const w = b.w / 2 - 14; const [l, t] = [s ? x + 10 : b.x + 4, b.y + 20 + (j * (b.h - 12)) / n]; k.hip(l - 1, t - 2, w + 2, 12, 10, j % 2 ? '#3f8a80' : '#a84a50', { wall: '#3c2440' }); for (let i = 4; i < w - 8; i += 14) { k.rect(l + i, t + 9, 9, 3, NEON[(j * 3 + s + i) % 6]!); } }
  for (let y = b.y + 18; y < b.y + b.h - 18; y += 13) { k.rect(x - 9, y - 1, 19, 1, '#7a5a6a'); for (let i = -7; i <= 7; i += 7) { k.disc(x + i, y + 1, 2, '#ff6a4a'); k.rect(x + i, y, 1, 1, '#ffe08a'); } k.lamp(x, y); }
  const f = b.y + b.h - 5; for (const s of [-10, 8]) k.rect(x + s, f - 14, 3, 14, '#c8404a', BUILT); k.rect(x - 14, f - 18, 29, 4, '#3f8a80', BUILT); k.rect(x - 11, f - 21, 23, 3, '#5fb0a0', BUILT); k.rect(x - 16, f - 19, 3, 2, '#ffd23c'); k.rect(x + 14, f - 19, 3, 2, '#ffd23c');
};
/** Bibliothek mit Säulen und zwei Löwen, dahinter eine Wiese voller Stühle. */
export const library: Place = (k, b, x) => {
  k.lawn(b, '#2f6458'); const f = b.y + b.h - 14; const w = Math.min(b.w - 14, 84);
  k.rect(x - w / 2 - 3, f - 4, w + 6, 16, '#7a86a8', OPEN); k.flat(x - w / 2, f - 22, w, 22, 17, '#c8c0b8', { plain: true, blind: true, wall: '#5a566c' }); k.rect(x - w / 2 + 5, f - 34, w - 10, 12, '#8fa8b8'); for (let i = 6; i < w - 6; i += 6) k.rect(x - w / 2 + i, f - 34, 1, 12, '#dfe8f0');
  for (let i = 3; i < w - 3; i += 7) { k.rect(x - w / 2 + i, f - 16, 3, 15, '#efe6dc'); k.panes(x - w / 2 + i + 4, f - 13, 2, 9, 4); } for (let j = 0; j < 4; j++) k.rect(x - 16 + j, f + j * 2, 32 - j * 2, 1, '#dfe4f0');
  for (const s of [-24, 19]) { k.rect(x + s, f + 4, 6, 3, '#a8a0a0', BUILT); k.rect(x + s + 1, f + 1, 5, 3, '#e8dcc8', BUILT); k.rect(x + s + 4, f - 1, 3, 3, '#e8dcc8', BUILT); }
  const back = f - 46; for (let y = b.y + 12; y < back - 6; y += 9) for (let i = b.x + 14; i < b.x + b.w - 14; i += 9) { k.rect(i, y, 2, 2, '#a8c8b8'); if ((i + y) % 4 < 2) k.rect(i + 3, y, 2, 2, '#d8606a'); } k.avenue(b.x + 5, b.y + 5, b.x + b.w - 5, b.y + 5, 10, 4); k.avenue(b.x + 5, b.y + 12, b.x + 5, back, 10, 4); k.avenue(b.x + b.w - 5, b.y + 12, b.x + b.w - 5, back, 10, 4);
};
/** Parkhaus: eine Rampe schraubt sich hinauf, oben stehen die Wagen offen. */
export const garage: Place = (k, b, x, y) => {
  k.square(b, '#2c3e74', 6); const [w, d] = [Math.min(b.w - 40, 70), Math.min(b.h - 34, 60)]; const l = x - w / 2 - 12; const t = y - d / 2 + 8;
  k.flat(l, t, w, d, 18, '#4a5678', { plain: true, blind: true, wall: '#10162c' }); for (let j = 0; j < 3; j++) k.rect(l, t + d - 17 + j * 6, w, 2, '#8a98c0');
  for (let r = 0; r < Math.floor(d / 20); r++) for (let i = 4; i < w - 5; i += 6) { k.rect(l + i - 1, t - 15 + r * 20, 1, 8, '#a8b8e0'); if (k.r() < 0.7) cab(k, l + i + 1, t - 14 + r * 20, k.pick(CARS), false); }
  const c = Math.round(l + w + 13); for (let i = 0; i < 5; i++) { k.disc(c, Math.round(y + 14 - i * 5), 13, '#10162c', BUILT); k.disc(c, Math.round(y + 12 - i * 5), 13, '#8a98c0', BUILT); k.disc(c, Math.round(y + 12 - i * 5), 11, '#4a5678', BUILT); } k.disc(c, Math.round(y - 8), 5, '#10162c');
};
/** Der große Park: Rundweg, See mit Brücke, Wiese, Freilichtbühne, Eisbahn und ein kleines Schloss auf dem Fels. */
export const park = (k: Kit, b: Box) => {
  k.lawn(b);
  const at = (u: number, v: number): [number, number] => [b.x + u * b.w, b.y + v * b.h];
  const path = (...pts: [number, number][]) => k.curve(pts.map(([u, v]) => at(u, v)), (q, r) => { if (k.at(q, r) !== 2) k.rect(q - 1, r - 1, 4, 4, '#6a7a94', OPEN); });
  const lake = [at(0.36, 0.4), at(0.45, 0.3), at(0.56, 0.42), at(0.66, 0.34)]; k.river(lake, Math.min(56, b.h * 0.2));
  path([0.08, 0.1], [0.5, 0.06], [0.92, 0.1], [0.95, 0.5], [0.92, 0.9], [0.5, 0.94], [0.08, 0.9], [0.05, 0.5], [0.08, 0.1]); path([-0.01, 0.6], [0.2, 0.62], [0.5, 0.66], [0.8, 0.6], [1.01, 0.66]); path([0.5, 0.66], [0.52, 0.82], [0.5, 1.01]);
  const [w1, w2] = [at(0.3, 0.8), at(0.78, 0.8)].map((p) => p.map(Math.round) as [number, number]) as [[number, number], [number, number]]; const r = Math.round(Math.min(b.w * 0.11, b.h * 0.1));
  k.disc(...w1, r * 1.6, '#3a7a64', OPEN, 0.62); for (let i = 0; i < 11; i++) { const [q, t] = [w1[0] + Math.cos(i * 2.4) * r * (0.3 + (i % 4) * 0.3), w1[1] + Math.sin(i * 2.4) * r * (0.2 + (i % 4) * 0.18)]; k.rect(q, t, 4, 3, CARS[i % 4]!); k.rect(q + 1, t + 1, 1, 1, '#ffffff'); } // Liegewiese
  k.disc(...w2, r + 3, '#8a9cc8', OPEN, 0.7); k.disc(...w2, r + 1, '#cfeaff', OPEN, 0.7); for (let i = 0; i < 12; i++) k.rect(w2[0] + Math.cos(i * 0.52) * r * 0.66, w2[1] + Math.sin(i * 0.52) * r * 0.44, 1, 2, CARS[i % 4]!); k.lamp(...w2); // Eisbahn
  if (b.w > 180) {
    const [sx, sy] = at(0.2, 0.28).map(Math.round) as [number, number]; for (let i = 0; i < 7; i++) for (let a = 0.3; a < 2.85; a += 0.05) k.rect(sx + Math.cos(a) * (12 + i * 3), sy + Math.sin(a) * (9 + i * 2.4), 2, 1, i % 2 ? '#8a9cc8' : '#5a6ca0', OPEN); k.disc(sx, sy, 9, '#dfe8ff', BUILT, 0.7); k.disc(sx, sy + 2, 6, '#3a3f6c', BUILT, 0.6); // Bühne
    const [cx, cy] = at(0.82, 0.32).map(Math.round) as [number, number]; k.disc(cx, cy + 6, 17, '#5a6070', BUILT, 0.6); k.disc(cx - 3, cy + 3, 12, '#7a8090', BUILT, 0.6); k.flat(cx - 10, cy - 2, 18, 9, 9, '#a8a8b0', { plain: true, wall: '#4a4a60' }); k.drum(cx + 8, cy + 4, 4, 16, '#a8a8b0'); k.hip(cx + 4, cy - 14, 9, 7, 7, '#5f8a88', { blind: true }); // Schloss
  }
  const [q, t] = at(0.505, 0.36); for (let i = -22; i <= 22; i++) k.rect(q + i * 0.35, t + i * 1.1, 6, 2, Math.abs(i) % 3 ? '#c8b8a0' : '#8a7a6a', BUILT);
  for (let i = 0; i < 4; i++) { const [u, v] = at(0.4 + i * 0.075, 0.385 + (i % 2) * 0.03); if (k.at(u, v) === 2) { k.rect(u, v, 6, 3, '#d8a878'); k.rect(u + 2, v + 1, 2, 1, '#5a3a2a'); } }
  // Bäume als Saum und als Wäldchen am Wasser, die Mitte bleibt frei.
  for (const v of [0.018, 0.982]) { const [c, d] = [at(0.01, v), at(0.99, v)]; k.avenue(...c, ...d, 11, 5); } for (const u of [0.012, 0.988]) { const [c, d] = [at(u, 0.05), at(u, 0.95)]; k.avenue(...c, ...d, 11, 5); }
  for (const [u, v, n] of [[0.36, 0.2, 13], [0.64, 0.2, 15], [0.52, 0.52, 13], [0.12, 0.72, 11], [0.9, 0.7, 9], [0.62, 0.82, 8]] as const) { const [c, d] = at(u, v); for (let i = 0; i < n; i++) { const g = Math.sqrt(i) * 7; const [m, o] = [c + Math.cos(i * 2.4) * g * 1.4, d + Math.sin(i * 2.4) * g * 0.8]; if (k.free(m - 4, o - 4, 8, 8)) k.tree(m, o, 5 + (i % 2)); } }
};

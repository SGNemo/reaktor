import { art, type Box, BUILT, type Kit, tint } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';

const GLASS = ['#54709e', '#48639a', '#6480ac', '#5a6496', '#4a7090'] as const;
const WALLS = ['#1a2f60', '#223a6c', '#1c2a58'] as const;
const CUP = art({ w: '#ffe9d0', s: '#c9b8a8' }, '..s.s....', '.s.s.....', 'wwwwwww..', 'wwwwwwwww', 'wwwwwww.w', 'wwwwwwww.', '.wwwww...');
const COIN = art({ y: '#ffd98a', k: '#5a4a20' }, '..yyy..', '.ykkky.', 'yyk..yy', 'yykkkyy', 'yy..kyy', '.ykkky.', '..yyy..');
const PARK = art({ w: '#eef5ff', b: '#3a5ab0' }, 'bbbbbbb', 'bwwwwbb', 'bwbbbwb', 'bwwwwbb', 'bwbbbbb', 'bwbbbbb', 'bbbbbbb');
const BOOK = art({ w: '#fff1d0', k: '#8a7a5a' }, '.www.www.', 'wkkw.wkkw', 'wwwwwwwww', 'wkkw.wkkw', 'wwwwwwwww', '.www.www.');
const SHIELD = art({ b: '#8fc7ff', w: '#ffffff' }, 'bbbbbbb', 'bbwwwbb', 'bwwwwwb', 'bbwwwbb', '.bbwbb.', '..bbb..', '...b...');
const BAG = art({ p: '#ff7ab8', w: '#ffe0f0' }, '..www..', '.w...w.', 'ppppppp', 'ppppppp', 'ppwwwpp', 'ppppppp', 'ppppppp');
const CHART = art({ y: '#ffe14a', g: '#59ffa8' }, '......y..', 'g....y.y.', 'g.g.y...y', 'g.gy..g..', 'g.g.g.g.g', 'g.g.g.g.g');
const STAR = art({ y: '#ffd98a' }, 'y..y..y..y', '..........', 'yy.yy.yy.y');

/** Dach eines Turms: jedes erzählt etwas anderes. */
function roof(k: Kit, x: number, y: number, w: number, d: number, kind: number): void {
  const [cx, cy] = [x + (w >> 1), y + (d >> 1)];
  if (kind === 0 && w > 15 && d > 12) { k.disc(cx, cy, 6, '#3a5080'); k.hoop(cx, cy, 6, 1, '#dceaff'); k.rect(cx - 2, cy - 3, 1, 6, '#ffffff'); k.rect(cx + 2, cy - 3, 1, 6, '#ffffff'); k.rect(cx - 1, cy, 3, 1, '#ffffff'); }
  else if (kind === 1 && w > 15) { k.rect(cx - 7, cy - 3, 10, 6, '#3f9cc0'); k.rect(cx - 5, cy - 2, 4, 1, '#c8f0ff'); for (let i = 0; i < 3; i++) k.rect(cx + 5, cy - 3 + i * 2, 3, 1, '#d89878'); }
  else if (kind === 2) { k.lawn({ x: -9, y: -9, w: 0, h: 0 }); k.rect(x + 3, y + 3, w - 6, d - 6, '#3a6a5c'); for (let i = x + 5; i < x + w - 4; i += 6) { k.disc(i, cy, 2, '#5a9a78'); k.rect(i - 1, cy - 2, 1, 1, '#9ad8a8'); } }
  else if (kind === 3) { k.rect(cx - 4, cy - 3, 8, 6, '#8ca6d4'); k.rect(cx - 2, cy - 5, 4, 4, '#b8cef0'); k.rect(cx, cy - 16, 1, 12, '#ffffff'); k.mark('top', cx, cy - 16); return; }
  else for (let i = x + 4; i < x + w - 6; i += 7) { k.rect(i, cy - 2, 5, 5, '#3a4c84'); k.rect(i + 1, cy - 1, 3, 3, '#1a2648'); k.rect(i + 2, cy, 1, 1, '#c9d8ff'); }
  if (w > 12) k.mark('top', x + w - 2, y + 1);
}
/** Wolkenkratzer: die Fassade ist so wichtig wie das Dach. */
function tower(k: Kit, x: number, y: number, w: number, d: number, h: number, kind: number, c: string): void {
  k.flat(x, y, w, d, h, c, { plain: true, wall: k.pick(WALLS) });
  for (let i = x + 4; i < x + w - 2; i += 8) k.rect(i, y + d - h + 1, 1, h - 1, tint(c, 0.85));
  roof(k, Math.round(x), Math.round(y - h), Math.round(w), Math.round(d), kind);
}
type Free = (x: number, y: number, w: number, h: number) => boolean;
/** Füllt ein Stück Block: mal ein Riese über die ganze Tiefe, mal zwei kleinere hintereinander, mal ein Platz mit Brunnen. */
function plot(k: Kit, b: Box, free: Free): void {
  if (b.w < 22 || b.h < 26) return;
  const n = Math.max(1, Math.round(b.w / 43));
  const cell = b.w / n;
  const open = n > 1 && k.r() < 0.55 ? k.int(0, n - 1) : -1;
  for (let i = 0; i < n; i++) {
    const w = Math.min(cell - 7, k.int(25, 36));
    const x = Math.round(b.x + i * cell + (cell - w) / 2);
    if (i === open) {
      const [cx, cy] = [x + w / 2, b.y + b.h * 0.45];
      k.lawn({ x: x - 2, y: b.y + 3, w: w + 4, h: b.h - 8 });
      k.disc(cx, cy, 9, '#8aa0cc'); k.disc(cx, cy, 7, '#3f7fa8'); k.disc(cx, cy, 2, '#dff4ff');
      k.avenue(x + 2, b.y + 8, x + w, b.y + 8, 9, 3); k.avenue(x + 2, b.y + b.h - 10, x + w, b.y + b.h - 10, 9, 3);
      continue;
    }
    // Von hinten nach vorn, damit der vordere Turm den hinteren verdeckt.
    const tall = b.h > 74 && k.r() < 0.5;
    const list: [number, number][] = b.h < 74 ? [[b.y + b.h - 4, b.h - 30]] : tall ? [[b.y + b.h - 4, Math.min(b.h - 30, k.int(56, 74))]] : [[b.y + b.h * 0.48, b.h * 0.48 - 24], [b.y + b.h - 4, b.h * 0.5 - k.int(26, 32)]];
    for (const [foot, h] of list) {
      const d = k.int(14, 19);
      if (h < 6 || !free(x, foot - d - h, w, h + d)) continue;
      const q = k.r();
      if (q < 0.18 && w > 24 && h > 18) { k.drum(x + w / 2, foot - 12, 12, h - 4, '#6a88b8', { wall: '#1f376c', panes: true }); k.disc(x + w / 2, foot - 8 - h, 8, '#3a4c84'); k.mark('top', Math.round(x + w / 2), Math.round(foot - 8 - h)); continue; }
      if (q < 0.45 && h > 24) { // gestuft: breiter Fuß, schmaler Kopf
        k.flat(x - 2, foot - d, w + 4, d, Math.round(h * 0.45), '#3d568c', { plain: true });
        tower(k, x + 3, foot - d - 3, w - 6, d - 4, h, k.int(0, 4), k.pick(GLASS)); continue;
      }
      tower(k, x, foot - d, w, d, h, k.int(0, 4), k.pick(GLASS));
    }
    if (tall && b.h > 100) k.avenue(x, b.y + 7, x + w, b.y + 7, 8, 3);
  }
}

function build(k: Kit): void {
  const { w, h } = k;
  const even = (v: number) => Math.round(v / 2) * 2;
  // Wenige breite Alleen, dazwischen Blöcke, die drei Altstadtblöcke schlucken würden.
  const cols = [0.21, 0.405, 0.665, 0.85].map((f) => even(w * f));
  const rows = [0.35, 0.695].map((f) => even(h * f + 4));
  const [A, B] = [14, 12];
  const xs = [0, ...cols, w];
  const ys = [0, ...rows, h];
  for (const x of cols) k.street(true, x, 0, h, x === cols[1] ? 16 : B);
  for (const y of rows) k.street(false, y, 0, w, A);
  const blocks: Box[] = [];
  let park: Box | null = null;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
    const pad = 8;
    const b = { x: xs[i]! + (i ? pad : 0), y: ys[j]! + (j ? pad : 0), w: xs[i + 1]! - xs[i]! - (i ? pad : 0) - (i < 4 ? pad : 0), h: ys[j + 1]! - ys[j]! - (j ? pad : 0) - (j < 2 ? pad : 0) };
    if (i === 2 && j === 1) { park = b; continue; }
    // Manche Blöcke teilt eine schmale Seitenstraße.
    if (b.w > 105 && (i + j) % 2) { const m = even(b.x + b.w * (j ? 0.45 : 0.56)); k.street(true, m, b.y - 2, b.y + b.h + 2, 6); blocks.push({ ...b, w: m - 3 - b.x }, { ...b, x: m + 3, w: b.x + b.w - m - 3 }); } else blocks.push(b);
  }
  k.pave();
  const p = park!;
  // Der große Park: See, geschwungene Wege, dichte Bäume. Ruhe zwischen den Türmen.
  k.lawn(p);
  const [mx, my] = [p.x + p.w / 2, p.y + p.h / 2];
  const path = (pts: [number, number][]) => k.curve(pts.map(([x, y]) => [p.x + x * p.w, p.y + y * p.h]), (x, y) => k.rect(x - 1, y - 1, 3, 3, '#6a7a94'));
  path([[-0.02, 0.2], [0.2, 0.3], [0.32, 0.7], [0.6, 0.86], [0.85, 0.7], [1.02, 0.8]]); path([[0.1, 1.02], [0.2, 0.72], [0.34, 0.24], [0.7, 0.12], [0.88, 0.4], [1.02, 0.3]]);
  k.river([[mx - p.w * 0.12, my + 4], [mx + 4, my - 8], [mx + p.w * 0.2, my + 6]], Math.min(30, p.h * 0.34));
  k.grove(p, Math.round((p.w * p.h) / 480));

  // Stadtautobahn auf Stelzen: zwei Bögen, alles andere hält Abstand.
  const ways: [number, number][][] = [
    [[-14, h * 0.66], [cols[0]! - 30, h * 0.67], [cols[0]! + 2, rows[1]! + 4], [cols[0]! + 8, h * 0.86], [cols[0]! + 34, h + 14]],
    [[cols[2]! + 40, -14], [cols[2]! + 22, h * 0.12], [cols[2]! + 2, h * 0.3], [cols[2]! + 2, rows[1]! - 46], [cols[2]! + 8, rows[1]! - 14], [cols[2]! + 36, rows[1]! + 2], [cols[3]! + 20, rows[1]! + 6], [w + 14, rows[1]! + 18]],
  ];
  const free: Free = (x, y, bw, bh) => ways.every((l) => l.every((a, i) => {
    const b = l[i + 1] ?? a;
    for (let t = 0; t < 1; t += 0.1) { const [px, py] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (px > x - 12 && px < x + bw + 12 && py > y - 6 && py < y + bh + 8) return false; }
    return true;
  }));
  const todo: (() => void)[] = [];
  const seat = (i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void) => {
    const b = k.seat(blocks, fx, fy, bw, bd);
    k.square(b, k.pick(['#25386a', '#2a3a6e', '#223a66']), 7);
    todo.push(() => {
      // Das Haus steht an der Straße, der Rest des Blocks wächst um es herum.
      const left = i % 2 === 0 || i === 3 || i === 7;
      const x = b.w > bw + 28 ? (left ? b.x + b.w - bw / 2 - 5 : b.x + bw / 2 + 5) : b.x + b.w / 2;
      const y = Math.max(b.y + bd / 2 + 2, Math.min(b.y + b.h - bd / 2 - 7, h - bd / 2 - 9));
      const room = b.w - bw - 12;
      plot(k, { x: left ? b.x + 2 : b.x + bw + 12, y: b.y, w: room, h: b.h }, free);
      if (y - bd / 2 - b.y > 26) plot(k, { x: x - bw / 2, y: b.y, w: bw, h: y - bd / 2 - b.y - 2 }, free);
      k.house(i, x, y, bw, bd, paint);
    });
  };
  seat(0, 0.09, 0.1, 40, 34, (x, y) => { k.flat(x - 15, y - 1, 30, 13, 9, '#a87a68', { plain: true }); k.stamp(x, y - 4, CUP); for (const s of [-12, -2, 8]) k.tent(x + s + 2, y + 14, 3, '#ffb07a', '#fff0e0', 6); }); // Café
  seat(1, 0.3, 0.1, 46, 40, (x, y) => { k.flat(x - 19, y - 3, 38, 18, 13, '#8a98b8', { plain: true, blind: true }); for (let i = 0; i < 8; i++) { k.rect(x - 17 + i * 5, y + 2, 2, 12, '#dce8ff'); k.panes(x - 14 + i * 5, y + 4, 2, 8); } k.rect(x - 20, y + 15, 41, 2, '#b8c8e8'); k.stamp(x, y - 8, COIN); }); // Bank
  seat(2, 0.53, 0.1, 48, 38, (x, y) => { k.rect(x - 21, y - 15, 42, 28, '#2a3658'); for (let i = 0; i < 7; i++) for (const o of [-13, 3]) { k.rect(x - 19 + i * 6, y + o, 1, 8, '#8fa8d8'); if (k.r() < 0.75) k.rect(x - 17 + i * 6, y + o + 1, 3, 6, k.pick(['#d8606a', '#c8d8f0', '#e8b860', '#5a8ad0']), BUILT); } k.rect(x - 7, y - 4, 14, 6, '#141c34'); k.stamp(x + 15, y - 3, PARK); k.panes(x - 19, y + 13, 39, 3); }); // Tiefgarage
  seat(3, 0.75, 0.1, 42, 56, (x, y) => { tower(k, x - 15, y + 5, 30, 17, 32, 9, '#a89a78'); k.stamp(x, y - 19, BOOK); }); // Verlag
  seat(4, 0.93, 0.12, 44, 60, (x, y) => { tower(k, x - 12, y + 8, 26, 17, 40, 9, '#5a88b0'); k.flat(x - 18, y + 14, 15, 12, 18, '#4a7098', { plain: true }); k.stamp(x + 1, y - 23, SHIELD); }); // Versicherung
  seat(5, 0.09, 0.5, 66, 46, (x, y) => { k.flat(x - 28, y - 4, 56, 23, 14, '#a86a94', { plain: true }); k.rect(x - 24, y - 15, 26, 13, '#8a5480'); for (let i = 0; i < 24; i += 4) k.rect(x - 23 + i, y - 14, 2, 11, '#c890b8'); k.stamp(x + 15, y - 9, BAG); k.rect(x - 28, y + 13, 56, 2, '#ffd0e4'); }); // Kaufhaus
  seat(6, 0.3, 0.5, 62, 44, (x, y) => { k.drum(x, y + 6, 20, 9, '#98a8d8', { panes: true, dome: true }); for (let a = 0; a < 6.28; a += 0.52) k.line(x, y - 3, x + Math.cos(a) * 19, y - 3 + Math.sin(a) * 19, 1, '#c9b8ff'); for (const s of [-27, 21]) k.flat(x + s, y + 7, 7, 10, 8, '#6a78a8', { plain: true }); k.panes(x - 26, y + 18, 53, 3, 4); }); // Kongresshalle
  seat(7, 0.76, 0.5, 40, 62, (x, y) => { k.flat(x - 15, y + 12, 30, 13, 8, '#4a8a88', { plain: true }); for (let j = 0; j < 46; j++) { const g = 8 - Math.floor(j / 7); k.rect(x - g, y + 14 - j, 1, 1, '#53d8b0', BUILT); k.rect(x + g, y + 14 - j, 1, 1, '#53d8b0', BUILT); if (j % 6 === 0) k.rect(x - g, y + 14 - j, g * 2, 1, '#a8ffe4', BUILT); if (j % 6 < 5) k.rect(x - g + Math.floor(((j % 6) / 5) * g * 2), y + 14 - j, 1, 1, '#53d8b0'); } k.disc(x - 8, y - 4, 4, '#eef5ff'); k.disc(x + 8, y - 10, 4, '#eef5ff'); k.rect(x - 8, y - 5, 2, 2, '#ff6a7a'); k.panes(x - 4, y - 16, 9, 5, 4); k.mark('top', x, y - 32); }); // Sender
  seat(8, 0.93, 0.5, 52, 50, (x, y) => { k.flat(x - 21, y - 1, 42, 20, 20, '#7a7a68', { plain: true, blind: true }); k.rect(x - 17, y + 1, 34, 9, '#0c1428'); k.stamp(x, y + 5, CHART); k.panes(x - 19, y + 13, 39, 5, 4); for (let i = 0; i < 6; i++) k.rect(x - 18 + i * 7, y - 18, 4, 12, '#8f8f7c'); }); // Börse
  seat(9, 0.1, 0.9, 50, 64, (x, y) => { tower(k, x - 9, y + 4, 28, 18, 38, 1, '#b89858'); k.flat(x - 21, y + 12, 16, 13, 18, '#a08048', { plain: true }); k.stamp(x + 5, y - 32, STAR); k.rect(x - 4, y + 26, 18, 2, '#ff6a7a'); }); // Luxushotel
  seat(10, 0.53, 0.88, 64, 74, (x, y) => { // Zwillingsturm mit Brücke
    for (const s of [-25, 7]) { tower(k, x + s, y + 14, 18, 16, 46, 9, '#7a98d0'); k.hip(x + s + 3, y - 29, 12, 10, 5, '#a8c4f0', { blind: true }); k.rect(x + s + 9, y - 42, 1, 10, '#ffffff'); k.mark('top', x + s + 9, y - 42); }
    k.rect(x - 7, y - 4, 14, 6, '#a8c4f0', BUILT); k.panes(x - 6, y - 3, 13, 3, 3); k.flat(x - 27, y + 27, 54, 6, 5, '#4a68a8', { plain: true });
  });
  seat(11, 0.8, 0.9, 72, 66, (x, y) => { // Sternwarte: große Kuppel mit offenem Spalt, Fernrohr zeigt in den Himmel
    k.lawn({ x: x - 34, y: y - 30, w: 68, h: 60 }); k.disc(x, y + 4, 29, '#46588a', BUILT); k.disc(x, y + 4, 27, '#33467a', BUILT); k.drum(x, y + 8, 22, 14, '#c0cce4', { panes: true, dome: true });
    k.line(x - 2, y - 4, x + 12, y - 25, 7, '#1a2444', BUILT); k.line(x, y - 6, x + 15, y - 29, 4, '#ffe9b8', BUILT); k.disc(x + 16, y - 30, 3, '#8fc7ff'); k.panes(x - 18, y + 26, 37, 3, 5);
    for (const s of [-26, 26]) { k.drum(x + s, y + 21, 5, 6, '#a8b8d8', { dome: true }); }
    k.mark('beam', x + 14, y - 28);
  });
  for (const b of blocks) { k.square(b, '#25386a', 7); plot(k, { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h }, free); }
  // Vor den zwölf Häusern gemalt: Wird es im kleinen Fenster eng, bleiben sie trotzdem ganz zu sehen.
  for (const l of ways) k.highway(l, 17, { deck: '#2a3a66', edge: '#8fa8d8', lane: '#dceaff' });
  for (const f of todo) f();
}

export const map: CityPlan = {
  seed: 83,
  ground: '#203260',
  main: '#3f66b0', road: '#385ca0', alley: '#2c4a86', kerb: '#182648', rail: '#b8d0ff', lane: '#b8d0f8', node: '#e4eeff',
  plaza: '#33508c', pin: '#cfe2ff', wall: '#1a2f60', park: '#244c58', tree: '#3a7a70',
  windows: ['#c9ecff', '#ffe9b8', '#ffc86a'],
  shadow: 26,
  water: { color: '#1f4a78', shore: '#6a8ab8', glint: '#8fd0ff', reach: 10 },
  build,
};

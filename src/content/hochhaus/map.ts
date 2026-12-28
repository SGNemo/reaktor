import { art, type Box, BUILT, type Kit } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';
import { arena, clinic, core, diamond, type Free, garage, homes, lanterns, library, minster, park, type Place, signs, site, sky, spiral } from './places';

const CUP = art({ w: '#ffe9d0', s: '#c9b8a8' }, '..s.s....', '.s.s.....', 'wwwwwww..', 'wwwwwwwww', 'wwwwwww.w', 'wwwwwwww.', '.wwwww...');
const COIN = art({ y: '#ffd98a', k: '#5a4a20' }, '..yyy..', '.ykkky.', 'yyk..yy', 'yykkkyy', 'yy..kyy', '.ykkky.', '..yyy..');
const PARK = art({ w: '#eef5ff', b: '#3a5ab0' }, 'bbbbbbb', 'bwwwwbb', 'bwbbbwb', 'bwwwwbb', 'bwbbbbb', 'bwbbbbb', 'bbbbbbb');
const BOOK = art({ w: '#fff1d0', k: '#8a7a5a' }, '.www.www.', 'wkkw.wkkw', 'wwwwwwwww', 'wkkw.wkkw', 'wwwwwwwww', '.www.www.');
const SHIELD = art({ b: '#8fc7ff', w: '#ffffff' }, 'bbbbbbb', 'bbwwwbb', 'bwwwwwb', 'bbwwwbb', '.bbwbb.', '..bbb..', '...b...');
const BAG = art({ p: '#ff7ab8', w: '#ffe0f0' }, '..www..', '.w...w.', 'ppppppp', 'ppppppp', 'ppwwwpp', 'ppppppp', 'ppppppp');
const CHART = art({ y: '#ffe14a', g: '#59ffa8' }, '......y..', 'g....y.y.', 'g.g.y...y', 'g.gy..g..', 'g.g.g.g.g', 'g.g.g.g.g');
const STAR = art({ y: '#ffd98a' }, 'y..y..y..y', '..........', 'yy.yy.yy.y');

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
  const middle: Box[] = [];
  let green: Box | null = null;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
    const pad = 8;
    const b = { x: xs[i]! + (i ? pad : 0), y: ys[j]! + (j ? pad : 0), w: xs[i + 1]! - xs[i]! - (i ? pad : 0) - (i < 4 ? pad : 0), h: ys[j + 1]! - ys[j]! - (j ? pad : 0) - (j < 2 ? pad : 0) };
    if (i === 2 && j === 1) green = b; else middle.push(b);
  }
  // Erst große Felder für die besonderen Orte, der Rest wird in Baublöcke geteilt.
  const fields = middle.flatMap((b) => k.split(b, { min: 84, max: 165, size: () => 6, skew: 0.1 }));
  const later: (() => void)[] = [];
  const at = (fx: number, fy: number, minW: number, minH: number, paint: Place) => { const b = k.take(fields, fx, fy, minW, minH); if (b) later.push(() => paint(k, b, Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2))); };
  if (fields.length > 13) { at(0.33, 0.12, 84, 84, signs); at(0.12, 0.3, 84, 84, arena); at(0.56, 0.25, 76, 84, minster); at(0.93, 0.25, 84, 84, site); at(0.3, 0.42, 84, 84, library); at(0.75, 0.6, 84, 84, clinic); at(0.37, 0.92, 84, 80, spiral); at(0.93, 0.6, 84, 84, garage); at(0.12, 0.78, 84, 84, lanterns); at(0.66, 0.92, 84, 84, diamond); }
  const blocks = fields.flatMap((b) => k.split(b, { min: 70, max: 180, size: () => 6, skew: 0.12 }));
  k.pave();
  park(k, green!);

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
      // Oben die Bürotürme, unten wird gewohnt.
      const fill = b.y > h * 0.66 ? homes : core;
      fill(k, { x: left ? b.x + 2 : b.x + bw + 12, y: b.y, w: room, h: b.h }, free);
      if (y - bd / 2 - b.y > 40) core(k, { x: x - bw / 2, y: b.y, w: bw, h: y - bd / 2 - b.y - 2 }, free);
      k.house(i, x, y, bw, bd, paint);
    });
  };
  seat(0, 0.09, 0.1, 40, 34, (x, y) => { k.flat(x - 15, y - 1, 30, 13, 9, '#a87a68', { plain: true }); k.stamp(x, y - 4, CUP); for (const s of [-12, -2, 8]) k.tent(x + s + 2, y + 14, 3, '#ffb07a', '#fff0e0', 6); }); // Café
  seat(1, 0.3, 0.1, 46, 40, (x, y) => { k.flat(x - 19, y - 3, 38, 18, 13, '#8a98b8', { plain: true, blind: true }); for (let i = 0; i < 8; i++) { k.rect(x - 17 + i * 5, y + 2, 2, 12, '#dce8ff'); k.panes(x - 14 + i * 5, y + 4, 2, 8); } k.rect(x - 20, y + 15, 41, 2, '#b8c8e8'); k.stamp(x, y - 8, COIN); }); // Bank
  seat(2, 0.53, 0.1, 48, 38, (x, y) => { k.rect(x - 21, y - 15, 42, 28, '#2a3658'); for (let i = 0; i < 7; i++) for (const o of [-13, 3]) { k.rect(x - 19 + i * 6, y + o, 1, 8, '#8fa8d8'); if (k.r() < 0.75) k.rect(x - 17 + i * 6, y + o + 1, 3, 6, k.pick(['#d8606a', '#c8d8f0', '#e8b860', '#5a8ad0']), BUILT); } k.rect(x - 7, y - 4, 14, 6, '#141c34'); k.stamp(x + 15, y - 3, PARK); k.panes(x - 19, y + 13, 39, 3); }); // Tiefgarage
  seat(3, 0.75, 0.1, 42, 56, (x, y) => { sky(k, x - 15, y + 22, 30, 17, 32, 6, 2); k.stamp(x, y - 19, BOOK); }); // Verlag
  seat(4, 0.93, 0.12, 44, 60, (x, y) => { sky(k, x - 12, y + 25, 26, 17, 40, 0, 0); k.flat(x - 18, y + 14, 15, 12, 18, '#4a7098', { plain: true }); k.stamp(x + 1, y - 23, SHIELD); }); // Versicherung
  seat(5, 0.09, 0.5, 66, 46, (x, y) => { k.flat(x - 28, y - 4, 56, 23, 14, '#a86a94', { plain: true }); k.rect(x - 24, y - 15, 26, 13, '#8a5480'); for (let i = 0; i < 24; i += 4) k.rect(x - 23 + i, y - 14, 2, 11, '#c890b8'); k.stamp(x + 15, y - 9, BAG); k.rect(x - 28, y + 13, 56, 2, '#ffd0e4'); }); // Kaufhaus
  seat(6, 0.3, 0.5, 62, 44, (x, y) => { k.drum(x, y + 6, 20, 9, '#98a8d8', { panes: true, dome: true }); for (let a = 0; a < 6.28; a += 0.52) k.line(x, y - 3, x + Math.cos(a) * 19, y - 3 + Math.sin(a) * 19, 1, '#c9b8ff'); for (const s of [-27, 21]) k.flat(x + s, y + 7, 7, 10, 8, '#6a78a8', { plain: true }); k.panes(x - 26, y + 18, 53, 3, 4); }); // Kongresshalle
  seat(7, 0.76, 0.5, 40, 62, (x, y) => { k.flat(x - 15, y + 12, 30, 13, 8, '#4a8a88', { plain: true }); for (let j = 0; j < 46; j++) { const g = 8 - Math.floor(j / 7); k.rect(x - g, y + 14 - j, 1, 1, '#53d8b0', BUILT); k.rect(x + g, y + 14 - j, 1, 1, '#53d8b0', BUILT); if (j % 6 === 0) k.rect(x - g, y + 14 - j, g * 2, 1, '#a8ffe4', BUILT); if (j % 6 < 5) k.rect(x - g + Math.floor(((j % 6) / 5) * g * 2), y + 14 - j, 1, 1, '#53d8b0'); } k.disc(x - 8, y - 4, 4, '#eef5ff'); k.disc(x + 8, y - 10, 4, '#eef5ff'); k.rect(x - 8, y - 5, 2, 2, '#ff6a7a'); k.panes(x - 4, y - 16, 9, 5, 4); k.mark('top', x, y - 32); }); // Sender
  seat(8, 0.93, 0.5, 52, 50, (x, y) => { k.flat(x - 21, y - 1, 42, 20, 20, '#7a7a68', { plain: true, blind: true }); k.rect(x - 17, y + 1, 34, 9, '#0c1428'); k.stamp(x, y + 5, CHART); k.panes(x - 19, y + 13, 39, 5, 4); for (let i = 0; i < 6; i++) k.rect(x - 18 + i * 7, y - 18, 4, 12, '#8f8f7c'); }); // Börse
  seat(9, 0.1, 0.9, 50, 64, (x, y) => { sky(k, x - 9, y + 22, 28, 18, 38, 5, 4); k.flat(x - 21, y + 12, 16, 13, 18, '#a08048', { plain: true }); k.stamp(x + 5, y - 32, STAR); k.rect(x - 4, y + 26, 18, 2, '#ff6a7a'); }); // Luxushotel
  seat(10, 0.53, 0.88, 64, 74, (x, y) => { // Zwillingsturm mit Brücke
    for (const s of [-25, 7]) { k.flat(x + s, y + 14, 18, 16, 46, '#7a98d0', { plain: true, wall: '#223a6c' }); k.hip(x + s + 3, y - 29, 12, 10, 5, '#a8c4f0', { blind: true }); k.rect(x + s + 9, y - 42, 1, 10, '#ffffff'); k.mark('top', x + s + 9, y - 42); }
    k.rect(x - 7, y - 4, 14, 6, '#a8c4f0', BUILT); k.panes(x - 6, y - 3, 13, 3, 3); k.flat(x - 27, y + 27, 54, 6, 5, '#4a68a8', { plain: true });
  });
  seat(11, 0.8, 0.9, 72, 66, (x, y) => { // Sternwarte: große Kuppel mit offenem Spalt, Fernrohr zeigt in den Himmel
    k.lawn({ x: x - 34, y: y - 30, w: 68, h: 60 }); k.disc(x, y + 4, 29, '#46588a', BUILT); k.disc(x, y + 4, 27, '#33467a', BUILT); k.drum(x, y + 8, 22, 14, '#c0cce4', { panes: true, dome: true });
    k.line(x - 2, y - 4, x + 12, y - 25, 7, '#1a2444', BUILT); k.line(x, y - 6, x + 15, y - 29, 4, '#ffe9b8', BUILT); k.disc(x + 16, y - 30, 3, '#8fc7ff'); k.panes(x - 18, y + 26, 37, 3, 5);
    for (const s of [-26, 26]) { k.drum(x + s, y + 21, 5, 6, '#a8b8d8', { dome: true }); }
    k.mark('beam', x + 14, y - 28);
  });
  for (const b of blocks) { k.square(b, '#25386a', 7); (b.y > h * 0.66 ? homes : core)(k, { x: b.x + 2, y: b.y, w: b.w - 4, h: b.h }, free); }
  for (const f of later) f();
  // Vor den zwölf Häusern gemalt: Wird es im kleinen Fenster eng, bleiben sie trotzdem ganz zu sehen.
  for (const l of ways) k.highway(l, 17, { deck: '#2a3a66', edge: '#8fa8d8', lane: '#dceaff' });
  for (const f of todo) f();
}

export const map: CityPlan = {
  seed: 83,
  zoom: 1.22,
  ground: '#203260',
  main: '#3f66b0', road: '#385ca0', alley: '#2c4a86', kerb: '#182648', rail: '#b8d0ff', lane: '#b8d0f8', node: '#e4eeff',
  plaza: '#33508c', wall: '#1a2f60', park: '#244c58', tree: '#3a7a70',
  windows: ['#c9ecff', '#ffe9b8', '#ffc86a'],
  shadow: 26,
  water: { color: '#1f4a78', shore: '#6a8ab8', glint: '#8fd0ff', reach: 10 },
  build,
};

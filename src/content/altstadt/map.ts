import { art, type Box, type Kit, tint } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';

const BRICK = ['#8c4a42', '#7c3e40', '#96594a', '#713a46', '#86503c', '#8c4a42', '#5d4866'] as const;
const PRETZEL = art({ b: '#ffc26a', d: '#b8702e' }, '.bbb.bbb.', 'b...b...b', 'b..bdb..b', '.bb...bb.', '..bb.bb..', '...ddd...');
const REEL = art({ w: '#ffe9c4', k: '#3a1f30' }, '..www..', '.wkwkw.', 'wwwwwww', 'wkwkwkw', 'wwwwwww', '.wkwkw.', '..www..');
const CROSS = art({ r: '#ff4d4d' }, '..rrr..', '..rrr..', 'rrrrrrr', 'rrrrrrr', '..rrr..', '..rrr..');
const JOY = art({ r: '#ff5fc4', w: '#ffffff', k: '#4a2a68', y: '#ffd23c' }, '...rrr...', '...rwr...', '....w....', '....w....', '.kkkwkkk.', 'kykkkkkyk', 'kkkkkkkkk');
const STAR = art({ y: '#ffd98a' }, '...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.', 'y.....y');

/** Reihenhäuser rund um einen Hof: jedes anders breit, anders hoch, mit eigenem Dach. */
function terrace(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#5a3032');
  const row = (y: number, d: number) => {
    const across = k.r() < 0.6;
    for (let x = b.x + 1; x < b.x + b.w - 7; ) {
      let w = k.int(9, 17);
      if (b.x + b.w - 1 - x - w < 8) w = b.x + b.w - 1 - x;
      const h = k.int(5, 9);
      if (k.wet({ x: x - 1, y: y - h, w: w + 1, h: d + h + 2 })) { k.lawn({ x, y, w, h: d }); x += w; continue; }
      const roof = k.pick(BRICK);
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
/** Vorstadt: einzelne Häuser im Grünen, viel Luft. */
function gardens(k: Kit, b: Box): void {
  k.lawn(b);
  for (let y = b.y + 12; y < b.y + b.h - 14; y += 27) for (let x = b.x + 5 + k.int(0, 6); x < b.x + b.w - 18; x += k.int(24, 32)) {
    if (!k.free(x - 2, y - 7, 18, 20) || k.r() < 0.15) continue;
    k.rect(x + 3, y + 11, 2, 7, '#8a5a48');
    k.hip(x, y, k.int(13, 17), 11, 5, k.pick(BRICK));
  }
  k.grove(b, Math.round((b.w * b.h) / 1100));
}

function build(k: Kit): void {
  const { w, h } = k;
  const even = (v: number) => Math.round(v / 2) * 2;
  // Der Fluss legt sich wie eine Schleife um die Altstadt.
  k.river([[-14, h * 0.93], [w * 0.16, h * 0.9], [w * 0.4, h * 0.97], [w * 0.62, h * 0.88], [w * 0.735, h * 0.66], [w * 0.765, h * 0.4], [w * 0.725, h * 0.18], [w * 0.8, -14]], 25);
  const V = even(w * 0.29);
  const H = even(h * 0.44);
  const E = even(w * 0.86);
  k.street(false, H, 0, w, 10, false);
  k.street(true, V, 0, h, 10, false);
  k.street(true, E, 0, h, 6);
  k.street(false, even(h * 0.8), E, w, 6);
  // Marktplatz mit Kirche und Rathaus, die Mitte von allem.
  const m: Box = { x: V + 5, y: H + 5, w: Math.min(118, Math.round(w * 0.2)), h: Math.min(74, Math.round(h * 0.23)) };
  k.street(true, m.x + m.w + 3, m.y - 4, h, 6);
  k.street(false, m.y + m.h + 3, V, m.x + m.w + 6, 6);
  const old = { min: 23, max: 52, size: (d: number) => (d < 1 ? 6 : d < 3 ? 4 : 3) };
  const right = m.x + m.w + 6;
  const blocks = [
    ...k.split({ x: 0, y: 0, w: V - 5, h: H - 5 }, old),
    ...k.split({ x: V + 5, y: 0, w: E - V - 8, h: H - 5 }, old),
    ...k.split({ x: 0, y: H + 5, w: V - 5, h: h - H - 5 }, old),
    ...k.split({ x: V + 5, y: m.y + m.h + 6, w: m.w, h: h - m.y - m.h - 6 }, old),
    ...k.split({ x: right, y: H + 5, w: E - right - 3, h: h - H - 5 }, old),
  ];
  const out = [{ x: E + 3, y: 0, w: w - E - 3, h: H - 5 }, { x: E + 3, y: H + 5, w: w - E - 3, h: h * 0.8 - H - 8 }, { x: E + 3, y: h * 0.8 + 3, w: w - E - 3, h: h * 0.2 }];
  k.pave();
  k.square(m, '#8a5a44');

  // Zwölf Häuser suchen sich ihren Platz, bevor die Nachbarn kommen.
  const seat = (i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void) => {
    const b = k.seat(blocks, fx, fy, bw, bd);
    k.rect(b.x, b.y, b.w, b.h, '#6a3c38');
    todo.push(() => { k.avenue(b.x + 2, b.y + 4, b.x + b.w - 2, b.y + 4, 8); k.house(i, b.x + b.w / 2, b.y + b.h / 2, bw, bd, paint); });
  };
  const todo: (() => void)[] = [];
  seat(0, 0.1, 0.16, 32, 30, (x, y) => { // Bäckerei
    k.gable(x - 13, y - 2, 26, 14, 10, '#b06a3c'); k.stamp(x, y - 5, PRETZEL);
    for (let i = 0; i < 26; i += 2) k.rect(x - 13 + i, y + 12, 2, 3, i % 4 ? '#ff9440' : '#ffe9c4');
    k.chimney(x + 7, y - 10, 6);
  });
  seat(1, 0.37, 0.14, 48, 38, (x, y) => { // Wohnblock: drei Zeilen
    for (const d of [-10, 2, 14]) { k.flat(x - 21, y + d, 42, 6, 9, '#a88a5c', { plain: true }); for (let i = 0; i < 5; i++) k.rect(x - 18 + i * 9, y + d - 7, 3, 2, '#d8b070'); }
  });
  seat(2, 0.62, 0.14, 26, 26, (x, y) => { // Kiosk mit Schirmen
    k.disc(x, y, 10, '#7a5a40'); k.tent(x, y - 3, 7, '#59c07a', '#e8dcb8', 8); k.panes(x - 5, y + 5, 11, 3);
    for (const [a, b] of [[-9, 8], [9, 8], [9, -8]] as const) k.tent(x + a, y + b, 3, '#e06a5a', '#ffe9c4', 6);
  });
  seat(5, 0.6, 0.45, 40, 38, (x, y) => { // Hotel: Winkelbau mit Hof und Stern
    k.flat(x - 17, y - 8, 34, 11, 13, '#c0a878', { plain: true }); k.stamp(x + 8, y - 15, STAR); k.flat(x - 17, y + 3, 13, 14, 11, '#b09868', { plain: true });
    k.rect(x + 1, y + 7, 13, 8, '#3f8fb0'); k.rect(x + 3, y + 9, 6, 1, '#a8e8f4');
  });
  seat(6, 0.1, 0.52, 48, 44, (x, y) => { // Krankenhaus in Kreuzform
    k.flat(x - 21, y - 2, 42, 14, 11, '#b8aaa0', { plain: true }); k.flat(x - 7, y - 10, 14, 30, 13, '#c8bcb0', { plain: true });
    k.disc(x, y - 9, 6, '#f4ece4'); k.stamp(x, y - 9, CROSS);
    k.disc(x + 16, y - 14, 5, '#5a4a58'); k.hoop(x + 16, y - 14, 5, 1, '#ffd27a'); k.rect(x + 14, y - 16, 1, 5, '#ffffff'); k.rect(x + 18, y - 16, 1, 5, '#ffffff'); k.rect(x + 14, y - 14, 4, 1, '#ffffff');
  });
  seat(7, 0.12, 0.84, 34, 30, (x, y) => { // Spielhalle
    k.flat(x - 14, y - 1, 28, 14, 9, '#5a3a7a', { plain: true }); k.stamp(x, y - 3, JOY);
    for (let i = 0; i < 28; i += 3) { k.rect(x - 14 + i, y - 10, 2, 1, i % 2 ? '#ff5fc4' : '#5fe3ff'); k.rect(x - 14 + i, y + 3, 2, 1, i % 2 ? '#5fe3ff' : '#ff5fc4'); }
  });
  seat(8, 0.38, 0.88, 38, 38, (x, y) => { // Bürohaus: zwei Glastürme
    k.flat(x - 15, y - 2, 13, 16, 24, '#6f7f9c', { wall: '#2c3552' }); k.flat(x + 1, y + 4, 14, 12, 15, '#8494b0', { wall: '#2c3552' });
  });
  seat(11, 0.6, 0.82, 44, 44, (x, y) => { // Funkturm: Gittermast mit Schüsseln
    k.lawn({ x: x - 21, y: y - 21, w: 42, h: 42 }); k.disc(x, y + 8, 13, '#7a5a48', -1, 0.6);
    for (const s of [-1, 1]) k.line(x + s * 11, y + 14, x + s * 2, y - 14, 2, '#d85a4a');
    for (let j = 0; j < 7; j++) { const g = 10 - j * 1.4; k.line(x - g, y + 12 - j * 4, x + g - 1, y + 8 - j * 4, 1, j % 2 ? '#ffe9c4' : '#d85a4a'); }
    k.drum(x, y - 8, 7, 3, '#e8d8c0', { panes: true }); k.panes(x - 6, y - 7, 13, 3, 3);
    k.rect(x - 1, y - 32, 2, 18, '#ffe9c4'); for (let j = 0; j < 18; j += 6) k.rect(x - 1, y - 32 + j, 2, 3, '#ff4d4d');
    k.disc(x - 7, y + 2, 3, '#fff1d6'); k.disc(x + 7, y - 2, 3, '#fff1d6'); k.panes(x - 5, y + 14, 11, 5);
    k.mark('top', x, y - 32);
  });

  for (const b of blocks) {
    const wet = k.wet(b);
    const mid = Math.hypot(b.x + b.w / 2 - m.x - m.w / 2, b.y + b.h / 2 - m.y - m.h / 2);
    if (wet > 0.03) { k.lawn(b, wet > 0.5 ? k.plan.park : tint(k.plan.park, 0.92)); k.grove(b, Math.round((b.w * b.h * (1 - wet)) / 260)); continue; }
    const q = k.r();
    if (q < 0.07 && mid > 70 && b.w > 26) { // Kleiner Park mit Weg und Teich
      k.lawn(b); k.rect(b.x, b.y + b.h / 2 - 1, b.w, 2, '#9a7a50'); k.rect(b.x + b.w / 2 - 1, b.y, 2, b.h, '#9a7a50');
      k.disc(b.x + b.w / 2, b.y + b.h / 2, 5, '#9a7a50'); k.disc(b.x + b.w / 2, b.y + b.h / 2, 3, '#3a6a80'); k.grove(b, 5); continue;
    }
    if (q < 0.1 && b.w < 44) { k.square(b, '#7c4c3e'); k.disc(b.x + b.w / 2, b.y + b.h / 2, 3, '#a89080'); k.disc(b.x + b.w / 2, b.y + b.h / 2, 2, '#4a88a0'); k.avenue(b.x + 4, b.y + 5, b.x + b.w - 4, b.y + 5); continue; }
    terrace(k, b);
  }
  for (const b of out) gardens(k, b);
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
  k.house(10, E + 3 + (w - E) / 2, h * 0.9, 36, 36, (x, y) => { // Hochhaus
    k.flat(x - 14, y + 4, 28, 11, 5, '#8a6a64', { plain: true }); k.flat(x - 9, y - 1, 18, 12, 38, '#a8747c', { wall: '#3c2440' }); k.rect(x - 4, y - 37, 8, 6, '#6a4452'); k.rect(x - 1, y - 48, 1, 12, '#fff1d6'); k.mark('top', x - 1, y - 48);
  });
  market(k, m);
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
  ground: '#6a3c38',
  main: '#f08a3e', road: '#d87a3a', alley: '#a85a34', kerb: '#5a3230', rail: '#e8a868', lane: '#ffc88a', node: '#ffe6c0',
  plaza: '#8a5444', pin: '#ffd08a', wall: '#3a1f40', park: '#48572e', tree: '#6f7c38',
  windows: ['#9fefff', '#ffe3a0', '#ffc05a'],
  shadow: 9,
  water: { color: '#17345e', shore: '#a8603c', glint: '#ffb86a' },
  build,
};

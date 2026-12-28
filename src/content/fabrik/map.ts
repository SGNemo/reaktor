import { art, type Box, BUILT, type Kit, OPEN, RAIL, tint } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';
import { basins, bricks, chemistry, mill, mine, type Place, quarry, settlement, track, turbines } from './places';

const RUST = ['#8a4030', '#7a3c34', '#94502f', '#6a4448'] as const;
const PIPE = ['#b8704a', '#a08878', '#8a9a8c'] as const;
const GEAR = art({ g: '#ffd27a', k: '#3a1a16' }, '..gg.gg..', '.ggggggg.', 'ggg...ggg', '.gg.k.gg.', 'ggg...ggg', '.ggggggg.', '..gg.gg..');
const FORK = art({ w: '#dff4ea' }, 'w.w.w...ww', 'w.w.w...ww', 'wwwww...ww', '..w.....w.', '..w.....w.', '..w.....w.');
const SPOOL = art({ e: '#e8dcff', b: '#8a5a48' }, 'bbbbbbb', '.eeeee.', '.eeeee.', '.eeeee.', '.eeeee.', 'bbbbbbb');
const HOPS = art({ y: '#ffe14a', w: '#fff6e0', o: '#d89a2a' }, '.wwww...', 'wwwwww..', 'yyyyy.w.', 'yoyoy.w.', 'yyyyyw..', 'yoyoy...', 'yyyyy...');

/** Rohrleitung auf Stützen, mit Flanschen und Schatten. */
function pipe(k: Kit, x: number, y: number, len: number, flat: boolean, size = 3, c: string = PIPE[0]): void {
  const put = (a: number, off: number, l: number, s: number, col: string) => (flat ? k.rect(x + a, y + off, l, s, col, BUILT) : k.rect(x + off, y + a, s, l, col, BUILT));
  if (flat) k.shade(x, y + size + 2, len, 2, 0.6); else k.shade(x + size + 2, y, 2, len, 0.6);
  put(0, 0, len, size, c); put(0, 0, len, 1, tint(c, 1.4)); put(0, size - 1, len, 1, tint(c, 0.6));
  for (let a = 4; a < len; a += 17) put(a, -1, 2, size + 2, tint(c, 1.25));
}
/** Schlot von schräg oben: gemauert, oben glüht es. */
function stack(k: Kit, x: number, y: number, h: number, r = 4): void {
  for (let j = 0; j < h * 0.9; j++) k.shade(x + j * 0.7 + r - 2, y - 2 + j * 0.45, r * 1.6, 2, 0.8);
  for (let j = 0; j < h; j++) { const g = Math.round(r - (j / h) * r * 0.35); const c = j > h - 4 ? '#d8b0a0' : j % 9 > 6 ? '#c88a6a' : '#7a4438'; k.rect(x - g, y - j, g * 2 + 1, 1, c, BUILT); k.rect(x - g, y - j, 1, 1, tint(c, 1.35)); k.rect(x + g - 1, y - j, 2, 1, tint(c, 0.7)); }
  k.disc(x, y - h, Math.round(r * 0.65), '#2a1210', BUILT, 0.6); k.rect(x - 1, y - h, 3, 1, '#ffb04a');
  k.mark('stack', x, y - h);
}
function coal(k: Kit, x: number, y: number, r: number): void {
  k.disc(x, y, r, '#241a1c', BUILT, 0.7); k.disc(x - r * 0.15, y - r * 0.2, r * 0.7, '#3a2c2e', BUILT, 0.7); k.disc(x - r * 0.25, y - r * 0.35, r * 0.35, '#54444a', BUILT, 0.7);
  for (let i = 0; i < r * 2; i++) k.rect(x + (k.r() - 0.5) * r * 1.6, y + (k.r() - 0.5) * r * 1.1, 1, 1, '#6a585a');
}
/** Werkshof: das meiste bleibt leer, ein Thema je Hof. */
function yard(k: Kit, b: Box, theme: number): void {
  k.square(b, '#5a2e26', 6);
  if (theme === 0) { // Tanklager
    const r = 10;
    for (let y = b.y + 22; y < b.y + b.h - 8; y += 27) for (let x = b.x + 16; x < b.x + b.w - 12; x += 27) { k.hoop(x, y, r + 2, 1, '#8a5a48'); k.drum(x, y, r - 1, 9, '#a08478'); k.disc(x, y - 9, 2, '#d8c0b0'); }
    pipe(k, b.x + 4, b.y + b.h - 7, b.w - 8, true, 2, PIPE[2]);
  } else if (theme === 1) { // Kohlehalden mit Förderband
    for (let i = 0; i < Math.max(2, (b.w * b.h) / 1600); i++) coal(k, b.x + 16 + k.r() * Math.max(1, b.w - 32), b.y + 14 + k.r() * Math.max(1, b.h - 28), k.int(9, 14));
    const low = b.y + Math.min(b.h - 8, 70);
    k.line(b.x + 5, low, b.x + b.w * 0.6, b.y + 24, 4, '#8a5a48', BUILT); k.line(b.x + 5, low, b.x + b.w * 0.6, b.y + 24, 2, '#241a1c'); k.flat(b.x + b.w * 0.6 - 5, b.y + 26, 12, 9, 10, '#8a4030');
  } else if (theme === 2) { // Stahlträger unter dem Portalkran
    for (let y = b.y + 14; y < b.y + b.h - 8; y += 9) for (let x = b.x + 8; x < b.x + b.w - 26; x += 30) if (k.r() < 0.75) { const c = k.pick(['#b8704a', '#8a8088', '#94502f']); for (let i = 0; i < 3; i++) k.rect(x, y + i * 2, 24, 1, c, BUILT); k.rect(x, y + 6, 24, 1, '#3a1a16'); }
    const x = b.x + b.w * 0.55; k.shade(x + 6, b.y + 6, 4, b.h - 8, 0.6); k.rect(x, b.y + 3, 6, b.h - 6, '#d89a3c', BUILT); for (let y = 0; y < b.h - 8; y += 5) k.rect(x + 1, b.y + 4 + y, 4, 2, '#ffd27a'); k.rect(x - 3, b.y + b.h * 0.4, 12, 8, '#ff9a4a', BUILT);
  } else { // Parkplatz der Belegschaft, daneben Gras
    for (let y = b.y + 8; y < b.y + b.h - 10; y += 17) { k.rect(b.x + 6, y + 6, b.w - 12, 1, '#b07a5a'); for (let x = b.x + 7; x < b.x + b.w - 8; x += 5) if (k.r() < 0.6) k.rect(x, y, 3, 5, k.pick(['#c8b0a0', '#b84a3a', '#5a8a90', '#d8a04a', '#4a3a40']), BUILT); }
  }
}
/** Riesige Halle, fast so groß wie der ganze Block. */
function hall(k: Kit, b: Box): void {
  k.square(b, '#5a2e26', 6);
  const [w, d] = [b.w - 14, b.h - 28];
  const roof = k.pick(RUST);
  if (w < 24 || d < 14) return yard(k, b, 3);
  if (k.r() < 0.65) k.saw(b.x + 5, b.y + 15, w, d, 11, roof, k.pick([9, 11, 13]));
  else { const m = Math.max(1, Math.round(d / 24)); for (let i = 0; i < m; i++) { k.gable(b.x + 5, b.y + 15 + (i * d) / m, w, d / m, 11, tint(roof, 1 - (i % 2) * 0.1), true, { blind: i < m - 1 }); for (let x = b.x + 12; x < b.x + w - 6; x += 16) k.rect(x, b.y + 5 + (i * d) / m, 9, 2, '#ffcf8a'); } }
  const q = k.r();
  if (q < 0.34) { const n = b.w > 80 ? 2 : 1; for (let i = 0; i < n; i++) stack(k, b.x + b.w * 0.62 + i * 16, b.y + 26, 34 - i * 5, 4); }
  else if (q < 0.7) for (let x = b.x + 16; x < b.x + b.w - 16; x += 21) { k.disc(x, b.y + 17, 4, '#3a2422', BUILT); k.disc(x, b.y + 16, 3, '#a08478'); k.rect(x, b.y + 14, 1, 5, '#5a4440'); }
  for (let x = b.x + 10; x < b.x + b.w - 16; x += 24) if (k.r() < 0.6) { k.rect(x, b.y + b.h - 8, 14, 5, k.pick(['#b84a3a', '#c8b0a0', '#d89a3c']), BUILT); k.rect(x + 15, b.y + b.h - 8, 4, 5, '#dcc8b8', BUILT); }
}

function build(k: Kit): void {
  const { w, h } = k;
  const even = (v: number) => Math.round(v / 2) * 2;
  // Werkskanal: kommt oben herein, knickt ab und endet in einem Becken.
  const cy = even(h * 0.3);
  const cx = even(w * 0.4);
  k.basin(cx, -4, 16, cy + 4); k.basin(cx, cy - 2, w * 0.17, 16); k.basin(cx + w * 0.13, cy - 8, 46, 34);
  // Werksbahn quer durchs ganze Gelände
  const ty = even(h * 0.655);
  k.tracks([[[-6, ty], [w + 6, ty]], [[w * 0.18, ty], [w * 0.27, ty + 12], [w * 0.66, ty + 12], [w * 0.75, ty]]], { bed: '#3c2420', tie: '#6a4034', rail: '#c09078' });
  k.mark('track', 0, ty);
  // Wenige, breite Straßen für Schwerlast
  const H = even(ty - 14);
  const V = even(w * 0.31);
  const V2 = even(w * 0.72);
  k.street(false, H, 0, w, 12);
  k.street(true, V, 0, h, 12, false);
  k.street(true, V2, 0, h, 8, false);
  k.street(false, even(h * 0.27), 0, V, 8);
  k.street(false, even(h * 0.33), V2, w, 8);
  const low = ty + 20;
  const o = { min: 58, max: 128, size: () => 6, skew: 0.12 };
  const box = (x0: number, y0: number, x1: number, y1: number): Box => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  // Erst große Felder für die besonderen Orte, der Rest wird in Höfe und Hallen geteilt.
  const roomy = { min: 104, max: 190, size: () => 6, skew: 0.1 };
  const fields: Box[] = [
    box(0, 0, V - 6, h * 0.27 - 4), box(0, h * 0.27 + 4, V - 6, H - 6), box(cx + 20, 0, V2 - 4, cy - 12), box(cx, cy + 30, V2 - 4, H - 6),
    box(V2 + 4, 0, w, h * 0.33 - 4), box(V2 + 4, h * 0.33 + 4, w, H - 6), box(0, low, V - 6, h), box(V + 6, low, V2 - 4, h), box(V2 + 4, low - 10, w, h),
  ].flatMap((b) => k.split(b, roomy));
  const later: (() => void)[] = [];
  const at = (fx: number, fy: number, minW: number, minH: number, paint: Place) => { const b = k.take(fields, fx, fy, minW, minH); if (b) later.push(() => paint(k, b, Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2))); };
  if (fields.length > 10) { at(0.08, 0.1, 110, 100, quarry); at(0.08, 0.42, 110, 90, mine); at(0.5, 0.55, 104, 80, mill); at(0.8, 0.45, 104, 80, chemistry); at(0.66, 0.12, 90, 60, basins); at(0.95, 0.1, 90, 70, bricks); at(0.05, 0.95, 90, 80, settlement); at(0.24, 0.95, 100, 56, track); at(0.5, 0.95, 90, 70, turbines); }
  // Der Hochofen bekommt freie Fläche um sich, er ist das Wahrzeichen.
  const free = k.take(fields, 0.9, 0.85, 110, 96);
  const blocks: Box[] = [box(V + 6, 0, cx - 4, H - 6), ...(free ? [free] : []), ...fields.flatMap((b) => k.split(b, o))].filter((b) => b.w > 8 && b.h > 8);
  k.pave();

  const todo: (() => void)[] = [];
  const seat = (i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void, base = true) => {
    const b = k.seat(blocks, fx, fy, bw, bd);
    k.square(b, '#5a2e26', 6);
    todo.push(() => {
      // In großen Blöcken bleibt neben dem Haus Platz für einen Hof.
      const left = b.w > bw + 44;
      if (left) yard(k, { x: b.x + bw + 12, y: b.y + 2, w: b.w - bw - 14, h: b.h - 4 }, k.int(0, 3));
      k.house(i, left ? b.x + bw / 2 + 6 : b.x + b.w / 2, b.y + b.h / 2, bw, bd, paint, base);
    });
  };
  seat(0, 0.06, 0.08, 40, 30, (x, y) => { // Pförtnerhaus mit Schranke
    k.hip(x - 15, y - 3, 14, 12, 8, '#a8583c'); k.rect(x + 2, y + 2, 4, 6, '#dcc8b8', BUILT); for (let i = 0; i < 12; i += 2) k.rect(x + 5 + i, y + 3, 2, 2, i % 4 ? '#ff5a3a' : '#fff0e0'); k.panes(x - 13, y + 10, 13, 3, 3); k.rect(x + 3, y - 8, 1, 10, '#ffe3a0'); k.lamp(x + 3, y - 8);
  });
  seat(1, 0.24, 0.06, 40, 34, (x, y) => { k.gable(x - 16, y - 2, 32, 14, 10, '#94502f', true); k.stamp(x, y - 5, GEAR); k.chimney(x + 11, y - 10, 7); k.mark('stack', x + 12, y - 17); }); // Schlosserei
  seat(2, 0.6, 0.06, 40, 32, (x, y) => { k.flat(x - 16, y - 1, 32, 13, 10, '#5f8a7c', { plain: true }); k.stamp(x, y - 4, FORK); for (let i = 0; i < 32; i += 2) k.rect(x - 16 + i, y + 12, 2, 2, i % 4 ? '#8fd0c4' : '#fff0e0'); }); // Kantine
  seat(3, 0.85, 0.06, 66, 40, (x, y) => { // Lagerhalle: Rolltore und Laster
    k.flat(x - 29, y - 3, 58, 17, 10, '#8a6a5c', { plain: true, blind: true }); for (let i = 0; i < 5; i++) { k.rect(x - 26 + i * 11, y - 10, 7, 11, tint('#8a6a5c', 0.8)); k.rect(x - 26 + i * 11, y + 7, 8, 7, i % 2 ? '#d89a3c' : '#3a2020', BUILT); } k.panes(x - 27, y + 5, 55, 2, 4); k.rect(x - 14, y + 14, 6, 4, '#ff8a52', BUILT);
  });
  seat(5, 0.88, 0.42, 70, 46, (x, y) => { k.saw(x - 31, y - 8, 62, 25, 10, '#a05a48', 8); k.stamp(x + 20, y - 8, SPOOL); }); // Weberei
  seat(4, 0.55, 0.42, 56, 46, (x, y) => { // Gießerei: flüssiges Eisen im Hof
    k.gable(x - 25, y - 8, 30, 24, 13, '#7a3c34', true); stack(k, x - 18, y - 4, 24, 4); stack(k, x - 6, y - 6, 28, 4);
    k.rect(x + 8, y - 16, 17, 32, '#2a1210'); for (let j = 0; j < 4; j++) { k.rect(x + 10, y - 14 + j * 8, 13, 5, '#ff7a2e'); k.rect(x + 11, y - 13 + j * 8, 11, 2, '#ffd27a'); } k.lamp(x + 16, y);
  });
  seat(6, 0.08, 0.45, 52, 42, (x, y) => { // Kohlebunker: Trichter auf Beinen
    k.flat(x - 22, y - 3, 22, 14, 17, '#54444a', { plain: true, wall: '#2c2024' }); for (let i = 0; i < 3; i++) { k.rect(x - 20 + i * 7, y - 18, 5, 9, '#241a1c'); k.rect(x - 19 + i * 7, y - 17, 3, 2, '#6a585a'); } coal(k, x + 12, y + 7, 11); k.line(x - 1, y - 14, x + 10, y + 4, 3, '#a08478', BUILT);
  });
  seat(7, 0.13, 0.9, 74, 48, (x, y) => { // Autowerk: Halle, davor Reihen neuer Wagen
    k.saw(x - 34, y - 9, 68, 16, 10, '#8a4030', 11); for (let j = 0; j < 2; j++) for (let i = 0; i < 11; i++) { const c = ['#ff4d4d', '#ffd27a', '#5fb0c8', '#f0e0d0'][(i + j) % 4]!; k.rect(x - 32 + i * 6, y + 9 + j * 6, 4, 5, c, BUILT); k.rect(x - 32 + i * 6, y + 10 + j * 6, 4, 1, '#2a1a20'); }
  });
  seat(8, 0.4, 0.9, 44, 44, (x, y) => { // Glashütte: kegelförmiger Ofen
    k.flat(x - 19, y + 3, 38, 12, 8, '#8a5a48', { plain: true }); for (let j = 0; j < 30; j++) { const g = Math.round(13 - (j / 30) * 9 - Math.sin((j / 30) * 3) * 1.5); const c = j % 6 > 4 ? '#8a4a3a' : '#a85a42'; k.rect(x - g, y + 8 - j, g * 2, 1, c, BUILT); k.rect(x + g - 4, y + 8 - j, 4, 1, tint(c, 0.7)); k.rect(x - g, y + 8 - j, 2, 1, tint(c, 1.3)); }
    k.rect(x - 4, y + 2, 8, 6, '#ffb04a'); k.rect(x - 2, y + 3, 4, 4, '#fff0d0'); k.mark('stack', x, y - 22); for (let i = 0; i < 4; i++) k.rect(x + 10, y + 10 - i * 4, 7, 2, ['#8fe0ff', '#bff0ff'][i % 2]!);
  });
  seat(9, 0.61, 0.9, 52, 44, (x, y) => { // Brauerei mit Kupferkesseln
    k.gable(x - 22, y - 7, 24, 22, 14, '#8a5a34', true); k.stamp(x - 10, y - 10, HOPS); for (const [a, b] of [[11, -4], [19, 7], [8, 9]] as const) { k.drum(x + a, y + b, 6, 6, '#d8823c', { dome: true }); k.rect(x + a, y + b - 13, 1, 4, '#ffe3a0'); } k.chimney(x - 20, y - 14, 8); k.mark('stack', x - 19, y - 23);
  });
  // Gasometer: ein riesiger Zylinder im Gerüst
  const g: Box = k.seat(blocks, 0.48, 0.1, 40, 56);
  k.square(g, '#5a2e26', 6);
  todo.push(() => k.house(10, g.x + g.w / 2, Math.max(54, g.y + g.h * 0.45), Math.min(58, Math.max(50, g.w - 2)), 60, (x, y) => {
    k.drum(x, y + 9, 23, 22, '#66605e', { wall: '#4a4442' }); for (let a = 0; a < 6.28; a += 0.524) k.line(x, y - 13, x + Math.cos(a) * 20, y - 13 + Math.sin(a) * 20, 1, '#4e4846'); for (let i = -20; i <= 20; i += 8) { const e = Math.round(Math.sqrt(23 * 23 - i * i)); k.rect(x + i, y + 9 + e - 32, 1, 32, '#94786a', BUILT); } k.hoop(x, y - 13, 24, 1, '#ffcf9a'); k.panes(x - 18, y + 20, 37, 3, 5); for (const j of [2, 10]) k.panes(x - 14, y + j + 14, 29, 2, 7);
  }));
  // Hochofen: der größte Bau, mit Winderhitzern, Schrägaufzug und Abstich
  const f: Box = k.seat(blocks, 0.88, 0.9, 96, 66);
  k.square(f, '#5a2e26', 6);
  todo.push(() => k.house(11, f.x + f.w / 2, f.y + f.h / 2, Math.min(96, f.w - 4), Math.min(72, f.h - 4), (x, y) => {
    for (let i = 0; i < 4; i++) k.drum(x + 14 + i * 9 - (i % 2) * 2, y - 4 + (i % 2) * 7, 5, 22, '#b0705a', { dome: true, wall: '#6a4038' });
    k.flat(x - 40, y + 12, 34, 14, 8, '#7a3c34', { plain: true }); k.line(x - 34, y + 6, x - 9, y - 26, 5, '#8a5a48', BUILT); k.line(x - 34, y + 6, x - 9, y - 26, 2, '#ffcf9a');
    for (let j = 0; j < 38; j++) { const q = Math.round(j < 8 ? 12 : j < 18 ? 14 - (j - 8) * 0.3 : 11 - (j - 18) * 0.28); const c = j % 8 > 5 ? '#c86a42' : '#8f4632'; k.rect(x - 5 - q, y + 16 - j, q * 2, 1, c, BUILT); k.rect(x - 5 - q, y + 16 - j, 3, 1, tint(c, 1.4)); k.rect(x - 5 + q - 5, y + 16 - j, 5, 1, tint(c, 0.68)); }
    k.flat(x - 11, y - 20, 12, 7, 5, '#a85a42', { blind: true, plain: true }); k.rect(x - 9, y - 26, 8, 3, '#ffb04a'); k.rect(x - 7, y - 28, 4, 3, '#fff0d0'); k.mark('stack', x - 5, y - 28); k.mark('stack', x + 28, y - 28);
    k.rect(x - 9, y + 12, 8, 6, '#ffb04a'); k.rect(x - 7, y + 13, 4, 6, '#fff3d0'); k.rect(x - 6, y + 18, 3, 9, '#ff7a2e'); k.rect(x - 6, y + 25, 40, 4, '#ff7a2e'); k.rect(x - 6, y + 26, 40, 1, '#ffe3a0'); pipe(k, x - 2, y - 12, 44, true, 3); k.panes(x + 10, y + 13, 30, 6, 4, 4); k.lamp(x + 10, y + 27);
  }));

  for (const f of later) f();
  for (const [i, b] of blocks.entries()) {
    if (k.wet(b) > 0.03) { k.lawn(b); continue; }
    // Der lange Streifen am Kanal ist das Stahllager.
    if (b.y < 1 && b.h > h * 0.5) yard(k, b, 2);
    else if (b.w > 44 && b.h > 44 && i % 3 !== 1) hall(k, b); else yard(k, b, i % 4);
  }
  // Loren auf dem Abstellgleis
  for (let x = w * 0.32; x < w * 0.62; x += 13) if (k.r() < 0.7 && k.at(x, ty + 12) === RAIL) { k.rect(x, ty + 8, 11, 8, '#6a4034', BUILT); k.rect(x + 1, ty + 9, 9, 5, k.pick(['#241a1c', '#ff9a4a', '#8a8088'])); }
  for (const q of todo) q();
  // Rohrbrücken laufen über Straßen und Kanal hinweg und halten das Werk zusammen.
  pipe(k, 6, H - 12, V + w * 0.26, true, 3); pipe(k, V + 10, 8, H - 20, false, 3, PIPE[1]); pipe(k, V2 - 10, h * 0.36, H - h * 0.36 - 9, false, 3, PIPE[2]); pipe(k, V2 - 8, H - 12, w - V2, true, 2, PIPE[1]);
  k.rect(cx + w * 0.13 + 14, cy + 2, 14, 10, '#8a5a48', OPEN);
  // Die Seilbahn trägt Kohle von der Zeche zum Hochofen, quer über alle Dächer.
  const [pit, oven] = [k.marks.wheel?.at(-1), k.marks.stack!.at(-2)!];
  if (pit && fields.length > 0) {
    const [x0, y0, x1, y1] = [pit.x + 40, pit.y + 34, oven.x - 34, oven.y + 6];
    for (let i = 0; i <= 6; i++) { const [x, y] = [Math.round(x0 + ((x1 - x0) * i) / 6), Math.round(y0 + ((y1 - y0) * i) / 6)]; k.mark('rope', x, y - 14); k.shade(x + 3, y - 2, 7, 3); k.rect(x - 1, y - 14, 3, 16, '#c8a090', BUILT); k.rect(x - 5, y - 14, 11, 2, '#ffd27a', BUILT); }
    for (const d of [-4, 4]) k.line(x0, y0 - 13 + d * 0.4, x1, y1 - 13 + d * 0.4, 1, '#d8b0a0');
  }
}

export const map: CityPlan = {
  seed: 47,
  zoom: 1.35,
  ground: '#552b24',
  main: '#c4472a', road: '#b04228', alley: '#8a3826', kerb: '#3a1c18', rail: '#e8946a', lane: '#ffbf8a', node: '#ffe0c8',
  plaza: '#7a4234', wall: '#3c1a18', park: '#4a3e2a', tree: '#6a5e34',
  windows: ['#ffe3a0', '#ffb04a', '#ff7a3c'],
  shadow: 14,
  water: { color: '#2f4640', shore: '#a8583c', glint: '#ff9a5c', reach: 7 },
  build,
};

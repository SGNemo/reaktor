import { art, BUILT, GROUND, type Kit, OPEN, tint, WATER } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';
import { balloon, camp, castle, cups, flume, garden, kraken, maze, rail, ship, slide, stage, tower, trucks, wagons } from './places';

const PAINT = ['#d84a78', '#d8a83c', '#4aa8c8', '#8a68c8', '#5aa878'] as const;
const WHITE = '#ece0ea';
const TICKET = art({ y: '#ffd23c', k: '#6a2a5a' }, 'yyyyyyyyy', 'ykyyyyyky', '.yykkkyy.', 'ykyyyyyky', 'yyyyyyyyy');
const FLOSS = art({ p: '#ff9ad8', w: '#ffe0f4', k: '#c8a070' }, '..ppp..', '.pwppp.', 'pwppppp', 'ppppppp', '.ppppp.', '...k...', '...k...', '...k...');
const TARGET = art({ r: '#ff4d6a', w: '#fff4fb' }, '..rrr..', '.rwwwr.', 'rwrrrwr', 'rwrwrwr', 'rwrrrwr', '.rwwwr.', '..rrr..');
const GHOST = art({ w: '#e6f4ff', k: '#2a1a40' }, '..www..', '.wwwww.', 'wkwwkww', 'wkwwkww', 'wwwwwww', 'wwwwwww', 'w.ww.ww');
const MASK = art({ y: '#ffd23c', k: '#5a1a4a' }, 'yyyyyyy', 'ykkykky', 'yyyyyyy', 'ykyyyky', '.ykkky.', '..yyy..');
const NOTE = art({ w: '#ffeefb' }, '..wwwww', '..w...w', '..w...w', '.ww..ww', 'www.www', '.w...w.');

/** Bude mit gestreifter Markise. */
function booth(k: Kit, x: number, y: number, n: number, c: string): void {
  k.shade(x + 1, y + 7, n * 4 + 1, 2, 0.6);
  for (let i = 0; i < n * 2; i++) k.rect(x + i * 2, y, 2, 5, i % 2 ? c : WHITE, BUILT);
  k.rect(x, y + 5, n * 4, 2, '#3a1a4c', BUILT); k.panes(x + 1, y + 5, n * 4 - 1, 2, 4);
}

function build(k: Kit): void {
  const { w, h } = k;
  const turn = w < h;
  const even = (v: number) => Math.round(v / 2) * 2;
  const [W, H] = [Math.max(w, h), Math.min(w, h)];
  /** Ort auf dem Platz, hochkant gespiegelt. */
  const at = (u: number, v: number): [number, number] => (turn ? [v * w, u * h] : [u * w, v * h]);
  const all = { x: 0, y: 0, w, h };
  k.lawn(all, k.plan.park);
  const sand = (x: number, y: number, r: number) => { k.disc(x, y, r, '#4a2458', GROUND, 0.8); };

  // Der Festplatz ist ausgetreten, ohne klare Kante: breit um die Budengasse, rund ums Riesenrad.
  const walk = 0.645;
  const [rx, ry] = at(0.265, 0.335).map(even) as [number, number];
  const R = Math.round(Math.min(H * 0.14, W * 0.13, 96));
  for (let u = -0.02; u < 1.03; u += 0.02) { const [x, y] = at(u, walk - 0.06 + 0.02 * Math.sin(u * 19)); sand(x, y, H * (0.17 + 0.025 * Math.sin(u * 31))); }
  sand(rx, ry, R + 34);
  for (let u = 0.55; u < 0.96; u += 0.02) { const [x, y] = at(u, 0.24); sand(x, y, H * 0.19); }
  for (let u = 0.06; u < 0.5; u += 0.04) { const [x, y] = at(u, 0.13 + 0.03 * Math.sin(u * 22)); sand(x, y, H * 0.1); }
  for (let i = 0; i < (w * h) / 260; i++) { const [x, y] = [k.r() * w, k.r() * h]; if (k.at(x, y) === GROUND) k.shade(x, y, 2, 1, k.r() < 0.5 ? 0.85 : 1.18); }

  // See mit Tanzhalle
  const [lx, ly] = at(0.155, 0.845);
  const tall = Math.max(1, H / 430);
  const lake: [number, number][] = [[-0.115, -8], [-0.05, -20], [0.03, -14], [0.12, -17], [0.135, 6], [0.05, 17], [-0.06, 14], [-0.12, 10], [-0.115, -8]].map(([x, y]) => (turn ? [lx + y! * tall * 0.8, ly + x! * W] : [lx + x! * W, ly + y! * tall]) as [number, number]);
  for (const [grow, c] of [[2, k.plan.water.shore], [0, k.plan.water.color]] as const) k.curve(lake, (x, y) => { k.disc(x, y, 15 * tall + grow, c, WATER); k.line(x, y, lx, ly, Math.round(9 * tall), c, WATER); });

  // Wege: der Eingang führt genau auf die Spiegelachse, quer dazu die große Budengasse.
  const lane = even((turn ? w : h) * walk);
  k.street(!turn, even(W / 2), (H * 0.02) | 0, H + 4, 12, false);
  k.street(turn, lane, -4, W + 4, 14, false);
  k.ring(rx, ry, R, 8);
  const spoke = even(turn ? ry : rx);
  k.street(!turn, spoke, (turn ? rx : ry) + R, lane, 8);
  k.street(turn, even(turn ? rx : ry), (turn ? ry : rx) + R, W / 2, 6);
  const back = even(H * 0.86);
  k.street(turn, back, W / 2, W * 0.74, 6);
  k.street(!turn, even(W * 0.74), lane, H + 4, 6);
  k.pave({ nodes: false });
  k.disc(rx, ry, R - 5, '#5a2e68', OPEN); for (let r = 8; r < R - 5; r += 9) k.hoop(rx, ry, r, 1, '#7a4488');

  // Achterbahn: eine lange, geschlossene Schleife über den ganzen oberen Rand, mit Stützen.
  const loop = ([[0.535, 0.2], [0.56, 0.1], [0.61, 0.13], [0.64, 0.27], [0.685, 0.31], [0.715, 0.2], [0.695, 0.11], [0.655, 0.14], [0.67, 0.23], [0.74, 0.26], [0.785, 0.12], [0.83, 0.1], [0.85, 0.24], [0.895, 0.27], [0.92, 0.11], [0.965, 0.14], [0.97, 0.34], [0.92, 0.385], [0.75, 0.385], [0.58, 0.385], [0.54, 0.33], [0.535, 0.2]] as const).map(([u, v]) => at(u, v));
  const ride: [number, number][] = [];
  k.curve(loop, (x, y) => { ride.push([x, y]); });
  ride.forEach(([x, y], i) => { if (i % 2 === 0) k.shade(x + 4, y + 9, 3, 2, 0.7); });
  ride.forEach(([x, y], i) => { if (i % 9 === 0) { k.rect(x - 3, y, 1, 10, '#8a5aaa'); k.rect(x + 3, y, 1, 10, '#6a4a8a'); k.rect(x - 3, y + 5, 7, 1, '#8a5aaa'); } });
  for (const [x, y] of ride) k.disc(x, y, 2, '#7a2a5c', BUILT);
  ride.forEach(([x, y], i) => { k.rect(x, y, 2, 2, i % 4 < 2 ? '#ff8ac0' : '#ffd0ec'); if (i % 3 === 0) k.mark('ride', x, y); });

  const spot: Record<number, readonly [number, number]> = { 0: [0.055, 0.17], 1: [0.45, 0.16], 2: [0.075, 0.5], 8: [0.435, 0.51], 3: [0.565, 0.535], 4: [0.67, 0.535], 5: [0.83, 0.535], 6: [0.935, 0.535] };
  const place = (i: number, size: number, paint: (x: number, y: number) => void) => k.house(i, ...at(...spot[i]!), size, size, paint, 'round');
  const [sx, sy] = at(0.75, 0.435);
  const [zx, zy] = at(0.875, 0.845);
  place(0, 32, (x, y) => { k.flat(x - 11, y - 1, 22, 10, 8, '#b84a6a', { plain: true }); k.stamp(x, y - 4, TICKET); for (let i = 0; i < 24; i += 2) k.rect(x - 12 + i, y + 8, 2, 3, i % 4 ? '#ffd23c' : WHITE); }); // Losbude
  place(1, 30, (x, y) => { k.tent(x, y + 1, 10, '#e87ab8', '#ffd8ee', 10); k.stamp(x, y - 6, FLOSS); k.panes(x - 7, y + 11, 15, 3); }); // Zuckerwatte
  place(2, 36, (x, y) => { k.gable(x - 14, y - 2, 28, 12, 8, '#5a8a6a', true); k.stamp(x, y - 4, TARGET); for (let i = 0; i < 5; i++) k.rect(x - 12 + i * 6, y + 11, 3, 2, i % 2 ? '#ff4d6a' : '#ffd23c'); }); // Schießstand
  place(3, 42, (x, y) => { // Autoscooter
    k.flat(x - 17, y - 4, 34, 21, 5, '#3a4a78', { plain: true, blind: true }); k.rect(x - 14, y - 6, 28, 15, '#2a2a48'); for (let i = 0; i < 28; i += 4) k.rect(x - 14 + i, y - 6, 1, 15, '#34345a'); for (const [a, b, c] of [[-10, -3, 0], [2, -4, 1], [8, 2, 2], [-5, 4, 3], [3, 4, 4]] as const) { k.rect(x + a, y + b, 5, 4, PAINT[c]); k.rect(x + a + 1, y + b + 1, 2, 2, WHITE); } k.panes(x - 16, y + 13, 33, 4);
  });
  place(4, 40, (x, y) => { // Geisterbahn
    k.flat(x - 16, y - 2, 32, 14, 13, '#4a3a6a', { plain: true, wall: '#2a1a40' }); for (const s of [-16, 9]) k.hip(x + s, y - 9, 7, 7, 8, '#6a4a8a'); k.disc(x, y + 6, 6, '#8affa0'); k.disc(x, y + 7, 5, '#1a1028'); k.rect(x - 6, y + 12, 13, 1, '#1a1028'); k.stamp(x, y - 8, GHOST); k.panes(x - 14, y + 7, 7, 4); k.panes(x + 8, y + 7, 7, 4);
  });
  place(5, 38, (x, y) => { // Spiegelpalast: lauter Facetten
    k.flat(x - 15, y - 1, 30, 14, 11, '#7a90b0', { plain: true }); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const c = ['#dff0ff', '#9ab8d8', '#6a84b0'][(i * 2 + j) % 3]!; k.rect(x - 14 + i * 5, y - 11 + j * 4, 4, 3, c); } k.hip(x - 5, y - 11, 10, 8, 5, '#b98cff', { blind: true });
  });
  place(6, 40, (x, y) => { // Varieté: Vorhang und Lichterbogen
    k.flat(x - 16, y - 3, 32, 13, 14, '#8a2a4a', { plain: true, blind: true }); for (let i = 0; i < 30; i += 3) { k.rect(x - 15 + i, y - 3, 2, 12, '#c83a5a'); k.rect(x - 14 + i, y - 3, 1, 12, '#ff6a8a'); } k.rect(x - 7, y - 1, 14, 11, '#ffe3a0'); k.stamp(x, y - 10, MASK); k.panes(x - 15, y + 11, 31, 3, 3);
  });
  place(8, 44, (x, y) => { k.tent(x, y, 8, '#d84a78', '#ffd23c', 10); k.hoop(x, y, 17, 1, '#8a5a98'); for (let a = 0; a < 6.2; a += 0.7) { k.panes(x + Math.cos(a) * 12 - 1, y + Math.sin(a) * 12 - 1, 2, 2); } }); // Kettenkarussell
  // Zirkus: das größte Zelt, zwei Masten
  k.house(7, zx, zy, 92, 70, (x, y) => {
    for (const s of [-21, 21]) k.tent(x + s, y + 5, 22, '#d84a5a', '#f0dcc8', 14);
    k.tent(x, y - 2, 30, '#d84a5a', '#f4e4d0', 18); k.rect(x - 1, y - 14, 2, 13, '#ffd23c'); k.rect(x + 1, y - 14, 8, 4, '#4fd0ff'); k.panes(x - 25, y + 27, 51, 3); for (const s of [-34, 32]) k.panes(x + s, y + 22, 5, 3);
  });
  // Tanzhalle auf einer Insel im See
  k.house(9, lx, ly, 50, 44, (x, y) => {
    k.disc(x, y, 23, '#b87a9a', OPEN); k.disc(x, y, 21, '#6a3a74', OPEN); k.drum(x, y + 5, 15, 10, '#c86aa8', { panes: true, dome: false }); for (let r = 13; r > 2; r -= 4) k.hoop(x, y - 5, r, 2, r % 8 < 5 ? '#ffd0ec' : '#a84a88'); k.stamp(x, y - 5, NOTE);
  }, false);
  for (let i = 4; i < 26; i += 2) k.rect(lx + 21 + i, ly + 2, 1, 4, '#a8785a', OPEN);
  // Bahnhof der Achterbahn
  k.house(10, sx, sy, 52, 30, (x, y) => { k.gable(x - 22, y - 2, 44, 12, 9, '#c83a78', true); for (let i = 0; i < 44; i += 6) k.rect(x - 21 + i, y - 10, 3, 2, i % 4 ? '#ffd23c' : '#ffffff'); k.rect(x - 1, y - 20, 1, 10, '#ffeefb'); k.rect(x, y - 20, 6, 4, '#4fd0ff'); });
  const g = Math.max(20, Math.min(58, R - 8));
  k.house(11, rx, ry, g * 2 + 2, g * 2 + 2, (x, y) => {
    k.disc(x, y, g, '#42204e', OPEN); k.hoop(x, y, g, 1, '#ff9adf'); for (let a = 0; a < 6.28; a += 0.262) k.panes(x + Math.cos(a) * (g - 2) - 1, y + Math.sin(a) * (g - 2) - 1, 2, 2); k.flat(x - 12, y + g - 13, 24, 7, 5, '#8a3f94', { plain: true });
  }, false);

  // Budengasse: Marktstände dicht an dicht zu beiden Seiten, dazwischen Lichterketten.
  // Jedes Fahrgeschäft hat seinen festen Platz. Passt es bei kleinen Fenstern nicht hin, bleibt dort Wiese.
  const put = (u: number, v: number, half: number, ride: (k: Kit, x: number, y: number) => void, up = half, down = up) => {
    const [x, y] = at(u, v).map(Math.round) as [number, number];
    if (x - half < 0 || x + half > w || y - up < 0 || y + down > h || !k.free(x - half, y - up, half * 2, up + down, OPEN)) return false;
    ride(k, x, y);
    return true;
  };
  if (!turn) flume(k, ([[0.13, 0.1], [0.17, 0.17], [0.21, 0.09], [0.25, 0.05], [0.3, 0.09], [0.345, 0.05], [0.375, 0.1], [0.345, 0.17], [0.31, 0.125], [0.26, 0.13], [0.23, 0.16], [0.19, 0.2]] as const).map(([u, v]) => at(u, v)));
  const path = (...pts: [number, number][]) => {
    for (let n = 1; n < pts.length; n++) {
      const [a, b] = [at(...pts[n - 1]!).map(Math.round), at(...pts[n]!).map(Math.round)] as [number[], number[]];
      for (let y = Math.min(a[1]!, b[1]!) - 2; y <= Math.max(a[1]!, b[1]!) + 2; y++) for (let x = Math.min(a[0]!, b[0]!) - 2; x <= Math.max(a[0]!, b[0]!) + 2; x++) if (k.at(x, y) === 0) k.rect(x, y, 1, 1, '#643670', OPEN);
    }
  };
  // Fußwege führen von den Straßen zu jedem Fahrgeschäft.
  put(0.055, 0.335, 34, maze); put(0.155, 0.53, 42, rail, 26); path([0.1, walk], [0.1, 0.17], [0.055, 0.17]); path([0.1, 0.335], [0.055, 0.335]); path([0.1, 0.5], [0.075, 0.5]);
  if (put(0.215, 0.55, 26, cups)) path([0.1, 0.61], [0.215, 0.61], [0.215, 0.55]);
  if (put(0.335, 0.53, 31, kraken)) path([0.335, walk], [0.335, 0.53]);
  put(0.415, 0.42, 28, ship, 34, 22); path([0.435, walk], [0.435, 0.42]);
  if (put(0.405, 0.16, 16, slide, 30)) path([0.5, 0.235], [0.405, 0.235], [0.405, 0.18]);
  put(0.945, 0.24, 20, balloon, 36); put(0.605, 0.32, 24, castle, 24); put(0.8, 0.35, 34, trucks, 8, 16); path([0.5, 0.375], [0.93, 0.375], [0.93, 0.27]);
  put(0.625, 0.462, 34, trucks, 8, 16); path([0.565, 0.485], [0.75, 0.485]); path([0.615, 0.485], [0.615, walk]); for (const u of [0.565, 0.67, 0.83, 0.935]) path([u, walk], [u, 0.53]);
  if (put(0.75, 0.615, 15, tower, 84, 8)) path([0.75, walk], [0.75, 0.6]);
  if (put(0.365, 0.765, 41, garden, 32)) path([0.365, walk], [0.365, 0.76]);
  if (put(0.44, 0.895, 44, stage, 37, 42)) path([0.415, walk], [0.415, 0.82]);
  put(0.585, 0.745, 36, camp, 25); put(0.675, 0.745, 36, camp, 25); path([0.545, walk], [0.545, 0.8], [0.72, 0.8], [0.72, walk]);
  put(0.79, 0.77, 32, wagons, 30);
  const stall = (x: number, y: number, n: number) => { if (k.free(x - 1, y - 1, n * 4 + 2, 9)) booth(k, x, y, n, k.pick(PAINT)); };
  for (let a = 6; a < W - 12; ) { const n = k.int(2, 5); if (turn) { stall(lane - 11 - n * 4, a, n); stall(lane + 10, a, n); a += 11; } else { stall(a, lane + 10, n); if (k.r() < 0.6) stall(a, lane - 18, n); a += n * 4 + (k.r() < 0.24 ? k.int(22, 44) : k.int(2, 4)); } }
  for (let a = 8; a < H * 0.56; a += 13) for (const s of [-1, 1]) { if ((a / 13 + (s < 0 ? 3 : 0)) % 7 < 2.5) continue; const n = k.int(2, 3); if (turn) stall(a, h / 2 + (s < 0 ? -18 : 9), n); else stall(w / 2 + (s < 0 ? -10 - n * 4 : 9), a + 26, n); }
  // Hinter den Kulissen: Wohnwagen und Autos
  const [px, py] = at(0.53, 0.92);
  const lot = turn ? { x: w * 0.9, y: h * 0.53, w: w * 0.09, h: h * 0.2 } : { x: px, y: py - 4, w: w * 0.2, h: h - py - 2 };
  k.rect(lot.x, lot.y, lot.w, lot.h, '#30203c', OPEN);
  for (let y = lot.y + 3; y < lot.y + lot.h - 5; y += 8) for (let x = lot.x + 3; x < lot.x + lot.w - 5; x += 5) if (k.r() < 0.75) k.rect(x, y, 3, 5, k.pick(['#8a4a68', '#5a7a98', '#a89a5c', '#8a8098', '#4a3a58']), BUILT);
  for (let i = 0; i < 5; i++) { const [x, y] = at(0.535 + i * 0.038, 0.828); if (k.free(x, y, 15, 9)) { const c = k.pick(['#c8b8c8', '#a88ab0', '#8ab0b8']); k.shade(x + 1, y + 8, 15, 2, 0.6); k.rect(x, y, 15, 8, c, BUILT); k.rect(x, y, 15, 1, tint(c, 1.3)); k.rect(x + 2, y + 2, 5, 3, '#3a2a50'); k.panes(x + 9, y + 3, 4, 2); } }
  // Baumreihen fassen den Platz ein und säumen die Wege, dazwischen bleibt die Wiese frei und dunkel.
  for (const v of [0.02, 0.985]) { const [a, b] = [at(0.01, v), at(0.99, v)]; k.avenue(a[0], a[1], b[0], b[1], 13, 4); }
  for (const u of [0.008, 0.992]) { const [a, b] = [at(u, 0.05), at(u, 0.97)]; k.avenue(a[0], a[1], b[0], b[1], 13, 4); }
  for (const o of [-1, 1]) { const [a, b] = [at(0.5 + o * 0.016, 0.7), at(0.5 + o * 0.016, 0.97)]; k.avenue(a[0], a[1], b[0], b[1], 14, 4); }
  for (let t = 0; t < 6.28; t += 0.21) { const [x, y] = [lx + Math.cos(t) * W * 0.158, ly + Math.sin(t) * 47 * tall]; if (k.free(x - 4, y - 4, 8, 8)) k.tree(x, y, 4); }
  // Tretboote
  for (let i = 0; i < 7; i++) { const [x, y] = [lx + Math.cos(i * 0.9 + 0.3) * W * 0.1, ly + Math.sin(i * 0.9 + 0.3) * 22]; if (k.at(x, y) === WATER && k.at(x + 8, y + 5) === WATER) { k.rect(x, y, 7, 5, WHITE, BUILT); k.rect(x + 1, y + 1, 5, 3, k.pick(PAINT)); } }
  for (let a = 0; a < 6.28; a += 0.45) k.lamp(rx + Math.cos(a) * (R - 8), ry + Math.sin(a) * (R - 8));
  k.mark('ring', rx, ry); k.mark('ring', R, R);
  // Hier hängen die Lichterketten: in Bögen über der Gasse.
  for (const s of [-1, 1]) for (let a = 2; a < W; a += 4) { const sag = Math.round(3 * Math.abs(Math.sin((a / 28) * Math.PI))); const o = lane + s * 9 + sag; if (turn) k.mark('string', o, a); else k.mark('string', a, o); }
}

export const map: CityPlan = {
  seed: 71,
  zoom: 1.28,
  ground: '#33283f',
  main: '#b83a94', road: '#a43686', alley: '#7a3070', kerb: '#331a40', rail: '#ff9adf', lane: '#ffb8e8', node: '#ffd8f4',
  plaza: '#5c2f6c', wall: '#371a4c', park: '#2c3a38', tree: '#4a7a5a',
  windows: ['#ffe3a0', '#ff9ad8', '#9fefff'],
  shadow: 7,
  water: { color: '#2a2f86', shore: '#a8609c', glint: '#8f9bff', reach: 12 },
  build,
  poster(g, { spots, marks }) {
    const [x, y, R] = [spots[11]!.x, spots[11]!.y - 6, Math.round(spots[11]!.w * 0.85)];
    const dot = (a: number, d: number, size: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x + Math.cos(a) * d - size / 2), Math.round(y + Math.sin(a) * d - size / 2), size, size); };
    for (const s of [-1, 1]) for (let d = 0; d < R; d++) { g.fillStyle = '#8a4a9c'; g.fillRect(Math.round(x + s * d * 0.42), Math.round(y + d), 2, 1); }
    for (let i = 0; i < 12; i++) for (let d = 3; d < R; d++) dot((i / 12) * 6.2832 + 0.13, d, 1, '#c98ae0');
    for (let a = 0; a < 6.2832; a += 0.02) { dot(a, R, 2, '#ff8ae2'); dot(a, R * 0.62, 1, '#b98cff'); }
    dot(0, 0, 6, '#fff3c4');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832 + 0.13; dot(a, R, 5, PAINT[i % PAINT.length]!); dot(a, R, 2, WHITE); }
    // Ein Zug steht mitten in der Achterbahn.
    for (let j = 0; j < 6; j++) { const q = marks.ride![Math.floor(marks.ride!.length * 0.3) - j * 3]; if (q) { g.fillStyle = j ? PAINT[j % PAINT.length]! : '#ffffff'; g.fillRect(q.x - 2, q.y - 2, 5, 4); } }
  },
};

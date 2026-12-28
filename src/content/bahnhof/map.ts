import { art, type Box, BUILT, type Kit, OPEN, RAIL, tint } from '../../view/mapkit';
import type { CityPlan } from '../../view/style';
import { buses, campus, cargo, colony, engines, farm, museum, opera, palms, park, type Place, stadium, zoo } from './places';

const STONE = ['#66707e', '#5c6674', '#74706a', '#5a5e6c'] as const;
const TILE = ['#8a5638', '#7a4c38', '#94643c'] as const;
const WAGON = ['#b84a3a', '#4a86a8', '#b08a3a', '#8a9098', '#5f7a58'] as const;
const TRACK = { bed: '#3e3526', tie: '#6a5034', rail: '#a8a090' };
const FLOWER = art({ p: '#ff8fc0', y: '#ffd23c', g: '#6aa05a' }, '..pp.pp..', '.ppppppp.', '.ppyyypp.', '..pyyyp..', '.ppyyypp.', '.ppppppp.', '..pp.pp..');
const BIKE = art({ w: '#fff3b0', k: '#2a2a30' }, '...w...w..', '...wwww...', '.ww.ww.ww.', 'w..ww.w..w', 'w..w.ww..w', '.ww....ww.');
const HORN = art({ y: '#ffd23c' }, '......yy.', '.....y.y.', 'yyyyyyyyy', 'y..yy.y.y', 'y...y..yy', 'yyyyy....');
const SAUSAGE = art({ r: '#d8603a', b: '#f0c070', m: '#ffe14a' }, '.bbbbbbb.', 'rrrrrrrrr', 'rmrmrmrmr', '.bbbbbbb.');
const CLOCK = art({ w: '#fff6dc', k: '#2a2a30' }, '..www..', '.wwkww.', 'wwwkwww', 'wwwkkww', 'wwwwwww', '.wwwww.', '..www..');

/** Gründerzeit: geschlossener Block, innen ein stiller Hof. */
function quad(k: Kit, b: Box): void {
  k.rect(b.x, b.y, b.w, b.h, '#4a3c28');
  const h = k.int(8, 12);
  const roof = k.pick(k.r() < 0.6 ? STONE : TILE);
  const [x, y, w, d] = [b.x + 2, b.y + h - 1, b.w - 5, b.h - h];
  if ((w < 40 || d < 34) && d > 44) {
    // Zu schmal für einen Hof: zwei Zeilen, dazwischen Gärten
    const m = Math.floor(b.h / 2);
    quad(k, { ...b, h: m }); quad(k, { ...b, y: b.y + m, h: b.h - m }); return;
  }
  if (w < 40 || d < 34) { const n = Math.max(1, Math.round(w / 20)); for (let i = 0; i < n; i++) { const q = i % 2 ? tint(roof, 1.1) : roof; if (k.r() < 0.5) k.hip(x + (i * w) / n, y, w / n - 1, Math.min(d, 26), h, q); else k.gable(x + (i * w) / n, y, w / n - 1, Math.min(d, 26), h, q, k.r() < 0.5); } return; }
  const t = 11;
  k.gable(x, y, w, t, h, roof, true);
  k.lawn({ x: x + t, y: y + t - h + 9, w: w - 2 * t, h: d - t }, k.r() < 0.5 ? k.plan.park : '#5c4a30');
  for (let i = x + t + 6; i < x + w - t - 3; i += k.int(10, 16)) k.tree(i, y + d / 2 + 1, k.int(2, 4));
  k.gable(x, y + t, t, d - 2 * t, h, tint(roof, 0.95), false, { blind: true });
  k.gable(x + w - t, y + t, t, d - 2 * t, h, tint(roof, 0.95), false, { blind: true });
  k.gable(x, y + d - t, w, t, h, tint(roof, 1.05), true);
}
/** Abgestellter Güterzug auf einem geraden Gleis. */
function freight(k: Kit, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const c = k.pick(WAGON);
    const q = x + i * 19;
    if (![0, 9, 17].every((d) => k.at(q + d, y) === RAIL)) continue;
    k.shade(q + 1, y + 4, 18, 2, 0.6);
    k.rect(q, y - 4, 17, 8, c, BUILT); k.rect(q, y - 4, 17, 1, tint(c, 1.4)); k.rect(q + 17, y - 1, 2, 2, '#2a2a30', BUILT);
    if (i % 3 === 1) for (let j = 2; j < 15; j += 3) k.rect(q + j, y - 2, 2, 4, tint(c, 0.65)); else k.rect(q + 2, y - 2, 13, 3, tint(c, 1.15));
  }
}

function build(k: Kit): void {
  const { w, h } = k;
  const even = (v: number) => Math.round(v / 2) * 2;
  const n = 6;
  const Y = even(h * 0.5); // Mitte des Gleisfelds
  const X = even(w * 0.235); // hier endet die Halle
  const half = (n / 2) * 13;
  const T: [number, number] = [w * 0.7, Y - 4];
  // Zwei durchgehende Gleise für den Stadtverkehr oben, darunter der Fächer: sechs Gleise aus der Halle laufen zusammen und ziehen schräg davon.
  const city = [Y - half - 17, Y - half - 6];
  const lines: [number, number][][] = city.map((y) => [[-6, y], [w + 6, y]]);
  const ys = Array.from({ length: n }, (_, i) => Math.round(Y + 1 + (i - (n - 1) / 2) * 13));
  ys.forEach((y, i) => { const o = i < 3 ? -6 : 6; lines.push([[X - 60, y], [w * 0.44 + Math.abs(i - 3) * 8, y], [T[0], T[1] + o + i * 1.5], [T[0] + w * 0.04, T[1] + 6 + o + i * 1.5]]); });
  for (const o of [-6, 6]) lines.push([[T[0], T[1] + o + 3], [T[0] + w * 0.06, T[1] + o + 9], [w + 20, h * 0.86 + o]]);
  // Abzweig zum Lokschuppen
  const D: [number, number] = [w * 0.86, 26 + h * 0.17];
  lines.push([[T[0] + 4, T[1] - 2], [w * 0.79, city[1]! - 2], [D[0] - 8, D[1] + 22], [D[0], D[1]]]);
  // Abstellgleise unten
  const side = [Y + half + 13, Y + half + 26].map(Math.round) as [number, number];
  for (const y of side) lines.push([[w * 0.3, y], [w * 0.62, y], [T[0] + w * 0.06, T[1] + 20]]);
  k.rect(X - 4, city[0]! - 7, w * 0.56, side[1] - city[0]! + 14, '#3a3222', RAIL);
  k.tracks(lines, TRACK);

  const [top, low] = [city[0]! - 8, side[1] + 8];
  // Straßen: ein breiter Boulevard zum Bahnhof, zwei Brücken über die Gleise
  const V = even(w * 0.055);
  const B1 = even(w * 0.4);
  const B2 = even(w * 0.615);
  k.street(false, top - 6, 0, w, 8);
  k.street(false, low + 5, 0, w * 0.7, 8);
  k.street(true, B1, 0, h, 8, false);
  k.street(true, B2, 0, h, 8, false);
  k.street(true, V, 0, top - 4, 6); k.street(true, V, low + 2, h, 6);
  const o = { min: 40, max: 74, size: () => 6 };
  // Erst große Felder für die besonderen Orte, der Rest wird in Wohnblöcke geteilt.
  const roomy = { min: 84, max: 170, size: () => 6 };
  const areas = [[V + 3, 0, B1 - 4, top - 10], [B1 + 4, 0, B2 - 4, top - 10], [B2 + 4, 0, D[0] - 58, top - 10], [V + 3, low + 9, B1 - 4, h], [B1 + 4, low + 9, B2 - 4, h], [B2 + 4, low + 9, w * 0.815, h]] as const;
  const fields = areas.flatMap(([x0, y0, x1, y1]) => k.split({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, roomy));
  const later: (() => void)[] = [];
  const at = (fx: number, fy: number, minW: number, minH: number, paint: Place) => { const b = k.take(fields, fx, fy, minW, minH); if (b) later.push(() => paint(k, b, Math.round(b.x + b.w / 2), Math.round(b.y + b.h / 2))); };
  if (fields.length > 11) { at(0.12, 0.1, 100, 90, zoo); at(0.7, 0.1, 110, 90, stadium); at(0.3, 0.34, 74, 74, museum); at(0.5, 0.3, 60, 62, opera); at(0.2, 0.72, 100, 80, park); at(0.46, 0.95, 74, 74, campus); at(0.33, 0.95, 74, 70, palms); at(0.74, 0.7, 90, 60, cargo); at(0.6, 0.72, 74, 60, buses); }
  const blocks = fields.flatMap((b) => k.split(b, o));
  k.pave();
  // Links vom Bahnhof liegt der Vorplatz mit Taxis.
  const hall: Box = { x: V + 26, y: Y - half - 2, w: X - V - 20, h: half * 2 + 6 };
  k.square({ x: 0, y: top, w: hall.x - 3, h: low - top }, '#6e5a3a');
  k.square({ x: 0, y: top, w: X + 2, h: hall.y - top }, '#6e5a3a');
  k.square({ x: 0, y: hall.y + hall.h, w: X + 2, h: low - hall.y - hall.h }, '#6e5a3a');
  k.tracks(city.map((y) => [[-6, y], [X + 6, y]]), TRACK);
  for (let y = hall.y + 10; y < hall.y + hall.h - 6; y += 9) { k.rect(hall.x - 16, y, 7, 4, '#ffd23c', BUILT); k.rect(hall.x - 14, y, 3, 4, '#5a4a20'); }
  k.avenue(6, hall.y + 2, 6, hall.y + hall.h, 11, 3);
  // Blumenrondell mit Uhr, die Straßenbahn wendet darum.
  if (hall.x > 90) { const [q, r] = [Math.round(hall.x * 0.46), Math.round(hall.y + hall.h / 2)]; k.hoop(q, r, 25, 1, '#c8b890'); k.hoop(q, r, 21, 1, '#c8b890'); k.disc(q, r, 15, '#5c6632'); k.hoop(q, r, 12, 2, '#d85a7a'); k.hoop(q, r, 8, 2, '#ffd23c'); k.rect(q, r - 12, 2, 13, '#3a3426'); k.stamp(q, r - 14, CLOCK); }

  const todo: (() => void)[] = [];
  const seat = (i: number, fx: number, fy: number, bw: number, bd: number, paint: (x: number, y: number) => void) => {
    const b = k.seat(blocks, fx, fy, bw, bd);
    k.square(b, '#5e4c30');
    todo.push(() => { k.avenue(b.x + 3, b.y + b.h - 3, b.x + b.w - 3, b.y + b.h - 3); k.house(i, b.x + b.w / 2, b.y + b.h / 2 - 2, bw, bd, paint); });
  };
  seat(1, 0.1, 0.08, 34, 32, (x, y) => { // Blumenladen mit Beeten
    k.gable(x - 13, y - 3, 26, 12, 8, '#6a8a5a', true); k.stamp(x, y - 5, FLOWER); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) k.rect(x - 13 + i * 3, y + 10 + j * 3, 2, 2, ['#ff8fc0', '#ffd23c', '#fff6dc', '#c98aff'][(i + j) % 4]!);
  });
  seat(8, 0.28, 0.12, 50, 44, (x, y) => { // Bahnhofshotel: zwei Flügel und Mansarde
    k.hip(x - 21, y - 2, 42, 18, 17, '#7a5a4a'); for (const s of [-21, 11]) k.hip(x + s, y + 2, 10, 16, 21, '#8a6a52'); k.rect(x - 9, y - 10, 18, 5, '#2a2430'); k.panes(x - 8, y - 9, 17, 3, 3); k.rect(x - 1, y - 24, 1, 9, '#fff6dc'); k.rect(x, y - 24, 6, 4, '#ff6a4d');
  });
  seat(2, 0.48, 0.1, 44, 32, (x, y) => { // Wartehalle: gläserne Tonne
    k.flat(x - 19, y - 2, 38, 14, 8, '#7a8890', { plain: true }); for (let j = 0; j < 10; j++) k.rect(x - 17, y - 9 + j, 34, 1, tint('#a8c8c8', 1.15 - Math.abs(j - 3) * 0.1)); for (let i = 0; i < 34; i += 4) k.rect(x - 17 + i, y - 9, 1, 10, '#5a6a70'); k.stamp(x, y - 5, CLOCK);
  });
  seat(3, 0.63, 0.1, 30, 28, (x, y) => { // Imbiss
    k.flat(x - 11, y - 1, 22, 11, 7, '#a8482f', { plain: true }); k.stamp(x, y - 2, SAUSAGE); for (let i = 0; i < 24; i += 2) k.rect(x - 12 + i, y + 9, 2, 3, i % 4 ? '#ffcf5a' : '#fff6dc'); k.chimney(x + 8, y - 6, 4);
  });
  seat(9, 0.12, 0.9, 58, 40, (x, y) => { // Busbahnhof: schräge Buchten unter langen Dächern
    k.rect(x - 26, y - 17, 52, 34, '#3a3428');
    for (let i = 0; i < 6; i++) { const c = i % 2 ? '#ffcf5a' : '#d8603a'; const q = x - 23 + i * 8; k.rect(q, y - 13, 5, 13, c, BUILT); k.rect(q + 1, y - 12, 3, 2, '#2a3440'); k.rect(q + 1, y - 8, 3, 6, tint(c, 1.25)); k.rect(q + 6, y - 14, 1, 15, '#fff0b8'); }
    k.flat(x - 24, y + 7, 48, 8, 6, '#8a94a0', { plain: true });
  });
  seat(4, 0.3, 0.9, 34, 30, (x, y) => { // Fahrradladen
    k.gable(x - 13, y - 1, 26, 12, 9, '#4f7f8a', true); k.stamp(x, y - 4, BIKE); for (let i = 0; i < 8; i++) k.rect(x - 12 + i * 3, y + 11, 2, 2, i % 3 ? '#a98bff' : '#ffe14a');
  });
  seat(6, 0.49, 0.9, 48, 40, (x, y) => { // Postamt
    k.hip(x - 20, y - 4, 40, 16, 12, '#c09438'); k.flat(x - 7, y + 2, 14, 12, 14, '#d8ac48', { plain: true }); k.stamp(x, y - 7, HORN); for (const s of [-18, 13]) k.rect(x + s, y + 13, 5, 3, '#ffd23c');
  });
  seat(7, 0.72, 0.9, 74, 38, (x, y) => { // Güterhalle: lang, mit Laderampe
    k.gable(x - 33, y - 3, 66, 15, 9, '#7a4c38', true); for (let i = 0; i < 66; i += 11) { k.rect(x - 31 + i, y - 10, 6, 2, '#ffe9a8'); k.rect(x - 31 + i, y + 5, 7, 7, '#2a1f18', BUILT); k.rect(x - 30 + i, y + 6, 5, 4, k.pick(WAGON)); } k.rect(x - 35, y + 13, 70, 3, '#b9a27a'); k.panes(x - 32, y + 13, 64, 3, 6);
  });
  for (const b of [{ x: -30, y: 0, w: V + 27, h: top * 0.5 }, { x: -30, y: top * 0.5, w: V + 27, h: top * 0.5 - 10 }, { x: -30, y: low + 9, w: V + 27, h: h - low }]) { k.lawn(b); k.rect(V / 2 - 3, b.y, 3, b.h, '#8a7248'); k.avenue(V / 2 - 10, b.y, V / 2 - 10, b.y + b.h, 13, 4); k.avenue(V / 2 + 8, b.y, V / 2 + 8, b.y + b.h, 13, 4); }
  for (const b of blocks) {
    if (b.y + b.h > h + 10 && b.h < 16) { k.lawn(b); continue; }
    quad(k, b);
  }

  for (const f of later) f();

  // Bahnsteige mit Dach, dazwischen stehen Züge
  for (let i = 0; i < n - 1; i += 2) {
    const p = Math.round((ys[i]! + ys[i + 1]!) / 2);
    k.rect(X + 2, p - 1, w * 0.18, 3, '#b9a27a', OPEN); for (let x = X + 8; x < X + w * 0.17; x += 12) { k.rect(x, p, 2, 1, '#ff8a3c'); k.lamp(x + 1, p); }
  }
  for (const [i, x, c] of [[0, X + 6, 0], [3, X + 4, 1], [5, X + 30, 2]] as const) for (let j = 0; j < 4; j++) {
    const [q, y, col] = [x + j * 24, ys[i]!, WAGON[c]!];
    if (q + 23 > B1 - 6) break;
    k.rect(q, y - 5, 23, 10, col, BUILT); k.rect(q + 1, y - 3, 21, 6, '#d8d4c8'); for (let t = 3; t < 21; t += 4) { k.rect(q + t, y - 5, 2, 1, '#fff3b0'); k.rect(q + t, y + 4, 2, 1, '#fff3b0'); }
  }
  freight(k, w * 0.33, side[0], 7); freight(k, w * 0.38, side[1], 9);
  for (let x = 40; x < w; x += 70) if (k.at(x, city[0]! - 8) !== BUILT) k.mark('signal', x, city[(x / 70) & 1]! + ((x / 70) & 1 ? 7 : -8));
  k.mark('city', 0, city[0]!); k.mark('city', 0, city[1]!);
  // Hinter der Weiche fängt das Land an: Felder unter der Strecke, darüber die Siedlung der Eisenbahner.
  k.lawn({ x: w * 0.7, y: low - 20, w: w * 0.3, h: h * 0.5 }, '#4a4226');
  k.lawn({ x: w * 0.72, y: top, w: w * 0.28, h: 90 }, '#4a4226');
  farm(k, { x: Math.round(w * 0.83), y: Math.round(h * 0.6), w: Math.ceil(w * 0.17), h: Math.ceil(h * 0.4) }, 0, 0);
  const homes: Box = { x: Math.round(w * 0.815), y: city[1]! + 10, w: Math.ceil(w * 0.185), h: Math.round(Y + h * 0.055) - city[1]! - 10 };
  if (homes.h > 40) colony(k, homes, 0, 0);

  // Lokschuppen: Halbkreis aus Ständen um die Drehscheibe
  const [dx, dy] = [Math.round(D[0]), Math.round(D[1])];
  k.lawn({ x: w * 0.86 - 58, y: 0, w: 200, h: top - 10 }, '#4a4226'); k.disc(dx, dy, 56, '#4a3c28'); 
  const yard: Box = { x: Math.round(D[0] + 62), y: 8, w: Math.floor(w - D[0] - 66), h: Math.min(140, top - 24) };
  if (yard.w > 56) engines(k, yard, Math.round(yard.x + yard.w / 2), 0);
  k.tracks([[[w * 0.79, city[1]! - 2], [dx - 8, dy + 22], [dx, dy]]], TRACK);
  k.house(5, dx, Math.max(26, dy - 30), 92, 34, () => {
    for (let a = 0; a <= 180; a += 1) for (let r = 31; r < 52; r += 0.7) {
      const t = (a / 180) * Math.PI + Math.PI;
      const stall = Math.floor(a / 20);
      const c = r < 34 ? '#2a1f18' : a % 20 < 1.5 ? '#c8a070' : tint(stall % 2 ? '#8a5638' : '#7a4a34', r > 42 ? 0.78 : 1.1);
      k.rect(dx + Math.cos(t) * r, dy + Math.sin(t) * r, 1, 1, c, BUILT);
    }
    for (let a = 10; a < 180; a += 20) { const t = (a / 180) * Math.PI + Math.PI; const [ex, ey] = [dx + Math.cos(t) * 32, dy + Math.sin(t) * 32]; k.panes(ex - 1, ey - 1, 3, 3); k.line(dx + Math.cos(t) * 20, dy + Math.sin(t) * 20, dx + Math.cos(t) * 30, dy + Math.sin(t) * 30, 2, TRACK.rail); k.rect(dx + Math.cos(t) * 43, dy + Math.sin(t) * 43 - 2, 2, 3, '#2a1f18'); }
  }, false);
  k.house(10, dx, dy, 40, 40, () => { // Drehscheibe
    k.disc(dx, dy, 19, '#8a7a5c', BUILT); k.disc(dx, dy, 17, '#2f281c'); k.line(dx - 12, dy + 10, dx + 12, dy - 10, 9, '#8a7248'); k.line(dx - 13, dy + 8, dx + 11, dy - 12, 1, '#e8dcc0'); k.line(dx - 11, dy + 12, dx + 13, dy - 8, 1, '#e8dcc0');
    k.line(dx - 5, dy + 4, dx + 6, dy - 5, 6, '#b84a3a'); k.disc(dx, dy, 2, '#ffe9a8'); for (let a = 0; a < 6.2; a += 0.52) k.panes(dx + Math.cos(a) * 18 - 1, dy + Math.sin(a) * 18 - 1, 3, 3);
  }, false);
  for (const f of todo) f();
  // Stellwerk auf Stelzen über den Gleisen
  k.house(0, w * 0.69, top + 6, 30, 26, (x, y) => { k.flat(x - 11, y - 2, 22, 11, 11, '#9a6a40', { plain: true }); k.rect(x - 12, y - 4, 24, 5, '#2a2430', BUILT); k.panes(x - 11, y - 3, 23, 3, 3); k.rect(x + 6, y - 20, 1, 8, '#fff6dc'); k.chimney(x - 8, y - 12, 4); });

  // Hauptbahnhof: drei Glashallen nebeneinander, vorn das Empfangsgebäude mit Uhrturm
  k.house(11, hall.x + hall.w / 2, hall.y + hall.h / 2, hall.w, hall.h, () => {
    const third = hall.h / 3;
    const [gx, gw] = [hall.x + 24, hall.w - 24];
    for (let i = 0; i < 3; i++) for (let j = 0; j < third; j++) {
      const v = (j / third) * 2 - 1;
      k.rect(gx, hall.y + i * third + j - 5, gw, 1, tint('#8fa8a0', 1.18 - Math.abs(v + 0.25) * 0.75), BUILT);
    }
    for (let x = gx; x < gx + gw; x += 7) k.rect(x, hall.y - 5, 1, hall.h, '#4a5a5c');
    for (let i = 0; i < 3; i++) { k.rect(gx, hall.y - 5 + (i + 0.5) * third - 1, gw, 2, '#f0e4b8'); k.rect(gx, hall.y - 6 + i * third, gw, 2, '#5a4a34'); }
    k.shade(gx + gw, hall.y, 5, hall.h - 3, 0.6);
    k.flat(hall.x, hall.y + 12, 24, hall.h - 16, 16, '#a8885a', { plain: true, wall: '#4a3a2c' });
    for (let y = hall.y + 4; y < hall.y + hall.h - 26; y += 8) { k.rect(hall.x - 1, y, 3, 5, '#fff0b8'); k.rect(hall.x + 6, y, 12, 4, '#8a6e48'); }
    k.flat(hall.x + 4, hall.y + hall.h / 2 + 4, 15, 13, 30, '#c8a468', { wall: '#5a4632', plain: true }); k.hip(hall.x + 4, hall.y + hall.h / 2 - 26, 15, 13, 0, '#5f8a78', { blind: true }); k.stamp(hall.x + 11, hall.y + hall.h / 2 - 6, CLOCK); k.rect(hall.x + 11, hall.y + hall.h / 2 - 34, 1, 10, '#ffe9a8');
  });
}

export const map: CityPlan = {
  seed: 47,
  zoom: 1.41,
  ground: '#4e4029',
  main: '#c8962f', road: '#b8882c', alley: '#94702c', kerb: '#3a3020', rail: '#e8c878', lane: '#fff0b8', node: '#fff6dc',
  plaza: '#77613c', wall: '#33302f', park: '#4c4a2a', tree: '#7a7a3a',
  windows: ['#cfe6ff', '#ffe9a8', '#ffc648'],
  shadow: 10,
  water: { color: '#4a3e2a', shore: '#c09a55', glint: '#5e4f36' },
  build,
};

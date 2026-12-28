import { KARU } from '../../data/balance';
import { along, loop, smoke, spokes, train } from '../../view/life';
import { map } from './map';
import { PIXEL } from '../../view/style';
import { blast, needles, pull, spark } from '../../view/pops';
import { burst, carousel, swirl } from '../../view/signs';
import type { ComboLooks, KindLook, QuarterLook } from '../../view/style';

/** Lampe, Block mit Blitz, Stern, Hufeisen. */
export const kinds = {
  n: {
    color: '#5fe3ff',
    pop: spark,
    rows: ['...aaa...', '..abbba..', '.abbbbba.', 'abbwwbbba', 'abbwwbbba', 'abbbbbbca', '.abbbbca.', '..abcca..', '...aaa...'],
    colors: { a: '#0f5f86', b: '#5fe3ff', w: '#ffffff', c: '#2aa9d0' },
  },
  b: {
    color: '#ff8a3c',
    pop: blast,
    rows: ['..aaaaaaaaa..', '.abbbbbbbbba.', 'abbwwbbbkkbba', 'abwwbbbkkbbba', 'abbbbbkkbbbba', 'abbbbkkkkkbba', 'abbbbbbkkbbba', 'abbbbbkkbbbca', 'abbbbkkbbbcca', 'abbbbkbbbbcca', 'abbbbbbbbccca', '.abbbbbcccca.', '..aaaaaaaaa..'],
    colors: { a: '#7a2f0c', b: '#ff8a3c', w: '#ffe3c2', c: '#d2601c', k: '#fff3c4' },
  },
  s: {
    color: '#ff6ac8',
    pop: needles,
    rows: ['.....a.....', '.....a.....', '..a.aba.a..', '...abbba...', '..abwwbba..', 'aabbwwbbbaa', '..abbbbca..', '...abbca...', '..a.aca.a..', '.....a.....', '.....a.....'],
    colors: { a: '#ffa8e2', b: '#ff6ac8', w: '#ffffff', c: '#c42f8c' },
  },
  m: {
    color: '#ff4f5e',
    pop: pull,
    rows: ['..aaaaaaa..', '.abbbbbbba.', 'abbwbbbbbca', 'abwbaaabbca', 'abba...abca', 'abba...abca', 'abba...abca', 'awwa...awwa', 'awwa...awwa', 'aaaa...aaaa'],
    colors: { a: '#7e1220', b: '#ff4f5e', w: '#ffffff', c: '#cc2f3a' },
  },
} satisfies Record<string, KindLook>;

/** Brunnen, Blumenbeet, goldenes Denkmal, Sternlaterne, Festzelt. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['...aaaaa...', '..abbbbba..', '.abbwbbwbba', 'abbbbwbbbba', 'abwbwwwbwba', 'abbbbwbbbba', '.abbwbbwba.', '..abbbbba..', '...aaaaa...'], colors: { a: '#c9b8d8', b: '#2f8fd0', w: '#e6fbff' } },
  { rows: ['...ggggg...', '..gpgygpg..', '.gygpgpgyg.', 'gpgyggggpgg', 'ggpgyyygygg', 'gpgyggggpgg', '.gygpgpgyg.', '..gpgygpg..', '...ggggg...'], colors: { g: '#3f8a4a', p: '#ff6ac8', y: '#ffd23c' } },
  { rows: ['....ggg....', '....gwg....', '..g.ggg.g..', '...ggggg...', '....ggg....', '....g.g....', '....g.g....', '..sssssss..', '.sssssssss.'], colors: { g: '#ffd23c', w: '#fff8d8', s: '#8d7f9c' } },
  { rows: ['.....y.....', '.....y.....', '...yyyyy...', '.yyywwwyyy.', '...ywwwy...', '..yyyyyyy..', '..yy.k.yy..', '.....k.....', '....kkk....'], colors: { y: '#ff8ad6', w: '#ffffff', k: '#6a5a80' } },
  { rows: ['.....y.....', '....rwr....', '...rrwrr...', '..rrwwwrr..', '.rrrwwwrrr.', 'rrwwwwwwwrr', 'r.w.kkk.w.r', '..w.kkk.w..', '..w.kkk.w..'], colors: { y: '#ffd23c', r: '#ff4f5e', w: '#fff1d6', k: '#3a1f40' } },
];

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#0b0818', street: '#f08a3e', accent: '#ffb255', ink: '#fff1d6', outline: '#080512', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: map,
  starts: [
    { does: ['chimney', 'ember'], color: '#ffb45a' }, // Bäckerei
    { does: ['floors', 'birds'], color: '#ffd98a' }, // Wohnblock
    { does: ['sign', 'crowd'], color: '#5fe0d0' }, // Kiosk
    { does: ['sign', 'crowd'], color: '#ff5a7a' }, // Kino
    { does: ['floors', 'chimney'], color: '#ffd98a' }, // Altbau
    { does: ['floors', 'sign'], color: '#ffc24a' }, // Hotel
    { does: ['floors', 'van'], color: '#f8fbff' }, // Krankenhaus
    { does: ['sign', 'party'], color: '#c07aff' }, // Spielhalle
    { does: ['floors'], color: '#9fd8ff' }, // Bürohaus
    { does: ['bell', 'birds'], color: '#ffd23c' }, // Rathaus
    { does: ['floors', 'beam'], color: '#ffd98a' }, // Hochhaus
    { does: ['waves', 'beam'], color: '#ff7a5a' }, // Funkturm
  ],
  life(p, { lit, now, on, shine }) {
    const { city } = p;
    // Aus manchen Schornsteinen steigt Rauch, sobald dort geheizt wird.
    (city.marks.chimney ?? []).forEach((c, i) => { if (i % 5 === 0 && on(c.x, c.y)) smoke(p, c.x, c.y, now, i, '#e8c9b8', 0.8); });
    // Mühlrad und Windmühle drehen sich, sobald dort Licht ist.
    for (const q of city.marks.mill ?? []) if (on(q.x, q.y)) { spokes(p, q.x, q.y, 7, 8, now * 0.8, '#c89a5c', 1); p.cars.dot(q.x * PIXEL, q.y * PIXEL, 6, '#5a3a28'); }
    for (const q of city.marks.vanes ?? []) if (on(q.x, q.y)) spokes(p, q.x, q.y, 14, 4, 0.4 + now * 0.5, '#f4e8d0', 2);
    // Der Ausflugsdampfer fährt den Fluss hinauf und wieder hinunter, mit Lichterkette an Bord.
    const way = city.marks.ferry ?? [];
    if (lit >= 2 && way.length > 9) {
      const f = along(way, now * 0.012);
      const flat = Math.abs(f.dx) > Math.abs(f.dy);
      const [l, b] = [13, 6];
      const day = Math.min(1, shine(f.x, f.y) * 1.6);
      const deck = (i: number, j: number, n: number, m: number, c: string) => { const [x, y, u, v] = flat ? [f.x + i, f.y + j, n, m] : [f.x + j, f.y + i, m, n]; p.cars.rect(Math.round(x) * PIXEL, Math.round(y) * PIXEL, u * PIXEL, v * PIXEL, c, day); };
      deck(-l / 2, -b / 2, l, b, '#7a3a34'); deck(-l / 2 + 1, -b / 2 + 1, l - 2, b - 2, '#f4e8d0'); deck(-3, -1, 6, 2, '#d8584a');
      for (let i = 0; i < 4; i++) deck(-5 + i * 3, i % 2 ? 1 : -2, 1, 1, '#ffd98a');
      p.light(f.x * PIXEL, f.y * PIXEL, 22 * PIXEL * day);
    }
    // Die Straßenbahn fährt quer durch die Stadt, soweit die Straßen Strom haben.
    if (lit < 1) return;
    const [row, col] = [city.runs[0]!, city.runs[1]!];
    for (let k = 0; k < (lit < 6 ? 1 : 2); k++) {
      const dir = k ? -1 : 1;
      train(p, { at: loop((now * 17 + 90 + k * 260) * dir, k ? city.h : city.w, 50), line: (k ? col : row).at - 2, vertical: !!k, dir, wagons: 2, size: [15, 5], body: '#ffd27a', roof: k ? '#4fa8a0' : '#d8463a', lamp: 26, shine });
    }
    // Ganz hell: Am Markt hängen Lichterketten, die langsam atmen.
    if (lit >= 12) for (const [i, q] of city.lamps.entries()) {
      if (i % 5 || !on(q.x, q.y)) continue;
      for (let j = -3; j <= 3; j++) p.cars.dot((q.x + j * 4) * PIXEL, (q.y - 1 - Math.abs(j) * 0.7) * PIXEL, 3, j % 2 ? '#ff8a6a' : '#fff3c4', 0.65 + 0.3 * Math.sin(now * 1.4 + j + i));
    }
  },
};

export const combos = {
  loch: {
    color: '#fff1d6',
    sign: swirl(3, 0.55, 1.1, 0.3),
    spot: { glow: '#b9a5ff', core: '#000000' },
    shade: 0.78,
    stop: [0.32, 0.12],
    rate: () => 0.5,
    play(fx, c, t) {
      fx.holes.push({ ...c, armed: false, t: 0, start: t });
    },
  },
  feuer: {
    color: '#ffd23c',
    sign: burst(12, 0.6, 0.3),
    spot: { glow: '#ffd23c', core: '#fff3c4' },
    shade: 0.62,
    stop: [0.45, 0.15],
    rate: (fx) => (fx.streaks.some((s) => s.rocket && s.t < s.d) ? 0.5 : 0.9),
    play(fx, c, _t, rockets) {
      const gold = '#ffd23c';
      fx.burst(c.x, c.y, gold, 46, 1.4);
      for (const r of rockets) fx.streak(r.from, r.to, r.wait, r.time, gold, true);
    },
  },
  karu: {
    color: '#ff8fd8',
    sign: carousel,
    spot: { glow: '#ff6ac8', core: '#ffffff' },
    shade: 0.68,
    stop: [0.4, 0.12],
    rate: () => 0.7,
    play(fx, c) {
      fx.burst(c.x, c.y, '#ff8fd8', 30, 0.9);
    },
    length: 4,
    draw(p, { x, y, scale, t, now, said, fx }) {
      const paint = ['#ff6ac8', '#fff3c4', '#ff4f5e'];
      const rings = (said[0]?.data ?? []) as { r: number; wait: number }[];
      const end = Math.max(0, ...rings.map((g) => g.wait)) + KARU.round;
      const out = Math.min(1, t / 0.2) * Math.min(1, Math.max(0, (end + 0.3 - t) / 0.3));
      if (!out) return;
      const turn = (t / KARU.round) * Math.PI * 2;
      // Dach in der Mitte: gestreift, dreht sich mit.
      p.addHalo(p.fxGlow, '#ff6ac8', x, y, 90 * scale, 0.7 * out);
      for (let i = 0; i < 48; i++) for (let j = 1; j <= 4; j++) {
        const a = (i / 48) * Math.PI * 2 + turn;
        p.fx.dot(x + Math.cos(a) * j * 7 * scale, y + Math.sin(a) * j * 7 * scale, 5 * scale, paint[Math.floor(i / 8) % 2]!, out);
      }
      for (const { r, wait } of rings) {
        const open = Math.min(1, Math.max(0, (t - wait + 0.22) / 0.22));
        const k = Math.min(1, Math.max(0, (t - wait) / KARU.round));
        const gone = Math.min(1, Math.max(0, (wait + KARU.round + 0.3 - t) / 0.3));
        if (!open || !gone) continue;
        const R = r * scale * open;
        p.ring(p.fx, x, y, R, 4, '#ff6ac8', 0.35 * gone);
        for (let j = 0; j < KARU.lights; j++) {
          const at = (j / KARU.lights + k) * Math.PI * 2;
          const color = paint[j % 3]!;
          // Kette vom Dach zum Licht.
          for (let d = 34 * scale; d < R - 10; d += 14) p.fx.dot(x + Math.cos(at) * d, y + Math.sin(at) * d, 3, '#ffd9f1', 0.4 * gone);
          // Ruhig: ein gleichmäßiger Ring, auf dem kleine Lichter wandern. Sonst blinkt jede Stelle, an der sie vorbeikommen.
          const [thick, white, halo, glow] = fx.calm ? [7, 0, 20, 0.5] : [13, 2, 38, 0.75];
          // Schweif bis dorthin, wo das Licht davor gestartet ist.
          const tail = Math.min(k, 1 / KARU.lights) * Math.PI * 2;
          for (let i = 0; i < 22; i++) {
            const a = at - (tail * i) / 22;
            p.fxGlow.dot(x + Math.cos(a) * R, y + Math.sin(a) * R, fx.calm ? thick : thick - i * 0.45, i < white ? '#ffffff' : fx.calm ? paint[0]! : color, (fx.calm ? 0.5 : 1 - i / 22) * gone);
          }
          const lx = x + Math.cos(at) * R;
          const ly = y + Math.sin(at) * R;
          p.addHalo(p.fxGlow, color, lx, ly, halo * (fx.calm ? 1 : 0.9 + 0.1 * Math.sin(now * 30 + j)), glow * gone);
          p.light(lx, ly, 60 * scale * gone);
        }
      }
    },
  },
} satisfies ComboLooks;

import { BASE } from '../../data/balance';
import type { Blast } from '../../core/chain';
import type { Effects } from '../../view/effects';
import type { Painter } from '../../view/painter';
import { map } from './map';
import { PIXEL } from '../../view/style';
import { floors, radio } from '../../view/pops';
import { bigbang, impact, orbits } from '../../view/signs';
import type { ComboLooks, KindLook, QuarterLook, SpecialLook } from '../../view/style';
import type { Cell, Floor, Radio, Strike } from './index';
import { num, say } from '../../lang';

const TAU = Math.PI * 2;
const ICE = '#dfeaff';
const MINT = '#53ffc9';
const BOLT = '#fff27a';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (k: number) => 1 - (1 - clamp(k)) ** 3;
/** Immer gleicher Zufall aus einer Zahl, damit Bilder nicht flackern. */
const dice = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };

/** Ein Stockwerk ist drei Bildpixel hoch. Der Turm wächst nach oben. */
const STOREY = 3;
export const kinds = {
  turm: {
    color: ICE,
    pop: floors,
    rows: [
      'aaaaaaaaaaaaa', 'abbbbbbbbbbba', 'abcccccccccba', 'abcddccrccgba', 'abcddcccccgba', 'abcccccccccba', 'aaaaaaaaaaaaa',
      'ayykyykyykyya', 'ayykyykyykyya', 'aaaaaaaaaaaaa',
    ],
    colors: { a: '#8fe6ff', b: '#ffffff', c: '#5f9cff', d: '#2f6fe0', r: '#ff4d5e', g: '#2f6fe0', y: '#ffffff', k: '#2350c8' },
    mark(p, { q, x, y, size, px, alpha, now }) {
      const n = Math.max(1, q.data?.floors ?? 1);
      // Langer Schatten nach rechts unten, je höher, desto länger.
      for (let i = 0; i < 5 + n * 5; i++) p.yards.rect(x - size * 0.42 + i * px, y + 3 * px + i * px * 0.6, size * 0.9, px * 1.2, '#04060f', 0.5 * alpha);
      const tex = p.sprites.turm;
      const h = tex.height * px;
      // Die Stockwerke liegen übereinander. Abgedunkelt wird darum über die Farbe, sonst schimmert alles durch.
      const tint = Math.round(255 * alpha) * 0x10101;
      for (let i = 1; i < n; i++) p.bodies.put(tex, x - size / 2, y - h / 2 - i * STOREY * px, size, h, tint, 1);
      // Warnlicht auf dem Dach
      const roof = y - h / 2 - (n - 1) * STOREY * px;
      if ((now * 0.8 + q.id * 0.37) % 1 < 0.3) p.addHalo(p.fxGlow, '#ff4d5e', x + 1.5 * px, roof + 3.5 * px, 8 * px, 0.9 * alpha);
    },
  },
  ant: {
    color: MINT,
    pop: radio,
    rows: [
      '.a.......a.', 'a..a...a..a', 'a.a..w..a.a', 'a.a.www.a.a', 'a..a.w.a..a', '.a...w...a.', '....rrr....', '....w.w....', '...rrrrr...', '...w...w...', '..rrrrrrr..', '..w.....w..', '.kkkkkkkkk.',
    ],
    colors: { a: MINT, w: '#ffffff', r: '#ff6a7a', k: '#1f7a66' },
    mark(p, { q, x, y, size, px, alpha, now }) {
      // Sie funkt leise vor sich hin.
      const k = (now * 0.7 + q.id * 0.31) % 1;
      const r = size * (0.45 + 0.55 * k);
      for (const side of [-1, 1]) for (let i = -3; i <= 3; i++) {
        const a = (side > 0 ? 0 : Math.PI) + i * 0.17;
        p.fxGlow.dot(x + Math.cos(a) * r, y - 3 * px + Math.sin(a) * r, 4, MINT, 0.75 * (1 - k) * alpha);
      }
    },
  },
} satisfies Record<string, KindLook>;

/** Andenken: Modellhochhaus, Sendemast, Abrissbirne, Pokal mit Stern, Fernrohr. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['....www....', '...wbbbw...', '...wyywy...', '...wbbbw...', '..wyywyyw..', '..wbbbbbw..', '..wyywyyw..', '..wbbbbbw..', '.kkkkkkkkk.'], colors: { w: '#ffffff', b: '#7d9bdc', y: '#ffe08a', k: '#40589a' } },
  { rows: ['.m...r...m.', 'm.m..r..m.m', 'm.m..w..m.m', '.m...r...m.', '....www....', '....r.r....', '...wwwww...', '...r...r...', '..kkkkkkk..'], colors: { m: MINT, r: '#ff6a7a', w: '#ffffff', k: '#40589a' } },
  { rows: ['yyyyyyyyy..', 'y.y.....s..', 'yy......s..', 'y.......s..', 'y......ggg.', 'y.....gwggg', 'y.....ggggg', 'y......ggg.', 'yyy........'], colors: { y: '#ffb52e', s: '#c0cce4', g: '#6b7a9c', w: '#ffffff' } },
  { rows: ['.....p.....', '..g.ppp.g..', '..ggpppgg..', 'gg.ggggg.gg', 'g..gwggg..g', '.gggwgggg..', '....ggg....', '.....g.....', '...ggggg...'], colors: { g: '#ffd23c', w: '#fff8d8', p: '#ff6ac8' } },
  { rows: ['........ww.', '......wwbw.', '....wwbbw..', '..wwbbww...', '.wbbwwk....', '..ww.kkk...', '....k.k.k..', '...k..k..k.', '..k...k...k'], colors: { w: '#ffffff', b: '#7dc4ff', k: '#8d9cc4' } },
];

export const look: QuarterLook = {
  keepsakes,
  style: { night: '#060a18', street: '#3f66b0', accent: '#8fc7ff', ink: '#eef5ff', outline: '#04060f', gold: '#ffd23c', unknown: '#ff7ae0' },
  city: map,
  starts: [
    { does: ['crowd', 'chimney'], color: '#ffd9a0' }, // Café
    { does: ['sign', 'van'], color: '#7dffb0' }, // Bankfiliale
    { does: ['van', 'sign'], color: '#ffd45a' }, // Tiefgarage
    { does: ['floors', 'sign'], color: '#ff9ab0' }, // Verlag
    { does: ['floors'], color: '#9fd0ff' }, // Versicherung
    { does: ['sign', 'crowd'], color: '#ff7ad0' }, // Kaufhaus
    { does: ['beam', 'crowd'], color: '#c8e0ff' }, // Kongresshalle
    { does: ['waves', 'beam'], color: '#ff5a6a' }, // Sender
    { does: ['ticker', 'floors'], color: '#7dffb0' }, // Börse
    { does: ['floors', 'sign'], color: '#ffd98a' }, // Luxushotel
    { does: ['floors', 'beam'], color: '#9fd0ff' }, // Zwillingsturm
    { does: ['beam', 'waves'], color: '#c8d8ff' }, // Sternwarte
  ],
  life(p, { lit, now }) {
    const { city } = p;
    const tops = city.marks.top ?? [];
    // Warnlichter auf den Dächern
    if (lit >= 1) tops.slice(0, Math.ceil((tops.length * lit) / 12)).forEach((t, i) => {
      const on = Math.sin(now * 2.2 + i * 1.9) > 0.35;
      if (on) { p.cars.rect(t.x * PIXEL, t.y * PIXEL, 4, 4, '#ff4d5e'); p.addHalo(p.glow, '#ff4d5e', t.x * PIXEL + 2, t.y * PIXEL + 2, 16, 0.55); }
    });
    if (lit < 6) return;
    // Ein Hubschrauber mit Suchscheinwerfer dreht seine Runden.
    const a = now * 0.16;
    const [x, y] = [p.w / 2 + Math.cos(a) * p.w * 0.36, p.h / 2 + Math.sin(a * 2) * p.h * 0.3];
    const face = Math.atan2(Math.cos(a * 2) * 2 * p.h * 0.3, -Math.sin(a) * p.w * 0.36);
    const [ux, uy] = [Math.cos(face), Math.sin(face)];
    p.light(x + ux * 70, y + uy * 70, 46);
    for (let i = -4; i <= 7; i++) p.cars.dot(x - ux * i * 3, y - uy * i * 3, i < 3 ? 10 - Math.abs(i) * 1.5 : 4, i < -2 ? '#8fc7ff' : '#c9d6f2', 0.95);
    for (let i = 0; i < 2; i++) for (let d = -13; d <= 13; d += 3) { const t = now * 22 + (i * Math.PI) / 2; p.cars.dot(x + Math.cos(t) * d, y + Math.sin(t) * d, 3, '#eef5ff', 0.6); }
    // Über der fertigen Stadt kreuzen sich zwei Himmelsstrahler von der Sternwarte.
    if (lit < 12) return;
    const s = city.marks.beam![0]!;
    for (const side of [-1, 1]) {
      const t = -Math.PI / 2 + side * (0.5 + 0.35 * Math.sin(now * 0.4));
      for (let d = 24; d < Math.hypot(p.w, p.h); d *= 1.16) p.light(s.x * PIXEL + Math.cos(t) * d, s.y * PIXEL + Math.sin(t) * d, 10 + d * 0.09);
    }
  },
};

/** Bildpixel eines getroffenen Teilchens, wie im Ablauf. */
const pxOf = (p: Painter, fx: Effects) => (fx.view.s > 0.78 ? 3 : 2) * (p.w < 640 && fx.view.s < 0.5 ? 0.75 : 1) * 1.25;

/** Sendekreis: gestrichelter Rand, der sich langsam dreht. */
function range(p: Painter, fx: Effects, { x, y, r }: Radio, k: number, alpha: number): void {
  const R = r * fx.view.s * k;
  const n = Math.max(24, Math.round(R / 5));
  const turn = fx.calm ? 0 : performance.now() / 4000;
  for (let i = 0; i < n; i++) if (i % 4 < 2) {
    const a = (i / n) * TAU + turn;
    p.over.dot(fx.X(x) + Math.cos(a) * R, fx.Y(y) + Math.sin(a) * R, 4, MINT, alpha);
  }
}
/** Zielkreuz des Satelliten. k = 1: eingerastet. */
function cross(p: Painter, fx: Effects, { x, y, r }: Strike, k: number, alpha: number): void {
  const [X, Y] = [fx.X(x), fx.Y(y)];
  const R = r * fx.view.s * (2.2 - 1.2 * ease(k));
  const turn = (1 - ease(k)) * 1.6;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + turn;
    for (let j = -9; j <= 9; j++) p.over.dot(X + Math.cos(a + j * 0.045) * R, Y + Math.sin(a + j * 0.045) * R, 5, j % 9 ? MINT : '#ffffff', alpha);
    for (let d = R * 0.72; d < R * 1.08; d += 5) p.over.dot(X + Math.cos(a) * d, Y + Math.sin(a) * d, 4, '#ffffff', alpha);
  }
  p.over.dot(X, Y, 6, '#ff4d5e', alpha);
}

const STRIKE = BASE.satelliteWait + 0.3;
export const specials: Record<string, SpecialLook> = {
  // Ein Stockwerk fliegt weg.
  stock: {
    play(fx, { x, y, left }: Floor) {
      const top = y - (left * STOREY * 3) / fx.view.s;
      fx.burst(x, top, '#ffe08a', 7, 0.8);
      fx.burst(x, top, ICE, left ? 9 : 26, left ? 0.8 : 1.3);
      fx.ring(x, y, left ? 42 : 80, left ? 0.25 : 0.42, ICE, left ? 4 : 7);
      if (left) return fx.kick(2);
      // Der ganze Turm ist weg.
      fx.kick(7);
      fx.lamp(x, y, 130, 0.7);
      fx.ring(x, y, 46, 0.3, '#ffe08a', 5);
    },
    // Beim Zielen: Klammern an jedem Stockwerk, das fällt.
    hint(p, fx, { x, y, left }: Floor) {
      const px = pxOf(p, fx);
      const yy = fx.Y(y) + (3.5 - left * STOREY) * px;
      for (const side of [-1, 1]) {
        const xx = fx.X(x) + side * 9.5 * px;
        p.over.rect(xx - 3, yy - 1.3 * px, 6, 2.6 * px, '#04060f', 0.9);
        p.over.rect(xx - 2, yy - 0.9 * px, 4, 1.8 * px, BOLT);
      }
    },
  },
  // Die Antenne geht auf Sendung und bleibt es bis zum Ende der Kette.
  funk: {
    time: 0.4,
    hold: true,
    play(fx, { x, y, r }: Radio) {
      for (let i = 0; i < 3; i++) fx.ring(x, y, r * (1 - i * 0.22), 0.55 + i * 0.12, MINT, 6 - i);
      fx.lamp(x, y, r * 0.9, 1.4, 0.8);
      fx.kick(3);
    },
    draw(p, fx, d: Radio, k) {
      const R = d.r * fx.view.s;
      p.addHalo(p.glow, MINT, fx.X(d.x), fx.Y(d.y), R * 1.25 * ease(k), 0.3);
      range(p, fx, d, ease(k), 0.75);
    },
    hint: (p, fx, d: Radio) => range(p, fx, d, 1, 0.6),
  },
  empfang: {
    play(fx, { x, y, factor }: { x: number; y: number; factor: number }) {
      if (fx.floats.filter((f) => f.text[0] === '×').length < 5) fx.float('×' + num(factor, 1), x, y - 14 / fx.view.s, 21, MINT, 0.6);
    },
  },
  ziel: {
    time: STRIKE,
    draw(p, fx, d: Strike, k) {
      const t = k * STRIKE;
      const [X, Y] = [fx.X(d.x), fx.Y(d.y)];
      if (t < d.wait) {
        cross(p, fx, d, t / (d.wait * 0.7), 1);
        // Dünner Zielstrahl von oben
        for (let y = Y; y > -10; y -= 16) p.fxGlow.rect(X - 1, y - 8, 2, 8, MINT, 0.6 * clamp(t * 6));
        return;
      }
      const f = 1 - (t - d.wait) / (STRIKE - d.wait);
      const wide = d.r * fx.view.s * 0.5 * f;
      p.fxGlow.rect(X - wide, -20, wide * 2, Y + 20, MINT, 0.35 * f);
      p.fxGlow.rect(X - wide * 0.55, -20, wide * 1.1, Y + 20, '#ffffff', 0.8 * f);
      p.addHalo(p.fxGlow, '#ffffff', X, Y, d.r * fx.view.s * 1.6, f);
      for (let y = Y; y > 0; y -= 70) p.light(X, y, 50 * f);
    },
    hint: (p, fx, d: Strike) => cross(p, fx, d, 1, 0.55),
  },
  // Ein Akku ist mit einem Schlag voll.
  zelle: {
    play(fx, { x, y }: Cell) {
      fx.burst(x, y, '#c9d0ff', 18, 1);
      fx.ring(x, y, 60, 0.5, '#c9d0ff', 6);
      fx.float(say({ de: 'Akku voll', en: 'Battery full' }), x, y - 20 / fx.view.s, 26, '#c9d0ff', 1.2);
      fx.lamp(x, y, 90, 0.8);
    },
  },
  // Urknall: Der Himmel fällt in einen Punkt.
  kollaps: {
    time: BASE.bangDelay,
    draw(p, fx, { x, y, r }: Radio, k) {
      const [X, Y] = [fx.X(x), fx.Y(y)];
      const R = r * fx.view.s;
      for (let i = 0; i < 130; i++) {
        const from = dice(i) * 0.35;
        const q = clamp((k - from) / (1 - from));
        if (!q) continue;
        const a = dice(i + 200) * TAU + q * q * 2.6;
        const d = R * (0.55 + 0.6 * dice(i + 400)) * (1 - q * q);
        const c = ['#ffffff', '#b9a5ff', '#ffd23c', '#8fc7ff'][i % 4]!;
        for (let j = 0; j < 5; j++) p.fxGlow.dot(X + Math.cos(a - j * 0.05) * (d + j * 9 * q), Y + Math.sin(a - j * 0.05) * (d + j * 9 * q), 7 - j, c, (1 - j / 5) * clamp(q * 5));
      }
      p.ring(p.fxGlow, X, Y, R * (1 - k * k), 6, '#b9a5ff', 0.8);
    },
  },
};

function strike(fx: Effects, { x, y, r }: Blast, i: number): void {
  fx.ring(x, y, r, 0.5, '#ffffff', 12);
  fx.ring(x, y, r * 0.7, 0.35, MINT, 7);
  fx.lamp(x, y, r * 2, 1);
  fx.shocks.push({ x, y, t: 0, d: 0.45, r: r * 1.9, w: 14, screen: false });
  fx.burst(x, y, MINT, 34, 1.7);
  fx.burst(x, y, '#ffffff', 18, 1.2);
  fx.blink(0.28 + Math.min(0.12, i * 0.03), '#d6fff2');
  fx.kick(14);
  fx.zoom = Math.max(fx.zoom, 0.035);
  fx.stop(0.04);
}

export const combos = {
  satel: {
    color: MINT,
    sign: orbits,
    spot: { glow: MINT, core: '#ffffff' },
    shade: 0.74,
    stop: [0.42, 0.12],
    rate: () => 0.8,
    play(fx, c) {
      fx.burst(c.x, c.y, MINT, 30, 1);
      for (let i = 0; i < 3; i++) fx.ring(c.x, c.y, 120 + i * 90, 0.7 + i * 0.15, MINT, 6 - i);
    },
    boom: strike,
  },
  voll2: {
    color: BOLT,
    sign: impact,
    spot: { glow: BOLT, core: '#ffffff' },
    shade: 0.5,
    stop: [0.4, 0.12],
    rate: () => 0.75,
    length: 1.2,
    play(fx, c) {
      fx.lamp(c.x, c.y, 700, 1.9);
      fx.burst(c.x, c.y, BOLT, 40, 1.3);
    },
    // Das Netz fährt hoch: Strom schießt in rechten Winkeln durch die Straßen nach außen.
    draw(p, { x, y, t }) {
      const k = clamp(t / 0.6);
      const out = clamp((1.15 - t) / 0.4);
      const lines = (vertical: boolean) => [...new Set(p.city.runs.filter((q) => q.vertical === vertical).map((q) => q.at))];
      const far = Math.max(p.w, p.h) * ease(k);
      const near = (l: number[], v: number) => [...l].sort((a, b) => Math.abs(a * 2 - v) - Math.abs(b * 2 - v)).slice(0, 5);
      const run = (x0: number, y0: number, dx: number, dy: number, i: number) => {
        const len = far * (1 - i * 0.13);
        for (const [w, c, a] of [[8, BOLT, 0.55], [3, '#ffffff', 0.95]] as const) p.fxGlow.rect(dx ? Math.min(x0, x0 + dx * len) : x0 - w / 2, dy ? Math.min(y0, y0 + dy * len) : y0 - w / 2, dx ? len : w, dy ? len : w, c, a * out);
        p.addHalo(p.fxGlow, BOLT, x0 + dx * len, y0 + dy * len, 40, out);
      };
      near(lines(true), x).forEach((sx, i) => { run(sx * 2, y, 0, -1, i); run(sx * 2, y, 0, 1, i); });
      near(lines(false), y).forEach((sy, i) => { run(x, sy * 2, -1, 0, i); run(x, sy * 2, 1, 0, i); });
      p.addHalo(p.fxGlow, '#ffffff', x, y, 130 * k, out);
      p.light(x, y, far * 0.9 * out);
    },
    boom(fx, { x, y, r }) {
      fx.shade = 0;
      fx.ring(x, y, r, 0.55, '#ffffff', 12);
      fx.ring(x, y, r * 0.7, 0.4, BOLT, 8);
      fx.lamp(x, y, 900, 1.3);
      fx.blink(0.4, BOLT);
      fx.kick(17);
      fx.zoom = 0.05;
      fx.shocks.push({ x, y, t: 0, d: 0.6, r: 640, w: 18, screen: false });
      fx.burst(x, y, BOLT, 60, 2);
    },
  },
  urknall: {
    color: '#ffffff',
    sign: bigbang,
    spot: { glow: '#ffffff', core: '#b9a5ff' },
    shade: 0.92,
    stop: [0.6, 0.25],
    rate: (fx) => (fx.streaks.some((s) => s.rocket && s.t < s.d) ? 0.6 : 0.62),
    play(fx, c, t, rockets) {
      fx.holes.push({ ...c, armed: false, t: 0, start: t });
      fx.kick(10);
      ['#ffd23c', '#ff6ac8', '#8fc7ff'].forEach((color, k) => { for (const [i, r] of rockets.entries()) if (i % 3 === k) fx.streak(r.from, r.to, r.wait, r.time, color, true); });
    },
    boom(fx, { x, y, r }) {
      fx.holes = fx.holes.filter((h) => h.armed);
      fx.shade = 0;
      fx.shadeTo = 0.3;
      fx.blink(0.62);
      fx.kick(22);
      fx.zoom = 0.16;
      fx.stop(0.1);
      ['#ffffff', '#ffd23c', '#ff6ac8', '#8fc7ff'].forEach((color, i) => {
        fx.ring(x, y, r * (1 + i * 0.55), 0.7 + i * 0.16, color, 12 - i * 2);
        fx.shocks.push({ x, y, t: -i * 0.09, d: 0.9, r: 1400, w: 28 - i * 5, screen: false });
        fx.burst(x, y, color, 60, 2.6 - i * 0.3);
      });
      fx.bloom(x, y, '#b9a5ff', '#ffffff');
      fx.lamp(x, y, 1500, 1.8);
    },
  },
} satisfies ComboLooks;

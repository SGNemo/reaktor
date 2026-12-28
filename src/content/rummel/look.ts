import type { Effects } from '../../view/effects';
import type { Painter } from '../../view/painter';
import { fmt } from '../../core/format';
import { map } from './map';
import { lights, riches } from '../../view/pops';
import { confetti, curtain } from '../../view/signs';
import { PIXEL, type ComboLooks, type KindLook, type QuarterLook, type SpecialLook } from '../../view/style';
import type { Kind } from '../types';
import { APPLAUSE, CONFETTI_BOOM, CONFETTI_RAIN } from './index';
import { say } from '../../lang';
/** Weich an, weich aus. */
const ease = (v: number) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };

type Spot = { x: number; y: number };
const TAU = Math.PI * 2;
const PINK = '#ff5fc8';
const GOLD = '#ffd23c';
const GLASS = '#c9b4ff';
/** Farben von Lichterkette, Disco und Konfetti. */
const PARTY = [PINK, GOLD, '#5fe3ff', '#8affa0', '#b98cff', '#ffffff'] as const;
const party = (i: number) => PARTY[((i % PARTY.length) + PARTY.length) % PARTY.length]!;
const snap = (v: number) => Math.round(v / 2) * 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Immer gleicher Zufall aus einer Zahl, damit Bilder nicht flackern. */
const dice = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/** Rundes Pixelbild: size Pixel breit, paint bestimmt das Zeichen je Pixel. */
function ball(size: number, paint: (x: number, y: number, d: number) => string): string[] {
  const c = (size - 1) / 2;
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => { const d = Math.hypot(x - c, y - c); return d > c + 0.35 ? '.' : paint(x, y, d); }).join(''));
}

export const kinds = {
  disco: {
    color: '#f1e8ff',
    pop: lights,
    // Kugel aus kleinen Spiegeln: Fugen dunkel, jede Kachel in einer anderen Farbe.
    rows: ball(15, (x, y, d) => {
      if (d > 6.4) return 'k';
      if (x % 3 === 0 || y % 3 === 0) return x + y < 12 ? 'g' : 'd';
      const tile = Math.floor(x / 3) * 3 + Math.floor(y / 3) * 5;
      if (x > 3 && x < 6 && y > 3 && y < 6) return 'w';
      return x + y > 18 ? 'vcp'[tile % 3]! : 'wpwcwv'[tile % 6]!;
    }),
    colors: { k: '#3b1f66', g: '#8f7bb8', d: '#5a3f8c', w: '#ffffff', p: '#ff8fd8', c: '#8fecff', v: '#c39bff' },
    // Lichtpunkte wandern um die Kugel. Daran erkennt man sie auch im Gewusel.
    mark(p, { q, x, y, size, px, alpha, now }) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + now * 0.9 + q.id;
        const d = size * (0.72 + 0.1 * Math.sin(now * 2 + i * 2));
        p.fxGlow.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, px * 2, party(i), 0.9 * alpha * alpha);
      }
    },
  },
  goldk: {
    color: GOLD,
    pop: riches,
    rows: ball(15, (x, y, d) => {
      if (d > 6.4) return 'k';
      const star = '.......;...#...;...#...;#######;.#####.;..###..;.##.##.;.#...#.'.split(';')[y - 3]?.[x - 4];
      if (star === '#') return 'w';
      return d > 5.2 && x + y > 13 ? 'd' : x + y < 9 ? 'l' : 'b';
    }),
    colors: { k: '#7a4a08', d: '#c9821a', b: '#ffc52e', l: '#ffe98a', w: '#ffffff' },
    // Glanz, der sich dreht: Eine Goldkugel sieht man sofort.
    mark(p, { q, x, y, size, alpha, now }) {
      const beat = 0.85 + 0.15 * Math.sin(now * 4 + q.id);
      p.addHalo(p.glow, GOLD, x, y, size * 1.9 * beat, 0.8 * alpha * alpha);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + now * 0.7;
        for (let j = 0; j < 5; j++) { const d = size * (0.7 + j * 0.13); p.fxGlow.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, 6 - j, j ? GOLD : '#ffffff', (1 - j / 5) * beat * alpha * alpha); }
      }
      p.light(x, y, size * 2 * alpha);
    },
  },
} satisfies Record<string, KindLook>;

/** Andenken: Discokugel am Seil, Zerrspiegel, Glücksautomat, goldener Pokal, Luftballons. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['.....k.....', '.....k.....', '...wcpwc...', '..wpwcwpw..', '.cwcwpwcwp.', '.wpwcwpwcw.', '.pwcwpwcwp.', '..wpwcwpw..', '...cwpwc...'], colors: { k: '#8a7ab0', w: '#ffffff', c: '#8fecff', p: '#ff8fd8' } },
  { rows: ['..ggggggg..', '.gyggyggyg.', '.gcwccccvg.', '.gwccccvvg.', '.gcccccvvg.', '.gccccvvwg.', '.gcccvvwcg.', '.gyggyggyg.', '..gg...gg..'], colors: { g: '#d94fa8', y: '#ffd23c', c: '#bfe9ff', w: '#ffffff', v: '#b98cff' } },
  { rows: ['..ppppppp..', '.pyyyyyyyp.', '.pppppppppk', '.pwrwywrwpk', '.pwrwywrwpk', '.ppppppppp.', '.pvvvvvvvp.', '.pvyyyyyvp.', '.ppppppppp.'], colors: { p: '#ff5fc8', y: '#ffd23c', w: '#fff3ff', r: '#ff3d5a', v: '#6a2f8c', k: '#ffe98a' } },
  { rows: ['..ggggggg..', 'gggwggggggg', 'g.gwgggdg.g', 'g.gwgggdg.g', '.gggggggdg.', '...ggggd...', '.....g.....', '....ggd....', '...kkkkk...'], colors: { g: '#ffd23c', w: '#ffffff', d: '#d08a1c', k: '#6a3a7a' } },
  { rows: ['..pp...cc..', '.pwpp.cwcc.', '.pppp.cccc.', '..ppyyycc..', '...yywyy...', '...yyyyy...', '....yyy....', '....k.k....', '.....k.....'], colors: { p: '#ff5fc8', c: '#5fe3ff', y: '#ffd23c', w: '#ffffff', k: '#e8d8ff' } },
];

/** Riesenrad von schräg oben. In Bildschirmpixeln, k = 0 steht dunkel, 1 leuchtet und dreht sich. */
function wheel(p: Painter, x: number, y: number, R: number, now: number, lit: boolean): void {
  const turn = lit ? now * 0.35 : 0.2;
  const b = p.cars;
  const line = (a: number, from: number, to: number, size: number, color: string) => { for (let d = from; d <= to; d += size) b.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, size, color, 1); };
  for (const s of [-1, 1]) for (let d = 0; d < R * 1.06; d += 4) b.dot(x + s * d * 0.42, y + d, 4, lit ? '#8a4a9c' : '#2a1838');
  for (let i = 0; i < 12; i++) line((i / 12) * TAU + turn, 6, R, 2, lit ? '#c98ae0' : '#2f1d42');
  p.ring(b, x, y, R, 4, lit ? '#ff8ae2' : '#38204c', 1);
  p.ring(b, x, y, R * 0.62, 2, lit ? '#b98cff' : '#2f1d42', 1);
  b.dot(x, y, 12, lit ? '#fff3c4' : '#38204c');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + turn;
    const [gx, gy] = [x + Math.cos(a) * R, y + Math.sin(a) * R];
    b.rect(snap(gx) - 5, snap(gy), 10, 8, lit ? party(i) : '#2a1838');
    b.rect(snap(gx) - 5, snap(gy) - 2, 10, 2, lit ? '#ffffff' : '#3a2450');
    if (lit) p.light(gx, gy, 20);
  }
  if (lit) {
    // Lauflicht auf dem Rad.
    for (let i = 0; i < 36; i++) if ((i + Math.floor(now * 9)) % 3 === 0) b.dot(x + Math.cos((i / 36) * TAU) * (R - 8), y + Math.sin((i / 36) * TAU) * (R - 8), 4, '#fff3c4');
    p.light(x, y, R * 1.35);
  }
}

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#0e0718', street: '#b83a94', accent: '#ff9adf', ink: '#ffeefb', outline: '#09040f', gold: GOLD, unknown: '#7affd4',
  },
  city: map,
  starts: [
    { does: ['sign', 'party'], color: '#ffd23c' }, // Losbude
    { does: ['steam', 'sign'], color: '#ff9ad8' }, // Zuckerwatte
    { does: ['sign', 'spin'], color: '#ff5a6a' }, // Schießstand
    { does: ['spin', 'sign'], color: '#5fd8ff' }, // Autoscooter
    { does: ['sign', 'arcs'], color: '#a4ff7a' }, // Geisterbahn
    { does: ['beam', 'sign'], color: '#d8f4ff' }, // Spiegelpalast
    { does: ['sign', 'crowd'], color: '#ff5fc8' }, // Varieté
    { does: ['party', 'beam'], color: '#ffd23c' }, // Zirkuszelt
    { does: ['spin', 'party'], color: '#ff9ad8' }, // Kettenkarussell
    { does: ['beam', 'crowd'], color: '#c07aff' }, // Tanzhalle
    { does: ['sign', 'party'], color: '#5fd8ff' }, // Achterbahn
    { does: ['spin', 'party'], color: '#ffd23c' }, // Riesenrad
  ],
  life(p, { lit, now, on }) {
    const { city } = p;
    // Lichterketten: rund ums Riesenrad und in Bögen über der Budengasse. Mit jedem Haus kommt ein Stück dazu.
    const share = Math.min(12, Math.floor(lit)) / 12;
    const bulb = (x: number, y: number, i: number) => on(x, y) && p.cars.dot(x * PIXEL, y * PIXEL - 4, 4, (i + Math.floor(now * 3)) % 3 ? party(i) : '#5a3a6a', 1);
    const [mid, size] = city.marks.ring!;
    const n = Math.round((TAU * size!.x) / 7);
    for (let i = 0; i < n * share; i++) { const a = (i / n) * TAU - Math.PI / 2; bulb(mid!.x + Math.cos(a) * (size!.x + 7), mid!.y + Math.sin(a) * (size!.x + 7), i); }
    const string = city.marks.string ?? [];
    for (let i = 0; i < string.length * share; i++) bulb(string[i]!.x, string[i]!.y, i);
    // Die Achterbahn fährt, sobald sie am Netz ist.
    const ride = city.marks.ride!;
    if (lit >= 11 && ride.length > 20) for (let j = 0; j < 6; j++) {
      const at = Math.floor(now * 34) - j * 3;
      const q = ride[((at % ride.length) + ride.length) % ride.length]!;
      p.cars.rect(q.x * PIXEL - 4, q.y * PIXEL - 4, 10, 8, j ? party(j) : '#ffffff');
      if (!j) p.light(q.x * PIXEL, q.y * PIXEL, 34);
    }
    const big = city.spots[11];
    if (big) wheel(p, big.x * PIXEL, big.y * PIXEL - 12, big.w * PIXEL * 0.85, now, lit >= 12);
    // Kettenkarussell: neun Sitze fliegen im Kreis.
    const swing = city.spots[8];
    if (swing && lit >= 9) {
      const [x, y] = [swing.x * PIXEL, swing.y * PIXEL];
      const z = (swing.w * PIXEL) / 44;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + now * 1.1;
        for (let d = 8; d < 40; d += 8) p.cars.dot(x + Math.cos(a) * d * z, y + Math.sin(a) * d * 0.8 * z, 2, '#ffe9fb', 0.8);
        p.cars.dot(x + Math.cos(a) * 42 * z, y + Math.sin(a) * 34 * z, 6 * z, party(i), 1);
      }
    }
    // Freifallturm: langsam hinauf, oben kurz warten, dann hinunter.
    const drop = city.marks.drop;
    if (drop && on(drop[1]!.x, drop[1]!.y)) {
      const t = (now * 0.12) % 1;
      const up = t < 0.6 ? t / 0.6 : t < 0.8 ? 1 : Math.max(0, 1 - ((t - 0.8) / 0.12) ** 2);
      const y = Math.round(drop[1]!.y + (drop[0]!.y - drop[1]!.y) * up);
      p.cars.rect((drop[0]!.x - 7) * PIXEL, y * PIXEL, 14 * PIXEL, 5 * PIXEL, '#ffd23c'); p.cars.rect((drop[0]!.x - 6) * PIXEL, (y + 1) * PIXEL, 12 * PIXEL, 2 * PIXEL, '#ff5fc8');
    }
    // Alles leuchtet: Zwei Scheinwerfer streichen vom Riesenrad über den Platz.
    if (lit >= 12 && big) for (const s of [-1, 1]) {
      const a = -Math.PI / 2 + s * (0.7 + 0.5 * Math.sin(now * 0.4 + s));
      for (let d = 80; d < Math.hypot(p.w, p.h); d *= 1.2) p.light(big.x * PIXEL + Math.cos(a) * d, big.y * PIXEL + Math.sin(a) * d, 10 + d * 0.09);
    }
  },
  /** Spiegel: ein Glasstreifen quer durchs Feld, gerahmt von Glühbirnen. Ein Glanz läuft darüber. */
  zone(p, { zone, x, y, scale, now }) {
    const flat = zone.y === zone.y2;
    const len = (flat ? zone.x2! - zone.x : zone.y2! - zone.y) * scale;
    // along läuft am Spiegel entlang, off quer dazu.
    const bar = (b: Painter['yards'], along: number, off: number, l: number, w: number, color: string, a: number) =>
      flat ? b.rect(snap(x + along), snap(y + off), l, w, color, a) : b.rect(snap(x + off), snap(y + along), w, l, color, a);
    bar(p.yards, 0, -8, len, 16, '#0a0414', 0.7);
    bar(p.yards, 0, -4, len, 8, '#4a2f8c', 0.6);
    bar(p.yards, 0, -1, len, 2, GLASS, 0.6);
    bar(p.yards, 0, -8, len, 2, '#ff9adf', 0.45);
    bar(p.yards, 0, 6, len, 2, '#ff9adf', 0.45);
    // Glanz
    for (let i = 0; i < 5; i++) {
      const at = (((now * 46 + (i * len) / 5) % len) + len) % len;
      for (let j = 0; j < 6; j++) if (at - j * 6 > 0) bar(p.yards, at - j * 6, -4 + j, 10, 2, '#ffffff', 0.7 - j * 0.1);
    }
    // Glühbirnen am Rahmen, Lauflicht.
    for (let at = 14, i = 0; at < len; at += 46, i++) {
      const on = (i + Math.floor(now * 2.5)) % 2 === 0;
      for (const off of [-8, 8]) {
        const [bx, by] = flat ? [x + at, y + off] : [x + off, y + at];
        p.yards.dot(bx, by, 6, on ? GOLD : '#a0567e', 0.75);
        if (on) p.addHalo(p.glow, GOLD, bx, by, 13, 0.3);
      }
      if (on) p.light(flat ? x + at : x, flat ? y : y + at, 24);
    }
  },
};

/** Bunte Funken in allen Farben. */
const spray = (fx: Effects, x: number, y: number, n: number, v: number) => { for (let i = 0; i < 5; i++) fx.burst(x, y, party(i), Math.ceil(n / 5), v * (0.8 + i * 0.12)); };

export const specials: Record<string, SpecialLook> = {
  // Der Funke springt durch den Spiegel.
  spiegel: {
    time: 0.38,
    play(fx, { to, r }: { to: Spot[]; r: number }) {
      for (const s of to) {
        fx.ring(s.x, s.y, r, 0.45, '#ffeefb', 6);
        fx.ring(s.x, s.y, r * 0.6, 0.32, PINK, 4);
        fx.lamp(s.x, s.y, 80, 0.5);
        fx.burst(s.x, s.y, GLASS, 14, 0.8);
      }
      fx.kick(3);
    },
    draw(p, fx, { from, to }: { from: Spot; to: Spot[] }, k) {
      for (const s of to) for (let j = 0; j < 14; j++) {
        const q = Math.min(1, k * 1.6) - j * 0.035;
        if (q > 0) p.fxGlow.dot(fx.X(from.x + (s.x - from.x) * q), fx.Y(from.y + (s.y - from.y) * q), 12 - j * 0.7, j < 3 ? '#ffffff' : GLASS, (1 - j / 14) * (1 - k * k));
      }
    },
    hint(p, fx, { from, to, r }: { from: Spot; to: Spot[]; r: number }) {
      for (const s of to) {
        const [x, y] = [fx.X(s.x), fx.Y(s.y)];
        // Gepunktete Linie durch den Spiegel, damit klar ist, woher der zweite Funke kommt.
        const [ax, ay] = [fx.X(from.x), fx.Y(from.y)];
        const n = Math.floor(Math.hypot(x - ax, y - ay) / 18);
        for (let i = 2; i < n - 1; i++) p.wires.dot(ax + ((x - ax) * i) / n, ay + ((y - ay) * i) / n, 3, GLASS, 0.5);
        p.ring(p.fx, x, y, r * fx.view.s, 4, '#ffd3f4', 0.95);
        p.addHalo(p.glow, PINK, x, y, r * fx.view.s * 1.7, 0.5);
        for (const [dx, dy, w, h] of [[-9, -1, 6, 2], [3, -1, 6, 2], [-1, -9, 2, 6], [-1, 3, 2, 6]] as const) p.fx.rect(snap(x) + dx, snap(y) + dy, w, h, '#ffffff', 0.95);
        p.light(x, y, r * fx.view.s * 1.1);
      }
    },
  },
  // Discokugel: Strahlen kreisen, und über ihr erscheint, wen sie nachmacht.
  disco: {
    time: 0.5,
    play(fx, { x, y, r }: Spot & { r: number }) {
      spray(fx, x, y, 34, 1);
      fx.lamp(x, y, r * 1.5, 0.8);
      fx.kick(4);
    },
    draw(p, fx, { x, y, r, kinds: list }: Spot & { r: number; kinds: Kind[] }, k) {
      const [sx, sy] = [fx.X(x), fx.Y(y)];
      const a = k < 0.7 ? 1 : (1 - k) / 0.3;
      const R = Math.max(90, r * fx.view.s * 1.5) * Math.min(1, k * 4);
      for (let i = 0; i < 10; i++) {
        const t = (i / 10) * TAU + k * 1.5;
        for (let j = 2; j < 9; j++) p.fxGlow.dot(sx + Math.cos(t) * R * (j / 9), sy + Math.sin(t) * R * (j / 9), 3 + j, party(i), a * (0.9 - j * 0.06));
        p.light(sx + Math.cos(t) * R, sy + Math.sin(t) * R, 26 * a);
      }
      // Bild der nachgemachten Art, wippt im Takt.
      const pop = Math.min(1, k * 6) * (1 + 0.15 * Math.sin(k * 16));
      list.forEach((kind, i) => {
        const tex = p.sprites[kind];
        const z = 4 * pop;
        const cx = sx + (i - (list.length - 1) / 2) * 64;
        const cy = sy - 58;
        p.addDisc(p.over, '#120820', cx, cy, 34 * pop, 0.85 * a);
        p.ring(p.over, cx, cy, 34 * pop, 4, party(i + Math.floor(k * 8)), a);
        p.over.put(tex, cx - (tex.width * z) / 2, cy - (tex.height * z) / 2, tex.width * z, tex.height * z, 0xffffff, a);
      });
    },
  },
  goldkugel: {
    play(fx, { x, y, strom }: Spot & { strom: number }) {
      fx.stop(0.12);
      fx.blink(0.28, GOLD);
      fx.kick(11);
      fx.lamp(x, y, 330, 1.1);
      fx.ring(x, y, 150, 0.7, GOLD, 10);
      fx.ring(x, y, 100, 0.55, '#fff3c4', 6);
      fx.burst(x, y, GOLD, 70, 1.8);
      fx.burst(x, y, '#ffffff', 30, 1.3);
      fx.shocks.push({ x, y, t: 0, d: 0.5, r: 190 * fx.view.s, w: 14, screen: false });
      fx.float(`${say({ de: 'Goldkugel', en: 'Gold Ball' })} +${fmt(strom)}`, x, y - 40, 34, GOLD, 1.5);
    },
  },
};

export const combos = {
  konf: {
    color: '#ffb0ea',
    sign: confetti,
    spot: { glow: PINK, core: '#ffffff' },
    shade: 0.55,
    stop: [0.36, 0.1],
    rate: () => 0.75,
    length: 2.8,
    play(fx, c) {
      fx.blink(0.3, PINK);
      fx.kick(10);
      fx.lamp(c.x, c.y, 260, 1.4);
      spray(fx, c.x, c.y, 120, 2.2);
    },
    draw(p, { x, y, scale, t, now }) {
      const fade = clamp((2.8 - t) / 0.7, 0, 1);
      // Papier schießt aus der Mitte hoch und segelt trudelnd herunter.
      const z = Math.max(0.7, scale);
      for (let i = 0; i < 170; i++) {
        const a = dice(i) * TAU;
        const go = (110 + 420 * dice(i + 200)) * z;
        const q = 1 - Math.exp(-t * (2.2 + dice(i + 77)));
        const px = x + Math.cos(a) * go * q + Math.sin(now * (3 + dice(i) * 4) + i) * 12;
        const py = y + Math.sin(a) * go * q * 0.8 - 60 * q * z + 95 * t * t * (0.35 + 0.65 * dice(i + 31));
        const flip = Math.abs(Math.sin(now * (6 + 5 * dice(i + 5)) + i));
        p.over.rect(snap(px), snap(py), 4 + 6 * flip, 3 + 7 * (1 - flip), party(i), fade * Math.min(1, t * 8));
      }
      if (t > CONFETTI_BOOM) return;
      // Bis zum Knall dreht sich die Kugel in der Mitte, Scheinwerfer in allen Farben.
      const k = t / CONFETTI_BOOM;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + t * 3.2;
        for (let j = 1; j < 13; j++) p.fxGlow.dot(x + Math.cos(a) * j * 19 * z * k, y + Math.sin(a) * j * 19 * z * k, 5 + j * 0.9, party(i), 0.75 - j * 0.045);
      }
      const tex = p.sprites.disco;
      const s = (4 + 3 * k + 0.4 * Math.sin(now * 24)) * z;
      p.addHalo(p.fxGlow, '#ffffff', x, y, 100 * z * (0.6 + k), 0.8);
      p.over.put(tex, x - (tex.width * s) / 2, y - (tex.height * s) / 2, tex.width * s, tex.height * s);
      if (t > CONFETTI_RAIN) p.ring(p.fxGlow, x, y, 170 * z * (1 - (t - CONFETTI_RAIN) / (CONFETTI_BOOM - CONFETTI_RAIN)), 8, '#ffffff', 0.8);
    },
    boom(fx, { x, y, r }) {
      fx.shade = 0;
      fx.shadeTo = 0.25;
      fx.zoom = 0.1;
      fx.blink(0.5, '#ffe0f8');
      fx.stop(0.1);
      fx.kick(20);
      PARTY.slice(0, 4).forEach((c, i) => fx.ring(x, y, r * (1 - i * 0.17), 0.8 - i * 0.08, c, 10 - i));
      fx.lamp(x, y, r * 1.9, 1.7);
      fx.shocks.push({ x, y, t: 0, d: 0.7, r: r * 2.2 * fx.view.s, w: 24, screen: false });
      spray(fx, x, y, 260, 2.9);
    },
  },
  zug: {
    color: '#ff4d6a',
    sign: curtain,
    spot: { glow: '#ff4d6a', core: GOLD },
    shade: 0.8,
    stop: [0.4, 0.12],
    rate: () => 0.75,
    length: APPLAUSE + 0.6,
    play(fx) {
      fx.kick(6);
      fx.blink(0.12, '#ff4d6a');
    },
    draw(p, { x, y, scale, t, now, fx }) {
      // Der Vorhang fällt zu, alle klatschen, dann geht er für die Zugabe wieder auf. Ruhig bleibt er schmal am Rand und gleitet.
      const shut = fx.calm ? ease(t / 0.8) * (1 - ease((t - APPLAUSE) / 0.6)) : t < APPLAUSE ? 1 - (1 - clamp(t / 0.28, 0, 1)) ** 3 : 1 - clamp((t - APPLAUSE) / 0.4, 0, 1) ** 2;
      const half = p.w * (fx.calm ? 0.13 : 0.36) * shut;
      const fold = 26;
      for (const s of [-1, 1]) for (let i = 0; i * fold < half; i++) {
        const inner = half - i * fold;
        const left = s < 0 ? inner - fold : p.w - inner;
        const sway = Math.sin(now * 5 + i) * 2;
        p.over.rect(left + sway, -20, fold / 2, p.h + 40, i || fx.calm ? '#c41e44' : '#ff5a78', 0.97);
        p.over.rect(left + fold / 2 + sway, -20, fold / 2 + 2, p.h + 40, '#7a0f2c', 0.97);
        p.over.rect(left + sway, p.h - 26, fold, 6, GOLD, 0.97);
      }
      const a = Math.min(1, t * 5) * (t < APPLAUSE ? 1 : Math.max(0, 1 - (t - APPLAUSE) / 0.3));
      if (!a) return;
      // Zwei Scheinwerfer finden die Mitte.
      const z = Math.max(0.7, scale);
      const seek = (1 - clamp(t / (APPLAUSE * 0.8), 0, 1)) ** 2;
      for (const s of [-1, 1]) {
        const tx = x + s * seek * 260;
        const ty = y + Math.sin(t * 9 + s) * seek * 90;
        const ox = p.w / 2 + s * p.w * 0.3;
        for (let j = 0; j < 30; j++) { const q = j / 30; p.fxGlow.dot(ox + (tx - ox) * q, -10 + (ty + 10) * q, 8 + q * 46 * z, '#fff3c4', 0.07 * a); }
        p.addDisc(p.fx, '#fff3c4', tx, ty, 74 * z, 0.28 * a);
        p.ring(p.fxGlow, tx, ty, 74 * z, 5, '#ffffff', 0.9 * a);
        p.light(tx, ty, 110 * z);
      }
      // Applaus: Funken springen von unten hoch.
      for (let i = 0; i < 46; i++) {
        const k = (t * 1.9 + dice(i)) % 1;
        p.over.dot(p.w * dice(i + 60), p.h - 10 - Math.sin(k * Math.PI) * (50 + 90 * dice(i + 9)), 6, party(i), a * (1 - k * 0.5));
      }
    },
    boom(fx, { x, y, r }) {
      fx.shade = 0;
      fx.shadeTo = 0.3;
      fx.zoom = 0.12;
      fx.blink(0.5, '#ffe3c0');
      fx.stop(0.1);
      fx.kick(21);
      fx.ring(x, y, r, 0.8, '#ff4d6a', 12);
      fx.ring(x, y, r * 0.75, 0.65, GOLD, 8);
      fx.lamp(x, y, r * 1.7, 1.7);
      fx.shocks.push({ x, y, t: 0, d: 0.75, r: r * 2.4 * fx.view.s, w: 26, screen: false });
      fx.burst(x, y, GOLD, 90, 2.6);
      fx.burst(x, y, '#ff4d6a', 70, 2);
      fx.burst(x, y, '#ffffff', 40, 1.5);
    },
  },
} satisfies ComboLooks;

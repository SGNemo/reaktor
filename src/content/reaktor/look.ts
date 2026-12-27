import { REAKTOR } from '../../data/balance';
import type { Blast } from '../../core/chain';
import type { Zone } from '../types';
import type { Effects } from '../../view/effects';
import type { Painter } from '../../view/painter';
import { PIXEL, type BlastLook, type ComboLooks, type KindLook, type QuarterLook, type SpecialLook } from '../../view/style';
import type { Ignition, Split, Storm } from './index';
import { say } from '../../lang';

const TAU = Math.PI * 2;
const CORE = '#5dff8f';
const HOT = '#eaffe0';
const DEEP = '#0c5a34';
const SUN = '#ffb03c';
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const snap = (v: number) => Math.round(v / 2) * 2;
/** Immer gleicher Zufall aus einer Zahl, damit Bilder nicht flackern. */
const dice = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };

export const kinds = {
  spalt: {
    color: '#9dffcf',
    // Eine Kugel mit glühendem Riss, die nur noch lose zusammenhält. Der dunkle Rand macht ihn auch ohne Farbe sichtbar.
    rows: ['....aaaka....', '..aabbbkaca..', '.abwwbkaccca.', '.abwbbkaccca.', 'abbbbbkabbcca', 'abbbbbbkabbca', 'abbbbbkabbbca', 'abbbbkabbbbca', 'abbbbbkabbcca', '.abbbbbkabca.', '.abbbbkabcca.', '..aabbkacaa..', '....akaaa....'],
    colors: { a: '#0b4a2f', b: '#9dffcf', c: '#3fbf88', w: '#ffffff', k: '#f4ff8a' },
    // Der Riss glüht.
    mark(p, { q, x, y, size, alpha, now }) {
      p.addHalo(p.glow, '#f4ff8a', x, y, size * (0.42 + 0.1 * Math.sin(now * 6 + q.id)), 0.8 * alpha * alpha);
    },
  },
} satisfies Record<string, KindLook>;

/** Andenken: Atom, Warnschild, Kühlturm, gelbe Ente aus dem Becken, Kernlampe. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['..gg...gg..', '.g..g.g..g.', '.g...g...g.', '..g.gwg.g..', 'gggggwggggg', 'g..gwwwg..g', 'gggggwggggg', '..g.gwg.g..', '.g...g...g.', '.g..g.g..g.', '..gg...gg..'], colors: { g: '#5dff8f', w: '#ffffff' } },
  { rows: ['.....y.....', '....yyy....', '....yky....', '...yykyy...', '...ykkky...', '..yykkkyy..', '..yyykyyy..', '.yyyyyyyyy.', '.yyyykyyyy.', 'yyyyyyyyyyy'], colors: { y: '#ffd23c', k: '#1a1a10' } },
  { rows: ['..w.ww.....', '...wwww.w..', '..wwwww....', '.rrrrrrrr..', '.sssssssd..', '..ssssdd...', '..ssssdd...', '..ssssdd...', '.ssssssdd..', '.ssssssdd..', 'sssssssddd.'], colors: { w: '#f2fff4', r: '#ff5a4a', s: '#b9cfc2', d: '#6e8a7c' } },
  { rows: ['...yyy.....', '..yykyy....', '..yyyyooo..', '...yyyoo...', '.y..yyy....', '.yyyyyyyy..', '.yyyywyyyy.', '..yyyyyyy..', 'bbbbbbbbbbb', '.bbb.bbbb..'], colors: { y: '#ffe14a', k: '#1a1a10', o: '#ff8a3c', w: '#fff6b0', b: '#3fbfa0' } },
  { rows: ['...sssss...', '...skkks...', '....ggg....', '...gwwwg...', '..gwwwwwg..', '..gwwwwwg..', '..gwwwwwg..', '...gwwwg...', '....ggg....', '...skkks...', '..sssssss..'], colors: { s: '#8fa89a', k: '#2a3a32', g: '#5dff8f', w: '#f4ffe8' } },
];

type Paint = Parameters<NonNullable<QuarterLook['city']['decorate']>>[0];
/** Kreisring aus Zeilen, auf dem Raster der Stadt. */
const hoop = (draw: Paint, cx: number, cy: number, r: number, width: number, color: readonly [string, string]) => {
  for (let y = -r; y <= r; y++) {
    const out = Math.sqrt(r * r - y * y);
    const inner = Math.abs(y) < r - width ? Math.sqrt((r - width) ** 2 - y * y) : 0;
    if (!inner) draw(cx - out, cy + y, out * 2, 1, color);
    else { draw(cx - out, cy + y, out - inner + 1, 1, color); draw(cx + inner, cy + y, out - inner + 1, 1, color); }
  }
};

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#050f0b', street: '#1f9a4a', accent: CORE, ink: '#eaffe8', outline: '#030a07', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: {
    seed: 83,
    signs: ['#8dffb0', '#ffe9b0', '#5fe3ff', '#f2fff4', '#c8ff6a', '#4ad0c0', '#ffd23c', '#ffb255', '#ff8a5c', '#a8c8ff', '#ff6a5a', '#ffffff'],
    roofs: [['#0f2019', '#3c7a55'], ['#0c1b16', '#2f6650'], ['#13261d', '#52886a'], ['#101c1c', '#4a6e70']],
    lane: ['#142a20', '#d8ffd0'],
    lot: ['#0a1812', '#275c3e'],
    plaza: ['#0d1f17', '#2e6b48'],
    wall: ['#07130e', '#173c2a'],
    rim: ['#1c3a2c', '#c0ffcf'],
    side: ['#1c3a2c', '#66b884'],
    shadow: ['#030907', '#164a2e'],
    park: ['#0a1a12', '#2a5a34'],
    tree: ['#10281a', '#4a9a50'],
    treeTop: ['#183a26', '#9ae07a'],
    node: ['#1c3c2c', '#eaffe8'],
    nodeCore: ['#050f0b', '#1f9a4a'],
    windows: ['#c8ffd8', '#f4ffa0', '#7dffb0'],
    // Kühlwasserkanal, schnurgerade und leuchtend.
    water: { at: 0.86, width: 34, sway: [0, 0], bridges: true, color: ['#03140f', '#0f6a58'], shore: ['#17342a', '#a8ffd0'], glint: ['#08261c', '#6affd0'] },
    decorate(draw, { w, h, spots, streetsX, streetsY, waterAt }, r) {
      const cx = w / 2;
      const cy = h / 2 + 3;
      const clear = (x: number, y: number, d: number) => y > 30 && y < h - 24 && x > 14 && x < w - 14 && Math.hypot(x - cx, y - cy) > 62 && spots.every((s) => Math.hypot(s.x - x, s.y - y) > d) && (x + 16 < waterAt(y) || x - 16 > waterAt(y) + 34);
      // Um den Kern laufen Ringleitungen, vier dicke Rohre führen hinaus.
      const R = Math.min(h * 0.3, 88);
      for (const [x, y, len, down] of [[cx - w * 0.4, cy - 2, w * 0.4 - 30, false], [cx + 30, cy - 2, w * 0.36 - 30, false], [cx - 2, 28, cy - 58, true], [cx - 2, cy + 30, h - cy - 46, true]] as const) {
        draw(x + (down ? 4 : 0), y + (down ? 0 : 4), down ? 2 : len, down ? len : 2, ['#030907', '#0f3a24']);
        draw(x, y, down ? 4 : len, down ? len : 4, ['#1c3429', '#7ac49a']);
        draw(x + (down ? 1 : 0), y + (down ? 0 : 1), down ? 1 : len, down ? len : 1, ['#284a3a', '#dcffe4']);
        for (let k = 0; k < len; k += 16) draw(x + (down ? -1 : k), y + (down ? k : -1), down ? 6 : 3, down ? 3 : 6, ['#2c5040', '#b8f0c8']);
      }
      for (const [d, t] of [[R + 2, ['#030907', '#0f3a24']], [R, ['#1c3429', '#7ac49a']], [44, ['#142a20', '#3f9a66']], [40, ['#081610', '#1c5a38']]] as const) hoop(draw, cx, cy, d, d === 40 ? 40 : 5, t);
      hoop(draw, cx, cy, R - 2, 1, ['#284a3a', '#dcffe4']);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; draw(cx + Math.cos(a) * (R - 2) - 2, cy + Math.sin(a) * (R - 2) - 2, 4, 4, ['#2c5040', '#eaffe8']); }
      // Kühltürme von oben: heller Rand, dunkler Schlund, langer Schatten.
      for (let k = 0; k < 60; k++) {
        const x = streetsX[(r() * streetsX.length) | 0]! - 18 + r() * 8;
        const y = streetsY[(r() * streetsY.length) | 0]! - 18 + r() * 6;
        if (!clear(x, y, 34) || r() < 0.55) continue;
        const q = 9 + ((r() * 5) | 0);
        for (let j = 0; j < 14; j++) hoop(draw, x + j, y + j, q - 2, q - 2, ['#030907', '#0f3a24']);
        hoop(draw, x, y, q, q, ['#22382e', '#a8c8b4']);
        hoop(draw, x, y, q, 2, ['#345244', '#f2fff4']);
        hoop(draw, x, y, q - 4, q - 4, ['#050d09', '#2f7a50']);
        draw(x - q + 1, y - 1, 2, 2, ['#5a1a14', '#ff5a4a']);
      }
      // Umspannwerk: Reihen kleiner Spulen.
      for (let k = 0; k < 14; k++) {
        const x = streetsX[(r() * streetsX.length) | 0]! + 8;
        const y = streetsY[(r() * streetsY.length) | 0]! + 10;
        if (!clear(x + 10, y + 6, 36)) continue;
        for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { draw(x + i * 7, y + j * 8, 5, 6, ['#1a2c30', '#7ab0c0']); draw(x + i * 7 + 1, y + j * 8 + 1, 3, 2, ['#28444a', '#e0ffff']); }
        draw(x - 1, y + 7, 28, 1, ['#2c5040', '#f4ffa0']);
      }
    },
  },
  life(p, { lit, now }) {
    const { city } = p;
    // Dampf über dem Kühlturm, sobald er am Netz ist.
    if (lit >= 4) {
      const s = city.spots[3]!;
      for (let i = 0; i < 9; i++) {
        const k = (now * 0.16 + i / 9) % 1;
        p.cars.dot(s.x * PIXEL + Math.sin(i * 2.4 + k * 3) * 10 * k + k * 34, s.y * PIXEL - k * 58, 8 + k * 18, '#dff5e6', 0.34 * (1 - k));
      }
    }
    // Strom kreist in der Ringleitung, je mehr Häuser, desto mehr.
    const R = (Math.min(city.h * 0.3, 88) - 3) * PIXEL;
    const [cx, cy] = [(city.w / 2) * PIXEL, (city.h / 2 + 3) * PIXEL];
    const n = Math.floor(lit);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + now * 0.35;
      for (let j = 0; j < 5; j++) p.cars.dot(cx + Math.cos(a - j * 0.03) * R, cy + Math.sin(a - j * 0.03) * R, 6 - j, j ? CORE : '#ffffff', 0.8 - j * 0.14);
      p.light(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 22);
    }
  },
  zone: drawCore,
};

/** Der Kern von oben: Brennstäbe im Becken, außen herum die Ladung, in der Mitte steht, wie viele Teilchen noch fehlen. */
function drawCore(p: Painter, { zone, soon, x, y, r, scale, now }: { zone: Zone; soon?: Zone | undefined; x: number; y: number; r: number; scale: number; now: number }): void {
  const { n = 0, need = 80, reach = 320, fired = 0 } = zone.data!;
  const b = Math.max(26, r * 0.72);
  const near = clamp(n / need);
  const fires = (soon?.data?.fired ?? 0) - fired;
  const beat = 0.5 + 0.5 * Math.sin(now * (2 + near * 7));

  if (fires > 0) {
    // Die gezielte Kette zündet ihn: So weit reicht es.
    const far = reach * scale;
    p.addHalo(p.glow, CORE, x, y, far, 0.28 + 0.1 * beat);
    const dash = Math.round(far / 5);
    for (let i = 0; i < dash; i++) if (i % 4) { const t = (i / dash) * TAU + now * 0.12; p.fx.dot(x + Math.cos(t) * far, y + Math.sin(t) * far, 5, HOT, 0.55 + 0.35 * beat); }
  }
  // Becken
  p.addDisc(p.yards, '#020705', x, y + 3, b * 1.72, 0.9);
  p.addDisc(p.bodies, '#16352a', x, y, b * 1.12);
  p.addDisc(p.bodies, '#062017', x, y, b);
  p.addDisc(p.bodies, DEEP, x, y, b * 0.9, 0.55 + 0.45 * near);
  p.addHalo(p.glow, CORE, x, y, b * (1.7 + 1.5 * near + 0.3 * beat), 0.35 + 0.55 * near);
  p.light(x, y, b * (2 + 3 * near + 0.4 * beat));
  // Brennstäbe im Sechseck, sie werden von innen nach außen weiß.
  for (let i = 0; i < 18; i++) {
    const outer = i >= 6;
    const a = outer ? ((i - 6) / 12) * TAU : (i / 6) * TAU + 0.26;
    const d = b * (outer ? 0.76 : 0.52);
    const on = near * 18 > i;
    p.bodies.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(4, b * 0.16), on ? (near > 0.8 ? '#ffffff' : HOT) : '#1c6a45');
  }
  // Ladung als Ring. Hell = drin, blass = kommt mit der gezielten Kette dazu.
  const cells = 48;
  const plus = soon ? (fires > 0 ? 1 : clamp((soon.data?.n ?? n) / need)) : near;
  for (let i = 0; i < cells; i++) {
    const t = ((i + 0.5) / cells) * TAU - Math.PI / 2;
    const on = i < near * cells;
    const next = !on && i < plus * cells;
    const [cx, cy] = [x + Math.cos(t) * b * 1.4, y + Math.sin(t) * b * 1.4];
    p.bodies.dot(cx, cy, 6, on ? (near > 0.8 ? '#ffffff' : CORE) : next ? '#f4ffa0' : '#17402d', on ? 1 : next ? 0.55 + 0.45 * beat : 0.9);
    if (on) p.glow.dot(cx, cy, 10, CORE, 0.35);
  }
  p.text.put(String(Math.max(0, need - n)), x, y, b * 0.86, fires > 0 ? '#f4ffa0' : '#ffffff', 1);
}

/** Lichtpunkte auf einem Kreis, leicht unruhig. */
const shell = (p: Painter, x: number, y: number, r: number, n: number, size: number, color: string, a: number, turn: number) => {
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU + turn;
    const q = r * (0.93 + 0.07 * dice(i));
    p.fxGlow.dot(x + Math.cos(t) * q, y + Math.sin(t) * q, size, color, a);
  }
};
/** Volle Wucht: Druckwelle, Licht über der ganzen Stadt, Funkenflug. */
const slam = (fx: Effects, { x, y, r }: Pick<Blast, 'x' | 'y' | 'r'>, colors: readonly [string, string, string], force: number) => {
  fx.shade = 0;
  fx.shadeTo = 0.3;
  fx.zoom = 0.08 + 0.08 * force;
  fx.blink(0.35 + 0.25 * force, colors[0]);
  fx.stop(0.1 * force);
  fx.kick(12 + 10 * force);
  fx.ring(x, y, r, 0.8, '#ffffff', 12);
  fx.ring(x, y, r * 0.7, 0.6, colors[0], 8);
  fx.lamp(x, y, r * 1.7, 1.8);
  fx.shocks.push({ x, y, t: 0, d: 0.8, r: r * 2.2 * fx.view.s, w: 28, screen: false }, { x, y, t: -0.14, d: 0.8, r: r * 1.5 * fx.view.s, w: 16, screen: false });
  fx.burst(x, y, '#ffffff', 60, 2);
  fx.burst(x, y, colors[1], 80 * force, 2.6);
  fx.burst(x, y, colors[2], 60 * force, 1.8);
};

export const specials: Record<string, SpecialLook> = {
  // Der Kern zündet: Die Stadt verdunkelt sich, alles Licht läuft in ihn hinein.
  kernladen: {
    time: 1.25,
    play(fx, { x, y }: Ignition) {
      fx.shadeTo = 0.88;
      fx.lamp(x, y, 160, 1.3);
      fx.call(say({ de: 'Kernzündung', en: 'Core Ignition' }), 1.7, CORE);
    },
    draw(p, fx, { x, y, r }: Ignition, q) {
      const k = clamp(q / 0.62);
      if (q > 0.66) return;
      const [cx, cy, R] = [fx.X(x), fx.Y(y), r * fx.view.s];
      for (let i = 0; i < 110; i++) {
        const t = (k * (1.3 + dice(i)) + dice(i + 40)) % 1;
        const a = dice(i + 9) * TAU + t * 1.6;
        const d = R * 1.15 * (1 - t) ** 1.4;
        for (let j = 0; j < 4; j++) p.fxGlow.dot(cx + Math.cos(a - j * 0.03) * (d + j * 7), cy + Math.sin(a - j * 0.03) * (d + j * 7), 7 - j * 1.5, i % 4 ? CORE : '#ffffff', t * (1 - j * 0.22) * clamp(k * 5));
      }
      // Drei Ringe ziehen sich zu.
      for (let j = 0; j < 3; j++) { const e = clamp(k * 1.5 - j * 0.25); if (e > 0 && e < 1) shell(p, cx, cy, R * (1 - e), 72, 6, j % 2 ? '#ffffff' : CORE, e, j + k * 2); }
      p.addHalo(p.fxGlow, CORE, cx, cy, 60 + 150 * k * k, 0.5 + 0.5 * k);
      p.addDisc(p.over, '#ffffff', cx, cy, 6 + 22 * k * k);
    },
    hint(p, fx, { x, y, r }: Ignition) { p.light(fx.X(x), fx.Y(y), r * fx.view.s * 0.8); },
  },
};
export const blasts: Record<string, BlastLook> = {
  kern: (fx, b) => { slam(fx, b, [CORE, CORE, '#f4ffa0'], 1); },
};

export const combos = {
  kspalt: {
    color: '#c8ffe4',
    spot: { glow: '#9dffcf', core: '#f4ff8a' },
    shade: 0.84,
    stop: [0.3, 0.1],
    rate: () => 0.6,
    length: 1.9,
    play(fx, c) {
      fx.lamp(c.x, c.y, 150, 1.2);
      fx.burst(c.x, c.y, '#9dffcf', 36, 1.1);
    },
    draw(p, { x, y, scale, t, fx, said }) {
      const list = (said.find((s) => s.name === 'kspalt')?.data ?? []) as Split[];
      const end = REAKTOR.splitTime + 0.25;
      for (const { from, to, at } of list) {
        const [ax, ay, bx, by] = [fx.X(from.x), fx.Y(from.y), fx.X(to.x), fx.Y(to.y)];
        // Ein Neutron fliegt aus der Mitte hin, dann reißt das Teilchen auf.
        const k = clamp(t / at);
        if (k < 1) {
          for (let j = 0; j < 6; j++) { const q = Math.max(0, k - j * 0.05); p.fxGlow.dot(x + (ax - x) * q, y + (ay - y) * q, 9 - j, j ? '#9dffcf' : '#ffffff', 1 - j * 0.15); }
          continue;
        }
        const s = clamp((t - at) / 0.3);
        const a = t < end ? 1 : clamp(1 - (t - end) / 0.25);
        const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
        const turn = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        const cut = 34 * (1 - s) + 8;
        for (let j = -5; j <= 5; j++) p.fxGlow.dot(mx + (Math.cos(turn) * cut * j) / 5, my + (Math.sin(turn) * cut * j) / 5, 5, '#f4ff8a', (1 - s) * a);
        p.ring(p.fx, ax, ay, 14 + 20 * s, 3, '#ffffff', (1 - s) * a);
        p.ring(p.fx, bx, by, 14 + 20 * s, 3, '#9dffcf', (1 - s) * a);
        p.light(mx, my, 60 * (1 - s) + 20);
      }
      if (t < end) {
        const k = t / end;
        p.addHalo(p.fxGlow, '#9dffcf', x, y, (50 + 70 * k) * Math.max(0.6, scale) * 1.4, 0.9);
        p.addDisc(p.over, '#ffffff', x, y, 7 + 12 * k * k);
        return;
      }
      const k = clamp((t - end) / 1.1);
      const R = 260 * scale * (1 - (1 - k) ** 3);
      // Der Knall teilt sich selbst: zwei Schalen laufen auseinander.
      for (const side of [-1, 1]) shell(p, x + side * R * 0.32, y, R * 0.8, 60, 8, side > 0 ? '#9dffcf' : '#f4ff8a', 1 - k, side);
      p.addHalo(p.fxGlow, '#c8ffe4', x, y, R * 1.3, 0.8 * (1 - k));
    },
    boom(fx, b) { slam(fx, b, ['#c8ffe4', '#9dffcf', '#f4ff8a'], 0.8); },
  },
  sonne: {
    color: '#ffd98a',
    spot: { glow: SUN, core: '#fff6d8' },
    shade: 0.9,
    stop: [0.4, 0.14],
    rate: () => 0.55,
    length: 4,
    play(fx, c) { fx.lamp(c.x, c.y, 240, 1.8); },
    draw(p, { x, y, scale, t, now }) {
      // Sie geht auf, steht einen Moment und verblasst: Scheibe aus Pixelringen, darum drehende Strahlen.
      const up = REAKTOR.sunDelay;
      const k = t < up ? (t / up) ** 2 * 0.45 : 0.45 + 0.55 * (1 - (1 - clamp((t - up) / 0.6)) ** 3);
      const a = t < 2.6 ? 1 : clamp(1 - (t - 2.6) / 1.2);
      const R = 170 * scale * k;
      const breath = 1 + 0.03 * Math.sin(now * 9);
      p.addHalo(p.fxGlow, SUN, x, y, R * 3.4 * breath, 0.85 * a);
      p.addHalo(p.fxGlow, '#ff6a2e', x, y, R * 2.1, 0.7 * a);
      for (let i = 0; i < 24; i++) {
        const q = (i / 24) * TAU + now * (i % 2 ? 0.25 : 0.18);
        const long = R * (i % 2 ? 2.5 : 1.85) * (0.9 + 0.1 * Math.sin(now * 7 + i * 2));
        for (let d = R * 1.12; d < long; d += 9) { const f = 1 - (d - R) / (long - R + 1); p.fxGlow.dot(x + Math.cos(q) * d, y + Math.sin(q) * d, 3 + 8 * f, i % 2 ? '#ffd98a' : SUN, a * f); }
      }
      const rows = Math.max(1, Math.round(R / 4));
      for (let j = -rows; j <= rows; j++) {
        const yy = (j / rows) * R;
        const half = Math.sqrt(Math.max(0, R * R - yy * yy));
        // Flackernde Oberfläche: warme Bänder, die langsam wandern.
        const heat = 0.5 + 0.5 * Math.sin(j * 0.9 + now * 3);
        p.fx.rect(snap(x - half), snap(y + yy), snap(half * 2), Math.ceil(R / rows) + 1, heat > 0.66 ? '#fff6d8' : heat > 0.33 ? '#ffe08a' : '#ffc24a', a * 0.92);
      }
      p.light(x, y, R * 4.5 * a);
    },
    boom(fx, b, i) { slam(fx, b, ['#ffd98a', SUN, '#ff6a2e'], i ? 0.6 : 1); },
  },
  dauer: {
    color: '#fff3c4',
    spot: { glow: '#ff5fc4', core: '#ffffff' },
    shade: 0.8,
    stop: [0.4, 0.14],
    rate: () => 0.7,
    length: 2.6,
    play(fx, c) {
      fx.blink(0.4, '#ff8fd8');
      fx.lamp(c.x, c.y, 320, 1.6);
      for (let i = 0; i < 4; i++) fx.shocks.push({ x: c.x, y: c.y, t: -i * 0.16, d: 0.7, r: 420 * fx.view.s, w: 12, screen: false });
    },
    // Eine Lunte in Form einer Acht brennt im Kreis, und jede Runde schlägt Funken.
    draw(p, { x, y, scale, t, now }) {
      const a = clamp(t / 0.25) * clamp((2.6 - t) / 0.5);
      const R = 150 * Math.max(0.55, scale);
      const paint = ['#ff5fc4', '#ffd23c', '#5fd6ff'];
      for (let i = 0; i < 90; i++) {
        const q = (i / 90) * TAU;
        const d = 1 + Math.sin(q) ** 2;
        const [ex, ey] = [x + (R * Math.cos(q)) / d, y + (R * Math.sin(q) * Math.cos(q)) / d];
        const lag = ((q / TAU - t * 1.3) % 1 + 1) % 1;
        p.fxGlow.dot(ex, ey, 4 + 9 * lag ** 5, lag > 0.94 ? '#ffffff' : paint[Math.floor(i / 6) % 3]!, a * (0.3 + 0.7 * lag ** 2));
        if (lag > 0.97) { p.light(ex, ey, 70); p.addHalo(p.fxGlow, '#ffffff', ex, ey, 40, a * (0.8 + 0.2 * Math.sin(now * 40))); }
      }
    },
  },
  sturm: {
    color: '#a8f0ff',
    spot: { glow: '#5fd6ff', core: '#ffffff' },
    shade: 0.88,
    stop: [0.45, 0.16],
    rate: () => 0.6,
    length: REAKTOR.stormLead + REAKTOR.stormTime + 0.6,
    play(fx, c) {
      fx.lamp(c.x, c.y, 200, 1.6);
      fx.kick(12);
    },
    draw(p, { x, y, scale, t, now, fx, said }) {
      const s = said.find((q) => q.name === 'sturm')?.data as Storm | undefined;
      if (!s) return;
      const [left, top, W, H, half] = [fx.X(0), fx.Y(0), s.w * scale, s.h * scale, s.half * scale];
      const go = (t - REAKTOR.stormLead) / REAKTOR.stormTime;
      const a = clamp(t / 0.2) * clamp((1.45 - go) / 0.45);
      // Zwei Bahnen stehen als Kreuz bereit, dann rasen Welle und Walze hindurch.
      p.fxGlow.rect(left, y - half, W, half * 2, '#1a6a9a', 0.22 * a);
      p.fxGlow.rect(x - half, top, half * 2, H, '#9a4a1a', 0.22 * a);
      const front = clamp(go);
      const wx = left + W * front;
      const wy = top + H * front;
      if (go > 0) {
        for (let i = 0; i < 26; i++) {
          const v = (i / 25) * 2 - 1;
          const crest = Math.sin(now * 14 + i * 0.7) * 7 - v * v * 34 * scale;
          for (let j = 0; j < 9; j++) p.fxGlow.dot(wx + crest - j * 13, y + v * half, 13 - j, j ? (j % 2 ? '#5fd6ff' : '#2f8fd0') : '#ffffff', a * (1 - j / 9));
        }
        for (let i = 0; i < 26; i++) {
          const v = (i / 25) * 2 - 1;
          for (let j = 0; j < 9; j++) p.fxGlow.dot(x + v * half, wy - j * 12 - v * v * 14, j ? 12 - j : 14, j ? (j % 2 ? '#ff8a3c' : '#c4542a') : '#ffffff', a * (1 - j / 9));
          // Rillen der Walze
          if (i % 2) p.fx.rect(snap(x + v * half), snap(wy - 18 + ((now * 90 + i * 9) % 30)), 4, 10, '#fff0d8', a);
        }
        p.light(wx, y, half * 1.8);
        p.light(x, wy, half * 1.8);
      }
      // Wo sie sich kreuzen, dreht sich ein Wirbel.
      for (let i = 0; i < 70; i++) {
        const q = dice(i);
        const b = i * 2.4 + now * (7 - q * 4);
        const d = half * (0.15 + 1.1 * q) * clamp(t / 0.4);
        p.fxGlow.dot(x + Math.cos(b) * d, y + Math.sin(b) * d, 4 + 5 * (1 - q), i % 3 ? (i % 2 ? '#5fd6ff' : '#ff8a3c') : '#ffffff', a * 0.9);
      }
    },
  },
} satisfies ComboLooks;

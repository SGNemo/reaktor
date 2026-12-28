import { REAKTOR } from '../../data/balance';
import type { Blast } from '../../core/chain';
import type { Zone } from '../types';
import type { Effects } from '../../view/effects';
import type { Painter } from '../../view/painter';
import { wedges } from '../../view/pops';
import { endless, sun, swirl, trefoil } from '../../view/signs';
import { PIXEL, type BlastLook, type ComboLooks, type KindLook, type QuarterLook, type SpecialLook } from '../../view/style';
import { map } from './map';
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
    pop: wedges,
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

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#050f0b', street: '#1f9a4a', accent: CORE, ink: '#eaffe8', outline: '#030a07', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: map,
  starts: [
    { does: ['sign', 'van'], color: '#b8ff5a' }, // Pförtnerloge
    { does: ['crowd', 'floors'], color: '#c8ffe0' }, // Umkleide
    { does: ['ticker', 'waves'], color: '#7dffd0' }, // Messwarte
    { does: ['steam'], color: '#dff5e6' }, // Kühlturm
    { does: ['floors', 'arcs'], color: '#8affc0' }, // Labor
    { does: ['spray'], color: '#7fd8ff' }, // Pumpenhaus
    { does: ['spin', 'steam'], color: '#b8ff5a' }, // Turbinenhalle
    { does: ['arcs'], color: '#9fe8ff' }, // Trafostation
    { does: ['weld', 'van'], color: '#ffb04a' }, // Werkstatt
    { does: ['floors', 'waves'], color: '#8affc0' }, // Forschungsbau
    { does: ['sign', 'ticker'], color: '#b8ff5a' }, // Kontrollraum
    { does: ['core', 'arcs'], color: '#8affc0' }, // Reaktorblock
  ],
  life(p, { lit, now, on }) {
    const { city } = p;
    // Dampf über dem Kühlturm, sobald er am Netz ist.
    const steam = city.marks.steam ?? [];
    steam.forEach((s, q) => {
      if (!on(s.x, s.y)) return;
      for (let i = 0; i < 9; i++) {
        const k = (now * 0.16 + i / 9 + q * 0.37) % 1;
        p.cars.dot(s.x * PIXEL + Math.sin(i * 2.4 + k * 3) * 14 * k + k * 50, s.y * PIXEL - k * 84, 12 + k * 26, '#dff5e6', 0.34 * (1 - k));
      }
    });
    // Strom kreist in der Ringleitung, je mehr Häuser, desto mehr.
    const [at, size] = city.marks.ring!;
    const [cx, cy, R] = [at!.x * PIXEL, at!.y * PIXEL, size!.x * PIXEL];
    const n = Math.floor(lit);
    // Zwölf Kammern um den Kern: Mit jedem Haus geht eine an. So sieht man den Stand im Reaktor selbst.
    const [, hall] = city.marks.hall!;
    const c = hall!.x;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / 12) * TAU - Math.PI / 2;
      const beat = 0.75 + 0.25 * Math.sin(now * 1.6 - i * 0.52);
      p.light(cx + Math.cos(a) * c * 0.78 * PIXEL, cy + Math.sin(a) * c * 0.78 * PIXEL, c * 0.27 * PIXEL);
      for (let j = -2; j <= 2; j++) { const b = a + j * 0.075; p.cars.dot(cx + Math.cos(b) * c * 0.86 * PIXEL, cy + Math.sin(b) * c * 0.86 * PIXEL, 2 * PIXEL, j ? CORE : '#ffffff', beat); }
      p.addHalo(p.glow, CORE, cx + Math.cos(a) * c * 0.84 * PIXEL, cy + Math.sin(a) * c * 0.84 * PIXEL, c * 0.22 * PIXEL, 0.3 * beat);
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + now * 0.35;
      for (let j = 0; j < 5; j++) p.cars.dot(cx + Math.cos(a - j * 0.03) * R, cy + Math.sin(a - j * 0.03) * R, 6 - j, j ? CORE : '#ffffff', 0.8 - j * 0.14);
      p.light(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 22);
    }
  },
  zone: drawCore,
};

/** Der Kern von oben: Brennstäbe im Becken, außen herum die Ladung, in der Mitte steht, wie viele Teilchen noch fehlen. */
function drawCore(p: Painter, { zone, soon, x, y, scale, now }: { zone: Zone; soon?: Zone | undefined; x: number; y: number; r: number; scale: number; now: number }): void {
  const { n = 0, need = 80, reach = 320, fired = 0 } = zone.data!;
  // Er ist das Wahrzeichen: Er füllt den Schutzbau, und seine Zahl liest man von weitem.
  const b = Math.max(30, zone.r * scale * 0.7);
  const near = clamp(n / need);
  const full = n >= need;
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
  p.addDisc(p.yards, '#020705', x, y + 3, b * 1.56, 0.9);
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
  // Meldet sich nebenan ein neues Haus, macht die Zahl seinem Namen Platz.
  const { sign } = p;
  const covered = !!sign && Math.abs(x - sign.x) < sign.w / 2 + b * 0.8 && Math.abs(y - sign.y) < sign.h / 2 + b * 0.4;
  // Was über eine volle Ladung hinausgeht, füllt einen zweiten, goldenen Ring: Das bleibt für die nächste Zündung.
  const spare = clamp((n - need) / need);
  for (let i = 0; i < cells * spare; i++) { const t = ((i + 0.5) / cells) * TAU - Math.PI / 2; p.bodies.dot(x + Math.cos(t) * b * 1.22, y + Math.sin(t) * b * 1.22, 4, SUN, 1); }
  if (full) {
    // Geladen: Er wartet auf den nächsten Funken.
    p.ring(p.fx, x, y, b * (1.05 + 0.06 * beat), 3, '#ffffff', 0.5 + 0.4 * beat);
    if (!covered) p.text.put(say({ de: 'BEREIT', en: 'READY' }), x, y, b * 0.95, '#f4ffa0', 0.85 + 0.15 * beat);
  } else if (!covered) p.text.put(String(need - n), x, y, b * (need - n > 99 ? 0.95 : 1.15), fires > 0 ? '#f4ffa0' : '#ffffff', 1);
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
  fx.shadeTo = 0.3;
  const loud = fx.loud();
  if (loud) {
    fx.shade = 0;
    fx.zoom = 0.08 + 0.08 * force;
  }
  fx.blink(0.35 + 0.25 * force, colors[0]);
  fx.stop(0.1 * force);
  fx.kick(loud ? 12 + 10 * force : 6);
  fx.ring(x, y, r, 0.8, '#ffffff', 12);
  fx.ring(x, y, r * 0.7, 0.6, colors[0], 8);
  fx.lamp(x, y, r * 1.7, 1.8, loud ? 1 : 0.4);
  fx.shocks.push({ x, y, t: 0, d: 0.8, r: r * 2.2 * fx.view.s, w: 12, screen: false }, { x, y, t: -0.14, d: 0.8, r: r * 1.5 * fx.view.s, w: 8, screen: false });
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
  kern: (fx, b) => {
    slam(fx, b, [CORE, CORE, '#f4ffa0'], 1);
    // Er bricht aus dem Ring aus: Der Strom schießt durch Rohre und Straßen bis an den Stadtrand.
    fx.race(b.x, b.y, CORE);
  },
};

export const combos = {
  kspalt: {
    color: '#c8ffe4',
    sign: trefoil,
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
    sign: sun,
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
    sign: endless,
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
    sign: swirl(2, 1.3, 1.1, 0.2),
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

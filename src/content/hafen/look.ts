import type { Painter } from '../../view/painter';
import { PIXEL, type ComboLooks, type KindLook, type QuarterLook, type SpecialLook } from '../../view/style';
import { ECHO_STEP, FLOOD_LEAD, FLOOD_TIME } from '.';

export const kinds = {
  aal: {
    color: '#b8ff4a',
    rows: ['.......aaaa..', '......abbbba.', '.....abbkbbba', '.....abbbbbba', '......abbaaa.', '..aaa.abba...', '.abbba.abba..', 'abbabba.abba.', 'abba.abbabba.', '.aba..abbba..', '..a....aaa...'],
    colors: { a: '#3f7a12', b: '#b8ff4a', k: '#0b1a04' },
  },
  zwil: {
    color: '#b98cff',
    rows: ['...cc.cc...', '...cc.cc...', '..aaaaaaa..', '.abbbbbbba.', 'abbwwbbbbba', 'abwwkbbkbba', 'abbbkbbkbba', 'abbbbbbbbba', 'abbbkkkkbda', '.abbbbbbda.', '..aaaaaaa..'],
    colors: { a: '#4a2a8f', b: '#b98cff', w: '#ffffff', c: '#e9dcff', d: '#8a5ae0', k: '#1a0b3a' },
    mark(p, { q, x, y, alpha, now, fx, ps }) {
      const other = ps.find((o) => o !== q && o.kind === 'zwil' && o.data?.pair === q.data?.pair);
      if (other && q.id < other.id) cable(p, x, y, fx.X(other.x), fx.Y(other.y), fx.calm ? 0 : now, alpha);
    },
  },
} satisfies Record<string, KindLook>;

/** Angel, Boje, Anker, Fischkutter, Rettungsring. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['......hhh..', '.....h...s.', '....h....s.', '...h.....s.', '..h......s.', '.hh.....fff', '.hh....ffwf', 'kkkk....fff', 'kkkk.....f.'], colors: { h: '#d9a45a', s: '#e8fff6', f: '#ff8a5c', w: '#ffffff', k: '#5c7f8a' } },
  { rows: ['.....y.....', '....yyy....', '.....k.....', '....rrr....', '...rrrrr...', '...wwwww...', '..rrrrrrr..', '.bbbbbbbbb.', 'bb.bbb.bbb.'], colors: { y: '#ffe14a', k: '#8aa0a8', r: '#ff4f5e', w: '#ffffff', b: '#5cd3ee' } },
  { rows: ['....aaa....', '....a.a....', '....aaa....', '..aaaaaaa..', '.....a.....', 'a....a....a', 'aa...a...aa', '.aaa.a.aaa.', '...aaaaa...'], colors: { a: '#d6ecf0' } },
  { rows: ['.....m.....', '.....mrr...', '.....mrrr..', '..cccm.....', '..cwcm.....', 'ggggggggggg', '.ggggggggg.', '..ggggggg..', 'bbbbbbbbbbb'], colors: { m: '#e8d2a0', r: '#ff5fc4', c: '#ffffff', w: '#2f8fd0', g: '#59e08a', b: '#5cd3ee' } },
  { rows: ['...rrwrr...', '..rrwwwrr..', '.wwr...rww.', '.ww.....ww.', '.rr.....rr.', '.ww.....ww.', '.wwr...rww.', '..rrwwwrr..', '...rrwrr...'], colors: { r: '#b98cff', w: '#ffffff' } },
];

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#06101a', street: '#2f9c96', accent: '#6ff0dc', ink: '#e8fff6', outline: '#040a10', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: {
    seed: 29,
    signs: ['#ff8a5c', '#ffd27a', '#7dff9a', '#ff5fc4', '#ffe9b0', '#ff6a5a', '#bfefff', '#5fe3ff', '#a06bff', '#ffb255', '#ffe14a', '#ffffff'],
    roofs: [['#10202c', '#35706f'], ['#0e1b28', '#2c5a68'], ['#132632', '#4b8074'], ['#0c1824', '#74564a']],
    lane: ['#122634', '#d6fff0'],
    lot: ['#0b1722', '#2a5558'],
    plaza: ['#0e1d2a', '#2f6163'],
    wall: ['#081420', '#16343e'],
    rim: ['#1d3646', '#b4ffe6'],
    side: ['#1d3646', '#5cb8a8'],
    shadow: ['#040a12', '#1c4a50'],
    park: ['#0a1820', '#24504a'],
    tree: ['#12281f', '#4c9a68'],
    treeTop: ['#1b3a30', '#a4e08c'],
    node: ['#1f3a4a', '#e8fff6'],
    nodeCore: ['#06101a', '#2f9c96'],
    windows: ['#9fefff', '#ffe3a0', '#ffc05a'],
    water: { at: 0.6, width: 92, sway: [9, 2], bridges: false, color: ['#04121f', '#0f4d6e'], shore: ['#1a3040', '#8fd8c4'], glint: ['#0a2436', '#5fd6e0'] },
    decorate(draw, { w, h, waterAt }, r) {
      // Container am Kai, in Stapeln.
      const paint = [['#2a1a1e', '#ff7a4d'], ['#122a30', '#4ad0c0'], ['#2a2514', '#ffd45a'], ['#1a1a34', '#8a8cff']] as const;
      for (let y = 34; y < h - 20; y += 9) {
        if (r() < 0.45) continue;
        const x = waterAt(y);
        for (let k = 0; k < 2; k++) if (x - 30 + k * 14 > 0) draw(x - 32 + k * 14, y, 12, 5, paint[(r() * 4) | 0]!);
      }
      // Kräne ragen übers Wasser.
      for (let y = 46; y < h - 30; y += 84) {
        const x = waterAt(y);
        draw(x - 9, y, 7, 12, ['#33301c', '#ffd45a']);
        draw(x - 14, y + 4, 52, 3, ['#403a20', '#ffe37a']);
        for (let k = 0; k < 6; k++) draw(x + 2 + k * 6, y + 5, 2, 1, ['#1a1810', '#8a6a20']);
        draw(x + 34, y + 7, 1, 7, ['#403a20', '#fff3c4']);
        draw(x + 31, y + 14, 7, 4, ['#2a1a1e', '#ff7a4d']);
      }
      // Schiffe mit Deckslicht.
      for (let y = 70, k = 0; y < h - 50; y += 78, k++) {
        const x = waterAt(y) + (k % 2 ? 56 : 48);
        const c = paint[(k + 1) % 4]!;
        draw(x + 3, y, 9, 3, ['#1c3040', '#d6fff0']);
        draw(x + 1, y + 3, 13, 30, ['#1c3040', '#d6fff0']);
        draw(x + 3, y + 33, 9, 3, ['#1c3040', '#d6fff0']);
        for (let j = 0; j < 3; j++) draw(x + 3, y + 6 + j * 7, 9, 5, j % 2 ? c : paint[k % 4]!);
        draw(x + 4, y + 27, 7, 4, ['#26455a', '#ffffff']);
      }
      // Molen vom rechten Ufer.
      for (let y = 60; y < h - 20; y += 96) draw(waterAt(y) + 74, y, 20, 4, ['#1a3040', '#c9a86a']);
      void w;
    },
  },
  life(p, { lit, now }) {
    const { city } = p;
    // Schlepper fahren den Fluss entlang, sobald das erste Haus leuchtet.
    const plan = look.city.water;
    for (let k = 0; k < Math.min(3, Math.floor(lit)); k++) {
      const down = k % 2 ? 1 : -1;
      const y = mod(k * 170 + now * (5 + k * 1.5) * down, city.h + 60) - 30;
      const x = city.w * plan.at + Math.sin(y / 38) * plan.sway[0] + Math.sin(y / 15) * plan.sway[1] + plan.width * (0.2 + 0.28 * k);
      const box = (dx: number, dy: number, w: number, h: number, c: string) => p.cars.rect(Math.round(x + dx) * PIXEL, Math.round(y + dy * down) * PIXEL - (down < 0 ? h * PIXEL : 0), w * PIXEL, h * PIXEL, c);
      box(2, -9, 1, 5, '#2f8fb0'); box(6, -9, 1, 5, '#2f8fb0');
      box(1, -4, 7, 10, '#d8efe8'); box(2, 6, 5, 2, '#d8efe8'); box(3, 8, 3, 1, '#d8efe8');
      box(2, -2, 5, 4, ['#ff7a4d', '#ffd45a', '#4ad0c0'][k]!); box(4, 4, 1, 1, '#ffffff');
      p.light(x * PIXEL + 8, y * PIXEL, 34);
    }
    // Der Leuchtturm ist das Wahrzeichen: Sein Strahl streicht über den ganzen Hafen.
    if (lit < 12) return;
    const s = city.spots[11]!;
    const [cx, cy] = [s.x * PIXEL, s.y * PIXEL];
    for (const turn of [0, Math.PI]) {
      const a = now * 0.5 + turn;
      for (let d = 30; d < Math.hypot(p.w, p.h); d *= 1.17) p.light(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 12 + d * 0.11);
    }
    p.addHalo(p.glow, '#fff3c4', cx, cy, 60 + 8 * Math.sin(now * 3), 0.7);
  },
  zone(p, { zone, x, y, r, now }) {
    // Hafenbecken: tiefes Wasser mit Wellen, außen herum eine Kaimauer aus Steinblöcken.
    const edge = (step: number, size: number, color: string, a: number, rr: number) => {
      const n = Math.ceil((TAU * rr) / step);
      for (let i = 0; i < n; i++) { const t = (i / n) * TAU; p.ground.dot(x + Math.cos(t) * rr, y + Math.sin(t) * rr, size, color, a); }
    };
    p.addDisc(p.ground, '#05243c', x, y, r, 0.74);
    p.addDisc(p.ground, '#0b4a72', x, y, r - 8, 0.5);
    p.addDisc(p.ground, '#1468a0', x, y, r * 0.62, 0.22);
    const rows = Math.max(5, Math.round(r / 17));
    for (let i = 0; i < rows; i++) {
      const yy = y - r + ((i + 0.7) * 2 * r) / rows;
      const half = Math.sqrt(Math.max(0, (r - 16) ** 2 - (yy - y) ** 2));
      const len = 10 + ((i * 7) % 4) * 6;
      const gap = 74 + ((i * 13) % 5) * 8;
      const slide = mod(now * (i % 2 ? 11 : -8) + zone.id * 40 + i * 37, gap);
      for (let xx = -half + slide; xx < half - len; xx += gap) {
        const [rx, ry] = [Math.round((x + xx) / 2) * 2, Math.round(yy / 2) * 2];
        p.ground.rect(rx, ry, len, 2, '#5cd3ee', 0.55);
        p.ground.rect(rx + 4, ry + 2, len - 6, 2, '#1c7fa8', 0.6);
      }
    }
    edge(9, 12, '#0a1c28', 0.95, r + 6);
    edge(16, 8, '#4d7a8a', 1, r + 6);
    edge(9, 4, '#8ff5e2', 0.85, r - 2);
  },
};

const TAU = Math.PI * 2;
const mod = (v: number, n: number) => ((v % n) + n) % n;
const TWIN = '#b98cff';

/** Kabel zwischen zwei Zwillingen: hängt durch, damit man es nie mit einer Leitung verwechselt. Ein Funke pendelt darin. */
function cable(p: Painter, x1: number, y1: number, x2: number, y2: number, now: number, a: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const sag = Math.min(70, 14 + len * 0.12);
  const n = Math.max(6, Math.round(len / 9));
  const at = (k: number) => [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k + 4 * sag * k * (1 - k)] as const;
  for (let i = 1; i < n; i++) p.wires.dot(...at(i / n), 6, '#0b0618', 0.7 * a);
  for (let i = 1; i < n; i++) p.wires.dot(...at(i / n), 4, i % 2 ? TWIN : '#e4d4ff', 0.85 * a);
  const [sx, sy] = at(0.5 + 0.5 * Math.sin(now * 2.2));
  p.addHalo(p.glow, TWIN, sx, sy, 16, 0.8 * a);
  p.wires.dot(sx, sy, 6, '#ffffff', a);
}

/** Meldungen aus der Kette. */
export const specials: Record<string, SpecialLook> = {
  water: {
    play(fx, { from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
      fx.ring(from.x, from.y, 70, 0.5, '#5cd3ee', 4);
      fx.ring(to.x, to.y, 46, 0.7, '#aef3ff', 4);
      fx.burst(to.x, to.y, '#5cd3ee', 8, 0.6);
    },
  },
};

const FOAM = ['#f2fffb', '#aef3ff', '#5fd6f0'] as const;
export const combos = {
  flut: {
    color: '#6fe8ff',
    spot: { glow: '#38c8ff', core: '#e8fbff' },
    arm: () => {},
    shade: 0.6,
    stop: [0.4, 0.14],
    rate: () => 0.8,
    play(fx, c) {
      fx.kick(9);
      fx.burst(c.x, c.y, '#6fe8ff', 40, 1.3);
    },
    draw(p, { y, scale: s, t, now, fx, said }) {
      const band = said.find((m) => m.name === 'flut')?.data as { half: number; width: number } | undefined;
      if (!band) return;
      const half = band.half * s;
      const x0 = fx.X(0) - 30;
      const x1 = fx.X(band.width) + 30;
      if (t < FLOOD_LEAD) {
        // Der Streifen, den sie gleich nimmt, blitzt kurz auf.
        const k = t / FLOOD_LEAD;
        for (let x = x0; x < x0 + (x1 - x0) * k; x += 22) for (const d of [-1, 1]) p.fx.rect(x, y + d * half - 2, 12, 4, FOAM[1], 0.8);
      }
      const speed = (band.width * s) / FLOOD_TIME;
      const front = fx.X(0) + (t - FLOOD_LEAD) * speed;
      if (front < x0) return;
      const step = 8;
      const tail = speed * 0.75;
      for (let x = Math.floor(Math.max(x0, front - tail) / step) * step; x < Math.min(front, x1); x += step) {
        const d = front - x;
        const a = Math.min(1, (1 - d / tail) * 1.6);
        const crest = 1 + 0.32 * Math.exp(-d / 46);
        const wob = Math.round((Math.sin(x * 0.045 + now * 9) * 4 + Math.sin(x * 0.11 - now * 6) * 3) / 2) * 2;
        const top = y - half * crest + wob;
        const h = 2 * half * crest;
        p.fx.rect(x, top, step, h, d < 60 ? '#1683bd' : '#0d5f96', 0.82 * a);
        p.fx.rect(x, top, step, 6, FOAM[0], a);
        p.fx.rect(x, top + 6, step, 6, FOAM[2], 0.8 * a);
        p.fx.rect(x, top + h - 6, step, 6, FOAM[1], a);
        for (let j = 1; j < 5; j++) if (mod(Math.floor(x / step) * 7 + j * 5 - Math.floor(now * 12), 11) < 3) p.fx.rect(x, top + (h * j) / 5, step, 4, FOAM[2], 0.75 * a);
        if (mod(x, 40) < step) p.light(x, y, half * 2.1 * a);
      }
      if (front > x1 + 20) return;
      // Die Wellenfront: überschlagender Schaum, Gischt fliegt voraus.
      const big = half * 1.32;
      for (let k = 0; k < 4; k++) for (let v = -big; v <= big; v += 8) {
        const bow = 30 * (1 - (v / big) ** 2) + 5 * Math.sin(v * 0.2 + now * 20 + k);
        p.fxGlow.dot(front + bow - k * 11, y + v, k ? 8 : 10, FOAM[Math.min(2, k)]!, 1 - k * 0.18);
      }
      for (let i = 0; i < (fx.calm ? 8 : 34); i++) {
        const q = mod(Math.sin(i * 91.7) * 43758 + now * (2 + (i % 5) * 0.5), 1);
        p.fxGlow.dot(front + 20 + q * 90, y + Math.sin(i * 12.9) * big * (1 + q * 0.3) - 24 * Math.sin(q * Math.PI), 6 - q * 3, FOAM[i % 3]!, 1 - q);
      }
      p.addHalo(p.fxGlow, '#38c8ff', front, y, half * 2.4, 0.7);
      p.light(front, y, half * 3.4);
    },
    length: FLOOD_LEAD + FLOOD_TIME + 0.75,
  },
  echo: {
    color: '#c9a6ff',
    spot: { glow: TWIN, core: '#f4ecff' },
    arm: () => {},
    shade: 0.68,
    stop: [0.42, 0.14],
    rate: () => 0.75,
    play(fx, c) {
      fx.burst(c.x, c.y, TWIN, 40, 1.3);
      fx.kick(8);
    },
    boom(fx, b, i) {
      fx.lamp(b.x, b.y, b.r * 1.6, 1);
      fx.burst(b.x, b.y, i % 2 ? '#6fe8ff' : TWIN, 26, 1.5);
      fx.burst(b.x, b.y, '#ffffff', 10, 1);
      fx.kick(8 + i * 1.5);
      fx.blink(0.1, '#b98cff');
      fx.zoom = Math.max(fx.zoom, 0.025 + i * 0.006);
    },
    draw(p, { scale, t, fx, said }) {
      // Jede alte Explosion hallt dreifach nach: ein heller Kern und drei Ringe kurz hintereinander.
      said.filter((m) => m.name === 'echo' && t >= m.at && t < m.at + 0.95).forEach((m, i) => {
        const { x, y, r } = m.data as { x: number; y: number; r: number };
        const age = t - m.at;
        const a = 1 - age / 0.95;
        const [sx, sy, R] = [fx.X(x), fx.Y(y), r * scale];
        const grow = (wait: number) => 1 - (1 - Math.min(1, Math.max(0, age - wait) / 0.32)) ** 3;
        const color = i % 2 ? '#6fe8ff' : TWIN;
        p.addDisc(p.fx, color, sx, sy, R * grow(0), 0.42 * a * a);
        p.addHalo(p.fxGlow, color, sx, sy, R * 1.5 * grow(0), 0.9 * a);
        ['#ffffff', color, color].forEach((c, k) => { if (age > k * 0.13) p.ring(p.fxGlow, sx, sy, R * grow(k * 0.13) * (1 - k * 0.04), 10 - k * 2, c, Math.min(1, a * 1.5)); });
        p.light(sx, sy, R * 1.7 * Math.sqrt(a));
      });
    },
    length: FLOOD_LEAD + 14 * ECHO_STEP + 1,
  },
} satisfies ComboLooks;

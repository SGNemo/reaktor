import { loop, smoke, train } from '../../view/life';
import type { ComboLooks, KindLook, QuarterLook, SpecialLook, OldPlan } from '../../view/style';
import { clamp, ease, type Effects } from '../../view/effects';
import { RIDE } from '../../view/replay';
import type { Batch, Painter } from '../../view/painter';
import type { Spot } from '../../core/chain';
import type { Flight, Roll, Rose, Tram } from './index';

const VIOLET = '#b79bff';
const AMBER = '#ffcf5a';

export const kinds = {
  pfeil: {
    color: VIOLET,
    rows: ['......aa.....', '......aba....', 'aaaaaaabba...', 'abbbbbbbbba..', 'abwwwwwwbbba.', 'abbbbbbbbbbca', 'abccccccbbca.', 'abbbbbbbbca..', 'aaaaaaabca...', '......aca....', '......aa.....'],
    colors: { a: '#3d2a80', b: VIOLET, w: '#ffffff', c: '#8263e0' },
  },
} satisfies Record<string, KindLook>;

/** Andenken der Wünsche: Bahnhofsuhr, Weiche, Wegweiser, Lok, Signal. */
const keepsakes: NonNullable<QuarterLook['keepsakes']> = [
  { rows: ['..aaaaa..', '.awwkwwa.', 'awwwkwwwa', 'awwwkwwwa', 'awwwkkkwa', 'awwwwwwwa', '.awwwwwa.', '..aaaaa..', '....a....', '...aaa...'], colors: { a: '#ffcf5a', w: '#fff6dc', k: '#1b1e26' } },
  { rows: ['..s....s.', '.bsbbbbsb', '..s..ss..', '..s.ss...', 'bbsssbbb.', '..sss....', '..sss....', 'bbssbbbb.', '..s......', '..s......'], colors: { s: '#dfe6f0', b: '#8a6238' } },
  { rows: ['....p....', '.vvvvvv..', '.vwwwwvv.', '.vvvvvv..', '....p....', '..rrrrrr.', '.rrwwwwr.', '..rrrrrr.', '....p....', '....p....'], colors: { p: '#c9a27a', v: '#b79bff', r: '#ff6a4d', w: '#ffffff' } },
  { rows: ['.ss......', '..ss.....', '.k....rrr', '.k....rwr', 'kkkkkkrwr', 'kyyyyyrrr', 'kkkkkkrrr', '.g.g..g..', 'gggggggg.'], colors: { s: '#f4efe2', k: '#4fa8d8', r: '#e04a36', w: '#fff3b0', y: '#ffcf5a', g: '#aeb7c4' } },
  { rows: ['..kkkkk..', '.kkgggkk.', '.kkgggkk.', '.kkkkkkk.', '.kkrrrkk.', '.kkrrrkk.', '..kkkkk..', '....p....', '....p....', '...ppp...'], colors: { k: '#39414e', g: '#59ff8a', r: '#ff4d3a', p: '#aeb7c4' } },
];

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#0b0d12', street: '#c8962f', accent: AMBER, ink: '#fff6dc', outline: '#07080c', gold: '#ffe14a', unknown: '#ff7ae0',
  },
  city: {
    seed: 47,
    signs: ['#ff6a4d', '#ff8fc0', '#ffd27a', '#7dff9a', '#5fe3ff', '#ff9440', '#ffe14a', '#c9a27a', '#ffffff', '#59e08a', '#a98bff', '#ffcf5a'],
    roofs: [['#171b24', '#66707e'], ['#141820', '#55606f'], ['#1f1a1c', '#8a5638'], ['#1a1d26', '#7d8590']],
    lane: ['#1c212b', '#fff0b8'],
    lot: ['#11141b', '#5d4a30'],
    plaza: ['#151922', '#6e5a36'],
    wall: ['#0d1016', '#33302f'],
    rim: ['#2a313e', '#ffe6a6'],
    side: ['#2a313e', '#b89058'],
    shadow: ['#06070a', '#6a4a20'],
    park: ['#13130f', '#584a30'],
    tree: ['#1b2018', '#7a7a3a'],
    treeTop: ['#262d20', '#b8b04e'],
    node: ['#2c3340', '#fff6dc'],
    nodeCore: ['#0b0d12', '#c8962f'],
    windows: ['#cfe6ff', '#ffe9a8', '#ffc648'],
    // Statt eines Flusses liegt hier das Gleisvorfeld: Schotter von oben nach unten.
    water: { dry: true, at: 0.55, width: 112, sway: [0, 0], bridges: false, color: ['#12110e', '#4a3e2a'], shore: ['#2a271f', '#c09a55'], glint: ['#1a1813', '#5e4f36'] },
    decorate(draw, { h, waterAt }, r) {
      const left = Math.round(waterAt(0));
      const lines = [5, 21, 37, 61, 77, 93];
      for (const dx of lines) {
        for (let y = 0; y < h; y += 4) draw(left + dx, y, 12, 2, ['#221c14', '#7a5a36']);
        for (const rail of [2, 9]) draw(left + dx + rail, 0, 1, h, ['#262b33', '#a39a86']);
      }
      // Bahnsteige mit Dach und Lampen.
      for (let y = 26; y < h - 40; y += 150) {
        draw(left + 51, y, 9, 104, ['#1f242e', '#b9a27a']);
        draw(left + 53, y + 4, 5, 96, ['#2b3340', '#f2ddb0']);
        for (let k = 10; k < 100; k += 12) draw(left + 55, y + k, 1, 2, ['#3a4354', '#ff8a3c']);
      }
      // Züge: jeder Wagen mit Fenstern an beiden Seiten.
      const paint = [['#2c1614', '#e04a36'], ['#14222c', '#4fa8d8'], ['#2a2412', '#f0b83c'], ['#1c1f26', '#d9dde4']] as const;
      lines.forEach((dx, i) => {
        // Auf den mittleren Gleisen fahren die Züge wirklich, siehe life.
        if (i === 1 || i === 4) return;
        for (let y = -20 + ((r() * 90) | 0); y < h; y += 120 + ((r() * 110) | 0)) {
          const c = paint[(i + ((r() * 4) | 0)) % 4]!;
          const wagons = 2 + ((r() * 3) | 0);
          for (let k = 0; k < wagons; k++) {
            const top = y + k * 24;
            draw(left + dx + 1, top, 10, 22, c);
            draw(left + dx + 3, top + 1, 6, 20, ['#20262f', '#f4efe2']);
            for (let j = 3; j < 20; j += 4) { draw(left + dx + 1, top + j, 1, 2, ['#1a1a1a', '#fff3b0']); draw(left + dx + 10, top + j, 1, 2, ['#1a1a1a', '#fff3b0']); }
          }
          draw(left + dx + 3, y - 1, 2, 1, ['#3a3a2a', '#ffffff']);
          draw(left + dx + 7, y - 1, 2, 1, ['#3a3a2a', '#ffffff']);
        }
      });
      // Signale am Rand des Vorfelds.
      for (let y = 40; y < h; y += 70) {
        const x = left + (y % 140 ? 1 : 107);
        draw(x, y, 3, 7, ['#1c2029', '#2a2f3a']);
        draw(x + 1, y + 1, 1, 2, ['#3a1512', '#ff4d3a']);
        draw(x + 1, y + 4, 1, 2, ['#12301c', '#59ff8a']);
      }
    },
  },
  life(p, { lit, now }) {
    const { city } = p;
    const left = Math.round(city.w * (look.city as OldPlan).water.at);
    const len = 4 * 23;
    const runs = lit < 1 ? 0 : lit < 5 ? 1 : 2;
    for (let k = 0; k < 2; k++) {
      const dir = k ? -1 : 1;
      const at = loop((now * (34 + k * 9) + 120 + k * 200) * dir, city.h, len + 30);
      if (k < runs) train(p, { at, line: left + (k ? 77 : 21) + 1, vertical: true, dir, wagons: 4, size: [22, 10], body: k ? '#4fa8d8' : '#e04a36', roof: k ? '#6d8494' : '#94706a', lamp: 38 });
      // Signale: grün, bis der Zug daran vorbei ist, dann rot.
      if (k < runs) for (let y = 40; y < city.h; y += 70) {
        if ((y % 140 ? 0 : 1) !== k) continue;
        const gone = (at - y) * dir;
        const go = gone < 0 || gone > len + 40;
        const [x, yy, c] = [(left + (k ? 107 : 1) + 1) * 2, (y + (go ? 4 : 1)) * 2, go ? '#59ff8a' : '#ff4d3a'];
        p.cars.rect(x, yy, 2, 4, c);
        p.addHalo(p.glow, c, x + 1, yy + 2, 14, 0.7);
      }
    }
    // Dampf über dem Lokschuppen und dem Kiosk.
    for (const i of [0, 5, 9]) if (lit >= i + 1) smoke(p, city.spots[i]!.x + 14, city.spots[i]!.y - 8, now, i, '#dfe6f0', 1.2);
  },
  zone(p, { zone, x, y, r, scale, now }) {
    // Gleis im Feld: Schotter, Schwellen, zwei blanke Schienen, Signale an den Enden.
    const flat = zone.y === zone.y2;
    const length = (flat ? zone.x2! - zone.x : zone.y2! - zone.y) * scale;
    const bar = (at: number, off: number, long: number, wide: number, color: string, a = 1) => (flat
      ? p.ground.rect(x + at, Math.round((y + off - wide / 2) / 2) * 2, long, wide, color, a)
      : p.ground.rect(Math.round((x + off - wide / 2) / 2) * 2, y + at, wide, long, color, a));
    bar(0, 0, length, r * 1.7, '#07080b', 0.82);
    for (let at = 4; at < length - 4; at += 14) bar(at, 0, 6, r * 1.15, '#4a3823', 0.95);
    for (const side of [-1, 1]) { bar(0, side * r * 0.36, length, 4, '#6d7888'); bar(0, side * r * 0.36 - 1, length, 2, '#c9d2df'); }
    // Ein leiser Schimmer läuft über die Schienen und zeigt: Hier kommt gleich was.
    const at = (now * 130 + zone.id * 300) % (length + 200) - 60;
    if (at > 0 && at < length - 40) for (const side of [-1, 1]) bar(at, side * r * 0.36, 40, 4, AMBER, 0.9);
    for (const end of [2, length - 10]) { bar(end, r * 0.95, 8, 8, '#14181f'); bar(end + 2, r * 0.95, 4, 4, '#59ff8a'); }
  },
};

// ---------- Formen ----------
/** Position auf der Strecke, k von 0 bis 1. */
function on(path: readonly Spot[], k: number): { x: number; y: number; ux: number; uy: number } {
  const size = (i: number) => Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  let left = clamp(k, 0, 1) * lengthOf(path);
  for (let i = 1; i < path.length; i++) {
    const len = size(i);
    const [a, b] = [path[i - 1]!, path[i]!];
    if (len && (left <= len || i === path.length - 1)) {
      const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
      return { x: a.x + ux * left, y: a.y + uy * left, ux, uy };
    }
    left -= len;
  }
  return { ...path[0]!, ux: 1, uy: 0 };
}
const lengthOf = (path: readonly Spot[]) => path.reduce((s, p, i) => (i ? s + Math.hypot(p.x - path[i - 1]!.x, p.y - path[i - 1]!.y) : 0), 0);

/** Pfeilspitze aus Pixeln, zeigt in Richtung u. */
function tip(b: Batch, x: number, y: number, ux: number, uy: number, size: number, color: string, a: number): void {
  for (let i = 0; i <= 5; i++) for (const side of i ? [-1, 1] : [0]) {
    const back = i * size * 0.5;
    b.dot(x - ux * back + uy * side * back * 0.85, y - uy * back - ux * side * back * 0.85, size, color, a);
  }
}

/** Die Bahn von oben: Lok mit Scheinwerfer, dahinter Wagen mit hellen Fenstern. */
function drawTram(p: Painter, fx: Effects, { paths }: Tram, k: number, now: number, alpha: number): void {
  const z = Math.max(0.72, fx.view.s);
  const wagon = 48 * z;
  const wide = 32 * z;
  for (const path of paths) {
    const total = lengthOf(path) * fx.view.s;
    if (total < 8) continue;
    const { ux, uy } = on(path, 0);
    const [x0, y0] = [fx.X(path[0]!.x), fx.Y(path[0]!.y)];
    const flat = Math.abs(ux) > 0.5;
    // Am Ende rauscht der Zug weiter und verblasst.
    const head = k * total;
    const box = (d: number, off: number, long: number, w: number, color: string, a: number) => {
      const cx = x0 + ux * d + (flat ? 0 : off);
      const cy = y0 + uy * d + (flat ? off : 0);
      p.fx.rect(cx - (flat ? long : w) / 2, cy - (flat ? w : long) / 2, flat ? long : w, flat ? w : long, color, a);
    };
    // Der Fahrdraht glüht nach, wo der Zug schon war.
    for (const side of [-1, 1]) box(head / 2, side * 10 * z, head, 4, AMBER, 0.75 * alpha);
    const wagons = 3;
    for (let i = wagons - 1; i >= 0; i--) {
      const d = head - wagon * (i + 0.5) - i * 4;
      const a = clamp((d + wagon * 0.5) / (wagon * 0.6), 0, 1) * alpha;
      if (a <= 0) continue;
      box(d, 0, wagon + 6, wide + 6, '#07080c', a);
      box(d, 0, wagon, wide, i ? '#e0573e' : '#ffb52e', a);
      box(d, 0, wagon - 6, wide * 0.5, '#fff4d6', a);
      for (let j = -1; j <= 1; j++) for (const side of [-1, 1]) box(d + j * wagon * 0.27, side * wide * 0.38, wagon * 0.15, 4, '#fffbe0', a);
      if (!i) box(d + wagon * 0.38, 0, 5, wide * 0.7, '#22304a', a);
      p.addHalo(p.fxGlow, AMBER, x0 + ux * d, y0 + uy * d, wagon * 1.3, 0.12 * a);
    }
    const [hx, hy] = [x0 + ux * head, y0 + uy * head];
    p.light(hx, hy, 95 * z);
    p.addHalo(p.fxGlow, '#fff3c4', hx + ux * 22 * z, hy + uy * 22 * z, 46 * z, 0.95 * alpha);
    for (let i = 1; i < 9; i++) for (const side of [-1, 0, 1]) {
      const d = i * 9 * z;
      p.fxGlow.dot(hx + ux * d + uy * side * d * 0.32, hy + uy * d + ux * side * d * 0.32, 6, '#fff3c4', 0.55 * alpha * (1 - i / 9));
    }
    // Funken von den Rädern.
    for (let i = 0; i < 12; i++) {
      const back = ((i * 37 + now * 500) % 90) * z;
      const side = i % 2 ? 1 : -1;
      const off = side * (12 * z + back * 0.18);
      if (back < head) p.fxGlow.dot(hx - ux * back + (flat ? 0 : off), hy - uy * back + (flat ? off : 0), 4, i % 3 ? AMBER : '#ffffff', alpha * (1 - back / (90 * z)));
    }
  }
}
function hintTram(p: Painter, fx: Effects, { paths }: Tram, now: number): void {
  for (const path of paths) {
    const total = lengthOf(path) * fx.view.s;
    for (let d = 14 + ((now * 40) % 26); d < total; d += 26) {
      const q = on(path, d / total);
      tip(p.over, fx.X(q.x), fx.Y(q.y), q.ux, q.uy, 4, AMBER, 0.9);
    }
  }
}

/** Der Pfeil fliegt: heller Kopf, langer Schweif. */
function drawFlight(p: Painter, fx: Effects, { path }: Flight, k: number, color = VIOLET, size = 8): void {
  const total = lengthOf(path) * fx.view.s;
  if (total < 4) return;
  if (fx.crowded) size *= 0.55;
  const tail = fx.crowded ? 80 : 170;
  for (let d = 0; d < Math.min(total * k, tail); d += 5) {
    const q = on(path, k - d / total);
    const f = 1 - d / tail;
    p.fxGlow.dot(fx.X(q.x), fx.Y(q.y), (fx.crowded ? 2 : 4) + size * f, d < 26 ? '#ffffff' : color, f);
  }
  const q = on(path, k);
  const [x, y] = [fx.X(q.x), fx.Y(q.y)];
  p.addHalo(p.fxGlow, color, x, y, size * 5, 0.6);
  p.light(x, y, 60);
  tip(p.fx, x + q.ux * size, y + q.uy * size, q.ux, q.uy, size + 2, color, 1);
  tip(p.fx, x + q.ux * size, y + q.uy * size, q.ux, q.uy, size - 2, '#ffffff', 1);
}
function hintFlight(p: Painter, fx: Effects, { path }: Flight): void {
  const total = lengthOf(path) * fx.view.s;
  for (let d = 12; d < total - 6; d += 12) { const q = on(path, d / total); p.over.dot(fx.X(q.x), fx.Y(q.y), 4, VIOLET, 0.85); }
  const q = on(path, 1);
  tip(p.over, fx.X(q.x), fx.Y(q.y), q.ux, q.uy, 6, VIOLET, 1);
}

/** Kompassrose: dreht sich auf, dann jagen acht Strahlen los. t = Sekunden seit dem Auftritt. */
function drawRose(p: Painter, fx: Effects, { x, y, range, turn: aim }: Rose, t: number, now: number): void {
  const [cx, cy] = [fx.X(x), fx.Y(y)];
  const z = Math.max(0.7, fx.view.s);
  const grow = ease(t / 0.3);
  const fly = clamp((t - 0.3) / (range / 560), 0, 1.35);
  const fade = clamp(1.6 - t * 0.9 + 0.5, 0, 1);
  const turn = aim + (1 - grow) * 2.4;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + turn;
    const r = (i % 2 ? 26 : i % 4 ? 54 : 78) * z * grow;
    for (let d = 0; d < r; d += 6) p.fx.dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(4, 14 * (1 - d / r)), i % 2 ? VIOLET : d < r * 0.5 ? '#ffffff' : AMBER, fade);
  }
  p.ring(p.fx, cx, cy, 60 * z * grow, 4, AMBER, fade);
  p.ring(p.fx, cx, cy, 68 * z * grow, 4, VIOLET, fade * 0.8);
  p.addHalo(p.fxGlow, AMBER, cx, cy, 150 * z * grow, 0.8 * fade);
  if (t < 0.3) return;
  for (let i = 0; i < 8; i++) {
    const a = aim + (i * Math.PI) / 4;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    const head = Math.min(1, fly) * range * fx.view.s;
    // Ein breiter Strahl aus Licht, vorn die Spitze.
    for (let d = 40 * z; d < head; d += 7) {
      const w = 5 + 9 * (d / head) * (1.35 - fly);
      p.fxGlow.dot(cx + ux * d, cy + uy * d, w + 5, i % 2 ? VIOLET : AMBER, 0.85 * fade * (1.4 - fly));
      p.fxGlow.dot(cx + ux * d, cy + uy * d, w * 0.6, '#ffffff', fade * (1.4 - fly));
    }
    if (fly < 1.05) {
      const [hx, hy] = [cx + ux * head, cy + uy * head];
      p.light(hx, hy, 80);
      p.addHalo(p.fxGlow, i % 2 ? VIOLET : AMBER, hx, hy, 52 * z, 1);
      tip(p.fx, hx + ux * 10, hy + uy * 10, ux, uy, 12, i % 2 ? VIOLET : AMBER, 1);
      tip(p.fx, hx + ux * 10, hy + uy * 10, ux, uy, 6, '#ffffff', 1);
    } else p.fxGlow.dot(cx + ux * head + Math.sin(now * 30 + i) * 4, cy + uy * head, 8, '#ffffff', 1.35 - fly);
  }
}

/** Walze von oben, gebaut aus gedrehten Pixeln: vorn die Trommel, dahinter Kessel, Führerhaus und Schlot. */
function drawRoller(p: Painter, fx: Effects, { from, to, width, time }: Roll, t: number, now: number): void {
  const way = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const [ux, uy] = [(to.x - from.x) / way, (to.y - from.y) / way];
  const k = clamp((t - 0.25) / time, 0, 1);
  const out = clamp(1 - (t - 0.25 - time) / 0.35, 0, 1);
  const s = fx.view.s;
  const half = (width / 2) * s;
  const [x0, y0] = [fx.X(from.x), fx.Y(from.y)];
  const gone = way * s * k;
  const put = (b: Batch, u: number, v: number, size: number, color: string, a: number) => b.dot(x0 + ux * (gone + v) - uy * u, y0 + uy * (gone + v) + ux * u, size, color, a);
  // Platt gewalzte Spur: glühende Kanten, dazwischen Querrillen.
  for (let d = 0; d < gone; d += 8) {
    const heat = clamp(1 - (gone - d) / 420, 0.25, 1) * out;
    for (const side of [-1, 1]) put(p.fxGlow, side * half, d - gone, 8, AMBER, heat);
    if (d % 24 === 0) for (let u = -half + 8; u < half; u += 10) put(p.fx, u, d - gone, 6, '#ff7a2a', heat * 0.5);
  }
  p.addHalo(p.fxGlow, '#ff8a3c', x0 + ux * gone, y0 + uy * gone, half * 2, 0.3 * out);
  p.light(x0 + ux * gone, y0 + uy * gone, half * 2.2);
  const z = 6;
  const drum = Math.max(20, half * 0.42);
  // Schatten, Rahmen, Kessel, Führerhaus
  for (let v = -drum * 3.4; v < drum + 6; v += z) for (let u = -half - 6; u <= half + 6; u += z) {
    const body = Math.abs(u) < half * 0.42 && v < -drum;
    const roll = Math.abs(v) <= drum && Math.abs(u) <= half;
    const arm = Math.abs(Math.abs(u) - half * 0.94) < z && v > -drum * 1.5 && v < 0;
    if (roll) {
      // Zylinder: in der Mitte hell, an den Rändern dunkel. Die Rillen laufen mit.
      const round = Math.cos((v / drum) * 1.35);
      const slot = (((v - gone * 1.0) % 26) + 26) % 26 < 6;
      const c = slot ? '#5a4326' : round > 0.86 ? '#fff6dc' : round > 0.62 ? '#e3c27a' : round > 0.38 ? '#b08a48' : '#6f5530';
      put(p.fx, u, v, z + 3, c, out);
    } else if (arm) put(p.fx, u, v, z + 3, '#3b4454', out);
    else if (body) {
      const cab = v < -drum * 2.4;
      const edge = Math.abs(u) > half * 0.42 - z * 1.2;
      put(p.fx, u, v, z + 3, edge ? '#14181f' : cab ? '#ffb52e' : Math.abs(u) < z ? '#8dffb0' : '#2f7d4f', out);
    }
  }
  // Schlot raucht, Dampf zieht nach hinten weg.
  for (let i = 0; i < 14; i++) {
    const age = (i / 14 + now * 1.4) % 1;
    put(p.fx, Math.sin(i * 5 + now * 3) * 18 * age, -drum * 1.7 - age * 110, 10 + age * 16, '#f4efe2', 0.5 * (1 - age) * out);
  }
  // Glut spritzt unter der Trommel hervor.
  for (let i = 0; i < 22; i++) {
    const age = (i / 22 + now * 2.7) % 1;
    const side = i % 2 ? 1 : -1;
    put(p.fxGlow, side * (half + age * 60), drum * 0.4 - age * 70 + (i % 5) * 4, 7 - age * 4, i % 3 ? AMBER : '#ffffff', (1 - age) * out);
  }
}

const ride = (k: number) => clamp((k - RIDE.from) / (RIDE.to - RIDE.from), 0, 1);
const TRAM = 0.85;
const FLIGHT = 0.5;

export const specials: Record<string, SpecialLook> = {
  bahn: {
    time: TRAM,
    play(fx, { from, paths }: Tram) {
      fx.kick(5);
      fx.blink(0.1, AMBER);
      fx.burst(from.x, from.y, AMBER, 18, 1.1);
      for (const path of paths) for (const end of path) fx.lamp(end.x, end.y, 120, 0.8);
    },
    draw(p, fx, data: Tram, k) { drawTram(p, fx, data, ride(k), k * TRAM, clamp((1 - k) / 0.1, 0, 1)); },
    hint(p, fx, data: Tram) { hintTram(p, fx, data, performance.now() / 1000 % 60); },
  },
  pfeil: {
    time: FLIGHT,
    play(fx, { from }: Flight) {
      fx.burst(from.x, from.y, VIOLET, 10, 0.8);
    },
    draw(p, fx, data: Flight, k) { drawFlight(p, fx, data, ride(k)); },
    hint(p, fx, data: Flight) { hintFlight(p, fx, data); },
  },
  // Durchschuss: ein Geschoss vom Splitter fliegt durch sein Ziel hindurch.
  schuss: {
    time: FLIGHT,
    draw(p, fx, data: Flight, k) { drawFlight(p, fx, data, ride(k), '#ff6ac8', 5); },
  },
};

export const combos = {
  wind: {
    color: VIOLET,
    spot: { glow: VIOLET, core: '#ffffff' },
    shade: 0.74,
    stop: [0.4, 0.12],
    rate: () => 0.75,
    length: 1.7,
    play(fx, c) {
      fx.burst(c.x, c.y, VIOLET, 60, 1.7);
      fx.lamp(c.x, c.y, 420, 1.6);
      fx.zoom = 0.05;
      fx.kick(12);
      fx.shocks.push({ x: c.x, y: c.y, t: -0.4, d: 0.7, r: 520, w: 16, screen: false });
    },
    draw(p, { t, now, fx, said }) {
      const it = said.find((s) => s.name === 'wind');
      if (it) drawRose(p, fx, it.data as Rose, t, now);
    },
  },
  walze: {
    color: AMBER,
    spot: { glow: '#ff8a3c', core: '#fff6dc' },
    shade: 0.66,
    stop: [0.4, 0.12],
    rate: () => 0.8,
    length: 1.9,
    play(fx, c) {
      fx.kick(16);
      fx.burst(c.x, c.y, '#ff8a3c', 50, 1.5);
      fx.lamp(c.x, c.y, 380, 1.4);
    },
    draw(p, { t, now, fx, said }) {
      const it = said.find((s) => s.name === 'walze');
      if (!it) return;
      const roll = it.data as Roll;
      drawRoller(p, fx, roll, t, now);
      if (t > 0.25 && t < 0.25 + roll.time) fx.kick(6);
    },
  },
} satisfies ComboLooks;

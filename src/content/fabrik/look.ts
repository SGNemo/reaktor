import type { Blast } from '../../core/chain';
import type { Zone } from '../types';
import { loop, smoke, train } from '../../view/life';
import type { Effects } from '../../view/effects';
import type { Painter } from '../../view/painter';
import type { BlastLook, ComboLooks, KindLook, QuarterLook, SpecialLook } from '../../view/style';
import { num, say } from '../../lang';

const TAU = Math.PI * 2;
const RUST = '#ff5a2e';
const HOT = '#ffd9a0';
const VOLT = '#8f9bff';
const snap = (v: number) => Math.round(v / 2) * 2;
/** Immer gleicher Zufall aus einer Zahl, damit Bilder nicht flackern. */
const dice = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

export const kinds = {
  akku: {
    color: VOLT,
    rows: [
      '....aaaaa....', '....abbba....', '.aaaaaaaaaaa.', '.abbbbbbbbba.', '.abkkkkkkkca.', '.abkkkkkkkca.', '.abkkkkkkkca.', '.abkkkkkkkca.',
      '.abkkkkkkkca.', '.abkkkkkkkca.', '.abkkkkkkkca.', '.abkkkkkkkca.', '.abccccccca.'.padEnd(13, '.'), '.aaaaaaaaaaa.',
    ].map((r) => r.slice(0, 13)),
    colors: { a: '#2a2f7a', b: '#8f9bff', c: '#5a66d8', k: '#0b0d26' },
    // Eine helle Zelle je Ladung. Voll geladen glüht er.
    mark(p, { q, x, y, size, px, alpha, now }) {
      const n = q.data?.ladung ?? 0;
      const max = Math.max(1, q.data?.max ?? 5);
      const full = n >= max;
      const h = (8 * px) / max;
      const bottom = y + 5 * px;
      for (let i = 0; i < n; i++)
        p.bodies.rect(x - 3.5 * px, bottom - (i + 1) * h + 1, 7 * px, Math.max(1.5, h - (max > 5 ? 1 : 2)), full ? '#ffffff' : i === n - 1 ? '#ffffff' : '#c9d0ff', alpha);
      if (full) p.addHalo(p.glow, '#c9d0ff', x, y, size * (1.5 + 0.2 * Math.sin(now * 5 + q.id)), 0.8 * alpha * alpha);
    },
  },
} satisfies Record<string, KindLook>;

/** Andenken: Dampfkessel, Zahnrad, Batterie, Dampflok, Schornstein mit Rauch. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['.....w.....', '....www....', '.....k.....', '..rrrrrrr..', '.rrorrrorr.', '.rryyyyyrr.', '.rrorrrorr.', '..rrrrrrr..', '..k.....k..'], colors: { r: '#c4472a', o: '#ff8a52', y: '#ffd27a', k: '#6a5048', w: '#ffeadb' } },
  { rows: ['....ggg....', '.gg.ggg.gg.', '.ggggggggg.', '..ggkkkgg..', 'gggkwwwkggg', 'gggkwwwkggg', '..ggkkkgg..', '.ggggggggg.', '.gg.ggg.gg.', '....ggg....'], colors: { g: '#b9853f', k: '#5e3a18', w: '#e0c890' } },
  { rows: ['....kkk....', '..kkkkkkk..', '..kwwwwwk..', '..kggggwk..', '..kggggwk..', '..kwwwwwk..', '..kggggwk..', '..kggggwk..', '..kkkkkkk..'], colors: { k: '#8a9cae', w: '#1c2a30', g: '#7dff9a' } },
  { rows: ['.ww........', '..www......', '...k...rrrr', '...k...rbbr', '.kkkkkkrbbr', 'krrrrrrrrrr', 'kryrrrrrrrr', '.kk.kk..kkk', '.kk.kk..kkk'], colors: { w: '#ffeadb', k: '#9a8a86', r: '#e0532f', b: '#ffe9a0', y: '#ffd23c' } },
  { rows: ['......wwww.', '....wwwww..', '....ww.....', '....rrr....', '....www....', '....rrr....', '....www....', '...rrrrr...', '..kkkkkkk..'], colors: { w: '#ffeadb', r: '#ff5a3c', k: '#8a6a60' } },
];

/** Schlote und Werksgleis der zuletzt gebauten Stadt, damit Rauch und Loren wissen, wo sie hingehören. */
const plant = { chimneys: [] as { x: number; y: number }[], track: 0 };

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#120a0a', street: '#c4472a', accent: '#ff8a52', ink: '#ffeadb', outline: '#0b0606', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: {
    seed: 47,
    signs: ['#ff8a5c', '#ffd27a', '#8fd0c4', '#ff6a4a', '#ffb03c', '#e8dcff', '#c0b6a8', '#ff4d4d', '#8fe0ff', '#ffe14a', '#9fb4c8', '#ff7a2e'],
    roofs: [['#241514', '#8a3f30'], ['#1e1213', '#6b3a34'], ['#2a1916', '#a2563a'], ['#1b1416', '#5d4a4c']],
    lane: ['#26171a', '#ffcf9a'],
    lot: ['#180e0f', '#6a3228'],
    plaza: ['#1c1112', '#743a2e'],
    wall: ['#130a0c', '#3c1a18'],
    rim: ['#3a2220', '#ffb48a'],
    side: ['#3a2220', '#c96a4a'],
    shadow: ['#0a0505', '#7a2a1c'],
    park: ['#1a1512', '#5a4a34'],
    tree: ['#1f1c14', '#7a6a3c'],
    treeTop: ['#2c281c', '#b09a58'],
    node: ['#3a2422', '#ffeadb'],
    nodeCore: ['#120a0a', '#c4472a'],
    windows: ['#ffe3a0', '#ffb04a', '#ff7a3c'],
    // Werkskanal, rostig und schmal.
    water: { at: 0.36, width: 32, sway: [3, 1], bridges: true, color: ['#0e0b10', '#5a2c20'], shore: ['#2a1a18', '#c96a4a'], glint: ['#1c1418', '#ff9a5c'] },
    decorate(draw, { w, h, streetsX, streetsY, spots, waterAt }, r) {
      const free = (x: number, y: number, d: number) => y > 30 && y < h - 24 && x > 8 && x < w - 24 && spots.every((s) => Math.abs(s.x - x) > d || Math.abs(s.y - y) > d) && Math.abs(x - waterAt(y) - 16) > 34;
      // Hallen mit Sägezahndach.
      for (let k = 0; k < streetsX.length * 2; k++) {
        const x = streetsX[(r() * streetsX.length) | 0]! + 5;
        const y = streetsY[(r() * streetsY.length) | 0]! + 6;
        if (!free(x + 16, y + 12, 38)) continue;
        draw(x + 2, y + 22, 34, 3, ['#0a0505', '#7a2a1c']);
        draw(x, y, 34, 22, ['#241614', '#8f4632']);
        for (let i = 0; i < 4; i++) {
          draw(x + 1 + i * 8, y + 1, 5, 20, ['#2e1c19', '#b4603f']);
          draw(x + 6 + i * 8, y + 1, 2, 20, ['#141014', '#ffdca8']);
        }
      }
      // Rohrbrücken quer über die Straßen, mit Flanschen.
      for (let i = 1; i < streetsY.length; i += 2) {
        const y = streetsY[i]! - 7;
        const from = 10 + r() * w * 0.4;
        const len = w * (0.2 + r() * 0.25);
        draw(from, y + 2, len, 1, ['#080404', '#5a2016']);
        draw(from, y, len, 2, ['#33231f', '#d98a5c']);
        for (let x = from; x < from + len; x += 14) draw(x, y - 1, 2, 4, ['#45302a', '#ffc79a']);
      }
      plant.chimneys = [];
      // Schlote: von oben ein Ring mit Glut, dazu ein langer Schatten.
      for (let k = 0; k < 26; k++) {
        const x = streetsX[(r() * streetsX.length) | 0]! - 12 + r() * 6;
        const y = streetsY[(r() * streetsY.length) | 0]! - 14 + r() * 6;
        if (!free(x, y, 24)) continue;
        plant.chimneys.push({ x: Math.round(x) + 4, y: Math.round(y) + 4 });
        for (let j = 0; j < 12; j++) draw(x + 3 + j, y + 3 + j, 5, 2, ['#090404', '#6a261a']);
        draw(x + 1, y, 6, 8, ['#3c2622', '#e07a50']);
        draw(x, y + 1, 8, 6, ['#3c2622', '#e07a50']);
        draw(x + 2, y + 2, 4, 4, ['#1a0c0a', '#ffd27a']);
        draw(x + 3, y + 3, 2, 2, ['#3a120a', '#ffffff']);
      }
      // Loren auf dem Werksgleis.
      const track = streetsY[Math.max(1, (streetsY.length * 0.6) | 0)]! + 1;
      for (let x = 0; x < w; x += 4) draw(x, track - 1, 1, 4, ['#1f1412', '#8a4a34']);
      plant.track = track;
      draw(0, track, w, 1, ['#3a2a28', '#ffcf9a']);
      for (let x = 30; x < w; x += 70 + r() * 60) for (let i = 0; i < 3; i++) draw(x + i * 9, track - 2, 7, 5, i ? ['#2c1c1a', '#ff9a4a'] : ['#382420', '#fff0c8']);
    },
  },
  life(p, { lit, now, on }) {
    const { city } = p;
    // Schlote am Netz glühen auf und ab und ziehen Rauchfahnen über die Dächer.
    plant.chimneys.forEach((c, i) => {
      if (!on(c.x, c.y)) return;
      const heat = 0.6 + 0.4 * Math.sin(now * 1.3 + i * 2.1);
      smoke(p, c.x, c.y, now, i, '#c9a89a', 1.25, '#ff9a4a');
      p.addHalo(p.glow, '#ff7a2e', c.x * 2, c.y * 2, 22 + 8 * heat, 0.35 + 0.35 * heat);
      p.cars.rect(c.x * 2 - 2, c.y * 2 - 2, 4, 4, '#ffe9b0', heat);
    });
    // Loren mit glühender Ladung rollen über das Werksgleis und leuchten die Straße aus.
    for (let k = 0; k < (lit < 1 ? 0 : lit < 7 ? 1 : 2); k++) {
      const at = loop(now * 20 + 60 + k * (city.w / 2 + 40), city.w, 60);
      train(p, { at, line: plant.track - 2, vertical: false, dir: 1, wagons: 4, size: [8, 5], body: '#5a3228', roof: '#ff9a4a', lamp: 22 });
    }
  },
  zone: drawBoiler,
};

/** Kessel von oben: genieteter Stahl, außen herum eine Zelle je Druck. Der gestrichelte Kreis zeigt, was ihn füllt. */
function drawBoiler(p: Painter, { zone, soon, x, y, r, scale, now }: { zone: Zone; soon?: Zone | undefined; x: number; y: number; r: number; scale: number; now: number }): void {
  const d = zone.data!;
  const need = d.need!;
  const druck = d.druck!;
  const near = druck / need;
  const bangs = (soon?.data?.knall ?? 0) > (d.knall ?? 0);
  const z = Math.max(0.62, scale);
  const shake = near >= 0.75 ? Math.sin(now * 60 + zone.id) * 1.2 : 0;
  x += shake;

  // Umkreis
  p.addDisc(p.ground, '#3a120a', x, y, r, 0.5);
  const dash = Math.max(24, Math.round((TAU * r) / 12));
  for (let i = 0; i < dash; i++) if (i % 3) { const t = (i / dash) * TAU + now * 0.08; p.yards.dot(x + Math.cos(t) * r, y + Math.sin(t) * r, 4, RUST, 0.55 + 0.35 * near); }
  if (bangs) {
    // Die gezielte Kette lässt ihn knallen: So weit reicht es.
    const far = d.reach! * scale;
    const pulse = 0.5 + 0.3 * Math.sin(now * 9);
    p.ring(p.fx, x, y, far, 4, HOT, pulse);
    p.addHalo(p.glow, RUST, x, y, far, 0.35);
  }

  // Körper
  const b = 30 * z;
  p.addDisc(p.yards, '#070303', x, y + 3, b * 1.72, 0.85);
  p.addDisc(p.bodies, '#4a2a24', x, y, b);
  p.addDisc(p.bodies, '#8d4a38', x - 1, y - 2, b * 0.86);
  p.addDisc(p.bodies, '#b86a4a', x - 2, y - 4, b * 0.62);
  for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU; p.bodies.dot(x + Math.cos(t) * b * 0.88, y + Math.sin(t) * b * 0.88, 2, '#ffcf9a'); }
  // Schauglas: Je voller, desto heller die Glut.
  p.addDisc(p.bodies, '#1a0705', x, y, b * 0.46);
  p.addDisc(p.bodies, near > 0.7 ? '#ffffff' : near > 0.35 ? '#ffb04a' : RUST, x, y, b * (0.14 + 0.26 * near), 0.35 + 0.65 * near);
  if (near) p.addHalo(p.glow, RUST, x, y, b * (1.6 + 2 * near), 0.35 + 0.5 * near);
  p.light(x, y, b * (1.5 + 2.5 * near));

  // Druckanzeige: eine Zelle je Teilchen.
  const plus = soon ? (bangs ? need - druck : Math.max(0, (soon.data?.druck ?? 0) - druck)) : 0;
  const ring = b * 1.38;
  for (let i = 0; i < need; i++) {
    const on = i < druck;
    const next = !on && i < druck + plus;
    const from = (i / need) * TAU - Math.PI / 2;
    const steps = Math.max(3, Math.round(44 / need));
    for (let j = 0; j < steps; j++) {
      const t = from + ((j + 0.5) / steps) * (TAU / need) * 0.78;
      const [cx, cy] = [x + Math.cos(t) * ring, y + Math.sin(t) * ring];
      p.bodies.dot(cx, cy, 8, on ? (near >= 0.75 ? '#ffffff' : '#ffb04a') : next ? HOT : '#4a231c', next ? 0.45 + 0.35 * Math.sin(now * 9) : 1);
    }
  }
  // Dampf, sobald er arbeitet.
  for (let i = 0; i < Math.round(near * 9); i++) {
    const k = (now * 0.55 + dice(i + zone.id * 9)) % 1;
    p.over.dot(x + (dice(i * 3 + 1) - 0.5) * b + Math.sin(k * 5 + i) * 6, y - b * 0.4 - k * 46 * z, 4 + 6 * k, '#ffe6d2', (1 - k) * 0.4);
  }
}

/** Dampf und Funken nach allen Seiten. */
function blowout(fx: Effects, { x, y, r }: Blast, color: string): void {
  fx.burst(x, y, '#ffffff', 26, 1.5);
  fx.burst(x, y, color, 44, r / 95);
  fx.burst(x, y, HOT, 22, r / 140);
}

export const blasts: Record<string, BlastLook> = {
  kessel(fx, blast) {
    const { x, y, r, gain } = blast;
    fx.ring(x, y, r, 0.5, HOT, 9);
    fx.ring(x, y, r * 0.72, 0.42, RUST, 6);
    fx.lamp(x, y, r * 2.2, 1);
    fx.shocks.push({ x, y, t: 0, d: 0.55, r: r * fx.view.s * 2.2, w: 22, screen: false });
    // Der volle Kessel ist der Lohn fürs Füllen und schlägt ein wie eine kleine Kombi.
    fx.strikes.push({ x, y, t: 0, d: 0.45, r: r * fx.view.s * 2.6, color: HOT });
    fx.burst(x, y, HOT, 34, 1.9);
    blowout(fx, blast, RUST);
    fx.stop(0.09);
    fx.blink(0.26, HOT);
    fx.kick(16);
    if (gain) fx.float(say({ de: 'Dampf', en: 'Steam' }) + ' +' + num(gain), x, y - 34, 26, HOT, 1.2);
  },
};

const NOVA = 0.95;
const shell = (p: Painter, x: number, y: number, r: number, n: number, size: number, color: string, a: number, turn: number) => {
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU + turn;
    const q = r * (0.9 + 0.1 * dice(i));
    p.fxGlow.dot(x + Math.cos(t) * q, y + Math.sin(t) * q, size, color, a);
  }
};

export const combos = {
  super: {
    color: '#fff3c4',
    spot: { glow: VOLT, core: '#ffffff' },
    shade: 0.86,
    stop: [0.3, 0.1],
    rate: () => 0.62,
    length: 2.3,
    play(fx, c) {
      fx.lamp(c.x, c.y, 130, 1.4);
    },
    draw(p, { x, y, scale, t, now, said }) {
      const z = Math.max(0.6, scale);
      const ladung = (said.find((s) => s.name === 'super')?.data.ladung as number | undefined) ?? 0;
      if (t < NOVA) {
        // Alles Licht stürzt nach innen, der Stern wird klein und grell.
        const k = t / NOVA;
        const from = z * (230 + ladung * 14);
        for (let i = 0; i < 90; i++) {
          const q = (k * (1.4 + dice(i)) + dice(i + 50)) % 1;
          const a = dice(i + 7) * TAU + q * 0.9;
          const d = from * (1 - q) * (1 - 0.35 * k);
          for (let j = 0; j < 3; j++) p.fxGlow.dot(x + Math.cos(a) * (d + j * 9), y + Math.sin(a) * (d + j * 9), 6 - j * 2, i % 3 ? '#ffffff' : i % 2 ? VOLT : '#ff8a3c', q * (1 - j * 0.3));
        }
        const core = z * (30 - 20 * k + 3 * Math.sin(now * 40));
        p.addHalo(p.fxGlow, VOLT, x, y, core * 5, 0.9);
        p.addDisc(p.over, '#ffffff', x, y, core);
        // Kreuz aus Licht, wächst bis zum Knall.
        const arm = z * 260 * k * k;
        for (const [w, h] of [[arm * 2, 4], [4, arm * 2]] as const) p.fxGlow.rect(x - w / 2, y - h / 2, w, h, '#ffffff', 0.4 + 0.6 * k);
        return;
      }
      const k = Math.min(1, (t - NOVA) / 1.25);
      const e = 1 - (1 - k) ** 3;
      const r = scale * (190 + ladung * 25) * e * 1.25;
      const a = 1 - k;
      shell(p, x, y, r, 84, 8, '#ffffff', a, 0);
      shell(p, x, y, r * 0.86, 70, 8, '#ff8a3c', a * 0.9, 0.3);
      shell(p, x, y, r * 0.7, 56, 6, VOLT, a * 0.9, 0.7);
      for (let i = 0; i < 16; i++) {
        const q = (i / 16) * TAU + 0.2;
        for (let j = 0; j < 9; j++) p.fxGlow.dot(x + Math.cos(q) * r * (1.25 - j * 0.07), y + Math.sin(q) * r * (1.25 - j * 0.07), (i % 2 ? 6 : 10) - j * 0.6, j < 2 ? '#ffffff' : HOT, a * (1 - j / 10));
      }
      const flare = p.w * (1 - k) ** 2;
      p.fxGlow.rect(x - flare, snap(y) - 3, flare * 2, 6, '#ffffff', a);
      p.fxGlow.rect(snap(x) - 3, y - flare * 0.6, 6, flare * 1.2, '#ffffff', a);
      p.addHalo(p.fxGlow, HOT, x, y, r * 1.5, a);
    },
    boom(fx, blast) {
      const { x, y, r } = blast;
      fx.shade = 0;
      fx.shadeTo = 0.3;
      fx.zoom = 0.14;
      fx.blink(0.6);
      fx.stop(0.14);
      fx.kick(22);
      fx.ring(x, y, r, 0.8, '#ffffff', 12);
      fx.lamp(x, y, r * 1.6, 1.8);
      fx.shocks.push({ x, y, t: 0, d: 0.8, r: r * 2.4 * fx.view.s, w: 30, screen: false }, { x, y, t: -0.12, d: 0.8, r: r * 1.7 * fx.view.s, w: 18, screen: false });
      fx.burst(x, y, '#ffffff', 70, 2.2);
      fx.burst(x, y, '#ff8a3c', 80, 2.6);
      fx.burst(x, y, VOLT, 60, 1.9);
    },
  },
  kurz: {
    color: '#c9d0ff',
    spot: { glow: '#b8ff4a', core: '#ffffff' },
    shade: 0.88,
    stop: [0.28, 0.08],
    rate: () => 0.6,
    length: 1.15,
    play(fx, c, _t) {
      fx.blink(0.35, '#c9d0ff');
      fx.lamp(c.x, c.y, 170, 1.2);
      fx.burst(c.x, c.y, '#b8ff4a', 40, 1.2);
    },
    draw(p, { x, y, t, now, fx, said }) {
      const list = said.filter((s) => s.name === 'kurz').flatMap((s) => s.data.to as { x: number; y: number }[]);
      const grow = Math.min(1, t / 0.5);
      const a = t < 0.62 ? 1 : 1 - (t - 0.62) / 0.53;
      const tick = Math.floor((fx.calm ? 0 : now) * 22);
      list.forEach((to, i) => {
        // Blitze mit Ecken, wie alles auf dieser Platine: Jeder Schritt läuft waagerecht oder senkrecht.
        for (let strand = 0; strand < 2; strand++) {
          const [ex, ey] = [fx.X(to.x), fx.Y(to.y)];
          const n = Math.max(5, Math.round(Math.hypot(ex - x, ey - y) / 34));
          let [cx, cy] = [x, y];
          const wild = strand ? 22 : 10;
          for (let j = 1; j <= n * grow; j++) {
            const k = j / n;
            const off = j === n ? 0 : 1;
            const nx = snap(x + (ex - x) * k + off * (dice(tick + i * 31 + j * 7 + strand * 91) - 0.5) * wild * 2);
            const ny = snap(y + (ey - y) * k + off * (dice(tick + i * 17 + j * 13 + strand * 57) - 0.5) * wild * 2);
            const s = strand ? 2 : 6;
            const color = strand === 1 ? '#b8ff4a' : '#ffffff';
            p.fxGlow.rect(Math.min(cx, nx), cy - s / 2, Math.abs(nx - cx) + s / 2, s, color, a);
            p.fxGlow.rect(nx - s / 2, Math.min(cy, ny), s, Math.abs(ny - cy) + s / 2, color, a);
            if (!strand && j % 2) p.light(nx, ny, 46);
            cx = nx; cy = ny;
          }
        }
        // Zielkreuz auf jedem Getroffenen zieht sich zusammen, dann schlägt es ein.
        const [ex, ey] = [fx.X(to.x), fx.Y(to.y)];
        if (t < 0.6) {
          const q = 26 + 40 * (1 - grow);
          for (const [i2, j2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
            p.over.rect(i2 > 0 ? ex + q - 12 : ex - q, ey + j2 * q, 12, 4, '#ffffff', grow);
            p.over.rect(ex + i2 * q, j2 > 0 ? ey + q - 12 : ey - q, 4, 12, '#ffffff', grow);
          }
        } else {
          p.addHalo(p.fxGlow, '#c9d0ff', ex, ey, 130 * (1.6 - t), a);
          p.fxGlow.rect(ex - 3, ey - 90 * a, 6, 180 * a, '#ffffff', a);
          p.fxGlow.rect(ex - 90 * a, ey - 3, 180 * a, 6, '#ffffff', a);
        }
      });
      p.addHalo(p.fxGlow, '#b8ff4a', x, y, 90 + 20 * Math.sin(now * 50), a);
      p.addDisc(p.over, '#ffffff', x, y, 11 * a);
    },
  },
} satisfies ComboLooks;

export const specials: Record<string, SpecialLook> = {
  // Kurzschluss: Alle Getroffenen platzen im selben Moment.
  einschlag: {
    play(fx, { x, y }) {
      fx.blink(0.45, '#c9d0ff');
      fx.kick(16);
      fx.stop(0.08);
      fx.lamp(x, y, 420, 0.9);
    },
  },
};

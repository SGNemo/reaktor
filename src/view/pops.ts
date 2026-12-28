import type { Painter } from './painter';

/** Ein Teilchen platzt. R = Grundgröße in Bildschirmpixeln, k = 0 bis 1, seed bleibt über den ganzen Auftritt gleich. */
export interface Pop { x: number; y: number; R: number; k: number; color: string; seed: number; calm: boolean }
/** Wie eine Teilchenart zündet: Form, Funken und das Licht, das sie auf die Stadt wirft. */
export type PopLook = (p: Painter, o: Pop) => void;

const TAU = Math.PI * 2;
const out = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const chance = (n: number) => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
/** Strahl aus Pixeln von r0 bis r1. */
function ray(p: Painter, x: number, y: number, a: number, r0: number, r1: number, size: number, color: string, alpha: number): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const step = Math.max(4, size * 0.9);
  for (let r = r0; r < r1; r += step) p.fxGlow.dot(x + c * r, y + s * r, size * (1 - (0.6 * (r - r0)) / Math.max(1, r1 - r0)), color, alpha);
}
/** Eckiger Rahmen, wie auf einer Platine. */
function frame(p: Painter, x: number, y: number, w: number, h: number, size: number, color: string, a: number): void {
  p.fx.rect(x - w, y - h, 2 * w, size, color, a);
  p.fx.rect(x - w, y + h - size, 2 * w, size, color, a);
  p.fx.rect(x - w, y - h, size, 2 * h, color, a);
  p.fx.rect(x + w - size, y - h, size, 2 * h, color, a);
}

/** Lampe: springt auf wie ein Glühfaden, vier kurze Funken entlang der Straßen. */
export const spark: PopLook = (p, { x, y, R, k, color }) => {
  const e = out(k);
  p.light(x, y, R * 1.35 * Math.sqrt(1 - k), color);
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    ray(p, x, y, a, R * (0.2 + 0.75 * e), R * (0.35 + 0.95 * e), 7 * (1 - k) + 2, i % 2 ? '#ffffff' : color, 1 - k * k);
  }
};
/** Schwerer Block: Druckwelle aus Klötzen, glühende Brocken fliegen, das Licht ist groß und bleibt am längsten. */
export const blast: PopLook = (p, { x, y, R, k, color, seed }) => {
  const e = out(k);
  p.light(x, y, R * 3.1 * out(k * 5) * Math.sqrt(1 - k), color);
  p.addHalo(p.fxGlow, color, x, y, R * 3.2, 0.9 * (1 - k));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const r = R * 2.1 * e;
    p.fx.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, 13 * (1 - k) + 2, i % 3 ? color : '#ffe3b0', 1 - k * k);
  }
  for (let i = 0; i < 9; i++) {
    const a = chance(seed + i) * TAU;
    const r = R * (0.8 + 2.2 * chance(seed + i * 3)) * e;
    const z = Math.round((11 * (1 - k)) / 2) * 2 + 2;
    p.fx.rect(Math.round(x + Math.cos(a) * r - z / 2), Math.round(y + Math.sin(a) * r + 46 * k * k - z / 2), z, z, k < 0.35 ? '#fff3c4' : k < 0.7 ? color : '#8a3a18', 1 - k ** 3);
  }
};
/** Splitter: Stern aus acht Nadeln, die Spitzen brennen einzelne Lichtpunkte in die Dächer. */
export const needles: PopLook = (p, { x, y, R, k, color, seed }) => {
  const e = out(k * 1.2);
  const turn = chance(seed) * TAU;
  p.light(x, y, R * 1.3 * (1 - k), color);
  for (let i = 0; i < 8; i++) {
    const a = turn + (i / 8) * TAU;
    const long = R * (i % 2 ? 1.6 : 2.5) * e;
    ray(p, x, y, a, long * (0.15 + 0.7 * k), long, 7 * (1 - k) + 2, i % 2 ? color : '#ffffff', 1 - k * k);
    p.light(x + Math.cos(a) * long, y + Math.sin(a) * long, R * 0.55 * (1 - k), color);
  }
};
/** Magnet: Das Licht stürzt nach innen, Feldlinien ziehen sich zusammen. */
export const pull: PopLook = (p, { x, y, R, k, color, calm }) => {
  const r = R * 2.6 * (1 - out(k));
  p.lightRing(x, y, r * 1.25 + R * 0.4, color, 1 - k * 0.6);
  p.light(x, y, R * 1.1 * k * (2 - 2 * k) * 2, color);
  for (let j = 0; j < 3; j++) for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const a = (side > 0 ? 0 : Math.PI) + (i / 8 - 0.5) * 2.1;
    const q = r * (0.55 + j * 0.24) + 4;
    p.fxGlow.dot(x + Math.cos(a) * q, y + Math.sin(a) * q, 7 - j, j || calm ? color : '#ffffff', (1 - k) * (1 - j * 0.2));
  }
};
/** Zitteraal: gezackte Blitze in drei Richtungen, unterwegs flackert die Straße in Giftgrün. */
export const zap: PopLook = (p, { x, y, R, k, color, seed, calm }) => {
  p.light(x, y, R * 1.3 * (1 - k), color);
  const hop = calm ? 0 : Math.floor(k * 5);
  for (let i = 0; i < 5; i++) {
    const a = chance(seed + i) * TAU;
    let [px, py] = [x, y];
    for (let j = 1; j <= 4; j++) {
      const r = (R * 2.4 * j) / 4 * out(k * 2.5);
      const b = a + (chance(seed + i * 7 + j + hop * 13) - 0.5) * 1.3;
      const [nx, ny] = [x + Math.cos(b) * r, y + Math.sin(b) * r];
      const n = Math.max(2, Math.ceil(Math.hypot(nx - px, ny - py) / 5));
      for (let q = 0; q < n; q++) p.fxGlow.dot(px + ((nx - px) * q) / n, py + ((ny - py) * q) / n, 6 - j, j < 2 ? '#ffffff' : color, 1 - k * k);
      if (j === 3) p.light(nx, ny, R * 0.6 * (1 - k), color);
      [px, py] = [nx, ny];
    }
  }
};
/** Zwilling: Das Licht teilt sich in zwei, die auseinanderlaufen. */
export const twins: PopLook = (p, { x, y, R, k, color, seed }) => {
  const a = chance(seed) * Math.PI;
  const e = out(k);
  for (const s of [-1, 1]) {
    const [qx, qy] = [x + Math.cos(a) * s * R * 1.7 * e, y + Math.sin(a) * s * R * 1.7 * e];
    p.light(qx, qy, R * 1.15 * Math.sqrt(1 - k), color);
    p.ring(p.fxGlow, qx, qy, R * (0.35 + 0.5 * e), 6, s > 0 ? color : '#ffffff', 1 - k * k);
    ray(p, x, y, a + (s > 0 ? 0 : Math.PI), 0, R * 1.7 * e, 5, color, (1 - k) * 0.8);
  }
};
/** Pfeil: ein langer Lichtstrahl quer durch die Straßen. */
export const beam: PopLook = (p, { x, y, R, k, color, seed }) => {
  const flat = chance(seed) > 0.5;
  const long = R * 4.2 * out(k * 1.5);
  const w = Math.max(2, Math.round(5 * (1 - k)) * 2);
  if (flat) p.fxGlow.rect(x - long, y - w / 2, long * 2, w, color, 1 - k); else p.fxGlow.rect(x - w / 2, y - long, w, long * 2, color, 1 - k);
  for (let i = -3; i <= 3; i++) p.light(x + (flat ? (i / 3) * long : 0), y + (flat ? 0 : (i / 3) * long), R * (0.95 - Math.abs(i) * 0.13) * Math.sqrt(1 - k), color);
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) for (const q of [-1, 1]) {
    const [u, v] = [s * (long - j * 5), q * j * 5];
    p.fx.dot(x + (flat ? u : v), y + (flat ? v : u), 6, '#ffffff', 1 - k);
  }
};
/** Akku: entlädt sich in Balken, die nacheinander aufspringen. */
export const cells: PopLook = (p, { x, y, R, k, color }) => {
  p.light(x, y, R * 1.7 * Math.sqrt(1 - k), color);
  for (let i = 0; i < 4; i++) {
    const q = Math.min(1, Math.max(0, k * 2.4 - i * 0.22));
    if (!q) continue;
    const w = R * (0.55 + 0.45 * i) * (0.7 + 0.3 * out(q));
    const h = R * (0.35 + 0.42 * i) * out(q);
    frame(p, x, y, w, h, 4, i % 2 ? color : '#ffffff', (1 - k) * (1 - i * 0.12));
  }
  for (const s of [-1, 1]) p.fxGlow.rect(x - 3, y + s * R * 2 * out(k) - 8, 6, 16, '#ffffff', 1 - k);
};
/** Turm: Stockwerk für Stockwerk, jedes ein Quadrat aus Licht, das nach oben wegklappt. */
export const floors: PopLook = (p, { x, y, R, k, color }) => {
  for (let i = 0; i < 5; i++) {
    const q = Math.min(1, Math.max(0, (k - i * 0.1) / 0.5));
    if (!q) continue;
    const z = R * (0.5 + 0.18 * i) * (0.6 + 0.4 * out(q));
    frame(p, x, y - i * R * 0.34 * out(k * 1.6), z, z * 0.55, 4, i % 2 ? '#ffffff' : color, (1 - q) * 0.95);
  }
  p.light(x, y, R * 1.3 * Math.sqrt(1 - k), color);
  p.light(x, y - R * 1.5 * out(k), R * 0.95 * (1 - k), color);
};
/** Antenne: Funkwellen in Bögen nach allen vier Seiten. */
export const radio: PopLook = (p, { x, y, R, k, color }) => {
  for (let j = 0; j < 3; j++) {
    const q = Math.min(1, Math.max(0, k * 1.5 - j * 0.22));
    if (!q) continue;
    const r = R * 2.5 * out(q);
    for (let side = 0; side < 4; side++) for (let i = -3; i <= 3; i++) {
      const a = (side / 4) * TAU + i * 0.13;
      p.fxGlow.dot(x + Math.cos(a) * r, y + Math.sin(a) * r, 6 - j, j ? color : '#ffffff', 1 - q);
    }
  }
  p.lightRing(x, y, R * 3 * out(k), color, (1 - k) * 0.9);
  p.light(x, y, R * 0.8 * (1 - k), color);
};
/** Spaltkern: bricht in drei Keile, wie das Warnzeichen. */
export const wedges: PopLook = (p, { x, y, R, k, color, seed }) => {
  const turn = chance(seed) * TAU + k * 0.9;
  const e = out(k);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * TAU;
    p.light(x + Math.cos(a) * R * 1.5 * e, y + Math.sin(a) * R * 1.5 * e, R * 1.05 * Math.sqrt(1 - k), color);
    for (let j = 1; j <= 5; j++) for (let q = -j; q <= j; q += 2) {
      const [r, b] = [R * (0.7 * e + j * 0.24), a + (q / j) * 0.42];
      p.fxGlow.dot(x + Math.cos(b) * r, y + Math.sin(b) * r, 6, j > 3 ? color : '#ffffff', (1 - k) * 0.95);
    }
  }
};
const PARTY = ['#ff5fc8', '#5fe3ff', '#ffd23c', '#9dff6a', '#b98cff', '#ff7a4a'];
/** Discokugel: dreht bunte Scheinwerfer über die Häuser. */
export const lights: PopLook = (p, { x, y, R, k, seed, calm }) => {
  const turn = chance(seed) * TAU + (calm ? 0 : k * 1.5);
  PARTY.forEach((c, i) => {
    const a = turn + (i / PARTY.length) * TAU;
    const long = R * 2.7 * out(k * 1.6);
    ray(p, x, y, a, R * 0.3, long, 9 * (1 - k) + 2, c, 1 - k);
    p.light(x + Math.cos(a) * long, y + Math.sin(a) * long, R * 0.9 * Math.sqrt(1 - k), c);
  });
};
/** Goldkugel: Münzen springen hoch und fallen, alles ringsum wird golden. */
export const riches: PopLook = (p, { x, y, R, k, color, seed }) => {
  p.light(x, y, R * 2.7 * out(k * 5) * Math.sqrt(1 - k), color);
  for (let i = 0; i < 14; i++) {
    const a = chance(seed + i) * TAU;
    const r = R * (0.6 + 1.8 * chance(seed + i * 5)) * out(k);
    const flat = Math.abs(Math.sin(k * 14 + i));
    p.over.rect(Math.round(x + Math.cos(a) * r - 5 * flat), Math.round(y + Math.sin(a) * r * 0.7 - R * 1.6 * Math.sin(k * Math.PI)), 2 + 9 * flat, 10, i % 3 ? color : '#fff6c4', 1 - k ** 4);
  }
};

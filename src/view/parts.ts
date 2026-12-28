import type { BranchId } from '../content';

/** Bauteile für den Baum. Jeder Ast hat sein eigenes, gezeichnet in Pixeln, jeder Pixel ist zwei Punkte groß. */

/** none = nur der leere Platz auf der Platine, off = eingebaut ohne Strom, can = jetzt kaufbar, on = läuft, full = voll ausgebaut. */
export type PartState = 'none' | 'off' | 'can' | 'on' | 'full';
export type PartShape = 'mini' | 'chip' | 'switch' | BranchId;
export const PART_PIXEL = 2;
/** Breite und Höhe in Bauteil-Pixeln, ohne Beinchen. */
const SIZE: Record<PartShape, readonly [number, number]> = {
  mini: [24, 22], chip: [34, 34], switch: [26, 34],
  zuendung: [30, 30], welle: [34, 34], feld: [34, 28], arten: [28, 28], kombis: [30, 28], strom: [38, 26], netz: [34, 26],
};
/** Platz für Beinchen und Schatten rundherum. */
const PAD = 5;
export const PART_PAD = PAD * PART_PIXEL;
export const partSize = (shape: PartShape): { w: number; h: number } => ({ w: SIZE[shape][0] * PART_PIXEL, h: SIZE[shape][1] * PART_PIXEL });

const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number): string => { const p = rgb(a); const q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i]! - v) * k).toString(16).padStart(2, '0')).join(''); };

const BODY = '#17122a';
const cache = new Map<string, string>();
/** Bild eines Bauteils als Adresse. plugged = der Hebel vom Schalter steht oben. */
export function partUrl(shape: PartShape, state: PartState, color: string, plugged = false): string {
  const key = [shape, state, color, plugged].join();
  const known = cache.get(key);
  if (known) return known;
  const [w, h] = SIZE[shape];
  const c = document.createElement('canvas');
  c.width = w + PAD * 2;
  c.height = h + PAD * 2;
  const g = c.getContext('2d')!;
  g.translate(PAD, PAD);
  paint(g, shape, w, h, state, color, plugged);
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

function paint(g: CanvasRenderingContext2D, shape: PartShape, w: number, h: number, state: PartState, color: string, plugged: boolean): void {
  const box = (x: number, y: number, bw: number, bh: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, bw, bh); };
  const empty = state === 'none';
  const power = { none: 0, off: 0.14, can: 0.34, on: 0.3, full: 0.46 }[state];
  const metal = { none: '#54415a', off: '#7d6a90', can: '#ffcf8a', on: '#a9c7d6', full: '#ffe9b0' }[state];
  const body = mix(BODY, color, power);
  const top = mix(body, '#ffffff', state === 'off' ? 0.12 : 0.26);
  const low = mix(body, '#05030c', 0.5);
  const line = state === 'can' ? '#ffb255' : state === 'full' ? mix(color, '#ffffff', 0.3) : mix(color, BODY, state === 'on' ? 0.25 : 0.62);

  // ---------- Beinchen ----------
  const legs = (side: 'x' | 'y', step: number, long: number, thick = 2) => {
    const len = side === 'x' ? h : w;
    const n = Math.floor((len - 6) / step);
    const from = Math.round((len - (n - 1) * step - thick) / 2);
    for (let i = 0; i < n; i++) {
      const at = from + i * step;
      if (side === 'x') { box(-long, at, long, thick, metal); box(w, at, long, thick, metal); } else { box(at, -long, thick, long, metal); box(at, h, thick, long, metal); }
    }
  };
  if (shape === 'mini') legs('x', 7, 3, 4);
  if (shape === 'chip' || shape === 'arten') { legs('x', 5, 3); legs('y', 5, 3); }
  if (shape === 'kombis') legs('x', 5, 4, 3);
  if (shape === 'strom') { box(-4, 5, 4, 6, metal); box(-4, h - 11, 4, 6, metal); box(w, 5, 4, 6, metal); box(w, h - 11, 4, 6, metal); }
  if (shape === 'zuendung' || shape === 'welle') { box(-4, h / 2 - 2, 5, 4, metal); box(w - 1, h / 2 - 2, 5, 4, metal); }
  if (shape === 'netz') for (let x = 4; x < w - 4; x += 5) box(x, h, 3, 4, state === 'none' ? metal : mix(metal, '#ffb255', 0.4));
  if (shape === 'switch') legs('x', 10, 3, 4);

  const round = shape === 'zuendung' || shape === 'welle';
  /** Achteck oder Rechteck mit abgeschnittenen Ecken, Zeile für Zeile. */
  const plate = (inset: number, c: string) => {
    const cut = (round ? 9 : 2) - (round ? inset * 0.6 : Math.min(inset, 2));
    for (let y = inset; y < h - inset; y++) {
      const near = Math.min(y - inset, h - inset - 1 - y);
      const off = Math.max(0, Math.round(cut - near));
      box(inset + off, y, w - (inset + off) * 2, 1, c);
    }
  };

  if (empty) {
    // Nur aufgedruckt: gestrichelter Umriss auf dunklem Grund. Hier kommt das Bauteil hin.
    plate(0, '#4a3a5e');
    plate(1, '#110d1f');
    for (let i = 3; i < w - 3; i += 6) { box(i, 0, 2, 1, '#110d1f'); box(i, h - 1, 2, 1, '#110d1f'); }
    for (let i = 3; i < h - 3; i += 6) { box(0, i, 1, 2, '#110d1f'); box(w - 1, i, 1, 2, '#110d1f'); }
    return;
  }
  // ---------- Schatten, Kante, Fläche ----------
  g.save(); g.translate(2, 3); plate(0, '#05030ca0'); g.restore();
  plate(0, line);
  plate(1, low);
  g.save(); g.beginPath(); g.rect(0, 0, w, h - 3); g.clip(); plate(1, body); g.restore();
  // Licht fällt von oben.
  g.save(); g.beginPath(); g.rect(0, 0, w, 3); g.clip(); plate(1, top); g.restore();
  const dent = mix(body, '#05030c', 0.38);
  const glint = mix(body, '#ffffff', 0.42);
  switch (shape) {
    case 'chip': // Der große Prozessor: Deckel aus Metall mit Kerbe
      for (const [x, y] of [[3, 3], [w - 5, 3], [3, h - 7], [w - 5, h - 7]] as const) box(x, y, 2, 2, metal);
      box(6, 5, w - 12, h - 12, glint); box(7, 6, w - 14, h - 14, dent);
      break;
    case 'kombis': // Speicherstein mit Fenster
      box(w / 2 - 3, 1, 6, 2, dent); box(4, 7, w - 8, h - 14, glint); box(5, 8, w - 10, h - 16, dent);
      for (let x = 5; x < w - 6; x += 4) box(x, h - 5, 2, 1, glint);
      break;
    case 'strom': // Trafo mit Kühlrippen
      for (let x = 3; x < 9; x += 3) { box(x, 3, 1, h - 7, glint); box(w - 1 - x, 3, 1, h - 7, glint); box(x + 1, 3, 1, h - 7, dent); box(w - x, 3, 1, h - 7, dent); }
      break;
    case 'zuendung': // Keramikscheibe
      box(8, 3, 6, 1, glint); box(5, 6, 2, 3, glint);
      break;
    case 'welle': // Spule aus Draht
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        for (let r = 12; r < 16; r++) box(Math.round(w / 2 + Math.cos(a) * r - 0.5), Math.round(h / 2 + Math.sin(a) * r - 0.5), 1, 1, glint);
      }
      break;
    case 'feld': // Leuchtfläche, vier Schrauben
      box(4, 4, w - 8, h - 9, dent);
      for (const [x, y] of [[2, 2], [w - 4, 2], [2, h - 6], [w - 4, h - 6]] as const) box(x, y, 2, 2, metal);
      for (let x = 9; x < w - 5; x += 5) box(x, 4, 1, h - 9, mix(dent, body, 0.5));
      for (let y = 8; y < h - 6; y += 5) box(4, y, w - 8, 1, mix(dent, body, 0.5));
      break;
    case 'arten': // Sockel, in dem ein Teilchen sitzt
      box(4, 4, w - 8, h - 9, dent); box(3, h - 6, w - 6, 1, glint);
      break;
    case 'netz': // Stecker mit Goldkontakten
      box(3, 4, w - 6, h - 11, dent);
      for (let x = 4; x < w - 4; x += 5) box(x, h - 6, 3, 3, mix(body, '#ffb255', state === 'off' ? 0.25 : 0.7));
      break;
    case 'switch': { // Kippschalter: oben das Bild, unten der Schlitz mit dem Hebel
      box(3, 3, w - 6, 19, dent);
      box(4, 25, w - 8, 6, '#05030c');
      const lever = plugged ? '#7dff9a' : metal;
      box(plugged ? w - 13 : 5, 24, 8, 8, mix(lever, '#05030c', 0.35)); box(plugged ? w - 13 : 5, 24, 8, 6, lever);
      break;
    }
    default: // Kleines Bauteil mit zwei hellen Enden
      box(1, 3, 3, h - 7, mix(body, metal, 0.5)); box(w - 4, 3, 3, h - 7, mix(body, metal, 0.5));
  }
}

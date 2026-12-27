import type { GameState } from '../core/game';
import { COMBO_IDS, QUARTER_IDS, QUARTERS, type QuarterId } from '../content';
import { QUARTER_LOOKS } from '../content/looks';
import { buildCity, makeCanvas, type City } from './city';
import { $, el } from './dom';
import * as sfx from './sfx';
import { fmt } from './ui';
import { t as txt } from '../lang';

/** Ein Viertel auf der großen Karte, Orte in Kartenpixeln. */
interface Part { id: QuarterId; x: number; y: number; w: number; h: number; city: City; tiles: { x: number; y: number; at: number }[]; next: number; path: [number, number][]; label: HTMLElement; on: boolean }
interface Rocket { x: number; y: number; r: number; t: number; color: string }

// Rechteck je Viertel als Anteil der Karte, im Uhrzeigersinn. Das letzte Viertel liegt in der Mitte.
const RING = [[0, 0, 0.32, 0.5], [0.32, 0, 0.36, 0.26], [0.68, 0, 0.32, 0.5], [0.68, 0.5, 0.32, 0.5], [0.32, 0.74, 0.36, 0.26], [0, 0.5, 0.32, 0.5]] as const;
const MIDDLE = [0.32, 0.26, 0.36, 0.48] as const;
const TILE = 3;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ablauf in Sekunden: erst die Mitte, dann ein Viertel nach dem anderen, dann alles. */
const FIRST = 1.4;
const GAP = 1.15;
const TRAVEL = 0.45;
const SPREAD = 0.9;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Reihenfolge, in der man die Viertel gespielt hat. */
function story(): QuarterId[] {
  const out: QuarterId[] = [];
  for (let id = QUARTER_IDS.find((q) => !QUARTERS[q].after); id; id = QUARTER_IDS.find((q) => QUARTERS[q].after === id)) out.push(id);
  return out;
}

/** Das große Ende: Die Kamera steigt auf, und die ganze Stadt geht Viertel für Viertel an. Eigene Fläche über dem Spiel. */
export class Ending {
  open = false;
  calm = false;
  private t = 0;
  private parts: Part[] = [];
  private map = makeCanvas(1, 1);
  private top = makeCanvas(1, 1);
  private rockets: Rocket[] = [];
  private nextRocket = 0;
  private done = false;
  private flash = 0;
  private onClose = () => {};

  private get allOn(): number { return FIRST + GAP * (this.parts.length - 1) + TRAVEL + SPREAD * 0.6; }

  show(g: GameState, onClose: () => void): void {
    this.onClose = onClose;
    this.open = true;
    this.t = 0;
    this.done = false;
    this.flash = 0;
    this.rockets = [];
    this.nextRocket = 0;
    const box = $('ending');
    box.classList.remove('done');
    box.classList.add('on');
    const found = COMBO_IDS.filter((id) => g.found.includes(id)).length;
    $('endingFacts').replaceChildren(...([
      [fmt(g.run), txt.factRuns], [fmt(g.total) + ' kW', txt.factTotal], [fmt(g.best) + ' kW', txt.factBest], [txt.of(found, COMBO_IDS.length), txt.factCombos],
    ] as const).map(([n, name]) => { const d = el('div'); d.append(el('b', '', n), name); return d; }));
    this.layout();
    box.onclick = (e) => { if (!this.done && !(e.target instanceof HTMLButtonElement)) this.skip(); };
    $('endingGo').onclick = () => this.close();
    sfx.sunrise();
  }
  close(): void {
    if (!this.open) return;
    this.open = false;
    $('ending').classList.remove('on');
    this.parts = [];
    this.onClose();
  }
  /** Leertaste, Eingabe oder Klick: erst zum fertigen Bild, dann weiterspielen. */
  press(): void { if (this.done) this.close(); else this.skip(); }
  private skip(): void { this.t = Math.max(this.t, this.allOn); }

  /** Baut die Karte in der Größe des Fensters. Was schon leuchtet, leuchtet danach weiter. */
  layout(): void {
    const k = $('ending').clientWidth >= 1700 ? 2 : 1;
    const w = Math.ceil($('endingMap').clientWidth / k);
    const h = Math.ceil($('endingMap').clientHeight / k);
    this.map = makeCanvas(w, h);
    this.top = makeCanvas(w, h);
    $('endingMap').replaceChildren(this.map, this.top);
    const ids = story();
    const last = ids.pop()!;
    const place = (id: QuarterId, [x, y, pw, ph]: readonly [number, number, number, number]): Part => {
      const r = { x: Math.round(x * w), y: Math.round(y * h), w: Math.round((x + pw) * w) - Math.round(x * w), h: Math.round((y + ph) * h) - Math.round(y * h) };
      const { style, city: plan } = QUARTER_LOOKS[id];
      const city = buildCity(r.w, r.h, { ...style, kinds: {} } as never, plan);
      const label = el('span', '', QUARTERS[id].name);
      label.style.cssText = `left:${(r.x + r.w / 2) * k}px;top:${(r.y + r.h / 2) * k}px;color:${style.accent}`;
      return { id, ...r, city, tiles: [], next: 0, path: [], label, on: false };
    };
    this.parts = [place(last, MIDDLE), ...ids.map((id, i) => place(id, RING[i % RING.length]!))];
    const [mid] = this.parts;
    const from: [number, number] = [mid!.x + mid!.w / 2, mid!.y + mid!.h / 2];
    for (const p of this.parts) {
      const to: [number, number] = [p.x + p.w / 2, p.y + p.h / 2];
      p.path = [from, [to[0], from[1]], to];
      // Licht läuft vom Ankunftspunkt nach außen, gerastert wie im Spiel.
      const far = Math.hypot(p.w, p.h) / 2;
      for (let y = 0; y < p.h; y += TILE) for (let x = 0; x < p.w; x += TILE)
        p.tiles.push({ x, y, at: Math.hypot(x - p.w / 2, y - p.h / 2) / far * 0.75 + (BAYER[(y / TILE % 4) * 4 + (x / TILE % 4)]! / 16) * 0.25 });
      p.tiles.sort((a, b) => a.at - b.at);
      this.map.getContext('2d')!.drawImage(p.city.dark, p.x, p.y);
      $('endingMap').append(p.label);
    }
  }

  update(dt: number): void {
    if (!this.open) return;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 1.3);
    const g = this.map.getContext('2d')!;
    this.parts.forEach((p, i) => {
      const start = i ? FIRST + GAP * (i - 1) + TRAVEL : 0.5;
      const q = clamp((this.t - start) / SPREAD);
      if (q > 0 && !p.on) {
        p.on = true;
        p.label.classList.add('on');
        if (this.t < this.allOn) sfx.cityOn(i, this.parts.length);
      }
      if (q >= 1 && p.next < p.tiles.length) { p.next = p.tiles.length; g.drawImage(p.city.lit, p.x, p.y); }
      for (let s = p.tiles[p.next]; s && s.at <= q; s = p.tiles[++p.next]) {
        const [tw, th] = [Math.min(TILE, p.w - s.x), Math.min(TILE, p.h - s.y)];
        g.drawImage(p.city.lit, s.x, s.y, tw, th, p.x + s.x, p.y + s.y, tw, th);
      }
    });
    if (!this.done && this.t >= this.allOn) {
      this.done = true;
      this.flash = this.calm ? 0.08 : 0.8;
      $('ending').classList.add('done');
      $('endingGo').focus({ preventScroll: true });
      sfx.cityFull();
    }
    if (this.done && !this.calm && (this.nextRocket -= dt) <= 0) {
      const p = this.parts[Math.floor(Math.random() * this.parts.length)]!;
      const { style } = QUARTER_LOOKS[p.id];
      this.nextRocket = this.t < this.allOn + 5 ? 0.16 : 0.75;
      sfx.firework(this.t < this.allOn + 5);
      this.rockets.push({ x: p.x + p.w * (0.15 + Math.random() * 0.7), y: p.y + p.h * (0.15 + Math.random() * 0.7), r: 55 + Math.random() * 65, t: 0, color: Math.random() < 0.4 ? style.gold : style.accent });
    }
    for (const r of this.rockets) r.t += dt;
    this.rockets = this.rockets.filter((r) => r.t < 1.4);
  }

  draw(): void {
    if (!this.open) return;
    const { width: w, height: h } = this.top;
    const g = this.top.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const dot = (x: number, y: number, s: number, color: string, a: number) => { g.globalAlpha = clamp(a); g.fillStyle = color; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s); };
    const now = this.calm ? 0 : this.t;
    this.parts.forEach((p, i) => {
      const { accent, gold } = QUARTER_LOOKS[p.id].style;
      // Hauptleitung aus der Mitte. Erst schießt der Strom hinaus, danach fließt er ruhig weiter.
      if (i) {
        const q = clamp((this.t - FIRST - GAP * (i - 1)) / TRAVEL);
        const lens = p.path.slice(1).map((b, j) => Math.abs(b[0] - p.path[j]![0]) + Math.abs(b[1] - p.path[j]![1]));
        const total = lens[0]! + lens[1]!;
        const at = (d: number): [number, number] => {
          const j = d <= lens[0]! ? 0 : 1;
          const [a, b] = [p.path[j]!, p.path[j + 1]!];
          const f = lens[j]! ? clamp((j ? d - lens[0]! : d) / lens[j]!) : 0;
          return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        };
        if (q > 0) {
          for (let d = 0; d < total * q; d += 4) dot(...at(d), 5, accent, 0.4);
          for (let d = 0; d < total * q; d += 2) dot(...at(d), 2, '#ffffff', 0.55);
          if (q < 1) { dot(...at(total * q), 26, accent, 0.5); dot(...at(total * q), 12, '#ffffff', 1); }
          else for (let d = (now * 90) % 60; d < total; d += 60) dot(...at(d), 6, gold, 0.8);
        }
      }
      if (!p.on) return;
      for (const c of p.city.cars) {
        const len = c.vertical ? p.h : p.w;
        const m = (((c.phase + now * c.speed) % len) + len) % len;
        const [x, y] = c.vertical ? [c.line, m] : [m, c.line];
        if (x < p.w && y < p.h) dot(p.x + x, p.y + y, 2, c.speed > 0 ? '#fff3c4' : '#ff6a5a', 0.9);
      }
    });
    for (const r of this.rockets) {
      const q = clamp(r.t / 0.6);
      const reach = r.r * (1 - (1 - q) ** 3);
      const a = clamp((1.4 - r.t) / 0.8);
      for (let i = 0; i < 40; i++) {
        const w1 = i * 2.4;
        const d = reach * (0.45 + 0.55 * ((i * 7) % 10) / 9);
        dot(r.x + Math.cos(w1) * d, r.y + Math.sin(w1) * d + r.t * r.t * 9, 4, i % 4 ? r.color : '#ffffff', a);
      }
      if (r.t < 0.12) dot(r.x, r.y, 26, '#ffffff', 0.9);
    }
    if (this.flash > 0) { g.globalAlpha = clamp(this.flash); g.fillStyle = '#fff1d6'; g.fillRect(0, 0, w, h); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}

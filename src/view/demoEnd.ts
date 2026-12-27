import './demoEnd.css';
import { QUARTERS } from '../content';
import { QUARTER_LOOKS } from '../content/looks';
import type { GameState } from '../core/game';
import { SHOP } from '../data/name';
import { t } from '../lang';
import { buildCity, makeCanvas, type City } from './city';
import { el } from './dom';
import { DESKTOP, REST } from './edition';
import * as sfx from './sfx';

interface Part { x: number; y: number; w: number; h: number; city: City; label: HTMLElement; /** Ab wann es hell wird. Dunkle Viertel haben keins. */ at?: number; next: number; tiles: { x: number; y: number; at: number }[] }
/** Strom, der in ein dunkles Viertel läuft, dort kurz etwas anmacht und verglimmt. */
interface Try { path: [number, number][]; to: Part; x: number; y: number; t: number }

// Dieselbe Karte wie beim großen Ende, aber nur zwei Viertel haben Namen und Licht.
const LIT = [['altstadt', 0, 0, 0.32, 0.5], ['hafen', 0.32, 0, 0.36, 0.26]] as const;
const DARK = [[0.68, 0, 0.32, 0.5], [0.68, 0.5, 0.32, 0.5], [0.32, 0.74, 0.36, 0.26], [0, 0.5, 0.32, 0.5], [0.32, 0.26, 0.36, 0.48]] as const;
const TILE = 3;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const grain = (x: number, y: number) => BAYER[((y / TILE) % 4) * 4 + ((x / TILE) % 4)]! / 16;
/** Sekunden: So lange breitet sich das Licht aus, dann kommen die dunklen Viertel dran. */
const SPREAD = 0.9;
const ASK = 2.6;
/** So lange läuft der Strom, und so lange hält das Licht, das er macht. */
const RUN = 0.7;
const GLOW = 1.1;

/** Ende der Demo: Die Stadt von oben, zwei Viertel leuchten, der Rest ist dunkel. Hat dieselben Griffe wie das große Ende (ending.ts), das die Demo nicht enthält. */
export class DemoEnd {
  open = false;
  calm = false;
  private box = el('section');
  private mapBox = el('div');
  private go = el('button', SHOP ? 'flat' : 'go', t.page.playOn);
  private map = makeCanvas(1, 1);
  private top = makeCanvas(1, 1);
  private parts: Part[] = [];
  private tries: Try[] = [];
  private nextTry = 0;
  private turn = 0;
  private t = 0;
  private onClose = () => {};

  constructor() {
    this.box.id = 'demoEnd';
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-label', t.demo.end);
    this.mapBox.id = 'demoMap';
    this.mapBox.setAttribute('aria-hidden', 'true');
    const facts = el('div');
    facts.id = 'demoFacts';
    for (const [n, name] of [[REST.quarters, t.demo.quarters], [REST.kinds, t.demo.kinds], [REST.skills, t.demo.skills]] as const) {
      const d = el('span');
      d.append(el('b', '', String(n)), name);
      facts.append(d);
    }
    facts.append(el('span', '', t.demo.combos));
    const words = el('div');
    words.append(el('h2', '', t.demo.title), el('p', '', t.demo.rest), facts);
    const ends = el('div', 'ends');
    if (SHOP) {
      const shop = el('button', 'go', t.demo.shop);
      shop.id = 'demoShop';
      shop.onclick = () => { if (DESKTOP) DESKTOP.shop(); else open(SHOP, '_blank', 'noopener'); };
      ends.append(shop);
    }
    this.go.id = 'demoGo';
    this.go.onclick = () => this.close();
    ends.append(this.go);
    if (DESKTOP) { const quit = el('button', 'flat', t.page.quit); quit.onclick = () => DESKTOP!.quit(); ends.append(quit); }
    const text = el('div');
    text.id = 'demoText';
    text.append(words, ends);
    this.box.append(this.mapBox, text);
    document.body.append(this.box);
  }
  show(_: GameState, onClose: () => void): void {
    this.onClose = onClose;
    this.open = true;
    this.t = this.turn = 0;
    this.nextTry = ASK + 0.6;
    this.box.classList.add('on');
    this.layout();
    (this.box.querySelector<HTMLElement>('.go') ?? this.go).focus({ preventScroll: true });
    sfx.sunrise();
  }
  close(): void {
    if (!this.open) return;
    this.open = false;
    this.box.classList.remove('on');
    this.parts = [];
    this.tries = [];
    this.onClose();
  }
  press(): void { this.close(); }

  /** Baut die Karte in der Größe des Fensters. Was schon leuchtet, leuchtet danach weiter. */
  layout(): void {
    const k = this.mapBox.clientWidth >= 1700 ? 2 : 1;
    const w = Math.ceil(this.mapBox.clientWidth / k);
    const h = Math.ceil(this.mapBox.clientHeight / k);
    this.map = makeCanvas(w, h);
    this.top = makeCanvas(w, h);
    this.tries = [];
    this.mapBox.replaceChildren(this.map, this.top);
    const g = this.map.getContext('2d')!;
    const place = ([x, y, pw, ph]: readonly [number, number, number, number], id: 'altstadt' | 'hafen', name: string, seed = 0, at?: number): Part => {
      const r = { x: Math.round(x * w), y: Math.round(y * h), w: Math.round((x + pw) * w) - Math.round(x * w), h: Math.round((y + ph) * h) - Math.round(y * h) };
      const { style, city: plan } = QUARTER_LOOKS[id];
      const city = buildCity(r.w, r.h, { ...style, kinds: {} } as never, seed ? { ...plan, seed, water: { ...plan.water, at: [0.2, -1, 0.75, 0.45, -1][seed % 5]! } } : plan);
      const label = el('span', name === '?' ? 'dark' : '', name);
      label.style.cssText = `left:${(r.x + r.w / 2) * k}px;top:${(r.y + r.h / 2) * k}px;${name === '?' ? '' : `color:${style.accent}`}`;
      const part: Part = { ...r, city, label, next: 0, tiles: [], ...(at === undefined ? {} : { at }) };
      g.drawImage(city.dark, r.x, r.y);
      if (at === undefined) { g.fillStyle = '#08051268'; g.fillRect(r.x, r.y, r.w, r.h); } else {
        const far = Math.hypot(r.w, r.h) / 2;
        for (let ty = 0; ty < r.h; ty += TILE) for (let tx = 0; tx < r.w; tx += TILE) part.tiles.push({ x: tx, y: ty, at: (Math.hypot(tx - r.w / 2, ty - r.h / 2) / far) * 0.75 + grain(tx, ty) * 0.25 });
        part.tiles.sort((a, b) => a.at - b.at);
      }
      this.mapBox.append(label);
      return part;
    };
    this.parts = [
      ...LIT.map(([id, ...at], i) => place(at, id, QUARTERS[id].name, 0, 0.5 + i * 0.7)),
      // Alle dunklen Viertel sind umgebaute Altstadt: Wie sie wirklich aussehen, steht nur in der Vollversion.
      ...DARK.map((at, i) => place(at, 'altstadt', '?', 71 + i)),
    ];
  }

  update(dt: number): void {
    if (!this.open) return;
    this.t += dt;
    const g = this.map.getContext('2d')!;
    this.parts.forEach((p, i) => {
      const start = p.at ?? ASK + (i - LIT.length) * 0.12;
      if (this.t >= start && !p.label.classList.contains('on')) { p.label.classList.add('on'); if (p.at !== undefined) sfx.cityOn(i, this.parts.length); }
      if (p.at === undefined) return;
      const q = (this.t - start) / SPREAD;
      for (let s = p.tiles[p.next]; s && s.at <= q; s = p.tiles[++p.next]) {
        const [tw, th] = [Math.min(TILE, p.w - s.x), Math.min(TILE, p.h - s.y)];
        g.drawImage(p.city.lit, s.x, s.y, tw, th, p.x + s.x, p.y + s.y, tw, th);
      }
    });
    for (const r of this.tries) r.t += dt;
    this.tries = this.tries.filter((r) => r.t < RUN + GLOW);
    if (!this.calm && (this.nextTry -= dt) <= 0) {
      this.nextTry = 0.75;
      const from = this.parts[this.turn % 2]!;
      const to = this.parts[LIT.length + ((this.turn * 2) % DARK.length)]!;
      this.turn++;
      const [x, y] = [to.x + to.w * (0.2 + Math.random() * 0.6), to.y + to.h * (0.2 + Math.random() * 0.6)];
      const start: [number, number] = [from.x + from.w / 2, from.y + from.h * 0.7];
      this.tries.push({ path: [start, [x, start[1]], [x, y]], to, x, y, t: 0 });
    }
  }

  draw(): void {
    if (!this.open) return;
    const g = this.top.getContext('2d')!;
    g.clearRect(0, 0, this.top.width, this.top.height);
    for (const r of this.tries) {
      const run = Math.min(1, r.t / RUN);
      const fade = 1 - Math.max(0, (r.t - RUN) / GLOW);
      const [a, b, c] = r.path as [[number, number], [number, number], [number, number]];
      const first = Math.abs(b[0] - a[0]);
      const second = Math.abs(c[1] - b[1]);
      const way = run * (first + second);
      const x = a[0] + Math.sign(b[0] - a[0]) * Math.min(first, way);
      const y = b[1] + Math.sign(c[1] - b[1]) * Math.max(0, way - first);
      g.globalAlpha = 0.85 * fade;
      g.fillStyle = '#ffb255';
      g.fillRect(Math.min(a[0], x), a[1] - 1, Math.abs(x - a[0]), 2);
      if (way > first) g.fillRect(x - 1, Math.min(b[1], y), 2, Math.abs(y - b[1]));
      if (run < 1) { g.globalAlpha = 1; g.fillStyle = '#fff6e0'; g.fillRect(x - 3, y - 3, 6, 6); continue; }
      // Ein paar Häuser gehen an und wieder aus, gerastert wie im Spiel.
      const { to } = r;
      const far = Math.min(46, to.h * 0.4);
      const [mx, my] = [r.x - to.x, r.y - to.y].map((v) => Math.round(v / TILE) * TILE) as [number, number];
      const n = Math.ceil(far / TILE) * TILE;
      g.globalAlpha = 1;
      for (let ty = Math.max(0, my - n); ty < Math.min(to.h - TILE, my + n); ty += TILE) for (let tx = Math.max(0, mx - n); tx < Math.min(to.w - TILE, mx + n); tx += TILE)
        if (Math.hypot(tx - mx, ty - my) / far + grain(tx, ty) * 0.5 < fade) g.drawImage(to.city.lit, tx, ty, TILE, TILE, to.x + tx, to.y + ty, TILE, TILE);
    }
    g.globalAlpha = 1;
  }
}

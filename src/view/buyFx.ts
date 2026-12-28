import { fmt } from '../core/format';
import { $, el } from './dom';

/** Kleine Auftritte im Baumfenster: Funken aus dem Chip, was der Kauf bringt, und die Kasse zählt herunter. */
const calm = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** So viele Millisekunden nach dem Klick schlägt ein großer Kauf ein. Gehört zum Klang in sfx.buy. */
export const IMPACT = 280;
/** Was ein Kauf ändert: Name, vorher, nachher. */
export interface Gain { name: string; now: string; then: string }

/** Strom läuft einmal eine Leiterbahn entlang. */
export function flow(line: SVGGElement, color: string, delay: number, time: number): void {
  const track = line.querySelector('path');
  if (!track || calm()) return;
  for (const [ink, wide] of [[color, 14], ['#ffffff', 6]] as const) {
    const p = track.cloneNode() as SVGPathElement;
    p.setAttribute('pathLength', '100');
    p.style.cssText = `stroke:${ink};stroke-width:${wide};stroke-dasharray:45 300;opacity:0`;
    line.append(p);
    p.animate([{ strokeDashoffset: 45, opacity: 1 }, { strokeDashoffset: -55, opacity: 1, offset: 0.85 }, { strokeDashoffset: -100, opacity: 0 }], { duration: time, delay, easing: 'ease-in', fill: 'forwards' }).onfinish = () => p.remove();
  }
}
/** Das Bauteil schlägt auf die Platine, und die gibt nach. */
export function slam(board: HTMLElement, chip: HTMLElement, delay: number, big: boolean): void {
  if (calm()) return;
  const [high, deep] = big ? [1.9, 9] : [1.35, 4];
  if (big) chip.animate([{ scale: 1 }, { scale: high, filter: 'brightness(1.6)' }], { duration: delay, easing: 'cubic-bezier(.3, 0, .6, 1)' });
  chip.animate([{ scale: high, filter: 'brightness(4)' }, { scale: 0.86, filter: 'brightness(2.6)', offset: 0.22 }, { scale: 1.08, filter: 'brightness(1.4)', offset: 0.55 }, { scale: 1, filter: 'brightness(1)' }], { duration: big ? 420 : 260, delay, easing: 'ease-out' });
  board.animate([{ translate: '0 0' }, { translate: `0 ${deep}px`, offset: 0.2 }, { translate: `0 ${-deep * 0.45}px`, offset: 0.5 }, { translate: '0 0' }], { duration: big ? 300 : 180, delay: delay + 40, easing: 'ease-out' });
}

let last: HTMLElement | null = null;
/** Schild mit der Wirkung. Steht die Karte des Skills offen, sitzt es an ihrer Oberkante, sonst über dem Bauteil. x und y im Baumfenster, width = Platz links neben der Kaufliste. */
export function celebrate({ x, y, width, lines, color, big, hit, over }: { x: number; y: number; width: number; lines: Gain[]; color: string; big: boolean; hit: number; over: HTMLElement | null }): void {
  const view = $('tree');
  const pop = el('div', 'pop' + (big ? ' big' : ''));
  for (const { name, now, then } of lines) {
    if (name) pop.append(el('small', '', name));
    const row = el('p');
    if (now) row.append(el('span', '', now), el('i', '', '→'));
    row.append(el('b', '', then));
    pop.append(row);
  }
  pop.style.setProperty('--c', color);
  // Beim schnellen Kaufen zählt nur das neueste Schild.
  last?.remove();
  last = pop;
  view.append(pop);
  // Am Rand bleibt das Schild ganz im Fenster.
  const half = pop.offsetWidth / 2 + 8;
  const tall = pop.offsetHeight;
  let [px, py] = [x, y - 46];
  if (over) {
    const [box, frame] = [over.getBoundingClientRect(), view.getBoundingClientRect()];
    // Auf großen Monitoren ist die ganze Seite vergrößert.
    const u = frame.width / view.offsetWidth || 1;
    px = (box.left - frame.left + box.width / 2) / u;
    const top = (box.top - frame.top) / u;
    py = top - 10 >= tall ? top - 10 : top + box.height / u + tall + 14;
  }
  pop.style.left = Math.min(Math.max(px, half), width - half) + 'px';
  pop.style.top = Math.max(py, tall + 8) + 'px';
  const still = calm();
  pop.animate(still
    ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
    : [{ scale: 1.7, opacity: 0 }, { scale: 0.95, opacity: 1, offset: 0.07 }, { scale: 1, opacity: 1, offset: 0.12 }, { scale: 1, opacity: 1, offset: 0.86 }, { scale: 1, opacity: 0 }],
  { duration: big ? 2100 : 1500, delay: hit, easing: 'ease-out', fill: 'both' }).onfinish = () => pop.remove();
  if (still) return;
  const n = big ? 34 : 14;
  for (let i = 0; i < n; i++) {
    const s = el('i', 'spark');
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const far = (big ? 170 : 75) * (0.45 + Math.random() * 0.75);
    s.style.cssText = `left:${x}px;top:${y}px;background:${i % 3 ? color : '#fff1d6'}`;
    view.append(s);
    s.animate([{ transform: 'translate(-50%, -50%)', opacity: 1 }, { transform: `translate(${Math.round(Math.cos(a) * far)}px, ${Math.round(Math.sin(a) * far)}px) rotate(90deg)`, opacity: 0 }],
      { duration: 380 + Math.random() * 300, delay: hit, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'both' }).onfinish = () => s.remove();
  }
}

let shown = 0;
let run = 0;
const write = (v: number) => { shown = v; $('purse').textContent = fmt(Math.floor(v)) + ' kW'; };
/** Zeigt die Kasse. spent = eben ausgegeben: Dann zählt sie sichtbar herunter. */
export function purse(now: number, spent = 0): void {
  if (!spent) { if (!run) write(now); return; }
  cancelAnimationFrame(run);
  run = 0;
  const minus = el('i', 'minus', '−' + fmt(spent));
  $('purse').parentElement!.append(minus);
  minus.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(0)', opacity: 1, offset: 0.4 }, { transform: 'translateY(14px)', opacity: 0 }], { duration: 900, fill: 'both' }).onfinish = () => minus.remove();
  if (calm()) return write(now);
  const from = Math.max(shown, now);
  const t0 = performance.now();
  const step = (t: number) => {
    const e = Math.min(1, Math.max(0, (t - t0) / 320));
    write(from + (now - from) * (1 - (1 - e) ** 3));
    run = e < 1 ? requestAnimationFrame(step) : 0;
  };
  run = requestAnimationFrame(step);
}

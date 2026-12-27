import { fmt } from '../core/format';
import { $, el } from './dom';

/** Kleine Auftritte im Baumfenster: Funken aus dem Chip, was der Kauf bringt, und die Kasse zählt herunter. */
const calm = () => document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** „Reichweite: “, aber „Ein Pfeil zählt wie “. */
export const say = (name: string) => name + (name.endsWith(' wie') ? '\u00a0' : ': ');

let last: HTMLElement | null = null;
/** Schild über einem gekauften Skill. x und y im Baumfenster, width = Platz links neben der Kaufliste. */
export function celebrate(x: number, y: number, lines: string[], color: string, big: boolean, width: number): void {
  const view = $('tree');
  const pop = el('div', 'pop' + (big ? ' big' : ''));
  pop.append(...lines.map((l) => el('span', '', l)));
  pop.style.setProperty('--c', color);
  // Beim schnellen Kaufen zählt nur das neueste Schild.
  last?.remove();
  last = pop;
  view.append(pop);
  // Am Rand bleibt das Schild ganz im Fenster.
  const half = pop.offsetWidth / 2 + 8;
  pop.style.left = Math.min(Math.max(x, half), width - half) + 'px';
  pop.style.top = Math.max(y, pop.offsetHeight + 30) + 'px';
  const still = calm();
  pop.animate(still
    ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
    : [{ transform: 'translate(-50%, -60%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%, -100%) scale(1.12)', opacity: 1, offset: 0.12 }, { transform: 'translate(-50%, -104%) scale(1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%, -125%)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%, -150%)', opacity: 0 }],
  { duration: big ? 1900 : 1400, easing: 'ease-out', fill: 'both' }).onfinish = () => pop.remove();
  if (still) return;
  const n = big ? 26 : 12;
  for (let i = 0; i < n; i++) {
    const s = el('i', 'spark');
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const far = (big ? 90 : 55) * (0.6 + Math.random() * 0.7);
    s.style.cssText = `left:${x}px;top:${y}px;background:${i % 3 ? color : '#fff1d6'}`;
    view.append(s);
    s.animate([{ transform: 'translate(-50%, -50%)', opacity: 1 }, { transform: `translate(${Math.round(Math.cos(a) * far)}px, ${Math.round(Math.sin(a) * far)}px) rotate(90deg)`, opacity: 0 }],
      { duration: 380 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'both' }).onfinish = () => s.remove();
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

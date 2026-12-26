import { KINDS, QUARTERS, type Kind } from '../content';
import { nextQuarter, quarterTotal, type GameState } from '../core/game';
import { fmt } from '../core/format';
import { $, el } from './dom';

export { $, fmt };

let tipTimer = 0;
export function tip(title: string, text = '', ms = 4200): void {
  const e = $('tip');
  e.replaceChildren(el('b', '', title), text);
  e.classList.add('on');
  clearTimeout(tipTimer);
  tipTimer = window.setTimeout(() => e.classList.remove('on'), ms);
}
export const hideTip = () => $('tip').classList.remove('on');
export const introduce = (kind: Kind) => tip('Neu: ' + KINDS[kind].name, KINDS[kind].hint, 5000);

let hudKey = '';
export function hud(sum: number, left: number, sparks: number): void {
  const key = [Math.round(sum), left, sparks].join();
  if (key === hudKey) return;
  hudKey = key;
  $('sum').firstChild!.nodeValue = fmt(sum) + ' ';
  $('sparks').innerHTML = Array.from({ length: sparks }, (_, i) => `<i class="${i < left ? '' : 'off'}"></i>`).join('');
  $('sparks').setAttribute('aria-label', `Noch ${left} von ${sparks} Funken`);
}
let nextKey = '';
export function nextHouse(progress: number, g: GameState): void {
  const { name, houses, goals } = QUARTERS[g.quarter];
  const i = Math.min(houses.length, Math.floor(progress + 1e-6));
  const house = houses[i];
  const miss = house ? goals[i]! - quarterTotal(g, g.quarter) : 0;
  const key = `${g.quarter}:${i}:${miss > 0 ? Math.ceil(miss) : 'an'}`;
  if (key === nextKey) return;
  nextKey = key;
  const next = nextQuarter(g.quarter);
  $('next').replaceChildren(
    el('b', '', house ?? `${name} am Netz`),
    house ? (miss > 0 ? ` in ${fmt(miss)} kW` : ' geht ans Netz') : next ? `, weiter geht es: ${QUARTERS[next].name}` : '',
  );
}

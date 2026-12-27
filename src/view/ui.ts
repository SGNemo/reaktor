import { KINDS, QUARTERS, type Kind } from '../content';
import { nextQuarter, quarterTotal, type GameState } from '../core/game';
import { fmt, sentence } from '../core/format';
import { openWish } from '../core/wishes';
import { giftOf } from '../content/labels';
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
export const introduce = (kind: Kind) => tip('Neu: ' + KINDS[kind].name, sentence(KINDS[kind].hint), 5000);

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
    house ? (miss > 0 ? ` in ${fmt(miss)} kW` + (giftOf(g.quarter, i + 1) ? ', mit Geschenk' : '') : ' geht ans Netz') : next ? `, weiter geht es: ${QUARTERS[next].name}` : '',
  );
}
let wishKey = '';
/** Der offene Wunsch, unten rechts. */
export function wish(g: GameState): void {
  const open = openWish(g);
  const key = open ? [g.quarter, open.index, open.have].join() : '';
  if (key === wishKey) return;
  const e = $('wish');
  e.hidden = !open;
  if (open) {
    const { text, goal, reward } = open.wish;
    e.replaceChildren(el('b', '', 'Wunsch: '), `${text}${goal > 1 ? `, ${fmt(open.have)} von ${fmt(goal)}` : ''} (+${fmt(reward)} kW)`);
    if (open.have > 0 && wishKey) { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }
  }
  wishKey = key;
}
/** Das Schild neben den Funken, solange der Run von selbst schneller läuft. Ein Klick darauf schaltet es wieder aus. */
export function rush(on: boolean, off: () => void): void {
  const e = $('rush');
  if (on && e.hidden) tip('Vorspulen bleibt an', 'Bis zum Ende dieses Runs. Neue Kombis siehst du trotzdem in Ruhe.', 5000);
  e.hidden = !on;
  e.onclick = () => { e.blur(); off(); };
}

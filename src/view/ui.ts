import { KINDS, QUARTERS, type Kind } from '../content';
import { nextQuarter, quarterTotal, type GameState } from '../core/game';
import { fmt, sentence } from '../core/format';
import { openWish } from '../core/wishes';
import { giftOf } from '../content/labels';
import { KIND_LOOKS } from '../content/looks';
import { $, el } from './dom';
import { iconUrl } from './icons';
import { t } from '../lang';

export { $, fmt };

let tipTimer = 0;
export function tip(title: string, text = '', ms = 4200): void {
  const e = $('tip');
  e.replaceChildren(el('b', '', title), text);
  e.classList.remove('near');
  e.classList.add('on');
  clearTimeout(tipTimer);
  tipTimer = window.setTimeout(() => e.classList.remove('on'), ms);
}
/** Der Hinweis wird durchsichtig, wenn dort gezielt wird. */
export function dodge(x: number, y: number): void {
  const gap = 70;
  for (const id of ['tip', 'flashes']) {
    const e = $(id);
    if (e.classList.contains('on') || id === 'flashes' && !e.hidden)
      e.classList.toggle('near', x < e.offsetLeft + e.offsetWidth + gap && x > e.offsetLeft - gap && y > e.offsetTop - gap && y < e.offsetTop + e.offsetHeight + gap);
  }
}
/** Der Baum schiebt sich über alles, auch über die Leiste oben. Die darf dann nicht heimlich den Fokus bekommen. */
export function cover(on: boolean): void {
  $('shop').classList.toggle('on', on);
  document.querySelector('header')!.inert = on;
}
export const hideTip = () => $('tip').classList.remove('on');
/** Eine neue Art stellt sich mit Bild vor, dann findet man sie im Feld. */
export function introduce(kind: Kind): void {
  tip(t.isNew(KINDS[kind].name), sentence(KINDS[kind].hint), 5000);
  const img = el('img');
  img.alt = '';
  img.src = iconUrl('kind-' + kind, KIND_LOOKS[kind].rows, KIND_LOOKS[kind].colors);
  $('tip').prepend(img);
}

let hudKey = '';
export function hud(sum: number, left: number, sparks: number): void {
  const key = [Math.round(sum), left, sparks].join();
  if (key === hudKey) return;
  hudKey = key;
  $('sum').firstChild!.nodeValue = fmt(sum) + ' ';
  $('sparks').innerHTML = Array.from({ length: sparks }, (_, i) => `<i class="${i < left ? '' : 'off'}"></i>`).join('');
  $('sparks').setAttribute('aria-label', t.sparksLeft(left, sparks));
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
    el('b', '', house ?? t.quarterOn(name)),
    house ? (miss > 0 ? t.houseIn(fmt(miss), !!giftOf(g.quarter, i + 1)) : t.houseNow) : next ? t.quarterNext(QUARTERS[next].name) : '',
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
    const { text, goal, reward, house } = open.wish;
    const line = el('p');
    line.append(el('b', '', QUARTERS[g.quarter].houses[house - 1]));
    e.replaceChildren(line, t.wishText(text, fmt(open.have), fmt(goal), goal > 1, fmt(reward)));
    if (open.have > 0 && wishKey) { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }
  }
  wishKey = key;
}
/** Das Schild neben den Funken, solange der Run von selbst schneller läuft. Ein Klick darauf schaltet es wieder aus. */
export function rush(on: boolean, off: () => void): void {
  const e = $('rush');
  if (on && e.hidden) tip(t.rushTip, t.rushTipInfo, 5000);
  e.hidden = !on;
  e.onclick = () => { e.blur(); off(); };
}

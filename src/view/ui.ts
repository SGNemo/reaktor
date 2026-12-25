import { GOAL, HOUSES, KINDS, NODES } from '../data/balance';
import { canBuy, isOpen, isVisible, type GameState } from '../core/game';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const fmt = (n: number) => Math.round(n).toLocaleString('de-DE');
const nbsp = (s: string) => s.replace(/(\d) %/g, '$1\u00a0%');
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** Platz im Baum: Spalte, Zeile. */
const PLACE: Record<string, [number, number]> = {
  kerze: [1, 1], funke: [1, 2], gold: [1, 3], voll: [1, 4],
  druck: [2, 1], s: [2, 2], m: [2, 3],
  feld: [3, 2], brock: [3, 3], volt: [4, 3],
  feuer: [4, 1], loch: [4, 2],
};

let tipTimer = 0;
export function tip(title: string, text = '', ms = 4200): void {
  const e = $('tip');
  e.replaceChildren(el('b', '', title), text);
  e.classList.add('on');
  clearTimeout(tipTimer);
  tipTimer = window.setTimeout(() => e.classList.remove('on'), ms);
}
export const hideTip = () => $('tip').classList.remove('on');
export const introduce = (kind: keyof typeof KINDS) => tip('Neu: ' + KINDS[kind].name, KINDS[kind].hint, 5000);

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
export function nextHouse(progress: number, total: number): void {
  const i = Math.min(HOUSES.length, Math.floor(progress + 1e-6));
  const h = HOUSES[i];
  const miss = h ? h.at - total : 0;
  const key = !h ? 'fertig' : miss > 0 ? `${i}:${Math.ceil(miss)}` : `${i}:an`;
  if (key === nextKey) return;
  nextKey = key;
  $('next').replaceChildren(el('b', '', h ? h.name : 'Altstadt am Netz'), !h ? ', als Nächstes kommt der Hafen' : miss > 0 ? ` in ${fmt(miss)} kW` : ' geht ans Netz');
}

export interface ShopInfo { last: number; previous: number; record: number; midRun: boolean }
export function shop(g: GameState, info: ShopInfo, onBuy: (id: string) => void, hit = ''): void {
  const { last, previous, record, midRun } = info;
  $('shopTitle').textContent = midRun || !g.hist.length ? 'Baum' : fmt(last) + ' kW';
  $('shopSub').textContent = midRun
    ? 'Neues gilt ab dem nächsten Run.'
    : g.total >= GOAL ? `Die Altstadt leuchtet seit Run ${g.wonAt}. Als Nächstes kommt der Hafen.`
      : !g.hist.length || !previous ? 'Dein erster Strom. Kauf was dafür.'
        : last > record ? (last >= 1.5 * previous ? `Neuer Rekord, ${(last / previous).toLocaleString('de-DE', { maximumFractionDigits: 1 })}-mal so viel wie eben` : 'Neuer Rekord')
          : `Rekord: ${fmt(g.best)} kW`;
  $('purse').textContent = fmt(g.strom) + ' kW';
  $('go').textContent = midRun ? 'Zurück' : 'Nächster Run';
  const tree = $('tree');
  tree.querySelectorAll('button').forEach((b) => b.remove());
  let any = false;
  for (const [id, n] of Object.entries(NODES)) {
    if (!isVisible(g, id)) continue;
    const own = !!g.own[id];
    const open = isOpen(g, id);
    const can = canBuy(g, id);
    any ||= can;
    const b = el('button', `nd ${own ? 'own' : can ? 'can' : open ? '' : 'lock'} ${n.unlocks ? 'new' : ''} ${n.combo ? 'combo' : ''} ${id === hit ? 'hit' : ''}`);
    b.id = 'n-' + id;
    b.style.gridArea = `${PLACE[id]![1]}/${PLACE[id]![0]}`;
    if (!can) b.setAttribute('aria-disabled', 'true');
    b.append(
      el('b', '', n.name), nbsp(n.text),
      el('em', '', own ? 'Gekauft' : !open ? `Erst „${NODES[n.need!]!.name}“` : can ? `${fmt(n.cost)} kW` : `${fmt(n.cost)} kW, es fehlen ${fmt(n.cost - g.strom)}`),
    );
    b.onclick = () => onBuy(id);
    tree.append(b);
  }
  $('go').classList.toggle('call', !any);
  traces(g);
}

/** Leiterbahnen zwischen den Knoten. */
export function traces(g: GameState): void {
  const svg = document.getElementById('traces')!;
  const parts: string[] = [];
  for (const [id, n] of Object.entries(NODES)) {
    const a = n.need && $('n-' + n.need);
    const b = $('n-' + id);
    if (!a || !b) continue;
    const x1 = a.offsetLeft + 30;
    const y1 = a.offsetTop + a.offsetHeight;
    const y2 = b.offsetTop;
    const x2 = b.offsetLeft + 30;
    const mid = y2 - 9;
    // Ein Knoten rechts vom Elternteil bekommt seine eigene Startstelle.
    const sx = x2 > x1 ? x1 + 24 : x1;
    parts.push(`<path class="${g.own[id] ? 'own' : g.own[n.need!] ? 'on' : ''}" d="M${sx} ${y1}V${mid}H${x2}V${y2}"/>`);
  }
  svg.innerHTML = parts.join('');
}

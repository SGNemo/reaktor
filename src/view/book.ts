import { COMBOS, KINDS, QUARTER_IDS, QUARTERS } from '../content';
import { percent } from '../content/format';
import { COMBO_LOOKS, KIND_LOOKS, QUARTER_LOOKS } from '../content/looks';
import { isQuarterOpen, stats, type GameState } from '../core/game';
import { $, el } from './dom';
import { iconImg } from './tree';

/** Das Merkheft: Regeln der offenen Viertel und schon entdeckte Kombis. Von unentdeckten verrät es nichts, auch keine Anzahl. */
export function renderBook(g: GameState): void {
  const st = stats(g);
  const note = (name: string, text: string, color: string, icons: HTMLElement[] = [], here = '') => {
    const n = el('div', 'note-card' + (here ? ' here' : ''));
    n.style.setProperty('--c', color);
    const head = el('b', '', name);
    if (here) head.append(el('i', '', here));
    if (icons.length) { const row = el('span', 'icons'); row.append(...icons); n.append(row); }
    n.append(head, el('p', '', text));
    return n;
  };
  const part = (title: string, cards: HTMLElement[], empty = '') => {
    const p = el('div');
    const list = el('div', 'notes');
    list.append(...cards);
    p.append(el('h3', '', title), cards.length ? list : el('p', '', empty));
    return p;
  };
  const rules = QUARTER_IDS.filter((id) => QUARTERS[id].rule && isQuarterOpen(g, id))
    .sort((a, b) => Number(b === g.quarter) - Number(a === g.quarter))
    .map((id) => note(QUARTERS[id].name, QUARTERS[id].rule!, QUARTER_LOOKS[id].style.accent, [], id === g.quarter ? 'hier bist du' : ''));
  const basics = [
    note('Kette', 'Jedes Teilchen zählt so oft, wie die Kette gerade lang ist. Was spät platzt, bringt am meisten.', '#5fe3ff'),
    note('Gold', 'Ab und zu wird ein Teilchen beim Platzen zu Gold und bringt viel mehr Strom.', '#ffd23f'),
    note('Jackpot', `Mindestens ${st.jackpotAt} Gold in einer Kette und etwas Glück. Höchstens einmal pro Run.`, '#ffd23f'),
    note('Leeres Feld', `Platzt alles, bringt die Kette ${percent(st.clearBonus)} mehr.`, '#7dff9a'),
  ];
  const combos = g.found.map((id) => {
    const { name, text, parts, combos: both } = COMBOS[id];
    const icons = (parts ?? both?.flatMap((c) => COMBOS[c].parts ?? []) ?? []).map((k) => {
      const img = iconImg('kind-' + k, KIND_LOOKS[k].rows, KIND_LOOKS[k].colors);
      img.alt = KINDS[k].name;
      return img;
    });
    return note(name, text, COMBO_LOOKS[id].color, icons);
  });
  const cols = el('div', 'cols');
  const left = el('div', 'stack');
  if (rules.length) left.append(part('Viertel', rules));
  left.append(part('Gut zu wissen', basics));
  cols.append(left, part('Entdeckte Kombis', combos, 'Noch keine. Steht beim Zielen „+ ???“ dabei, liegt eine in der Luft.'));
  $('book').replaceChildren(cols);
}

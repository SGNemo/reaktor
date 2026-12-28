import { COMBOS, KINDS, QUARTER_IDS, QUARTERS, type ComboId } from '../content';
import { percent } from '../content/format';
import { COMBO_LOOKS, QUARTER_LOOKS } from '../content/looks';
import { isQuarterOpen, stats, type GameState } from '../core/game';
import { $, el } from './dom';
import { sketchUrl } from './sketch';
import { t } from '../lang';

/** Farbe des Buntstifts. Was fast weiß ist, sähe man auf dem Papier nicht. */
const crayon = (id: ComboId): string => {
  const { color, spot } = COMBO_LOOKS[id];
  const n = parseInt(color.slice(1), 16);
  return Math.min(n >> 16, (n >> 8) & 255, n & 255) > 170 ? spot.glow : color;
};

/** Das Merkheft: Regeln der offenen Viertel und schon entdeckte Kombis. Von unentdeckten verrät es nichts, auch keine Anzahl. */
export function renderBook(g: GameState): void {
  const st = stats(g);
  const note = (name: string, text: string, color: string, here = '', sketch?: HTMLElement) => {
    const n = el('div', 'entry' + (sketch ? ' drawn' : ''));
    n.style.setProperty('--c', color);
    const words = el('div');
    words.append(el('b', '', name));
    if (here) words.append(el('i', '', here));
    words.append(el('p', '', text));
    n.append(...(sketch ? [sketch] : []), words);
    return n;
  };
  const part = (title: string, entries: HTMLElement[]) => {
    const p = el('div');
    const list = el('div', 'entries');
    list.append(...entries);
    p.append(el('h3', '', title), list);
    return p;
  };
  const rules = QUARTER_IDS.filter((id) => QUARTERS[id].rule && isQuarterOpen(g, id))
    .sort((a, b) => Number(b === g.quarter) - Number(a === g.quarter))
    .map((id) => note(QUARTERS[id].name, QUARTERS[id].rule!, QUARTER_LOOKS[id].style.accent, id === g.quarter ? t.youAreHere : ''));
  const b = t.basics;
  const basics = [
    note(b.chain, b.chainInfo, '#5fe3ff'),
    note(b.gold, b.goldInfo, '#ffd23f'),
    note(b.jackpot, b.jackpotInfo(st.jackpotAt), '#ffd23f'),
    note(b.clear, b.clearInfo(percent(st.clearBonus)), '#7dff9a'),
  ];
  const combos = g.found.map((id) => {
    const { name, text, parts, combos: both } = COMBOS[id];
    const kinds = parts ?? both?.flatMap((c) => COMBOS[c].parts ?? []) ?? [];
    const pic = el('div', 'sketch');
    const img = el('img');
    img.alt = kinds.map((k) => KINDS[k].name).join(' + ');
    img.draggable = false;
    img.src = sketchUrl(id, kinds, crayon(id));
    pic.append(img);
    return note(name, text, crayon(id), '', pic);
  });
  // Ein leerer Platz fürs nächste Bild, solange noch etwas fehlt. Wie viele es sind, bleibt offen.
  if (g.found.length < Object.keys(COMBOS).length) {
    const next = el('div', 'entry drawn');
    next.append(el('div', 'sketch blank'), el('p', '', combos.length ? t.nextCombo : t.noCombos));
    combos.push(next);
  }
  const cols = el('div', 'cols');
  const left = el('div', 'leaf');
  const right = el('div', 'leaf');
  if (rules.length) left.append(part(t.page.quarters, rules));
  left.append(part(t.goodToKnow, basics));
  right.append(part(t.foundCombos, combos));
  cols.append(left, right);
  $('book').replaceChildren(cols);
}

import { COMBOS, KINDS, QUARTER_IDS, QUARTERS } from '../content';
import { percent } from '../content/format';
import { isQuarterOpen, stats, type GameState } from '../core/game';
import { $, el } from './dom';
import { recipeUrl } from './sketch';
import { t } from '../lang';

/** Das Merkheft: Regeln der offenen Viertel und schon entdeckte Kombis. Von unentdeckten verrät es nichts, auch keine Anzahl. */
export function renderBook(g: GameState): void {
  const st = stats(g);
  const note = (name: string, text: string, here = '', sketch?: HTMLElement) => {
    const n = el('div', 'entry' + (sketch ? ' drawn' : ''));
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
    .map((id) => note(QUARTERS[id].name, QUARTERS[id].rule!, id === g.quarter ? t.youAreHere : ''));
  const b = t.basics;
  const basics = [
    note(b.chain, b.chainInfo),
    note(b.gold, b.goldInfo),
    note(b.jackpot, b.jackpotInfo(st.jackpotAt)),
    note(b.clear, b.clearInfo(percent(st.clearBonus))),
  ];
  const combos = g.found.map((id) => {
    const { name, text, parts, combos: both } = COMBOS[id];
    const kinds = parts ?? both?.flatMap((c) => COMBOS[c].parts ?? []) ?? [];
    const pic = el('div', 'sketch');
    const img = el('img');
    img.alt = kinds.map((k) => KINDS[k].name).join(' + ');
    img.draggable = false;
    img.src = recipeUrl(id, kinds);
    pic.append(img);
    return note(name, text, '', pic);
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

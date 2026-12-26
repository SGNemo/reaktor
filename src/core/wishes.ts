import { RULES } from '../data/balance';
import { KINDS, QUARTERS, type Kind, type QuarterId, type WishDef } from '../content';
import { activeKinds, earn, quarterTotal, stats, type GameState } from './game';
import type { Chain } from './chain';

export interface OpenWish { wish: WishDef; index: number; have: number }

/** Wie viele Wünsche in diesem Viertel schon erfüllt sind. */
export const wishesDone = (g: GameState, id: QuarterId = g.quarter): number => g.wishes[id]?.done ?? 0;

/** Kann diese Art gerade ins Feld kommen? */
function comes(g: GameState, k: Kind): boolean {
  const { chance } = KINDS[k];
  return chance ? stats(g)[chance] > 0 : activeKinds(g).includes(k);
}

/** Der offene Wunsch im aktuellen Viertel. Es ist immer höchstens einer. */
export function openWish(g: GameState): OpenWish | null {
  const index = wishesDone(g);
  const wish = QUARTERS[g.quarter].wishes[index];
  if (!wish || g.run < RULES.wishRun || quarterTotal(g, g.quarter) < QUARTERS[g.quarter].goals[wish.house - 1]!) return null;
  // Was man für den Wunsch braucht, muss es im Feld schon geben. Sonst wartet er.
  if (wish.kind && !comes(g, wish.kind)) return null;
  const w = g.wishes[g.quarter];
  const have = !w || (wish.per === 'run' && w.run !== g.run) ? 0 : w.have;
  return { wish, index, have };
}

/** Verbucht eine fertige Kette: Strom, Häuser und Wunsch. Gibt den Wunsch zurück, den sie erfüllt hat. */
export function bank(g: GameState, chain: Chain): WishDef | null {
  const open = openWish(g);
  earn(g, chain.strom);
  if (!open) return null;
  const { wish, index, have } = open;
  const n = Math.max(0, wish.count(chain));
  const now = Math.min(wish.goal, wish.per === 'chain' ? Math.max(have, n) : have + n);
  if (now < wish.goal) {
    g.wishes[g.quarter] = { done: index, have: now, run: g.run };
    return null;
  }
  g.wishes[g.quarter] = { done: index + 1, have: 0, run: g.run };
  // Nur in die Kasse. Häuser macht allein der erspielte Strom hell.
  g.strom += wish.reward;
  return wish;
}

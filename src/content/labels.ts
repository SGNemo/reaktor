import type { Effects, Stat } from '../data/balance';
import * as altstadt from './altstadt';
import * as bahnhof from './bahnhof';
import { num, t } from '../lang';
import { count, hours, percent } from './format';
import * as fabrik from './fabrik';
import { QUARTERS, type QuarterId } from './index';
import * as hafen from './hafen';
import * as rummel from './rummel';
import * as reaktor from './reaktor';
import * as hochhaus from './hochhaus';
import * as schalter from './schalter';

/** Name eines Wertes und wie er im Baum steht. Werte ohne Eintrag zeigt der Baum nicht an. */
export type Label = readonly [name: string, show: (v: number) => string];
export type Labels = Partial<Record<Stat, Label>>;

const core: Labels = {
  sparks: ['Funken pro Run', count],
  hand: ['Teilchen im Feld', (v) => num(Math.round(v))],
  spark: ['Größe des Funkens', percent],
  blast: ['Größe der Explosionen', percent],
  volt: ['Strom pro Teilchen', percent],
  gold: ['Chance auf Gold', percent],
  goldExtra: ['Gold bringt zusätzlich', (v) => t.times(num(v, 1))],
  jackpotAt: ['Gold in einer Kette bis zum Jackpot', count],
  clearBonus: ['Extra für ein leeres Feld', percent],
  comboMax: ['Zündungen je Kombi', count],
  comboBonus: ['Bonus je Kombi', percent],
  firstSpark: ['Erster Funke jedes Runs', percent],
  idle: ['Nachtstrom', percent],
  idleHours: ['Sammelt höchstens', hours],
  mix: ['Spezialteilchen im Feld', count],
};
export const LABELS: Labels = { ...core, ...altstadt.labels, ...hafen.labels, ...bahnhof.labels, ...schalter.labels, ...fabrik.labels, ...rummel.labels, ...hochhaus.labels, ...reaktor.labels };

/** Wirkung in Worten, zum Beispiel „Strom pro Teilchen +10 %“. */
export function describe(e: Effects): string {
  const parts: string[] = [];
  const each = (o: Partial<Record<Stat, unknown>> | undefined, show: (l: Label, v: number) => string) => {
    for (const [k, v] of Object.entries(o ?? {})) { const l = LABELS[k as Stat]; if (l) parts.push(`${l[0]} ${show(l, Array.isArray(v) ? v[0] : v as number)}`); }
  };
  each(e.set, (l, v) => l[1](v));
  each(e.add, (l, v) => '+' + l[1](v).replace(/^\+/, ''));
  each(e.mul, (_, v) => '+' + percent(v - 1));
  return parts.join(', ');
}
/** Was Haus Nummer house (ab 1) schenkt, oder null. */
export function giftOf(id: QuarterId, house: number): string | null {
  const { gifts, giftTexts } = QUARTERS[id];
  const e = gifts?.[house];
  return e ? giftTexts[house] ?? describe(e) : null;
}

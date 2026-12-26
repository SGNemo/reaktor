import type { Stat } from '../data/balance';
import * as altstadt from './altstadt';
import { count, de, hours, percent } from './format';
import * as fabrik from './fabrik';
import * as hafen from './hafen';
import * as schalter from './schalter';

/** Name eines Wertes und wie er im Baum steht. Werte ohne Eintrag zeigt der Baum nicht an. */
export type Label = readonly [name: string, show: (v: number) => string];
export type Labels = Partial<Record<Stat, Label>>;

const core: Labels = {
  sparks: ['Funken pro Run', count],
  hand: ['Teilchen im Feld', (v) => de(Math.round(v))],
  spark: ['Größe des Funkens', percent],
  blast: ['Größe der Explosionen', percent],
  volt: ['Strom pro Teilchen', percent],
  gold: ['Chance auf Gold', percent],
  goldExtra: ['Gold bringt zusätzlich', (v) => de(v, 1) + '-fach'],
  jackpotAt: ['Gold bis zum Jackpot', count],
  clearBonus: ['Extra für ein leeres Feld', percent],
  comboMax: ['Zündungen je Kombi', count],
  comboBonus: ['Bonus je Kombi', percent],
  idle: ['Idle-Strom', percent],
  idleHours: ['Sammelt höchstens', hours],
  mix: ['Sonderarten im Feld', count],
};
export const LABELS: Labels = { ...core, ...altstadt.labels, ...hafen.labels, ...schalter.labels, ...fabrik.labels };

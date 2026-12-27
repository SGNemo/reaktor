import { COMBO_NUMBERS, KIND_NUMBERS, QUARTER_NUMBERS, RULES, SKILL_NUMBERS, type QuarterNumbers } from '../data/balance';
import * as altstadt from './altstadt';
import * as bahnhof from './bahnhof';
import * as hafen from './hafen';
import * as hochhaus from './hochhaus';
import * as fabrik from './fabrik';
import * as rummel from './rummel';
import * as reaktor from './reaktor';
import * as schalter from './schalter';
import type { Branch, BranchId, ChainRule, ComboDef, ComboId, ComboInfo, Kind, KindDef, KindInfo, QuarterDef, QuarterId, QuarterInfo, SkillDef, SkillId, SkillInfo } from './types';

export type * from './types';

/**
 * Setzt Zahlen (balance.ts) und Inhalt (ein Ordner pro Viertel) zusammen. Fehlt zu einer Zahl der Inhalt
 * oder umgekehrt, meldet es `npm run check`. Neues Viertel: Ordner anlegen und hier eintragen.
 */
const kinds: Record<Kind, KindInfo> = { ...altstadt.kinds, ...hafen.kinds, ...bahnhof.kinds, ...fabrik.kinds, ...rummel.kinds, ...hochhaus.kinds, ...reaktor.kinds };
const combos: Record<ComboId, ComboInfo> = { ...altstadt.combos, ...hafen.combos, ...bahnhof.combos, ...fabrik.combos, ...rummel.combos, ...hochhaus.combos, ...reaktor.combos };
const quarters: Record<QuarterId, QuarterInfo> = { altstadt: altstadt.quarter, hafen: hafen.quarter, bahnhof: bahnhof.quarter, fabrik: fabrik.quarter, rummel: rummel.quarter, hochhaus: hochhaus.quarter, reaktor: reaktor.quarter };
const skills: Record<keyof typeof SKILL_NUMBERS, SkillInfo> = { ...altstadt.skills, ...hafen.skills, ...bahnhof.skills, ...schalter.skills, ...fabrik.skills, ...rummel.skills, ...hochhaus.skills, ...reaktor.skills };

function join<K extends string, N extends object, I extends object>(numbers: Record<K, N>, info: Record<K, I>): Record<K, N & I> {
  return Object.fromEntries((Object.keys(numbers) as K[]).map((k) => [k, { ...numbers[k], ...info[k] }])) as Record<K, N & I>;
}

export const KINDS: Record<Kind, KindDef> = join(KIND_NUMBERS, kinds);
export const COMBOS: Record<ComboId, ComboDef> = join(COMBO_NUMBERS, combos);
export const SKILLS: Record<SkillId, SkillDef> = join(SKILL_NUMBERS, skills);
export const QUARTERS = Object.fromEntries(
  (Object.keys(quarters) as QuarterId[]).map((id) => {
    const { houses: goals, wishes: numbers = [], ...rest } = QUARTER_NUMBERS[id] as QuarterNumbers;
    const { gifts: giftTexts = {}, wishes: infos = [], ...info } = quarters[id];
    const wishes = infos.map((w, i) => {
      const house = RULES.wishHouses[i]!;
      const reward = Number(((goals[house]! - goals[house - 1]!) * RULES.wishShare).toPrecision(2));
      return { ...w, ...numbers[i]!, house, reward };
    });
    return [id, { ...rest, ...info, goals, giftTexts, wishes }];
  }),
) as unknown as Record<QuarterId, QuarterDef>;

export const KIND_IDS = Object.keys(KINDS) as Kind[];
export const COMBO_IDS = Object.keys(COMBOS) as ComboId[];
/** In der Reihenfolge, in der sie sich öffnen. */
/** Name und passendes Verb: „Hafen leuchtet“, „Hochhäuser leuchten“. */
export const quarterSays = (id: QuarterId, one: string, many: string): string => `${QUARTERS[id].name} ${QUARTERS[id].many ? many : one}`;
export const QUARTER_IDS = Object.keys(QUARTERS) as QuarterId[];

/** Regeln, die in jeder Kette mitlaufen, in fester Reihenfolge. Jedes Viertel kann eigene mitbringen: export const rules. */
export const RULE_LIST: readonly ChainRule[] = [...hafen.rules, ...schalter.rules, ...fabrik.rules, ...rummel.rules, ...hochhaus.rules, ...reaktor.rules];

/** Äste des Baums, im Uhrzeigersinn. Der erste zeigt nach oben. */
export const BRANCHES: Record<BranchId, Branch> = {
  zuendung: { name: 'Zündung', color: '#ffb255' },
  welle: { name: 'Wucht', color: '#ff7a4d' },
  feld: { name: 'Feld', color: '#59e08a' },
  arten: { name: 'Teilchen', color: '#ff6ac8' },
  kombis: { name: 'Kombis', color: '#b98cff' },
  strom: { name: 'Strom', color: '#ffd23c' },
  netz: { name: 'Netz', color: '#5fe3ff' },
};

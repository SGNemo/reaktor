import type { Stat } from '../data/balance';
import { isLang, setTexts, type Lang } from '../lang';
import * as altstadt from './altstadt';
import * as bahnhof from './bahnhof';
import { en } from './en';
import * as fabrik from './fabrik';
import * as hafen from './hafen';
import * as hochhaus from './hochhaus';
import { BRANCHES, COMBOS, KINDS, QUARTERS, SKILLS, type BranchId, type QuarterId } from './index';
import { LABELS, type Label } from './labels';
import * as reaktor from './reaktor';
import * as rummel from './rummel';
import * as schalter from './schalter';

/** Alle Texte eines Ordners in einer anderen Sprache. Die Schlüssel sind dieselben wie in index.ts, dort steht das Deutsche. */
export interface Words {
  /** many = Der Name ist in dieser Sprache Mehrzahl. */
  quarter?: { name: string; many?: boolean; rule?: string; houses: readonly string[]; gifts?: Record<number, string>; wishes: readonly string[]; says: readonly string[] };
  kinds?: Record<string, { name: string; hint: string }>;
  combos?: Record<string, { name: string; text: string }>;
  skills?: Record<string, { name: string; text: string }>;
  labels?: Partial<Record<Stat, string>>;
  branches?: Record<BranchId, string>;
}
const folders: Partial<Record<QuarterId | 'schalter', { en: Words }>> = { altstadt, hafen, bahnhof, fabrik, rummel, hochhaus, reaktor, schalter };
/** Neue Sprache: hier eine Zeile. Was ein Ordner mitbringt, reicht sein index.ts weiter. */
const ALL: Record<Exclude<Lang, 'de'>, () => (readonly [string, Words])[]> = {
  en: () => [['', en], ...Object.entries(folders).map(([id, f]) => [id, f.en] as const)],
};

/** So sah es auf Deutsch aus, damit jede Sprache von dort startet. */
const pack = (): (readonly [string, Words])[] => [
  ['', {
    kinds: only(KINDS, ({ name, hint }) => ({ name, hint })),
    combos: only(COMBOS, ({ name, text }) => ({ name, text })),
    skills: only(SKILLS, ({ name, text }) => ({ name, text })),
    labels: only(LABELS as Record<string, Label>, ([name]) => name) as Partial<Record<Stat, string>>,
    branches: only(BRANCHES, ({ name }) => name),
  }],
  ...Object.entries(QUARTERS).map(([id, { name, many, rule, houses, giftTexts, wishes }]) =>
    [id, { quarter: { name, houses, gifts: giftTexts, wishes: wishes.map((w) => w.text), says: wishes.map((w) => w.says), ...(many ? { many } : {}), ...(rule ? { rule } : {}) } }] as const),
];
function only<K extends string, T, R>(o: Record<K, T>, f: (v: T) => R): Record<K, R> {
  return Object.fromEntries((Object.entries(o) as [K, T][]).map(([k, v]) => [k, f(v)])) as Record<K, R>;
}
const german = pack();

function lay(id: string, w: Words): void {
  const over = <T extends object>(all: Record<string, T>, by: Record<string, Partial<T>> = {}) => {
    for (const [k, v] of Object.entries(by)) if (all[k]) Object.assign(all[k], v);
  };
  if (w.quarter) {
    const { gifts = {}, wishes, says, many, rule, ...rest } = w.quarter;
    const q = QUARTERS[id as QuarterId];
    Object.assign(q, rest, { giftTexts: gifts, many, rule });
    q.wishes.forEach((wish, i) => { wish.text = wishes[i] ?? wish.text; wish.says = says[i] ?? wish.says; });
  }
  over(KINDS, w.kinds);
  over(COMBOS, w.combos);
  over(SKILLS, w.skills);
  for (const [k, name] of Object.entries(w.labels ?? {}) as [Stat, string][]) { const l = LABELS[k]; if (l) LABELS[k] = [name, l[1]]; }
  over(BRANCHES, only(w.branches ?? ({} as Record<BranchId, string>), (name) => ({ name })));
}
/** Stellt das ganze Spiel auf eine Sprache um. Vor dem Aufbau der Oberfläche rufen, sie liest die Texte dann von selbst. */
export function speak(lang: Lang): void {
  if (!isLang(lang)) return;
  setTexts(lang);
  for (const [id, w] of german) lay(id, w);
  if (lang !== 'de') for (const [id, w] of ALL[lang]()) lay(id, w);
}
/** Nur für den Test: die Texte, wie sie gerade gelten. */
export const spoken = pack;

/** Beginnt der Text mit dem Namen einer Art oder Kombi? Die bleiben im Englischen auch mitten im Satz groß. */
export const isNamed = (text: string): boolean => [...Object.entries(KINDS), ...Object.entries(COMBOS)].some(([id, { name }]) => id !== 'n' && (text.startsWith(name) || (name.endsWith('y') && text.startsWith(name.slice(0, -1) + 'ies'))));

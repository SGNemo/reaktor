import { de } from './de';
import { en } from './en';

/**
 * Texte der Oberfläche. Neue Sprache: Datei wie en.ts anlegen und hier eintragen, dazu in jedem Viertel eine wie
 * src/content/hafen/en.ts und eine Zeile in src/content/words.ts. Fehlt etwas, melden es `npm run check` und tests/lang.test.ts.
 */
export type Texts = typeof de;
const ALL = { de, en } satisfies Record<string, Texts>;
export type Lang = keyof typeof ALL;
/** Für den Umschalter im Menü, jede in ihrer eigenen Sprache. */
export const LANGS: readonly { id: Lang; name: string }[] = [{ id: 'de', name: 'Deutsch' }, { id: 'en', name: 'English' }];

/** Die Texte der eingestellten Sprache. Immer erst beim Anzeigen lesen, nie in einer Konstante merken. */
export let t: Texts = de;
export let lang: Lang = 'de';
export function setTexts(id: Lang): void {
  lang = id;
  t = ALL[id];
}
export const isLang = (id: unknown): id is Lang => typeof id === 'string' && Object.hasOwn(ALL, id);
/** Die erste Sprache aus der Wunschliste des Browsers, die es gibt. Sonst Englisch. */
export function guess(wanted: readonly string[]): Lang {
  for (const w of wanted) { const id = w.slice(0, 2).toLowerCase(); if (isLang(id)) return id; }
  return 'en';
}
/** Zahl in der Schreibweise der Sprache. */
export const num = (v: number, digits = 0, least = 0): string => v.toLocaleString(t.locale, { minimumFractionDigits: least, maximumFractionDigits: digits });
/** Ein einzelner Text, der bei seinem Viertel stehen soll statt hier: say({ de: 'Akku voll', en: 'Battery full' }). */
export const say = <T>(texts: Record<Lang, T>): T => texts[lang];

import { MILES } from '../data/balance';
import { COMBO_IDS, QUARTER_IDS, QUARTERS, SKILLS } from '../content';
import { say, type Lang } from '../lang';
import { cityProgress, isQuarterDone, maxLevel, quarterTotal, type GameState } from './game';

/**
 * Meilensteine für Erfolge auf Steam. Das Spiel selbst zeigt sie nicht.
 * Die Kennungen stehen später bei Steam und bei den Spielern: nie ändern, nie neu vergeben, nur ergänzen.
 * Namen und Texte sind öffentlich, darum nennt keiner eine Kombi. Alles ergibt sich aus dem Spielstand, so zählen auch alte Stände.
 */
export interface Milestone {
  /** A bis Z, Ziffern und Unterstrich. */
  id: string;
  /** In der eingestellten Sprache. */
  text(): { name: string; text: string };
  /** Der Text bleibt verborgen, bis man ihn hat: Er verrät, was noch kommt. */
  hidden: boolean;
  done(g: GameState): boolean;
}

const mile = (id: string, done: (g: GameState) => boolean, texts: Record<Lang, [name: string, text: string]>, hidden = false): Milestone =>
  ({ id, done, hidden, text: () => { const [name, text] = say(texts); return { name, text }; } });
const skills = (g: GameState): number => Object.values(g.own).reduce((a, n) => a + n, 0);
const wishes = (g: GameState): number => Object.values(g.wishes).reduce((a, w) => a + w.done, 0);
const { runs, stages, combos, power } = MILES;

export const MILESTONES: readonly Milestone[] = [
  mile('ERSTES_HAUS', (g) => QUARTER_IDS.some((id) => cityProgress(quarterTotal(g, id), id) >= 1), {
    de: ['Licht im Fenster', 'Bring das erste Haus zum Leuchten.'],
    en: ['Lights On', 'Light up your first building.'],
  }),
  ...QUARTER_IDS.map((id, i): Milestone => ({
    id: 'VIERTEL_' + id.toUpperCase(), hidden: i > 1, done: (g) => isQuarterDone(g, id),
    text: () => { const { name } = QUARTERS[id]; return { name, text: say({ de: `Bring jedes Haus zum Leuchten. Viertel: ${name}.`, en: `Light up every building. District: ${name}.` }) }; },
  })),
  mile('GANZE_STADT', (g) => QUARTER_IDS.every((id) => isQuarterDone(g, id)) && !!g.seen.ende, {
    de: ['Alles an', 'Bring die ganze Stadt zum Leuchten.'],
    en: ['City That Never Sleeps', 'Light up the entire city.'],
  }),
  mile('ERSTER_SKILL', (g) => skills(g) >= 1, {
    de: ['Erste Leitung', 'Kauf deinen ersten Skill.'],
    en: ['First Connection', 'Buy your first skill.'],
  }),
  mile('SKILL_VOLL', (g) => Object.entries(g.own).some(([id, n]) => maxLevel(id) > 1 && n >= maxLevel(id)), {
    de: ['Ausgereizt', 'Bau einen Skill bis zur letzten Stufe aus.'],
    en: ['Maxed Out', 'Take a skill all the way to its top level.'],
  }),
  mile('STUFEN_100', (g) => skills(g) >= stages[0], {
    de: ['Gut verdrahtet', `Kauf insgesamt ${stages[0]} Stufen im Baum.`],
    en: ['Well Wired', `Buy ${stages[0]} skill levels in total.`],
  }),
  mile('STUFEN_250', (g) => skills(g) >= stages[1], {
    de: ['Kabelsalat', `Kauf insgesamt ${stages[1]} Stufen im Baum.`],
    en: ['Cable Spaghetti', `Buy ${stages[1]} skill levels in total.`],
  }),
  mile('SCHALTER', (g) => g.plugged.length > 0 || Object.keys(g.own).some((id) => SKILLS[id]?.switch), {
    de: ['Umgelegt', 'Hol dir deinen ersten Schalter für den Schaltkasten.'],
    en: ['Flip the Switch', 'Get your first switch for the Switchboard.'],
  }),
  mile('KOMBI_1', (g) => g.found.length >= 1, {
    de: ['Was war das denn?', 'Entdecke deine erste Kombi.'],
    en: ['What Was That?', 'Discover your first combo.'],
  }),
  mile('KOMBI_5', (g) => g.found.length >= combos[0], {
    de: ['Versuchsreihe', `Entdecke ${combos[0]} Kombis.`],
    en: ['Mad Scientist', `Discover ${combos[0]} combos.`],
  }),
  mile('KOMBI_10', (g) => g.found.length >= combos[1], {
    de: ['Alles ausprobiert', `Entdecke ${combos[1]} Kombis.`],
    en: ['Mix and Match', `Discover ${combos[1]} combos.`],
  }),
  mile('KOMBI_ALLE', (g) => COMBO_IDS.every((id) => g.found.includes(id)), {
    de: ['Merkheft voll', 'Entdecke jede Kombi.'],
    en: ['Full Notebook', 'Discover every combo.'],
  }),
  mile('WUNSCH_1', (g) => wishes(g) >= 1, {
    de: ['Gern geschehen', 'Erfüll den ersten Wunsch.'],
    en: ['At Your Service', 'Complete your first request.'],
  }),
  mile('WUNSCH_ALLE', (g) => QUARTER_IDS.every((id) => (g.wishes[id]?.done ?? 0) >= QUARTERS[id].wishes.length), {
    de: ['Wunschlos glücklich', 'Erfüll jeden Wunsch in jedem Viertel.'],
    en: ['Anything Else?', 'Complete every request in every district.'],
  }),
  mile('RUNS_100', (g) => g.run > runs[0], {
    de: ['Nur noch ein Run', `Schließ ${runs[0]} Runs ab.`],
    en: ['Just One More Run', `Finish ${runs[0]} runs.`],
  }),
  mile('RUNS_500', (g) => g.run > runs[1], {
    de: ['Nachtschicht', `Schließ ${runs[1]} Runs ab.`],
    en: ['Night Shift', `Finish ${runs[1]} runs.`],
  }),
  mile('STROM_MILLION', (g) => g.total >= power[0], {
    de: ['Megawatt', 'Erspiel insgesamt eine Million kW Strom.'],
    en: ['Megawatts', 'Make one million kW of power in total.'],
  }),
  mile('STROM_MILLIARDE', (g) => g.total >= power[1], {
    de: ['Kraftwerk', 'Erspiel insgesamt eine Milliarde kW Strom.'],
    en: ['Power Plant', 'Make one billion kW of power in total.'],
  }),
  mile('STROM_BILLION', (g) => g.total >= power[2], {
    de: ['Mehr, als hier reinpasst', 'Erspiel insgesamt eine Billion kW Strom.'],
    en: ['Off the Charts', 'Make one trillion kW of power in total.'],
  }),
];

/** Kennungen von allem, was dieser Stand erreicht hat. Was einmal darin ist, bleibt es, solange man weiterspielt. */
export const reached = (g: GameState): string[] => MILESTONES.filter((m) => m.done(g)).map((m) => m.id);

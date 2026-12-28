import { afterEach, expect, it } from 'vitest';
import { COMBO_IDS, COMBOS, QUARTER_IDS, QUARTERS, SKILLS } from '../src/content';
import { speak } from '../src/content/words';
import { goalOf, maxLevel, newGame, type GameState } from '../src/core/game';
import { MILESTONES, reached } from '../src/core/milestones';
import { LANGS } from '../src/lang';

afterEach(() => speak('de'));
/** Alles geschafft. */
const all = (): GameState => ({
  ...newGame(), run: 607, total: 8.8e14, own: Object.fromEntries(Object.keys(SKILLS).map((id) => [id, maxLevel(id)])), found: [...COMBO_IDS], seen: { ende: 1 }, plugged: ['domino'],
  quarters: Object.fromEntries(QUARTER_IDS.map((id) => [id, { total: goalOf(id), wonAt: 9 }])),
  wishes: Object.fromEntries(QUARTER_IDS.map((id) => [id, { done: QUARTERS[id].wishes.length, have: 0, run: 0 }])),
});

it('Kennungen bleiben für immer, wie sie sind', () => {
  // Hier nur ergänzen. Eine geänderte Kennung nimmt Spielern bei Steam ihren Erfolg weg.
  expect(MILESTONES.map((m) => m.id)).toEqual([
    'ERSTES_HAUS', 'VIERTEL_ALTSTADT', 'VIERTEL_HAFEN', 'VIERTEL_BAHNHOF', 'VIERTEL_FABRIK', 'VIERTEL_RUMMEL', 'VIERTEL_HOCHHAUS', 'VIERTEL_REAKTOR',
    'GANZE_STADT', 'ERSTER_SKILL', 'SKILL_VOLL', 'STUFEN_100', 'STUFEN_250', 'SCHALTER', 'KOMBI_1', 'KOMBI_5', 'KOMBI_10', 'KOMBI_ALLE',
    'WUNSCH_1', 'WUNSCH_ALLE', 'RUNS_100', 'RUNS_500', 'STROM_MILLION', 'STROM_MILLIARDE', 'STROM_BILLION',
  ]);
  for (const { id } of MILESTONES) expect(id).toMatch(/^[A-Z][A-Z0-9_]{0,59}$/);
});
it('am Anfang ist nichts erreicht, am Ende alles', () => {
  expect(reached(newGame())).toEqual([]);
  expect(reached(all())).toEqual(MILESTONES.map((m) => m.id));
});
it.each(LANGS.map((l) => l.id))('%s: Jeder hat Namen und Text, keiner doppelt, keiner nennt eine Kombi', (id) => {
  speak(id);
  const texts = MILESTONES.map((m) => m.text());
  expect(new Set(texts.map((x) => x.name)).size).toBe(texts.length);
  expect(texts.filter((x) => !x.name || !x.text || /undefined/.test(x.text))).toEqual([]);
  const text = texts.map((x) => `${x.name} ${x.text}`).join('\n');
  expect(Object.values(COMBOS).filter((c) => new RegExp(`\\b${c.name}\\b`).test(text)).map((c) => c.name)).toEqual([]);
});

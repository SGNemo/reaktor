import { describe, expect, it } from 'vitest';
import { giftOf } from '../src/content/labels';
import { QUARTER_IDS, QUARTERS, SKILLS } from '../src/content';
import { Chain, predict } from '../src/core/chain';
import { makeField, sparkRadius, type Kind } from '../src/core/field';
import { earn, goalOf, isQuarterDone, isQuarterOpen, newGame, newHouses, stats, type GameState } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { deserialize, serialize } from '../src/core/save';
import { bank, openWish, wishesDone } from '../src/core/wishes';
import { QUARTER_NUMBERS, RULES } from '../src/data/balance';

/** Genug Häuser für jeden Wunsch. */
const LIT = QUARTERS.altstadt.goals[10]!;

/** Fertige Kette mit bestimmten Teilchen, nur das, was Wünsche ansehen. */
const chain = (kinds: Kind[], more: object = {}) => ({
  strom: 10, length: kinds.length, golds: 0, jackpots: 0, cleared: false, memo: (_: string, init: () => unknown) => init(), popped: kinds.map((kind) => ({ p: { kind }, from: { source: 'n' } })), ...more,
}) as unknown as Chain;
const many = (n: number, kind: Kind = 'n') => Array<Kind>(n).fill(kind);
const game = (more: Partial<GameState> = {}): GameState => ({ ...newGame(), run: 2, quarters: { altstadt: { total: LIT, wonAt: 0 } }, ...more });

describe('Wünsche', () => {
  it('im ersten Run gibt es noch keinen', () => {
    expect(openWish(newGame())).toBeNull();
    expect(openWish(game())).toMatchObject({ index: 0, have: 0 });
  });
  it('jeder wartet auf sein Haus und bringt nur einen Teil vom Weg zum nächsten', () => {
    for (const id of QUARTER_IDS) QUARTERS[id].wishes.forEach((w, i) => {
      const { goals } = QUARTERS[id];
      const at = (total: number) => openWish(game({ quarter: id, own: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 1])), mix: w.kind ? [w.kind] : [], quarters: { [id]: { total, wonAt: 0 } }, wishes: { [id]: { done: i, have: 0, run: 2 } } }));
      expect(at(goals[w.house - 1]! - 1), w.text).toBeNull();
      expect(at(goals[w.house - 1]!)?.index, w.text).toBe(i);
      expect(w.reward, w.text).toBeLessThan(goals[w.house]! - goals[w.house - 1]!);
    });
  });
  it('mit jedem Haus wächst das Feld des Viertels', () => {
    const size = (total: number) => { const st = stats(game({ quarters: { altstadt: { total, wonAt: 0 } } })); return [st.hand, st.area, st.volt]; };
    const sizes = [0, ...QUARTERS.altstadt.goals].map(size);
    for (let i = 1; i < sizes.length; i++) for (const k of [0, 1, 2]) expect(sizes[i]![k]!).toBeGreaterThan(sizes[i - 1]![k]!);
  });
  it('in einem Run: zählt über Ketten, fängt im nächsten Run neu an und zahlt genau einmal', () => {
    const g = game();
    const { goal, reward } = openWish(g)!.wish;
    expect(bank(g, chain(many(goal - 1)))).toBeNull();
    expect(openWish(g)!.have).toBe(goal - 1);
    g.run++;
    expect(openWish(g)!.have).toBe(0);
    bank(g, chain(many(goal - 1)));
    const before = g.strom;
    expect(bank(g, chain(many(1)))?.reward).toBe(reward);
    expect(g.strom).toBe(before + 10 + reward);
    // Häuser macht nur der erspielte Strom hell.
    expect(g.quarters.altstadt!.total).toBe(LIT + 30);
    expect(openWish(g)).toMatchObject({ index: 1, have: 0 });
  });
  it('in einer Kette: nur die beste zählt, nicht die Summe', () => {
    const g = game({ wishes: { altstadt: { done: 1, have: 0, run: 2 } } });
    bank(g, chain(many(2, 'b')));
    expect(bank(g, chain(many(2, 'b')))).toBeNull();
    expect(openWish(g)!.have).toBe(2);
    expect(bank(g, chain(many(3, 'b')))).not.toBeNull();
  });
  it('über Runs hinweg, und wartet, bis die Art im Feld ist', () => {
    const g = game({ wishes: { altstadt: { done: 2, have: 0, run: 2 } } });
    bank(g, chain([], { golds: 3 }));
    g.run += 5;
    expect(openWish(g)!.have).toBe(3);
    bank(g, chain([], { golds: 9 }));
    expect(openWish(g)).toBeNull();
    g.own.s = 1;
    expect(openWish(g)).toMatchObject({ index: 3 });
  });
  it('sind sie alle erfüllt, ist Ruhe', () => {
    const g = game({ wishes: { altstadt: { done: 99, have: 0, run: 2 } } });
    expect(openWish(g)).toBeNull();
    expect(bank(g, chain(many(50)))).toBeNull();
  });
  it('jedes Viertel hat zu jeder Zahl einen Text und eine Zählweise, und das Ziel ist erreichbar', () => {
    for (const id of QUARTER_IDS) {
      const numbers = (QUARTER_NUMBERS[id] as { wishes?: readonly object[] }).wishes ?? [];
      expect(QUARTERS[id].wishes, id).toHaveLength(numbers.length);
      for (const w of QUARTERS[id].wishes) {
        expect(w.goal, w.text).toBeGreaterThan(0);
        expect(w.reward, w.text).toBeGreaterThan(0);
        expect(Number.isFinite(w.count(chain([]))), w.text).toBe(true);
      }
    }
  });
  it('bleiben gespeichert, alte Stände fangen vorne an', () => {
    const g = game({ wishes: { altstadt: { done: 1, have: 2, run: 2 } } });
    expect(deserialize(serialize(g))!.wishes).toEqual(g.wishes);
    const { wishes, ...old } = g;
    void wishes;
    expect(wishesDone(deserialize(JSON.stringify({ v: 2, game: old }))!)).toBe(0);
  });
});

describe('Geschenke', () => {
  it('Haus 4 und 8 schenken Strom und Gold, dauerhaft', () => {
    const g = newGame();
    const { goals } = QUARTERS.altstadt;
    const bare = stats(g);
    earn(g, goals[3]!);
    // Dazu wächst der Strom mit jedem hellen Haus, hier mit 4 von 12.
    expect(stats(g).volt).toBeCloseTo(bare.volt * 1.1 * (1 + RULES.growVolt / 3));
    expect(stats(g).gold).toBe(bare.gold);
    earn(g, goals[7]! - goals[3]!);
    expect(stats(g).gold).toBeCloseTo(bare.gold + 0.005);
  });
  it('jedes Geschenk hat einen Text', () => {
    expect(giftOf('altstadt', 4)).toMatch(/Strom pro Teilchen \+10/);
    expect(giftOf('altstadt', 8)).toMatch(/Gold \+0,3/);
    expect(giftOf('altstadt', 5)).toBeNull();
    for (const id of QUARTER_IDS) for (const h of Object.keys(QUARTERS[id].gifts ?? {})) expect(giftOf(id, Number(h)), `${id} Haus ${h}`).toBeTruthy();
  });
  it('Häuser melden sich genau einmal', () => {
    const { goals } = QUARTERS.altstadt;
    expect(newHouses('altstadt', 0, goals[2]!)).toEqual([1, 2, 3]);
    expect(newHouses('altstadt', goals[2]!, goals[2]! + 1)).toEqual([]);
  });
  it('der Jackpot kommt erst ab dem ausgelosten Funken und nur einmal im Run', () => {
    const st = { ...stats(newGame()), gold: 1, jackpotAt: 3 };
    const at = (turn: number, won?: 'alt') => {
      const f = makeField(st, 900, 500, makeRng(5));
      // Genau drei Teilchen dicht beieinander, alle bringen Gold.
      f.ps = f.ps.slice(0, 3).map((p, i) => ({ ...p, kind: 'n' as const, x: 300 + i * 30, y: 200 }));
      Object.assign(f, { turn, won, lucky: 2 });
      return new Chain({ field: f, stats: st, known: [], x: 300, y: 200, rng: makeRng(1) }).advance().jackpots;
    };
    expect([at(1), at(2), at(4), at(4, 'alt')]).toEqual([0, 1, 1, 0]);
  });
  it('ein größerer erster Funke steht auch in der Vorschau', () => {
    const st = { ...stats(newGame()), firstSpark: 1.5 };
    const f = makeField(st, 900, 500, makeRng(5));
    f.ps = f.ps.slice(0, 1).map((p) => ({ ...p, x: 300, y: 200 }));
    const x = 300 + RULES.sparkRadius * 1.4;
    expect(sparkRadius(f, st)).toBe(RULES.sparkRadius * 1.5);
    expect(predict(f, st, [], x, 200).length).toBe(1);
    f.turn = 1;
    expect(predict(f, st, [], x, 200).length).toBe(0);
  });
});

it('eine fertige Altstadt bleibt fertig, auch wenn das Ziel später steigt', () => {
  const g = deserialize(JSON.stringify({ v: 2, game: { ...newGame(), run: 20, quarters: { altstadt: { total: 5000, wonAt: 14 } } } }))!;
  expect(g.quarters.altstadt!.total).toBe(goalOf('altstadt'));
  expect(isQuarterDone(g, 'altstadt')).toBe(true);
  expect(isQuarterOpen(g, 'hafen')).toBe(true);
});

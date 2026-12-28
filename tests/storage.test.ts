import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, type GameState } from '../src/core/game';
import { deserialize, serialize } from '../src/core/save';
import type * as Storage from '../src/view/storage';

const KEY = 'reaktor-spielstand';
let keepOld: typeof Storage.keepOld, loadGame: typeof Storage.loadGame, oldGame: typeof Storage.oldGame, saveGame: typeof Storage.saveGame;
let store: typeof Storage;
const box = new Map<string, string>();
/** Wie ein Neuladen der Seite. */
const start = async () => { vi.resetModules(); store = await import('../src/view/storage'); ({ keepOld, loadGame, oldGame, saveGame } = store); };
beforeEach(async () => {
  vi.useRealTimers();
  box.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) });
  await start();
});
const game = (total: number, run: number): GameState => ({ ...newGame(), total, strom: total, run });
const newer = (g: GameState): string => serialize(g).replace(/"v":\d+/, '"v":999');

it('hebt einen Stand aus einer neueren Version auf, statt ihn zu überschreiben', () => {
  const text = newer(game(5000, 40));
  box.set(KEY, text);
  expect(loadGame().run).toBe(1);
  expect(box.get(KEY + '-alt')).toBe(text);
});
it('holt den aufgehobenen Stand zurück, sobald er lesbar ist', () => {
  box.set(KEY + '-alt', serialize(game(5000, 40)));
  saveGame(game(30, 2));
  expect(loadGame().run).toBe(40);
  expect(box.has(KEY + '-alt')).toBe(false);
  expect(oldGame()?.run).toBe(2);
});
it('nimmt den aufgehobenen Stand nicht, wenn der jetzige weiter ist', () => {
  box.set(KEY + '-alt', serialize(game(50, 3)));
  saveGame(game(9000, 60));
  expect(loadGame().run).toBe(60);
});
it('behält den vorigen Stand, und ein leerer verdrängt ihn nicht', () => {
  keepOld(game(700, 12));
  keepOld(newGame());
  expect(oldGame()?.run).toBe(12);
});
it('läuft auch mit kaputtem Text und gesperrtem Speicher', () => {
  box.set(KEY, '{kaputt');
  expect(loadGame().run).toBe(1);
  vi.stubGlobal('localStorage', { getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('gesperrt'); }, removeItem() { throw new Error('gesperrt'); } });
  expect(loadGame().run).toBe(1);
  expect(() => saveGame(newGame())).not.toThrow();
});
it('ohne eigenen Stand geht es mit dem der Demo weiter, sonst nicht', () => {
  box.set('reaktor-demo-spielstand', serialize(game(800, 14)));
  expect(loadGame().run).toBe(14);
  saveGame(game(30, 2));
  expect(loadGame().run).toBe(2);
  expect(box.has('reaktor-demo-spielstand')).toBe(true);
});

describe('Sicherung', () => {
  const SAFE = KEY + '-sicher';
  it('springt ein, wenn der Stand halb geschrieben ist', async () => {
    saveGame(game(5000, 40));
    await start();
    saveGame(game(5100, 41));
    const half = box.get(KEY)!.slice(0, 60);
    box.set(KEY, half);
    await start();
    expect(loadGame()).toMatchObject({ run: 40, total: 5000 });
    expect(store.rescued).toBe(true);
    expect(box.get(KEY + '-alt')).toBe(half);
    // Der nächste Kaputte darf die Sicherung nicht verdrängen.
    saveGame(game(5050, 41));
    expect(deserialize(box.get(SAFE)!)!.run).toBe(40);
  });
  it('springt ein, wenn der Stand weg ist, und geht vor dem Stand der Demo', () => {
    box.set(SAFE, serialize(game(5000, 40)));
    box.set('reaktor-demo-spielstand', serialize(game(800, 14)));
    expect(loadGame().run).toBe(40);
  });
  it('zieht alle paar Minuten nach', () => {
    vi.useFakeTimers();
    for (let run = 1; run <= 10; run++) { saveGame(game(run * 100, run)); vi.advanceTimersByTime(60_000); }
    expect(deserialize(box.get(SAFE)!)!.run).toBeGreaterThanOrEqual(6);
  });
  it('lässt sich nach einem Absturz von Hand holen, der jetzige bleibt als voriger liegen', () => {
    box.set(SAFE, serialize(game(5000, 40)));
    box.set(KEY, serialize(game(5100, 41)));
    store.useSafe();
    expect([loadGame().run, oldGame()?.run]).toEqual([40, 41]);
  });
});
it('kaputte Zahlen überschreiben nie den guten Stand', () => {
  saveGame(game(5000, 40));
  expect(() => saveGame(game(NaN, 41))).toThrow();
  expect(loadGame().run).toBe(40);
});
it('nach dem Sperren wird nichts mehr gespeichert', () => {
  saveGame(game(5000, 40));
  store.lockSave();
  saveGame(game(1, 2));
  expect(loadGame().run).toBe(40);
});
it('meldet einmal, wenn der Browser nichts speichert', () => {
  const told = vi.fn();
  store.onSaveFail(told);
  saveGame(game(1, 1));
  expect(told).not.toHaveBeenCalled();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() { throw new Error('voll'); }, removeItem() { /* leer */ } });
  saveGame(game(1, 1));
  saveGame(game(1, 1));
  expect(told).toHaveBeenCalledTimes(1);
});
it('übersteht jeden abgeschnittenen und jeden verdrehten Stand', () => {
  const text = serialize({ ...game(5000, 40), own: { druck: 2 }, found: ['feuer'], quarters: { altstadt: { total: 5000, wonAt: 0 } } });
  for (let i = 0; i < text.length; i++) expect(deserialize(text.slice(0, i))).toBeNull();
  for (const bad of ['null', '7', '"x"', '[]', '[null]', '{"altstadt":7}', '{"altstadt":null}', '{"altstadt":{"total":"x"}}'])
    for (const key of ['own', 'quarters', 'wishes', 'seen', 'found', 'hist', 'plugged', 'mix', 'current', 'quarter', 'run'])
      for (const v of [1, 2, 3]) expect(() => deserialize(`{"v":${v},"game":{"total":5,"${key}":${bad}}}`)).not.toThrow();
});

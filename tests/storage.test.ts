import { beforeEach, expect, it, vi } from 'vitest';
import { newGame, type GameState } from '../src/core/game';
import { serialize } from '../src/core/save';
import { keepOld, loadGame, oldGame, saveGame } from '../src/view/storage';

const KEY = 'reaktor-spielstand';
const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) });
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

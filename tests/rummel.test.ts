import { describe, expect, it } from 'vitest';
import { QUARTERS, type Kind } from '../src/content';
import { fire, predict } from '../src/core/chain';
import { makeField, refill, sparkBack, type Field } from '../src/core/field';
import { newGame, stats, unlockedKinds, type Stats } from '../src/core/game';
import { openWish } from '../src/core/wishes';
import { record } from '../src/view/replay';
import { makeRng } from '../src/core/rng';
import { BASE } from '../src/data/balance';

const luckless = () => 0.999;
const base = (more: Partial<Stats> = {}): Stats => ({ ...BASE, ...more });
/** Feld mit Spiegel in der Mitte (x = 1500). Ein Teilchen weit weg, damit es nie leer wird. */
const fair = (st: Stats, ...ps: [Kind, number, number][]): Field => ({
  w: 3000, h: 3000, clusters: [], nextId: 90, quarter: 'rummel', turn: 0,
  zones: QUARTERS.rummel.field!.zones!(st, 3000, 3000, luckless),
  ps: [...ps, ['n', 1510, 2990] as const].map(([kind, x, y], id) => ({ id, kind, x, y, alive: true, due: false })),
});

describe('Rummel', () => {
  it('zündet auch an der gespiegelten Stelle, mit Kabinett an vieren', () => {
    const all: [Kind, number, number][] = [['n', 1000, 1000], ['n', 2000, 1000], ['n', 1000, 2000], ['n', 2000, 2000]];
    const hit = (mirrors: number) => { const st = base({ mirrors }); return fire(fair(st, ...all), st, [], 1000, 1000, luckless).length; };
    expect([hit(1), hit(2)]).toEqual([2, 4]);
    // Der gespiegelte Funke ist kleiner: 40 daneben trifft er noch nicht, voll ausgebaut schon.
    const off = (mirrorSpark: number) => { const st = base({ mirrorSpark }); return fire(fair(st, ['n', 1000, 1000], ['n', 2040, 1000]), st, [], 1000, 1000, luckless).length; };
    expect([off(0.6), off(1)]).toEqual([1, 2]);
  });
  it('der Spiegel ist von Anfang an im Bild', () => {
    const st = base();
    const shot = record({ field: fair(st, ['n', 1000, 1000], ['n', 2000, 1000]), stats: st, known: [], x: 1000, y: 1000 });
    expect(JSON.stringify(shot)).toContain('spiegel');
  });
  it('Discokugel macht die letzte Sonderart nach, mit zwei Takten die letzten zwei', () => {
    const moves = (st: Stats, ...ps: [Kind, number, number][]) => fire(fair(st, ...ps), st, [], ps[0]![1], ps[0]![2], luckless);
    // So groß wie der Brocken vor ihr.
    expect(moves(base(), ['b', 500, 500], ['disco', 590, 500]).popped[1]!.reach).toBe(112);
    expect(moves(base(), ['disco', 500, 500]).popped[0]!.reach).toBe(58);
    const said = (discoMoves: number) => moves(base({ discoMoves }), ['m', 500, 500], ['b', 550, 500], ['disco', 640, 500]).said.find((s) => s.name === 'disco')!.data as { kinds: Kind[] };
    expect([said(1).kinds, said(2).kinds]).toEqual([['b'], ['b', 'm']]);
    // Nach einem Magneten zieht sie selbst an.
    expect(moves(base({ magnetCount: 1 }), ['m', 500, 500], ['disco', 540, 500], ['n', 700, 500]).popped.some((q) => q.from.pulled)).toBe(true);
  });
  it('Konfetti legt Teilchen nach, und die Vorschau kennt sie', () => {
    const st = base();
    const f = () => fair(st, ['disco', 500, 500], ['s', 550, 500]);
    const p = predict(f(), st, ['konf'], 500, 500);
    const c = fire(f(), st, ['konf'], 500, 500, luckless);
    expect(c.spawned.length).toBe(10);
    expect(c.length).toBeGreaterThan(8);
    expect([p.length, p.sure]).toEqual([c.length, c.sure]);
    expect(predict(f(), st, [], 500, 500).hasUnknown).toBe(true);
  });
  it('Zugabe wartet auf die anderen Finale und wiederholt das größte', () => {
    const st = base({ rockets: 2 });
    const far: [Kind, number, number][] = Array.from({ length: 12 }, (_, i) => ['n', 300 + i * 200, 1800]);
    const show = (encoreSize: number) => fire(fair(st, ['disco', 500, 500], ['zwil', 550, 500], ['n', 610, 500], ['n', 655, 500], ['b', 700, 500], ['s', 780, 500], ...far), { ...st, encoreSize }, ['zug', 'feuer'], 500, 500, luckless);
    const c = show(1);
    expect(c.acts.map((a) => a.combo.id)).toEqual(['feuer', 'zug']);
    expect(c.acts.map((a) => a.hits)).toEqual([2, 2]);
    expect(show(1.5).acts[1]!.hits).toBe(3);
    // Der Bonus zählt je Kombi nur einmal.
    expect([...c.fired].sort()).toEqual(['feuer', 'zug']);
    const alone = fire(fair(st, ['disco', 500, 500], ['zwil', 550, 500], ['n', 700, 500]), st, ['zug'], 500, 500, luckless);
    expect(alone.length).toBe(3);
  });
  it('Goldkugel kommt nur mit Chance, höchstens zweimal, und steht nicht in der Mischung', () => {
    const own = { feld: 1, goldk: 1 };
    const st = stats({ own, quarter: 'rummel' });
    expect(unlockedKinds({ own, quarter: 'rummel' })).not.toContain('goldk');
    const count = (chance: number) => {
      const rng = makeRng(3);
      const now = { ...st, goldkChance: chance };
      const f = makeField(now, 1700, 1000, rng, 'rummel');
      for (let i = 0; i < 6; i++) { f.ps[i]!.alive = false; refill(f, now, rng); }
      return f.ps.filter((p) => p.kind === 'goldk').length;
    };
    expect([count(0), count(1)]).toEqual([0, 2]);
  });
  it('Riesenrad: jeder zehnte Run startet mit einer Goldkugel', () => {
    const goals = QUARTERS.rummel.goals;
    const g = { ...newGame(), quarter: 'rummel' as const, quarters: { rummel: { total: goals[11]!, wonAt: 1 } } };
    const start = (run: number) => makeField(stats({ ...g, run }), 1200, 700, makeRng(1), 'rummel').ps.filter((p) => p.kind === 'goldk').length;
    expect([start(9), start(10), start(20)]).toEqual([0, 1, 1]);
  });
  it('Freifahrt gibt den Funken zurück, aber der Run endet immer', () => {
    const st = base({ freeRide: 2 });
    const f = fair(st);
    expect([sparkBack(f, st, false), sparkBack(f, st, true), sparkBack(f, st, true), sparkBack(f, st, true)]).toEqual([false, true, true, false]);
  });
  it('Gold: Jackpot früher und dicker, Goldrausch wirkt nur direkt nach einem Gold', () => {
    const st = base({ gold: 1, jackpotAt: 3 });
    const row = (n: number): [Kind, number, number][] => Array.from({ length: n }, (_, i) => ['n', 500 + i * 50, 500]);
    const extra = (jackpotShare: number) => fire(fair(st, ...row(3)), { ...st, jackpotShare }, [], 500, 500, luckless).strom;
    expect(extra(2) - extra(1)).toBe(6);
    // Zufall 0,3: Erst das sichere Gold davor hebt die Chance darüber.
    const rolls = (goldRush: number) => { const now = base({ gold: 0.1, goldRush }); let i = 0; return fire(fair(now, ...row(4)), now, [], 500, 500, () => (i++ ? 0.3 : 0)).golds; };
    expect([rolls(1), rolls(4)]).toEqual([1, 4]);
  });
  it('Sammelpunkt zieht Sonderarten zuerst, und Gezogenes zählt doppelt', () => {
    const shot = (gather: number) => { const st = base({ gather, magnetCount: 1 }); return fire(fair(st, ['m', 500, 500], ['n', 600, 500], ['b', 680, 500]), st, [], 500, 500, luckless).popped[1]!; };
    expect([shot(0).p.kind, shot(1).p.kind]).toEqual(['n', 'b']);
    expect(shot(1).strom).toBe(2 * 2 * 2);
  });
  it('Wünsche zählen richtig, und der mit der Goldkugel wartet auf sie', () => {
    const st = base();
    const c = fire(fair(st, ['disco', 1000, 1000], ['goldk', 1050, 1000], ['n', 2000, 1000]), st, [], 1000, 1000, luckless);
    expect(QUARTERS.rummel.wishes.map((w) => w.count(c))).toEqual([1, 1, 0, 1, 3]);
    const g = { ...newGame(), run: 5, quarter: 'rummel' as const, quarters: { rummel: { total: QUARTERS.rummel.goals[6]!, wonAt: 0 } }, wishes: { rummel: { done: 3, have: 0, run: 5 } } };
    expect(openWish(g)).toBeNull();
    expect(openWish({ ...g, own: { goldk: 1 } })?.wish.kind).toBe('goldk');
  });
});

import { describe, expect, it } from 'vitest';
import { Chain, predict } from '../src/core/chain';
import { makeField, refill, type Field, type Kind, type Particle } from '../src/core/field';
import { buy, canBuy, cityProgress, earn, isVisible, newGame, stats, type ComboId, type Stats } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { deserialize, exportText, importText, serialize } from '../src/core/save';
import { BASE, GOAL, HOUSES, NODES } from '../src/data/balance';

const luckless = () => 0.999;
const field = (...ps: [Kind, number, number][]): Field => ({
  w: 2000, h: 2000, clusters: [], nextId: ps.length,
  ps: ps.map(([kind, x, y], id): Particle => ({ id, kind, x, y, alive: true, due: false })),
});
const fire = (f: Field, st: Stats, known: ComboId[], x: number, y: number, rng = luckless) =>
  new Chain({ particles: f.ps, stats: st, known, x, y, rng }).advance();
const base = (): Stats => ({ ...BASE });

describe('Vorschau', () => {
  it('verspricht über tausende zufällige Schüsse nie zu viel', () => {
    const rng = makeRng(42);
    const ids = Object.keys(NODES);
    for (let i = 0; i < 700; i++) {
      const own = Object.fromEntries(ids.filter(() => rng() < 0.6).map((id) => [id, 1 as const]));
      const known = (['feuer', 'loch'] as ComboId[]).filter(() => rng() < 0.5);
      const st = stats({ own });
      st.gold = rng() * 0.4;
      const w = Math.sqrt(st.area * 1.7);
      const f = makeField(st, w, st.area / w, rng);
      for (let k = 0; k < 6; k++) {
        const x = rng() * f.w;
        const y = rng() * f.h;
        const p = predict(f, st, known, x, y);
        const c = fire(f, st, known, x, y, rng);
        expect(c.strom).toBeGreaterThanOrEqual(p.sure);
        expect(c.sure).toBeGreaterThanOrEqual(p.sure);
        expect(c.length).toBeGreaterThanOrEqual(p.length);
        refill(f, st, rng);
      }
    }
  });
  it('verändert das Feld nicht', () => {
    const f = makeField(base(), 800, 525, makeRng(1));
    const before = JSON.stringify(f);
    predict(f, base(), [], 400, 260);
    expect(JSON.stringify(f)).toBe(before);
  });
  it('meldet eine unbekannte Kombi nur als Fragezeichen', () => {
    const f = field(['b', 100, 100], ['s', 150, 100], ['n', 900, 900]);
    const p = predict(f, base(), [], 100, 100);
    expect(p.hasUnknown).toBe(true);
    const q = predict(f, base(), ['feuer'], 100, 100);
    expect(q.hasUnknown).toBe(false);
    expect(q.sure).toBeGreaterThan(p.sure);
  });
});

describe('Kette', () => {
  it('zählt Wert mal Position', () => {
    const c = fire(field(['n', 0, 0], ['n', 50, 0], ['b', 100, 0], ['n', 1500, 1500]), base(), [], 0, 0);
    expect(c.length).toBe(3);
    expect(c.strom).toBe(1 + 2 + 2 * 3);
  });
  it('gibt für ein leeres Feld 25 % extra', () => {
    const c = fire(field(['n', 0, 0], ['n', 50, 0], ['n', 100, 0], ['n', 150, 0]), base(), [], 0, 0);
    expect(c.cleared).toBe(true);
    expect(c.strom).toBe(13);
  });
  it('kommt in kleinen Zeitschritten zum selben Ergebnis', () => {
    const run = (step: number) => {
      const f = makeField(base(), 800, 525, makeRng(5));
      const c = new Chain({ particles: f.ps, stats: base(), known: [], x: f.ps[0]!.x, y: f.ps[0]!.y, rng: makeRng(9) });
      for (let t = 0; !c.done; t += step) c.advance(t);
      return [c.length, c.strom];
    };
    expect(run(1 / 60)).toEqual(run(0.4));
  });
  it('Gold bringt fünffach, das 4. Gold den Jackpot', () => {
    const f = field(['n', 0, 0], ['n', 50, 0], ['n', 100, 0], ['n', 150, 0], ['n', 1500, 1500]);
    const c = fire(f, base(), [], 0, 0, () => 0);
    expect(c.sure).toBe(10);
    expect(c.strom).toBe(50 + 10);
  });
});

describe('Kombis', () => {
  it('Feuerwerk trifft übrige Teilchen und zählt den Bonus', () => {
    const f = field(['b', 100, 100], ['s', 150, 100], ['n', 900, 900], ['n', 1500, 200]);
    const c = fire(f, base(), [], 100, 100);
    expect(c.fired).toEqual(['feuer']);
    expect(c.length).toBe(4);
  });
  it('Schwarzes Loch saugt aus Radius 240 an', () => {
    const f = field(['b', 500, 500], ['m', 545, 500], ['n', 500, 730], ['n', 1500, 1500]);
    f.ps[1]!.kind = 'm';
    const st = { ...base(), magnetCount: 0 };
    const c = fire(f, st, [], 500, 500);
    expect(c.fired).toEqual(['loch']);
    expect(f.ps[2]!.alive).toBe(false);
    expect(f.ps[3]!.alive).toBe(true);
  });
  it('zündet nicht, wenn die beiden zu weit auseinander liegen', () => {
    const c = fire(field(['b', 0, 0], ['s', 100, 0], ['n', 1500, 1500]), base(), [], 0, 0);
    expect(c.length).toBeGreaterThanOrEqual(2);
    expect(c.fired).toEqual([]);
  });
});

describe('Nachschub', () => {
  it('füllt auf und hat von jeder freigeschalteten Art mindestens eins', () => {
    const st = stats({ own: { druck: 1, s: 1, m: 1 } });
    const rng = makeRng(3);
    const f = makeField(st, 800, 525, rng);
    for (let i = 0; i < 50; i++) {
      for (const p of f.ps) if (rng() < 0.5 || p.kind !== 'n') p.alive = false;
      refill(f, st, rng);
      expect(f.ps).toHaveLength(25);
      for (const k of ['b', 's', 'm']) expect(f.ps.some((p) => p.kind === k)).toBe(true);
    }
  });
});

describe('Baum', () => {
  it('verlangt Strom und Voraussetzung', () => {
    const g = newGame();
    earn(g, 1000);
    expect(buy(g, 's')).toBe(false);
    expect(buy(g, 'druck')).toBe(true);
    expect(buy(g, 's')).toBe(true);
    expect(buy(g, 's')).toBe(false);
    expect(g.strom).toBe(1000 - 80 - 190);
    expect(g.total).toBe(1000);
    expect(canBuy(g, 'volt')).toBe(false);
  });
  it('versteckt Kombi-Knoten bis zur Entdeckung', () => {
    const g = newGame();
    earn(g, 1e6);
    expect(isVisible(g, 'feuer')).toBe(false);
    expect(buy(g, 'feuer')).toBe(false);
    g.found.push('feuer');
    expect(buy(g, 'feuer')).toBe(true);
    expect(stats(g).rockets).toBe(8);
  });
  it('rechnet Verstärkungen zusammen', () => {
    const st = stats({ own: { feld: 1, funke: 1, druck: 1, volt: 1 } });
    expect([st.hand, st.sparks, st.blast, st.volt]).toEqual([50, 6, 1.12, 1.5]);
  });
});

describe('Stadt', () => {
  it('geht der Reihe nach an', () => {
    expect(cityProgress(0)).toBe(0);
    expect(cityProgress(60)).toBe(1);
    expect(cityProgress(130)).toBe(1.5);
    expect(cityProgress(GOAL)).toBe(HOUSES.length);
  });
});

describe('Spielstand', () => {
  const g = newGame();
  earn(g, 5000);
  buy(g, 'druck');
  g.found.push('loch');
  g.current = { left: 3, sum: 120 };
  it('übersteht Speichern und Laden', () => {
    expect(deserialize(serialize(g))).toEqual(g);
    expect(importText('  ' + exportText(g) + '\n')).toEqual(g);
  });
  it('lädt einen festen Stand der Version 1 für immer', () => {
    const old = '{"v":1,"game":{"run":4,"strom":10,"total":700,"own":{"druck":1,"gibtsnicht":1},"found":["feuer"],"hist":[100,600],"best":600}}';
    const l = deserialize(old)!;
    expect(l).toMatchObject({ run: 4, strom: 10, total: 700, own: { druck: 1 }, found: ['feuer'], best: 600, current: null, wonAt: 0 });
  });
  it('lehnt Unsinn ab', () => {
    for (const t of ['', 'hallo', 'REAKTOR:###', '{"v":99,"game":{}}', '{"v":1}', 'null']) {
      expect(importText(t)).toBeNull();
      expect(deserialize(t)).toBeNull();
    }
    expect(deserialize('{"v":1,"game":{"strom":-5,"total":"x"}}')).toMatchObject({ strom: 0, total: 0 });
  });
});

import { describe, expect, it } from 'vitest';
import { BRANCHES, COMBO_IDS, COMBOS, KIND_IDS, KINDS, QUARTER_IDS, QUARTERS, SKILLS, type ComboId, type Kind } from '../src/content';
import { Chain, fire as shot, predict } from '../src/core/chain';
import { makeField, refill, type Field, type Particle } from '../src/core/field';
import { fmt } from '../src/core/format';
import {
  activeKinds, unlockedKinds, buy, canBuy, cityProgress, totalAt, collectIdle, costOf, earn, goalOf, idleRate, isQuarterOpen, isVisible, level, maxLevel, newGame, nextGoal, plug, stats, travel, type GameState, type Stats, toggleKind, setMix,
} from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { deserialize, exportText, importText, serialize } from '../src/core/save';
import { BASE, RULES } from '../src/data/balance';

const luckless = () => 0.999;
const field = (...ps: [Kind, number, number][]): Field => ({
  w: 2000, h: 2000, clusters: [], nextId: ps.length, quarter: 'altstadt', zones: [], turn: 1,
  ps: ps.map(([kind, x, y], id): Particle => ({ id, kind, x, y, alive: true, due: false })),
});
const fire = (f: Field, st: Stats, known: ComboId[], x: number, y: number, rng = luckless) =>
  shot(f, st, known, x, y, rng);
const base = (): Stats => ({ ...BASE });

describe('Vorschau', () => {
  it('verspricht über tausende zufällige Schüsse nie zu viel', () => {
    const rng = makeRng(42);
    const ids = Object.keys(SKILLS);
    for (let i = 0; i < 500 * QUARTER_IDS.length; i++) {
      const own = Object.fromEntries(ids.filter(() => rng() < 0.6).map((id) => [id, 1 + Math.floor(rng() * maxLevel(id))]));
      const known = COMBO_IDS.filter(() => rng() < 0.5);
      const quarter = QUARTER_IDS[i % QUARTER_IDS.length]!;
      const st = stats({ own, quarter, plugged: ids.filter(() => rng() < 0.3) });
      st.gold = rng() * 0.4;
      const w = Math.sqrt(st.area * 1.7);
      const f = makeField(st, w, st.area / w, rng, quarter);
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
  }, 90000);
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
      const c = new Chain({ field: f, stats: base(), known: [], x: f.ps[0]!.x, y: f.ps[0]!.y, rng: makeRng(9) });
      for (let t = 0; !c.done; t += step) c.advance(t);
      return [c.length, c.strom];
    };
    expect(run(1 / 60)).toEqual(run(0.4));
  });
  it('Gold bringt fünffach, und viel Gold am Ende den Jackpot', () => {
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
    expect(g.strom).toBe(1000 - SKILLS.druck!.cost - SKILLS.s!.cost);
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
    const [a, b] = QUARTERS.altstadt.goals as [number, number];
    expect(cityProgress(a)).toBe(1);
    expect(cityProgress((a + b) / 2)).toBe(1.5);
    for (const lit of [0, 0.5, 3.5, 11.9, 12]) expect(cityProgress(totalAt(lit, QUARTERS.altstadt.goals))).toBeCloseTo(lit, 1);
    expect(cityProgress(goalOf('altstadt'))).toBe(QUARTERS.altstadt.houses.length);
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
    expect(l).toMatchObject({ run: 4, strom: 10, total: 700, own: { druck: 1 }, found: ['feuer'], best: 600, current: null, quarter: 'altstadt', quarters: { altstadt: { wonAt: 0 } } });
    // Damals waren das 3,5 Häuser. Die leuchten weiter, auch mit neuen Zielen.
    expect(cityProgress(l.quarters.altstadt!.total)).toBeCloseTo(3.5, 2);
  });
  it('lädt eine fertige Altstadt der Version 1 und öffnet den Hafen', () => {
    const own = '"kerze":1,"druck":1,"s":1,"feld":1,"funke":1,"feuer":1,"m":1,"brock":1,"gold":1,"loch":1,"volt":1,"voll":1';
    const l = deserialize(`{"v":1,"game":{"run":15,"strom":900,"total":41000,"own":{${own}},"found":["feuer","loch"],"hist":[9000],"best":12000,"seen":{"s":1,"m":1},"current":null,"wonAt":14}}`)!;
    expect(Object.keys(l.own)).toHaveLength(12);
    expect(l.quarters.altstadt).toEqual({ total: Math.max(41000, goalOf('altstadt')), wonAt: 14 });
    expect(isQuarterOpen(l, 'hafen')).toBe(true);
    // Haus 4 schenkt inzwischen 10 % Strom dazu.
    const st = stats(l);
    // Und das Feld einer hellen Altstadt ist voller und bringt mehr.
    expect([st.sparks, st.hand / (1 + RULES.growHand), st.shards, st.rockets, st.volt / 1.1 / (1 + RULES.growVolt), st.share_s]).toEqual([6, expect.closeTo(50), 3, 8, expect.closeTo(1.5), 0.07]);
  });
  it('lädt einen festen Stand der Version 2 für immer', () => {
    const l = deserialize('{"v":2,"game":{"run":30,"strom":5,"total":90000,"own":{"druck":1,"salz":99},"found":[],"hist":[],"best":1,"seen":{},"current":null,"quarter":"hafen","quarters":{"altstadt":{"total":40000,"wonAt":14},"hafen":{"total":50000,"wonAt":0}},"plugged":["druck","weg"],"mix":["s","weg"],"idleAt":1000}}')!;
    expect(l).toMatchObject({ quarter: 'hafen', own: { druck: 1, salz: maxLevel('salz') }, plugged: [], mix: ['s'], idleAt: 1000 });
  });
  it('lässt niemanden in einem verschlossenen Viertel stehen', () => {
    expect(deserialize('{"v":2,"game":{"quarter":"hafen","quarters":{}}}')!.quarter).toBe('altstadt');
  });
  it('lehnt Unsinn ab', () => {
    for (const t of ['', 'hallo', 'REAKTOR:###', '{"v":99,"game":{}}', '{"v":1}', 'null']) {
      expect(importText(t)).toBeNull();
      expect(deserialize(t)).toBeNull();
    }
    expect(deserialize('{"v":1,"game":{"strom":-5,"total":"x"}}')).toMatchObject({ strom: 0, total: 0 });
  });
});

/** Spielstand mit fertiger Altstadt. */
const lit = (): GameState => {
  const g = newGame();
  earn(g, goalOf('altstadt'));
  return g;
};

describe('Skills mit Stufen', () => {
  it('werden teurer und enden bei der letzten Stufe', () => {
    const g = lit();
    g.strom = 1e9;
    const costs: number[] = [];
    while (canBuy(g, 'salz')) { costs.push(costOf(g, 'salz')); buy(g, 'salz'); }
    expect(costs).toHaveLength(maxLevel('salz'));
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    expect(g.strom).toBe(1e9 - costs.reduce((a, b) => a + b));
    expect(costOf(g, 'salz')).toBe(Infinity);
    expect(stats(g).waterHits).toBe(BASE.waterHits + maxLevel('salz'));
  });
  it('Hafen-Skills warten auf den Hafen', () => {
    const g = newGame();
    Object.assign(g, { strom: 1e9, own: { feld: 1 } });
    expect(buy(g, 'feld2')).toBe(false);
    earn(g, goalOf('altstadt'));
    expect(buy(g, 'feld2')).toBe(true);
    g.quarter = 'hafen';
    expect(stats(g).hand).toBeCloseTo(55 * QUARTERS.hafen.mul!.hand!);
  });
});

describe('Inhalte passen zusammen', () => {
  it('jeder Skill hat einen Ast, erreichbare Voraussetzungen und Werte für jede Stufe', () => {
    for (const [id, s] of Object.entries(SKILLS)) {
      expect(BRANCHES[s.branch], `${id}: Ast ${s.branch}`).toBeDefined();
      for (const [n, lv] of Object.entries({ ...s.need, ...s.needAny })) expect(maxLevel(n), `${id} braucht ${n}`).toBeGreaterThanOrEqual(SKILLS[n] ? lv : Infinity);
      for (const v of Object.values(s.set ?? {})) expect(v, id).toHaveLength(maxLevel(id));
    }
  });
  it('alles ist irgendwann kaufbar', () => {
    const g = newGame();
    g.strom = Infinity;
    g.found = [...COMBO_IDS];
    for (const id of QUARTER_IDS) g.quarters[id] = { total: goalOf(id), wonAt: 1 };
    for (let more = true; more; ) more = Object.keys(SKILLS).some((id) => buy(g, id));
    for (const id of Object.keys(SKILLS)) expect(level(g, id), id).toBe(maxLevel(id));
  });
  it('jedes Viertel hat so viele Schwellen wie Häuser, und sie steigen', () => {
    for (const id of QUARTER_IDS) {
      const { goals, houses } = QUARTERS[id];
      expect(goals).toHaveLength(houses.length);
      expect([...goals]).toEqual([...goals].sort((a, b) => a - b));
    }
  });
});

describe('Hafen', () => {
  const pool = (...ps: [Kind, number, number][]): Field => ({ ...field(...ps), quarter: 'hafen', zones: [{ id: 0, x: 500, y: 500, r: 200 }, { id: 1, x: 1500, y: 500, r: 200 }] });
  const far: [Kind, number, number] = ['n', 1900, 1900];
  it('Wasser trägt den Strom zum nächsten Teilchen im selben Becken', () => {
    const f = pool(['n', 320, 500], ['n', 500, 500], ['n', 680, 500], ['n', 1500, 500], far);
    expect(fire(f, { ...base(), waterHits: 2 }, [], 320, 500).length).toBe(3);
    expect(f.ps[3]!.alive).toBe(true);
  });
  it('ein Treffer daneben lässt das Becken in Ruhe', () => {
    expect(fire(pool(['n', 200, 500], ['n', 600, 500], far), base(), [], 200, 500).length).toBe(1);
  });
  it('jedes Becken leitet nur so oft pro Kette, wie es darf', () => {
    const f = () => pool(['n', 320, 500], ['n', 500, 500], ['n', 680, 500], far);
    expect(fire(f(), { ...base(), waterHits: 1 }, [], 320, 500).length).toBe(2);
    expect(fire(f(), { ...base(), waterHits: 0 }, [], 320, 500).length).toBe(1);
  });
  it('der Zitteraal springt weiter', () => {
    const f = () => field(['aal', 0, 0], ['n', 300, 0], ['n', 600, 0], ['n', 900, 0], far);
    expect(fire(f(), { ...base(), eelJumps: 2 }, [], 0, 0).length).toBe(3);
  });
  it('Zwillinge liegen immer als Paar und platzen immer zusammen, egal wie weit weg', () => {
    const rng = makeRng(8);
    const st = { ...base(), hand: 60, area: 9e5, share_zwil: 0.4 };
    const f = makeField(st, 1200, 750, rng);
    for (let i = 0; i < 60; i++) {
      const twins = f.ps.filter((p) => p.kind === 'zwil');
      expect(twins.length).toBeGreaterThan(0);
      expect(twins.length).toBeLessThanOrEqual(4);
      for (const p of twins) expect(twins.filter((q) => q.data!.pair === p.data!.pair)).toHaveLength(2);
      fire(f, st, [], rng() * f.w, rng() * f.h, rng);
      refill(f, st, rng);
    }
  });
  it('die Flutwelle trifft alles auf ihrer Höhe und sonst nichts', () => {
    const f = field(['b', 500, 500], ['aal', 560, 500], ['n', 1900, 555], ['n', 20, 450], ['n', 1200, 700]);
    const c = fire(f, { ...base(), eelJumps: 0 }, [], 500, 500);
    expect(c.fired).toEqual(['flut']);
    expect(f.ps.filter((p) => p.alive).map((p) => p.id)).toEqual([4]);
  });
  it('das Echo wiederholt Explosionen und reicht weiter als sie', () => {
    const f = field(['b', 500, 500], ['zwil', 560, 500], ['n', 500, 640], ['n', 500, 700]);
    const c = fire(f, base(), [], 500, 500);
    expect(c.fired).toEqual(['echo']);
    expect(f.ps[2]!.alive).toBe(false);
  });
  it('Langer Atem zählt erst ab dem 20. Glied', () => {
    const row = () => field(...Array.from({ length: 21 }, (_, i): [Kind, number, number] => ['n', i * 50, 0]), far);
    const plain = fire(row(), base(), [], 0, 0).strom;
    expect(fire(row(), { ...base(), breath: 0.5 }, [], 0, 0).strom).toBe(plain + 10 + 11);
  });
  it('die Heimart liegt immer im Feld, auch ohne Skill', () => {
    const g = lit();
    expect(stats(g).share_aal).toBe(0);
    travel(g, 'hafen');
    const st = stats(g);
    const f = makeField(st, 1100, 660, makeRng(4), 'hafen');
    expect(f.ps.some((p) => p.kind === 'aal')).toBe(true);
    expect(f.zones).toHaveLength(2);
  });
});

describe('Viertel und Idle', () => {
  it('der Hafen öffnet erst, wenn die Altstadt leuchtet, und zählt für sich', () => {
    const g = newGame();
    expect(travel(g, 'hafen')).toBe(false);
    earn(g, goalOf('altstadt'));
    expect(g.quarters.altstadt!.wonAt).toBe(1);
    expect(travel(g, 'hafen')).toBe(true);
    earn(g, 100);
    expect(g.quarters.hafen!.total).toBe(100);
    expect(g.quarters.altstadt!.total).toBe(goalOf('altstadt'));
    g.current = { left: 2, sum: 5 };
    expect(travel(g, 'altstadt')).toBe(false);
  });
  it('Ziel nach einem fertigen Viertel ist das nächste dunkle', () => {
    const g = newGame();
    expect(nextGoal(g)).toBeUndefined();
    g.quarters.altstadt = { total: 1e12, wonAt: 1 };
    expect(nextGoal(g)).toBe('hafen');
    g.quarters.hafen = { total: 1e12, wonAt: 2 };
    expect(nextGoal(g)).toBe('bahnhof');
    g.quarter = 'bahnhof';
    expect(nextGoal(g)).toBeUndefined();
  });
  it('sammelt gedeckelt, füllt nur die Kasse und verliert keine Bruchteile', () => {
    const g = lit();
    const rate = idleRate(g);
    expect(rate).toBeGreaterThan(0);
    const { strom, total } = g;
    expect(collectIdle(g, 1e6)).toBe(0);
    for (let t = 1; t <= 200; t++) collectIdle(g, 1e6 + t * 50);
    expect(g.strom - strom).toBeGreaterThanOrEqual(Math.floor(rate * 10) - 1);
    expect(g.strom - strom).toBeLessThanOrEqual(rate * 10);
    expect(g.total).toBe(total);
    expect(collectIdle(g, 1e15)).toBe(Math.floor(rate * stats(g).idleHours * 3600));
    expect(collectIdle(g, 5)).toBe(0);
  });
  it('ohne fertiges Viertel gibt es nichts', () => {
    const g = newGame();
    collectIdle(g, 1000);
    expect(collectIdle(g, 1e12)).toBe(0);
  });
});

describe('Mischung und Schalter', () => {
  it('schwächere Mischungen bringen mehr je Teilchen, solange nicht alle Arten Platz haben', () => {
    const own = { s: 1, m: 1, aal: 1, zwil: 1, pfeil: 1 };
    const volt = (mix: Kind[], more = {}) => stats({ own: { ...own, ...more }, quarter: 'fabrik', mix }).volt;
    expect(volt(['zwil', 's'])).toBeCloseTo(volt(['b', 's']) * QUARTERS.fabrik.guest!.zwil!);
    // Mehrere schwache Arten zusammen zählen gedämpft statt voll mal.
    const hoch = (mix: Kind[]) => stats({ own, quarter: 'hochhaus', mix }).volt;
    expect(hoch(['zwil', 'pfeil'])).toBeCloseTo(hoch(['zwil', 's']) * QUARTERS.hochhaus.guest!.pfeil! ** RULES.guestMore);
    // Im Hafen und wenn alles hineinpasst, gibt es nichts auszugleichen.
    expect(stats({ own, quarter: 'hafen', mix: ['zwil'] }).volt).toBe(stats({ own, quarter: 'hafen', mix: ['b'] }).volt);
  });
  it('die Automatik nimmt Splitter, Brocken und die neuesten, die eigene Wahl gilt genau so', () => {
    const own = { druck: 1, s: 1, m: 1 };
    expect(activeKinds({ own })).toEqual(['b', 's', 'm']);
    const st = { ...stats({ own }), mix: 2 };
    expect(activeKinds({ own }, st)).toEqual(['b', 's']);
    const more = { ...own, zwil: 1 };
    expect(activeKinds({ own: more }, { ...stats({ own: more }), mix: 3 })).toEqual(['b', 's', 'zwil']);
    expect(activeKinds({ own, mix: ['s'] }, st)).toEqual(['s']);
    expect(activeKinds({ own, mix: ['s', 'm'] }, st)).toEqual(['s', 'm']);
  });
  it('die Automatik wechselt so durch, dass jede Art und jede Kombi im letzten Viertel möglich ist', () => {
    const own = Object.fromEntries(Object.keys(SKILLS).filter((id) => !SKILLS[id]!.switch).map((id) => [id, 1]));
    const mixes = Array.from({ length: 24 }, (_, run) => activeKinds({ own, run, quarter: 'reaktor' }));
    for (const k of unlockedKinds({ own, quarter: 'reaktor' })) expect(mixes.some((m) => m.includes(k)), k).toBe(true);
    const parts = (id: ComboId): Kind[] => [...(COMBOS[id].parts ?? []), ...(COMBOS[id].combos ?? []).flatMap(parts)];
    for (const id of COMBO_IDS) expect(mixes.some((m) => parts(id).every((k) => m.includes(k))), id).toBe(true);
    // Innerhalb eines Runs bleibt sie gleich, und wer selbst wählt, behält seine Wahl.
    expect(activeKinds({ own, run: 3, mix: ['s', 'm'] })).toEqual(activeKinds({ own, run: 4, mix: ['s', 'm'] }));
  });
  it('gewählt wird per Klick: die älteste weicht, die letzte bleibt', () => {
    const g = newGame();
    g.own = { druck: 1, s: 1, m: 1 };
    expect(toggleKind(g, 'aal')).toBe(false);
    toggleKind(g, 'b');
    expect(g.mix).toEqual(['s', 'm']);
    toggleKind(g, 's');
    expect(toggleKind(g, 'm')).toBe(false);
    expect(activeKinds(g)).toEqual(['m']);
    expect(stats(g).share_b).toBe(0);
    setMix(g, []);
    expect(activeKinds(g)).toEqual(['b', 's', 'm']);
  });
  it('eine neue Art nimmt sich einen freien Platz in der eigenen Mischung', () => {
    const g = newGame();
    Object.assign(g, { own: { druck: 1, s: 1 }, mix: ['s'], strom: 1e9 });
    expect(buy(g, 'm')).toBe(true);
    expect(g.mix).toEqual(['s', 'm']);
  });
  it('ist eine gewählte Art hier Heimart, rückt die neueste nach', () => {
    const g = lit();
    Object.assign(g, { own: { druck: 1, s: 1, m: 1, aal: 1 }, mix: ['b', 'aal'] });
    expect(activeKinds(g)).toEqual(['b', 'aal']);
    travel(g, 'hafen');
    expect(activeKinds(g)).toEqual(['b', 's', 'aal']);
  });
  it('ist der Kasten voll, macht der älteste Schalter Platz', () => {
    const g = lit();
    Object.assign(g, { strom: 1e9, own: { salz: 1 } });
    expect(buy(g, 'nach')).toBe(false);
    for (const id of ['kasten', 'nach', 'domino']) expect(buy(g, id)).toBe(true);
    expect(g.plugged).toEqual(['nach']);
    expect(plug(g, 'domino')).toBe(true);
    expect(g.plugged).toEqual(['domino']);
    expect(stats(g).relight).toBe(0);
    expect(deserialize(serialize(g))!.plugged).toEqual(['domino']);
  });
  it('Nachzünder zündet dort, wo die normale Kette endet', () => {
    const f = () => field(['n', 0, 0], ['n', 60, 0], ['n', 180, 0], ['n', 1900, 1900]);
    expect(fire(f(), base(), [], 0, 0).length).toBe(2);
    const c = fire(f(), { ...base(), relight: 2.5 }, [], 0, 0);
    expect(c.length).toBe(3);
    expect(c.popped[2]!.from).toMatchObject({ x: 60, y: 0, source: 'relight' });
  });
  it('Domino fängt kleiner an, wächst und hat einen Deckel', () => {
    const st = { ...base(), domino: 0.01 };
    const c = fire(field(...Array.from({ length: 70 }, (_, i): [Kind, number, number] => ['n', i * 45, 0])), st, [], 0, 0);
    const [first, last] = [c.popped[0]!, c.popped[69]!];
    expect(first.reach).toBeCloseTo(KINDS.n.blast * (st.dominoLow + 0.01));
    expect(last.reach).toBeCloseTo(KINDS.n.blast * st.dominoHigh);
  });
  it('ein Schalter wirkt nur eingesteckt', () => {
    SKILLS.probe = { name: 'Probe', text: '', branch: 'netz', cost: 1, switch: true, mul: { volt: 3 } };
    SKILLS.platz = { name: 'Platz', text: '', branch: 'netz', cost: 1, add: { slots: 1 } };
    const g = newGame();
    g.strom = 10;
    buy(g, 'probe');
    expect(stats(g).volt).toBe(1);
    expect(plug(g, 'probe')).toBe(false);
    buy(g, 'platz');
    expect(plug(g, 'probe')).toBe(true);
    expect(stats(g).volt).toBe(3);
    plug(g, 'probe');
    expect(stats(g).volt).toBe(1);
    delete SKILLS.probe;
    delete SKILLS.platz;
  });
});

describe('Bausteine für neue Inhalte', () => {
  /** Tauscht für einen Test das Verhalten einer Art aus. */
  const withKind = (k: Kind, change: object, run: () => void) => {
    const old = { ...KINDS[k] };
    Object.assign(KINDS[k], { onPop: undefined }, change);
    try { run(); } finally {
      for (const key of Object.keys(KINDS[k])) delete (KINDS[k] as unknown as Record<string, unknown>)[key];
      Object.assign(KINDS[k], old);
    }
  };
  it('Stockwerke: ein Teilchen platzt mehrmals, die Vorschau lässt den Zustand in Ruhe', () => {
    withKind('b', { onHit: (_: Chain, p: Particle) => (--p.data!.floors! > 0 ? 'stay' : 'pop') }, () => {
      const f = field(['b', 0, 0], ['n', 50, 0], ['n', 1500, 1500]);
      f.ps[0]!.data = { floors: 2 };
      expect(predict(f, base(), [], 0, 0).length).toBe(3);
      expect(f.ps[0]!.data.floors).toBe(2);
      expect(fire(f, base(), [], 0, 0).length).toBe(3);
      expect(f.ps[0]!.alive).toBe(false);
    });
  });
  it('Ladung: ein Teilchen schluckt Treffer und behält den Zustand', () => {
    withKind('b', { onHit: (_: Chain, p: Particle) => (++p.data!.load! >= 2 ? 'pop' : 'absorb') }, () => {
      const f = field(['b', 0, 0], ['n', 1500, 1500]);
      f.ps[0]!.data = { load: 0 };
      expect(fire(f, base(), [], 0, 0).length).toBe(0);
      expect(fire(f, base(), [], 0, 0).length).toBe(1);
    });
  });
  it('Nachschub in der Kette nimmt den Bonus fürs leere Feld nicht wieder weg', () => {
    withKind('b', { onPop: (c: Chain) => c.luck(() => { c.spawn(1900, 1900); }) }, () => {
      const f = field(['b', 0, 0], ['n', 50, 0]);
      const p = predict(f, base(), [], 0, 0);
      const c = fire(f, base(), [], 0, 0);
      expect(p.cleared).toBe(true);
      expect(c.sure).toBe(p.sure);
      expect(f.ps.some((q) => q.alive)).toBe(true);
    });
  });
  it('Doppelkombi wartet auf beide Teile und bleibt unbekannt ein Fragezeichen', () => {
    const old = { ...COMBOS.loch };
    // Für den Test wird das Schwarze Loch zur Doppelkombi aus zwei Feuerwerken gemacht.
    Object.assign(COMBOS.loch, { parts: undefined, combos: ['feuer'], finale: () => undefined });
    try {
      const f = () => field(['b', 0, 0], ['s', 50, 0], ['n', 1900, 1900], ['n', 1700, 1900]);
      expect(predict(f(), base(), ['feuer'], 0, 0).hasUnknown).toBe(true);
      expect(predict(f(), base(), ['feuer', 'loch'], 0, 0).hasUnknown).toBe(false);
      expect(fire(f(), base(), ['feuer'], 0, 0).fired).toEqual(['feuer', 'loch']);
    } finally { Object.assign(COMBOS.loch, old); }
  });
  it('Strecke: trifft der Reihe nach alles auf dem Weg, auch um die Ecke, und sonst nichts', () => {
    withKind('b', { onPop: (c: Chain, me: { x: number; y: number }) => { c.beam({ from: me, path: [me, { x: 500, y: 0 }, { x: 500, y: 400 }], width: 20, source: 'probe', speed: 900 }); } }, () => {
      const f = field(['b', 0, 0], ['n', 400, 10], ['n', 200, 0], ['n', 500, 300], ['n', 300, 90], ['n', 500, 600]);
      const c = fire(f, { ...base(), blast: 0.1 }, [], 0, 0);
      expect(c.popped.map((q) => q.p.id)).toEqual([0, 2, 1, 3]);
      expect(c.popped[3]!.from.way).toMatchObject([{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 300 }]);
    });
  });
  it('jede Art und jede Kombi kommt ohne Fehler durch', () => {
    for (const k of KIND_IDS) expect(fire(field([k, 100, 100], ['n', 150, 100]), base(), [], 100, 100).length).toBeGreaterThanOrEqual(2);
  });
});

describe('Zahlen', () => {
  it('bleiben lesbar', () => {
    expect([0, 1234.4, 999999, 1e6, 12345678, 999999999, 4.2e9, 1.5e13, 7e15].map(fmt)).toEqual(
      ['0', '1.234', '999.999', '1,00\u00a0Mio.', '12,3\u00a0Mio.', '999\u00a0Mio.', '4,20\u00a0Mrd.', '15,0\u00a0Bio.', '7,00\u00a0Brd.'],
    );
  });
});

describe('Karussell', () => {
  it('trifft, was auf dem Ring liegt, der Reihe nach, und sonst nichts', () => {
    const at = (kind: Kind, x: number, y: number, id: number) => ({ id, kind, x, y, alive: true, due: false });
    const st = stats({ own: { s: 1, m: 1 } });
    const r = st.karuRadius;
    const far = 1000;
    // Splitter und Magnet nebeneinander, dazu drei Lampen auf dem Ring und eine weit draußen.
    const ps = [at('s', far, far, 1), at('m', far + 30, far, 2), at('n', far + 15 + r, far, 3), at('n', far + 15 - r, far, 4), at('n', far + 15, far + r, 5), at('n', far + 15 + r * 2.2, far, 6)];
    const f = { w: 3000, h: 3000, clusters: [], nextId: 99, turn: 1, quarter: 'altstadt' as const, zones: [], ps };
    const c = predict(f, { ...st, shards: 0, magnetCount: 0 }, ['karu'], far, far);
    expect(c.fired).toEqual(['karu']);
    expect(c.popped.map((q) => q.p.id).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(c.popped.filter((q) => q.from.source === 'karu').every((q) => q.from.loose)).toBe(true);
  });
});

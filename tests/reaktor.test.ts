import { describe, expect, it } from 'vitest';
import { COMBOS, QUARTERS, type Kind } from '../src/content';
import { fire, predict } from '../src/core/chain';
import { refill, type Field } from '../src/core/field';
import { makeRng } from '../src/core/rng';
import type { Stats } from '../src/core/game';
import { BASE, REAKTOR } from '../src/data/balance';

const luckless = () => 0.999;
const base = (more: Partial<Stats> = {}): Stats => ({ ...BASE, ...more });
type Row = [Kind, number, number];
/** Feld mit Kern in der Mitte. Ein Teilchen weit weg, damit es nie leer wird. charge = Ladung des Kerns. */
const site = (st: Stats, charge: number, ...ps: Row[]): Field => {
  const zones = QUARTERS.reaktor.field!.zones!(st, 3000, 3000, luckless);
  (zones[0]!.data as { n: number }).n = charge;
  return {
    w: 3000, h: 3000, clusters: [], nextId: 900, quarter: 'reaktor', turn: 0, zones,
    ps: [...ps, ['n', 2990, 2990] as Row].map(([kind, x, y], id) => ({ id, kind, x, y, alive: true, due: false })),
  };
};
const line = (n: number, x = 300, y = 300): Row[] => Array.from({ length: n }, (_, i) => ['n', x + i * 45, y]);
const charge = (f: Field) => (f.zones[0]!.data as { n: number }).n;

describe('Reaktor', () => {
  it('der Kern sammelt, zündet am Ende der Kette und behält den Rest', () => {
    const st = base({ coreNeed: 12, coreGain: 3 });
    const far: Row = ['n', 1500, 1650];
    const quiet = site(st, 0, ...line(5), far);
    fire(quiet, st, [], 300, 300, luckless);
    expect(charge(quiet)).toBe(5);
    const f = site(st, 9, ...line(5), far);
    const p = predict(f, st, [], 300, 300);
    expect(charge(f)).toBe(9);
    const c = fire(f, st, [], 300, 300, luckless);
    // 9 + 5 zündet bei 12, dazu das eine, das der Kern trifft.
    expect([c.length, charge(f)]).toEqual([6, 3]);
    expect(c.said.filter((s) => s.name === 'kernladen').length).toBe(1);
    expect([p.length, p.sure]).toEqual([c.length, c.sure]);
    expect(c.strom).toBeGreaterThan(fire(site(st, 0, ...line(5), far), st, [], 300, 300, luckless).strom * 2);
  });
  it('machen erst die Kombis den Kern voll, zündet er danach, und zwar einmal', () => {
    const st = base({ coreNeed: 30 });
    const ids = Object.keys(COMBOS) as (keyof typeof COMBOS)[];
    const kinds: Kind[] = ['n', 'n', 'n', 'b', 's', 'm', 'zwil'];
    let late = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const rng = makeRng(seed);
      const f = site(st, 8, ...Array.from({ length: 70 }, (): Row => [kinds[Math.floor(rng() * kinds.length)]!, 200 + rng() * 900, 200 + rng() * 900]));
      // Jede zweite Kette mit unbekannten Kombis: Sie dürfen das Versprochene nie wegnehmen.
      const known = seed % 2 ? ids : ids.filter(() => rng() < 0.5);
      const least = predict(f, st, known, 650, 650);
      const c = fire(f, st, known, 650, 650, luckless);
      const shots = c.said.filter((q) => q.name === 'kernladen').length;
      expect(shots).toBe(8 + c.length >= 30 ? 1 : 0);
      expect(least.sure).toBeLessThanOrEqual(c.sure);
      expect(least.length).toBeLessThanOrEqual(c.length);
      if (shots && c.acts.length) late++;
    }
    expect(late).toBeGreaterThan(5);
  });
  it('der Kern zündet höchstens so oft, wie der Skill es erlaubt', () => {
    const shots = (coreTimes: number) => {
      const st = base({ coreNeed: 10, coreTimes });
      const ring: Row[] = Array.from({ length: 30 }, (_, i) => ['n', 1500 + 140 * Math.cos(i / 4.8), 1500 + 140 * Math.sin(i / 4.8)]);
      return fire(site(st, 5, ...line(5), ...ring), st, [], 300, 300, luckless).said.filter((s) => s.name === 'kernladen').length;
    };
    expect([shots(1), shots(2)]).toEqual([1, 2]);
  });
  it('Spalter zerfällt in neue Teilchen, und die Vorschau kennt sie', () => {
    const st = base({ fission: 3 });
    const f = () => site(st, 0, ['spalt', 500, 500], ['n', 580, 500]);
    const c = fire(f(), st, [], 500, 500, luckless);
    expect(c.spawned.length).toBe(3);
    const p = predict(f(), st, [], 500, 500);
    expect([p.length, p.sure]).toEqual([c.length, c.sure]);
  });
  it('Neue Teilchen zerfallen einmal weiter, dann ist Schluss', () => {
    const born = (grand: number) => { const st = base({ fission: 3, grand, coreNeed: 10, coreBlast: 2000 }); return fire(site(st, 9, ['spalt', 500, 500]), st, [], 500, 500, luckless).spawned.length; };
    expect(born(1)).toBeGreaterThan(born(0));
    expect(born(1)).toBeLessThanOrEqual(3 + 3);
  });
  it('Enkel: Übrige Teilchen aus Spaltern nehmen dem Nachschub keinen Platz weg', () => {
    const size = (spare: number) => {
      const st = base({ hand: 40, spare });
      const f = { ...site(st, 0, ...line(30)), clusters: [{ x: 1500, y: 700 }] };
      f.ps.slice(0, 10).forEach((p) => { p.data = { spalt: 1 }; });
      refill(f, st, makeRng(3));
      return f.ps.length;
    };
    expect([size(0), size(6), size(35)]).toEqual([40, 46, 50]);
  });
  it('Zweite Zündung: Beim zweiten Mal reicht weniger Ladung', () => {
    const shots = (coreAgain: number) => {
      const st = base({ coreNeed: 30, coreTimes: 2, coreAgain });
      const ring: Row[] = Array.from({ length: 14 }, (_, i) => ['n', 1500 + 140 * Math.cos(i / 2.2), 1500 + 140 * Math.sin(i / 2.2)]);
      return fire(site(st, 25, ...line(5), ...ring), st, [], 300, 300, luckless).said.filter((s) => s.name === 'kernladen').length;
    };
    expect([shots(1), shots(0.35)]).toEqual([1, 2]);
  });
  it('Kernspaltung verdoppelt Teilchen ringsum', () => {
    const st = base({ splitCount: 4 });
    const c = fire(site(st, 0, ['spalt', 500, 500], ['b', 550, 500], ...line(6, 900, 500)), st, ['kspalt'], 500, 500, luckless);
    const own = fire(site(st, 0, ['spalt', 500, 500], ['b', 550, 500], ...line(6, 900, 500)), { ...st, splitCount: 0 }, ['kspalt'], 500, 500, luckless);
    expect(c.fired).toContain('kspalt');
    expect(c.spawned.length).toBe(own.spawned.length + 4);
  });
  it('Zweite Sonne: Nachschub und zweiter Schein stehen nicht in der Vorschau', () => {
    const st = base({ hand: 40 });
    const [a, b] = COMBOS.sonne.parts as readonly Kind[] as [Kind, Kind];
    const f = () => site(st, 0, [a, 500, 500], [b, 550, 500], ...line(4, 700, 500));
    const p = predict(f(), st, ['sonne'], 500, 500);
    const c = fire(f(), st, ['sonne'], 500, 500, luckless);
    expect(c.fired).toContain('sonne');
    expect(c.spawned.length).toBeGreaterThan(20);
    expect(c.strom).toBeGreaterThanOrEqual(p.sure);
    expect(c.sure).toBeGreaterThan(p.sure);
  });
  it('Sturmflut räumt eine Zeile und eine Spalte', () => {
    const st = base();
    const cross: Row[] = [['n', 2500, 500], ['n', 500, 2500], ['n', 2500, 2500]];
    const c = fire(site(st, 0, ['aal', 500, 500], ['b', 550, 500], ['pfeil', 600, 500], ['b', 640, 500], ...cross), st, ['flut', 'walze', 'sturm'], 520, 500, luckless);
    expect(c.fired).toContain('sturm');
    expect(c.popped.some((q) => q.x === 2500 && q.y === 2500)).toBe(false);
  });
  it('Dauerfeuer wiederholt jedes Finale einmal und endet', () => {
    const st = base();
    const parts: Row[] = [['disco', 500, 500], ['zwil', 550, 500], ['aal', 590, 500], ['akku', 630, 500], ['s', 600, 540], ['b', 640, 540]];
    const known = ['zug', 'kurz', 'feuer', 'dauer'] as const;
    const c = fire(site(st, 0, ...parts, ...Array.from({ length: 60 }, (_, i): Row => ['n', 300 + (i % 10) * 90, 800 + Math.floor(i / 10) * 90])), st, [...known], 560, 510, luckless);
    expect(c.fired).toContain('dauer');
    // Dauerfeuer selbst, Zugabe und andere Doppelkombis kommen nicht noch einmal.
    const again = c.said.filter((s) => s.name === 'encore').length;
    const before = c.acts.slice(0, c.acts.findIndex((a) => a.combo.id === 'dauer')).filter(({ combo: { id } }) => !COMBOS[id].combos && !COMBOS[id].late);
    expect(before.length).toBe(2);
    expect(again).toBe(before.length + 1);
  });
  it('späte Glieder zählen mehr, mit Kritischer Masse doppelt', () => {
    const strom = (more: Partial<Stats>) => { const st = base({ coreNeed: 999, ...more }); return fire(site(st, 0, ...line(58)), st, [], 300, 300, luckless).strom; };
    expect(strom({ critical: 2, criticalFrom: 50 })).toBeGreaterThan(strom({}));
  });
  it('das Feld lässt dem Kern Platz', () => {
    expect(QUARTERS.reaktor.field!.zones!(base(), 800, 500, luckless)[0]!.solid).toBe(REAKTOR.coreBody);
    // Auf einem großen Feld wächst er mit, sonst wäre er spät nur ein Punkt.
    expect(QUARTERS.reaktor.field!.zones!(base(), 6500, 3600, luckless)[0]!.solid).toBe(Math.round(3600 * REAKTOR.coreShare));
  });
});

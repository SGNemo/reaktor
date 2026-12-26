import { describe, expect, it } from 'vitest';
import { QUARTERS, type Kind } from '../src/content';
import { fire, predict } from '../src/core/chain';
import { makeField, refill, type Field } from '../src/core/field';
import { stats, type Stats } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { BASE, SKILL_NUMBERS } from '../src/data/balance';

const luckless = () => 0.999;
const base = (more: Partial<Stats> = {}): Stats => ({ ...BASE, ...more });
/** Feld mit einem Kessel bei 0|0. Zwei Teilchen weit weg, damit es nie leer wird. */
const works = (druck: number, ...ps: [Kind, number, number, number?][]): Field => ({
  w: 3000, h: 3000, clusters: [], nextId: 90, quarter: 'fabrik', turn: 0,
  zones: [{ id: 0, x: 0, y: 0, r: 120, data: { druck, need: 8, knall: 0, reach: 190 } }],
  ps: [...ps, ['n', 2800, 2800] as const].map(([kind, x, y, ladung], id) => ({ id, kind, x, y, alive: true, due: false, ...(ladung === undefined ? {} : { data: { ladung, max: 5 } }) })),
} as Field);

describe('Fabrik', () => {
  it('Wünsche zählen Kessel, volle Akkus und Sonderarten', () => {
    const st = base();
    const got = (f: Field, x: number, y: number) => { const c = fire(f, st, [], x, y, luckless); return QUARTERS.fabrik.wishes.map((w) => w.count(c)); };
    expect(got(works(7, ['n', 60, 0]), 60, 0)).toEqual([1, 1, 0, 1, 0]);
    expect(got(works(0, ['akku', 1000, 1000, st.chargeMax], ['b', 1040, 1000]), 1000, 1000)).toEqual([0, 2, 1, 0, 2]);
    expect(got(works(0, ['akku', 1000, 1000, st.chargeMax - 1]), 1000, 1000)[2]).toBe(0);
  });
  it('füllt den Kessel, lässt ihn knallen und fängt wieder bei 0 an', () => {
    // Ein Teilchen fehlt noch. Das zweite liegt außerhalb jeder normalen Explosion, aber in Reichweite des Knalls.
    const shot = (druck: number) => { const f = works(druck, ['n', 100, 0], ['n', -185, 0]); return { f, c: fire(f, base(), [], 100, 0, luckless) }; };
    expect(shot(5).c.length).toBe(1);
    expect(shot(5).f.zones[0]!.data!.druck).toBe(6);
    const { f, c } = shot(7);
    expect(c.length).toBe(2);
    expect(f.zones[0]!.data).toMatchObject({ druck: 0, knall: 1 });
  });
  it('behält den Druck zwischen den Funken, und die Vorschau rührt ihn nicht an', () => {
    const f = works(3, ['n', 60, 0]);
    expect(predict(f, base(), [], 60, 0).zones[0]!.data!.druck).toBe(4);
    expect(f.zones[0]!.data!.druck).toBe(3);
    fire(f, base(), [], 60, 0, luckless);
    refill(f, base({ hand: 1 }), makeRng(1));
    expect(f.zones[0]!.data!.druck).toBe(4);
  });
  it('legt kein Teilchen auf einen Kessel, und der erste startet mit dem Geschenk halb voll', () => {
    const st = { ...stats({ own: { feld: 1 }, quarter: 'fabrik' }), boilerStart: 0.5 };
    for (let seed = 0; seed < 20; seed++) {
      const w = Math.sqrt(st.area * 1.7);
      const f = makeField(st, w, st.area / w, makeRng(seed), 'fabrik');
      expect(f.zones).toHaveLength(st.boilers);
      expect(f.zones.map((z) => z.data!.druck)).toEqual([4, 0, 0]);
      for (const z of f.zones) for (const p of f.ps) expect(Math.hypot(z.x - p.x, z.y - p.y)).toBeGreaterThan(z.solid!);
    }
  });
  it('lädt Akkus auf, solange sie liegen, und Ladung bringt Strom', () => {
    const f = works(0, ['akku', 1000, 1000, 0]);
    const st = base({ hand: 2 });
    for (let i = 0; i < 9; i++) refill(f, st, makeRng(i));
    expect(f.ps.find((p) => p.kind === 'akku')!.data!.ladung).toBe(st.chargeMax);
    const strom = (ladung: number) => fire(works(0, ['akku', 1000, 1000, ladung]), st, [], 1000, 1000, luckless).strom;
    expect(strom(3)).toBe(strom(0) * (1 + 3 * st.chargeWorth));
  });
  it('zündet beide Kombis, die eine weiter mit Ladung, die andere nur in Sonderarten', () => {
    // Vier Lampen gleich daneben, damit sie nicht weiter ausholt als nötig.
    const nova = (ladung: number) => fire(works(0, ['akku', 1000, 1000, ladung], ['b', 1050, 1000], ['n', 1025, 1235], ['n', 1000, 850], ['n', 1050, 850], ['n', 1000, 1150], ['n', 1050, 1150]), base(), ['super'], 1000, 1000, luckless).length;
    expect([nova(0), nova(5)]).toEqual([6, 7]);
    const c = fire(works(0, ['akku', 1000, 1000, 0], ['aal', 1045, 1000], ['n', 1020, 1200], ['b', 1700, 1000], ['s', 1000, 1800]), base({ eelJumps: 0 }), ['kurz'], 1000, 1000, luckless);
    expect(c.popped.filter((q) => q.from.source === 'kurz').map((q) => q.p.kind).sort()).toEqual(['b', 's']);
  });
  it('Schalter und Rausch wirken nur, wenn sie da sind', () => {
    const own = { b: 1, s: 1, m: 1, aal: 1, spez: 1, beben: 1 };
    const share = (plugged: string[]) => stats({ own, plugged, mix: ['s', 'm'] }).share_s;
    expect(share(['spez'])).toBeCloseTo(share([]) * SKILL_NUMBERS.spez.set.focus[0]!);
    const row = () => works(0, ...Array.from({ length: 9 }, (_, i): [Kind, number, number] => ['n', 500 + i * 50, 500]));
    expect(fire(row(), base(), [], 500, 500, luckless).popped[7]!.reach).toBe(58);
    expect(fire(row(), base({ quake: 0.8 }), [], 500, 500, luckless).popped[7]!.reach).toBeCloseTo(58 * 1.8);
    const mult = (rush: number) => fire(works(0, ['akku', 1000, 1000, 0], ['b', 1050, 1000]), base({ rush }), ['super'], 1000, 1000, luckless).mult;
    expect([mult(0), mult(0.2)]).toEqual([1, 1.2]);
  });
});

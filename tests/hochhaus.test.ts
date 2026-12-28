import { describe, expect, it } from 'vitest';
import { COMBO_IDS, KIND_IDS, QUARTERS, SKILLS, type ComboId, type Kind } from '../src/content';
import { fire, predict } from '../src/core/chain';
import { makeField, refill, type Field } from '../src/core/field';
import { maxLevel, stats, type Stats } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { record } from '../src/view/replay';
import { BASE } from '../src/data/balance';

const luckless = () => 0.999;
const base = (more: Partial<Stats> = {}): Stats => ({ ...BASE, ...more });
type Put = [Kind, number, number, Record<string, number>?];
/** Leeres Feld mit genau diesen Teilchen und einem weit weg, damit es nie leer wird. */
const field = (...ps: Put[]): Field => ({
  w: 4000, h: 4000, clusters: [], nextId: 90, quarter: 'hochhaus', turn: 1, zones: [],
  ps: [...ps, ['n', 3900, 3900] as Put].map(([kind, x, y, data], id) => ({ id, kind, x, y, alive: true, due: false, ...(data ? { data } : {}) })),
});
const shot = (f: Field, st = base(), known: ComboId[] = []) => fire(f, st, known, f.ps[0]!.x, f.ps[0]!.y, luckless);

describe('Türme', () => {
  it('verlieren pro Treffer ein Stockwerk, zählen es als Glied und bleiben stehen', () => {
    const f = field(['turm', 0, 0, { floors: 3 }]);
    expect(shot(f).length).toBe(1);
    expect(f.ps[0]).toMatchObject({ alive: true, due: false, data: { floors: 2 } });
    shot(f);
    expect(shot(f).popped[0]!.stays).toBeUndefined();
    expect(f.ps[0]!.alive).toBe(false);
  });
  it('das nächste Stockwerk braucht eine kurze Pause', () => {
    // Der direkte Nachbar platzt zu früh, erst der übernächste trifft den Turm noch einmal.
    expect(shot(field(['turm', 0, 0, { floors: 2 }], ['n', 60, 0])).length).toBe(2);
    expect(shot(field(['turm', 0, 0, { floors: 2 }], ['n', 60, 0], ['n', 50, 45])).popped.filter((q) => q.p.kind === 'turm')).toHaveLength(1);
    expect(shot(field(['turm', 0, 0, { floors: 2 }], ['n', 60, 0], ['n', 110, 30], ['b', 60, 64])).popped.filter((q) => q.p.kind === 'turm')).toHaveLength(2);
  });
  it('es stehen immer genug im Feld, angefangene bleiben', () => {
    const st = stats({ own: { turm: 2 }, quarter: 'hochhaus' });
    const rng = makeRng(4);
    const f = makeField(st, 1500, 900, rng, 'hochhaus');
    for (let i = 0; i < 20; i++) {
      expect(f.ps.filter((p) => p.kind === 'turm')).toHaveLength(st.towers);
      expect(f.ps.some((p) => p.kind === 'ant')).toBe(true);
      const at = f.ps[Math.floor(rng() * f.ps.length)]!;
      fire(f, st, [], at.x, at.y, rng);
      refill(f, st, rng);
      for (const p of f.ps) if (p.kind === 'turm') expect(p.data!.floors).toBeGreaterThan(0);
    }
  });
  it('lassen sich nicht wegziehen, solange etwas stehen bleibt', () => {
    const f = field(['m', 0, 0], ['turm', 150, 0, { floors: 2 }]);
    shot(f);
    expect(f.ps[1]).toMatchObject({ x: 150, alive: true, data: { floors: 1 } });
  });
  it('Einsturz: Nur das letzte Stockwerk reicht so weit wie ein Brocken', () => {
    const st = base({ collapse: 1 });
    expect(shot(field(['turm', 0, 0, { floors: 2 }]), st).popped[0]!.reach).toBeCloseTo(58);
    expect(shot(field(['turm', 0, 0, { floors: 1 }]), st).popped[0]!.reach).toBeCloseTo(112);
  });
  it('platzen im Ablauf nacheinander, jedes Stockwerk mit eigenem Moment', () => {
    const f = field(['turm', 0, 0, { floors: 2 }], ['n', 60, 0], ['n', 110, 30], ['b', 60, 64]);
    const r = record({ field: f, stats: base(), known: [], x: 0, y: 0, rng: luckless });
    const mine = r.nodes.filter((n) => n.q.p.kind === 'turm');
    expect(mine.map((n) => !!n.q.stays)).toEqual([true, false]);
    expect(mine[1]!.start).toBeGreaterThan(mine[0]!.hit);
    expect(r.moments.filter((m) => m.kind === 'state').map((m) => m.data.floors)).toEqual([1, 0]);
  });
});

describe('Antenne', () => {
  const pair = (st = base(), n = 1) => shot(field(['ant', 0, 0], ...(n > 1 ? [['ant', 30, 0] as Put] : []), ['n', 45, 0]), st);
  it('verdoppelt alles, was nach ihr in Reichweite platzt', () => {
    expect(pair().strom).toBe(1 + 2 * 2);
    expect(shot(field(['n', 0, 0], ['ant', 50, 0])).strom).toBe(1 + 2);
    expect(QUARTERS.hochhaus.wishes[1]!.count(pair())).toBe(1);
  });
  it('mehrere Antennen verstärken sich nur, wenn antennaStack es erlaubt', () => {
    expect(pair(base(), 2).strom).toBe(1 + 2 * 2 + 3 * 2);
    expect(pair(base({ antennaStack: 3 }), 2).strom).toBe(1 + 2 * 2 + 3 * 3);
  });
});

describe('Kombis der Hochhäuser', () => {
  it('Satellit schlägt dort ein, wo am meisten übrig ist', () => {
    const f = field(['ant', 0, 0], ['m', 50, 0], ['n', 1000, 1000], ['n', 2000, 2000], ['n', 2050, 2000], ['n', 2000, 2050]);
    const c = shot(f, base({ satellites: 1, magnetCount: 0 }));
    expect(c.fired).toEqual(['satel']);
    expect(f.ps.map((p) => p.alive)).toEqual([false, false, true, false, false, false, true]);
  });
  it('Volllast macht Akkus voll und den Rest der Kette wertvoller', () => {
    const f = field(['ant', 0, 0], ['akku', 50, 0, { ladung: 0, max: 3 }], ['n', 140, 0], ['akku', 900, 900, { ladung: 0, max: 3 }]);
    const c = shot(f, base({ antennaFactor: 1 }));
    expect(c.fired).toEqual(['voll2']);
    expect(c.mult).toBeCloseTo(1.5);
    expect(f.ps[3]!.data!.ladung).toBe(BASE.chargeMax);
    expect(c.popped[2]).toMatchObject({ order: 3, strom: Math.round(3 * 1.5) });
  });
  it('Urknall kommt nur nach Feuerwerk und Schwarzem Loch und saugt aus 500 alles an', () => {
    const f = () => field(['b', 0, 0], ['s', 50, 0], ['m', 0, 50], ['n', 420, 0], ['n', 0, 450], ['n', 1500, 0]);
    const st = base({ shards: 0, rockets: 0, holeCount: 0, magnetCount: 0, bangRockets: 0, karuRings: 0 });
    const known = COMBO_IDS.filter((id) => id !== 'urknall');
    expect(predict(f(), st, known, 0, 0).hasUnknown).toBe(true);
    const g = f();
    const c = shot(g, st, known);
    expect(c.fired).toContain('urknall');
    expect(g.ps.map((p) => p.alive)).toEqual([false, false, false, false, false, true, true]);
    expect(shot(field(['b', 0, 0], ['s', 50, 0], ['n', 420, 0]), st).fired).not.toContain('urknall');
    expect(shot({ ...f(), quarter: 'fabrik' }, st).fired).not.toContain('urknall');
  });
  it('Großes Finale: Die zweite verschiedene Kombi bringt ihren Bonus doppelt', () => {
    const f = () => field(['b', 0, 0], ['s', 50, 0], ['m', 0, 50]);
    const st = base({ shards: 0, rockets: 0, holeCount: 0, magnetCount: 0, karuRings: 0, bangRockets: 0 });
    // Drei einzelne Kombis und der Urknall bei Kettenlänge 3: 0 + 1 + 2 und 3-mal der Bonus obendrauf.
    expect(shot(f(), { ...st, encore: 1 }).sure - shot(f(), st).sure).toBe(3 * (5 * 1 + 5 * 2 + 15 * 3));
  });
});

describe('Meister-Skills für ältere Arten', () => {
  it('Drillinge: jeder Zwilling bringt zwei Partner mit, und alle platzen zusammen', () => {
    const st = stats({ own: { zwil: 1, zwil_x: 1 }, quarter: 'hochhaus' });
    const f = makeField(st, 1500, 900, makeRng(8), 'hochhaus');
    const all = f.ps.filter((p) => p.kind === 'zwil');
    expect(all.length % 3).toBe(0);
    const c = fire(f, { ...st, blast: 0.01 }, [], all[0]!.x, all[0]!.y, luckless);
    expect(c.popped.filter((q) => q.p.kind === 'zwil').length).toBeGreaterThanOrEqual(3);
  });
  it('Gabelung: Am letzten Ziel springt der Strom in zwei Richtungen weiter', () => {
    const f = () => field(['aal', 0, 0], ...Array.from({ length: 9 }, (_, i): Put => ['n', 300 + i * 200, 0]));
    expect(shot(f(), base({ eelJumps: 2 })).length).toBe(3);
    expect(shot(f(), base({ eelJumps: 2, eelFork: 2 })).length).toBe(7);
  });
});

it('Hochhäuser: Die Vorschau stimmt auch voll ausgebaut mit allen Schaltern', () => {
  const rng = makeRng(77);
  const own = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, maxLevel(id)]));
  const fired = new Set<string>();
  // Der Urknall ist selten: weitersuchen, bis jede Kombi dabei war.
  const all = () => ['satel', 'voll2', 'urknall'].every((id) => fired.has(id));
  for (let i = 0; i < 120 || (!all() && i < 900); i++) {
    const known = COMBO_IDS.filter(() => rng() < 0.6);
    const st = stats({ own, quarter: 'hochhaus', plugged: Object.keys(SKILLS).filter((id) => SKILLS[id]!.switch && rng() < 0.3), mix: ['ant', ...KIND_IDS.filter((k) => k !== 'ant' && rng() < 0.55)] });
    const f = makeField(st, Math.sqrt(st.area * 1.7), Math.sqrt(st.area / 1.7), rng, 'hochhaus');
    for (let k = 0; k < 5; k++) {
      const [x, y] = [rng() * f.w, rng() * f.h];
      const p = predict(f, st, known, x, y);
      const c = fire(f, st, known, x, y, rng);
      c.fired.forEach((id) => fired.add(id));
      expect(c.sure).toBeGreaterThanOrEqual(p.sure);
      expect(c.length).toBeGreaterThanOrEqual(p.length);
      refill(f, st, rng);
    }
  }
  for (const id of ['satel', 'voll2', 'urknall']) expect(fired).toContain(id);
}, 60_000);

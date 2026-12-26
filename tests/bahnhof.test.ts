import { describe, expect, it } from 'vitest';
import { type ComboId, type Kind } from '../src/content';
import type { Tram } from '../src/content/bahnhof';
import { fire as shot, predict } from '../src/core/chain';
import { makeField, refill, type Field, type Particle } from '../src/core/field';
import { stats, type Stats } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { BASE } from '../src/data/balance';
import { RIDE, record } from '../src/view/replay';

/** Ein Gleis quer bei y = 500, eins senkrecht bei x = 1000. */
const station = (...ps: [Kind, number, number][]): Field => ({
  ...makeField({ ...BASE, hand: 0 }, 2000, 1000, makeRng(1), 'bahnhof'), nextId: ps.length,
  zones: [{ id: 0, x: 0, y: 500, x2: 2000, y2: 500, r: 28 }, { id: 1, x: 1000, y: 0, x2: 1000, y2: 1000, r: 28 }],
  ps: ps.map(([kind, x, y], id): Particle => ({ id, kind, x, y, alive: true, due: false })),
});
/** Winzige Explosionen, damit nur die Regel trifft. */
const small = (more: Partial<Stats> = {}): Stats => ({ ...BASE, blast: 0.05, tramRange: 180, ...more });
const fire = (f: Field, st: Stats, x: number, y: number, known: ComboId[] = []) => shot(f, st, known, x, y, () => 0.999);
const ids = (c: { popped: { p: { id: number } }[] }) => c.popped.map((q) => q.p.id).sort((a, b) => a - b);

describe('Bahn', () => {
  it('fährt von dort in beide Richtungen und trifft nur, was auf dem Gleis in Reichweite liegt', () => {
    const c = fire(station(['n', 400, 500], ['n', 250, 510], ['n', 560, 480], ['n', 640, 500], ['n', 450, 640]), small(), 400, 500);
    expect(ids(c)).toEqual([0, 1, 2]);
  });
  it('fährt jedes Gleis nur einmal, mit Dichtem Takt zweimal', () => {
    const f = () => station(['n', 200, 500], ['n', 360, 500], ['n', 520, 500], ['n', 680, 500], ['n', 1500, 900]);
    expect(fire(f(), small(), 200, 500).length).toBe(2);
    expect(fire(f(), small({ trams: 2 }), 200, 500).length).toBe(3);
  });
  it('springt an der Kreuzung aufs andere Gleis', () => {
    const c = fire(station(['n', 860, 500], ['n', 1000, 500], ['n', 1000, 350], ['n', 1000, 640], ['n', 1500, 900]), small(), 860, 500);
    expect(ids(c)).toEqual([0, 1, 2, 3]);
  });
  it('wartet im Depot, wenn nichts auf der Strecke liegt', () => {
    const c = fire(station(['n', 200, 500], ['n', 1500, 900]), small(), 200, 500);
    expect(c.said.some((s) => s.name === 'bahn')).toBe(false);
  });
  it('platzt im Bild erst, wenn der Zug da ist: von nah nach fern', () => {
    const r = record({ field: station(['n', 400, 500], ['n', 480, 500], ['n', 570, 500], ['n', 1500, 900]), stats: small(), known: [], x: 400, y: 500, rng: () => 0.999 }, () => 0.8);
    const tram = r.moments.find((m) => m.kind === 'special')!;
    const hits = r.nodes.slice(1).map((n) => (n.hit - tram.t) / 0.8);
    [80 / 180, 170 / 180].forEach((share, i) => expect(hits[i]).toBeCloseTo(RIDE.from + (RIDE.to - RIDE.from) * share, 5));
    const { paths } = (tram as { data: Tram }).data;
    expect(paths).toEqual([[{ x: 400, y: 500 }, { x: 220, y: 500 }], [{ x: 400, y: 500 }, { x: 580, y: 500 }]]);
  });
});

describe('Pfeil', () => {
  it('fliegt weg von dem, was ihn gezündet hat', () => {
    const c = fire(station(['pfeil', 330, 200], ['n', 480, 200], ['n', 180, 200], ['n', 330, 50]), small(), 300, 200);
    expect(ids(c)).toEqual([0, 1]);
  });
  it('prallt nur als Querschläger am Rand ab', () => {
    const f = () => station(['pfeil', 200, 100], ['n', 400, 100], ['n', 1500, 900]);
    // Der Funke sitzt rechts, der Pfeil fliegt nach links gegen den Rand und zurück.
    expect(fire(f(), small({ arrowRange: 420 }), 230, 100).length).toBe(1);
    expect(fire(f(), small({ arrowRange: 420, arrowBounce: 1 }), 230, 100).length).toBe(2);
  });
});

describe('Kombis im Bahnhof', () => {
  it('die Walze rollt in Flugrichtung bis zum Rand', () => {
    const f = () => station(['pfeil', 330, 200], ['b', 370, 215], ['n', 900, 240], ['n', 1900, 170], ['n', 1400, 210], ['n', 1600, 200], ['n', 100, 200], ['n', 900, 330]);
    const c = fire(f(), small(), 300, 200, ['walze']);
    expect(ids(c)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(predict(f(), small(), [], 300, 200).hasUnknown).toBe(true);
  });
  it('die Windrose trifft in acht Richtungen, aber nichts dazwischen', () => {
    // Das Paar liegt um (500, 200). Die Geschosse des Splitters fehlen hier.
    const f = station(['pfeil', 500, 200], ['s', 520, 200], ['n', 510, 420], ['n', 730, 420], ['n', 600, 420], ['n', 1600, 900]);
    expect(ids(fire(f, small({ shards: 0, arrowRange: 60 }), 500, 185, ['wind']))).toEqual([0, 1, 2, 3]);
  });
});

describe('Skills im Bahnhof', () => {
  it('Großer Knall halbiert die Funken und rundet auf', () => {
    const own = { kasten: 1, knall: 1, funke: 1, funke7: 1 };
    expect(stats({ own, plugged: ['knall'] }).sparks).toBe(4);
    expect(stats({ own }).sparks).toBe(7);
  });
  it('Durchschuss trifft auch, was hinter dem Ziel liegt, und jedes Teilchen nur einmal', () => {
    const f = () => station(['s', 300, 200], ['n', 420, 200], ['n', 560, 205], ['n', 900, 200], ['n', 300, 700]);
    expect(ids(fire(f(), small({ shards: 1 }), 300, 200))).toEqual([0, 1]);
    expect(ids(fire(f(), small({ shards: 1, pierce: 200 }), 300, 200))).toEqual([0, 1, 2]);
  });
  it('das Wahrzeichen legt nach jeder Kette eins mehr nach, bis fünf über voll', () => {
    const st = { ...stats({ own: {}, quarter: 'bahnhof' }), overfill: 1 };
    const f = makeField(st, 1200, 700, makeRng(3), 'bahnhof');
    const full = f.ps.length;
    const seen = Array.from({ length: 7 }, () => { refill(f, st, makeRng(4)); return f.ps.length - full; });
    expect(seen).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });
});

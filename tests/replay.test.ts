import { describe, expect, it } from 'vitest';
import { Chain } from '../src/core/chain';
import { makeField } from '../src/core/field';
import { newGame, stats } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { linksOf, record } from '../src/view/replay';
import { layWires } from '../src/view/wiring';

/** Volles Spiel mit allem, was der Baum hat, und beiden Kombis. */
const st = stats({ ...newGame(), own: { druck: 1, kerze: 1, feld: 1, s: 1, m: 1, funke: 1, brock: 1, volt: 1 } });
const chains = Array.from({ length: 60 }, (_, seed) => {
  const shot = () => {
    const rng = makeRng(seed + 1);
    const f = makeField(st, 1200, 640, rng);
    const at = f.ps[seed % f.ps.length]!;
    return { f, options: { particles: f.ps, stats: st, known: [], x: at.x, y: at.y, rng } };
  };
  const plain = new Chain(shot().options);
  plain.advance();
  const { f, options } = shot();
  const stage = f.ps.map((p) => ({ x: p.x, y: p.y }));
  return { plain, stage, replay: record(options) };
});

describe('Ablauf in Wellen', () => {
  it('ändert das Ergebnis nicht', () => {
    for (const { plain, replay } of chains) {
      expect(replay.chain.strom).toBe(plain.strom);
      expect(replay.nodes.map((n) => n.q.p.id)).toEqual(plain.popped.map((q) => q.p.id));
    }
  });
  it('zeigt jedes Teilchen einmal und immer erst nach seinem Auslöser', () => {
    expect(Math.max(...chains.map((c) => c.replay.nodes.length))).toBeGreaterThan(30);
    expect(chains.some((c) => c.replay.chain.fired.length)).toBe(true);
    for (const { replay } of chains) {
      expect(replay.moments.filter((m) => m.kind === 'pop')).toHaveLength(replay.nodes.length);
      for (const n of replay.nodes) {
        expect(n.hit).toBeGreaterThan(n.start);
        if (n.parent) expect(n.start).toBeGreaterThanOrEqual(n.parent.hit);
      }
    }
  });
  it('zeigt am Bildschirm nie mehr Strom, als die Kette bringt', () => {
    for (const { replay } of chains) {
      const shown = replay.moments.reduce((s, m) => s + (m.kind === 'pop' ? m.node.gain : m.kind === 'finale' ? m.gain : 0), 0);
      expect(shown).toBeLessThanOrEqual(replay.chain.strom + 1);
    }
  });
});

describe('Leitungen', () => {
  const city = { streetsX: [40, 130, 220, 310, 400, 490, 580], streetsY: [30, 100, 170, 240, 310] };
  it('laufen in rechten Winkeln vom Auslöser zum Teilchen und hängen nur von früheren ab', () => {
    for (const { replay, stage } of chains) {
      const links = linksOf(replay.nodes.map((n) => n.q), (x) => x, (y) => y).map((l) => l.link);
      const paths = layWires(city, links, stage);
      paths.forEach((p, i) => {
        for (let k = 1; k < p.length; k++) expect(p[k]![0] === p[k - 1]![0] || p[k]![1] === p[k - 1]![1]).toBe(true);
        expect(Math.hypot(p[0]![0] - links[i]!.x1, p[0]![1] - links[i]!.y1)).toBeLessThan(3);
        expect(Math.hypot(p[p.length - 1]![0] - links[i]!.x2, p[p.length - 1]![1] - links[i]!.y2)).toBeLessThan(3);
      });
      const half = links.length >> 1;
      expect(layWires(city, links.slice(0, half), stage)).toEqual(paths.slice(0, half));
    }
  });
});

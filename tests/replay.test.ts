import { describe, expect, it } from 'vitest';
import { QUARTERS } from '../src/content';
import { Chain, type Popped } from '../src/core/chain';
import { makeField, type Field, type Kind } from '../src/core/field';
import { newGame, stats } from '../src/core/game';
import { makeRng } from '../src/core/rng';
import { CROWD, linksOf, mainPath, paceOf, record, type Node } from '../src/view/replay';
import { layWires } from '../src/view/wiring';

/** Volles Spiel mit allem, was der Baum hat, und beiden Kombis. */
const st = stats({ ...newGame(), own: { druck: 1, kerze: 1, feld: 1, s: 1, m: 1, funke: 1, brock: 1, volt: 1 } });
const chains = Array.from({ length: 60 }, (_, seed) => {
  const shot = () => {
    const rng = makeRng(seed + 1);
    const f = makeField(st, 1200, 640, rng);
    const at = f.ps[seed % f.ps.length]!;
    return { f, options: { field: f, stats: st, known: [], x: at.x, y: at.y, rng } };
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

describe('Auftritte aus den Vierteln', () => {
  const run = (rule: object, ps: [Kind, number, number][], x = 0, time = 0) => {
    const old = QUARTERS.hafen.field;
    QUARTERS.hafen.field = rule;
    try {
      const f: Field = { w: 3000, h: 3000, clusters: [], nextId: 99, turn: 1, quarter: 'hafen', zones: [{ id: 0, x: 400, y: 0, r: 50, data: { druck: 0 } }], ps: ps.map(([kind, px, y], id) => ({ id, kind, x: px, y, alive: true, due: false })) };
      return record({ field: f, stats: st, known: [], x, y: 0, rng: () => 0.999 }, () => time);
    } finally { QUARTERS.hafen.field = old; }
  };
  it('setzt die Explosion einer Fläche zwischen Auslöser und Getroffene', () => {
    const r = run({
      onPop(c: Chain, me: Popped) {
        if (me.order > 1) return;
        c.zones[0]!.data!.druck = 7;
        c.show('zone', c.zones[0]!);
        c.explode(c.t + 0.1, { x: 400, y: 0, r: 80, source: 'test', via: me });
      },
    }, [['n', 0, 0], ['n', 460, 0], ['n', 2000, 2000]]);
    expect(r.nodes.map((n) => n.wave)).toEqual([1, 3]);
    const at = (k: string) => r.moments.find((m) => m.kind === k)!.t;
    expect(at('relay')).toBeGreaterThan(r.nodes[0]!.hit);
    expect(r.nodes[1]!.start).toBeGreaterThanOrEqual(at('relay'));
    expect(r.moments.find((m) => m.kind === 'state')).toMatchObject({ of: 'zone', id: 0, data: { druck: 7 }, t: r.nodes[0]!.hit });
  });
  it('zeigt ein neues Teilchen erst, wenn sein Auslöser platzt, und lässt es erst danach platzen', () => {
    const r = run({
      onPop(c: Chain, me: Popped) {
        if (me.order === 1) c.at(c.t + 0.3, () => { c.spawn(200, 0, me); c.spawn(1500, 1500, me); });
      },
    }, [['n', 0, 0], ['n', 60, 0], ['n', 110, 0], ['n', 150, 0], ['n', 2500, 2500]]);
    const born = r.moments.filter((m) => m.kind === 'spawn');
    expect(born.map((m) => m.t)).toEqual([r.nodes[0]!.hit, r.nodes[0]!.hit]);
    const grown = r.nodes.find((n) => n.q.p.x === 200)!;
    expect(grown.start).toBeGreaterThanOrEqual(r.nodes[0]!.hit);
    // Was keiner trifft, bleibt für den nächsten Funken liegen.
    expect(r.chain.spawned.map((b) => b.p.alive)).toEqual([false, true]);
  });
  it('wartet auf einen Auftritt mit Dauer', () => {
    const r = run({ onPop(c: Chain, me: Popped) { if (me.order === 1) c.say('fahrt', 5); } }, [['n', 0, 0], ['n', 60, 0], ['n', 2000, 2000]], -50, 1.4);
    const show = r.moments.find((m) => m.kind === 'special')!;
    expect(show).toMatchObject({ name: 'fahrt', data: 5, time: 1.4, t: r.nodes[1]!.start });
    expect(r.end).toBeGreaterThanOrEqual(show.t + 1.4);
    expect(r.chain.said).toEqual([{ name: 'fahrt', data: 5 }]);
  });
});

describe('Leitungen', () => {
  const city = {
    runs: [
      ...[40, 130, 220, 310, 400, 490, 580].map((at) => ({ vertical: true, at, from: 0, to: 400, size: 6 })),
      ...[30, 100, 170, 240, 310].map((at) => ({ vertical: false, at, from: 0, to: 700, size: 6 })),
    ],
  };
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

describe('Kombis treffen noch etwas', () => {
  const full = stats({ ...newGame(), own: { druck: 1, kerze: 3, feld: 1, s: 1, m: 1, s_n: 2, m_n: 3, feuer: 3, loch: 1, karu: 2, brock: 1 } });
  const known = ['feuer', 'loch', 'karu'] as const;
  const runs = Array.from({ length: 80 }, (_, seed) => {
    const rng = makeRng(seed + 5);
    const f = makeField(full, 1330, 720, rng);
    const at = f.ps[seed % f.ps.length]!;
    return record({ field: f, stats: full, known: [...known], x: at.x, y: at.y, rng });
  });
  const acts = runs.flatMap((r) => r.moments.flatMap((m) => (m.kind === 'finale' ? [{ dry: !!m.combo.dry, hits: r.nodes.filter((n) => n.act === m.act).length }] : [])));
  it('fast jeder Auftritt trifft, und was nichts trifft, ist nur ein Blitz', () => {
    const shown = acts.filter((a) => !a.dry);
    expect(shown.length).toBeGreaterThan(40);
    expect(shown.filter((a) => !a.hits).length / shown.length).toBeLessThan(0.1);
    expect(acts.filter((a) => a.dry).every((a) => !a.hits)).toBe(true);
  });
  it('hält auch lange Ketten kurz', () => {
    expect(Math.max(...runs.map((r) => r.end / r.pace))).toBeLessThan(11);
    expect(paceOf(3)).toBe(1);
    expect(100 / paceOf(100)).toBeLessThan(11);
  });
  it('holt weiter aus, wenn in der Nähe nichts mehr liegt', () => {
    const ps = ([['b', 1000, 1000], ['m', 1030, 1000], ['n', 1000, 1400]] as [Kind, number, number][]).map(([kind, x, y], id) => ({ id, kind, x, y, alive: true, due: false }));
    const f: Field = { w: 3000, h: 3000, clusters: [], nextId: 9, turn: 1, quarter: 'altstadt', zones: [], ps };
    const st = stats(newGame());
    const c = new Chain({ field: f, stats: st, known: ['loch'], x: 1000, y: 1000 }).advance();
    expect(400).toBeGreaterThan(st.holeRadius);
    expect(c.popped.map((q) => q.p.id)).toEqual([0, 1, 2]);
  });
});

describe('Hauptweg langer Ketten', () => {
  /** Ein Strang von n Gliedern, an jedem hängt noch ein Nebentreffer. */
  const strand = (n: number): Node[] => {
    const out: Node[] = [];
    let parent: Node | null = null;
    for (let i = 0; i < n; i++) {
      const node = { q: {}, parent, act: 0, wave: i + 1 } as unknown as Node;
      out.push(node, { q: {}, parent: node, act: 0, wave: i + 2 } as unknown as Node);
      parent = node;
    }
    return out;
  };
  it('zeichnet kurze Ketten ganz und in langen nur, was weiter trägt', () => {
    const short = strand(CROWD / 2);
    expect(mainPath(short).size).toBe(short.length);
    const long = strand(CROWD);
    const main = mainPath(long);
    expect(main.has(long[0]!)).toBe(true);
    expect(long.filter((_, i) => i % 2).some((n) => main.has(n))).toBe(false);
  });
});

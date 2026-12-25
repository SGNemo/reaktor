import { GOAL, NODES } from '../../src/data/balance';
import { Chain, predict } from '../../src/core/chain';
import { fieldSize, makeField, refill } from '../../src/core/field';
import { buy, canBuy, earn, finishRun, newGame, stats, type GameState } from '../../src/core/game';
import { makeRng } from '../../src/core/rng';

export interface RunLog { sum: number; length: number; hand: number; cleared: number; seconds: number; bought: number; found: number; shots: number }
export interface GameLog { game: GameState; runs: RunLog[]; shots: number; tooHigh: number; seconds: number }

/** Spielt die Altstadt durch. aims = wie viele Stellen der Bot pro Funke probiert. */
export function playGame(seed: number, aims: number, maxRuns = 80): GameLog {
  const rng = makeRng(seed);
  const g = newGame();
  const out: GameLog = { game: g, runs: [], shots: 0, tooHigh: 0, seconds: 0 };
  while (g.run <= maxRuns && g.total < GOAL) {
    const st = stats(g);
    const { w, h } = fieldSize(1.7, st.area);
    const f = makeField(st, w, h, rng);
    const log: RunLog = { sum: 0, length: 0, hand: st.hand, cleared: 0, seconds: 0, bought: 0, found: 0, shots: st.sparks };
    for (let k = 0; k < st.sparks; k++) {
      let best: { v: number; x: number; y: number; p: Chain } | null = null;
      for (let i = 0; i < aims; i++) {
        const p0 = f.ps[Math.floor(rng() * f.ps.length)]!;
        const x = p0.x + (rng() - 0.5) * 90;
        const y = p0.y + (rng() - 0.5) * 90;
        const p = predict(f, st, g.found, x, y);
        const v = p.sure * (p.hasUnknown ? 1.6 : 1);
        if (!best || v > best.v) best = { v, x, y, p };
      }
      const { x, y, p } = best!;
      const c = new Chain({ particles: f.ps, stats: st, known: [...g.found], x, y, rng }).advance();
      out.shots++;
      if (c.sure < p.sure || c.length < p.length) out.tooHigh++;
      for (const id of c.fired) if (!g.found.includes(id)) g.found.push(id);
      log.sum += c.strom;
      log.length += c.length;
      log.cleared += c.cleared ? 1 : 0;
      log.seconds += c.t;
      earn(g, c.strom);
      refill(f, st, rng);
    }
    finishRun(g, log.sum);
    // Kauft immer den billigsten Knoten, den er sich leisten kann.
    for (;;) {
      const id = Object.keys(NODES).filter((i) => canBuy(g, i)).sort((a, b) => NODES[a]!.cost - NODES[b]!.cost)[0];
      if (!id) break;
      buy(g, id);
      log.bought++;
    }
    log.found = g.found.length;
    out.seconds += log.seconds + st.sparks * 4 + 12;
    out.runs.push(log);
  }
  return out;
}

export const quantile = (a: number[], p = 0.5) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0;
export const STYLES = { blind: 1, locker: 8, gut: 30 } as const;

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { build } from 'vite';
import * as chain from '../src/core/chain';
import * as field from '../src/core/field';
import * as game from '../src/core/game';
import { makeRng } from '../src/core/rng';
import * as save from '../src/core/save';
import { COMBOS, QUARTERS, SKILLS } from '../src/content';

/** Der Kern, wie er in der Demo steckt. */
let small: { chain: typeof chain; field: typeof field; game: typeof game; save: typeof save; content: typeof import('../src/content') };
let dir = '';
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'demo-'));
  await build({ mode: 'demo', logLevel: 'error', build: { ssr: true, outDir: dir, minify: false, rolldownOptions: { input: { chain: 'src/core/chain.ts', field: 'src/core/field.ts', game: 'src/core/game.ts', save: 'src/core/save.ts', content: 'src/content/index.ts' } } } });
  const get = (f: string) => import(/* @vite-ignore */ pathToFileURL(join(dir, f + '.js')).href);
  small = { chain: await get('chain'), field: await get('field'), game: await get('game'), save: await get('save'), content: await get('content') };
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** Alles gekauft, was es bis zum Hafen gibt. */
const late = (): game.GameState => {
  const g = game.newGame();
  for (const [id, s] of Object.entries(SKILLS)) if (!s.quarter || s.quarter === 'hafen') g.own[id] = s.max ?? 1;
  for (const id of ['altstadt', 'hafen'] as const) g.quarters[id] = { total: game.goalOf(id), wonAt: 50 };
  return { ...g, quarter: 'hafen', run: 90, total: 5e7, strom: 1e6, found: ['feuer', 'loch', 'karu', 'flut', 'echo'], plugged: ['nach'], seen: { demoende: 1 } };
};

it('verrät in den fertigen Dateien nichts von späteren Vierteln', async () => {
  // Das Plugin bricht den Build ab, wenn doch etwas durchrutscht.
  await build({ mode: 'demo', logLevel: 'error', build: { write: false } });
}, 60_000);
it('enthält nur Altstadt und Hafen', () => {
  expect(Object.keys(small.content.QUARTERS)).toEqual(['altstadt', 'hafen']);
  expect(Object.keys(small.content.COMBOS)).toEqual(['feuer', 'loch', 'karu', 'flut', 'echo']);
  for (const s of Object.values(small.content.SKILLS)) expect(['altstadt', 'hafen', undefined]).toContain(s.quarter);
});
it('rechnet genau wie die Vollversion', () => {
  for (const g of [game.newGame(), late(), { ...late(), plugged: ['domino'] }]) {
    const a = game.stats(g);
    const b = small.game.stats(g);
    for (const [k, v] of Object.entries(b)) expect([k, v]).toEqual([k, a[k as keyof typeof a]]);
    for (let seed = 1; seed <= 30; seed++) {
      const play = (m: Pick<typeof small, 'chain' | 'field'>, st: game.Stats) => {
        const rng = makeRng(seed);
        const { w, h } = m.field.fieldSize(1.6, st.area);
        const f = m.field.makeField(st, w, h, rng, g.quarter);
        const out: number[] = [];
        for (let i = 0; i < 4; i++) {
          const p = f.ps[Math.floor(rng() * f.ps.length)]!;
          const min = m.chain.predict(f, st, g.found, p.x, p.y);
          const c = m.chain.fire(f, st, g.found, p.x, p.y, rng);
          out.push(min.length, min.strom, c.length, c.strom);
          m.field.refill(f, st, rng);
        }
        return out;
      };
      const out = play(small, b);
      expect(out.every(Number.isFinite)).toBe(true);
      expect(out).toEqual(play({ chain, field }, a));
    }
  }
});
it('der Stand der Demo läuft in der Vollversion weiter, ohne dass dort das Ende fehlt', () => {
  const g = save.importText(small.save.exportText(late()))!;
  expect(g).toMatchObject({ run: 90, quarter: 'hafen', plugged: ['nach'], own: late().own, found: late().found });
  expect(game.nextGoal(g)).toBe('bahnhof');
  expect(g.seen.ende).toBeUndefined();
});
it('ein weiterer Stand geht in der Demo nicht kaputt', () => {
  const g = late();
  for (const id of Object.keys(QUARTERS)) g.quarters[id as 'hafen'] = { total: 1e15, wonAt: 1 };
  g.own = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 1]));
  g.found = Object.keys(COMBOS) as typeof g.found;
  const d = small.save.importText(save.exportText({ ...g, quarter: 'fabrik' }))!;
  expect(d.quarter).toBe('altstadt');
  expect(Object.values(small.game.stats(d)).every(Number.isFinite)).toBe(true);
});

import { run, before, all } from './_f';
import { RULES } from '../../src/data/balance';
const g = (r: any) => `${r.perRun.toExponential(2)} share ${(r.share * 100).toFixed(0)}% leer ${(r.clear * 100).toFixed(0)}% knall ${r.bang.toFixed(2)} len ${r.len.toFixed(0)}`;
const o = { runs: 40 };
for (const [area, reach, crowd, ch, sh] of [[1.5, 160, .22, .12, 5], [1.5, 160, .22, .06, 3], [1.7, 160, .22, .08, 4], [1.7, 145, .22, .08, 4], [1.9, 160, .25, .08, 4], [1.9, 160, .25, .08, 0], [1.9, 0, .25, .08, 4], [1.9,160,.25,0,4]] as const) {
  (RULES as any).boilerCrowd = crowd;
  const t = (s: any) => { s.area *= area; s.boilerArea = 120; s.boilerReach = reach; s.chargeReach = ch; if (sh) s.shortCount += sh - 5; else s.shortCount = 0; };
  console.log(area, reach, crowd, ch, sh, 'START', g(run(before(), { ...o, known: ['feuer', 'loch'] }, t)), '| ENDE', g(run(all(), o, t)), '| blind', g(run(all(), { ...o, aims: 1 }, t)));
}

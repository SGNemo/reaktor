import { SKILLS, COMBO_IDS } from '../../src/content';
import { predict } from '../../src/core/chain';
import { fieldSize, makeField, refill } from '../../src/core/field';
import { maxLevel, stats } from '../../src/core/game';
import { makeRng } from '../../src/core/rng';
import { show } from './spiel';
export function run(own: Record<string, number>, o: { plugged?: string[]; mix?: any[]; aims?: number; runs?: number; known?: any } = {}, tweak: (s: any) => void = () => {}) {
  const st = stats({ own, quarter: 'fabrik', plugged: o.plugged ?? [], mix: o.mix ?? [] }); tweak(st);
  const { w, h } = fieldSize(1.7, st.area); const known = o.known ?? [...COMBO_IDS];
  let sum = 0, len = 0, hand = 0, clear = 0, n = 0, bang = 0, sec = 0, combos: any = {}, maxLen = 0;
  const R = o.runs ?? 60;
  for (let i = 0; i < R; i++) {
    const rng = makeRng(500 + i); const f = makeField(st, w, h, rng, 'fabrik');
    for (let k = 0; k < st.sparks; k++) {
      let best: any = null;
      for (let a = 0; a < (o.aims ?? 3); a++) { const p = f.ps[Math.floor(rng() * f.ps.length)]!; const c = predict(f, st, known, p.x, p.y); if (!best || c.sure > best.v) best = { v: c.sure, x: p.x, y: p.y }; }
      hand += f.ps.length;
      const s = show(f, st, known, best.x, best.y, rng); const c = s.chain;
      sum += c.strom; len += c.length; clear += c.cleared ? 1 : 0; n++; sec += s.seconds; maxLen = Math.max(maxLen, c.length);
      bang += c.memo('kessel', () => ({ n: 0 })).n; for (const id of c.fired) combos[id] = (combos[id] ?? 0) + 1;
      refill(f, st, rng);
    }
  }
  return { perRun: sum / R, len: len / n, share: len / hand, clear: clear / n, bang: bang / n, sec: sec / n, maxLen, combos: Object.fromEntries(Object.entries(combos).map(([k, v]) => [k, +((v as number) / n).toFixed(2)])) };
}
export const before = () => Object.fromEntries(Object.keys(SKILLS).filter((id) => SKILLS[id]!.quarter !== 'fabrik' && !SKILLS[id]!.switch).map((id) => [id, maxLevel(id)]));
export const all = () => Object.fromEntries(Object.keys(SKILLS).filter((id) => !SKILLS[id]!.switch).map((id) => [id, maxLevel(id)]));
const f = (r: any) => `${r.perRun.toExponential(2)} len ${r.len.toFixed(1)} share ${(r.share * 100).toFixed(0)}% leer ${(r.clear * 100).toFixed(0)}% knall ${r.bang.toFixed(2)} ${r.sec.toFixed(1)}s max ${r.maxLen} ${JSON.stringify(r.combos)}`;
if (process.argv[1]!.endsWith('_f.ts')) {
  const b = before(), a = all();
  console.log('Start ', f(run(b))); console.log('Start ohne Kessel', f(run(b, {}, (s) => (s.boilers = 0)))); console.log('Start blind', f(run(b, { aims: 1 })));
  console.log('Start gut', f(run(b, { aims: 12, runs: 30 })));
  const e = run(a); console.log('Ende  ', f(e)); console.log('Ende blind', f(run(a, { aims: 1 }))); console.log('Ende gut', f(run(a, { aims: 12, runs: 30 })));
  console.log('Ende ohne Kessel', f(run(a, {}, (s) => (s.boilers = 0))));
  for (const id of Object.keys(SKILLS).filter((i) => SKILLS[i]!.quarter === 'fabrik' && !SKILLS[i]!.switch)) { const o = { ...a }; delete o[id]; const r = run(o); console.log(id.padEnd(9), `+${((e.perRun / r.perRun - 1) * 100).toFixed(0)}%`, 'je Stufe', (((e.perRun / r.perRun) ** (1 / maxLevel(id)) - 1) * 100).toFixed(1)); }
  for (const s of ['nach', 'domino', 'spez', 'beben']) console.log('Schalter', s, f(run({ ...a, [s]: 1 }, { plugged: [s], ...(s === 'spez' ? { mix: ['b', 's', 'm', 'aal'] } : {}) })));
}

import { expect, it } from 'vitest';
import { Pace } from '../src/view/pace';

/** Spielt so viele Sekunden, cost = Bildzeit je Stufe in Millisekunden. */
const play = (p: Pace, seconds: number, cost: number[]) => {
  for (let t = 0; t < seconds;) { const dt = cost[p.stage]! / 1000; p.frame(dt); t += dt; }
  return p.stage;
};

it('Schneller Rechner: bleibt schön, auch mit einzelnen Hängern', () => {
  const p = new Pace('auto');
  for (let i = 0; i < 5000; i++) p.frame(i % 20 ? 0.0167 : 0.09);
  expect(p.stage).toBe(0);
});
it('Es ruckelt: geht nur so weit herunter wie nötig', () => {
  expect(play(new Pace('auto'), 20, [40, 17, 17])).toBe(1);
  expect(play(new Pace('auto'), 20, [80, 45, 20])).toBe(2);
});
it('Bildschirm mit 30 Hz: Weniger Details bringen nichts, also bleibt es schön', () => {
  expect(play(new Pace('auto'), 60, [33, 33, 33])).toBe(0);
});
it('War es nur kurz langsam, wird es nach einer Weile wieder schön', () => {
  const p = new Pace('auto');
  play(p, 10, [40, 17, 17]);
  expect(play(p, 200, [17, 17, 17])).toBe(0);
});
it('Bleibt es langsam, wird nur einmal neu probiert', () => {
  const p = new Pace('auto');
  let ups = 0;
  for (let t = 0, was = 0; t < 900;) { const dt = [0.04, 0.017, 0.017, 0.017][p.stage]!; p.frame(dt); t += dt; if (p.stage < was) ups++; was = p.stage; }
  expect([p.stage, ups]).toEqual([1, 1]);
});
it('Von Hand gewählt: Hoch bleibt hoch, Niedrig wird nie wieder hoch', () => {
  expect(play(new Pace('high'), 60, [90, 40, 20])).toBe(0);
  expect(play(new Pace('low'), 400, [17, 17, 17])).toBe(1);
  expect(play(new Pace('low'), 20, [80, 45, 20])).toBe(2);
});
it('Ohne Grafikkarte: geht bis ganz unten und meldet, dass es nicht reicht', () => {
  const p = new Pace('auto');
  expect(play(p, 40, [400, 250, 150, 80])).toBe(3);
  expect(p.stuck).toBe(true);
  const ok = new Pace('auto');
  play(ok, 40, [400, 250, 40, 20]);
  expect([ok.stage, ok.stuck]).toEqual([2, false]);
});

import { expect, test } from 'vitest';
import { Effects } from '../src/view/effects';

/** So oft wird das Bild in einer Sekunde deutlich heller, wenn 20 Kombis dicht hintereinander blitzen. */
function flashes(calm: boolean): number {
  const fx = new Effects(null as never);
  fx.calm = calm;
  let rises = 0;
  let before = 0;
  for (let i = 0; i < 60; i++) {
    if (i % 3 === 0) fx.blink(0.6);
    fx.update(1 / 60, 1 / 60);
    if (fx.seen.flash > before + 0.1) rises++;
    before = fx.seen.flash;
  }
  return rises;
}

test('Das Bild blitzt höchstens dreimal pro Sekunde, im ruhigen Modus gar nicht grell', () => {
  expect(flashes(false)).toBeGreaterThan(0);
  expect(flashes(false)).toBeLessThanOrEqual(3);
  expect(flashes(true)).toBe(0);
});

test('Im ruhigen Modus springt die Helligkeit nicht', () => {
  const fx = new Effects(null as never);
  fx.calm = true;
  fx.shade = fx.shadeTo = 0.9;
  for (let i = 0; i < 90; i++) fx.update(1 / 60, 1 / 60);
  const dark = fx.seen.shade;
  fx.shade = fx.shadeTo = 0;
  fx.update(1 / 60, 1 / 60);
  expect(dark).toBeGreaterThan(0.8);
  expect(dark - fx.seen.shade).toBeLessThan(0.03);
});

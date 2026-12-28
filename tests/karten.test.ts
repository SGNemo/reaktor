import { expect, test } from 'vitest';
import { QUARTER_IDS } from '../src/content';
import { QUARTER_LOOKS } from '../src/content/looks';
import { Kit } from '../src/view/mapkit';

const sizes = [[640, 360], [785, 442], [1180, 663], [1660, 935], [330, 240], [195, 380]] as const;

test('Jede Karte hat zwölf Häuser im Bild, jedes mit eigenen Fenstern', () => {
  for (const id of QUARTER_IDS) for (const [w, h] of sizes) {
    const { city, style } = QUARTER_LOOKS[id];
    if (!('build' in city)) continue;
    const k = new Kit(w, h, city, style);
    city.build(k);
    const at = `${id} ${w}x${h}`;
    expect(Array.from(k.spots, (s) => !!s), at).toEqual(Array(12).fill(true));
    for (const s of k.spots) expect(s.x > 8 && s.x < w - 8 && s.y > 20 && s.y < h - 8, `${at}: ${s.x}, ${s.y}`).toBe(true);
    for (const q of k.own) expect(q.length, at).toBeGreaterThanOrEqual(3);
    // Der Strom braucht Straßen in beide Richtungen.
    expect(k.runs.some((q) => q.vertical) && k.runs.some((q) => !q.vertical), at).toBe(true);
  }
});

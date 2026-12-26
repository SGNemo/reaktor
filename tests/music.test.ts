import { describe, expect, it } from 'vitest';
import { COMBO_IDS, KIND_IDS, QUARTER_IDS } from '../src/content';
import { ARM_SOUNDS, COMBO_SOUNDS, KIND_SOUNDS, MOODS } from '../src/content/sounds';
import { compose, hz } from '../src/view/music';
import { power } from '../src/view/sfx';
import { setKey, step, tune } from '../src/view/sound';

const moods = Object.entries(MOODS);
const bars = (id: string, level: number, n = 192, seed = 5) => Array.from({ length: n }, (_, b) => compose(MOODS[id]!, b, level, seed));

describe('Musik', () => {
  it('bleibt in der Tonart, im Takt und in angenehmer Höhe', () => {
    for (const [id, m] of moods) for (const bar of bars(id, 1)) for (const t of bar) {
      expect(t.t).toBeGreaterThanOrEqual(0);
      expect(t.t).toBeLessThan(m.beats);
      if (t.part === 'kick' || t.part === 'hat') continue;
      expect(m.scale, `${id} ${t.part}`).toContain((((t.midi - m.root) % 12) + 12) % 12);
      expect(hz(t.midi)).toBeGreaterThan(40);
      expect(hz(t.midi)).toBeLessThan(1500);
    }
  });
  it('wird mit jedem hellen Haus voller, aber nie zu dicht', () => {
    for (const [id] of moods) {
      const count = [0, 0.3, 1].map((l) => bars(id, l).flat().length);
      expect(count[1]).toBeGreaterThan(count[0]!);
      expect(count[2]).toBeGreaterThan(count[1]!);
      expect(new Set(bars(id, 0).flat().map((t) => t.part))).toEqual(new Set(['pad', 'lead']));
      expect(Math.max(...bars(id, 1).map((b) => b.length))).toBeLessThanOrEqual(26);
    }
  });
  it('wiederholt sich nicht starr und lässt Pausen', () => {
    for (const [id] of moods) {
      const phrases = Array.from({ length: 24 }, (_, p) => JSON.stringify(bars(id, 1).slice(p * 8, p * 8 + 8)));
      expect(new Set(phrases).size).toBeGreaterThan(16);
      expect(bars(id, 1).slice(40, 48).flat().some((t) => ['bass', 'arp', 'kick'].includes(t.part))).toBe(false);
    }
  });
  it('Fünftonleiter passt zur Tonleiter, und fremde Töne werden darauf gestimmt', () => {
    for (const [, m] of moods) {
      expect(m.five.every((n) => m.scale.includes(n))).toBe(true);
      setKey(hz(m.root), m.five);
      const near = (f: number) => Math.min(...Array.from({ length: 41 }, (_, i) => Math.abs(Math.log2(f / step(i - 20)))));
      for (const f of [82, 196, 262, 330, 523, 1319]) expect(near(tune(f))).toBeLessThan(1e-9);
      expect(tune(step(7))).toBeCloseTo(step(7), 6);
    }
  });
});
describe('Klänge', () => {
  it('jedes Viertel, jede Kombi und jede Sonderart hat einen eigenen Klang', () => {
    for (const id of QUARTER_IDS) expect(MOODS, id).toHaveProperty(id);
    for (const id of COMBO_IDS) expect(COMBO_SOUNDS, id).toHaveProperty(id);
    for (const id of KIND_IDS) if (id !== 'n') expect(KIND_SOUNDS, id).toHaveProperty(id);
    expect(Object.keys(ARM_SOUNDS).every((id) => id in COMBO_SOUNDS)).toBe(true);
  });
  it('Wucht wächst bis hundert Glieder', () => {
    const p = [1, 5, 10, 20, 40, 60, 85].map(power);
    p.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(p[i]!));
    expect(power(200)).toBe(1);
  });
});

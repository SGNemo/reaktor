import { describe, expect, it } from 'vitest';
import { COMBO_IDS, KIND_IDS, QUARTER_IDS } from '../src/content';
import { ARM_SOUNDS, COMBO_SOUNDS, ENDING, KIND_SOUNDS, MOODS } from '../src/content/sounds';
import { compose, hz, keyOf, songOf, streets } from '../src/view/music';
import { kindLevel, linkLevel, power, TIERS, worn } from '../src/view/sfx';
import { setKey, step, tune } from '../src/view/sound';

const all = { ...MOODS, ende: ENDING };
const moods = Object.entries(all);
const bars = (id: string, level: number, n = 192, seed = 5) => Array.from({ length: n }, (_, b) => compose(all[id as keyof typeof all]!, b, level, seed));

describe('Musik', () => {
  it('bleibt in der Tonart, im Takt und in angenehmer Höhe', () => {
    for (const [id, m] of moods) for (const [b, bar] of bars(id, 1, 480).entries()) for (const t of bar) {
      expect(t.t).toBeGreaterThanOrEqual(0);
      expect(t.t).toBeLessThan(m.beats);
      if (t.part === 'kick' || t.part === 'hat') continue;
      expect(m.scale, `${id} ${t.part}`).toContain((((t.midi - keyOf(m, songOf(b)).root) % 12) + 12) % 12);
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
  it('macht nach jedem Stück eine echte Pause und kommt in anderer Tonart wieder', () => {
    for (const [id, m] of moods) {
      const b = bars(id, 1, 200);
      expect(b.slice(88, 96).flat()).toHaveLength(0);
      expect(b.slice(96, 104).flat().length).toBeGreaterThan(0);
      expect(keyOf(m, songOf(96)).root).not.toBe(m.root);
      expect(songOf(95)).toBe(0);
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
describe('Die Stadt klingt mit', () => {
  it('jedes Viertel hat eine eigene Melodie und eine Stimme pro Haus', () => {
    for (const id of QUARTER_IDS) {
      expect(MOODS[id]!.theme, id).toHaveLength(12);
      expect(MOODS[id]!.city, id).toHaveLength(12);
      expect(MOODS[id]!.dark.length, id).toBeGreaterThan(0);
    }
    expect(new Set(QUARTER_IDS.map((id) => MOODS[id]!.theme.join())).size).toBe(QUARTER_IDS.length);
  });
  it('nur leuchtende Häuser sind zu hören, je mehr, desto lebendiger', () => {
    for (const id of QUARTER_IDS) {
      const m = MOODS[id]!;
      const at = (level: number) => Array.from({ length: 960 }, (_, b) => streets(m, b, level, 5)).flat();
      expect(at(0).every((v) => v.who < 0)).toBe(true);
      expect(Math.max(...at(3 / 12).map((v) => v.who))).toBe(2);
      expect(new Set(at(1).map((v) => v.who)).size).toBe(12);
      expect(at(1).length).toBeGreaterThan(at(0.5).filter((v) => v.who >= 0).length);
      expect(at(1).every((v) => v.t < m.beats)).toBe(true);
    }
  });
  it('nichts wird zur Dauerschleife: kein Haus öfter als alle 20 Sekunden im Schnitt', () => {
    for (const id of QUARTER_IDS) {
      const m = MOODS[id]!;
      const n = Math.round((3600 * m.bpm) / 60 / m.beats);
      const count = new Map<number, number>();
      for (let b = 0; b < n; b++) for (const v of streets(m, b, 1, 9)) count.set(v.who, (count.get(v.who) ?? 0) + 1);
      expect(Math.max(...count.values()), id).toBeLessThan(180);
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
  it('eine Sonderart ist beim ersten Mal klar zu hören und tritt dann zurück', () => {
    expect(kindLevel(0)).toBeGreaterThan(1.5);
    expect(kindLevel(3)).toBeLessThan(1);
    expect(kindLevel(50)).toBe(0.45);
  });
  it('Wucht wächst bis zweihundert Glieder', () => {
    const p = [1, 5, 10, 20, 40, 85, 130, 190].map(power);
    p.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(p[i]!));
    expect(power(200)).toBe(1);
  });
  it('dieselbe Kombi im Run: erst voll, dann kleiner, nie stumm', () => {
    expect(worn(0)).toBe(1);
    expect(worn(1)).toBeLessThan(0.8);
    expect(worn(2)).toBeLessThan(worn(1));
    expect(worn(40)).toBe(0.5);
  });
  it('lange Ketten: einzelne Glieder werden leiser, große Akkorde kommen seltener', () => {
    expect(linkLevel(30)).toBe(1);
    expect(linkLevel(180)).toBe(0.5);
    const gaps = TIERS.slice(1).map((n, i) => n - TIERS[i]!);
    gaps.slice(1).forEach((g, i) => expect(g).toBeGreaterThanOrEqual(gaps[i]!));
  });
});

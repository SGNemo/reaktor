import { describe, expect, it } from 'vitest';
import { BRANCHES, QUARTER_IDS, SKILLS, type BranchId, type QuarterId, type SkillDef } from '../src/content';
import { layoutTree } from '../src/view/treeLayout';

const branches = Object.keys(BRANCHES) as BranchId[];
/** Zwei Chips samt Namen dürfen sich nicht verdecken. */
function clashes(l: ReturnType<typeof layoutTree>): string[] {
  const all = [...l.spots];
  return all.flatMap(([a, p], i) => all.slice(i + 1).filter(([, q]) => Math.abs(p.x - q.x) < 88 && Math.abs(p.y - q.y) < 84).map(([b]) => `${a} auf ${b}`));
}

describe('Anordnung im Baum', () => {
  it('gibt jedem Skill einen freien Platz', () => {
    const l = layoutTree(SKILLS, branches, QUARTER_IDS);
    expect(l.spots.size).toBe(Object.keys(SKILLS).length);
    expect(clashes(l)).toEqual([]);
  });
  it('bleibt auch mit 140 Skills in 7 Vierteln übersichtlich', () => {
    const quarters = Array.from({ length: 7 }, (_, i) => 'v' + i) as string[] as QuarterId[];
    const skills: Record<string, SkillDef> = {};
    for (let i = 0; i < 140; i++) {
      const q = Math.floor(i / 20);
      // Ungleich verteilt: „arten“ und „strom“ sind immer am vollsten.
      const branch = branches[[0, 1, 2, 3, 3, 3, 3, 4, 4, 5, 5, 5, 5, 6, 0, 1, 2, 3, 4, 5][i % 20]!]!;
      const before = Object.keys(skills).filter((id) => skills[id]!.branch === branch).pop();
      skills['k' + i] = { name: 'x', text: '', branch, cost: 1, ...(q ? { quarter: quarters[q]! } : {}), ...(before && i % 3 ? { need: { [before]: 1 } } : {}) };
    }
    const l = layoutTree(skills, branches, quarters);
    expect(l.spots.size).toBe(140);
    expect(clashes(l)).toEqual([]);
    expect(l.rings.at(-1)!.outerY).toBeLessThan(3200);
  });
});

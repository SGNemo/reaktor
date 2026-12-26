// Eichen: sucht Grundwert und Ziel jedes Viertels so, dass die Zielkurve herauskommt.
import { quantile, type GameLog } from './play';
import type { Tune, Welt } from './welt';
import { ARRIVAL, IDLE_SHARE, SPEND, ZIELE } from './ziel';

export interface QuarterSum { minutes: number; runs: number; from: number; to: number; bought: number; dryRuns: number; dryMinutes: number; share: number; cleared: number; clearedEnd: number; runSeconds: number }

export function quarterSum(g: GameLog, q: number): QuarterSum | null {
  const r = g.runs.filter((x) => x.quarter === q);
  if (!r.length) return null;
  const sum = (f: (x: (typeof r)[number]) => number) => r.reduce((s, x) => s + f(x), 0);
  let dryRuns = 0, dryMinutes = 0, n = 0, m = 0;
  for (const x of r) {
    n++;
    m += x.seconds / 60;
    if (n > dryRuns) { dryRuns = n; dryMinutes = m; }
    if (x.bought.length) n = m = 0;
  }
  return {
    minutes: sum((x) => x.seconds) / 60,
    runs: r.length,
    from: quantile(r.slice(0, 5).map((x) => x.sum)),
    to: quantile(r.slice(-7).map((x) => x.sum)),
    bought: sum((x) => x.bought.length),
    dryRuns, dryMinutes,
    share: sum((x) => x.length) / sum((x) => x.hand),
    cleared: sum((x) => x.cleared) / sum((x) => x.shots),
    clearedEnd: r.slice(-10).reduce((s, x) => s + x.cleared, 0) / r.slice(-10).reduce((s, x) => s + x.shots, 0),
    runSeconds: sum((x) => x.seconds) / r.length,
  };
}

/** Zielzeit eines Viertels. Ist erst ein Teil seiner Skills gebaut, soll es auch nur so viel kürzer dauern. */
export const minutesFor = (q: number, levels: number): number => ZIELE[q]!.minutes * Math.min(1, levels / ZIELE[q]!.levels);

/**
 * Eine Eichrunde: Betreten bringt ARRIVAL mal so viel Strom pro Run wie das Ende des Viertels davor,
 * alle Stufen zusammen kosten SPEND vom Ziel, die Dauer passt zur Zielzeit, Idle ist ein fester Anteil vom Einkommen am Ende.
 */
export function adjust(tune: Tune[], games: GameLog[], w: Welt): Tune[] {
  const seen = tune.map((_, q) => games.map((g) => quarterSum(g, q)).filter((x) => x !== null));
  const mid = (q: number, f: (s: QuarterSum) => number) => quantile(seen[q]!.map(f));
  // Der Grundwert davor wandert in derselben Runde mit, also auch der Vergleichswert.
  let moved = 1;
  let before = 1;
  return tune.map((t, q) => {
    if (seen.slice(0, q + 1).some((s) => s.length < games.length)) return t;
    let base = t.base;
    if (q) {
      const want = mid(q - 1, (s) => s.to) * moved * ARRIVAL;
      moved = (want / mid(q, (s) => s.from)) ** 0.9;
      // Ein Teilchen ist im neuen Viertel nie weniger wert als im alten.
      const was = base;
      base = Math.max(before, base * moved);
      moved = base / was;
    }
    const late = minutesFor(q, w.levels[q]!) / mid(q, (s) => s.minutes);
    before = base;
    const goal = t.goal * moved * Math.min(3, Math.max(0.3, late)) ** 0.8;
    return {
      base,
      goal,
      price: (SPEND * goal) / w.treeCost(q),
      idle: (mid(q, (s) => s.to) / mid(q, (s) => s.runSeconds)) * moved * IDLE_SHARE,
    };
  });
}

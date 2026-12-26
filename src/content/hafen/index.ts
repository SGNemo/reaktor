import type { HAFEN_SKILLS } from '../../data/balance';
import type { Chain } from '../../core/chain';
import type { ComboInfo, KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';

/** Setzt ein Becken unter Strom: Alles darin platzt, von der Mitte nach außen. */
function electrify(chain: Chain, z: Zone, wait: number): void {
  const { wet } = memo(chain);
  wet.add(z.id);
  chain.say('zone', { zone: z, wait });
  for (const p of chain.alive()) {
    const d = Math.hypot(p.x - z.x, p.y - z.y);
    if (d <= z.r) chain.hit(p, chain.t + wait + 0.25 + d / 900, { x: z.x, y: z.y, source: 'zone', pulled: false });
  }
}
const memo = (chain: Chain) => chain.memo('hafen', () => ({ wet: new Set<number>(), jumps: 0, amps: 0 }));

export const quarter: QuarterInfo = {
  name: 'Hafen',
  after: 'altstadt',
  rule: 'Wasser leitet Strom: Platzt ein Teilchen im Becken, platzen alle darin.',
  houses: ['Fischbude', 'Lagerhaus', 'Zollamt', 'Hafenkneipe', 'Kühlhaus', 'Fischmarkt', 'Bootshaus', 'Werft', 'Reederei', 'Containerlager', 'Kranhaus', 'Leuchtturm'],
  field: {
    zones(st, w, h, rng) {
      const pools: Zone[] = [];
      for (let k = 0; k < 200 && pools.length < st.pools; k++) {
        const r = st.poolMin + rng() * (st.poolMax - st.poolMin);
        const x = r + 20 + rng() * (w - 2 * r - 40);
        const y = r + 20 + rng() * (h - 2 * r - 40);
        if (pools.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + r + 60)) pools.push({ id: pools.length, x, y, r });
      }
      return pools;
    },
    onPop(chain, me) {
      const m = memo(chain);
      const z = chain.zones.find((q) => !m.wet.has(q.id) && Math.hypot(q.x - me.x, q.y - me.y) <= q.r);
      if (!z) return;
      electrify(chain, z, 0);
      for (let k = 1; m.jumps < chain.st.cable; k++) {
        const next = chain.zones.find((q) => !m.wet.has(q.id));
        if (!next) break;
        m.jumps++;
        electrify(chain, next, k * 0.3);
      }
    },
  },
};

export const kinds = {
  v: {
    name: 'Verstärker', hint: 'ab hier bringt die Kette mehr Strom',
    onPop: (c) => {
      const m = memo(c);
      if (m.amps >= c.st.ampMax) return;
      m.amps++;
      c.amplify(c.st.amp);
    },
  },
} satisfies Record<string, KindInfo>;

export const combos = {
  prisma: {
    name: 'Prisma', parts: ['s', 'v'], text: 'Splitter neben Verstärker: Am Ende der Kette schießen Lichtstrahlen in alle Richtungen.',
    finale: (c, at) => {
      const step = (Math.PI * 2) / c.st.beams;
      c.say('beams', { x: at.x, y: at.y, n: c.st.beams });
      for (const { q, d } of c.nearest(at.x, at.y, Infinity)) {
        const a = Math.atan2(q.y - at.y, q.x - at.x);
        const off = a - Math.round(a / step) * step;
        if (d * Math.abs(Math.sin(off)) <= 16) c.hit(q, c.t + 0.2 + d / 1600, { x: at.x, y: at.y, source: 'beam', pulled: false });
      }
    },
  },
} satisfies Record<string, ComboInfo>;

export const skills: Record<keyof typeof HAFEN_SKILLS, SkillInfo> = {
  funke2: { name: 'Siebter Funke', text: 'Noch ein Funke mehr pro Run.', branch: 'funke', at: [1, 2], need: { funke: 1 }, quarter: 'hafen' },
  gold2: { name: 'Goldader II', text: 'Gold kommt noch öfter.', branch: 'funke', at: [0, 3], need: { gold: 1 }, quarter: 'hafen' },
  jack: { name: 'Jackpot früher', text: 'Für den Jackpot reicht weniger Gold.', branch: 'funke', at: [0, 4], need: { gold2: 1 }, quarter: 'hafen' },
  druck2: { name: 'Druckwelle II', text: 'Alle Explosionen werden noch größer.', branch: 'druck', at: [0, 3], need: { brock: 1 }, quarter: 'hafen' },
  feld2: { name: 'Größeres Feld II', text: 'Noch mehr Teilchen auf noch mehr Platz.', branch: 'druck', at: [-1, 2], need: { feld: 1 }, quarter: 'hafen' },
  volt2: { name: 'Hochspannung II', text: 'Jedes Teilchen bringt noch mehr Strom.', branch: 'druck', at: [1, 3], need: { volt: 1 }, quarter: 'hafen' },
  split2: { name: 'Mehr Splitter', text: 'Jeder Splitter schießt öfter.', branch: 'teilchen', at: [1, 1], need: { s: 1 }, quarter: 'hafen' },
  mag2: { name: 'Starker Magnet', text: 'Magnete ziehen mehr Nachbarn von weiter her an.', branch: 'teilchen', at: [-1, 2], need: { m: 1 }, quarter: 'hafen' },
  v: { name: 'Verstärker', text: 'Neu im Feld: Ab ihm bringt die Kette mehr Strom.', branch: 'teilchen', at: [0, 2], need: { m: 1 }, quarter: 'hafen', unlocks: 'v' },
  kabel: { name: 'Seekabel', text: 'Ein Becken setzt auch andere Becken unter Strom.', branch: 'teilchen', at: [1, 2], need: { split2: 1 }, quarter: 'hafen' },
  prisma: { name: 'Prisma XL', text: 'Mehr Lichtstrahlen.', branch: 'kombi', at: [0, 1], combo: 'prisma', quarter: 'hafen' },
  zwei: { name: 'Doppeltes Finale', text: 'Jede Kombi kann in einer Kette öfter zünden.', branch: 'kombi', at: [1, 1], need: { v: 1 }, quarter: 'hafen' },
};

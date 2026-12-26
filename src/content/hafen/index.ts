import type { HAFEN_SKILLS } from '../../data/balance';
import type { Particle } from '../../core/field';
import type { Labels } from '../labels';
import { count, plus } from '../format';
import type { KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';

const inside = (z: Zone, p: { x: number; y: number }) => Math.hypot(z.x - p.x, z.y - p.y) <= z.r;

export const quarter: QuarterInfo = {
  name: 'Hafen',
  after: 'altstadt',
  rule: 'Wasser leitet: Platzt etwas im Becken, springt der Strom zum nächsten Teilchen im selben Becken, egal wie weit.',
  houses: ['Fischbude', 'Bootshaus', 'Netzlager', 'Hafenkneipe', 'Zollhaus', 'Werft', 'Kühlhaus', 'Fischmarkt', 'Reederei', 'Trockendock', 'Containerkran', 'Leuchtturm'],
  home: 'aal',
  field: {
    zones(st, w, h, rng) {
      const pools: Zone[] = [];
      const wish = Math.min(Math.sqrt((st.poolShare * w * h) / st.pools / Math.PI), Math.min(w, h) / 2 - 10);
      // Passt es nicht, werden die Becken nach und nach etwas kleiner.
      for (let k = 0; k < 400 && pools.length < st.pools; k++) {
        const r = wish * (1 - k / 800);
        const x = r + 10 + rng() * (w - 2 * r - 20);
        const y = r + 10 + rng() * (h - 2 * r - 20);
        if (pools.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + r + 30)) pools.push({ id: pools.length, x, y, r });
      }
      return pools;
    },
    onPop(chain, me) {
      const z = chain.zones.find((q) => inside(q, me));
      if (!z) return;
      const used = chain.memo('wasser', () => new Map<number, number>());
      const n = used.get(z.id) ?? 0;
      if (n >= chain.st.waterHits) return;
      const next = chain.nearest(me.x, me.y, 1, -1, Infinity, (p) => inside(z, p))[0];
      if (!next) return;
      used.set(z.id, n + 1);
      chain.say('water', { zone: z, from: { x: me.x, y: me.y }, to: next.q });
      chain.hit(next.q, chain.t + 0.1 + next.d / 1400, { x: me.x, y: me.y, source: 'water', pulled: false });
    },
  },
};

export const kinds = {
  aal: {
    name: 'Zitteraal', hint: 'Strom springt von ihm zum nächsten Teilchen und immer weiter',
    onPop(chain, me) {
      let left = chain.st.eelJumps;
      const jump = (from: Pick<Particle, 'x' | 'y'>) => {
        const next = chain.nearest(from.x, from.y, 1)[0];
        if (!next || left-- <= 0) return;
        const time = 0.12 + next.d / 1400;
        const to = { x: next.q.x, y: next.q.y };
        chain.hit(next.q, chain.t + time, { x: from.x, y: from.y, source: 'aal', pulled: false });
        chain.at(chain.t + time, () => jump(to));
      };
      jump(me);
    },
  },
} satisfies Record<string, KindInfo>;

export const skills: Record<keyof typeof HAFEN_SKILLS, SkillInfo> = {
  aal: { name: 'Zitteraal', text: 'Zitteraale schwimmen jetzt in jedem Viertel mit.', branch: 'arten', quarter: 'hafen', unlocks: 'aal' },
  aal_n: { name: 'Weite Sprünge', text: 'Der Strom springt vom Zitteraal öfter weiter.', branch: 'arten', quarter: 'hafen', need: { aal: 1 } },
  salz: { name: 'Salzwasser', icon: 'wasser', text: 'Jedes Becken leitet öfter pro Kette.', branch: 'feld', quarter: 'hafen' },
  feld2: { name: 'Hafenbecken', text: 'Mehr Teilchen auf mehr Platz.', branch: 'feld', quarter: 'hafen', need: { feld: 1 } },
  idle1: { name: 'Hafenkraftwerk', icon: 'haus', text: 'Fertige Viertel liefern mehr Idle-Strom.', branch: 'netz', quarter: 'hafen' },
  b_w: { name: 'Brocken-Strom', text: 'Brocken bringen mehr Strom.', branch: 'strom', quarter: 'hafen' },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  waterHits: ['Jedes Becken leitet', (v) => count(v) + '-mal'],
  eelJumps: ['Sprünge vom Zitteraal', count],
  value_aal: ['Wert der Zitteraale', plus],
};

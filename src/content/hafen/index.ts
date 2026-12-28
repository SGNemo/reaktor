import { KIND_NUMBERS, RULES, type HAFEN_SKILLS } from '../../data/balance';
import type { Chain } from '../../core/chain';
import type { Particle } from '../../core/field';
import type { Labels } from '../labels';
import { count, like, percent } from '../format';
import type { ChainRule, ComboInfo, KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';
import { t } from '../../lang';

export { en } from './en';

const inside = (z: Zone, p: { x: number; y: number }) => Math.hypot(z.x - p.x, z.y - p.y) <= z.r;
/** Becken, in denen diese Kette etwas platzen ließ. */
const hitPools = (c: Chain) => (c.popped.length ? c.zones : []).filter((z) => c.popped.some((q) => inside(z, { x: q.homeX, y: q.homeY })));

export const quarter: QuarterInfo = {
  name: 'Hafen',
  after: 'altstadt',
  rule: 'Wasser leitet. Platzt etwas im Becken, springt der Strom zum nächsten Teilchen darin, egal wie weit.',
  houses: ['Fischbude', 'Bootshaus', 'Netzlager', 'Hafenkneipe', 'Zollhaus', 'Werft', 'Kühlhaus', 'Fischmarkt', 'Reederei', 'Trockendock', 'Containerkran', 'Leuchtturm'],
  home: 'aal',
  wishes: [
    { says: 'Nasse Füße hab ich sowieso. Her mit dem Strom!', text: '20 Teilchen über Wasser treffen', per: 'ever', count: (c) => c.popped.filter((q) => q.from.source === 'water').length },
    { says: 'Links ein Netz, rechts ein Netz, und beide leer.', text: 'Beide Becken in einer Kette treffen', per: 'chain', count: (c) => hitPools(c).length },
    { says: 'Jedes Stück wird einzeln verzollt. Ich zähle mit.', text: 'Eine Kette mit 25 Teilchen', per: 'chain', count: (c) => c.length },
    { says: 'Das Becken muss leer sein, morgen kommt das Eis.', text: 'Ein Becken ganz leeren', per: 'ever', count: (c) => (hitPools(c).some((z) => !c.alive().some((p) => inside(z, p))) ? 1 : 0) },
    { says: 'Meine Kapitäne sind Zwillinge. Die wollen alles doppelt.', text: '6 Zwillingspaare platzen lassen', per: 'ever', kind: 'zwil', count: (c) => c.popped.filter((q) => q.p.kind === 'zwil').length / 2 },
  ],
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
      const jump = (from: Pick<Particle, 'x' | 'y'>, left: number, fork: number) => {
        // Gabelung: Am letzten Ziel teilt sich der Strom noch einmal.
        if (!left) { if (fork) for (let i = 0; i < 2; i++) jump(from, fork, 0); return; }
        const next = chain.nearest(from.x, from.y, 1, -1, RULES.shotRange)[0];
        if (!next) return;
        const time = 0.12 + next.d / 1400;
        const to = { x: next.q.x, y: next.q.y };
        chain.hit(next.q, chain.t + time, { x: from.x, y: from.y, source: 'aal', pulled: false });
        chain.at(chain.t + time, () => jump(to, left - 1, fork));
      };
      jump(me, chain.st.eelJumps, chain.st.eelFork);
    },
  },
  zwil: {
    name: 'Zwilling', hint: 'liegt als Paar am Kabel. Platzt einer, platzt der andere mit',
    onPlace(p, _f, st, _rng, add) {
      p.data = { pair: p.id };
      for (let i = 0; i < st.partners; i++) add('zwil').data = { pair: p.id };
    },
    onPop(chain, me) {
      for (const q of chain.alive()) {
        if (q.kind !== 'zwil' || q.data?.pair !== me.p.data?.pair) continue;
        chain.hit(q, chain.t + 0.12, { x: me.x, y: me.y, source: 'zwil', pulled: false });
      }
    },
  },
} satisfies Record<string, KindInfo>;

/** Sekunden bis zum Start der Flutwelle, für einmal durchs Feld, und zwischen zwei Echos. */
export const FLOOD_LEAD = 0.25;
export const FLOOD_TIME = 1.1;
export const ECHO_STEP = 0.17;

export const combos = {
  flut: {
    name: 'Flutwelle', parts: ['aal', 'b'], reach: ['floodHeight'], grows: ['floodHeight'], text: 'Eine Welle rollt quer durchs ganze Feld.',
    finale(chain, at) {
      const half = chain.st.floodHeight / 2;
      chain.say('flut', { half, width: chain.width });
      for (const q of chain.alive()) {
        if (Math.abs(q.y - at.y) > half + KIND_NUMBERS[q.kind].r * RULES.hitShare) continue;
        chain.hit(q, chain.t + FLOOD_LEAD + (q.x / chain.width) * FLOOD_TIME, { x: at.x, y: at.y, source: 'flut', pulled: false, loose: true });
      }
    },
  },
  echo: {
    name: 'Echo', parts: ['zwil', 'b'], reach: ['echoSize'], grows: ['echoCount'], text: 'Die größten Explosionen knallen noch einmal, und noch größer.',
    finale(chain) {
      const big = [...chain.popped].sort((a, b) => b.reach - a.reach || b.order - a.order).slice(0, chain.st.echoCount);
      big.sort((a, b) => a.order - b.order).forEach((q, i) => {
        const t = chain.t + FLOOD_LEAD + i * ECHO_STEP;
        const spot = { x: q.x, y: q.y, r: q.reach * chain.st.echoSize };
        chain.at(t, () => chain.say('echo', spot));
        chain.explode(t, { ...spot, source: 'echo' });
      });
    },
  },
} satisfies Record<string, ComboInfo>;

/** Langer Atem: Späte Kettenglieder bringen mehr. */
export const rules: readonly ChainRule[] = [
  { worth: (chain) => (chain.length >= chain.st.breathFrom ? 1 + chain.st.breath : 1) },
];

export const skills: Record<keyof typeof HAFEN_SKILLS, SkillInfo> = {
  aal: { name: 'Zitteraal', text: 'Der Zitteraal kennt jetzt jeden Kanal der Stadt und schwimmt in allen Vierteln mit.', branch: 'arten', quarter: 'hafen', unlocks: 'aal' },
  aal_n: { name: 'Weite Sprünge', text: 'Der Strom vom Zitteraal springt noch ein Teilchen weiter.', branch: 'arten', quarter: 'hafen', need: { aal: 1 } },
  salz: { name: 'Salzwasser', icon: 'wasser', text: 'Salziges Wasser leitet besser, also öfter pro Kette.', branch: 'feld', quarter: 'hafen' },
  feld2: { name: 'Hafenbecken', text: 'Kaimauer versetzt. Platz für mehr.', branch: 'feld', quarter: 'hafen', need: { feld: 1 } },
  idle1: { name: 'Hafenkraftwerk', text: 'Ebbe, Flut, Strom. Fertige Viertel liefern von selbst mehr.', branch: 'netz', quarter: 'hafen' },
  b_w: { name: 'Volle Ladung', text: 'Brocken haben jetzt etwas im Bauch.', branch: 'strom', quarter: 'hafen' },
  zwil: { name: 'Zwilling', text: 'Zwei, die alles zusammen machen. Auch platzen.', branch: 'arten', quarter: 'hafen', need: { aal: 1 }, unlocks: 'zwil' },
  flut: { name: 'Springflut', icon: 'flut', text: 'Vollmond. Die Flutwelle kommt breiter rein.', branch: 'kombis', quarter: 'hafen', combo: 'flut' },
  echo: { name: 'Langes Echo', icon: 'echo', text: 'Zwischen den Kaimauern hallt es öfter nach, und lauter.', branch: 'kombis', quarter: 'hafen', combo: 'echo' },
  zwil_w: { name: 'Doppelt verdient', text: 'Zwillinge verlangen ab jetzt zwei Gehälter.', branch: 'strom', quarter: 'hafen', need: { zwil: 1 } },
  atem1: { name: 'Langer Atem', icon: 'atem', text: 'Ab dem 20. Teilchen einer Kette lohnt sich jedes weitere mehr.', branch: 'strom', quarter: 'hafen', need: { feld2: 1 } },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  waterHits: ['Jedes Becken leitet', (v) => t.often(count(v))],
  eelJumps: ['Sprünge vom Zitteraal', count],
  value_aal: ['Ein Zitteraal zählt wie', like(KIND_NUMBERS.aal.value)],
  value_zwil: ['Ein Zwilling zählt wie', like(KIND_NUMBERS.zwil.value)],
  floodHeight: ['Breite der Flutwelle', count],
  echoCount: ['Explosionen im Echo', count],
  echoSize: ['Größe im Echo', percent],
  breath: ['Mehr Strom ab Teilchen 20', percent],
};

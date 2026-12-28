import { KIND_NUMBERS, type RUMMEL_SKILLS } from '../../data/balance';
import type { Chain, Popped } from '../../core/chain';
import type { Labels } from '../labels';
import { count, like, percent } from '../format';
import { COMBOS, KINDS } from '../index';
import type { ChainRule, ComboInfo, Kind, KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';
import { t } from '../../lang';

export { en } from './en';

/** Spiegelt einen Ort an einer senkrechten oder waagerechten Linie. */
const reflect = (z: Zone, at: { x: number; y: number }) => (z.x === z.x2 ? { x: 2 * z.x - at.x, y: at.y } : { x: at.x, y: 2 * z.y - at.y });

export const quarter: QuarterInfo = {
  name: 'Rummel',
  after: 'fabrik',
  rule: 'Dein Funke zündet auch auf der anderen Seite vom Spiegel, nur kleiner. Such eine Stelle, die auf beiden Seiten passt.',
  houses: ['Losbude', 'Zuckerwatte', 'Schießstand', 'Autoscooter', 'Geisterbahn', 'Spiegelpalast', 'Varieté', 'Zirkuszelt', 'Kettenkarussell', 'Tanzhalle', 'Achterbahn', 'Riesenrad'],
  home: 'disco',
  gifts: { 12: 'Jeder zehnte Run startet mit einer Goldkugel' },
  wishes: [
    { text: '5 Discokugeln platzen lassen', per: 'ever', kind: 'disco', count: (c) => c.popped.filter((q) => q.p.kind === 'disco').length },
    { text: 'Links und rechts vom Spiegel je 15 Teilchen in einer Kette', per: 'chain', count: (c) => { const left = c.popped.filter((q) => q.homeX < c.width / 2).length; return Math.min(left, c.length - left); } },
    { text: '3 Jackpots', per: 'ever', count: (c) => c.jackpots },
    { text: 'Eine Goldkugel platzen lassen', per: 'ever', kind: 'goldk', count: (c) => c.popped.filter((q) => q.p.kind === 'goldk').length },
    { text: 'Eine Kette mit 55 Teilchen', per: 'chain', count: (c) => c.length },
  ],
  field: {
    zones: (st, w, h) => [
      { id: 0, x: w / 2, y: 0, x2: w / 2, y2: h, r: 0 },
      ...(st.mirrors > 1 ? [{ id: 1, x: 0, y: h / 2, x2: w, y2: h / 2, r: 0 }] : []),
    ],
    onSpark(chain, at) {
      const spots = [{ x: at.x, y: at.y }];
      for (const z of chain.zones) spots.push(...spots.map((s) => reflect(z, s)));
      const r = at.r * chain.st.mirrorSpark;
      const twins = spots.slice(1);
      chain.say('spiegel', { from: spots[0], to: twins, r });
      for (const s of twins) chain.explode(0, { ...s, r, source: 'spiegel' });
    },
  },
};

/** Was die Discokugel nachmachen kann: die letzten Sonderarten der Kette, jede Art einmal. */
function moves(chain: Chain): Popped[] {
  const out: Popped[] = [];
  for (let i = chain.popped.length - 1; i >= 0 && out.length < chain.st.discoMoves; i--) {
    const q = chain.popped[i]!;
    if (q.p.kind !== 'n' && !(q.p.kind in kinds) && !(KINDS[q.p.kind] as KindInfo).bound && !out.some((o) => o.p.kind === q.p.kind)) out.push(q);
  }
  return out;
}

export const kinds = {
  disco: {
    name: 'Discokugel', hint: 'macht nach, was das letzte andere Spezialteilchen der Kette gemacht hat',
    onPop(chain, me) {
      const list = moves(chain);
      chain.say('disco', { x: me.x, y: me.y, r: me.reach, kinds: list.map((q) => q.p.kind) });
      for (const q of list) {
        const kind: Kind = q.p.kind;
        // So groß wie das Vorbild, zum Beispiel ein Brocken oder ein voller Akku.
        me.reach = Math.max(me.reach, q.reach);
        if (kind === 'zwil') {
          // Einen Partner hat sie nicht, also reißt sie das nächste Teilchen mit, das ihre Explosion nicht erreicht.
          const [far] = chain.nearest(me.x, me.y, 1, me.reach + 8);
          if (far) chain.hit(far.q, chain.t + 0.12, { x: me.x, y: me.y, source: 'zwil', pulled: false });
        } else KINDS[kind].onPop?.(chain, { ...me, p: { ...me.p, kind, ...(q.p.data ? { data: { ...q.p.data } } : {}) } });
      }
    },
  },
  goldk: {
    name: 'Goldkugel', hint: 'selten und sehr viel wert, am besten spät in der Kette', chance: 'goldkChance',
    onPop: (chain, me) => chain.say('goldkugel', { x: me.x, y: me.y, strom: me.strom }),
  },
} satisfies Record<string, KindInfo>;

/** Konfetti: So lange regnet es, dann knallt es. Zugabe: So lange klatschen alle. */
export const CONFETTI_RAIN = 0.7;
export const CONFETTI_BOOM = 1.05;
export const APPLAUSE = 0.75;

export const combos = {
  konf: {
    name: 'Konfetti', parts: ['disco', 's'], reach: ['confettiReach'], text: 'Neue Teilchen regnen ins Feld und platzen gleich mit.', grows: ['confetti'],
    finale(chain, at) {
      const { confetti: n, confettiReach, blast } = chain.st;
      const reach = confettiReach * blast;
      for (let i = 0; i < n; i++) {
        // Sonnenblumen-Muster: gleichmäßig verteilt und immer gleich, darum kennt es auch die Vorschau.
        const a = i * 2.39996 + 0.6;
        const d = reach * (0.18 + 0.82 * Math.sqrt((i + 0.5) / n));
        chain.at(chain.t + 0.15 + (i / n) * CONFETTI_RAIN, () => { chain.spawn(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, { x: at.x, y: at.y }); });
      }
      chain.explode(chain.t + CONFETTI_BOOM, { x: at.x, y: at.y, r: reach, source: 'konf' });
    },
  },
  zug: {
    name: 'Zugabe', parts: ['disco', 'zwil'], reach: ['encoreReach'], text: 'Das größte Finale der Kette kommt noch einmal. Gab es keins, folgt eine Explosion.', late: true,
    finale(chain, at) {
      const { encoreSize, encoreReach, blast } = chain.st;
      const best = chain.acts.filter(({ combo: { id } }) => id !== 'zug' && !COMBOS[id].combos).sort((a, b) => b.hits - a.hits)[0];
      // Vor leerem Feld keine Wiederholung, außer sie legt selbst nach.
      if (!chain.alive().length && best?.combo.id !== 'konf') return;
      if (best) chain.at(chain.t + APPLAUSE, () => chain.encore({ ...best.combo, x: at.x, y: at.y }, encoreSize));
      else chain.explode(chain.t + APPLAUSE, { x: at.x, y: at.y, r: encoreReach * encoreSize * blast, source: 'zug' });
    },
  },
} satisfies Record<string, ComboInfo>;

export const rules: readonly ChainRule[] = [
  { worth: (chain) => (chain.length >= chain.st.breathFrom2 ? 1 + chain.st.breath2 : 1) },
  // Sammelpunkt: Was ein Magnet heranzieht, zählt mehr.
  { worth: ({ st }, _p, from) => (from.pulled && from.source === 'm' ? 1 + st.gather : 1) },
];

export const skills: Record<keyof typeof RUMMEL_SKILLS, SkillInfo> = {
  disco: { name: 'Discokugel', text: 'Kommt ab jetzt in allen Vierteln vor.', branch: 'arten', quarter: 'rummel', unlocks: 'disco' },
  spiegel: { name: 'Klarer Spiegel', icon: 'spiegel', branch: 'zuendung', quarter: 'rummel' },
  goldx: { name: 'Schweres Gold', branch: 'strom', quarter: 'rummel', need: { gold2: 1 } },
  goldk: { name: 'Goldkugel', text: 'Neues Spezialteilchen. Rollt nach einem Funken manchmal ins Feld.', branch: 'arten', quarter: 'rummel', need: { goldx: 1 }, unlocks: 'goldk' },
  mix6: { name: 'Sechste Kiste', branch: 'arten', quarter: 'rummel', need: { mix5: 1 } },
  dirig: { name: 'Dirigent', icon: 'dirigent', text: 'Jede Kombi darf zweimal pro Kette, auch mit mehr Abstand. Dafür bringt jedes Teilchen weniger Strom.', branch: 'kombis', quarter: 'rummel', need: { slot2: 1 }, switch: true },
  jack: { name: 'Jackpot', icon: 'jackpot', text: 'Viel Gold in einer Kette kann den Jackpot auslösen. Danach liegt auch eine Goldkugel im Feld.', branch: 'strom', quarter: 'rummel', need: { goldk: 1 } },
  feld5: { name: 'Festwiese', branch: 'feld', quarter: 'rummel', need: { feld4: 2 } },
  konf: { name: 'Mehr Konfetti', icon: 'konfetti', branch: 'kombis', quarter: 'rummel', combo: 'konf' },
  zug: { name: 'Laute Zugabe', icon: 'applaus', branch: 'kombis', quarter: 'rummel', combo: 'zug' },
  m_x: { name: 'Sammelpunkt', icon: 'sammeln', text: 'Magnete ziehen Spezialteilchen zuerst an, und alles Gezogene bringt mehr Strom.', branch: 'arten', quarter: 'rummel', need: { m_n: 3 } },
  atem2: { name: 'Zweite Luft', branch: 'strom', quarter: 'rummel', need: { atem1: 3 } },
  disco_w: { name: 'Glanzstück', branch: 'strom', quarter: 'rummel', need: { disco: 1 } },
  goldk_n: { name: 'Kugelregen', icon: 'kugelregen', branch: 'arten', quarter: 'rummel', need: { goldk: 1 } },
  jack_w: { name: 'Dicker Jackpot', branch: 'strom', quarter: 'rummel', need: { jack: 1 } },
  wert3: { name: 'Golddraht', branch: 'strom', quarter: 'rummel', need: { wert2: 5 } },
  zurueck: { name: 'Freifahrt', icon: 'freifahrt', text: 'Räumst du das Feld ganz leer, bekommst du den Funken zurück.', branch: 'zuendung', quarter: 'rummel', need: { voll: 1 } },
  idle4: { name: 'Lichterfest', branch: 'netz', quarter: 'rummel', need: { idle3: 2 } },
  rush: { name: 'Goldrausch', icon: 'goldrausch', text: 'Direkt nach einem Gold ist das nächste viel wahrscheinlicher.', branch: 'strom', quarter: 'rummel', need: { slot2: 1 }, switch: true },
  disco_x: { name: 'Zwei Takte', icon: 'takte', text: 'Discokugeln machen die letzten zwei Spezialteilchen nach.', branch: 'arten', quarter: 'rummel', need: { disco: 1 } },
  funke8: { name: 'Achter Funke', branch: 'zuendung', quarter: 'rummel', need: { funke7: 1 } },
  kabinett: { name: 'Spiegelkabinett', icon: 'kabinett', text: 'Der Funke spiegelt sich auch oben und unten.', branch: 'zuendung', quarter: 'rummel', need: { spiegel: 4 } },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  mirrorSpark: ['Größe des Spiegelfunkens', percent],
  mirrors: ['Spiegel im Feld', count],
  discoMoves: ['Nachgemachte Arten', count],
  value_disco: ['Eine Discokugel zählt wie', like(KIND_NUMBERS.disco.value)],
  goldkChance: ['Chance auf eine Goldkugel', percent],
  comboReach: ['Abstand für Kombis', percent],
  jackpotShare: ['Jackpot bringt vom Kettenstrom', percent],
  jackpotBall: ['Goldkugeln nach einem Jackpot', count],
  goldRush: ['Goldchance nach einem Gold', (v) => t.times(count(v))],
  confetti: ['Neue Teilchen im Konfetti', count],
  encoreSize: ['Stärke der Zugabe', percent],
  gather: ['Gezogene bringen zusätzlich', percent],
  breath2: ['Mehr Strom ab Teilchen 40', percent],
  freeRide: ['Funken zurück pro Run', count],
};

import { KIND_NUMBERS, KARU, RULES, type ALTSTADT_SKILLS } from '../../data/balance';
import type { Labels } from '../labels';
import { count, like, percent } from '../format';
import type { ComboInfo, KindInfo, QuarterInfo, SkillInfo } from '../types';

export { en } from './en';


export const quarter: QuarterInfo = {
  name: 'Altstadt',
  houses: ['Bäckerei', 'Wohnblock', 'Kiosk', 'Kino', 'Altbau', 'Hotel', 'Krankenhaus', 'Spielhalle', 'Bürohaus', 'Rathaus', 'Hochhaus', 'Funkturm'],
  gifts: { 12: 'Der Jackpot braucht ein Gold weniger' },
  wishes: [
    { text: '30 Teilchen in einem Run', per: 'run', count: (c) => c.length },
    { text: '3 Brocken in einer Kette', per: 'chain', count: (c) => c.popped.filter((q) => q.p.kind === 'b').length },
    { text: '5-mal Gold', per: 'ever', count: (c) => c.golds },
    { text: '10 Teilchen mit Splittern treffen', per: 'ever', kind: 's', count: (c) => c.popped.filter((q) => q.from.source === 's' && q.from.shot).length },
    { text: 'Das Feld einmal ganz leeren', per: 'ever', count: (c) => (c.cleared ? 1 : 0) },
  ],
};

export const kinds = {
  n: { name: 'Teilchen', hint: 'platzt und reißt Nachbarn mit' },
  b: { name: 'Brocken', hint: 'doppelt so große Explosion, zählt doppelt', blastStat: 'brock' },
  s: {
    name: 'Splitter', hint: 'schießt Splitter auf Teilchen außerhalb der Explosion',
    onPop: (c, me) => c.shoot(me, c.st.shards, KIND_NUMBERS.s.blast * c.st.blast + 8, false, c.st.pierce),
  },
  m: {
    name: 'Magnet', hint: 'zieht Nachbarn von weit her zu sich',
    onPop: (c, me) => c.pull(me, c.st.magnetRadius, c.st.magnetCount, 'm', c.st.gather ? (p) => p.kind !== 'n' : undefined),
  },
} satisfies Record<string, KindInfo>;

export const combos = {
  feuer: {
    name: 'Feuerwerk', parts: ['b', 's'], text: 'Brocken neben Splitter: Zum Finale steigen Raketen auf.', grows: ['rockets'],
    finale: (c, at) => c.shoot(at, c.st.rockets, 0, true),
  },
  loch: {
    name: 'Schwarzes Loch', parts: ['b', 'm'], reach: ['holeRadius'], grows: ['holeCount', 'holeRadius'], text: 'Brocken neben Magnet: Zum Finale saugt es alles in der Nähe an.',
    finale: (c, at) => {
      c.pull(at, c.st.holeRadius, c.st.holeCount, 'hole');
      c.explode(c.t + RULES.holeDelay, { x: at.x, y: at.y, r: RULES.holeBlast * c.st.blast, source: 'hole' });
    },
  },
  karu: {
    name: 'Karussell', parts: ['s', 'm'], reach: ['karuRadius'], grows: ['karuWidth'], text: 'Splitter neben Magnet: Zum Finale kreisen Lichter und treffen alles auf ihrem Ring.',
    // Ein Ring nach dem anderen, jeder dort, wo am meisten liegt. Jedes Licht fährt eine ganze Runde, das erste, das vorbeikommt, trifft.
    finale: (c, at) => {
      const { karuRings, karuRadius, karuGap, karuWidth } = c.st;
      const on = (r: number) => c.alive().filter((p) => Math.abs(Math.hypot(p.x - at.x, p.y - at.y) - r) <= karuWidth + KIND_NUMBERS[p.kind].r * RULES.hitShare);
      const rings: { r: number; wait: number }[] = [];
      for (let k = 0; k < karuRings; k++) {
        const free = KARU.spots.map((f) => karuRadius * f + k * karuGap).filter((r) => rings.every((o) => Math.abs(o.r - r) >= karuGap * 0.6));
        const r = free.reduce((a, b) => (on(b).length > on(a).length ? b : a), free[0] ?? karuRadius + k * karuGap);
        const wait = KARU.wait + k * KARU.next;
        rings.push({ r, wait });
        for (const p of on(r)) {
          const turn = (Math.atan2(p.y - at.y, p.x - at.x) / (Math.PI * 2) + 1) % 1;
          c.hit(p, c.t + wait + ((turn * KARU.lights) % 1) / KARU.lights * KARU.round, { x: at.x, y: at.y, source: 'karu', pulled: false, loose: true });
        }
      }
      c.say('karu', rings);
    },
  },
} satisfies Record<string, ComboInfo>;

export const skills: Record<keyof typeof ALTSTADT_SKILLS, SkillInfo> = {
  kerze: { name: 'Zündkerze', text: 'Dein Funke trifft weiter.', branch: 'zuendung' },
  druck: { name: 'Druckwelle', text: 'Alle Explosionen werden größer.', branch: 'welle' },
  wert1: { name: 'Kupferdraht', text: 'Jedes Teilchen bringt mehr Strom.', branch: 'strom' },
  s: { name: 'Splitter', text: 'Neu im Feld.', branch: 'arten', need: { druck: 1 }, unlocks: 's' },
  s_n: { name: 'Mehr Geschosse', icon: 'geschosse', text: 'Splitter schießen öfter.', branch: 'arten', need: { s: 1 } },
  feld: { name: 'Größeres Feld', text: 'Mehr Teilchen auf mehr Platz.', branch: 'feld', need: { druck: 1 } },
  funke: { name: 'Sechster Funke', icon: 'plus', text: 'Ein Funke mehr pro Run.', branch: 'zuendung', need: { kerze: 1 } },
  feuer: { name: 'Feuerwerk XL', icon: 'rakete', text: 'Mehr Raketen.', branch: 'kombis', combo: 'feuer' },
  m: { name: 'Magnet', text: 'Neu im Feld.', branch: 'arten', need: { s: 1 }, unlocks: 'm' },
  m_n: { name: 'Starker Magnet', icon: 'zug', text: 'Magnete ziehen mehr Nachbarn von weiter her.', branch: 'arten', need: { m: 1 } },
  brock: { name: 'Schwere Brocken', text: 'Brocken explodieren größer.', branch: 'welle', need: { feld: 1 } },
  gold: { name: 'Goldader', icon: 'muenze', text: 'Gold kommt öfter.', branch: 'strom', needAny: { funke: 1, wert1: 3 } },
  loch: { name: 'Größeres Loch', icon: 'loch', text: 'Das Schwarze Loch saugt mehr Teilchen von weiter her an.', branch: 'kombis', combo: 'loch' },
  karu: { name: 'Schnelles Karussell', icon: 'karussell', text: 'Noch ein Ring weiter außen.', branch: 'kombis', combo: 'karu' },
  volt: { name: 'Hochspannung', text: 'Jedes Teilchen bringt viel mehr Strom.', branch: 'strom', need: { feld: 1 } },
  voll: { name: 'Volles Haus', icon: 'haus', text: 'Ein leeres Feld bringt mehr extra.', branch: 'strom', need: { gold: 1 } },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  brock: ['Explosion der Brocken', percent],
  shards: ['Geschosse je Splitter', count],
  magnetCount: ['Magnet zieht höchstens', count],
  magnetRadius: ['Reichweite des Magneten', count],
  rockets: ['Raketen', count],
  holeCount: ['Loch saugt höchstens', count],
  holeRadius: ['Reichweite des Lochs', count],
  karuRings: ['Ringe am Karussell', count],
  value_b: ['Ein Brocken zählt wie', like(KIND_NUMBERS.b.value)],
  value_s: ['Ein Splitter zählt wie', like(KIND_NUMBERS.s.value)],
  value_m: ['Ein Magnet zählt wie', like(KIND_NUMBERS.m.value)],
};

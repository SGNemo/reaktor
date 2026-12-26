import { KIND_NUMBERS, RULES, type ALTSTADT_SKILLS } from '../../data/balance';
import type { ComboInfo, KindInfo, QuarterInfo, SkillInfo } from '../types';

export const quarter: QuarterInfo = {
  name: 'Altstadt',
  houses: ['Bäckerei', 'Wohnblock', 'Kiosk', 'Kino', 'Altbau', 'Hotel', 'Krankenhaus', 'Spielhalle', 'Bürohaus', 'Rathaus', 'Hochhaus', 'Funkturm'],
};

export const kinds = {
  n: { name: 'Teilchen', hint: 'platzt und reißt Nachbarn mit' },
  b: { name: 'Brocken', hint: 'doppelt so große Explosion, zählt doppelt', blastStat: 'brock' },
  s: {
    name: 'Splitter', hint: 'schießt Splitter auf Teilchen außerhalb der Explosion',
    onPop: (c, me) => c.shoot(me, c.st.shards, KIND_NUMBERS.s.blast * c.st.blast + 8, false),
  },
  m: {
    name: 'Magnet', hint: 'zieht Nachbarn von weit her zu sich',
    onPop: (c, me) => c.pull(me, c.st.magnetRadius, c.st.magnetCount, 'm'),
  },
} satisfies Record<string, KindInfo>;

export const combos = {
  feuer: {
    name: 'Feuerwerk', parts: ['b', 's'], text: 'Brocken neben Splitter: Am Ende der Kette steigen Raketen auf.',
    finale: (c, at) => c.shoot(at, c.st.rockets, 0, true),
  },
  loch: {
    name: 'Schwarzes Loch', parts: ['b', 'm'], text: 'Brocken neben Magnet: Am Ende der Kette saugt es alles in der Nähe an.',
    finale: (c, at) => {
      c.pull(at, c.st.holeRadius, c.st.holeCount, 'hole');
      c.explode(c.t + RULES.holeDelay, { x: at.x, y: at.y, r: RULES.holeBlast * c.st.blast, source: 'hole' });
    },
  },
} satisfies Record<string, ComboInfo>;

export const skills: Record<keyof typeof ALTSTADT_SKILLS, SkillInfo> = {
  kerze: { name: 'Zündkerze', text: 'Dein Funke trifft weiter.', branch: 'funke', at: [0, 0] },
  funke: { name: 'Sechster Funke', text: 'Ein Funke mehr pro Run.', branch: 'funke', at: [0, 1], need: { kerze: 1 } },
  gold: { name: 'Goldader I', text: 'Gold kommt öfter.', branch: 'funke', at: [0, 2], need: { funke: 1 } },
  voll: { name: 'Volles Haus', text: 'Ein leeres Feld bringt mehr extra.', branch: 'funke', at: [-1, 3], need: { gold: 1 } },
  druck: { name: 'Druckwelle I', text: 'Alle Explosionen werden größer.', branch: 'druck', at: [0, 0] },
  brock: { name: 'Schwere Brocken', text: 'Brocken explodieren größer.', branch: 'druck', at: [0, 2], need: { feld: 1 } },
  feld: { name: 'Größeres Feld I', text: 'Mehr Teilchen auf mehr Platz.', branch: 'druck', at: [0, 1], need: { druck: 1 } },
  volt: { name: 'Hochspannung I', text: 'Jedes Teilchen bringt mehr Strom.', branch: 'druck', at: [1, 2], need: { feld: 1 } },
  s: { name: 'Splitter', text: 'Neu im Feld: schießt auf entfernte Teilchen.', branch: 'teilchen', at: [0, 0], need: { druck: 1 }, unlocks: 's' },
  m: { name: 'Magnet', text: 'Neu im Feld: zieht Nachbarn heran.', branch: 'teilchen', at: [0, 1], need: { s: 1 }, unlocks: 'm' },
  feuer: { name: 'Feuerwerk XL', text: 'Mehr Raketen.', branch: 'kombi', at: [0, 0], combo: 'feuer' },
  loch: { name: 'Größeres Loch', text: 'Das Schwarze Loch saugt mehr Teilchen von weiter her an.', branch: 'kombi', at: [1, 0], combo: 'loch' },
};

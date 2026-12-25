// Alle Balancing-Zahlen des Spiels stehen hier und nur hier.
// Wer hier etwas ändert, lässt danach `npm run bot` laufen und nennt vorher und nachher.

export const RULES = {
  sparkRadius: 50,
  /** Ein Teilchen wird getroffen, wenn Abstand <= Explosionsradius + Anteil * eigener Radius. */
  hitShare: 0.4,
  popDelay: 0.06,
  waveSpeed: 430,
  /** Abstand zwischen zwei Teilchen beim Verteilen. */
  gap: 9,
  margin: 40,
  /** Haufenbildung im Feld. */
  areaPerCluster: 85000,
  clusterShare: 0.62,
  clusterNear: 30,
  clusterSpread: 150,
  clusterPow: 0.7,
  /** So nah müssen die beiden Teilchen einer Kombi platzen. */
  comboDistance: 85,
  comboDelay: 0.45,
  /** Bonus einer Kombi: Faktor * aktuelle Kettenlänge * Verstärkungen. */
  comboBonus: 5,
  holeDelay: 1.25,
  holeBlast: 170,
  /** Gold bringt den Strom des Teilchens noch so oft obendrauf (4 = insgesamt fünffach). */
  goldExtra: 4,
};

export const KINDS = {
  n: { name: 'Teilchen', hint: 'platzt und reißt Nachbarn mit', r: 12, blast: 58, value: 1 },
  b: { name: 'Brocken', hint: 'doppelt so große Explosion, zählt doppelt', r: 17, blast: 112, value: 2 },
  s: { name: 'Splitter', hint: 'schießt 3 Splitter auf Teilchen außerhalb der Explosion', r: 14, blast: 52, value: 1 },
  m: { name: 'Magnet', hint: 'zieht bis zu 5 Nachbarn von weit her zu sich', r: 15, blast: 62, value: 1 },
} as const;

/** Grundwerte eines Runs. Knoten im Baum verändern sie. */
export const BASE = {
  sparks: 5,
  hand: 25,
  area: 420000,
  spark: 1,
  blast: 1,
  brock: 1,
  volt: 1,
  gold: 0.025,
  jackpotAt: 4,
  clearBonus: 0.25,
  shards: 3,
  magnetCount: 5,
  magnetRadius: 190,
  rockets: 4,
  holeCount: 7,
  holeRadius: 240,
  // Anteile der Sonderarten beim Nachschub. 0 = noch nicht freigeschaltet.
  shareB: 0.09,
  shareS: 0,
  shareM: 0,
};

export const COMBOS = {
  feuer: { name: 'Feuerwerk', pair: ['b', 's'], text: 'Brocken neben Splitter: Am Ende der Kette steigen Raketen auf.' },
  loch: { name: 'Schwarzes Loch', pair: ['b', 'm'], text: 'Brocken neben Magnet: Am Ende der Kette saugt es alles in der Nähe an.' },
} as const;

type Stat = keyof typeof BASE;
export interface NodeDef {
  name: string;
  text: string;
  cost: number;
  need?: string;
  combo?: keyof typeof COMBOS;
  unlocks?: keyof typeof KINDS;
  mul?: Partial<Record<Stat, number>>;
  add?: Partial<Record<Stat, number>>;
  set?: Partial<Record<Stat, number>>;
}

export const NODES: Record<string, NodeDef> = {
  kerze: { name: 'Zündkerze', text: 'Dein Funke ist 40 % größer', cost: 45, mul: { spark: 1.4 } },
  druck: { name: 'Druckwelle I', text: 'Alle Explosionen 12 % größer', cost: 80, mul: { blast: 1.12 } },
  s: { name: 'Splitter', text: 'Neu im Feld: schießt auf entfernte Teilchen', cost: 190, need: 'druck', unlocks: 's', set: { shareS: 0.07 } },
  feld: { name: 'Größeres Feld I', text: '50 statt 25 Teilchen', cost: 420, need: 'druck', set: { hand: 50 }, mul: { area: 2.05 } },
  funke: { name: 'Sechster Funke', text: '6 statt 5 Funken pro Run', cost: 700, need: 'kerze', add: { sparks: 1 } },
  feuer: { name: 'Feuerwerk XL', text: '8 statt 4 Raketen', cost: 1100, combo: 'feuer', set: { rockets: 8 } },
  m: { name: 'Magnet', text: 'Neu im Feld: zieht Nachbarn heran', cost: 1300, need: 's', unlocks: 'm', set: { shareM: 0.06 } },
  brock: { name: 'Schwere Brocken', text: 'Brocken explodieren 20 % größer', cost: 2000, need: 'feld', mul: { brock: 1.2 } },
  gold: { name: 'Goldader I', text: 'Gold kommt 2,5-mal so oft', cost: 3200, need: 'funke', mul: { gold: 2.5 } },
  loch: { name: 'Größeres Loch', text: 'Das Schwarze Loch zieht das halbe Feld an', cost: 5000, combo: 'loch', set: { holeCount: 14, holeRadius: 420 } },
  volt: { name: 'Hochspannung I', text: 'Jedes Teilchen bringt 50 % mehr Strom', cost: 6000, need: 'feld', mul: { volt: 1.5 } },
  voll: { name: 'Volles Haus', text: 'Leeres Feld bringt 50 % statt 25 % extra', cost: 7500, need: 'gold', set: { clearBonus: 0.5 } },
};

/** Häuser gehen der Reihe nach ans Netz. at = insgesamt verdienter Strom, ab dem das Haus leuchtet. */
export const HOUSES = [
  { name: 'Bäckerei', at: 60 },
  { name: 'Wohnblock', at: 200 },
  { name: 'Kiosk', at: 450 },
  { name: 'Kino', at: 950 },
  { name: 'Altbau', at: 1900 },
  { name: 'Hotel', at: 3400 },
  { name: 'Krankenhaus', at: 5600 },
  { name: 'Spielhalle', at: 9000 },
  { name: 'Bürohaus', at: 14000 },
  { name: 'Rathaus', at: 21000 },
  { name: 'Hochhaus', at: 28000 },
  { name: 'Funkturm', at: 37000 },
];
export const GOAL = HOUSES[HOUSES.length - 1]!.at;

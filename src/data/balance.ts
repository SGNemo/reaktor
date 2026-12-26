// Alle Balancing-Zahlen des Spiels stehen hier und nur hier.
// Wer hier etwas ändert, lässt danach `npm run bot` laufen und nennt vorher und nachher.
//
// Aufbau: erst die Grundregeln, dann ein Abschnitt pro Viertel, am Ende werden die Abschnitte zusammengesetzt.
// Namen, Texte und Verhalten stehen in src/content/<viertel>/. Beides verbindet src/content/index.ts.

/** Karussell: So viele Lichter pro Ring, Sekunden für eine Runde, bis zum Start und bis zum nächsten Ring. */
export const KARU = { lights: 6, round: 1.1, wait: 0.25, next: 0.3 };

export const RULES = {
  sparkRadius: 50,
  /** Ein Teilchen wird getroffen, wenn Abstand <= Explosionsradius + Anteil * eigener Radius. */
  hitShare: 0.4,
  /** Halbe Breite eines Geschosses, das durch sein Ziel hindurchfliegt. */
  pierceWidth: 16,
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
  holeDelay: 1.25,
  holeBlast: 170,
  /** Höchstens dieser Anteil vom Nachschub sind Sonderarten, egal wie viele freigeschaltet sind. */
  maxSpecial: 0.6,
  /** Ab diesem Run hat jemand einen Wunsch. Der erste Run gehört dem Zünden. */
  wishRun: 2,
};

/** Grundwerte eines Runs. Skills und Viertel verändern sie. */
const CORE_BASE = {
  sparks: 5,
  hand: 25,
  area: 420000,
  spark: 1,
  blast: 1,
  volt: 1,
  /** Chance auf Gold pro Teilchen. */
  gold: 0.025,
  /** Gold bringt den Strom des Teilchens noch so oft obendrauf (4 = insgesamt fünffach). */
  goldExtra: 4,
  jackpotAt: 4,
  /** Nur für die erste Kette eines Runs: so viel Gold steht schon auf der Jackpot-Uhr, so groß ist der Funke zusätzlich. */
  firstGold: 0,
  firstSpark: 1,
  clearBonus: 0.25,
  /** So oft zündet jede Kombi höchstens pro Kette. */
  comboMax: 1,
  /** Verstärkt den Bonus aller Kombis. */
  comboBonus: 1,
  /** Verstärkt den Idle-Strom aller fertigen Viertel. */
  idle: 1,
  /** So viele Stunden sammelt sich Idle-Strom höchstens an, während das Spiel zu ist. */
  idleHours: 8,
  /** So viele Schalter wirken gleichzeitig. */
  slots: 0,
  /** So viele Sonderarten liegen gleichzeitig im Feld, die Heimart des Viertels kommt dazu. */
  mix: 4,
};

/** Zahlen eines Teilchens: Radius, Explosionsradius, Wert. Dazu in BASE: share_<id> = Anteil am Nachschub, value_<id> = Zuschlag auf den Wert. */
export interface KindNumbers { r: number; blast: number; value: number }
/** Bonus einer Kombi: bonus * aktuelle Kettenlänge * Verstärkungen. */
export interface ComboNumbers { bonus: number }
/**
 * Wirkung: set = Wert je Stufe, add = pro Stufe dazu, mul = pro Stufe noch einmal malgenommen.
 * Über alles hinweg gilt erst set, dann add, dann mul.
 */
export interface Effects {
  set?: Partial<Record<Stat, readonly number[]>>;
  add?: Partial<Record<Stat, number>>;
  mul?: Partial<Record<Stat, number>>;
}
/** Ein Skill. Stufe k kostet cost * grow^(k-1), auf zwei Stellen gerundet. Ohne max hat er eine Stufe. */
export interface SkillNumbers extends Effects {
  cost: number;
  grow?: number;
  max?: number;
}
export interface QuarterNumbers {
  /** Strom, der in diesem Viertel verdient sein muss, bis Haus 1, 2, ... leuchtet. */
  houses: readonly number[];
  /** Idle-Strom in kW pro Sekunde, sobald das Viertel leuchtet. */
  idle: number;
  /** Verändert die Werte, solange man hier spielt, zum Beispiel volt als Grundfaktor auf den Strom. */
  mul?: Partial<Record<Stat, number>>;
  /** Mindestanteil der Heimart. */
  homeShare?: number;
  /** Geschenke: Leuchtet Haus Nummer x (ab 1), wirkt das dauerhaft und überall. */
  gifts?: Record<number, Effects>;
  /** Wünsche der Bewohner, der Reihe nach: Ziel und Belohnung in kW, rund 3 Runs. Text und Zählweise stehen beim Viertel. */
  wishes?: readonly WishNumbers[];
}
export interface WishNumbers { goal: number; reward: number }
/** Diese beiden Geschenke gibt es in jedem Viertel, Haus 12 schenkt etwas Eigenes. */
const GIFTS = { 4: { mul: { volt: 1.1 } }, 8: { add: { gold: 0.005 } } } satisfies Record<number, Effects>;

// ==================== Altstadt ====================
const ALTSTADT_BASE = {
  brock: 1,
  shards: 3,
  magnetCount: 5,
  magnetRadius: 190,
  rockets: 4,
  holeCount: 7,
  holeRadius: 240,
  /** Karussell: Radius des ersten Rings, jeder weitere liegt karuGap weiter außen, und so breit trifft ein Licht. */
  karuRings: 1,
  karuRadius: 180,
  karuGap: 90,
  karuWidth: 34,
  // Anteile der Sonderarten am Nachschub. 0 = noch nicht freigeschaltet.
  share_b: 0.09,
  share_s: 0,
  share_m: 0,
  // Kommt zum Wert der Art dazu.
  value_b: 0,
  value_s: 0,
  value_m: 0,
};
const ALTSTADT_KINDS = {
  n: { r: 12, blast: 58, value: 1 },
  b: { r: 17, blast: 112, value: 2 },
  s: { r: 14, blast: 52, value: 1 },
  m: { r: 15, blast: 62, value: 1 },
} satisfies Record<string, KindNumbers>;
const ALTSTADT_COMBOS = {
  feuer: { bonus: 5 },
  loch: { bonus: 5 },
  karu: { bonus: 5 },
} satisfies Record<string, ComboNumbers>;
export const ALTSTADT_SKILLS = {
  kerze: { cost: 70, grow: 4, max: 3, set: { spark: [1.4, 1.55, 1.7] } },
  druck: { cost: 110, mul: { blast: 1.12 } },
  wert1: { cost: 200, grow: 2.6, max: 5, add: { volt: 0.1 } },
  s: { cost: 480, set: { share_s: [0.07] } },
  feld: { cost: 1200, set: { hand: [50] }, mul: { area: 2.3 } },
  funke: { cost: 2200, add: { sparks: 1 } },
  s_n: { cost: 3400, grow: 3, max: 2, add: { shards: 1 } },
  feuer: { cost: 3900, grow: 2.4, max: 3, set: { rockets: [8, 9, 10] } },
  m: { cost: 4900, set: { share_m: [0.05] } },
  m_n: { cost: 9400, grow: 1.7, max: 3, add: { magnetCount: 1, magnetRadius: 15 } },
  brock: { cost: 10000, mul: { brock: 1.2 } },
  gold: { cost: 12500, mul: { gold: 2.5 } },
  karu: { cost: 10000, grow: 2, max: 2, add: { karuRings: 1 } },
  loch: { cost: 18000, set: { holeCount: [14], holeRadius: [420] } },
  volt: { cost: 25000, mul: { volt: 1.5 } },
  voll: { cost: 32000, set: { clearBonus: [0.5] } },
} satisfies Record<string, SkillNumbers>;
const ALTSTADT_QUARTER = {
  houses: [60, 350, 1400, 4500, 12000, 25000, 46000, 76000, 115000, 162000, 215000, 270000],
  idle: 11,
  gifts: { ...GIFTS, 12: { add: { firstGold: 1 } } },
  wishes: [{ goal: 30, reward: 150 }, { goal: 3, reward: 1500 }, { goal: 5, reward: 7000 }, { goal: 10, reward: 22000 }, { goal: 1, reward: 50000 }],
} satisfies QuarterNumbers;

// ==================== Hafen ====================
const HAFEN_BASE = {
  /** Becken: Anzahl und Anteil am Feld, den sie zusammen bedecken. */
  pools: 2,
  poolShare: 0.3,
  /** So oft leitet jedes Becken pro Kette. */
  waterHits: 1,
  /** Zitteraal: So oft springt der Strom weiter. */
  eelJumps: 1,
  share_aal: 0,
  value_aal: 0,
};
const HAFEN_KINDS = {
  aal: { r: 14, blast: 45, value: 1 },
} satisfies Record<string, KindNumbers>;
export const HAFEN_SKILLS = {
  aal: { cost: 20000, set: { share_aal: [0.1] } },
  salz: { cost: 17000, grow: 1.6, max: 4, add: { waterHits: 1 } },
  idle1: { cost: 19000, grow: 1.3, max: 4, mul: { idle: 1.25 } },
  b_w: { cost: 18000, grow: 1.3, max: 5, add: { value_b: 0.8 } },
  aal_n: { cost: 38000, grow: 1.7, max: 2, add: { eelJumps: 1 } },
  feld2: { cost: 28000, grow: 1.35, max: 3, add: { hand: 5, area: 66000 } },
} satisfies Record<string, SkillNumbers>;
const HAFEN_QUARTER = {
  houses: [31000, 67000, 110000, 150000, 210000, 280000, 340000, 430000, 520000, 620000, 740000, 880000],
  idle: 15,
  gifts: { ...GIFTS },
  homeShare: 0.06,
  mul: { hand: 1.4, area: 1.9 },
} satisfies QuarterNumbers;

// ==================== Bahnhof ====================
const BAHNHOF_BASE = {
  /** Halbe Breite der Gleise. */
  trackWidth: 28,
  /** Dieser Anteil vom Nachschub landet auf einem Gleis. */
  trackShare: 0.25,
  /** So weit fährt jede Bahn, und so oft fährt jedes Gleis pro Kette. */
  tramRange: 300,
  trams: 1,
  arrowRange: 320,
  arrowWidth: 28,
  /** So oft prallt ein Pfeil am Rand ab. */
  arrowBounce: 0,
  windRange: 760,
  windWidth: 36,
  rollWidth: 180,
  /** So weit fliegen Geschosse der Splitter hinter ihrem Ziel weiter. */
  pierce: 0,
  /** Nach jedem Funken so viele Teilchen über voll, zusammen höchstens overMax. */
  overfill: 0,
  overMax: 5,
  share_pfeil: 0,
  value_pfeil: 0,
};
const BAHNHOF_KINDS = {
  pfeil: { r: 14, blast: 40, value: 1 },
} satisfies Record<string, KindNumbers>;
const BAHNHOF_COMBOS = {
  wind: { bonus: 5 },
  walze: { bonus: 5 },
} satisfies Record<string, ComboNumbers>;
/** Zuschlag auf Arten mit Wert 1, sodass sie je Stufe 1,4-mal so viel bringen. */
const TIMES_1_4 = [0.4, 0.96, 1.74, 2.84, 4.38] as const;
export const BAHNHOF_SKILLS = {
  regen: { cost: 1000000, add: { sparks: 4 }, mul: { volt: 0.75 } },
  knall: { cost: 1800000, mul: { sparks: 0.5, spark: 2, volt: 1.6 } },
  funke7: { cost: 2200000, add: { sparks: 1 } },
  bahn: { cost: 330000, grow: 1.5, max: 4, add: { tramRange: 80 } },
  feld3: { cost: 600000, grow: 1.5, max: 3, add: { hand: 6, area: 100000 } },
  takt: { cost: 1800000, set: { trams: [2] } },
  pfeil: { cost: 400000, set: { share_pfeil: [0.1] } },
  pfeil_n: { cost: 520000, grow: 1.6, max: 3, add: { arrowRange: 80 } },
  mix5: { cost: 1100000, add: { mix: 1 } },
  s_x: { cost: 1300000, set: { pierce: [200] } },
  pfeil_x: { cost: 2600000, set: { arrowBounce: [1] }, mul: { arrowRange: 1.4 } },
  s_w: { cost: 310000, grow: 1.5, max: 5, set: { value_s: TIMES_1_4 } },
  wert2: { cost: 500000, grow: 1.4, max: 5, mul: { volt: 1.15 } },
  gold2: { cost: 1000000, grow: 1.4, max: 3, mul: { gold: 1.45 } },
  m_w: { cost: 550000, grow: 1.3, max: 5, set: { value_m: TIMES_1_4 } },
  kombo1: { cost: 500000, grow: 1.4, max: 5, add: { comboBonus: 0.8 } },
  wind: { cost: 600000, grow: 1.6, max: 3, add: { windRange: 160, comboBonus: 0.4 } },
  walze: { cost: 650000, grow: 1.6, max: 3, add: { rollWidth: 60, comboBonus: 0.4 } },
  idle2: { cost: 1000000, grow: 1.4, max: 3, add: { idleHours: 2 } },
} satisfies Record<string, SkillNumbers>;
const BAHNHOF_QUARTER = {
  houses: [2, 5, 9, 13, 18, 24, 31, 40, 51, 65, 81, 100].map((p) => p * 500000),
  idle: 200,
  homeShare: 0.06,
  mul: { hand: 1, area: 3.4, volt: 3 },
  gifts: { ...GIFTS, 12: { add: { overfill: 1 } } },
  wishes: [{ goal: 50, reward: 700000 }, { goal: 2, reward: 1100000 }, { goal: 3, reward: 1600000 }, { goal: 45, reward: 2100000 }, { goal: 5, reward: 2700000 }],
} satisfies QuarterNumbers;

// ==================== Schaltkasten ====================
const KASTEN_BASE = {
  /** Nachzünder: Größe des zweiten Funkens im Vergleich zum ersten, 0 = aus. */
  relight: 0,
  /** Domino: So viel wachsen Explosionen pro Glied, 0 = aus. Dazu Anfang und Deckel. */
  domino: 0,
  dominoLow: 0.85,
  dominoHigh: 1.45,
};
export const KASTEN_SKILLS = {
  kasten: { cost: 40000, add: { slots: 1 } },
  nach: { cost: 60000, set: { relight: [2.2] } },
  domino: { cost: 90000, set: { domino: [0.01] } },
} satisfies Record<string, SkillNumbers>;

// ==================== Zusammensetzen ====================
export const BASE = { ...CORE_BASE, ...ALTSTADT_BASE, ...HAFEN_BASE, ...BAHNHOF_BASE, ...KASTEN_BASE };
export type Stat = keyof (typeof CORE_BASE & typeof ALTSTADT_BASE & typeof HAFEN_BASE & typeof BAHNHOF_BASE & typeof KASTEN_BASE);
export const KIND_NUMBERS = { ...ALTSTADT_KINDS, ...HAFEN_KINDS, ...BAHNHOF_KINDS };
export const COMBO_NUMBERS = { ...ALTSTADT_COMBOS, ...BAHNHOF_COMBOS };
export const SKILL_NUMBERS = { ...ALTSTADT_SKILLS, ...HAFEN_SKILLS, ...BAHNHOF_SKILLS, ...KASTEN_SKILLS };
export const QUARTER_NUMBERS = { altstadt: ALTSTADT_QUARTER, hafen: HAFEN_QUARTER, bahnhof: BAHNHOF_QUARTER };

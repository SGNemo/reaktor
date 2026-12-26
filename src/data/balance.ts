// Alle Balancing-Zahlen des Spiels stehen hier und nur hier.
// Wer hier etwas ändert, lässt danach `npm run bot` laufen und nennt vorher und nachher.
//
// Aufbau: erst die Grundregeln, dann ein Abschnitt pro Viertel, am Ende werden die Abschnitte zusammengesetzt.
// Namen, Texte und Verhalten stehen in src/content/<viertel>/. Beides verbindet src/content/index.ts.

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
  holeDelay: 1.25,
  holeBlast: 170,
  /** Höchstens dieser Anteil vom Nachschub sind Sonderarten, egal wie viele freigeschaltet sind. */
  maxSpecial: 0.6,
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

/** Zahlen eines Teilchens: Radius, Explosionsradius, Wert. Der Anteil am Nachschub ist der Wert share_<id>. */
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
}

// ==================== Altstadt ====================
const ALTSTADT_BASE = {
  brock: 1,
  shards: 3,
  magnetCount: 5,
  magnetRadius: 190,
  rockets: 4,
  holeCount: 7,
  holeRadius: 240,
  // Anteile der Sonderarten am Nachschub. 0 = noch nicht freigeschaltet.
  share_b: 0.09,
  share_s: 0,
  share_m: 0,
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
} satisfies Record<string, ComboNumbers>;
export const ALTSTADT_SKILLS = {
  kerze: { cost: 45, mul: { spark: 1.4 } },
  druck: { cost: 80, mul: { blast: 1.12 } },
  s: { cost: 190, set: { share_s: [0.07] } },
  feld: { cost: 420, set: { hand: [50] }, mul: { area: 2.05 } },
  funke: { cost: 700, add: { sparks: 1 } },
  feuer: { cost: 1100, set: { rockets: [8] } },
  m: { cost: 1300, set: { share_m: [0.06] } },
  brock: { cost: 2000, mul: { brock: 1.2 } },
  gold: { cost: 3200, mul: { gold: 2.5 } },
  loch: { cost: 5000, set: { holeCount: [14], holeRadius: [420] } },
  volt: { cost: 6000, mul: { volt: 1.5 } },
  voll: { cost: 7500, set: { clearBonus: [0.5] } },
} satisfies Record<string, SkillNumbers>;
const ALTSTADT_QUARTER = {
  houses: [60, 200, 450, 950, 1900, 3400, 5600, 9000, 14000, 21000, 28000, 37000],
  idle: 5.7,
} satisfies QuarterNumbers;

// ==================== Hafen ====================
const HAFEN_BASE = {
  /** Becken: Anzahl und kleinster und größter Radius. */
  pools: 4,
  poolMin: 95,
  poolMax: 140,
  /** So viele weitere Becken setzt ein getroffenes Becken unter Strom. */
  cable: 0,
  /** Verstärker: so viel mehr bringt der Rest der Kette, und so oft wirkt er pro Kette. */
  amp: 2,
  ampMax: 1,
  /** Prisma: Zahl der Strahlen. */
  beams: 6,
  share_v: 0,
};
const HAFEN_KINDS = {
  v: { r: 14, blast: 52, value: 1 },
} satisfies Record<string, KindNumbers>;
const HAFEN_COMBOS = {
  prisma: { bonus: 5 },
} satisfies Record<string, ComboNumbers>;
export const HAFEN_SKILLS = {
  druck2: { cost: 11000, grow: 4.5, max: 3, mul: { blast: 1.08 } },
  split2: { cost: 16000, grow: 8, max: 2, add: { shards: 1 } },
  mag2: { cost: 24000, set: { magnetCount: [8], magnetRadius: [250] } },
  v: { cost: 36000, set: { share_v: [0.03] } },
  funke2: { cost: 55000, add: { sparks: 1 } },
  prisma: { cost: 80000, set: { beams: [12] } },
  gold2: { cost: 70000, grow: 3, max: 2, mul: { gold: 1.3 } },
  kabel: { cost: 90000, grow: 2.5, max: 2, add: { cable: 1 } },
  feld2: { cost: 180000, mul: { hand: 1.43, area: 1.41 } },
  jack: { cost: 300000, add: { jackpotAt: -1 } },
  zwei: { cost: 380000, add: { comboMax: 1 } },
  volt2: { cost: 60000, grow: 2.6, max: 3, mul: { volt: 1.15 } },
} satisfies Record<string, SkillNumbers>;
const HAFEN_QUARTER = {
  houses: [12000, 32000, 65000, 115000, 190000, 300000, 450000, 650000, 920000, 1250000, 1700000, 2200000],
  idle: 40,
  mul: { hand: 1.4, area: 1.41 },
} satisfies QuarterNumbers;

// ==================== Zusammensetzen ====================
export const BASE = { ...CORE_BASE, ...ALTSTADT_BASE, ...HAFEN_BASE };
export type Stat = keyof (typeof CORE_BASE & typeof ALTSTADT_BASE & typeof HAFEN_BASE);
export const KIND_NUMBERS = { ...ALTSTADT_KINDS, ...HAFEN_KINDS };
export const COMBO_NUMBERS = { ...ALTSTADT_COMBOS, ...HAFEN_COMBOS };
export const SKILL_NUMBERS = { ...ALTSTADT_SKILLS, ...HAFEN_SKILLS };
export const QUARTER_NUMBERS = { altstadt: ALTSTADT_QUARTER, hafen: HAFEN_QUARTER };

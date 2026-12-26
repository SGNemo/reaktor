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

/** Zahlen eines Teilchens: Radius, Explosionsradius, Wert. Dazu in BASE: share_<id> = Anteil am Nachschub, value_<id> = Zuschlag auf den Wert. */
export interface KindNumbers { r: number; blast: number; value: number; /** So viele liegen höchstens gleichzeitig im Feld. */ most?: number }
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
  idle: 1.2,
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
  /** Flutwelle: so hoch ist der Streifen, den sie überspült. */
  floodHeight: 120,
  /** Echo: so viele der größten Explosionen kommen noch einmal, und so viel größer. */
  echoCount: 5,
  echoSize: 1.8,
  /** Langer Atem: Ab diesem Kettenglied bringt jedes Teilchen so viel mehr. */
  breathFrom: 20,
  breath: 0,
  share_aal: 0,
  share_zwil: 0,
  value_aal: 0,
  value_zwil: 0,
};
const HAFEN_KINDS = {
  aal: { r: 14, blast: 45, value: 1 },
  zwil: { r: 13, blast: 58, value: 1, most: 4 },
} satisfies Record<string, KindNumbers>;
const HAFEN_COMBOS = {
  flut: { bonus: 5 },
  echo: { bonus: 5 },
} satisfies Record<string, ComboNumbers>;
export const HAFEN_SKILLS = {
  aal: { cost: 28000, set: { share_aal: [0.08] } },
  salz: { cost: 24000, grow: 1.6, max: 4, add: { waterHits: 1 } },
  idle1: { cost: 26000, grow: 1.35, max: 4, mul: { idle: 1.25 } },
  b_w: { cost: 25000, grow: 1.5, max: 5, add: { value_b: 1.5 } },
  aal_n: { cost: 60000, grow: 1.8, max: 2, add: { eelJumps: 1 } },
  feld2: { cost: 45000, grow: 1.6, max: 3, add: { hand: 5, area: 64000 } },
  zwil: { cost: 90000, set: { share_zwil: [0.04] } },
  flut: { cost: 70000, grow: 1.5, max: 3, add: { floodHeight: 40 } },
  echo: { cost: 60000, grow: 1.3, max: 3, add: { echoCount: 3 } },
  zwil_w: { cost: 100000, grow: 1.4, max: 4, add: { value_zwil: 4 } },
  atem1: { cost: 90000, grow: 1.35, max: 5, add: { breath: 0.12 } },
} satisfies Record<string, SkillNumbers>;
const HAFEN_QUARTER = {
  houses: [64000, 160000, 288000, 416000, 576000, 768000, 992000, 1280000, 1632000, 2080000, 2592000, 3200000],
  idle: 45,
  homeShare: 0.05,
  mul: { volt: 1.9, hand: 1.2, area: 2.05 },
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
export const BASE = { ...CORE_BASE, ...ALTSTADT_BASE, ...HAFEN_BASE, ...KASTEN_BASE };
export type Stat = keyof (typeof CORE_BASE & typeof ALTSTADT_BASE & typeof HAFEN_BASE & typeof KASTEN_BASE);
export const KIND_NUMBERS = { ...ALTSTADT_KINDS, ...HAFEN_KINDS };
export const COMBO_NUMBERS = { ...ALTSTADT_COMBOS, ...HAFEN_COMBOS };
export const SKILL_NUMBERS = { ...ALTSTADT_SKILLS, ...HAFEN_SKILLS, ...KASTEN_SKILLS };
export const QUARTER_NUMBERS = { altstadt: ALTSTADT_QUARTER, hafen: HAFEN_QUARTER };

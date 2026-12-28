// Alle Balancing-Zahlen des Spiels stehen hier und nur hier.
// Wer hier etwas ändert, lässt danach `npm run bot` laufen und nennt vorher und nachher.
//
// Aufbau: erst die Grundregeln, dann ein Abschnitt pro Viertel, am Ende werden die Abschnitte zusammengesetzt.
// Namen, Texte und Verhalten stehen in src/content/<viertel>/. Beides verbindet src/content/index.ts.

/** Karussell: So viele Lichter pro Ring, Sekunden für eine Runde, bis zum Start und bis zum nächsten Ring. */
export const KARU = { lights: 6, round: 1.1, wait: 0.25, next: 0.3, /** Hier darf der Ring liegen, als Faktor auf seinen Radius. */ spots: [1, 0.7, 0.85, 1.15, 1.3, 1.45, 1.6] };

/** Schwellen der Meilensteine (src/core/milestones.ts). Die Kennungen heißen nach ihnen, also nur ergänzen. */
export const MILES = { runs: [100, 500], stages: [100, 250], combos: [5, 10], power: [1e6, 1e9, 1e12] } as const;

export const RULES = {
  sparkRadius: 50,
  /** Ein Teilchen wird getroffen, wenn Abstand <= Explosionsradius + Anteil * eigener Radius. */
  hitShare: 0.4,
  /** So weit reichen Splitter und die Sprünge vom Zitteraal. Ohne Grenze treffen sie quer durchs Feld, und Explosionen zählen kaum. */
  shotRange: 600,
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
  /** Eine wartende Kombi zündet sofort, wenn sie nur noch diesen Anteil von dem treffen würde, was einmal in Reichweite lag. */
  comboHold: 0.75,
  /** So oft wird nachgezählt, als Anteil am Feld. */
  comboLook: 0.06,
  /** So viele Treffer will eine Kombi mindestens. Liegt in ihrer Reichweite weniger, holt sie Schritt für Schritt weiter aus. */
  comboWant: 4,
  comboStretch: [1, 1.25, 1.55, 1.9, 2.4, 3],
  holeDelay: 1.25,
  holeBlast: 170,
  /** Höchstens dieser Anteil vom Nachschub sind Sonderarten, egal wie viele freigeschaltet sind. */
  maxSpecial: 0.6,
  /** Fabrik: So viel vom Nachschub landet gezielt rund um die Kessel. */
  boilerCrowd: 0.22,
  /** Ab diesem Run hat jemand einen Wunsch. Der erste Run gehört dem Zünden. */
  wishRun: 2,
  /** Wunsch 1 kommt, sobald dieses Haus leuchtet, Wunsch 2 beim nächsten und so weiter. Gilt in jedem Viertel. */
  wishHouses: [1, 3, 5, 7, 9],
  /** Ein Wunsch bringt so viel vom Weg zum nächsten Haus. Damit ist er überall nur ein paar Runs wert. */
  wishShare: 0.5,
  /** Leuchtet ein Viertel fast ganz, ist sein Feld um so viel größer und voller als am Anfang. Es wächst mit jedem Haus. */
  growArea: 1,
  growHand: 0.4,
  /** So viel mehr Strom bringt alles, wenn das Viertel hell ist. Gleicht aus, dass Ketten auf dem größeren Feld kürzer werden. */
  growVolt: 1.5,
  /** Liegen mehrere ausgeglichene Arten (`guest`) im Feld, zählt der größte Ausgleich ganz, jeder weitere hoch dieser Zahl. */
  guestMore: 0.5,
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
  /** Ab so viel Gold bringt eine Kette den Jackpot, höchstens einmal pro Run. */
  jackpotAt: 3,
  /** Nur für die erste Kette eines Runs: so groß ist der Funke zusätzlich. */
  firstSpark: 1,
  clearBonus: 0.25,
  /** So oft zündet jede Kombi höchstens pro Kette. */
  comboMax: 1,
  /** Verstärkt den Bonus aller Kombis. */
  comboBonus: 1,
  /** Verstärkt den Idle-Strom aller fertigen Viertel. */
  idle: 1,
  /** So viele Stunden sammelt sich Idle-Strom höchstens an, während das Spiel zu ist. */
  idleHours: 2,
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
  /** Ausgleich der Mischungen: Liegt diese Art im Feld, während andere keinen Platz haben, bringt alles so viel mal mehr Strom. */
  guest?: Partial<Record<string, number>>;
  /** So oft kommt die Heimart neben ein Teilchen, mit dem sie eine Kombi bildet. */
  partner?: number;
  /** Geschenke: Leuchtet Haus Nummer x (ab 1), wirkt das dauerhaft und überall. */
  gifts?: Record<number, Effects>;
  /** Wünsche der Bewohner, der Reihe nach: Ziel und Belohnung in kW, rund 3 Runs. Text und Zählweise stehen beim Viertel. */
  wishes?: readonly WishNumbers[];
}
export interface WishNumbers { goal: number }
/** Diese beiden Geschenke gibt es in jedem Viertel, Haus 12 schenkt etwas Eigenes. */
const GIFTS = { 4: { mul: { volt: 1.1 } }, 8: { add: { gold: 0.003 } } } satisfies Record<number, Effects>;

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
  kerze: { cost: 74, grow: 4, max: 3, set: { spark: [1.4, 1.55, 1.7] } },
  druck: { cost: 120, mul: { blast: 1.12 } },
  wert1: { cost: 220, grow: 2.6, max: 5, add: { volt: 0.1 } },
  s: { cost: 520, set: { share_s: [0.07] } },
  feld: { cost: 1300, set: { hand: [50] }, mul: { area: 2.45 } },
  funke: { cost: 2300, add: { sparks: 1 } },
  s_n: { cost: 3600, grow: 3, max: 2, add: { shards: 1 } },
  feuer: { cost: 4200, grow: 2.4, max: 3, set: { rockets: [8, 9, 10] } },
  m: { cost: 5200, set: { share_m: [0.05] } },
  m_n: { cost: 10000, grow: 1.7, max: 3, add: { magnetCount: 1, magnetRadius: 15 } },
  brock: { cost: 11000, mul: { brock: 1.2 } },
  gold: { cost: 13000, mul: { gold: 2.5 } },
  karu: { cost: 11000, grow: 2, max: 2, add: { karuRings: 1 } },
  loch: { cost: 19000, set: { holeCount: [14], holeRadius: [420] } },
  volt: { cost: 26000, mul: { volt: 1.5 } },
  voll: { cost: 35000, set: { clearBonus: [0.5] } },
} satisfies Record<string, SkillNumbers>;
const ALTSTADT_QUARTER = {
  houses: [66, 390, 1500, 5000, 14000, 29000, 51000, 85000, 120000, 180000, 240000, 300000],
  idle: 10,
  gifts: { ...GIFTS, 12: { add: { jackpotAt: -1 } } },
  wishes: [{ goal: 30 }, { goal: 3 }, { goal: 5 }, { goal: 10 }, { goal: 1 }],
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
  aal: { cost: 120000, set: { share_aal: [0.06] } },
  salz: { cost: 77000, grow: 2.2, max: 3, add: { waterHits: 1 } },
  idle1: { cost: 9000, grow: 1.25, max: 4, mul: { idle: 1.25 } },
  b_w: { cost: 84000, grow: 1.75, max: 5, add: { value_b: 1.5 } },
  aal_n: { cost: 360000, grow: 1.8, max: 2, add: { eelJumps: 1 } },
  feld2: { cost: 230000, grow: 1.6, max: 3, add: { hand: 5, area: 46000 } },
  zwil: { cost: 570000, set: { share_zwil: [0.04] } },
  flut: { cost: 360000, grow: 1.5, max: 3, add: { floodHeight: 40, comboBonus: 0.5 } },
  echo: { cost: 320000, grow: 1.3, max: 3, add: { echoCount: 1, echoSize: 0.3, comboBonus: 0.5 } },
  zwil_w: { cost: 520000, grow: 1.4, max: 4, add: { value_zwil: 4 } },
  atem1: { cost: 430000, grow: 1.35, max: 5, add: { breath: 0.12 } },
} satisfies Record<string, SkillNumbers>;
const HAFEN_QUARTER = {
  houses: [390000, 940000, 1800000, 2600000, 3500000, 4800000, 6100000, 7900000, 10000000, 13000000, 16000000, 19000000],
  idle: 230,
  gifts: { ...GIFTS, 12: { mul: { firstSpark: 1.5 } } },
  wishes: [{ goal: 20 }, { goal: 2 }, { goal: 25 }, { goal: 1 }, { goal: 6 }],
  homeShare: 0.04,
  mul: { volt: 1.9, hand: 1.4, area: 2.79, blast: 1.25 },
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
  wind: { bonus: 10 },
  walze: { bonus: 10 },
} satisfies Record<string, ComboNumbers>;
/** Zuschlag auf Arten mit Wert 1, sodass sie je Stufe 1,6-mal so viel bringen. */
const TIMES_1_6 = [0.6, 1.56, 3.1, 5.55, 9.5] as const;
export const BAHNHOF_SKILLS = {
  regen: { cost: 25000000, add: { sparks: 4 }, mul: { volt: 1.35 } },
  knall: { cost: 43000000, mul: { sparks: 0.5, spark: 2 } },
  funke7: { cost: 53000000, add: { sparks: 1 } },
  bahn: { cost: 1200000, grow: 2.3, max: 4, add: { tramRange: 80 } },
  feld3: { cost: 14000000, grow: 1.5, max: 3, add: { hand: 7, area: 70000 } },
  takt: { cost: 43000000, set: { trams: [2] } },
  pfeil: { cost: 6000000, set: { share_pfeil: [0.1] } },
  pfeil_n: { cost: 13000000, grow: 1.6, max: 3, add: { arrowRange: 80 } },
  mix5: { cost: 11000000, add: { mix: 1 } },
  s_x: { cost: 14000000, set: { pierce: [450] } },
  pfeil_x: { cost: 100000000, set: { arrowBounce: [1] }, mul: { arrowRange: 1.4 } },
  s_w: { cost: 2600000, grow: 1.8, max: 5, set: { value_s: TIMES_1_6 } },
  wert2: { cost: 9000000, grow: 2, max: 5, mul: { volt: 1.15 } },
  gold2: { cost: 25000000, grow: 1.4, max: 3, mul: { gold: 1.2 } },
  m_w: { cost: 14000000, grow: 1.3, max: 5, set: { value_m: TIMES_1_6 } },
  kombo1: { cost: 13000000, grow: 1.4, max: 5, add: { comboBonus: 1.5 } },
  wind: { cost: 14000000, grow: 1.6, max: 3, add: { windRange: 160, comboBonus: 1 } },
  walze: { cost: 15000000, grow: 1.6, max: 3, add: { rollWidth: 60, comboBonus: 1 } },
  idle2: { cost: 5400000, grow: 1.3, max: 3, add: { idleHours: 2 } },
} satisfies Record<string, SkillNumbers>;
const BAHNHOF_QUARTER = {
  houses: [0.7, 1.6, 4.5, 7.5, 13, 20, 28, 38, 50, 64, 81, 100].map((p) => p * 16500000),
  idle: 34000,
  homeShare: 0.06,
  mul: { hand: 1, area: 3.17, volt: 29, blast: 1.6 },
  gifts: { ...GIFTS, 12: { add: { overfill: 1 } } },
  wishes: [{ goal: 50 }, { goal: 2 }, { goal: 3 }, { goal: 45 }, { goal: 5 }],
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
  kasten: { cost: 200000, add: { slots: 1 } },
  nach: { cost: 320000, set: { relight: [2.2] } },
  domino: { cost: 400000, set: { domino: [0.013] } },
} satisfies Record<string, SkillNumbers>;

// ==================== Fabrik ====================
const FABRIK_BASE = {
  /** Kessel: Anzahl, Umkreis für den Druck, Größe des Kessels selbst (dort liegt nichts). */
  boilers: 3,
  boilerArea: 120,
  boilerBody: 38,
  /** So viele Teilchen, bis er knallt, so weit reicht der Knall, Verstärkung davon. */
  boilerNeed: 8,
  boilerReach: 190,
  boilerBlast: 1,
  /** Der erste Kessel startet zu diesem Anteil gefüllt. */
  boilerStart: 0,
  /** Ein Knall bringt so oft die Kettenlänge als Strom. */
  steam: 0,
  /** Akku: höchste Ladung, pro Ladung so oft der Wert obendrauf und so viel mehr Radius. */
  chargeMax: 3,
  /** So viel Ladung bringt ein neuer Akku schon mit. */
  chargeStart: 0,
  chargeWorth: 1,
  chargeReach: 0.07,
  share_akku: 0,
  value_akku: 0,
  /** Supernova: Radius, Zuschlag aus dem Baum, Zuschlag je Ladung. */
  novaReach: 150,
  novaBlast: 0,
  novaCharge: 25,
  shortCount: 5,
  /** Trümmer je Brocken. */
  debris: 0,
  /** Jede gezündete Kombi macht den Rest der Kette um so viel wertvoller. */
  rush: 0,
  /** Schalter Nachbeben: jede wievielte Explosion, und wie viel größer. */
  quakeEvery: 8,
  quake: 0,
  /** Schalter Spezialist: Faktor auf den Anteil der ersten Art der Mischung. */
  focus: 1,
  /** Dafür sind alle anderen Sonderarten der Mischung um diesen Faktor seltener. */
  unfocus: 1,
};
const FABRIK_KINDS = {
  akku: { r: 16, blast: 58, value: 2 },
} satisfies Record<string, KindNumbers>;
const FABRIK_COMBOS = {
  super: { bonus: 5 },
  kurz: { bonus: 5 },
} satisfies Record<string, ComboNumbers>;
export const FABRIK_SKILLS = {
  akku: { cost: 330000000, set: { share_akku: [0.1] } },
  kessel: { cost: 230000000, grow: 1.75, max: 4, mul: { boilerBlast: 1.1 } },
  aal_w: { cost: 230000000, grow: 1.58, max: 5, set: { value_aal: TIMES_1_6 } },
  akku_n: { cost: 400000000, grow: 2.0, max: 3, add: { chargeMax: 1, chargeStart: 1 } },
  ventil: { cost: 400000000, grow: 2.11, max: 3, add: { boilerNeed: -1 } },
  slot2: { cost: 1200000000, add: { slots: 1 } },
  spez: { cost: 1100000000, set: { focus: [1.8], unfocus: [0.9] } },
  welle2: { cost: 540000000, grow: 1.65, max: 4, mul: { blast: 1.02 } },
  akku_w: { cost: 400000000, grow: 1.45, max: 5, add: { value_akku: 2 } },
  super: { cost: 480000000, grow: 1.68, max: 3, add: { novaBlast: 30 } },
  kurz: { cost: 480000000, grow: 1.68, max: 3, add: { shortCount: 2 } },
  feld4: { cost: 570000000, grow: 1.88, max: 3, add: { hand: 5, area: 42000 } },
  b_x: { cost: 440000000, set: { debris: [1] } },
  pfeil_w: { cost: 710000000, grow: 1.22, max: 5, set: { value_pfeil: TIMES_1_6 } },
  rausch: { cost: 810000000, grow: 1.4, max: 5, add: { rush: 0.1 } },
  beben: { cost: 2050000000, set: { quake: [1.4] } },
  dampf: { cost: 790000000, set: { steam: [90] } },
  idle3: { cost: 30000000, grow: 1.1, max: 4, mul: { idle: 1.1 } },
} satisfies Record<string, SkillNumbers>;
const FABRIK_QUARTER = {
  guest: { zwil: 2.2 },
  houses: [1, 2.5, 5.5, 7.5, 13, 20, 28, 38, 50, 64, 81, 100].map((p) => p * 550000000),
  idle: 1300000,
  gifts: { ...GIFTS, 12: { add: { boilerStart: 0.5 } } },
  wishes: [{ goal: 2 }, { goal: 40 }, { goal: 1 }, { goal: 10 }, { goal: 4 }],
  homeShare: 0.06,
  mul: { hand: 0.85, area: 3.09, volt: 95, blast: 1.6 },
} satisfies QuarterNumbers;

// ==================== Rummel ====================
const RUMMEL_BASE = {
  /** Spiegel: Größe des gespiegelten Funkens im Vergleich zum echten. mirrors = 1 links und rechts, 2 auch oben und unten. */
  mirrorSpark: 0.6,
  mirrors: 1,
  /** Discokugel: So viele Sonderarten macht sie nach. */
  discoMoves: 1,
  share_disco: 0,
  value_disco: 0,
  /** Goldkugel: Chance je Nachschub, so viele liegen am Anfang des Runs, und jeder wievielte Run startet mit einer mehr. */
  goldkChance: 0,
  goldkStart: 0,
  goldkEvery: 0,
  /** Gold: So viel Strom der Kette bringt ein Jackpot, und Faktor auf die Chance direkt nach einem Gold. */
  jackpotShare: 1,
  /** Dirigent: So viel weiter dürfen die Teile einer Kombi auseinander liegen. */
  comboReach: 1,
  /** So viele Goldkugeln legt ein Jackpot ins Feld. */
  jackpotBall: 0,
  goldRush: 1,
  /** Konfetti: neue Teilchen und Explosion. */
  confetti: 10,
  confettiReach: 150,
  /** Zugabe: Stärke der Wiederholung, und Explosion, wenn es nichts zu wiederholen gibt. */
  encoreSize: 1,
  encoreReach: 200,
  /** Sammelpunkt: Magnete holen Sonderarten zuerst, Gezogene bringen so viel mehr. */
  gather: 0,
  /** Zweite Luft: wie Langer Atem, ab einem späteren Glied. */
  breathFrom2: 40,
  breath2: 0,
  /** So oft pro Run gibt ein leeres Feld den Funken zurück. */
  freeRide: 0,
};
const RUMMEL_KINDS = {
  disco: { r: 15, blast: 58, value: 1 },
  goldk: { r: 13, blast: 58, value: 120, most: 2 },
} satisfies Record<string, KindNumbers>;
const RUMMEL_COMBOS = {
  konf: { bonus: 5 },
  zug: { bonus: 5 },
} satisfies Record<string, ComboNumbers>;
export const RUMMEL_SKILLS = {
  disco: { cost: 13000000000, set: { share_disco: [0.06] } },
  spiegel: { cost: 2500000000, grow: 1.75, max: 4, add: { mirrorSpark: 0.1 } },
  goldx: { cost: 4000000000, grow: 1.6, max: 5, add: { goldExtra: 0.15 } },
  goldk: { cost: 42000000000, set: { goldkChance: [0.15] } },
  mix6: { cost: 15000000000, add: { mix: 1 } },
  dirig: { cost: 130000000000, set: { comboMax: [2], comboReach: [1.1] }, mul: { volt: 0.95 } },
  jack: { cost: 65000000000, set: { jackpotBall: [1] } },
  feld5: { cost: 38000000000, grow: 1.7, max: 3, add: { hand: 6, area: 36000 } },
  konf: { cost: 32000000000, grow: 1.6, max: 3, add: { confetti: 3 } },
  zug: { cost: 32000000000, grow: 1.6, max: 3, add: { encoreSize: 0.2 } },
  m_x: { cost: 86000000000, set: { gather: [3] } },
  atem2: { cost: 32000000000, grow: 1.45, max: 5, add: { breath2: 0.1 } },
  disco_w: { cost: 6000000000, grow: 1.45, max: 5, set: { value_disco: TIMES_1_6 } },
  goldk_n: { cost: 79000000000, grow: 1.25, max: 4, add: { goldkChance: 0.05 } },
  jack_w: { cost: 71000000000, grow: 1.5, max: 4, add: { jackpotShare: 0.1 } },
  wert3: { cost: 60000000000, grow: 1.5, max: 5, mul: { volt: 1.06 } },
  zurueck: { cost: 86000000000, grow: 1.6, max: 2, add: { freeRide: 1 } },
  idle4: { cost: 1500000000, grow: 1.15, max: 3, mul: { idle: 1.1 } },
  rush: { cost: 160000000000, set: { goldRush: [2] } },
  disco_x: { cost: 170000000000, add: { discoMoves: 1 } },
  funke8: { cost: 220000000000, add: { sparks: 1 } },
  kabinett: { cost: 220000000000, set: { mirrors: [2] } },
} satisfies Record<string, SkillNumbers>;
const RUMMEL_QUARTER = {
  houses: [1, 2.5, 5.5, 8, 13, 20, 28, 38, 50, 64, 81, 100].map((p) => p * 39000000000),
  idle: 42000000,
  gifts: { ...GIFTS, 12: { set: { goldkEvery: [10] } } },
  wishes: [{ goal: 5 }, { goal: 15 }, { goal: 3 }, { goal: 1 }, { goal: 55 }],
  homeShare: 0.1,
  partner: 0.5,
  mul: { area: 3.95, hand: 1, volt: 950, blast: 1.7 },
} satisfies QuarterNumbers;

// ==================== Hochhäuser ====================
const HOCHHAUS_BASE = {
  /** Türme im Feld, Stockwerke je Turm, und so lange (Sekunden) ist das nächste Stockwerk noch nicht treffbar. */
  towers: 8,
  floors: 2,
  /** So viel mehr als ein normales Teilchen bringt jedes Stockwerk. */
  floorWorth: 2,
  floorRest: 0.3,
  /** Einsturz: Das letzte Stockwerk explodiert so oft so weit wie ein Brocken. 0 = aus. */
  collapse: 0,
  /** Antenne: Umkreis, Faktor auf den Strom darin, und so viele Antennen verstärken sich höchstens gegenseitig. */
  antennaRange: 200,
  antennaFactor: 2,
  antennaStack: 1,
  /** Zuschlag auf den Strom aller Sonderarten. */
  specialWorth: 0,
  /** Satellit: Zahl der Einschläge, ihr Radius, Sekunden bis zum ersten und bis zum nächsten. */
  satellites: 3,
  satelliteBlast: 130,
  satelliteWait: 0.55,
  satelliteStep: 0.3,
  /** Volllast: so viel mehr bringt der Rest der Kette, so viele Akkus werden voll, so weit reicht der Stoß. */
  fullLoad: 0.5,
  fullCells: 3,
  fullBlast: 150,
  /** Urknall: Umkreis, aus dem alles in einen Punkt fällt, Raketen danach. */
  bangRadius: 500,
  bangRockets: 12,
  bangDelay: 1.15,
  bangBlast: 200,
  /** Zwilling: so viele Partner kommen mit. */
  partners: 1,
  /** Zitteraal: Am letzten Ziel teilt sich der Strom in zwei, so oft springt jeder Zweig noch. */
  eelFork: 0,
  /** Schalter Großes Finale: Jede weitere verschiedene Kombi der Kette bringt ihren Bonus noch so oft dazu. */
  encore: 0,
  /** Die beiden Teile einer Kombi dürfen so viel weiter auseinander liegen. */
  comboNear: 0,
  share_ant: 0,
  /** Türme stellt die Feldregel auf, nie der Nachschub. */
  share_turm: 0,
};
const HOCHHAUS_KINDS = {
  turm: { r: 16, blast: 58, value: 1 },
  ant: { r: 15, blast: 45, value: 1 },
} satisfies Record<string, KindNumbers>;
const HOCHHAUS_COMBOS = {
  satel: { bonus: 5 },
  voll2: { bonus: 5 },
  urknall: { bonus: 15 },
} satisfies Record<string, ComboNumbers>;
export const HOCHHAUS_SKILLS = {
  ant: { cost: 780000000000, set: { share_ant: [0.1] } },
  turm: { cost: 540000000000, grow: 1.7, max: 4, add: { towers: 1, hand: 1 } },
  sonder: { cost: 540000000000, grow: 1.45, max: 6, add: { specialWorth: 0.15 } },
  ant_n: { cost: 970000000000, grow: 1.7, max: 3, add: { antennaRange: 25 } },
  ant_w: { cost: 850000000000, grow: 1.5, max: 5, add: { antennaFactor: 0.2 } },
  slot3: { cost: 1800000000000, add: { slots: 1 } },
  stock: { cost: 1800000000000, grow: 2, max: 2, add: { floors: 1, floorWorth: 4 } },
  finale: { cost: 1400000000000, set: { encore: [4] } },
  satel: { cost: 1300000000000, grow: 1.7, max: 3, add: { satellites: 1 } },
  voll2: { cost: 1300000000000, grow: 1.7, max: 3, add: { fullLoad: 0.15 } },
  welle3: { cost: 1200000000000, grow: 1.6, max: 4, mul: { blast: 1.02 } },
  feld6: { cost: 1400000000000, grow: 1.7, max: 3, add: { hand: 6, area: 40000 } },
  zwil_x: { cost: 1150000000000, set: { partners: [2] } },
  aal_x: { cost: 2400000000000, set: { eelFork: [1] } },
  eng: { cost: 3900000000000, mul: { area: 0.88, comboBonus: 0.75 } },
  kombo2: { cost: 2400000000000, grow: 1.22, max: 5, add: { comboBonus: 2.5 } },
  einsturz: { cost: 2900000000000, set: { collapse: [1] }, add: { floorWorth: 6 } },
  urknall: { cost: 3900000000000, grow: 1.5, max: 2, add: { bangRockets: 4 } },
  idle5: { cost: 75e9, grow: 1.1, max: 4, mul: { idle: 1.1 } },
} satisfies Record<string, SkillNumbers>;
const HOCHHAUS_QUARTER = {
  guest: { pfeil: 2, zwil: 2.5 },
  houses: [2, 5, 9, 13, 18, 24, 31, 40, 51, 65, 81, 100].map((p) => p * 900000000000),
  idle: 280000000,
  gifts: { ...GIFTS, 12: { add: { comboNear: 15 } } },
  wishes: [{ goal: 25 }, { goal: 10 }, { goal: 3 }, { goal: 6 }, { goal: 65 }],
  homeShare: 0.06,
  mul: { area: 4.25, volt: 5400, blast: 1.7 },
} satisfies QuarterNumbers;

// ==================== Reaktor ====================
/** Feste Größen und Zeiten: Kern (Körper, bis zur Explosion), Zerfall des Spalters, Kombis. */
export const REAKTOR = {
  coreBody: 72,
  /** Auf großen Feldern wächst er mit: dieser Anteil der kürzeren Seite. Sonst wäre er spät nur noch ein Punkt. */
  coreShare: 0.06,
  coreDelay: 0.25,
  /** Sekunden, bis neue Teilchen da sind, und so weit weg landen sie. */
  decay: 0.3,
  decayReach: [48, 66, 84],
  splitTime: 0.5,
  sunDelay: 0.7,
  /** Nachschub der Sonne: Sekunden bis zum zweiten Schein und wie groß er ist. */
  sunAgain: 0.6,
  sunShare: 0.6,
  sunRain: 25,
  stormLead: 0.3,
  stormTime: 1.1,
  /** Dauerfeuer: Sekunden bis zum ersten Finale und höchstens dazwischen. */
  volleyLead: 0.3,
  volley: 0.4,
};
const REAKTOR_BASE = {
  /** Kern: So viele geplatzte Teilchen braucht er, so weit reicht er, so oft zündet er je Kette, Strom x Kettenlänge. */
  coreNeed: 110,
  coreBlast: 320,
  coreTimes: 1,
  /** Zweite Zündung: Dafür reicht dieser Anteil der Ladung. */
  coreAgain: 0.35,
  coreGain: 0,
  /** Spalter: In so viele Teilchen zerfällt er, und in so viele zerfallen die wieder. */
  fission: 3,
  grand: 0,
  /** So viele übrige Teilchen aus Spaltern zählen beim Nachschub nicht mit, sonst bleibt kein Platz für Sonderarten. */
  spare: 0,
  share_spalt: 0,
  value_spalt: 0,
  splitCount: 12,
  splitBlast: 200,
  sunBlast: 420,
  stormWidth: 200,
  /** Dauerfeuer: So stark kommen die Finale zurück. */
  volley: 0.5,
  /** Endloser Atem: Ab diesem Glied bringt jedes Teilchen so viel mehr. */
  breathFar: 60,
  breathLast: 0,
  /** Schalter Reinform: Faktor auf normale Teilchen, höchstens so viele Sonderarten. */
  pure: 1,
  mixCap: 99,
  /** Schalter Kritische Masse. */
  criticalFrom: 80,
  critical: 1,
};
const REAKTOR_KINDS = {
  spalt: { r: 17, blast: 50, value: 2 },
} satisfies Record<string, KindNumbers>;
const REAKTOR_COMBOS = {
  kspalt: { bonus: 5 },
  sonne: { bonus: 5 },
  sturm: { bonus: 10 },
  dauer: { bonus: 10 },
} satisfies Record<string, ComboNumbers>;
export const REAKTOR_SKILLS = {
  spalt: { cost: 5800000000000, set: { share_spalt: [0.07] }, add: { spare: 20, value_spalt: 10 } },
  kern_n: { cost: 5400000000000, grow: 1.5, max: 4, add: { coreNeed: -7 } },
  wert4: { cost: 5400000000000, grow: 1.33, max: 8, mul: { volt: 1.08 } },
  spalt_n: { cost: 13000000000000, grow: 1.6, max: 2, add: { fission: 1 } },
  spalt_w: { cost: 9600000000000, grow: 1.3, max: 5, add: { value_spalt: 0.8 } },
  kern_r: { cost: 11000000000000, grow: 1.35, max: 4, add: { coreBlast: 25 } },
  kern_w: { cost: 9600000000000, grow: 1.3, max: 5, add: { coreGain: 160 } },
  kspalt: { cost: 13000000000000, grow: 1.4, max: 3, add: { splitCount: 4 } },
  sonne: { cost: 13000000000000, grow: 1.4, max: 3, add: { sunBlast: 40 } },
  feld7: { cost: 17000000000000, add: { hand: 6, area: 55000 } },
  akku_x: { cost: 15500000000000, add: { chargeStart: 2 } },
  rein: { cost: 12500000000000, set: { pure: [62], mixCap: [4] } },
  masse: { cost: 21000000000000, set: { critical: [1.4] } },
  spalt_x: { cost: 27000000000000, set: { grand: [2] }, add: { spare: 30 } },
  atem3: { cost: 22000000000000, grow: 1.18, max: 6, add: { breathLast: 0.2 } },
  sturm: { cost: 30000000000000, grow: 1.4, max: 2, add: { stormWidth: 40 } },
  dauer: { cost: 30000000000000, grow: 1.4, max: 2, add: { volley: 0.15 } },
  ant_x: { cost: 10000000000000, set: { antennaStack: [3] }, add: { antennaFactor: 0.8 } },
  kern_x: { cost: 17500000000000, set: { coreTimes: [2] }, add: { coreGain: 200 } },
} satisfies Record<string, SkillNumbers>;
const REAKTOR_QUARTER = {
  guest: { pfeil: 1.85, zwil: 1.75, m: 1.1 },
  houses: [2, 5, 9, 13, 18, 24, 31, 40, 51, 65, 81, 100].map((p) => p * 7800000000000),
  idle: 1500000000,
  homeShare: 0.06,
  mul: { area: 4.9, volt: 12000, blast: 1.7 },
  gifts: { ...GIFTS },
  wishes: [{ goal: 5 }, { goal: 20 }, { goal: 2 }, { goal: 6 }, { goal: 90 }],
} satisfies QuarterNumbers;

// ==================== Zusammensetzen ====================
export const BASE = { ...CORE_BASE, ...ALTSTADT_BASE, ...HAFEN_BASE, ...BAHNHOF_BASE, ...KASTEN_BASE, ...FABRIK_BASE, ...RUMMEL_BASE, ...HOCHHAUS_BASE, ...REAKTOR_BASE };
export type Stat = keyof (typeof CORE_BASE & typeof ALTSTADT_BASE & typeof HAFEN_BASE & typeof BAHNHOF_BASE & typeof KASTEN_BASE & typeof FABRIK_BASE & typeof RUMMEL_BASE & typeof HOCHHAUS_BASE & typeof REAKTOR_BASE);
export const KIND_NUMBERS = { ...ALTSTADT_KINDS, ...HAFEN_KINDS, ...BAHNHOF_KINDS, ...FABRIK_KINDS, ...RUMMEL_KINDS, ...HOCHHAUS_KINDS, ...REAKTOR_KINDS };
export const COMBO_NUMBERS = { ...ALTSTADT_COMBOS, ...HAFEN_COMBOS, ...BAHNHOF_COMBOS, ...FABRIK_COMBOS, ...RUMMEL_COMBOS, ...HOCHHAUS_COMBOS, ...REAKTOR_COMBOS };
export const SKILL_NUMBERS = { ...ALTSTADT_SKILLS, ...HAFEN_SKILLS, ...BAHNHOF_SKILLS, ...KASTEN_SKILLS, ...FABRIK_SKILLS, ...RUMMEL_SKILLS, ...HOCHHAUS_SKILLS, ...REAKTOR_SKILLS };
export const QUARTER_NUMBERS = { altstadt: ALTSTADT_QUARTER, hafen: HAFEN_QUARTER, bahnhof: BAHNHOF_QUARTER, fabrik: FABRIK_QUARTER, rummel: RUMMEL_QUARTER, hochhaus: HOCHHAUS_QUARTER, reaktor: REAKTOR_QUARTER };

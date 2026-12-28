import type { COMBO_NUMBERS, ComboNumbers, KIND_NUMBERS, KindNumbers, QUARTER_NUMBERS, QuarterNumbers, SkillNumbers, Stat, WishNumbers } from '../data/balance';
import type { Chain, Combo, Origin, Popped } from '../core/chain';
import type { Stats } from '../core/game';
import type { Field, Particle } from '../core/field';
import type { Rng } from '../core/rng';

export type Kind = keyof typeof KIND_NUMBERS;
export type ComboId = keyof typeof COMBO_NUMBERS;
export type QuarterId = keyof typeof QUARTER_NUMBERS;
export type SkillId = string;

/** Texte und Verhalten eines Teilchens. Die Zahlen stehen in balance.ts. */
export interface KindInfo {
  name: string;
  hint: string;
  /** Dieser Wert macht nur die Explosionen dieser Art größer. */
  blastStat?: Stat;
  /** Seltene Art: Mit dieser Chance liegt nach jedem Funken eine im Nachschub. Sie steht nicht in der Mischung und braucht `most`. */
  chance?: Stat;
  /** Gehört fest zur Feldregel ihres Viertels: Discokugeln machen sie nicht nach. */
  bound?: true;
  /** Beim Legen, zum Beispiel für eigenen Zustand in p.data. add legt sofort ein weiteres dazu, zum Beispiel einen Partner. */
  onPlace?(p: Particle, f: Field, st: Stats, rng: Rng, add: (kind: Kind) => Particle): void;
  /** Nach jedem Funken, solange es noch liegt. So lädt sich etwas über mehrere Funken auf. */
  onTurn?(p: Particle, f: Field, st: Stats): void;
  /**
   * Der Strom ist angekommen. 'pop' (Standard) = platzt, 'stay' = platzt und zählt, bleibt aber liegen (Stockwerke),
   * 'absorb' = schluckt den Treffer. Wer nicht 'pop' meldet, muss mitzählen, damit die Kette endet.
   */
  onHit?(chain: Chain, p: Particle): 'pop' | 'stay' | 'absorb';
  /** Was beim Platzen passiert, bevor die eigene Explosion kommt. */
  onPop?(chain: Chain, me: Popped): void;
}
export interface ComboInfo {
  name: string;
  /** Erklärung, erst nach der Entdeckung zu sehen. */
  text: string;
  /** Zwei oder mehr verschiedene Arten, die nah beieinander platzen müssen. */
  parts?: readonly Kind[];
  /** Doppelkombi: Diese Kombis müssen in derselben Kette zünden. */
  combos?: readonly ComboId[];
  /** Diese Werte wachsen, wenn in normaler Reichweite kaum noch etwas liegt. So trifft das Finale fast immer. */
  reach?: readonly Stat[];
  /** Wartet, bis die anderen Kombis der Kette gelaufen sind. */
  late?: true;
  /** Diese Werte wachsen mit, wenn das Finale mit anderer Stärke wiederholt wird (chain.encore). Radien wachsen von selbst. */
  grows?: readonly Stat[];
  /** Zündet erst ab diesem Viertel. */
  from?: QuarterId;
  /** Das Finale nach der normalen Kette. */
  finale(chain: Chain, at: Combo): void;
}
export interface SkillInfo {
  name: string;
  /** Ein kurzer Satz, was neu ist. Fehlt bei reinen Verstärkungen: Das Fenster zeigt „jetzt“ und „danach“ von selbst. */
  text?: string;
  /** Richtung im Baum. Der Ring ergibt sich aus quarter, die Reihenfolge im Ring aus der Reihenfolge in der Datei. */
  branch: BranchId;
  /** Pixelbild aus src/view/icons.ts. Fehlt es: das der neuen Art oder des Astes. */
  icon?: string;
  /** Alle genannten Skills müssen mindestens diese Stufe haben. */
  need?: Record<SkillId, number>;
  /** Einer davon reicht. */
  needAny?: Record<SkillId, number>;
  /** Großer Skill: wirkt nur, wenn er im Schaltkasten steckt. */
  switch?: boolean;
  /** Erst kaufbar, wenn dieses Viertel offen ist. */
  quarter?: QuarterId;
  /** Unsichtbar, bis die Kombi entdeckt ist. */
  combo?: ComboId;
  unlocks?: Kind;
}
/** Ast im Baum. */
export interface Branch { name: string; color: string }
export type BranchId = 'zuendung' | 'welle' | 'feld' | 'arten' | 'kombis' | 'strom' | 'netz';

/** Fläche im Feld mit eigener Regel, zum Beispiel ein Wasserbecken. Mit x2, y2 eine Linie. data bleibt zwischen den Funken erhalten. */
export interface Zone { id: number; x: number; y: number; r: number; x2?: number; y2?: number; /** So groß ist das Ding in der Mitte. Dort liegt kein Teilchen. */ solid?: number; data?: Record<string, number> }

/**
 * Regel, die in jede Kette eingreift: Feldregel eines Viertels, Schalter, Meister-Skills, Langer Atem ...
 * Sie läuft immer und entscheidet selbst an den Werten (chain.st), ob sie gilt.
 * Gemerktes pro Kette gehört in chain.memo, denn Vorschau und Kette laufen nebeneinander. Zufall gibt es nur in chain.luck.
 */
export interface ChainRule {
  /** Der Funke fällt. Weitere Zündstellen mit chain.explode. */
  onSpark?(chain: Chain, at: { x: number; y: number; r: number }): void;
  /** Ein Teilchen ist geplatzt, vor dem Verhalten seiner Art. */
  onPop?(chain: Chain, me: Popped): void;
  /** Faktor auf den Strom des nächsten Teilchens. Nie unter 1 wegen langer Kette. */
  worth?(chain: Chain, p: Particle, from: Origin): number;
  /** Faktor auf den Radius einer Explosion. */
  reach?(chain: Chain, p: Particle): number;
  /** Die normale Kette ist durch, die Kombis kommen erst noch. Einmal pro Kette. */
  onCalm?(chain: Chain): void;
  /** Auch die bekannten Kombis sind durch. Kommt nach jeder unbekannten und nach jeder Zündung hier noch einmal, muss also selbst mitzählen. */
  onEnd?(chain: Chain): void;
  /** Eine Kombi zündet jetzt wirklich, ihr Bonus ist schon gebucht. */
  onFinale?(chain: Chain, combo: Combo): void;
}
/** Eigene Feldregel eines Viertels. Gilt nur dort. */
export interface FieldRule extends ChainRule {
  zones?(st: Stats, w: number, h: number, rng: Rng): Zone[];
  /** Vorschlag, wo das nächste Teilchen liegen soll. Nichts = wie überall. */
  spot?(f: Field, rng: Rng, st: Stats): { x: number; y: number } | undefined;
  /** Diese Art muss als Nächstes ins Feld, zum Beispiel ein Turm, wenn einer fehlt. Nichts = wie überall. */
  kind?(f: Field, st: Stats): Kind | undefined;
  /** Nach jedem Funken. */
  onTurn?(f: Field, st: Stats): void;
}
export interface QuarterInfo {
  name: string;
  /** Der Name ist Mehrzahl: Die Hochhäuser leuchten, der Hafen leuchtet. */
  many?: boolean;
  /** Leuchtet dieses Viertel, öffnet das hier. */
  after?: QuarterId;
  /** Kurzer Satz zur Feldregel, erscheint beim ersten Besuch. */
  rule?: string;
  houses: readonly string[];
  /** Diese Art liegt hier immer im Feld, zusätzlich zur Mischung. */
  home?: Kind;
  field?: FieldRule;
  /** Eigener Text zu einem Geschenk (Hausnummer ab 1). Fehlt er, steht dort die Wirkung mit ihrem Namen aus labels. */
  gifts?: Record<number, string>;
  /** Wünsche der Bewohner, gleich viele wie in balance.ts. */
  wishes?: readonly WishInfo[];
}
/** Wunsch eines Bewohners: kein Zeitlimit, kein Scheitern. Er verrät nie eine Kombi. */
export interface WishInfo {
  /** Das Ziel dahinter, zum Beispiel '3 Brocken in einer Kette'. */
  text: string;
  /** chain = am Stück in einer Kette, run = in einem Run, ever = zählt über alle Runs weiter. */
  per: 'chain' | 'run' | 'ever';
  /** Was die fertige Kette dafür gebracht hat. Eigenes merkt sich das Viertel vorher in chain.memo. */
  count(chain: Chain): number;
  /** Diese Art muss im Feld vorkommen, sonst wartet der Wunsch. */
  kind?: Kind;
}

export type KindDef = KindInfo & KindNumbers;
export type ComboDef = ComboInfo & ComboNumbers;
export type SkillDef = SkillInfo & SkillNumbers;
/** house = Haus, das leuchten muss, damit der Wunsch kommt. */
export type WishDef = WishInfo & WishNumbers & { house: number; reward: number };
export type QuarterDef = Omit<QuarterInfo, 'gifts' | 'wishes'> & Omit<QuarterNumbers, 'houses' | 'wishes'> & {
  goals: readonly number[];
  giftTexts: Record<number, string>;
  wishes: readonly WishDef[];
};

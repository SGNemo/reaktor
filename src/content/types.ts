import type { COMBO_NUMBERS, ComboNumbers, KIND_NUMBERS, KindNumbers, QUARTER_NUMBERS, QuarterNumbers, SkillNumbers, Stat } from '../data/balance';
import type { Chain, Combo, Popped } from '../core/chain';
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
  /** Beim Legen, zum Beispiel für eigenen Zustand in p.data. */
  onPlace?(p: Particle, f: Field, st: Stats, rng: Rng): void;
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
  /** Das Finale nach der normalen Kette. */
  finale(chain: Chain, at: Combo): void;
}
export interface SkillInfo {
  name: string;
  /** Ein kurzer Satz ohne Zahlen. Das Fenster zeigt „jetzt“ und „danach“ von selbst. */
  text: string;
  branch: string;
  /** Spalte und Zeile, gezählt vom Ursprung des Astes. */
  at: readonly [number, number];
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
export interface Branch { name: string; color: string; origin: readonly [number, number] }

/** Fläche im Feld mit eigener Regel, zum Beispiel ein Wasserbecken. data bleibt zwischen den Funken erhalten. */
export interface Zone { id: number; x: number; y: number; r: number; data?: Record<string, number> }
/** Eigene Feldregel eines Viertels. */
export interface FieldRule {
  zones?(st: Stats, w: number, h: number, rng: Rng): Zone[];
  /** Läuft bei jedem geplatzten Teilchen. Gemerktes pro Kette gehört in chain.memo, denn Vorschau und Kette laufen nebeneinander. */
  onPop?(chain: Chain, me: Popped): void;
  /** Nach jedem Funken. */
  onTurn?(f: Field, st: Stats): void;
}
export interface QuarterInfo {
  name: string;
  /** Leuchtet dieses Viertel, öffnet das hier. */
  after?: QuarterId;
  /** Kurzer Satz zur Feldregel, erscheint beim ersten Besuch. */
  rule?: string;
  houses: readonly string[];
  /** Diese Art liegt hier immer im Feld, zusätzlich zur Mischung. */
  home?: Kind;
  field?: FieldRule;
}

export type KindDef = KindInfo & KindNumbers;
export type ComboDef = ComboInfo & ComboNumbers;
export type SkillDef = SkillInfo & SkillNumbers;
export type QuarterDef = QuarterInfo & Omit<QuarterNumbers, 'houses'> & { goals: readonly number[] };

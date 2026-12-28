// Was der Bot vom Spiel wissen muss. Alles andere im Bot ist unabhängig vom Inhalt.
import type { Chain } from '../../src/core/chain';
import type { Field } from '../../src/core/field';
import type { Stats } from '../../src/core/game';
import type { Rng } from '../../src/core/rng';

/** Stellschrauben eines Viertels: Grundwert (Faktor auf den Strom), letztes Haus, Faktor auf alle Preise, Idle-Strom in kW pro Sekunde. */
export interface Tune { base: number; goal: number; price: number; idle: number }
export interface Shown { chain: Chain; seconds: number }

export interface Welt {
  readonly quarters: readonly string[];
  /** Kaufbare Stufen je Viertel. */
  readonly levels: readonly number[];
  /** Nur für diesen Bot-Lauf. */
  tuning(q: number): Tune;
  /** So viel kosten alle Stufen des Viertels zusammen, ohne Preisfaktor. */
  treeCost(q: number): number;
  tune(q: number, t: Tune): void;
  quarter(): number;
  /** Fortschritt im Viertel, 0 bis 1. */
  progress(): number;
  /** Zieht weiter, wenn das Viertel hell ist. false = es gibt kein nächstes. */
  next(): boolean;
  cash(): number;
  /** Verbucht eine Kette samt Wunsch. */
  bank(c: Chain): void;
  idle(seconds: number): void;
  discover(ids: readonly string[]): void;
  /** Skills, von denen man gerade eine Stufe kaufen dürfte, egal ob das Geld reicht. */
  open(): string[];
  owned(): [string, number][];
  cost(id: string): number;
  buy(id: string): boolean;
  stats(): Stats;
  /** Werte, als hätte der Skill delta Stufen mehr oder weniger. */
  statsWith(id: string, delta: number): Stats;
  /** Bringt der erste Kauf etwas Neues, das man sieht oder anders spielt? Mehr vom Gleichen zählt nicht. */
  fresh(id: string): boolean;
  /** Alle Schalter der offenen Viertel, auch noch nicht gekaufte. */
  switches(): string[];
  /** Werte, wenn nur dieser Schalter steckt. null = keiner. */
  statsPlugged(id: string | null, later?: number): Stats;
  endRun(sum: number): void;
  field(st: Stats, rng: Rng): Field;
  refill(f: Field, st: Stats, rng: Rng): void;
  /** Gibt es für ein leeres Feld den Funken zurück? */
  back(f: Field, st: Stats, cleared: boolean): boolean;
  aim(f: Field, st: Stats, x: number, y: number): Chain;
  fire(f: Field, st: Stats, x: number, y: number, rng: Rng): Shown;
}

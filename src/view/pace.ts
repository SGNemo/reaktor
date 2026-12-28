/** Wie viel Aufwand das Bild treibt. 0 = alles, 1 = Stadt und Wasser jedes zweite Bild und feste Auflösung, 2 und 3 = dazu weniger Bildpunkte. */
export type Stage = 0 | 1 | 2 | 3;
const LAST = 3;
export type Detail = 'auto' | 'high' | 'low';
export const DETAILS: readonly Detail[] = ['auto', 'high', 'low'];

/** So viele Bilder werden zusammen beurteilt. Das mittlere zählt, einzelne Hänger also nicht. */
const FRAMES = 90;
/** Dauert das zu lange, reichen so viele Sekunden, aber mindestens so viele Bilder. */
const WINDOW = 3;
const FEW = 12;
/** Ab hier ruckelt es: weniger als 42 Bilder pro Sekunde. */
const SLOW = 1 / 42;
/** Ab hier ist es kaum spielbar. */
const CRAWL = 1 / 22;
/** Weniger Aufwand muss mindestens so viel bringen, sonst liegt es nicht am Bild (Stromsparen, Bildschirm mit 30 Hz). */
const WORTH = 0.88;
/** Nach so vielen Sekunden darf es einmal wieder schöner werden. */
const RETRY = 120;

/** Misst, ob der Rechner mitkommt, und stellt von selbst um. */
export class Pace {
  stage: Stage = 0;
  /** Trotz aller Stufen unter 22 Bildern pro Sekunde. */
  stuck = false;
  private times: number[] = [];
  private span = 0;
  private skip = 30;
  /** Mittlere Bildzeit vor der letzten Umstellung. 0 = es gibt nichts zu vergleichen. */
  private before = 0;
  private done = false;
  private quiet = 0;
  private retried = false;
  constructor(private detail: Detail) { this.choose(detail); }

  choose(detail: Detail): void {
    this.detail = detail;
    this.stage = detail === 'low' ? 1 : 0;
    this.times = [];
    this.span = 0;
    this.stuck = false;
    this.skip = 30;
    this.before = this.quiet = 0;
    this.done = this.retried = false;
  }
  /** Ein Bild hat dt Sekunden gedauert. true = die Stufe hat sich geändert. */
  frame(dt: number): boolean {
    if (this.detail === 'high' || this.done || dt <= 0 || dt > 1) return false;
    if (this.skip > 0) { this.skip--; return false; }
    this.span += dt;
    if (this.times.push(dt) < FRAMES && (this.span < WINDOW || this.times.length < FEW)) return false;
    const all = this.times.sort((a, b) => a - b);
    const mid = all[all.length >> 1]!;
    this.quiet += this.span;
    this.times = [];
    this.span = 0;
    if (this.before && mid > this.before * WORTH) {
      // Hat nichts gebracht: zurück, und nicht weiter probieren.
      this.done = true;
      this.stuck = mid > CRAWL;
      return this.go(this.stage - 1);
    }
    this.before = 0;
    // Die letzte Stufe sieht grob aus, darum nur, wenn es sonst kaum spielbar ist.
    if (mid > (this.stage >= 2 ? CRAWL : SLOW)) {
      if (this.stage === LAST) { this.stuck = mid > CRAWL; return false; }
      this.before = mid;
      return this.go(this.stage + 1);
    }
    if (this.detail === 'auto' && this.stage && !this.retried && this.quiet > RETRY) { this.retried = true; return this.go(this.stage - 1); }
    return false;
  }
  private go(to: number): boolean {
    this.stage = Math.max(this.detail === 'low' ? 1 : 0, Math.min(LAST, to)) as Stage;
    this.skip = 6;
    this.quiet = 0;
    return true;
  }
}

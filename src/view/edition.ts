/** Demo mit Altstadt und Hafen (gebaut mit `--mode demo`). Was sie weglässt, regelt tools/demo.ts. */
export const DEMO = import.meta.env?.MODE === 'demo';
declare const __VERSION__: string;
/** Aus package.json, vite.config.ts setzt sie beim Bauen ein. */
export const VERSION: string = typeof __VERSION__ === 'undefined' ? '' : __VERSION__;
/** Was nach der Demo noch kommt, nur als Anzahl. tools/demo.ts zählt es beim Bauen, damit die Demo selbst nichts davon enthält. */
export interface Rest { quarters: number; kinds: number; skills: number }
declare const __REST__: Rest;
export const REST: Rest = DEMO ? __REST__ : { quarters: 0, kinds: 0, skills: 0 };

/** Was die Desktop-Hülle dem Spiel gibt (desktop/preload.cjs). Im Browser gibt es sie nicht. */
export interface Desktop {
  read(key: string): string | null;
  write(key: string, value: string): void;
  drop(key: string): void;
  isFullscreen(): boolean;
  setFullscreen(on: boolean): void;
  onFullscreen(run: (on: boolean) => void): void;
  quit(): void;
  /** Öffnet die Shopseite. Die Adresse kennt nur die Hülle. */
  shop(): void;
}
export const DESKTOP: Desktop | undefined = (globalThis as { desktop?: Desktop }).desktop;

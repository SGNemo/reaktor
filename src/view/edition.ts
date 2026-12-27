/** Demo mit Altstadt und Hafen (gebaut mit `--mode demo`). Was sie weglässt, regelt tools/demo.ts. */
export const DEMO = import.meta.env?.MODE === 'demo';

/** Was die Desktop-Hülle dem Spiel gibt (desktop/preload.cjs). Im Browser gibt es sie nicht. */
export interface Desktop {
  read(key: string): string | null;
  write(key: string, value: string): void;
  drop(key: string): void;
  isFullscreen(): boolean;
  setFullscreen(on: boolean): void;
  onFullscreen(run: (on: boolean) => void): void;
  quit(): void;
}
export const DESKTOP: Desktop | undefined = (globalThis as { desktop?: Desktop }).desktop;

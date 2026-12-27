/** Fertige Schreibweisen für `labels` in den Vierteln. */
export const de = (v: number, digits = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: digits });
export const count = (v: number) => de(v);
export const percent = (v: number) => de(v * 100, v < 0.1 ? 1 : 0) + '\u00a0%';
export const hours = (v: number) => de(v, 1) + '\u00a0Std.';
/** Wert einer Art im Vergleich zu normalen Teilchen. base = was sie ohne Skills zählt. */
export const like = (base: number) => (v: number) => de(base + v, 1) + '\u00a0Teilchen';

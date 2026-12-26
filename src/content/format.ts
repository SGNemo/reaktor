/** Fertige Schreibweisen für `labels` in den Vierteln. */
export const de = (v: number, digits = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: digits });
export const count = (v: number) => de(v);
export const plus = (v: number) => '+' + de(v, 1);
export const percent = (v: number) => de(v * 100, v < 0.1 ? 1 : 0) + '\u00a0%';
export const hours = (v: number) => de(v, 1) + '\u00a0Std.';

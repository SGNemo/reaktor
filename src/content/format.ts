import { num, t } from '../lang';

/** Fertige Schreibweisen für `labels` in den Vierteln, in der eingestellten Sprache. */
export const count = (v: number) => num(v);
export const percent = (v: number) => t.percent(num(v * 100, v < 0.1 ? 1 : 0));
export const hours = (v: number) => t.hours(num(v, 1));
/** Wert einer Art im Vergleich zu normalen Teilchen. base = was sie ohne Skills zählt. */
export const like = (base: number) => (v: number) => t.particles(num(base + v, 1), base + v === 1);

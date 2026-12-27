const UNITS = ['Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.'];

/** Zahlen für die Anzeige: bis unter eine Million ausgeschrieben, darüber drei Stellen und Einheit (1,23 Mio.). Rundet nie auf. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  const v = Math.round(n);
  if (v < 1e6) return v.toLocaleString('de-DE');
  let k = 0;
  let q = v / 1e6;
  while (q >= 1000 && k < UNITS.length - 1) { q /= 1000; k++; }
  if (q >= 1e6) return n.toExponential(2).replace('.', ',').replace('e+', ' × 10^');
  const digits = q < 10 ? 2 : q < 100 ? 1 : 0;
  const cut = Math.floor(q * 10 ** digits + 1e-9) / 10 ** digits;
  return cut.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + '\u00a0' + UNITS[k];
}
/** Macht aus einem Hinweis einen ganzen Satz. */
export const sentence = (s: string): string => s[0]!.toUpperCase() + s.slice(1) + '.';

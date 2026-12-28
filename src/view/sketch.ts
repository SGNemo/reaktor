import type { ComboId, Kind } from '../content';
import { KIND_LOOKS } from '../content/looks';

const W = 63, H = 42;
const cache = new Map<string, string>();

/** Das Rezept einer Kombi fürs Merkheft: die Teilchen nebeneinander, dazwischen ein Plus. */
export function recipeUrl(id: ComboId, kinds: readonly Kind[]): string {
  const known = cache.get(id);
  if (known) return known;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const dot = (x: number, y: number, w: number, h: number, fill: string) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  kinds.forEach((kind, i) => {
    const { rows, colors } = KIND_LOOKS[kind];
    const left = Math.round((W * (i + 0.5)) / kinds.length - rows[0]!.length / 2);
    const top = Math.round((H - rows.length) / 2);
    rows.forEach((row, v) => [...row].forEach((ch, u) => { if (colors[ch]) dot(left + u, top + v, 1, 1, colors[ch]); }));
    if (i) { const x = Math.round((W * i) / kinds.length); dot(x - 3, H / 2 - 1, 7, 1, '#454b4e'); dot(x, H / 2 - 4, 1, 7, '#454b4e'); }
  });
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}

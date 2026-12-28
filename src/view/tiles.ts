export type Rect = [x0: number, y0: number, x1: number, y1: number];
/** Kantenlänge der Kacheln, in denen Wasser gerechnet wird. */
export const TILE = 12;
/** Fasst alle Kacheln, in denen etwas liegt, zu möglichst wenigen Rechtecken zusammen. */
export function tiles(w: number, h: number, full: (x: number, y: number) => boolean): Rect[] {
  const out: Rect[] = [];
  let open: Rect[] = [];
  for (let y = 0; y < h; y += TILE) {
    const row: Rect[] = [];
    for (let x = 0; x < w; x += TILE) if (full(x, y)) { const last = row.at(-1); if (last && last[2] === x) last[2] = x + TILE; else row.push([x, y, x + TILE, y + TILE]); }
    open = row.map((q) => { const up = open.find((o) => o[0] === q[0] && o[2] === q[2]); if (up) { up[3] = y + TILE; return up; } out.push(q); return q; });
  }
  return out.map(([a, b, c, d]) => [a, b, Math.min(w, c), Math.min(h, d)]);
}

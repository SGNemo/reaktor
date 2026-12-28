import type { ComboId, Kind } from '../content';
import { KIND_LOOKS } from '../content/looks';

const W = 63, H = 42;
const cache = new Map<string, string>();

/** Fester Zufall je Kombi, damit jede Zeichnung anders aussieht, aber immer gleich bleibt. */
function dice(seed: string): () => number {
  let a = 7;
  for (const c of seed) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; };
}

/** Kinderzeichnung fürs Merkheft: die beiden Teilchen in Tinte umrandet, ein Strich dazwischen, dahinter Buntstift in der Farbe der Kombi. */
export function sketchUrl(id: ComboId, kinds: readonly Kind[], color: string): string {
  const known = cache.get(id);
  if (known) return known;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const roll = dice(id);
  const dot = (x: number, y: number, fill: string) => { g.fillStyle = fill; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  // Buntstift: schräge Striche in einem Klecks, mit Lücken.
  const lean = roll() < 0.5 ? 1 : -1;
  const wide = 22 + roll() * 6;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const far = Math.hypot((x - W / 2) / wide, (y - H / 2) / 17);
    if (far > 1 + Math.sin(x * 0.9 + y * 0.6) * 0.08) continue;
    const line = (((x + lean * y) % 4) + 4) % 4;
    if (line === 3 || roll() < 0.12) continue;
    g.globalAlpha = line === 1 ? 0.75 : 0.45;
    dot(x, y, color);
  }
  g.globalAlpha = 1;
  const ink = '#2d3a55';
  const n = Math.max(1, kinds.length);
  const at = kinds.map((_, i) => ({ x: Math.round(W * (i + 0.5) / n + (roll() - 0.5) * 3), y: Math.round(H / 2 + (i % 2 ? 1 : -1) * (2 + roll() * 3)) }));
  // Der Strich dazwischen ist zweimal gezogen, wie von Hand.
  for (let i = 1; i < at.length; i++) for (let pass = 0; pass < 2; pass++) {
    const a = at[i - 1]!, b = at[i]!;
    for (let k = 0; k <= 1; k += 0.02) dot(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + Math.sin(k * 9 + pass * 2) * 1.6 + pass, ink);
  }
  kinds.forEach((kind, i) => {
    const { rows, colors } = KIND_LOOKS[kind];
    const { x, y } = at[i]!;
    const w = Math.max(...rows.map((r) => r.length));
    const left = x - Math.floor(w / 2), top = y - Math.floor(rows.length / 2);
    const on = (u: number, v: number) => !!colors[rows[v]?.[u] ?? ''];
    for (let v = -1; v <= rows.length; v++) for (let u = -1; u <= w; u++) {
      if (on(u, v)) {
        // Mit dem Stift ausgemalt: blasser als im Spiel, das Papier scheint durch.
        dot(left + u, top + v, '#faf6e6');
        g.globalAlpha = (u + v) % 3 ? 0.9 : 0.55;
        dot(left + u, top + v, colors[rows[v]![u]!]!);
        g.globalAlpha = 1;
      } else if (on(u - 1, v) || on(u + 1, v) || on(u, v - 1) || on(u, v + 1)) dot(left + u, top + v, ink);
    }
  });
  // Drei kleine Knall-Striche an einer Ecke.
  const right = roll() < 0.5;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) {
    const turn = -0.4 - i * 0.55;
    dot((right ? W - 13 : 12) + Math.cos(turn) * (3 + k) * (right ? 1 : -1), 13 + Math.sin(turn) * (3 + k), ink);
  }
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}

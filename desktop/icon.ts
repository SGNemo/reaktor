import { deflateSync } from 'node:zlib';

/** Das Symbol entsteht aus Code wie alles andere: dunkle Häuser in der Nacht, ein paar Fenster an, darüber der Funke. */
type Rgb = [number, number, number];
const NIGHT: Rgb = [19, 14, 38];
const HOUSE: Rgb[] = [[44, 34, 74], [56, 43, 92], [37, 28, 64]];
const DARK: Rgb = [26, 20, 48];
const WARM: Rgb = [255, 190, 92];
const HOT: Rgb = [255, 122, 77];
const WHITE: Rgb = [255, 246, 224];
const N = 32;

function pixels(): Rgb[][] {
  const g = Array.from({ length: N }, () => Array.from({ length: N }, (): Rgb => NIGHT));
  const put = (x: number, y: number, c: Rgb) => { if (g[y]?.[x]) g[y]![x] = c; };
  const houses = [[1, 17, 8], [9, 21, 7], [16, 15, 8], [24, 19, 7]] as const;
  houses.forEach(([x, top, w], i) => {
    for (let y = top; y < N - 1; y++) for (let dx = 0; dx < w; dx++) put(x + dx, y, HOUSE[i % 3]!);
    for (let y = top + 2; y < N - 3; y += 4) for (let dx = 1; dx + 1 < w; dx += 3) for (let k = 0; k < 4; k++) put(x + dx + (k & 1), y + (k >> 1), (x * 3 + y * 5 + dx) % 4 ? WARM : DARK);
  });
  // Der Funke: Stern mit heißem Rand.
  const cx = 15.5;
  const cy = 8.5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = Math.abs(x - cx);
    const dy = Math.abs(y - cy);
    const s = Math.sqrt(dx) + Math.sqrt(dy);
    if (s < 2.55) put(x, y, WHITE); else if (s < 3.05) put(x, y, WARM); else if (s < 3.4) put(x, y, HOT);
  }
  return g;
}
const crc = (b: Buffer): number => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
const chunk = (type: string, data: Buffer): Buffer => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
export function png(size: number): Buffer {
  const g = pixels();
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw.set(g[Math.floor((y * N) / size)]![Math.floor((x * N) / size)]!, y * (size * 3 + 1) + 1 + x * 3);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export function ico(): Buffer {
  const all = [16, 32, 48, 64, 128, 256].map((s) => ({ s, data: png(s) }));
  const head = Buffer.alloc(6 + 16 * all.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(all.length, 4);
  let at = head.length;
  all.forEach(({ s, data }, i) => {
    head.set([s % 256, s % 256, 0, 0, 1, 0, 24, 0], 6 + i * 16);
    head.writeUInt32LE(data.length, 14 + i * 16);
    head.writeUInt32LE(at, 18 + i * 16);
    at += data.length;
  });
  return Buffer.concat([head, ...all.map((a) => a.data)]);
}

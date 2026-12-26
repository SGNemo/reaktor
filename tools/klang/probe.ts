/** Läuft im Browser: spielt Szenen in einem OfflineAudioContext und misst sie. Nicht Teil des Spiels. */
import { COMBO_SOUNDS, MOODS } from '../../src/content/sounds';
import { setLevel, setMood, tick } from '../../src/view/music';
import * as sfx from '../../src/view/sfx';
import { at, measureIn, setVolume, voices } from '../../src/view/sound';

const RATE = 48000;
type Events = [t: number, run: () => void][];
export interface Volumes { music: number; effects: number }

/** Kette mit n Gliedern im Takt des Spiels: kleine Wellen am Anfang, große in der Mitte. */
export function chain(n: number, start = 0.2, golds = 0): Events {
  const out: Events = [[start, sfx.ignite]];
  const kinds = ['n', 'n', 'n', 'b', 'n', 's', 'n', 'm', 'aal', 'n', 'pfeil', 'akku', 'n', 'zwil', 'disco', 'ant', 'spalt'];
  let t = start + 0.1;
  let i = 0;
  for (let w = 1; i < n; w++) {
    const length = Math.max(0.3, 0.43 - w * 0.015);
    const size = Math.min(n - i, Math.ceil(w * Math.max(1, n / 45)));
    const wave = w;
    out.push([t, () => sfx.wave(wave, length)]);
    for (let k = 0; k < size; k++) {
      const no = ++i;
      const gold = golds > 0 && no % Math.floor(n / golds) === 0;
      out.push([t + length * (0.6 + (0.4 * k) / size), () => sfx.pop({ i: no, kind: kinds[no % kinds.length]!, source: 'n', pulled: false, gold, pan: Math.sin(no * 2.4) })]);
    }
    t += length;
  }
  out.push([t + 0.1, () => sfx.circuit(n)], [t + 0.6, () => sfx.payout(n)]);
  return out;
}
const endOf = (e: Events) => Math.max(...e.map((x) => x[0]));
const rockets = Array.from({ length: 8 }, (_, i) => ({ wait: 0.1 + i * 0.09, time: 0.5 }));
const finale = (id: string, t: number, len: number): Events => [
  [t, () => sfx.combo(id, false, len, 0.3, 0.5, id === 'feuer' ? rockets : [])],
  ...(id === 'loch' ? [[t + 0.3 + 2.5, () => sfx.blast(len)] as Events[number]] : []),
];
export const scenes: Record<string, () => Events> = {
  'Kette 5': () => chain(5), 'Kette 20': () => chain(20), 'Kette 50': () => chain(50), 'Kette 100': () => chain(100),
  'Haus geht an': () => [[0.2, () => sfx.house(3, 12)]],
  Wunsch: () => [[0.2, sfx.wish]],
  'Viertel fertig': () => [[0.2, sfx.win]],
  'Ende, ein Viertel': () => [[0.2, () => sfx.cityOn(5, 7)]],
  'Ende, ganze Stadt': () => [[0.2, sfx.cityFull]],
  'Kauf klein': () => [[0.2, () => sfx.buy(1, 5, false)]],
  'Kauf groß': () => [[0.2, () => sfx.buy(5, 5, true)]],
  'Kaufen gehalten': () => Array.from({ length: 20 }, (_, i) => [0.2 + i * 0.13, () => sfx.buy(i + 1, 20, i === 19)]),
  Jackpot: () => [[0.2, sfx.jackpot]],
  ...Object.fromEntries(Object.keys(COMBO_SOUNDS).map((id) => ['Kombi ' + id, () => finale(id, 0.2, 20)])),
  'Kombi ohne Eintrag': () => finale('gibt-es-nicht', 0.2, 20),
  'Alles auf einmal': () => {
    const c = chain(100, 0.2, 10);
    const t = endOf(c) - 0.7;
    return [...c, [t, sfx.jackpot], ...Object.keys(COMBO_SOUNDS).slice(0, 6).flatMap((id, i) => finale(id, t + i * 0.25, 100)), [t + 1, () => sfx.blast(100)], [t + 1.1, () => sfx.house(11, 12)], [t + 1.2, sfx.win]];
  },
};

export interface Result { name: string; peak: number; lufs: number; loudest: number; high: number; voices: number; dropped: number; load: number }
export async function run(name: string, events: Events, mood: string | null, level: number, vol: Volumes, seconds = 0): Promise<{ result: Result; data: Float32Array[] }> {
  const length = seconds || endOf(events) + 3;
  const ctx = new OfflineAudioContext(2, Math.ceil(length * RATE), RATE);
  setVolume({ sound: true, ...vol });
  measureIn(ctx);
  setLevel(level);
  // Musik läuft schon eine Weile, darum ohne Einblenden messen: Effekte beginnen später.
  const lead = mood && events.length ? 6 : 0;
  if (mood) { setMood({ ...MOODS[mood]! }); tick(length + lead); }
  for (const [t, fn] of [...events].sort((a, b) => a[0] - b[0])) at(t, fn);
  const t0 = performance.now();
  const buffer = await ctx.startRendering();
  const load = (performance.now() - t0) / 1000 / length;
  const data = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let peak = 0;
  for (const d of data) for (const v of d) if (Math.abs(v) > peak) peak = Math.abs(v);
  const l = loudness(data);
  return { result: { name, peak, ...l, high: highShare(data[0]!), voices: voices().peak, dropped: voices().dropped, load }, data };
}
function biquad(d: Float32Array | Float64Array, [b0, b1, b2, a1, a2]: number[]): Float64Array {
  const out = new Float64Array(d.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i]!; const y = b0! * x + b1! * x1 + b2! * x2 - a1! * y1 - a2! * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; }
  return out;
}
/** Lautheit nach ITU-R BS.1770 (48 kHz): im Schnitt und der lauteste Moment von 0,4 s. */
function loudness(data: Float32Array[]): { lufs: number; loudest: number } {
  const k = data.map((d) => biquad(biquad(d, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]));
  const size = RATE * 0.4;
  const blocks: number[] = [];
  for (let s = 0; s + size <= k[0]!.length; s += size / 4) { let e = 0; for (const c of k) for (let i = s; i < s + size; i++) e += c[i]! ** 2; blocks.push(e / size); }
  const db = (e: number) => -0.691 + 10 * Math.log10(e + 1e-12);
  const mean = (b: number[]) => b.reduce((a, x) => a + x, 0) / Math.max(1, b.length);
  const loud = blocks.filter((e) => db(e) > -70);
  const gate = db(mean(loud)) - 10;
  return { lufs: db(mean(loud.filter((e) => db(e) > gate))), loudest: db(Math.max(...blocks)) };
}
/** Anteil der Energie über 5 kHz. Viel davon klingt schrill. */
function highShare(d: Float32Array): number {
  const w = (2 * Math.PI * 5000) / RATE;
  const al = Math.sin(w) / 1.414;
  const c = Math.cos(w);
  const h = biquad(d, [(1 + c) / 2 / (1 + al), -(1 + c) / (1 + al), (1 + c) / 2 / (1 + al), (-2 * c) / (1 + al), (1 - al) / (1 + al)]);
  let a = 0, b = 1e-12;
  for (let i = 0; i < d.length; i++) { a += h[i]! ** 2; b += d[i]! ** 2; }
  return a / b;
}
export const moods = Object.keys(MOODS);
/** WAV als Text, damit der Test im Browser es herausgeben kann. */
export function wav(data: Float32Array[]): string {
  const n = data[0]!.length;
  const v = new DataView(new ArrayBuffer(44 + n * 4));
  const txt = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) v.setInt16(44 + i * 4 + k * 2, Math.max(-1, Math.min(1, data[k]![i]!)) * 32767, true);
  const b = new Uint8Array(v.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}

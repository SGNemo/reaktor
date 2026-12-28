/** Läuft im Browser: spielt Szenen in einem OfflineAudioContext und misst sie. Nicht Teil des Spiels. */
import { COMBO_IDS, COMBOS, QUARTER_IDS, SKILLS, type QuarterId } from '../../src/content';
import { SPECIAL_LOOKS } from '../../src/content/looks';
import { COMBO_SOUNDS, ENDING, KIND_SOUNDS, MOODS } from '../../src/content/sounds';
import { predict } from '../../src/core/chain';
import { fieldSize, makeField } from '../../src/core/field';
import { maxLevel, newGame, stats } from '../../src/core/game';
import { makeRng } from '../../src/core/rng';
import { record, type Replay } from '../../src/view/replay';
import { COUNT, FLY, TOTAL } from '../../src/view/effects';
import { setLevel, setMood, tick, tuneTo } from '../../src/view/music';
import * as sfx from '../../src/view/sfx';
import { aside, at, measureIn, setVolume, voices } from '../../src/view/sound';

const RATE = 48000;
type Events = [t: number, run: () => void][];
export interface Volumes { music: number; effects: number }

/** Auszahlung wie im Spiel: zählen, einrasten, im Haus ankommen. */
const paid = (t: number, n: number): Events => [[t, () => sfx.payout(n)], [t + COUNT, () => sfx.locked(n)], [t + 0.7 + FLY, () => sfx.land(Math.min(1, n / 30))]];
/** Kette mit n Gliedern im Takt des Spiels: kleine Wellen am Anfang, große in der Mitte. */
export function chain(n: number, start = 0.2, golds = 0): Events {
  const out: Events = [[start, () => sfx.ignite(Math.min(1, n / 60))]];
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
  const close = n < 4 ? 0.2 : Math.min(0.6, 0.3 + n * 0.012);
  out.push([t + 0.1, () => sfx.circuit(n, close + 0.12)], ...paid(t + close + 0.22, n));
  return out;
}
/** Echte Kette aus dem Spiel, alles bis zu diesem Viertel gekauft und jede Kombi bekannt. Bester von 30 Zielpunkten. */
export function shot(quarter: QuarterId, seed: number): Replay {
  const until = QUARTER_IDS.indexOf(quarter);
  const own = Object.fromEntries(Object.entries(SKILLS).filter(([, s]) => QUARTER_IDS.indexOf(s.quarter ?? 'altstadt') <= until).map(([id]) => [id, maxLevel(id)]));
  const st = stats({ ...newGame(), quarter, own });
  const rng = makeRng(seed);
  const { w, h } = fieldSize(1.7, st.area);
  const field = makeField(st, w, h, rng, quarter);
  const known = [...COMBO_IDS];
  const best = Array.from({ length: 30 }, () => ({ x: rng() * w, y: rng() * h })).map((a) => ({ ...a, v: predict(field, st, known, a.x, a.y).sure })).sort((a, b) => b.v - a.v)[0]!;
  return record({ field, stats: st, known, x: best.x, y: best.y, rng }, (n) => SPECIAL_LOOKS[n]?.time ?? 0);
}
/** Dieselben Klänge, die director.ts zu diesem Ablauf spielt. */
export function heard(r: Replay, quarter: string, start = 0.2): Events {
  const out: Events = [[start, () => sfx.ignite(Math.min(1, r.nodes.length / 60))]];
  let i = 0;
  let stopped = 0;
  for (const m of r.moments) {
    const t = start + stopped + m.t / r.pace;
    const add = (run: () => void) => out.push([t, run]);
    if (m.kind === 'wave') { if (!(m.cause && 'blast' in m.cause)) add(() => sfx.wave(m.wave, m.length)); }
    else if (m.kind === 'spawn') add(() => sfx.rule('spawn'));
    else if (m.kind === 'special') add(() => sfx.rule(m.name));
    else if (m.kind === 'relay') add(() => sfx.relay(m.blast.source, quarter));
    else if (m.kind === 'boom') { const n = i; if (m.blast.source === 'hole') add(() => sfx.blast(n)); }
    else if (m.kind === 'clear') add(sfx.cleared);
    else if (m.kind === 'finale') {
      const n = i;
      const booms = r.moments.flatMap((q) => (q.kind === 'boom' && q.act === m.act ? [q.t - m.t] : []));
      if (m.combo.dry) add(() => sfx.dry(m.combo.id));
      else { add(() => sfx.combo(m.combo.id, false, n, 0.12 / r.pace, r.pace, m.rockets, booms)); stopped += 0.12 / r.pace; }
    } else if (m.kind === 'pop') {
      const no = ++i;
      const { q } = m.node;
      add(() => sfx.pop({ i: no, kind: q.p.kind, source: q.from.source, pulled: q.from.pulled, gold: q.gold, pan: (q.x / 1200) * 2 - 1 }));
      for (const a of m.arm) add(() => sfx.arm(a.id));
    }
  }
  const end = start + stopped + r.end / r.pace + 0.1;
  const close = i < 4 ? 0.2 : Math.min(0.6, 0.3 + i * 0.012);
  out.push([end, () => sfx.circuit(i, close + 0.12)], ...paid(end + close + 0.12, i));
  return out;
}
/** Was in echten Ketten passiert, ohne Ton. */
export function census(quarter: QuarterId, n: number): string {
  const list = Array.from({ length: n }, (_, k) => shot(quarter, k + 1));
  const avg = (f: (r: Replay) => number) => (list.reduce((s, r) => s + f(r), 0) / n).toFixed(1);
  const says: Record<string, number> = {};
  for (const r of list) for (const m of r.moments) { const k = m.kind === 'special' ? m.name : m.kind === 'relay' ? 'R:' + m.blast.source : m.kind === 'finale' && !m.combo.dry ? 'K:' + m.combo.id : m.kind === 'pop' ? 'q:' + m.node.q.from.source : ''; if (k) says[k] = (says[k] ?? 0) + 1; }
  return `${quarter}: Glieder ${avg((r) => r.nodes.length)}, Sekunden ${avg((r) => r.end / r.pace)}, Kombis ${avg((r) => r.moments.filter((m) => m.kind === 'finale').length)} davon leer ${avg((r) => r.moments.filter((m) => m.kind === 'finale' && m.combo.dry).length)}, Gold ${avg((r) => r.nodes.filter((x) => x.q.gold).length)}, Tempo ${avg((r) => r.pace)} ${Object.entries(says).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ')}`;
}
export const quarters = [...QUARTER_IDS];
export const combos = COMBO_IDS.map((id) => COMBOS[id].name);
const endOf = (e: Events) => Math.max(...e.map((x) => x[0]));
const rockets = Array.from({ length: 8 }, (_, i) => ({ wait: 0.1 + i * 0.09, time: 0.5 }));
const finale = (id: string, t: number, len: number): Events => [
  [t, () => sfx.combo(id, false, len, 0.3, 0.5, id === 'feuer' ? rockets : [])],
  ...(id === 'loch' ? [[t + 0.3 + 2.5, () => sfx.blast(len)] as Events[number]] : []),
];
export const scenes: Record<string, () => Events> = {
  'Kette 5': () => chain(5), 'Kette 20': () => chain(20), 'Kette 50': () => chain(50), 'Kette 100': () => chain(100),
  ...Object.fromEntries(QUARTER_IDS.map((q) => ['Echte Kette ' + q, () => heard(shot(q, 3), q)])),
  ...Object.fromEntries(QUARTER_IDS.map((q) => ['Häuser ' + q, (): Events => [[0.1, () => sfx.place(q, 0)], ...[0, 3, 7, 10].map((i, k): Events[number] => [0.2 + k * 4, () => sfx.house(i, 12)])]])),
  Wunsch: () => [[0.2, sfx.wish]],
  'Viertel fertig': () => [[0.2, sfx.win]],
  'Ende, ein Viertel': () => [[0.2, () => sfx.cityOn(5, 7)]],
  'Ende, ganze Stadt': () => [[0.2, sfx.cityFull]],
  'Ende, Feuerwerk': () => Array.from({ length: 30 }, (_, i) => [0.2 + i * 0.16, () => sfx.firework(true)]),
  'Kette, dann Jackpot': () => { const c = chain(60, 0.2, 10); const pay = c.splice(-3); return [...c, [pay[0]![0], sfx.jackpot], ...pay.map(([t, run]): Events[number] => [t + 1.1, run])]; },
  'Ankunft im Viertel': () => [[0.2, () => sfx.arrive(4)]],
  Zielen: () => [3, 5, 8, 13, 21, 34, 20, 9, 14, 30, 45].map((n, i, a): Events[number] => [0.2 + i * 0.12, () => sfx.aim(n, n > (a[i - 1] ?? 0), n > Math.max(0, ...a.slice(0, i)))]),
  Daneben: () => [[0.2, sfx.miss]],
  Nachschub: () => [[0.2, () => sfx.refill(24, 0.4 / 24, 0.26)]],
  'Ganzer Run': () => [8, 14, 6, 22, 11].flatMap((n, i, a): Events => { const t = 0.4 + a.slice(0, i).length * 4.5; return [...(i ? [] : [[0.1, sfx.runStart] as Events[number]]), ...chain(n, t)]; }),
  'Baum auf und zu': () => [[0.2, sfx.openTree], [1, sfx.closeTree]],
  'Geht nicht': () => [[0.2, sfx.deny]],
  Knopf: () => [[0.2, sfx.click]],
  'Maus über Skill': () => [[0.2, sfx.hover], [0.4, sfx.hover]],
  'Willkommen zurück': () => [[0.2, sfx.welcome]],
  'Willkommen, weiter': () => [[0.2, sfx.welcomeGo]],
  'Run-Start': () => [[0.2, sfx.runStart]],
  'Run-Ende mit Rekord': () => [...paid(0.2, 30).slice(0, 2), [0.2 + TOTAL, () => sfx.count(COUNT, 5)], [0.2 + TOTAL + COUNT, () => sfx.total(true)], [1.65, () => sfx.lightsOut(0.45)], [2.1, () => sfx.land(1)]],
  'Kauf klein': () => [[0.2, () => sfx.buy(1, 5, false)]],
  'Kauf groß': () => [[0.2, () => sfx.buy(5, 5, true)]],
  'Kauf neue Art': () => [[0.2, () => sfx.buy(1, 1, true, 'b')]],
  'Kaufen gehalten': () => Array.from({ length: 20 }, (_, i) => [0.2 + i * 0.13, () => sfx.buy(i + 1, 20, i === 19)]),
  Jackpot: () => [[0.2, sfx.jackpot]],
  ...Object.fromEntries(Object.keys(COMBO_SOUNDS).map((id) => ['Kombi ' + id, () => finale(id, 0.2, 20)])),
  'Kombi, zehnmal im Run': () => Array.from({ length: 10 }, (_, i): Events[number] => [0.2 + i * 3, () => sfx.combo('feuer', false, 20, 0.3, 0.5, rockets, [], i)]),
  'Kombi ohne Eintrag': () => finale('gibt-es-nicht', 0.2, 20),
  'Alles auf einmal': () => {
    const c = chain(100, 0.2, 10);
    const t = endOf(c) - 0.7;
    return [...c, [t, sfx.jackpot], ...Object.keys(COMBO_SOUNDS).slice(0, 6).flatMap((id, i) => finale(id, t + i * 0.25, 100)), [t + 1, () => sfx.blast(100)], [t + 1.1, () => sfx.house(11, 12)], [t + 1.2, sfx.win]];
  },
};

/** Jede Sonderart und jede Stimme der Stadt für sich: npm run klang -- stimmen */
export const singles: Record<string, () => Events> = {
  ...Object.fromEntries(Object.keys(KIND_SOUNDS).map((id) => ['Art ' + id, () => [[0.2, () => sfx.pop({ i: 9, kind: id, source: 'n', pulled: false, gold: false, pan: 0 })]] as Events])),
  ...Object.fromEntries(Object.entries(MOODS).flatMap(([q, m]) => [...m.city, ...m.dark].map((fn, i) => [`Stimme ${q} ${i < 12 ? i + 1 : 'dunkel ' + (i - 11)}`, () => [[0.1, () => tuneTo(m)], [0.2, () => aside(0, 1, 0, fn)]] as Events]))),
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
  if (mood) { setMood({ ...(MOODS[mood] ?? ENDING) }); tick(length + lead); }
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
export const moods = [...Object.keys(MOODS), 'ende'];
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

/**
 * Hintergrundmusik. Nichts ist aufgenommen: Aus der Stimmung eines Viertels (content/sounds.ts) entsteht Takt für Takt
 * neue Musik. Je mehr Häuser leuchten, desto mehr Instrumente spielen mit. compose() ist reine Rechnung und getestet.
 */
import { makeRng } from '../core/rng';
import { aside, audio, bell, into, musicOn, now, setKey } from './sound';

export type Voice = 'glas' | 'epiano' | 'spieluhr' | 'zupf' | 'metall';
export interface Mood {
  /** Grundton als Midi-Nummer, 57 = A. */
  root: number;
  /** Sieben Töne der Tonleiter in Halbtönen. */
  scale: readonly number[];
  /** Fünf davon für die Töne der Ketten. */
  five: readonly number[];
  bpm: number;
  /** Schläge pro Takt. */
  beats: number;
  /** Zwei Akkordfolgen aus Stufen (0 = Grundton). Jeder Akkord klingt zwei Takte. */
  chords: readonly [readonly number[], readonly number[]];
  pad: { type: OscillatorType; cut: number };
  /** Zeitpunkte im Takt, in Schlägen. */
  bass: readonly number[];
  arp: { voice: Voice; at: readonly number[] };
  lead: Voice;
  kick: readonly number[];
  hat: readonly number[];
  /** Geräusch im Hintergrund: Tonhöhe, Breite, Lautstärke, Wellen pro Sekunde. */
  air: { from: number; q: number; gain: number; speed: number };
  /** Melodie des Viertels, ein Ton pro Haus (Stufen von five). */
  theme: readonly number[];
  /** Geräusche der Häuser in ihrer Reihenfolge, und was klingt, solange es dunkel ist. */
  city: readonly (() => void)[];
  dark: readonly (() => void)[];
}
export type Part = 'pad' | 'choir' | 'bass' | 'arp' | 'lead' | 'kick' | 'hat';
/** t und len in Schlägen ab Taktanfang. */
export interface Tone { part: Part; t: number; len: number; midi: number; gain: number }

const pitch = (m: Mood, degree: number) => m.root + m.scale[((degree % 7) + 7) % 7]! + 12 * Math.floor(degree / 7);
/** In eine feste Lage falten, dann bewegen sich Akkorde nur in kleinen Schritten. */
const fold = (midi: number, low: number) => low + ((((midi - low) % 12) + 12) % 12);
const roll = (seed: number, ...n: number[]) => makeRng(n.reduce((h, x) => (Math.imul(h ^ (x + 1), 2654435761) >>> 0) % 2147483646, seed) + 1);

/** Ein Stück hat zwölf Phrasen zu acht Takten, rund sechs Minuten. Danach wechseln Tonart und Instrumente. */
const SONG = 12;
export const songOf = (bar: number) => Math.floor(bar / 8 / SONG);
const SHIFTS = [0, -3, 2, -5, 3];
/** Dieselbe Stimmung im Stück Nummer n. */
export const keyOf = (m: Mood, n: number): Mood => ({ ...m, root: m.root + SHIFTS[n % SHIFTS.length]!, ...(n % 2 ? { lead: m.arp.voice, arp: { ...m.arp, voice: m.lead } } : {}) });

/** Häuser, die leuchten. */
const litOf = (m: Mood, level: number) => Math.floor(level * Math.max(1, m.city.length) + 1e-6);
/** Die Stadt in einem Takt: who = Nummer des Hauses, ab -1 abwärts = Geräusche im Dunkeln. Jedes Haus kommt einmal dran, bevor sich eins wiederholt. */
export function streets(m: Mood, bar: number, level: number, seed: number): { t: number; who: number; pan: number; gain: number }[] {
  const lit = litOf(m, level);
  const all = roll(seed, bar, 7);
  const out: { t: number; who: number; pan: number; gain: number }[] = [];
  // In den Pausen der Musik erzählt die Stadt.
  const phrase = Math.floor(bar / 8);
  const quiet = phrase % 6 === 5 ? 1.4 : 1;
  const add = (who: number) => out.push({ t: all() * m.beats, who, pan: (all() * 2 - 1) * 0.85, gain: 0.6 + 0.4 * all() });
  if (lit && all() < (0.2 + 0.45 * level) * quiet) {
    const order = Array.from({ length: lit }, (_, i) => i);
    const mix = roll(seed, Math.floor(bar / lit), 8);
    for (let i = lit - 1; i > 0; i--) { const j = Math.floor(mix() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
    add(order[bar % lit]!);
  }
  if (m.dark.length && all() < 0.26 * Math.max(0, 1 - level * 2.2)) add(-1 - Math.floor(all() * m.dark.length));
  return out;
}

/** Ein Takt Musik. level 0 bis 1 = wie hell das Viertel ist. Gleiche Eingabe, gleiche Musik. */
export function compose(m: Mood, bar: number, level: number, seed: number): Tone[] {
  const out: Tone[] = [];
  const phrase = Math.floor(bar / 8);
  const inPhrase = bar % 8;
  const n = songOf(bar);
  // Nach jedem Stück ist eine halbe Minute nur das Geräusch des Viertels zu hören.
  if (phrase % SONG === SONG - 1) return out;
  m = keyOf(m, n);
  const song = m.chords[(phrase % 4 === 2) === (n % 2 === 0) ? 1 : 0];
  const degree = song[Math.floor(inPhrase / 2) % song.length]!;
  const mood = roll(seed, phrase, 1);
  // Jede sechste Phrase atmet die Musik durch, damit sie nach Stunden nicht nervt.
  const breath = phrase % 6 === 5;
  const plays = { bass: level >= 0.12 && !breath, arp: level >= 0.25 && !breath && mood() < 0.7, lead: mood() < (breath ? 0.35 : 0.35 + 0.3 * Math.min(1, level * 3)), beat: level >= 0.45 && !breath && mood() < 0.78 };

  // Im Dunkeln nur zwei leise Töne, mit jedem Haus mehr. Fast fertig kommt oben ein Chor dazu.
  if (bar % 2 === 0) (level < 0.08 ? [0, 4] : level < 0.25 ? [0, 2, 4] : [0, 2, 4, 6]).forEach((d, i) => out.push({ part: 'pad', t: 0, len: m.beats * 2, midi: fold(pitch(m, degree + d), m.root - 3), gain: (i === 3 ? 0.6 : 1) * (0.55 + 0.45 * level) }));
  if (level >= 0.8 && !breath && bar % 2 === 0) [0, 2].forEach((d) => out.push({ part: 'choir', t: 0, len: m.beats * 2, midi: fold(pitch(m, degree + d), m.root + 9), gain: 0.5 + 2.5 * (level - 0.8) }));
  if (plays.bass) m.bass.forEach((t, i) => out.push({ part: 'bass', t, len: (m.bass[i + 1] ?? m.beats) - t, midi: fold(pitch(m, degree + (i % 3 === 2 ? 4 : 0)), Math.max(33, m.root - 24)), gain: i ? 0.75 : 1 }));
  if (plays.arp) {
    const r = roll(seed, bar, 2);
    const shape = roll(seed, phrase, 3)() < 0.5 ? [0, 2, 4, 7, 4, 2] : [0, 4, 2, 6, 4, 7];
    m.arp.at.forEach((t, i) => { if (r() < 0.82) out.push({ part: 'arp', t, len: 1.5, midi: fold(pitch(m, degree + shape[i % 6]!), m.root + (i % 4 === 3 ? 12 : 5)), gain: 0.55 + 0.45 * r() }); });
  }
  // Jede vierte Phrase spielt die Melodie des Viertels, so weit die Häuser reichen.
  const known = m.theme.slice(0, litOf(m, level));
  if (phrase % 4 === 1 && known.length >= 3 && !breath) {
    [0, 1].forEach((k) => {
      const note = known[inPhrase * 2 + k];
      if (note !== undefined) out.push({ part: 'lead', t: (k * m.beats) / 2, len: 3, midi: m.root + m.five[note % 5]! + 12 * Math.floor(note / 5), gain: 1 });
    });
  } else if (plays.lead && inPhrase % 4 < 2) {
    // Ein kleines Motiv aus zwei Takten, das vier Phrasen lang wiederkommt und sich leicht verändert.
    const r = roll(seed, Math.floor(phrase / 4), 4 + (inPhrase % 4));
    const turn = roll(seed, phrase, Math.floor(inPhrase / 4), 5);
    const shift = [0, 0, 1, -1][Math.floor(turn() * 4)]!;
    let s = 5 + Math.floor(r() * 4);
    for (let t = r() < 0.5 ? 0 : 1; t < m.beats; t += [1, 1.5, 2, 2][Math.floor(r() * 4)]!) {
      s = Math.max(4, Math.min(11, s + Math.floor(r() * 5) - 2));
      const k = Math.max(3, Math.min(12, s + shift));
      if (r() < 0.75) out.push({ part: 'lead', t, len: 3, midi: m.root + m.five[k % 5]! + 12 * Math.floor(k / 5), gain: 0.7 + 0.3 * r() });
    }
  }
  if (plays.beat) {
    for (const t of m.kick) out.push({ part: 'kick', t, len: 0.5, midi: 0, gain: 1 });
    if (level >= 0.6) m.hat.forEach((t, i) => out.push({ part: 'hat', t, len: 0.2, midi: 0, gain: i % 2 ? 0.6 : 1 }));
  }
  return out;
}

export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
interface Set { mood: Mood; out: GainNode; bar: number; next: number; seed: number; air: AudioScheduledSourceNode[]; breeze: GainNode }
let playing: Set | null = null;
let wanted: Mood | null = null;
let level = 0;
let timer = 0;
/** So laut sind die Geräusche der Häuser neben der Musik. */
const CITY = 0.42;

/** Wählt die Stimmung. Läuft schon eine andere, blendet sie über. */
export function setMood(m: Mood): void {
  if (m !== wanted) tuneTo(m);
  wanted = m;
  tick();
}
/** Töne der Ketten liegen immer um 220 Hz, egal wie tief die Musik ist. */
export const tuneTo = (m: Mood) => setKey(hz(fold(m.root, 50)), m.five);
/** Wie viel vom Viertel schon leuchtet, 0 bis 1. */
export function setLevel(v: number): void {
  level = v;
  if (playing && playing.out.context === audio().ctx) playing.breeze.gain.setTargetAtTime(breezeOf(v), now(), 1.2);
}
/** Das Geräusch des Viertels wird mit jedem Haus lauter. */
const breezeOf = (v: number) => 0.3 + 0.7 * v;

/** Alle halbe Sekunde: schreibt voraus, was in der nächsten Zeit klingt. */
export function tick(ahead = 1.5): void {
  if (!wanted || !musicOn()) return;
  if (!timer && typeof window !== 'undefined') timer = window.setInterval(() => tick(), 500);
  if (playing && playing.out.context !== audio().ctx) playing = null;
  if (playing?.mood !== wanted) {
    if (playing) fadeOut(playing);
    playing = begin(wanted);
  }
  const p = playing!;
  // Nach einer Pause geht es einfach weiter, nichts wird nachgeholt.
  if (p.next < now()) p.next = now() + 0.08;
  while (p.next < now() + ahead) {
    const beat = 60 / p.mood.bpm;
    // In der Pause vor dem neuen Stück gehen auch die Ketten in die neue Tonart.
    if (p.bar && p.bar % (8 * SONG) === 8 * SONG - 4) tuneTo(keyOf(p.mood, songOf(p.bar) + 1));
    for (const t of compose(p.mood, p.bar, level, p.seed)) sound(p, t, p.next + t.t * beat, t.len * beat);
    for (const v of streets(p.mood, p.bar, level, p.seed)) aside(v.pan, CITY * v.gain, p.next + v.t * beat - now(), (v.who < 0 ? p.mood.dark[-1 - v.who] : p.mood.city[v.who])!, p.out);
    p.next += p.mood.beats * beat;
    p.bar++;
  }
}
function begin(mood: Mood): Set {
  const { ctx, music, noise } = audio();
  const t = now();
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.linearRampToValueAtTime(1, t + 3);
  out.connect(music);
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = mood.air.from; band.Q.value = mood.air.q;
  const g = ctx.createGain(); g.gain.value = mood.air.gain;
  const wave = ctx.createOscillator(); wave.frequency.value = mood.air.speed;
  const depth = ctx.createGain(); depth.gain.value = mood.air.gain * 0.7;
  wave.connect(depth); depth.connect(g.gain);
  const breeze = ctx.createGain(); breeze.gain.value = breezeOf(level); breeze.connect(out);
  src.connect(band); band.connect(g); g.connect(breeze);
  src.start(t); wave.start(t);
  return { mood, out, bar: 0, next: t + 0.1, seed: Math.floor(Math.random() * 1e6), air: [src, wave], breeze };
}
function fadeOut(p: Set): void {
  const t = now();
  p.out.gain.cancelScheduledValues(t);
  p.out.gain.setTargetAtTime(0, t, 0.5);
  for (const a of p.air) a.stop(t + 4);
}

const VOICES: Record<Voice, (f: number, g: number, wait: number) => void> = {
  glas: (f, g, w) => bell(f, g, 2.6, w, 3.01, 0.25, 0.012, true),
  epiano: (f, g, w) => bell(f, g * 1.1, 2.1, w, 1, 0.9, 0.004, true),
  spieluhr: (f, g, w) => bell(f * 2, g * 0.7, 1.6, w, 4.02, 0.5, 0.002, true),
  zupf: (f, g, w) => bell(f, g * 1.1, 0.8, w, 2, 1.1, 0.002, true),
  metall: (f, g, w) => bell(f, g * 0.75, 1.5, w, 2.76, 0.9, 0.003, true),
};
function sound(p: Set, n: Tone, t: number, len: number): void {
  const { ctx, noise } = audio();
  const mood = keyOf(p.mood, songOf(p.bar));
  const f = hz(n.midi);
  const wait = t - now();
  if (n.part === 'arp') return into(p.out, () => VOICES[mood.arp.voice](f, 0.03 * n.gain, wait));
  if (n.part === 'lead') return into(p.out, () => VOICES[mood.lead](f, 0.05 * n.gain, wait));
  const g = ctx.createGain();
  g.connect(p.out);
  const ramp = (peak: number, attack: number, hold: number, release: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + Math.max(attack, hold));
    g.gain.linearRampToValueAtTime(0.0001, t + Math.max(attack, hold) + release);
    return t + Math.max(attack, hold) + release + 0.05;
  };
  const filter = (type: BiquadFilterType, freq: number) => { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = freq; q.connect(g); return q; };
  const osc = (type: OscillatorType, freq: number, to: AudioNode, end: number, detune = 0) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o;
  };
  if (n.part === 'choir') {
    const end = ramp(0.011 * n.gain, len * 0.4, len * 0.7, len * 0.5);
    const soft = filter('lowpass', 1500);
    for (const side of [-1, 1]) { const pan = ctx.createStereoPanner(); pan.pan.value = side * 0.8; pan.connect(soft); osc('sawtooth', f, pan, end, side * 9); }
  } else if (n.part === 'pad') {
    const end = ramp(0.026 * n.gain, len * 0.3, len * 0.8, len * 0.45);
    // Dunkle Stadt, dunkler Klang.
    const bright = mood.pad.cut * (0.6 + 0.4 * Math.min(1, level * 1.2));
    const cut = filter('lowpass', bright);
    cut.frequency.setValueAtTime(bright * 0.6, t);
    cut.frequency.linearRampToValueAtTime(bright, t + len * 0.5);
    cut.frequency.linearRampToValueAtTime(bright * 0.6, t + len * 1.2);
    for (const side of [-1, 1]) { const pan = ctx.createStereoPanner(); pan.pan.value = side * 0.6; pan.connect(cut); osc(mood.pad.type, f, pan, end, side * 6); }
  } else if (n.part === 'bass') {
    const end = ramp(0.1 * n.gain, 0.03, len * 0.55, Math.max(0.12, len * 0.4));
    osc('triangle', f, filter('lowpass', 420), end);
  } else if (n.part === 'kick') {
    const o = osc('sine', 95, g, ramp(0.13, 0.004, 0.02, 0.2));
    o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  } else {
    const s = ctx.createBufferSource(); s.buffer = noise;
    s.connect(filter('highpass', 6500));
    const end = ramp(0.012 * n.gain, 0.002, 0.005, 0.06);
    s.start(t, Math.random() * 3); s.stop(end);
  }
}

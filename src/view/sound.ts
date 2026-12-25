/** Aller Ton entsteht im Code. Ein Kompressor und etwas Hall halten auch lange Ketten angenehm. */
let ctx: AudioContext | null = null;
let out: GainNode;
let wet: GainNode;
let noise: AudioBuffer;
let slot = 0;
let on = true;
const VOLUME = 0.85;

/** Browser erlauben Ton erst nach einem Klick, also bei jedem Klick aufrufen. */
export function wake(): void {
  if (!on) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 7; comp.attack.value = 0.002; comp.release.value = 0.16;
      comp.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = VOLUME; out.connect(comp);
      const n = ctx.sampleRate;
      noise = ctx.createBuffer(1, n, n);
      const d = noise.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const ir = ctx.createBuffer(2, Math.floor(n * 1.5), n);
      for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
      const hall = ctx.createConvolver(); hall.buffer = ir; hall.connect(comp);
      wet = ctx.createGain(); wet.gain.value = 0.3; wet.connect(hall);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}
export function setSound(v: boolean): void {
  on = v;
  if (ctx) out.gain.value = v ? VOLUME : 0;
  if (v) wake();
}
const live = () => on && ctx?.state === 'running';

function envelope(gain: number, t: number, attack: number, decay: number): GainNode {
  const v = ctx!.createGain();
  v.gain.setValueAtTime(0.0001, t);
  v.gain.linearRampToValueAtTime(gain, t + attack);
  v.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  v.connect(out); v.connect(wet);
  return v;
}
export function tone(type: OscillatorType, from: number, to: number, gain: number, time: number, wait = 0, attack = 0.004): void {
  if (!live()) return;
  const t = ctx!.currentTime + wait;
  const o = ctx!.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to && to !== from) o.frequency.exponentialRampToValueAtTime(to, t + time);
  o.connect(envelope(gain, t, attack, time));
  o.start(t); o.stop(t + attack + time + 0.1);
}
export function hiss(from: number, to: number, gain: number, time: number, wait = 0, q = 0.8, attack = 0.004): void {
  if (!live()) return;
  const t = ctx!.currentTime + wait;
  const s = ctx!.createBufferSource();
  const f = ctx!.createBiquadFilter();
  s.buffer = noise; s.loop = true;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
  s.connect(f); f.connect(envelope(gain, t, attack, time));
  s.start(t, Math.random() * 0.8); s.stop(t + attack + time + 0.1);
}
export function boom(gain: number, from = 150, time = 0.4, wait = 0): void {
  tone('sine', from, 34, gain, time, wait);
  hiss(900, 120, gain * 0.5, time * 0.7, wait, 0.5);
}
/** Fünftonleiter, damit jede Kette gut klingt. */
export const note = (i: number) => 220 * Math.pow(2, Math.min([0, 3, 5, 7, 10][((i % 5) + 5) % 5]! + 12 * Math.floor(i / 5), 41) / 12);
export function chord(freqs: number[], gain = 0.09, gap = 0.06, time = 0.6): void {
  freqs.forEach((f, i) => { tone('triangle', f, 0, gain, time, i * gap); tone('square', f, 0, gain * 0.22, time * 0.6, i * gap); });
}
/** Töne liegen auf einem festen Raster, darum rattert eine Kette im Takt. */
export function popNote(i: number): void {
  if (!live()) return;
  const t = ctx!.currentTime;
  const s = Math.max(t, slot + 0.047);
  if (s - t > 0.2) return;
  slot = s;
  tone('square', note(i - 1), 0, 0.05, 0.12, s - t);
  tone('triangle', note(i - 1) / 2, 0, 0.108, 0.2, s - t);
  if (i % 4 === 1) tone('sine', 120, 46, 0.24 + Math.min(0.2, i * 0.008), 0.15, s - t);
}

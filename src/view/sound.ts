/**
 * Mischpult und Bausteine. Aller Ton entsteht im Code.
 *
 *   Effekte -> Lautstärke -> Kompressor ---+
 *   Musik   -> leiser bei Ketten -> Laut. -+-> Begrenzer -> weiche Kappe -> Lautsprecher
 *   beide   -> etwas Hall -----------------+
 *
 * Benannte Klänge des Spiels stehen in sfx.ts, Klänge der Inhalte in content/sounds.ts, Musik in music.ts.
 * Läuft auch in einem OfflineAudioContext, damit `npm run klang` alles messen kann.
 */
export interface Volume { sound: boolean; music: number; effects: number }

let ctx: BaseAudioContext | null = null;
let desk: Desk;
interface Desk { fx: GainNode; /** Glieder der Kette, Kombis drücken sie kurz weg. */ links: GainNode; stage: GainNode; music: GainNode; tone: BiquadFilterNode; duck: GainNode; fxVol: GainNode; musicVol: GainNode; master: GainNode; noise: AudioBuffer }
let vol: Volume = { sound: true, music: 0.7, effects: 0.8 };
/** Wohin neue Stimmen gehen. */
let dest: AudioNode;
/** Beim Messen läuft die Zeit noch nicht, dann verschiebt at() den Zeitpunkt. */
let offset = 0;
let offline = false;
/** Nach einem Klick ist der Ton erlaubt, läuft aber erst einen Moment später an. */
let awake = false;
/** So viele Effekt-Stimmen dürfen gleichzeitig klingen. Die letzten sind frei für Akkorde und Knaller, einzelne Glieder bekommen sie nicht. */
export const MAX_VOICES = 80;
const SMALL_VOICES = 52;
let small = false;
let ends: number[] = [];
let peak = 0;
let dropped = 0;

/** Lautstärke von 0 bis 1 fühlt sich gleichmäßig an, wenn man sie quadriert. */
const curve = (v: number) => v * v;

function noiseBuffer(c: BaseAudioContext, seconds: number, channels: number, shape: (x: number) => number): AudioBuffer {
  const b = c.createBuffer(channels, Math.floor(c.sampleRate * seconds), c.sampleRate);
  for (let k = 0; k < channels; k++) { const d = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * shape(i / d.length); }
  return b;
}
export function build(c: BaseAudioContext): void {
  const gain = (v: number, to?: AudioNode) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  // Weiche Kappe: bis 0,7 unverändert, danach gebogen, nie über 0,97. Eingang bis 4-fach.
  const cap = c.createWaveShaper();
  const curveData = new Float32Array(8193);
  for (let i = 0; i < curveData.length; i++) {
    const x = (i / 4096 - 1) * 4;
    const a = Math.abs(x);
    curveData[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  }
  cap.curve = curveData;
  cap.connect(c.destination);
  const limit = c.createDynamicsCompressor();
  limit.threshold.value = -8; limit.knee.value = 4; limit.ratio.value = 20; limit.attack.value = 0.001; limit.release.value = 0.12;
  limit.connect(gain(0.25, cap));
  const master = gain(vol.sound ? 1 : 0, limit);
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
  comp.connect(master);
  const hall = c.createConvolver();
  hall.buffer = noiseBuffer(c, 2.2, 2, (x) => Math.pow(1 - x, 3.4));
  hall.connect(master);
  // Tiefes bleibt trocken, sonst matscht es.
  const low = c.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 260; low.connect(hall);
  const fxVol = gain(curve(vol.effects), comp); fxVol.connect(gain(0.2, low));
  const musicVol = gain(curve(vol.music), master); musicVol.connect(gain(0.42, low));
  const duck = gain(1, musicVol);
  const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 9000; tone.Q.value = 0.3; tone.connect(duck);
  const fx = gain(1, fxVol);
  desk = { fx, links: gain(1, fx), stage: gain(1, fx), music: gain(1, tone), tone, duck, fxVol, musicVol, master, noise: noiseBuffer(c, 4, 1, () => 1) };
  ctx = c;
  dest = fx;
  offset = 0; slot = 0; ends = []; peak = 0; dropped = 0; humming = null; last.clear();
}
/** Browser erlauben Ton erst nach einem Klick, also bei jedem Klick aufrufen. */
export function wake(): void {
  if (!vol.sound || offline) return;
  try {
    if (!ctx) build(new AudioContext());
    awake = true;
    desk.master.gain.setTargetAtTime(1, ctx!.currentTime, 0.03);
    if (ctx!.state === 'suspended') void (ctx as AudioContext).resume();
  } catch {
    ctx = null;
  }
}
/** Hält alles an: Ton aus oder Fenster nicht vorne. Blendet kurz aus, damit nichts knackt, und kostet dann keine Leistung. */
export function rest(): void {
  awake = false;
  if (!ctx || offline || ctx.state !== 'running') return;
  desk.master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  setTimeout(() => { if (!awake && ctx?.state === 'running') void (ctx as AudioContext).suspend(); }, 150);
}
export const isAwake = () => awake;
/** Zum Messen: baut das Pult in einem OfflineAudioContext auf. */
export function measureIn(c: OfflineAudioContext): void { offline = true; build(c); }
/** Zum Messen: alles in fn klingt erst nach t Sekunden. */
export function at(t: number, fn: () => void): void { offset = t; try { fn(); } finally { offset = 0; } }
export const voices = () => ({ state: ctx?.state ?? 'aus', peak, dropped });

export function setVolume(v: Volume): void {
  vol = { ...v };
  if (!ctx) return;
  const t = ctx.currentTime;
  desk.fxVol.gain.setTargetAtTime(curve(v.effects), t, 0.03);
  desk.musicVol.gain.setTargetAtTime(curve(v.music), t, 0.03);
  desk.master.gain.setTargetAtTime(v.sound ? 1 : 0, t, 0.03);
  if (!v.sound) setTimeout(() => { if (!vol.sound) rest(); }, 250);
}
const running = () => !!ctx && vol.sound && (offline || awake);
/** Ist Musik gerade hörbar? */
export const musicOn = () => running() && vol.music > 0;
export const now = () => ctx!.currentTime + offset;
export const audio = () => ({ ctx: ctx!, music: desk.music, noise: desk.noise });

/** Alles in fn klingt über diesen Weg statt direkt ins Effekt-Pult. */
export function into(node: AudioNode, fn: () => void): void { const was = dest; dest = node; try { fn(); } finally { dest = was; } }
/** Einzelnes Glied einer Kette: klingt von links (-1) bis rechts (1). */
export function panned(pan: number, level: number, fn: () => void): void {
  if (!ready()) return;
  const g = ctx!.createGain();
  g.gain.value = level;
  g.connect(desk.links);
  const p = ctx!.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(g);
  small = true;
  try { into(p, fn); } finally { small = false; }
}
/** Alles in fn klingt nach wait Sekunden, so laut und an diesem Ort. to = eigene Spur, dann gehört es zur Stadt im Hintergrund. */
export function aside(pan: number, level: number, wait: number, fn: () => void, to?: AudioNode): void {
  if (!running()) return;
  const g = ctx!.createGain();
  const p = ctx!.createStereoPanner();
  g.gain.value = level;
  p.pan.value = pan;
  p.connect(g);
  g.connect(to ?? dest);
  const was = offset;
  const wide = far;
  offset += wait;
  far ||= !!to;
  try { into(p, fn); } finally { offset = was; far = wide; }
}
/** Spur neben den Gliedern: dip() drückt sie nicht weg. */
export const solo = () => desk.fx;
/** Akkorde und Schläge, die zur Kette gehören. */
export function inChain(fn: () => void): void { if (ready()) into(desk.links, fn); }
/** Die Kette tritt kurz zurück, damit eine Kombi einschlägt statt unterzugehen. */
export function dip(to: number, hold: number): void {
  if (!ready()) return;
  const g = desk.links.gain;
  const t = now();
  g.cancelScheduledValues(t);
  g.setTargetAtTime(to, t, 0.02);
  g.setTargetAtTime(1, t + hold, 0.18);
}
/** Finale einer Kombi. hush() blendet es aus, wenn es schon weitergeht. */
export function onStage(level: number, fn: () => void): void { if (ready()) { desk.stage.gain.value = level; into(desk.stage, fn); } }
export function hush(time = 0.08): void {
  if (!ready()) return;
  const t = now();
  const old = desk.stage;
  old.gain.setTargetAtTime(0, t, time);
  desk.stage = ctx!.createGain();
  desk.stage.connect(desk.fx);
}
/** Musik geht kurz zurück, damit Platz für die Kette ist. */
export function duck(to: number, hold: number): void {
  if (!running()) return;
  const g = desk.duck.gain;
  const t = now();
  g.cancelScheduledValues(t);
  g.setTargetAtTime(to, t, 0.09);
  g.setTargetAtTime(1, t + hold, 0.8);
}
/** Im Baum klingt die Musik wie aus dem Nebenraum. */
export function muffle(v: boolean): void { if (ctx) desk.tone.frequency.setTargetAtTime(v ? 750 : 9000, now(), 0.25); }

/** Gerade klingt die Stadt im Hintergrund: Sie hängt am Musikregler und nimmt den Effekten keine Stimme weg. */
let far = false;
const ready = () => running() && (far ? vol.music > 0 : vol.effects > 0);
/** Belegt eine Stimme. false = voll. Musik (free) zählt nicht mit. */
function claim(t: number, end: number, free: boolean): boolean {
  if (free || far) return true;
  ends = ends.filter((e) => e > t);
  if (ends.length >= (small ? SMALL_VOICES : MAX_VOICES)) { dropped++; return false; }
  // Das letzte Drittel vom Ausklang ist kaum noch zu hören.
  ends.push(t + (end - t) * 0.7);
  peak = Math.max(peak, ends.length);
  return true;
}
/** Selten genug? So klingen zwanzig gleiche Ereignisse auf einmal nicht zwanzigmal so laut. */
const last = new Map<string, number>();
export function rare(key: string, gap: number): boolean {
  if (!ready()) return false;
  const t = now();
  if (t - (last.get(key) ?? -9) < gap) return false;
  last.set(key, t);
  return true;
}

// ---------- Tonart ----------
let root = 220;
let five: readonly number[] = [0, 3, 5, 7, 10];
/** Fünf Töne, die zur Musik des Viertels passen. Alles, was klingelt, nimmt sie. */
export function setKey(hz: number, scale: readonly number[]): void { root = hz; five = scale; }
/** Stufe i der Fünftonleiter, 0 = Grundton (um 220 Hz), 5 = eine Oktave höher. */
export const step = (i: number) => { const n = i + lift; return root * Math.pow(2, (five[((n % 5) + 5) % 5]! + 12 * Math.floor(n / 5)) / 12); };
/** Alles in fn klingt um so viele Stufen höher. So klingt dasselbe Ereignis nicht jedes Mal gleich. */
let lift = 0;
export function lifted(by: number, fn: () => void): void { const was = lift; lift += by; try { fn(); } finally { lift = was; } }
/** Wie step, bleibt aber in angenehmer Höhe. */
export const note = (i: number) => step(Math.min(i, 16));
/** Nächster Ton, der zur Musik passt. */
export function tune(f: number): number {
  const s = 12 * Math.log2(f / root);
  const oct = Math.floor(s / 12);
  let best = 0;
  for (let i = 1; i <= 5; i++) { const d = i < 5 ? five[i]! : 12; if (Math.abs(s - oct * 12 - d) < Math.abs(s - oct * 12 - (five[best] ?? 12))) best = i; }
  return step(best + 5 * oct);
}

// ---------- Bausteine ----------
function envelope(gain: number, t: number, attack: number, decay: number): GainNode {
  const v = ctx!.createGain();
  v.gain.setValueAtTime(0.0001, t);
  v.gain.linearRampToValueAtTime(gain, t + attack);
  v.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  v.connect(dest);
  return v;
}
/** Ein Ton, der von from nach to gleitet (0 = bleibt). */
export function tone(type: OscillatorType, from: number, to: number, gain: number, time: number, wait = 0, attack = 0.004, cut = 0): void {
  const t = ready() ? now() + wait : 0;
  if (!t || !claim(now(), t + attack + time, false)) return;
  const o = ctx!.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to && to !== from) o.frequency.exponentialRampToValueAtTime(to, t + attack + time);
  const v = envelope(gain, t, attack, time);
  if (cut) { const f = ctx!.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); f.connect(v); } else o.connect(v);
  o.start(t); o.stop(t + attack + time + 0.05);
}
/** Kein Schlag klingt genau wie der letzte. Nur für Geräusche und Schläge, Töne bleiben sauber gestimmt. */
const about = (f: number) => f * (0.94 + 0.12 * Math.random());
/** Rauschen, das von from nach to fährt: Zischen, Wind, Wasser. */
export function hiss(from: number, to: number, gain: number, time: number, wait = 0, q = 0.8, attack = 0.004): void {
  const t = ready() ? now() + wait : 0;
  if (!t || !claim(now(), t + attack + time, false)) return;
  const s = ctx!.createBufferSource();
  const f = ctx!.createBiquadFilter();
  s.buffer = desk.noise; s.loop = true;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(about(from), t); f.frequency.exponentialRampToValueAtTime(about(to), t + attack + time);
  s.connect(f); f.connect(envelope(gain, t, attack, time));
  s.start(t, Math.random() * 3); s.stop(t + attack + time + 0.05);
}
/** Glocke, E-Piano, Metall: ein Ton verbiegt den anderen. ratio krumm = metallisch, bright = Schärfe am Anfang. */
export function bell(freq: number, gain: number, time: number, wait = 0, ratio = 2, bright = 1.5, attack = 0.003, free = false): void {
  const t = (free ? running() : ready()) ? now() + wait : 0;
  if (!t || !claim(now(), t + attack + time, free)) return;
  const o = ctx!.createOscillator();
  const m = ctx!.createOscillator();
  const depth = ctx!.createGain();
  o.frequency.value = freq;
  m.frequency.value = freq * ratio;
  depth.gain.setValueAtTime(freq * bright, t);
  depth.gain.exponentialRampToValueAtTime(Math.max(0.01, freq * bright * 0.02), t + attack + time * 0.6);
  m.connect(depth); depth.connect(o.frequency);
  o.connect(envelope(gain, t, attack, time));
  for (const x of [o, m]) { x.start(t); x.stop(t + attack + time + 0.05); }
}
/** Tiefer Schlag mit etwas Dreck. */
export function boom(gain: number, from = 150, time = 0.4, wait = 0): void {
  tone('sine', about(from), 34, gain, time, wait);
  hiss(900, 120, gain * 0.5, time * 0.7, wait, 0.5);
}
/** Mehrere Töne nacheinander, von selbst auf die Tonart des Viertels gestimmt. */
export function chord(freqs: readonly number[], gain = 0.09, gap = 0.06, time = 0.6, wait = 0): void {
  [...new Set(freqs.map(tune))].forEach((f, i) => { tone('triangle', f, 0, gain, time, wait + i * gap); tone('square', f, 0, gain * 0.2, time * 0.6, wait + i * gap, 0.004, 3200); });
}

// ---------- Kette ----------
let slot = 0;
/** Nächster Platz im festen Raster, darum rattert eine Kette im Takt. null = zu viele auf einmal. */
export function nextSlot(): number | null {
  if (!ready()) return null;
  const t = now();
  const s = Math.max(t, slot + 0.047);
  if (s - t > 0.2) return null;
  slot = s;
  return s - t;
}
/**
 * Ton Nummer i der Kette. Er steigt immer weiter, ohne je schrill zu werden: Mehrere Oktaven klingen
 * zusammen, oben blenden sie aus, unten kommen neue dazu.
 */
export function riseNote(i: number, power: number, wait: number): void {
  const center = 430 + 260 * power;
  const layers = [-1, 0, 1, 2, 3]
    .map((k) => step(((i % 5) + 5) % 5 + 5 * (k - 1)))
    .map((f) => ({ f, a: Math.exp(-(Math.log2(f / center) ** 2) / 1.1) }))
    .sort((x, y) => y.a - x.a).slice(0, 3);
  for (const { f, a } of layers) tone('triangle', f, 0, 0.12 * a, 0.2 + 0.1 * power, wait);
  tone('square', layers[0]!.f, 0, 0.035 + 0.02 * power, 0.11, wait, 0.003, 2600 + 2200 * power);
}
/** Brummen des Stroms unter der ganzen Kette. Je länger sie ist, desto offener und lauter. Hört ohne Nachschub von selbst auf. */
interface Hum { gain: AudioParam; cut: AudioParam; pitch: AudioParam[]; until: number; nodes: OscillatorNode[] }
let humming: Hum | null = null;
export function hum(power: number): void {
  if (!ready()) return;
  const t = now();
  if (!humming || t > humming.until) {
    const g = ctx!.createGain(); g.gain.value = 0; g.connect(desk.links);
    const f = ctx!.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 90; f.Q.value = 3; f.connect(g);
    const nodes = [-7, 7].map((d) => { const o = ctx!.createOscillator(); o.type = 'sawtooth'; o.frequency.value = step(-10); o.detune.value = d; o.connect(f); o.start(t); return o; });
    humming = { gain: g.gain, cut: f.frequency, pitch: nodes.map((o) => o.frequency), until: 0, nodes };
  }
  const h = humming;
  for (const p of [h.gain, h.cut]) p.cancelScheduledValues(t);
  h.gain.setTargetAtTime(0.05 + 0.13 * power, t, 0.08);
  h.cut.setTargetAtTime(110 + 900 * power * power, t, 0.12);
  h.gain.setTargetAtTime(0, t + 0.9, 0.25);
  h.until = t + 2.2;
  for (const o of h.nodes) o.stop(h.until + 0.1);
}
export function humOff(): void {
  if (!humming || !ctx) return;
  const t = now();
  humming.gain.cancelScheduledValues(t);
  humming.gain.setTargetAtTime(0, t, 0.06);
  humming.until = 0;
  humming = null;
}

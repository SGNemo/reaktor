/**
 * Stimmen der Stadt: Jedes Haus bringt sein eigenes Geräusch mit. Es klingt groß, wenn das Haus ans Netz geht,
 * und danach leise ab und zu aus der Ferne. Reihenfolge wie `houses` im Viertel. DARK ist, was man hört, solange fast alles dunkel ist.
 */
import type { QuarterId } from './types';
import { aside, bell, boom, hiss, step, tone } from '../view/sound';

type Sound = () => void;
const r = (from: number, to: number) => from + (to - from) * Math.random();
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
const times = (n: number, fn: (k: number) => void) => { for (let k = 0; k < n; k++) fn(k); };

// ---------- Bausteine ----------
const toll = (n: number, i: number, gap = 1.15): Sound => () => times(n, (k) => { bell(step(i), 0.12, 2.6, k * gap, 2.76, 1.1); bell(step(i - 5), 0.07, 3, k * gap, 2, 0.5); });
const door = (a: number, b: number): Sound => () => { bell(step(a), 0.09, 0.7, 0, 3.01, 0.5); bell(step(b), 0.09, 1, 0.22, 3.01, 0.5); };
/** Leute reden durcheinander. */
const crowd = (n: number, pitch = 420): Sound => () => { let t = 0; times(n, () => { const f = pitch * r(0.7, 1.5); hiss(f, f * r(0.75, 1.25), r(0.07, 0.15), r(0.07, 0.16), t, 5, 0.03); t += r(0.06, 0.2); }); };
const dishes = (n: number): Sound => () => times(n, () => bell(step(14 + Math.floor(r(0, 5))), r(0.015, 0.035), r(0.08, 0.2), r(0, 1.1), 3.7, 0.8));
/** Kleine Melodie aus einem fernen Radio oder Instrument. */
const tune = (notes: readonly number[], gap: number, wave: OscillatorType, cut: number, gain = 0.06): Sound => () => { const up = pick([0, 0, 1]); notes.forEach((n, k) => tone(wave, step(n + up), 0, gain, gap * 1.3, k * gap, 0.012, cut)); };
const horn = (notes: readonly number[], length: number, cut = 520): Sound => () => notes.forEach((n) => { tone('sawtooth', step(n), 0, 0.09, length, 0, 0.12, cut); tone('sawtooth', step(n) * 1.006, 0, 0.07, length, 0, 0.12, cut); });
const steam = (length: number): Sound => () => hiss(2600, 5200, 0.09, length, 0, 0.7, 0.06);
const hammer = (n: number, gap: number, i: number): Sound => () => times(n, (k) => { bell(step(i), 0.08, 0.35, k * gap, 2.76, 2.2); hiss(1800, 700, 0.08, 0.04, k * gap, 1.5); });
/** Motor, der anläuft und wieder ausgeht. */
const motor = (low: number, high: number, length: number): Sound => () => { tone('sawtooth', low, high, 0.12, length * 0.6, 0, length * 0.4, 340); hiss(low * 3, high * 4, 0.06, length * 0.6, 0, 1.5, length * 0.4); };
const clicks = (n: number, gap: number, f: number, wobble = 0): Sound => () => times(n, (k) => hiss(f, f * 0.6, 0.12, 0.03, k * gap + r(0, wobble), 2.5));
/** Räder über Schienenstöße: zwei kurze Schläge, Pause. */
const rails = (n: number, gap: number): Sound => () => times(n, (k) => [0, 0.09].forEach((w) => { tone('sine', 130, 62, 0.14, 0.08, k * gap + w); hiss(1700, 800, 0.07, 0.05, k * gap + w, 1.8); }));
const gong = (notes: readonly number[], gap = 0.32): Sound => () => notes.forEach((n, k) => bell(step(n), 0.09, 1.5, k * gap, 2, 0.45, 0.006));
const whoosh = (from: number, to: number, length: number): Sound => () => hiss(from, to, 0.16, length * 0.6, 0, 1.2, length * 0.4);
const morse = (code: string, i: number): Sound => () => { let t = 0; for (const c of code) { const d = c === '-' ? 0.16 : 0.055; if (c !== ' ') tone('sine', step(i), 0, 0.045, d, t, 0.005); t += d + 0.07; } };
const ping = (i: number): Sound => () => { tone('sine', step(i), 0, 0.09, 1.1); tone('sine', step(i), 0, 0.035, 0.9, 0.5); };
const gulls = (n: number): Sound => () => { let t = 0; times(n, () => { const f = r(1050, 1300); tone('triangle', f * 0.8, f * 1.25, 0.05, 0.08, t, 0.03); tone('triangle', f * 1.25, f * 0.72, 0.055, 0.24, t + 0.1, 0.01); t += r(0.35, 0.6); }); };
const surf: Sound = () => { hiss(260, 900, 0.18, 1.2, 0, 0.6, 0.7); hiss(1400, 500, 0.06, 1.1, 0.6, 0.6, 0.3); };
const wind: Sound = () => { hiss(280, r(500, 760), 0.13, 1.6, 0, 2.2, 1.1); };
const owl: Sound = () => [0, 0.42, 0.62].forEach((w, k) => tone('sine', 395, 350, 0.08, k === 1 ? 0.12 : 0.26, w, 0.05));
/** Eine Lampe, die nicht recht angehen will. */
const flicker: Sound = () => { let t = 0; times(5, () => { tone('sawtooth', 100, 100, 0.09, r(0.02, 0.09), t, 0.003, 1500); t += r(0.06, 0.3); }); };
const drip: Sound = () => [0, r(0.5, 0.9)].forEach((w) => { tone('sine', 700, 1500, 0.07, 0.05, w); tone('sine', 700, 1500, 0.025, 0.05, w + 0.22); });
const both = (...all: Sound[]): Sound => () => all.forEach((f) => f());
const later = (wait: number, notes: readonly number[], gap: number): Sound => () => notes.forEach((n, k) => bell(step(n), 0.05, 0.5, wait + k * gap, 3.01, 0.6));

// ---------- Häuser ----------
const HOUSES: Record<QuarterId, readonly Sound[]> = {
  altstadt: [
    door(9, 7), tune([5, 7, 6, 4, 5], 0.24, 'triangle', 900), both(clicks(3, 0.09, 3200), later(0.3, [12], 0)), tune([0, 2, 5, 4, 7, 5], 0.2, 'sawtooth', 700, 0.05),
    tune([4, 5, 7, 9, 7, 5], 0.28, 'sine', 0, 0.09), both(gong([7, 5]), crowd(7)), ping(10), tune([10, 12, 10, 14, 12, 15, 17], 0.075, 'square', 2600, 0.03),
    both(clicks(12, 0.085, 2600, 0.05), later(1.2, [14], 0)), toll(3, 0, 0.55), whoosh(300, 900, 1.6), morse('.-. ..- -.', 14),
  ],
  hafen: [
    dishes(6), hammer(4, 0.3, 3), both(surf, clicks(5, 0.14, 900, 0.06)), tune([5, 7, 8, 7, 5, 4, 5], 0.21, 'sawtooth', 1100, 0.045),
    clicks(4, 0.34, 700), hammer(6, 0.22, 6), motor(48, 60, 2.4), both(crowd(11, 520), gulls(1)),
    toll(2, 5, 0.5), both(motor(40, 74, 2.2), hammer(2, 0.7, 1)), both(motor(70, 120, 1.8), clicks(3, 0.5, 500)), horn([-10, -7], 2.4, 420),
  ],
  bahnhof: [
    hammer(2, 0.26, 9), door(10, 12), gong([5, 7, 10]), dishes(7),
    both(clicks(9, 0.07, 4200), later(0.7, [15, 15], 0.12)), steam(1.2), clicks(10, 0.11, 1500, 0.03), rails(5, 0.42),
    both(gong([10, 7]), crowd(6)), motor(58, 92, 2.1), both(motor(36, 44, 2.6), hammer(1, 1, -2)), both(horn([5, 8, 10], 0.9, 1400), rails(6, 0.36)),
  ],
  fabrik: [
    clicks(2, 0.4, 900), hammer(5, 0.27, 5), dishes(8), both(motor(52, 70, 1.8), clicks(2, 0.8, 600)),
    both(steam(1.6), () => boom(0.2, 90, 0.7)), clicks(14, 0.12, 1900), both(whoosh(900, 300, 1.4), clicks(6, 0.1, 500, 0.08)), both(motor(66, 130, 1.5), hammer(2, 0.4, 7)),
    dishes(5), both(drip, steam(0.7)), both(steam(2.2), () => tone('sine', 62, 58, 0.2, 1.8, 0, 0.5)), both(() => boom(0.34, 80, 1.3), whoosh(180, 1200, 2.4)),
  ],
  rummel: [
    tune([5, 7, 9, 10], 0.1, 'square', 2400, 0.03), dishes(6), clicks(4, 0.28, 2400), both(motor(90, 170, 1.3), () => boom(0.22, 160, 0.2, 1.1)),
    () => tone('sine', 520, 880, 0.06, 1.1, 0, 0.5), tune([14, 12, 15, 13, 16], 0.13, 'sine', 0, 0.05), tune([0, 5, 7, 5, 9, 7], 0.18, 'sawtooth', 1200, 0.045), both(crowd(12, 560), tune([5, 5, 7, 5, 9], 0.16, 'sawtooth', 1600, 0.04)),
    later(0, [5, 9, 7, 10, 9, 12], 0.17), tune([0, 5, 2, 5, 0, 5, 4, 5], 0.16, 'triangle', 800, 0.08), both(clicks(12, 0.09, 1300), () => hiss(500, 3000, 0.16, 1, 1.1, 1.3, 0.3)), later(0, [10, 12, 14, 12, 15, 14, 17], 0.24),
  ],
  hochhaus: [
    both(dishes(5), steam(0.5)), clicks(8, 0.06, 3600), both(motor(45, 62, 1.7), later(1.6, [7], 0)), clicks(13, 0.08, 2900, 0.05),
    door(10, 10), gong([7, 9, 12], 0.2), crowd(14, 480), morse('... -. ', 13),
    both(clicks(16, 0.045, 3800, 0.03), later(0.8, [16], 0)), tune([5, 9, 7, 11, 9], 0.3, 'sine', 0, 0.08), both(whoosh(200, 700, 2.2), later(1, [14, 12], 0.4)), both(ping(12), later(0.4, [17, 19, 21], 0.35)),
  ],
  reaktor: [
    clicks(2, 0.3, 1200), both(clicks(3, 0.2, 700), drip), morse('. . -', 11), both(steam(2), wind),
    both(ping(9), drip), () => times(4, (k) => tone('sine', 80, 46, 0.2, 0.22, k * 0.45)), () => { tone('triangle', 110, 330, 0.08, 1.4, 0, 1); hiss(500, 1700, 0.07, 1.2, 0, 2, 1); }, () => { tone('sawtooth', 100, 100, 0.09, 1.3, 0, 0.3, 500); tone('sawtooth', 200, 200, 0.04, 1.3, 0, 0.3, 900); },
    hammer(4, 0.31, 4), later(0, [10, 14, 11, 16], 0.26), both(clicks(7, 0.13, 3300, 0.09), ping(14)), () => { tone('sine', 55, 55, 0.24, 1.5, 0, 0.6); tone('triangle', step(-5), 0, 0.09, 1.6, 0, 0.7); clicks(9, 0.14, 4200, 0.12)(); },
  ],
};
/** Fast alles dunkel: Wind, ein Käuzchen, eine kaputte Lampe. */
const DARK: Record<QuarterId, readonly Sound[]> = {
  altstadt: [wind, owl, flicker], hafen: [surf, wind, drip], bahnhof: [wind, flicker, clicks(2, 0.6, 500)], fabrik: [wind, drip, flicker],
  rummel: [wind, flicker, later(0, [10, 9], 0.6)], hochhaus: [wind, wind, flicker], reaktor: [drip, wind, clicks(4, 0.3, 4200, 0.25)],
};
// ---------- Gleich laut ----------
/** Verstärkung je Stimme, gemessen mit `npm run klang -- stimmen`: Alle liegen im lautesten Moment um -30. Neue Stimme: 1 eintragen, messen, anpassen. */
const HOUSE_GAIN: Record<QuarterId, readonly number[]> = {
  altstadt: [0.8, 1.8, 2.2, 3.3, 1.2, 0.7, 1, 2, 2, 0.5, 2.4, 2.8],
  hafen: [3.8, 1.4, 1.4, 3.4, 8, 1.4, 0.8, 2.6, 0.5, 0.7, 0.7, 0.6],
  bahnhof: [1.3, 0.8, 0.8, 2.4, 1.3, 1.6, 8, 1.7, 0.7, 0.7, 0.8, 0.6],
  fabrik: [8, 1.4, 2.5, 0.8, 0.6, 7.2, 2, 0.7, 3.2, 1.8, 0.5, 0.5],
  rummel: [2.5, 2.8, 8, 0.7, 0.9, 1.6, 3.1, 3.2, 1.4, 1.4, 2.2, 1.3],
  hochhaus: [1.8, 3.6, 0.8, 4.8, 0.8, 0.6, 8, 3.1, 1.7, 1.1, 1.6, 0.9],
  reaktor: [8, 4.5, 3.8, 1.4, 1, 1.3, 0.8, 1.1, 1.4, 1.5, 0.8, 0.5],
};
const DARK_GAIN: Record<QuarterId, readonly number[]> = {
  altstadt: [4, 1.3, 3.5],
  hafen: [1.5, 4.1, 4.7],
  bahnhof: [3.8, 3.7, 8],
  fabrik: [4.2, 4.6, 3],
  rummel: [4, 3.5, 2.3],
  hochhaus: [4.1, 4, 3.1],
  reaktor: [4.6, 4.5, 7.1],
};
const even = (all: Record<QuarterId, readonly Sound[]>, gain: Record<QuarterId, readonly number[]>) =>
  Object.fromEntries(Object.entries(all).map(([id, v]) => [id, v.map((fn, i): Sound => () => aside(0, gain[id as QuarterId][i]!, 0, fn))])) as unknown as Record<QuarterId, readonly Sound[]>;
export const HOUSE_VOICES = even(HOUSES, HOUSE_GAIN);
export const DARK_VOICES = even(DARK, DARK_GAIN);

/** Melodie des Viertels, ein Ton pro Haus. Mit dem letzten Haus ist sie komplett. Stufen der Fünftonleiter. */
export const THEMES: Record<QuarterId, readonly number[]> = {
  altstadt: [0, 2, 4, 5, 4, 2, 3, 1, 2, 4, 6, 5],
  hafen: [0, 3, 2, 4, 3, 5, 4, 2, 3, 6, 4, 5],
  bahnhof: [5, 4, 2, 4, 5, 7, 5, 4, 2, 4, 6, 5],
  fabrik: [0, 0, 2, 0, 3, 2, 0, 0, 2, 4, 3, 5],
  rummel: [5, 7, 9, 7, 5, 6, 7, 5, 4, 5, 7, 10],
  hochhaus: [0, 4, 2, 6, 4, 7, 5, 8, 6, 4, 7, 5],
  reaktor: [0, 1, 0, 3, 2, 0, 5, 4, 3, 1, 2, 5],
};

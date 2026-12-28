/** Seite zum Anhören: `npm run klangprobe` baut sie als eine Datei nach dist-klangprobe/. Verrät keine geheimen Kombis. */
import { setLevel, tick } from '../../src/view/music';
import * as sfx from '../../src/view/sfx';
import { hush, humOff, setVolume, wake } from '../../src/view/sound';
import { chain, scenes } from './probe';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const level = $<HTMLInputElement>('level');
const progress = () => Number(level.value) / 12;
const volume = () => setVolume({ sound: true, music: Number($<HTMLInputElement>('music').value) / 100, effects: Number($<HTMLInputElement>('effects').value) / 100 });
volume();
let timers: number[] = [];
const stop = () => { timers.forEach(clearTimeout); timers = []; hush(); humOff(); };
const play = (events: [number, () => void][]) => { stop(); timers = events.map(([t, run]) => window.setTimeout(run, t * 1000)); };
const button = (box: string, name: string, run: (b: HTMLButtonElement) => void) => {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => { wake(); run(b); tick(); };
  $(box).append(b);
};
const MOOD_NAMES = { altstadt: 'Altstadt', hafen: 'Hafen', bahnhof: 'Bahnhof', fabrik: 'Fabrik', rummel: 'Rummel', hochhaus: 'Hochhäuser', reaktor: 'Reaktor' };
for (const [id, name] of Object.entries(MOOD_NAMES)) button('moods', name, (b) => {
  document.querySelectorAll('#moods button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  sfx.place(id, progress());
});
for (const n of [5, 20, 50, 100]) button('chains', `${n} Glieder`, () => play(chain(n)));
const moments: Record<string, string> = { 'Ganzer Run': 'Ganzer Run', Zielen: 'Zielen', Nachschub: 'Nachschub', Knopf: 'Knopf', 'Geht nicht': 'Geht nicht', 'Ganzes Viertel leuchtet': 'Viertel fertig', 'Kleiner Kauf': 'Kauf klein', 'Großer Kauf': 'Kauf groß', Jackpot: 'Kette, dann Jackpot', 'Neues Viertel': 'Ankunft im Viertel', 'Run-Ende mit Rekord': 'Run-Ende mit Rekord', 'Großes Ende': 'Ende, ganze Stadt', Feuerwerk: 'Kombi feuer', 'Schwarzes Loch': 'Kombi loch' };
for (const [name, scene] of Object.entries(moments)) button('moments', name, () => play(scenes[scene]!()));
// Jeder Klick schaltet ein Haus dazu, bis das Viertel leuchtet.
button('moments', 'Nächstes Haus', () => {
  const i = Number(level.value) % 12;
  level.value = String(i + 1);
  setLevel(progress());
  play([[0, () => sfx.house(i, 12)], ...(i === 11 ? [[0, sfx.win] as [number, () => void]] : [])]);
});
button('moments', 'Gold', () => play([[0, () => sfx.pop({ i: 3, kind: 'n', source: 'n', pulled: false, gold: true, pan: 0 })]]));
level.oninput = () => setLevel(progress());
$('music').oninput = $('effects').oninput = volume;

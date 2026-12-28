// Misst alle Klänge ohne Lautsprecher: npm run klang (oder npm run klang -- wav, dann liegen die Aufnahmen in dist-klang/)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';
import type { Result } from './probe';

const save = process.argv.includes('wav');
if (save) mkdirSync('dist-klang', { recursive: true });
const server = await createServer({ server: { port: 4180 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch(process.env.CI ? { channel: 'chrome' } : {});
const open = async () => {
  const page = await (await browser.newContext()).newPage();
  await page.route('**/leer.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html>' }));
  await page.goto(server.resolvedUrls!.local[0] + 'leer.html');
  return page;
};
const page = await open();
const PROBE = '/tools/klang/probe.ts';
const names = await page.evaluate(async (p) => { const m = await import(p); return { scenes: Object.keys(m.scenes), singles: Object.keys(m.singles), moods: m.moods as string[] }; }, PROBE);

const one = (page: Page, scene: string | null, mood: string | null, level: number, vol: { music: number; effects: number }, seconds = 0) =>
  page.evaluate(async ([p, s, m, l, v, sec, w]) => {
    const x = await import(p as string);
    const name = [s, m && `Musik ${m} ${Math.round((l as number) * 100)} %`].filter(Boolean).join(' + ');
    const r = await x.run(name, s ? (x.scenes[s as string] ?? x.singles[s as string])() : [], m, l, v, sec);
    return { result: r.result as Result, wav: w ? (x.wav(r.data) as string) : '' };
  }, [PROBE, scene, mood, level, vol, seconds, save] as const);

const normal = { music: 0.7, effects: 0.8 };
const full = { music: 1, effects: 1 };
type Job = [scene: string | null, mood: string | null, level: number, vol: typeof normal, seconds?: number];
const jobs: Job[] = process.argv.includes('stimmen') ? names.singles.map((s): Job => [s, null, 0, normal]) : [
  ...names.scenes.map((s): Job => [s, null, 0, normal]),
  // Acht Takte und mehr, damit jede Stimmung einmal ihre Akkorde durchläuft.
  ...names.moods.flatMap((m): Job[] => [[null, m, 0, normal, 40], [null, m, 0.5, normal, 40], [null, m, 1, normal, 40]]),
  ['Kette 100', 'altstadt', 1, full],
  ['Echte Kette reaktor', 'reaktor', 1, full],
  ['Alles auf einmal', 'reaktor', 1, full],
];
const rows: Result[] = [];
let next = 0;
await Promise.all([page, await open(), await open()].map(async (p) => {
  for (let i = next++; i < jobs.length; i = next++) {
    const { result, wav } = await one(p, ...jobs[i]!);
    rows[i] = result;
    if (save) writeFileSync(`dist-klang/${result.name.replace(/[^\wäöüß]+/gi, '-')}.wav`, Buffer.from(wav, 'base64'));
  }
}));

const f = (n: number, d = 1) => n.toFixed(d).padStart(7);
console.log('Szene'.padEnd(44), '  Spitze  Schnitt Lautest.  >5kHz  Stimmen  weg  Last');
for (const r of rows) console.log(r.name.padEnd(44), f(r.peak, 2), f(r.lufs), f(r.loudest), f(r.high * 100) + '%', String(r.voices).padStart(6), String(r.dropped).padStart(5), f(r.load * 100) + '%');
const bad = rows.filter((r) => r.peak > 0.98 || !Number.isFinite(r.peak) || r.loudest < -45);
console.log(bad.length ? `Zu laut oder stumm: ${bad.map((r) => r.name).join(', ')}` : 'Nichts übersteuert, nichts stumm.');
await browser.close();
await server.close();
process.exitCode = bad.length ? 1 : 0;

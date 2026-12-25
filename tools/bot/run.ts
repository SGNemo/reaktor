// Aufruf: npm run bot            alle drei Spielweisen, gleichzeitig gerechnet
//         npm run bot -- locker  nur eine, mit Verlauf Run für Run
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { playGame, quantile as q, STYLES } from './play';

const GAMES = 60;
const [name, quiet] = process.argv.slice(2);

function report(style: keyof typeof STYLES, verbose: boolean): number {
  const games = Array.from({ length: GAMES }, (_, i) => playGame(i + 1, STYLES[style]));
  const shots = games.reduce((s, g) => s + g.shots, 0);
  const tooHigh = games.reduce((s, g) => s + g.tooHigh, 0);
  const runs = games.map((g) => g.runs.length);
  console.log(
    `${style.padEnd(7)} Altstadt hell nach ${q(runs)} Runs (${q(runs, 0.1)} bis ${q(runs, 0.9)}), ca. ${Math.round(q(games.map((g) => g.seconds)) / 60)} Min., ` +
      `Knoten ${q(games.map((g) => Object.keys(g.game.own).length))}, Kombis ${q(games.map((g) => g.game.found.length))}, ` +
      `Runs ohne Kauf ${q(games.map((g) => g.runs.filter((r) => !r.bought).length))}, Vorschau zu hoch ${tooHigh} von ${shots}`,
  );
  for (let i = 0; verbose && i < q(runs, 0.6); i++) {
    const l = games.map((g) => g.runs[i]).filter((r) => r !== undefined);
    const mean = (f: (r: (typeof l)[number]) => number) => l.reduce((s, r) => s + f(r), 0) / l.length;
    console.log(
      `  Run ${String(i + 1).padStart(2)}: ${q(l.map((r) => r.sum))} kW, Kette ${q(l.map((r) => r.length / r.shots)).toFixed(1)} von ${q(l.map((r) => r.hand))}, ` +
        `Feld leer ${(mean((r) => r.cleared / r.shots) * 100).toFixed(0)} %, Käufe ${mean((r) => r.bought).toFixed(1)}`,
    );
  }
  return tooHigh;
}

if (name && name in STYLES) {
  process.exitCode = report(name as keyof typeof STYLES, quiet !== '--kurz') ? 1 : 0;
} else {
  const self = fileURLToPath(import.meta.url);
  const codes = await Promise.all(
    Object.keys(STYLES).map(
      (s) => new Promise<number>((ok) => spawn(process.execPath, [...process.execArgv, self, s, '--kurz'], { stdio: 'inherit' }).on('exit', (c) => ok(c ?? 1))),
    ),
  );
  if (codes.some((c) => c)) process.exitCode = 1;
}

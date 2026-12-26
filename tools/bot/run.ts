// Aufruf: npm run bot            alle drei Spielweisen, gleichzeitig gerechnet
//         npm run bot -- locker  nur eine, mit Verlauf Run für Run
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { QUARTER_IDS, QUARTERS } from '../../src/content';
import { isQuarterDone } from '../../src/core/game';
import { playGame, quantile as q, STYLES } from './play';

const GAMES = 60;
const [name, quiet] = process.argv.slice(2);

function report(style: keyof typeof STYLES, verbose: boolean): number {
  const games = Array.from({ length: GAMES }, (_, i) => playGame(i + 1, STYLES[style]));
  const shots = games.reduce((s, g) => s + g.shots, 0);
  const tooHigh = games.reduce((s, g) => s + g.tooHigh, 0);
  const runs = games.map((g) => g.runs.length);
  console.log(`${style}: Vorschau zu hoch ${tooHigh} von ${shots}, Skillstufen ${q(games.map((g) => Object.values(g.game.own).reduce((a, b) => a + b, 0)))}, Kombis ${q(games.map((g) => g.game.found.length))}`);
  for (const id of QUARTER_IDS) {
    const part = games.map((g) => g.runs.filter((r) => r.quarter === id));
    const n = part.map((p) => p.length);
    const min = part.map((p) => p.reduce((s, r) => s + r.seconds + r.shots * 4 + 12, 0) / 60);
    console.log(
      `  ${QUARTERS[id].name.padEnd(9)} hell nach ${q(n)} Runs (${q(n, 0.1)} bis ${q(n, 0.9)}), ca. ${Math.round(q(min))} Min., ` +
        `Runs ohne Kauf ${q(part.map((p) => p.filter((r) => !r.bought).length))}, fertig ${games.filter((g) => isQuarterDone(g.game, id)).length} von ${GAMES}`,
    );
  }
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

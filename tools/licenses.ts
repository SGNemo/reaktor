import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const FONTS = 'src/assets/fonts';
const read = (f: string) => readFileSync(f, 'utf8').replaceAll('\r\n', '\n').trim();

/** Legt lizenzen.txt neben das Spiel: die Schriften und jedes fremde Paket, das wirklich im Ergebnis steckt. Fehlt ein Text, bricht der Build ab. */
export function licenses(): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    generateBundle(_, bundle) {
      const used = new Set<string>();
      for (const c of Object.values(bundle)) if (c.type === 'chunk') for (const id of c.moduleIds) {
        const m = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id.replaceAll('\\', '/').replace(/^\0/, ''));
        if (m) used.add(m[1]!);
      }
      const parts = readdirSync(FONTS).filter((f) => /^LICENSE-.*\.txt$/.test(f)).sort().map((f) => [`Schrift / Font: ${f.slice(8, -4)}`, read(join(FONTS, f))]);
      for (const dir of [...used].sort()) {
        const { name, version } = JSON.parse(read(join(dir, 'package.json'))) as { name: string; version: string };
        const file = readdirSync(dir).find((f) => /^licen[sc]e/i.test(f) && existsSync(join(dir, f)));
        if (!file) this.error(`Kein Lizenztext in ${name}`);
        parts.push([`${name} ${version}`, read(join(dir, file))]);
      }
      this.emitFile({ type: 'asset', fileName: 'lizenzen.txt', source: parts.map(([head, text]) => `==== ${head} ====\n\n${text}\n`).join('\n\n') });
    },
  };
}

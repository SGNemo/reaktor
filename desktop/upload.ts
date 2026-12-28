import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { NAME, STEAM } from '../src/data/name';

/**
 * Schreibt die Upload-Vorlagen für Steam nach desktop/out/steam: `npm run steam`.
 * Lädt selbst nichts hoch. Wie es weitergeht, steht in docs/STEAM.md.
 */
export interface Upload { app: number; depot: number; desc: string; folder: string }

/** Vorlage für steamcmd. Der Upload wird nirgends automatisch veröffentlicht (SetLive leer), das bleibt ein Klick in Steamworks. */
export const vdf = (u: Upload): string => `"AppBuild"
{
	"AppID" "${u.app}"
	"Desc" "${u.desc.replaceAll('"', '')}"
	"Preview" "0"
	"SetLive" ""
	"ContentRoot" "../${u.folder}"
	"BuildOutput" "log"
	"Depots"
	{
		"${u.depot}"
		{
			"FileMapping"
			{
				"LocalPath" "*"
				"DepotPath" "."
				"Recursive" "1"
			}
			"FileExclusion" "*.pdb"
		}
	}
}
`;

/** Steam legt zur App das Depot mit der nächsten Nummer an. In Steamworks unter SteamPipe, Depots nachsehen. */
export const uploads = (ids: typeof STEAM, version: string): Record<string, Upload> => Object.fromEntries(
  ([['voll', ids.full, NAME], ['demo', ids.demo, `${NAME} Demo`]] as const).filter(([, app]) => app > 0)
    .map(([file, app, title]) => [file, { app, depot: app + 1, desc: `${title} ${version}`, folder: `${title}-win32-x64` }]),
);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version } = (await import('../package.json', { with: { type: 'json' } })).default as { version: string };
  const all = Object.entries(uploads(STEAM, version));
  const out = fileURLToPath(new URL('./out/steam', import.meta.url));
  if (!all.length) console.log('Noch keine App-Nummer. Sie kommt in src/data/name.ts bei STEAM hinein.');
  else mkdirSync(join(out, 'log'), { recursive: true });
  for (const [file, u] of all) {
    writeFileSync(join(out, `${file}.vdf`), vdf(u));
    console.log(`${join(out, file)}.vdf  App ${u.app}, Depot ${u.depot}, Ordner ${u.folder}`);
  }
}

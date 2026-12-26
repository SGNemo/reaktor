// Packt dist-single zu einer einzigen HTML-Datei zusammen: npm run single
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Ohne Angabe das Spiel, sonst: Ordner und HTML-Datei darin.
const [folder = 'dist-single', page = 'index.html'] = process.argv.slice(2);
const dir = folder + '/';
const files = readdirSync(dir + 'assets');
const read = (ext: string) => files.filter((f) => f.endsWith(ext)).map((f) => readFileSync(dir + 'assets/' + f, 'utf8'));
const js = read('.js');
if (js.length !== 1) throw new Error(`Erwartet eine JS-Datei, gefunden: ${js.length}`);
const html = readFileSync(dir + page, 'utf8')
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace(/\s*<link rel="stylesheet"[^>]*>/, '')
  .replace('</head>', () => `<style>${read('.css').join('\n')}</style>\n</head>`)
  .replace('</body>', () => `<script type="module">${js[0]!.replace(/<\/script/g, '<\\/script')}</script>\n</body>`);
writeFileSync(dir + 'reaktor.html', html);
console.log(`${dir}reaktor.html, ${Math.round(html.length / 1024)} KB`);

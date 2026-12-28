import './trouble.css';
import { NAME } from '../data/name';
import { lang, t } from '../lang';
import { DEMO, DESKTOP, VERSION } from './edition';
import { $ } from './dom';
import { lockSave, safeGame, savedText, useSafe } from './storage';
import { wrapText } from '../core/save';

/** Fenster nach einem Fehler: verständliche Meldung, Neu laden, Bericht zum Kopieren. Es braucht weder Grafik noch Ton. */

/** So viele Bilder hintereinander dürfen scheitern, bevor das Spiel anhält. */
const FRAMES = 3;
/** Merkt über das Neuladen hinweg, dass das Spiel schon einmal angehalten hat. */
const AGAIN = 'reaktor-fehler';

/** Was der Bericht über das Spiel sagt. Bis es läuft, ist das nichts. */
let facts: () => string[] = () => [];
export const setFacts = (get: () => string[]): void => { facts = get; };
let shown = false;
export const inTrouble = (): boolean => shown;
/** Das Spiel läuft wieder. Ein späterer Fehler hat dann einen neuen Grund. */
export const calmDown = (): void => { try { sessionStorage.removeItem(AGAIN); } catch { /* egal */ } };

/** Nur Dateiname und Stelle. Ordner auf dem Rechner und Adressen haben im Bericht nichts verloren. */
export const clean = (s: string): string => s.replace(/(?:[a-z][a-z\d+.-]*:\/\/|[A-Z]:[\\/]|\/)[^\s()'"]*[\\/]([^\s()'"\\/]*)/gi, '$1').replace(/[?#][^\s:)]*/g, '');
/** Browser und System in groben Zügen, mehr hilft nicht weiter. */
export function browser(ua: string): string {
  const [, name = '?', v = ''] = /(Firefox|Edg|OPR|Electron|Chrome)\/(\d+)/.exec(ua.replace(/Chrome(?=.*(Edg|OPR|Electron)\/)/, '')) ?? /(Safari)\/(\d+)/.exec(ua) ?? [];
  return `${name} ${v}, ${/Windows|Android|iPhone|iPad|Mac OS|CrOS|Linux/.exec(ua)?.[0] ?? '?'}`;
}
const attempt = (get: () => string[]): string[] => { try { return get(); } catch { return []; } };
export function report(e: unknown): string {
  const x = e instanceof Error ? e : new Error(String(e));
  // Firefox nennt im stack die Meldung nicht, Chrome schon.
  const trace = (x.stack ?? '').replace(`${x.name}: ${x.message}`, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8);
  return [
    `${NAME} ${VERSION}${DEMO ? ' Demo' : ''}, ${DESKTOP ? 'PC' : 'Browser'}, ${lang}`,
    browser(navigator.userAgent), `${innerWidth} x ${innerHeight}, ${devicePixelRatio}`,
    ...attempt(facts), '', clean(`${x.name}: ${x.message}`).slice(0, 400), ...trace.map((l) => clean(l).slice(0, 200)),
  ].join('\n');
}

const say = (s: string): void => { $('troubleNote').textContent = s; };
function copy(text: string, done: string): void {
  const byHand = () => { const f = $<HTMLTextAreaElement>('troubleReport'); f.value = text; f.select(); say(t.copyByHand); };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => say(done), byHand); else byHand();
}
/** goOn = Weiterspielen ist möglich. Sonst wird nichts mehr gespeichert, der letzte gute Stand bleibt. */
export function trouble(e: unknown, how: 'start' | 'stop' | 'goOn'): void {
  console.error(e);
  if (shown && how === 'goOn') return;
  shown = true;
  const text = report(e);
  const go = how === 'goOn';
  if (!go) lockSave();
  $('troubleText').textContent = how === 'start' ? t.troubleStart : t.troubleSafe;
  $('troubleInfo').textContent = t.troubleInfo;
  $<HTMLTextAreaElement>('troubleReport').value = text;
  say('');
  // Hält es nach dem Neuladen wieder an, liegt es vielleicht am Spielstand. Erst dann ist die Sicherung eine Hilfe.
  let again = false;
  if (!go) try { again = !!sessionStorage.getItem(AGAIN); sessionStorage.setItem(AGAIN, '1'); } catch { /* dann eben ohne */ }
  const safe = again ? safeGame() : null;
  $('troubleSafe').hidden = !safe;
  if (safe) $('troubleSafe').textContent = t.useSafe(safe.run);
  $('troubleSafe').onclick = () => { useSafe(); location.reload(); };
  $('troubleReload').onclick = () => location.reload();
  $('troubleCopy').onclick = () => copy(text, t.reportCopied);
  $('troubleSave').hidden = !savedText();
  $('troubleSave').onclick = () => copy(wrapText(savedText()), t.copied);
  $('troubleOn').hidden = !go;
  $('troubleOn').onclick = () => { shown = false; $('trouble').classList.remove('on'); };
  $('troubleQuit').hidden = !DESKTOP;
  $('troubleQuit').onclick = () => DESKTOP?.quit();
  $('trouble').classList.add('on');
  $('troubleReload').focus();
}

/** Fängt Fehler außerhalb vom Bildtakt, zum Beispiel in einem Klick. Einmal melden reicht. */
export function watchErrors(): void {
  let told = false;
  addEventListener('error', (e) => {
    // Erweiterungen im Browser werfen auch Fehler, die gehen das Spiel nichts an. Geladene Dateien melden sich ohne error.
    if (told || !e.error || !String(e.filename).startsWith(location.href.replace(/[^/]*([?#].*)?$/, ''))) return;
    told = true;
    trouble(e.error, 'goOn');
  });
}

/** Ein Bild rechnen. Ein einzelner Fehler darf das Spiel nicht einfrieren, mehrere hintereinander halten es an. */
export function guard(run: () => void): () => void {
  let bad = 0;
  return () => {
    if (shown) return;
    try { run(); bad = 0; } catch (e) { if (++bad >= FRAMES) trouble(e, 'stop'); else console.error(e); }
  };
}

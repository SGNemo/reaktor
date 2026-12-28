import './credits.css';
import { MAKER, NAME } from '../data/name';
import { t } from '../lang';
import { $ } from './dom';
import { DESKTOP, VERSION } from './edition';

/** Mitwirkende, Version und Lizenzen. Geht vom Menü aus auf und wieder dorthin zurück. */
export function setUpCredits(): { open: () => void; close: () => void; isOpen: () => boolean } {
  const box = $('credits');
  const texts = $('licenses');
  const more = $('bLicenses');
  $('version').textContent = VERSION;
  $('creditsName').textContent = NAME;
  $('creditsVersion').textContent = t.version(VERSION);
  $('creditsMaker').textContent = MAKER;
  $('creditsTech').textContent = DESKTOP ? 'PixiJS, Electron' : 'PixiJS';
  const close = () => { box.classList.remove('on'); $('bCredits').focus(); };
  // Die Datei liegt neben dem Spiel (tools/licenses.ts). In der Fassung aus einer einzigen Datei gibt es sie nicht, dann geht der Knopf weg.
  more.onclick = () => {
    fetch('lizenzen.txt').then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then((s) => { texts.textContent = s; texts.hidden = false; more.hidden = true; texts.focus(); }, () => { more.hidden = true; });
  };
  $('creditsClose').onclick = close;
  box.onclick = (e) => { if (e.target === box) close(); };
  return {
    open: () => { texts.hidden = true; more.hidden = false; box.classList.add('on'); $('creditsClose').focus(); },
    close, isOpen: () => box.classList.contains('on'),
  };
}

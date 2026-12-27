import { NAME } from '../data/name';
import { lang, t } from '../lang';

/**
 * Schreibt die festen Texte aus index.html in der eingestellten Sprache: data-t = Inhalt, data-label = für Vorleser, data-tip = Hinweis.
 * Im HTML steht kein Text doppelt, die Schlüssel gehören zu t.page.
 */
export function dress(): void {
  document.documentElement.lang = lang;
  document.title = NAME;
  document.querySelector('meta[name=description]')?.setAttribute('content', t.page.description);
  const all = (name: string, put: (e: HTMLElement, text: string) => void) => {
    for (const e of document.querySelectorAll<HTMLElement>(`[data-${name}]`)) put(e, t.page[e.dataset[name] as keyof typeof t.page]);
  };
  all('t', (e, text) => { e.textContent = text; });
  all('label', (e, text) => e.setAttribute('aria-label', text));
  all('tip', (e, text) => { e.title = text; });
}

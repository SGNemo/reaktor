import './demoEnd.css';
import type { GameState } from '../core/game';
import { t } from '../lang';
import { el } from './dom';
import { DESKTOP } from './edition';
import * as sfx from './sfx';
import { fmt } from './ui';

/** Ende der Demo: Altstadt und Hafen leuchten. Hat dieselben Griffe wie das große Ende (ending.ts), das die Demo nicht enthält. */
export class DemoEnd {
  open = false;
  calm = false;
  private box = el('section');
  private go = el('button', 'go', t.page.playOn);
  private onClose = () => {};

  constructor() {
    this.box.id = 'demoEnd';
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-label', t.demo.end);
    document.body.append(this.box);
    this.go.onclick = () => this.close();
  }
  show(g: GameState, onClose: () => void): void {
    this.onClose = onClose;
    this.open = true;
    const facts = el('div');
    facts.id = 'demoEndFacts';
    facts.append(...([[fmt(g.run), t.factRuns], [fmt(g.total) + ' kW', t.factTotal], [fmt(g.best) + ' kW', t.factBest], [String(g.found.length), t.factCombos]] as const)
      .map(([n, name]) => { const d = el('div'); d.append(el('b', '', n), name); return d; }));
    const ends = el('div', 'ends');
    if (DESKTOP) { const quit = el('button', 'flat', t.page.quit); quit.onclick = () => DESKTOP!.quit(); ends.append(quit); }
    ends.append(this.go);
    const box = el('div', 'in');
    box.append(
      el('h2', '', t.demo.title), facts,
      el('p', '', t.demo.rest),
      el('p', '', t.demo.keep), ends,
    );
    this.box.replaceChildren(box);
    this.box.classList.add('on');
    this.go.focus({ preventScroll: true });
    sfx.sunrise();
  }
  close(): void {
    if (!this.open) return;
    this.open = false;
    this.box.classList.remove('on');
    this.onClose();
  }
  press(): void { this.close(); }
  layout(): void {}
  update(_dt: number): void {}
  draw(): void {}
}

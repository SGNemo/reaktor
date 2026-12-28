import { BRANCHES, KINDS, SKILLS, type SkillId } from '../content';
import { isNamed } from '../content/words';
import { fmt, sentence } from '../core/format';
import { canBuy, costOf, isOpen, isQuarterDone, level, maxLevel, type GameState } from '../core/game';
import { t } from '../lang';
import { $, el } from './dom';
import { changes, isGain } from './tree';

export interface ListActions {
  buy(id: SkillId): void;
  /** Zeigt den Skill im Baum. null = nicht mehr. keys = mit der Tastatur ausgewählt. */
  point(id: SkillId | null, keys?: boolean): void;
  icon(id: SkillId): HTMLImageElement;
}

/** So viele Skills, für die der Strom noch nicht reicht, stehen unten in der Liste. */
const SOON = 4;

/** Liste neben dem Baum: alles Kaufbare mit Preis und Wirkung, das Billigste zuerst. */
export class TreeList {
  private key = '';
  private box = $('treeList');
  /** Reihenfolge, solange die Maus über der Liste steht. So rutscht nach einem Kauf nichts Fremdes unter den Zeiger. */
  private held: { now: SkillId[]; soon: SkillId[] } | null = null;
  private last: { now: SkillId[]; soon: SkillId[] } = { now: [], soon: [] };
  private g?: GameState;

  constructor(private act: ListActions) {
    this.box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    this.box.addEventListener('pointerleave', (e) => {
      // Wird die Zeile unter der Maus neu gebaut, meldet der Browser das auch als Verlassen. Dann ist die Maus aber noch da.
      if (e.pointerType === 'mouse' && document.elementsFromPoint(e.clientX, e.clientY).includes(this.box)) return;
      act.point(null);
      if (!this.held) return;
      this.held = null;
      if (this.g) this.render(this.g, !this.box.hidden);
    });
  }
  render(g: GameState, open: boolean): void {
    if (this.g !== g) this.held = null;
    this.g = g;
    this.box.hidden = !open;
    if (!open) { this.key = ''; this.held = null; return; }
    const ids = Object.keys(SKILLS).filter((id) => isOpen(g, id)).sort((a, b) => costOf(g, a) - costOf(g, b));
    let now = ids.filter((id) => canBuy(g, id));
    let soon = ids.filter((id) => !canBuy(g, id)).slice(0, SOON);
    if (this.held) {
      const { held } = this;
      now = [...held.now, ...now.filter((id) => !held.now.includes(id) && !held.soon.includes(id))];
      soon = held.soon;
    }
    this.last = { now, soon };
    // Der Idle-Strom ruft jede Sekunde an. Nur bei echten Änderungen neu bauen, sonst gehen Klicks verloren.
    const key = JSON.stringify([now, soon, !!this.held, now.map((id) => canBuy(g, id)), g.own, g.plugged, g.mix, g.quarter]);
    if (key === this.key) return;
    this.key = key;
    const focus = document.activeElement?.id;
    const top = this.box.scrollTop;
    const was = new Map([...this.box.querySelectorAll<HTMLElement>('.offer')].map((b) => [b.id, b.offsetTop]));
    this.box.replaceChildren(
      el('h3', '', now.some((id) => canBuy(g, id)) ? t.listCan : soon.length ? t.listSave : t.listAll),
      ...(ids.length ? [] : [el('p', '', isQuarterDone(g, g.quarter) ? t.listMore : t.listShine)]), ...now.map((id) => this.row(g, id, canBuy(g, id))),
      ...(soon.length ? [el('h3', 'soon', t.listNext), ...soon.map((id) => this.row(g, id, canBuy(g, id)))] : []),
    );
    this.box.scrollTop = top;
    // Beim Kauf rutschen die Zeilen an ihren Platz, statt zu springen.
    if (was.size && !document.body.classList.contains('calm')) for (const b of this.box.querySelectorAll<HTMLElement>('.offer')) {
      const from = was.get(b.id);
      if (from === undefined) b.animate([{ opacity: 0 }, { opacity: 1 }], 220);
      else if (from !== b.offsetTop) b.animate([{ transform: `translateY(${from - b.offsetTop}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    if (focus?.startsWith('l-')) (document.getElementById(focus) ?? this.box.querySelector('button'))?.focus({ preventScroll: true });
  }
  private row(g: GameState, id: SkillId, can: boolean): HTMLButtonElement {
    const s = SKILLS[id]!;
    const full = level(g, id) >= maxLevel(id);
    const b = el('button', 'offer' + (can ? ' can' : ''));
    b.id = 'l-' + id;
    b.style.setProperty('--c', BRANCHES[s.branch].color);
    if (!can) b.setAttribute('aria-disabled', 'true');
    const name = el('b', '', s.name);
    const max = maxLevel(id);
    if (max > 1) name.append(el('small', '', `${level(g, id)}/${max}`));
    const [first] = full || s.unlocks || s.switch ? [] : changes(g, id).filter(([, now, then]) => now !== then);
    // Was danach gilt, ist grün, wie in der Karte.
    const what = el('span', '', first ? isGain(first[1], first[2]) ? '' : t.value(first[0], first[1] && `${first[1]} → `) : s.unlocks ? sentence(KINDS[s.unlocks].hint) : s.text ?? '');
    if (first) what.append(el('strong', '', first[2]), !isGain(first[1], first[2]) ? '' : t.gain('', first[0], isNamed(first[0])));
    b.append(this.act.icon(id), name, el('em', '', full ? t.bought : fmt(costOf(g, id))), what);
    if (full) b.classList.add('full');
    b.onclick = () => {
      if (full) return;
      // Nur unter der Maus stehen bleiben. Wer mit der Tastatur kauft, bekommt gleich die neue Reihenfolge.
      if (this.box.matches(':hover')) this.held ??= this.last;
      this.act.buy(id);
    };
    b.onpointerenter = () => this.act.point(id);
    b.onfocus = () => this.act.point(id, b.matches(':focus-visible'));
    b.onblur = () => this.act.point(null);
    return b;
  }
}

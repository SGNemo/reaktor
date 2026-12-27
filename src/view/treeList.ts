import { BRANCHES, KINDS, SKILLS, type SkillId } from '../content';
import { fmt, sentence } from '../core/format';
import { canBuy, costOf, isOpen, isQuarterDone, level, maxLevel, type GameState } from '../core/game';
import { $, el } from './dom';
import { changes } from './tree';

export interface ListActions {
  buy(id: SkillId): void;
  /** Zeigt den Skill im Baum. null = nicht mehr. */
  point(id: SkillId | null): void;
  icon(id: SkillId): HTMLImageElement;
}

/** So viele Skills, für die der Strom noch nicht reicht, stehen unten in der Liste. */
const SOON = 4;

/** Liste neben dem Baum: alles Kaufbare mit Preis und Wirkung, das Billigste zuerst. */
export class TreeList {
  private key = '';
  private box = $('treeList');

  constructor(private act: ListActions) {
    this.box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    this.box.addEventListener('pointerleave', () => act.point(null));
  }
  render(g: GameState, open: boolean): void {
    this.box.hidden = !open;
    if (!open) { this.key = ''; return; }
    const ids = Object.keys(SKILLS).filter((id) => isOpen(g, id)).sort((a, b) => costOf(g, a) - costOf(g, b));
    const now = ids.filter((id) => canBuy(g, id));
    const soon = ids.filter((id) => !canBuy(g, id)).slice(0, SOON);
    // Der Idle-Strom ruft jede Sekunde an. Nur bei echten Änderungen neu bauen, sonst gehen Klicks verloren.
    const key = JSON.stringify([now, soon, g.own, g.plugged, g.mix, g.quarter]);
    if (key === this.key) return;
    this.key = key;
    const focus = document.activeElement?.id;
    const top = this.box.scrollTop;
    this.box.replaceChildren(
      el('h3', '', now.length ? 'Das kannst du kaufen' : soon.length ? 'Weiter sparen' : 'Alles gekauft'),
      ...(ids.length ? [] : [el('p', '', isQuarterDone(g, g.quarter) ? 'Mehr gibt es hier gerade nicht.' : 'Jetzt nur noch leuchten: Jeder Run bringt das nächste Haus näher.')]), ...now.map((id) => this.row(g, id, true)),
      ...(soon.length ? [el('h3', 'soon', 'Als Nächstes'), ...soon.map((id) => this.row(g, id, false))] : []),
    );
    this.box.scrollTop = top;
    if (focus?.startsWith('l-')) (document.getElementById(focus) ?? this.box.querySelector('button'))?.focus({ preventScroll: true });
  }
  private row(g: GameState, id: SkillId, can: boolean): HTMLButtonElement {
    const s = SKILLS[id]!;
    const b = el('button', 'offer' + (can ? ' can' : ''));
    b.id = 'l-' + id;
    b.style.setProperty('--c', BRANCHES[s.branch].color);
    if (!can) b.setAttribute('aria-disabled', 'true');
    const name = el('b', '', s.name);
    const max = maxLevel(id);
    if (max > 1) name.append(el('small', '', `${level(g, id)}/${max}`));
    const [first] = s.unlocks || s.switch ? [] : changes(g, id).filter(([, now, then]) => now !== then);
    const what = el('span', '', first ? first[1] ? `${first[0]}: ${first[1]} → ${first[2]}` : `${first[2]} ${first[0]}` : s.unlocks ? sentence(KINDS[s.unlocks].hint) : s.text);
    b.append(this.act.icon(id), name, el('em', '', fmt(costOf(g, id))), what);
    b.onclick = () => this.act.buy(id);
    b.onpointerenter = b.onfocus = () => this.act.point(id);
    b.onblur = () => this.act.point(null);
    return b;
  }
}

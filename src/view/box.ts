import './box.css';
import { BRANCHES, KINDS, QUARTERS, SKILLS, type Kind, type SkillId } from '../content';
import { KIND_LOOKS } from '../content/looks';
import { activeKinds, favorite, level, stats, unlockedKinds, type GameState } from '../core/game';
import { num, t } from '../lang';
import { sentence } from '../core/format';
import { renderBook } from './book';
import { $, el } from './dom';
import { iconImg } from './tree';

export interface BoxActions {
  plug(id: SkillId): void;
  /** Nimmt eine Art in die Mischung oder raus. */
  kind(kind: Kind): void;
  auto(): void;
  icon(id: SkillId): HTMLImageElement;
}

type Tab = 'tree' | 'box' | 'book';
const TABS = [['tabTree', 'tree'], ['tabBox', 'box'], ['tabBook', 'book']] as const;

/** Der zweite Reiter: Schalter umstecken und Sonderarten mischen. Kennt keine Regeln, fragt nur core/game. */
export class BoxView {
  private tab: Tab = 'tree';
  private g?: GameState;
  private was: SkillId[] = [];
  private key = '';
  /** Wer beim letzten Zeichnen an war. Nur was sich ändert, klappt sichtbar um. */
  private lit = new Set<string>();
  /** Worüber die Maus zuletzt stand. Das Schild darunter erklärt es, auch nach dem Neuzeichnen. */
  private told: Record<string, string> = {};

  constructor(private act: BoxActions, private onTree: () => void) {
    $('tabTree').onclick = () => { this.show('tree'); this.onTree(); };
    $('tabBox').onclick = () => this.show('box');
    $('tabBook').onclick = () => this.show('book');
    $('tabs').addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const open = TABS.filter(([id]) => !$(id).hidden);
      const at = open.findIndex(([, t]) => t === this.tab) + (e.key === 'ArrowRight' ? 1 : -1);
      const next = $(open[(at + open.length) % open.length]![0]);
      next.click();
      next.focus();
    });
  }
  show(tab: Tab): void {
    this.tab = tab;
    if (tab === 'book' && this.g) renderBook(this.g);
    for (const [id, t] of TABS) {
      $(t).hidden = tab !== t;
      $(id).setAttribute('aria-selected', String(tab === t));
      $(id).tabIndex = tab === t ? 0 : -1;
    }
  }

  /** ready = Der Schaltkasten ist schon ein Thema, also der Hafen offen. */
  render(g: GameState, ready: boolean, midRun: boolean): void {
    // Das Merkheft gibt es ab der ersten Kombi, den Schaltkasten erst ab dem Hafen.
    this.g = g;
    $('bar').hidden = !ready && !g.found.length;
    $('tabBox').hidden = !ready;
    $('places').hidden = !ready;
    if (!ready && this.tab === 'box') this.show('tree');
    const st = stats(g);
    // Nur neu bauen, wenn sich etwas ändert. Der Idle-Strom ruft jede Sekunde an und würde sonst Klicks verschlucken.
    const key = JSON.stringify([ready, midRun, g.run, g.own, g.plugged, g.mix, g.quarter, st.slots, st.mix]);
    if (key === this.key) return;
    this.key = key;
    const mine = Object.keys(SKILLS).filter((id) => SKILLS[id]!.switch && level(g, id));
    const free = st.slots - g.plugged.length;
    const tab = $('tabBox');
    tab.replaceChildren(t.page.box, ...(mine.length > g.plugged.length && free > 0 ? [el('small', '', t.freePlace)] : []));

    // Was gerade den Fokus hat, behält ihn nach dem Neuzeichnen.
    const focus = document.activeElement?.id;
    const cols = el('div', 'cols');
    if (midRun) cols.append(el('p', 'note', t.midRun));
    cols.append(this.switches(g, mine, st.slots), this.mixture(g, st.mix));
    $('box').replaceChildren(cols);
    if (focus && $('box').contains($(focus))) $(focus).focus({ preventScroll: true });
    this.was = [...g.plugged];
    this.lit = new Set([...$('box').querySelectorAll('.pick.on')].map((b) => b.id));
  }

  private switches(g: GameState, mine: SkillId[], slots: number): HTMLElement {
    const part = el('div', 'case');
    const title = el('h3', '', t.switches);
    if (slots) title.append(el('small', '', t.pluggedIn(g.plugged.length, slots)));
    const info = el('p', 'plate', !slots ? t.switchFirst(SKILLS.kasten!.name)
      : !mine.length ? t.switchNone
        : t.switchInfo);
    part.append(title, info);
    if (slots) {
      const row = el('div', 'sockets');
      for (let i = 0; i < slots; i++) {
        const id = g.plugged[i];
        const s = el('button', 'socket' + (id ? ' on' : '') + (id && !this.was.includes(id) ? ' new' : ''));
        s.id = 'socket-' + i;
        s.disabled = !id;
        s.setAttribute('aria-label', id ? t.unplug(SKILLS[id]!.name) : t.empty);
        if (id) {
          s.style.setProperty('--c', BRANCHES[SKILLS[id]!.branch].color);
          s.append(this.act.icon(id));
          s.onclick = () => this.act.plug(id);
        }
        row.append(s);
      }
      title.append(row);
    }
    const list = el('div', 'picks rail');
    for (const id of mine) {
      const s = SKILLS[id]!;
      const on = g.plugged.includes(id);
      const b = this.pick('plug-' + id, this.act.icon(id), s.name, s.text ?? '', BRANCHES[s.branch].color, on, on ? t.on : t.off, info);
      b.disabled = !slots;
      b.onclick = () => this.act.plug(id);
      list.append(b);
    }
    if (mine.length) part.append(list);
    return part;
  }

  private mixture(g: GameState, places: number): HTMLElement {
    const part = el('div', 'case');
    const { home } = QUARTERS[g.quarter];
    const free = unlockedKinds(g);
    const active = activeKinds(g);
    const own = g.mix.some((k) => free.includes(k));
    const title = el('h3', '', t.mix);
    title.append(el('small', '', t.places(active.filter((k) => k !== home).length, places)));
    const auto = el('button', 'flat', t.auto);
    auto.id = 'mixAuto';
    auto.setAttribute('aria-pressed', String(!own));
    auto.onclick = () => this.act.auto();
    title.append(auto);
    const info = el('p', 'plate', own ? t.mixOwn : t.mixAuto);
    part.append(title, info);
    const list = el('div', 'picks kinds');
    const card = (k: Kind, on: boolean, state: string) => {
      const look = KIND_LOOKS[k];
      const b = this.pick('mix-' + k, iconImg('kind-' + k, look.rows, look.colors), KINDS[k].name, sentence(KINDS[k].hint), look.color, on, state, info);
      list.append(b);
      return b;
    };
    if (home) card(home, true, t.always).disabled = true;
    const { focus } = stats(g);
    const first = focus > 1 ? favorite(g) : undefined;
    const state = (k: Kind) => (k === first ? t.asOften(num(focus, 1)) : active.includes(k) ? t.inField : t.pause);
    for (const k of free) card(k, active.includes(k), state(k)).onclick = () => this.act.kind(k);
    part.append(list);
    return part;
  }

  /** Ein Schalter auf der Schiene oder ein Fach mit Teilchen. Was er macht, steht auf dem Schild darüber, sobald man ihn ansieht. */
  private pick(id: string, img: HTMLImageElement, name: string, text: string, color: string, on: boolean, state: string, info: HTMLElement): HTMLButtonElement {
    const b = el('button', 'pick' + (on ? ' on' : '') + (this.lit.size && this.lit.has(id) !== on ? ' flip' : ''));
    b.id = id;
    b.style.setProperty('--c', color);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', `${name}, ${state}. ${text}`);
    const tell = () => {
      this.told[id.split('-')[0]!] = id;
      info.style.setProperty('--c', color);
      info.replaceChildren(el('b', '', name), ` ${text}`);
    };
    b.onpointerenter = b.onfocus = tell;
    if (this.told[id.split('-')[0]!] === id) tell();
    // An und aus zeigt der Hebel. Als Wort steht nur da, was er nicht zeigt.
    const plain: readonly string[] = [t.on, t.off, t.inField, t.pause];
    b.append(el('i', 'lever'), img, el('b', '', name), ...(plain.includes(state) ? [] : [el('small', '', state)]));
    return b;
  }
}

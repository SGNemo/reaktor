import './tree.css';
import { BRANCHES, KINDS, QUARTER_IDS, QUARTERS, SKILLS, type BranchId, type QuarterId, type SkillId } from '../content';
import { LABELS, type Label } from '../content/labels';
import { KIND_LOOKS } from '../content/looks';
import { canBuy, cityProgress, costOf, idleRate, isOpen, isQuarterDone, isQuarterOpen, isReady, isVisible, level, maxLevel, quarterTotal, stats, type GameState, type Stats } from '../core/game';
import { fmt } from '../core/format';
import type { Stat } from '../data/balance';
import { $, el } from './dom';
import { ICONS, iconUrl } from './icons';
import { layoutTree } from './treeLayout';

export interface TreeInfo { title: string; sub: string; midRun: boolean }
export interface TreeActions {
  /** Kauft eine Stufe. false = ging nicht. */
  buy(id: SkillId): boolean;
  travel(id: QuarterId): void;
}

const LAYOUT = layoutTree(SKILLS, Object.keys(BRANCHES) as BranchId[], QUARTER_IDS);
const MIN = 0.16;
const MAX = 1.5;
/** Darunter sind Namen zu klein zum Lesen und werden ausgeblendet. */
const FAR = 0.52;
const SVG = 'http://www.w3.org/2000/svg';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Das Fenster mit dem Skilltree: ziehen, zoomen, zeigen, kaufen. Kennt keine Regeln, fragt nur core/game. */
export class TreeView {
  private g!: GameState;
  private nodes = new Map<SkillId, HTMLButtonElement>();
  private lines: { to: SkillId; from: SkillId | null; path: SVGPathElement }[] = [];
  private rings: { quarter: QuarterId; line: SVGEllipseElement; name: HTMLElement }[] = [];
  private cam = { x: 0, y: 0, k: 0.85 };
  private moved = false;
  private shown: SkillId | null = null;
  private tour = 0;
  private hold = 0;
  private glide = 0;
  private view = $('tree');
  private board = $('board');
  private card = $('card');

  constructor(private act: TreeActions) {
    this.build();
    this.controls();
  }

  // ---------- Aufbau ----------
  private build(): void {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    this.board.append(svg);
    for (const r of LAYOUT.rings) {
      const line = document.createElementNS(SVG, 'ellipse');
      line.setAttribute('rx', String(r.rx));
      line.setAttribute('ry', String(r.ry));
      svg.append(line);
      const name = el('div', 'ring');
      name.style.transform = `translate(-50%, -50%) translate(0px, ${-r.ry}px)`;
      this.board.append(name);
      this.rings.push({ quarter: r.quarter, line, name });
    }
    for (const e of LAYOUT.edges) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', e.d);
      svg.append(path);
      this.lines.push({ from: e.from, to: e.to, path });
    }
    const hub = el('div', 'hub');
    hub.append(iconImg('hub', ICONS.strom!, '#ffb255'));
    this.board.append(hub);
    for (const [id, s] of Object.entries(SKILLS)) {
      const at = LAYOUT.spots.get(id)!;
      const b = el('button', 'nd');
      b.id = 'n-' + id;
      b.dataset.id = id;
      b.style.left = at.x + 'px';
      b.style.top = at.y + 'px';
      b.style.setProperty('--c', BRANCHES[s.branch].color);
      const chip = el('span', 'chip');
      chip.append(this.icon(id));
      const pips = el('span', 'pips');
      if (maxLevel(id) > 1) for (let i = 0; i < maxLevel(id); i++) pips.append(el('i'));
      b.append(chip, pips, el('b', '', s.name), el('em'));
      this.board.append(b);
      this.nodes.set(id, b);
    }
  }
  icon(id: SkillId): HTMLImageElement {
    const s = SKILLS[id]!;
    if (s.unlocks) return iconImg('kind-' + s.unlocks, KIND_LOOKS[s.unlocks].rows, KIND_LOOKS[s.unlocks].colors);
    const key = s.icon && ICONS[s.icon] ? s.icon : s.branch;
    return iconImg(key + BRANCHES[s.branch].color, ICONS[key]!, BRANCHES[s.branch].color);
  }

  // ---------- Inhalt ----------
  /** Zeigt den Stand. hit = gerade gekauft. */
  render(g: GameState, info: TreeInfo, hit: SkillId | null = null): void {
    this.g = g;
    $('shopTitle').textContent = info.title;
    $('shopSub').textContent = info.sub;
    $('go').textContent = info.midRun ? 'Zurück' : 'Nächster Run';
    this.purse();
    let can = 0;
    for (const [id, b] of this.nodes) {
      const s = SKILLS[id]!;
      const lv = level(g, id);
      const max = maxLevel(id);
      const buyable = canBuy(g, id);
      const dark = !!s.quarter && !isQuarterOpen(g, s.quarter);
      if (buyable) can++;
      b.className = ['nd', s.unlocks && 'new', s.switch && 'switch', g.plugged.includes(id) && 'plugged', dark ? 'dark' : [
        lv >= max ? 'max' : buyable ? 'can' : isOpen(g, id) ? 'open' : 'lock', lv > 0 && 'own',
      ].filter(Boolean).join(' '), id === hit && 'hit'].filter(Boolean).join(' ');
      b.hidden = !isVisible(g, id);
      b.disabled = dark;
      if (buyable) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
      b.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('on', i < lv));
      const price = lv < max && isReady(g, id) ? fmt(costOf(g, id)) : '';
      b.querySelector('em')!.textContent = dark ? '' : price;
      b.setAttribute('aria-label', dark ? 'Noch verborgen' : `${s.name}, Stufe ${lv} von ${max}${price ? ', ' + price : ''}`);
    }
    for (const { from, to, path } of this.lines) {
      const s = SKILLS[to]!;
      path.style.display = isVisible(g, to) && (!from || isVisible(g, from)) ? '' : 'none';
      const dark = !!s.quarter && !isQuarterOpen(g, s.quarter);
      path.setAttribute('class', dark ? 'dark' : level(g, to) ? 'own' : isReady(g, to) ? 'on' : '');
      if (to === hit) { path.classList.add('hit'); }
    }
    let next = true;
    for (const { quarter, line, name } of this.rings) {
      const open = isQuarterOpen(g, quarter);
      line.setAttribute('class', open ? 'on' : '');
      const { name: title, after } = QUARTERS[quarter];
      // Der innerste Ring ist die Mitte selbst und braucht keinen Namen.
      name.textContent = !after ? '' : open ? title : next ? `${title} öffnet, wenn „${QUARTERS[after].name}“ ganz leuchtet` : '';
      name.classList.toggle('dark', !open);
      if (!open) next = false;
    }
    $('go').classList.toggle('call', !can);
    const find = $<HTMLButtonElement>('treeFind');
    find.textContent = can ? `${can} kaufbar` : 'nichts kaufbar';
    find.disabled = !can;
    this.places(info.midRun);
    if (this.shown) this.showCard(this.shown);
  }
  /** Nur die Kasse, für den laufenden Idle-Strom. */
  purse(): void {
    const rate = idleRate(this.g);
    $('purse').textContent = fmt(Math.floor(this.g.strom)) + ' kW';
    $('idle').textContent = rate ? `+${rate.toLocaleString('de-DE', { maximumFractionDigits: 1 })} kW pro Sekunde` : 'zum Ausgeben';
  }
  /** Wechsel zwischen den Vierteln. Erst da, wenn es etwas zu wechseln gibt. */
  private places(midRun: boolean): void {
    const { g } = this;
    const nav = $('places');
    const open = QUARTER_IDS.filter((id) => isQuarterOpen(g, id));
    nav.hidden = open.length < 2;
    nav.replaceChildren(...open.map((id) => {
      const { name, houses } = QUARTERS[id];
      const b = el('button', 'place' + (id === g.quarter ? ' here' : ''));
      const lit = Math.floor(cityProgress(quarterTotal(g, id), id) + 1e-6);
      b.id = 'q-' + id;
      b.append(el('b', '', name), el('span', '', isQuarterDone(g, id) ? 'leuchtet' : `${lit} von ${houses.length} Häusern`));
      b.setAttribute('aria-pressed', String(id === g.quarter));
      b.disabled = midRun && id !== g.quarter;
      b.title = b.disabled ? 'Wechseln geht nach dem Run.' : '';
      b.onclick = () => { if (id !== g.quarter) this.act.travel(id); };
      return b;
    }));
  }

  // ---------- Karte ----------
  private showCard(id: SkillId): void {
    const b = this.nodes.get(id)!;
    const { g, card } = this;
    if (b.hidden || b.disabled) return this.hideCard();
    this.shown = id;
    const s = SKILLS[id]!;
    const lv = level(g, id);
    const max = maxLevel(id);
    const rows = el('dl');
    for (const [name, now, then] of changes(g, id)) {
      const dd = el('dd');
      dd.append(el('span', '', now));
      if (then !== now) dd.append(el('i', '', '→'), el('strong', '', then));
      rows.append(el('dt', '', name), dd);
    }
    const cost = costOf(g, id);
    const foot = el('p', 'foot');
    if (lv >= max) foot.textContent = !s.switch ? 'Alles gekauft' : g.plugged.includes(id) ? 'Steckt im Schaltkasten' : 'Liegt im Schaltkasten, nicht eingesteckt';
    else if (!isReady(g, id)) foot.textContent = 'Braucht ' + missing(g, id);
    else if (g.strom >= cost) { foot.className = 'foot can'; foot.textContent = `${fmt(cost)} kW, klicken zum Kaufen`; }
    else foot.textContent = `${fmt(cost)} kW, es fehlen ${fmt(Math.ceil(cost - g.strom))}`;
    card.style.setProperty('--c', BRANCHES[s.branch].color);
    card.replaceChildren(
      el('h3', '', s.name), ...(max > 1 ? [el('small', '', `Stufe ${lv} von ${max}`)] : []),
      el('p', '', s.unlocks ? `${s.text} ${upper(KINDS[s.unlocks].hint)}.` : s.text), ...(rows.childElementCount ? [rows] : []), foot,
    );
    card.classList.add('on');
    this.placeCard();
  }
  private placeCard(): void {
    if (!this.shown) return;
    const { card, view } = this;
    const at = LAYOUT.spots.get(this.shown)!;
    const { x, y, k } = this.cam;
    const cx = view.clientWidth / 2 + (at.x - x) * k;
    const cy = view.clientHeight / 2 + (at.y - y) * k;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const side = Math.max(48, 62 * k);
    const right = cx + side + w < view.clientWidth - 8;
    const left = cx - side - w > 8;
    const px = right ? cx + side : left ? cx - side - w : clamp(cx - w / 2, 8, view.clientWidth - w - 8);
    // Passt die Karte weder rechts noch links, steht sie darunter oder darüber.
    const py = right || left ? cy - h * 0.35 : cy + 90 * k + h < view.clientHeight ? cy + 90 * k : cy - 40 * k - h;
    card.style.transform = `translate(${Math.round(px)}px, ${Math.round(clamp(py, 8, Math.max(8, view.clientHeight - h - 8)))}px)`;
  }
  hideCard(): void {
    this.shown = null;
    this.card.classList.remove('on');
  }

  // ---------- Kamera ----------
  private apply(): void {
    const { x, y, k } = this.cam;
    this.board.style.transform = `translate(${this.view.clientWidth / 2 - x * k}px, ${this.view.clientHeight / 2 - y * k}px) scale(${k})`;
    this.view.classList.toggle('far', k < FAR);
    this.placeCard();
  }
  private bound(): void {
    const open = this.reachOpen();
    this.cam.x = clamp(this.cam.x, -open.x, open.x);
    this.cam.y = clamp(this.cam.y, -open.y, open.y);
  }
  /** Größe des Baums bis einen Ring hinter dem letzten offenen. */
  private reachOpen(): { x: number; y: number } {
    const n = LAYOUT.rings.filter((r) => isQuarterOpen(this.g, r.quarter)).length;
    const r = LAYOUT.rings[Math.min(LAYOUT.rings.length, n + 1) - 1]!;
    return { x: r.outerX, y: r.outerY };
  }
  private zoom(factor: number, cx = this.view.clientWidth / 2, cy = this.view.clientHeight / 2): void {
    const { cam, view } = this;
    cancelAnimationFrame(this.glide);
    const k = clamp(cam.k * factor, MIN, MAX);
    const dx = cx - view.clientWidth / 2;
    const dy = cy - view.clientHeight / 2;
    cam.x += dx / cam.k - dx / k;
    cam.y += dy / cam.k - dy / k;
    cam.k = k;
    this.moved = true;
    this.bound();
    this.apply();
  }
  private flyTo(x: number, y: number, k: number, quick = false): void {
    cancelAnimationFrame(this.glide);
    const from = { ...this.cam };
    const t0 = performance.now();
    const time = quick || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260;
    const step = (t: number) => {
      const e = 1 - (1 - clamp((t - t0) / time, 0, 1)) ** 3;
      this.cam = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e, k: from.k + (k - from.k) * e };
      this.apply();
      if (e < 1) this.glide = requestAnimationFrame(step);
    };
    if (quick) step(t0 + time + 1); else this.glide = requestAnimationFrame(step);
  }
  /** Alles, was offen ist, auf einen Blick. */
  overview(quick = false): void {
    const open = [...LAYOUT.spots].filter(([id]) => !this.nodes.get(id)!.disabled && !this.nodes.get(id)!.hidden).map(([, at]) => at);
    const [x0, x1] = [Math.min(-60, ...open.map((p) => p.x)) - 90, Math.max(60, ...open.map((p) => p.x)) + 90];
    const [y0, y1] = [Math.min(-60, ...open.map((p) => p.y)) - 60, Math.max(60, ...open.map((p) => p.y)) + 85];
    const k = Math.min(this.view.clientWidth / (x1 - x0), this.view.clientHeight / (y1 - y0));
    this.flyTo((x0 + x1) / 2, (y0 + y1) / 2, clamp(k, MIN, 1.15), quick);
  }
  /** Beim Öffnen: Übersicht, solange man sie lesen kann. Sonst dort, wo man war, oder beim nächsten kaufbaren Skill. */
  opened(): void {
    this.hideCard();
    this.tour = 0;
    if (this.moved) this.apply();
    else this.overview(true);
    const ids = this.affordable();
    if (ids.length && (this.cam.k < FAR || !ids.some((id) => this.inView(id)))) this.focusOn(ids[0]!, true);
  }
  private inView(id: SkillId): boolean {
    const at = LAYOUT.spots.get(id)!;
    return Math.abs(at.x - this.cam.x) * this.cam.k < this.view.clientWidth / 2 - 50 && Math.abs(at.y - this.cam.y) * this.cam.k < this.view.clientHeight / 2 - 50;
  }
  private affordable(): SkillId[] {
    return Object.keys(SKILLS).filter((id) => canBuy(this.g, id)).sort((a, b) => costOf(this.g, a) - costOf(this.g, b));
  }
  private focusOn(id: SkillId, quick = false): void {
    const at = LAYOUT.spots.get(id)!;
    this.flyTo(at.x, at.y, Math.max(this.cam.k, 0.85), quick);
  }

  // ---------- Bedienung ----------
  private controls(): void {
    const { view, board } = this;
    const pointers = new Map<number, { x: number; y: number }>();
    let from: { x: number; y: number } | null = null;
    let dragging = false;
    let pinch = 0;
    const nodeOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLButtonElement>('.nd') : null);

    view.addEventListener('pointerdown', (e) => {
      if (e.button > 1 || (e.target instanceof Element && e.target.closest('#treeTools'))) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      from = { x: e.clientX, y: e.clientY };
      dragging = this.held = false;
      pinch = 0;
      const id = nodeOf(e.target)?.dataset.id;
      // Festhalten kauft weiter, Stufe für Stufe.
      if (id && e.pointerType === 'mouse' && e.button === 0) this.hold = window.setTimeout(() => this.keepBuying(id), 380);
    });
    view.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (!dragging && from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return;
      if (!dragging) { dragging = true; clearTimeout(this.hold); view.setPointerCapture(e.pointerId); view.classList.add('drag'); }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const box = view.getBoundingClientRect();
        if (pinch) this.zoom(d / pinch, (a.x + b.x) / 2 - box.left, (a.y + b.y) / 2 - box.top);
        pinch = d;
        return;
      }
      cancelAnimationFrame(this.glide);
      this.cam.x -= dx / this.cam.k;
      this.cam.y -= dy / this.cam.k;
      this.moved = true;
      this.bound();
      this.apply();
    });
    const end = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      clearTimeout(this.hold);
      view.classList.remove('drag');
      setTimeout(() => { dragging = false; });
    };
    view.addEventListener('pointerup', end);
    view.addEventListener('pointercancel', end);
    view.addEventListener('wheel', (e) => {
      e.preventDefault();
      const box = view.getBoundingClientRect();
      const lines = e.deltaMode === 1 ? 30 : 1;
      this.zoom(Math.exp(clamp(-e.deltaY * lines, -160, 160) * 0.0016), e.clientX - box.left, e.clientY - box.top);
    }, { passive: false });

    board.addEventListener('click', (e) => {
      const id = nodeOf(e.target)?.dataset.id;
      if (!id || dragging || this.held) { this.held = false; return; }
      // Finger: Erst antippen und lesen, dann kaufen. Aus der Ferne: erst heranfliegen.
      const finger = (e as PointerEvent).pointerType === 'touch' && this.shown !== id;
      if (this.cam.k < FAR) this.focusOn(id);
      this.showCard(id);
      if (!finger) this.act.buy(id);
    });
    board.addEventListener('pointerover', (e) => { const id = nodeOf(e.target)?.dataset.id; if (id && e.pointerType === 'mouse' && !dragging) this.showCard(id); });
    board.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && nodeOf(e.target) && !nodeOf(e.relatedTarget)) this.hideCard(); });
    board.addEventListener('focusin', (e) => {
      const id = nodeOf(e.target)?.dataset.id;
      if (!id || !(e.target as Element).matches(':focus-visible')) return;
      if (!this.inView(id)) this.focusOn(id);
      this.showCard(id);
    });
    // Der Browser soll beim Durchschalten mit Tab nicht selbst scrollen.
    view.addEventListener('scroll', () => { view.scrollLeft = view.scrollTop = 0; });

    $('treeIn').onclick = () => this.zoom(1.35);
    $('treeOut').onclick = () => this.zoom(1 / 1.35);
    $('treeAll').onclick = () => { this.moved = false; this.overview(); };
    $('treeFind').onclick = () => {
      const ids = this.affordable();
      if (!ids.length) return;
      const id = ids[this.tour++ % ids.length]!;
      this.moved = true;
      this.focusOn(id);
      this.showCard(id);
    };
    addEventListener('resize', () => { if (this.g && $('shop').classList.contains('on')) { if (this.moved) this.apply(); else this.overview(true); } });
  }
  private held = false;
  private keepBuying(id: SkillId): void {
    if (!this.act.buy(id)) return;
    this.held = true;
    this.hold = window.setTimeout(() => this.keepBuying(id), 130);
  }
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function iconImg(key: string, rows: readonly string[], colors: string | Record<string, string>): HTMLImageElement {
  const img = el('img');
  img.alt = '';
  img.draggable = false;
  img.src = iconUrl(key, rows, typeof colors === 'string' ? { '#': colors } : colors);
  return img;
}

/** Was sich mit der nächsten Stufe ändert: Name, jetzt, danach. Ist alles gekauft, nur der Stand. */
export function changes(g: GameState, id: SkillId): [string, string, string][] {
  const s = SKILLS[id]!;
  const lv = level(g, id);
  const top = lv >= maxLevel(id);
  const plugged = s.switch ? [...new Set([...g.plugged, id])] : g.plugged;
  const at = (n: number): Stats => stats({ ...g, plugged, own: { ...g.own, [id]: n } });
  const now = at(lv);
  const then = at(top ? lv : lv + 1);
  return [...new Set(Object.keys({ ...s.set, ...s.add, ...s.mul }) as Stat[])].flatMap((k) => {
    const label: Label | undefined = LABELS[k];
    return label ? [[label[0], label[1](now[k]), label[1](then[k])] as [string, string, string]] : [];
  });
}
/** Was für einen Skill noch fehlt, in Worten. */
export function missing(g: GameState, id: SkillId): string {
  const s = SKILLS[id]!;
  const name = ([n, lv]: [string, number]) => `„${SKILLS[n]!.name}“${maxLevel(n) > 1 ? ` Stufe ${lv}` : ''}`;
  const lack = ([n, lv]: [string, number]) => level(g, n) < lv;
  const any = Object.entries(s.needAny ?? {});
  return [
    ...Object.entries(s.need ?? {}).filter(lack).map(name),
    ...(any.length && any.every(lack) ? [any.map(name).join(' oder ')] : []),
  ].join(' und ');
}

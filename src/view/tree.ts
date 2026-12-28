import './tree.css';
import { percent } from '../content/format';
import { BRANCHES, KINDS, QUARTER_IDS, QUARTERS, SKILLS, type BranchId, type Kind, type QuarterId, type SkillId } from '../content';
import { LABELS, type Label } from '../content/labels';
import { KIND_LOOKS, QUARTER_LOOKS } from '../content/looks';
import { canBuy, cityProgress, costOf, idleRate, isOpen, isQuarterDone, isQuarterOpen, isReady, isVisible, level, maxLevel, nextGoal, quarterTotal, shownStats, type GameState, type Stats } from '../core/game';
import { fmt, sentence } from '../core/format';
import type { Stat } from '../data/balance';
import { num, t } from '../lang';
import { celebrate, flow, IMPACT, purse, slam, type Gain } from './buyFx';
import { $, el } from './dom';
import { boltUrl, ICONS, iconUrl } from './icons';
import { drawBoard } from './board';
import { PART_PAD, partSize, partUrl, type PartShape, type PartState } from './parts';
import { layoutTree } from './treeLayout';
import { TreeList } from './treeList';

export interface TreeInfo {
  title: string;
  sub: string;
  midRun: boolean;
  /** Dorthin führt der große Knopf, solange man noch nie dort war. */
  move?: QuarterId;
}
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
/** Welches Bauteil ein Skill ist: neue Art = Prozessor, Schalter = Schalter, einmal kaufen = Kleinteil, sonst das Bauteil des Astes. */
const shapeOf = (id: SkillId): PartShape => { const s = SKILLS[id]!; return s.unlocks ? 'chip' : s.switch ? 'switch' : maxLevel(id) === 1 ? 'mini' : s.branch; };
const SVG = 'http://www.w3.org/2000/svg';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Das Fenster mit dem Skilltree: ziehen, zoomen, zeigen, kaufen. Kennt keine Regeln, fragt nur core/game. */
export class TreeView {
  private g!: GameState;
  private nodes = new Map<SkillId, HTMLButtonElement>();
  private lines: { to: SkillId; from: SkillId | null; path: SVGGElement }[] = [];
  private rings: { quarter: QuarterId; name: HTMLElement }[] = [];
  private cam = { x: 0, y: 0, k: 0.85 };
  private moved = false;
  private shown: SkillId | null = null;
  private wantList: boolean | null = null;
  private list: TreeList;
  private pointed: SkillId | null = null;
  private pointT = 0;
  private hold = 0;
  private glide = 0;
  private view = $('tree');
  private board = $('board');
  private card = $('card');

  constructor(private act: TreeActions) {
    this.list = new TreeList({
      buy: (id) => { act.buy(id); },
      point: (id, keys) => this.point(id, keys),
      icon: (id) => this.icon(id),
    });
    this.build();
    this.controls();
  }

  // ---------- Aufbau ----------
  private build(): void {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    this.board.append(svg);
    for (const r of LAYOUT.rings) {
      const name = el('div', 'ring');
      name.style.transform = `translate(-50%, -50%) translate(0px, ${-r.ry}px)`;
      this.board.append(name);
      this.rings.push({ quarter: r.quarter, name });
    }
    for (const e of LAYOUT.edges) {
      // Eine Leiterbahn: breit und dunkel, darauf das Kupfer, darin der Strom.
      const path = document.createElementNS(SVG, 'g');
      for (let i = 0; i < 3; i++) {
        const p = document.createElementNS(SVG, 'path');
        p.setAttribute('d', e.d);
        path.append(p);
      }
      svg.append(path);
      this.lines.push({ from: e.from, to: e.to, path });
    }
    const hub = el('div', 'hub');
    hub.append(iconImg('hub', ICONS.strom!, '#fff1d6'));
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
      const { w, h } = partSize(shapeOf(id));
      b.style.setProperty('--h', h / 2 + 'px');
      chip.style.width = w + 'px';
      chip.style.height = h + 'px';
      const body = el('img', 'body');
      body.alt = '';
      body.draggable = false;
      body.style.inset = `-${PART_PAD}px`;
      chip.append(body, this.icon(id));
      const pips = el('span', 'pips');
      if (maxLevel(id) > 1) for (let i = 0; i < maxLevel(id); i++) pips.append(el('i'));
      b.append(chip, pips, el('b', '', s.name), el('em'));
      this.board.append(b);
      this.nodes.set(id, b);
    }
  }
  private groundKey = '';
  /** Die Platine darunter. Neu gemalt wird sie nur, wenn ein Viertel aufgeht. */
  private ground(): void {
    const { g } = this;
    const zones = QUARTER_IDS.map((quarter) => ({ quarter, open: isQuarterOpen(g, quarter) }));
    const key = JSON.stringify(zones);
    if (key === this.groundKey) return;
    this.groundKey = key;
    const { canvas, x, y, w, h } = drawBoard(LAYOUT, zones);
    canvas.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const old = this.board.querySelector('canvas');
    if (old) old.replaceWith(canvas); else this.board.prepend(canvas);
  }
  icon(id: SkillId): HTMLImageElement {
    const s = SKILLS[id]!;
    if (s.unlocks) return iconImg('kind-' + s.unlocks, KIND_LOOKS[s.unlocks].rows, KIND_LOOKS[s.unlocks].colors);
    // „Mehr Strom von einer Art“ (Kennung auf _w) zeigt die Art selbst, mit einem Blitz davor.
    const kind = (/^(\w+)_w$/.exec(id)?.[1] ?? '') as Kind;
    if (!s.icon && Object.hasOwn(KIND_LOOKS, kind)) {
      const img = iconImg('hub', ICONS.strom!, '#fff1d6');
      img.src = boltUrl(kind, KIND_LOOKS[kind].rows, KIND_LOOKS[kind].colors);
      return img;
    }
    const key = [s.icon, id].find((k) => k && ICONS[k]) ?? s.branch;
    return iconImg(key + BRANCHES[s.branch].color, ICONS[key]!, BRANCHES[s.branch].color);
  }

  // ---------- Inhalt ----------
  /** Zeigt den Stand. hit = gerade gekauft. */
  render(g: GameState, info: TreeInfo, hit: SkillId | null = null): void {
    this.g = g;
    const before = new Set(hit ? this.reach : []);
    this.reach = Object.keys(SKILLS).filter((id) => isOpen(g, id));
    const fresh = hit ? this.reach.filter((id) => !before.has(id) && !level(g, id)) : [];
    const earlier = hit ? { ...g, own: { ...g.own, [hit]: level(g, hit) - 1 } } : null;
    $('shopTitle').textContent = info.title;
    $('shopSub').textContent = info.sub;
    // Mitten im Run führt nur „Zurück“ weiter, da gibt es keinen nächsten Run.
    $('go').hidden = info.midRun;
    $('go').textContent = info.move ? t.onTo(QUARTERS[info.move].name) : t.page.nextRun;
    this.purse(earlier ? costOf(earlier, hit!) : 0);
    let can = 0;
    for (const [id, b] of this.nodes) {
      const s = SKILLS[id]!;
      const lv = level(g, id);
      const max = maxLevel(id);
      const buyable = canBuy(g, id);
      const dark = !!s.quarter && !isQuarterOpen(g, s.quarter);
      if (buyable) can++;
      b.className = ['nd', shapeOf(id), g.plugged.includes(id) && 'plugged', dark ? 'dark' : [
        lv >= max ? 'max' : buyable ? 'can' : isOpen(g, id) ? 'open' : 'lock', lv > 0 && 'own',
      ].filter(Boolean).join(' '), id === hit && 'hit', fresh.includes(id) && 'fresh', id === this.pointed && 'look'].filter(Boolean).join(' ');
      const state: PartState = dark ? 'none' : lv >= max ? 'full' : buyable ? 'can' : lv ? 'on' : isOpen(g, id) ? 'off' : 'none';
      const body = b.querySelector<HTMLImageElement>('.body')!;
      const url = partUrl(shapeOf(id), state, BRANCHES[s.branch].color, g.plugged.includes(id));
      if (body.src !== url) body.src = url;
      b.hidden = !isVisible(g, id);
      b.disabled = dark;
      if (buyable) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
      b.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('on', i < lv));
      const price = lv < max && isReady(g, id) ? fmt(costOf(g, id)) : '';
      b.querySelector('em')!.textContent = dark ? '' : price;
      b.setAttribute('aria-label', dark ? t.hidden : `${s.name}, ${t.level(lv, max)}${price ? ', ' + price : ''}`);
    }
    for (const { from, to, path } of this.lines) {
      const s = SKILLS[to]!;
      const dark = !!s.quarter && !isQuarterOpen(g, s.quarter);
      const source = from ? SKILLS[from]!.quarter : undefined;
      // Was in ein dunkles Viertel führt, kommt erst mit ihm. Sonst liefe eine tote Leitung quer durchs helle.
      const early = dark && (!source || isQuarterOpen(g, source));
      path.style.display = !early && isVisible(g, to) && (!from || isVisible(g, from)) ? '' : 'none';
      const far = from && LAYOUT.spots.get(to)!.ring - LAYOUT.spots.get(from)!.ring > 1 ? 'under ' : '';
      path.setAttribute('class', far + (dark ? 'dark' : level(g, to) ? 'own' : isReady(g, to) ? 'on' : ''));
    }
    let next = true;
    this.ground();
    for (const { quarter, name } of this.rings) {
      const open = isQuarterOpen(g, quarter);
      const { name: title, after } = QUARTERS[quarter];
      // Der innerste Ring ist die Mitte selbst und braucht keinen Namen.
      name.textContent = !after ? '' : open ? title : next ? t.opensWhen(title, !!QUARTERS[quarter].many, QUARTERS[after].name, !!QUARTERS[after].many) : '';
      name.classList.toggle('dark', !open);
      if (open) name.style.setProperty('--c', QUARTER_LOOKS[quarter].style.accent);
      if (!open) next = false;
    }
    $('go').classList.toggle('call', !can || !!info.move);
    const find = $<HTMLButtonElement>('treeFind');
    find.textContent = can ? t.buyable(can) : Object.keys(SKILLS).some((id) => isOpen(g, id)) ? t.noneBuyable : t.allBought;
    find.classList.toggle('none', !can);
    this.labelKey = '';
    this.labels();
    this.showList();
    this.places(info.midRun);
    if (this.shown) this.showCard(this.shown);
    if (earlier) this.bought(earlier, hit!, fresh);
  }
  /** Ein Kauf: Strom schießt ins Bauteil, es schlägt ein, und von dort läuft er weiter zu allem, was jetzt erreichbar ist. */
  private bought(earlier: GameState, id: SkillId, fresh: SkillId[]): void {
    const s = SKILLS[id]!;
    const { color } = BRANCHES[s.branch];
    const big = level(this.g, id) >= maxLevel(id) || !!s.unlocks || !!s.switch;
    const chip = this.nodes.get(id)!.querySelector<HTMLElement>('.chip')!;
    // Der Klang des großen Kaufs schlägt erst nach dem Anlauf ein, das Bild auch.
    const hit = big ? IMPACT : 0;
    if (big) this.wayTo(id).forEach(({ path }, i, all) => flow(path, color, (i / all.length) * hit, hit / all.length + 60));
    slam(this.board, chip, hit, big);
    for (const { from, to, path } of this.lines) if (from === id && (fresh.includes(to) || level(this.g, to))) flow(path, color, hit + 40, 340);
    if (!this.inView(id)) return;
    const at = LAYOUT.spots.get(id)!;
    const { x, y, k } = this.cam;
    const gain: Gain[] = changes(earlier, id).filter(([, now, then]) => now !== then).slice(0, 2).map(([name, now, then]) => ({ name, now, then }));
    const lines: Gain[] = s.unlocks ? [{ name: s.name, now: '', then: t.isNew(KINDS[s.unlocks].name) }] : s.switch ? [{ name: s.name, now: '', then: t.inBox }] : gain.length ? gain : [{ name: '', now: '', then: s.name }];
    const over = this.shown === id ? this.card : null;
    celebrate({ x: this.width / 2 + (at.x - x) * k, y: this.view.clientHeight / 2 + (at.y - y) * k, width: this.width, lines, color, big, hit, over });
  }
  /** Die Leiterbahnen vom Kraftwerk zu einem Skill, höchstens die letzten drei. */
  private wayTo(id: SkillId): { path: SVGGElement }[] {
    const way: { path: SVGGElement }[] = [];
    for (let at: SkillId | null = id; at && way.length < 3;) {
      const line = this.lines.find((q) => q.to === at && (!q.from || level(this.g, q.from) > 0));
      if (!line) break;
      way.unshift(line);
      at = line.from;
    }
    return way;
  }
  private reach: SkillId[] = [];
  /** Nur die Kasse, für den laufenden Idle-Strom. */
  purse(spent = 0): void {
    const rate = idleRate(this.g);
    purse(this.g.strom, spent);
    $('idle').textContent = rate ? t.perSecond(rate < 100 ? num(rate, 1) : fmt(rate)) : t.toSpend;
  }
  private placesKey = '';
  /** Wechsel zwischen den Vierteln. Erst da, wenn es etwas zu wechseln gibt. */
  private places(midRun: boolean): void {
    const { g } = this;
    const nav = $('places');
    const open = QUARTER_IDS.filter((id) => isQuarterOpen(g, id));
    const goal = nextGoal(g);
    // Nur bei Änderungen neu bauen, sonst gehen Klicks verloren, während Idle-Strom ankommt.
    const key = JSON.stringify([midRun, g.quarter, open.map((id) => Math.floor(cityProgress(quarterTotal(g, id), id) + 1e-6))]);
    if (key === this.placesKey) return;
    this.placesKey = key;
    nav.replaceChildren(...open.map((id) => {
      const { name, houses } = QUARTERS[id];
      const b = el('button', 'place' + (id === g.quarter ? ' here' : '') + (id === goal ? ' call' : ''));
      const lit = Math.floor(cityProgress(quarterTotal(g, id), id) + 1e-6);
      b.id = 'q-' + id;
      b.append(el('b', '', name), el('span', '', isQuarterDone(g, id) ? t.shine(!!QUARTERS[id].many) : id === goal ? t.goesOnHere : t.houses(lit, houses.length)));
      b.setAttribute('aria-pressed', String(id === g.quarter));
      b.disabled = midRun && id !== g.quarter;
      b.title = b.disabled ? t.noSwitch : QUARTERS[id].rule ?? '';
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
      if (now) dd.append(el('span', '', now));
      if (now && then !== now) dd.append(el('i', '', '→'));
      if (then !== now) dd.append(el('strong', '', then));
      rows.append(el('dt', '', name), dd);
    }
    const about = [s.text, s.unlocks && sentence(KINDS[s.unlocks].hint)].filter(Boolean).join(' ');
    const cost = costOf(g, id);
    const foot = el('p', 'foot');
    if (lv >= max) foot.textContent = !s.switch ? t.cardMax : g.plugged.includes(id) ? t.plugged : t.unplugged;
    else if (!isReady(g, id)) foot.textContent = t.needs(missing(g, id));
    else if (g.strom >= cost) { foot.className = 'foot can'; foot.textContent = t.clickBuy(fmt(cost)); }
    else foot.textContent = t.lacks(fmt(cost), fmt(Math.ceil(cost - g.strom)));
    card.style.setProperty('--c', BRANCHES[s.branch].color);
    card.replaceChildren(
      el('h3', '', s.name), ...(max > 1 ? [el('small', '', t.level(lv, max))] : s.switch ? [el('small', '', t.switchOnly)] : []),
      ...(about ? [el('p', '', about)] : []), ...(rows.childElementCount ? [rows] : []), foot,
    );
    card.classList.add('on');
    this.placeCard();
  }
  private placeCard(): void {
    if (!this.shown) return;
    const { card, view } = this;
    const at = LAYOUT.spots.get(this.shown)!;
    const { x, y, k } = this.cam;
    const cx = this.width / 2 + (at.x - x) * k;
    const cy = view.clientHeight / 2 + (at.y - y) * k;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const side = Math.max(48, 62 * k);
    const right = cx + side + w < this.width - 8;
    const left = cx - side - w > 8;
    const px = right ? cx + side : left ? cx - side - w : clamp(cx - w / 2, 8, this.width - w - 8);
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
    this.board.style.transform = `translate(${this.width / 2 - x * k}px, ${this.view.clientHeight / 2 - y * k}px) scale(${k})`;
    this.view.classList.toggle('far', k < FAR);
    // Aus der Ferne bleiben die Namen der Kaufbaren lesbar, egal wie klein der Baum ist.
    this.board.style.setProperty('--k', k.toFixed(3));
    this.labels();
    this.placeCard();
  }
  private mouse: { x: number; y: number } | null = null;
  private rest: { x: number; y: number } | null = null;
  private labelKey = '';
  /** Lägen zwei Schilder aus der Ferne übereinander, behält das billigere seins. Kein Schild verdeckt ein anderes Bauteil, das man kaufen kann. */
  private labels(): void {
    const { k } = this.cam;
    const ids = k < FAR ? this.affordable() : [];
    const key = k.toFixed(3) + ids.join();
    if (key === this.labelKey) return;
    this.labelKey = key;
    const kept: { x: number; y: number; w: number }[] = [];
    for (const b of this.nodes.values()) b.classList.remove('mute');
    const chips = ids.map((id) => ({ id, x: LAYOUT.spots.get(id)!.x * k, y: LAYOUT.spots.get(id)!.y * k }));
    for (const id of ids) {
      const { x, y } = LAYOUT.spots.get(id)!;
      const me = { x: x * k, y: y * k, w: SKILLS[id]!.name.length * 4.2 + 6 };
      const covers = chips.some((o) => o.id !== id && Math.abs(o.x - me.x) < me.w + 26 * k && o.y > me.y + 6 && o.y < me.y + 40 + 60 * k);
      if (covers || kept.some((o) => Math.abs(o.x - me.x) < o.w + me.w && Math.abs(o.y - me.y) < 34)) this.nodes.get(id)!.classList.add('mute');
      else kept.push(me);
    }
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
  private zoom(factor: number, cx = this.width / 2, cy = this.view.clientHeight / 2): void {
    const { cam, view } = this;
    cancelAnimationFrame(this.glide);
    const k = clamp(cam.k * factor, MIN, MAX);
    const dx = cx - this.width / 2;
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
  /** Markiert einen Skill aus der Liste. Nur wer mit der Tastatur blättert, wird auch hingefahren. Unter der Maus steht der Baum still. */
  private point(id: SkillId | null, keys = false): void {
    this.pointed = id;
    for (const [n, b] of this.nodes) b.classList.toggle('look', n === id);
    clearTimeout(this.pointT);
    if (id && keys && this.width > 0) this.pointT = window.setTimeout(() => {
      if (this.pointed !== id || this.inView(id)) return;
      const at = LAYOUT.spots.get(id)!;
      this.flyTo(at.x, at.y, this.cam.k);
    }, 250);
  }
  /** Breite neben der Liste. */
  private get width(): number { return this.view.clientWidth - (this.view.classList.contains('list') && this.view.clientWidth >= 900 ? 340 : 0); }
  /** Alles, was offen ist, auf einen Blick. */
  overview(quick = false): void {
    const open = [...LAYOUT.spots.keys()].filter((id) => !this.nodes.get(id)!.disabled && !this.nodes.get(id)!.hidden);
    this.frame(open, 1.15, quick, [{ x: 0, y: -LAYOUT.rings.filter((r) => isQuarterOpen(this.g, r.quarter)).at(-1)!.ry }, { x: -60, y: -60 }, { x: 60, y: 60 }]);
  }
  /** Fährt so nah heran, dass alle genannten Skills gerade noch ins Bild passen. */
  private frame(ids: SkillId[], max: number, quick: boolean, more: { x: number; y: number }[] = []): void {
    const ps = [...ids.map((id) => LAYOUT.spots.get(id)!), ...more];
    const xs = ps.map((p) => p.x);
    const ys = ps.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const high = this.view.clientHeight;
    const fit = (foot: number) => {
      const by = (side: number, top: number, bottom: number) => Math.min((this.width - side) / (x1 - x0), (high - foot - top - bottom) / (y1 - y0));
      const near = Math.min(this.width / (x1 - x0 + 180), (high - foot) / (y1 - y0 + 185));
      // Aus der Ferne sind die Schilder im Verhältnis größer als der Baum und brauchen festen Rand.
      const k = clamp(near < FAR ? by(150, 34, 62) : near, MIN, max);
      const down = near < FAR ? 14 / k : -8;
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + down + foot / 2 / k, k };
    };
    // Läge ein Skill unter den Knöpfen in der Ecke, bleibt unten ein Streifen frei.
    let to = fit(0);
    const tools = $('treeTools');
    if (ids.some((id) => {
      const at = LAYOUT.spots.get(id)!;
      return (at.x - to.x + 60) * to.k > this.width / 2 - tools.offsetWidth - 12 && (at.y - to.y + 75) * to.k > high / 2 - tools.offsetHeight - 12;
    })) to = fit(tools.offsetHeight + 18);
    this.flyTo(to.x, to.y, to.k, quick);
  }
  /** Beim Öffnen: Übersicht, solange man sie lesen kann. Sonst dort, wo man war, oder so, dass alles Kaufbare im Bild ist. */
  opened(): void {
    this.rest = this.mouse;
    this.hideCard();
    this.pointed = null;
    this.showList(true);
    if (this.moved) this.apply();
    else this.overview(true);
    const ids = this.affordable();
    if (ids.length && (this.cam.k < FAR || !ids.every((id) => this.inView(id)))) this.frame(ids, 1, true);
  }
  /**
   * Beim Öffnen des Baums geht die Liste von selbst auf, wenn es etwas auszuwählen gibt und Platz da ist. Danach gilt, was man eingestellt hat.
   * Solange der Baum offen ist, ändert ein Kauf daran nichts, sonst würde der Baum unter der Maus verrutschen.
   */
  private showList(fresh = false): void {
    const was = this.width;
    if (fresh || this.autoList === undefined) this.autoList = this.view.clientWidth >= 1000 && this.affordable().length >= 3;
    const open = this.wantList ?? this.autoList;
    this.list.render(this.g, open);
    this.view.classList.toggle('list', open);
    $('treeFind').setAttribute('aria-expanded', String(open));
    if (was === this.width) return;
    // Die Mitte wandert mit der Breite. Die Kamera gleicht es aus, damit jeder Skill bleibt, wo er ist.
    if (was > 0 && !fresh) this.cam.x += (this.width - was) / 2 / this.cam.k;
    this.apply();
  }
  private autoList?: boolean;
  private inView(id: SkillId): boolean {
    const at = LAYOUT.spots.get(id)!;
    return Math.abs(at.x - this.cam.x) * this.cam.k < this.width / 2 - 50 && Math.abs(at.y - this.cam.y) * this.cam.k < this.view.clientHeight / 2 - 50;
  }
  private affordable(): SkillId[] {
    return Object.keys(SKILLS).filter((id) => canBuy(this.g, id)).sort((a, b) => costOf(this.g, a) - costOf(this.g, b));
  }
  private focusOn(id: SkillId, quick = false): void {
    const at = LAYOUT.spots.get(id)!;
    this.flyTo(at.x, at.y, Math.max(this.cam.k, 0.85), quick);
  }

  /** Stelle im Baumfenster. u = wie stark die Oberfläche auf großen Monitoren vergrößert ist. */
  private at(e: { clientX: number; clientY: number }): { x: number; y: number; u: number } {
    const box = this.view.getBoundingClientRect();
    const u = box.width / this.view.offsetWidth || 1;
    return { x: (e.clientX - box.left) / u, y: (e.clientY - box.top) / u, u };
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
      if (e.button > 1 || (e.target instanceof Element && e.target.closest('#treeTools, #treeList'))) return;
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
      const { u } = this.at(e);
      const dx = (e.clientX - p.x) / u;
      const dy = (e.clientY - p.y) / u;
      if (!dragging && from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return;
      if (!dragging) { dragging = true; clearTimeout(this.hold); view.setPointerCapture(e.pointerId); view.classList.add('drag'); }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = this.at({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
        if (pinch) this.zoom(d / pinch, mid.x, mid.y);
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
      const { x, y } = this.at(e);
      const lines = e.deltaMode === 1 ? 30 : 1;
      this.zoom(Math.exp(clamp(-e.deltaY * lines, -160, 160) * 0.0016), x, y);
    }, { passive: false });

    board.addEventListener('click', (e) => {
      const id = nodeOf(e.target)?.dataset.id;
      if (!id || dragging || this.held) { this.held = false; return; }
      // Finger: Erst antippen und lesen, dann kaufen. 
      const finger = (e as PointerEvent).pointerType === 'touch' && this.shown !== id;
      this.showCard(id);
      if (!finger) this.act.buy(id);
    });
    // Geht der Baum unter einer ruhenden Maus auf, kommt die Karte erst mit der ersten Bewegung.
    addEventListener('pointermove', (e) => { this.mouse = { x: e.screenX, y: e.screenY }; }, { capture: true, passive: true });
    const still = (e: PointerEvent) => {
      if (this.rest?.x === e.screenX && this.rest.y === e.screenY) return true;
      this.rest = null;
      return false;
    };
    const look = (e: PointerEvent) => { const id = nodeOf(e.target)?.dataset.id; if (id && e.pointerType === 'mouse' && !dragging && !still(e)) this.showCard(id); };
    board.addEventListener('pointerover', look);
    board.addEventListener('pointermove', (e) => { if (this.rest) look(e); });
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
      this.wantList = !view.classList.contains('list');
      this.showList();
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

export function iconImg(key: string, rows: readonly string[], colors: string | Record<string, string>): HTMLImageElement {
  const img = el('img');
  img.alt = '';
  img.draggable = false;
  img.src = iconUrl(key, rows, typeof colors === 'string' ? { '#': colors } : colors);
  return img;
}

/** Ab dem Zehnfachen zählt nur noch der Zuwachs. */
const HUGE = 10;
/**
 * Was sich mit der nächsten Stufe ändert: Name, jetzt, danach. Ist alles gekauft, nur der Stand.
 * Werte, die ins Riesige wachsen, sagen als Prozentzahl nichts mehr. Dort steht statt jetzt und danach nur der Zuwachs, „jetzt“ bleibt leer.
 */
export function changes(g: GameState, id: SkillId): [string, string, string][] {
  const s = SKILLS[id]!;
  const lv = level(g, id);
  const top = lv >= maxLevel(id);
  const plugged = s.switch ? [...new Set([...g.plugged, id])] : g.plugged;
  const at = (n: number): Stats => shownStats({ ...g, plugged, own: { ...g.own, [id]: n } });
  const now = at(lv);
  const then = at(top ? lv : lv + 1);
  return [...new Set(Object.keys({ ...s.set, ...s.add, ...s.mul }) as Stat[])].flatMap((k) => {
    const label: Label | undefined = LABELS[k];
    if (label?.[1] === percent && now[k] >= HUGE) return then[k] === now[k] ? [] : [[label[0], '', (then[k] > now[k] ? '+' : '') + percent(then[k] / now[k] - 1)] as [string, string, string]];
    if (!label) return [];
    // Was es noch gar nicht gibt, zählt nicht „wie 0 Teilchen“, da steht nur das Danach.
    const none = label[1](now[k]) === t.particles('0', false) && then[k] !== now[k];
    return [[label[0], none ? '' : label[1](now[k]), label[1](then[k])] as [string, string, string]];
  });
}
/** Steht ohne „jetzt“ nur der Zuwachs da, und nicht ein erster Wert? */
export const isGain = (now: string, then: string): boolean => !now && then.includes('%');
/** Was für einen Skill noch fehlt, in Worten. */
export function missing(g: GameState, id: SkillId): string {
  const s = SKILLS[id]!;
  const name = ([n, lv]: [string, number]) => t.needLevel(SKILLS[n]!.name, lv, maxLevel(n) > 1);
  const lack = ([n, lv]: [string, number]) => level(g, n) < lv;
  const any = Object.entries(s.needAny ?? {});
  return [
    ...Object.entries(s.need ?? {}).filter(lack).map(name),
    ...(any.length && any.every(lack) ? [any.map(name).join(t.or)] : []),
  ].join(t.and);
}

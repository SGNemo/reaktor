import { BASE, RULES, type Stat } from '../data/balance';
import { COMBO_IDS, COMBOS, KINDS, QUARTER_IDS, QUARTERS, RULE_LIST, type ChainRule, type ComboId, type Kind, type Zone } from '../content';
import { sparkRadius, type Field, type Particle } from './field';
import type { Stats } from './game';
import type { Rng } from './rng';

export interface Combo { id: ComboId; x: number; y: number; /** Die beteiligten Teilchen. Fehlt bei Doppelkombis. */ group?: readonly Popped[];
  /** Eine bekannte Kombi, die nichts mehr trifft: Es gibt nur noch den Bonus. */ dry?: boolean;
  /** So viel weiter holt sie aus, weil in normaler Reichweite kaum etwas lag. */ reach?: number;
  /** Strom, den das Zünden selbst bringt. Nur zum Anzeigen. */ gain?: number }
/** Ein Finale, das in dieser Kette schon gelaufen ist, und so viele Teilchen hat es geholt. */
export interface Act { combo: Combo; hits: number }
/** Wer zündet: eine Teilchenart, der Funke, das Schwarze Loch oder etwas aus einem Viertel ('zone', 'beam', ...). */
export type Source = Kind | 'spark' | 'hole' | 'rocket' | (string & {});
export interface Blast { x: number; y: number; r: number; source: Source; /** Dieses Teilchen trifft sie nicht. */ skip?: number;
  /** Eine Fläche oder ein Gerät explodiert, weil dieses Teilchen es ausgelöst hat. So steht die Explosion am Bildschirm in der richtigen Welle. */
  via?: Popped;
  /** Strom, den sie nebenbei gebracht hat (bonus). Nur zum Anzeigen. */
  gain?: number }
/** Wer hat gezündet, und wo lag das Teilchen vorher? Nur zum Zeichnen der Leitungen. */
export interface Origin {
  x: number;
  y: number;
  source: Source;
  pulled: boolean;
  /** Von einem Geschoss getroffen, nicht von der Explosion. */
  shot?: boolean;
  /** Keine Leitung zeichnen, der Auftritt zeigt selbst, was trifft. */
  loose?: boolean;
  /** So weit ist die Fahrt dann schon, 0 bis 1. Danach richtet sich, wann der Treffer zu sehen ist. */
  share?: number;
  /** Feste Punkte, durch die die Leitung läuft, zum Beispiel am Gleis entlang. */
  way?: readonly Spot[];
}
export interface Spot { x: number; y: number }
/** Mitten in der Kette neu entstanden, from = da kam es her. */
export interface Spawn { p: Particle; from?: Spot }
/** Etwas, das eine Strecke entlangfährt oder fliegt und dabei alles trifft. */
export interface Beam {
  /** Genau der Ort des geplatzten Auslösers oder der Kombi. */
  from: Spot;
  /** Die Strecke, mit beliebig vielen Knicken. */
  path: readonly Spot[];
  /** Halbe Breite. */
  width: number;
  source: Source;
  /** Feldeinheiten pro Sekunde. */
  speed: number;
  /** Sekunden bis zur Abfahrt. */
  wait?: number;
  /** Ohne Leitung. */
  loose?: boolean;
}
export interface Popped { p: Particle; x: number; y: number; homeX: number; homeY: number; from: Origin; order: number; strom: number; gold: boolean; /** So weit reicht seine Explosion wirklich. */ reach: number; /** Nur ein Stockwerk ist geplatzt, der Rest steht noch. */ stays?: boolean;
  /** Kombi, die es direkt oder über andere Teilchen gezündet hat. null = normale Kette. */ act: Combo | null }

/** Meldungen an Grafik und Ton. Sie dürfen am Ergebnis nichts ändern. */
export interface ChainListener {
  blast?(b: Blast): void;
  /** Getroffen: Der Strom läuft los und kommt nach time Sekunden an, dann platzt das Teilchen. */
  hit?(p: Particle, from: Origin, time: number): void;
  pop?(p: Popped): void;
  shard?(from: { x: number; y: number }, to: Particle, wait: number, time: number, rocket: boolean): void;
  pull?(p: Particle, to: { x: number; y: number }, time: number, hole: boolean): void;
  arm?(c: Combo): void;
  finale?(c: Combo): void;
  /** Ein neues Teilchen liegt jetzt im Feld. */
  spawn?(s: Spawn): void;
  jackpot?(strom: number, at: Popped): void;
  clear?(): void;
  /** Ein Verstärker hat gezündet: Ab jetzt zählt alles mult-mal so viel. */
  amplify?(mult: number, at: Popped | null): void;
  /** Meldung aus einem Viertel, zum Beispiel 'zone' beim Hafenbecken. Was drinsteht, wissen nur Inhalt und Auftritt. */
  special?(name: string, data: unknown): void;
  /** Der Zustand einer Fläche oder eines Teilchens hat sich geändert, zum Beispiel Druck oder Stockwerke. */
  state?(of: 'zone' | 'particle', id: number, data: Record<string, number>): void;
}

export interface ChainOptions {
  field: Field;
  stats: Stats;
  /** Entdeckte Kombis. */
  known: readonly ComboId[];
  x: number;
  y: number;
  /** Fehlt der Zufall, ist es die Vorschau: kein Glück, unbekannte Kombis werden nur gemeldet. */
  rng?: Rng;
  listener?: ChainListener;
}

/** Name des Wertes mit dem Zuschlag je Art, falls es ihn gibt. */
const VALUE = Object.fromEntries(Object.keys(KINDS).map((k) => [k, `value_${k}` in BASE ? `value_${k}` : undefined])) as Record<Kind, Stat | undefined>;
type Event = { t: number; run: () => void; stage: Chain['stage'] };
type Near = { q: Particle; d: number };

/**
 * Die eine Kettenreaktion für Spiel, Vorschau und Bot. Reihenfolge:
 * 1. normale Kette samt Feldregel und bekannten Kombis, 2. unbekannte Kombis, 3. was mit Zufall Teilchen zündet oder nachlegt.
 * Eine bekannte Kombi zündet, sobald ihr die Kette die Ziele wegnimmt, sonst wenn die Kette ausgeht. So trifft sie noch etwas.
 * Dadurch ist die Vorschau (1) ein Anfangsstück der echten Kette und nie zu hoch.
 *
 * Inhalte (src/content) benutzen: hit, explode, shoot, beam, pull, nearest, alive, at, amplify, bonus, spawn, luck, memo, say, st, zones, t.
 */
export class Chain {
  private base: Stats;
  t = 0;
  length = 0;
  popped: Popped[] = [];
  /** Kombis dieser Kette in der Reihenfolge, in der sie zustande kamen. */
  fired: ComboId[] = [];
  /** Alle Meldungen dieser Kette. Die Vorschau zeichnet daraus, was sie andeuten darf. */
  said: { name: string; data: unknown }[] = [];
  /** Teilchen, die diese Kette neu ins Feld gelegt hat. */
  spawned: Spawn[] = [];
  hasUnknown = false;
  cleared = false;
  done = false;
  /** Faktor durch Verstärker in dieser Kette. */
  mult = 1;
  private raw = 0;
  private extra = 0;
  private lucky = 0;
  /** So oft gab es Gold. */
  golds = 0;
  jackpots = 0;
  /** Gerade eben gab es Gold. */
  private hot = false;
  private events: Event[] = [];
  private waiting: (Combo & { most?: number })[] = [];
  /** Zu welcher Kombi gehört, was gerade läuft? direct = sie selbst, nicht ein Teilchen, das sie gezündet hat. */
  stage: { combo: Combo | null; direct: boolean; st?: Stats; reach?: number } = { combo: null, direct: true };
  private seen = -Infinity;
  private last: ((rng: Rng) => void)[] = [];
  private origins = new Map<number, Origin>();
  private used = new Set<string>();
  private notes = new Map<string, unknown>();
  private now: Popped | null = null;
  private calm = false;
  /** Finale, die gelaufen sind. In der Vorschau sind das nur bekannte Kombis. */
  readonly ran: Combo[] = [];
  private rules: readonly ChainRule[];

  constructor(private o: ChainOptions) {
    this.base = o.stats;
    const r = sparkRadius(o.field, this.st);
    this.explode(0, { x: o.x, y: o.y, r, source: 'spark' });
    const own = QUARTERS[o.field.quarter].field;
    this.rules = own ? [own, ...RULE_LIST] : RULE_LIST;
    this.at(0, () => { for (const rule of this.rules) rule.onSpark?.(this, { x: o.x, y: o.y, r }); });
  }

  /** Werte dieser Kette. Solange eine Kombi weiter ausholt, sieht sie ihre eigenen größeren. */
  get st(): Stats { return (this.stage.direct && this.stage.st) || this.base; }
  /** Garantierter Strom, ohne Glück. */
  get sure(): number { return this.raw + this.extra; }
  /** Alles zusammen. */
  get strom(): number { return this.sure + this.lucky; }
  /** Größe des Feldes. */
  get size(): { w: number; h: number } { return this.o.field; }
  get zones(): readonly Zone[] { return this.o.field.zones; }
  get width(): number { return this.o.field.w; }

  /** Rechnet alles aus, was bis zum Zeitpunkt now passiert. */
  advance(now = Infinity): this {
    while (!this.done) {
      while (this.events.length && this.events[0]!.t <= now) {
        const e = this.events.shift()!;
        this.t = e.t;
        this.stage = e.stage;
        e.run();
        this.hurry();
      }
      this.stage = { combo: null, direct: true };
      if (this.events.length) break;
      if (!this.calm) {
        this.calm = true;
        for (const r of this.rules) r.onCalm?.(this);
        if (this.events.length) continue;
      }
      // Feld leer: sofort buchen. Was danach noch nachgelegt wird, nimmt den Bonus nicht wieder weg.
      if (this.o.field.ps.every((p) => !p.alive)) {
        this.cleared = true;
        this.extra = Math.max(this.extra, Math.round(this.raw * this.st.clearBonus));
      }
      if (this.waiting.length) {
        // Bekannte zuerst, und davon die, die am meisten trifft.
        const ready = this.ready();
        // Vor den unbekannten: Bis hierher läuft jede Kette genau wie in der Vorschau, was danach kommt, ist nur ein Plus.
        if (!ready.length && this.ending()) continue;
        const c = ready.sort((a, b) => b.hits - a.hits)[0] ?? { c: this.waiting[0]!, hits: 1 };
        if (!c.hits) c.c.dry = true;
        this.waiting.splice(this.waiting.indexOf(c.c), 1);
        this.at(this.t + (c.hits ? RULES.comboDelay : 0), () => this.finale(c.c));
        continue;
      }
      if (this.ending()) continue;
      const { rng } = this.o;
      if (rng && this.last.length) {
        const run = this.last.shift()!;
        this.at(this.t + RULES.comboDelay, () => run(rng));
        continue;
      }
      this.done = true;
      if (this.golds >= this.st.jackpotAt) this.jackpot();
      if (this.cleared) this.o.listener?.clear?.();
    }
    return this;
  }

  /** Fragt die Regeln, ob sie zum Schluss noch etwas zünden. */
  private ending(): boolean {
    for (const r of this.rules) r.onEnd?.(this);
    return this.events.length > 0;
  }
  /** Der eine Jackpot im Run: Er kommt am Ende der Kette, damit die ganze Kette zählt, und erst ab dem ausgelosten Funken. */
  private jackpot(): void {
    const { field } = this.o;
    if (field.won || field.turn < (field.lucky ?? 0)) return;
    field.won = 'neu';
    this.jackpots = 1;
    const extra = Math.round(this.raw * this.st.jackpotShare);
    this.lucky += extra;
    this.o.listener?.jackpot?.(extra, this.popped[this.popped.length - 1]!);
  }

  // ---------- Bausteine, auch für Inhalte ----------
  /** Markiert ein Teilchen als getroffen und lässt es zum Zeitpunkt t platzen. */
  hit(p: Particle, t: number, from: Origin, to?: { x: number; y: number }): void {
    p.due = true;
    this.origins.set(p.id, from);
    this.o.listener?.hit?.(p, from, t - this.t);
    this.at(t, () => this.arrive(p, to));
  }
  explode(t: number, b: Blast): void {
    this.at(t, () => {
      this.o.listener?.blast?.(b);
      for (const p of this.o.field.ps) {
        if (!p.alive || p.due || p.id === b.skip) continue;
        const far = b.r + KINDS[p.kind].r * RULES.hitShare;
        // Die Wurzel nur für Treffer: Hier kommt jedes Teilchen bei jeder Explosion vorbei.
        if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 > far * far) continue;
        this.hit(p, t + RULES.popDelay + Math.hypot(p.x - b.x, p.y - b.y) / RULES.waveSpeed, { x: b.x, y: b.y, source: b.source, pulled: false });
      }
    });
  }
  /**
   * Trifft die n nächsten Teilchen, die weiter weg sind als min. Reicht das nicht, die n nächsten überhaupt.
   * Mit pierce fliegt jedes Geschoss so weit durch sein Ziel hindurch und trifft auch, was dahinter liegt. Weiter weg als max wird nichts anvisiert.
   */
  shoot(from: { x: number; y: number }, n: number, min: number, rocket: boolean, pierce = 0, max = Infinity): void {
    const far = this.nearest(from.x, from.y, n, min, max);
    const targets = far.length >= n ? far : this.nearest(from.x, from.y, n, -1, max);
    targets.forEach(({ q, d }, i) => {
      const wait = rocket ? i * 0.07 : 0;
      const time = (rocket ? 0.32 : 0.14) + d / 950;
      this.o.listener?.shard?.({ x: from.x, y: from.y }, q, wait, time, rocket);
      this.hit(q, this.t + wait + time, { x: from.x, y: from.y, source: rocket ? 'rocket' : 's', pulled: false, shot: true });
    });
    if (pierce) for (const { q, d } of targets) {
      const start = { x: from.x, y: from.y };
      const k = (d + pierce) / Math.max(1, d);
      const path = [start, { x: from.x + (q.x - from.x) * k, y: from.y + (q.y - from.y) * k }];
      this.beam({ from: start, path, width: RULES.pierceWidth, source: 's', speed: 950, wait: 0.14 });
      this.say('schuss', { from: start, path });
    }
  }
  /** Trifft alles auf einer Strecke, eins nach dem anderen. Gibt die Zahl der Treffer zurück. */
  beam({ from, path, width, source, speed, wait = 0, loose }: Beam): number {
    const total = path.reduce((sum, b, i) => (i ? sum + Math.hypot(b.x - path[i - 1]!.x, b.y - path[i - 1]!.y) : 0), 0);
    let run = 0;
    let count = 0;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1]!, path[i]!];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (!len) continue;
      const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
      const met = this.alive().flatMap((q) => {
        const d = (q.x - a.x) * ux + (q.y - a.y) * uy;
        const off = Math.abs((q.x - a.x) * uy - (q.y - a.y) * ux);
        return d >= 0 && d <= len && off <= width + KINDS[q.kind].r * RULES.hitShare ? [{ q, d }] : [];
      }).sort((p, q) => p.d - q.d);
      for (const { q, d } of met) {
        const way = [...path.slice(0, i), { x: a.x + ux * d, y: a.y + uy * d }];
        this.hit(q, this.t + wait + (run + d) / speed, { x: from.x, y: from.y, source, pulled: false, way, share: (run + d) / total, ...(loose ? { loose } : {}) });
      }
      count += met.length;
      run += len;
    }
    return count;
  }
  /** Zieht die n nächsten Teilchen im Umkreis heran und zündet sie dort. */
  pull(c: { x: number; y: number }, radius: number, n: number, source: Source, first?: (p: Particle) => boolean): void {
    // Was first nennt, kommt zuerst dran, auch wenn anderes näher liegt.
    const wanted = first ? this.nearest(c.x, c.y, n, -1, radius, first) : [];
    [...wanted, ...this.nearest(c.x, c.y, n - wanted.length, -1, radius, first && ((p) => !first(p)))].forEach(({ q }, i) => {
      const a = Math.atan2(q.y - c.y, q.x - c.x);
      const to = { x: c.x + Math.cos(a) * 26, y: c.y + Math.sin(a) * 26 };
      const time = 0.38 + i * 0.05;
      this.o.listener?.pull?.(q, to, time, source === 'hole');
      this.hit(q, this.t + time, { x: c.x, y: c.y, source, pulled: true }, to);
    });
  }
  /** Teilchen, die noch liegen und nicht schon getroffen sind. */
  alive(): Particle[] { return this.o.field.ps.filter((q) => q.alive && !q.due); }
  /** Die n nächsten davon mit min < Abstand <= max, von nah nach fern. */
  nearest(x: number, y: number, n: number, min = -1, max = Infinity, ok?: (p: Particle) => boolean): Near[] {
    const out: Near[] = [];
    if (n < 1) return out;
    for (const q of this.o.field.ps) {
      if (!q.alive || q.due) continue;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d <= min || d > max || (out.length >= n && d >= out[out.length - 1]!.d) || (ok && !ok(q))) continue;
      let i = out.length;
      while (i > 0 && out[i - 1]!.d > d) i--;
      out.splice(i, 0, { q, d });
      if (out.length > n) out.pop();
    }
    return out;
  }
  /** Ab jetzt bringt alles in dieser Kette factor-mal so viel. */
  amplify(factor: number): void {
    this.mult *= factor;
    this.o.listener?.amplify?.(this.mult, this.now);
  }
  /** Sicherer Strom obendrauf. Zählt in die Vorschau, darf also nicht vom Zufall abhängen. */
  bonus(strom: number): void { this.raw += Math.max(0, Math.round(strom)); }
  /**
   * Legt mitten in der Kette ein normales Teilchen an einen berechneten Platz. Immer normale, damit jede Kette endet.
   * from = genau der Ort des Auslösers (Teilchen oder Kombi), von dort fliegt es am Bildschirm heraus. Ohne from fällt es an seinen Platz.
   */
  spawn(x: number, y: number, from?: Spot): Particle {
    const f = this.o.field;
    const p: Particle = { id: f.nextId++, kind: 'n', x: Math.min(f.w, Math.max(0, x)), y: Math.min(f.h, Math.max(0, y)), alive: true, due: false };
    f.ps.push(p);
    const born: Spawn = { p, ...(from ? { from: { x: from.x, y: from.y } } : {}) };
    this.spawned.push(born);
    this.o.listener?.spawn?.(born);
    return p;
  }
  /** Alles mit Zufall, das Teilchen zündet oder nachlegt, kommt ganz zum Schluss. Die Vorschau lässt es weg. */
  luck(run: (rng: Rng) => void): void { this.last.push(run); }
  /** Merkzettel eines Inhalts für genau diese Kette. */
  memo<T>(key: string, init: () => T): T {
    if (!this.notes.has(key)) this.notes.set(key, init());
    return this.notes.get(key) as T;
  }
  say(name: string, data: unknown): void { this.said.push({ name, data }); this.o.listener?.special?.(name, data); }
  /** Meldet geänderten Zustand (data), damit ihn der Bildschirm im richtigen Moment zeigt. */
  show(of: 'zone' | 'particle', it: { id: number; data?: Record<string, number> }): void { this.o.listener?.state?.(of, it.id, { ...it.data }); }
  /** Läuft zum Zeitpunkt t. */
  at(t: number, run: () => void): void {
    let i = this.events.length;
    while (i > 0 && this.events[i - 1]!.t > t) i--;
    this.events.splice(i, 0, { t, run, stage: this.stage });
  }

  /** Finale, die in dieser Kette schon gelaufen sind, der Reihe nach. Ruft ein Finale das ab, steht es selbst als letztes dabei. */
  /** So viele Kombis sind in dieser Kette schon gelaufen. */
  get finales(): number { return this.ran.length; }
  get acts(): Act[] { return this.ran.map((combo) => ({ combo, hits: this.popped.filter((q) => q.act === combo).length })); }
  /**
   * Ein gelaufenes Finale kommt noch einmal, ohne neuen Bonus. power 1 = so stark wie sonst: Es wirkt auf Radien und
   * auf die Werte, die die Kombi unter grows nennt. Nie eine Zugabe wiederholen, sonst endet die Kette nicht.
   */
  encore(combo: Combo, power = 1): void {
    this.say('encore', { combo, power });
    const { grows = [], finale } = COMBOS[combo.id];
    const st = { ...this.st };
    // Holt die Zugabe selbst weiter aus, gilt das auch für das, was sie wiederholt.
    for (const k of COMBOS[combo.id].reach ?? []) st[k] *= this.stage.reach ?? 1;
    for (const k of grows) st[k] = Math.max(1, Math.round(st[k] * power));
    const chain = this;
    finale(new Proxy<Chain>(this, {
      get(_, key) {
        if (key === 'st') return st;
        if (key === 'explode') return (t: number, b: Blast) => chain.explode(t, { ...b, r: b.r * power });
        const v = Reflect.get(chain, key, chain) as unknown;
        return typeof v === 'function' ? v.bind(chain) : v;
      },
    }), combo);
  }

  // ---------- Ablauf ----------
  private arrive(p: Particle, to?: { x: number; y: number }): void {
    const what = KINDS[p.kind].onHit?.(this, p) ?? 'pop';
    if (what === 'absorb') {
      p.due = false;
      this.say('absorb', p);
      return;
    }
    this.pop(p, what === 'stay', to);
  }
  private pop(p: Particle, stays: boolean, to?: { x: number; y: number }): void {
    this.stage = { combo: this.stage.combo, direct: false };
    const kind = KINDS[p.kind];
    const homeX = p.x;
    const homeY = p.y;
    // Was stehen bleibt, lässt sich nicht wegziehen.
    if (to && !stays) ({ x: p.x, y: p.y } = to);
    if (stays) p.due = false;
    else p.alive = false;
    this.length++;
    let worth = (kind.value + (VALUE[p.kind] ? this.st[VALUE[p.kind]!] : 0)) * this.length * this.st.volt * this.mult;
    for (const r of this.rules) if (r.worth) worth *= r.worth(this, p, this.origins.get(p.id)!);
    const base = Math.max(1, Math.round(worth));
    this.raw += base;
    const gold = !!this.o.rng && this.o.rng() < this.st.gold * (this.hot ? this.st.goldRush : 1);
    this.hot = gold;
    if (gold) {
      this.golds++;
      this.lucky += Math.round(base * this.st.goldExtra);
    }
    let reach = kind.blast * this.st.blast * (kind.blastStat ? this.st[kind.blastStat] : 1);
    for (const r of this.rules) if (r.reach) reach *= r.reach(this, p);
    const me: Popped = {
      p, x: p.x, y: p.y, homeX, homeY, from: this.origins.get(p.id)!,
      order: this.length, strom: gold ? base + Math.round(base * this.st.goldExtra) : base, gold, reach, act: this.stage.combo, ...(stays ? { stays } : {}),
    };
    this.now = me;
    this.o.listener?.pop?.(me);
    this.findCombos(me);
    this.popped.push(me);
    for (const r of this.rules) r.onPop?.(this, me);
    kind.onPop?.(this, me);
    this.explode(this.t + 0.02, {
      x: p.x, y: p.y, r: me.reach, source: p.kind, ...(stays ? { skip: p.id } : {}),
    });
    this.now = null;
  }

  private findCombos(me: Popped): void {
    for (const id of COMBO_IDS) {
      const { parts } = COMBOS[id];
      if (!parts?.includes(me.p.kind) || this.count(id) >= this.st.comboMax) continue;
      // Jedes Teilchen zählt pro Kombi nur einmal, damit weitere Zündungen neue Paare brauchen.
      const free = (o: Popped) => !this.used.has(id + o.order);
      const group = [me];
      for (const kind of parts) {
        if (kind === me.p.kind) continue;
        const q = this.popped.find((o) => o.p.kind === kind && free(o) && Math.hypot(o.x - me.x, o.y - me.y) <= RULES.comboDistance * this.st.comboReach + this.st.comboNear);
        if (q) group.push(q);
      }
      if (group.length < parts.length) continue;
      for (const o of group) this.used.add(id + o.order);
      this.arm({ id, x: group.reduce((s, o) => s + o.x, 0) / group.length, y: group.reduce((s, o) => s + o.y, 0) / group.length, group });
    }
  }
  private count(id: ComboId): number { return this.fired.reduce((n, f) => n + (f === id ? 1 : 0), 0); }
  private arm(c: Combo): void {
    this.fired.push(c.id);
    if (!this.o.rng && !this.o.known.includes(c.id)) this.hasUnknown = true;
    else {
      this.waiting.push(c);
      this.o.listener?.arm?.(c);
    }
  }
  /** Bekannte Kombis, die noch warten, und wie viele Teilchen jede jetzt direkt treffen würde. */
  private ready(): { c: Combo & { most?: number }; hits: number }[] {
    const known = this.waiting.filter((c) => this.o.known.includes(c.id));
    // Wer auf die anderen wartet, kommt erst dran, wenn sonst keine bekannte mehr da ist.
    const now = known.filter((c) => !COMBOS[c.id].late);
    return (now.length ? now : known).map((c) => ({ c, hits: this.stretch(c) }));
  }
  /** Lässt die Kombi so weit ausholen, dass sie etwas trifft, aber nicht weiter als nötig. */
  private stretch(c: Combo): number {
    let best = -1;
    const ps = this.alive().map((q) => ({ ...q }));
    for (const reach of COMBOS[c.id].reach ? RULES.comboStretch : [1]) {
      const hits = this.probe(c, reach, ps);
      if (hits <= best) continue;
      best = hits;
      c.reach = reach;
      if (hits >= Math.min(RULES.comboWant, ps.length)) break;
    }
    return best;
  }
  /** Die Werte, mit denen eine Kombi läuft, wenn sie weiter ausholt. */
  private wide(c: Combo, reach = c.reach ?? 1): Stats {
    if (reach === 1) return this.base;
    const st = { ...this.base };
    for (const k of COMBOS[c.id].reach ?? []) st[k] *= reach;
    return st;
  }
  /** Nimmt die Kette einer wartenden Kombi gerade die Ziele weg? Dann zündet sie jetzt. */
  private hurry(): void {
    // Unbekannte dürfen hier nichts ändern, sonst wäre die Vorschau eine andere Kette.
    if (!this.waiting.some((c) => this.o.known.includes(c.id) && !COMBOS[c.id].late)) { this.seen = -Infinity; return; }
    // Nachzählen kostet Zeit, darum nur alle paar Teilchen.
    if (this.length - this.seen < Math.max(2, this.o.field.ps.length * RULES.comboLook)) return;
    this.seen = this.length;
    for (const { c, hits } of this.ready()) {
      c.most = Math.max(c.most ?? 0, hits);
      if (!hits || hits > c.most * RULES.comboHold) continue;
      this.waiting.splice(this.waiting.indexOf(c), 1);
      this.finale(c);
    }
  }
  /** Zählt, was eine Kombi jetzt treffen würde, ohne etwas zu verändern. */
  private probe(c: Combo, reach: number, ps: Particle[]): number {
    // Alles läuft auf einer Kopie des Feldes, und was sonst geplant würde, gilt sofort.
    this.alive().forEach((q, i) => Object.assign(ps[i]!, q, q.data && { data: { ...q.data } }));
    let hits = 0;
    const hit = (q: Particle) => { if (!q.due) hits++; q.due = true; };
    const ghost = Object.create(this) as Chain;
    const { listener: _, ...o } = this.o;
    Object.assign(ghost, {
      stage: { combo: c, direct: true, st: this.wide(c, reach), reach },
      o: { ...o, field: { ...o.field, ps } },
      hit,
      explode: (_t: number, b: Blast) => { for (const q of ps) if (!q.due && q.id !== b.skip && (q.x - b.x) ** 2 + (q.y - b.y) ** 2 <= (b.r + KINDS[q.kind].r * RULES.hitShare) ** 2) hit(q); },
      at: (_t: number, run: () => void) => run(),
      spawn: (x: number, y: number): Particle => { hits++; return { id: -1, kind: 'n', x, y, alive: false, due: true }; },
      amplify: () => { hits++; },
      luck: () => { hits++; },
      say: () => {}, show: () => {}, bonus: () => {},
    });
    COMBOS[c.id].finale(ghost, c);
    return hits;
  }
  private finale(c: Combo): void {
    this.stage = { combo: c, direct: true, st: this.wide(c), reach: c.reach ?? 1 };
    const before = this.strom;
    this.o.listener?.finale?.(c);
    this.bonus(COMBOS[c.id].bonus * this.length * this.st.volt * this.mult * this.st.comboBonus);
    for (const r of this.rules) r.onFinale?.(this, c);
    this.ran.push(c);
    if (!c.dry) COMBOS[c.id].finale(this, c);
    c.gain = this.strom - before;
    // Doppelkombis: Alle Teile sind in dieser Kette gelaufen.
    for (const id of COMBO_IDS) {
      const { combos: need, from } = COMBOS[id];
      if (from && QUARTER_IDS.indexOf(this.o.field.quarter) < QUARTER_IDS.indexOf(from)) continue;
      if (need?.includes(c.id) && !this.fired.includes(id) && need.every((q) => this.ran.some((r) => r.id === q))) this.arm({ id, x: c.x, y: c.y });
    }
  }
}

/** Vorschau: dieselbe Kette auf einer Kopie des Feldes, ohne Glück. */
export function predict(f: Field, st: Stats, known: readonly ComboId[], x: number, y: number): Chain {
  const field: Field = {
    ...f,
    ps: f.ps.filter((p) => p.alive).map((p) => ({ ...p, due: false, ...(p.data ? { data: { ...p.data } } : {}) })),
    zones: f.zones.map((z) => ({ ...z, ...(z.data ? { data: { ...z.data } } : {}) })),
  };
  return new Chain({ field, stats: st, known, x, y }).advance();
}
/** Echte Kette in einem Rutsch, für Bot und Tests. */
export function fire(f: Field, st: Stats, known: readonly ComboId[], x: number, y: number, rng: Rng): Chain {
  return new Chain({ field: f, stats: st, known: [...known], x, y, rng }).advance();
}

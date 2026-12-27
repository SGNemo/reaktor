import { BASE, RULES, type Effects, type Stat } from '../data/balance';
import { COMBOS, QUARTER_IDS, QUARTERS, SKILLS, type ComboId, type Kind, type QuarterId, type SkillId } from '../content';
import { shareOf, SPECIAL } from './field';

export type { ComboId };
export type NodeId = SkillId;
export type Stats = Record<Stat, number>;

/** Alles, was gespeichert wird. Neue Felder nur ergänzen, nie umdeuten (siehe save.ts). */
export interface GameState {
  run: number;
  /** Strom zum Ausgeben. */
  strom: number;
  /** Insgesamt erspielt, ohne Idle-Strom. */
  total: number;
  /** Gekaufte Skills mit ihrer Stufe. */
  own: Record<SkillId, number>;
  found: ComboId[];
  /** Ergebnisse der letzten Runs. */
  hist: number[];
  best: number;
  /** Schon vorgestellte Teilchenarten und Viertel. */
  seen: Record<string, 1>;
  /** Angefangener Run: übrige Funken und bisheriger Strom. */
  current: { left: number; sum: number } | null;
  /** Hier spielt man gerade. */
  quarter: QuarterId;
  /** Erspielter Strom je Viertel, nur er macht Häuser hell. wonAt = Run, in dem es ganz hell wurde. */
  quarters: Partial<Record<QuarterId, { total: number; wonAt: number }>>;
  /** Eingesteckte Schalter. */
  plugged: SkillId[];
  /** Gewählte Sonderarten, wenn mehr frei sind als gleichzeitig ins Feld dürfen. */
  mix: Kind[];
  /** Wünsche je Viertel: erfüllte, Stand des offenen und in welchem Run er zuletzt zählte. */
  wishes: Partial<Record<QuarterId, { done: number; have: number; run: number }>>;
  /** Bis zu diesem Zeitpunkt (ms) ist der Idle-Strom abgeholt. 0 = noch nie. */
  idleAt: number;
}

export function newGame(): GameState {
  return {
    run: 1, strom: 0, total: 0, own: {}, found: [], hist: [], best: 0, seen: {}, current: null,
    quarter: 'altstadt', quarters: {}, plugged: [], mix: [], wishes: {}, idleAt: 0,
  };
}

// ---------- Werte ----------
type Build = Pick<GameState, 'own'> & Partial<GameState>;

/** Alle Werte des nächsten Runs. Ändert sich nur durch Kaufen, Umstecken, Mischen, Wechseln oder ein neues Haus. */
export function stats(g: Build): Stats {
  const all = allStats(g);
  const st = { ...all };
  const active = new Set(activeKinds(g, st));
  const q = QUARTERS[g.quarter ?? 'altstadt'];
  for (const k of SPECIAL) if (!active.has(k)) st[shareOf(k)] = 0;
  const first = favorite(g, [...active]);
  for (const k of active) st[shareOf(k)] *= k === first ? st.focus : st.unfocus;
  // Ist nicht für alle Arten Platz, gleicht das Viertel aus, was die schwächeren Mischungen weniger bringen. Der größte Ausgleich zählt ganz, jeder weitere gedämpft.
  if (unlockedKinds(g, all).some((k) => !active.has(k))) {
    const guests = [...active].map((k) => q.guest?.[k] ?? 1).sort((a, b) => b - a);
    guests.forEach((v, i) => { st.volt *= i ? v ** RULES.guestMore : v; });
  }
  if (q.home) st[shareOf(q.home)] = Math.max(st[shareOf(q.home)], q.homeShare ?? 0);
  return st;
}
/** Werte samt den Anteilen der Arten, die diesen Run Pause haben. */
export function shownStats(g: Build): Stats {
  const st = stats(g);
  const all = allStats(g);
  for (const k of SPECIAL) st[shareOf(k)] ||= all[shareOf(k)];
  return st;
}
function allStats(g: Build): Stats {
  const st: Stats = { ...BASE };
  const list: [Effects, number][] = [];
  for (const [id, lv] of Object.entries(g.own)) {
    const s = SKILLS[id];
    if (s && lv > 0 && (!s.switch || g.plugged?.includes(id))) list.push([s, lv]);
  }
  for (const id of QUARTER_IDS) {
    const { gifts, goals } = QUARTERS[id];
    const total = g.quarters?.[id]?.total ?? 0;
    for (const [house, effects] of Object.entries(gifts ?? {})) if (total >= (goals[Number(house) - 1] ?? Infinity)) list.push([effects, 1]);
  }
  const { mul } = QUARTERS[g.quarter ?? 'altstadt'];
  if (mul) list.push([{ mul }, 1]);
  const each = <V>(o: Partial<Record<Stat, V>> | undefined, run: (k: Stat, v: V) => void) => { for (const k in o) run(k as Stat, o[k as Stat]!); };
  for (const [e, lv] of list) each(e.set, (k, v) => { st[k] = v[Math.min(lv, v.length) - 1]!; });
  for (const [e, lv] of list) each(e.add, (k, v) => { st[k] += v * lv; });
  for (const [e, lv] of list) each(e.mul, (k, v) => { st[k] *= v ** lv; });
  // Mit jedem Haus wächst das Feld des Viertels, sonst räumt am Ende ein Funke alles ab.
  const { goals } = QUARTERS[g.quarter ?? 'altstadt'];
  const total = g.quarters?.[g.quarter ?? 'altstadt']?.total ?? 0;
  const lit = goals.filter((x) => total >= x).length / goals.length;
  st.area *= 1 + RULES.growArea * lit;
  st.hand *= 1 + RULES.growHand * lit;
  st.volt *= 1 + RULES.growVolt * lit;
  if (st.goldkEvery && (g.run ?? 1) % st.goldkEvery === 0) st.goldkStart++;
  st.mix = Math.min(st.mix, st.mixCap);
  // Halbe Funken gibt es nicht. Die Rundung fängt auch Rechenfehler wie 6,0000001 ab.
  st.sparks = Math.ceil(st.sparks - 1e-6);
  return st;
}

/** Freigeschaltete Sonderarten, ohne die Heimart des Viertels. */
export function unlockedKinds(g: Build, st = allStats(g)): Kind[] {
  const { home } = QUARTERS[g.quarter ?? 'altstadt'];
  return SPECIAL.filter((k) => k !== home && st[shareOf(k)] > 0);
}
const CARRY: Kind[] = ['b', 's', 'aal'];
/** Alle Arten, die für eine Kombi zusammen im Feld sein müssen. */
const partsOf = (id: ComboId): Kind[] => [...new Set([...(COMBOS[id].parts ?? []), ...(COMBOS[id].combos ?? []).flatMap(partsOf)])];
/**
 * Mischungen der Automatik, jeden Run die nächste. Die erste ist Splitter, Brocken, Zitteraal und die neuesten Arten.
 * Die anderen holen ältere Arten so dazu, dass jede Art vorkommt und jede Kombi irgendwann möglich ist.
 */
function rounds(g: Build, auto: readonly Kind[], places: number): Kind[][] {
  const { home } = QUARTERS[g.quarter ?? 'altstadt'];
  const fill = (first: readonly Kind[]) => [...first, ...auto.filter((k) => !first.includes(k))].slice(0, places);
  const out = [fill([])];
  if (auto.length <= places) return out;
  const reached = (id: ComboId) => QUARTER_IDS.indexOf(COMBOS[id].from ?? 'altstadt') <= QUARTER_IDS.indexOf(g.quarter ?? 'altstadt');
  const sets = [...(Object.keys(COMBOS) as ComboId[]).filter(reached).map((id) => partsOf(id).filter((k) => k !== home)), ...auto.map((k) => [k])]
    .filter((set) => set.length <= places && set.every((k) => auto.includes(k)))
    .sort((a, b) => b.length - a.length);
  for (const set of sets) if (!out.some((mix) => set.every((k) => mix.includes(k)))) out.push(fill(set));
  return out;
}
/**
 * Sonderarten, die ins Feld kommen. Ohne eigene Wahl wechselt die Automatik jeden Run durch ihre Mischungen (rounds). Mit eigener Wahl genau diese.
 * Ist eine davon hier ohnehin Heimart, rückt für sie die neueste nach.
 */
export function activeKinds(g: Build, st = allStats(g)): Kind[] {
  const { home } = QUARTERS[g.quarter ?? 'altstadt'];
  const free = unlockedKinds(g, st);
  const wanted = (g.mix ?? []).filter((k) => free.includes(k));
  const auto = free.filter((k) => !wanted.includes(k)).sort((a, b) => CARRY.indexOf(b) - CARRY.indexOf(a) || free.indexOf(b) - free.indexOf(a));
  const room = wanted.length ? wanted.length + (g.mix ?? []).filter((k) => k === home).length : st.mix;
  const mixes = wanted.length ? [[...wanted, ...auto].slice(0, Math.min(room, st.mix))] : rounds(g, auto, st.mix);
  const picked = mixes[(g.run ?? 0) % mixes.length]!;
  return [...SPECIAL.filter((k) => picked.includes(k)), ...(home ? [home] : [])];
}

/** Die erste Art der Mischung. Der Spezialist macht sie häufiger. */
export const favorite = (g: Build, active = activeKinds(g)): Kind | undefined => (g.mix ?? []).find((k) => active.includes(k)) ?? active[0];

// ---------- Baum ----------
export const level = (g: Pick<GameState, 'own'>, id: SkillId): number => g.own[id] ?? 0;
export const maxLevel = (id: SkillId): number => SKILLS[id]?.max ?? 1;

/** Preis der nächsten Stufe, Infinity wenn alles gekauft ist. */
export function costOf(g: Pick<GameState, 'own'>, id: SkillId): number {
  const s = SKILLS[id];
  const lv = level(g, id);
  if (!s || lv >= maxLevel(id)) return Infinity;
  return lv ? round2(s.cost * (s.grow ?? 1) ** lv) : s.cost;
}
/** Zwei zählende Stellen, damit Preise glatt bleiben. */
function round2(v: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / unit) * unit;
}

/** Skills zu einer Kombi bleiben unsichtbar, bis sie entdeckt ist. */
export function isVisible(g: GameState, id: SkillId): boolean {
  const s = SKILLS[id];
  return !!s && (!s.combo || g.found.includes(s.combo));
}
/** Voraussetzungen erfüllt, egal ob schon gekauft oder bezahlbar. */
export function isReady(g: GameState, id: SkillId): boolean {
  const s = SKILLS[id];
  const has = ([k, lv]: [string, number]) => level(g, k) >= lv;
  return !!s && isVisible(g, id) && (!s.quarter || isQuarterOpen(g, s.quarter))
    && Object.entries(s.need ?? {}).every(has) && (!s.needAny || Object.entries(s.needAny).some(has));
}
export function isOpen(g: GameState, id: SkillId): boolean {
  return isReady(g, id) && level(g, id) < maxLevel(id);
}
export function canBuy(g: GameState, id: SkillId): boolean {
  return isOpen(g, id) && g.strom >= costOf(g, id);
}
/** Kauft eine Stufe. Ein neuer Schalter und eine neue Art nehmen sich einen freien Platz. */
export function buy(g: GameState, id: SkillId): boolean {
  if (!canBuy(g, id)) return false;
  g.strom -= costOf(g, id);
  g.own[id] = level(g, id) + 1;
  if (SKILLS[id]!.switch && !g.plugged.includes(id) && g.plugged.length < stats(g).slots) g.plugged.push(id);
  const { unlocks } = SKILLS[id]!;
  if (unlocks && g.mix.length && g.mix.length < stats(g).mix && !g.mix.includes(unlocks)) g.mix.push(unlocks);
  return true;
}
/** Steckt einen Schalter ein oder aus. Kostet nichts. Ist alles voll, fliegt der älteste raus. */
export function plug(g: GameState, id: SkillId): boolean {
  if (!SKILLS[id]?.switch || !level(g, id)) return false;
  if (g.plugged.includes(id)) g.plugged = g.plugged.filter((p) => p !== id);
  else {
    const { slots } = stats(g);
    if (slots < 1) return false;
    g.plugged = [...g.plugged, id].slice(-slots);
  }
  return true;
}
/** Legt fest, welche Sonderarten ins Feld kommen. Leer = Automatik. */
export function setMix(g: GameState, kinds: readonly Kind[]): void {
  g.mix = [...new Set(kinds)];
}
/** Nimmt eine Sonderart in die Mischung oder raus. Ist alles voll, fliegt die älteste raus. Die letzte bleibt. */
export function toggleKind(g: GameState, kind: Kind): boolean {
  const st = allStats(g);
  const free = unlockedKinds(g, st);
  if (!free.includes(kind)) return false;
  const now = g.mix.some((k) => free.includes(k)) ? g.mix.filter((k) => free.includes(k)) : activeKinds(g, st).filter((k) => free.includes(k));
  const next = now.includes(kind) ? now.filter((k) => k !== kind) : [...now, kind].slice(-st.mix);
  if (!next.length) return false;
  setMix(g, next);
  return true;
}

// ---------- Viertel ----------
export const quarterTotal = (g: GameState, id: QuarterId): number => g.quarters[id]?.total ?? 0;
export const goalOf = (id: QuarterId): number => QUARTERS[id].goals[QUARTERS[id].goals.length - 1]!;
export const isQuarterDone = (g: GameState, id: QuarterId): boolean => quarterTotal(g, id) >= goalOf(id);
export function isQuarterOpen(g: GameState, id: QuarterId): boolean {
  const { after } = QUARTERS[id];
  return !after || isQuarterDone(g, after);
}
/** Das Viertel, das dieses hier öffnet. */
export const nextQuarter = (id: QuarterId): QuarterId | undefined => QUARTER_IDS.find((q) => QUARTERS[q].after === id);
/** Ist das eigene Viertel fertig: das nächste offene, in dem es noch dunkel ist. */
export const nextGoal = (g: GameState): QuarterId | undefined => (isQuarterDone(g, g.quarter) ? QUARTER_IDS.find((id) => isQuarterOpen(g, id) && !isQuarterDone(g, id)) : undefined);
/** Wechselt das Viertel. Geht nur zwischen zwei Runs. */
export function travel(g: GameState, id: QuarterId): boolean {
  if (g.current || !isQuarterOpen(g, id)) return false;
  g.quarter = id;
  return true;
}

/** Strom aus einer Kette: in die Kasse und ins aktuelle Viertel. */
export function earn(g: GameState, strom: number): void {
  g.strom += strom;
  g.total += strom;
  const q = (g.quarters[g.quarter] ??= { total: 0, wonAt: 0 });
  q.total += strom;
  if (!q.wonAt && isQuarterDone(g, g.quarter)) q.wonAt = g.run;
}
export function finishRun(g: GameState, sum: number): void {
  g.hist.push(sum);
  if (g.hist.length > 100) g.hist.shift();
  g.best = Math.max(g.best, sum);
  g.run++;
  g.current = null;
}

/** Häuser, die zwischen zwei Ständen neu ans Netz gegangen sind, ab 1 gezählt. */
export function newHouses(id: QuarterId, before: number, after: number): number[] {
  return QUARTERS[id].goals.flatMap((goal, i) => (goal > before && goal <= after ? [i + 1] : []));
}

/** Fortschritt eines Viertels: 3,5 = drei Häuser am Netz, das vierte halb. */
export function cityProgress(total: number, id: QuarterId = 'altstadt'): number { return litBy(total, QUARTERS[id].goals); }
export function litBy(total: number, goals: readonly number[]): number {
  let from = 0;
  for (let i = 0; i < goals.length; i++) {
    const to = goals[i]!;
    if (total < to) return i + (total - from) / (to - from);
    from = to;
  }
  return goals.length;
}

/** Umkehrung von cityProgress: So viel Strom gehört zu diesem Fortschritt. */
export function totalAt(lit: number, goals: readonly number[]): number {
  const i = Math.min(goals.length, Math.floor(lit));
  const from = goals[i - 1] ?? 0;
  return Math.round(from + (lit - i) * ((goals[i] ?? from) - from));
}

// ---------- Idle ----------
/** Idle-Strom aller fertigen Viertel in kW pro Sekunde. */
export function idleRate(g: GameState, st = stats(g)): number {
  return QUARTER_IDS.reduce((sum, id) => sum + (isQuarterDone(g, id) ? QUARTERS[id].idle : 0), 0) * st.idle;
}
/** Holt den Idle-Strom bis zum Zeitpunkt now (ms) in die Kasse, höchstens idleHours. Häuser macht er nicht hell. */
export function collectIdle(g: GameState, now: number): number {
  const st = stats(g);
  const rate = idleRate(g, st);
  const seconds = g.idleAt ? Math.min(st.idleHours * 3600, Math.max(0, (now - g.idleAt) / 1000)) : 0;
  const got = Math.floor(rate * seconds);
  // Bruchteile bleiben stehen, damit auch wenig Idle-Strom ankommt.
  g.idleAt = rate > 0 && g.idleAt ? Math.round(now - ((rate * seconds - got) / rate) * 1000) : now;
  g.strom += got;
  return got;
}

import { currentIn, drawBolts, drawMirror } from './water';
import { COMBOS, KINDS, QUARTER_IDS, QUARTERS, SKILLS, type ComboId, type QuarterId, type Zone } from '../content';
import { BLAST_LOOKS, COMBO_LOOKS, KIND_LOOKS, SPECIAL_LOOKS } from '../content/looks';
import { predict, type Chain, type Combo, type Popped } from '../core/chain';
import { fieldSize, makeField, refill, sparkBack, sparkRadius, type Field, type Kind, type Particle } from '../core/field';
import { RULES } from '../data/balance';
import {
  activeKinds, buy, canBuy, cityProgress, collectIdle, costOf, finishRun, isOpen, isQuarterDone, maxLevel, newGame, newHouses, nextGoal, nextQuarter, quarterTotal, stats, travel, isQuarterOpen, plug, setMix, toggleKind, type GameState, type Stats,
} from '../core/game';
import type { Rng } from '../core/rng';
import { bank, wishesDone } from '../core/wishes';
import { giftOf } from '../content/labels';
import { along, clamp, COUNT, ease, Effects, FLY, TOTAL, type Payout } from './effects';
import type { Painter } from './painter';
import { riches } from './pops';
import { CROWD, linksOf, mainPath, record, type Moment, type Node, type Replay } from './replay';
import { carAt } from './city';
import { layWires, type Path } from './wiring';
import { Districts } from './districts';
import { Lanterns } from './lanterns';
import { perform, wagon, walker } from './starts';
import { LIT, PIXEL } from './style';
import { muffle } from './sound';
import * as sfx from './sfx';
import { saveGame } from './storage';
import { DEMO } from './edition';
import { BoxView } from './box';
import { TreeView } from './tree';
import * as ui from './ui';
import { num, t as txt } from '../lang';

/** Satz über ein Viertel: says('hafen', txt.nowOpen). */
const says = (id: QuarterId, how: (name: string, many: boolean) => string): string => how(QUARTERS[id].name, !!QUARTERS[id].many);

type Mode = 'title' | 'arrive' | 'aim' | 'chain' | 'win' | 'flow' | 'shop';
interface Aim { x: number; y: number; chain: Chain; /** Was sicher zündet, und in welcher Farbe es markiert ist: weiß, oder in der Farbe der Kombi, die es holt. */ hits: Map<number, string>; /** Zeiger und Feld, für die das gilt. */ at: { x: number; y: number; id: number }; /** Blasse Leitungen der Vorschau und das Teilchen, zu dem sie führen. */ wires: { path: Path; to: number }[] }
/** Was nur die Grafik über ein Teilchen wissen muss. */
interface Look { /** Durch einen Kauf dazugekommen. */ extra?: boolean; born: number; phase: number; /** Beim Zielen tritt etwas zurück, was nicht getroffen wird. 1 = ganz da. */ back?: number; /** Wie weit es markiert ist, 0 bis 1, und in welcher Farbe. */ pick?: number; mark?: string; /** Seit wann die Vorschau es ohne Pause trifft. */ since?: number; /** Fliegt am Anfang von hier an seinen Platz. */ from?: { x: number; y: number }; /** Fällt von oben ein. Beim Aufkommen wird es false. */ drop?: boolean }

/** Alles, was die Vorschau sicher zählt. Wer eine bekannte Kombi auslöst oder von ihr geholt wird, trägt ihre Farbe. */
function marksOf(chain: Chain): Map<number, string> {
  const marks = new Map<number, string>();
  for (const q of chain.popped) if (!marks.has(q.p.id)) marks.set(q.p.id, q.act ? COMBO_LOOKS[q.act.id].color : '#ffffff');
  for (const c of chain.ran) for (const q of c.group ?? []) marks.set(q.p.id, COMBO_LOOKS[c.id].color);
  return marks;
}
/** Höchstens so viele Kombis werden beim Zielen mit Linien gezeigt, sonst sieht man das Feld nicht mehr. */
const PAIRS = 6;
const TOP = 56;
const BOTTOM = 44;
/** Die Nacht ist immer gleich dunkel. Nur eine Kombi dämpft das Dauerlicht, und auch das nur halb. */
const HUSH = 0.5;
/** So lange steht der Jackpot allein im Bild, bevor ausgezahlt wird. */
const JACKPOT = 1.1;
/** Farbe einer Leiterbahn, über die der Strom schon gelaufen ist. */
const TRACE = '#9a6a45';
/** Bei so vielen Teilchen läuft eine Lichtwelle durch die Stadt. Ab 10 sind es die Marken des Klangs. */
const MARKS = [4, 7, ...sfx.TIERS];
/** So lange dauert der große Moment, wenn das Viertel fertig ist. */
const WIN_TIME = 7;
/** Nach dem letzten Funken gehen die übrigen Teilchen in dieser Zeit aus, dann kommt der Baum. */
const LIGHTS_OUT = 0.45;
/** Breite einer Zeile in der Spielschrift, in Schriftgrößen. */
const textWidth = (s: string) => [...s].reduce((w, c) => w + (c === ' ' ? 0.3 : 'il.!'.includes(c) ? 0.24 : 'mwMW'.includes(c) ? 0.62 : 0.44), 0);
/** Ab so vielen Teilchen endet die Kette groß: Licht sammelt sich, dann läuft eine Welle durch die ganze Stadt. */
const GRAND = 18;
/** So lange fällt ein Teilchen ein. */
const FALL = 0.26;
/** Abstand zwischen zwei Teilchen vom Nachschub. Auch viel davon ist nach einer halben Sekunde unterwegs. */
const gapOf = (n: number) => Math.min(0.02, 0.4 / Math.max(1, n));
/** Erste Ankunft in einem Viertel, und wie lange ein späterer Besuch dauert. */
const ARRIVE = 2.6;
/** Startbildschirm beim allerersten Mal: So lange ist die Stadt hell, und dann ist sie dunkel. */
const LIGHTS_ON = 1;
const OUTAGE = 3.2;
/** So nah ist die Kamera auf dem Startbildschirm. */
const NEAR = 0.14;
/** Wie weit das Licht eines Hauses vor dem Ausfall reicht. */
const GLOW = 1.1;
const VISIT = 0.7;
/** Der Klick hat den Schluss übersprungen. */
const SKIP = 99;
/** So viele vorgespulte Ketten in Folge, dann bleibt es für den Run dabei. Kurze Ketten (Sekunden) zählen nicht. */
const RUSH = 3;
const LONG = 2;
/** So lange steht am Anfang des Runs, welche Arten diesmal neu dabei sind. */
const LINEUP = 3.4;
/** So lange muss ein neues Haus zu sehen sein, bevor der Baum kommt. */
const FEST = 2.6;
/** So lange läuft am Schluss der Lichtring durch das ganze Viertel. */
const SURGE = 1.7;
/** Lacke der Autos. */
const PAINT = ['#d8dce4', '#e8584a', '#4a86d8', '#f0c040', '#58b08a', '#b89ad8', '#e8e4d8', '#8a94a8'];
/** So lange läuft das Licht durch die Straßen, bis sein Stadtteil hell ist. */
const SPREAD = 1;
/** Die Demo merkt sich ihr Ende getrennt, sonst fehlte in der Vollversion später das große Ende. */
const END = DEMO ? 'demoende' : 'ende';

/** Ablauf eines Runs, Regie der Ketten und Eingaben. Ändert nur Tempo und Bild, nie das Ergebnis. */
export class Director {
  mode: Mode = 'aim';
  field!: Field;
  st: Stats;
  left = 0;
  sum = 0;
  replay: Replay | null = null;
  now = 0;
  private nextMoment = 0;
  /** main = gehört zum Hauptweg. fly = fliegt schräg, das zeigt schon der Auftritt der Art. Die Leitung kommt erst danach und liegt auf der Straße. */
  private wires: { node: Node; path: Path; main: boolean; fly: boolean }[] = [];
  private main = new Set<Node>();
  /** Zeit seit dem letzten Bild, für alles, was weich an- und ausgeht. */
  private drawn = 0;
  private lapse = 0;
  /** Wann der Funke zuletzt etwas getroffen hätte. */
  private aimedAt = -9;
  /** Teilchen, die beim Zielen erst ab der dritten Welle platzen. Ihre Hinweise bleiben weg. */
  private deep: { aim: Aim | null; at: Set<string> } = { aim: null, at: new Set() };
  /** Jackpots dieses Runs. Nur der erste bekommt den großen Auftritt, wenn der Kreis geschlossen ist. */
  private jackpots = 0;
  private jackpot = 0;
  /** Feld, wie es beim Zünden aussah, und was davon schon geplatzt ist. */
  private stage: Particle[] = [];
  private zones: Zone[] = [];
  /** Laufende Auftritte aus chain.say. */
  private shows: Extract<Moment, { kind: 'special' }>[] = [];
  /** Kombis, die gerade ihren Auftritt haben, auch mehrere zugleich. Die neueste steht hinten. */
  private solos: { c: Combo; start: number; said: Extract<Moment, { kind: 'finale' }>['said'] }[] = [];
  private gone = new Set<number>();
  /** Jedes Teilchen mit allem, was ihm in der Kette passiert. Türme platzen mehrmals. */
  private byId = new Map<number, Node[]>();
  private act = 0;
  private earned = 0;
  /** Läuft los, wenn der Stromkreis geschlossen ist. */
  private closing = -1;
  private fx: Effects;
  private lamps = new Lanterns();
  private looks = new Map<number, Look>();
  private chainTime = 0;
  private settle = 0;
  private fast = false;
  /** So viele lange Ketten hintereinander hat ein Klick vorgespult. Ab RUSH läuft der Rest des Runs von selbst schneller. */
  private skips = 0;
  private rush = false;
  /** Wie oft jede Kombi in diesem Run schon dran war. Den großen Auftritt gibt es einmal pro Run. */
  private times = new Map<ComboId, number>();
  /** So viel hat jede Kombi höchstens geholt, seit das Spiel offen ist. Mehr davon ist wieder ein großer Auftritt. */
  private feats = new Map<ComboId, number>();
  /** Eine Kombi zündet zum allerersten Mal: Sie bekommt Zeitlupe, alles andere läuft im Takt des Ablaufs. */
  private debut: { id: ComboId; act: number } | null = null;
  /** Nummer der letzten Kombi mit vollem Auftritt. */
  private star = 0;
  private aim: Aim | null = null;
  private aimKey = '';
  /** Skills vor dem ersten Kauf in dieser Pause. */
  private before: GameState['own'] | null = null;
  /** Werte ohne die neuen Käufe, solange der erste Run mit ihnen läuft. So zeigt das Zielen, was sie bringen. */
  private old: Stats | null = null;
  /** Um wie viel der gezeigte Funke durch die neuen Käufe mehr bringt. */
  private boost: { aim: Aim | null; more: number; cost: number } = { aim: null, more: 0, cost: 0 };
  /** Nach der Auszahlung verblassen die Leitungen. */
  private wireFade = 1;
  private bestAim = 0;
  /** Die Zahl beim Zielen zuckt, wenn sie steigt. */
  private gain = { sure: 0, t: 9 };
  private pointer = { on: false, x: 0, y: 0 };
  /** Arten, die im Run davor nicht in der Mischung waren. */
  private joined: Kind[] = [];
  private counter = 0;
  /** Was die Stadt gerade zeigt und wohin sie will. */
  private city = 0;
  private cityTo = 0;
  private reach: number[] = [];
  /** Seit wann jedes Haus am Netz ist, auf der Uhr now. */
  private born: number[] = [];
  private districts = new Districts();
  private drawnCity: unknown = null;
  /** Wege der Wagen und Leute, einmal gerechnet. */
  private routes = new Map<string, readonly { x: number; y: number }[]>();
  private winT = -1;
  /** Wie weit die Flächen der Feldregel da sind, 0 bis 1. */
  private pools = 1;
  /** 0 bis 1: Nach dem letzten Funken gehen die übrigen Teilchen aus, vom Rand zum Haus hin. */
  private out = 0;
  /** Sekunden seit dem Start des Runs. Die Stadt leuchtet dann kurz auf. */
  private wake = 9;
  /** Kamera sinkt auf ein Viertel herab. first = Name und Regel stehen groß im Bild. */
  private arrival = { t: 9, d: 0, first: false, soft: false };
  /** Gold dieser Kette. Ab dem dritten steht es zusammen unter dem Zähler, statt das Feld zu verdecken. t = Sekunden seit dem letzten. */
  private gold = { n: 0, sum: 0, t: 9 };
  /** Haus, das gerade ans Netz gegangen ist, und die Sekunden seitdem. */
  private fest = { i: -1, t: 9 };
  onEnding = () => {};
  /** Sekunden, seit der letzte Wunsch erfüllt wurde. */
  private wishT = 9;
  private shown = 0;
  private wasRecord = 0;
  private tree: TreeView;
  private kasten: BoxView;
  private idleTick = 0;
  /** Geschenke und erfüllte Wünsche dieses Runs, stehen nach dem Run über dem Baum. */
  private news: string[] = [];

  constructor(private p: Painter, public g: GameState, private rng: Rng, calm: boolean) {
    this.fx = new Effects(p);
    this.calm = calm;
    this.st = stats(g);
    this.tree = new TreeView({ buy: (id) => this.buySkill(id), travel: (id) => this.goTo(id) });
    this.kasten = new BoxView({
      plug: (id) => this.rewire(plug(this.g, id)),
      kind: (k) => this.rewire(toggleKind(this.g, k)),
      auto: () => { setMix(this.g, []); this.rewire(true); },
      icon: (id) => this.tree.icon(id),
    }, () => this.tree.opened());
    this.showCity();
  }
  private get houses(): readonly string[] { return QUARTERS[this.g.quarter].houses; }
  private progress(): number { return cityProgress(quarterTotal(this.g, this.g.quarter), this.g.quarter); }
  /** Zeigt die Stadt des aktuellen Viertels ohne Übergang. */
  private showCity(): void {
    this.city = this.cityTo = this.progress();
    this.reach = this.houses.map((_, i) => (this.city >= i + 1 ? 1 : 0));
    this.born = this.houses.map(() => -99);
    this.routes.clear();
    this.winT = -1;
    this.music();
  }
  /** Musik des Viertels. Je mehr Häuser leuchten, desto voller klingt sie. */
  music(): void { muffle(this.mode === 'shop'); sfx.place(this.g.quarter, this.city / this.houses.length); }
  set calm(v: boolean) { this.fx.calm = this.lamps.calm = v; this.p.fxGlow.node.alpha = v ? 0.6 : 1; }
  /** Schwacher Rechner: weniger Funkenflug. */
  set lean(v: boolean) { this.fx.lean = v; }
  get cityShown(): number { return this.city; }

  // ---------- Startbildschirm ----------
  /** t = Sekunden seit dem Öffnen. first = allererster Start: Die Stadt ist hell, dann fällt Haus für Haus der Strom aus. */
  private title = { t: 0, first: false, x: 0, y: 0, drawn: false };
  /** Wo der Schriftzug steht: Mitte unten und Breite. */
  sign = { x: 0, y: 0, w: 0 };
  /** Die Stadt des Viertels steht da, noch ohne Teilchen. Los geht es mit leaveTitle. */
  openTitle(first: boolean): void {
    this.showCity();
    this.st = stats(this.g);
    this.newField();
    this.mode = 'title';
    this.title = { t: first && !this.fx.calm ? 0 : OUTAGE, first, x: this.p.w * 0.5, y: this.p.h * 0.62, drawn: true };
    document.body.classList.add('title', 'wait');
  }
  get titleReady(): boolean { return this.title.t >= OUTAGE; }
  /** Der Ausfall läuft noch: gleich zum Ende springen. */
  private hurryTitle(): void { this.title.t = Math.max(this.title.t, OUTAGE); this.lamps.clear(); }
  /** Die Kamera sinkt auf die Stadt, die Teilchen kommen, der Run beginnt. */
  private leaveTitle(): void {
    this.start();
    // Ein Viertel, das man noch nicht kennt, hat seinen eigenen Auftritt.
    if (this.mode === 'arrive') return;
    this.arrive(false);
    this.arrival.soft = true;
  }
  /** Wann in Haus i der Strom ausfällt: vom Rand nach innen. */
  private outageAt(i: number): number {
    const { w, h, spots } = this.p.city;
    const far = spots.map((s) => Math.hypot(s.x - w / 2, s.y - h * 0.4));
    return LIGHTS_ON + (OUTAGE - LIGHTS_ON - 0.35) * (far.filter((v) => v > far[i]!).length / spots.length) ** 0.8;
  }
  /** Beim Ausfall flackert es zweimal, dann ist Schluss. */
  private powered(i: number): boolean {
    if (this.mode !== 'title' || !this.title.first) return false;
    const k = this.title.t - this.outageAt(i);
    return k < 0 || (k > 0.07 && k < 0.13) || (k > 0.2 && k < 0.24);
  }

  // ---------- Run ----------
  start(): void {
    document.body.classList.remove('title');
    if (this.mode === 'title') this.mode = 'aim';
    this.st = stats(this.g);
    const moved = this.p.visit(this.g.quarter);
    if (moved) this.showCity();
    this.fx.clear();
    this.sum = this.g.current?.sum ?? 0;
    this.jackpots = 0;
    this.left = Math.min(this.g.current?.left ?? this.st.sparks, this.st.sparks);
    this.replay = null;
    this.wires = [];
    this.counter = 0;
    this.shown = this.sum;
    this.news = [];
    this.times.clear();
    this.lamps.clear();
    // Wer eben schon alles vorgespult hat, braucht im nächsten Run nur noch einen Klick.
    this.skips = this.rush ? RUSH - 1 : 0;
    this.setRush(false);
    const before = moved || this.g.run < 2 ? null : activeKinds({ ...this.g, run: this.g.run - 1 });
    this.joined = before ? activeKinds(this.g).filter((k) => !before.includes(k) && this.g.seen[k]) : [];
    this.out = 0;
    this.wake = 0;
    // Vom Startbildschirm kommend liegt das Feld schon da, sonst sprängen die Wasserbecken.
    this.old = this.before && stats({ ...this.g, own: this.before });
    this.before = null;
    if (this.title.drawn && !moved) this.spread(); else this.newField();
    this.title.drawn = false;
    this.field.turn = Math.max(0, this.st.sparks - this.left);
    const { rule } = QUARTERS[this.g.quarter];
    const first = !!rule && !this.g.seen['viertel:' + this.g.quarter];
    this.toAim();
    if (moved || first) this.arrive(first);
    if (first) sfx.arrive(Math.min(6, this.field.zones.length));
    else sfx.runStart();
    if (this.g.run === 1 && this.g.total === 0) ui.tip(txt.firstTip, txt.firstTipInfo(this.left), 9000);
    for (const k of activeKinds(this.g)) {
      // Brocken gibt es von Anfang an, sie brauchen keine Vorstellung.
      if (k !== 'b' && !this.g.seen[k]) { this.g.seen[k] = 1; ui.introduce(k); }
    }
    if (first) this.g.seen['viertel:' + this.g.quarter] = 1;
  }
  /** Neues Viertel: Die Kamera sinkt auf die dunkle Stadt, das Licht zeigt einmal, was hier wartet. */
  private arrive(first: boolean): void {
    this.mode = 'arrive';
    document.body.classList.add('wait');
    this.arrival = { t: 0, d: first ? ARRIVE : VISIT, first, soft: false };
    this.wake = first ? 9 : 0;
    const late = this.arrival.d - 0.55;
    for (const l of this.looks.values()) l.born += late;
    if (first) for (const [i, z] of this.field.zones.entries()) {
      this.fx.rings.push({ x: z.x, y: z.y, r: z.r * 1.15, t: -1.1 - i * 0.18, d: 0.8, color: '#ffffff', w: 10 });
      this.fx.shocks.push({ x: z.x, y: z.y, r: z.r * 1.6 * this.fx.view.s, t: -1.1 - i * 0.18, d: 0.7, w: 14, screen: false });
    }
  }
  private toAim(): void {
    this.mode = 'aim';
    muffle(false);
    this.aim = null;
    this.aimKey = '';
    this.bestAim = 0;
    document.body.classList.remove('wait');
    ui.cover(false);
  }
  private box() { return { x: 10, y: TOP, w: this.p.w - 20, h: Math.max(120, this.p.h - TOP - BOTTOM) }; }
  private newField(): void {
    const b = this.box();
    const { w, h } = fieldSize(clamp(b.w / b.h, 0.6, 2.6), this.st.area);
    this.field = makeField(this.st, w, h, this.rng, this.g.quarter);
    this.spread();
    this.fit();
  }
  private spread(): void {
    const { w, h } = this.field;
    this.looks.clear();
    this.appear(this.field.ps, 0);
    // Das Feld geht in einer Welle an, von der Mitte nach außen.
    const far = Math.hypot(w, h) / 2;
    for (const q of this.field.ps) this.looks.get(q.id)!.born = this.now + 0.1 + (0.45 * Math.hypot(q.x - w / 2, q.y - h / 2)) / far;
    // Was ein Kauf mehr ins Feld bringt, kommt zuletzt und einzeln.
    const more = this.old ? clamp(Math.round(this.st.hand) - Math.round(this.old.hand), 0, 12) : 0;
    this.field.ps.slice(this.field.ps.length - more).forEach((q, i) => { const l = this.looks.get(q.id)!; l.born = this.now + 0.75 + i * 0.09; l.extra = true; });
  }
  private appear(ps: Particle[], step: number): void {
    // Seltene Arten stehen nicht in der Mischung und stellen sich vor, wenn die erste auftaucht.
    if (this.mode !== 'title') for (const { kind } of ps) if (KINDS[kind].chance && !this.g.seen[kind]) { this.g.seen[kind] = 1; ui.introduce(kind); }
    ps.forEach((p, i) => this.looks.set(p.id, { born: this.now + i * step, phase: Math.random() * 7, drop: !this.fx.calm }));
  }
  fit(): void {
    if (!this.field) return;
    const b = this.box();
    const s = Math.min(b.w / this.field.w, b.h / this.field.h);
    this.fx.view = { s, ox: b.x + (b.w - this.field.w * s) / 2, oy: b.y + (b.h - this.field.h * s) / 2 };
    this.aimKey = '';
    for (const w of this.fx.wires) w.fade ??= 1;
    if (this.replay) this.layCircuit();
    else this.wires = [];
  }

  // ---------- Zielen ----------
  /** Der Funke landet genau unter dem Zeiger. Nichts zieht ihn zu einem Teilchen, und was die Vorschau zeigt, gilt für genau diesen Punkt. */
  private takeAim(): Aim | null {
    if (this.mode !== 'aim' || !this.pointer.on) return (this.aim = null);
    const f = this.field;
    const { s, ox, oy } = this.fx.view;
    const key = [this.pointer.x, this.pointer.y, f.nextId].join();
    if (key === this.aimKey && this.aim) return this.aim;
    this.aimKey = key;
    const x = (this.pointer.x - ox) / s;
    const y = (this.pointer.y - oy) / s;
    const chain = predict(f, this.st, this.g.found, x, y);
    const { X, Y } = this.fx;
    const old = this.aim?.chain.length ?? 0;
    const hits = marksOf(chain);
    for (const [id, look] of this.looks) look.since = hits.has(id) ? look.since ?? this.now : undefined;
    // Leitungen gibt es nur von Teilchen zu Teilchen. Was der Funke selbst trifft, liegt schon im Rahmen, und Linien vom Zeiger aus zappelten mit der Hand.
    const popped = new Set(chain.popped.map((q) => q.x + '|' + q.y));
    const links = linksOf(this.early(chain), X, Y).filter(({ q }) => popped.has(q.from.x + '|' + q.from.y));
    const paths = this.lay(links.map((l) => l.link), f.ps);
    this.aim = { x, y, chain, hits, at: { ...this.pointer, id: f.nextId }, wires: links.map(({ q }, i) => ({ path: paths[i]!, to: q.p.id })) };
    if (chain.length !== old && chain.length) sfx.aim(chain.length, chain.length > old, chain.length > this.bestAim);
    this.bestAim = Math.max(this.bestAim, chain.length);
    return this.aim;
  }
  /** Nur die ersten zwei Wellen bekommen beim Zielen Leitungen. Was danach kommt, leuchtet bloß, sonst sieht man das Feld nicht mehr. */
  private early(chain: Chain): Popped[] {
    const depth = new Map<string, number>();
    const late = new Set(chain.zones.map((z) => z.x + '|' + z.y));
    return chain.popped.filter((q) => {
      const from = q.from.x + '|' + q.from.y;
      const d = q.act ? 9 : (depth.get(from) ?? (late.has(from) ? 9 : 0)) + 1;
      depth.set(q.x + '|' + q.y, d);
      return d <= 2;
    });
  }
  private lay(links: Parameters<typeof layWires>[1], ps: Particle[]): Path[] {
    return layWires(this.p.city, links, ps.map((q) => ({ x: this.fx.X(q.x), y: this.fx.Y(q.y) })));
  }
  private inField(x: number, y: number): boolean {
    return y > 0 && x > 0 && x < this.p.w && y < this.p.h;
  }
  move(x: number, y: number, visible = true): void { this.pointer = { on: visible && this.inField(x, y), x, y }; this.movedAt = this.now; ui.dodge(x, y); }
  leave(): void { this.pointer.on = false; }
  get pointing(): boolean { return this.pointer.on; }
  nudge(dx: number, dy: number): void {
    if (!this.pointer.on) this.pointer = { on: true, x: this.p.w / 2, y: this.p.h / 2 };
    this.pointer.x = clamp(this.pointer.x + dx, 1, this.p.w - 1);
    this.pointer.y = clamp(this.pointer.y + dy, 1, this.p.h - 1);
    ui.dodge(this.pointer.x, this.pointer.y);
  }
  private deafUntil = 0;
  /** Kurz nach dem Run-Ende zählen Klicks nicht. Sie galten noch dem alten Bild. */
  get deaf(): boolean { return performance.now() < this.deafUntil; }
  /** Ein Klick: zündet beim Zielen, spult sonst vor. */
  press(): void {
    if (this.mode === 'title') return this.titleReady ? this.leaveTitle() : this.hurryTitle();
    if (this.mode === 'aim') return this.deaf ? undefined : this.ignite();
    if (this.mode === 'chain' && this.chainTime > 0.3) this.hurry();
    else if (this.mode === 'flow' && this.settle > 0.25) { this.fx.payout = null; this.out = 1; this.settle = SKIP; }
    else if (this.mode === 'arrive' && this.arrival.t > 0.3) { this.arrival.t = this.arrival.d; this.deafUntil = performance.now() + 400; sfx.arriveCut(); }
    else if (this.mode === 'win' && this.settle > 2) { this.settle = WIN_TIME; this.deafUntil = performance.now() + 400; }
  }
  private hurry(): void {
    // Eine neue Kombi läuft immer in voller Länge.
    if (this.fast || this.debut) return;
    this.fast = true;
    this.fx.freeze = 0;
    sfx.skip();
    if (!this.long || this.rush || ++this.skips < RUSH) return;
    this.setRush(true);
  }
  /** Der Rest des Runs läuft schneller, oder eben wieder nicht. */
  private setRush(on: boolean): void { this.rush = on; ui.rush(on, () => { this.skips = 0; this.fast = false; this.setRush(false); }); }
  private get long(): boolean { return !!this.replay && this.replay.end / this.replay.pace > LONG; }
  private ignite(): void {
    // Zwischen dem letzten Bild und dem Klick zittert die Hand. Gezündet wird, was eben zu sehen war, solange das Fadenkreuz praktisch noch dort steht.
    const { aim, pointer } = this;
    const seen = pointer.on && aim && aim.at.id === this.field.nextId && Math.hypot(pointer.x - aim.at.x, pointer.y - aim.at.y) <= 6;
    const a = seen ? aim : this.takeAim();
    if (!a || !this.left) return;
    if (!a.chain.length) {
      sfx.miss();
      this.fx.float(txt.misses, this.pointer.x, this.pointer.y - 26, 20, '#ffffff', 0.6, true);
      return;
    }
    this.left--;
    this.counter = 0;
    this.chainTime = 0;
    this.settle = 0;
    this.fast = false;
    this.debut = null;
    this.mode = 'chain';
    this.fx.payout = null;
    this.fx.wires = [];
    this.aim = null;
    this.stage = this.field.ps.map((q) => ({ ...q, ...(q.data ? { data: { ...q.data } } : {}) }));
    this.zones = this.field.zones.map((z) => ({ ...z, ...(z.data ? { data: { ...z.data } } : {}) }));
    this.solos = [];
    this.shows = [];
    this.gold = { n: 0, sum: 0, t: 9 };
    this.jackpot = 0;
    this.replay = record({ field: this.field, stats: this.st, known: [...this.g.found], x: a.x, y: a.y, rng: this.rng }, (name) => SPECIAL_LOOKS[name]?.time ?? 0);
    this.nextMoment = 0;
    this.gone.clear();
    this.act = this.star = 0;
    this.earned = 0;
    this.closing = -1;
    this.byId.clear();
    for (const n of this.replay.nodes) { const all = this.byId.get(n.q.p.id); if (all) all.push(n); else this.byId.set(n.q.p.id, [n]); }
    this.fast = this.rush && this.long;
    this.layCircuit();
    ui.hideTip();
    sfx.ignite(clamp(a.chain.length / 60, 0, 1));
    // Wucht nach dem, was die Vorschau versprochen hat. Mehr darf der Einschlag nicht verraten.
    this.fx.strike(a.x, a.y, sparkRadius(this.field, this.st), clamp(a.chain.length / 60, 0, 1), this.p.style.accent);
    if (this.replay.end / this.replay.pace > 5 && !this.g.seen['tempo']) {
      this.g.seen['tempo'] = 1;
      ui.tip(txt.longChain, txt.longChainInfo, 4000);
    }
  }
  private layCircuit(): void {
    const { X, Y } = this.fx;
    const links = linksOf(this.replay!.nodes.map((n) => n.q), X, Y);
    const slant = links.map(({ link: { way } }) => !!way && way.some((b, i) => i > 0 && Math.abs(b[0] - way[i - 1]![0]) > 3 && Math.abs(b[1] - way[i - 1]![1]) > 3));
    const paths = this.lay(links.map(({ link }, i) => { if (!slant[i]) return link; const { way: _, ...free } = link; return free; }), this.stage);
    this.fx.crowded = this.replay!.nodes.length > CROWD;
    const main = (this.main = mainPath(this.replay!.nodes));
    this.wires = links.map((l, i) => { const node = this.byId.get(l.q.p.id)!.find((n) => n.q === l.q)!; return { node, path: paths[i]!, main: main.has(node), fly: slant[i]! }; });
  }

  // ---------- Regie der Kette ----------
  private play(m: Moment): void {
    const { fx } = this;
    const { style } = this.p;
    if (m.kind === 'wave') {
      // Wer jetzt auslöst, zeigt einmal kurz, wie weit seine Explosion reicht.
      if (m.cause) {
        const c = m.cause;
        if ('blast' in c) return;
        const { kind } = c.q.p;
        if (m.source === 'relight') this.playRelight(c.q.x, c.q.y);
        else if (this.main.has(c)) fx.ring(c.q.x, c.q.y, c.q.reach, 0.32, style.kinds[kind], kind === 'b' ? 6 : 3.5);
      }
      sfx.wave(m.wave, m.length);
      return;
    }
    if (m.kind === 'spawn') {
      const { p, from } = m.spawn;
      this.stage.push({ ...p, due: false });
      this.looks.set(p.id, { born: this.now, phase: Math.random() * 7, ...(from ? { from } : {}) });
      return sfx.rule('spawn');
    }
    if (m.kind === 'pop') return this.playPop(m.node, m.arm, m.jackpot);
    if (m.kind === 'finale') return this.playFinale(m);
    if (m.kind === 'calm') {
      if (this.debut?.act === m.act) this.debut = null;
      if (this.star === m.act) fx.shadeTo = 0;
      return;
    }
    if (m.kind === 'special') {
      if (m.name === 'encore') return this.playEncore((m.data as { combo: Combo }).combo, m.t, m.data);
      sfx.rule(m.name);
      if (SPECIAL_LOOKS[m.name]?.draw && m.time) this.shows.push(m);
      return SPECIAL_LOOKS[m.name]?.play?.(fx, m.data);
    }
    if (m.kind === 'state') {
      const it = (m.of === 'zone' ? this.zones : this.stage).find((q) => q.id === m.id);
      if (it) it.data = m.data;
      return;
    }
    if (m.kind === 'relay') {
      const { x, y, r, source, gain } = m.blast;
      this.earned += gain ?? 0;
      sfx.relay(source, this.g.quarter);
      if (BLAST_LOOKS[source]) return BLAST_LOOKS[source](fx, m.blast, 0);
      fx.ring(x, y, r, 0.45, style.accent, 6);
      fx.lamp(x, y, r, 0.7);
      fx.kick(6);
      return;
    }
    if (m.kind === 'boom') {
      const { x, y, r, source } = m.blast;
      // Andere Kombis kennen ihre Explosionen schon beim Zünden und haben sie im eigenen Klang.
      if (source === 'hole') sfx.blast(this.counter);
      const look = COMBO_LOOKS[source as ComboId];
      const own = look?.boom;
      if (own) return this.tinted(look, () => own(fx, m.blast, m.i));
      fx.ring(x, y, r, 0.9, style.ink, 12);
      fx.lamp(x, y, r * 1.25, 1.6, 1, false, COMBO_LOOKS.loch.spot.glow);
      fx.surge(x, y, Math.hypot(this.field.w, this.field.h), COMBO_LOOKS.loch.spot.glow, 1, 1.3);
      fx.holes = fx.holes.filter((h) => h.armed);
      fx.shade = 0;
      fx.zoom = 0.1;
      fx.blink(0.62);
      fx.kick(22);
      fx.shocks.push({ x, y, t: 0, d: 0.75, r: Math.max(this.p.w, this.p.h) * 0.8, w: 26, screen: false });
      fx.burst(x, y, style.accent, 90, 2.4);
      fx.burst(x, y, '#ffffff', 50, 1.6);
      return;
    }
    fx.blink(0.5);
    fx.kick(12);
    sfx.cleared();
    // Der Text kommt mit der Auszahlung und steht über ihr.
  }
  /** Nachzünder: Der zweite Funke schlägt ein wie der erste. */
  private playRelight(x: number, y: number): void {
    const { fx } = this;
    const r = RULES.sparkRadius * this.st.spark * this.st.relight;
    fx.ring(x, y, r, 0.45, this.p.style.ink, 7);
    fx.ring(x, y, r * 0.55, 0.3, this.p.style.accent, 5);
    fx.lamp(x, y, r * 1.1, 0.7);
    fx.burst(x, y, this.p.style.accent, 22, 1.3);
    fx.kick(6);
    fx.float(txt.relight, x, y - r - 16, 26, this.p.style.accent, 1);
    sfx.relight();
  }
  private playPop(n: Node, arm: Combo[], jackpot: number): void {
    const { fx } = this;
    const { X, Y } = fx;
    const { style } = this.p;
    const { q } = n;
    const i = ++this.counter;
    const c = q.gold ? style.gold : style.kinds[q.p.kind];
    if (!q.stays) this.gone.add(q.p.id);
    this.earned += n.gain;
    fx.punch = 1;
    // Mit jedem Glied etwas heller, damit auch eine Kette aus sechs sich steigert.
    const warm = Math.min(1, i / 16);
    const heavy = q.p.kind === 'b' || q.gold;
    const small = fx.crowded && !this.main.has(n);
    fx.burst(q.x, q.y, c, q.gold && this.gold.n < 2 ? 24 : small ? 5 : heavy ? 14 : 9, 0.8 + 0.4 * warm);
    if (small) fx.lamp(q.x, q.y, 44, 0.5, 1, false, c); else fx.splash(q.x, q.y, 0.5 + 0.3 * warm);
    // Der Strom läuft in die Straße: Die Laternen ringsum gehen an und bleiben es bis zur Auszahlung.
    this.lamps.spark(X(q.x) / PIXEL, Y(q.y) / PIXEL, small ? 16 : 24 + 14 * warm, 30, c);
    if (!small) fx.pops.push({ x: q.x, y: q.y, t: 0, d: heavy ? 0.6 : 0.45, size: 40 + 18 * warm, color: c, seed: q.p.id, look: q.gold && q.p.kind !== 'b' ? riches : KIND_LOOKS[q.p.kind].pop });
    if (q.from.source === 'rocket') {
      const k = fx.blooms.length % 3;
      const color = [style.gold, style.kinds.s, style.kinds.n][k]!;
      fx.bloom(q.x, q.y, color, k === 1 ? style.gold : '#ffffff');
      fx.lamp(q.x, q.y, 260, 1.1, 1, false, color);
      fx.kick(9);
      fx.blink(k ? 0.05 : 0.16);
      fx.stop(0.03);
    } else if (q.p.kind === 'b') {
      fx.kick(4);
    } else if (!fx.crowded) {
      fx.kick(1 + warm);
    }
    if (q.gold) {
      this.gold.n++;
      this.gold.sum += q.strom;
      if (this.gold.n < 3) fx.float(txt.gold(ui.fmt(q.strom)), q.x, q.y - 10, 28, style.gold, 1.2);
      this.gold.t = 0;
    }
    sfx.pop({ i, kind: q.p.kind, source: q.from.source, pulled: q.from.pulled, gold: q.gold, pan: (q.x / this.field.w) * 2 - 1 });
    // Bild und Akkord stoßen an denselben Marken.
    if (sfx.TIERS.includes(i)) {
      const k = Math.min(8, 1 + sfx.TIERS.indexOf(i));
      fx.kick(3 + k);
      fx.punch = 1.8;
    }
    // Jede Marke schickt eine Welle durch die Stadt, jede größer als die davor. Kleine Ketten haben ihre eigenen Marken.
    const mark = MARKS.indexOf(i);
    if (mark >= 0) fx.surge(q.x, q.y, (190 + 90 * Math.min(5, mark)) / fx.view.s, c, 0.7 + 0.05 * Math.min(6, mark), 0.6 + 0.07 * mark);
    for (const a of arm) {
      fx.holes.push({ ...a, armed: true, t: 0, start: 0 });
      sfx.arm(a.id);
      COMBO_LOOKS[a.id].arm?.();
    }
    if (jackpot) {
      // Der erste im Run wartet auf den Schluss, weitere zählen nur beim Strom mit.
      if (!this.jackpots++) this.jackpot = jackpot;
    }
  }
  private playFinale(m: Extract<Moment, { kind: 'finale' }>): void {
    const { fx } = this;
    const c = m.combo;
    const isNew = !this.g.found.includes(c.id);
    this.act = m.act;
    this.earned += m.gain;
    fx.holes = fx.holes.filter((h) => h.id !== c.id);
    if (isNew) this.g.found.push(c.id);
    const look = COMBO_LOOKS[c.id];
    // Trifft sie nichts mehr, reicht ein Blitz mit Namen.
    if (c.dry) return this.playDry(c);
    this.star = m.act;
    if (isNew) { this.debut = { id: c.id, act: m.act }; this.fast = false; }
    const again = this.again(c);
    fx.stop(isNew ? look.stop[0] : look.stop[1] / this.replay!.pace);
    fx.shadeTo = look.shade;
    this.tinted(look, () => look.play(fx, c, m.t, m.rockets));
    // Ihr Zeichen läuft als Licht durch die Straßen: beim ersten Mal quer über das Bild, danach kleiner.
    fx.mark(c.x, c.y, Math.min(this.p.w, this.p.h) * (isNew ? 0.46 : again ? 0.2 : 0.34), look.sign, look.spot.glow);
    sfx.combo(c.id, isNew, this.counter, Math.max(0, fx.freeze), this.rate(), m.rockets, this.boomsOf(m), again);
    if (look.draw) this.solos.push({ c, start: m.t, said: m.said });
    // Jede Kombi schlägt erst einmal ein, dann beginnt ihr eigener Auftritt.
    fx.shocks.push({ x: c.x, y: c.y, t: 0, d: 0.5, r: (isNew ? 420 : 280) * fx.view.s, w: 18, screen: false });
    fx.blink(isNew ? 0.4 : again ? 0.08 : 0.16, look.color);
    fx.burst(c.x, c.y, look.color, 26, 1.6);
    fx.kick(again ? 8 : 11);
    if (again) fx.again(COMBOS[c.id].name, again + 1, look.color);
    else fx.name(COMBOS[c.id].name, isNew ? txt.newCombo : '', isNew ? 2.6 : 1.1, look.color);
    // Das Rezept steht erst jetzt da, wo man es selbst gefunden hat.
    const recipe = COMBOS[c.id].parts?.map((k) => KINDS[k].name).join(' + ');
    if (isNew) ui.tip(txt.secretCombo, `${recipe ? `${recipe}. ` : ''}${COMBOS[c.id].text} ${txt.comboSkill}`, 7000);
  }
  /** Alles Licht aus paint hat die Farbe dieser Kombi, wenn es keine eigene mitbringt. */
  private tinted(look: { spot: { glow: string } }, paint: () => void): void {
    this.fx.tone = this.p.tone = look.spot.glow;
    paint();
    this.fx.tone = this.p.tone = undefined;
  }
  /** 0 = großer Auftritt: das erste Mal im Run, oder sie holt deutlich mehr als je zuvor. Sonst das wievielte Mal danach. */
  private again(c: Combo): number {
    const n = this.times.get(c.id) ?? 0;
    this.times.set(c.id, n + 1);
    const hits = this.replay!.chain.acts.find((a) => a.combo === c)?.hits ?? 0;
    const best = this.feats.get(c.id) ?? 0;
    this.feats.set(c.id, Math.max(best, hits));
    return n && hits <= best * 1.15 ? n : 0;
  }
  private playDry(c: Combo): void {
    const { fx } = this;
    const { color } = COMBO_LOOKS[c.id];
    fx.ring(c.x, c.y, 60, 0.35, color, 6);
    fx.lamp(c.x, c.y, 120, 0.4, 1, false, color);
    fx.burst(c.x, c.y, color, 16, 1);
    fx.float(COMBOS[c.id].name, c.x, c.y - 20, 34, color, 0.8);
    fx.kick(3);
    sfx.dry(c.id);
  }
  /** Zugabe: Der Auftritt einer Kombi läuft noch einmal, an einem neuen Ort. */
  private playEncore(c: Combo, t: number, data: unknown): void {
    const { fx } = this;
    const lastAct = this.replay!.moments.find((m): m is Extract<Moment, { kind: 'finale' }> => m.kind === 'finale' && m.said.some((s) => s.data === data));
    const look = COMBO_LOOKS[c.id];
    const rockets = lastAct?.rockets ?? [];
    const late = t - (lastAct?.t ?? t);
    this.tinted(look, () => look.play(fx, c, t, rockets));
    fx.mark(c.x, c.y, Math.min(this.p.w, this.p.h) * 0.3, look.sign, look.spot.glow);
    fx.kick(9);
    const again = this.times.get(c.id) ?? 0;
    this.times.set(c.id, again + 1);
    if (again > 1) fx.again(COMBOS[c.id].name, again + 1, look.color);
    else fx.name(COMBOS[c.id].name, txt.again, 1.7, look.color);
    if (look.draw) this.solos.push({ c, start: t, said: (lastAct?.said ?? []).filter((s) => s.at >= late - 1e-6).map((s) => ({ ...s, at: s.at - late })) });
    sfx.combo(c.id, false, this.counter, Math.max(0, fx.freeze), this.rate(), rockets, lastAct ? this.boomsOf(lastAct).map((b) => b - late) : [], again > 1 ? again : 0);
  }
  /** Wann die Explosionen dieses Finales kommen, in Sekunden der Kette nach dem Zünden. */
  private boomsOf(m: Extract<Moment, { kind: 'finale' }>): number[] {
    return this.replay!.moments.flatMap((q) => (q.kind === 'boom' && q.act === m.act ? [q.t - m.t] : []));
  }
  /** Alles geplatzt: Der ganze Stromkreis leuchtet einmal vom Funken aus auf, die Stadt darunter geht an. */
  private closeCircuit(): void {
    this.closing = 0;
    this.fx.shadeTo = 0;
    const { fx } = this;
    const { nodes } = this.replay!;
    const wait = this.closeTime() + (this.fast ? 0 : 0.12);
    const colorOf = (n: Node) => (n.q.gold ? this.p.style.gold : this.p.style.kinds[n.q.p.kind]);
    if (this.counter >= GRAND) {
      // Lange Kette: Alles Licht läuft an einem Ort zusammen, ringsum wird es dunkel.
      const { w, h } = this.field;
      const mid = (at: (n: Node) => number, size: number) => clamp(nodes.reduce((sum, n) => sum + at(n), 0) / nodes.length, size * 0.25, size * 0.75);
      const step = Math.max(1, nodes.length / 40);
      const d = wait + (this.jackpot ? JACKPOT * (this.fast ? 0.6 : 1) : 0);
      // Bringt die Kette ein Haus ans Netz, sammelt sich alles dort, und die eine Welle geht von ihm aus.
      const total = quarterTotal(this.g, this.g.quarter);
      const house = this.p.city.spots[(newHouses(this.g.quarter, total, total + this.replay!.chain.strom)[0] ?? 0) - 1];
      const { ox, oy, s } = fx.view;
      const to = house ? { x: (house.x * PIXEL - ox) / s, y: (house.y * PIXEL - oy) / s } : { x: mid((n) => n.q.x, w), y: mid((n) => n.q.y, h) };
      fx.gather = { ...to, t: 0, d, from: Array.from({ length: Math.floor(nodes.length / step) }, (_, i) => nodes[Math.floor(i * step)]!).map((n) => ({ x: n.q.x, y: n.q.y, color: colorOf(n) })) };
      this.lamps.drain(fx.X(fx.gather.x) / PIXEL, fx.Y(fx.gather.y) / PIXEL, d * 0.7);
      fx.shadeTo = 0.85;
    } else {
      for (const n of nodes) fx.lamp(n.q.x, n.q.y, 62, 1, 1, true, colorOf(n));
      this.lamps.flare();
    }
    sfx.circuit(this.counter, wait);
    if (this.jackpot) this.playJackpot(this.jackpot);
  }
  /** Der eine große Jackpot im Run: Alles ist geplatzt, das Bild gehört ihm allein. */
  private playJackpot(strom: number): void {
    const { fx } = this;
    const { style } = this.p;
    fx.blink(0.5, style.gold);
    fx.kick(16);
    fx.banner = { text: txt.jackpot, sub: `+${ui.fmt(strom)} kW`, t: 0, d: JACKPOT + 0.7, color: style.gold };
    fx.coins(this.field.w, this.field.h, [style.gold, style.ink]);
    for (const q of this.replay!.nodes) if (q.q.gold) fx.lamp(q.q.x, q.q.y, 160, 1.4);
    sfx.jackpot();
  }
  private closeTime(): number { return this.fast ? 0.1 : this.counter < 4 ? 0.2 : Math.min(this.counter < GRAND ? 0.6 : 0.8, 0.3 + this.counter * 0.012); }
  /** Der Takt steht schon im Ablauf. Lange Ketten laufen als Ganzes schneller, eine neu entdeckte Kombi langsamer. */
  private rate(): number {
    if (this.fast) return 3.2 * (this.replay?.pace ?? 1);
    return this.debut ? COMBO_LOOKS[this.debut.id].rate(this.fx) : this.replay?.pace ?? 1;
  }

  /** Kette fertig: Der Strom fließt sofort in die Stadt. */
  private payOut(): void {
    const { fx } = this;
    const c = this.replay!.chain;
    const got = c.strom;
    const n = c.length;
    const big = clamp(n / 30, 0.15, 1);
    this.sum += got;
    const before = isQuarterDone(this.g, this.g.quarter);
    const { quarter } = this.g;
    const total = quarterTotal(this.g, quarter);
    const wish = bank(this.g, c);
    for (const h of newHouses(quarter, total, quarterTotal(this.g, quarter))) {
      const gift = giftOf(quarter, h);
      if (gift) this.news.push(txt.giftNews(QUARTERS[quarter].houses[h - 1]!, gift));
    }
    if (wish) {
      this.news.push(txt.wishNews(wish.text, ui.fmt(wish.reward)));
      this.playWish(wish.text, wish.reward);
    }
    fx.banner = null;
    fx.past = [];
    const home = this.home();
    const grand = fx.gather;
    fx.payout = {
      got, n, t: 0, big, low: this.pointer.on && this.pointer.y < this.p.h * 0.55, top: c.cleared ? txt.cleared(Math.round(this.st.clearBonus * 100)) : '',
      to: home, run: null, fly: grand ? 1.1 : 0.7, calm: !!grand,
    };
    sfx.payout(n);
    fx.kick(3 + 9 * big);
    const reach = Math.hypot(this.field.w, this.field.h) * 0.75;
    if (grand) fx.crest(grand.x, grand.y, reach, clamp((n - GRAND) / 50, 0, 1), this.p.style.accent);
    else if (n > 14) fx.blink(0.18 * big, this.p.style.accent);
    if (this.long && !this.fast) this.skips = 0;
    this.replay = null;
    this.debut = null;
    this.wireFade = grand ? 0 : 1;
    fx.shadeTo = 0;
    fx.holes = [];
    this.lamps.drain(home.x / PIXEL, home.y / PIXEL, 0.9);
    // Nach der großen Welle bringt nur die Zahl den Strom nach Hause, Leitungen würden sie stören.
    if (!grand) fx.flow(this.p.city, c.popped.map((q) => ({ x: fx.X(q.x), y: fx.Y(q.y) })), home, Math.min(fx.calm ? 6 : 26, 4 + n), this.p.style.accent);
    this.cityTo = this.progress();
    for (const l of fx.lamps) if (l.hold) { l.hold = false; l.t = 0; l.d = 0.9 + Math.random() * 0.5; }
    if (!before && isQuarterDone(this.g, this.g.quarter)) {
      this.mode = 'win';
      this.settle = 0;
      document.body.classList.add('wait');
    }
    if (sparkBack(this.field, this.st, c.cleared)) {
      this.left++;
      fx.float(txt.freeRide, this.field.w / 2, this.field.h * 0.6, 38, this.p.style.gold, 2.2);
      sfx.back();
    }
    if (this.left) {
      const fresh = refill(this.field, this.st, this.rng);
      const keep = new Set(this.field.ps.map((p) => p.id));
      for (const id of this.looks.keys()) if (!keep.has(id)) this.looks.delete(id);
      this.appear(fresh, gapOf(fresh.length));
      // Nach einer langen Kette bringt die Welle den Nachschub mit: Er fällt erst, wo sie schon war.
      if (grand && !this.fast) for (const q of fresh) this.looks.get(q.id)!.born = this.now + 0.25 + (0.55 * Math.hypot(q.x - grand.x, q.y - grand.y)) / reach;
      // Der Klang sitzt auf dem Aufschlag.
      if (fx.calm) sfx.refill(fresh.length); else sfx.refill(fresh.length, grand && !this.fast ? 0.5 / fresh.length : gapOf(fresh.length), FALL + (grand && !this.fast ? 0.3 : 0));
      this.g.current = { left: this.left, sum: this.sum };
      if (this.mode !== 'win') this.toAim();
    } else {
      this.wasRecord = this.g.best;
      finishRun(this.g, this.sum);
      // Nach dem letzten Funken zählt die Zahl weiter zur Summe des Runs.
      fx.payout.run = { sum: this.sum, label: txt.run(this.g.run - 1), note: this.wasRecord && this.sum > this.wasRecord ? txt.newRecord : '', goal: this.goal() };
      fx.payout.fly = 1.6;
      // Niemand zielt mehr, also steht sie dort, wo das nächste Haus ihr nicht in die Quere kommt.
      fx.payout.low = home.y < this.p.h / 2;
      if (this.mode !== 'win') this.toFlow();
    }
    saveGame(this.g);
  }
  /** Das Haus, in das der Strom gerade fließt, in Bildschirmpixeln. */
  private home(): { x: number; y: number } {
    const s = this.p.city.spots[Math.min(this.houses.length - 1, Math.floor(this.city + 1e-6))]!;
    return { x: s.x * PIXEL, y: s.y * PIXEL };
  }
  /** Wunsch erfüllt: Münzen, Melodie, und auf einer Kreuzung steht ein kleines Andenken. */
  private playWish(text: string, reward: number): void {
    const { fx, p } = this;
    const at = p.city.keepsakes[wishesDone(this.g) - 1];
    ui.tip(txt.wishDone, txt.wishDoneInfo(text, ui.fmt(reward)), 6000);
    sfx.wish();
    if (!at) return;
    const [x, y] = [at.x * PIXEL, at.y * PIXEL];
    fx.shocks.push({ x, y, t: 0, d: 0.7, r: 120, w: 8, screen: true });
    fx.float(txt.thanks, x, y - 30, 30, p.style.gold, 2.2, true);
    this.wishT = 0;
  }
  private toFlow(): void {
    this.mode = 'flow';
    this.settle = 0;
    document.body.classList.add('wait');
  }
  /** Das eigene Viertel leuchtet, und im nächsten war man noch nie: Dorthin geht es weiter. */
  private heading(): QuarterId | undefined {
    const id = nextGoal(this.g);
    return this.midRun || !id || this.g.seen['viertel:' + id] ? undefined : id;
  }
  /** Reicht der Strom nach diesem Run für nichts: der Weg zum nächsten Skill. */
  private goal(): { text: string; from: number; to: number } | null {
    const { g } = this;
    if (this.heading() || Object.keys(SKILLS).some((id) => canBuy(g, id))) return null;
    const next = this.cheapest();
    if (!next) return null;
    const cost = costOf(g, next);
    return { text: txt.toSkill(ui.fmt(cost - g.strom), SKILLS[next]!.name), from: clamp((g.strom - this.sum) / cost, 0, 1), to: clamp(g.strom / cost, 0, 1) };
  }
  private cheapest(): string | undefined {
    return Object.keys(SKILLS).filter((id) => isOpen(this.g, id)).sort((a, b) => costOf(this.g, a) - costOf(this.g, b))[0];
  }
  /** Nach dem Run: Baum zeigen. Gibt es nichts zu kaufen, geht es direkt weiter. */
  private afterRun(): void {
    this.deafUntil = performance.now() + (this.settle >= SKIP ? 400 : 250);
    if (this.heading() || Object.keys(SKILLS).some((id) => canBuy(this.g, id))) return this.openShop();
    const last = this.g.hist[this.g.hist.length - 1] ?? 0;
    const news = this.news.join(' ');
    const next = this.cheapest();
    this.start();
    if (news) return ui.tip(txt.goodNews, news, 7000);
    ui.tip(txt.run(this.g.run), txt.lastRun(ui.fmt(last), last > this.wasRecord) + (next ? ' ' + txt.missingFor(SKILLS[next]!.name, ui.fmt(costOf(this.g, next) - this.g.strom)) : ''), 4500);
  }

  // ---------- Baum ----------
  private opened = -9;
  /** Der Baum schiebt sich gerade erst hoch, dahinter ist die Stadt noch zu sehen. */
  get sliding(): boolean { return this.now - this.opened < 0.4; }
  get midRun(): boolean { return this.left > 0 && !!this.g.current; }
  openShop(): void {
    if (this.mode === 'chain' || this.mode === 'win') return;
    if (this.mode !== 'shop') sfx.openTree();
    this.mode = 'shop';
    muffle(true);
    this.aim = null;
    // Schrift aus dem Spiel würde hinter dem Baum durchscheinen.
    this.fx.payout = this.fx.banner = null;
    this.fx.floats = [];
    this.fest.t = 9;
    document.body.classList.add('wait');
    ui.hideTip();
    ui.cover(true);
    this.opened = this.now;
    this.kasten.show('tree');
    this.showTree();
    this.tree.opened();
  }
  /** Baut den Baum schon mal im Verborgenen auf, damit er beim ersten Öffnen nicht hakt. */
  warm(): void { if (this.mode === 'title' || this.mode === 'aim') this.showTree(); }
  private showTree(hit: string | null = null): void {
    const { g, midRun } = this;
    const last = g.hist[g.hist.length - 1] ?? 0;
    const previous = g.hist[g.hist.length - 2] ?? 0;
    const move = this.heading();
    const news = midRun ? '' : this.news.join(' ');
    const sub = news ? news + (move ? ` ${says(move, txt.nowOpen)}.` : '') : move ? `${says(this.g.quarter, txt.shines)}. ${says(move, txt.nowOpen)}.`
      : midRun ? txt.nextRunOnly
        : !previous ? txt.firstPower
          : last > this.wasRecord ? (last >= 1.5 * previous ? txt.recordTimes(num(last / previous, 1)) : txt.record)
            : txt.best(ui.fmt(g.best));
    this.tree.render(g, { title: midRun || !g.hist.length ? txt.page.tree : ui.fmt(last) + ' kW', sub, midRun, ...(move ? { move } : {}) }, hit);
    this.kasten.render(g, QUARTER_IDS.some((id) => QUARTERS[id].after && isQuarterOpen(g, id)), midRun);
  }
  private buySkill(id: string): boolean {
    if (this.mode !== 'shop') return false;
    const own = { ...this.g.own };
    if (!buy(this.g, id)) { sfx.deny(); return false; }
    this.before ??= own;
    saveGame(this.g);
    const level = this.g.own[id] ?? 1;
    const max = maxLevel(id);
    sfx.buy(level, max, level >= max || !!SKILLS[id]?.unlocks || !!SKILLS[id]?.switch, SKILLS[id]?.unlocks);
    this.fx.blink(0.18, this.p.style.accent);
    this.showTree(id);
    return true;
  }
  /** Umgesteckt oder neu gemischt. Gilt ab dem nächsten Run. */
  private rewire(ok: boolean): void {
    if (!ok) { sfx.deny(); return; }
    saveGame(this.g);
    sfx.plug();
    this.showTree();
  }
  /** Wechselt das Viertel und startet dort. */
  private goTo(id: QuarterId): void {
    if (this.midRun || !travel(this.g, id)) return;
    saveGame(this.g);
    this.start();
    // Die erste Ankunft hat ihren eigenen Klang.
    if (!this.arrival.first || this.arrival.t > 0) sfx.travel();
  }
  closeShop(): void {
    if (this.mode !== 'shop') return;
    if (this.midRun) { sfx.closeTree(); return this.toAim(); }
    const move = this.heading();
    if (move) this.goTo(move);
    else this.start();
  }
  replaceGame(g: GameState): void {
    this.g = g;
    collectIdle(g, Date.now());
    this.wasRecord = g.best;
    saveGame(g);
    this.start();
    this.showCity();
  }
  reset(): void { this.replaceGame(newGame()); }

  // ---------- Zeit ----------
  update(dt: number): void {
    const { fx } = this;
    this.now += dt;
    const frozen = fx.freeze > 0;
    const cd = frozen ? 0 : dt * this.rate();
    if (this.mode === 'chain' && this.replay) {
      this.chainTime += cd;
      const { moments, end } = this.replay;
      while (this.nextMoment < moments.length && moments[this.nextMoment]!.t <= this.chainTime) this.play(moments[this.nextMoment++]!);
      if (this.closing >= 0) {
        this.closing += dt;
        if (this.closing > this.closeTime() + (this.fast ? 0 : 0.12) + (this.jackpot ? JACKPOT * (this.fast ? 0.6 : 1) : 0)) this.payOut();
      } else if (this.nextMoment >= moments.length && this.chainTime > end + 0.08 && fx.freeze <= 0) this.closeCircuit();
    } else if (this.wires.length) {
      this.wireFade -= dt * 3;
      if (this.wireFade <= 0) this.wires = [];
    }
    if (this.mode === 'flow') {
      this.settle += dt;
      if (!fx.payout || fx.payout.t > fx.payout.fly + FLY - LIGHTS_OUT) {
        if (!this.out) sfx.lightsOut(LIGHTS_OUT);
        this.out = Math.min(1, this.out + dt / LIGHTS_OUT);
      }
      // Ein neues Haus bekommt seinen Auftritt, bevor der Baum es verdeckt.
      const busy = this.fest.t < FEST || Math.floor(this.cityTo + 1e-6) > Math.floor(this.city + 1e-6);
      if (!fx.payout && this.out >= 1 && (!busy || this.settle >= SKIP)) this.afterRun();
    } else if (this.mode === 'arrive') {
      if ((this.arrival.t += dt) >= this.arrival.d) {
        for (const l of this.looks.values()) l.born = Math.min(l.born, this.now + 0.3);
        fx.shade = 0;
        this.toAim();
        const { name, rule } = QUARTERS[this.g.quarter];
        if (this.arrival.first && rule) ui.tip(name, rule, 9000);
      }
    } else if (this.mode === 'win') {
      this.settle += dt;
      if (this.settle > WIN_TIME) { if (this.left) this.toAim(); else this.toFlow(); }
    }
    if (this.mode === 'title') this.title.t += dt;
    this.lightCity(dt);
    // Fließt Strom zum Haus, gehen die Laternen am Weg mit an.
    for (const q of fx.pulses) if (q.t > 0) { const [x, y] = along(q.path, ease(q.t / q.d)); this.lamps.spark(x / PIXEL, y / PIXEL, 14, 0.35); }
    this.lamps.update(dt);
    const pay = fx.payout;
    const was = pay?.t ?? 0;
    fx.update(dt, cd);
    if (pay) this.hearPayout(pay, was);
    if (this.mode === 'aim' && this.counter && !this.wires.length && !fx.payout) this.counter = 0;
    const target = this.sum + (this.closing >= 0 && this.replay ? this.replay.chain.strom : this.replay ? this.earned : 0);
    this.shown = target < this.shown ? target : target - this.shown < 1 ? target : this.shown + (target - this.shown) * Math.min(1, dt * 22);
    ui.hud(this.shown, this.left, this.st.sparks);
    ui.nextHouse(this.city, this.g);
    this.wake += dt;
    this.wishT += dt;
    this.gold.t += dt;
    this.fest.t += dt;
    if (this.mode !== 'chain') ui.wish(this.g);
    if ((this.idleTick += dt) >= 1) {
      this.idleTick = 0;
      if (collectIdle(this.g, Date.now()) && this.mode === 'shop') this.showTree();
    }
  }
  /** Klänge zur Zahl: Sie rastet ein, zählt nach dem letzten Funken weiter zur Summe und kommt im Haus an. */
  private hearPayout(pay: Payout, was: number): void {
    const now = (t: number) => was < t && pay.t >= t;
    if (now(COUNT)) sfx.locked(pay.n);
    if (pay.run && now(TOTAL)) sfx.count(COUNT, 5);
    if (pay.run && now(TOTAL + COUNT)) sfx.total(!!pay.run.note);
    if (now(pay.fly + FLY)) sfx.land(pay.big);
  }
  private lightCity(dt: number): void {
    const { fx, p } = this;
    if (this.cityTo > this.city && !fx.pulses.some((q) => q.t < q.d * 0.9)) {
      const was = this.city;
      this.city = Math.min(this.cityTo, was + dt * Math.max(0.5, (this.cityTo - was) * 2.4));
      if (Math.floor(was * 12) !== Math.floor(this.city * 12)) sfx.windows(Math.floor(this.city * 12));
      const i = Math.floor(was + 1e-6);
      if (Math.floor(this.city + 1e-6) > i) {
        const s = p.city.spots[i]!;
        const x = s.x * PIXEL;
        const y = s.y * PIXEL;
        const all = this.city >= this.houses.length;
        sfx.house(i, this.houses.length);
        sfx.cityLevel(this.city / this.houses.length);
        // Der Block wird taghell, das Haus springt an, sein Licht läuft los. Der Name steht groß daneben.
        this.fest = { i, t: 0 };
        this.born[i] = this.now;
        // Erst der Einschlag über das ganze Bild, dann läuft das Licht durch die Straßen.
        if (!fx.calm) fx.strikes.push({ x: (x - fx.view.ox) / fx.view.s, y: (y - fx.view.oy) / fx.view.s, t: 0, d: 0.5, r: 260, color: p.style.accent });
        fx.shocks.push({ x, y, t: 0, d: 0.45, r: 90, w: 8, screen: true });
        // Läuft schon die große Welle einer langen Kette, bleibt es bei der einen.
        if (!fx.tide) fx.shocks.push({ x, y, t: -0.05, d: 0.7, r: Math.hypot(p.w, p.h) * 0.8, w: 18, screen: true });
        if (this.mode !== 'chain') fx.kick(5);
        const gift = giftOf(this.g.quarter, i + 1);
        if (gift && this.mode !== 'shop') ui.tip(txt.gift(this.houses[i]!), txt.giftInfo(gift), 6000);
        if (all) this.winMoment();
      }
    }
    this.reach.forEach((r, i) => {
      const to = this.city >= i + 1 - 1e-6 ? 1 : 0;
      this.reach[i] = to > r ? Math.min(1, r + dt / SPREAD) : to;
      // Das Licht läuft vom Haus durch die Straßen, und an seiner Spitze springt Laterne für Laterne an.
      if (to > r) this.lamps.touch(this.districts.passed(i, r, this.reach[i]!), 0.7);
    });
    // Zum Jubel ziehen sich die Flächen der Feldregel zurück, sie lägen sonst über der Stadt.
    this.pools = clamp(this.pools + (this.mode === 'win' ? -dt : dt) / 0.6, 0, 1);
    if (this.winT >= 0) {
      const was = this.winT;
      this.winT += dt;
      // Ist das letzte Haus hell, läuft Strom von dort durch die ganze Stadt, und jedes Haus grüßt, wenn er vorbeikommt.
      const { city } = this.p;
      const from = city.spots[this.houses.length - 1]!;
      city.spots.forEach((s, i) => { const at = SPREAD + SURGE * (Math.hypot(s.x - from.x, s.y - from.y) / this.surgeEnd()); if (was < at && this.winT >= at && i < this.houses.length - 1) this.born[i] = this.now; });
    }
    this.checkEnding();
  }
  /** So weit läuft der Lichtring am Schluss, in Stadtpixeln: bis in die fernste Ecke. */
  private surgeEnd(): number {
    const { city } = this.p;
    const s = city.spots[this.houses.length - 1]!;
    return Math.hypot(Math.max(s.x, city.w - s.x), Math.max(s.y, city.h - s.y));
  }
  /** Alles leuchtet: einmal das große Ende zeigen, nach dem Jubel oder beim nächsten Start. */
  private checkEnding(): void {
    const { g, winT } = this;
    if (g.seen[END] || nextQuarter(g.quarter) || this.city < this.houses.length || this.mode === 'chain') return;
    if (winT < 0 ? this.mode !== 'aim' : winT < 5) return;
    g.seen[END] = 1;
    this.onEnding();
  }
  private winMoment(): void {
    const { fx, p } = this;
    const next = nextQuarter(this.g.quarter);
    this.winT = 0;
    this.settle = 0;
    fx.payout = null;
    fx.floats = [];
    fx.blink(0.5, p.style.accent);
    fx.kick(18);
    fx.banner = { text: says(this.g.quarter, txt.shines), sub: next ? says(next, txt.nowOpen) : DEMO ? txt.demo.done : txt.allOnline, t: -SPREAD, d: WIN_TIME - SPREAD - 0.6, color: p.style.gold };
    sfx.win();
  }

  // ---------- Bild ----------
  draw(): void {
    const { fx, p, field: f, now } = this;
    const { X, Y, view } = fx;
    const { style } = p;
    const u = clamp(Math.min(p.w / 900, p.h / 600), 0.62, 1.15);
    p.begin();
    // Zahlen auf dem Feld, etwa am Reaktorkern, stünden auf dem Startbildschirm hinter dem Namen.
    p.text.node.visible = this.mode !== 'title';

    // Stadt: Dauerlicht um fertige Häuser, einzelne Fenster beim nächsten.
    if (this.drawnCity !== p.city) { this.drawnCity = p.city; this.routes.clear(); }
    this.districts.update(p.city, this.reach.slice(0, p.city.spots.length));
    this.districts.draw(p);
    // Was als Nächstes angeht, wird in ruhigen Bildern vorbereitet, eins nach dem anderen.
    if (this.mode !== 'chain') this.districts.prepare();
    // Erst wenn das ganze Viertel am Netz ist, gehen auch die Ecken dazwischen an.
    if (fx.rush) {
      const k = fx.rush.t / fx.rush.d;
      this.districts.surge(p, X(fx.rush.x) / PIXEL, Y(fx.rush.y) / PIXEL, (Math.hypot(p.city.w, p.city.h) / 2) * (1 - (1 - k) ** 2) + 80 * k, fx.rush.color, 60 + 90 * k, fx.rush.a);
    }
    if (this.districts.whole) {
      const last = p.city.spots[this.houses.length - 1]!;
      const run = this.winT < 0 ? 1 : clamp((this.winT - SPREAD) / SURGE, 0, 1);
      if (run > 0) p.keep(last.x, last.y, Math.hypot(p.city.w, p.city.h) * 2.4 * run);
      if (run > 0 && run < 1) this.districts.surge(p, last.x, last.y, this.surgeEnd() * run, p.style.gold);
    }
    // Nur auf dem Startbildschirm: was vor dem Ausfall noch hell war.
    const powered = this.reach.map((_, i) => this.powered(i));
    p.city.spots.forEach((s, i) => { if (powered[i]) p.keep(s.x, s.y, 14 + p.city.reach * GLOW); });
    if (powered.length && powered.every(Boolean)) p.keep(p.city.w / 2, p.city.h / 2, Math.hypot(p.city.w, p.city.h) * 1.3);
    p.windows(p.city.windows.map((w, i) => (powered[i] ? w.length : this.districts.windows(i, clamp(this.city - i, 0, 1)))));
    // Beim großen Moment leuchtet die Stadt kurz voll auf und bleibt dann gedimmt.
    // Ein Blitz hebt nur das Licht, das schon da ist. Die Nacht bleibt schwarz.
    p.keepAlpha = 0.6 * Math.min(0.6, fx.seen.flash) + (this.winT < 0 ? LIT : LIT + (1 - LIT) * clamp(this.winT * 1.5, 0, 1) * clamp((WIN_TIME - this.winT) / 1.2, 0, 1));
    p.time = fx.calm ? 0 : now;
    this.lamps.use(p.city);
    this.lamps.draw(p);
    this.drawLife();
    this.drawCars();
    this.drawStarts();
    p.look.life?.(p, { lit: this.city, now: fx.calm ? 0 : now, on: (x, y) => this.litAt(x, y), shine: (x, y) => this.districts.lit(x, y) });
    this.drawKeepsakes();
    if (this.mode === 'title') this.drawTitle(u);
    else if (this.city < this.houses.length - 1e-6) this.drawTarget();

    const a = this.takeAim();
    this.lapse = clamp(now - this.drawn, 0, 0.1);
    this.watchSpeed();
    this.drawn = now;
    if (a?.chain.length) this.aimedAt = now;
    (this.replay ? this.zones : f.zones).forEach((zone, i) => p.look.zone?.(p, { zone, soon: a?.chain.zones[i], x: X(zone.x), y: Y(zone.y), r: zone.r * view.s * ease(this.pools), scale: view.s, now: fx.calm ? 0 : now, power: p.look.pools ? currentIn(fx, zone, now) : 0 }));
    p.water.frame(now, fx);
    drawBolts(p, fx);
    fx.drawLights();
    // Ankunft: Ein Licht läuft einmal über die Stadt und geht wieder aus. So wird sie aussehen.
    const land = this.mode === 'arrive' ? this.arrival.t / this.arrival.d : 1;
    if (land < 1 && this.arrival.first) p.light(p.w / 2, p.h / 2, Math.hypot(p.w, p.h) * 0.75 * Math.sin(Math.PI * clamp(land * 1.15, 0, 1)));
    if (a) {
      // Erst fließt der Strom der letzten Kette ab, dann kommen die blassen Leitungen der Vorschau.
      if (!fx.payout || fx.payout.t > 0.6) {
        const beat = (now * 0.8) % 1;
        for (const { path, to } of a.wires) {
          // Die Leitung kommt und geht mit der Markierung an ihrem Ende.
          const on = this.looks.get(to)?.pick ?? 0;
          if (on < 0.05) continue;
          p.wire(path, 1, [[6, style.outline, 0.4 * on], [2, style.ink, 0.6 * on]]);
          // Kleine Funken laufen die Leitungen ab. So sieht man, was was auslöst.
          if (fx.calm) continue;
          const at = along(path, beat);
          p.fx.dot(at[0], at[1], 4, style.accent, on);
        }
      }
      // Bekannte Kombis: Wer zusammengehört, ist in ihrer Farbe verbunden.
      for (const c of a.chain.ran.slice(0, PAIRS)) {
        const { color } = COMBO_LOOKS[c.id];
        for (const q of c.group ?? []) {
          const [x0, y0, x1, y1] = [X(q.homeX), Y(q.homeY), X(c.x), Y(c.y)];
          const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 10);
          for (let i = 1; i <= n; i++) p.fx.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 4, color, 0.9);
        }
      }
      if (this.deep.aim !== a) {
        const early = new Set(this.early(a.chain));
        this.deep = { aim: a, at: new Set(f.ps.length > CROWD ? a.chain.popped.filter((q) => !early.has(q)).map((q) => q.x + '|' + q.y) : []) };
      }
      for (const m of a.chain.said) {
        const d = m.data as { x?: number; y?: number; from?: { x: number; y: number } } | undefined;
        const at = d?.from ?? d;
        if (!this.deep.at.has(at?.x + '|' + at?.y)) SPECIAL_LOOKS[m.name]?.hint?.(p, fx, m.data);
      }
      // Was die Kette neu ins Feld legt, ist als vier leere Ecken zu sehen.
      for (const { p: q } of a.chain.spawned) p.corners(p.fx, X(q.x), Y(q.y), 11 * Math.max(0.6, view.s), 2, style.kinds.n, 0.6);
    }
    this.drawCircuit();
    fx.drawWires();
    this.drawFest(u);
    if (this.replay) { const ps = this.stage.filter((q) => !this.gone.has(q.id)); for (const q of ps) this.drawParticle(q, null, ps); }
    else if (this.mode !== 'win' && this.mode !== 'title') for (const q of f.ps) this.drawParticle(q, a, f.ps);
    if (this.replay) for (const { c, start, said } of this.solos) {
      const look = COMBO_LOOKS[c.id];
      if (this.chainTime - start < (look.length ?? 2)) this.tinted(look, () => look.draw!(p, { combo: c, x: X(c.x), y: Y(c.y), scale: view.s, t: this.chainTime - start, now, fx, said }));
    }
    if (this.replay) for (const m of this.shows) {
      const k = (this.chainTime - m.t) / m.time;
      const look = SPECIAL_LOOKS[m.name]!;
      if (k < 1 || look.hold) look.draw!(p, fx, m.data, Math.min(1, k));
    }
    fx.draw(now, u, this.chainTime, RULES.holeDelay);
    // Der Zähler sitzt oben am Rand und verdeckt keine Leitung.
    const tall = 56 + 64 * (1 - Math.exp(-this.counter / 30));
    if (this.replay && this.counter > 1) p.text.put(String(this.counter), p.w / 2, 46 * u, tall * u * (1 + fx.punch * 0.14), style.accent);
    // Der Zähler wächst mit der Kette, die Zeile darunter weicht ihm aus.
    if (this.replay && this.gold.n > 2) p.text.put(txt.goldRow(this.gold.n, ui.fmt(this.gold.sum)), p.w / 2, Math.max(104, 74 + tall * 0.4) * u, 30 * u * (1 + 0.35 * clamp(1 - this.gold.t * 6, 0, 1)), style.gold, 1);
    this.drawPayout(u);
    if (this.mode === 'arrive' && this.arrival.first) this.drawArrival(u);
    this.drawBanner(u);
    this.drawLineup(u);
    // Eine große Zahl nach der anderen: Erst wenn die Auszahlung wegfliegt, kommt die neue Vorschau.
    if (a) this.drawAim(a, u, this.wake > 0.35 && (!fx.payout || fx.payout.t > fx.payout.fly));

    const sh = fx.shake;
    // Zielt gerade niemand, rückt die Kamera dem neuen Haus entgegen und danach wieder zurück.
    const near = this.closeUp();
    const lens = 1 + near;
    const star = p.city.spots[Math.max(0, this.fest.i)]!;
    p.end({
      x: (p.w / 2 - star.x * PIXEL) * near + (sh ? (Math.random() - 0.5) * sh : 0), y: (p.h / 2 - star.y * PIXEL) * near + (sh ? (Math.random() - 0.5) * sh : 0),
      zoom: lens + fx.zoom + sh * 0.0012 + (fx.calm ? 0 : this.mode === 'title' ? NEAR : (this.arrival.soft ? NEAR : 0.35) * (1 - ease(land * 1.4))), shade: Math.max(fx.seen.shade * HUSH, this.arrival.soft ? 0 : 1 - land * 4, land < 1 && this.arrival.first ? 0.35 : 0), flash: fx.seen.flash, flashColor: fx.flashColor,
    });
  }
  /** Startbildschirm: Der Schriftzug wirft Licht auf die Dächer, die Maus ist eine Taschenlampe. */
  private drawTitle(u: number): void {
    const { p, title, pointer } = this;
    const { t, first } = title;
    if (first && t < OUTAGE) p.city.spots.forEach((s, i) => { if (this.powered(i)) this.lamps.spark(s.x, s.y, p.city.reach, 0.05); });
    const on = clamp((t - OUTAGE) / 0.9, 0, 1);
    if (!on) return;
    const near = this.fx.calm ? 1 : 1 + NEAR;
    const glow = (x: number, y: number, r: number) => p.light(p.w / 2 + (x - p.w / 2) / near, p.h / 2 + (y - p.h / 2) / near, r * ease(on));
    const { sign } = this;
    for (let i = 0; i < 9; i++) glow(sign.x + sign.w * (i / 8 - 0.5) * 0.92, sign.y, sign.w * 0.09);
    if (!pointer.on) return;
    title.x += (pointer.x - title.x) * 0.16;
    title.y += (pointer.y - title.y) * 0.16;
    glow(title.x, title.y, 170 * u);
  }
  /** Neues Haus: Der Block ist taghell, die Fenster springen Reihe für Reihe an, daneben steht der Name. */
  private drawFest(u: number): void {
    const { p } = this;
    const { i, t } = this.fest;
    p.sign = null;
    if (i < 0 || t > FEST) return;
    const s = p.city.spots[i]!;
    const [x, y] = [s.x * PIXEL, s.y * PIXEL];
    p.light(x, y, Math.max(s.w, s.h) * PIXEL * 2.3 * ease(t / 0.18) * clamp((FEST - t) / 0.8, 0, 1));
    // Der neue Stadtteil ist im ersten Moment überhell und beruhigt sich dann. Dunkler als danach wird er nie.
    if (t < 1.3) this.districts.blaze(p, i, this.reach[i]!, (this.fx.calm ? 0.5 : 1) * (1 - t / 1.3));
    const lights = p.city.windows[i]!.slice(0, p.city.own[i]);
    const top = Math.min(...lights.map((w) => w.y));
    const high = Math.max(1, Math.max(...lights.map((w) => w.y)) - top);
    for (const w of lights) {
      const k = t / 0.45 - (1 - (w.y - top) / high);
      if (k > 0 && k < 0.7) p.fx.rect(w.x * PIXEL - 1, w.y * PIXEL - 1, 6, 6, '#ffffff', 1 - k / 0.7);
    }
    // Der Name steht auf der Seite, auf der mehr Platz ist.
    const size = 62 * u * (t < 0.12 ? 1.6 - t * 5 : 1);
    // Beim letzten Haus sagt das große Banner alles.
    if (i === this.houses.length - 1) return;
    // Unten links steht der Hinweis, darüber ist Platz.
    const at = clamp(y, 90 * u, x < p.w * 0.35 ? p.h * 0.69 : p.h - 70 * u);
    // Die Schrift wächst nicht mit der Kamera, sie bleibt neben dem Haus stehen.
    const z = 1 / (1 + this.closeUp());
    const label = p.text.put(this.houses[i]!, x, at, size, p.style.accent, (FEST - t) / 0.4);
    label.x = x + (x < p.w / 2 ? 1 : -1) * (label.width / 2 + 56 + s.w * PIXEL * (1 / z - 1));
    p.inside(label);
    const sub = p.text.put(txt.online, label.x, at + size * 0.62, 26 * u, p.style.ink, (FEST - t) / 0.4);
    p.inside(sub);
    for (const q of [label, sub]) { q.position.set(x + (q.x - x) * z, y + (q.y - y) * z); q.scale.set(q.scale.x * z); }
    p.sign = { x: label.x, y: (label.y + sub.y) / 2, w: label.width, h: label.height + sub.height };
  }
  /** Wie nah die Kamera am neuen Haus ist, 0 = ganze Stadt. Beim Zielen bleibt sie stehen, sonst träfe man daneben. */
  private closeUp(): number {
    const { t } = this.fest;
    if (this.fx.calm || t > FEST || (this.mode !== 'flow' && this.mode !== 'win')) return 0;
    const k = clamp(t / 0.35, 0, 1) * clamp((FEST - t) / 1.1, 0, 1);
    return 0.45 * k * k * (3 - 2 * k);
  }
  private drawKeepsakes(): void {
    const n = wishesDone(this.g);
    this.p.city.keepsakes.slice(0, n).forEach((at, i) => {
      const tex = this.p.keepsakes[i];
      if (!tex) return;
      const grow = i === n - 1 ? clamp(this.wishT * 3, 0, 1) * (1 + 0.6 * Math.max(0, 1 - this.wishT * 1.4)) : 1;
      const [w, h] = [tex.width * PIXEL * grow, tex.height * PIXEL * grow];
      this.p.cars.put(tex, Math.round(at.x * PIXEL - w / 2), Math.round(at.y * PIXEL - h / 2), w, h);
    });
  }
  /** Helle Stadtteile leben: In den Fenstern geht Licht aus und an, und ab und zu läuft Strom durch die Straßen. */
  private drawLife(): void {
    const { p, now } = this;
    const { city, cars } = p;
    this.reach.forEach((r, i) => {
      if (r < 1) return;
      const all = city.windows[i]!;
      for (let j = 0; j < 9; j++) {
        // Jeder Platz sucht sich alle paar Sekunden ein anderes Fenster.
        const turn = now / (2.6 + j * 0.45) + i * 0.37 + j * 0.61;
        const w = all[(Math.floor(turn) * 7919 + i * 131 + j * 977) % all.length];
        if (!w) continue;
        const k = turn % 1;
        if (j % 3) cars.rect(w.x * PIXEL, w.y * PIXEL, 2 * PIXEL, 2 * PIXEL, '#160d26', k < 0.75 ? 0.9 : 0);
        else if (k < 0.5) cars.rect(w.x * PIXEL, w.y * PIXEL, 2 * PIXEL, 2 * PIXEL, '#fff6d8', 1);
      }
    });
    if (this.fx.calm) return;
    for (let i = 0; i < 9; i++) {
      const run = now * (70 + i * 7) + i * 331;
      const turn = 460;
      const lane = city.runs[(Math.floor(run / turn) * 5 + i * 3) % city.runs.length];
      if (!lane) break;
      const { vertical, at: line, from, to } = lane;
      const head = i % 3 ? from + (run % turn) : to - (run % turn);
      for (let j = 0; j < 12; j++) {
        const q = head - j * 2 * (i % 3 ? 1 : -1);
        if (q < from || q > to) continue;
        const [x, y] = vertical ? [line, q] : [q, line];
        if (this.litAt(x, y)) cars.rect(Math.round(x) * PIXEL, Math.round(y) * PIXEL, j < 2 ? 2 * PIXEL : PIXEL, j < 2 ? 2 * PIXEL : PIXEL, j < 2 ? '#ffffff' : p.style.ink, 0.9 - j * 0.07);
      }
    }
  }
  /** Liegt dieser Stadtpixel in einem hellen Stadtteil? Nur dort lebt etwas. */
  private litAt(x: number, y: number): boolean { return this.districts.lit(x, y) > 0.5; }
  /** Verkehr und Leute auf den hellen Straßen. Wo es dunkel ist, fährt und geht niemand. */
  private drawCars(): void {
    const { city } = this.p;
    if (this.city < 0.9) return;
    const { now } = this;
    city.cars.forEach((c, i) => {
      const { x, y, flat, ahead } = carAt(c, now);
      const k = this.districts.lit(x, y);
      if (k > 0.3) wagon(this.p, x + 1, y + 1, flat, ahead ? 1 : -1, PAINT[i % PAINT.length]!, i % 9 === 0 ? 6 : 4, k);
    });
    // Auf den Gehwegen geht man links und rechts, und mancher bleibt vor einem Schaufenster stehen.
    const n = Math.min(170, city.runs.length * 7);
    for (let i = 0; i < n; i++) {
      const lane = city.runs[i % city.runs.length]!;
      const len = lane.to - lane.from;
      const walk = ((i * 0.618) % 1) * 997 + now * (2.2 + (i % 5) * 0.5) + 3 * Math.sin(now * 0.35 + i);
      const q = lane.from + (i % 2 ? walk % len : len - (walk % len));
      const side = lane.at + (i % 4 < 2 ? -1 : 1) * (Math.ceil(lane.size / 2) + 1);
      const [x, y] = lane.vertical ? [side, q] : [q, side];
      const k = this.districts.lit(x, y);
      if (k > 0.5) walker(this.p, x, y, i, k);
    }
  }
  /** Die Häuser am Netz: Ein neues springt an, die anderen gehen ihrem Alltag nach. */
  private drawStarts(): void {
    const { p, now, fx } = this;
    p.look.starts.forEach((start, i) => {
      if (!this.reach[i]) return;
      const spot = p.city.spots[i]!;
      const own = p.city.windows[i]!.slice(0, p.city.own[i]);
      // Die Fassade reicht so weit, wie das Haus Fenster hat.
      const left = Math.min(spot.x - spot.w * 0.6, ...own.map((q) => q.x));
      const right = Math.max(spot.x + spot.w * 0.6, ...own.map((q) => q.x + 2));
      const top = Math.min(spot.y - spot.h * 0.6, ...own.map((q) => q.y - 3));
      const foot = Math.max(spot.y + spot.h * 0.6, ...own.map((q) => q.y + 2));
      const t = now - (this.born[i] ?? -99);
      const party = this.winT >= 0 && this.winT < WIN_TIME && !start.does.includes('party');
      perform(party ? { ...start, does: [...start.does, 'party'] } : start, {
        p, i, x: left, y: top, w: right - left, h: foot - top, t, now: fx.calm ? 0 : now, calm: fx.calm, color: start.color ?? p.style.accent,
        route: (pick) => {
          const key = `${i},${pick.toFixed(4)}`;
          let way = this.routes.get(key);
          if (!way) this.routes.set(key, (way = this.districts.route(i, pick)));
          return way;
        },
      });
    });
  }
  /** Klammern um das Haus, das als Nächstes ans Netz geht. */
  private drawTarget(): void {
    const s = this.p.city.spots[Math.floor(this.city + 1e-6)]!;
    const z = Math.round((3 * Math.sin(this.now * 4)) / 2) * 2;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const x = Math.round(s.x + i * s.w) * PIXEL + i * z;
      const y = Math.round(s.y + j * s.h) * PIXEL + j * z;
      this.p.cars.rect(i > 0 ? x - 10 : x, y, 12, 2, this.p.style.accent, 0.8);
      this.p.cars.rect(x, j > 0 ? y - 10 : y, 2, 12, this.p.style.accent, 0.8);
    }
  }
  /**
   * Die Kette als Stromkreis. Nur die laufende Welle ist hell und dick, die vorige noch deutlich,
   * alles davor eine ruhige dunkle Leiterbahn. Am Ende leuchtet der ganze Kreis vom Funken aus auf.
   */
  private drawCircuit(): void {
    const { p, fx, chainTime: t } = this;
    const { accent, outline } = p.style;
    const fade = fx.gather ? 1 - (fx.gather.t / fx.gather.d) ** 2 : this.replay ? 1 : clamp(this.wireFade, 0, 1);
    const last = this.wires.reduce((m, w) => Math.max(m, w.node.hit), 0.01);
    const sweep = this.closing < 0 ? (this.replay ? -1 : 2) : this.closing / this.closeTime();
    const open = this.wires.filter((w) => w.node.start <= t || sweep >= 0);
    const old = open.filter((w) => t - w.node.hit > 0.3 && sweep < 0);
    const lit = open.filter((w) => !old.includes(w));
    const pad = (x: number, y: number, size: number, color: string, a: number) => { p.wires.dot(x, y, size + 6, outline, a); p.wires.dot(x, y, size, color, a); };
    // Die letzten zwei Wellen bleiben stehen, ältere treten zurück. Zum Schluss kommen alle wieder.
    const faint = (node: Node) => clamp(1 - (t - node.hit - 0.8) / 0.4, 0.25, 1);
    for (const w of old) {
      // Nebentreffer verschwinden ganz, sobald ihre Welle vorbei ist.
      if (!w.main) { const a = 0.6 * clamp(1 - (t - w.node.hit - 0.3) / 0.4, 0, 1); if (a) p.wire(w.path, 1, [[2, TRACE, a]]); continue; }
      p.wire(w.path, 1, [[8, outline, 0.8 * faint(w.node)], [4, TRACE, faint(w.node)]]);
    }
    for (const { path, node, main } of old) { if (node.q.from.pulled || !main) continue; const e = path[path.length - 1]!; pad(e[0], e[1], 8, TRACE, faint(node)); }
    for (const { path, node, main, fly } of lit) {
      const on = sweep < 0 ? 1 : clamp((sweep * 1.3 - node.hit / last) * 5, 0, 1);
      const k = sweep < 0 ? clamp((t - node.start) / ((node.hit - node.start) * (node.q.from.pulled ? 0.5 : 1)), 0, 1) : 1;
      // Der Strom hat die Farbe von dem, der ihn losgeschickt hat.
      const from0 = node.parent && 'q' in node.parent ? node.parent.q : null;
      const tone = !from0 ? accent : from0.gold ? p.style.gold : p.style.kinds[from0.p.kind];
      const color = on > 0.5 ? tone : TRACE;
      if (fly && sweep < 0) { if (k >= 1) pad(...path[path.length - 1]!, 8, '#ffffff', fade); continue; }
      if (!main) {
        p.wire(path, k, [[6, outline, 0.7 * fade], [2, color, fade]]);
        const [x, y] = along(path, k);
        if (sweep < 0) p.fxGlow.dot(x, y, 6, '#ffffff', k < 1 ? 1 : 0.6);
        continue;
      }
      const size = on > 0.5 ? 8 : 4;
      p.wire(path, k, [[size + 6, outline, 0.9 * fade]]);
      p.wire(path, k, [[size, color, fade], [on > 0.5 ? 4 : 0, '#ffffff', fade]]);
      const [from, to] = [path[0]!, path[path.length - 1]!];
      pad(from[0], from[1], size + 4, color, fade);
      if (k >= 1) pad(to[0], to[1], size + 4, '#ffffff', fade);
      else { const [x, y] = along(path, k); p.addHalo(p.fxGlow, tone, x, y, 40, 1); p.fxGlow.dot(x, y, 14, '#ffffff', 1); p.light(x, y, 48, tone); }
    }
  }
  private drawParticle(q: Particle, a: Aim | null, ps: readonly Particle[]): void {
    const { fx, p, now } = this;
    const look = this.looks.get(q.id)!;
    const age = (now - look.born) / FALL;
    if (age <= 0) return;
    // Nachschub fällt von oben in die Stadt: erst groß und hoch, dann schlägt er auf.
    const high = look.drop && age < 1 ? 1 - age * age : 0;
    let grow = look.drop ? 1 + high * 0.9 : age >= 1 ? 1 : 1 + Math.sin(age * Math.PI) * 0.35 - (1 - age) ** 2;
    if (look.drop && age >= 1) {
      look.drop = false;
      if (look.extra) { fx.ring(q.x, q.y, 46, 0.45, '#7dff9a', 5); look.extra = false; }
      else if (ps.length <= CROWD) fx.ring(q.x, q.y, 20, 0.22, p.style.kinds[q.kind], 3);
    }
    if (this.out > 0) {
      const home = this.home();
      const far = Math.hypot(fx.X(q.x) - home.x, fx.Y(q.y) - home.y) / Math.hypot(p.w, p.h);
      grow *= 1 - ease(clamp((this.out - 0.7 * (1 - far)) / 0.3, 0, 1));
    }
    if (grow <= 0.02) return;
    let x = q.x;
    let y = q.y + (fx.calm ? 0 : Math.sin(now * 1.3 + look.phase) * 2);
    if (look.from && age < 1) {
      const k = ease(age);
      x = look.from.x + (x - look.from.x) * k;
      y = look.from.y + (y - look.from.y) * k;
    }
    const node = this.replay ? this.byId.get(q.id)?.find((n) => n.hit > this.chainTime) : undefined;
    // In der Kette zählen nur die Teilchen, die noch drankommen. Was eine Kombi holt, bleibt geheim, bis sie zündet.
    const playing = !this.replay || (!!node && node.act <= this.act);
    let hit = !!a?.hits.has(q.id);
    if (node && playing && this.chainTime >= node.start) {
      hit = true;
      const k = clamp((this.chainTime - node.start) / (node.hit - node.start), 0, 1);
      if (node.q.from.pulled) {
        const hole = node.q.from.source === 'hole';
        // Beim Magneten läuft erst der Strom hin, dann rutscht das Teilchen heran.
        const e = (hole ? k : clamp(k * 2 - 1, 0, 1)) ** 2;
        const dx = q.x - node.q.x;
        const dy = q.y - node.q.y;
        const w = hole ? e * 2.4 : 0;
        x = node.q.x + (dx * Math.cos(w) - dy * Math.sin(w)) * (1 - e);
        y = node.q.y + (dx * Math.sin(w) + dy * Math.cos(w)) * (1 - e);
      }
    }
    // Markiert wird weich, zurück geht es noch weicher. Größe und Licht bleiben gleich, sonst blinkt das Feld, wenn die Maus wandert.
    const toward = (v: number, to: number, time: number) => v + (to - v) * (1 - Math.exp(-this.lapse / time));
    const found = a?.hits.get(q.id);
    if (found) look.mark = found;
    // Wandert die Maus schnell, wechselt das Ziel ständig. Neu markiert wird darum erst, wenn es kurz steht. Was markiert ist und bleibt, bleibt an.
    // Was der Funke selbst trifft, leuchtet sofort. Der Rest der Kette wartet, bis die Maus langsamer wird, sonst flackert beim Suchen das halbe Feld.
    const direct = !!a && Math.hypot(q.x - a.x, q.y - a.y) <= sparkRadius(this.field, this.st) + KINDS[q.kind].r * RULES.hitShare;
    const on = !!a && !!found && (direct || (!this.rushing && (now - (look.since ?? now) > 0.1 || (look.pick ?? 0) > 0.4)));
    look.pick = toward(look.pick ?? 0, on ? 1 : 0, on ? 0.06 : 0.15);
    // Blass bleibt noch einen Moment, damit das Feld nicht pumpt, wenn die Maus kurz nichts trifft.
    look.back = toward(look.back ?? 1, this.mode === 'aim' && now - this.aimedAt < 0.5 && !on ? 0.62 : 1, 0.2);
    const { pick } = look;
    const dim = playing ? look.back : 0.32;
    const sx = fx.X(x);
    const ground = fx.Y(y);
    const sy = ground - high * 74 * Math.max(0.6, fx.view.s);
    const tex = p.sprites[q.kind];
    const color = p.style.kinds[q.kind];
    const px = (fx.view.s > 0.78 ? 3 : 2) * (p.w < 640 && fx.view.s < 0.5 ? 0.75 : 1);
    const struck = hit && !a;
    const e = grow * px * (struck ? 1.25 : 1);
    // Nur was getroffen ist, beleuchtet die Stadt. Sonst liegen Lichtkrümel um jedes Teilchen.
    if (struck && playing && !high) p.light(sx, sy, 42 * Math.max(0.6, fx.view.s), color);
    p.addHalo(p.glow, color, sx, sy, tex.width * e * (struck ? 1.7 : 1.1), struck ? 1 : (0.4 + 0.25 * pick) * dim * dim);
    // Ganze Pixel, und blass wird über die Farbe: Durchsichtige Teilchen ließen Licht und Leitungen durchschimmern.
    const left = Math.round(sx - (tex.width * e) / 2);
    const top = Math.round(sy - (tex.height * e) / 2);
    const layer = (t: typeof tex, rim: number, tint: string | number, alpha: number) => p.bodies.put(t, left - rim * e, top - rim * e, (tex.width + 2 * rim) * e, (tex.height + 2 * rim) * e, tint, alpha);
    layer(p.feet[q.kind], 2, '#06040f', 1);
    if (pick > 0.02) layer(p.outlines[q.kind], 1, look.mark!, pick);
    layer(tex, 0, Math.round(255 * dim) * 0x10101, 1);
    if (p.look.pools && !high && (this.replay ? this.zones : this.field.zones).some((z) => Math.hypot(z.x - q.x, z.y - q.y) < z.r - 12)) drawMirror(p, sx, sy, tex.width * e, p.style.kinds[q.kind], fx.calm ? 0 : now, dim);
    KIND_LOOKS[q.kind].mark?.(p, { q, x: sx, y: sy, size: tex.width * e, px: e, alpha: dim, now: fx.calm ? 0 : now, fx, ps });
  }
  private drawPayout(u: number): void {
    const { p, fx } = this;
    const pay = fx.payout;
    if (!pay) return;
    const b = this.box();
    const { t, run } = pay;
    // Hochzählen, stehen, beim letzten Funken weiter zur Summe des Runs, dann ins Haus.
    const total = run ? ease((t - TOTAL) / COUNT) : 0;
    const value = pay.got * ease(t / COUNT) + (run ? (run.sum - pay.got) * total : 0);
    const since = run && t > TOTAL ? t - TOTAL - COUNT : t - COUNT;
    const hit = since > 0 && since < 0.16 ? 1 + 0.28 * (1 - since / 0.16) : 1;
    const away = clamp((t - pay.fly) / FLY, 0, 1);
    const size = (46 + 50 * Math.max(pay.big, total * 0.7)) * u * hit * Math.min(1, 0.6 + t * 4);
    const y0 = b.y + b.h * (pay.low ? 0.78 : 0.2);
    // Mit Schwung: Die Zahl holt kurz aus und wird auf dem Weg kleiner.
    const k = fx.calm ? 0 : away * away * (2.2 * away - 1.2);
    const x = p.w / 2 + (pay.to.x - p.w / 2) * k;
    const y = y0 + (pay.to.y - y0) * k;
    const z = size * (fx.calm ? 1 : 1 - 0.8 * away * away);
    p.text.put(`+${ui.fmt(Math.round(value))} kW`, x, y, z, away > 0.6 ? '#ffffff' : p.style.accent, fx.calm ? 1 - away : 1);
    const a = clamp(1 - away * 3, 0, 1);
    if (!a) return;
    if (run && t > TOTAL) {
      p.text.put(run.label, p.w / 2, y0 + size * 0.72, size * 0.45, p.style.ink, a);
      if (run.goal) {
        const { goal } = run;
        const [w, h] = [Math.round(230 * u) * 2, 14];
        const [left, top] = [Math.round(p.w / 2 - w / 2), Math.round(y0 + size * 1.12)];
        p.over.rect(left - 4, top - 4, w + 8, h + 8, p.style.outline, a);
        p.over.rect(left, top, w, h, '#ffffff', 0.14 * a);
        p.over.rect(left, top, w * goal.from, h, p.style.accent, 0.55 * a);
        p.over.rect(left + w * goal.from, top, w * (goal.to - goal.from) * total, h, '#ffffff', a);
        p.text.put(goal.text, p.w / 2, top + h + 22 * u, 28 * u, p.style.ink, a);
      }
      if (run.note && t > TOTAL + COUNT) p.text.put(run.note, p.w / 2, y0 - size * 0.5 - 22 * u, 40 * u * hit, p.style.gold, a);
      return;
    }
    if (pay.top) p.text.put(pay.top, p.w / 2, y0 - size * 0.5 - 22 * u, 40 * u, p.style.gold, a);
    if (pay.n > 1) p.text.put(txt.chain(pay.n), p.w / 2, y0 + size * 0.72, size * 0.45, p.style.ink, a);
  }
  private drawArrival(u: number): void {
    const { p, arrival: { t, d } } = this;
    const { name, rule } = QUARTERS[this.g.quarter];
    const a = clamp((t - 0.25) / 0.15, 0, 1) * clamp((d - t) / 0.3, 0, 1);
    if (!a) return;
    const y = p.h * 0.4;
    const size = Math.min(150 * u, p.w / (name.length * 0.5)) * (1 + 0.6 * (1 - ease((t - 0.25) / 0.25)));
    p.addHalo(p.fxGlow, p.style.accent, p.w / 2, y, size * 2.4, 0.4 * a);
    p.text.put(name, p.w / 2, y, size, p.style.accent, a);
    const lines: string[] = [];
    const wide = Math.max(24, Math.min(52, Math.floor((p.w - 40) / (15 * u))));
    for (const word of (rule ?? '').split(' ')) { const last = lines.at(-1); if (last && (last + ' ' + word).length <= wide) lines[lines.length - 1] = last + ' ' + word; else lines.push(word); }
    lines.forEach((line, i) => p.text.put(line, p.w / 2, y + 100 * u + i * 38 * u, 36 * u, p.style.ink, a * clamp((t - 0.6 - i * 0.08) / 0.2, 0, 1)));
  }
  /** Welche Arten diesmal neu in der Mischung sind. Ihre Teilchen im Feld blinken so lange mit. */
  private drawLineup(u: number): void {
    const { p, wake, joined } = this;
    const a = this.mode === 'aim' ? clamp((wake - 0.35) / 0.15, 0, 1) * clamp((LINEUP - wake) / 0.4, 0, 1) : 0;
    if (!a || !joined.length) return;
    const size = 34 * u;
    const icon = 26 * u;
    const parts = joined.map((k) => ({ k, w: textWidth(KINDS[k].name) * size + icon + 10 * u }));
    const lead = txt.lineup;
    const leadW = textWidth(lead) * size;
    const gap = 22 * u;
    const whole = leadW + parts.reduce((w, q) => w + q.w + gap, 0);
    const y = this.box().y + 20 * u;
    let x = p.w / 2 - whole / 2;
    p.over.rect(x - 14 * u, y - 20 * u, whole + 28 * u, 40 * u, p.style.outline, 0.8 * a);
    p.text.put(lead, x + leadW / 2, y, size, p.style.ink, a);
    x += leadW + gap;
    parts.forEach(({ k, w }, i) => {
      const pop = this.fx.calm ? 1 : 1 + 0.5 * clamp(1 - (wake - 0.45 - i * 0.12) / 0.18, 0, 1);
      const tex = p.sprites[k];
      const z = (icon * pop) / Math.max(tex.width, tex.height);
      p.over.put(tex, x + icon / 2 - (tex.width * z) / 2, y - (tex.height * z) / 2, tex.width * z, tex.height * z, 0xffffff, a);
      p.text.put(KINDS[k].name, x + icon + 10 * u + (w - icon - 10 * u) / 2, y, size, p.style.kinds[k], a);
      x += w + gap;
    });
  }
  private drawBanner(u: number): void {
    const { p, fx, now } = this;
    const b = fx.banner && fx.banner.t >= 0 ? fx.banner : null;
    if (!b && !fx.past.length) return;
    // Der Name weicht aus, wenn die Kombi oben zündet, sonst verdeckt er ihren Auftritt.
    const solo = this.solos.at(-1);
    const low = solo && fx.Y(solo.c.y) < p.h * 0.5;
    const y = this.box().y + this.box().h * (low ? 0.74 : 0.22);
    const width = textWidth;
    const size = Math.min(p.w * 0.17, 116 * u, b ? (p.w - 40) / width(b.text) : 1e9);
    fx.past.forEach((o, i) => {
      const jump = o.n && !fx.calm ? 1 + 0.45 * clamp(1 - o.t / 0.14, 0, 1) : 1;
      p.text.put(o.text + (o.n ? ` ×${o.n}` : ''), p.w / 2, y + size * 0.72 + (b?.sub ? 40 * u : 0) + i * 36 * u, 38 * u * jump, o.color, clamp((o.d - o.t) * 3, 0, 1));
    });
    if (!b) return;
    const alpha = clamp((b.d - b.t) * 3.5, 0, 1);
    let x = p.w / 2 - (width(b.text) * size) / 2;
    [...b.text].forEach((c, i) => {
      const w = width(c) * size;
      const q = clamp((b.t - i * Math.min(0.028, 0.13 / b.text.length)) / 0.12, 0, 1);
      if (q > 0 && c !== ' ') {
        p.addHalo(p.fxGlow, b.color, x + w / 2, y, size * 0.8, 0.35 * alpha);
        p.text.put(c, x + w / 2, y + (b.t > 0.3 && !fx.calm ? Math.sin(now * 7 + i * 0.6) * 3 : 0), size * (2.4 - 1.4 * ease(q)), q < 0.9 ? '#ffffff' : b.color, alpha * q);
      }
      x += w;
    });
    if (b.sub && b.t > 0.25) p.text.put(b.sub, p.w / 2, y + size * 0.75, 38 * u, p.style.ink, alpha);
  }
  /** Was die neuen Käufe an genau diesem Funken ausmachen. Rechnet das lange, dann erst, wenn die Maus einen Moment steht. */
  private moreBy(a: Aim): number {
    if (!this.old) return 0;
    if (this.boost.aim !== a) {
      if (this.boost.cost > 3 && this.now - this.movedAt < 0.06) return 0;
      const from = performance.now();
      const { x, y } = a;
      const then = predict(this.field, this.old, this.g.found, x, y).sure;
      this.boost = { aim: a, more: then > 0 ? a.chain.sure / then - 1 : 0, cost: this.boost.cost * 0.7 + (performance.now() - from) * 0.3 };
    }
    return this.boost.more;
  }
  private movedAt = 0;
  /** Die Maus ist schnell unterwegs, da sucht man noch und liest keine Markierung. */
  private rushing = false;
  private speed = { x: 0, y: 0, v: 0 };
  private watchSpeed(): void {
    const { pointer: { x, y }, speed, lapse } = this;
    if (lapse <= 0) return;
    speed.v += (Math.hypot(x - speed.x, y - speed.y) / lapse - speed.v) * Math.min(1, lapse * 14);
    speed.x = x;
    speed.y = y;
    this.rushing = speed.v > (this.rushing ? 160 : 420);
  }
  private drawAim(a: Aim, u: number, words: boolean): void {
    const { p, fx, now } = this;
    const { style } = p;
    const { x: x0, y: y0 } = this.pointer;
    const c = a.chain;
    const r = sparkRadius(this.field, this.st) * fx.view.s;
    const was = this.old ? sparkRadius(this.field, this.old) * fx.view.s : r;
    // Größerer Trefferkreis gekauft: Der alte steht noch einen Moment, der neue springt daraus auf.
    const pop = was < r - 1 && !fx.calm ? clamp((this.wake - 0.5) / 0.3, 0, 1) : 1;
    if (was < r - 1 && this.wake < 2.4) p.reticle(p.over, x0, y0, was, 3, style.accent, 0.8 * clamp((2.4 - this.wake) / 0.5, 0, 1));
    p.reticle(p.over, x0, y0, was + (r - was) * (pop < 1 ? ease(pop) + 0.35 * Math.sin(pop * Math.PI) : 1), 3, '#ffffff', 0.95);
    p.over.dot(x0, y0, 6, '#ffffff');
    if (!c.length || !words) return;
    const top = c.length >= this.bestAim && this.bestAim > 2;
    const lines: [string, string][] = [[txt.chain(c.length), '#ffffff']];
    if (c.hasUnknown) lines.push(['+ ???', style.unknown]);
    const known = [...new Set(c.fired.filter((id) => this.g.found.includes(id)))];
    if (c.cleared) lines.push([txt.clearsAll, style.gold]);
    if (c.sure > this.gain.sure * 1.05) this.gain.t = now;
    this.gain.sure = c.sure;
    const size = (34 + 28 * Math.min(1, c.length / 24)) * u * (top ? 1.12 : 1);
    const step = 23 * u;
    const need = size * 0.5 + size * 0.68 + (lines.length + (known.length ? 1.3 : 0)) * step;
    const up = y0 - r - need > TOP;
    // Alles rückt gemeinsam vom Rand weg, damit nichts abgeschnitten wird.
    const chip = 44 * u;
    const half = Math.max(90, (known.length * chip) / 2 + 10);
    const near = clamp(x0, half, p.w - half);
    const y = up ? y0 - r - size * 0.75 : y0 + r + size * 0.8;
    const sum = p.text.put(ui.fmt(c.sure) + ' kW', near, y, size * (1 + (fx.calm ? 0 : 0.06 * clamp(1 - (now - this.gain.t) / 0.14, 0, 1))), top ? style.accent : '#ffffff');
    p.inside(sum);
    const { x } = sum;
    const more = this.moreBy(a);
    if (more >= 0.01) {
      const side = more >= 2 ? '×' + num(Math.floor((1 + more) * 10) / 10, 1) : txt.boost(ui.fmt(more * 100));
      const wide = textWidth(side) * size * 0.6;
      const right = x + sum.width / 2 + wide / 2 + 12 * u;
      p.text.put(side, right + wide / 2 < p.w - 8 ? right : x - sum.width / 2 - wide / 2 - 12 * u, y, size * 0.6, '#7dff9a');
    }
    lines.forEach(([text, color], i) => p.inside(p.text.put(text, x, y + (up ? -1 : 1) * (size * 0.68 + i * step), (i ? 27 : 24) * u, color)));
    // Bekannte Kombis als kleine Schilder: die Arten, aus denen sie bestehen.
    const row = y + (up ? -1 : 1) * (size * 0.68 + (lines.length + 0.15) * step);
    known.forEach((id, i) => {
      const at = x + (i - (known.length - 1) / 2) * chip;
      const { color } = COMBO_LOOKS[id];
      p.over.rect(at - chip * 0.46, row - 13 * u, chip * 0.92, 26 * u, color, 0.95);
      p.over.rect(at - chip * 0.46 + 2, row - 13 * u + 2, chip * 0.92 - 4, 26 * u - 4, '#0b0716', 0.95);
      const parts = COMBOS[id].parts ?? [];
      if (!parts.length) p.over.dot(at, row, 12 * u, color);
      parts.forEach((kind, k) => {
        const tex = p.sprites[kind];
        const z = (17 * u) / Math.max(tex.width, tex.height);
        p.over.put(tex, at + (k - (parts.length - 1) / 2) * 18 * u - (tex.width * z) / 2, row - (tex.height * z) / 2, tex.width * z, tex.height * z);
      });
    });
  }
}

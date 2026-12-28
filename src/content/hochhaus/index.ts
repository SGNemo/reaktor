import { COMBO_NUMBERS, KIND_NUMBERS, RULES, type HOCHHAUS_SKILLS } from '../../data/balance';
import type { Chain, Popped, Spot } from '../../core/chain';
import type { Labels } from '../labels';
import { count, percent } from '../format';
import type { ChainRule, ComboInfo, KindInfo, QuarterInfo, SkillInfo } from '../types';
import { num, say, t } from '../../lang';

export { en } from './en';

/** Meldungen an den Auftritt. */
export interface Floor { x: number; y: number; /** Stockwerke, die noch stehen. */ left: number }
export interface Radio { x: number; y: number; r: number }
export interface Strike { x: number; y: number; r: number; /** Sekunden bis zum Einschlag. */ wait: number }
export interface Cell { x: number; y: number }

const floorsOf = (p: { data?: Record<string, number> }) => p.data?.floors ?? 1;
/** Alle Antennen, die in dieser Kette schon geplatzt sind. */
const masts = (chain: Chain) => chain.memo('antennen', () => [] as Spot[]);
/** So viele Antennen erreichen diesen Ort. */
const signal = (chain: Chain, p: Spot) => masts(chain).filter((m) => Math.hypot(m.x - p.x, m.y - p.y) <= chain.st.antennaRange).length;
/** Faktor auf den Strom an diesem Ort. */
const gainOf = (chain: Chain, p: Spot) => 1 + (chain.st.antennaFactor - 1) * Math.min(chain.st.antennaStack, signal(chain, p));
const boosted = (chain: Chain) => chain.memo('empfang', () => ({ n: 0 }));
const isSpecial = (kind: string) => kind !== 'n' && kind !== 'turm';

export const quarter: QuarterInfo = {
  name: 'Hochhäuser',
  many: true,
  after: 'rummel',
  rule: 'Türme platzen Stock für Stock, und jeder zählt einzeln. Was stehen bleibt, wartet auf den nächsten Funken.',
  houses: ['Café', 'Bankfiliale', 'Tiefgarage', 'Verlag', 'Versicherung', 'Kaufhaus', 'Kongresshalle', 'Sender', 'Börse', 'Luxushotel', 'Zwillingsturm', 'Sternwarte'],
  home: 'ant',
  gifts: { 12: 'Kombis zünden auch, wenn ihre Teile etwas weiter auseinander liegen' },
  wishes: [
    { says: 'Ein Cappuccino in den 25. Stock. Der Aufzug ist kaputt.', text: '25 Stockwerke platzen lassen', per: 'ever', count: (c) => c.popped.filter((q) => q.p.kind === 'turm').length },
    { says: 'Kein Netz hier unten. Hört mich jemand?', text: '10 Teilchen im Umkreis einer Antenne in einer Kette', per: 'chain', kind: 'ant', count: (c) => boosted(c).n },
    { says: 'Drei Türme? Moment, ich hole das Kleingedruckte.', text: '3 Türme in einer Kette ganz abräumen', per: 'chain', count: (c) => c.popped.filter((q) => q.p.kind === 'turm' && !q.stays).length },
    { says: 'Sechs Redner, sechs Meinungen, ein Mikrofon.', text: '6 verschiedene Sonderlinge in einer Kette', per: 'chain', count: (c) => new Set(c.popped.map((q) => q.p.kind).filter(isSpecial)).size },
    { says: 'Wir stehen bei 64. Wer bietet mehr?', text: 'Eine Kette mit 65 Teilchen', per: 'chain', count: (c) => c.length },
  ],
  field: {
    // Fehlt ein Turm, steht als Nächstes einer da. Angefangene bleiben stehen.
    kind: (f, st) => (f.ps.filter((p) => p.kind === 'turm').length < st.towers ? 'turm' : undefined),
  },
};

export const kinds = {
  turm: {
    name: 'Turm', bound: true, hint: 'platzt Stockwerk für Stockwerk, und je höher er gebaut ist, desto mehr bringt jedes',
    onPlace(p, _f, st) { p.data = { floors: st.floors }; },
    onHit(_chain, p) {
      const left = floorsOf(p) - 1;
      p.data = { ...p.data, floors: left };
      return left > 0 ? 'stay' : 'pop';
    },
    onPop(chain, { p, x, y, stays }) {
      // Auch andere Arten können das hier nachmachen, sie haben aber keine Stockwerke.
      if (p.kind !== 'turm') return;
      chain.show('particle', { id: p.id, data: { ...p.data } });
      chain.say('stock', { x, y, left: floorsOf(p) } satisfies Floor);
      if (!stays) return;
      // Kurz ist Ruhe, dann ist das nächste Stockwerk dran.
      p.due = true;
      chain.at(chain.t + chain.st.floorRest, () => { p.due = false; });
    },
  },
  ant: {
    name: 'Antenne', hint: 'was nach ihr in ihrem Umkreis platzt, bringt viel mehr Strom',
    onPop(chain, { x, y }) {
      masts(chain).push({ x, y });
      chain.say('funk', { x, y, r: chain.st.antennaRange } satisfies Radio);
    },
  },
} satisfies Record<string, KindInfo>;

/** Wo würde ein Einschlag jetzt am meisten treffen? null = es ist nichts mehr da. */
function richest(chain: Chain, r: number): Spot | null {
  const ps = chain.alive();
  // Läuft in jeder Vorschau sehr oft, darum schlichte Schleifen und Abstände im Quadrat.
  const far = ps.map((q) => (r + KIND_NUMBERS[q.kind].r * RULES.hitShare) ** 2);
  const sum = { n: 0, x: 0, y: 0 };
  const count = (x: number, y: number) => {
    sum.n = sum.x = sum.y = 0;
    for (let i = 0; i < ps.length; i++) {
      const q = ps[i]!;
      if ((q.x - x) ** 2 + (q.y - y) ** 2 > far[i]!) continue;
      sum.n++;
      sum.x += q.x;
      sum.y += q.y;
    }
    return sum.n;
  };
  let best: Spot | null = null;
  let most = 0;
  for (const p of ps) {
    const own = count(p.x, p.y);
    // Die Mitte der Gruppe trifft oft noch mehr.
    const mid = { x: sum.x / own, y: sum.y / own };
    const n = count(mid.x, mid.y);
    if (n > most) { best = mid; most = n; }
    if (own > most) { best = { x: p.x, y: p.y }; most = own; }
  }
  return best;
}

export const combos = {
  satel: {
    name: 'Satellit', parts: ['ant', 'm'], grows: ['satellites'], text: 'Einschläge aus dem All, immer dort, wo am meisten übrig ist.',
    finale(chain) {
      const { st } = chain;
      const r = st.satelliteBlast * st.blast;
      for (let i = 0; i < st.satellites; i++) chain.at(chain.t + i * st.satelliteStep, () => {
        const s = richest(chain, r);
        if (!s) return;
        chain.say('ziel', { ...s, r, wait: st.satelliteWait } satisfies Strike);
        chain.explode(chain.t + st.satelliteWait, { ...s, r, source: 'satel' });
      });
    },
  },
  voll2: {
    name: 'Volllast', parts: ['ant', 'akku'], reach: ['fullBlast'], grows: ['fullCells'], text: 'Das Netz fährt hoch: mehr Strom für alles danach, und Akkus werden voll.',
    finale(chain, at) {
      const { st } = chain;
      chain.amplify(1 + st.fullLoad);
      const cells = chain.nearest(at.x, at.y, st.fullCells, -1, Infinity, (p) => p.kind === 'akku' && (p.data?.ladung ?? 0) < st.chargeMax).map(({ q }) => q);
      for (const q of cells) {
        q.data = { ...q.data, ladung: st.chargeMax, max: st.chargeMax };
        chain.show('particle', q);
        chain.say('zelle', { x: q.x, y: q.y } satisfies Cell);
      }
      chain.explode(chain.t + 0.6, { x: at.x, y: at.y, r: st.fullBlast * st.blast, source: 'voll2' });
    },
  },
  urknall: {
    name: 'Urknall', combos: ['feuer', 'loch'], from: 'hochhaus', reach: ['bangRadius', 'bangBlast'], grows: ['bangRadius', 'bangRockets'], text: 'Feuerwerk und Schwarzes Loch in einer Kette: Alles fällt in einen Punkt, dann fliegt er auseinander.',
    finale(chain, at) {
      const { st } = chain;
      const spot = { x: at.x, y: at.y };
      chain.say('kollaps', { ...spot, r: st.bangRadius } satisfies Radio);
      // Von innen nach außen, alles kommt kurz vor dem Knall an.
      chain.nearest(at.x, at.y, Infinity, -1, st.bangRadius).forEach(({ q, d }, i) => {
        const a = Math.atan2(q.y - at.y, q.x - at.x);
        const to = { x: at.x + Math.cos(a) * (14 + i * 0.05), y: at.y + Math.sin(a) * (14 + i * 0.05) };
        chain.hit(q, chain.t + st.bangDelay * (0.45 + (0.5 * d) / st.bangRadius), { ...spot, source: 'urknall', pulled: true, loose: true }, to);
      });
      chain.explode(chain.t + st.bangDelay, { ...spot, r: st.bangBlast * st.blast, source: 'urknall' });
      chain.at(chain.t + st.bangDelay + 0.1, () => chain.shoot(spot, st.bangRockets, 0, true));
    },
  },
} satisfies Record<string, ComboInfo>;

export const rules: readonly ChainRule[] = [
  {
    // Antenne: Alles, was nach ihr in Reichweite platzt, bringt mehr. Mehrere zählen nur zusammen, wenn antennaStack es erlaubt.
    worth: gainOf,
    onPop(chain, me: Popped) {
      if (!signal(chain, me)) return;
      boosted(chain).n++;
      chain.say('empfang', { x: me.x, y: me.y, factor: gainOf(chain, me) });
    },
  },
  // Je höher der Turm, desto mehr bringt jedes Stockwerk.
  { worth: ({ st }, p) => (p.kind === 'turm' ? st.floorWorth : 1) },
  // Sonderzulage
  { worth: ({ st }, p) => (st.specialWorth && isSpecial(p.kind) ? 1 + st.specialWorth : 1) },
  // Einsturz: Das letzte Stockwerk reicht so weit wie ein Brocken.
  { reach: ({ st }, p) => (st.collapse && p.kind === 'turm' && floorsOf(p) < 1 ? (st.collapse * st.brock * KIND_NUMBERS.b.blast) / KIND_NUMBERS.turm.blast : 1) },
  {
    // Großes Finale: Der Bonus zählt so oft, wie verschiedene Kombis schon gelaufen sind, diese mitgezählt.
    onFinale(chain, combo) {
      const { st } = chain;
      if (!st.encore) return;
      const ran = chain.memo('finale', () => new Set<string>()).add(combo.id);
      chain.bonus(COMBO_NUMBERS[combo.id].bonus * chain.length * st.volt * chain.mult * st.comboBonus * st.encore * (ran.size - 1));
    },
  },
];

const hier = { quarter: 'hochhaus' } as const;
export const skills: Record<keyof typeof HOCHHAUS_SKILLS, SkillInfo> = {
  ant: { ...hier, name: 'Antenne', text: 'Antennen haben jetzt überall Empfang und stehen in jedem Viertel.', branch: 'arten', unlocks: 'ant' },
  turm: { ...hier, name: 'Mehr Türme', icon: 'turm', text: 'Baugenehmigung erteilt. Ein Turm mehr im Feld.', branch: 'feld' },
  sonder: { ...hier, name: 'Sonderzulage', text: 'Alle Sonderlinge bekommen mehr, steht im Tarifvertrag.', branch: 'strom', needAny: { s_w: 3, aal_w: 3 } },
  ant_n: { ...hier, name: 'Weiter Empfang', icon: 'funk', text: 'Antennen erreichen jetzt auch die Hinterhöfe.', branch: 'arten', need: { ant: 1 } },
  ant_w: { ...hier, name: 'Starkes Signal', icon: 'signal', text: 'Fünf Balken. Was eine Antenne erreicht, bringt mehr.', branch: 'strom', need: { ant: 1 } },
  slot3: { ...hier, name: 'Dritter Schalter', text: 'Der Elektriker schaut weg. Drei Schalter wirken gleichzeitig.', branch: 'netz', need: { slot2: 1 } },
  stock: { ...hier, name: 'Aufstocken', icon: 'stock', text: 'Neue Türme bekommen ein Stockwerk mehr, und jedes lohnt sich mehr.', branch: 'feld', need: { turm: 2 } },
  finale: { ...hier, name: 'Großes Finale', icon: 'finale', text: 'Je mehr verschiedene Kombis in einer Kette zünden, desto mehr Bonus gibt jede weitere.', branch: 'kombis', need: { slot2: 1 }, switch: true },
  satel: { ...hier, name: 'Mehr Satelliten', icon: 'satellit', text: 'Da oben parkt noch einer.', branch: 'kombis', combo: 'satel' },
  voll2: { ...hier, name: 'Unter Volllast', icon: 'volllast', text: 'Alle Regler auf Anschlag, die Kette läuft noch heißer.', branch: 'kombis', combo: 'voll2' },
  welle3: { ...hier, name: 'Fernwirkung', text: 'Drei Straßen weiter klirren noch die Tassen.', branch: 'welle', need: { welle2: 2 } },
  feld6: { ...hier, name: 'Hochbahn', text: 'Unten war voll, jetzt geht es oben weiter.', branch: 'feld', need: { feld5: 2 } },
  zwil_x: { ...hier, name: 'Drillinge', icon: 'drilling', text: 'Überraschung auf der Station. Aus jedem Paar wird ein Dreier.', branch: 'arten', need: { zwil_w: 2 } },
  aal_x: { ...hier, name: 'Gabelung', icon: 'gabel', text: 'Am letzten Ziel teilt sich der Strom vom Zitteraal und springt in zwei Richtungen weiter.', branch: 'arten', need: { aal_n: 2 } },
  eng: { ...hier, name: 'Dicht an dicht', icon: 'eng', text: 'Gleich viele Teilchen auf weniger Platz, dafür bringen Kombis weniger Bonus.', branch: 'feld', need: { slot2: 1 }, switch: true },
  kombo2: { ...hier, name: 'Standing Ovations', text: 'Jetzt stehen sie auf den Balkonen. Kombis geben viel mehr Bonus.', branch: 'kombis', need: { kombo1: 5 } },
  einsturz: { ...hier, name: 'Einsturz', icon: 'einsturz', text: 'Das letzte Stockwerk geht hoch wie ein Brocken, und alle darunter sind mehr wert.', branch: 'feld', need: { stock: 1 } },
  urknall: { ...hier, name: 'Großer Urknall', text: 'Danach fliegen noch mehr Raketen in alle Ecken.', branch: 'kombis', combo: 'urknall' },
  idle5: { ...hier, name: 'Börsenstrom', text: 'Gekauft, verkauft, geliefert. Fertige Viertel bringen von selbst mehr.', branch: 'netz', need: { idle4: 1 } },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  towers: ['Türme im Feld', count],
  floors: ['Stockwerke je Turm', count],
  floorWorth: ['Strom je Stockwerk', (v) => t.times(count(v))],
  antennaRange: ['Umkreis der Antenne', count],
  antennaFactor: ['Strom unter einer Antenne', (v) => t.times(num(v, 1))],
  specialWorth: ['Mehr Strom aus Sonderlingen', percent],
  satellites: ['Einschläge', count],
  fullLoad: ['Mehr Strom nach der Volllast', percent],
  bangRockets: ['Raketen nach dem Urknall', count],
  partners: ['Partner je Zwilling', count],
  eelFork: ['Sprünge je Zweig', count],
  collapse: ['Letztes Stockwerk', (v) => (v ? say({ de: 'platzt wie ein Brocken', en: 'pops like a Chunk' }) : say({ de: 'platzt normal', en: 'pops normally' }))],
};

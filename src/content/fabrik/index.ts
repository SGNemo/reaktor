import { KIND_NUMBERS, RULES, type FABRIK_SKILLS } from '../../data/balance';
import type { Chain, Popped } from '../../core/chain';
import type { Labels } from '../labels';
import { count, like, percent } from '../format';
import type { ChainRule, ComboInfo, KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';
import { num, t } from '../../lang';

export { en } from './en';

/** Zustand eines Kessels. need und reach stehen dabei, damit ihn das Bild ohne die Werte zeichnen kann. */
type Boiler = Zone & { data: { druck: number; need: number; knall: number; reach: number } };
const none = () => ({ n: 0 });
const reachOf = (st: Chain['st']) => st.boilerReach * st.boilerBlast * st.blast;

const charge = (p: { data?: Record<string, number> }) => p.data?.ladung ?? 0;
/** So viele Kessel sind in dieser Kette geknallt. */
const knalle = (chain: Chain) => chain.memo('kessel', none).n;

export const quarter: QuarterInfo = {
  name: 'Fabrik',
  after: 'bahnhof',
  rule: 'Was neben einem Kessel platzt, macht ihm Druck, und ist er voll, knallt er. Der Druck hält den ganzen Run.',
  houses: ['Pförtnerhaus', 'Schlosserei', 'Kantine', 'Lagerhalle', 'Gießerei', 'Weberei', 'Kohlebunker', 'Autowerk', 'Glashütte', 'Brauerei', 'Gasometer', 'Hochofen'],
  home: 'akku',
  wishes: [
    { says: 'Zweimal Knall heißt bei uns Schichtwechsel.', text: '2 Kessel in einer Kette knallen lassen', per: 'chain', count: knalle },
    { says: 'Vierzig Leute, ein Topf Suppe. Bitte in einer Schlange.', text: 'Eine Kette mit 40 Teilchen', per: 'chain', count: (c) => c.length },
    { says: 'Finger weg, solange er nicht voll ist.', text: 'Einen voll geladenen Akku zünden', per: 'ever', kind: 'akku', count: (c) => c.popped.filter((q) => q.p.kind === 'akku' && charge(q.p) >= c.st.chargeMax).length },
    { says: 'Ich schlafe am besten, wenn es ordentlich rumst.', text: '10 Kessel knallen lassen', per: 'ever', count: knalle },
    { says: 'Für buntes Glas braucht man bunte Zutaten.', text: '4 verschiedene Sonderlinge in einer Kette', per: 'chain', count: (c) => new Set(c.popped.map((q) => q.p.kind).filter((k) => k !== 'n')).size },
  ],
  field: {
    zones(st, w, h, rng) {
      const r = st.boilerArea;
      const need = Math.max(2, st.boilerNeed);
      const out: Boiler[] = [];
      // Weit auseinander. Passt es nicht, dürfen sie nach und nach näher zusammenrücken.
      for (let k = 0; k < 600 && out.length < st.boilers; k++) {
        const x = r * 0.8 + rng() * (w - 1.6 * r);
        const y = r * 0.8 + rng() * (h - 1.6 * r);
        const far = Math.max(2 * r + 20, (w / st.boilers) * (1 - k / 400));
        if (out.some((q) => Math.hypot(q.x - x, q.y - y) < far)) continue;
        const druck = out.length ? 0 : Math.floor(need * st.boilerStart);
        out.push({ id: out.length, x, y, r, solid: st.boilerBody, data: { druck, need, knall: 0, reach: reachOf(st) } });
      }
      return out;
    },
    // Rund um die Kessel ist mehr los, sonst knallt es zu selten.
    spot(f, rng) {
      const z = f.zones[Math.floor(rng() * f.zones.length)];
      if (!z || rng() > RULES.boilerCrowd) return undefined;
      const a = rng() * Math.PI * 2;
      const d = z.r * (0.4 + 0.6 * Math.sqrt(rng()));
      return { x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d };
    },
    onPop(chain, me) {
      for (const z of chain.zones as readonly Boiler[]) {
        if (Math.hypot(z.x - me.x, z.y - me.y) > z.r) continue;
        const d = z.data;
        d.druck++;
        if (d.druck >= d.need) {
          d.druck = 0;
          d.knall++;
          bang(chain, z, me);
        }
        chain.show('zone', z);
      }
    },
    onTurn(f) { for (const z of f.zones) if (z.data) z.data.knall = 0; },
  },
};

function bang(chain: Chain, z: Boiler, me: Popped): void {
  const { st } = chain;
  const gain = Math.round(st.steam * chain.length * st.volt * chain.mult);
  chain.bonus(gain);
  chain.memo('kessel', none).n++;
  chain.explode(chain.t + 0.18, { x: z.x, y: z.y, r: reachOf(st), source: 'kessel', via: me, gain });
}

export const kinds = {
  akku: {
    name: 'Akku', hint: 'lädt sich mit jeder Kette auf, die er übersteht: mehr Strom, größere Explosion',
    onPlace(p, _f, st) { p.data = { ladung: Math.min(st.chargeMax, st.chargeStart), max: st.chargeMax }; },
    onTurn(p, _f, st) { p.data = { ladung: Math.min(st.chargeMax, charge(p) + 1), max: st.chargeMax }; },
  },
} satisfies Record<string, KindInfo>;

export const combos = {
  super: {
    name: 'Supernova', parts: ['akku', 'b'], reach: ['novaReach'], text: 'Alles Licht stürzt zusammen und zerreißt dann das Feld. Je voller der Akku, desto weiter.',
    finale(c, at) {
      const akku = at.group?.find((q) => q.p.kind === 'akku');
      const ladung = akku ? charge(akku.p) : 0;
      c.say('super', { ladung });
      c.explode(c.t + 0.95, { x: at.x, y: at.y, r: (c.st.novaReach + c.st.novaBlast + c.st.novaCharge * ladung) * c.st.blast, source: 'super' });
    },
  },
  kurz: {
    name: 'Kurzschluss', parts: ['akku', 'aal'], text: 'Blitze schlagen in alle Sonderlinge der Nähe ein, gleichzeitig.', grows: ['shortCount'],
    finale(c, at) {
      const hits = c.nearest(at.x, at.y, c.st.shortCount, -1, Infinity, (p) => p.kind !== 'n');
      c.say('kurz', { to: hits.map(({ q }) => ({ x: q.x, y: q.y })) });
      if (hits.length) c.at(c.t + 0.6, () => c.say('einschlag', { x: at.x, y: at.y }));
      for (const { q } of hits) c.hit(q, c.t + 0.6, { x: at.x, y: at.y, source: 'kurz', pulled: false });
    },
  },
} satisfies Record<string, ComboInfo>;

export const rules: ChainRule[] = [
  {
    // Akku: Jede Ladung bringt Strom und Reichweite.
    worth: ({ st }, p) => (p.kind === 'akku' ? 1 + st.chargeWorth * charge(p) : 1),
    reach: ({ st }, p) => (p.kind === 'akku' ? 1 + st.chargeReach * charge(p) : 1),
  },
  {
    // Trümmer: Brocken schießen zusätzlich.
    onPop(chain, me) { if (me.p.kind === 'b' && chain.st.debris) chain.shoot(me, chain.st.debris, me.reach + 8, false, 0, RULES.shotRange); },
  },
  {
    // Kombi-Rausch: zählt nur Kombis, die wirklich zünden.
    // Jede Kombi legt gleich viel drauf. Würde sie malnehmen, wüchse der Strom mit vielen Kombis ins Uferlose.
    onFinale(chain) { const { rush } = chain.st; if (rush) chain.amplify(1 + rush / (1 + rush * chain.finales)); },
  },
  {
    // Nachbeben: jede x-te Explosion der Kette ist größer.
    reach: ({ st, length }) => (st.quake && length % st.quakeEvery === 0 ? 1 + st.quake : 1),
  },
];

export const skills: Record<keyof typeof FABRIK_SKILLS, SkillInfo> = {
  akku: { name: 'Akku', text: 'Akkus passen in jede Steckdose und liegen jetzt in allen Vierteln.', branch: 'arten', quarter: 'fabrik', unlocks: 'akku' },
  kessel: { name: 'Dicker Kessel', icon: 'kessel', text: 'Mehr Bauch, mehr Wumms.', branch: 'feld', quarter: 'fabrik' },
  aal_w: { name: 'Räucheraal', text: 'Zitteraale sind auf einmal eine Delikatesse und bringen mehr.', branch: 'strom', quarter: 'fabrik', need: { pfeil: 1 } },
  akku_n: { name: 'Mehr Zellen', icon: 'zellen', text: 'Akkus fassen mehr und kommen schon angeladen aus dem Lager.', branch: 'arten', quarter: 'fabrik', need: { akku: 1 } },
  ventil: { name: 'Lockeres Ventil', icon: 'ventil', text: 'Eine Schraube fehlt. Kessel knallen früher.', branch: 'feld', quarter: 'fabrik', need: { kessel: 1 } },
  slot2: { name: 'Zweiter Schalter', text: 'Im Kasten ist noch ein Platz frei. Zwei Schalter wirken gleichzeitig.', branch: 'netz', quarter: 'fabrik', need: { kasten: 1 } },
  spez: { name: 'Spezialist', icon: 'ziel', text: 'Die Art, die du in der Mischung zuerst anklickst, kommt viel öfter, die anderen etwas seltener.', branch: 'arten', quarter: 'fabrik', need: { kasten: 1 }, switch: true },
  welle2: { name: 'Dicke Luft', text: 'In der Halle steht der Dampf, da knallt alles noch größer.', branch: 'welle', quarter: 'fabrik', need: { druck: 1 } },
  akku_w: { name: 'Starkstrom', text: 'Jede Ladung im Akku ist jetzt mehr wert.', branch: 'strom', quarter: 'fabrik', need: { akku: 1 } },
  super: { name: 'Größere Supernova', icon: 'nova', text: 'Sonnenbrille auf. Sie reicht noch weiter.', branch: 'kombis', quarter: 'fabrik', combo: 'super' },
  kurz: { name: 'Fetter Kurzschluss', text: 'Der Hausmeister ist im Urlaub. Es trifft noch mehr Sonderlinge.', branch: 'kombis', quarter: 'fabrik', combo: 'kurz' },
  feld4: { name: 'Werksgelände', text: 'Der Zaun steht jetzt weiter draußen.', branch: 'feld', quarter: 'fabrik', need: { feld3: 2 } },
  b_x: { name: 'Trümmer', icon: 'truemmer', text: 'Brocken schleudern Trümmer auf alles, was sich in Sicherheit glaubt.', branch: 'arten', quarter: 'fabrik', need: { brock: 1 } },
  pfeil_w: { name: 'Eilzustellung', text: 'Pfeile nehmen jetzt Expresszuschlag.', branch: 'strom', quarter: 'fabrik', need: { pfeil: 1 } },
  rausch: { name: 'Kombi-Rausch', text: 'Nach jeder Kombi ist der Rest der Kette mehr wert.', branch: 'kombis', quarter: 'fabrik', need: { kombo1: 3 } },
  beben: { name: 'Nachbeben', icon: 'beben', text: 'Jede achte Explosion der Kette wird viel größer.', branch: 'welle', quarter: 'fabrik', need: { slot2: 1 }, switch: true },
  dampf: { name: 'Dampfmaschine', icon: 'dampf', text: 'Jeder Kesselknall liefert Strom, bei langer Kette mehr.', branch: 'strom', quarter: 'fabrik', need: { ventil: 1 } },
  idle3: { name: 'Schichtbetrieb', text: 'Einer ist immer wach. Fertige Viertel liefern von selbst mehr.', branch: 'netz', quarter: 'fabrik', need: { idle1: 4 } },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  boilerBlast: ['Knall der Kessel', percent],
  boilerNeed: ['Kessel voll bei', count],
  boilerStart: ['Ein Kessel startet gefüllt zu', percent],
  steam: ['Ein Kesselknall zählt wie', like(0)],
  chargeMax: ['Ladungen je Akku', count],
  chargeStart: ['Neue Akkus haben schon', count],
  debris: ['Trümmer je Brocken', count],
  novaBlast: ['Supernova reicht weiter um', count],
  shortCount: ['Kurzschluss trifft', count],
  rush: ['Mehr Strom je Kombi', percent],
  quake: ['Jede achte Explosion', (v) => '+' + percent(v)],
  focus: ['Erste Art der Mischung', (v) => t.asOften(num(v, 1))],
  unfocus: ['Alle anderen Sonderlinge', (v) => t.asOften(num(v, 2))],
  value_akku: ['Ein Akku zählt wie', like(KIND_NUMBERS.akku.value)],
  value_pfeil: ['Ein Pfeil zählt wie', like(KIND_NUMBERS.pfeil.value)],
};

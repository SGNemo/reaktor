import { KIND_NUMBERS, REAKTOR, RULES, type REAKTOR_SKILLS } from '../../data/balance';
import type { Chain, Popped } from '../../core/chain';
import type { Particle } from '../../core/field';
import type { Labels } from '../labels';
import { count, like, percent } from '../format';
import { COMBOS } from '../index';
import type { ChainRule, ComboInfo, KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';
import { t } from '../../lang';

export { en } from './en';

interface Spot { x: number; y: number }
/** Zustand des Kerns: Ladung, wie viel er braucht, wie weit er zündet. Alles dabei, damit ihn das Bild ohne die Werte zeichnen kann. */
type Core = Zone & { data: { n: number; need: number; reach: number; fired: number } };
/** Was chain.say('kernladen') mitgibt. */
export interface Ignition { x: number; y: number; r: number }
/** Was chain.say('sturm') mitgibt: halbe Breite und Größe des Feldes. */
export interface Storm { half: number; w: number; h: number }
/** Was chain.say('kspalt') mitgibt: wer sich teilt, wohin, und wann. */
export interface Split { from: Spot; to: Spot; at: number }

const none = () => ({ n: 0 });
/** So oft hat der Kern in dieser Kette gezündet. */
const ignitions = (chain: Chain) => chain.memo('kern', none).n;
const TAU = Math.PI * 2;

/**
 * Freier Platz neben at. Von allen Plätzen ohne Gedränge der, der dem nächsten Teilchen am nächsten liegt:
 * So bauen neue Teilchen Brücken, statt im Leeren zu landen.
 */
function gapNear(chain: Chain, at: Spot, radii: readonly number[], taken: readonly Spot[]): Spot {
  const { w, h } = chain.size;
  const edge = RULES.margin / 2;
  // Nur die Nachbarschaft zählt, das spart viel Rechnen. Ist dort niemand, zählen alle.
  const all = chain.alive();
  const close = all.filter((q) => Math.abs(q.x - at.x) < 260 && Math.abs(q.y - at.y) < 260);
  const others = close.length ? close : all;
  const [xs, ys, rs] = [others.map((q) => q.x), others.map((q) => q.y), others.map((q) => KIND_NUMBERS[q.kind].r)];
  let best: Spot = { x: at.x, y: at.y };
  let score = Infinity;
  for (const r of radii) for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const x = at.x + Math.cos(a) * r;
    const y = at.y + Math.sin(a) * r;
    if (x < edge || y < edge || x > w - edge || y > h - edge) continue;
    let mine = 1e4;
    for (const q of taken) mine = Math.min(mine, Math.sqrt((q.x - x) ** 2 + (q.y - y) ** 2));
    // Läuft in jeder Vorschau sehr oft: Was schon verloren hat, wird nicht zu Ende gerechnet.
    if (Math.max(0, 44 - mine) * 50 - 50 > score) continue;
    let next = 1e4;
    for (let k = 0; k < xs.length; k++) {
      const dx = xs[k]! - x;
      const dy = ys[k]! - y;
      const far = next + rs[k]!;
      if (dx * dx + dy * dy < far * far) next = Math.sqrt(dx * dx + dy * dy) - rs[k]!;
    }
    // Zu eng ist schlimmer als zu weit weg.
    const v = Math.max(0, 17 - next) * 50 + Math.max(0, 44 - mine) * 50 + next;
    if (v < score) { score = v; best = { x, y }; }
  }
  return best;
}
/** Legt n neue Teilchen rund um einen geplatzten Auslöser. parts = in so viele zerfallen sie selbst noch einmal. */
function decay(chain: Chain, me: Popped, n: number, parts: number): void {
  const from = { x: me.x, y: me.y };
  chain.at(chain.t + REAKTOR.decay, () => {
    const taken: Spot[] = [];
    for (let i = 0; i < n; i++) {
      const to = gapNear(chain, from, REAKTOR.decayReach, taken);
      taken.push(to);
      chain.spawn(to.x, to.y, from).data = { spalt: 1, parts };
    }
  });
}

export const quarter: QuarterInfo = {
  name: 'Reaktor',
  after: 'hochhaus',
  rule: 'Alles, was platzt, füttert den Kern. Ist er satt, zündet er am Ende der Kette, und der Rest bleibt gespeichert.',
  houses: ['Pförtnerloge', 'Umkleide', 'Messwarte', 'Kühlturm', 'Labor', 'Pumpenhaus', 'Turbinenhalle', 'Trafostation', 'Werkstatt', 'Forschungsbau', 'Kontrollraum', 'Reaktorblock'],
  home: 'spalt',
  gifts: { 12: 'Die ganze Stadt leuchtet' },
  wishes: [
    { says: 'Ausweis bitte. Und fünfmal zünden, dann darfst du rein.', text: '5-mal den Kern zünden', per: 'ever', count: ignitions },
    { says: 'Die Kleinen zählen auch. Ich führe Liste.', text: '20 Teilchen zünden, die aus Spaltern kommen', per: 'ever', kind: 'spalt', count: (c) => c.popped.filter((q) => q.p.data?.spalt).length },
    { says: 'Einmal ist Zufall. Zweimal ist Wissenschaft.', text: 'Den Kern 2-mal in einem Run zünden', per: 'run', count: ignitions },
    { says: 'Immer nur geradeaus drehen ist langweilig. Bring mal Abwechslung.', text: '6 verschiedene Sonderlinge in einer Kette', per: 'chain', count: (c) => new Set(c.popped.map((q) => q.p.kind).filter((k) => k !== 'n')).size },
    { says: 'Ich habe 90 Schrauben übrig. Das gehört bestimmt so.', text: 'Eine Kette mit 90 Teilchen', per: 'chain', count: (c) => c.length },
  ],
  field: {
    zones(st, w, h) {
      const need = Math.max(10, st.coreNeed);
      const core: Core = { id: 0, x: w / 2, y: h / 2, r: REAKTOR.coreBody, solid: REAKTOR.coreBody, data: { n: 0, need, reach: st.coreBlast, fired: 0 } };
      return [core];
    },
    onPop(chain, me) {
      const z = chain.zones[0] as Core | undefined;
      if (!z?.data) return;
      z.data.n++;
      chain.show('zone', z);
      // Zweite Zündung: Er hat in dieser Kette schon gezündet und ist wieder voll.
      const n = ignitions(chain);
      const need = Math.ceil(z.data.need * chain.st.coreAgain);
      if (n && n < chain.st.coreTimes && z.data.n >= need) ignite(chain, z, me, need);
    },
    onCalm(chain) {
      const z = chain.zones[0] as Core | undefined;
      const last = chain.popped[chain.popped.length - 1];
      if (z?.data && last && z.data.n >= z.data.need) ignite(chain, z, last, z.data.need);
    },
    onTurn(f) { for (const z of f.zones) if (z.data) z.data.fired = 0; },
  },
};

function ignite(chain: Chain, z: Core, by: Popped, need: number): void {
  const { st } = chain;
  z.data.n -= need;
  z.data.fired++;
  chain.memo('kern', none).n++;
  chain.say('kernladen', { x: z.x, y: z.y, r: st.coreBlast } satisfies Ignition);
  chain.show('zone', z);
  const gain = Math.round(st.coreGain * chain.length * st.volt * chain.mult);
  chain.bonus(gain);
  chain.explode(chain.t + REAKTOR.coreDelay, { x: z.x, y: z.y, r: st.coreBlast, source: 'kern', via: by, gain });
}

export const kinds = {
  spalt: {
    name: 'Spalter', hint: 'zerfällt in neue Teilchen, die weiterzünden oder für den nächsten Funken liegen bleiben',
    onPop: (chain, me) => decay(chain, me, chain.st.fission, chain.st.grand),
  },
} satisfies Record<string, KindInfo>;

export const combos = {
  kspalt: {
    name: 'Kernspaltung', parts: ['spalt', 'b'], reach: ['splitBlast'], text: 'Ringsum teilen sich die Teilchen, dann knallt es.',
    grows: ['splitCount'],
    finale(chain, at) {
      const near = chain.nearest(at.x, at.y, Math.round(chain.st.splitCount));
      const taken: Spot[] = [];
      const list: Split[] = near.map(({ q }, i) => {
        const to = gapNear(chain, q, [30, 40], taken);
        taken.push(to);
        return { from: { x: q.x, y: q.y }, to, at: 0.08 + (i / near.length) * REAKTOR.splitTime };
      });
      chain.say('kspalt', list);
      for (const { from, to, at: wait } of list) chain.at(chain.t + wait, () => { chain.spawn(to.x, to.y, from); });
      chain.explode(chain.t + REAKTOR.splitTime + 0.25, { x: at.x, y: at.y, r: chain.st.splitBlast * chain.st.blast, source: 'kspalt' });
    },
  },
  sonne: {
    name: 'Zweite Sonne', parts: ['spalt', 'ant'], reach: ['sunBlast'], text: 'Über den Dächern geht eine Sonne auf und bringt neue Teilchen mit.',
    finale(chain, at) {
      const spot = { x: at.x, y: at.y };
      chain.explode(chain.t + REAKTOR.sunDelay, { ...spot, r: chain.st.sunBlast, source: 'sonne' });
      // Mit Zufall, also ganz zum Schluss und nicht in der Vorschau: Nachschub und ein zweiter Schein.
      chain.luck((rng) => {
        const { w, h } = chain.size;
        // Nur rund um die Sonne: Der zweite Schein holt sie gleich ab. Sonst wäre das Feld danach voller normaler Teilchen.
        const reach = chain.st.sunBlast * REAKTOR.sunShare;
        for (let i = 0; i < REAKTOR.sunRain; i++) {
          const a = rng() * TAU;
          const d = reach * Math.sqrt(rng());
          const x = Math.min(w - RULES.margin, Math.max(RULES.margin, spot.x + Math.cos(a) * d));
          const y = Math.min(h - RULES.margin, Math.max(RULES.margin, spot.y + Math.sin(a) * d));
          chain.spawn(x, y, spot);
        }
        chain.explode(chain.t + REAKTOR.sunAgain, { ...spot, r: reach, source: 'sonne' });
      });
    },
  },
  sturm: {
    name: 'Sturmflut', combos: ['flut', 'walze'], from: 'reaktor', reach: ['stormWidth'], text: 'Flutwelle und Dampfwalze in einer Kette: Beide kommen noch einmal, kreuzen sich und nehmen alles mit.',
    grows: ['stormWidth'],
    finale(chain, at) {
      const half = chain.st.stormWidth / 2;
      const { w, h } = chain.size;
      chain.say('sturm', { half, w, h } satisfies Storm);
      const reach = (q: Particle) => half + KIND_NUMBERS[q.kind].r * RULES.hitShare;
      for (const q of chain.alive()) {
        const times: number[] = [];
        if (Math.abs(q.y - at.y) <= reach(q)) times.push(q.x / w);
        if (Math.abs(q.x - at.x) <= reach(q)) times.push(q.y / h);
        if (times.length) chain.hit(q, chain.t + REAKTOR.stormLead + Math.min(...times) * REAKTOR.stormTime, { x: at.x, y: at.y, source: 'sturm', pulled: false, loose: true });
      }
    },
  },
  dauer: {
    name: 'Dauerfeuer', combos: ['zug', 'kurz'], from: 'reaktor', text: 'Zugabe und Kurzschluss in einer Kette: Alle Finale kommen noch einmal, Schlag auf Schlag.', late: true,
    finale(chain) {
      // Zugabe und Doppelkombis bleiben draußen, sonst endet es nicht.
      const list = chain.acts.map((a) => a.combo).filter(({ id }) => !COMBOS[id].combos && !COMBOS[id].late);
      const step = Math.min(REAKTOR.volley, 1.3 / list.length);
      list.forEach((combo, i) => chain.at(chain.t + REAKTOR.volleyLead + i * step, () => chain.encore(combo, chain.st.volley)));
    },
  },
} satisfies Record<string, ComboInfo>;

export const rules: readonly ChainRule[] = [
  {
    // Enkel: Was aus einem Spalter kommt, zerfällt selbst noch einmal. Die Enkel nicht mehr, damit jede Kette endet.
    onPop(chain, me) { if (me.p.data?.parts) decay(chain, me, me.p.data.parts, 0); },
    worth({ st, length }, p) {
      return (length >= st.breathFar ? 1 + st.breathLast : 1)
        // Kritische Masse und Reinform. Beides sind Schalter.
        * (length >= st.criticalFrom ? st.critical : 1)
        * (p.kind === 'n' ? st.pure : 1);
    },
  },
];

export const skills: Record<keyof typeof REAKTOR_SKILLS, SkillInfo> = {
  spalt: { name: 'Spalter', text: 'Spalter treiben sich jetzt in allen Vierteln herum, meistens zu mehreren.', branch: 'arten', quarter: 'reaktor', unlocks: 'spalt' },
  spalt_n: { name: 'Mehr Splitterkerne', icon: 'zerfall', text: 'Aus einem Spalter kommt noch ein Teilchen mehr heraus.', branch: 'arten', quarter: 'reaktor', need: { spalt: 1 } },
  spalt_x: { name: 'Enkel', icon: 'enkel', text: 'Die neuen Teilchen zerfallen selbst noch einmal. Das Viertel rückt zusammen, damit alle Platz haben.', branch: 'arten', quarter: 'reaktor', need: { spalt_n: 2 } },
  akku_x: { name: 'Notstrom', icon: 'notstrom', text: 'Neue Akkus hingen die ganze Nacht am Kabel und kommen geladen ins Feld.', branch: 'arten', quarter: 'reaktor', need: { akku_n: 3 } },
  kern_n: { name: 'Schneller Kern', icon: 'kern', text: 'Dem Kern reichen weniger Teilchen, dann zündet er.', branch: 'feld', quarter: 'reaktor' },
  kern_r: { name: 'Größerer Kern', icon: 'kernring', text: 'Die Zündung reicht bis über den Zaun.', branch: 'feld', quarter: 'reaktor', need: { kern_n: 1 } },
  kern_x: { name: 'Zweite Zündung', icon: 'kernzwei', text: 'Einmal warm, geht es schneller: In derselben Kette reicht dem Kern ein Drittel der Ladung, um noch einmal zu zünden.', branch: 'feld', quarter: 'reaktor', need: { kern_n: 4 } },
  feld7: { name: 'Reaktorhof', text: 'Der Parkplatz wird nicht mehr gebraucht.', branch: 'feld', quarter: 'reaktor', need: { feld6: 2 } },
  wert4: { name: 'Supraleiter', text: 'Eiskalt und ohne jeden Verlust.', branch: 'strom', quarter: 'reaktor', need: { wert3: 5 } },
  spalt_w: { name: 'Halbe-Halbe', text: 'Spalter teilen alles, auch den Gewinn. Der ist jetzt größer.', branch: 'strom', quarter: 'reaktor', need: { spalt: 1 } },
  kern_w: { name: 'Fernwärme', icon: 'kernstrom', text: 'Jede Zündung vom Kern liefert Strom, bei langer Kette mehr.', branch: 'strom', quarter: 'reaktor', need: { kern_n: 1 } },
  atem3: { name: 'Endloser Atem', text: 'Ab dem 60. Teilchen einer Kette gibt es kein Halten mehr.', branch: 'strom', quarter: 'reaktor', need: { atem2: 3 } },
  ant_x: { name: 'Sendernetz', text: 'Auf ein Teilchen passen jetzt drei Signale, eins von jeder Antenne in der Nähe, und jedes ist stärker.', branch: 'arten', quarter: 'reaktor', need: { ant_n: 3 } },
  rein: { name: 'Reinform', icon: 'rein', text: 'Nur noch vier Sonderlinge in der Mischung, dafür zählen normale Teilchen viel mehr.', branch: 'strom', quarter: 'reaktor', need: { slot2: 1 }, switch: true },
  masse: { name: 'Kritische Masse', icon: 'masse', text: 'Ab dem 80. Teilchen einer Kette zählt jedes noch einmal deutlich mehr.', branch: 'strom', quarter: 'reaktor', need: { slot3: 1 }, switch: true },
  kspalt: { name: 'Volle Spaltung', icon: 'kspalt', text: 'Ringsum teilt sich noch mehr.', branch: 'kombis', quarter: 'reaktor', combo: 'kspalt' },
  sonne: { name: 'Hellere Sonne', icon: 'sonne', text: 'Jetzt braucht wirklich niemand mehr eine Straßenlampe.', branch: 'kombis', quarter: 'reaktor', combo: 'sonne' },
  sturm: { name: 'Sturmwarnung', icon: 'sturm', text: 'Wer am Fenster steht, tritt bitte zurück. Welle und Walze werden breiter.', branch: 'kombis', quarter: 'reaktor', combo: 'sturm' },
  dauer: { name: 'Endlosfeuer', icon: 'dauer', text: 'Beim Dauerfeuer kommt jedes Finale stärker zurück.', branch: 'kombis', quarter: 'reaktor', combo: 'dauer' },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  coreNeed: ['Der Kern zündet bei', count],
  coreBlast: ['Reichweite des Kerns', count],
  coreGain: ['Eine Kernzündung zählt wie', like(0)],
  coreTimes: ['Kernzündungen je Kette', count],
  fission: ['Neue Teilchen je Spalter', count],
  grand: ['Enkel je Teilchen', count],
  value_spalt: ['Ein Spalter zählt wie', like(KIND_NUMBERS.spalt.value)],
  breathLast: ['Mehr Strom ab Teilchen 60', percent],
  pure: ['Normale Teilchen zählen', (v) => t.times(count(v))],
  critical: ['Mehr Strom ab Teilchen 80', (v) => percent(v - 1)],
  splitCount: ['So viele teilen sich', count],
  sunBlast: ['Größe der Sonne', count],
  volley: ['Stärke im Dauerfeuer', percent],
  stormWidth: ['Breite von Welle und Walze', count],
};

import { KIND_NUMBERS, RULES, type BAHNHOF_SKILLS } from '../../data/balance';
import type { Chain, Combo, Popped, Spot } from '../../core/chain';
import type { Labels } from '../labels';
import { count, like } from '../format';
import type { ComboInfo, KindInfo, QuarterInfo, SkillInfo, Zone } from '../types';

export { en } from './en';

/** Meldungen an den Auftritt. path = gefahrene oder geflogene Strecke, der erste Punkt ist der Start. */
export interface Tram { from: Spot; paths: Spot[][] }
export interface Flight { from: Spot; path: Spot[] }
export interface Rose { x: number; y: number; range: number; /** So weit ist die Rose gedreht. */ turn: number }
export interface Roll { from: Spot; to: Spot; width: number; time: number }

/** Der Punkt auf dem Gleis, der p am nächsten liegt. */
const onTrack = (z: Zone, p: Spot): Spot => (z.y === z.y2 ? { x: p.x, y: z.y } : { x: z.x, y: p.y });
const gap = (z: Zone, p: Spot) => { const q = onTrack(z, p); return Math.hypot(q.x - p.x, q.y - p.y); };

/** So viele Teilchen hat der beste einzelne Pfeil oder die beste einzelne Fahrt der Kette getroffen. */
function most(chain: Chain, source: string): number {
  const by = new Map<string, number>();
  for (const { from } of chain.popped) if (from.source === source) by.set(from.x + '|' + from.y, (by.get(from.x + '|' + from.y) ?? 0) + 1);
  return Math.max(0, ...by.values());
}

/** Auf so vielen Gleisen hat die Bahn in dieser Kette etwas getroffen. */
const tracks = (chain: Chain) => new Set(chain.popped.flatMap(({ from }) => (from.source === 'bahn' && from.way ? [from.way[0]!.y === from.way[from.way.length - 1]!.y] : []))).size;

export const quarter: QuarterInfo = {
  name: 'Bahnhof',
  after: 'hafen',
  rule: 'Was auf dem Gleis platzt, ruft zwei Bahnen, und die nehmen auf der Strecke alles mit. Jedes Gleis fährt einmal pro Kette.',
  houses: ['Stellwerk', 'Blumenladen', 'Wartehalle', 'Imbiss', 'Fahrradladen', 'Lokschuppen', 'Postamt', 'Güterhalle', 'Bahnhofshotel', 'Busbahnhof', 'Drehscheibe', 'Hauptbahnhof'],
  home: 'pfeil',
  gifts: { 12: 'Nach jeder Kette liegt ein Teilchen mehr im Feld, bis fünf über voll' },
  wishes: [
    { says: 'Heute fährt hier mal etwas pünktlich.', text: '50 Teilchen mit der Bahn mitnehmen', per: 'ever', count: (c) => c.popped.filter((q) => q.from.source === 'bahn').length },
    { says: 'Gleis 1 wartet. Gleis 2 wartet auch.', text: 'Beide Gleise in einer Kette', per: 'chain', count: (c) => tracks(c) },
    { says: 'Drei Platten auf einen Schlag, das wäre ein Geschäft.', text: 'Ein Pfeil trifft 3 Teilchen', per: 'chain', kind: 'pfeil', count: (c) => most(c, 'pfeil') },
    { says: '45 Briefe, eine Runde. Früher ging das zu Fuß.', text: 'Eine Kette mit 45 Teilchen', per: 'chain', count: (c) => c.length },
    { says: 'Fünf Gäste auf einmal, und ich habe nur vier Kissen.', text: 'Eine Fahrt nimmt 5 Teilchen mit', per: 'chain', count: (c) => most(c, 'bahn') },
  ],
  field: {
    zones(st, w, h, rng) {
      const y = h * (0.28 + 0.44 * rng());
      const x = w * (0.28 + 0.44 * rng());
      return [
        { id: 0, x: 0, y, x2: w, y2: y, r: st.trackWidth },
        { id: 1, x, y: 0, x2: x, y2: h, r: st.trackWidth },
      ];
    },
    // Ein Teil vom Nachschub landet auf dem Gleis, sonst führe die Bahn ins Leere.
    spot(f, rng, st) {
      if (rng() >= st.trackShare) return undefined;
      const z = f.zones[rng() < f.w / (f.w + f.h) ? 0 : 1];
      if (!z) return undefined;
      const off = (rng() - 0.5) * z.r;
      return z.y === z.y2 ? { x: rng() * f.w, y: z.y + off } : { x: z.x + off, y: rng() * f.h };
    },
    onPop(chain, me) {
      const used = chain.memo('gleis', () => new Map<number, number>());
      for (const z of chain.zones) {
        const n = used.get(z.id) ?? 0;
        if (n >= chain.st.trams || gap(z, me) > z.r) continue;
        const start = onTrack(z, me);
        const flat = z.y === z.y2;
        const paths = [-1, 1].map((side) => [start, flat
          ? { x: clamp(start.x + side * chain.st.tramRange, 0, z.x2!), y: z.y }
          : { x: z.x, y: clamp(start.y + side * chain.st.tramRange, 0, z.y2!) }]);
        const hits = paths.reduce((sum, path) => sum + chain.beam({ from: me, path, width: z.r, source: 'bahn', speed: 900, wait: 0.1 }), 0);
        // Liegt nichts auf der Strecke, bleibt die Bahn im Depot und wartet auf eine bessere Gelegenheit.
        if (!hits) continue;
        used.set(z.id, n + 1);
        chain.say('bahn', { from: { x: me.x, y: me.y }, paths } satisfies Tram);
      }
    },
  },
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Fluglinie bis zur Reichweite. Mit Querschläger prallt sie am Feldrand einmal ab und fliegt noch einmal so weit. */
function flight(chain: Chain, at: Spot, dir: Spot, range: number, bounces: number): Spot[] {
  const { w, h } = chain.size;
  const path = [at];
  let { x, y } = at;
  let { x: dx, y: dy } = dir;
  let left = range;
  for (let turn = 0; ; turn++) {
    const toX = dx > 0 ? (w - x) / dx : dx < 0 ? -x / dx : Infinity;
    const toY = dy > 0 ? (h - y) / dy : dy < 0 ? -y / dy : Infinity;
    const edge = Math.max(0, Math.min(toX, toY));
    const go = Math.min(left, edge);
    x += dx * go;
    y += dy * go;
    path.push({ x, y });
    if (go < edge || turn >= bounces) return path;
    if (toX <= toY) dx = -dx;
    if (toY <= toX) dy = -dy;
    left = range;
  }
}
/** Weg von dem, was ihn gezündet hat. Liegt der Funke genau auf ihm, fliegt er zum nächsten Teilchen. */
function heading(chain: Chain, me: Popped): Spot {
  let dx = me.x - me.from.x;
  let dy = me.y - me.from.y;
  if (Math.hypot(dx, dy) < 1) {
    const q = chain.nearest(me.x, me.y, 1)[0]?.q;
    dx = q ? q.x - me.x : 1;
    dy = q ? q.y - me.y : 0;
  }
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}
const flown = (chain: Chain) => chain.memo('pfeile', () => [] as { x: number; y: number; dir: Spot }[]);

export const kinds = {
  pfeil: {
    name: 'Pfeil', hint: 'fliegt weg von dem, was ihn trifft, und nimmt alles auf seiner Bahn mit',
    onPop(chain, me) {
      const dir = heading(chain, me);
      flown(chain).push({ x: me.x, y: me.y, dir });
      const at = { x: me.x, y: me.y };
      const path = flight(chain, at, dir, chain.st.arrowRange, chain.st.arrowBounce);
      chain.beam({ from: at, path, width: chain.st.arrowWidth, source: 'pfeil', speed: 1100, wait: 0.06 });
      chain.say('pfeil', { from: at, path } satisfies Flight);
    },
  },
} satisfies Record<string, KindInfo>;

export const combos = {
  wind: {
    name: 'Windrose', parts: ['pfeil', 's'], reach: ['windRange'], grows: ['windRange'], text: 'Acht Strahlen schießen in alle Himmelsrichtungen.',
    finale(chain, at) {
      const range = chain.st.windRange;
      // Sie dreht sich so, dass die Strahlen möglichst viel treffen. Gerade bleibt sie, wenn das genauso gut ist.
      const near = chain.nearest(at.x, at.y, Infinity, -1, range).map(({ q, d }) => ({ a: Math.atan2(q.y - at.y, q.x - at.x), d, wide: chain.st.windWidth + KIND_NUMBERS[q.kind].r * RULES.hitShare }));
      const met = (turn: number) => near.filter(({ a, d, wide }) => { const off = (((a - turn) % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4); return d * Math.sin(Math.min(off, Math.PI / 4 - off)) <= wide; }).length;
      const turn = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 32).reduce((a, b) => (met(b) > met(a) ? b : a));
      chain.say('wind', { x: at.x, y: at.y, range, turn } satisfies Rose);
      for (let i = 0; i < 8; i++) {
        const a = turn + (i * Math.PI) / 4;
        const end = { x: at.x + Math.cos(a) * range, y: at.y + Math.sin(a) * range };
        chain.beam({ from: at, path: [{ x: at.x, y: at.y }, end], width: chain.st.windWidth, source: 'wind', speed: 560, wait: 0.3 });
      }
    },
  },
  walze: {
    name: 'Dampfwalze', parts: ['pfeil', 'b'], reach: ['rollWidth'], grows: ['rollWidth'], text: 'Eine Walze donnert in Flugrichtung bis zum Rand.',
    finale(chain, at) {
      const arrow = flown(chain).reduce<{ d: number; dir: Spot }>((best, p) => {
        const d = Math.hypot(p.x - at.x, p.y - at.y);
        return d < best.d ? { d, dir: p.dir } : best;
      }, { d: Infinity, dir: { x: 1, y: 0 } });
      const [from, to] = flight(chain, { x: at.x, y: at.y }, arrow.dir, Infinity, 0) as [Spot, Spot];
      const way = Math.hypot(to.x - from.x, to.y - from.y);
      // Egal wie weit: höchstens gut eine Sekunde.
      const time = clamp(way / 620, 0.4, 1.15);
      chain.say('walze', { from, to, width: chain.st.rollWidth, time } satisfies Roll);
      chain.beam({ from: at, path: [from, to], width: chain.st.rollWidth / 2, source: 'walze', speed: Math.max(1, way / time), wait: 0.25, loose: true });
    },
  },
} satisfies Record<string, ComboInfo & { finale(chain: Chain, at: Combo): void }>;

const here = { quarter: 'bahnhof' } as const;
export const skills: Record<keyof typeof BAHNHOF_SKILLS, SkillInfo> = {
  regen: { name: 'Funkenregen', icon: 'regen', text: 'Viel mehr Funken, und alles bringt etwas mehr Strom.', branch: 'zuendung', ...here, need: { kasten: 1 }, switch: true },
  knall: { name: 'Großer Knall', icon: 'knall', text: 'Halb so viele Funken, aber riesige.', branch: 'zuendung', ...here, need: { kasten: 1 }, switch: true },
  funke7: { name: 'Siebter Funke', text: 'Gefunden in der Tasche vom Schaffner.', branch: 'zuendung', ...here, need: { funke: 1 } },
  bahn: { name: 'Längere Strecke', icon: 'gleis', text: 'Die Bahn fährt ab heute bis zur nächsten Haltestelle.', branch: 'feld', ...here },
  feld3: { name: 'Gleisvorfeld', text: 'Zwei Abstellgleise weg, schon ist Platz.', branch: 'feld', ...here, need: { feld2: 2 } },
  takt: { name: 'Dichter Takt', icon: 'uhr', text: 'Jedes Gleis fährt zweimal pro Kette. Pünktlich, ehrlich.', branch: 'feld', ...here, need: { bahn: 3 } },
  pfeil: { name: 'Pfeil', text: 'Pfeile halten sich an keine Viertelgrenze und fliegen jetzt überall mit.', branch: 'arten', ...here, unlocks: 'pfeil' },
  pfeil_n: { name: 'Weiter Flug', icon: 'pfeil', text: 'Rückenwind. Pfeile kommen weiter.', branch: 'arten', ...here, need: { pfeil: 1 } },
  mix5: { name: 'Fünfte Kiste', icon: 'kiste', text: 'Noch ein Sonderling mehr darf gleichzeitig ins Feld.', branch: 'arten', ...here, need: { pfeil: 1 } },
  s_x: { name: 'Durchschuss', icon: 'stern', text: 'Geschosse der Splitter fliegen durch ihr Ziel und treffen, was dahinter steht.', branch: 'arten', ...here, need: { s_n: 2 } },
  pfeil_x: { name: 'Querschläger', text: 'Pfeile prallen am Rand ab und fliegen weiter.', branch: 'arten', ...here, need: { pfeil_n: 3 } },
  s_w: { name: 'Scharfe Kanten', text: 'Frisch geschliffen. Splitter sind jetzt mehr wert.', branch: 'strom', ...here, need: { b_w: 1 } },
  wert2: { name: 'Silberdraht', text: 'Das gute Besteck ist jetzt in der Leitung.', branch: 'strom', ...here, need: { wert1: 5 } },
  gold2: { name: 'Goldregen', text: 'Regenschirm aufspannen, umdrehen, sammeln. Gold kommt noch öfter.', branch: 'strom', ...here, need: { gold: 1 } },
  m_w: { name: 'Altmetall', text: 'Was am Magneten klebt, zahlt der Schrotthändler jetzt besser.', branch: 'strom', ...here, need: { s_w: 1 } },
  kombo1: { name: 'Applaus', text: 'Der ganze Bahnsteig klatscht. Jede Kombi gibt mehr Bonus.', branch: 'kombis', ...here, need: { s_n: 1 } },
  wind: { name: 'Große Windrose', icon: 'rose', text: 'Alle acht Strahlen reichen weiter.', branch: 'kombis', ...here, combo: 'wind' },
  walze: { name: 'Schwere Walze', icon: 'walze', text: 'Breitere Trommel, plattere Straße.', branch: 'kombis', ...here, combo: 'walze' },
  idle2: { name: 'Nachtspeicher', text: 'Größere Tanks im Keller. Auch wenn du länger weg bist, geht nichts verloren.', branch: 'netz', ...here, need: { idle1: 2 } },
};

/** So heißen die Werte dieses Viertels im Baum. */
export const labels: Labels = {
  tramRange: ['Strecke je Bahn', count],
  trams: ['Fahrten je Gleis', count],
  arrowRange: ['Flugweite der Pfeile', count],
  windRange: ['Länge der Strahlen', count],
  rollWidth: ['Breite der Walze', count],
  value_pfeil: ['Ein Pfeil zählt wie', like(KIND_NUMBERS.pfeil.value)],
};

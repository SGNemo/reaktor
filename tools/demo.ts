import type { Plugin } from 'vite';
import * as balance from '../src/data/balance';
import { BRANCHES, COMBOS, KINDS, QUARTERS, SKILLS } from '../src/content';
import { speak } from '../src/content/words';
import { LANGS } from '../src/lang';
import { readFileSync } from 'node:fs';

/**
 * Demo-Build: Alles nach dem Hafen kommt gar nicht erst in die Dateien. Das Plugin streicht beim Bauen in den
 * Sammelstellen (MIXED) jede Zeile, die zu einem späteren Viertel gehört. src/content bleibt dafür, wie es ist.
 * Rutscht doch etwas durch, bricht der Build ab. Ein neues Viertel gehört in LATE.
 */
export const LATE = ['bahnhof', 'fabrik', 'rummel', 'hochhaus', 'reaktor'] as const;
const FOLDER = new RegExp(`/src/content/(${LATE.join('|')})/`);
const MIXED = /\/src\/(data\/balance|content\/(index|labels|looks|sounds|words)|view\/icons)\.ts$/;
const IMPORT = new RegExp(`(^\\.|/content)/(${LATE.join('|')})(/|$)`);
const NUMBERS = new RegExp(`^(${LATE.join('|')})_`, 'i');

const late = LATE as readonly string[];
type Numbers = Record<string, object>;
const raw = balance as unknown as { KIND_NUMBERS: Numbers; COMBO_NUMBERS: Numbers; SKILL_NUMBERS: Numbers; BASE: Record<string, number> };
/** Liest, welche Arten, Kombis und Skills aus einem Ordner kommen. */
const source = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const section = (what: string): Set<string> => {
  const out = new Set<string>();
  for (const q of late) {
    const body = new RegExp(`const ${q.toUpperCase()}_${what} = \\{\\n([\\s\\S]*?)\\n\\}`).exec(source('data/balance.ts'))?.[1];
    if (body === undefined) throw new Error(`Demo: ${q.toUpperCase()}_${what} fehlt in balance.ts`);
    for (const m of body.matchAll(/^ {2}(\w+):/gm)) out.add(m[1]!);
  }
  return out;
};
const kinds = section('KINDS');
const combos = section('COMBOS');
const skills = section('SKILLS');
const baseLate = section('BASE');

/** Bilder, die nur spätere Skills benutzen. */
const icons = (() => {
  const of = (id: string) => SKILLS[id]!.icon ?? SKILLS[id]!.unlocks ?? id;
  // Die Bilder der Äste braucht die Oberfläche auch ohne Skill.
  const keep = new Set([...Object.keys(BRANCHES), ...Object.keys(SKILLS).filter((id) => !skills.has(id)).map(of)]);
  return new Set([...skills].flatMap((id) => [id, of(id)]).filter((id) => !keep.has(id)));
})();
const dropped = new Set([...late, ...kinds, ...combos]);

/** Steht auch in einer Meldung, die alle Fassungen haben, und sagt für sich allein nichts. */
const HARMLESS = ['Freifahrt'];
/** Texte, die in der Demo nirgends stehen dürfen: Namen und Erklärungen später Inhalte. */
export function secrets(): string[] {
  // In jeder Sprache einmal nachsehen.
  const perLang = (get: () => string[]) => { const out = LANGS.flatMap(({ id }) => { speak(id); return get(); }); speak('de'); return out; };
  const names = (o: Record<string, object>, ids: Iterable<string>) => [...ids].flatMap((id) => Object.values(o[id] ?? {}).filter((v): v is string => typeof v === 'string' && /[A-ZÄÖÜ ]/.test(v)));
  const all = perLang(() => [...names(KINDS, kinds), ...names(COMBOS, combos), ...names(SKILLS, skills), ...names(QUARTERS, late)]);
  const kept = perLang(() => [
    ...names(KINDS, Object.keys(KINDS).filter((k) => !kinds.has(k))), ...names(COMBOS, Object.keys(COMBOS).filter((k) => !combos.has(k))),
    ...names(SKILLS, Object.keys(SKILLS).filter((k) => !skills.has(k))), ...names(QUARTERS, ['altstadt', 'hafen']),
  ]).join('\n');
  // Kurze Wörter kommen auch sonst vor („Turm“, „Sonne“), aussagekräftig sind die längeren.
  return [...new Set(all)].filter((t) => t.length > 7 && !kept.includes(t) && !HARMLESS.includes(t));
}

interface Node { type: string; start: number; end: number; [k: string]: unknown }
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && typeof (v as Node).type === 'string';

export function demo(): Plugin {
  /** Grundwerte späterer Viertel, nach denen gemeinsamer Code fragt. Alle anderen Werte fallen weg. */
  let base = '';
  let minified = true;
  return {
    name: 'demo',
    enforce: 'post',
    // Skills zu Kombis zählen nicht mit, die sind auch in der Vollversion unsichtbar, bis man die Kombi findet.
    config: () => ({ define: { __REST__: JSON.stringify({ quarters: late.length, kinds: kinds.size, skills: [...skills].filter((id) => !SKILLS[id]!.combo).length }) } }),
    buildStart() {
      const files = ['core/chain', 'core/field', 'core/game', 'core/wishes', 'content/labels', 'content/altstadt/index', 'content/altstadt/look', 'content/hafen/index', 'content/hafen/look', 'content/schalter/index', 'view/director', 'view/effects', 'view/painter', 'view/replay', 'view/ui', 'view/box', 'view/book', 'view/tree', 'view/treeList', 'view/welcome'];
      const text = files.map((f) => source(f + '.ts')).join('\n') + /HAFEN_SKILLS[\s\S]*?\n\}/.exec(source('data/balance.ts'))![0];
      const used = [...baseLate].filter((k) => new RegExp(`\\b${k}\\b`).test(text));
      base = '...' + JSON.stringify(Object.fromEntries(used.map((k) => [k, raw.BASE[k]])));
    },
    transform(code, id) {
      if (!MIXED.test(id)) return null;
      const file = id.replace(/^.*\/src\//, '');
      const cuts: [number, number, string][] = [];
      let baseDone = false;
      const keyOf = (n: Node): string => { const k = n.key as { name?: string; value?: string } | undefined; return n.type === 'Property' ? k?.name ?? String(k?.value) : ''; };
      const rootOf = (n: unknown): string => { let x = n; while (isNode(x) && x.type === 'MemberExpression') x = x.object; return isNode(x) && x.type === 'Identifier' ? String(x.name) : ''; };
      const isLate = (name: string) => late.includes(name) || NUMBERS.test(name);
      const gone = (n: Node): boolean => {
        if (file === 'view/icons.ts') return icons.has(keyOf(n));
        if (n.type === 'Property') return dropped.has(keyOf(n)) && file !== 'data/balance.ts' || late.includes(keyOf(n)) || isLate(rootOf(n.value));
        return isLate(rootOf(n.type === 'SpreadElement' ? n.argument : n));
      };
      const members = (n: unknown): string[] => (!isNode(n) ? [] : n.type === 'MemberExpression' ? [String((n.property as { name?: string }).name)] : n.type === 'AssignmentExpression' ? [...members(n.left), ...members(n.right)] : []);
      const walk = (n: Node): void => {
        if (n.type === 'ImportDeclaration') { if (IMPORT.test(String((n.source as { value: string }).value))) cuts.push([n.start, n.end, '']); return; }
        if (n.type === 'ExpressionStatement' && members(n.expression).some((m) => dropped.has(m))) { cuts.push([n.start, n.end, '']); return; }
        const list = (n.type === 'ObjectExpression' ? n.properties : n.type === 'ArrayExpression' ? n.elements : null) as (Node | null)[] | null;
        if (list) {
          list.forEach((e, i) => {
            if (!e) return;
            if (!gone(e)) return walk(e);
            const isBase = e.type === 'SpreadElement' && /_BASE$/.test(rootOf(e.argument));
            // Bis zum nächsten Eintrag, samt Komma. Beim letzten bleibt das Komma davor stehen, das ist erlaubt.
            cuts.push([e.start, list[i + 1]?.start ?? n.end - 1, isBase && !baseDone ? base + ', ' : '']);
            if (isBase) baseDone = true;
          });
          return;
        }
        for (const v of Object.values(n)) if (Array.isArray(v)) v.forEach((x) => { if (isNode(x)) walk(x); }); else if (isNode(v)) walk(v);
      };
      walk(this.parse(code) as unknown as Node);
      if (!cuts.length) this.error(`${file}: nichts zu streichen gefunden, passt tools/demo.ts noch?`);
      let out = code;
      for (const [a, b, put] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + put + out.slice(b);
      return { code: out, map: null };
    },
    configResolved(c) { minified = !!c.build.minify; },
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle);
      for (const c of chunks) if (c.type === 'chunk') for (const m of Object.keys(c.modules)) if (FOLDER.test(m)) this.error(`Spätere Inhalte in der Demo: ${m}`);
      // Unverkleinert (nur im Test) stehen noch Kommentare darin.
      if (!minified) return;
      const text = chunks.map((c) => (c.type === 'chunk' ? c.code : typeof c.source === 'string' ? c.source : '')).join('\n');
      const found = secrets().filter((s) => new RegExp(`(?<![\\p{L}\\d])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u').test(text));
      if (found.length) this.error(`Diese Texte verraten spätere Viertel: ${found.join(' | ')}`);
    },
  };
}

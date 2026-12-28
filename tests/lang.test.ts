import { afterEach, describe, expect, it } from 'vitest';
import { COMBOS, KINDS, SKILLS } from '../src/content';
import { describe as effect, LABELS } from '../src/content/labels';
import { isNamed, speak, spoken } from '../src/content/words';
import type { Stat } from '../src/data/balance';
import { fmt } from '../src/core/format';
import { guess, isLang, LANGS, t } from '../src/lang';

/** Alle Texte als „Pfad: Text“. */
const flat = (o: unknown, path = ''): [string, string][] =>
  typeof o === 'string' ? [[path, o]] : typeof o === 'function' ? [[path, String(o)]] : o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => flat(v, `${path}/${k}`)) : [];
const others = LANGS.map((l) => l.id).filter((id) => id !== 'de');

describe('Sprachen', () => {
  afterEach(() => speak('de'));

  it.each(others)('%s: Jeder Text aus den Vierteln ist übersetzt', (id) => {
    const german = flat(spoken());
    speak(id);
    const now = new Map(flat(spoken()));
    expect([...now.keys()].filter((k) => !k.endsWith('/many')).sort()).toEqual(german.map(([k]) => k).sort());
    // Einzelne Wörter dürfen gleich sein (Hotel, Magnet, Jackpot), ganze Sätze nicht.
    expect(german.filter(([k, v]) => v.includes(' ') && now.get(k) === v)).toEqual([]);
    expect([...now].filter(([, v]) => /[äöüß„]|\b(und|der|die|das|nicht|mehr)\b/i.test(v))).toEqual([]);
  });
  it('Zurück auf Deutsch steht alles wieder wie vorher da', () => {
    const before = flat(spoken());
    speak('en');
    speak('de');
    expect(flat(spoken())).toEqual(before);
  });
  it('Zahlen folgen der Sprache', () => {
    expect([999_999, 1_234_567, 45_600_000_000].map(fmt)).toEqual(['999.999', '1,23\u00a0Mio.', '45,6\u00a0Mrd.']);
    speak('en');
    expect([999_999, 1_234_567, 45_600_000_000].map(fmt)).toEqual(['999,999', '1.23M', '45.6B']);
    expect(effect({ mul: { volt: 1.1 } })).toBe('Power per particle +10%');
  });
  it('Englisch: Arten und Kombis stehen immer groß da, alles andere mitten im Satz klein', () => {
    speak('en');
    const line = (name: string) => t.gain('+1', name, isNamed(name));
    expect([line('Power per particle'), line('Black Hole range'), line('Chunk explosion size'), line('Gold chance')]).toEqual(['+1 power per particle', '+1 Black Hole range', '+1 Chunk explosion size', '+1 gold chance']);
    const names = Object.entries(KINDS).filter(([id]) => id !== 'n').map(([, k]) => k.name.toLowerCase());
    const small = flat(spoken()).filter(([, v]) => names.some((n) => new RegExp(`\\b${n}s?\\b`).test(v)));
    expect(small).toEqual([]);
  });
  it('Ein Skill ohne Text zeigt seine Wirkung immer als Zahl', () => {
    // Bei einer neuen Art steht da, was die Art tut.
    const silent = Object.entries(SKILLS).filter(([, s]) => !s.text && !s.unlocks);
    expect(silent.length).toBeGreaterThan(0);
    expect(silent.filter(([, s]) => s.switch || !Object.keys({ ...s.set, ...s.add, ...s.mul }).some((k) => LABELS[k as Stat])).map(([k]) => k)).toEqual([]);
  });
  it('Der Browser entscheidet, Unbekanntes wird Englisch', () => {
    expect(guess(['de-AT', 'en'])).toBe('de');
    expect(guess(['fr-FR', 'en-GB', 'de'])).toBe('en');
    expect(guess(['ja'])).toBe('en');
    expect(isLang('toString')).toBe(false);
  });
  it.each(LANGS.map((l) => l.id))('%s: Die Oberfläche verrät keine Kombi', (id) => {
    speak(id);
    const all = flat(t).map(([, v]) => v).join('\n');
    expect(Object.values(COMBOS).filter((c) => new RegExp(`\\b${c.name}\\b`).test(all)).map((c) => c.name)).toEqual([]);
    // Ein Skill-Text darf nichts über Kombis sagen, die man noch nicht kennt.
    const leaks = Object.entries(SKILLS).filter(([, s]) => !s.combo && Object.values(COMBOS).some((c) => new RegExp(`\\b${c.name}\\b`).test(`${s.name} ${s.text}`)));
    expect(leaks.map(([k]) => k)).toEqual([]);
  });
});

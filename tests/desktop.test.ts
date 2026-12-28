import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import { uploads, vdf } from '../desktop/upload';

const need = createRequire(import.meta.url);
const { makeSteam, startedBySteam } = need('../desktop/steam.cjs') as {
  makeSteam(id: number, load: () => unknown, o?: object): { on: boolean; why: string; award(ids: string[]): void };
  startedBySteam(env: Record<string, string>): boolean;
};
const { place } = need('../desktop/window.cjs') as { place(saved: object, areas: object[]): object };
const quiet = { log: () => undefined };

describe('Steam', () => {
  const fake = (ready: () => boolean) => {
    const got: string[] = [];
    return { got, lib: { init: () => ({ achievement: { isActivated: (id: string) => got.includes(id), activate: (id: string) => ready() && !!got.push(id) } }) } };
  };
  it('läuft ohne App-Nummer und ohne Steam einfach weiter', () => {
    const load = vi.fn();
    makeSteam(0, load).award(['A']);
    expect(load).not.toHaveBeenCalled();
    const s = makeSteam(480, () => { throw new Error('Steam fehlt'); }, quiet);
    expect(s.on).toBe(false);
    expect(s.why).toBe('Steam fehlt');
    s.award(['A']);
  });
  it('gibt jeden Erfolg einmal und nimmt nur gültige Kennungen', () => {
    const { got, lib } = fake(() => true);
    const s = makeSteam(480, () => lib, quiet);
    s.award(['A', 'klein', 5, 'B'] as string[]);
    s.award(['A', 'B', 'C']);
    expect(got).toEqual(['A', 'B', 'C']);
  });
  it('fasst nach, wenn Steam noch nicht so weit ist', () => {
    vi.useFakeTimers();
    let ready = false;
    const { got, lib } = fake(() => ready);
    makeSteam(480, () => lib, quiet).award(['A']);
    vi.advanceTimersByTime(7000);
    expect(got).toEqual([]);
    ready = true;
    vi.advanceTimersByTime(3000);
    expect(got).toEqual(['A']);
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });
  it('erkennt den Start durch Steam', () => {
    expect(startedBySteam({ SteamGameId: '123' })).toBe(true);
    expect(startedBySteam({})).toBe(false);
  });
  it('schreibt eine Vorlage je App-Nummer und veröffentlicht nichts', () => {
    expect(uploads({ full: 0, demo: 0 }, '1')).toEqual({});
    const all = uploads({ full: 1000, demo: 2000 }, '1.0');
    expect(Object.keys(all)).toEqual(['voll', 'demo']);
    expect(vdf(all.demo!)).toContain('"AppID" "2000"');
    expect(vdf(all.demo!)).toContain('"2001"');
    expect(vdf(all.voll!)).toContain('"SetLive" ""');
  });
});

describe('Altes Chrome in der Desktop-Version', () => {
  // Electron 26 hat Chrome 116. Im neueren Browser liefe das hier, auf Steam bliebe das Fenster schwarz.
  const NEWER = /withResolvers|Object\.groupBy|Map\.groupBy|Array\.fromAsync|Promise\.try|RegExp\.escape|Iterator\.(from|concat)|\.getOrInsert|Math\.(f16round|sumPrecise)|\.(isSubsetOf|isSupersetOf|isDisjointFrom|symmetricDifference|isWellFormed|toBase64)\(|(?<!Object)\.(values|keys|entries|matchAll)\([^()]*\)\s*\.(map|filter|some|every|find|reduce|toArray|take|drop|forEach|flatMap)\(/;
  const NEWER_CSS = /scrollbar-(color|width):|light-dark\(|@starting-style|allow-discrete|field-sizing|interpolate-size|calc-size|anchor-name|position-anchor|corner-shape|@function|\((from) var/;
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : [`${dir}/${f.name}`]));
  it('das Spiel benutzt nichts Neueres', () => {
    const bad = files('src').filter((f) => (f.endsWith('.ts') && NEWER.test(readFileSync(f, 'utf8'))) || (f.endsWith('.css') && NEWER_CSS.test(readFileSync(f, 'utf8'))));
    expect(bad).toEqual([]);
  });
});

describe('Fenster', () => {
  const main = { x: 0, y: 0, width: 1920, height: 1040 };
  const right = { x: 1920, y: 0, width: 2560, height: 1400 };
  it('kommt beim ersten Start in die Mitte vom Hauptbildschirm', () => {
    expect(place({}, [main, right])).toMatchObject({ x: 320, y: 140, width: 1280, height: 760 });
  });
  it('bleibt auf dem zweiten Bildschirm und kommt zurück, wenn der weg ist', () => {
    const saved = { x: 2500, y: 200, width: 1400, height: 900 };
    expect(place(saved, [main, right])).toMatchObject(saved);
    expect(place(saved, [main])).toMatchObject({ x: 260, y: 70, width: 1400, height: 900 });
  });
  it('schiebt ein halb verstecktes Fenster ganz ins Bild', () => {
    expect(place({ x: -900, y: -50, width: 1280, height: 760 }, [main])).toMatchObject({ x: 0, y: 0 });
  });
  it('passt auf kleine Laptops mit großer Schrift', () => {
    expect(place({}, [{ x: 0, y: 0, width: 911, height: 472 }])).toMatchObject({ x: 0, y: 0, width: 911, height: 472, minHeight: 472 });
  });
  it('verträgt kaputte Werte', () => {
    expect(place({ x: 'a', width: null }, [main])).toMatchObject({ width: 1280, height: 760 });
  });
});

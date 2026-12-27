import './welcome.css';
import { QUARTERS, SKILLS } from '../content';
import { fmt } from '../core/format';
import { canBuy, cityProgress, costOf, idleRate, isOpen, isQuarterDone, nextGoal, quarterTotal, stats, type GameState } from '../core/game';
import { $, el } from './dom';
import * as sfx from './sfx';

/** So lange muss man weg gewesen sein, damit das Fenster kommt. Darunter reicht der kleine Hinweis. */
export const AWAY = 10 * 60_000;

/** „3 Std. 20 Min.“ */
export function span(ms: number): string {
  const min = Math.floor(ms / 60_000);
  const [d, h, m] = [Math.floor(min / 1440), Math.floor(min / 60) % 24, min % 60];
  if (d) return `${d} ${d > 1 ? 'Tage' : 'Tag'}${h ? ` ${h} Std.` : ''}`;
  return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`;
}

/** Was nach der Pause zu sehen ist: Zeilen mit Name, Text und Fortschritt von 0 bis 1. */
export function todo(g: GameState): { name: string; text: string; part: number; can?: boolean }[] {
  const { name, houses, goals } = QUARTERS[g.quarter];
  const total = quarterTotal(g, g.quarter);
  const i = Math.floor(cityProgress(total, g.quarter) + 1e-6);
  const goal = nextGoal(g);
  const rows: ReturnType<typeof todo> = [];
  if (!isQuarterDone(g, g.quarter) && i < houses.length) rows.push({ name: houses[i]!, text: `${name}, Haus ${i + 1} von ${houses.length}, noch ${fmt(Math.ceil(goals[i]! - total))} kW`, part: cityProgress(total, g.quarter) - i });
  else if (goal) rows.push({ name: QUARTERS[goal].name, text: 'Hier geht es weiter', part: 0, can: true });
  const ready = Object.keys(SKILLS).filter((id) => canBuy(g, id)).length;
  const next = Object.keys(SKILLS).filter((id) => isOpen(g, id)).sort((a, b) => costOf(g, a) - costOf(g, b))[0];
  if (ready) rows.push({ name: ready > 1 ? `${ready} Skills` : '1 Skill', text: 'Der Strom reicht, du kannst kaufen', part: 1, can: true });
  else if (next) rows.push({ name: SKILLS[next]!.name, text: `Nächster Skill, noch ${fmt(Math.ceil(costOf(g, next) - g.strom))} kW`, part: g.strom / costOf(g, next) });
  return rows;
}

/** Fenster nach einer Pause: Was kam rein, was ist als Nächstes dran? */
export class Welcome {
  private count = 0;
  get open(): boolean { return $('welcome').classList.contains('on'); }

  show(g: GameState, away: number, got: number, calm: boolean): void {
    const cap = stats(g).idleHours;
    const rows = todo(g);
    $('welcomeAway').textContent = `Du warst ${span(away)} weg.`;
    const gain = $('welcomeGain');
    gain.hidden = !got;
    $('welcomeFrom').textContent = !got ? '' : away > cap * 3_600_000 ? `Von deinen fertigen Vierteln. Nach ${cap} Stunden ist der Speicher voll.` : `Von deinen fertigen Vierteln, ${fmt(idleRate(g))} kW pro Sekunde.`;
    $('welcomeFrom').hidden = !got;
    $('welcomeRows').replaceChildren(...rows.map((r) => {
      const row = el('div', 'todo' + (r.can ? ' can' : ''));
      const bar = el('i');
      bar.style.setProperty('--p', String(Math.min(1, Math.max(0, r.part))));
      row.append(el('b', '', r.name), el('span', '', r.text), bar);
      return row;
    }));
    $('welcomeTree').hidden = !Object.keys(SKILLS).some((id) => canBuy(g, id));
    $('welcome').classList.add('on');
    $('welcomeGo').focus({ preventScroll: true });
    cancelAnimationFrame(this.count);
    if (got) sfx.welcome();
    const write = (v: number) => { gain.textContent = `+${fmt(Math.floor(v))} kW`; };
    if (calm || !got) return write(got);
    // Zählt von 0,3 bis 1,2 Sekunden hoch und landet, dazu passt der Klang.
    write(0);
    gain.classList.remove('land');
    const t0 = performance.now();
    const step = (t: number) => {
      const e = Math.min(1, Math.max(0, (t - t0 - 300) / 900));
      write(got * (1 - (1 - e) ** 3));
      if (e < 1) this.count = requestAnimationFrame(step); else gain.classList.add('land');
    };
    this.count = requestAnimationFrame(step);
  }
  close(): void { cancelAnimationFrame(this.count); $('welcome').classList.remove('on'); }
}

import type { KASTEN_SKILLS } from '../../data/balance';
import { RULES } from '../../data/balance';
import type { Labels } from '../labels';
import { count, percent } from '../format';
import type { ChainRule, SkillInfo } from '../types';

export { en } from './en';

/**
 * Schaltkasten und die ersten Schalter. Muster für jeden weiteren: Der Skill bekommt `switch: true` und setzt einen Wert,
 * die Regel fragt nur diesen Wert ab. Ausgesteckt bleibt er auf dem Grundwert, dann tut sie nichts.
 */
export const rules: ChainRule[] = [
  {
    // Nachzünder: Wo die normale Kette endet, fällt ein zweiter Funke.
    onCalm(chain) {
      const end = chain.popped[chain.popped.length - 1];
      if (!end || !chain.st.relight) return;
      chain.explode(chain.t + 0.15, { x: end.x, y: end.y, r: RULES.sparkRadius * chain.st.spark * chain.st.relight, source: 'relight' });
    },
  },
  {
    // Domino: Die Kette fängt klein an und wächst mit jedem Glied.
    reach: ({ st, length }) => (st.domino ? Math.min(st.dominoHigh, st.dominoLow + st.domino * length) : 1),
  },
];

export const skills: Record<keyof typeof KASTEN_SKILLS, SkillInfo> = {
  kasten: { name: 'Schaltkasten', icon: 'kasten', text: 'Ein Kasten mit Platz für einen Schalter. Schalter krempeln das Spiel um, du kannst sie jederzeit tauschen.', branch: 'netz', quarter: 'hafen', needAny: { salz: 1, aal: 1 } },
  nach: { name: 'Nachzünder', icon: 'nach', text: 'Wo die Kette endet, zündet ein zweiter, größerer Funke.', branch: 'zuendung', quarter: 'hafen', need: { kasten: 1 }, switch: true },
  domino: { name: 'Domino', icon: 'domino', text: 'Explosionen fangen kleiner an und werden mit jedem Teilchen der Kette größer.', branch: 'welle', quarter: 'hafen', need: { kasten: 1 }, switch: true },
};

export const labels: Labels = {
  slots: ['Schalterplätze', count],
  relight: ['Größe des zweiten Funkens', percent],
  domino: ['Wachstum pro Teilchen', percent],
};

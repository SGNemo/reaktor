import * as altstadt from './altstadt/look';
import * as bahnhof from './bahnhof/look';
import * as fabrik from './fabrik/look';
import * as rummel from './rummel/look';
import * as reaktor from './reaktor/look';
import * as hafen from './hafen/look';
import * as hochhaus from './hochhaus/look';
import type { BlastLook, ComboLook, KindLook, QuarterLook, QuarterStyle, SpecialLook } from '../view/style';
import type { ComboId, Kind, QuarterId } from './types';

/** Aussehen aller Inhalte. Nur die Grafik lädt diese Datei, nie der Kern. */
export const KIND_LOOKS: Record<Kind, KindLook> = { ...altstadt.kinds, ...hafen.kinds, ...bahnhof.kinds, ...fabrik.kinds, ...rummel.kinds, ...hochhaus.kinds, ...reaktor.kinds };
export const COMBO_LOOKS: Record<ComboId, ComboLook> = { ...altstadt.combos, ...hafen.combos, ...bahnhof.combos, ...fabrik.combos, ...rummel.combos, ...hochhaus.combos, ...reaktor.combos };
export const QUARTER_LOOKS: Record<QuarterId, QuarterLook> = { altstadt: altstadt.look, hafen: hafen.look, bahnhof: bahnhof.look, fabrik: fabrik.look, rummel: rummel.look, hochhaus: hochhaus.look, reaktor: reaktor.look };
/** Alle Viertel. specials und blasts darf eins weglassen. */
const ALL: readonly { specials?: Record<string, SpecialLook>; blasts?: Record<string, BlastLook> }[] = [altstadt as object, hafen as object, bahnhof, fabrik, rummel, hochhaus, reaktor];
/** Auftritte von Meldungen (chain.say), aus allen Vierteln, denn Teilchen wandern mit. */
export const SPECIAL_LOOKS: Record<string, SpecialLook> = Object.assign({}, ...ALL.map((v) => v.specials));
/** Auftritte von Explosionen, die nicht von einem Teilchen kommen (explode mit via), nach source. */
export const BLAST_LOOKS: Record<string, BlastLook> = Object.assign({}, ...ALL.map((v) => v.blasts));

const kinds = Object.fromEntries(Object.entries(KIND_LOOKS).map(([k, l]) => [k, l.color])) as Record<Kind, string>;
export const styleOf = (id: QuarterId): QuarterStyle => ({ ...QUARTER_LOOKS[id].style, kinds });

import * as altstadt from './altstadt/look';
import * as hafen from './hafen/look';
import type { ComboLook, KindLook, QuarterLook, QuarterStyle } from '../view/style';
import type { ComboId, Kind, QuarterId } from './types';

/** Aussehen aller Inhalte. Nur die Grafik lädt diese Datei, nie der Kern. */
export const KIND_LOOKS: Record<Kind, KindLook> = { ...altstadt.kinds, ...hafen.kinds };
export const COMBO_LOOKS: Record<ComboId, ComboLook> = { ...altstadt.combos, ...hafen.combos };
export const QUARTER_LOOKS: Record<QuarterId, QuarterLook> = { altstadt: altstadt.look, hafen: hafen.look };

const kinds = Object.fromEntries(Object.entries(KIND_LOOKS).map(([k, l]) => [k, l.color])) as Record<Kind, string>;
export const styleOf = (id: QuarterId): QuarterStyle => ({ ...QUARTER_LOOKS[id].style, kinds });

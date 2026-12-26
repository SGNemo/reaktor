# Neuen Inhalt bauen

Ein Viertel ist ein Ordner: `src/content/<viertel>/`. Darin liegt alles, was dazugehört, damit mehrere gleichzeitig bauen können. Muster: `src/content/hafen/`.

| Datei | Inhalt |
|---|---|
| `src/data/balance.ts`, eigener Abschnitt | alle Zahlen: `_BASE` (neue Werte), `_KINDS`, `_COMBOS`, `_SKILLS`, `_QUARTER` |
| `index.ts` | Namen, Texte, Verhalten: `quarter`, `kinds`, `combos`, `skills`, `labels` (Namen der Werte im Baum), `rules` |
| `look.ts` | Aussehen: Pixelbilder der Arten, Farben, Stadtplan, Zeichnung der Feldregel, Auftritt der Kombis |

Eingetragen wird ein Viertel einmal unten in `balance.ts` und in `src/content/index.ts`, `labels.ts` und `looks.ts`. Fehlt etwas, meldet es `npm run check`.

## Skills
- Zahlen: `cost`, `grow` (Preis je Stufe), `max`, Wirkung `set` (Liste je Stufe), `add`, `mul` (je Stufe). Gerechnet wird erst `set`, dann `add`, dann `mul`, über alle Skills hinweg.
- Inhalt: `branch`, `quarter`, `need` (alle nötig), `needAny` (einer reicht), `combo` (unsichtbar bis zur Entdeckung), `unlocks` (neue Art), `switch` (wirkt nur eingesteckt, Muster in `src/content/schalter/`), `icon`.
- Der Platz im Fenster ergibt sich von selbst: Ast = Richtung, Viertel = Ring.
- Eine id bleibt für immer, sie steht im Spielstand. „Jetzt“ und „danach“ zeigt das Fenster selbst, darum keine Zahlen in Texte schreiben.

## Geschenke und Wünsche
- **Geschenk:** in `_QUARTER` unter `gifts`, Hausnummer ab 1, Wirkung wie bei einem Skill. `...GIFTS` bringt die beiden Geschenke mit, die jedes Viertel hat (Haus 4 und 8), Haus 12 ist das eigene. Den Text macht das Spiel aus `labels`, ein eigener steht im Viertel unter `gifts`.
- **Wunsch:** in `_QUARTER` unter `wishes` nur `{ goal, reward }` (rund 3 Runs Strom), im Viertel an derselben Stelle `{ text, per, count, kind? }`. `count(chain)` liest die fertige Kette: `popped`, `from.source`, `from.shot`, `fired`, `golds`, `jackpots`, `cleared` oder eigenes aus `chain.memo`. `per`: `chain` = in einer Kette, `run` = in einem Run, `ever` = über alle Runs. Mit `kind` wartet er, bis die Art im Feld ist.
- Es ist immer ein Wunsch offen, ab Run 2. Die Belohnung geht in die Kasse und macht keine Häuser hell. Ein Wunsch darf nie eine Kombi verraten.
- **Andenken:** in `look.ts` unter `keepsakes` ein Pixelbild je Wunsch, etwa 9 x 9. Es steht danach auf einer Kreuzung.
- Nur für die erste Kette im Run: `firstSpark` (Faktor auf den Funken) und `firstGold` (Vorsprung auf der Jackpot-Uhr). `field.turn` zählt die Funken im Run.
- Verbucht wird eine Kette mit `bank(g, chain)` aus `src/core/wishes.ts`, im Spiel und im Bot.

## Schalter und Mischung
- Ein Schalter ist ein Skill mit `switch: true`, der einen Wert setzt, und eine Regel, die nur diesen Wert abfragt. Schaltkasten, Baum und Zufallstest kennen ihn dann von selbst.
- Mehr Plätze: `add: { slots: 1 }` für Schalter, `add: { mix: 1 }` für Sonderarten.
- Eine neue Art steht mit `unlocks` von selbst in der Mischung. Ihr `hint` ist dort der Erklärtext.

## Kette
Reihenfolge: normale Kette, bekannte Kombis, unbekannte Kombis, zuletzt alles mit Zufall. Die Vorschau rechnet die ersten beiden Schritte und ist darum nie zu hoch.
- Eine Art hat `onPop`, `onHit` (`stay` = Stockwerke, `absorb` = Ladung), `onPlace`, `onTurn` (nach jedem Funken). Eigener Zustand steht in `p.data`, bei Flächen in `zone.data`. Nur Zahlen, die Vorschau kopiert ihn. `onPlace` bekommt `add(kind)` und kann so einen Partner dazulegen. Mit `most` in den Zahlen der Art gibt es höchstens so viele auf dem Feld.
- Schalter, Meister-Skills und Ähnliches sind Regeln (`ChainRule`): `onSpark`, `onPop`, `worth` (Faktor auf den Strom), `reach` (Faktor auf den Radius), `onCalm` (normale Kette durch). Sie laufen immer und fragen `chain.st`, ob sie gelten. Einhängen über `RULE_LIST`.
- Bausteine: `hit`, `explode`, `shoot`, `beam` (fährt eine Strecke ab, auch mit Knick), `pull`, `nearest`, `alive`, `at`, `amplify`, `bonus`, `spawn`, `memo`, `say`.
- Zufall gibt es nur in `chain.luck(...)`. Was dort passiert, zeigt die Vorschau nicht.
- Beim Auslösen muss `from` genau der Ort des geplatzten Auslösers sein, sonst fehlt die Leitung.
- `way` an `from` legt den Weg der Leitung fest, zum Beispiel am Gleis entlang. `beam` setzt ihn selbst.
- `spot` in der Feldregel schlägt Plätze für den Nachschub vor.
- Doppelkombi: `combos` statt `parts`.

## Auftritte
Der Kern meldet, was passiert, das `look.ts` zeigt es zur richtigen Zeit. Am Ergebnis ändert das nichts.
- `chain.say(name, data)`: einmaliges Ereignis. Auftritt in `export const specials` mit `play`, `draw`, `time` (Mindestdauer) und `hint` (blass in der Vorschau). Neues Viertel mit Auftritten in `looks.ts` bei `ALL` eintragen.
- `chain.explode(t, { ..., source, via: me })`: Eine Fläche explodiert, weil `me` sie ausgelöst hat. Auftritt in `export const blasts` unter dem Namen `source`.
- `chain.show('zone', zone)` nach jeder Änderung an `data`, dann zeichnet `zone()` den Stand, der gerade zu sehen ist. `soon` ist beim Zielen der Stand nach der Kette. Bei Teilchen `chain.show('particle', p)` und `KindLook.mark`.
- Kombi: `play` am Anfang, `draw` jedes Bild, `boom` je Explosion. Als `source` die id der Kombi nehmen, dann behalten die Treffer ihr Tempo. `loose: true` am Treffer lässt die Leitung weg.
- `life(p, { lit, now })` im `look`: Leben in der Stadt unter dem Feld, jedes Bild, zum Beispiel Schiffe oder ein Leuchtfeuer ab Haus 12.

## Prüfen
Der Zufallstest „verspricht nie zu viel“ nimmt jedes Viertel, jede Art und jeden Skill von selbst mit. Er muss grün sein, bevor etwas nach `main` geht.

# Neuen Inhalt bauen

Ein Viertel ist ein Ordner: `src/content/<viertel>/`. Darin liegt alles, was dazugehört, damit mehrere gleichzeitig bauen können. Muster: `src/content/hafen/`.

| Datei | Inhalt |
|---|---|
| `src/data/balance.ts`, eigener Abschnitt | alle Zahlen: `_BASE` (neue Werte), `_KINDS`, `_COMBOS`, `_SKILLS`, `_QUARTER` |
| `index.ts` | Namen, Texte, Verhalten: `quarter`, `kinds`, `combos`, `skills`, `labels` (Namen der Werte im Baum), `rules` |
| `en.ts` | Dieselben Texte auf Englisch, mit denselben Schlüsseln. Weitere Sprache: Datei daneben, Zeile in `src/content/words.ts` und `src/lang/index.ts` |
| `look.ts` | Aussehen: Pixelbilder der Arten, Farben, Stadtplan, Zeichnung der Feldregel, Auftritt der Kombis |

Eingetragen wird ein Viertel einmal unten in `balance.ts` und in `src/content/index.ts`, `labels.ts` und `looks.ts`. Fehlt etwas, meldet es `npm run check`.

## Skills
- Zahlen: `cost`, `grow` (Preis je Stufe), `max`, Wirkung `set` (Liste je Stufe), `add`, `mul` (je Stufe). Gerechnet wird erst `set`, dann `add`, dann `mul`, über alle Skills hinweg.
- Inhalt: `branch`, `quarter`, `need` (alle nötig), `needAny` (einer reicht), `combo` (unsichtbar bis zur Entdeckung), `unlocks` (neue Art), `switch` (wirkt nur eingesteckt, Muster in `src/content/schalter/`), `icon`.
- Der Platz im Fenster ergibt sich von selbst: Ast = Richtung, Viertel = Ring.
- Eine id bleibt für immer, sie steht im Spielstand. „Jetzt“ und „danach“ zeigt das Fenster selbst, darum keine Zahlen in Texte schreiben.

## Ton der Texte
- Reine Verstärkungen haben keinen Text, die Zahl reicht. Text bekommt nur, was neu ist: Arten, Schalter, neue Regeln.
- Ein Satz sagt, was es macht, so kurz und konkret wie möglich: „Pfeile fliegen weiter.“ Keine Witze, keine Bilder, keine Sprüche von Bewohnern. Gleiche Wirkung heißt gleicher Satz. Die Zahl steht daneben und wird nicht wiederholt.
- Feldregeln: höchstens zwei kurze Sätze, kein „Stichwort: Erklärung“. Kombis: nur, was passiert, das Rezept zeigen die Symbole. Bei zwei Kombis in einer Kette steht es im Text.
- Feste Wörter: Spezialteilchen (alle Arten außer den normalen), Nachtstrom, „ab dem 20. Teilchen“. Englisch: specials, night power.

## Geschenke und Wünsche
- **Geschenk:** in `_QUARTER` unter `gifts`, Hausnummer ab 1, Wirkung wie bei einem Skill. `...GIFTS` bringt die beiden Geschenke mit, die jedes Viertel hat (Haus 4 und 8), Haus 12 ist das eigene. Den Text macht das Spiel aus `labels`, ein eigener steht im Viertel unter `gifts`.
- **Wunsch:** in `_QUARTER` unter `wishes` nur `{ goal, reward }` (rund 3 Runs Strom), im Viertel an derselben Stelle `{ text, per, count, kind? }`. `count(chain)` liest die fertige Kette: `popped`, `from.source`, `from.shot`, `fired`, `golds`, `jackpots`, `cleared` oder eigenes aus `chain.memo`. `per`: `chain` = in einer Kette, `run` = in einem Run, `ever` = über alle Runs. Mit `kind` wartet er, bis die Art im Feld ist.
- Es ist immer ein Wunsch offen, ab Run 2. Die Belohnung geht in die Kasse und macht keine Häuser hell. Ein Wunsch darf nie eine Kombi verraten.
- **Andenken:** in `look.ts` unter `keepsakes` ein Pixelbild je Wunsch, etwa 9 x 9. Es steht danach auf einer Kreuzung.
- Nur für die erste Kette im Run: `firstSpark` (Faktor auf den Funken). `field.turn` zählt die Funken im Run.
- Verbucht wird eine Kette mit `bank(g, chain)` aus `src/core/wishes.ts`, im Spiel und im Bot.

## Türme und was sonst stehen bleibt
- `field.kind(f, st)` in der Feldregel sagt, welche Art als Nächstes nachkommt, zum Beispiel ein Turm, solange welche fehlen. `undefined` = wie immer. Die Art braucht `share_<id>: 0`, dann steht sie in keiner Mischung.
- Meldet `onHit` `stay`, trägt das Kettenglied `stays: true`. So ein Teilchen lässt sich nicht wegziehen. Wann es wieder treffbar ist, regelt die Art selbst (`p.due`, Muster: `turm`).
- Ein Auftritt mit `hold: true` in `specials` bleibt bis zum Ende der Kette im Bild.

## Schalter und Mischung
- Ein Schalter ist ein Skill mit `switch: true`, der einen Wert setzt, und eine Regel, die nur diesen Wert abfragt. Schaltkasten, Baum und Zufallstest kennen ihn dann von selbst.
- Mehr Plätze: `add: { slots: 1 }` für Schalter, `add: { mix: 1 }` für Spezialteilchen.
- Eine neue Art steht mit `unlocks` von selbst in der Mischung. Ihr `hint` ist dort der Erklärtext.

## Kette
Reihenfolge: normale Kette mit den bekannten Kombis, dann unbekannte Kombis, zuletzt alles mit Zufall. Die Vorschau rechnet den ersten Schritt und ist darum nie zu hoch.
- Eine bekannte Kombi zündet mitten in der Kette, sobald die Kette ihr die Ziele wegnimmt (`RULES.comboHold`), sonst am Ende der Wellen. Dafür zählt `chain.probe` nach, was sie gerade treffen würde. **Darum läuft jedes `finale` auch auf einer Probekopie:** Teilchen nur über `alive`, `nearest` und die Bausteine anfassen, nichts außerhalb der Kette ändern, Werte immer aus `chain.st` nehmen.
- Jede Kombi, die um einen Punkt herum wirkt, nennt in `reach` die Werte, die dabei wachsen dürfen (zum Beispiel `['holeRadius']`). Liegt in der Nähe zu wenig, holt sie damit weiter aus, bis zu `RULES.comboStretch`. Zielt sie frei, dann dorthin, wo am meisten liegt (Muster: Karussell, Windrose).
- Trifft sie trotzdem nichts, ist sie `dry`: Bonus ja, `finale` nein, im Bild nur ein Blitz mit Namen.
- Eine Art hat `onPop`, `onHit` (`stay` = Stockwerke, `absorb` = Ladung), `onPlace`, `onTurn` (nach jedem Funken). Eigener Zustand steht in `p.data`, bei Flächen in `zone.data`. Nur Zahlen, die Vorschau kopiert ihn. `solid` an einer Fläche hält ihre Mitte frei von Teilchen. `onPlace` bekommt `add(kind)` und kann so einen Partner dazulegen. Mit `most` in den Zahlen der Art gibt es höchstens so viele auf dem Feld. Mit `chance` (Name einer Zahl) kommt die Art nicht über die Mischung, sondern selten von selbst nach.
- Schalter, Meister-Skills und Ähnliches sind Regeln (`ChainRule`): `onSpark`, `onPop`, `worth` (Faktor auf den Strom), `reach` (Faktor auf den Radius), `onCalm` (normale Kette durch), `onFinale` (eine Kombi zündet wirklich). Sie laufen immer und fragen `chain.st`, ob sie gelten. Einhängen über `RULE_LIST`.
- Bausteine: `hit`, `explode`, `shoot`, `beam` (fährt eine Strecke ab, auch mit Knick), `pull`, `nearest`, `alive`, `at`, `amplify`, `bonus`, `spawn`, `memo`, `say`.
- `chain.acts` sind die gezündeten Finale mit Ort und Trefferzahl. `chain.encore(kombi, kraft)` spielt eins noch einmal, größer oder kleiner. Was dabei wachsen soll, nennt die Kombi in `grows` (Zahlen aus `Stats`), Explosionen wachsen von selbst. `late: true` lässt eine Kombi warten, bis alle anderen Finale durch sind.
- Zufall gibt es nur in `chain.luck(...)`. Was dort passiert, zeigt die Vorschau nicht.
- `spawn(x, y, from)` legt ein normales Teilchen ins Feld. `from` ist der Ort des Auslösers, von dort fliegt es heraus. Aus einem Teilchen heraus erst nach 0,3 s (`chain.at`), sonst räumt dessen eigene Explosion es gleich mit ab. Was übrig bleibt, liegt beim nächsten Funken noch da. Die Vorschau zeigt neue Plätze als leeren Kreis.
- Beim Auslösen muss `from` genau der Ort des geplatzten Auslösers sein, sonst fehlt die Leitung.
- `way` an `from` legt den Weg der Leitung fest, zum Beispiel am Gleis entlang. `beam` setzt ihn selbst.
- `beam` mit `loose` meldet die Treffer ohne eigene Leitung (die Bahn selbst ist der Weg), `share` ist die Stelle auf der Strecke, danach richtet die Wiedergabe, wann ein Teilchen dran ist. `shoot` nimmt am Ende die Strecke, die ein Geschoss hinter dem Ziel weiterfliegt (`pierce`).
- `spot` in der Feldregel schlägt Plätze für den Nachschub vor.
- Doppelkombi: `combos` statt `parts`. Mit `from` zündet sie erst ab diesem Viertel, sonst taucht sie schon früher auf.

## Klang
Alles steht in `src/content/sounds.ts` und wird über die id gefunden. Für fast alles aus `docs/DESIGN.md` gibt es schon einen Eintrag, ohne Eintrag klingt ein Standard. In `look.ts` gehört kein Ton, auch nicht in `play` und `boom`.
- `COMBO_SOUNDS`: Finale einer Kombi. `s.at(t)` = echte Sekunden bis zum Moment t der Kette, Zeitstopp und Zeitlupe sind drin. `s.boom(i, t)` ist die Explosion Nummer i der Kombi. So liegt der Knall auf dem Bild. Zu leise oder zu laut: `COMBO_LEVEL`.
- `ARM_SOUNDS`: Vorahnung, wenn beide Teile geplatzt sind.
- `KIND_SOUNDS`: Zusatz, wenn eine Art platzt. `SOURCE_SOUNDS`: Zusatz nach `from.source`, zum Beispiel Wasser.
- `RULE_SOUNDS`: Feldregel und Meldungen. Der Name ist der aus `chain.say` oder `source` aus `explode` mit `via`, er klingt dann von selbst. Eine Explosion mit `via` ohne Eintrag nimmt den Klang des Viertels.
- `MOODS`: Musik des Viertels (Tonleiter, Tempo, Akkorde, Instrumente, Geräusch). Mehr leuchtende Häuser = mehr Instrumente.
- `src/content/cityVoices.ts`: Stimme jedes Hauses (Reihenfolge wie die Häuser), Geräusche im Dunkeln und die Melodie des Viertels. `streets` in `music.ts` verteilt sie. Neue Stimme: Verstärkung 1 eintragen, `npm run klang -- stimmen`, dann anpassen, alle sollen im lautesten Moment um -30 liegen.
- Bausteine: `aside(ort, laut, wartezeit, klang)` spielt einen fertigen Klang woanders und später. `tone`, `hiss` (Rauschen), `bell` (Glocke), `boom`, `chord`. Töne mit `step(i)` nehmen, dann passen sie zur Musik. `chord` stimmt von selbst.
- Neuer Moment im Ablauf: benannte Funktion in `src/view/sfx.ts`, nie Töne direkt in `director.ts`.
- Häufige Klänge bremsen: `rare(name, sekunden)`. Eine Kette im Reaktor hat fast 180 Glieder in 6 Sekunden.
- Danach `npm run klang` (misst auch eine echte Kette je Viertel): Finale sollen im lautesten Moment zwischen -18 und -11 liegen, Spitze unter 0,98.

## Auftritte
Der Kern meldet, was passiert, das `look.ts` zeigt es zur richtigen Zeit. Am Ergebnis ändert das nichts.
- `chain.say(name, data)`: einmaliges Ereignis. Auftritt in `export const specials` mit `play`, `draw`, `time` (Mindestdauer) und `hint` (blass in der Vorschau). Neues Viertel mit Auftritten in `looks.ts` bei `ALL` eintragen.
- `chain.explode(t, { ..., source, via: me })`: Eine Fläche explodiert, weil `me` sie ausgelöst hat. Auftritt in `export const blasts` unter dem Namen `source`.
- `chain.show('zone', zone)` nach jeder Änderung an `data`, dann zeichnet `zone()` den Stand, der gerade zu sehen ist. `soon` ist beim Zielen der Stand nach der Kette. Bei Teilchen `chain.show('particle', p)` und `KindLook.mark`.
- Pflicht im `look`: `pop` je Art (wie sie zündet, Formen in `src/view/pops.ts`) und `sign` je Kombi (ihr Zeichen als Licht in der Stadt, `src/view/signs.ts`).
- Kombi: `play` am Anfang, `draw` jedes Bild, `boom` je Explosion. Als `source` die id der Kombi nehmen, dann behalten die Treffer ihr Tempo. `loose: true` am Treffer lässt die Leitung weg.
- `starts` im `look`: zu jedem der zwölf Häuser, womit es anspringt (Liste in `src/view/starts.ts`). Es soll zum Haus passen.
- `life(p, { lit, now, on, shine })` im `look` (`on(x, y)`: ist es dort hell? `shine(x, y)`: wie hell, 0 bis 1, damit Fahrzeuge weich im Dunkeln verschwinden, Bausteine Rauch und Züge in `src/view/life.ts`): Leben in der Stadt unter dem Feld, jedes Bild, zum Beispiel Schiffe oder ein Leuchtfeuer ab Haus 12.
- Wasser: Alles, was die Karte als `WATER` malt, lebt von selbst. `water.still: true` nimmt man für offenes Meer neben Becken der Feldregel, dann bleibt es dunkel und ruhig. Flächen der Feldregel werden mit `pools: true` und `p.water.pool(x, y, r, power)` in `zone` zu Wasser. `fx.splash` macht eine Welle, `fx.bolt(von, nach, becken)` lässt Strom übers Wasser springen.

## Karte eines Viertels
`map.ts` neben `look.ts`, gemalt wird mit dem Baukasten `Kit` aus `src/view/mapkit.ts`. Er weiß bei jedem Pixel, ob dort Straße, Wasser, Haus, Platz oder Gleis liegt. Daraus kommen Licht, Spiegelungen, Autos und der Weg des Stroms von selbst.
- Reihenfolge in `build(k)`: Wasser, Straßen (`street`, `ring`, `split`), dann `pave`, Plätze und Grün, Nachbarhäuser, zum Schluss die zwölf Häuser mit `house(i, ...)`. Fenster, die dabei entstehen, gehören diesem Haus.
- Größe: `zoom` im `CityPlan` sagt, wie viele Bildschirmpixel ein Stadtpixel groß ist (Altstadt 1,63 bis Reaktor 1,155, kleiner = größere Karte). `PIXEL` in `src/view/style.ts` ist darum veränderlich, der Painter setzt es je Viertel. Nie eine feste 2 rechnen. Das Spielfeld hängt nicht daran. Krumme Vergrößerung hält `src/view/sharp.ts` scharf.
- Besondere Orte (Zoo, Arena, Solarfeld) stehen in `places.ts` daneben. Vor `pave` nimmt `k.take(felder, fx, fy, minB, minH)` ein großes Feld, gemalt wird es danach. Passt der Ort in ein kleines Fenster nicht, fällt er weg. Jeden Ort gibt es nur einmal.
- Nur helle Farben angeben, die Nacht rechnet der Baukasten selbst.
- `mark(name, x, y)` merkt sich Orte für `life`, zum Beispiel Schlote, Dampf oder die Strecke der Achterbahn.
- `tests/karten.test.ts` prüft jede Karte in mehreren Fenstergrößen, auch hochkant.

## Prüfen
Der Zufallstest „verspricht nie zu viel“ nimmt jedes Viertel, jede Art und jeden Skill von selbst mit. Er muss grün sein, bevor etwas nach `main` geht.

## Fenstergröße
- `main.ts` vergrößert die ganze Seite auf großen Monitoren in halben Stufen (`--u`, ab 1150 Pixel Höhe). In der Ansicht darum immer mit `painter.w` und `painter.h` rechnen, nie mit `innerWidth` oder rohem `clientX`.
- Namen von Vierteln mit Verb schreibt `quarterSays` aus `src/content/index.ts`, wegen „Hochhäuser leuchten“.

## Wenn etwas schiefgeht
- **Spielstand** (`src/view/storage.ts`): Neben dem Stand liegt eine Sicherung (`-sicher`), höchstens drei Minuten alt. Ist der Stand kaputt oder weg, springt sie von selbst ein. Der kaputte Text bleibt unter `-alt` liegen. Kaputte Zahlen speichert `saveGame` nie, es wirft lieber.
- **Zwei Fenster**: Hat ein anderes gespeichert, speichert dieses nichts mehr und lädt neu, sobald man es benutzt.
- **Fehler** (`src/view/trouble.ts`): Ein einzelner Aussetzer im Bildtakt läuft weiter, drei hintereinander halten das Spiel an und zeigen das Fenster mit Bericht. Danach wird nichts mehr gespeichert, der letzte gute Stand bleibt. In den Bericht gehören nie Ordner, Adressen oder der Spielstand. Wieder ein Halt nach dem Neuladen: Dann bietet das Fenster die Sicherung an.
- **Meilensteine** (`src/core/milestones.ts`): Kennungen, Namen und Texte für Erfolge auf Steam. Kennungen nie ändern, nur ergänzen. Keine Kombi beim Namen nennen.
- **Version** steht in `package.json`, das Menü zeigt sie. Bei jeder Veröffentlichung auf Steam hochzählen.

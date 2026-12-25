# Look: Luftbild

Ich spiele direkt auf einer dunklen Pixel-Stadt von oben. Sie wirkt wie eine Platine, die ich verbinde: Straßen sind Leiterbahnen, Häuser sind Bauteile, jede Kette schließt den Stromkreis.

- Feld und Stadt sind ein Bild. Keine Leiste, die das Feld verdeckt.
- Alles aus Code. Ein Bildpixel ist 2 x 2 Bildschirmpixel groß, ohne Weichzeichnen. Die 12 Häuser sind größer, haben eine eigene Dachfarbe und Beinchen wie ein Chip. An Kreuzungen sitzen Lötpunkte.
- Die Stadt gibt es zweimal, dunkel und beleuchtet. Licht deckt die beleuchtete Fassung gerastert auf (Bayer-Matrix 4 x 4): Jeder Pixel ist an oder aus. Das ist das Markenzeichen.
- Strom läuft in rechten Winkeln und nimmt eine Straße, wenn eine auf dem Weg liegt. Die Vorschau zeigt die Leitungen blass.
- Man muss immer sehen, was was auslöst: Der Strom läuft sichtbar vom Auslöser los, und erst wenn er ankommt, platzt der Nachbar. Die Leitung hat die Farbe des Auslösers und einen dunklen Rand, auch auf hellen Straßen.
- Lange Ketten bleiben übersichtlich: Der neueste Schritt ist dick und hell, ältere werden zu schmalen Leiterbahnen. Leitungen in derselben Straße liegen nebeneinander. Die Stadt wird während der Kette etwas dunkler.
- Nach der Kette bündeln sich die Zuleitungen auf der Straße zu einer Leitung bis ins nächste Haus.
- Jede Explosion beleuchtet kurz die Häuser um sich herum.
- Beim nächsten Haus gehen Fenster einzeln an. Ist es fertig, bleibt das Licht mit 46 % Deckkraft an, und kleine Autos fahren.
- Teilchen müssen immer lesbar sein: dunkler Hof, darüber farbiger Schein.
- Farben: Nacht #0b0818, Straßenlicht #f08a3e, Akzent #ffb255, Schrift #fff1d6, Teilchen #5fe3ff (Lampe), Brocken #ff8a3c (Block mit Blitz), Splitter #ff6ac8 (Stern), Magnet #ff4f5e (Hufeisen), Gold #ffd23c.
- Schrift: Jersey 15, kleine Texte in Barlow. Beide liegen im Repo, Lizenz SIL Open Font License 1.1 (`src/assets/fonts`).

Farben und Formen stehen in `src/view/style.ts`, damit spätere Viertel eigene bekommen können.

## Spielgefühl
- Ketten starten langsam und ziehen an. Töne liegen auf festem Takt und steigen.
- Vor einer Kombi: Zeitstopp, Dunkelheit, Zeitlupe. Ab dem zweiten Mal im selben Run kürzer.
- Effekte ändern nur Tempo und Bild, nie das Ergebnis.
- Clunky ist ein Fehler, kein Detail.

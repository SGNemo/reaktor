# Balancing

Für alle, die Preise, Ziele oder Wirkungen festlegen. Inhalt und Skills stehen in `docs/DESIGN.md`, die gültigen Zahlen in `src/data/balance.ts`. Die Kurve hier kommt aus `tools/bot/ziel.ts` und lässt sich mit `npm run ziel` neu ausgeben.

## Zielkurve
Gerechnet für normales Spiel: zielt locker, kauft meistens das Billigste.

| Viertel | Minuten | Ende bei | Runs | Strom pro Run | Ziel (letztes Haus) | Stufen | Preis Anfang / Mitte / Ende | Idle pro Minute |
|---|---|---|---|---|---|---|---|---|
| Altstadt | 25 | 0,4 h | 28 | 140 bis 28 Tsd. | 146 Tsd. | 28 | 132 / 1,9 Tsd. / 26 Tsd. | 622 |
| Hafen | 65 | 1,5 h | 78 | 56 Tsd. bis 560 Tsd. | 17 Mio. | 38 | 109 Tsd. / 345 Tsd. / 1,1 Mio. | 13 Tsd. |
| Bahnhof | 90 | 3,0 h | 96 | 1,1 Mio. bis 11 Mio. | 422 Mio. | 50 | 2,1 Mio. / 6,5 Mio. / 21 Mio. | 240 Tsd. |
| Fabrik | 110 | 4,8 h | 110 | 22 Mio. bis 224 Mio. | 9,6 Mrd. | 53 | 44 Mio. / 140 Mio. / 442 Mio. | 4,5 Mio. |
| Rummel | 130 | 7,0 h | 120 | 448 Mio. bis 4,5 Mrd. | 210 Mrd. | 56 | 912 Mio. / 2,9 Mrd. / 9,1 Mrd. | 83 Mio. |
| Hochhäuser | 145 | 9,4 h | 124 | 9,0 Mrd. bis 90 Mrd. | 4,4 Bio. | 51 | 21 Mrd. / 66 Mrd. / 207 Mrd. | 1,5 Mrd. |
| Reaktor | 155 | 12,0 h | 129 | 179 Mrd. bis 1,8 Bio. | 90 Bio. | 52 | 423 Mrd. / 1,3 Bio. / 4,2 Bio. | 30 Mrd. |

Zusammen 12,0 h, 328 Stufen, 686 Runs.

- Strom pro Run wächst in jedem Viertel um das 20-fache: doppelt so viel sofort beim Betreten, der Rest über die Skills.
- 330 Stufen auf 12 Stunden heißt: am Anfang ein Kauf pro Run, am Ende alle 2 bis 3 Runs.
- Die größte Zahl (90 Bio.) liegt weit unter der Grenze, bis zu der der Browser genau rechnet (9 Brd.).
- Das gilt nur bei rund x20 Strom pro Viertel. Gebaut sind es mehr: Das letzte Haus im Reaktor liegt bei 0,78 Brd., also bei einem Zwölftel der Grenze. Weiter hoch darf es nicht mehr viel gehen.

Eine Strecke gilt als Fehler, wenn mehr als 6 Runs lang nichts kaufbar ist, das Viertel mehr als 30 % von seiner Zeit abweicht oder Zielen weniger als 50 % mehr bringt als blindes Klicken.

## Formeln
**Preis einer Stufe.** `Preis = 0,95 x Strom pro Run an dieser Stelle x Runs im Viertel / Stufen im Viertel`, gerundet auf zwei zählende Stellen. Die Stelle ist der Platz im Viertel: früh 0 bis 0,3, mittel 0,3 bis 0,65, spät 0,65 bis 1.
- In Runs sind das 0,9 (Altstadt) bis 2,4 (Reaktor) pro Stufe. Etwas sichtbar Neues (Art, Schalter, Meister-Skill) darf das Doppelte bis Dreifache kosten, dafür werden reine Zahlen-Stufen billiger. Nichts kostet mehr als 8 Runs.
- `grow = Wachstum im Viertel ^ (Anteil des Viertels, über den die Stufen verteilt sind / (Stufen - 1))`. Fünf Stufen über ein ganzes Viertel: 1,8. Drei Stufen über ein halbes: 1,8. Zehn Stufen über ein ganzes: 1,3.

**Ziel eines Viertels** (letztes Haus). `Runs x (Strom am Ende - Strom am Anfang) / ln(Ende / Anfang)`. Alle Stufen des Viertels zusammen kosten rund 95 % davon.

**Häuser.** Zwölf Häuser in gleichen Zeitabständen, in Prozent vom Ziel: 2 / 5 / 9 / 13 / 18 / 24 / 31 / 40 / 51 / 65 / 81 / 100. In Bahnhof, Fabrik und Rummel steigt der Strom am Anfang langsam, dort kommen die ersten vier Häuser früher (rund 1 / 2,5 / 5,5 / 8). Sonst liegt der erste Wunsch bei über 20 Runs Strom. Im Bahnhof kostet der billigste Skill nur rund einen Run, damit es sofort etwas zu kaufen gibt. In der Altstadt kommen die ersten schneller, damit schon der erste Run eins anschaltet.

**Grundwert eines Viertels.** Ein fester Faktor auf jeden Strom. Er fängt auf, dass größere Felder und neue Arten die Ketten verändern, und wird als Letztes eingestellt, mit `npm run bot -- eichen`. Er sinkt nie von einem Viertel zum nächsten, sonst wäre ein Teilchen plötzlich weniger wert.

**Idle.** Beim Betreten eines Viertels bringt Idle samt allen Skills höchstens 10 % von dem, was Spielen dort bringt. Voll nach 2 Stunden, mit allen Skills nach 8. Eine Nacht mit allen Skills bringt höchstens rund 45 Minuten Spielen am Anfang eines Viertels. Ein Idle-Skill kostet so viel, wie er beim Betreten des Viertels in 60 Minuten zusätzlich bringt, sonst lohnt er sich nie. Idle füllt nur die Kasse und macht keine Häuser hell.

**Wünsche.** Kein Viertel legt Belohnungen fest. `RULES.wishHouses` sagt, mit welchem Haus ein Wunsch kommt, `RULES.wishShare`, wie viel er vom Weg zum nächsten Haus bringt. Ein Haus braucht rund 2 bis 8 Runs, ein Wunsch ist also höchstens etwa 4 Runs wert.

**Feldgröße.** In jedem Viertel wächst das Feld mit jedem Haus (`RULES.growArea`, `RULES.growHand`). Ziel: In den letzten 10 Runs eines Viertels leeren höchstens 15 % der Funken das Feld. Reicht das nicht, `mul.area` im Viertel anheben. Weil auf dem größeren Feld die Ketten kürzer werden, bringt jedes Haus auch mehr Strom (`RULES.growVolt`). Ohne das stand der Strom pro Run bis zu 70 % des Viertels still und sprang erst am Schluss.

Platz allein ist aber die falsche Antwort: Das ganze Feld ist immer im Bild, je größer es ist, desto kleiner sieht jede Explosion aus. Bis Ende Dezember war der Rummel am Ende 14.500 breit und eine Explosion 6 Pixel weit. Vier Regeln halten das im Zaum:
- Die Breite am Ende eines Viertels wächst langsam: 1.870 / 3.600 / 4.500 / 4.800 / 5.700 / 5.900 / 6.500. Am Anfang sind es rund 70 %.
- Splitter und die Sprünge vom Zitteraal reichen nur bis `RULES.shotRange`. Ohne Grenze treffen sie quer durchs Feld, dann zählen Explosionen kaum.
- Dafür macht `mul.blast` im Viertel alle Explosionen größer. Das gilt nur dort und nicht als Skill.
- Feld-Skills bringen ab dem Rummel vor allem Teilchen und wenig Platz. Mehr Platz allein kostet Strom.

**Glück.** Gold samt Jackpot bringt höchstens rund die Hälfte vom Strom, sonst zählt die Vorschau beim Zielen kaum. Stromwerte gehören in feste Werte. `npm run bot -- kurz` nennt Goldanteil, Jackpots pro Run und Kombis pro Kette.

**Mischungen.** Haben nicht alle Arten Platz, wechselt die Automatik jeden Run. Ohne Ausgleich bringt die schwächste nur ein Fünftel der besten. `guest` im Viertel hebt darum die schwächeren Arten an, für die eigene Wahl genauso. Liegen mehrere davon im Feld, zählt der größte Ausgleich ganz und jeder weitere nur als Wurzel (`RULES.guestMore`). Ziel: Der übliche Run der schwächsten Mischung bringt mindestens zwei Drittel der besten.

**Kombis der Heimart.** Ist das Feld weit, finden sich Paare selten. `partner` im Viertel legt die Heimart so oft neben eine Art, mit der sie eine Kombi bildet.

**Neues verteilen.** Höchstens 40 Minuten ohne etwas Neues: Art, Kombi, Viertel oder ein Skill mit neuer Wirkung (Schalter, Meister-Skill, Platz). Mehr vom Gleichen zählt nicht. Die meisten kaufen das Billigste, darum bestimmt der Preis, wann etwas kommt: Neues über die ganze Preisspanne des Viertels verteilen, nicht ans teure Ende. `npm run bot` nennt die längste Zeit je Viertel. Wird ein Skill früher gekauft, muss er auch früh etwas bringen: danach `-- skills` und `-- schalter` ansehen. Enkel und Spalter machten Runs schwächer, weil ihre übrigen Teilchen dem Nachschub den Platz nahmen (`spare`).

**Starke Skills in die Mitte.** Was viel bringt (weitere Kiste, zweite Bewegung der Discokugel), darf nicht das Teuerste sein. Sonst zieht sich die Mitte, und der Schluss rast. `npm run bot -- kurz` zeigt Strom pro Run in Zehnteln und wo Pausen liegen.

## Was Wirkungen wert sind
Mehr Strom pro Run, gemessen mit der echten Kette bei 50 bis 150 Teilchen:

| Änderung | bringt |
|---|---|
| Explosionen 10 % größer | 25 bis 40 % |
| ein Splitter-Geschoss mehr | 20 bis 30 % |
| Anteil einer Sonderart +2 Punkte | 12 bis 33 % |
| ein Funke mehr | 10 bis 15 % |
| Raketen +2 | 5 bis 15 % |
| Feld 10 % größer, gleiche Dichte | 6 bis 10 %, bei 150 Teilchen nichts |
| Schwarzes Loch +3 | 5 bis 9 % |
| Funke 20 % größer | 1 bis 8 % |
| Goldchance +1 Punkt | 2 bis 5 % |

Daraus folgt:
- Reichweite, Dichte und Geschosse sind die stärksten Hebel und zugleich die, die das Feld leer räumen. Wenige kleine Stufen, Deckel bei x1,31.
- Alles, was trifft, nimmt man ins nächste Viertel mit. Darum wird dort das Feld zu leicht leer. Gegenmittel ist mehr Platz pro Teilchen (`mul.area` im Viertel), nicht weniger Skills: Im Hafen fiel „Feld leer“ von 41 auf 19 %, als der Faktor von 1,9 auf 2,4 stieg.
- Damit ein Viertel seine Kurve schafft, muss eine Stufe im Schnitt rund 5 % mehr Strom bringen.
- Feste Zuschläge (`add`) verblassen, je mehr man hat. +0,1 auf 1 sind 10 %, auf 3 nur noch 3 %. Für Strom-Skills in späteren Vierteln deshalb `mul` nehmen oder den Zuschlag mitwachsen lassen.
- Funkengröße und Gold brauchen kräftige Stufen, sonst sind sie Ladenhüter.

## Was der Probelauf gezeigt hat
Der Bot hat mit der echten Kette (`npm run bot -- probe`) 7 erfundene Viertel gespielt, deren Preise nur aus diesen Formeln kommen.
- Ohne Eichen läuft es davon: Bringen Skills etwas mehr als geplant, schrumpfen die letzten Viertel von 150 auf unter 10 Minuten. Grundwert und Ziel müssen deshalb nach jedem neuen Viertel geeicht werden, der Reihe nach.
- Wer nur das Ziel anhebt, ohne die Preise, erzeugt 40 bis 50 Minuten ohne Kauf am Ende des Viertels. Preise wandern immer im selben Verhältnis mit dem Ziel.
- Geeicht kommen 12,1 Stunden heraus, jedes Viertel trifft seine Zielzeit auf 10 % genau. Kauft man klug, sind es 11,7, zufällig 12,2, und wer sehr gut zielt, braucht 10,9. Wer immer aufs Teuerste spart, braucht 15,5, wer blind klickt 16,5. Niemand bleibt stecken. Die längste Zeit ohne Kauf liegt bei 4 Runs.
- Im letzten Viertel wird das Feld noch zu oft leer (14 % der Funken). Dort muss die Reichweite knapp bleiben.

Spielzeit pro Run: 3,5 s Zielen pro Funke (geschätzt), Ketten so lang wie in der Wiedergabe (`src/view/replay.ts`), nach 7 s spult der gedachte Spieler vor, dazu das Baum-Fenster. Am Ende dauert ein Run rund 80 s, deshalb höchstens 8 Funken.

## Reihenfolge, wenn ein Viertel dazukommt
1. Preise aus der Formel setzen.
2. `npm run bot -- eichen`, dann Grundwert, Ziel (alle Häuser im selben Verhältnis), Preise und Idle übernehmen. Ist erst ein Teil der geplanten Stufen gebaut, eicht der Bot auf die entsprechend kürzere Zeit.
3. `npm run bot` für Zeiten und Pausen, `npm run bot -- skills` für Ladenhüter und Pflichtkäufe.
4. Wirkungen von auffälligen Skills ändern, zurück zu 2. Eine Heimart liegt in ihrem Viertel ohnehin im Feld: Ihr Skill muss einen klar höheren Anteil setzen, sonst bringt er dort nichts.
5. Vorher und nachher nennen.

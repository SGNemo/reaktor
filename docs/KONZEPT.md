# Konzept und Regeln

Ich setze einen Funken in ein Feld leuchtender Teilchen und schaue der Kettenreaktion zu. Punkte sind Strom, damit geht eine dunkle Pixel-Stadt Fenster für Fenster an. Die genauen Zahlen stehen in `src/data/balance.ts`; weicht dieser Text ab, gilt die Datei. Wie es weiter wächst, steht in `docs/DESIGN.md`.

## Grundsätze
- Nur entscheiden: keine Reflexe, kein Timer, eine Hand.
- Kein Verlust-Risiko, keine Zielpunktzahl. Glück gibt es nur nach oben.
- Die Vorschau zeigt das garantierte Minimum. Unbekannte Kombis erscheinen als „+ ???“.

## Run
- 5 Funken. Nach jeder Kette füllt Nachschub das Feld auf (25 Teilchen, 420.000 Flächeneinheiten).
- Maus: Klick zündet. Finger: ziehen, Loslassen zündet. Klick während der Kette spult vor.
- Strom zählt sofort nach jeder Kette. Nach dem Run öffnet sich der Baum, aber nur, wenn etwas kaufbar ist.
- Funke: Radius 50. Treffer, wenn Abstand <= Explosionsradius + 0,4 x eigener Radius. Platzt nach 0,06 s + Abstand / 430 s.
- Strom pro Teilchen = Wert x Position in der Kette x Verstärkungen, gerundet, mindestens 1.
- Leeres Feld: 25 % extra, zählt in die Vorschau.
- Von jeder freigeschalteten Sonderart liegt immer mindestens eins im Feld. Sonst 9 % Brocken, 7 % Splitter, 6 % Magnet.

## Teilchen (Radius / Explosion / Wert)
- Teilchen 12 / 58 / 1
- Brocken 17 / 112 / 2
- Splitter 14 / 52 / 1: 3 Splitter auf die nächsten Teilchen außerhalb der Explosion, höchstens 600 weit
- Magnet 15 / 62 / 1: zieht bis zu 5 Nachbarn aus Radius 190 heran

## Kombis
Beide Arten platzen in derselben Kette höchstens 85 Einheiten auseinander. Bekannte zünden, solange sie noch viel treffen, spätestens nach der normalen Kette, und holen weiter aus, wenn in der Nähe nichts mehr liegt. Unbekannte kommen danach. Jede einmal pro Kette. Bonus: 5 x Kettenlänge x Verstärkungen.
- Feuerwerk = Brocken + Splitter: 4 Raketen.
- Schwarzes Loch = Brocken + Magnet: zieht bis zu 7 Teilchen aus Radius 240, nach 1,25 s Explosion mit Radius 170.
- Karussell = Splitter + Magnet: 6 Lichter kreisen einmal auf Radius 180 und treffen alles auf dem Ring.

## Glück (nie in der Vorschau)
- Gold: 2,5 % pro Teilchen, fünffacher Strom.
- Jackpot: Eine Kette mit 3 Gold bringt am Ende ihren ganzen Strom (ohne Gold) noch einmal. Höchstens einmal pro Run, und erst ab einem ausgelosten Funken, sonst käme er spät immer gleich beim ersten.
- Gold samt Jackpot bringt nie mehr als rund die Hälfte vom Strom, damit die Vorschau beim Zielen zählt.

## Baum der Altstadt
Preise der ersten Stufe, jede weitere kostet mehr. Alle Werte stehen in `src/data/balance.ts`.

| Skill | Stufen | Preis | Braucht | Wirkung |
|---|---|---|---|---|
| Zündkerze | 3 | 74 | | Funke 40 / 55 / 70 % größer |
| Druckwelle | 1 | 120 | | Explosionen 12 % größer |
| Kupferdraht | 5 | 220 | | je 10 % mehr Strom |
| Splitter | 1 | 520 | Druckwelle | neu im Feld |
| Größeres Feld | 1 | 1.300 | Druckwelle | 50 Teilchen, Fläche x 2,45 |
| Sechster Funke | 1 | 2.300 | Zündkerze | 6 Funken |
| Mehr Geschosse | 2 | 3.600 | Splitter | je 1 Geschoss mehr |
| Feuerwerk XL | 3 | 4.200 | Kombi entdeckt | 8 / 9 / 10 Raketen |
| Magnet | 1 | 5.200 | Splitter | neu im Feld |
| Starker Magnet | 3 | 10.000 | Magnet | je 1 Teilchen und 15 Radius mehr |
| Schwere Brocken | 1 | 11.000 | Größeres Feld | Brocken 20 % größer |
| Schnelles Karussell | 2 | 11.000 | Kombi entdeckt | je 1 Ring mehr |
| Goldader | 1 | 13.000 | Sechster Funke oder Kupferdraht 3 | Gold 2,5-mal so oft |
| Größeres Loch | 1 | 19.000 | Kombi entdeckt | 14 Teilchen aus Radius 420 |
| Hochspannung | 1 | 26.000 | Größeres Feld | 50 % mehr Strom |
| Volles Haus | 1 | 35.000 | Goldader | leeres Feld bringt 50 % |

## Skills
Skills können mehrere Stufen haben, jede kostet mehr. Der Baum hat sieben Äste um eine Mitte, jedes Viertel ist ein Ring weiter außen. Klick kauft, Festhalten kauft weiter.

## Viertel
Es zählt der Strom, der im Viertel selbst erspielt wurde, Ausgeben macht nichts dunkel. Leuchten alle 12 Häuser, öffnet das nächste. Zurück geht immer, aber nur zwischen zwei Runs.
- **Feld:** Mit jedem hellen Haus wird das Feld etwas größer und voller, am Ende doppelt so viel Platz und 40 % mehr Teilchen, und alles bringt mehr Strom, am Ende das 2,5-Fache. Beides gilt nur in diesem Viertel. Sonst räumt am Ende ein Funke alles ab.
- **Wünsche:** Der erste kommt mit Haus 1, die weiteren mit Haus 3, 5, 7 und 9. Einer bringt die Hälfte vom Weg zum nächsten Haus.
- **Altstadt:** keine Feldregel. Häuser bei 66, 390, 1.500, 5.000, 14.000, 29.000, 51.000, 85.000, 120.000, 180.000, 240.000, 300.000.
- **Hafen:** Wasser leitet. Platzt etwas in einem der 2 Becken, springt der Strom zum nächsten Teilchen im selben Becken, 2-mal pro Becken und Kette. Heimart Zitteraal (14 / 45 / 1): 2 Sprünge zum jeweils nächsten Teilchen. Zwillinge kommen immer zu zweit und sind verkabelt: Platzt einer, platzt der andere.
- **Bahnhof:** Zwei Gleise, eins quer, eins senkrecht. Platzt etwas auf einem Gleis, fährt von dort in beide Richtungen eine Bahn und nimmt alles auf ihrer Strecke mit, einmal pro Gleis und Kette. Ein Viertel vom Nachschub landet auf den Gleisen. Heimart Pfeil: zeigt seine Richtung im Feld und schießt dorthin durch, trifft also eine ganze Linie. Schalter: Funkenregen und Großer Knall.
- **Rummel:** Eine Spiegellinie teilt das Feld. Der Funke zündet auch an der gespiegelten Stelle, mit 60 % Größe, ausgebaut gleich groß. Das Spiegelkabinett spiegelt auch oben und unten. Heimart Discokugel (15 / 58 / 1): macht nach, was die letzte andere Sonderart der Kette gemacht hat, und wird so groß wie sie. Arten mit `bound` macht sie nicht nach. Goldkugel (13 / 58 / 120): nicht in der Mischung, kommt selten im Nachschub, höchstens 2 im Feld. Per Skill gibt es einen zweiten Jackpot pro Kette, er braucht dreimal so viel Gold. Freifahrt: Ein leeres Feld gibt den Funken zurück, höchstens 2-mal pro Run. Schalter: Dirigent (jede Kombi zweimal pro Kette, Teile bis 170 Einheiten auseinander) und Goldrausch.
- **Hochhäuser:** Stock für Stock. 8 Türme stehen im Feld. Jeder Treffer lässt ein Stockwerk platzen, das zählt als eigenes Kettenglied und bringt doppelt so viel wie ein normales Teilchen. Nach 0,3 Sekunden ist das nächste dran, was stehen bleibt, wartet auf den nächsten Funken. Heimart Antenne (15 / 45 / 1): Alles, was nach ihr in ihrem Umkreis platzt, bringt doppelt so viel. Schalter: Großes Finale und Dicht an dicht.
- **Reaktor:** In der Mitte steht der Kern und zählt jedes Teilchen, das im Run platzt. Ist er voll, zündet er am Ende der Kette, und der Rest bleibt gespeichert. Um ihn herum bleibt Platz frei. Heimart Spalter: zerfällt in neue Teilchen, die in den Lücken landen, weiterzünden oder für den nächsten Funken liegen bleiben. Schalter: Reinform und Kritische Masse. Letztes Viertel.

## Das große Ende
Leuchtet das letzte Viertel, steigt der Blick einmal auf: Alle Viertel gehen der Reihe nach vom Kern aus an, dazu eine kleine Bilanz (nur Anzahl der Kombis, keine Namen). Klick spult vor, danach geht das Spiel normal weiter. Im Menü lässt es sich noch einmal ansehen. Wer es verpasst, weil er das Fenster schließt, bekommt es beim nächsten Start.

## Idle-Strom
Fertige Viertel liefern dauernd etwas Strom in die Kasse (Altstadt 10 kW pro Sekunde), auch bei geschlossenem Spiel, dann höchstens für 2 Stunden, mit allen Skills 8. Er macht keine Häuser hell.

## Bot-Richtwerte
Minuten bis alles hell ist (Median, Altstadt / Hafen / Bahnhof / Fabrik / Rummel / Hochhäuser / Reaktor): gut 19 / 48 / 60 / 83 / 86 / 98 / 121, locker 22 / 55 / 71 / 104 / 102 / 124 / 149, blind 43 / 101 / 118 / 163 / 192 / 232 / 279. Zusammen locker 10,6 Stunden. Ziele für das ganze Spiel: `docs/BALANCING.md`.

## Parkliste
Nachschub als Schatten vorab zeigen, Endlos-Modus, Handy-Version, Steam-Version.

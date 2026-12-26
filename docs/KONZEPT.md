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
- Splitter 14 / 52 / 1: 3 Splitter auf die nächsten Teilchen außerhalb der Explosion
- Magnet 15 / 62 / 1: zieht bis zu 5 Nachbarn aus Radius 190 heran

## Kombis
Beide Arten platzen in derselben Kette höchstens 85 Einheiten auseinander. Sie zünden als Finale nach der normalen Kette, bekannte vor unbekannten, jede einmal pro Kette. Bonus: 5 x Kettenlänge x Verstärkungen.
- Feuerwerk = Brocken + Splitter: 4 Raketen.
- Schwarzes Loch = Brocken + Magnet: zieht bis zu 7 Teilchen aus Radius 240, nach 1,25 s Explosion mit Radius 170.
- Karussell = Splitter + Magnet: 6 Lichter kreisen einmal auf Radius 180 und treffen alles auf dem Ring.

## Glück (nie in der Vorschau)
- Gold: 2,5 % pro Teilchen, fünffacher Strom.
- Jackpot: Beim 4. Gold einer Kette kommt der bisherige Strom der Kette (ohne Gold) noch einmal dazu.

## Baum der Altstadt
Preise der ersten Stufe, jede weitere kostet mehr. Alle Werte stehen in `src/data/balance.ts`.

| Skill | Stufen | Preis | Braucht | Wirkung |
|---|---|---|---|---|
| Zündkerze | 3 | 48 | | Funke 40 / 55 / 70 % größer |
| Druckwelle | 1 | 75 | | Explosionen 12 % größer |
| Kupferdraht | 5 | 140 | | je 10 % mehr Strom |
| Splitter | 1 | 330 | Druckwelle | neu im Feld |
| Größeres Feld | 1 | 820 | Druckwelle | 50 Teilchen, Fläche x 2,3 |
| Sechster Funke | 1 | 1.500 | Zündkerze | 6 Funken |
| Mehr Geschosse | 2 | 2.300 | Splitter | je 1 Geschoss mehr |
| Feuerwerk XL | 3 | 2.700 | Kombi entdeckt | 8 / 9 / 10 Raketen |
| Magnet | 1 | 3.300 | Splitter | neu im Feld |
| Starker Magnet | 3 | 6.400 | Magnet | je 1 Teilchen und 15 Radius mehr |
| Schwere Brocken | 1 | 6.800 | Größeres Feld | Brocken 20 % größer |
| Schnelles Karussell | 2 | 6.800 | Kombi entdeckt | je 1 Ring mehr |
| Goldader | 1 | 8.500 | Sechster Funke oder Kupferdraht 3 | Gold 2,5-mal so oft |
| Größeres Loch | 1 | 12.000 | Kombi entdeckt | 14 Teilchen aus Radius 420 |
| Hochspannung | 1 | 17.000 | Größeres Feld | 50 % mehr Strom |
| Volles Haus | 1 | 22.000 | Goldader | leeres Feld bringt 50 % |

## Skills
Skills können mehrere Stufen haben, jede kostet mehr. Der Baum hat sieben Äste um eine Mitte, jedes Viertel ist ein Ring weiter außen. Klick kauft, Festhalten kauft weiter.

## Viertel
Es zählt der Strom, der im Viertel selbst erspielt wurde, Ausgeben macht nichts dunkel. Leuchten alle 12 Häuser, öffnet das nächste. Zurück geht immer, aber nur zwischen zwei Runs.
- **Feld:** Mit jedem hellen Haus wird das Feld etwas größer und voller, am Ende 70 % mehr Platz und 35 % mehr Teilchen. Sonst räumt am Ende ein Funke alles ab.
- **Wünsche:** Der erste kommt mit Haus 1, die weiteren mit Haus 3, 5, 7 und 9. Einer bringt die Hälfte vom Weg zum nächsten Haus.
- **Altstadt:** keine Feldregel. Häuser bei 40, 230, 930, 3.000, 8.000, 17.000, 31.000, 51.000, 77.000, 110.000, 140.000, 180.000.
- **Hafen:** Wasser leitet. Platzt etwas in einem der 2 Becken, springt der Strom zum nächsten Teilchen im selben Becken, 2-mal pro Becken und Kette. Heimart Zitteraal (14 / 45 / 1): 2 Sprünge zum jeweils nächsten Teilchen. Zwillinge kommen immer zu zweit und sind verkabelt: Platzt einer, platzt der andere.
- **Bahnhof:** Zwei Gleise, eins quer, eins senkrecht. Platzt etwas auf einem Gleis, fährt von dort in beide Richtungen eine Bahn und nimmt alles auf ihrer Strecke mit, einmal pro Gleis und Kette. Ein Viertel vom Nachschub landet auf den Gleisen. Heimart Pfeil: zeigt seine Richtung im Feld und schießt dorthin durch, trifft also eine ganze Linie. Schalter: Funkenregen und Großer Knall.
- **Rummel:** Eine Spiegellinie teilt das Feld. Der Funke zündet auch an der gespiegelten Stelle, mit 60 % Größe, ausgebaut gleich groß. Das Spiegelkabinett spiegelt auch oben und unten. Heimart Discokugel (15 / 58 / 1): macht nach, was die letzte andere Sonderart der Kette gemacht hat, und wird so groß wie sie. Arten mit `bound` macht sie nicht nach. Goldkugel (13 / 58 / 120): nicht in der Mischung, kommt selten im Nachschub, höchstens 2 im Feld. Per Skill gibt es einen zweiten Jackpot pro Kette, er braucht dreimal so viel Gold. Freifahrt: Ein leeres Feld gibt den Funken zurück, höchstens 2-mal pro Run. Schalter: Dirigent (jede Kombi zweimal pro Kette, Teile bis 170 Einheiten auseinander) und Goldrausch.

## Idle-Strom
Fertige Viertel liefern dauernd etwas Strom in die Kasse (Altstadt 7 kW pro Sekunde), auch bei geschlossenem Spiel, dann höchstens für 2 Stunden, mit allen Skills 8. Er macht keine Häuser hell.

## Bot-Richtwerte
Minuten bis alles hell ist (Median, Altstadt / Hafen / Bahnhof / Fabrik / Rummel): gut 20 / 52 / 74 / 98 / 107, locker 22 / 65 / 90 / 112 / 131, blind 40 / 111 / 126 / 167 / 267. Ziele für das ganze Spiel: `docs/BALANCING.md`.

## Parkliste
Nachschub als Schatten vorab zeigen, Endlos-Modus, Handy-Version, Steam-Version.

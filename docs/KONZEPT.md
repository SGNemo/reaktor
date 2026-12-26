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

## Glück (nie in der Vorschau)
- Gold: 2,5 % pro Teilchen, fünffacher Strom.
- Jackpot: Beim 4. Gold einer Kette kommt der bisherige Strom der Kette (ohne Gold) noch einmal dazu.

## Baum der Altstadt
| Knoten | Preis | Braucht | Wirkung |
|---|---|---|---|
| Zündkerze | 45 | | Funke 40 % größer |
| Druckwelle I | 80 | | Explosionen 12 % größer |
| Splitter | 190 | Druckwelle I | neu im Feld |
| Größeres Feld I | 420 | Druckwelle I | 50 Teilchen, Fläche x 2,05 |
| Sechster Funke | 700 | Zündkerze | 6 Funken |
| Feuerwerk XL | 1.100 | Kombi entdeckt | 8 Raketen |
| Magnet | 1.300 | Splitter | neu im Feld |
| Schwere Brocken | 2.000 | Größeres Feld I | Brocken 20 % größer |
| Goldader I | 3.200 | Sechster Funke | Gold 2,5-mal so oft |
| Größeres Loch | 5.000 | Kombi entdeckt | 14 Teilchen aus Radius 420 |
| Hochspannung I | 6.000 | Größeres Feld I | 50 % mehr Strom |
| Volles Haus | 7.500 | Goldader I | leeres Feld bringt 50 % |

## Skills
Skills können mehrere Stufen haben, jede kostet mehr. Der Baum hat sieben Äste um eine Mitte, jedes Viertel ist ein Ring weiter außen. Klick kauft, Festhalten kauft weiter.

## Viertel
Es zählt der Strom, der im Viertel selbst erspielt wurde, Ausgeben macht nichts dunkel. Leuchten alle 12 Häuser, öffnet das nächste. Zurück geht immer, aber nur zwischen zwei Runs.
- **Altstadt:** keine Feldregel. Häuser bei 60, 200, 450, 950, 1.900, 3.400, 5.600, 9.000, 14.000, 21.000, 28.000, 37.000.
- **Hafen:** Wasser leitet. Platzt etwas in einem der 2 Becken, springt der Strom zum nächsten Teilchen im selben Becken, 2-mal pro Becken und Kette. Heimart Zitteraal (14 / 45 / 1): 2 Sprünge zum jeweils nächsten Teilchen.

## Idle-Strom
Fertige Viertel liefern dauernd etwas Strom in die Kasse (Altstadt 1,2 kW pro Sekunde), auch bei geschlossenem Spiel, dann höchstens für 8 Stunden. Er macht keine Häuser hell.

## Bot-Richtwerte
Minuten bis alles hell ist (Median, Altstadt / Hafen): gut 9 / 27, locker 10 / 36, blind 16 / 58. Ziele für das ganze Spiel: `docs/BALANCING.md`.

## Parkliste
Nachschub als Schatten vorab zeigen, Endlos-Modus, Handy-Version, richtige Musik, Steam-Version.

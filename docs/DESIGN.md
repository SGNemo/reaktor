# Ausbau: Bauplan

Nach diesem Plan bauen mehrere Threads gleichzeitig. Zahlen sind Startwerte: Preise und Feinschliff macht das Balancing (`docs/BALANCING.md`), am Ende gilt der Code. Was sich nicht beißt, bleibt wie in `docs/KONZEPT.md`.

## 1. Das Wichtigste
- **7 Viertel, rund 12 Stunden** aktives Spielen, 12 Sonderarten, 15 Kombis, 3 Doppelkombis, 127 Skills mit 328 Stufen.
- **Ein großer Baum** mit 7 Ästen und gemeinsamer Mitte. Jedes neue Viertel öffnet einen Ring weiter außen. Alte Ringe bleiben offen.
- **Schaltkasten:** 12 Schalter-Skills verändern das Spielen stark. Man kauft sie einmal, aktiv sind aber nur 1, später 2 und 3. Umstecken geht zwischen Runs, frei und kostenlos. Daraus entstehen verschiedene Spielweisen, und niemand kann sich verkaufen.
- **Mischung:** Es liegen höchstens 4 Sonderarten im Feld (später 5, dann 6), dazu immer die Heimart des Viertels. Welche, wählt man selbst oder lässt die Automatik machen.
- **Kein Prestige.** Bei Criticality und Tower Wizard stört die Spieler genau diese Pflichtschleife. Wir strecken mit Inhalt: neue Feldregel, größeres Feld, neue Arten, neue Kombis. Nichts wird zurückgesetzt.
- **Reichweite ist knapp, Strom ist frei.** Nur so räumt ein Funke nicht alles leer (siehe 3).

## 2. Der Bogen
Ein Run dauert rund eine Minute.

| Viertel | Spielzeit | Teilchen | Früh | Mitte | Spät |
|---|---|---|---|---|---|
| 1 Altstadt | 25 Min. | 25 bis 50 | Splitter, erste Kombi | größeres Feld, Magnet | Gold, weitere Kombis |
| 2 Hafen | 65 Min. | 45 bis 60 | Wasser, Aal, Idle-Strom | Schaltkasten, Zwilling | Domino |
| 3 Bahnhof | 90 Min. | 55 bis 70 | Gleise, Pfeil | 5. Platz in der Mischung, Funkenregen | 7. Funke |
| 4 Fabrik | 110 Min. | 65 bis 80 | Kessel, Akku | 2. Schalterplatz | Kombi-Rausch |
| 5 Rummel | 130 Min. | 75 bis 90 | Spiegel, Discokugel | Goldkugel, 6. Platz, Dirigent | 8. Funke, Spiegelkabinett |
| 6 Hochhäuser | 145 Min. | 80 bis 95 | Türme, Antenne | 3. Schalterplatz | erste Doppelkombi |
| 7 Reaktor | 155 Min. | 90 bis 100 | Kern, Spalter | Enkel, Kritische Masse | alle Doppelkombis, Ende |

Takt:
- In den ersten 20 Minuten bringt fast jeder Run einen Kauf, später spätestens jeder dritte.
- Alle 15 bis 20 Minuten kommt etwas, das man im Feld sieht: Art, Kombi, Schalter, Meister-Skill oder Viertel.
- Beim Betreten eines Viertels ist das Feld ungewohnt und groß, der Ertrag pro Run springt trotzdem sofort nach oben.
- Es gibt immer drei Ziele in verschiedener Entfernung: nächste Stufe (1 bis 3 Runs), nächstes Haus (3 bis 10 Runs), nächstes Viertel.
- Kein Warten am Schluss: Der teuerste Skill kostet höchstens 8 Runs, und das letzte Haus braucht nicht alle Skills.

Wofür noch ein Run? Kaufen, das nächste Haus, eine Kombi mit „???“, ein Wunsch, ein fast voller Kessel oder Kern, eine Goldkugel im Feld, der eigene Rekord.

**Ende:** Mit dem Reaktorblock leuchtet die ganze Stadt. Danach darf man frei weiterspielen, es kommt aber nichts Neues.

## 3. Damit ein Funke nicht alles leer räumt
Gemessen mit der echten Kette, 8 Zielversuche pro Funke, Magnet, Splitter und beide Kombis ausgebaut. Anteil des Feldes, den ein Funke im Mittel holt:

| Teilchen | Explosion x1 | x1,12 | x1,25 | x1,4 | x1,6 |
|---|---|---|---|---|---|
| 25 | 96 % | 100 % | 100 % | 100 % | 100 % |
| 50 | 66 % | 70 % | 84 % | 94 % | 100 % |
| 100 | 26 % | 41 % | 52 % | 62 % | 75 % |

- **Deckel:** „Alle Explosionen größer“ gibt es im ganzen Spiel zusammen nur bis etwa x1,31. Mehr nur für einzelne Arten. Der Faktor `mul.blast` im Viertel zählt nicht dazu, er gleicht nur das größere Feld aus.
- **Ziel:** Eine gut gezielte Kette holt 30 bis 60 % des Feldes. Leer wird es höchstens bei jedem zehnten Funken. Die Altstadt darf mehr.
- Verteilt über das Spiel, abgestimmt mit dem Balancing: höchstens x1,12 bis zum Bahnhof, rund x1,21 nach der Fabrik, x1,31 nach den Hochhäusern. Den Rest machen neue Arten und Kombis.
- Höchstens 8 Funken, sonst wird ein Run zu lang (Funkenregen ist die Ausnahme).
- Dichte bleibt bei rund 16.800 Fläche pro Teilchen, höchstens 100 Teilchen.
- Leer soll trotzdem ein Fest sein: extra Strom, ab dem Rummel gibt es den Funken zurück.
- Den langen Atem tragen Strom-Skills mit vielen Stufen. Ab dem Bahnhof wirken sie als Mal-Faktor, feste Zuschläge verblassen spät.
- Alles, was ohne Reichweiten-Grenze springt (Wasser, Aal, Zwilling, Bahn, Pfeil), startet klein und wächst über Skills. Im Bot gemessen: Hafen mit 1 Leitung und 1 Sprung statt der ersten Werte leert das Feld bei 5 statt 30 % der Funken. Die Werte für Bahn, Pfeil und Zwilling sind danach geschätzt, noch nicht gemessen.

## 4. Pflicht für jeden neuen Inhalt: Die Vorschau lügt nie
Reihenfolge jeder Kette:
1. normale Kette samt Feldregel
2. bekannte Kombis und bekannte Doppelkombis
3. unbekannte Kombis und Doppelkombis
4. alles mit Zufall, das Teilchen zündet oder ins Feld legt

- Glück gibt in 1 bis 3 nur Strom obendrauf. Es ändert nie Ort, Reihenfolge oder Reichweite.
- Nichts darf weniger wert werden, weil die Kette länger wird.
- Strom für ein leeres Feld wird sofort gebucht. Sonst nimmt Nachschub in derselben Kette ihn wieder weg.
- Neu entstandene Teilchen liegen an berechneten Plätzen und sind immer normale Teilchen. So endet jede Kette.
- Was Kombis zählt (Kombi-Rausch, Großes Finale, Zugabe), zählt nur Finale, die schon gelaufen sind. Eine Doppelkombi wartet, bis beide Teile gelaufen sind.
- Zustand im Feld (Ladung, Druck, Stockwerke) bleibt zwischen den Funken eines Runs und gehört in die Kopie für die Vorschau.
- Kein Finale länger als 1,5 s. Ab der dritten Kombi einer Kette laufen sie gerafft, eine Kette dauert höchstens 12 s.

## 5. Viertel und Feldregeln
Das nächste Viertel öffnet, wenn das vorige ganz leuchtet. Zurück geht immer. Jedes Viertel zählt seinen eigenen Strom. Ein fertiges Viertel liefert wenig Idle-Strom für die Kasse, gedeckelt auf 2 Stunden, per Skill bis 8.

1. **Altstadt:** keine Regel.
2. **Hafen, „Wasser leitet“:** 2 Becken bedecken rund 30 % des Feldes. Platzt etwas im Becken, trifft der Strom das nächste Teilchen im selben Becken, egal wie weit. Pro Kette leitet jedes Becken anfangs 1-mal.
3. **Bahnhof, „Die Bahn kommt“:** ein Gleis quer, eins senkrecht. Platzt etwas auf dem Gleis (Abstand bis 28), fährt von dort in beide Richtungen eine Bahn und trifft auf 180 Einheiten alles auf dem Gleis. Jedes Gleis einmal pro Kette.
4. **Fabrik, „Kessel unter Druck“:** 3 Kessel, rund um sie liegen etwas mehr Teilchen. Jedes Teilchen, das im Umkreis 120 platzt, gibt 1 Druck. Bei 8 knallt der Kessel mit Radius 190 und fängt bei 0 an. Druck bleibt bis zum Ende des Runs.
5. **Rummel, „Spiegel“:** Eine Spiegellinie teilt das Feld. Der Funke zündet auch an der gespiegelten Stelle, mit 60 % Radius. Die Vorschau zeigt beide. Zielen heißt jetzt: eine Stelle suchen, die auf beiden Seiten passt.
6. **Hochhäuser, „Stock für Stock“:** 8 Teilchen sind Türme mit 2 Stockwerken. Jeder Treffer lässt eins platzen und zählt als eigenes Kettenglied. Das nächste ist nach 0,3 s wieder treffbar. Angefangene Türme bleiben stehen.
7. **Reaktor, „Der Kern“:** In der Mitte sitzt der Kern und zählt jedes geplatzte Teilchen im ganzen Run. Bei 80 zündet er am Ende der normalen Kette mit Radius 320, der Rest bleibt gespeichert. Er kann nie durchbrennen.

Aussehen (Luftbild bleibt, Farben aus Code): Hafen türkis mit Kränen und Schiffen, Bahnhof bernstein mit Zügen, Fabrik rostrot mit Schloten, Rummel pink und violett mit Riesenrad, Hochhäuser kaltes Blau mit langen Schatten, Reaktor grün mit rundem Kern. Wasser, Gleis, Kessel, Spiegellinie, Türme und Kern müssen auf einen Blick erkennbar sein.

## 6. Teilchen
Radius / Explosion / Wert. Anteil je aktive Art rund 6 %, Brocken 9 %, Heimart im eigenen Viertel rund 10 %, damit sich ihr Kauf sofort lohnt. Von jeder aktiven Art liegt mindestens eins im Feld.

| id | Art | Viertel | Werte | Verhalten |
|---|---|---|---|---|
| n | Teilchen | 1 | 12 / 58 / 1 | platzt |
| b | Brocken | 1 | 17 / 112 / 2 | große Explosion |
| s | Splitter | 1 | 14 / 52 / 1 | 3 Geschosse auf Teilchen außerhalb der Explosion |
| m | Magnet | 1 | 15 / 62 / 1 | zieht 5 Nachbarn heran |
| aal | Zitteraal | 2, Heimart | 14 / 45 / 1 | Strom springt von ihm zum nächsten Teilchen, anfangs 1 Sprung, später weiter |
| zwil | Zwilling | 2 | 13 / 58 / 1 | liegt immer als Paar mit sichtbarem Kabel. Platzt einer, platzt der andere, egal wo. Höchstens 2 Paare im Feld |
| pfeil | Pfeil | 3, Heimart | 14 / 40 / 1 | fliegt weg von dem, was ihn gezündet hat, und trifft auf 200 Einheiten alles auf der Linie |
| akku | Akku | 4, Heimart | 16 / 58 / 2 | jede Kette, die er übersteht: +1 Ladung, höchstens 3, mit Skill 6. Pro Ladung einmal der Wert dazu und Explosion 7 % größer |
| disco | Discokugel | 5, Heimart | 15 / 58 / 1 | macht nach, was die letzte andere Sonderart der Kette gemacht hat. Ohne Vorgänger: normale Explosion |
| goldk | Goldkugel | 5 | 13 / 58 / 15 | selten und sichtbar: 15 % Chance pro Nachschub, höchstens 2. Belegt keinen Platz in der Mischung |
| ant | Antenne | 6, Heimart | 15 / 45 / 1 | was danach im Umkreis 200 platzt, bringt doppelten Strom |
| spalt | Spalter | 7, Heimart | 17 / 50 / 2 | zerfällt in 3 neue normale Teilchen, die 0,3 s später treffbar sind |

**Mischung:** Die Automatik nimmt Splitter, Brocken, Zitteraal und die neuesten Arten und tauscht den Rest jeden Run. Sobald man selbst wählt, bleibt die eigene Wahl. Ein Knopf stellt die Automatik wieder an.

## 7. Geheime Kombis
Regeln wie bisher (Abstand 85, Finale nach der Kette, Bonus 5 x Kettenlänge). Zu jeder gibt es im Baum einen Skill, der erst nach der Entdeckung auftaucht. Das Spiel zeigt höchstens, wie viele noch fehlen, nie welche und nie den Weg dahin.

| id | Kombi | Aus | Viertel | Finale |
|---|---|---|---|---|
| feuer | Feuerwerk | b + s | 1 | 4 Raketen |
| loch | Schwarzes Loch | b + m | 1 | zieht 7 Teilchen aus Radius 240, dann Explosion 170 |
| karu | Karussell | s + m | 1 | 6 Lichter kreisen einmal auf Radius 180 und treffen alles auf dem Ring |
| flut | Flutwelle | aal + b | 2 | eine Welle, 120 hoch, läuft waagerecht durchs ganze Feld |
| echo | Echo | zwil + b | 2 | die 5 größten Explosionen der Kette kommen an ihren Orten noch einmal, 80 % größer |
| wind | Windrose | pfeil + s | 3 | 8 Strahlen, je 300 lang |
| walze | Dampfwalze | pfeil + b | 3 | Walze, 130 breit, rollt in Pfeilrichtung bis zum Rand |
| super | Supernova | akku + b | 4 | Explosion 150, plus 25 je Ladung des Akkus |
| kurz | Kurzschluss | akku + aal | 4 | bis zu 5 Sonderarten im Feld platzen gleichzeitig |
| konf | Konfetti | disco + s | 5 | 10 neue Teilchen regnen auf berechnete Plätze, dann Explosion 150 |
| zug | Zugabe | disco + zwil | 5 | das größte Finale dieser Kette kommt noch einmal. Gab es keins: Explosion 200 |
| satel | Satellit | ant + m | 6 | 3 Einschläge mit Radius 130, dort wo am meisten übrig ist |
| voll2 | Volllast | ant + akku | 6 | alles, was danach in der Kette platzt, bringt 50 % mehr. Dazu 3 Akkus voll |
| kspalt | Kernspaltung | spalt + b | 7 | bis zu 12 übrige Teilchen teilen sich in je zwei, dann Explosion 200 |
| sonne | Zweite Sonne | spalt + ant | 7 | Explosion 420, danach einmal Nachschub mitten in der Kette (Schritt 4) |

**Doppelkombis** (ab Viertel 6, wenn beide Kombis in derselben Kette zünden, auch als „+ ???“):

| id | Name | Aus | Finale |
|---|---|---|---|
| urknall | Urknall | feuer + loch | alles aus Radius 500 in einen Punkt, dann 12 Raketen |
| sturm | Sturmflut | flut + walze | Welle und Walze kreuzen, je 200 breit |
| dauer | Dauerfeuer | zug + kurz | alle Finale dieser Kette noch einmal, halb so stark |

## 8. Skilltree
**Äste:** zuendung, welle, feld, arten, kombis, strom, netz. **Platz:** f früh, m mittel, s spät im Viertel. Preise rechnet das Balancing daraus aus. Wirkung gilt je Stufe, außer es steht eine Liste da. ◆ = Schalter, ★ = Meister-Skill, verändert eine Art sichtbar.

`braucht` nennt id und Mindeststufe, „oder“ heißt: eins reicht. Kombi-Skills brauchen nur die Entdeckung. Der erste Skill jedes Viertels braucht nur das Viertel.

Drei Wege, die sich lohnen sollen:
- **Lange Kette:** feld, welle, Langer Atem, Schalter Domino und Kritische Masse. Viele Glieder, spätes Wachstum.
- **Kombi-Jagd:** arten, kombis, Schalter Dirigent und Großes Finale. Zielt auf Paare statt auf Haufen.
- **Schnelles Gold:** zuendung, Gold, Schalter Funkenregen und Goldrausch. Viele kurze Ketten.

### Altstadt
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| kerze | Zündkerze | zuendung | f | | 3 | set `spark` 1,4 / 1,7 / 2,0 |
| druck | Druckwelle | welle | f | | 1 | mul `blast` 1,12 |
| wert1 | Kupferdraht | strom | f | | 5 | add `volt` 0,10 |
| s | Splitter | arten | f | druck 1 | 1 | neue Art s |
| s_n | Mehr Geschosse | arten | m | s 1 | 2 | add `shards` 1 |
| feld | Größeres Feld | feld | m | druck 1 | 1 | set `hand` 50, mul `area` 2,05 |
| funke | Sechster Funke | zuendung | m | kerze 1 | 1 | add `sparks` 1 |
| feuer | Feuerwerk XL | kombis | m | Kombi feuer | 3 | set `rockets` 8 / 10 / 12 |
| m | Magnet | arten | m | s 1 | 1 | neue Art m |
| m_n | Starker Magnet | arten | s | m 1 | 3 | add `magnetCount` 1, `magnetRadius` 15 |
| brock | Schwere Brocken | welle | s | feld 1 | 1 | mul `brock` 1,2 |
| gold | Goldader | strom | s | funke 1 oder wert1 3 | 1 | mul `gold` 2,5 |
| loch | Größeres Loch | kombis | s | Kombi loch | 1 | set `holeCount` 14, `holeRadius` 420 |
| karu | Schnelles Karussell | kombis | s | Kombi karu | 2 | add `karuRings` 1 (zweiter, dritter Ring) |
| volt | Hochspannung | strom | s | feld 1 | 1 | mul `volt` 1,5 |
| voll | Volles Haus | strom | s | gold 1 | 1 | set `clearBonus` 0,5 |

### Hafen
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| aal | Zitteraal | arten | f | | 1 | neue Art aal |
| salz | Salzwasser | feld | f | | 4 | add `waterHits` 1 |
| idle1 | Hafenkraftwerk | netz | f | | 4 | mul `idle` 1,25 |
| aal_n | Weite Sprünge | arten | m | aal 1 | 2 | add `eelJumps` 1 |
| b_w | Brocken-Strom | strom | f | wert1 2 | 5 | mul `value_b` 1,4 |
| feld2 | Hafenbecken | feld | m | feld 1 | 3 | add `hand` 5, Fläche passend |
| kasten | Schaltkasten | netz | m | salz 1 oder aal 1 | 1 | add `slots` 1 |
| nach | ◆ Nachzünder | zuendung | m | kasten 1 | 1 | wo das letzte Teilchen der normalen Kette platzt, zündet ein zweiter Funke |
| zwil | Zwilling | arten | m | aal 1 | 1 | neue Art zwil |
| zwil_w | Doppelt verdient | strom | s | zwil 1 | 4 | mul `value_zwil` 1,4 |
| flut | Springflut | kombis | m | Kombi flut | 3 | add `floodHeight` 20 |
| echo | Langes Echo | kombis | s | Kombi echo | 3 | add `echoCount` 1, `echoSize` 0,3 |
| domino | ◆ Domino | welle | s | kasten 1 | 1 | Explosionen starten 15 % kleiner, jedes Glied macht die nächsten 1,3 % größer, höchstens +45 % |
| atem1 | Langer Atem | strom | s | feld2 1 | 5 | ab Glied 20 bringt jedes Teilchen 12 % mehr |

### Bahnhof
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| pfeil | Pfeil | arten | f | | 1 | neue Art pfeil |
| bahn | Längere Strecke | feld | f | | 4 | add `tramRange` 60 |
| s_w | Splitter-Strom | strom | f | b_w 1 | 5 | mul `value_s` 1,6 |
| pfeil_n | Weiter Flug | arten | m | pfeil 1 | 3 | add `arrowRange` 60 |
| feld3 | Gleisvorfeld | feld | m | feld2 2 | 3 | add `hand` 5, Fläche passend |
| mix5 | Fünfte Kiste | arten | m | pfeil 1 | 1 | add `mix` 1 |
| regen | ◆ Funkenregen | zuendung | m | kasten 1 | 1 | 4 Funken mehr, Strom x1,35 |
| s_x | ★ Durchschuss | arten | f | s_n 2 | 1 | Geschosse treffen auch alles auf ihrem Weg |
| wert2 | Silberdraht | strom | m | wert1 5 | 5 | mul `volt` 1,07 |
| wind | Große Windrose | kombis | m | Kombi wind | 3 | add `windRange` 50 |
| walze | Schwere Walze | kombis | m | Kombi walze | 3 | add `rollWidth` 20 |
| kombo1 | Applaus | kombis | m | s_n 1 | 5 | add `comboBonus` 1 |
| gold2 | Goldregen | strom | s | gold 1 | 3 | mul `gold` 1,2 |
| idle2 | Nachtspeicher | netz | s | idle1 2 | 3 | add `idleHours` 2 |
| m_w | Magnet-Strom | strom | s | s_w 1 | 5 | mul `value_m` 1,6 |
| takt | Dichter Takt | feld | s | bahn 3 | 1 | jedes Gleis fährt zweimal pro Kette |
| pfeil_x | ★ Querschläger | arten | s | pfeil_n 3 | 1 | Pfeil prallt einmal am Rand ab |
| knall | ◆ Großer Knall | zuendung | s | kasten 1 | 1 | halb so viele Funken (aufgerundet), doppelter Radius |
| funke7 | Siebter Funke | zuendung | s | funke 1 | 1 | add `sparks` 1 |

### Fabrik
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| akku | Akku | arten | f | | 1 | neue Art akku |
| kessel | Dicker Kessel | feld | f | | 4 | mul `boilerBlast` 1,1 |
| aal_w | Aal-Strom | strom | f | aal 1 | 5 | mul `value_aal` 1,6 |
| akku_n | Mehr Zellen | arten | m | akku 1 | 3 | add `chargeMax` 1 und `chargeStart` 1 (kommt vorgeladen) |
| ventil | Lockeres Ventil | feld | m | kessel 1 | 3 | add `boilerNeed` -1 |
| slot2 | Zweiter Schalter | netz | m | kasten 1 | 1 | add `slots` 1 |
| spez | ◆ Spezialist | arten | m | kasten 1 | 1 | die erste Art der Mischung kommt 1,8-mal so oft, die anderen 0,9-mal |
| welle2 | Dicke Luft | welle | m | druck 1 | 4 | mul `blast` 1,02 |
| akku_w | Akku-Strom | strom | m | akku 1 | 5 | mul `value_akku` 1,6 |
| super | Größere Supernova | kombis | m | Kombi super | 3 | add `novaBlast` 30 |
| kurz | Fetter Kurzschluss | kombis | m | Kombi kurz | 3 | add `shortCount` 2 |
| feld4 | Werksgelände | feld | m | feld3 2 | 3 | add `hand` 5, Fläche passend |
| b_x | ★ Trümmer | arten | f | brock 1 | 1 | Brocken schießen zusätzlich 1 Geschoss auf ein entferntes Teilchen |
| pfeil_w | Pfeil-Strom | strom | s | pfeil 1 | 5 | mul `value_pfeil` 1,6 |
| rausch | Kombi-Rausch | kombis | s | kombo1 3 | 5 | jede gezündete Kombi: legt für alles danach in der Kette 10 % drauf (addiert, nicht malgenommen) |
| beben | ◆ Nachbeben | welle | s | slot2 1 | 1 | jede 8. Explosion ist 140 % größer |
| dampf | Dampfmaschine | strom | m | ventil 1 | 1 | ein Kesselknall bringt 90 x Kettenlänge Strom |
| idle3 | Schichtbetrieb | netz | s | idle1 4 | 4 | mul `idle` 1,1 |

### Rummel
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| disco | Discokugel | arten | f | | 1 | neue Art disco |
| spiegel | Klarer Spiegel | zuendung | f | | 4 | add `mirrorSpark` 0,10 |
| goldx | Schweres Gold | strom | f | gold2 1 | 5 | add `goldExtra` 0,15 |
| goldk | Goldkugel | arten | m | goldx 1 | 1 | neue Art goldk |
| goldk_n | Kugelregen | arten | s | goldk 1 | 4 | add `goldkChance` 0,05 |
| mix6 | Sechste Kiste | arten | m | mix5 1 | 1 | add `mix` 1 |
| dirig | ◆ Dirigent | kombis | m | slot2 1 | 1 | jede Kombi darf zweimal pro Kette zünden, ihre Teile dürfen 1,1-mal so weit auseinander liegen, dafür Strom x0,95 |
| jack | Jackpot | strom | m | goldk 1 | 1 | set `jackpotBall` 1 (nach einem Jackpot liegt eine Goldkugel im Feld) |
| jack_w | Dicker Jackpot | strom | s | jack 1 | 4 | add `jackpotShare` 0,1 |
| feld5 | Festwiese | feld | m | feld4 2 | 3 | add `hand` 5, Fläche passend |
| konf | Mehr Konfetti | kombis | m | Kombi konf | 3 | add `confetti` 3 |
| zug | Laute Zugabe | kombis | m | Kombi zug | 3 | die Zugabe ist 10 % größer |
| m_x | ★ Sammelpunkt | arten | m | m_n 3 | 1 | Magnete ziehen auch Sonderarten zuerst, und Gezogene zählen doppelt |
| atem2 | Zweite Luft | strom | m | atem1 3 | 5 | ab Glied 40 bringt jedes Teilchen 15 % mehr |
| disco_w | Disco-Strom | strom | m | disco 1 | 5 | mul `value_disco` 1,4 |
| wert3 | Golddraht | strom | s | wert2 5 | 5 | mul `volt` 1,08 |
| zurueck | Freifahrt | zuendung | s | voll 1 | 2 | leeres Feld gibt den Funken zurück, pro Stufe einmal pro Run |
| idle4 | Lichterfest | netz | s | idle3 2 | 3 | mul `idle` 1,1 |
| rush | ◆ Goldrausch | strom | s | slot2 1 | 1 | nach einem Gold hat das nächste Glied vierfache Goldchance |
| disco_x | ★ Zwei Takte | arten | s | disco 1 | 1 | Discokugel macht die letzten zwei Sonderarten nach |
| funke8 | Achter Funke | zuendung | s | funke7 1 | 1 | add `sparks` 1 |
| kabinett | Spiegelkabinett | zuendung | s | spiegel 4 | 1 | der Funke spiegelt sich auch oben und unten, zusammen 4 Stellen |

### Hochhäuser
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| ant | Antenne | arten | f | | 1 | neue Art ant |
| turm | Mehr Türme | feld | f | | 4 | add `towers` 1, `hand` 1 |
| sonder | Sonderzulage | strom | f | s_w 3 oder aal_w 3 | 6 | alle Sonderarten bringen 15 % mehr |
| ant_n | Weiter Empfang | arten | m | ant 1 | 3 | add `antennaRange` 25 |
| ant_w | Starkes Signal | strom | m | ant 1 | 5 | add `antennaFactor` 0,2 |
| slot3 | Dritter Schalter | netz | m | slot2 1 | 1 | add `slots` 1 |
| stock | Aufstocken | feld | m | turm 2 | 2 | add `floors` 1, `floorWorth` 4 |
| finale | ◆ Großes Finale | kombis | m | slot2 1 | 1 | Kombi-Bonus wächst mit jeder weiteren verschiedenen Kombi dieser Kette um das Vierfache des einfachen Bonus |
| satel | Mehr Satelliten | kombis | m | Kombi satel | 3 | add `satellites` 1 |
| voll2 | Unter Volllast | kombis | m | Kombi voll2 | 3 | add `fullLoad` 0,15 |
| welle3 | Fernwirkung | welle | m | welle2 2 | 4 | mul `blast` 1,02 |
| feld6 | Hochbahn | feld | m | feld5 2 | 3 | add `hand` 5, Fläche passend |
| zwil_x | ★ Drillinge | arten | f | zwil_w 2 | 1 | aus jedem Paar wird ein Dreier |
| aal_x | ★ Gabelung | arten | m | aal_n 2 | 1 | der Aal springt vom letzten Ziel aus in zwei Richtungen weiter, je 1 Sprung |
| eng | ◆ Dicht an dicht | feld | s | slot2 1 | 1 | gleiche Zahl Teilchen auf 12 % weniger Fläche, dafür 25 % weniger Kombi-Bonus |
| kombo2 | Standing Ovations | kombis | s | kombo1 5 | 5 | add `comboBonus` 2,5 |
| einsturz | Einsturz | feld | s | stock 1 | 1 | das letzte Stockwerk explodiert wie ein Brocken, add `floorWorth` 6 |
| urknall | Großer Urknall | kombis | s | Kombi urknall | 2 | add `bangRockets` 4 |
| idle5 | Börsenstrom | netz | s | idle4 1 | 4 | mul `idle` 1,1 |

Beim Einbau geändert, weil gemessen: Türme sind eine eigene Art, stehen in keiner Mischung und zählen nicht als Sonderart. Ein Stockwerk bringt doppelt so viel, mit Aufstocken noch mehr, sonst wäre ein Turm schlechter als ein normales Teilchen. Volllast stößt zusätzlich eine Explosion an (Radius 150) und Urknall ebenso (200), damit danach auch wirklich noch etwas platzt. Kürzere Gabelung, sonst +60 %.

### Reaktor
| id | Name | Ast | Platz | braucht | Stufen | Wirkung |
|---|---|---|---|---|---|---|
| spalt | Spalter | arten | f | | 1 | neue Art spalt, add `value_spalt` 10, `spare` 20 (übrige Teilchen aus Spaltern nehmen dem Nachschub keinen Platz weg) |
| kern_n | Schneller Kern | feld | f | | 4 | add `coreNeed` -7 (Kern braucht 110) |
| wert4 | Supraleiter | strom | f | wert3 5 | 8 | mul `volt` 1,08 |
| spalt_n | Mehr Splitterkerne | arten | m | spalt 1 | 2 | add `fission` 1 |
| spalt_w | Spalter-Strom | strom | m | spalt 1 | 5 | mul `value_spalt` 1,4 |
| kern_r | Größerer Kern | feld | m | kern_n 1 | 4 | add `coreBlast` 25 |
| kern_w | Kern-Strom | strom | m | kern_n 1 | 5 | Kernzündung bringt 160 x Kettenlänge mehr Strom |
| kspalt | Volle Spaltung | kombis | m | Kombi kspalt | 3 | add `splitCount` 4 |
| sonne | Hellere Sonne | kombis | m | Kombi sonne | 3 | add `sunBlast` 40 |
| feld7 | Reaktorhof | feld | m | feld6 2 | 1 | add `hand` 5, Fläche passend |
| akku_x | ★ Notstrom | arten | m | akku_n 3 | 1 | neue Akkus kommen mit 2 Ladungen |
| rein | ◆ Reinform | strom | m | slot2 1 | 1 | nur 4 Sonderarten in der Mischung, normale Teilchen zählen 62-fach |
| masse | ◆ Kritische Masse | strom | m | slot3 1 | 1 | ab Glied 50 zählt jedes Teilchen doppelt |
| ant_x | ★ Sendernetz | arten | f | ant_n 3 | 1 | mehrere Antennen verstärken sich gegenseitig, höchstens 3, add `antennaFactor` 0,8 |
| spalt_x | ★ Enkel | arten | s | spalt_n 2 | 1 | die neuen Teilchen zerfallen selbst noch einmal in 2, add `spare` 30 |
| atem3 | Endloser Atem | strom | s | atem2 3 | 6 | ab Glied 60 bringt jedes Teilchen 20 % mehr |
| sturm | Sturmwarnung | kombis | s | Kombi sturm | 2 | add `stormWidth` 40 |
| dauer | Endlosfeuer | kombis | s | Kombi dauer | 2 | Dauerfeuer 15 % stärker |
| kern_x | Zweite Zündung | feld | s | kern_n 4 | 1 | der Kern darf zweimal pro Kette zünden, beim zweiten Mal reicht ein Drittel der Ladung, add `coreGain` 200 |

## 9. Häuser, Geschenke, Wünsche
Jedes Viertel hat 12 Häuser. Haus 4 schenkt dauerhaft 10 % mehr Strom, Haus 8 schenkt 0,5 Punkte mehr Goldchance. Haus 12 ist das Wahrzeichen mit eigenem Geschenk und großer Feier.

| Viertel | Häuser der Reihe nach | Geschenk des Wahrzeichens |
|---|---|---|
| Altstadt | wie bisher, Wahrzeichen Funkturm | der Jackpot braucht ein Gold weniger |
| Hafen | Fischbude, Bootshaus, Netzlager, Hafenkneipe, Zollhaus, Werft, Kühlhaus, Fischmarkt, Reederei, Trockendock, Containerkran, Leuchtturm | erster Funke jedes Runs 50 % größer |
| Bahnhof | Stellwerk, Blumenladen, Wartehalle, Imbiss, Fahrradladen, Lokschuppen, Postamt, Güterhalle, Bahnhofshotel, Busbahnhof, Drehscheibe, Hauptbahnhof | nach jeder Kette 1 Teilchen mehr Nachschub, bis 5 über voll |
| Fabrik | Pförtnerhaus, Schlosserei, Kantine, Lagerhalle, Gießerei, Weberei, Kohlebunker, Autowerk, Glashütte, Brauerei, Gasometer, Hochofen | ein Kessel startet halb voll |
| Rummel | Losbude, Zuckerwatte, Schießstand, Autoscooter, Geisterbahn, Spiegelpalast, Varieté, Zirkuszelt, Kettenkarussell, Tanzhalle, Achterbahn, Riesenrad | jeder 10. Run startet mit einer Goldkugel |
| Hochhäuser | Café, Bankfiliale, Tiefgarage, Verlag, Versicherung, Kaufhaus, Kongresshalle, Sender, Börse, Luxushotel, Zwillingsturm, Sternwarte | Kombi-Abstand 85 wird 100 |
| Reaktor | Pförtnerloge, Umkleide, Messwarte, Kühlturm, Labor, Pumpenhaus, Turbinenhalle, Trafostation, Werkstatt, Forschungsbau, Kontrollraum, Reaktorblock | das Ende: die ganze Stadt leuchtet |

**Wünsche der Bewohner:** immer einer offen, kein Zeitlimit, kein Scheitern, Belohnung rund 3 Runs Strom und ein kleines Detail in der Stadt. Sie zählen über Runs hinweg mit und verraten nie eine Kombi.

| Viertel | Wünsche |
|---|---|
| Altstadt | 3 Brocken in einer Kette, 30 Teilchen in einem Run, 5-mal Gold, 10 Teilchen mit Splittern treffen, einmal das Feld leeren |
| Hafen | ein Becken ganz leeren, 20 Teilchen über Wasser treffen, 6 Zwillingspaare, eine Kette mit 25 Gliedern, beide Becken in einer Kette |
| Bahnhof | eine Bahn trifft 5 auf einmal, beide Gleise in einer Kette, ein Pfeil trifft 4, 30 Teilchen mit der Bahn, eine Kette mit 35 Gliedern |
| Fabrik | 2 Kessel in einer Kette, ein voll geladener Akku, 10 Kessel, 4 Sonderarten in einer Kette, eine Kette mit 45 Gliedern |
| Rummel | beide Spiegelseiten je 15 Teilchen, eine Goldkugel, 3 Jackpots, 5 Discokugeln, eine Kette mit 55 Gliedern |
| Hochhäuser | 3 Türme in einer Kette ganz abräumen, 25 Stockwerke, 10 Teilchen unter einer Antenne, 6 Sonderarten in einer Kette, eine Kette mit 65 Gliedern |
| Reaktor | 5 Kernzündungen, 2 in einem Run, 20 Teilchen aus Spaltern, 6 Sonderarten in einer Kette, eine Kette mit 90 Gliedern |

## 10. Oberfläche, so wenig wie möglich
- Zwischen Runs ein Fenster mit drei Reitern: Baum, Schaltkasten (mit Mischung, ab Hafen), Stadtkarte (ab Hafen). Weiterspielen bleibt ein Klick.
- Im Baum steht bei jedem Skill „jetzt“ und „danach“. Kaufbares leuchtet. Nicht erreichte Ringe sind nur als dunkle Umrisse zu sehen.
- Eine Taste „bestes Kaufbares zeigen“, damit niemand in 127 Skills sucht.
- Wunsch, Kesseldruck und Kernladung stehen im Feld, nicht in einer Leiste.

## 11. Pakete für Runde 2
Jedes Paket ist ein eigener Ordner je Viertel: Regel, Arten, Kombis, Skills, Häuser, Wünsche, Farben, Tests.

| Paket | Inhalt | Braucht vorher |
|---|---|---|
| A | Altstadt auf den neuen Stand, Karussell, Geschenke und Wünsche als Technik | Technik aus Runde 1 |
| B | Schaltkasten und Mischung samt Oberfläche, dazu die Schalter Nachzünder und Domino | Technik aus Runde 1 |
| C | Hafen | Technik aus Runde 1 |
| D | Bahnhof | Technik aus Runde 1 |
| E | Fabrik | Teilchen und Zonen mit Zustand |
| F | Rummel | Neue Teilchen mitten in der Kette |
| G | Hochhäuser mit Urknall | Teilchen mit Zustand, Doppelkombis |
| H | Reaktor, die übrigen Doppelkombis und das Ende | Neue Teilchen mitten in der Kette, Doppelkombis |

Zuerst A, B, C und D, denn sie tragen die ersten drei Stunden. Wer eine Kombi baut, deren zweite Art aus einem früheren Viertel kommt, legt sie in das spätere Viertel.

Fertig ist ein Paket, wenn der Zufallstest „Vorschau nie zu hoch“ mit der neuen Regel, allen Arten und allen Schaltern läuft.

## 12. Woran es scheitern könnte
- **Zu viel Gewusel:** 100 Teilchen mit 7 Arten müssen lesbar bleiben. Im Zweifel lieber 80.
- **Zielen wird egal:** Wenn blind fast so viel bringt wie gezielt, stimmt etwas nicht. Der Bot soll in jedem Viertel mindestens 50 % mehr Strom pro Run mit Zielen melden.
- **Ein Schalter schlägt alle:** Der Bot vergleicht die Schalter. Keiner soll mehr als 30 % vor dem zweitbesten liegen.
- **Ketten dauern zu lang:** Vorspulen muss immer gehen.

## Quellen
Spielermeinungen: [Nodebuster](https://vaporlens.app/app/3107330/nodebuster.md) und [eine Einzelkritik dazu](https://www.incrementaldb.com/community/review/5808) (mühsamer Start, dann zu stark, am Ende Leerlauf), [Tower Wizard](https://vaporlens.app/app/3372980/tower_wizard.md) (Lob für Tempo und festes Ende, Kritik an Pflicht-Prestige), [Criticality](https://mechabit.itch.io/criticality/comments) (langsamer Start, Explosion am Ende). Preiskurven: [The Math of Idle Games II](https://gamedeveloper.com/disciplines/the-math-of-idle-games-part-ii). Diese Spiele dauern 3 bis 7 Stunden, für 12 Stunden ist unser Bogen also eine eigene Annahme.

# Look: Luftbild

Ich spiele direkt auf einer dunklen Pixel-Stadt von oben. Sie wirkt wie eine Platine, die ich verbinde: Straßen sind Leiterbahnen, Häuser sind Bauteile, jede Kette schließt den Stromkreis.

- Feld und Stadt sind ein Bild. Keine Leiste, die das Feld verdeckt.
- Alles aus Code. Ein Bildpixel ist 2 x 2 Bildschirmpixel groß, ohne Weichzeichnen. Die 12 Häuser sind größer, haben eine eigene Form und Beinchen wie ein Chip. An Kreuzungen sitzen Lötpunkte.
- Die Stadt gibt es zweimal, dunkel und beleuchtet. Licht deckt die beleuchtete Fassung auf, auf den Straßen gerastert in vier Stufen (Bayer-Matrix 4 x 4). Das ist das Markenzeichen. Auf Dächern und Höfen läuft es weich aus, dort sähe ein Punktgitter nach Bildfehler aus. Licht läuft zuerst die Straßen entlang und erst dann über Höfe und Dächer.
- Die dunkle Stadt ist fast schwarz (`NIGHT`). Hell ist nie eine gleichmäßige Fläche: Eine Lichtkarte (`lightMapOf` in `city.ts`) legt Kegel unter jede Laterne und vor jedes Haus, dazwischen liegt Schatten.
- Laternen (`lanterns.ts`) gehen an, wo Strom vorbeikommt, auch in der dunklen Stadt. In der Kette bleiben sie an, bei der Auszahlung läuft ihr Licht zum Haus, das Licht eines neuen Hauses zündet sie der Reihe nach.
- Strom läuft in rechten Winkeln und nimmt eine Straße, wenn eine auf dem Weg liegt. Die Vorschau zeigt die Leitungen blass.
- Man muss immer sehen, was was auslöst. Darum läuft die Kette in Wellen: Der Strom läuft vom Auslöser zu allem, was er trifft, erst dann platzt es, erst dann kommt die nächste Welle. Auslöser derselben Welle starten kurz nacheinander.
- Es gibt nur drei Zustände: laufende Welle dick mit weißem Kern, alles davor eine schmale matte Leiterbahn, der Rest dunkel. Der Rand der Leitung hat die Farbe des Auslösers.
- Licht hat Farbe: Jedes Teilchen färbt Häuser, Straßen und Wasser in seiner Farbe (`p.light`, `beam` in `painter.ts` macht sie kräftig). Danach glüht die Stadt bis zum Ende der Kette etwas gedämpft weiter, bei der Auszahlung läuft das Licht zum Haus. Das Dauerlicht fertiger Häuser hat keine Farbe, farbig ist nur die Kette.
- Jede Art zündet in eigener Form (`pop` in `look.ts`, Formen in `pops.ts`), jede Kombi schreibt ihr Zeichen als Licht in die Stadt (`sign`, Zeichen in `signs.ts`). Ein Zeichen braucht dunkle Lücken: wenige Striche, sonst läuft es zu einem Fleck zusammen. Bei Wiederholung in derselben Kette ist es kleiner.
- Lange Ketten steigern sich in Stufen (`MARKS` in `director.ts`): Beim 4., beim 7. und bei jeder weiteren Stufe läuft eine Lichtwelle durch die Stadt, jede weiter als die davor. Der Zähler wächst mit. Große Wellen nur über `fx.surge` und `fx.race` (Strom durch alle Straßen), dort sitzt die Grenze für Blitze. Zeichen (`fx.mark`) zeichnen sich Strich für Strich, sie blitzen nie auf einmal auf.
- Beim Zielen haben nur die ersten zwei Wellen Leitungen, danach leuchten bloß die getroffenen Teilchen. Alles, was die Vorschau sicher zählt, hat einen Pixelrand: weiß, oder in der Farbe der bekannten Kombi, die es auslöst oder holt. Bekannte Kombis stehen als kleine Schilder da, nicht als Namen. Die Vorschau bleibt immer ganz im Bild.
- In der Kette bleiben die letzten zwei Wellen als Leitung stehen, ältere sinken auf ein Viertel. Beim Schlusslicht kommen alle zurück. Gold steht ab dem dritten Treffer zusammen unter dem Zähler.
- Ab 100 Gliedern (`CROWD` in `replay.ts`) ist nur der Hauptweg dick: was selbst noch mindestens drei andere auslöst. Nebentreffer sind dünn und verschwinden mit ihrer Welle. Schräge Flüge zeigt der Pfeil selbst, die Leitung danach liegt auf der Straße. Beim Zielen wird alles Ungetroffene etwas blasser.
- Der Jackpot kommt groß erst, wenn der Kreis geschlossen ist, und nur einmal pro Run. „Feld leer!“ steht über der Auszahlung.
- Zielen: Das Fadenkreuz sitzt immer genau unter der Maus, nichts zieht es zu Teilchen, nichts bremst es. Vier Bögen liegen genau auf dem Kreis, in dem der Funke trifft. Vorschau und Zündung gelten für diesen Punkt. Leitungen laufen nur von Teilchen zu Teilchen, nie vom Zeiger aus, und kommen und gehen mit der Markierung an ihrem Ende. Nichts springt, pulst oder leuchtet auf: Der Rand eines Teilchens geht weich an und aus, neu markiert wird erst nach 0,07 Sekunden am Stück. Um Teilchen gibt es keine Kreise, nur eine dunkle Kante in ihrer Form.
- Jedes Teilchen platzt mit grellem Kern und einem aufspringenden Rahmen aus Pixeln, schwere mit zweien. Jedes Glied ist bis zum 16. etwas heller, damit auch kleine Ketten sich steigern. Ab `CROWD` nur auf dem Hauptweg.
- Nachschub fällt von oben ein: groß und hoch, dann schlägt er auf. Alles liegt nach spätestens 0,7 Sekunden, zielen und zünden geht sofort.
- Helle Stadtteile leben: Fenster gehen aus und an, und ab und zu läuft ein Stromstoß durch die Straßen. Beides bleibt unter den Teilchen.
- Zündung: Der Funke schlägt als Lichtkreuz entlang der Straßen ein, mit Druckwelle und kurzem Stillstand. Die Wucht richtet sich nach der Kette aus der Vorschau, nie nach dem echten Ergebnis, sonst wäre Glück vorher verraten.
- Jede Kombi schlägt erst mit einer Welle ein, dann beginnt ihr eigener Auftritt. Der Name steht nach einer Viertelsekunde ganz da.
- Auszahlung: Die Zahl zählt hoch, steht kurz und fliegt ins Haus, dort blitzt es. Solange sie steht, zeigt die neue Vorschau nur Fadenkreuz und Treffer, keine zweite Zahl.
- Run-Ende: Die Zahl der letzten Kette zählt weiter zur Summe des Runs, die übrigen Teilchen gehen vom Rand zum Haus hin aus, dann kommt der Baum. Rund zwei Sekunden, ein Klick überspringt es.
- Reicht der Strom nach dem Run für nichts, steht unter der Summe ein Balken bis zum nächsten Skill. Der helle Teil ist, was dieser Run gebracht hat.
- Geht mit dem letzten Funken ein Haus ans Netz, wartet der Baum, bis der Auftritt 2,6 Sekunden (`FEST`) zu sehen war. Beim letzten Haus eines Viertels steht nur das große Banner.
- Ankunft: Beim ersten Mal sinkt die Kamera auf das Viertel, ein Licht läuft einmal über die dunkle Stadt, Name und Regel stehen groß da, und die Zonen der Feldregel blitzen auf. 2,6 Sekunden, ein Klick überspringt es. Spätere Besuche dauern 0,7 Sekunden.
- Zünden mehrere Kombis dicht hintereinander, steht die neueste groß da und die älteren rutschen klein darunter.
- Pro Run bekommt jede Kombi einmal den großen Auftritt. Danach bleibt die Explosion, aber der Name kommt klein mit Zähler (×3). Holt sie deutlich mehr als je zuvor, ist sie wieder groß. Für Geräte im Viertel, die ihren Namen zeigen (der Kern), gilt dasselbe: `fx.call` statt `fx.banner`.
- Wer drei lange Ketten hintereinander vorspult, sieht den Rest des Runs schneller. Ein Schild neben den Funken zeigt es an und schaltet es aus. Neue Kombis laufen immer in voller Länge.
- Wechselt die Mischung, steht am Anfang des Runs oben, welche Arten neu dabei sind, und ihre Teilchen blinken so lange.
- Ein Klick zündet genau das, was gerade angezeigt ist.
- Run-Start: Alle Häuser am Netz leuchten kurz auf, dann geht das Feld von der Mitte nach außen an.
- Neues Haus, der beste Moment des Spiels: Der Block ist taghell, die Fenster springen Reihe für Reihe an, der Name steht groß daneben. Knapp zwei Sekunden läuft gleißender Strom durch die Straßen, Laterne für Laterne, und was er erreicht, bleibt hell (`districts.ts`). Dazu springt das Haus mit einer eigenen Bewegung an (`starts` im `look.ts`, gezeichnet in `starts.ts`) und macht danach leise weiter. Zielt gerade niemand, rückt die Kamera heran.
- Stadtteile: Licht läuft auf Straßen schneller als über Höfe, darum sehen sie gewachsen aus. Jeder nimmt höchstens 15 % des Viertels ein (`SHARE`). Die Grenze folgt Straßen und Gassen: Ein Grundstück ist ganz hell oder ganz dunkel (`PLOT`), wie bei einem echten Stromausfall, und das eines Hauses bleibt schwarz, bis es selbst angeht. Beim neuen Haus kommt erst der Einschlag über das ganze Bild, dann in einer Sekunde das Licht, im ersten Moment überhell. Nur wo es hell ist, lebt etwas: Autos, Leute, Lieferwagen, Züge, Boote. Im Dunkeln steht alles still, so sieht man auf einen Blick, was geschafft ist.
- Fertiges Viertel: erst das letzte Haus wie jedes andere, dann läuft ein goldener Ring durch alle Straßen, jedes Haus springt noch einmal an, wenn er vorbeikommt, und das Banner steht. Die Flächen der Feldregel ziehen sich solange zurück.
- Im Reaktor ist der Schutzbau um den Kern das letzte Haus. Seine zwölf Kammern gehen mit den Häusern an. Der Kern selbst wächst mit dem Feld mit (`coreShare`), die Zahl zeigt, was noch fehlt, voll steht dort BEREIT, und ein goldener Ring zeigt den Überschuss. Zündet er, schießt Strom durch alle Straßen bis an den Stadtrand (`fx.rush`).
- Die Nacht ist immer gleich schwarz, auch in Ruhe und beim Zielen. Hell ist nur, was Strom hat: der Stadtteil um jedes fertige Haus (`districts.ts`) und die Spur der Kette. Nichts wird beim Klicken dunkler und danach wieder heller, nur eine Kombi dämpft das Dauerlicht halb (`HUSH`). Auch Fluss und Ufer sind ohne Strom dunkel. Teilchen und Maus werfen kein Licht. Ein Blitz hebt nur vorhandenes Licht, eine helle Fläche über dem ganzen Bild gibt es höchstens als Hauch (`VEIL` in `painter.ts`). Teilchen, die nicht drankommen, sind blass. Was eine Kombi erst noch holt, ist auch blass, sonst wäre sie verraten.
- Leitungen werden wie auf einer Platine verlegt (`src/view/wiring.ts`): möglichst ohne Kreuzung, nie aufeinander, nicht durch fremde Teilchen. Vorschau und Kette nehmen dieselben Wege.
- Ein Ring zeigt einmal kurz, wie weit eine Explosion reicht. Der Zähler steht oben am Rand, nie über dem Feld.
- Zum Schluss ist der Stromkreis geschlossen: Alle Leitungen leuchten einmal vom Funken aus auf, und die Stadt geht wieder an.
- Nach der Kette bündeln sich die Zuleitungen auf der Straße zu einer Leitung bis ins nächste Haus.
- Jede Explosion beleuchtet kurz die Häuser um sich herum.
- Beim nächsten Haus gehen Fenster einzeln an. Ist es fertig, bleibt das Licht mit 66 % Deckkraft (`LIT`) an, und kleine Autos fahren. Jedes Viertel hat dazu Eigenleben (`life`): Straßenbahn und Rauch in der Altstadt, fahrende Züge und Signale am Bahnhof, glühende Schlote und Loren in der Fabrik. Bausteine dafür liegen in `src/view/life.ts`.
- Teilchen müssen immer lesbar sein: eine dunkle Kante in ihrer eigenen Form, dahinter ein schwacher farbiger Schein. Blass wird über die Farbe, nie durchsichtig. Beim Zielen kommt ein heller Rand dazu.
- Jedes Viertel hat einen eigenen Grundriss (`src/content/<viertel>/map.ts`, Baukasten in `src/view/mapkit.ts`). Man muss es auch in Graustufen sofort erkennen. Altstadt: Gassen ohne Raster, Marktplatz mit Kirche, der Fluss als Schleife. Hafen: offene Küste mit Piers, Speicher am Fleet, Schiffe. Das offene Meer bleibt dunkel und ruhig, nur die Becken der Feldregel leuchten elektrisch. Bahnhof: ein Fächer aus Gleisen quer durch die Stadt, Halle und Drehscheibe. Fabrik: riesige Hallen, Rohrbrücken, Schlote mit langen Schatten. Rummel: keine Blöcke, sondern Festplatz mit Budengasse, einzelne Fahrgeschäfte an Fußwegen, Achterbahn als geschlossene Schleife, See mit Tanzhalle. Hochhäuser: breite Alleen, oben Bürotürme in acht Bauarten, unten Wohnblöcke mit Höfen, in der Mitte der große Park, dazu die geschwungene Hochstraße. Reaktor: Ringe um den Kern, drei riesige Kühltürme, ringsum Felder, Obstwiesen und Technik.
- Die zwölf Häuser leuchten am Netz heller als ihre Nachbarn und in ihrer eigenen Farbe.
- Die Karten wachsen von Viertel zu Viertel: Altstadt am kleinsten, Reaktor doppelt so groß. Mehr Platz heißt neue Orte, nicht mehr gleiche Häuser. Nichts wahllos verstreuen: Bäume stehen in Reihen, Hainen oder am Weg, und zwischen den Orten bleiben ruhige, dunkle Flächen für die Effekte.
- Jede Karte braucht Hauptstraße und Gasse, dichte und leere Stellen und ein klares Wahrzeichen. Nie überall gleich dicht.
- Die zwölf Häuser sind eigene Bauten mit erkennbarer Form, kein buntes Rechteck. Gemeinsam haben sie nur den Sockel. Die letzten im Viertel sind die größten.
- Farben: Nacht #0b0818, Straßenlicht #f08a3e, Akzent #ffb255, Schrift #fff1d6, Teilchen #5fe3ff (Lampe), Brocken #ff8a3c (Block mit Blitz), Splitter #ff6ac8 (Stern), Magnet #ff4f5e (Hufeisen), Gold #ffd23c.
- Schrift: nur Jersey 15, auch in kurzen Texten, nie kleiner als 17 Punkte. Liegt im Repo, Lizenz SIL Open Font License 1.1 (`src/assets/fonts`).

Wasser (`src/view/water.ts`) lebt immer: Es bewegt sich in Ruhe, das Ufer steht zitternd Kopf darin, und jedes neue helle Fenster spiegelt sich mit. Dunkle Stadt heißt dunkles Wasser. Explosionen und landende Teilchen schlagen Wellen. In den Hafenbecken knistert der Strom leise, und springt er übers Wasser, zuckt er in Zacken bis an die Kaimauer und das ganze Becken glimmt auf. Es glimmt weich auf und ab, nur die dünnen Adern springen, so flackert nie eine große Fläche. Gerechnet wird ein Punkt je Stadtpixel, in Ruhe nur jedes zweite Bild.

Jedes Viertel hat eigene Farben, einen eigenen Stadtplan und eigene Pixelbilder in `src/content/<viertel>/look.ts`. Hafen: türkis, breites Hafenbecken mit Kränen, Schiffen und Containern. Wasserbecken haben eine Kaimauer, Schlepper fahren auf dem Fluss, Zwillinge hängen an einem durchhängenden Kabel. Leuchtet alles, dreht sich der Strahl vom Leuchtturm über der Stadt. Bahnhof: bernstein, Gleisvorfeld mit Zügen. Die zwei spielbaren Gleise sind immer die hellsten Linien, das Vorfeld bleibt matt. Fabrik: rostrot, Sägezahnhallen, Schlote und Loren am schmalen Werkskanal. Jeder Kessel trägt seine Druckanzeige als Ring, eine Zelle je Teilchen, und beim Zielen sieht man, ob er knallt und wie weit. Rummel: pink und violett, Zelte, Buden, Achterbahn und ein Riesenrad, das sich dreht, sobald alles leuchtet. Die Spiegellinie ist eine feine Glaskante, der gespiegelte Funke zeigt sich beim Zielen als Ring auf der anderen Seite.
Hochhäuser: kaltes Blau, Stadtautobahn, Hochhäuser mit langen Schatten, Warnlichtern und Hubschrauber. Die Türme im Feld sind die einzigen mit hellem Dach und leuchtenden Fenstern, jedes Stockwerk ist eine Fensterreihe zum Abzählen. Leuchtet alles, wandern Suchscheinwerfer über die Stadt. Reaktor: giftgrün, runder Reaktorblock in der Mitte mit Ringleitung, Kühltürme mit Dampf, Umspannwerk. Der Ring um den Kern füllt sich mit der Ladung, die Zahl darin sagt, was noch fehlt.

Das große Ende (`src/view/ending.ts`) baut alle Stadtpläne klein nebeneinander auf eine Karte, ein Stadtpixel ist dort nur halb so groß. Das Licht läuft im selben Raster aus wie im Spiel.

## Skilltree
- Der Baum ist eine echte Platine (`board.ts`): Jedes Viertel ist ein Achteck in seiner Farbe, dazu ein paar dunkle Leiterbahnen. Dunkle Viertel sind nur vorgezeichnet. Nichts auf der Fläche darf aussehen wie ein Skill.
- Jeder Ast hat ein eigenes Bauteil (`parts.ts`), neue Arten sind große Chips, Schalter haben einen Hebel, einzelne Stufen sind klein. Das Bild verrät also schon, was ein Skill ungefähr ist.
- Jeder Skill hat sein eigenes Symbol in `icons.ts`, Kennung gleich Skill. „Mehr Strom von einer Art“ zeigt die Art mit einem Blitz davor.
- Orange leuchtend = kaufbar, blauer Strom in der Leitung = gekauft, gestrichelter leerer Platz = Voraussetzung fehlt. Weit weg verschwinden die Namen.
- Ein Kauf (`buyFx.ts`): Der letzte Schritt eines Skills lädt sich 0,28 s auf (`IMPACT`, passend zum Klang) und schlägt ein. Der Baum bleibt dabei stehen. Kleine Stufen schlagen sofort ein. Das Schild zeigt vorher und nachher und verdeckt nie die Karte.
- Im ersten Run nach einem Kauf steht am Fadenkreuz grün, wie viel mehr genau dieser Funke dadurch bringt. Ein größerer Trefferkreis springt aus dem alten heraus, zusätzliche Teilchen kommen zuletzt.
- Leitungen enden nie im Nichts. In ein dunkles Viertel führt noch keine.

## Oberfläche
- Der Baum mit Schaltkasten und Merkheft schiebt sich von unten über das ganze Bild, auch über die Leiste oben. Links oben steht immer „Zurück“, Esc tut dasselbe.
- Deko, die nichts zeigt, kommt nicht hinein. Fenster sind schlichtes Blech, Knöpfe Tasten mit dicker Kante, die beim Drücken einsinken. Keine dünnen Linien, keine runden Ecken, keine farbigen Balken am Rand. Rahmen entstehen nur aus `box-shadow` in ganzen Pixeln.
- Orange ist der eine wichtige Knopf, Kupfer heißt gerade offen oder gewählt.
- Schaltkasten: Hebel klappen um und zeigen allein an und aus, der Text steht auf dem Schild darüber, sobald man einen Schalter ansieht.
- Nichts künstlich fett: Die Schrift hat nur einen Schnitt, sonst sieht eine 6 aus wie eine 8. Namen und Preise im Baum liegen immer über den Nachbarn.
- Merkheft: zwei Seiten Papier. `sketch.ts` zeichnet zu jeder entdeckten Kombi das Rezept.
- Startbildschirm (`openTitle` in `director.ts`): die eigene Stadt, der Name, ein Knopf. Beim allerersten Mal ist sie hell und fällt Haus für Haus aus. Die Maus ist eine Taschenlampe, der Schriftzug wirft Licht auf die Dächer. Mit `?test` kommt er nur, wenn auch `&title` dasteht.
- Fenster, die über die ganze Stadt gleiten, sind nie ganz deckend (`opacity: .999`). Sonst lässt der Browser die Stadt dahinter schwarz, bis sie zu sind.
- Logo (`logo.ts`): Jeder Buchstabe ist ein Haus, die Fenster gehen von links nach rechts an. NIGHT mondblau, WATT bernstein.

## Spielgefühl
- Ketten starten langsam und ziehen an. Töne liegen auf festem Takt und steigen.
- Klang wächst mit: Der Ton steigt endlos, an festen Marken (10, 20, 30, 45, 65 …) kommt ein größerer Akkord, darunter brummt der Strom immer offener. Die Musik geht währenddessen zurück. In sehr langen Ketten werden die einzelnen Glieder leiser und die Akkorde seltener: Wucht kommt aus den großen Momenten, nicht aus Dauerfeuer.
- Kombis schlagen ein: Die Kette tritt kurz zurück, jede weitere Kombi derselben Kette klingt höher und härter. Am lautesten ist der Jackpot.
- Die Stadt klingt so hell, wie sie aussieht: Dunkel sind nur zwei leise Töne, Wind und eine kaputte Lampe zu hören. Jedes Haus bringt seine eigene Stimme mit (Glocke, Kneipe, Kran, Zug), die ab und zu irgendwo in der Stadt zu hören ist, nie zweimal, bevor alle dran waren.
- Jedes Viertel hat eine Melodie aus zwölf Tönen, einer pro Haus. Ein neues Haus spielt sie bis zu seinem Ton, dann hört man das Haus selbst. Erst das fertige Viertel spielt sie ganz.
- Eine Kette holt am Ende hörbar Luft, schlägt ein und löst sich auf, wenn die Zahl steht. Kleine Ketten bekommen schon bei 4 und 7 einen kleinen Akkord.
- Sonderarten sind beim ersten Mal in der Kette klar zu hören und treten dann zurück.
- Alltag: Was in jedem Run kommt, bleibt weich und kurz und klingt nie zweimal gleich. Jeder Funke eines Runs steht auf einer anderen Stufe (PATH in sfx.ts), so wird der Run eine kleine Melodie. Die Summe kommt nach Hause.
- Jeder Knopf antwortet: Knöpfe klicken, Käufe haben Körper, „geht nicht“ klopft nur dumpf.
- Musik ist ruhig, entsteht aus Code und wiederholt sich nicht starr. Jedes Viertel hat eine eigene Stimmung, und mit jedem Haus spielt mehr mit. Nach rund sechs Minuten ist kurz nur das Geräusch des Viertels zu hören, dann geht es in anderer Tonart weiter. Das große Ende hat eigene Musik.
- Große helle Momente laufen immer über `fx.blink` oder `fx.bloom`. Dort zählt eine Bremse mit: höchstens drei pro Sekunde, was darüber kommt, schimmert nur. Nie selbst eine Fläche aufblitzen lassen.
- Ruhiger Modus (Schalter „Weniger Wackeln und Blitzen“, bei „weniger Bewegung“ im System von Anfang an): kein Wackeln, kein Zoom, kein Zeitstopp, Hell und Dunkel blenden weich über, höchstens ein Schimmer pro Sekunde. Auftritte bleiben erkennbar, nur ohne wandernde grelle Lichter.
- Jede Teilchenart muss auch in Graustufen an der Form zu erkennen sein.
- Eine neu entdeckte Kombi bekommt Zeitstopp, Dunkelheit und Zeitlupe. Danach reicht ein kurzer Stopp, und Kombis laufen auch übereinander.
- Eine Kombi, die nichts mehr trifft, ist nur ein Blitz mit Namen.
- Eine Kette dauert typisch höchstens 8, längstens 12 Sekunden. Lange Ketten laufen als Ganzes schneller (`paceOf` in `replay.ts`).
- Beim Zünden steht das Ergebnis fest. `src/view/replay.ts` macht daraus den Ablauf in Wellen. Tempo und Reihenfolge auf dem Bildschirm sind frei, das Ergebnis nie.
- Clunky ist ein Fehler, kein Detail.

## Tempo
- Stadt und Wasser entstehen in Stadtpixeln (`cityMap` in `painter.ts`, `water.ts`) und werden dann groß gezogen, das Licht mit einem Punkt je vier Bildschirmpunkten. Je feiner die Stadt eines Viertels (`zoom`), desto mehr Punkte rechnet der Stadt-Shader, darum gehört dort nur hinein, was scharf sein muss. Die Lichtkarte trägt das farbige Licht, in ihrem Alphakanal steckt das Dauerlicht der Häuser. Das hat eine eigene Karte, die nur bei einem neuen Haus neu entsteht. Darum haben Lichtflecke selbst kein Alpha (`glowOf`). Neue Shader gehören dorthin, nie auf die volle Bildschirmgröße. Fluss und Becken wechseln sich Bild für Bild ab.
- `pace.ts` misst die Bildzeit. Unter 42 Bildern pro Sekunde geht es eine Stufe herunter: erst Stadt und Wasser nur jedes zweite Bild und weniger Funken, dann in zwei Schritten weniger Bildpunkte. Reicht auch das nicht, sagt ein Hinweis, woran es liegt. Bringt das nichts, geht es zurück. Im Menü unter „Details“ kann man es festlegen.

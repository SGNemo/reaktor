# Nightwatt (Arbeitstitel und Repo: Reaktor)

Kleines Incremental für den PC-Browser: Funke setzen, Kettenreaktion ansehen, mit dem Strom eine dunkle Pixel-Stadt anschalten.
Regeln: `docs/KONZEPT.md`. Ausbau: `docs/DESIGN.md`. Look: `docs/LOOK.md`. Neuen Inhalt bauen: `docs/TECHNIK.md`. Windows-Version und Demo: `docs/DESKTOP.md`. Steam: `docs/STEAM.md`.

## Arbeitsweise
- Mit dem Besitzer auf Deutsch, locker, direkt und kurz. Er codet nicht: Technisches selbst entscheiden, nur Fragen zum Spiel stellen.
- Neue Ideen kommen auf die Parkliste in `docs/KONZEPT.md`, nicht ins Spiel.
- Was man nur spielend beurteilen kann, spielbar zeigen statt fragen.

## Aufbau
- `src/data/balance.ts`: alle Zahlen des Spiels, nirgends sonst. Ein Abschnitt pro Viertel.
- `src/content/`: ein Ordner pro Viertel mit Arten, Kombis, Skills, Feldregel (`index.ts`), Aussehen (`look.ts`) und Karte (`map.ts`, besondere Orte in `places.ts`, Baukasten `src/view/mapkit.ts`). Der Kern lädt nie ein `look.ts`.
- `src/lang/`: Texte der Oberfläche (`de.ts`, `en.ts`), gelesen über `t`. Texte eines Viertels: Deutsch in seiner `index.ts`, Englisch in `en.ts` daneben, `content/words.ts` legt sie darüber.
- `src/core/`: Regeln ohne Grafik, Ton und Browser. `chain.ts` ist die eine Kettenreaktion für Spiel, Vorschau und Bot.
- `src/view/`: Grafik (PixiJS), Ton (WebAudio), Oberfläche. Ton: `sound.ts` (Mischpult), `sfx.ts` (benannte Klänge), `music.ts` (Musik). Skilltree in `tree.ts`, seine Anordnung in `treeLayout.ts`, die Platine darunter in `board.ts`, die Bauteile in `parts.ts`, die Symbole in `icons.ts`, die Kaufliste daneben in `treeList.ts`. Was ein Kauf bringt, zeigt `buyFx.ts`, das Merkheft (nur Entdecktes!) `book.ts` mit Rezepten aus `sketch.ts`, das Logo `logo.ts`, das Fenster nach einer Pause `welcome.ts`, das nach einem Fehler `trouble.ts`. Formen beim Zünden stehen in `pops.ts`, die Lichtzeichen der Kombis in `signs.ts`. `director.ts` steuert Tempo und Bild, nie das Ergebnis.
- `src/view/districts.ts` weiß, welche Stadtteile leuchten, `starts.ts` zeichnet, womit jedes Haus anspringt.
- `src/view/pace.ts` misst, ob der Rechner mitkommt, und wählt die Detailstufe.
- `tools/bot/`: Bot ohne Grafik, `spiel.ts` verbindet ihn mit dem Spiel. `tests/`: Regeln. `e2e/`: Klick-Test im Browser.

## Befehle
- `npm run dev` startet das Spiel, `?seed=1` macht es wiederholbar, `?test` gibt `window.reaktor` zum Steuern.
- `npm run check`, `npm test`, `npm run e2e`, `npm run bot`
- `npm run bot -- schnell` ist die kurze Fassung für die Prüfung bei GitHub. Nach geänderten Zahlen immer den vollen Bot nehmen.
- `npm run bot -- skills` zeigt Ladenhüter und Pflichtkäufe, `npm run bot -- schalter` vergleicht die Schalter, `npm run bot -- eichen` schlägt Grundwert, Häuser und Preise vor. Vorgehen: `docs/BALANCING.md`
- `npm run klang` misst jeden Klang ohne Lautsprecher (Übersteuern, Lautheit, Stimmen), mit `-- wav` auch als Aufnahme. `npm run klangprobe` baut eine Seite zum Anhören.
- `npm run single` baut alles in eine HTML-Datei (`dist-single/reaktor.html`).
- `npm run desktop` baut die Windows-Version, `npm run desktop -- demo` die Demo.

## Feste Regeln
- Die Vorschau ist immer das garantierte Minimum. Der Bot muss „Vorschau zu hoch 0“ melden.
- Unbekannte Kombis nirgends im Spiel verraten, nur „+ ???“.
- Jeder neue Text sofort auf Deutsch und Englisch, das Englisch frei übersetzt. `tests/lang.test.ts` findet Lücken. Der Name des Spiels kommt nur aus `src/data/name.ts`.
- Zahl geändert: danach den Bot laufen lassen und vorher und nachher nennen.
- Aufbau des Spielstands geändert: `SAVE_VERSION` hochzählen, Schritt in `MIGRATIONS` ergänzen, alten Stand als Test behalten.
- Der Name steht nur in `src/data/name.ts`. Speicher-Schlüssel und das Präfix `REAKTOR:` bleiben für immer.
- Keine geladenen Grafiken. Keine Geheimnisse und keine privaten Daten ins Repo, es ist öffentlich.
- Kennungen in `src/core/milestones.ts` (Erfolge auf Steam) nie ändern, nur ergänzen.
- Nichts einbauen, was eine spätere Desktop-Version verhindert (Pfade bleiben relativ, kein Server).

## Fertig heißt
Tests grün, Bot ohne zu hohe Vorschau, selbst im Browser gespielt und Screenshots angesehen.
Jeder Push auf `main` wird getestet und auf GitHub Pages gestellt.

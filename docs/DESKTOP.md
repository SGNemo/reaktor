# Windows-Version und Demo

Gleiche Dateien wie im Browser, eingepackt in Electron. Electron statt Tauri, weil es seine eigene, immer gleiche Chrome-Fassung mitbringt (WebGL und Ton laufen überall gleich) und weil Steam-Overlay und Erfolge damit erprobt sind (`steamworks.js`). Dafür ist das Paket rund 145 MB groß.

## Bauen
- `npm run desktop` baut die Vollversion, `npm run desktop -- demo` die Demo, nach `desktop/out/`. `zip` dahinter packt sie ein, `linux` baut zum Testen für Linux.
- `npx tsx desktop/test.ts` startet beide fertigen Programme und spielt sie an (unter Linux siehe unten). GitHub macht das auf einem echten Windows (`.github/workflows/desktop.yml`), dort liegen danach auch Bilder und die fertige Demo. Die Vollversion baut es mit `steamprobe`, also mit Steam-Bibliothek und Valves Testnummer, das ist nur zum Testen.
- `npm run demo` baut nur die Browser-Fassung der Demo (`dist-demo/`).

## Aufbau
- `desktop/main.cjs` Fenster, Vollbild (F11, Alt+Enter), Ablage. `preload.cjs` ist die einzige Tür zum Spiel, ihr Typ steht in `src/view/edition.ts` (`DESKTOP`, `DEMO`).
- `desktop/store.cjs` Spielstände als Dateien in `%APPDATA%\SGNemo\reaktor\saves`. Erst daneben schreiben, dann tauschen, dazu eine Sicherung vom letzten Start.
- `desktop/icon.ts` zeichnet das Symbol.
- Der Name steht nur in `src/data/name.ts`. Der Ordner der Stände und die Schlüssel heißen für immer `reaktor`, sonst wären alte Stände weg.

## Demo
- Enthält Altstadt, Hafen und Schaltkasten. `tools/demo.ts` streicht beim Bauen alles Spätere aus den Sammelstellen (Liste `MIXED`) und bricht ab, wenn doch ein Ordner oder ein Text aus einem späteren Viertel im Ergebnis steht. Neues Viertel: in `LATE` eintragen. Neue Sammelstelle für Inhalte: in `MIXED` eintragen.
- `tests/demo.test.ts` prüft, dass die Demo genau wie die Vollversion rechnet und ihr Stand dort weiterläuft.
- Sie speichert unter eigenen Schlüsseln. Hat die Vollversion noch keinen eigenen Stand, fängt sie mit dem der Demo an.
- Startet die Vollversion, während die Demo offen ist, bittet sie die Demo über eine Datei neben den Ständen, sich zu schließen, und wartet auf deren Stand (`relieve` und `announce` in `main.cjs`).
- Das Ende (`src/view/demoEnd.ts`) zeigt die Stadt von oben. Die dunklen Viertel sind umgebaute Altstadt, die Zahlen zählt `tools/demo.ts` beim Bauen.
- Knopf zur Wunschliste: Adresse der Shopseite in `src/data/name.ts` bei `SHOP` eintragen, dann erscheint er.

## Lizenzen
`tools/licenses.ts` legt bei jedem Build `lizenzen.txt` neben das Spiel, mit den Schriften und allen fremden Paketen, die wirklich drinstecken. Im Windows-Ordner liegt sie als `LIZENZEN.txt` neben dem Programm, die von Electron liegen daneben.

## Fenster und Grafik
- `desktop/window.cjs` legt fest, wohin das Fenster kommt: dorthin, wo es war, auch auf dem zweiten Bildschirm. Ist der weg, kommt es auf einen, den es noch gibt. Auf kleinen Laptops mit großer Schrift schrumpft die Mindestgröße mit.
- Ohne brauchbare Grafikkarte rechnet der Prozessor das Bild. Ruckelt es, geht das Spiel von selbst auf weniger Details (`pace.ts`, siehe `docs/LOOK.md`) und sagt danach einmal, woran es liegt.
- Fehlt WebGL 2 ganz, zeigt die Hülle eine Meldung in einem eigenen Fenster und schließt sich (`giveUp`). Fällt die Grafik mittendrin aus, lädt das Spiel neu und macht nach der letzten Kette weiter.
- `desktop/test.ts` braucht unter Linux eine Fensterverwaltung (zum Beispiel `openbox`) neben `xvfb-run`.

## Steam
Alles vorbereitet, es fehlen nur die App-Nummern: `docs/STEAM.md`.
Das Programm ist nicht signiert. Außerhalb von Steam warnt Windows darum beim ersten Start.

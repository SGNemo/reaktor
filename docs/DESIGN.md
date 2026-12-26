# Ausbau: Bauplan

Stand: Fassung 1, der Aufbau steht. Die komplette Skill-Tabelle folgt als Fassung 2. Zahlen hier sind Startwerte, am Ende gilt `src/data/balance.ts`.

## 1. Die Entscheidungen
- **7 Viertel, rund 12 Stunden** aktives Spielen, 11 Sonderarten, 16 Kombis und 3 Doppelkombis, rund 90 Skills mit rund 300 Stufen.
- **Ein großer Baum für das ganze Spiel**, 7 Äste, gemeinsamer Start in der Mitte. Neue Viertel öffnen weitere Ringe nach außen.
- **Schaltkasten**: große Skills ("Schalter") kauft man einmal, aktiv sind aber nur 1, später 2 und 3. Zwischen Runs frei und kostenlos umstecken. Daraus entstehen verschiedene Spielweisen, ohne dass man sich verkaufen kann.
- **Mischung**: Von den Sonderarten liegen nur 4 gewählte (später 5, dann 6) im Feld, dazu immer die Heimart des Viertels. Voreinstellung automatisch, niemand muss umstecken.
- **Kein Prestige.** Gestreckt wird über Inhalt: neue Feldregel, größeres Feld, neue Arten, neue Kombis. Nichts wird zurückgesetzt.
- **Stärke wird vom Feld aufgefangen**: Jedes Viertel hat mehr Teilchen auf mehr Fläche. Reichweite ist knapp und gedeckelt, Strom pro Teilchen wächst frei.

## 2. Aufbau der Daten

Skill:
| Feld | Bedeutung |
|---|---|
| `id` | fest für immer, steht im Spielstand. Alte ids bleiben: kerze, druck, s, feld, funke, feuer, m, brock, gold, loch, volt, voll |
| `ast` | zuendung, welle, feld, arten, kombis, strom, netz |
| `max` | Zahl der Stufen, 1 bis 10 |
| `preis`, `faktor` | Stufe n kostet preis x faktor^(n-1), gerundet auf 2 Stellen |
| `braucht` | Liste aus `{id, stufe}`, alle nötig. Optional `eins: true`, dann reicht eine davon |
| `viertel` | ab diesem Viertel sichtbar |
| `kombi` | unsichtbar, bis diese Kombi entdeckt ist |
| Wirkung | `mul`, `add` je Stufe, oder `set` als Liste mit einem Wert je Stufe |
| `schalter` | großer Skill, wirkt nur im Schaltkasten |

Spielstand: `own` wird zu id -> Stufe (alte 1 bleibt Stufe 1). Dazu kommen: gewählte Mischung, eingesteckte Schalter, aktuelles Viertel, erledigte Wünsche.

Viertel: `id`, `name`, `teilchen`, `flaeche`, `regel` samt Zahlen, `heimart`, 12 Häuser mit Schwelle ab Viertelbeginn, Geschenke bestimmter Häuser, Farben.

Teilchenart: Radius, Explosion, Wert, Anteil, Verhalten beim Platzen. Manche Teilchen brauchen eigenen Zustand (Ladung, Stockwerke, Partner).

Kombi: Paar aus zwei Arten, Verhalten im Finale. Doppelkombi: zwei Kombis in derselben Kette.

## 3. Pflicht für jeden neuen Inhalt, damit die Vorschau nie lügt
Reihenfolge jeder Kette:
1. normale Kette samt Feldregel
2. bekannte Kombis und bekannte Doppelkombis
3. unbekannte Kombis
4. alles mit Zufall, das Teilchen zündet oder neue ins Feld legt

- Glück darf in 1 bis 3 nur Strom obendrauf geben, nie Ort, Reihenfolge oder Reichweite ändern.
- Nichts darf weniger wert werden, weil die Kette länger wird.
- Strom für ein leeres Feld wird in dem Moment gebucht, in dem es leer ist. Sonst nimmt späterer Nachschub ihn wieder weg.
- Was ein Teilchen in neue zerlegt, legt sie an feste, berechnete Plätze.
- Jede Kette endet sicher: Neu entstandene Teilchen sind immer normale Teilchen.

## 4. Die Viertel
| # | Viertel | Feldregel | Teilchen am Anfang bis Ende | Spielzeit |
|---|---|---|---|---|
| 1 | Altstadt | keine | 25 bis 50 | 45 Min. |
| 2 | Hafen | Wasser leitet Strom | 45 bis 70 | 1:15 Std. |
| 3 | Bahnhof | Gleise schicken eine Bahn los | 60 bis 85 | 1:30 Std. |
| 4 | Fabrik | Kessel sammeln Druck | 75 bis 100 | 1:45 Std. |
| 5 | Rummel | Spiegel verdoppelt den Funken | 90 bis 115 | 2:00 Std. |
| 6 | Hochhäuser | Türme platzen Stock für Stock | 100 bis 130 | 2:15 Std. |
| 7 | Reaktor | der Kern lädt sich auf | 120 bis 150 | 2:30 Std. |

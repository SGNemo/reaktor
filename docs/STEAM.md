# Auf Steam bringen

Im Code fehlen nur die App-Nummern. Kein Konto, kein Passwort und kein Schlüssel gehört ins Repo, die Nummern selbst sind öffentlich.
Die Namen der Felder in Steamworks können sich ändern, bitte dort nachsehen. Quellen: [Cloud](https://partner.steamgames.com/doc/features/cloud), [Upload](https://partner.steamgames.com/doc/sdk/uploading), [Demos](https://partner.steamgames.com/doc/store/application/demos).

## 1. Nummern eintragen
In `src/data/name.ts` bei `STEAM` die Nummer vom Spiel (`full`) und von der Demo (`demo`). Die Demo ist auf Steam eine eigene App, die zum Spiel gehört.
Erst dann packt `desktop/build.ts` die Steam-Bibliothek (`steamworks.js`) ins Paket. Ist die Shopseite öffentlich, ihre Adresse bei `SHOP` eintragen, dann zeigt die Demo den Knopf zur Wunschliste.

## 2. Bauen und hochladen
1. `npm run desktop` und `npm run desktop -- demo`, dann `npm run steam`. Das schreibt `voll.vdf` und `demo.vdf` nach `desktop/out/steam`.
2. In Steamworks unter SteamPipe, Depots nachsehen, ob das Depot die Nummer der App plus 1 hat. Sonst in `desktop/upload.ts` ändern.
3. Startoption in Steamworks: `Nightwatt.exe`, bei der Demo `Nightwatt-Demo.exe`, nur Windows, 64 Bit.
4. Hochladen mit `steamcmd` aus dem Steamworks-SDK: `steamcmd +login <Konto> +run_app_build <ganzer Pfad>/voll.vdf +quit`. Das Passwort fragt es selbst ab.
5. Der Upload geht nie von allein live (`SetLive` ist leer). In Steamworks erst auf einen Testzweig legen, spielen, dann freigeben.

## 3. Erfolge
- Die Meilensteine stehen im Spielkern. Ihre Kennungen genau so in Steamworks anlegen und veröffentlichen. Eine Kennung nie wieder ändern.
- Das Spiel ruft `DESKTOP.award(ids)` mit allen erreichten Kennungen auf, `desktop/steam.cjs` meldet nur, was Steam noch nicht kennt. So kommen auch Erfolge aus alten Ständen und aus der Demo nach.
- Die Demo bekommt keine eigenen Erfolge, das empfiehlt Steam so.
- Kennungen, Namen und Texte sind öffentlich: keine geheime Kombi darin.

## 4. Cloud-Spielstand
Geht ohne Code über Auto-Cloud, einzutragen beim Spiel:

| Root | Subdirectory | Pattern | Recursive |
|---|---|---|---|
| `WinAppDataRoaming` | `SGNemo/reaktor/saves` | `reaktor-spielstand.json` | nein |
| `WinAppDataRoaming` | `SGNemo/reaktor/saves` | `reaktor-demo-spielstand.json` | nein |

- Bei der Demo nur die zweite Zeile. OS bei beiden auf der Vorgabe lassen.
- Nicht in die Cloud: `fenster.json` und die Einstellungen (hängen am Gerät) und alle Sicherungen.
- Kontingent: 1 MB und 10 Dateien reichen weit.
- Damit der Stand der Demo auch auf einem anderen PC ins Spiel kommt, bei der Demo unter „Shared cloud APP ID“ die Nummer vom Spiel eintragen. Ob das mit Auto-Cloud klappt, sagt Steam nicht, also mit zwei PCs testen. Auf demselben PC klappt es immer.
- Erst „nur für Entwickler“ einschalten und testen, dann für alle.
- Spielen zwei Steam-Konten am selben Windows-Konto, teilen sie sich den Stand auf der Platte.

## 5. Overlay
Es braucht zwei Schalter in Electron, die Leistung kosten können. `desktop/main.cjs` setzt sie nur, wenn Steam das Spiel gestartet hat. Macht das bei jemandem Ärger: Startoption `--ohne-overlay`.

## Erst mit Konto zu testen
Erfolg erscheint, Overlay geht auf (Umschalt+Tab), auch im Vollbild, Tempo mit Overlay, Cloud zwischen zwei PCs, Steam Deck.

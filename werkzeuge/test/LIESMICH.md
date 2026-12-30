# Gesamttest Live-Studio (Headless)

Prüft Hintergrundwechsel (Fensterloch hoch/quer, OBS-Szene, Musik, Video-Überblendung, Chat, Tablet-Markierung), OBS-Szenenwechsel von außen,
Kameras, Wand-Monitor, Kanal/Logo, Weihnachts-Alerts und alle Studio-Seiten auf JS-Fehler.

```bash
node werkzeuge/test/obs-nachbau.mjs &          # OBS-WebSocket auf Port 4466 (GET /wechsel?name=… = Szene in OBS umschalten)
node werkzeuge/test/hue-nachbau.mjs knopf &    # Hue-Bridge auf Port 8099
KANAELE=MichaModus,3dbymicha DATA_DIR=/tmp/lstest MEDIA_DIR=$PWD/medien PORT=8147 node app/server.mjs &
NODE_PATH=$(npm root -g) node werkzeuge/test/gesamttest.cjs   # Ergebnis: „ALLES OK“ oder Liste mit ✗
```
Mit frischem DATA_DIR starten (der Test verändert Einstellungen).

## Streamlabs-Nachbau

`SL_DUAL=1 node werkzeuge/test/streamlabs-nachbau.mjs` (Port 59651, Token `test-token`, mit Dual Output 1920×1080 + 720×1280).
Im Studio: Programm „Streamlabs Desktop“, IP 127.0.0.1, Port 59651. `/stream?an=1`, `/wechsel?name=Gaming`, `/zustand` (Szenen, Knoten, Quellen).
- `decktest.cjs` – Stream-Deck-Plugin (spielt die Stream-Deck-App nach), Clip-Knopf (OBS-Nachbau mit Wiederholungspuffer, `OBS_OHNE_PUFFER=1` = in OBS nicht eingeschaltet), Startklar-Prüfung, Alarm-Protokoll. Startet alles selbst, `BILDER=<Ordner>` legt Bilder aller Ordner ab.
- `ansichttest.cjs [ansicht|glas]` – Bildschirm-Ansicht (schieben, drehen, Größe, Einrasten, Rückgängig, gilt sofort in der Quelle) und Danke-Glas. `BILDER=<Ordner>` legt Bilder ab.
- `restreamtest.cjs` – Empfang vom Render-Server mit der Hochkant-Leinwand von Restream Vertical (OBS-Nachbau mit `OBS_CANVAS=1 OBS_RESTREAM=browser|leer`).
- `windowstest.cjs`: Windows-Fassung (Einrichtung, Lizenz, Update, Sperre) gegen einen Nachbau der Zentrale. Auf echtem Windows: `windows/programm/test.ps1` (GitHub Action).
- `quellentest.cjs`: Alarme und Chat über Streamer.bot und TikFinity (Nachbauten).
- `szenentest.cjs`: Fensterknopf wechselt die OBS-Szene und zurück.
- `einrichtungstest.cjs`: geführte Einrichtung und „In OBS anlegen“.

`toptest.cjs`: Top-Listen (Rechnung, Wechsel, Pause, 10 Plätze, Schriftgröße). Startet alles selbst.

`sicherungstest.cjs`: Sicherung laden, auf leerer Installation einspielen, zurückholen, kaputte Dateien, Passwörter, Absturz. Startet alles selbst.

`discordtest.cjs`: Discord-Einblendung (Adresse, QR-Code, Einladung, Schalter, Abstand, zwei Namen). Startet alles selbst.

`lagetest.cjs`: Fensterlage je OBS-Szene (OBS-Nachbau). Startet alles selbst.

`stingertest.cjs`: Szenen-Übergänge (Liste, private nur im Docker, bei 1000 ms deckend, Vorschau, Speichern, Handy). Startet alles selbst, braucht ffmpeg.

`menuetest.cjs`: Studio-Menü (jede Einstellung über eine Kachel erreichbar, Suche, Schalter, Zurück, Seite zurücksetzen, Handy). Startet alles selbst.

`erzeugentest.cjs`: Selbst erzeugen mit nachgebautem fal.ai (Schlüssel, Preis, Limit, Neustart mittendrin, Bibliothek, Tablet). Startet alles selbst, kostet nichts.

`regietest.cjs`: Stream beginnen/beenden, Ansagen, Mikrofon und Ton, Warteschlange, Startklar (OBS-Nachbau mit `OBS_TON=1`). `studiotest.cjs`: Speichern, Rückgängig, Suche, Ton-Seite, Kameranamen, Handy-Ansicht. Beide starten alles selbst.

# Werbefilm „Micha’s Saugut Live“ (gebaut in der Nacht zum 27.12.2026, Freigabe Michael bis 25 $)

Fertig: 45,5 s, 1080×1920 (TikTok) und 1920×1080 (YouTube), je ca. 40 MB. Die fertigen Filme bekam Michael im Chat, sie liegen nicht im Repo.
Kosten bei fal.ai laut Preisliste rund 11,80 $ (12 Clips 9,60 $, 13 Bilder 1,56 $, Sprecher, Musik, Geräusche, Kontroll-Transkript).
**Echt** sind alle Programmszenen (in Zeitlupe aufgenommen, darum flüssig). **Nachgebaut** ist die OBS-Oberfläche; die beiden Streamer sind frei erfunden (KI).
„Selbst erzeugen“ lief gegen den fal-Nachbau, gezeigt wird danach der vorhandene Hintergrund Jump & Run.

Ändern ohne neue Kosten: `werkzeuge/werbefilm/` in einen Arbeitsordner kopieren (dazu `baloo.woff2`, beide Logos `michas-saugut-live*.png`, Ordner `auf`, `still`, `mock` mit film.mp4/ton.wav/bild.png), `chaos.mp3`/`beat.mp3` nach WAV wandeln, dann:
`buehne.cjs hoch|quer` und `ui.cjs` (Aufnahmen; vorher s4/s5-Clips als WebM), `rahmen.py`, `grafik.cjs <format> 0 1365` (Texte, OBS, Logo), `ton.py 6`, `schnitt.py <format> 12`. Zeiten der Sprechersätze in `schnitt.json`, Schnittliste in `schnitt.py`.

45 s, hochkant (TikTok) + quer (YouTube). Erst Chaos, dann harter Schnitt auf ruhig und aufgeräumt.

| Zeit | Bild | Sprecher | Text im Bild |
|---|---|---|---|
| 0–4 s | Streamer starrt auf ein OBS mit endloser Quellen-Liste, überall Fenster und Tabs | „Noch eine Quelle. Und noch eine. Und noch eine …“ | Quellen: 12 … 148 … 1.000 |
| 4–8 s | Lüfter heult, PC qualmt, Bild ruckelt und friert ein | „Und dann raucht dir der Rechner ab.“ | Bild steht |
| 8–11 s | Knall, schwarz, Stille, Logo | „Schluss damit.“ | Micha’s Saugut Live. Was Streamer brauchen. |
| 11–16 s | Sauberes OBS: Klick auf „In OBS anlegen“, zwei Quellen erscheinen | „Zwei Quellen in OBS. Die legt das Programm für dich an.“ | 1 Hintergrund · 2 Animationen |
| 16–24 s | Schnelle Schnitte aus dem Programm: Geschenk, Like-Stufe, Danke, Chat, Tagesziel, Glas, Top-Liste | „Alarme, Chat, Ziele, gesprochenes Danke. Für TikTok, Twitch und YouTube.“ | TikTok · Twitch · YouTube |
| 24–30 s | Streamerin tippt am Tablet: Hintergrund, Musik, Licht wechseln | „Alles steuerst du vom Tablet. Oder von einem zweiten Rechner.“ | Ein Tipp. Alles wechselt. |
| 30–35 s | Glücksrad, Effekte, Bildschirm-Ansicht | „Deine Zuschauer drehen am Rad. Und du schiebst alles dahin, wo du es willst.“ | Mitmachen statt nur zuschauen |
| 35–40 s | Beschreibung eintippen, fertiger Hintergrund erscheint | „Neuer Hintergrund? Beschreiben, erzeugen, fertig.“ | Mit deinem eigenen fal.ai-Konto |
| 40–45 s | Beide Streamer jubeln, Konfetti, Logo | „Micha’s Saugut Live. Was Streamer brauchen.“ | Komm auf unseren Discord (Hilfe-Discord; Alternative: Webseite/Preis, offen) |

- Programm-Szenen = echte Aufnahmen aus dem Programm (kostenlos), OBS vereinfacht nachgebaut. Zwei frei erfundene Streamer, in allen Szenen dieselben.
- Kosten (Stand 26.12.2026): 6 Szenen × 2 Formate h3-max image-to-video 1080P 5 s = 9,60 $; 12 Startbilder nano-banana-2 2K = 1,44 $; Stimme, 2× Musik, Geräusche ≈ 0,80 $; zusammen ≈ 12 $, mit Reserve höchstens 17 $.

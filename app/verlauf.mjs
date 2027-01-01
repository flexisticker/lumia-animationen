// Version und Änderungsverlauf. Der oberste Eintrag ist die laufende Version (Studio, Docker und Windows).
// Bei jeder Auslieferung oben eintragen: neue Funktion = mittlere Zahl, nur Fehlerbehebung = letzte Zahl.
// Texte lesen alle Nutzer: einfache Worte, keine Technik, keine Interna. Punkte: ['neu' | 'besser' | 'behoben', 'Text']
export const VERLAUF = [
  { version: '2.19.1', datum: '2027-01-01', titel: 'Musik und Ausschalten wieder zuverlässig', punkte: [
    ['behoben', 'Waren viele Quellen und Seiten gleichzeitig offen, lief nur noch das Hintergrundgeräusch: Die Musik lud nicht, und Ausschalten kam nicht bei jeder Quelle an. Das passiert jetzt auch mit vielen offenen Quellen nicht mehr.'],
  ] },
  { version: '2.19.0', datum: '2027-01-01', titel: 'Werbung einblenden', punkte: [
    ['neu', 'Werbekarte: Überschrift, Rabatt- oder Empfehlungs-Code, Text und Link mit QR-Code als Karte im Bild. Zu finden unter Einblendungen → „Werbekarte“.'],
    ['neu', 'Werbe-Fenster: Hast du von einem Werbe-Anbieter eine Browserquelle, reicht die Adresse unter Einblendungen → „Werbe-Fenster“.'],
    ['neu', 'Beides schaltest du für hochkant und quer einzeln, auch am Tablet und am Stream Deck. Es gilt nur für das gewählte Profil und ist von sich aus überall aus.'],
    ['neu', 'In der Bildschirm-Ansicht verschiebst du die Werbung, änderst die Größe und lässt sie auf Wunsch nur in festen Abständen erscheinen.'],
  ] },
  { version: '2.18.0', datum: '2027-01-01', titel: 'Eigener Twitch- und YouTube-Kanal je Profil', punkte: [
    ['neu', 'Streamst du auf zwei Kanälen, kann jetzt jedes Profil seinen eigenen Twitch- und YouTube-Kanal haben. Beim Umschalten des Profils wechseln Moderation, Stream-Titel, die Anzeige „Stream kommt an“ und Alarme direkt von Twitch mit. Einrichten: das Profil wählen, dann Verbindungen & Geräte → „Moderation“ → „Eigenen Kanal verbinden“. Deine Zugangsdaten musst du dafür nicht noch einmal eintragen.'],
    ['besser', 'Hast du schon verbunden, bleibt alles, wie es ist: Die Anmeldung gilt für alle Profile, die keinen eigenen Kanal haben.'],
    ['besser', 'Nach dem „Trennen“ bei Twitch bleibt die Client-ID gespeichert. Zum neuen Verbinden reicht ein Klick.'],
  ] },
  { version: '2.17.0', datum: '2026-12-31', titel: 'Twitch ohne Zusatzprogramm', punkte: [
    ['neu', 'Alarme und Chat von Twitch kommen auf Wunsch direkt von Twitch, dafür muss kein weiteres Programm laufen. Einschalten unter Verbindungen & Geräte → „Alarme & Chat“. Warst du schon bei Twitch angemeldet, unter „Moderation“ einmal „Trennen“ und dann „Verbinden“ drücken.'],
    ['neu', 'Während du streamst, zeigt das Tablet, ob dein Live bei Twitch und YouTube wirklich zu sehen ist (mit Anmeldung unter „Moderation“).'],
    ['neu', 'Der Clip-Knopf speichert auch das Hochkant-Bild, wenn du Aitum Vertical oder Restream Vertical nutzt.'],
  ] },
  { version: '2.16.0', datum: '2026-12-31', titel: 'Eigene Profile und Anlässe', punkte: [
    ['neu', 'Profile sind jetzt komplett getrennt: Hintergründe, Plätze der Fenster und Einblendungen, Kameranamen, Alarme, Texte, Musik und Zählerstände. Beim Umschalten zieht alles mit um, auch die Lage deiner OBS-Quellen. Verbindungen gelten weiter für alle.'],
    ['neu', 'Neue Seite „Profile“: anlegen, kopieren, umbenennen und entfernen. Ein neues Profil startet mit allen Vorgaben, entfernte lassen sich 30 Tage lang zurückholen. Bestehende Profile fangen mit dem heutigen Stand an.'],
    ['neu', 'Bist du live, fragt das Umschalten vorher nach.'],
    ['neu', 'Weihnachten und Silvester öffnen und schließen von selbst nach Datum. Ist ein Anlass zu, verschwinden Hintergrund, Musik, Knöpfe und Effekte überall. Einstellen unter Mitmachen & Effekte → „Anlässe“.'],
    ['neu', 'Schalter „OBS-Szene wechselt mit“ am Tablet unter „Looks“: Ausgeschaltet wechselt nur der Hintergrund, deine Szene in OBS bleibt stehen.'],
    ['neu', 'Unter „Alarme & Chat“ steht je Plattform, welche Quelle wir dir empfehlen und warum.'],
    ['neu', 'Stream Deck 1.8 mit Ordner „Profile“ (ab drei Profilen) und Taste für die OBS-Szene. Bitte im Studio neu herunterladen und installieren.'],
  ] },
  { version: '2.15.1', datum: '2026-12-31', titel: 'Stream-Titel auch bei YouTube', punkte: [
    ['neu', 'Der Stream-Titel lässt sich jetzt auch bei YouTube vom Tablet aus ändern, während du dort live bist. YouTube muss dafür unter Studio → Moderation verbunden sein.'],
  ] },
  { version: '2.15.0', datum: '2026-12-30', titel: 'Alles vom Tablet aus steuern', punkte: [
    ['neu', 'Stream beginnen und beenden am Tablet (Reiter „Ansagen“). Zwei Sekunden halten, dann hast du noch drei Sekunden zum Abbrechen. Das gilt für den Stream in OBS, TikTok startest du weiter dort.'],
    ['neu', 'Mikrofon stumm schalten mit einem Tipp, am Tablet und auf dem Stream Deck. Lautstärken von Musik, Alarmen und OBS-Tonquellen stellst du ebenfalls hier ein.'],
    ['neu', 'Stream-Titel und Kategorie bei Twitch ändern, dazu Umfragen, Raids und Marker. Der Titel bei YouTube folgt. Dafür Twitch einmal neu verbinden: Studio → Moderation → „Trennen“, dann „Verbinden“.'],
    ['neu', 'Jeder Hintergrund kann seinen eigenen Stream-Titel haben. Beim Wechsel fragt das Tablet, ob es ihn setzen soll.'],
    ['neu', 'Das Tablet zeigt, welche Ansage läuft, welcher Alarm gerade dran ist und wie viele warten. „Überspringen“ holt den nächsten.'],
    ['neu', 'Warnung, wenn der Stream stockt, mit der wahrscheinlichen Ursache. Nach dem Stream gibt es eine kurze Zusammenfassung.'],
    ['neu', 'Studio: „Rückgängig“ nach jeder Änderung (auch mit Strg+Z), QR-Code zum Verbinden von Tablet und Handy, Kameras frei benennen.'],
    ['besser', 'Die Suche im Studio versteht mehr Wörter und findet auch Spiele und Geschenke. Klappt das Speichern nicht, siehst du es sofort.'],
    ['besser', 'Die Startklar-Prüfung hat Knöpfe zum Beheben und warnt bei stummem Mikrofon und vergessener Ansage.'],
    ['besser', 'Heikle Knöpfe wie der Silvester-Countdown brauchen am Tablet zwei Tipps.'],
    ['neu', 'Stream Deck 1.7 mit Tasten für Mikrofon, Lautstärke, Quellen und Kanal. „Startklar?“ liegt jetzt unter „Mehr“. Bitte im Studio neu herunterladen und installieren.'],
    ['behoben', 'Tablet und OBS-Quellen blieben manchmal auf einer Fehlerseite stehen, wenn das Programm neu startete.'],
    ['behoben', 'Die Silvester-Uhr lag über Logo und Slogan.'],
  ] },
  { version: '2.14.0', datum: '2026-12-30', titel: 'Quelle im Fenster auswählen', punkte: [
    ['neu', 'Sind einem Fenster mehrere OBS-Quellen zugeordnet, stehen sie am Tablet unter „Kameras & Fenster“, sobald das Fenster offen ist. Antippen zeigt nur diese Quelle, nochmal antippen schaltet sie aus. Geht für Spielfenster, Drucker- und Schreibtisch-Kamera.'],
    ['behoben', 'Zuschau-Serie auf Twitch: Es wurden die Kanalpunkte statt der Anzahl der Streams angezeigt.'],
    ['besser', 'Hinweis bei der Lumia-Einrichtung: Alarme in Lumia müssen eingeschaltet bleiben, sonst kommen sie hier nicht an.'],
  ] },
  { version: '2.13.0', datum: '2026-12-27', titel: 'Saubere Wechsel', punkte: [
    ['besser', 'Beim Wechsel von Hintergrund, Szene oder Fenster gehen die zugeordneten OBS-Quellen zuerst aus. Die neue Quelle erscheint erst, wenn ihr Fenster ganz offen ist.'],
    ['neu', 'Einstellbar unter Studio → „OBS & Fenster-Quellen“, auch mit zusätzlicher Wartezeit.'],
  ] },
  { version: '2.12.0', datum: '2026-12-27', titel: 'Werbefilm auf Knopfdruck', punkte: [
    ['neu', 'Der Werbefilm ist eingebaut: Tablet → Ansagen → „Werbefilm“. Er läuft hochkant und quer gleichzeitig über dem ganzen Bild, Alarme warten so lange.'],
    ['neu', 'Du magst ihn nicht? Studio → Einblendungen → Werbefilm → „Löschen“. Er kommt auch nach einem Update nicht wieder.'],
  ] },
  { version: '2.11.0', datum: '2026-12-27', titel: 'Kameras und Schilder direkt im Bild', punkte: [
    ['neu', 'Bildschirm-Ansicht: Die Schilder über Spielfenster, Drucker- und Schreibtisch-Kamera lassen sich mit der Maus verschieben und vergrößern.'],
    ['behoben', 'Die Lage der Schilder gilt jetzt für hochkant und quer getrennt.'],
    ['neu', 'Schalter „an/aus“ an jeder Einblendung, jeder Kamera und jedem Fenster in der Bildschirm-Ansicht. Er schaltet im Stream immer hochkant und quer zusammen.'],
    ['neu', 'Form, Rahmen, Farben, runde Ecken und Text der Fenster stellst du dort ebenfalls ein und siehst sie sofort.'],
    ['neu', 'Die OBS-Quelle wählst du direkt am Fenster aus. Sie geht mit ihm an und aus und zieht bei Lage und Größe mit.'],
    ['besser', 'Die Kacheln unter „Kameras & Fenster“ öffnen gleich das richtige Fenster in der Bildschirm-Ansicht.'],
  ] },
  { version: '2.10.0', datum: '2026-12-26', titel: 'Selbst erzeugen', punkte: [
    ['neu', 'Neuer Menüpunkt „Selbst erzeugen“: Beschreib einen Hintergrund, eine Animation, einen Sound, Geräusche oder Musik und lass es über dein eigenes fal.ai-Konto erstellen.'],
    ['neu', 'Vor jedem Erzeugen siehst du den Preis. Ein Monatslimit schützt vor Überraschungen.'],
    ['neu', 'Alles landet in deiner Bibliothek und lässt sich dort mit einem Klick einsetzen. Eigene Sounds werden Knöpfe am Tablet.'],
  ] },
  { version: '2.9.0', datum: '2026-12-26', titel: 'Version und „Was ist neu?“', punkte: [
    ['neu', 'Unten im Studio-Menü steht jetzt die Version. Antippen zeigt, was sich geändert hat.'],
    ['neu', 'Nach einem Update erscheint einmal ein Fenster mit den Neuerungen, nie während eines Streams.'],
  ] },
  { version: '2.8.1', datum: '2026-12-26', titel: 'Hintergründe ohne dunkle Kästen', punkte: [
    ['behoben', 'Bei Skerrion, RPG, Sci-Fi, Jump & Run und Strategie war mitten im Bild ein dunkler Kasten oder Rahmen. Er ist weg.'],
    ['besser', 'Überarbeitete Hintergründe erscheinen in OBS sofort statt erst nach einem Tag.'],
  ] },
  { version: '2.8.0', datum: '2026-12-26', titel: 'Top-Listen über längere Zeit', punkte: [
    ['neu', 'Zeitraum der Top-Listen wählbar, für hochkant und quer getrennt: dieser Stream, heute, 7 Tage, 30 Tage, dieser Monat oder insgesamt.'],
    ['neu', 'Knopf „Top-Listen leeren“ auf der Seite der Top-Listen.'],
  ] },
  { version: '2.7.1', datum: '2026-12-26', titel: 'Discord je Kanal', punkte: [
    ['besser', 'Jeder Kanal hat seine eigene Discord-Adresse. Ohne Adresse zeigt der Kanal kein Discord.'],
    ['neu', 'Bei Fragen kommst du aus dem Menü direkt auf unseren Discord.'],
  ] },
  { version: '2.7.0', datum: '2026-12-26', titel: 'Studio neu aufgebaut', punkte: [
    ['neu', 'Neun Menüpunkte statt zwanzig, dahinter Kacheln mit Schaltern.'],
    ['neu', 'Suche über alle Einstellungen.'],
    ['besser', 'Hochkant und quer schaltest du auf derselben Seite um.'],
    ['neu', 'Datenschutz, Nutzungsbedingungen und Impressum sind im Programm verlinkt.'],
  ] },
  { version: '2.6.0', datum: '2026-12-26', titel: 'Micha’s Saugut Live', punkte: [
    ['neu', 'Neuer Name und neues Logo.'],
    ['neu', 'Szenen-Übergänge für OBS zum Herunterladen, hochkant und quer, mit Ton.'],
    ['neu', 'Lage der Fenster je OBS-Szene einstellbar.'],
    ['neu', 'Geschwindigkeit je Einblendung einstellbar.'],
    ['neu', 'Fenster schließen sich gegenseitig, welche, stellst du ein.'],
    ['besser', 'Silvester-Hintergrund hochkant bewegt sich jetzt richtig.'],
  ] },
  { version: '2.5.0', datum: '2026-12-26', titel: 'Discord-Einblendung und Sicherung', punkte: [
    ['neu', 'Discord-Einblendung mit QR-Code und Mitgliederzahl.'],
    ['neu', 'Sicherung: alle Einstellungen herunterladen und wieder einspielen, dazu jeden Tag eine Kopie.'],
  ] },
  { version: '2.4.0', datum: '2026-12-26', titel: 'Top-Listen und mehrere Tagesziele', punkte: [
    ['neu', 'Top 1 bis 10 der Unterstützer, Liker, Geschenke und Bits.'],
    ['neu', 'Bis zu fünf Tagesziele je Format, die sich abwechseln.'],
    ['neu', 'Je Einblendung wählbar, wie und wie oft sie erscheint.'],
    ['neu', 'Wand-Monitor lässt sich an allen vier Ecken schräg ziehen.'],
    ['neu', 'Unterstützer-Monitor und Bondrucker lassen sich leeren.'],
  ] },
  { version: '2.3.0', datum: '2026-12-26', titel: 'Geführte Einrichtung', punkte: [
    ['neu', 'Schritt für Schritt vom leeren OBS bis zum ersten Test, die Browserquellen legt das Programm selbst an.'],
    ['neu', 'Ein oder zwei eigene Kanalnamen.'],
    ['besser', 'Anmeldung bei Twitch und YouTube Schritt für Schritt erklärt.'],
  ] },
  { version: '2.2.0', datum: '2026-12-26', titel: 'Bildschirm-Ansicht und Danke-Glas', punkte: [
    ['neu', 'Einblendungen mit der Maus schieben, vergrößern und drehen.'],
    ['neu', 'Danke-Glas: Geschenke, Bits und Abos fallen sichtbar in ein Glas.'],
  ] },
  { version: '2.1.0', datum: '2026-12-26', titel: 'Stream Deck und Startklar-Prüfung', punkte: [
    ['neu', 'Plugin für das Stream Deck mit eigenen Symbolen.'],
    ['neu', 'Clip-Knopf für die letzten Sekunden.'],
    ['neu', '„Startklar?“ prüft vor dem Stream alle Verbindungen.'],
    ['neu', 'Alarm-Protokoll: was kam an, was wurde gezeigt.'],
  ] },
  { version: '2.0.0', datum: '2026-12-26', titel: 'Windows-Fassung', punkte: [
    ['neu', 'Läuft auch ganz ohne Server direkt auf dem PC und aktualisiert sich selbst.'],
    ['neu', 'Alarme auch aus Streamer.bot und TikFinity.'],
    ['neu', 'Fensterknopf kann die OBS-Szene wechseln.'],
  ] },
  { version: '1.9.0', datum: '2026-12-25', titel: 'Moderation, Zuschauer und Silvester', punkte: [
    ['neu', 'Gemeinsamer Chat mit Löschen, Auszeit und Bann für Twitch und YouTube.'],
    ['neu', 'Zuschauerzahlen je Kanal und Liste zum Grüßen.'],
    ['neu', 'Glücksrad, Zuschauer-Licht und Infotafeln.'],
    ['neu', 'Like-Stufen von 100 bis 20.000 mit eigenen Animationen und Musik.'],
    ['neu', 'Silvester mit Countdown, Feuerwerk und Orakel.'],
    ['neu', 'Neue Tablet-Steuerung mit Favoriten und STOPP, eingebauter Bondrucker.'],
    ['besser', 'Alle Animationen neu freigestellt: volle Farben, kein schwarzer Rand.'],
  ] },
  { version: '1.8.0', datum: '2026-12-21', titel: 'Streamlabs, Tagesziel und mehr Musik', punkte: [
    ['neu', 'Streamlabs Desktop als Alternative zu OBS.'],
    ['neu', 'Tagesziel-Balken, Musikwunsch per Chat, Abspann und Geschenk-Effekte.'],
    ['neu', '33 neue Musiktitel, Hintergrund-Geräusche am Tablet regelbar.'],
    ['behoben', 'Knistern in den Lo-Fi- und Chill-Titeln entfernt.'],
  ] },
];
export const VERSION = VERLAUF[0].version;
const zahl = v => String(v || '').split('.').map(x => Number(x) || 0);
export const neuer = (a, b) => { const x = zahl(a), y = zahl(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
/** Einträge, die nach der zuletzt gesehenen Version dazugekommen sind */
export const seit = gesehen => VERLAUF.filter(x => neuer(x.version, gesehen));
// Für den Bau der Windows-Fassung: node verlauf.mjs --version
if (process.argv[2] === '--version' && /verlauf\.mjs$/.test(process.argv[1] || '')) console.log(VERSION);

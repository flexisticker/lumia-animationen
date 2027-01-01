// Aufbau des Studios: Menü, Übersichtsseiten mit Kacheln, Gruppen innerhalb einer Seite, Suche.
// Neuer Reiter in den Einstellungen (build.mjs, „bereich“) = hier eine Kachel ergänzen, sonst findet ihn niemand (Test: menuetest.cjs).
const MENUE = [
  ['start', '🏠', 'Übersicht'], ['profile', '👤', 'Profile'], ['spiele', '🎮', 'Hintergründe & Spiele'], ['alarme', '🎉', 'Alarme & Danke'], ['einblendungen', '✨', 'Einblendungen'], ['spass', '🎡', 'Mitmachen & Effekte'],
  ['erzeugen', '🪄', 'Selbst erzeugen'], ['bild', '🖼️', 'Kameras & Fenster'], ['ansicht', '📐', 'Bildschirm-Ansicht'], ['verbindungen', '🔌', 'Verbindungen & Geräte'], ['hilfe', '🧪', 'Testen & Hilfe'],
];
// Kachel: ziel = [Seite, Reiter, Reiter quer], an = Schalter (Einstellung in „vorne“), knopf = Schalter wie am Tablet, wort = weitere Suchwörter
const THEMEN = {
  alarme: { titel: 'Alarme & Danke', text: 'Was passiert, wenn dir jemand folgt, etwas schenkt oder liked – Animation, Text und Stimme.', gruppen: [
    ['TikTok', [
      { ziel: ['geschenke'], ico: '🎁', name: 'Geschenke zuordnen', text: 'Welches Geschenk zeigt welche Animation? Mit Vorschau und Test.', wort: 'rose gift münzen zuordnung' },
      { ziel: ['vorne', 'geschenk'], ico: '🎬', name: 'Geschenk-Animationen', text: 'Einzeln an- und ausschalten, Lautstärke, eigene Videos.', wort: 'gift video hochladen' },
      { ziel: ['vorne', 'stufe'], ico: '🪙', name: 'Stufen nach Münzen', text: 'Für alle Geschenke ohne eigene Animation.', wort: 'klein mittel gross episch' },
      { ziel: ['vorne', 'ereignis'], ico: '👋', name: 'Folgen, Teilen & mehr', text: 'Neuer Follower, geteilt, Superfan, Schatzkiste, Battle.', wort: 'follower ereignisse' },
      { ziel: ['vorne', 'likestufen'], ico: '🏅', name: 'Like-Stufen & Community', text: 'Alarm bei 100, 250, 500 … Likes je Person und für alle zusammen.', an: 'likeStufenAn', wort: 'likes marken' },
      { ziel: ['vorne', 'likes'], ico: '💗', name: 'Like-Fontäne', text: 'Herzen, die bei jedem Like aufsteigen.', an: 'likeAn', wort: 'herzen' },
    ]],
    ['Twitch & YouTube', [
      { ziel: ['vorne', 'twitch'], ico: '🟣', name: 'Twitch', text: 'Follow, Abo, Bits, Raid, Hype Train.', wort: 'sub prime resub kanalpunkte' },
      { ziel: ['vorne', 'youtube'], ico: '🔴', name: 'YouTube', text: 'Abo, Mitglied, Super Chat, Sticker.', an: 'ytAn', wort: 'superchat mitgliedschaft' },
    ]],
    ['Für alle Kanäle', [
      { ziel: ['vorne', 'name'], ico: '🪪', name: 'Namenskarte', text: 'Name, Profilbild und Plattform bei jedem Alarm.', an: 'nameAn', wort: 'avatar spendername' },
      { ziel: ['vorne', 'sprache'], ico: '🗣️', name: 'Danke-Stimme: Texte', text: 'Was die Stimme bei Geschenken, Abos und Raids sagt.', an: 'ttsAn', wort: 'sprachausgabe tts elevenlabs ansage' },
      { ziel: ['vorne', 'zuschauer'], ico: '👁️', name: 'Zuschauer-Marken', text: 'Danke bei mehr als 10, 25, 50, 100 Zuschauern.', an: 'zuMarkenAn', wort: 'viewer' },
      { ziel: ['vorne', 'varianten'], ico: '🔀', name: 'Abwechslung', text: 'Animationen wechseln sich ab, nie zweimal dieselbe.', an: 'variantenAn', wort: 'varianten' },
      { ziel: ['vorne', 'weihnachten'], ico: '🎄', name: 'Weihnachts-Alarme', text: 'Festliche Fassungen für die Weihnachtszeit.', wort: 'xmas' },
      { ziel: ['vorne', 'allgemein'], ico: '🔊', name: 'Lautstärke & Ablauf', text: 'Lautstärke, Leistungsmodus, Reihenfolge, Mindest-Münzen.', wort: 'allgemein ton leiser lauter ruckelt leistung' },
    ]]] },
  einblendungen: { titel: 'Einblendungen', text: 'Was dauerhaft oder auf Knopfdruck im Bild steht. Verschieben und vergrößern: Bildschirm-Ansicht.', gruppen: [
    ['Dauerhaft im Bild', [
      { ziel: ['vorne', 'banner'], ico: '🏷️', name: 'Logo & Slogans', text: 'Logo oder Schriftzug oben, wechselnde Slogans.', an: 'bannerAn', wort: 'banner kanalname' },
      { ziel: ['vorne', 'chat'], ico: '💬', name: 'Chat', text: 'Chat aller Kanäle gemeinsam im Bild.', knopf: ['chat', 'chat'], wort: 'nachrichten' },
      { ziel: ['vorne', 'ziel', 'zielq'], ico: '🎯', name: 'Tagesziel', text: 'Balken für Likes, Follower, Abos, Bits …', knopf: ['ziel', 'ziel'], wort: 'balken goal' },
      { ziel: ['vorne', 'top', 'topq'], ico: '🏆', name: 'Top-Listen', text: 'Beste Unterstützer, Liker, Geschenke, Bits.', knopf: ['top', 'top'], wort: 'rangliste top 3 10 zeitraum zeitfenster woche monat supporter' },
      { ziel: ['vorne', 'glas'], ico: '🫙', name: 'Danke-Glas', text: 'Geschenke fallen in ein Glas.', knopf: ['glas', 'glas'], wort: 'sammeln' },
      { ziel: ['vorne', 'streamprint', 'streamprintq'], ico: '🧾', name: 'Bondrucker', text: 'Jede Unterstützung kommt als Kassenzettel.', knopf: ['streamprint', 'streamprint'], wort: 'streamprint zettel drucker' },
      { ziel: ['vorne', 'discord'], ico: '🎧', name: 'Discord', text: 'Adresse, QR-Code und Mitgliederzahl.', knopf: ['discord', 'discord'], wort: 'qr einladung' },
    ]],
    ['Werbung', [
      { ziel: ['vorne', 'werbung'], ico: '📢', name: 'Werbekarte', text: 'Rabatt- oder Empfehlungs-Code, Text, Link und QR-Code. Hochkant und quer einzeln.', wort: 'werbung referral code rabatt gutschein affiliate sponsor partner anzeige' },
      { ziel: ['vorne', 'werbequelle'], ico: '🪧', name: 'Werbe-Fenster', text: 'Browserquelle eines Werbe-Anbieters einblenden. Hochkant und quer einzeln.', wort: 'werbung browserquelle sponsor banner anzeige werbeeinblendung' },
    ]],
    ['Auf Knopfdruck', [
      { ziel: ['vorne', 'szenen'], ico: '📣', name: 'Ansagen', text: 'Startet gleich, Pause, BRB, Technik, Ende – Texte, Sounds, Videos.', wort: 'szenen brb pause countdown start ende' },
      { ziel: ['vorne', 'abspann'], ico: '🎬', name: 'Abspann', text: 'Namen aller Unterstützer am Ende des Streams.', an: 'abspannAn', wort: 'credits' },
      { ziel: ['film'], ico: '📽️', name: 'Werbefilm', text: 'Der 45-Sekunden-Film auf Knopfdruck im Stream, hochkant und quer.', wort: 'video werbung trailer werbevideo' },
      { ziel: ['vorne', 'knopf'], ico: '👆', name: 'Aktionsknöpfe', text: 'Airhorn, Torjubel, Konfetti … vom Tablet.', wort: 'sound buttons gimmick' },
    ]]] },
  spass: { titel: 'Mitmachen & Effekte', text: 'Was Zuschauer selbst auslösen können.', gruppen: [
    ['Mitmachen', [
      { ziel: ['mitmachen'], ico: '🎡', name: 'Glücksrad & Mitmachen', text: 'Felder im Rad und wer was auslöst: Geschenke, Bits, Kanalpunkte.', wort: 'auslöser' },
      { ziel: ['vorne', 'rad'], ico: '⏱️', name: 'Glücksrad: Ablauf', text: 'Drehdauer, Ton, Ansage, Chat-Befehl.', wort: '!rad' },
      { ziel: ['vorne', 'mitmachen'], ico: '💡', name: 'Licht per Chat', text: 'Lichtfarbe wünschen, wie lange sie bleibt.', an: 'mitAn', wort: 'hue !licht mitmachen' },
      { ziel: ['vorne', 'tafel'], ico: '📋', name: 'Infotafel', text: 'Zeigt Zuschauern, was sie auslösen können.', an: 'tafelAn', wort: 'hinweis' },
      { ziel: ['vorne', 'wunsch'], ico: '🎵', name: 'Musikwunsch', text: 'Zuschauer wählen per Chat die Musikrichtung.', an: 'wunschAn', wort: '!musik abstimmung' },
      { ziel: ['vorne', 'erster'], ico: '🥇', name: 'Erster im Chat', text: 'Erste Nachricht feiern, Neue begrüßen.', an: 'erstAn', wort: 'begrüßung' },
    ]],
    ['Effekte & Anlässe', [
      { ziel: ['anlaesse'], ico: '🗓️', name: 'Anlässe', text: 'Weihnachten, Silvester: von selbst, immer an oder ganz weg.', wort: 'saison feiertage weihnachten silvester ostern ausschalten verschwinden datum' },
      { ziel: ['vorne', 'effekt'], ico: '❄️', name: 'Geschenk-Effekte', text: 'Schnee, Konfetti, Herzen, Disco über dem ganzen Bild.', an: 'effAn', wort: 'sterne feuerwerk' },
      { ziel: ['vorne', 'silvester'], ico: '🎆', name: 'Silvester', text: 'Countdown, Raketen, Orakel.', wort: 'neujahr' },
    ]]] },
  bild: { titel: 'Kameras & Fenster', text: 'Die Fenster im Hintergrund, durch die man Spiel und Kameras sieht. Lage und Größe am einfachsten in der Bildschirm-Ansicht.', gruppen: [
    ['Fenster', [
      { ziel: ['hinten', 'f1', 'f1q'], ansicht: 'f1', ico: '🪟', name: 'Spielfenster', text: 'Lage, Größe, Rahmen und Schild direkt im Bild einstellen.', knopf: ['fenster', 1], wort: 'fenster 1 gameplay' },
      { ziel: ['hinten', 'f2', 'f2q'], ansicht: 'f2', ico: '🖨️', name: 'Drucker-Kamera', text: 'Erste Kamera: Name, Lage, Rahmen und Schild direkt im Bild.', knopf: ['fenster2', 2], wort: 'fenster 2' },
      { ziel: ['hinten', 'f3', 'f3q'], ansicht: 'f3', ico: '🖥️', name: 'Schreibtisch-Kamera', text: 'Zweite Kamera: Name, Lage, Rahmen und Schild direkt im Bild.', knopf: ['fenster3', 3], wort: 'fenster 3' },
      { ziel: ['hinten', 'mon'], ansicht: 'mon', ico: '📺', name: 'Wand-Monitor', text: 'Letzte Unterstützer im Bildschirm an der Wand.', knopf: ['monitor', 'monitor'], wort: 'unterstützermonitor' },
    ]],
    ['Hintergrund & Wechsel', [
      { ziel: ['hinten', 'bild'], ico: '🎵', name: 'Musik, Geräusche & Bild', text: 'Lautstärken, Abdunkeln, Standbild beim Zocken.', wort: 'musik atmo kaminfeuer hintergrund' },
      { ziel: ['stinger'], ico: '🎞️', name: 'Szenen-Übergänge', text: 'Fertige Übergänge für OBS zum Herunterladen.', wort: 'stinger transition' },
      { ziel: ['obs'], ico: '🎥', name: 'OBS-Szenen & Quellen', text: 'Welche Quelle zu welchem Fenster gehört, welches Fenster andere schließt.', wort: 'fensterregeln' },
    ]]] },
  verbindungen: { titel: 'Verbindungen & Geräte', text: 'Grün = verbunden, gelb = unvollständig, rot = Problem, grau = aus.', gruppen: [
    ['Zum Streamen', [
      { ziel: ['lumia'], ico: '🔔', name: 'Alarme & Chat (Quellen)', text: 'Lumia Stream, Streamer.bot oder TikFinity.', wort: 'lumia tikfinity streamerbot token' },
      { ziel: ['obs'], ico: '🎥', name: 'OBS & Fenster-Quellen', text: 'Kopplung mit OBS oder Streamlabs, Szenen, Quellen.', wort: 'websocket passwort streamlabs' },
      { ziel: ['quellen'], ico: '🔗', name: 'Browserquellen', text: 'Adressen für OBS und TikTok LIVE Studio.', wort: 'url link adresse' },
      { ziel: ['moderation'], ico: '🛡️', name: 'Moderation', text: 'Twitch und YouTube verbinden, PIN festlegen.', wort: 'google bann timeout anmelden' },
    ]],
    ['Geräte', [
      { ziel: ['ton'], ico: '🎚️', name: 'Ton & Mikrofon', text: 'Alle Lautstärken an einem Ort, Mikrofon wählen und stummschalten.', wort: 'laut leise lautstärke mikro mischpult obs' },
      { ziel: ['aktion'], ico: '📱', name: 'Tablet-Steuerung', text: 'Adresse und QR-Code, was zu sehen ist, Stream vom Tablet starten.', wort: 'ipad handy qr adresse zuschauerliste knöpfe stream starten beenden' },
      { ziel: ['deck'], ico: '🎛️', name: 'Stream Deck & Clips', text: 'Plugin laden, Clip-Knopf einrichten.', wort: 'elgato replay wiederholung' },
      { ziel: ['licht'], ico: '💡', name: 'Licht (Hue)', text: 'Lampen koppeln, Farben je Ereignis.', wort: 'philips lampen spots' },
      { ziel: ['sprache'], ico: '🗣️', name: 'Sprachausgabe: Stimme', text: 'ElevenLabs-Schlüssel und Stimme wählen.', wort: 'tts elevenlabs' },
    ]],
    ['Server', [
      { ziel: ['dienste'], ico: '🧠', name: 'Server-Dienste', text: 'Halten an, solange du streamst.', wort: 'docker ollama stream-pause' },
      { ziel: ['render'], ico: '🖥️', name: 'Render-Server', text: 'Der Server rechnet die Einblendungen.', wort: 'ndi srt unraid empfang' },
    ]]] },
  hilfe: { titel: 'Testen & Hilfe', text: 'Ausprobieren, nachsehen, sichern.', gruppen: [
    ['', [
      { ziel: ['test'], ico: '🧪', name: 'Testen', text: 'Alarme, Chat und Likes ausprobieren.', wort: 'probe' },
      { ziel: ['anleitung'], ico: '🧭', name: 'Geführte Einrichtung', text: 'Schritt für Schritt, auch zum Nachholen.', wort: 'namen profil plugins anfang' },
      { ziel: ['protokoll'], ico: '📋', name: 'Alarm-Protokoll', text: 'Was kam an und was wurde gezeigt?', wort: 'fehler log' },
      { ziel: ['galerie'], ico: '🎬', name: 'Animationen ansehen', text: 'Alle Animationen auf einen Blick.', wort: 'vorschau galerie' },
      { ziel: ['sicherung'], ico: '💾', name: 'Sicherung', text: 'Einstellungen herunterladen oder zurückholen.', wort: 'backup' },
      { ziel: ['neu'], ico: '🎁', name: 'Was ist neu?', text: 'Version und alle Änderungen.', wort: 'version changelog verlauf aenderungen update' },
      { ziel: ['programm'], ico: '⬆️', name: 'Programm & Updates', text: 'Version, Update, Lizenz.', wort: 'lizenz' },
    ]]] },
};
// Gruppen innerhalb einer Einstellungsseite: erste passende Zeile gewinnt, der Rest steht ganz oben. [Muster, Überschrift, gleich offen]
const HILFE_DISCORD = 'https://discord.gg/bWTCzz6VUr';   // Hilfe für Nutzer des Programms – hat nichts mit der Discord-Einblendung im Stream zu tun
const TECHNIK = 'Für Fortgeschrittene';
const GRUPPEN = [
  [/^(medienAdresse|alphaVideos|schwarzStaerke|maxWarteschlange|pauseMs|eigeneZuordnung|anzeigeSekunden|ttsDucking|ttsVerzoegerung|likeSoundAbstand|likeMax|likeMenge|spUrl|spWeiterleiten|spEventUrl|modus|modusSound|modusSoundLaut|tempo|uebergangMs|musikAusblendenMs|befehl|modus[12](Name|Ico)|nameFeld|testKnoepfe|monPauseStd|monTests)$/, TECHNIK],
  [/^zielQ?([2-5](Art|Wert)|Wechsel)$/, 'Weitere Ziele im Wechsel'],
  [/^logo/, 'Logo', true], [/^slogan/, 'Slogans', true],
  [/^f[123]Q?Schild/, 'Schild über dem Fenster', true], [/^f[123](Rund|Rahmen|Farbe\d)$/, 'Rahmen'], [/^(f[123]Q?|monQ?)(X|Y|Breite|Hoehe|Format|Frei)$/, 'Lage & Größe in Zahlen'],
  [/^musik/, 'Musik', true], [/^atmo/, 'Geräusche', true], [/^(video|zockVideo)/, 'Ersatz-Hintergründe'], [/^schild/, 'Schilder über den Fenstern'],
  [/Farben?\d?$/, 'Farben'],
  [/^tts(Geschenk|Folgen|Teilen|Superfan)$/, 'TikTok: was gesagt wird', true], [/^tts(Sub|Prime|Resub|Giftsub|Bits|Raid|Punkte|Serie)$/, 'Twitch: was gesagt wird'], [/^ttsYt/, 'YouTube: was gesagt wird'],
  [/^community/, 'Community-Alarm', true], [/^(likeTts|zuTts)/, 'Was die Stimme sagt'],
  [/^(sound_|szeneSoundLaut)/, 'Sounds'], [/^(brb|technik)Video/, 'Eigene Videos für BRB und Technik'], [/^(schatz|tuete|ttsSchatz|ttsTuete)/, 'Schatzkiste & Geschenketüte'], [/^szene(Start|Pause|Gleich|Weiter|Ende|Brb|Technik)(Spiel)?$/, 'Texte', true],
  [/^twText|^ytText/, 'Texte', true], [/^ytAnim/, 'Welche Animation?', true], [/^(twBits|ytSc)/, 'Ab wann welche Größe?'], [/^raid/, 'Raid', true],
  [/^topTitel_/, 'Überschriften'], [/^topQ?_mit_/, 'Im Wechsel mit anderen Einblendungen'],
  [/^tafel(Tiktok|Twitch|Youtube)$/, 'Eigene Zeilen'], [/^(rad|licht)(Chat|Befehl|Sperre)/, 'Per Chat auslösen'], [/^mit(Tiktok|Twitch|Youtube)$/, 'Auslöser als Text'], [/^silv(Rad|Orakel)/, 'Glücksrad & Orakel'],
  [/^discordQ/, 'Quer (Twitch)', true], [/^discord(An|Art|Qr)$/, 'Hochkant (TikTok)', true],
  [/^(werb|wq)Q/, 'Quer (Twitch, YouTube)', true], [/^(werb(Art|Qr)|wq(PxB|PxH|Breite))$/, 'Hochkant (TikTok)', true],
  [/^gaeste/, 'Zuschauerliste zum Grüßen'], [/^(effekte|youtube|mitmachen|spiele)An$/, 'Diese Bereiche zeigt das Tablet', true],
];
const gruppeVon = key => GRUPPEN.find(([re]) => re.test(key)) || null;

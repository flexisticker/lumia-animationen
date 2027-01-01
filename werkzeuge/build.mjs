// Baut aus animationen.json und den Quelldateien die fertigen Lumia-Overlays in lumia/
// Aufruf: node werkzeuge/build.mjs
import fs from 'node:fs';
const R = new URL('..', import.meta.url).pathname;
const read = p => fs.readFileSync(R + p, 'utf8');
const list = JSON.parse(read('animationen.json')).liste;
const GROUP = { twitch: 'Twitch', youtube: 'YouTube', geschenk: 'Geschenke', stufe: 'Stufen (alle anderen Geschenke)', ereignis: 'Ereignisse', knopf: 'Aktionsknöpfe', weihnachten: 'Weihnachts-Alarme', likestufen: 'Like-Stufen' };
const LABEL = {
  rose: 'Rose', gg: 'GG', tiktok: 'TikTok', fingerherz: 'Fingerherz', teamherz: 'Teamherz', donut: 'Donut', parfuem: 'Parfüm',
  handherzen: 'Hand-Herzen', sonnenbrille: 'Sonnenbrille', kanone: 'Konfetti-Kanone', corgi: 'Corgi', kueken: 'Küken',
  galaxie: 'Galaxie', loewe: 'Löwe', universum: 'Universum', 'stufe-klein': 'Stufe klein', 'stufe-mittel': 'Stufe mittel',
  'stufe-gross': 'Stufe groß', 'stufe-episch': 'Stufe episch', folgen: 'Neuer Follower', teilen: 'Live geteilt',
  superfan: 'Superfan', schatzkiste: 'Schatzkiste', likeziel: 'Like-Ziel', 'battle-sieg': 'Battle-Ende', airhorn: 'Airhorn',
  torjubel: 'Torjubel', trommelwirbel: 'Trommelwirbel', applaus: 'Applaus', konfetti: 'Konfetti', verlosung: 'Verlosung',
  fanfare: 'Fanfare', lacher: 'Lacher', wow: 'Wow', rimshot: 'Ba-dum-tss', herzregen: 'Herzregen', partyalarm: 'Party-Alarm',
  'silv-raketen': 'Raketensalve', 'silv-jahr': 'Goldene 2027', 'silv-korken': 'Sektkorken', 'silv-anstossen': 'Anstoßen', 'silv-wunderkerzen': 'Wunderkerzen', 'silv-schwein': 'Glücksschwein', 'silv-glocke': 'Mitternachts-Glocke', 'silv-herz': 'Feuerwerk-Herz', 'silv-kanone': 'Konfettikanonen', 'silv-kleeblatt': 'Kleeblatt-Regen',
  'xmas-schlitten': 'Schlitten', 'xmas-schnee': 'Schneegestöber', 'xmas-geschenke': 'Geschenkeregen', 'xmas-baum': 'Weihnachtsbaum', 'xmas-schneemann': 'Schneemann',
  'xmas-rentier': 'Rentier', 'xmas-lebkuchen': 'Lebkuchenmann', 'xmas-kugeln': 'Christbaumkugeln', 'xmas-sternschnuppe': 'Weihnachtsstern', 'xmas-elfen': 'Wichtel',
  'xa-folgen': 'Weihnachten: Neuer Follower', 'xa-teilen': 'Weihnachten: Live geteilt', 'xa-superfan': 'Weihnachten: Superfan', 'xa-likeziel': 'Weihnachten: Like-Ziel', 'xa-stufe-klein': 'Weihnachten: kleine Geschenke'
};
const ICON = { 'silv-raketen': '🚀', 'silv-jahr': '🥇', 'silv-korken': '🍾', 'silv-anstossen': '🥂', 'silv-wunderkerzen': '🎇', 'silv-schwein': '🐷', 'silv-glocke': '🔔', 'silv-herz': '💖', 'silv-kanone': '🎉', 'silv-kleeblatt': '🍀', airhorn: '📯', torjubel: '⚽', trommelwirbel: '🥁', applaus: '👏', konfetti: '🎉', verlosung: '🎡', fanfare: '🎺',
  lacher: '😂', wow: '🤩', rimshot: '🥁', herzregen: '💖', partyalarm: '🚨',
  'xmas-schlitten': '🛷', 'xmas-schnee': '❄️', 'xmas-geschenke': '🎁', 'xmas-baum': '🎄', 'xmas-schneemann': '⛄',
  'xmas-rentier': '🦌', 'xmas-lebkuchen': '🍪', 'xmas-kugeln': '🔴', 'xmas-sternschnuppe': '🌟', 'xmas-elfen': '🧝‍♂️' };
const available = new Set(fs.readdirSync(R + 'medien/animationen').map(f => f.replace(/\.mp4$/, '')));
const items = list.filter(a => available.has(a.id)).map(a => ({ ...a, label: LABEL[a.id] || a.label || a.id, datei: a.id + '.mp4', ...(available.has(a.id + '-quer') ? { quer: a.id + '-quer.mp4' } : {}) }));

const SLOGANS = [
  'Werde Teil von MichaModus!', 'Folgen & dabei sein 💜', 'Like-Herzen an – wir wollen das Ziel!',
  'Teilen = Liebe zeigen 🔁', 'Willkommen im MichaModus!', 'Hier wird gezockt, gelacht & gefeiert 🎮',
  'Neu hier? Sag Hallo im Chat 👋', 'Jede Rose zählt 🌹', 'MichaModus – einmal drin, nie mehr raus',
];

// ---------- Overlay 1: Animationen ----------
let order = 0;
const cfg = {};
const add = (key, f) => { cfg[key] = { order: ++order, ...f }; };
add('bereich', { type: 'dropdown', label: 'Einstellungen für', value: 'allgemein', options: {
  allgemein: 'Allgemein & Ton', banner: 'Banner & Slogans', name: 'Namens-Einblendung', likes: 'Like-Fontäne', likestufen: 'Like-Stufen & Community', zuschauer: 'Zuschauer-Marken (mehr als 10, 25, 50, 100)', varianten: 'Varianten (Abwechslung)', szenen: 'Ansagen (Pause, Weiter …)', geschenk: 'Geschenke',
  stufe: 'Stufen (alle anderen Geschenke)', ereignis: 'Ereignisse', weihnachten: 'Weihnachts-Alarme', twitch: 'Twitch', youtube: 'YouTube', streamprint: 'Bondrucker – hochkant (TikTok)', streamprintq: 'Bondrucker – quer (Twitch)', sprache: 'Sprachausgabe (Danke)', chat: 'Chat-Einblendung', ziel: 'Tagesziel – hochkant (TikTok)', zielq: 'Tagesziel – quer (Twitch)', erster: 'Erster im Chat & Begrüßung', wunsch: 'Musikwunsch per Chat', abspann: 'Abspann (Top-Unterstützer)', effekt: 'Geschenk-Effekte (Schnee, Konfetti …)', silvester: '🎆 Silvester (Countdown, Raketen, Orakel)', rad: 'Glücksrad', mitmachen: 'Mitmachen: Auslöser je Kanal & Licht', tafel: 'Infotafeln (Was passiert bei …)', glas: 'Danke-Glas (Geschenke sammeln)', top: 'Top 3 – hochkant (TikTok) & Ablauf', topq: 'Top 3 – quer (Twitch, YouTube)', discord: 'Discord', werbung: 'Werbekarte (Text, Code, Link)', werbequelle: 'Werbe-Fenster (Browserquelle)', knopf: 'Aktionsknöpfe' } });
const vis = b => ({ visibleIf: { key: 'bereich', equals: [b] } });
add('lautstaerke', { type: 'slider', label: 'Lautstärke gesamt', value: 80, options: { min: 0, max: 100, step: 5, suffix: '%' }, ...vis('allgemein') });
add('medienAdresse', { type: 'input', label: 'Adresse der Videos (Ordner, endet mit /)', value: '', placeholder: 'leer = nur hochgeladene Videos', ...vis('allgemein') });
add('leistungSparen', { type: 'checkbox', label: 'Leistungsmodus (keine dauernd bewegten Farbverläufe/Leuchtrahmen – flüssiger im Live)', value: true, ...vis('allgemein') });
add('zockRuhe', { type: 'checkbox', label: 'Beim Zocken ruhig: Logo/Banner bewegen sich nicht, solange kein Alarm läuft (entlastet OBS, wenn das Spiel die Grafikkarte auslastet)', value: true, ...vis('allgemein') });
add('alphaVideos', { type: 'checkbox', label: 'Fertig freigestellte Videos verwenden (flüssiger im Live; „Schwarz entfernen“ gilt dann nur für eigene Videos)', value: true, ...vis('allgemein') });
add('schwarzStaerke', { type: 'slider', label: 'Schwarz entfernen – Stärke', value: 12, options: { min: 0, max: 60, step: 1 }, ...vis('allgemein') });
add('minMuenzen', { type: 'number', label: 'Geschenke erst ab … Münzen zeigen', value: 1, ...vis('allgemein') });
add('comboZusammen', { type: 'checkbox', label: 'Gleiche Geschenke zusammenfassen (× Zähler)', value: true, ...vis('allgemein') });
add('maxWarteschlange', { type: 'number', label: 'Max. Animationen in der Warteschlange', value: 30, ...vis('allgemein') });
add('pauseMs', { type: 'number', label: 'Pause zwischen Animationen (ms)', value: 250, ...vis('allgemein') });
add('eigeneZuordnung', { type: 'textarea', label: 'Eigene Zuordnung (je Zeile: geschenkname = animation)', value: '', rows: 5,
  placeholder: 'lion = loewe\nmoney gun = kanone', ...vis('allgemein') });

add('bannerAn', { type: 'checkbox', label: 'Banner oben anzeigen', value: true, ...vis('banner') });
add('bannerText', { type: 'input', label: 'Banner-Text', value: 'MichaModus', ...vis('banner') });
add('logoBild', { type: 'imageupload', label: 'Logo statt Banner-Text (PNG mit durchsichtigem Rand)', value: '', accept: 'image/png,image/webp,image/jpeg', ...vis('banner') });
add('logoAnimation', { type: 'dropdown', label: 'Logo-Animation', value: 'alles', options: { alles: 'Schweben + Glanz + leichtes Wackeln', schweben: 'Schweben', wackeln: 'Wackeln', pulsieren: 'Pulsieren', drehen: '3D-Drehen', glanz: 'Nur Glanz', aus: 'Keine' }, ...vis('banner') });
add('logoGroesse', { type: 'slider', label: 'Logo-Größe (Höhe)', value: 18, options: { min: 6, max: 45, step: 0.5, suffix: ' vh' }, ...vis('banner') });
add('logoX', { type: 'slider', label: 'Logo waagrecht', value: 50, options: { min: 5, max: 95, step: 0.5, suffix: ' %' }, ...vis('banner') });
add('logoY', { type: 'slider', label: 'Logo Abstand von oben', value: 2, options: { min: 0, max: 70, step: 0.5, suffix: ' vh' }, ...vis('banner') });
add('logoSlogans', { type: 'checkbox', label: 'Slogans unter dem Logo zeigen', value: true, ...vis('banner') });
add('logoHype', { type: 'checkbox', label: 'Logo hüpft bei Alarmen', value: true, ...vis('banner') });
add('bannerGroesse', { type: 'slider', label: 'Banner-Größe', value: 7, options: { min: 3, max: 14, step: 0.5, suffix: ' vh' }, ...vis('banner') });
add('bannerAbstand', { type: 'slider', label: 'Abstand von oben', value: 3, options: { min: 0, max: 30, step: 0.5, suffix: ' vh' }, ...vis('banner') });
add('bannerFarbe1', { type: 'colorpicker', label: 'Farbe 1', value: '#ff3d7f', ...vis('banner') });
add('bannerFarbe2', { type: 'colorpicker', label: 'Farbe 2', value: '#7c4dff', ...vis('banner') });
add('bannerFarbe3', { type: 'colorpicker', label: 'Farbe 3', value: '#ffd54f', ...vis('banner') });
add('slogansAn', { type: 'checkbox', label: 'Slogans im Wechsel zeigen', value: true, ...vis('banner') });
add('slogans', { type: 'textarea', label: 'Slogans (je Zeile einer)', value: SLOGANS.join('\n'), rows: 8, ...vis('banner') });
add('sloganSekunden', { type: 'number', label: 'Wechsel alle … Sekunden', value: 8, ...vis('banner') });

add('nameAn', { type: 'checkbox', label: 'Namen animiert einblenden', value: true, ...vis('name') });
add('geschenkBildAn', { type: 'checkbox', label: 'Bild des Geschenks beim Namen zeigen (Originalbild, sonst Symbol)', value: true, ...vis('name') });
add('profilbildAn', { type: 'checkbox', label: 'Profilbild zeigen', value: true, ...vis('name') });
add('plattformAn', { type: 'checkbox', label: 'Plattform anzeigen (TikTok / Twitch)', value: true, ...vis('name') });
// Sprachausgabe: Stimme und Schlüssel stehen im Studio unter „Sprachausgabe“, hier die Texte. Platzhalter {NAME} {ANZAHL} {GESCHENK} {MONATE} {ZUSCHAUER} {PLATTFORM}
add('ttsAn', { type: 'checkbox', label: 'Danke per Sprachausgabe', value: false, ...vis('sprache') });
add('ttsLautstaerke', { type: 'slider', label: 'Lautstärke Sprache', value: 100, options: { min: 0, max: 150, step: 5, suffix: '%' }, ...vis('sprache') });
add('ttsDucking', { type: 'slider', label: 'Animation leiser, während gesprochen wird', value: 40, options: { min: 0, max: 100, step: 5, suffix: '%' }, ...vis('sprache') });
add('ttsVerzoegerung', { type: 'number', label: 'Sprechen nach … ms (Combo abwarten)', value: 1500, ...vis('sprache') });
add('ttsMinMuenzen', { type: 'number', label: 'Geschenke erst ab … Münzen ansagen', value: 1, ...vis('sprache') });
add('ttsGeschenk', { type: 'textarea', rows: 4, label: 'Geschenk (TikTok) – je Zeile eine Variante', value: ["Danke {NAME} für {ANZAHL} {GESCHENK}!", "{NAME} schickt {ANZAHL} {GESCHENK} – du bist spitze!", "Wow, {ANZAHL} {GESCHENK} von {NAME}, vielen lieben Dank!", "{GESCHENK} von {NAME} – das feiern wir!"].join('\n'), ...vis('sprache') });
add('ttsFolgen', { type: 'textarea', rows: 4, label: 'Folgen (TikTok + Twitch) – je Zeile eine Variante', value: ["Danke fürs Folgen, {NAME}!", "Willkommen an Bord, {NAME}!", "{NAME} ist jetzt dabei – schön, dass du da bist!", "Hey {NAME}, danke für den Follow!"].join('\n'), ...vis('sprache') });
add('ttsTeilen', { type: 'textarea', rows: 3, label: 'Teilen – je Zeile eine Variante', value: ["Danke fürs Teilen, {NAME}!", "{NAME} holt Verstärkung – danke fürs Teilen!", "Stark, {NAME}, danke dass du das Live teilst!"].join('\n'), ...vis('sprache') });
add('ttsSuperfan', { type: 'textarea', rows: 3, label: 'Superfan – je Zeile eine Variante', value: ["{NAME} ist jetzt Superfan – vielen Dank!", "Applaus für {NAME}, unseren neuen Superfan!", "Superfan-Alarm! Danke, {NAME}!"].join('\n'), ...vis('sprache') });
add('ttsSub', { type: 'textarea', rows: 3, label: 'Twitch-Abo – je Zeile eine Variante', value: ["Danke für dein Abo, {NAME}!", "{NAME} hat abonniert – willkommen in der Familie!", "Abo-Alarm! Danke dir, {NAME}!"].join('\n'), ...vis('sprache') });
add('ttsPrime', { type: 'textarea', rows: 3, label: 'Twitch Prime – je Zeile eine Variante', value: ["Danke für dein Prime-Abo, {NAME}!", "{NAME} lässt Prime sprechen – vielen Dank!", "Prime-Abo von {NAME} – richtig stark!"].join('\n'), ...vis('sprache') });
add('ttsResub', { type: 'textarea', rows: 3, label: 'Twitch Resub – je Zeile eine Variante', value: ["Danke {NAME}, schon {MONATE} Monate dabei!", "{MONATE} Monate Treue – {NAME}, du bist eine Legende!", "{NAME} bleibt dabei, {MONATE} Monate – vielen Dank!"].join('\n'), ...vis('sprache') });
add('ttsGiftsub', { type: 'textarea', rows: 3, label: 'Twitch Gift-Subs – je Zeile eine Variante', value: ["Wahnsinn, {NAME} verschenkt {ANZAHL} Subs – danke!", "{NAME} macht Geschenke! {ANZAHL} Subs für die Community!", "Großzügig, großzügig! {ANZAHL} Subs von {NAME}!"].join('\n'), ...vis('sprache') });
add('ttsBits', { type: 'textarea', rows: 3, label: 'Twitch Bits – je Zeile eine Variante', value: ["Danke {NAME} für {ANZAHL} Bits!", "{ANZAHL} Bits von {NAME} – vielen Dank!", "{NAME} lässt es glitzern: {ANZAHL} Bits!"].join('\n'), ...vis('sprache') });
add('ttsRaid', { type: 'textarea', rows: 4, label: 'Twitch Raid – je Zeile eine Variante', value: ["Danke für den Raid, {NAME}! Willkommen an alle {ZUSCHAUER} Raider!", "Raid-Alarm! {NAME} stürmt mit {ZUSCHAUER} Leuten rein – herzlich willkommen!", "Achtung, wir werden überrannt! {NAME} bringt {ZUSCHAUER} Leute mit. Schön, dass ihr da seid!", "Macht Platz auf dem Sofa! {NAME} kommt mit {ZUSCHAUER} Leuten zu Besuch!"].join('\n'), ...vis('sprache') });
add('ttsYtAbo', { type: 'textarea', rows: 3, label: 'YouTube Abo – je Zeile eine Variante', value: ["Danke fürs Abonnieren, {NAME}!", "{NAME} hat die Glocke geläutet – willkommen!", "Neues Abo von {NAME} – schön, dass du da bist!"].join('\n'), ...vis('sprache') });
add('ttsYtMitglied', { type: 'textarea', rows: 3, label: 'YouTube Mitglied – je Zeile eine Variante', value: ["Willkommen als Mitglied, {NAME} – danke!", "{NAME} ist jetzt Kanalmitglied – Applaus!", "Mitglieder-Alarm! Danke dir, {NAME}!"].join('\n'), ...vis('sprache') });
add('ttsYtGeschenk', { type: 'textarea', rows: 3, label: 'YouTube verschenkte Mitgliedschaften – je Zeile eine Variante', value: ["Wahnsinn, {NAME} verschenkt {ANZAHL} Mitgliedschaften – danke!", "{NAME} beschenkt die Community mit {ANZAHL} Mitgliedschaften!", "{ANZAHL} Mitgliedschaften von {NAME} – wie großzügig ist das denn!"].join('\n'), ...vis('sprache') });
add('ttsYtSuperchat', { type: 'textarea', rows: 3, label: 'YouTube Super Chat ({BETRAG}) – je Zeile eine Variante', value: ["Danke {NAME} für den Super Chat!", "Super Chat von {NAME} – vielen lieben Dank!", "{NAME} haut einen Super Chat raus – danke dir!"].join('\n'), ...vis('sprache') });
add('ttsSonst', { type: 'input', label: 'Andere Ereignisse (leer = nichts sagen)', value: '', ...vis('sprache') });
add('geschenkText', { type: 'input', label: 'Text unter dem Namen', value: 'schickt {GESCHENK}', ...vis('name') });
add('nameFarbe1', { type: 'colorpicker', label: 'Farbe 1', value: '#ff3d7f', ...vis('name') });
add('nameFarbe2', { type: 'colorpicker', label: 'Farbe 2', value: '#ffb347', ...vis('name') });
add('anzeigeSekunden', { type: 'number', label: 'Dauer ohne Video (Sekunden)', value: 5, ...vis('name') });

// Lage & Größe der Text-Einblendungen, getrennt für hochkant (TikTok) und quer (Twitch). X/Y = Mitte der Einblendung in % des Bildes
{
  const P = (min, max) => ({ type: 'slider', options: { min, max, step: 0.5, suffix: ' %' }, ...vis('lage') });
  const G = { type: 'slider', options: { min: 40, max: 200, step: 5, suffix: ' %' }, ...vis('lage') };
  for (const [fmt, q, tx] of [['hoch', '', 'Hochkant'], ['quer', 'Q', 'Quer']]) {
    add('name' + q + 'X', { ...P(5, 95), label: `${tx} · Namenskarte (Alarme): von links`, value: 50 });
    add(q ? 'nameQY' : 'namePosition', { ...P(5, 95), label: `${tx} · Namenskarte: von oben`, value: 62 });
    add('name' + q + 'Groesse', { ...G, label: `${tx} · Namenskarte: Größe`, value: 100 });
    add('likeTag' + q + 'X', { ...P(5, 95), label: `${tx} · Like-Schild („Name +5 ❤“): von links`, value: q ? 88 : 82 });
    add('likeTag' + q + 'Y', { ...P(5, 95), label: `${tx} · Like-Schild: von oben`, value: q ? 75 : 73 });
    add('likeTag' + q + 'Groesse', { ...G, label: `${tx} · Like-Schild: Größe`, value: 100 });
    add('szene' + q + 'X', { ...P(5, 95), label: `${tx} · Ansagen-Text (Pause, BRB, Start …): von links`, value: 50 });
    add('szene' + q + 'Y', { ...P(5, 95), label: `${tx} · Ansagen-Text: von oben`, value: 50 });
    add('szene' + q + 'Groesse', { ...G, label: `${tx} · Ansagen-Text: Größe`, value: 100 });
  }
}
add('likeAn', { type: 'checkbox', label: 'Like-Fontäne an', value: true, ...vis('likes') });
add('likePosition', { type: 'dropdown', label: 'Fontäne kommt von', value: 'rechts', options: { links: 'links', mitte: 'Mitte', rechts: 'rechts' }, ...vis('likes') });
add('likeEinsZuEins', { type: 'checkbox', label: 'Genau 1 Herz je Like (TikTok-Likes)', value: true, ...vis('likes') });
add('likeMenge', { type: 'slider', label: 'Herzen je Schwall (Knopf „Like-Fontäne“, Ansagen)', value: 1.5, options: { min: 0.2, max: 5, step: 0.1 }, ...vis('likes') });
add('likeMax', { type: 'number', label: 'Max. Herzen je Schwall', value: 60, ...vis('likes') });
add('likeSound', { type: 'soundupload', label: 'Sound der Like-Fontäne', value: '', accept: 'audio/mpeg,audio/ogg,audio/wav', ...vis('likes') });
add('likeSoundLaut', { type: 'slider', label: 'Lautstärke Like-Sound', value: 60, options: { min: 0, max: 150, step: 5, suffix: '%' }, ...vis('likes') });
add('likeSoundAbstand', { type: 'number', label: 'Like-Sound höchstens alle … ms', value: 1500, ...vis('likes') });
add('likeFarben', { type: 'input', label: 'Farben (Komma-getrennt)', value: '#ff2e63,#ff6fa5,#ff9ec7,#ffd54f,#b388ff', ...vis('likes') });
// ---------- Like-Stufen je Zuschauer, Community-Meilenstein, wechselnde Animationen ----------
add('likeStufenAn', { type: 'checkbox', label: 'Like-Stufen: jede:r Zuschauer:in wird bei diesen Like-Zahlen gefeiert', value: true, ...vis('likestufen') });
add('likeStufen', { type: 'textarea', rows: 12, label: 'Stufen (je Zeile: Anzahl = Animationen, wechseln sich ab)', value: [
  '100 = seifenherzen, gluehherz', '250 = herzballons, rosenherz', '500 = neonherz, herzkanone', '1000 = herzpokal, herzfeuerwerk', '2000 = phoenixkueken, kristallherz', '5000 = roboterherz, drachenbaby', '7500 = goldregen, blitzherz', '10000 = phoenix, golddrache', '12500 = meteore, eisdrache', '15000 = lavatitan, kristallpalast', '17500 = sternenwal, supernova', '20000 = kroenung, drachephoenix'].join('\n'), ...vis('likestufen') });
add('likeStimmeAb', { type: 'number', label: 'Ab dieser Like-Zahl spricht ElevenLabs (darunter die kostenlose Stimme)', value: 1000, ...vis('likestufen') });
add('likeTextName', { type: 'input', label: 'Text unter dem Namen ({LIKES})', value: 'hat {LIKES} Likes geschafft! ❤️', ...vis('likestufen') });
add('likeTtsKlein', { type: 'textarea', rows: 4, label: 'Ansage unter 1.000 Likes – je Zeile eine Variante', value: ['Danke {NAME}, {LIKES} Likes!', '{LIKES} Likes von {NAME} – stark!', '{NAME} drückt fleißig: {LIKES} Likes!', 'Weiter so, {NAME}! {LIKES} Likes!'].join('\n'), ...vis('likestufen') });
add('likeTtsMittel', { type: 'textarea', rows: 4, label: 'Ansage 1.000 bis 4.999', value: ['Wow! {NAME} knackt {LIKES} Likes!', '{LIKES} Likes! {NAME}, dein Finger glüht ja schon!', 'Bitte einmal Applaus für {NAME}: {LIKES} Likes!', '{NAME} ist nicht zu stoppen – {LIKES} Likes!'].join('\n'), ...vis('likestufen') });
add('likeTtsGross', { type: 'textarea', rows: 4, label: 'Ansage 5.000 bis 9.999', value: ['Wahnsinn! {LIKES} Likes von {NAME}! Das ist unglaublich!', 'Leute, schaut euch das an! {NAME} hat {LIKES} Likes gedrückt!', 'Der Bildschirm brennt! {NAME} mit {LIKES} Likes – danke dir!', '{LIKES} Likes! {NAME}, du bist eine echte Maschine!'].join('\n'), ...vis('likestufen') });
add('likeTtsEpisch', { type: 'textarea', rows: 4, label: 'Ansage ab 10.000', value: ['Alle aufstehen! {NAME} hat {LIKES} Likes erreicht! Das ist legendär!', 'Das gibt es doch nicht! {LIKES} Likes von einer einzigen Person! {NAME}, du bist eine Legende!', 'Eilmeldung! {NAME} schreibt Geschichte mit {LIKES} Likes! Tausend Dank!', 'Verneigt euch vor {NAME}! {LIKES} Likes! Einfach unfassbar!'].join('\n'), ...vis('likestufen') });
add('communityAn', { type: 'checkbox', label: 'Community-Alarm: alle zusammen haben eine runde Like-Zahl geschafft', value: true, ...vis('likestufen') });
add('communitySchritt', { type: 'number', label: 'Community-Alarm alle … Likes', value: 10000, ...vis('likestufen') });
add('communityAnims', { type: 'input', label: 'Community: Animationen (Komma, wechseln sich ab)', value: 'feuerwerk, likeziel, partyalarm, universum', ...vis('likestufen') });
add('communityText', { type: 'input', label: 'Community: Text ({LIKES})', value: '{LIKES} Likes – das habt ihr zusammen geschafft! 🏆', ...vis('likestufen') });
add('communityTts', { type: 'textarea', rows: 4, label: 'Community: Ansage – je Zeile eine Variante', value: ['{LIKES} Likes! Das habt ihr alle zusammen geschafft! Ihr seid die beste Community der Welt!', 'Gemeinsam geknackt! {LIKES} Likes! Ich bin sprachlos, danke an jeden Einzelnen von euch!', 'Wahnsinn, Leute! {LIKES} Likes! Diese Community ist einfach unschlagbar!', 'Konfetti für alle! {LIKES} Likes stehen auf der Uhr – und das wart ihr!'].join('\n'), ...vis('likestufen') });
// ---------- Zuschauer-Marken ----------
add('zuMarkenAn', { type: 'checkbox', label: 'Alarm + Danke, wenn mehr als … zuschauen (je Kanal und alle zusammen, jede Marke einmal je Stream) – braucht den Schalter „Aktuelle Zuschauer“ unter Tablet-Steuerung', value: true, ...vis('zuschauer') });
add('zuMarken', { type: 'textarea', rows: 5, label: 'Marken (je Zeile: mehr als … Zuschauer = Animationen, wechseln sich ab)', value: ['10 = konfetti, applaus', '25 = fanfare, torjubel', '50 = partyalarm, herzfeuerwerk', '100 = goldregen, feuerwerk'].join('\n'), ...vis('zuschauer') });
add('zuText', { type: 'input', label: 'Text je Kanal ({ZAHL}, {KANAL})', value: 'Über {ZAHL} Zuschauer auf {KANAL} – danke!', ...vis('zuschauer') });
add('zuTextGesamt', { type: 'input', label: 'Text für alle Kanäle zusammen ({ZAHL})', value: 'Über {ZAHL} Zuschauer auf allen Kanälen – danke!', ...vis('zuschauer') });
for (const [i, ab, kanal, gesamt] of [
  [1, 'mehr als 10', ['Über {ZAHL} Leute auf {KANAL}! Schön, dass ihr alle da seid, danke!', 'Wir sind mehr als {ZAHL} auf {KANAL}! Danke, dass ihr reinschaut!', 'Die Runde auf {KANAL} wird größer, über {ZAHL} Zuschauer! Danke euch!'], ['Über {ZAHL} Leute auf allen Kanälen zusammen! Danke, dass ihr da seid!', 'Alle Kanäle zusammen: mehr als {ZAHL} Zuschauer! Danke an jeden von euch!', 'Zusammen sind wir schon über {ZAHL}! Schön, dass ihr dabei seid!']],
  [2, 'mehr als 25', ['Über {ZAHL} Zuschauer auf {KANAL}! Ihr seid spitze, vielen Dank!', 'Es wird voll auf {KANAL}! Mehr als {ZAHL} Leute, danke an euch alle!', 'Mehr als {ZAHL} auf {KANAL}! Was für eine tolle Community, danke!'], ['Über {ZAHL} Zuschauer auf allen Kanälen! Ihr seid eine tolle Truppe, danke!', 'Alle zusammen sind wir mehr als {ZAHL}! Vielen Dank, Leute!', 'Mehr als {ZAHL} Leute schauen gerade zu! Danke an alle Kanäle!']],
  [3, 'mehr als 50', ['Wahnsinn! Über {ZAHL} Leute auf {KANAL}! Danke an euch alle!', 'Leute, was ist hier los? Mehr als {ZAHL} Zuschauer auf {KANAL}! Tausend Dank!', 'Über {ZAHL} auf {KANAL}! Ihr macht diesen Stream besonders, danke!'], ['Wahnsinn! Über {ZAHL} Zuschauer auf allen Kanälen zusammen! Danke an euch alle!', 'Die ganze Community ist da! Mehr als {ZAHL} Leute, tausend Dank!', 'Über {ZAHL} Zuschauer, egal auf welchem Kanal: Ihr seid großartig, danke!']],
  [4, 'mehr als 100', ['Das gibt es doch nicht! Über {ZAHL} Leute auf {KANAL}! Ihr seid die beste Community der Welt, danke!', 'Eilmeldung! Mehr als {ZAHL} Zuschauer auf {KANAL}! Ich bin sprachlos, danke an jeden Einzelnen!', 'Über {ZAHL} auf {KANAL}! Das ist euer Verdienst! Danke, danke, danke!'], ['Unfassbar! Über {ZAHL} Leute auf allen Kanälen zusammen! Ihr seid die beste Community der Welt, danke!', 'Alle Kanäle, eine Community! Mehr als {ZAHL} Zuschauer! Ich bin sprachlos, danke!', 'Über {ZAHL} Menschen schauen gerade zu! Danke an jeden Einzelnen von euch!']]]) {
  add('zuTts' + i, { type: 'textarea', rows: 3, label: 'Ansage ' + ab + ' auf einem Kanal – je Zeile eine Variante', value: kanal.join('\n'), ...vis('zuschauer') });
  add('zuTtsGesamt' + i, { type: 'textarea', rows: 3, label: 'Ansage ' + ab + ', alle Kanäle zusammen – je Zeile eine Variante', value: gesamt.join('\n'), ...vis('zuschauer') });
}
add('variantenAn', { type: 'checkbox', label: 'Animationen wechseln sich ab (nie zweimal dieselbe hintereinander)', value: true, ...vis('varianten') });
add('varianten', { type: 'textarea', rows: 18, label: 'Je Zeile: Ereignis = Animationen, die sich abwechseln', value: [
  'folgen = folgen, applaus, konfetti', 'teilen = teilen, wow, konfetti', 'superfan = superfan, fanfare, partyalarm', 'schatzkiste = schatzkiste, kanone, konfetti', 'battle-sieg = battle-sieg, torjubel, fanfare',
  'stufe-klein = stufe-klein, konfetti, applaus', 'stufe-mittel = stufe-mittel, kanone, wow', 'stufe-gross = stufe-gross, feuerwerk, partyalarm', 'stufe-episch = stufe-episch, universum, interstellar',
  'tw-follow = tw-follow, applaus, konfetti', 'tw-sub = tw-sub, fanfare, partyalarm', 'tw-primesub = tw-primesub, fanfare, feuerwerk', 'tw-resub = tw-resub, applaus, feuerwerk', 'tw-giftsub = tw-giftsub, kanone, partyalarm',
  'tw-bits-klein = tw-bits-klein, applaus, konfetti', 'tw-bits-mittel = tw-bits-mittel, kanone, wow', 'tw-bits-gross = tw-bits-gross, feuerwerk, partyalarm', 'tw-bits-episch = tw-bits-episch, galaxie, interstellar',
  'yt-abo = yt-abo, applaus, konfetti', 'yt-mitglied = yt-mitglied, fanfare, partyalarm', 'yt-treue = yt-treue, fanfare, feuerwerk', 'yt-geschenk = yt-geschenk, kanone, partyalarm', 'yt-sticker = yt-sticker, wow, konfetti',
  'yt-sc-klein = yt-sc-klein, applaus, konfetti', 'yt-sc-mittel = yt-sc-mittel, kanone, wow', 'yt-sc-gross = yt-sc-gross, feuerwerk, partyalarm', 'yt-sc-episch = yt-sc-episch, galaxie, interstellar'].join('\n'), ...vis('varianten') });
add('raidFolge', { type: 'input', label: 'Twitch-Raid: nach der Raid-Animation folgt noch eine davon (Komma, leer = keine)', value: 'partyalarm, torjubel, feuerwerk', ...vis('twitch') });
add('raidEffekt', { type: 'checkbox', label: 'Twitch-Raid: Disco-Lichter bzw. Konfetti über den ganzen Bildschirm', value: true, ...vis('twitch') });
add('ttsPunkte', { type: 'textarea', rows: 3, label: 'Twitch Kanalpunkte ({TITEL}; leer = nichts sagen)', value: '', ...vis('sprache') });
add('ttsSerie', { type: 'textarea', rows: 3, label: 'Twitch Zuschau-Serie ({ANZAHL} Streams)', value: ['{NAME} ist zum {ANZAHL}. Mal in Folge dabei – danke!', 'Treue Seele! {NAME} hat {ANZAHL} Streams in Folge geschaut!'].join('\n'), ...vis('sprache') });
add('ttsYtJewels', { type: 'textarea', rows: 3, label: 'YouTube Geschenke (Jewels) ({GESCHENK})', value: ['Danke {NAME} für {GESCHENK}!', '{GESCHENK} von {NAME} – vielen Dank!', 'Wow, {NAME} schickt {GESCHENK}!'].join('\n'), ...vis('sprache') });
add('szeneSoundLaut', { type: 'slider', label: 'Lautstärke Ansage-Sounds', value: 90, options: { min: 0, max: 150, step: 5, suffix: '%' }, ...vis('szenen') });
for (const [k, l] of [['start', 'Startet gleich'], ['pause', 'Pause'], ['gleich', "Gleich geht's weiter"], ['weiter', "Weiter geht's"], ['ende', 'Ende'], ['brb', 'BRB'], ['technik', 'Technische Störung']])
  add('sound_' + k, { type: 'soundupload', label: 'Sound: ' + l, value: '', accept: 'audio/mpeg,audio/ogg,audio/wav', ...vis('szenen') });
add('szeneAbdunkeln', { type: 'checkbox', label: 'Bei Pause/Startet gleich/Ende abdunkeln', value: true, ...vis('szenen') });
for (const [k, tk, l, tts] of [['schatzText', 'ttsSchatz', 'Schatzkiste', 'Achtung, die Schatzkiste ist da! Teilt den Stream und macht mit!'], ['tueteText', 'ttsTuete', 'Geschenketüte', 'Achtung, die Geschenketüte ist da! Teilt den Stream und macht mit!']]) {
  add(k, { type: 'input', label: `Knopf „${l}: jetzt teilen“ (Titel | Unterzeile)`, value: l + '! | Jetzt Stream teilen & mitmachen', ...vis('szenen') });
  add(tk, { type: 'input', label: `Knopf „${l}“: Sprachausgabe (leer = nichts sagen; braucht „Danke per Sprachausgabe“)`, value: tts, ...vis('szenen') });
}
add('szeneBrbMinuten', { type: 'number', label: 'BRB: Countdown in Minuten (0 = ohne)', value: 5, ...vis('szenen') });
add('brbVideo', { type: 'videoupload', label: 'BRB: eigenes Video hochkant (leer = Spiel-Hintergrund)', value: '', accept: 'video/mp4,video/webm', ...vis('szenen') });
add('brbVideoQuer', { type: 'videoupload', label: 'BRB: eigenes Video quer', value: '', accept: 'video/mp4,video/webm', ...vis('szenen') });
add('technikVideo', { type: 'videoupload', label: 'Technik-Störung: eigenes Video hochkant', value: '', accept: 'video/mp4,video/webm', ...vis('szenen') });
add('technikVideoQuer', { type: 'videoupload', label: 'Technik-Störung: eigenes Video quer', value: '', accept: 'video/mp4,video/webm', ...vis('szenen') });
add('szeneSpielVollbild', { type: 'checkbox', label: 'Start & Ende: Hintergrund des eingestellten Spiels im Vollbild zeigen', value: true, ...vis('szenen') });
add('szeneStartSpiel', { type: 'input', label: 'Start: Zeile zum Spiel ({SPIEL} = Name)', value: 'Heute: {SPIEL}', ...vis('szenen') });
add('szeneEndeSpiel', { type: 'input', label: 'Ende: Zeile zum Spiel ({SPIEL} = Name)', value: 'Danke fürs Zuschauen bei {SPIEL}!', ...vis('szenen') });
for (const [k, l, v] of [['szeneStart', 'Live startet gleich', "Live startet gleich! | Schnapp dir was zu trinken"],
  ['szenePause', 'Kurze Pause', "Kurze Pause | Bleib dran – gleich geht's weiter"], ['szeneGleich', "Gleich geht's weiter", "Gleich geht's weiter | Nicht weggehen"],
  ['szeneWeiter', "Weiter geht's", "Weiter geht's! | Schön, dass du noch da bist"], ['szeneEnde', 'Ende ({KANAL} = Name des Profils)', 'Danke & bis bald! | Folg {KANAL}, dann verpasst du nichts'],
  ['szeneBrb', 'BRB – bin gleich zurück', 'Bin gleich zurück! | Nicht weggehen – es geht gleich weiter'], ['szeneTechnik', 'Technische Störung', 'Technische Störung | Wir sind gleich wieder da']])
  add(k, { type: 'input', label: `${l} (Titel | Unterzeile)`, value: v, ...vis('szenen') });
add('glasTitel', { type: 'input', label: 'Schrift unter dem Glas ({ANZAHL} = alle Stücke in diesem Stream, {GLAS} = wievieltes Glas)', value: 'Danke! {ANZAHL} drin', ...vis('glas') });
add('glasStuecke', { type: 'slider', label: 'Größe der Stücke (kleiner = es passt mehr hinein)', value: 100, options: { min: 60, max: 180, step: 5, suffix: ' %' }, ...vis('glas') });
add('glasFollower', { type: 'checkbox', label: 'Auch für neue Follower fällt ein kleines Herz hinein', value: false, ...vis('glas') });
add('glasFeier', { type: 'checkbox', label: 'Glas voll: Konfetti, dann beginnt das nächste Glas', value: true, ...vis('glas') });
// Chat-Einblendung (gemischt TikTok/Twitch/…, mit Plattform-Schild vorne)
add('chatWann', { type: 'dropdown', label: 'Chat zeigen', value: 'party', options: { aus: 'aus', immer: 'immer', party: 'nur ohne Spielfenster (Talk, Party, Specials)', zocken: 'nur mit Spielfenster (Spiele, Werkstatt)', knopf: 'per Knopf (Steuerung)' }, ...vis('chat') });
add('chatAusrichtung', { type: 'dropdown', label: 'Chat ausrichten', value: 'links', options: { links: 'linksbündig (am linken Rand)', rechts: 'rechtsbündig (am rechten Rand)', mitte: 'mittig' }, ...vis('chat') });
add('chatX', { type: 'slider', label: 'Abstand zum Rand (links bzw. rechts, bei mittig ohne Wirkung)', value: 4, options: { min: 0, max: 95, step: 0.5, suffix: ' %' }, ...vis('chat') });
add('chatY', { type: 'slider', label: 'Abstand oben', value: 52, options: { min: 0, max: 95, step: 0.5, suffix: ' %' }, ...vis('chat') });
add('chatBreite', { type: 'slider', label: 'Breite', value: 60, options: { min: 10, max: 100, step: 0.5, suffix: ' %' }, ...vis('chat') });
add('chatHoehe', { type: 'slider', label: 'Höhe', value: 30, options: { min: 5, max: 90, step: 0.5, suffix: ' %' }, ...vis('chat') });
add('chatGroesse', { type: 'slider', label: 'Textgröße', value: 2.2, options: { min: 1, max: 8, step: 0.1, suffix: ' vh' }, ...vis('chat') });
add('chatMax', { type: 'number', label: 'Höchstens … Nachrichten', value: 8, ...vis('chat') });
add('chatAusblenden', { type: 'number', label: 'Nachricht ausblenden nach … s (0 = nie)', value: 45, ...vis('chat') });
add('chatBefehleWeg', { type: 'checkbox', label: 'Befehle mit ! nicht zeigen', value: true, ...vis('chat') });
add('chatHintergrund', { type: 'checkbox', label: 'Dunkle Blasen hinter den Nachrichten', value: true, ...vis('chat') });
add('spWann', { type: 'dropdown', label: 'Bondrucker zeigen', value: 'aus', options: { aus: 'aus', immer: 'immer', knopf: 'per Knopf (Steuerung)', party: 'nur ohne Spielfenster (Talk, Party, Specials)', zocken: 'nur mit Spielfenster (Spiele, Werkstatt)' }, ...vis('streamprint') });
add('spArt', { type: 'dropdown', label: 'Welcher Drucker', value: 'eingebaut', options: { eingebaut: 'eingebaut (läuft von selbst, nichts zu starten)', extern: 'StreamPrint-Programm auf dem PC (Adresse unten)' }, ...vis('streamprint') });
add('spLaut', { type: 'slider', label: 'Druckgeräusch (eingebauter Drucker)', value: 25, options: { min: 0, max: 100, step: 5, suffix: ' %' }, ...vis('streamprint') });
add('spUrl', { type: 'input', label: 'Nur StreamPrint-Programm: Adresse des Overlays', value: '', placeholder: 'http://192.168.175.20:8000/overlay?seite=mitte', ...vis('streamprint') });
add('spWeiterleiten', { type: 'checkbox', label: 'Ereignisse zusätzlich an das StreamPrint-Programm schicken (nur für den echten Papierdrucker)', value: false, ...vis('streamprint') });
add('spEventUrl', { type: 'input', label: 'StreamPrint-Empfang (POST)', value: '', placeholder: 'http://192.168.175.20:8000/event', ...vis('streamprint') });
add('spX', { type: 'slider', label: 'Abstand links', value: 3, options: { min: 0, max: 95, step: 0.5, suffix: ' %' }, ...vis('streamprint') });
add('spY', { type: 'slider', label: 'Abstand oben', value: 20, options: { min: 0, max: 95, step: 0.5, suffix: ' %' }, ...vis('streamprint') });
add('spBreite', { type: 'slider', label: 'Breite', value: 32, options: { min: 5, max: 100, step: 0.5, suffix: ' %' }, ...vis('streamprint') });
add('spHoehe', { type: 'slider', label: 'Höhe', value: 60, options: { min: 5, max: 100, step: 0.5, suffix: ' %' }, ...vis('streamprint') });
add('spRund', { type: 'slider', label: 'Runde Ecken', value: 18, options: { min: 0, max: 60, step: 1, suffix: ' px' }, ...vis('streamprint') });
add('spRahmen', { type: 'checkbox', label: 'Leuchtrahmen in Banner-Farben', value: true, ...vis('streamprint') });
// Querformat-Quelle (vorne-quer): eigene Lage/Größe/Wann
add('spQEigen', { type: 'checkbox', label: 'Eigene Lage & Größe fürs Querformat (aus = wie hochkant)', value: true, ...vis('streamprintq') });
add('spQWann', { type: 'dropdown', label: 'Bondrucker zeigen (quer)', value: '', options: { '': 'wie hochkant', aus: 'aus', immer: 'immer', knopf: 'per Knopf (Steuerung)', party: 'nur ohne Spielfenster (Talk, Party, Specials)', zocken: 'nur mit Spielfenster (Spiele, Werkstatt)' }, ...vis('streamprintq') });
add('spQX', { type: 'slider', label: 'Abstand links', value: 76, options: { min: 0, max: 95, step: 0.5, suffix: ' %' }, ...vis('streamprintq') });
add('spQY', { type: 'slider', label: 'Abstand oben', value: 12, options: { min: 0, max: 95, step: 0.5, suffix: ' %' }, ...vis('streamprintq') });
add('spQBreite', { type: 'slider', label: 'Breite', value: 20, options: { min: 5, max: 100, step: 0.5, suffix: ' %' }, ...vis('streamprintq') });
add('spQHoehe', { type: 'slider', label: 'Höhe', value: 80, options: { min: 5, max: 100, step: 0.5, suffix: ' %' }, ...vis('streamprintq') });
add('twTextFollow', { type: 'input', label: 'Twitch-Text Follow', value: 'folgt jetzt!', ...vis('twitch') });
add('twTextSub', { type: 'input', label: 'Twitch-Text Sub', value: 'abonniert!', ...vis('twitch') });
add('twTextPrime', { type: 'input', label: 'Twitch-Text Prime-Sub', value: 'abonniert mit Prime 👑', ...vis('twitch') });
add('twTextResub', { type: 'input', label: 'Twitch-Text Resub ({MONATE})', value: 'ist seit {MONATE} Monaten dabei!', ...vis('twitch') });
add('twTextGift', { type: 'input', label: 'Twitch-Text Geschenk-Subs', value: 'verschenkt Subs', ...vis('twitch') });
add('twBitsMittel', { type: 'number', label: 'Bits: Stufe mittel ab', value: 100, ...vis('twitch') });
add('twBitsGross', { type: 'number', label: 'Bits: Stufe groß ab', value: 1000, ...vis('twitch') });
add('twBitsEpisch', { type: 'number', label: 'Bits: Stufe episch ab', value: 5000, ...vis('twitch') });
// YouTube (über Lumia): Abo, Mitgliedschaft, verschenkte Mitgliedschaften, Super Chat / Super Sticker
const ytAnimOpt = Object.fromEntries(items.filter(a => a.gruppe !== 'knopf').map(a => [a.id, a.label]));
// Tagesziel-Balken (Zähler im Server, zählt nur echte Ereignisse – Test-Knöpfe nicht)
{
  const zAnim = Object.fromEntries(items.map(a => [a.id, a.label]));
  add('zielAn', { type: 'checkbox', label: 'Tagesziel-Balken zeigen (gilt für hochkant und quer, auch per Tablet-Kachel „🎯 Tagesziel“)', value: true, ...vis('ziel') });
  const arten = { likes: 'TikTok: Likes', 'tt-follower': 'TikTok: neue Follower', muenzen: 'TikTok: Münzen (Geschenke)', geschenke: 'TikTok: Anzahl Geschenke', teilen: 'TikTok: Teilungen', 'tw-abos': 'Twitch: Abos (neue, verlängerte, verschenkte)', 'tw-bits': 'Twitch: Bits', 'tw-follower': 'Twitch: neue Follower',
    'yt-abos': 'YouTube: neue Abonnenten', 'yt-mitglieder': 'YouTube: Mitgliedschaften (auch verschenkte)', 'yt-superchat': 'YouTube: Super Chat + Sticker (Betrag)', follower: 'Alle zusammen: neue Follower + YouTube-Abos' };
  for (const [q, be, art, wert, bsp, f1, f2, x, y, br] of [['', 'ziel', 'likes', 10000, '10.000 → 20.000 → 30.000 …', '#ff3d7f', '#ffd54f', 50, 14, 72], ['Q', 'zielq', 'tw-abos', 10, '10 → 20 → 30 …', '#9146ff', '#ff7ad9', 50, 16, 36]]) {
    const z = (name, o) => add('ziel' + q + name, { ...o, ...vis(be) }), P = (min, max) => ({ type: 'slider', options: { min, max, step: 0.5, suffix: ' %' } });
    z('Art', { type: 'dropdown', label: 'Was wird gezählt?', value: art, options: arten });
    z('Wert', { type: 'number', label: 'Ziel (Anzahl)', value: wert });
    z('Weiter', { type: 'dropdown', label: 'Nach dem Erreichen', value: 'weiter', options: { weiter: 'nächstes Ziel: noch einmal so viel (' + bsp + ')', aus: 'Balken bleibt voll („geschafft“)' } });
    for (let i = 2; i <= 5; i++) { z(i + 'Art', { type: 'dropdown', label: i + '. Ziel (im Wechsel)', value: 'aus', options: { aus: 'keins', ...arten } }); z(i + 'Wert', { type: 'number', label: i + '. Ziel: Anzahl', value: 50 }); }
    z('Wechsel', { type: 'slider', label: 'Bei mehreren Zielen: jedes steht … Sekunden', value: 15, options: { min: 5, max: 300, step: 5, suffix: ' s' } });
    z('Titel', { type: 'input', label: 'Beschriftung ({ZIEL} = Ziel, {EINHEIT} = Likes/Abos/Bits …, {STUFE} = Ziel-Nummer)', value: '🎯 Tagesziel: {ZIEL} {EINHEIT}' });
    z('Anim', { type: 'dropdown', label: 'Animation beim Erreichen', value: 'likeziel', options: zAnim });
    z('Text', { type: 'input', label: 'Text beim Erreichen ({ZIEL}, {EINHEIT})', value: '{ZIEL} {EINHEIT} – danke euch! 🎉' });
    z('Farbe1', { type: 'colorpicker', label: 'Farbe 1 (Füllung)', value: f1 });
    z('Farbe2', { type: 'colorpicker', label: 'Farbe 2 (Füllung)', value: f2 });
    z('X', { ...P(5, 95), label: 'Balken: Mitte von links', value: x });
    z('Y', { ...P(2, 98), label: 'Balken: Mitte von oben', value: y });
    z('Breite', { ...P(15, 100), label: 'Balken: Breite', value: br });
    z('Groesse', { type: 'slider', options: { min: 40, max: 200, step: 5, suffix: ' %' }, label: 'Balken: Größe (Schrift/Höhe)', value: 100 });
  }
}
{
  const zAnim = Object.fromEntries(items.map(a => [a.id, a.label]));
  add('erstAn', { type: 'checkbox', label: 'Erste Chat-Nachricht des Streams feiern', value: true, ...vis('erster') });
  const pos = (k, b, name, x, y, qx, qy, g, qg) => { for (const [q, l, vx, vy, vg] of [['', 'Hochkant', x, y, g], ['Q', 'Quer', qx, qy, qg]]) {
    add(k + q + 'X', { type: 'slider', label: `${l} · ${name}: Mitte von links`, value: vx, options: { min: 5, max: 95, step: 0.5, suffix: ' %' }, ...vis(b) });
    add(k + q + 'Y', { type: 'slider', label: `${l} · ${name}: Mitte von oben`, value: vy, options: { min: 5, max: 95, step: 0.5, suffix: ' %' }, ...vis(b) });
    add(k + q + 'Groesse', { type: 'slider', label: `${l} · ${name}: Größe`, value: vg, options: { min: 40, max: 180, step: 5, suffix: ' %' }, ...vis(b) }); } };
  add('radFelder', { type: 'textarea', rows: 13, label: 'Felder, je Zeile: Text | Gewicht | Aktion (Gewicht 2 = doppelt so oft). Bequemer: Studio → „Glücksrad & Mitmachen“', value:
    ['Trinken! | 2', '10 Liegestütze | 2', '10 Kniebeugen', '5 Minuten länger live', 'Erzähl einen Witz', 'Sing den Refrain', 'Rotes Licht | 1 | licht:rot', 'Grünes Licht | 1 | licht:grün', 'Schneesturm | 1 | effekt:schnee', 'Disco! | 1 | effekt:disco', 'Zuschauer stellt eine Frage', 'Nochmal Glück gehabt'].join('\n'), ...vis('rad') });
  add('radSekunden', { type: 'number', label: 'So viele Sekunden dreht das Rad', value: 7, ...vis('rad') });
  add('radTon', { type: 'checkbox', label: 'Rad klackert beim Drehen', value: true, ...vis('rad') });
  add('ttsRad', { type: 'textarea', rows: 3, label: 'Sprachausgabe zum Ergebnis ({NAME}, {FELD}; je Zeile eine Variante, leer = nichts sagen)', value: '{NAME} hat gedreht: {FELD}\nDas Rad hat gesprochen! {FELD}\nUnd es wird … {FELD}', ...vis('rad') });
  add('radChatAn', { type: 'checkbox', label: 'Zuschauer dürfen das Rad auch kostenlos per Chat drehen', value: false, ...vis('rad') });
  add('radBefehl', { type: 'input', label: 'Chat-Befehl', value: '!rad', ...vis('rad') });
  add('radSperreMin', { type: 'number', label: 'Per Chat höchstens alle … Minuten', value: 15, ...vis('rad') });
  pos('rad', 'rad', 'Rad', 50, 48, 50, 52, 100, 100);
  add('mitAn', { type: 'checkbox', label: 'Geschenke, Bits & Co. lösen Aktionen aus', value: true, ...vis('mitmachen') });
  add('mitTiktok', { type: 'textarea', rows: 5, label: 'TikTok, je Zeile: Auslöser = Aktion (Rose, 500 Likes, Community)', value: 'Rose = licht:rot\nFinger Heart = effekt:schnee\n500 Likes = rad\nCommunity = effekt:disco', ...vis('mitmachen') });
  add('mitTwitch', { type: 'textarea', rows: 5, label: 'Twitch, je Zeile: Auslöser = Aktion (10 Bits = genau 10, „ab 100 Bits“, Punkte: Name der Belohnung)', value: '10 Bits = licht:grün\n50 Bits = effekt:schnee\n100 Bits = rad\nPunkte: Glücksrad = rad', ...vis('mitmachen') });
  add('mitYoutube', { type: 'textarea', rows: 3, label: 'YouTube, je Zeile: Auslöser = Aktion (Super Chat ab 2)', value: 'Super Chat ab 2 = rad', ...vis('mitmachen') });
  add('lichtSekunden', { type: 'number', label: 'So viele Sekunden bleibt das Licht in der Farbe', value: 30, ...vis('mitmachen') });
  add('lichtChatAn', { type: 'checkbox', label: 'Lichtfarbe per Chat wünschen (kostenlos, alle Kanäle)', value: true, ...vis('mitmachen') });
  add('lichtBefehl', { type: 'input', label: 'Chat-Befehl (z. B. „!licht blau“: rot, grün, blau, gelb, orange, lila, pink, türkis, weiß)', value: '!licht', ...vis('mitmachen') });
  add('lichtSperreSek', { type: 'number', label: 'Per Chat höchstens alle … Sekunden', value: 20, ...vis('mitmachen') });
  add('tafelAn', { type: 'checkbox', label: 'Infotafel von selbst regelmäßig einblenden', value: true, ...vis('tafel') });
  add('tafelAlleMin', { type: 'number', label: 'Alle … Minuten', value: 10, ...vis('tafel') });
  add('tafelSek', { type: 'number', label: 'So viele Sekunden stehen lassen', value: 15, ...vis('tafel') });
  add('tafelTitel', { type: 'input', label: 'Überschrift ({PLATTFORM})', value: 'Mach mit auf {PLATTFORM}!', ...vis('tafel') });
  const tpf = { tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube', auto: 'automatisch (wo gerade etwas los ist, abwechselnd)' };
  add('tafelHoch', { type: 'dropdown', label: 'Hochkant-Bild zeigt', value: 'tiktok', options: tpf, ...vis('tafel') });
  add('tafelQuer', { type: 'dropdown', label: 'Quer-Bild zeigt', value: 'auto', options: tpf, ...vis('tafel') });
  add('tafelTiktok', { type: 'textarea', rows: 5, label: 'Weitere Zeilen TikTok (Auslöser | was passiert) – die Auslöser aus „Mitmachen“ stehen automatisch drauf', value: 'Doughnut | Donut-Animation\nCap | Kappen-Animation\nHand Hearts | Herzhände\nCorgi | Der Corgi kommt\nMoney Gun | Kanone', ...vis('tafel') });
  add('tafelTwitch', { type: 'textarea', rows: 5, label: 'Weitere Zeilen Twitch', value: '1 Bit | kleine Animation\n1.000 Bits | große Animation + Konfetti\n10.000 Bits | Doppel-Animation + Disco\n15.000 Bits | das volle Programm', ...vis('tafel') });
  add('tafelYoutube', { type: 'textarea', rows: 4, label: 'Weitere Zeilen YouTube', value: 'Abo | Glocken-Animation\nMitglied werden | Kronen-Animation\nSuper Chat | Animation je nach Betrag', ...vis('tafel') });
  pos('tafel', 'tafel', 'Tafel', 50, 45, 81, 48, 100, 100);
  add('erstAnim', { type: 'dropdown', label: 'Animation', value: items.some(a => a.id === 'konfetti') ? 'konfetti' : items[0].id, options: zAnim, ...vis('erster') });
  add('erstText', { type: 'input', label: 'Text unter dem Namen', value: 'ist heute als Erstes im Chat! 🥇', ...vis('erster') });
  add('ttsErster', { type: 'input', label: 'Sprachausgabe ({NAME}; leer = nichts sagen; braucht „Danke per Sprachausgabe“)', value: 'Willkommen {NAME}, du bist heute als Erstes im Chat!', ...vis('erster') });
  add('neuAn', { type: 'checkbox', label: 'Jede:n neue:n Chatter:in per Stimme begrüßen (nur Sprachausgabe, keine Animation)', value: false, ...vis('erster') });
  add('ttsNeu', { type: 'input', label: 'Begrüßung neue Chatter ({NAME})', value: 'Hallo {NAME}, schön dass du da bist!', ...vis('erster') });

  add('wunschAn', { type: 'checkbox', label: 'Zuschauer dürfen per Chat Musik wünschen', value: true, ...vis('wunsch') });
  add('wunschBefehl', { type: 'input', label: 'Chat-Befehl (z. B. „!musik chill“; nur „!musik“ zeigt die Liste)', value: '!musik', ...vis('wunsch') });
  add('wunschModus', { type: 'dropdown', label: 'Ablauf', value: 'abstimmung', options: { abstimmung: 'Abstimmung: erster Wunsch startet eine Runde, die meisten Stimmen gewinnen', sofort: 'Sofort: der Wunsch wird direkt gespielt' }, ...vis('wunsch') });
  add('wunschDauer', { type: 'number', label: 'Abstimmung läuft … Sekunden', value: 45, ...vis('wunsch') });
  add('wunschSperreMin', { type: 'number', label: 'Danach … Minuten keine neuen Wünsche', value: 5, ...vis('wunsch') });
  add('wunschGenres', { type: 'input', label: 'Nur diese Genres erlauben (IDs mit Komma, leer = alle): standard, hype, funk, chill, lofi, fantasy, space, synthwave, chiptune, mittelalter, mystisch, weihnachten, silvester', value: '', ...vis('wunsch') });
  add('wunschX', { type: 'slider', label: 'Hochkant · Kasten: Mitte von links', value: 50, options: { min: 5, max: 95, step: 0.5, suffix: ' %' }, ...vis('wunsch') });
  add('wunschY', { type: 'slider', label: 'Hochkant · Kasten: Mitte von oben', value: 30, options: { min: 2, max: 98, step: 0.5, suffix: ' %' }, ...vis('wunsch') });
  add('wunschQX', { type: 'slider', label: 'Quer · Kasten: Mitte von links', value: 82, options: { min: 5, max: 95, step: 0.5, suffix: ' %' }, ...vis('wunsch') });
  add('wunschQY', { type: 'slider', label: 'Quer · Kasten: Mitte von oben', value: 30, options: { min: 2, max: 98, step: 0.5, suffix: ' %' }, ...vis('wunsch') });

  add('topAnzahl', { type: 'slider', label: 'So viele Plätze zeigen', value: 3, options: { min: 1, max: 10, step: 1, suffix: '' }, ...vis('top') });
  add('topSek', { type: 'number', label: 'Jede Anzeige steht … Sekunden, dann kommt die nächste', value: 12, ...vis('top') });
  add('topSchrift', { type: 'slider', label: 'Textgröße (die Schrift passt sich dem Fenster an, hier zusätzlich größer oder kleiner)', value: 100, options: { min: 50, max: 160, step: 5, suffix: ' %' }, ...vis('top') });
  add('topPauseSek', { type: 'slider', label: 'Nach einer Runde … Sekunden Pause (0 = läuft durchgehend)', value: 0, options: { min: 0, max: 300, step: 5, suffix: ' s' }, ...vis('top') });
  for (const [q, b, std, kan] of [['', 'top', ['unterstuetzer', 'liker'], 'nur TikTok'], ['Q', 'topq', ['unterstuetzer', 'bits'], 'nur Twitch und YouTube']]) {
    for (const [id, l] of [['unterstuetzer', 'Top-Unterstützer (Geschenke, Bits, Abos, Super Chats, Raids)'], ['liker', 'Top-Liker (TikTok)'], ['muenzen', 'Top-Geschenke (TikTok-Münzen)'], ['bits', 'Top-Bits (Twitch)']]) add(`top${q}_${id}`, { type: 'checkbox', label: 'Zeigen: ' + l, value: std.includes(id), ...vis(b) });
    for (const [id, l] of [['ziel', 'Tagesziel'], ['glas', 'Danke-Glas'], ['sp', 'Bondrucker']]) add(`top${q}_mit_${id}`, { type: 'checkbox', label: `Im Wechsel mit: ${l} (ist dann nur zu sehen, wenn es an der Reihe ist)`, value: false, ...vis(b) });
    add(`top${q}Zeit`, { type: 'dropdown', label: 'Welcher Zeitraum zählt?', value: 'stream', options: { stream: 'Dieser Stream', heute: 'Heute', 7: 'Letzte 7 Tage', 30: 'Letzte 30 Tage', monat: 'Dieser Monat', gesamt: 'Insgesamt' }, ...vis(b) });
    add(`top${q}Kanal`, { type: 'dropdown', label: 'Wer zählt mit?', value: 'alle', options: { alle: 'Zuschauer von allen Plattformen', eigen: kan }, ...vis(b) });
  }
  for (const [id, l, t] of [['unterstuetzer', 'Unterstützer', '🏆 Top {N} Unterstützer'], ['liker', 'Liker', '❤️ Top {N} Liker'], ['muenzen', 'Geschenke', '🎁 Top {N} Geschenke'], ['bits', 'Bits', '💎 Top {N} Bits']]) add('topTitel_' + id, { type: 'input', label: `Überschrift ${l} ({N} = Anzahl)`, value: t, ...vis('top') });
  pos('top', 'top', 'Top 3', 74, 34, 14, 28, 100, 100);
  add('discordAdresse', { type: 'input', label: 'Adresse deines Servers (Einladungslink aus Discord oder eigene Adresse)', value: '', placeholder: 'discord.gg/deincode', ...vis('discord') });
  add('discordTitel', { type: 'input', label: 'Überschrift ({SERVER} = Name des Servers, leer = keine)', value: 'Komm auf unseren Discord!', ...vis('discord') });
  add('discordText', { type: 'input', label: 'Zeile unter der Adresse (leer = keine)', value: 'Quatschen, Fotos, Live-Ankündigungen', ...vis('discord') });
  add('discordZahl', { type: 'checkbox', label: 'Mitglieder und wie viele online sind zeigen (nur bei Einladungen von Discord)', value: true, ...vis('discord') });
  add('discordFarbe', { type: 'colorpicker', label: 'Farbe', value: '#5865f2', ...vis('discord') });
  for (const [q, l, qr] of [['', 'Hochkant', false], ['Q', 'Quer', true]]) {
    add(`discord${q}An`, { type: 'checkbox', label: `${l}: zeigen`, value: true, ...vis('discord') });
    add(`discord${q}Art`, { type: 'dropdown', label: `${l}: Aussehen`, value: 'karte', options: { karte: 'Karte (Text, QR-Code daneben)', stapel: 'Hohe Karte (QR-Code darunter)', leiste: 'Schmale Leiste (nur Adresse)', qr: 'Nur QR-Code mit Adresse' }, ...vis('discord') });
    add(`discord${q}Qr`, { type: 'checkbox', label: q ? 'Quer: QR-Code zeigen' : 'Hochkant: QR-Code zeigen (wer am Handy zuschaut, kann ihn nicht mit demselben Handy scannen)', value: qr, ...vis('discord') });
  }
  pos('discord', 'discord', 'Discord', 34, 91, 17, 89, 100, 100);
  add('werbTitel', { type: 'input', label: 'Überschrift (leer = keine)', value: '', placeholder: '10 % Rabatt bei …', ...vis('werbung') });
  add('werbCode', { type: 'input', label: 'Code, steht groß in der Mitte (leer = keiner)', value: '', placeholder: 'MICHA10', ...vis('werbung') });
  add('werbText', { type: 'input', label: 'Zeile darunter (leer = keine)', value: '', placeholder: 'Gültig bis Monatsende', ...vis('werbung') });
  add('werbLink', { type: 'input', label: 'Link (leer = keiner). Der QR-Code enthält ihn ganz, auf der Karte steht er gekürzt.', value: '', placeholder: 'shop.de/?ref=micha', ...vis('werbung') });
  add('werbLinkZeigen', { type: 'checkbox', label: 'Link auch als Text zeigen', value: true, ...vis('werbung') });
  add('werbHinweis', { type: 'input', label: 'Kennzeichnung oben auf der Karte (bezahlte Werbung und Empfehlungs-Links müssen in Deutschland erkennbar sein)', value: 'Werbung', ...vis('werbung') });
  add('werbFarbe', { type: 'colorpicker', label: 'Farbe', value: '#e0457b', ...vis('werbung') });
  for (const [q, l, qr] of [['', 'Hochkant', false], ['Q', 'Quer', true]]) {
    add(`werb${q}Art`, { type: 'dropdown', label: `${l}: Aussehen`, value: 'karte', options: { karte: 'Karte (QR-Code daneben)', stapel: 'Hohe Karte (QR-Code darunter)', leiste: 'Schmale Leiste' }, ...vis('werbung') });
    add(`werb${q}Qr`, { type: 'checkbox', label: q ? 'Quer: QR-Code zeigen' : 'Hochkant: QR-Code zeigen (am Handy nicht mit demselben Handy scannbar)', value: qr, ...vis('werbung') });
  }
  pos('werb', 'werbung', 'Werbekarte', 50, 80, 82, 89, 100, 100);
  add('wqUrl', { type: 'input', label: 'Adresse der Browserquelle vom Anbieter (wie ein Passwort behandeln, nicht im Stream zeigen)', value: '', placeholder: 'https://…', ...vis('werbequelle') });
  add('wqQUrl', { type: 'input', label: 'Eigene Adresse für quer (leer = dieselbe)', value: '', placeholder: 'https://…', ...vis('werbequelle') });
  for (const [q, l, b, h, w] of [['', 'Hochkant', 1080, 1920, 100], ['Q', 'Quer', 1920, 1080, 100]]) {
    add(`wq${q}PxB`, { type: 'number', label: `${l}: Breite der Quelle in Pixel (nennt dir der Anbieter)`, value: b, ...vis('werbequelle') });
    add(`wq${q}PxH`, { type: 'number', label: `${l}: Höhe der Quelle in Pixel`, value: h, ...vis('werbequelle') });
    add(`wq${q}Breite`, { type: 'slider', label: `${l}: so breit im Bild`, value: w, options: { min: 10, max: 100, step: 1, suffix: ' %' }, ...vis('werbequelle') });
  }
  pos('wq', 'werbequelle', 'Werbe-Fenster', 50, 50, 50, 50, 100, 100);
  add('abspannAn', { type: 'checkbox', label: 'Bei der Ende-Ansage die Top-Unterstützer als Abspann zeigen', value: true, ...vis('abspann') });
  add('abspannTitel', { type: 'input', label: 'Überschrift', value: '💖 Danke an eure Unterstützung', ...vis('abspann') });
  add('abspannAnzahl', { type: 'number', label: 'Wie viele Namen (max. 50)', value: 10, ...vis('abspann') });
  add('abspannSek', { type: 'number', label: 'Ein Durchlauf dauert … Sekunden (wiederholt sich, solange die Ansage steht)', value: 20, ...vis('abspann') });
  add('abspannLeer', { type: 'input', label: 'Text, wenn noch niemand unterstützt hat (leer = Abspann weglassen)', value: '', ...vis('abspann') });
  add('abspannY', { type: 'slider', label: 'Hochkant · Abspann: Mitte von oben', value: 72, options: { min: 20, max: 95, step: 0.5, suffix: ' %' }, ...vis('abspann') });
  add('abspannQY', { type: 'slider', label: 'Quer · Abspann: Mitte von oben', value: 74, options: { min: 20, max: 95, step: 0.5, suffix: ' %' }, ...vis('abspann') });

  add('silvText', { type: 'input', label: 'Kleine Uhr ({ZEIT}, {JAHR}) – läuft mit dem Look „Silvester“ oder per Tablet-Knopf „Countdown-Uhr“', value: 'Noch {ZEIT} bis {JAHR}', ...vis('silvester') });
  add('silvAbStd', { type: 'number', label: 'Uhr erst ab … Stunden vor Mitternacht zeigen', value: 24, ...vis('silvester') });
  add('silvVorlauf', { type: 'number', label: 'Countdown um … Sekunden vorziehen (Verzögerung des Streams, damit die Null bei den Zuschauern pünktlich kommt; 0 = genau Mitternacht)', value: 0, ...vis('silvester') });
  add('silvFroh', { type: 'input', label: 'Text um Mitternacht (Zeile 1 | Zeile 2)', value: 'Frohes neues Jahr | {JAHR}', ...vis('silvester') });
  add('silvDankeMin', { type: 'number', label: '„Danke für das alte Jahr“ mit den Top-Unterstützern des Streams von selbst … Minuten vor Mitternacht (0 = nur per Knopf)', value: 10, ...vis('silvester') });
  add('silvGeschenke', { type: 'checkbox', label: 'Im Silvester-Look zündet jedes Geschenk eine Rakete mit dem Namen', value: true, ...vis('silvester') });
  add('silvGrossAb', { type: 'number', label: 'Ab … Münzen/Bits ein ganzes Feuerwerk', value: 100, ...vis('silvester') });
  add('silvTonLaut', { type: 'slider', label: 'Lautstärke der Knaller und Schläge', value: 100, options: { min: 0, max: 100, step: 5, suffix: ' %' }, ...vis('silvester') });
  add('silvRad', { type: 'checkbox', label: 'Im Silvester-Look das Silvester-Glücksrad verwenden', value: true, ...vis('silvester') });
  add('silvRadFelder', { type: 'textarea', rows: 10, label: 'Silvester-Glücksrad, je Zeile: Text | Gewicht | Aktion', value: ['Vorsatz verraten | 2', 'Orakel-Spruch | 2 | orakel', 'Silvester-Tanz | 2', '10 Liegestütze', 'Peinlichster Moment des Jahres', 'Feuerwerk! | 1 | effekt:feuerwerk', 'Mit Wasser anstoßen', 'Schönster Stream-Moment', 'Disco! | 1 | effekt:disco', 'Zuschauer stellt eine Frage'].join('\n'), ...vis('silvester') });
  add('silvOrakel', { type: 'textarea', rows: 12, label: 'Orakel-Sprüche (je Zeile einer, {JAHR} möglich)', value: ['{JAHR} wird dein Loot endlich legendär.', 'Du wirst {JAHR} öfter „nur noch eine Runde“ sagen als je zuvor.', 'Ein Fremder im Chat wird dein bester Mitspieler.', 'Dein Internet hält durch. Meistens.', 'Du findest etwas wieder, das du längst aufgegeben hast. Vermutlich eine Socke.', 'Jemand denkt gerade an dich. Es ist der Endboss.', '{JAHR} gewinnst du ein Spiel, bei dem du es nicht erwartest.', 'Der erste Vorsatz hält bis zum 3. Januar. Der zweite länger.', 'Dich erwartet ein Lachanfall zur völlig falschen Zeit.', 'Du triffst eine gute Entscheidung. Sie hat mit Pizza zu tun.', 'Ein Update kommt genau dann, wenn du es eilig hast.', 'Die Sterne sagen: ein Schluck Wasser wäre jetzt gut.'].join('\n'), ...vis('silvester') });
  pos('silv', 'silvester', 'kleine Uhr', 50, 21.5, 50, 24, 100, 100);

  add('effAn', { type: 'checkbox', label: 'Geschenk-Effekte an', value: true, ...vis('effekt') });
  add('effDauer', { type: 'number', label: 'Effekt läuft … Sekunden (gleicher Effekt nochmal = verlängert)', value: 30, ...vis('effekt') });
  add('effZuordnung', { type: 'textarea', rows: 6, label: 'Zuordnung (je Zeile: geschenkname = effekt; Effekte: schnee, konfetti, herzen, sterne, disco, feuerwerk)', value: 'Snowflake = schnee\nSnowman = schnee\nConfetti = konfetti\nHeart Me = herzen\nFinger Heart = herzen\nGalaxy = sterne\nDisco Ball = disco', ...vis('effekt') });
  add('effAbMuenzen', { type: 'number', label: 'Außerdem: jedes Geschenk ab … Münzen löst einen zufälligen Effekt aus (0 = aus)', value: 0, ...vis('effekt') });
  add('effHue', { type: 'checkbox', label: 'Licht (Hue) macht mit', value: true, ...vis('effekt') });
  add('effMenge', { type: 'slider', label: 'Menge', value: 100, options: { min: 20, max: 250, step: 10, suffix: ' %' }, ...vis('effekt') });
}
add('ytAn', { type: 'checkbox', label: 'YouTube-Ereignisse zeigen', value: true, ...vis('youtube') });
add('ytAnimAbo', { type: 'dropdown', label: 'Animation: neues Abo', value: 'yt-abo', options: ytAnimOpt, ...vis('youtube') });
add('ytTextAbo', { type: 'input', label: 'Text: neues Abo', value: 'hat abonniert!', ...vis('youtube') });
add('ytAnimMitglied', { type: 'dropdown', label: 'Animation: neues Mitglied', value: 'yt-mitglied', options: ytAnimOpt, ...vis('youtube') });
add('ytTextMitglied', { type: 'input', label: 'Text: neues Mitglied ({MONATE} bei Verlängerung)', value: 'ist jetzt Mitglied! 💎', ...vis('youtube') });
add('ytAnimGeschenk', { type: 'dropdown', label: 'Animation: verschenkte Mitgliedschaften', value: 'yt-geschenk', options: ytAnimOpt, ...vis('youtube') });
add('ytTextGeschenk', { type: 'input', label: 'Text: verschenkte Mitgliedschaften', value: 'verschenkt {ANZAHL} Mitgliedschaften!', ...vis('youtube') });
add('ytAnimTreue', { type: 'dropdown', label: 'Animation: Mitgliedschaft verlängert', value: 'yt-treue', options: ytAnimOpt, ...vis('youtube') });
add('ytAnimSticker', { type: 'dropdown', label: 'Animation: Super Sticker', value: 'yt-sticker', options: ytAnimOpt, ...vis('youtube') });
add('ytTextSticker', { type: 'input', label: 'Text: Super Sticker', value: 'schickt einen Super Sticker ({BETRAG})', ...vis('youtube') });
add('ytTextSuperchat', { type: 'input', label: 'Text: Super Chat / Super Sticker', value: 'schickt einen Super Chat ({BETRAG})', ...vis('youtube') });
add('ytScMittel', { type: 'number', label: 'Super Chat: Stufe mittel ab … €', value: 5, ...vis('youtube') });
add('ytScGross', { type: 'number', label: 'Super Chat: Stufe groß ab … €', value: 20, ...vis('youtube') });
add('ytScEpisch', { type: 'number', label: 'Super Chat: Stufe episch ab … €', value: 100, ...vis('youtube') });
add('ytNachricht', { type: 'checkbox', label: 'Super-Chat-Nachricht unter dem Namen zeigen', value: true, ...vis('youtube') });
add('knopfModus', { type: 'dropdown', label: 'Knopf drücken, während etwas läuft', value: 'knopf', options: {
  knopf: 'Knopf-Animation abbrechen und neu starten (Geschenke laufen zu Ende)', alles: 'Alles sofort abbrechen und neu starten', anstellen: 'Hinten anstellen (wie früher)' }, ...vis('knopf') });
add('weihnachtAlerts', { type: 'dropdown', label: 'Weihnachts-Alarme verwenden (ersetzt Neuer Follower – auch Twitch –, Live geteilt, Superfan, Like-Ziel und kleine Geschenke; Geschenke mit eigener Animation bleiben)', value: 'thema', options: {
  thema: 'Automatisch, wenn „Weihnachts-Stream“ läuft', immer: 'Immer (ganze Adventszeit)', aus: 'Nie' }, ...vis('weihnachten') });
for (const [k, l, v] of [['Folgen', 'Neuer Follower', 'folgt jetzt!'], ['Teilen', 'Live geteilt', 'hat das Live geteilt!'], ['Superfan', 'Superfan', 'ist jetzt Superfan!'], ['Kiste', 'Schatzkiste', 'wirft eine Schatzkiste!'], ['Ziel', 'Like-Ziel von TikTok', 'Like-Ziel erreicht!'], ['Battle', 'Battle vorbei', 'Battle vorbei!']])
  add('ttText' + k, { type: 'input', label: `Text im Bild: ${l}`, value: v, ...vis('ereignis') });
for (const a of items) {
  add('an_' + a.id, { type: 'checkbox', label: `${a.label}: an`, value: true, ...vis(a.gruppe) });
  add('v_' + a.id, { type: 'videoupload', label: `${a.label}: eigenes Video${a.quer ? ' (hochkant)' : ''}`, value: '', accept: 'video/mp4,video/webm', ...vis(a.gruppe) });
  if (a.quer) add('vq_' + a.id, { type: 'videoupload', label: `${a.label}: eigenes Video (quer 16:9)`, value: '', accept: 'video/mp4,video/webm', ...vis(a.gruppe) });
  add('l_' + a.id, { type: 'slider', label: `${a.label}: Lautstärke`, value: 100, options: { min: 0, max: 150, step: 5, suffix: '%' }, ...vis(a.gruppe) });
  if (a.gruppe === 'stufe') add('ab_' + a.id, { type: 'number', label: `${a.label}: ab … Münzen`, value: a.ab, ...vis('stufe') });
}
const data = Object.fromEntries(Object.entries(cfg).map(([k, f]) => [k, f.value ?? '']));
// Größe der fertigen WebM als Kennung an der Adresse (siehe videoUrl im Overlay)
const webmV = f => { try { return fs.statSync(R + 'medien/animationen/' + f.replace(/\.mp4$/i, '.webm')).size; } catch { return undefined; } };
const mmList = items.map(({ id, gruppe, match, ab, datei, quer, label }) => ({ id, gruppe, match, ab, datei, quer, label, vh: datei && webmV(datei), vq: quer && webmV(quer), ...(ICON[id] ? { ico: ICON[id] } : {}) }));

const out = R + 'lumia/';
fs.mkdirSync(out + 'animationen', { recursive: true });
fs.mkdirSync(out + 'aktionszentrale', { recursive: true });
fs.mkdirSync(out + 'hintergrund', { recursive: true });
const banner = '// Erzeugt von werkzeuge/build.mjs – nicht von Hand ändern\n';
fs.writeFileSync(out + 'animationen/1-html.html', read('overlay/animationen/overlay.html'));
fs.writeFileSync(out + 'animationen/2-css.css', read('overlay/animationen/overlay.css'));
fs.writeFileSync(out + 'animationen/3-js.js', banner + 'window.MM_LIST = ' + JSON.stringify(mmList) + ';\n' + read('overlay/animationen/overlay.js'));
fs.writeFileSync(out + 'animationen/4-configs.json', JSON.stringify(cfg, null, 2));
fs.writeFileSync(out + 'animationen/5-data.json', JSON.stringify(data, null, 2));

// ---------- Overlay 2: Aktionszentrale ----------
const knoepfe = items.filter(a => a.gruppe === 'knopf' || a.gruppe === 'ereignis' || a.gruppe === 'geschenk');
const acfg = {};
let ao = 0;
const aadd = (k, f) => { acfg[k] = { order: ++ao, ...f }; };
aadd('befehl', { type: 'input', label: 'Lumia-Befehl, der die Animation sendet', value: 'mm-aktion' });
aadd('titel', { type: 'input', label: 'Überschrift', value: 'MichaModus · Steuerung' });
aadd('modus1Name', { type: 'input', label: 'Name Modus 1 (nur alte Lumia-Steuerung)', value: 'Party' });
aadd('modus2Name', { type: 'input', label: 'Name Modus 2 (nur alte Lumia-Steuerung)', value: 'Zockmodus' });
aadd('modus2Ico', { type: 'input', label: 'Symbol Modus 2', value: '🎮' });
aadd('knoepfe', { type: 'textarea', rows: 14, label: 'Knöpfe (je Zeile: Animation | Beschriftung | Symbol)', value:
  knoepfe.filter(a => a.gruppe === 'knopf' && !/^(xmas|silv)-/.test(a.id)).map(a => `${a.id} | ${a.label} | ${ICON[a.id] || '✨'}`).join('\n') });
aadd('effekteAn', { type: 'checkbox', label: 'Bereich „Effekte“ (Schnee, Konfetti, Herzen, Sterne, Disco) zeigen', value: true });
aadd('youtubeAn', { type: 'checkbox', label: 'Bereich „YouTube-Sounds“ zeigen', value: true });
aadd('mitmachenAn', { type: 'checkbox', label: 'Bereich „Mitmachen“ (Glücksrad, Licht, Infotafel) zeigen', value: true });
aadd('spieleAn', { type: 'checkbox', label: 'Spiele-Leiste „Was läuft gerade?“ zeigen', value: true });
aadd('zuschauerAn', { type: 'checkbox', label: 'Aktuelle Zuschauer je Kanal und gesamt oben zeigen – fragt dafür alle 15 Sekunden bei Lumia nach (nur lesen, löst dort nichts aus)', value: false });
aadd('gaesteAn', { type: 'checkbox', label: 'Zuschauerliste (wer kommt rein, wer ist dabei) im Reiter „Live“ und in der Mod-Ansicht', value: true });
aadd('gaesteTwitch', { type: 'input', label: 'Dein Twitch-Kanalname für die Zuschauerliste (mehrere mit Komma, leer = der unter „Moderation“ verbundene Kanal) – der Chat wird ohne Anmeldung nur mitgelesen', value: '' });
aadd('gaesteDabeiMin', { type: 'number', label: 'TikTok/YouTube: gilt noch als dabei, wenn in den letzten … Minuten aktiv', value: 15 });
aadd('gaesteNie', { type: 'textarea', rows: 3, label: 'Nie in der Zuschauerliste zeigen (eigene Konten, Bots; bekannte Bots fehlen schon)', value: 'michamodus\n3dbymicha' });
aadd('gaesteTage', { type: 'number', label: 'Besucher nach … Tagen ohne Besuch vergessen', value: 180 });
aadd('testKnoepfe', { type: 'checkbox', label: 'Test-Knöpfe unter „Mehr“ zeigen (sonst Studio → Testen)', value: false });
aadd('nameFeld', { type: 'checkbox', label: 'Feld für Namen (z. B. Gewinner) zeigen', value: true });
fs.writeFileSync(out + 'aktionszentrale/1-html.html', read('overlay/aktionszentrale/overlay.html'));
fs.writeFileSync(out + 'aktionszentrale/2-css.css', read('overlay/aktionszentrale/overlay.css'));
fs.writeFileSync(out + 'aktionszentrale/3-js.js', banner + 'window.MM_LIST = ' + JSON.stringify(mmList) + ';\n' + 'window.MM_TESTS = ' + JSON.stringify(knoepfe.filter(a => a.gruppe !== 'knopf').map(a => ({ id: a.id, label: a.label }))) + ';\n' + read('overlay/aktionszentrale/overlay.js'));
fs.writeFileSync(out + 'aktionszentrale/4-configs.json', JSON.stringify(acfg, null, 2));
fs.writeFileSync(out + 'aktionszentrale/5-data.json', JSON.stringify(Object.fromEntries(Object.entries(acfg).map(([k, f]) => [k, f.value])), null, 2));

// ---------- Overlay 3: Hintergrund ----------
for (const [i, f] of [['1-html.html', 'overlay.html'], ['2-css.css', 'overlay.css'], ['3-js.js', 'overlay.js'], ['4-configs.json', 'configs.json']].map(x => x))
  fs.writeFileSync(out + 'hintergrund/' + i, read('overlay/hintergrund/' + f));
const hcfg = JSON.parse(read('overlay/hintergrund/configs.json'));
fs.writeFileSync(out + 'hintergrund/5-data.json', JSON.stringify(Object.fromEntries(Object.entries(hcfg).map(([k, f]) => [k, f.value ?? ''])), null, 2));
fs.writeFileSync(out + 'index.html', read('overlay/startseite/index.html').replace('<script>', '<script>window.MM_LIST = ' + JSON.stringify(mmList) + ';</script>\n<script>'));
console.log(`Fertig: ${items.length} Animationen, ${Object.keys(cfg).length} Einstellungen`);

// ---------- MichaModus Studio (eigenes Programm) ----------
const A = R + 'app/public/';
for (const d of ['studio', 'quelle', 'aktion', 'schema']) fs.mkdirSync(A + d, { recursive: true });
const shim = read('app/web/studio/strom.js') + '\n' + read('app/web/shim.js');
const tpl = read('app/web/quelle.html');
const page = (rolle, titel, dir, tests) => tpl.replace('__ROLLE__', rolle).replace('__TITEL__', titel)
  .replace('__CSS__', () => read(`overlay/${dir}/overlay.css`)).replace('__HTML__', () => read(`overlay/${dir}/overlay.html`))
  .replace('__SHIM__', () => shim).replace('__LIST__', () => JSON.stringify(mmList)).replace('__TESTS__', () => JSON.stringify(tests || []))
  .replace('__JS__', () => read(`overlay/${dir}/overlay.js`));
fs.writeFileSync(A + 'quelle/vorne.html', page('vorne', 'Micha’s Saugut Live – vorne', 'animationen'));
fs.writeFileSync(A + 'quelle/hinten.html', page('hinten', 'Micha’s Saugut Live – hinten', 'hintergrund'));
fs.writeFileSync(A + 'aktion/index.html', page('aktion', 'Micha’s Saugut Live – Steuerung', 'aktionszentrale',
  knoepfe.filter(a => a.gruppe !== 'knopf').map(a => ({ id: a.id, label: a.label, gruppe: a.gruppe, ab: a.ab, geschenk: (a.match || [])[0] || a.label })))
  .replace('<head>', '<head><link rel="icon" href="/icon-klein.png"><link rel="manifest" href="/aktion/manifest.json"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#120c1f"><link rel="apple-touch-icon" href="/icon.png?v=2">'));
fs.writeFileSync(A + 'aktion/manifest.json', JSON.stringify({ name: 'Micha’s Saugut Live – Steuerung', short_name: 'Micha’s Saugut Live', start_url: '/aktion', display: 'standalone', background_color: '#120c1f', theme_color: '#120c1f', icons: [{ src: '/icon.png?v=2', sizes: '256x256', type: 'image/png' }] }));
for (const f of ['index.html', 'strom.js', 'themen.js', 'studio.js']) fs.writeFileSync(A + 'studio/' + f, read('app/web/studio/' + f));
fs.writeFileSync(A + 'schema/vorne-data.json', JSON.stringify(data));
fs.writeFileSync(A + 'schema/aktion-data.json', JSON.stringify(Object.fromEntries(Object.entries(acfg).map(([k, f]) => [k, f.value]))));
fs.writeFileSync(A + 'schema/hinten-data.json', JSON.stringify(Object.fromEntries(Object.entries(hcfg).map(([k, f]) => [k, f.value ?? '']))));
fs.writeFileSync(A + 'schema/schema.json', JSON.stringify({ vorne: cfg, hinten: hcfg, aktion: acfg, liste: mmList }));
console.log('Studio gebaut: app/public');

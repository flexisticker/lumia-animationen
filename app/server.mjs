// MichaModus Studio – Server
// Verwaltung (/studio), Aktionszentrale (/aktion), Browserquellen (/quelle/vorne, /quelle/hinten).
// Empfängt TikTok-Ereignisse von Lumia Stream (WebSocket) und verteilt alles live per Server-Sent Events.
// Keine Abhängigkeiten außer Node ≥ 22 (eingebauter WebSocket-Client).
import { discordAdresse, einladungHolen } from './discord.mjs';
import * as WB from './werbung.mjs';
import { annehmen, absage } from './strom.mjs';
import { qrCode } from './qr.mjs';
import { stueckeAus, einwerfen, leeresGlas } from './glas.mjs';
import { auftrittPruefen, TAKT as TAKT_TEILE, lagePruefen, fensterWerte, JE_FORMAT, TEILE, FENSTER as FENSTER_TEILE } from './lagen.mjs';
import { startklar } from './startklar.mjs';
import { ANSAGEN, ansageLaden, ansageTippen, ansageKurz, streamBewerten, STREAM_TEXT, freigaben, zusammenfassung } from './ablauf.mjs';
import { stufenAus, leererLikeStand, likeZaehlen, communityPruefen, variantenNr } from './alarme.mjs';
import { twitchDirekt } from './twitch-direkt.mjs';
import { leererGaesteStand, gast, aufraeumen, gaesteAnsicht, twitchKanaele, twitchLeser, listeAus } from './gaeste.mjs';
import { moderation, pinSchutz, ModFehler, DAUERN } from './mod.mjs';
import { abfragen as zuschauerAbfragen, markenAus, markenPruefen, leererMarkenStand, KANAELE as ZU_KANAELE } from './zuschauer.mjs';
import { ranglisten, gewaehlt as rangGewaehlt, ARTEN as RANG_ARTEN } from './rangliste.mjs';
import * as BL from './bestenliste.mjs';
import { erzeugen, KiFehler } from './erzeugen.mjs';
import { VERLAUF, VERSION, seit as neuSeit } from './verlauf.mjs';
import { felderAus, ziehen, farbe, ausgeloest, aktionAus, plattformVon, tafel, symbol } from './rad.mjs';
import { phase as silvPhase, naechstesJahr, probeJahr, mitternacht, geschenkWert } from './silvester.mjs';
import { lokalDa, lokalSprechen, vorwaermen } from './stimme.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import { fileURLToPath } from 'node:url';
import { programm, NEUSTART } from './programm.mjs';
import { sicherung, einsetzen, heilen, bewaehren } from './sicherung.mjs';
import { streamerbot, tikfinity } from './quellen.mjs';
import { FORMAT as EINR_FORMAT, szenenJeFormat, quellenAnlegen, plugins as obsPlugins } from './obs-einrichten.mjs';
import { OHNE_NAME, schluessel, sauber as nameSauber, namenPruefen, kennungen, neutral } from './kanaele.mjs';
import { HOECHSTENS, KORB_TAGE, packen, auspacken, ohneZaehler, nameErsetzen } from './profile.mjs';
import { ANLAESSE, WAHLEN, wahlVon, offene, geschlossen, passt } from './anlaesse.mjs';
import os from 'node:os';
import { streamlabsVerbinden, slUebersetzer, slEinrichten, istLive } from './streamlabs.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
// Programmstand (Prüfsumme der Oberflächen-Dateien): ändert er sich nach einem Update, laden sich alle Quellen/Seiten selbst neu
const STAND = (() => { const h = crypto.createHash('sha1'); const lauf = d => { for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const q = path.join(d, f.name); if (f.isDirectory()) lauf(q); else h.update(f.name).update(fs.readFileSync(q)); } };
  try { lauf(PUBLIC); } catch {} return h.digest('hex').slice(0, 12); })();
const MEDIA = process.env.MEDIA_DIR || path.join(ROOT, 'medien');
const STINGER = [['micha', 'Dein Übergang', true], ['farbwelle', 'Farbwelle'], ['wolken', 'Wolken-Puff']];
const DATA = process.env.DATA_DIR || '/data';
const UPLOADS = path.join(DATA, 'uploads');
const PORT = Number(process.env.PORT || 8080);
// Bereitgelegte Sicherung einsetzen, bevor irgendetwas gelesen wird (app/sicherung.mjs)
const PROBE = process.env.LS_PROBE === '1', sichErgebnis = PROBE ? null : einsetzen(DATA) || heilen(DATA);
if (sichErgebnis) console.log('Sicherung: ' + sichErgebnis.text);
// Neu starten: Windows über das Startprogramm, Docker im selben Prozess (sonst wäre der Container beendet)
const kannNeustarten = programm.an || (process.platform !== 'win32' && typeof process.execve === 'function');
const neustart = () => { if (programm.an) process.exit(NEUSTART); if (kannNeustarten) { console.log('Neustart …'); process.execve(process.execPath, [process.execPath, ...process.execArgv, ...process.argv.slice(1)], process.env); } };
if (sichErgebnis?.ok && sichErgebnis.neu) bewaehren(DATA, neustart);
fs.mkdirSync(UPLOADS, { recursive: true });
const TTS_DIR = path.join(DATA, 'tts'); fs.mkdirSync(TTS_DIR, { recursive: true });

// ---------- Einstellungen ----------
const DEFAULTS = {
  vorne: JSON.parse(fs.readFileSync(path.join(PUBLIC, 'schema/vorne-data.json'), 'utf8')),
  hinten: JSON.parse(fs.readFileSync(path.join(PUBLIC, 'schema/hinten-data.json'), 'utf8')),
  aktion: JSON.parse(fs.readFileSync(path.join(PUBLIC, 'schema/aktion-data.json'), 'utf8')),
};
DEFAULTS.vorne.medienAdresse = '/animationen/';
Object.assign(DEFAULTS.vorne, { likeSound: '/sounds/likes.mp3', sound_start: '/sounds/start.mp3', sound_pause: '/sounds/pause.mp3', sound_gleich: '/sounds/gleich.mp3', sound_weiter: '/sounds/weiter.mp3', sound_ende: '/sounds/ende.mp3' });
// BRB/Technik: eigene Sounds und Schleifen, sobald sie im Image liegen (sonst Pause-Sound bzw. Spiel-Hintergrund)
{ const ex = f => fs.existsSync(path.join(MEDIA, f)) ? '/' + f : '';
  Object.assign(DEFAULTS.vorne, { sound_brb: ex('sounds/brb.mp3') || '/sounds/pause.mp3', sound_technik: ex('sounds/technik.mp3') || '/sounds/gleich.mp3',
    brbVideo: ex('hintergrund/brb.mp4'), brbVideoQuer: ex('hintergrund/brb-quer.mp4'), technikVideo: ex('hintergrund/technik.mp4'), technikVideoQuer: ex('hintergrund/technik-quer.mp4') }); }
Object.assign(DEFAULTS.hinten, { video: '/hintergrund/party-schleife.mp4', zockVideo: '/hintergrund/zockerbude.mp4', videoQuer: '/hintergrund/party-schleife-quer.mp4', zockVideoQuer: '/hintergrund/zockerbude-quer.mp4', modusSound: '/sounds/modus.mp3', musik: '/musik/party-schleife-1.mp3' });
// Kanäle (Profile): ein Programm, umschaltbar in Verwaltung und Steuerung; jeder Kanal hat eigene Einstellungen
// Michaels eigene Kanäle mit ihren Texten; jeder andere Name bekommt neutrale Texte (app/kanaele.mjs)
const BEKANNT = {
  michamodus: { name: 'MichaModus', vorne: { logoBild: fs.existsSync(path.join(MEDIA, 'logo', 'michamodus.png')) ? '/logo/michamodus.png' : '' }, hinten: {}, aktion: { titel: 'MichaModus · Steuerung' } },
  '3dbymicha': { name: '3dbymicha',
    vorne: { bannerText: '3dbymicha', szeneEnde: 'Danke & bis bald! | Folg 3dbymicha – 3D-Druck, Textil & Werbetassen', logoBild: fs.existsSync(path.join(MEDIA, 'logo', '3dbymicha.png')) ? '/logo/3dbymicha.png' : '', slogans: ['Werde Teil von 3dbymicha!', '3D-Druck · Textilveredelung · Werbetassen', 'Dein Motiv auf Shirt, Tasse oder als 3D-Druck 👕☕', 'Live aus der Druckwerkstatt 🖨️', 'Folgen & zusehen, wie es entsteht',
      'Like-Herzen an – wir drucken weiter!', 'Hier wird gedruckt, getüftelt & gelacht 😄', 'Wünsch dir ein Modell im Chat 💬', 'Jede Rose zählt 🌹', 'Neu hier? Sag Hallo 👋'].join('\n') },
    hinten: { f1Schild: '🖨️ PRINTMODUS' },
    aktion: { titel: '3dbymicha · Steuerung', modus1Name: 'Werkstatt', modus2Name: 'Printmodus', modus2Ico: '🖨️' } },
};
const PRESETS = {};   // Kennung → { name, Texte }, gefüllt aus saved.kanaele (kanaeleAnwenden)
// Seit 31.12.2026 (Wunsch Michael): jedes Profil hat alles für sich (app/profile.mjs). KANAL_TEXTE = Felder, in denen der Name vorkommt (Umbenennen, Duplizieren).
const KANAL_TEXTE = { vorne: /^(bannerText|slogans|szene(Start|Pause|Gleich|Weiter|Ende|Brb|Technik)(Spiel)?|logoBild|geschenkText|discord(Adresse|Titel|Text)|werb(Titel|Code|Text))$/, hinten: /^f[123]Schild$/, aktion: /^(titel|modus[12]Name|modus2Ico)$/ };
const istText = (k, key) => KANAL_TEXTE[k].test(key);
const nurTexte = (k, o) => Object.fromEntries(Object.entries(o || {}).filter(([key]) => istText(k, key)));
const ohneTexte = (k, o) => Object.fromEntries(Object.entries(o || {}).filter(([key]) => !istText(k, key)));
const BEREICHE = ['vorne', 'hinten', 'aktion'];
const NEUTRAL_SCHILD = { f2Schild: '📷 KAMERA 1', f3Schild: '🎥 KAMERA 2' }, kamNeutral = id => !!(id === saved.profil ? saved : (saved.pakete || {})[id] || {}).kamerasNeutral;
const defaultsFor = (profil, k) => ({ ...DEFAULTS[k], ...(k === 'hinten' && kamNeutral(profil) ? NEUTRAL_SCHILD : {}), ...nurTexte(k, (PRESETS[profil] || {})[k]) });
const zielProfil = () => saved.profile[saved.profil];   // Einstellungen speichert man immer im laufenden Profil
const SETTINGS_FILE = path.join(DATA, 'einstellungen.json');
const SECRET_FILE = path.join(DATA, 'geheim.json');
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJson = (f, v) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, f); };
// Prüfen, ob /data wirklich ein Ordner vom Server ist (Unraid-Pfad) – sonst gehen Einstellungen bei jedem Update verloren
const datenDauerhaft = process.env.LS_FEST === '1' || (() => {
  if (process.env.NODE_ENV !== 'production') return true;
  try {
    const mi = fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').map(l => l.split(' '));
    const m = mi.find(x => x[4] === path.resolve(DATA));
    if (!m) return false;
    const quelle = m[3] || '';
    // anonymes Docker-Volume liegt unter …/docker/volumes/<hash>/_data
    return !/\/volumes\/[0-9a-f]{20,}\/_data/.test(quelle);
  } catch { return true; }
})();
if (!datenDauerhaft) console.warn('ACHTUNG: ' + DATA + ' ist nicht als Ordner eingebunden – Einstellungen gehen beim Update verloren!');
let saved = readJson(SETTINGS_FILE, {});
// „Was ist neu?“: frische Installation hat nichts verpasst, ein Stand von vor der Versionsnummer sieht den ersten Eintrag
saved.neuGesehen ||= Object.keys(saved).length ? '2.8.1' : VERSION;
// Unter welchen Namen wird gestreamt? Neue Installation: noch keiner (die geführte Einrichtung fragt), KANAELE=Name1,Name2 gibt sie vor. Bestehende Daten ohne Angabe = Michaels zwei Kanäle.
if (!Array.isArray(saved.kanaele)) {
  const eigen = typeof saved.eigenerKanal === 'string' ? saved.eigenerKanal : '';
  if (eigen && !Object.hasOwn(BEKANNT, schluessel(eigen))) saved.kanaele = [eigen];
  else if (fs.existsSync(SETTINGS_FILE)) { saved.kanaele = ['MichaModus', '3dbymicha']; if (eigen) saved.profil ||= schluessel(eigen); }
  else saved.kanaele = process.env.KANAELE ? namenPruefen(process.env.KANAELE.split(',')).namen || [] : [];
  delete saved.eigenerKanal;
}
// Namen der zwei Kameras: Michaels Einrichtung behält Drucker und Schreibtisch, eine neue Installation fängt neutral an (umbenennen in der Bildschirm-Ansicht)
saved.kameras ||= saved.kanaele.length ? { 2: { name: 'Drucker', ico: '🖨️' }, 3: { name: 'Schreibtisch', ico: '🖥️' } } : { 2: { name: 'Kamera 1', ico: '📷' }, 3: { name: 'Kamera 2', ico: '🎥' } };
const kamName = n => saved.kameras[n].name, kamLang = n => (/kamera|cam/i.test(kamName(n)) ? kamName(n) : kamName(n) + '-Kamera');
if (kamName(2) === 'Kamera 1') saved.kamerasNeutral = true;
const GAESTE_NIE = DEFAULTS.aktion.gaesteNie;
const neueKennung = () => 'p' + crypto.randomBytes(5).toString('hex');
function kanaeleAnwenden() {
  const namen = saved.kanaele.length ? saved.kanaele : [OHNE_NAME], alt = Array.isArray(saved.profilIds) ? saved.profilIds : []; for (const id of Object.keys(PRESETS)) delete PRESETS[id];
  // Kennungen bleiben fest, egal wie ein Profil heißt; fehlt eine (alter Stand), kommt sie dazu
  saved.profilIds = namen.map((_, i) => (/^[a-z0-9]{2,20}$/.test(alt[i] || '') && alt.indexOf(alt[i]) === i ? alt[i] : (!alt.length && kennungen(namen.slice(0, 2))[i]) || neueKennung()));
  saved.profilIds.forEach((id, i) => { const n = namen[i], k = schluessel(n);
    PRESETS[id] = Object.hasOwn(BEKANNT, k) ? { ...BEKANNT[k], name: n } : { name: n, vorne: neutral(DEFAULTS.vorne, n), hinten: neutral(DEFAULTS.hinten, n), aktion: neutral(DEFAULTS.aktion, n) }; });
  DEFAULTS.aktion.gaesteNie = namen.some(n => Object.hasOwn(BEKANNT, schluessel(n))) ? GAESTE_NIE : '';
  saved.profile ||= {}; for (const p of Object.keys(PRESETS)) { saved.profile[p] ||= {}; for (const k of BEREICHE) saved.profile[p][k] ||= {}; }
}
kanaeleAnwenden();
saved.profile ||= {};
// Übernahme aus der Einzel-Kanal-Version (vor 22.11.2026 abends): alte Werte gehören zum Kanal aus KANAL
if (saved.vorne || saved.hinten || saved.aktion) {
  const alt = String(process.env.KANAL || 'michamodus').toLowerCase();
  saved.profile[alt] = { vorne: saved.vorne || {}, hinten: saved.hinten || {}, aktion: saved.aktion || {} };
  delete saved.vorne; delete saved.hinten; delete saved.aktion;
}
for (const p of Object.keys(PRESETS)) for (const k of BEREICHE) saved.profile[p][k] ||= {};
saved.profil = [saved.profil, String(process.env.KANAL || '').toLowerCase()].find(x => typeof x === 'string' && Object.hasOwn(PRESETS, x)) || saved.profilIds[0];
saved.lumia ||= { host: '', port: 39231, an: false };
// Woher kommen Alarme und Chat? Je Plattform genau eine Quelle, damit nichts doppelt kommt.
const WAHL = { tiktok: ['lumia', 'tikfinity'], twitch: ['lumia', 'direkt', 'streamerbot'], youtube: ['lumia', 'streamerbot'] };
saved.alarmquellen = { tiktok: 'lumia', twitch: 'lumia', youtube: 'lumia', ...(saved.alarmquellen || {}) };
saved.streamerbot = { host: '127.0.0.1', port: 8080, ...(saved.streamerbot || {}) };
saved.tikfinity = { host: '127.0.0.1', port: 21213, ...(saved.tikfinity || {}) };
// Musik-Bibliothek (medien/musik, erzeugt mit fal.ai / ElevenLabs Music) – „standard“ = Musik aus den Hintergrund-Einstellungen
const MUSIK = [
  { id: 'standard', name: 'Party (Standard)', datei: '' }, { id: 'hype', name: 'EDM Hype', datei: '/musik/hype.mp3' }, { id: 'funk', name: 'Funky Groove', datei: '/musik/funk.mp3' },
  { id: 'chill', name: 'Lo-Fi Chill', datei: '/musik/chill.mp3' }, { id: 'lofi', name: 'Lo-Fi Talk (Loft)', datei: '/musik/lofi.mp3' }, { id: 'fantasy', name: 'Fantasy-Abenteuer', datei: '/musik/fantasy.mp3' }, { id: 'space', name: 'Weltraum', datei: '/musik/space.mp3' },
  { id: 'synthwave', name: 'Synthwave Retro', datei: '/musik/synthwave.mp3' }, { id: 'chiptune', name: '8-Bit Jump & Run', datei: '/musik/chiptune.mp3' },
  { id: 'mittelalter', name: 'Mittelalter-Dorf', datei: '/musik/mittelalter.mp3' }, { id: 'mystisch', name: 'Mystisch', datei: '/musik/mystisch.mp3' }, { id: 'weihnachten', name: '🎄 Weihnachten', datei: '/musik/weihnachten.mp3' },
  { id: 'silvester', name: '🎆 Silvester-Party', datei: '/musik/silvester.mp3' }, { id: 'neujahr', name: '🥂 Neujahr (nach Mitternacht)', datei: '/musik/neujahr.mp3' },
].filter(x => !x.datei || fs.existsSync(path.join(MEDIA, x.datei)));
// Playlist je Genre: <genre>.mp3 + <genre>-2.mp3, -3.mp3 … (alles, was im Medienordner liegt)
for (const x of MUSIK) {
  x.dateien = x.datei ? [x.datei] : [];
  // Party (Standard): Titel aus den Einstellungen + weitere Party-Titel /musik/party-2.mp3 … als Playlist
  if (!x.datei) { x.zusatz = []; for (let i = 2; i <= 30; i++) { const f = `/musik/party-${i}.mp3`; if (fs.existsSync(path.join(MEDIA, f))) x.zusatz.push(f); } continue; }
  const base = x.datei.replace(/\.mp3$/, '');
  for (let i = 2; i <= 30; i++) { const f = `${base}-${i}.mp3`; if (fs.existsSync(path.join(MEDIA, f))) x.dateien.push(f); }
}
// Selbst erzeugte Titel als eigene Playlist, nur solange es welche gibt
function eigeneMusik() {
  const l = ((saved.ki || {}).liste || []).filter(x => x.art === 'musik' && x.an && x.datei).map(x => x.datei), i = MUSIK.findIndex(x => x.id === 'eigene');
  if (!l.length) { if (i >= 0) MUSIK.splice(i, 1); } else if (i >= 0) MUSIK[i].dateien = l; else MUSIK.push({ id: 'eigene', name: 'Eigene Musik', datei: l[0], dateien: l });
}
eigeneMusik();
// Hintergrund-Geräusche (Atmo) per Tablet: an/aus + Lautstärke (null = Wert aus den Hintergrund-Einstellungen)
// Vorgabe-Spiele (22.11.2026): werden einmalig ergänzt, gelöschte kommen nicht wieder
const SPIEL_VORGABEN = [
  ['wow-forever', 'WoW Forever', 'wow-forever', 'fantasy'], ['star-citizen', 'Star Citizen', 'star-citizen', 'space'], ['skerrion', 'Skerrion', 'skerrion', 'mystisch'],
  ['retro', 'Retro-Games', 'retro', 'synthwave'], ['rpg', 'RPG (allgemein)', 'rpg', 'fantasy'], ['scifi', 'Sci-Fi (allgemein)', 'scifi', 'space'],
  ['jumprun', 'Jump & Run', 'jumprun', 'chiptune'], ['pagonia', 'Pioneers of Pagonia', 'aufbau', 'mittelalter'], ['siedler4', 'Die Siedler 4', 'aufbau', 'mittelalter'],
  ['aufbau-strategie', 'Aufbau & Strategie', 'strategie', 'mittelalter'], ['talk', 'Talk-Runde', 'talk', 'lofi', true], ['weihnachten', '🎄 Weihnachts-Stream', 'weihnachten', 'weihnachten', true], ['silvester', '🎆 Silvester', 'silvester', 'silvester', true], ['werkstatt', '🖨️ 3D-Druck-Werkstatt', '/hintergrund/werkstatt', 'chill'], ['party-buehne', '🎉 Party-Bühne', '/hintergrund/party-schleife', '', true], ['zockerbude', '🎮 Zockerbude', '/hintergrund/zockerbude', ''],
];
// Kategorien für „Was läuft gerade“ (Reihenfolge = Reihenfolge am Tablet; eigene können im Studio dazukommen)
const KAT_STANDARD = [{ id: 'spiele', name: 'Spiele', ico: '🎮' }, { id: 'talk', name: 'Talk', ico: '💬' }, { id: 'werkstatt', name: 'Werkstatt', ico: '🛠️' }, { id: 'party', name: 'Party', ico: '🎉' }, { id: 'specials', name: 'Specials & Feiertage', ico: '🎄' }];
const KAT_VORGABE = { talk: 'talk', werkstatt: 'werkstatt', 'party-buehne': 'party', weihnachten: 'specials', silvester: 'specials' };
// Alles, was ein Profil mindestens braucht. Läuft beim Start und nach jedem Profilwechsel: ein neues Profil bekommt hier alle Vorgaben, ein ruhendes neue Hintergründe aus Updates.
function grundstock() {
  saved.kameras ||= { 2: { name: 'Kamera 1', ico: '📷' }, 3: { name: 'Kamera 2', ico: '🎥' } }; if (saved.kameras[2].name === 'Kamera 1') saved.kamerasNeutral = true;
  saved.modus ||= 'party'; saved.lagen = { hoch: {}, quer: {}, ...(saved.lagen || {}) }; saved.auftritt = { hoch: {}, quer: {}, ...(saved.auftritt || {}) };   // Bildschirm-Ansicht
  if (!Array.isArray(saved.szenenLagen)) saved.szenenLagen = [];
  saved.spiele ||= [{ id: 'standard', name: 'Allgemein', video: '', videoQuer: '', szene: '' }];
  saved.musik ||= { titel: 'standard', lautstaerke: null, vonSpiel: false }; saved.atmo ||= { an: null, lautstaerke: null };
  saved.tts ||= { stimme: '', stimmeName: '', modell: 'eleven_multilingual_v2', stabil: 50, aehnlich: 75 };
  saved.ziel ||= { werte: {}, stufen: {}, letzt: 0, aus: null }; saved.ziel.werte ||= {}; saved.ziel.stufen ||= {};
  for (const k of Object.keys(saved.ziel.stufen)) if (!k.includes(':')) { saved.ziel.stufen['hoch:' + k] ??= saved.ziel.stufen[k]; delete saved.ziel.stufen[k]; }   // früher ein Ziel für beide Formate
  saved.top ||= { letzt: 0, nutzer: {} }; saved.rang ||= { an: false }; saved.discord ||= { an: true }; saved.werbung = WB.laden(saved.werbung); saved.chatTag ||= { letzt: 0, erster: '', gesehen: [] };
  saved.likes ||= leererLikeStand(); saved.zuMarken ||= leererMarkenStand(); saved.glas = { ...leeresGlas(), ...(saved.glas || {}) };
  saved.rad ||= { liste: [] };                 // gezogene Aufgaben (Tablet/Mod-Ansicht: abhaken)
  saved.silvester = { uhr: null, gefeiert: 0, danke: 0, ...(saved.silvester || {}) };   // uhr: null = zusammen mit dem Silvester-Look, true/false = von Hand
  // Fenster (1 = Spiel, 2 und 3 = Kameras) per Knopf erzwingen: true/false, null = wie im Studio eingestellt („Fenster zeigen“)
  saved.fenster ||= { 1: saved.fensterAus ? false : null, 2: null }; delete saved.fensterAus; saved.fenster[3] ??= null; saved.zwang ||= { chat: null, streamprint: null };
  saved.hue = { an: false, live: true, ip: '', lampen: [], helligkeit: 100, uebergang: 4, alerts: true, likes: true, szenen: true, grund: {}, effekte: {}, spots: {}, ...(saved.hue || {}) };
  for (const g of Object.values(saved.hue.grund)) for (const m of ['party', 'zocken']) if (typeof (g || {})[m] === 'string') g[m] = { effekt: 'farbe', farbe1: g[m], farbe2: g[m] };   // alte Einzelfarbe
  saved.hue.grund.alle ||= saved.hue.grund.michamodus || {};
  saved.anlaesse ||= {};
  if (!Array.isArray(saved.kategorien) || !saved.kategorien.length) saved.kategorien = KAT_STANDARD.map(k => ({ ...k }));
  saved.spieleVorgaben ||= [];
  for (const [id, name, bild, musik, ohneFenster] of SPIEL_VORGABEN) {
    if (saved.spieleVorgaben.includes(id)) continue;
    saved.spieleVorgaben.push(id);
    if (saved.spiele.some(x => x.id === id)) continue;
    const basis = bild.startsWith('/') ? bild : `/hintergrund/spiele/${bild}`, v = `${basis}.mp4`, q = `${basis}-quer.mp4`;
    saved.spiele.push({ id, name, kategorie: KAT_VORGABE[id] || (ohneFenster ? 'talk' : 'spiele'), video: fs.existsSync(path.join(MEDIA, v)) ? v : '', videoQuer: fs.existsSync(path.join(MEDIA, q)) ? q : '', szene: '', musik, ohneFenster: !!ohneFenster,
      ...(id === 'talk' ? { start: 'Talk-Runde startet gleich! | Hol dir einen Kaffee und quatsch mit', ende: 'Danke für die Talk-Runde! | Bis zum nächsten Mal' } : {}),
      ...(id === 'weihnachten' ? { start: 'Weihnachts-Stream startet gleich! | Kakao holen & reinkuscheln 🎄', ende: 'Frohe Weihnachten! | Danke, dass ihr da wart ❤️', jingle: '/sounds/weihnachten.mp3' } : {}),
      ...(id === 'silvester' ? { start: 'Silvester-Party startet gleich! | Gläser raus, Raketen bereit 🎆', ende: 'Frohes neues Jahr! | Danke, dass ihr mit mir gefeiert habt 🥂', jingle: '/sounds/silv-troete.mp3' } : {}) });
  }
  // Vorgabe-Videos, die erst später ins Image kamen (z. B. Talk-Runde), nachtragen, solange das Spiel noch keins hat
  for (const [id, , bild] of SPIEL_VORGABEN) {
    const sp = saved.spiele.find(x => x.id === id); if (!sp) continue;
    const basis = bild.startsWith('/') ? bild : `/hintergrund/spiele/${bild}`, v = `${basis}.mp4`, q = `${basis}-quer.mp4`;
    if (!sp.video && fs.existsSync(path.join(MEDIA, v))) sp.video = v;
    if (!sp.videoQuer && fs.existsSync(path.join(MEDIA, q))) sp.videoQuer = q;
  }
  // Bestehende Einträge ohne Kategorie einsortieren
  for (const sp of saved.spiele) if (!sp.kategorie || !saved.kategorien.some(k => k.id === sp.kategorie)) sp.kategorie = KAT_VORGABE[sp.id] || (sp.ohneFenster ? 'talk' : 'spiele');
  saved.spiel ||= '';
  // 27.11.2026: Modus entfällt in der Bedienung – es läuft immer ein Hintergrund aus „Was läuft gerade“ (intern Modus „zocken“)
  if (saved.modus !== 'zocken' || !saved.spiele.some(x => x.id === saved.spiel)) { saved.modus = 'zocken'; if (!saved.spiele.some(x => x.id === saved.spiel)) saved.spiel = (saved.spiele.find(x => x.id === 'party-buehne') || saved.spiele[0] || {}).id || ''; }
  saved.favoriten ||= ['wow-forever', 'talk', 'werkstatt', 'party-buehne', 'zockerbude', 'weihnachten'].filter(id => saved.spiele.some(x => x.id === id));
}
grundstock();
saved.obs ||= { host: '', port: 4455, an: false, szeneZocken: '', szeneParty: '', folgen: true, steuern: true };
// 23.11.2026: Modus 2 heißt bei 3dbymicha „Printmodus“ (alte gespeicherte Standardwerte umstellen)
{ const p3 = saved.profile && saved.profile['3dbymicha'];
  if (p3) { if (p3.aktion && p3.aktion.modus2Name === 'Zockmodus') p3.aktion.modus2Name = 'Printmodus'; if (p3.hinten && p3.hinten.f1Schild === '🎮 ZOCKMODUS') p3.hinten.f1Schild = '🖨️ PRINTMODUS'; } }
// 23.11.2026: Talk-Runde bekommt die neue Lo-Fi-Talk-Playlist (nur wenn noch die alte Vorgabe „chill“ eingestellt ist)
for (const sp of saved.spiele || []) if (sp.id === 'talk' && sp.musik === 'chill') sp.musik = 'lofi';
// 26.11.2026: 3dbymicha macht auch Textilveredelung + Werbetassen → Slogans ergänzen (einmalig, nur wenn noch nicht drin)
{ const v = saved.profile && saved.profile['3dbymicha'] && saved.profile['3dbymicha'].vorne;
  if (!saved.profilStand && v && typeof v.slogans === 'string' && !/werbetass/i.test(v.slogans)) v.slogans = ['3D-Druck · Textilveredelung · Werbetassen', 'Dein Motiv auf Shirt, Tasse oder als 3D-Druck 👕☕', v.slogans].join('\n'); }
// 26.11.2026: Ende-Ansage nannte bei 3dbymicha „MichaModus“ → gespeicherte Texte anderer Kanäle auf den Kanalnamen umstellen
if (!saved.profilStand) for (const [p, pr] of Object.entries(saved.profile || {})) { const v = pr && pr.vorne; if (p !== 'michamodus' && v) for (const k of Object.keys(v)) if (/^szene/.test(k) && typeof v[k] === 'string') v[k] = v[k].replace(/MichaModus/g, '{KANAL}'); }
// 25.12.2026: Ansagen haben jetzt mehrere Varianten (je Zeile eine) → gespeicherte alte Standardsätze durch die neuen ersetzen, eigene Texte bleiben
{ const ALT = {"ttsGeschenk": "Danke {NAME} für {ANZAHL} {GESCHENK}!",
    "ttsFolgen": "Danke fürs Folgen, {NAME}!",
    "ttsTeilen": "Danke fürs Teilen, {NAME}!",
    "ttsSuperfan": "{NAME} ist jetzt Superfan – vielen Dank!",
    "ttsSub": "Danke für dein Abo, {NAME}!",
    "ttsPrime": "Danke für dein Prime-Abo, {NAME}!",
    "ttsResub": "Danke {NAME}, schon {MONATE} Monate dabei!",
    "ttsGiftsub": "Wahnsinn, {NAME} verschenkt {ANZAHL} Subs – danke!",
    "ttsBits": "Danke {NAME} für {ANZAHL} Bits!",
    "ttsRaid": "Danke für den Raid, {NAME}! Willkommen an alle {ZUSCHAUER} Raider!",
    "ttsYtAbo": "Danke fürs Abonnieren, {NAME}!",
    "ttsYtMitglied": "Willkommen als Mitglied, {NAME} – danke!",
    "ttsYtGeschenk": "Wahnsinn, {NAME} verschenkt {ANZAHL} Mitgliedschaften – danke!",
    "ttsYtSuperchat": "Danke {NAME} für den Super Chat!"};
  for (const pr of Object.values(saved.profile || {})) if (pr && pr.vorne) for (const [k, t] of Object.entries(ALT)) if (pr.vorne[k] === t) delete pr.vorne[k]; }
// Slogan-Korrektur 22.11.2026: MichaModus = Gaming & Spaß, Drucken gehört zu 3dbymicha
if (!saved.profilStand) for (const p of Object.keys(saved.profile)) { const v = saved.profile[p].vorne; if (v && typeof v.slogans === 'string') v.slogans = v.slogans.replace('Hier wird gedruckt, gelacht & gefeiert', p === '3dbymicha' ? 'Hier wird gedruckt, getüftelt & gelacht 😄' : 'Hier wird gezockt, gelacht & gefeiert 🎮'); }
let secret = readJson(SECRET_FILE, {});
// Sprachausgabe (ElevenLabs): Schlüssel nur in geheim.json, Stimme/Modell in den Einstellungen, fertige Sätze im Zwischenspeicher /data/tts
const TTS_BASE = process.env.NODE_ENV !== 'production' && process.env.TTS_BASE ? process.env.TTS_BASE : 'https://api.elevenlabs.io';
const ttsLaufend = new Map(); let ttsMinute = 0, ttsZaehler = 0;
// ElevenLabs-Fehler verständlich machen (z. B. fehlende Berechtigung beim API-Schlüssel statt pauschal „ungültig“)
async function elFehler(r) {
  let d = {}; try { d = JSON.parse(await r.text()); } catch {}
  const det = d.detail || {}, st = String(det.status || det.code || ''), msg = String(det.message || (typeof d.detail === 'string' ? d.detail : '') || '');
  if (/missing_permissions/.test(st) || /permission/i.test(msg)) {
    const perm = (msg.match(/permission[s]?\s+([a-z_]+)/i) || [])[1] || '';
    return 'ElevenLabs: Dem API-Schlüssel fehlt eine Berechtigung' + (perm ? ' („' + perm + '“)' : '') + '. In ElevenLabs unter Developers → API Keys beim Schlüssel „Text to Speech“ und „Voices: Lesen“ erlauben (oder „Uneingeschränkt“).';
  }
  if (/invalid_api_key|unauthorized/i.test(st) || r.status === 401) return 'ElevenLabs: Schlüssel wird nicht akzeptiert (' + (st || r.status) + (msg ? ': ' + msg.slice(0, 120) : '') + '). Bitte neu kopieren – ohne Leerzeichen.';
  if (/quota|credits/i.test(st + msg)) return 'ElevenLabs: Kontingent/Zeichen aufgebraucht (' + msg.slice(0, 120) + ')';
  return 'ElevenLabs ' + r.status + (st ? ' ' + st : '') + (msg ? ': ' + msg.slice(0, 160) : '');
}
const ttsText = t => String(t || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
// Zwischenspeicher klein halten: höchstens 500 Sätze
function ttsAufraeumen() {
  const alle = fs.readdirSync(TTS_DIR).filter(f => /\.(mp3|wav)$/.test(f)).map(f => ({ f, t: fs.statSync(path.join(TTS_DIR, f)).mtimeMs })).sort((a, b) => a.t - b.t);
  for (const x of alle.slice(0, Math.max(0, alle.length - 500))) fs.rm(path.join(TTS_DIR, x.f), () => {});
}
async function tts(text) {
  text = ttsText(text);
  if (!text) throw Object.assign(new Error('Kein Text'), { code: 400 });
  if (!secret.elevenlabsKey || !saved.tts.stimme) throw Object.assign(new Error('ElevenLabs ist nicht eingerichtet'), { code: 409 });
  const t = saved.tts, hash = crypto.createHash('sha256').update([t.stimme, t.modell, t.stabil, t.aehnlich, text].join('|')).digest('hex').slice(0, 32);
  const file = path.join(TTS_DIR, hash + '.mp3'), url = '/tts/' + hash + '.mp3';
  if (fs.existsSync(file)) return url;
  if (ttsLaufend.has(hash)) return ttsLaufend.get(hash);
  const min = Math.floor(Date.now() / 60000); if (min !== ttsMinute) { ttsMinute = min; ttsZaehler = 0; }
  if (++ttsZaehler > 40) throw Object.assign(new Error('Zu viele ElevenLabs-Ansagen pro Minute'), { code: 429 });
  const job = (async () => {
    const r = await fetch(`${TTS_BASE}/v1/text-to-speech/${encodeURIComponent(t.stimme)}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': secret.elevenlabsKey, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: t.modell || 'eleven_multilingual_v2', voice_settings: { stability: (Number(t.stabil) || 50) / 100, similarity_boost: (Number(t.aehnlich) || 75) / 100 } }),
      signal: AbortSignal.timeout(8000) });   // länger warten lohnt nicht – dann spricht die Notfall-Stimme
    if (!r.ok) throw Object.assign(new Error(await elFehler(r)), { code: 502 });
    const buf = Buffer.from(await r.arrayBuffer()); if (buf.length < 200) throw Object.assign(new Error('ElevenLabs hat keinen Ton geliefert'), { code: 502 });
    fs.writeFileSync(file + '.tmp', buf); fs.renameSync(file + '.tmp', file); ttsAufraeumen();
    return url;
  })().finally(() => ttsLaufend.delete(hash));
  ttsLaufend.set(hash, job); return job;
}
async function ttsLokal(text) {
  text = ttsText(text); if (!text) throw Object.assign(new Error('Kein Text'), { code: 400 });
  const hash = crypto.createHash('sha256').update('lokal|thorsten-medium|' + text).digest('hex').slice(0, 32), file = path.join(TTS_DIR, hash + '.wav'), url = '/tts/' + hash + '.wav';
  if (fs.existsSync(file)) return url;
  if (ttsLaufend.has(hash)) return ttsLaufend.get(hash);
  const job = (async () => { const b = await lokalSprechen(text); fs.writeFileSync(file + '.tmp', b); fs.renameSync(file + '.tmp', file); ttsAufraeumen(); return url; })()
    .catch(e => { throw Object.assign(e, { code: e.code || 503 }); }).finally(() => ttsLaufend.delete(hash));
  ttsLaufend.set(hash, job); return job;
}
// art 'lokal' = kostenlose Stimme (kleine Alarme); sonst ElevenLabs, bei jedem Fehler springt die lokale Stimme ein
let ttsHinweis = 0, elPauseBis = 0;
async function sprich(text, art) {
  if (art === 'lokal' && saved.tts.lokal !== false && lokalDa()) try { return { url: await ttsLokal(text), stimme: 'lokal' }; } catch (e) { if (e.code === 400) throw e; }
  let fehler;
  if (Date.now() >= elPauseBis) try { return { url: await tts(text), stimme: 'elevenlabs' }; } catch (e) { if (e.code === 400) throw e; fehler = e; if (e.code !== 409 && e.code !== 429) elPauseBis = Date.now() + 30000; }   // Ausfall: 30 s nicht erneut warten
  if (saved.tts.lokal === false || !lokalDa()) throw fehler || Object.assign(new Error('Sprachausgabe gerade nicht erreichbar'), { code: 502 });
  const url = await ttsLokal(text);
  if (fehler && Date.now() - ttsHinweis > 300000) { ttsHinweis = Date.now(); remember({ art: 'fehler', quelle: 'sprache', text: 'Notfall-Stimme spricht – ' + fehler.message }); }
  return { url, stimme: 'lokal', notfall: true, fehler: fehler ? fehler.message : '' };
}
const cur = () => saved.profile[saved.profil];
// 27.11.2026: Seit „Kanäle unterscheiden sich nur in Texten“ gelten Nicht-Text-Einstellungen nur noch aus MichaModus.
// Was früher in einem anderen Kanal eingestellt wurde (z. B. Drucker-/Schreibtischfenster bei 3dbymicha), lag noch dort, wurde aber ignoriert → einmalig übernehmen.
// Fehlt der Wert bei MichaModus: übernehmen. Beide gesetzt: Kameras (f2*/f3*) vom anderen Kanal, alles andere bleibt MichaModus. Ersetzte Werte → saved.kanalUebernahmeSicherung.
if (!saved.kanalUebernahme1 && !saved.profilStand) {
  const ziel = saved.profile.michamodus, sicherung = {}, uebernommen = [];
  for (const p of Object.keys(saved.profile)) {
    if (p === 'michamodus') continue;
    for (const k of BEREICHE) {
      for (const [key, v] of Object.entries(ohneTexte(k, saved.profile[p][k]))) {
        ziel[k] ||= {};
        const hat = Object.prototype.hasOwnProperty.call(ziel[k], key);
        if (!hat || (/^f[23]/.test(key) && ziel[k][key] !== v)) {
          if (hat) (sicherung[k] ||= {})[key] = ziel[k][key];
          ziel[k][key] = v; uebernommen.push(p + '/' + k + '.' + key);
        }
      }
    }
  }
  saved.kanalUebernahme1 = new Date().toISOString();
  if (Object.keys(sicherung).length) saved.kanalUebernahmeSicherung = sicherung;
  if (uebernommen.length) console.log('Einstellungen aus anderen Kanälen übernommen:', uebernommen.length, uebernommen.slice(0, 40).join(', '));
  saved.kanalUebernahmeListe = uebernommen.slice(0, 200);
}
// 25.12.2026: neue Like-Animationen mit Musik – wer die alte Vorgabe unverändert gespeichert hatte, bekommt die neue
if (saved.profile.michamodus) { const v = saved.profile.michamodus.vorne; if (v && typeof v.likeStufen === 'string' && v.likeStufen.replace(/\s/g, '') === '100=herz,fingerherz,daumenhoch250=teamherz,handherzen,lebkuchenherz500=herzregen,liebdich,konfetti1000=kanone,torjubel,partyalarm2000=feuerwerk,fanfare,einhorn5000=sportwagen,motorrad,zug7500=privatjet,wal,shuttle10000=galaxie,falke,interstellar12500=rosanebel,shuttle,feuerwerk15000=loewe,galaxie,interstellar17500=universum,loewe,rosanebel20000=universum,loewe,galaxie') delete v.likeStufen; }
// 27.12.2026: Schilder haben je Format eine eigene Lage. Was bisher für beide galt, einmal für quer übernehmen, damit sich nichts verschiebt.
if (!saved.schildQuer && !saved.profilStand) {
  const z = saved.profile.michamodus.hinten || {};
  for (const n of [1, 2, 3]) for (const k of ['SchildPos', 'SchildX', 'SchildY']) if (z['f' + n + k] !== undefined && z['f' + n + 'Q' + k] === undefined) z['f' + n + 'Q' + k] = z['f' + n + k];
  saved.schildQuer = true;
}
// 31.12.2026: Profile getrennt. Jedes vorhandene bekommt einmalig genau den Stand, der bisher für es galt (gemeinsame Werte + eigene Texte) → im Bild ändert sich nichts.
if (!saved.profilStand) {
  if (!PROBE && fs.existsSync(SETTINGS_FILE)) try { fs.copyFileSync(SETTINGS_FILE, path.join(DATA, 'einstellungen-vor-profilen.json')); } catch (e) { console.error('Kopie vor der Trennung:', e.message); }
  const gemeinsam = structuredClone(saved.profile.michamodus || {}), a = gemeinsam.aktion || {};
  if (a.silvesterAn === false) saved.anlaesse.silvester = 'aus'; if (a.weihnachtAn === false) saved.anlaesse.weihnachten = 'aus'; delete a.silvesterAn; delete a.weihnachtAn;
  saved.pakete = {};
  for (const id of saved.profilIds) { const eigen = saved.profile[id] || {}; saved.profile[id] = Object.fromEntries(BEREICHE.map(k => [k, structuredClone(id === 'michamodus' ? gemeinsam[k] || {} : { ...ohneTexte(k, gemeinsam[k]), ...nurTexte(k, eigen[k]) })]));
    if (id !== saved.profil) saved.pakete[id] = ohneZaehler(packen(saved)); }
  saved.profilStand = 2;
}
saved.pakete ||= {}; if (!Array.isArray(saved.profilKorb)) saved.profilKorb = [];
// Welche Anlässe sind offen? Zwischengespeichert, damit sich mitten im Stream durch das Datum nichts schließt (anlassPruefen)
let anlassOffen = offene(saved.anlaesse);
const anlassAn = id => anlassOffen[id] !== false, anlassZu = () => geschlossen(anlassOffen);
const settingsFor = (k, profil = saved.profil) => { const w = { ...defaultsFor(profil, k), ...((saved.profile[profil] || {})[k] || {}) }; if (k === 'vorne' && !anlassAn('weihnachten')) w.weihnachtAlerts = 'aus'; return w; };
const profilListe = () => saved.profilIds.map(id => ({ id, name: PRESETS[id].name }));
const saveSettings = () => writeJson(SETTINGS_FILE, saved);
if (saved.kanalUebernahmeListe && !saved.kanalUebernahmeGespeichert) { saved.kanalUebernahmeGespeichert = true; saveSettings(); }
const quellenListe = () => [...clients].filter(c => c.role === 'vorne' || c.role === 'hinten').map(c => ({ rolle: c.role, format: c.format, pfad: c.pfad, groesse: c.groesse }));
function broadcastAll() { for (const k of BEREICHE) broadcast('settings', { bereich: k, werte: settingsFor(k) }, [k]); fensterMelden(); broadcast('ziel', zielInfo(), ['vorne', 'aktion', 'studio']); silvTakt(); }

// ---------- Live-Verteilung (SSE) ----------
const clients = new Set();
function broadcast(type, data, roles) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) if (c.role !== 'deck' && (!roles || roles.includes(c.role))) c.res.write(msg);
  if (clients.size && !DECK_EGAL.includes(type) && (!roles || roles.includes('aktion'))) deckMelden();   // Stream Deck bekommt nur einen kleinen Gesamtstand
}
const DECK_EGAL = ['chat', 'letzte', 'gaeste', 'log', 'deck', 'alert', 'aktion', 'rad', 'reihe'];
setInterval(() => { for (const c of clients) c.res.write('event: puls\ndata: 1\n\n'); }, Number(process.env.NODE_ENV !== 'production' && process.env.PULS_MS) || 15000);   // echtes Ereignis: die Seiten merken so eine tote Verbindung
const log = [];
function remember(entry) { log.unshift({ at: new Date().toISOString(), ...entry }); log.length = Math.min(log.length, 50); broadcast('log', log[0], ['studio']); }

// YouTube über Lumia: Art aus dem Alert-Schlüssel (tolerant, genaue Lumia-Namen noch ungeprüft) – gleiche Regel wie im Overlay
function ytArt(a) {
  const k = String(a || '').toLowerCase(); if (!k.startsWith('youtube-')) return '';
  const r = k.slice(8); if (/^session|goal|^like|^view/.test(r)) return '';   // Summen-Alarme von Lumia (sessionMembers …) sind keine einzelnen Ereignisse
  if (/^gifts?$/.test(r)) return 'jewels';
  if (/gift/.test(r) && /member|sponsor|mitglied/.test(r)) return 'geschenk';
  if (/member|sponsor|mitglied/.test(r)) return 'mitglied';
  if (/supersticker|sticker/.test(r)) return 'sticker';
  if (/superchat|super-chat/.test(r)) return 'superchat';
  if (/subscri|abo/.test(r)) return 'abo';
  return '';
}
const ytBetrag = (s, d) => Number(s.amount) || Number(d.value) || (s.amountMicros ? Number(s.amountMicros) / 1e6 : 0) || Number(String(s.amountDisplayString || s.displayAmount || '').replace(/[^0-9,.]/g, '').replace(',', '.')) || 0;
// StreamPrint: Lumia-Ereignis in dessen /event-Format übersetzen
function toStreamPrint(a) {
  const s = a.extraSettings || {}, d = a.dynamic || {}, n = (x, y = 0) => Number(x) || y;
  const base = { user: s.displayname || s.username || '', avatar: s.avatar || '', text: s.message || '', hide_amount: true };
  const map = {
    'tiktok-gift': () => ({ event: 'gift', platform: 'tiktok', diamonds: n(s.coins, n(s.diamonds, 1)) * n(s.giftAmount, 1), gift_name: s.giftName, gift_id: String(s.giftId || ''), count: n(s.giftAmount, 1), icon: s.giftPictureUrl || s.contentImage || '' }),
    'tiktok-follower': () => ({ event: 'follow', platform: 'tiktok' }),
    'tiktok-subscriber': () => ({ event: 'sub', platform: 'tiktok' }),
    'twitch-follower': () => ({ event: 'follow', platform: 'twitch' }),
    'twitch-bits': () => ({ event: 'bits', platform: 'twitch', bits: n(s.amount, n(d.value)) }),
    'twitch-subscriber': () => ({ event: 'sub', platform: 'twitch', months: n(s.subMonths, 1), sub_tier: /3000/.test(s.subPlan) ? 3 : /2000/.test(s.subPlan) ? 2 : 1, prime: /prime/i.test(String(s.subPlan)) }),
    'twitch-giftSubscription': () => ({ event: 'subgift', platform: 'twitch', gifts: n(s.giftAmount, n(s.amount, 1)) }),
    'twitch-raid': () => ({ event: 'raid', platform: 'twitch', viewers: n(s.viewers, n(s.amount)) }),
  };
  const yt = ytArt(a.alert);
  if (yt && yt !== 'jewels') return { ...base, platform: 'youtube', ...(yt === 'abo' ? { event: 'follow' } : yt === 'mitglied' ? { event: 'sub', months: n(s.months, 1) } : yt === 'geschenk' ? { event: 'subgift', gifts: n(s.giftAmount, n(s.amount, 1)) }
    : { event: 'tip', amount: ytBetrag(s, d), currency: String(s.currency || 'EUR'), hide_amount: false }) };
  return map[a.alert] ? { ...base, ...map[a.alert]() } : null;
}
function forwardStreamPrint(a, source) {
  const v = settingsFor('vorne');
  if (!v.spWeiterleiten || !/^https?:\/\//.test(v.spEventUrl || '')) return;
  const ev = toStreamPrint(a); if (!ev) return;
  if (source === 'test') ev._demo = true; // Testereignisse nie auf Papier
  fetch(v.spEventUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ev), signal: AbortSignal.timeout(4000) })
    .catch(e => remember({ art: 'fehler', quelle: 'streamprint', text: 'StreamPrint nicht erreichbar: ' + (e.message || e) }));
}
// ---------- Chat (gemischt aus allen Plattformen, die Lumia liefert) ----------
const chatLog = [];
const PLATTFORMEN = ['tiktok', 'twitch', 'youtube', 'kick', 'facebook', 'trovo'];
function chatIn(e, quelle) {
  const d = e.data || {}, x = d.extraSettings || d;
  if (d.shouldRemove || x.shouldRemove) { broadcast('chat', { entfernen: String(d.shouldRemove || x.shouldRemove) }, ['vorne', 'aktion']); const i = chatLog.findIndex(c => c.id === String(d.shouldRemove || x.shouldRemove)); if (i >= 0) chatLog.splice(i, 1); return; }
  const plattform = String(e.origin || x.platform || x.origin || '').toLowerCase();
  const text = String(x.message ?? x.text ?? d.message ?? '').slice(0, 300);
  const name = String(x.displayname || x.displayName || x.username || d.username || '').slice(0, 40);
  if (!text || !name) return;
  const m = { id: String(x.id || x.messageId || d.id || crypto.randomBytes(6).toString('hex')).slice(0, 80), plattform: PLATTFORMEN.includes(plattform) ? plattform : (plattform || 'chat'),
    name, text, avatar: /^https?:\/\//.test(x.avatar || '') ? String(x.avatar).slice(0, 400) : '', farbe: /^#[0-9a-f]{3,8}$/i.test(x.userColor || '') ? x.userColor : '', quelle, at: Date.now() };
  if (x.username) m.login = String(x.username).slice(0, 60); if (modAusgeblendet(m.plattform, m.login, m.name)) m.aus = true;
  chatLog.push(m); if (chatLog.length > 200) chatLog.shift();
  broadcast('chat', m, m.aus ? ['studio', 'aktion'] : ['vorne', 'studio', 'aktion']); if (m.aus) return;
  if (quelle !== 'test') pfMerken(m.plattform);
  gastMelden({ plattform: m.plattform, login: x.username || name, name, test: quelle === 'test' }, 'chat');
  chatExtras(m);
}
// ---------- Moderation: Twitch + YouTube über deren eigene Schnittstelle (mod.mjs), für alle Kanäle „im Stream ausblenden“ ----------
saved.modAus ||= []; saved.modLog ||= [];
const modName = t => String(t || '').normalize('NFKC').trim().toLowerCase().replace(/^@/, '');
const modAusgeblendet = (pf, ...namen) => !!pf && saved.modAus.some(x => x.plattform === pf && namen.some(n => n && x.wer.includes(modName(n))));
const modSpeichern = () => writeJson(SECRET_FILE, secret);
const modPin = pinSchutz(secret, modSpeichern);
const mod = moderation({ geheim: secret, speichern: modSpeichern, profil: () => saved.profil, melden: () => kontoPruefen(), protokoll: t => remember({ art: 'info', quelle: 'moderation', text: '⚠️ ' + t }),
  basen: process.env.NODE_ENV !== 'production' && process.env.MOD_TEST_BASIS ? { twAuth: process.env.MOD_TEST_BASIS + '/twauth', twApi: process.env.MOD_TEST_BASIS + '/twapi', gAuth: process.env.MOD_TEST_BASIS + '/gauth', ytApi: process.env.MOD_TEST_BASIS + '/ytapi' } : {} });
setTimeout(() => mod.pflegen(), 5000); setInterval(() => mod.pflegen(), 3600e3);
// Anderer Kanal (Profil gewechselt oder neu angemeldet): Nachrichten des alten raus, sonst träfe ein Bann den falschen Kanal
const kontoLetzt = {};
function kontoPruefen() {
  for (const p of ['twitch', 'youtube']) { const id = (mod[p].g() || {}).nutzer; if (!id) continue; if (kontoLetzt[p] && kontoLetzt[p] !== id) { chatEntfernen(c => c.plattform === p); if (p === 'twitch') mod.chatVergessen(); delete ankunft[p]; ankunftYt = 0; } kontoLetzt[p] = id; }
  modMelden(); twitchPruefen(); td.pruefen();
}
setTimeout(() => { for (const p of ['twitch', 'youtube']) kontoLetzt[p] ||= (mod[p].g() || {}).nutzer; }, 0);
// Ohne geöffnete Sitzung nur, was die Knöpfe zum Anzeigen brauchen
const modInfo = frei => ({ pinDa: modPin.da(), frei, deck: !!secret.deckHash, twitch: mod.twitch.daten().status === 'verbunden', youtube: mod.youtube.daten().status === 'verbunden', steuern: mod.kannSteuern(), lesen: mod.kannLesen(), ...(frei ? { konten: { twitch: mod.twitch.ansicht(), youtube: mod.youtube.ansicht() }, profil: (PRESETS[saved.profil] || {}).name || '', mehrere: saved.kanaele.length > 1, regeln: mod.regeln(), log: saved.modLog.map(({ id, konto, ...x }) => x), aus: saved.modAus.map(({ nr, plattform, name }) => ({ nr, plattform, name })) } : {}) });
const modMelden = () => broadcast('mod', {}, ['studio', 'aktion']);   // nur „es hat sich etwas geändert“, die Seite holt sich den Stand mit ihrer Sitzung
function chatEntfernen(passt) { for (let i = chatLog.length - 1; i >= 0; i--) if (passt(chatLog[i])) broadcast('chat', { entfernen: chatLog.splice(i, 1)[0].id }, ['vorne', 'studio', 'aktion']); }
const selbePerson = m => c => c.plattform === m.plattform && (m.login && c.login ? modName(c.login) === modName(m.login) : modName(c.name) === modName(m.name));
function modProtokoll(m, was, undo) { saved.modLog.unshift({ nr: crypto.randomBytes(6).toString('hex'), at: Date.now(), plattform: m.plattform, name: m.name, was, undo: !!undo, ...(undo ? { id: undo.id, konto: undo.konto, kanal: undo.kanal } : {}) }); saved.modLog.length = Math.min(saved.modLog.length, 50); saveSettings(); modMelden(); }
const modLaeuft = new Set();
async function modAktion(b) {
  const art = String(b.art || ''), key = art + '|' + (b.nachricht || b.nr || b.regel || ''); if (modLaeuft.has(key)) throw new ModFehler('Läuft schon'); modLaeuft.add(key);
  try {
    if (['loeschen', 'auszeit', 'bann', 'ausblenden'].includes(art)) {
      const m = chatLog.find(c => c.id === b.nachricht); if (!m) throw new ModFehler('Diese Nachricht ist nicht mehr da');
      if (m.quelle === 'test' && art !== 'ausblenden') { if (art === 'loeschen') chatEntfernen(c => c === m); throw new ModFehler('Das ist nur eine Test-Nachricht, bei der Plattform gibt es sie nicht'); }
      if (art === 'ausblenden') { if (!modAusgeblendet(m.plattform, m.login, m.name)) { saved.modAus.unshift({ nr: crypto.randomBytes(6).toString('hex'), plattform: m.plattform, name: m.name, wer: [...new Set([modName(m.login), modName(m.name)].filter(Boolean))] }); saved.modAus.length = Math.min(saved.modAus.length, 500); }
        chatEntfernen(selbePerson(m)); modProtokoll(m, 'im Stream ausgeblendet'); return m.name + ' ist im Stream ausgeblendet'; }
      if (art === 'loeschen') { await mod.loeschen(m); chatEntfernen(c => c === m); modProtokoll(m, 'Nachricht gelöscht'); return 'Nachricht gelöscht'; }
      const sek = art === 'bann' ? 0 : Number(b.sekunden); if (art === 'auszeit' && !DAUERN.includes(sek)) throw new ModFehler('Unbekannte Dauer');
      const undo = await mod.sperren(m, sek); chatEntfernen(selbePerson(m)); const was = sek ? 'Auszeit ' + (sek === 3600 ? '1 Stunde' : sek / 60 + ' min') : 'gebannt'; modProtokoll(m, was, undo); return m.name + ': ' + was;
    }
    if (art === 'aufheben') { const z = saved.modLog.find(x => x.nr === b.nr && x.undo); if (!z) throw new ModFehler('Das lässt sich nicht mehr aufheben'); await mod.aufheben(z); z.undo = false; z.was += ' (aufgehoben)'; saveSettings(); modMelden(); return z.name + ' darf wieder schreiben'; }
    if (art === 'einblenden') { const i = saved.modAus.findIndex(x => x.nr === b.nr); if (i < 0) throw new ModFehler('Steht nicht mehr in der Liste'); const [z] = saved.modAus.splice(i, 1); saveSettings(); modMelden(); return z.name + ' ist wieder zu sehen'; }
    if (art === 'regel') { await mod.regel(String(b.regel), b.an === true); modMelden(); return ({ langsam: 'Langsamer Chat', follower: 'Nur Follower', emotes: 'Nur Emotes', schild: 'Schutzschild' })[b.regel] + (b.an === true ? ' an' : ' aus'); }
    if (art === 'leeren') { await mod.leeren(); chatEntfernen(c => c.plattform === 'twitch'); modProtokoll({ plattform: 'twitch', name: 'Ganzer Chat' }, 'geleert'); return 'Twitch-Chat geleert'; }
    if (art === 'titel') {   // Twitch und YouTube einzeln: scheitert einer, steht das dabei, der andere gilt trotzdem
      const gutes = [], schlecht = []; for (const [an, name, tun] of [[b.twitch, 'Twitch', () => mod.titelSetzen({ titel: b.titel, spiel: b.spiel })], [b.youtube, 'YouTube', () => mod.ytTitel(b.titel)]]) if (an === true) try { await tun(); gutes.push(name); } catch (e) { if (!(e instanceof ModFehler)) throw e; schlecht.push(name + ': ' + e.message); }
      if (!gutes.length) throw new ModFehler(schlecht.join(' · ') || 'Bitte Twitch oder YouTube ankreuzen'); return 'Titel geändert auf ' + gutes.join(' und ') + (schlecht.length ? ' · ⚠ ' + schlecht.join(' · ') : ''); }
    if (art === 'umfrage') { await mod.umfrage(b); return 'Umfrage läuft auf Twitch'; }
    if (art === 'raid') { const w = kurz(b.login, 30).trim(); await mod.raid(w); return 'Raid zu ' + w + ' gestartet. Bei Twitch zählt jetzt der Countdown.'; }
    if (art === 'raid-ab') { await mod.raidAb(); return 'Raid abgebrochen'; }
    if (art === 'marker') { await mod.marker(b.text); return 'Marker gesetzt'; }
    if (art === 'shoutout' && b.login) { const w = kurz(b.login, 30).trim(); await mod.shoutout(w); return 'Shoutout für ' + w; }
    if (art === 'shoutout') { const e = letzte.find(x => x.id === b.nr && x.raid); if (!e) throw new ModFehler('Dieser Raid ist nicht mehr da'); if (e.test) throw new ModFehler('Das war nur ein Test-Raid'); await mod.shoutout(e.raid); return 'Shoutout für ' + e.name; }
    throw new ModFehler('Unbekannte Aktion');
  } finally { modLaeuft.delete(key); }
}
async function modApi(p, req, res) {
  const frei = modPin.frei(req), b = req.method === 'POST' ? JSON.parse((await body(req, 20000)).toString() || '{}') : {}, cookie = c => res.setHeader('set-cookie', c);
  try {
    if (p === '/api/mod' && req.method === 'GET') { if (frei && new URL(req.url, 'http://x').searchParams.get('regeln') === '1') await mod.regelnLaden().catch(() => {}); return json(res, 200, modInfo(frei)); }
    if (req.method !== 'POST') return json(res, 404, { fehler: 'Unbekannt' });
    if (p === '/api/mod/pin') { cookie(await modPin.pruefen(b.pin)); return json(res, 200, { ok: true }); }
    if (p === '/api/mod/pin-setzen') { if (modPin.da() && !frei) return json(res, 401, { fehler: 'Bitte erst die bisherige PIN eingeben' }); cookie(await modPin.setzen(b.pin)); modMelden(); return json(res, 200, { ok: true }); }
    // PIN vergessen: löscht PIN und beide Anmeldungen. Danach kommt niemand an Twitch/YouTube, bis neu angemeldet wird.
    if (p === '/api/mod/zuruecksetzen') { mod.twitch.alleTrennen(); mod.youtube.alleTrennen(); delete secret.mod; delete secret.deckHash; modSpeichern(); modPin.alleAus(); modMelden(); return json(res, 200, { ok: true }); }
    if (!frei && !(p === '/api/mod/aktion' && deckFrei(req, b))) return json(res, 401, { fehler: 'PIN fehlt' });
    if (p === '/api/mod/deck') { let code = ''; if (b.an === true) { code = crypto.randomBytes(32).toString('base64url'); secret.deckHash = deckHash(code); } else delete secret.deckHash; modSpeichern(); modMelden(); return json(res, 200, { ok: true, code }); }   // der Code wird genau einmal gezeigt
    const k = b.dienst === 'twitch' ? mod.twitch : b.dienst === 'youtube' ? mod.youtube : null;
    if (p === '/api/mod/verbinden' && k) { await k.verbinden(b.clientId, b.clientSecret, b.eigen === true && saved.kanaele.length > 1); return json(res, 200, { ok: true }); }
    if (p === '/api/mod/trennen' && k) { k.trennen(); return json(res, 200, { ok: true }); }
    if (p === '/api/mod/aktion') return json(res, 200, { ok: true, text: await modAktion(b) });
    if (p === '/api/mod/titel') return json(res, 200, { ok: true, ...(await mod.titel()), steuern: mod.kannSteuern() });
    if (p === '/api/mod/spiele') return json(res, 200, { ok: true, liste: await mod.spieleSuchen(b.text) });
    return json(res, 404, { fehler: 'Unbekannt' });
  } catch (e) { if (!(e instanceof ModFehler)) { console.error('Moderation:', e.message); return json(res, 500, { fehler: 'Das hat nicht geklappt' }); } return json(res, 400, { fehler: e.message }); }
}
// Wand-Monitor im Hintergrund: die letzten Unterstützer (Follows, Geschenke, Subs, Bits, Raids …)
// bleibt den ganzen Stream erhalten (auch über Neustart/Update), neuer Stream = nach mehr als `monPauseStd` (6) Stunden ohne Ereignis
const letzte = Array.isArray(saved.letzte) ? saved.letzte : [];
const streamPause = () => (Number(settingsFor('hinten').monPauseStd) || 6) * 3600e3;
const monitorListe = () => letzte.filter(e => e.at > (saved.monLeer || 0));   // „leeren“ blendet nur aus, Ereignisliste und Statistik bleiben
function monitorEintrag(a, source) {
  const s = a.extraSettings || {}, d = a.dynamic || {}, n = x => Number(x) || 0;
  const name = String(s.displayname || s.username || '').slice(0, 40), al = a.alert;
  const tw = al.startsWith('twitch-'), yt = ytArt(al), plan = String(s.subPlan || s.tier || '');
  let icon = '', text = '';
  if (al === 'tiktok-gift') { const m = n(s.giftAmount) || 1; icon = symbol(s.giftName); text = (m > 1 ? m + '× ' : '') + (s.giftName || 'Geschenk'); }
  else if (al === 'tiktok-follower' || al === 'twitch-follower') { icon = '➕'; text = 'folgt jetzt'; }
  else if (al === 'tiktok-share') { icon = '🔁'; text = 'hat das Live geteilt'; }
  else if (al === 'tiktok-superFan') { icon = '⭐'; text = 'ist jetzt Superfan'; }
  else if (al === 'tiktok-treasureChest') { icon = '💰'; text = 'öffnet eine Schatzkiste'; }
  else if (al === 'twitch-subscriber') { icon = '💜'; const mo = n(s.subMonths || d.subMonths); text = /prime/i.test(plan) ? 'abonniert mit Prime' : mo > 1 ? mo + ' Monate Abo' : 'abonniert'; }
  else if (al === 'twitch-giftSubscription') { icon = '🎁'; text = 'verschenkt ' + (n(s.giftAmount || s.amount || d.value) || 1) + ' Sub(s)'; }
  else if (al === 'twitch-bits') { icon = '💎'; text = (n(s.amount || d.value) || 1) + ' Bits'; }
  else if (al === 'twitch-raid') { icon = '🚀'; text = 'Raid mit ' + (n(s.viewers || s.amount || d.value) || 1); }
  else if (al === 'twitch-hypetrainStarted') { icon = '🚂'; text = 'Hype Train gestartet'; }
  else if (al === 'mm-like-stufe') { icon = '❤️'; text = n(s.stufe).toLocaleString('de-DE') + ' Likes'; }
  else if (al === 'mm-community') { icon = '🏆'; text = 'zusammen ' + n(s.stufe).toLocaleString('de-DE') + ' Likes'; }
  else if (al === 'mm-zuschauer') { icon = '👀'; text = 'über ' + n(s.stufe).toLocaleString('de-DE') + ' Zuschauer ' + (s.kanal === 'gesamt' ? 'zusammen' : 'auf ' + ({ tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' }[s.kanal] || 'TikTok')); }
  else if (al === 'twitch-points') { icon = '🔮'; text = 'Kanalpunkte: ' + (s.rewardTitle || s.title || d.name || 'eingelöst'); }
  else if (al === 'twitch-watchStreak') { icon = '🔥'; text = 'Zuschau-Serie ' + (n(s.streak || s.streak_count || d.value) || ''); }
  else if (yt === 'jewels') { icon = '💎'; text = s.giftName || 'YouTube-Geschenk'; }
  else if (yt === 'abo') { icon = '🔔'; text = 'hat abonniert'; }
  else if (yt === 'mitglied') { icon = '💎'; text = 'ist jetzt Mitglied'; }
  else if (yt === 'geschenk') { icon = '🎁'; text = 'verschenkt ' + (n(s.giftAmount || s.amount || d.value) || 1) + ' Mitgliedschaft(en)'; }
  else if (yt === 'superchat' || yt === 'sticker') { icon = yt === 'sticker' ? '💟' : '💬'; const b = ytBetrag(s, d); text = (yt === 'sticker' ? 'Super Sticker' : 'Super Chat') + (b ? ' ' + b.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' ' + (String(s.currency || 'EUR') === 'EUR' ? '€' : s.currency) : ''); }
  else return;
  if (!name && !al.startsWith('twitch-hypetrain') && al !== 'mm-community' && al !== 'mm-zuschauer') return;
  if (letzte.length && Date.now() - letzte[0].at > streamPause()) letzte.length = 0; // neuer Stream → neue Liste
  letzte.unshift({ id: crypto.randomBytes(4).toString('hex'), at: Date.now(), plattform: al === 'mm-zuschauer' ? (ZU_KANAELE.includes(s.kanal) ? s.kanal : 'alle') : tw ? 'twitch' : yt ? 'youtube' : 'tiktok', icon, name: name || (al === 'mm-community' || al === 'mm-zuschauer' ? 'Ihr alle' : 'Hype Train'), text: String(text).slice(0, 60), test: source === 'test', ...(al === 'twitch-raid' ? { raid: String(s.username || name).slice(0, 40) } : {}), gross: bonGroesse(a, s, d, yt), ...(yt === 'superchat' && s.message ? { nachricht: String(s.message).slice(0, 120) } : {}) });
  letzte.length = Math.min(letzte.length, 50);
  saved.letzte = letzte; saveSettings();
  broadcast('letzte', letzte, ['aktion']); broadcast('letzte', monitorListe(), ['hinten']);
  broadcast('extra', { typ: 'bon', bon: letzte[0] }, ['vorne']);
}
// Zettelgröße im eingebauten Bondrucker: 1 klein … 4 riesig, nach Wert
function bonGroesse(a, s, d, yt) {
  const al = a.alert, n = Number(s.amount || d.value) || 0, stufe = (w, [b, c, e]) => (w >= e ? 4 : w >= c ? 3 : w >= b ? 2 : 1);
  if (al === 'tiktok-gift') return stufe((Number(s.coins) || Number(s.value) || 1) * (Number(s.giftAmount) || 1), [10, 100, 1000]);
  if (al === 'twitch-bits') return stufe(n, [50, 100, 1000]);
  if (al === 'mm-like-stufe') return stufe(Number(s.stufe) || 0, [500, 2000, 10000]);
  if (al === 'mm-zuschauer') return stufe(Number(s.stufe) || 0, [10, 50, 100]);
  if (yt === 'superchat' || yt === 'sticker') return stufe(ytBetrag(s, d), [2, 5, 50]);
  if (al === 'twitch-raid' || al === 'mm-community') return 4;
  return /subscri|gift|member|sponsor|superFan|treasure/i.test(al) && yt !== 'abo' ? 3 : 1;
}
// ---------- TikTok-Geschenke: Übersicht im Studio ----------
// Startliste bekannter Münz-Geschenke (Münzwerte ungefähr – TikTok ändert sie ab und zu). Was im Live wirklich ankommt, wird zusätzlich gemerkt.
const GESCHENK_KATALOG = [['Rose', 1], ['TikTok', 1], ['GG', 1], ['Ice Cream Cone', 1], ['Heart Me', 1], ['Thumbs Up', 1], ['Finger Heart', 5], ['Panda', 5],
  ['Friendship Necklace', 10], ['Heart', 10], ['Rosa', 10], ['Perfume', 20], ['Love Bang', 25], ['Doughnut', 30], ['Love you', 49], ['Cap', 99], ['Paper Crane', 99],
  ['Hat and Mustache', 99], ['Mic', 99], ['Gingerbread Heart', 99], ['Hand Hearts', 100], ['Confetti', 100], ['Sunglasses', 199], ['Corgi', 299], ['Coral', 499],
  ['Money Gun', 500], ['Baby Chicks', 500], ['Swan', 699], ['Train', 899], ['Galaxy', 1000], ['Fireworks', 1088], ['Gift Box', 1999], ['Whale diving', 2150],
  ['Motorcycle', 2988], ['Private Jet', 4888], ['Unicorn Fantasy', 5000], ['Sports Car', 7000], ['Interstellar', 10000], ['Falcon', 10999], ['Rosa Nebula', 15000],
  ['TikTok Shuttle', 20000], ['Lion', 29999], ['Universe', 34999]];
saved.geschenke ||= {};
const geschenkKey = n => String(n || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60);
// Originalbild des Geschenks: aus dem Alarm, sonst das zuletzt gesehene (Feldname bei Lumia ungeprüft, darum mehrere)
const geschenkBildRoh = s => { const f = [s.giftPictureUrl, s.giftPicture, s.giftImage, s.giftIcon, s.image, s.contentImage].find(x => typeof x === 'string' && /^https:\/\//.test(x)); return f && f.length <= 500 ? f : ''; };
const geschenkBild = (s = {}) => { const k = geschenkKey(s.giftName); return geschenkBildRoh(s) || (Object.hasOwn(saved.geschenke, k) && saved.geschenke[k].bild) || ''; };
function geschenkGesehen(a, source) {
  if (a.alert !== 'tiktok-gift' || source === 'test') return;
  const s = a.extraSettings || {}, k = geschenkKey(s.giftName); if (!k) return;
  const g = saved.geschenke[k] ||= { name: String(s.giftName).slice(0, 60), anzahl: 0 };
  const m = Number(s.coins) || Number(s.value) || 0; if (m > 0) g.muenzen = m;
  const bild = geschenkBildRoh(s);
  if (bild) g.bild = bild;
  g.anzahl++; g.zuletzt = Date.now();
  const keys = Object.keys(saved.geschenke); if (keys.length > 500) { keys.sort((x, y) => (saved.geschenke[x].zuletzt || 0) - (saved.geschenke[y].zuletzt || 0)); delete saved.geschenke[keys[0]]; }
  saveSettings(); broadcast('geschenke', geschenkListe(), ['studio']);
}
function geschenkListe() {
  const m = new Map(GESCHENK_KATALOG.map(([name, muenzen]) => [geschenkKey(name), { name, muenzen, katalog: true, anzahl: 0 }]));
  for (const [k, g] of Object.entries(saved.geschenke)) m.set(k, { ...(m.get(k) || {}), ...g, muenzen: g.muenzen || (m.get(k) || {}).muenzen || 0, gesehen: true });
  return [...m.values()].sort((a, b) => (a.muenzen || 0) - (b.muenzen || 0) || a.name.localeCompare(b.name));
}

// ---------- Tagesziel-Balken: zählt im laufenden Stream. Hochkant (TikTok) und quer (Twitch) haben je ein eigenes Ziel ----------
const ZIEL_ARTEN = { likes: ['Likes', 'tiktok'], 'tt-follower': ['Follower', 'tiktok'], muenzen: ['Münzen', 'tiktok'], geschenke: ['Geschenke', 'tiktok'], teilen: ['Teilungen', 'tiktok'],
  'tw-abos': ['Abos', 'twitch'], 'tw-bits': ['Bits', 'twitch'], 'tw-follower': ['Follower', 'twitch'], 'yt-abos': ['Abos', 'youtube'], 'yt-mitglieder': ['Mitglieder', 'youtube'], 'yt-superchat': ['€ Super Chat', 'youtube'], follower: ['Follower', ''] };
const ZIEL_ROLLEN = ['vorne', 'aktion', 'studio'];
let zielSpeichern = null;
const zielMerken = () => { clearTimeout(zielSpeichern); zielSpeichern = setTimeout(saveSettings, 3000); };
const zielAn = () => (saved.ziel.aus === null || saved.ziel.aus === undefined ? settingsFor('vorne').zielAn !== false : !saved.ziel.aus);
// Alle Ziele eines Formats: das erste immer, dazu bis zu vier weitere (jede Art nur einmal)
function zielCfgs(f) {
  const v = settingsFor('vorne'), q = f === 'quer' ? 'Q' : '', l = [zielCfg(f)];
  for (let i = 2; i <= 5; i++) { const art = v['ziel' + q + i + 'Art']; if (Object.hasOwn(ZIEL_ARTEN, art) && !l.some(x => x.art === art)) l.push({ art, schritt: Math.max(1, Math.round(Number(v['ziel' + q + i + 'Wert']) || 1)), weiter: l[0].weiter }); }
  return l;
}
function zielCfg(f) {
  const v = settingsFor('vorne'), q = f === 'quer' ? 'Q' : '', art = v['ziel' + q + 'Art'];
  return { art: Object.hasOwn(ZIEL_ARTEN, art) ? art : q ? 'tw-abos' : 'likes', schritt: Math.max(1, Math.round(Number(v['ziel' + q + 'Wert']) || (q ? 10 : 10000))), weiter: v['ziel' + q + 'Weiter'] !== 'aus' };
}
// Neuer Stream (länger als die Monitor-Pause nichts los) → Zähler von vorn
function zielNeuerStream() { if (saved.ziel.letzt && Date.now() - saved.ziel.letzt > streamPause()) { saved.ziel.werte = {}; saved.ziel.stufen = {}; saved.ziel.letzt = 0; } }
const zielFormat = f => { const liste = zielCfgs(f).map(c => zielEins(f, c)); return { ...liste[0], liste, wechsel: Math.max(5, Math.min(300, Number(settingsFor('vorne')[f === 'quer' ? 'zielQWechsel' : 'zielWechsel']) || 15)) }; };
function zielEins(f, c) {
  const [einheit, plattform] = ZIEL_ARTEN[c.art], wert = Math.max(0, Math.floor((saved.ziel.werte[c.art] || 0) + 1e-6)), stufe = saved.ziel.stufen[f + ':' + c.art] || 0;
  return { an: zielAn(), art: c.art, einheit, plattform, wert, ziel: c.weiter ? c.schritt * (stufe + 1) : c.schritt, vorher: c.weiter ? c.schritt * stufe : 0, stufe, geschafft: !c.weiter && stufe > 0 };
}
function zielInfo() { zielNeuerStream(); return { an: zielAn(), hoch: zielFormat('hoch'), quer: zielFormat('quer') }; }
function zielAddieren(add) {
  zielNeuerStream();
  let geaendert = false;
  for (const [k, v] of Object.entries(add)) { if (!(v > 0) || !Object.hasOwn(ZIEL_ARTEN, k)) continue; saved.ziel.werte[k] = (saved.ziel.werte[k] || 0) + v; geaendert = true; }
  if (geaendert) zielPruefen();
}
function zielPruefen() {
  const feiern = [];
  for (const f of ['hoch', 'quer']) for (const [i, c] of zielCfgs(f).entries()) {
    const k = f + ':' + c.art, wert = (saved.ziel.werte[c.art] || 0) + 1e-6; let stufe = saved.ziel.stufen[k] || 0;
    if (c.weiter) { const neu = Math.floor(wert / c.schritt); if (neu > stufe) { stufe = neu; feiern.push([f, i, c.schritt * neu]); } }
    else if (!stufe && wert >= c.schritt) { stufe = 1; feiern.push([f, i, c.schritt]); }
    if (stufe) saved.ziel.stufen[k] = stufe;
  }
  saved.ziel.letzt = Date.now(); zielMerken();
  const vv = settingsFor('vorne'), info = zielInfo();
  for (const [f, i, feier] of feiern) {
    const z = info[f].liste[i]; z.feier = feier; if (z.art === 'likes' && vv.communityAn !== false && feier % communitySchritt(vv) === 0) z.ohneAnim = true;   // feiert schon der Community-Alarm
    remember({ art: 'aktion', quelle: 'ziel', text: '🎯 Tagesziel geschafft (' + (f === 'hoch' ? 'hochkant' : 'quer') + '): ' + feier.toLocaleString('de-DE') + ' ' + z.einheit + ({ tiktok: ' auf TikTok', twitch: ' auf Twitch', youtube: ' auf YouTube' }[z.plattform] || '') });
  }
  broadcast('ziel', info, ZIEL_ROLLEN);
}
let zielGeschenkt = { n: 0, at: 0 };   // eben verschenkte Abos: meldet Lumia sie zusätzlich einzeln, zählen sie nicht doppelt
function zielZaehlen(a, source) {
  if (source === 'test') return;   // Test-Knöpfe zählen nicht (Test im Studio: „+10 % (Test)“)
  const s = a.extraSettings || {}, d = a.dynamic || {}, n = x => Number(x) || 0, al = a.alert, yt = ytArt(al);
  if (al === 'tiktok-like') return zielAddieren({ likes: a.likes ? a.likes.neu : n(s.amount || d.value) || 1 });
  if (al === 'tiktok-totalLikes') {   // Gesamtzahl des Lives: nur übernehmen, wenn größer als unser Zähler
    const t = n(s.totalLikeCount || s.amount || d.value); if (t > (saved.ziel.werte.likes || 0)) { saved.ziel.werte.likes = t; zielPruefen(); } return;
  }
  if (al === 'tiktok-follower' || al === 'twitch-follower' || yt === 'abo') return zielAddieren({ follower: 1, [yt ? 'yt-abos' : al === 'twitch-follower' ? 'tw-follower' : 'tt-follower']: 1 });
  if (al === 'twitch-bits') return zielAddieren({ 'tw-bits': n(s.amount || d.value) || 1 });
  if (al === 'twitch-giftSubscription') { const m = n(s.giftAmount || s.amount || d.value) || 1; zielGeschenkt = { n: m, at: Date.now() }; return zielAddieren({ 'tw-abos': m }); }
  if (al === 'twitch-subscriber') { if (d.isGift && zielGeschenkt.n > 0 && Date.now() - zielGeschenkt.at < 60000) { zielGeschenkt.n--; return; } return zielAddieren({ 'tw-abos': 1 }); }
  if (yt === 'mitglied') return zielAddieren({ 'yt-mitglieder': 1 });
  if (yt === 'geschenk') return zielAddieren({ 'yt-mitglieder': n(s.giftAmount || s.amount || d.value) || 1 });
  if (yt === 'superchat' || yt === 'sticker') return zielAddieren({ 'yt-superchat': ytBetrag(s, d) });
  if (al === 'tiktok-share') return zielAddieren({ teilen: 1 });
  if (al === 'tiktok-gift') { const m = n(s.giftAmount) || 1; return zielAddieren({ geschenke: m, muenzen: (n(s.coins) || n(s.value) || 1) * m }); }
}

// ---------- Top-Unterstützer des Streams (Abspann bei der Ende-Ansage) ----------
// Punkte: TikTok-Münzen 1:1, Twitch-Bits 1:1, Sub 500, Geschenk-Sub 500 je Stück, Raid 10 je Zuschauer, YouTube-Mitglied 500, Super Chat 100 je €/$,
// Follow/Teilen/Superfan je ein paar Punkte, Likes 1 je 100. Test-Ereignisse zählen mit, fliegen aber beim ersten echten Ereignis wieder raus.
let topSpeichern = null, bestenTimer = null;
// Längere Zeiträume (heute, 7/30 Tage, Monat, insgesamt) liegen in einer eigenen Datei; Test-Ereignisse kommen dort nie hinein
const BESTEN_FILE = path.join(DATA, 'bestenliste.json'), bestenNeu = !fs.existsSync(BESTEN_FILE), bestenRoh = readJson(BESTEN_FILE, null), besten = BL.laden(bestenRoh);
// ruhende Profile liegen in derselben Datei; vor der Trennung gab es nur eine Liste → jedes Profil fängt mit ihr an
const bestenRuhe = Object.fromEntries(saved.profilIds.filter(id => id !== saved.profil).map(id => [id, BL.laden(((bestenRoh || {}).profile || {})[id] || (bestenRoh && !bestenRoh.profile ? bestenRoh : null))]));
const bestenAlles = () => ({ ...besten, profile: bestenRuhe });
if (bestenNeu && saved.top.letzt) for (const [k, u] of Object.entries(saved.top.nutzer)) if (!u.test) BL.eintragen(besten, k, u, u, saved.top.letzt);   // laufender Stream beim ersten Start zählt mit
BL.aufraeumen(besten);
const bestenSpeichern = () => { bestenTimer ||= setTimeout(() => { bestenTimer = null; writeJson(BESTEN_FILE, bestenAlles()); }, 3000); };
if (!PROBE && bestenNeu && Object.keys(besten.gesamt).length) bestenSpeichern();
function topEintrag(a, source) {
  const s = a.extraSettings || {}, d = a.dynamic || {}, n = x => Number(x) || 0, al = String(a.alert || ''), yt = ytArt(al);
  const name = String(s.displayname || s.username || '').normalize('NFKC').slice(0, 40).trim(); if (!name) return;
  const plattform = al.startsWith('twitch-') ? 'twitch' : yt ? 'youtube' : 'tiktok', test = source === 'test';
  if (saved.top.letzt && Date.now() - saved.top.letzt > streamPause()) saved.top.nutzer = {};
  if (!test && Object.values(saved.top.nutzer).some(u => u.test)) for (const [k, u] of Object.entries(saved.top.nutzer)) if (u.test) delete saved.top.nutzer[k];
  const add = {};
  if (al === 'tiktok-gift') { const m = n(s.giftAmount) || 1; add.muenzen = (n(s.coins) || n(s.value) || 1) * m; add.punkte = add.muenzen; }
  else if (al === 'tiktok-like') { add.likes = a.likes ? a.likes.neu : n(s.likeCount) || n(s.amount) || n(d.value) || 1; add.punkte = add.likes / 100; }
  else if (al === 'tiktok-follower' || al === 'twitch-follower' || yt === 'abo') { add.follow = 1; add.punkte = 5; }
  else if (al === 'tiktok-share') { add.teilen = 1; add.punkte = 5; }
  else if (al === 'tiktok-superFan') { add.punkte = 300; add.superfan = 1; }
  else if (al === 'twitch-bits') { add.bits = n(s.amount || d.value) || 1; add.punkte = add.bits; }
  else if (al === 'twitch-subscriber') { add.subs = 1; add.punkte = 500; }
  else if (al === 'twitch-giftSubscription') { add.subs = n(s.giftAmount || s.amount || d.value) || 1; add.punkte = 500 * add.subs; }
  else if (al === 'twitch-raid') { add.raid = n(s.viewers || s.amount || d.value) || 1; add.punkte = 10 * add.raid; }
  else if (yt === 'mitglied' || yt === 'geschenk') { add.subs = yt === 'geschenk' ? n(s.giftAmount || s.amount || d.value) || 1 : 1; add.punkte = 500 * add.subs; }
  else if (yt === 'jewels') { add.punkte = n(s.jewelsAmount || s.amount) || 1; }
  else if (yt === 'superchat' || yt === 'sticker') { add.betrag = ytBetrag(s, d) || 1; add.punkte = 100 * add.betrag; }
  else return;
  const k = plattform + ':' + name.toLowerCase();
  const u = saved.top.nutzer[k] ||= { name, plattform, punkte: 0, test };
  if (/^https:\/\//.test(s.avatar || '') && String(s.avatar).length < 600) u.bild = String(s.avatar);
  for (const [x, v] of Object.entries(add)) u[x] = (u[x] || 0) + v;
  if (!test) { u.test = false; BL.eintragen(besten, k, u, add); bestenSpeichern(); }
  const keys = Object.keys(saved.top.nutzer); if (keys.length > 2000) { keys.sort((x, y) => saved.top.nutzer[x].punkte - saved.top.nutzer[y].punkte); delete saved.top.nutzer[keys[0]]; }
  saved.top.letzt = Date.now(); clearTimeout(topSpeichern); topSpeichern = setTimeout(saveSettings, 3000); rangMelden();
}
function topListe(max = 10) {
  if (saved.top.letzt && Date.now() - saved.top.letzt > streamPause()) return [];
  const z = v => Math.round(v).toLocaleString('de-DE');
  return Object.values(saved.top.nutzer).filter(u => u.punkte >= 1 && !modAusgeblendet(u.plattform, u.name)).sort((a, b) => b.punkte - a.punkte).slice(0, Math.max(1, Math.min(50, max))).map(u => ({
    name: u.name, plattform: u.plattform, punkte: Math.round(u.punkte),
    text: [u.muenzen && z(u.muenzen) + ' Münzen', u.bits && z(u.bits) + ' Bits', u.subs && z(u.subs) + (u.plattform === 'youtube' ? ' Mitgliedschaft(en)' : ' Sub(s)'), u.betrag && u.betrag.toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' € Super Chat',
      u.raid && 'Raid mit ' + z(u.raid), u.superfan && 'Superfan', u.likes && z(u.likes) + ' Likes', u.follow && 'Follow', u.teilen && 'geteilt'].filter(Boolean).slice(0, 3).join(' · ') }));
}

// ---------- Top 3 (Unterstützer, Liker, Geschenke, Bits): abwechselnd eingeblendet, Rechenlogik in rangliste.mjs ----------
function rangStand() {
  const v = settingsFor('vorne'), alt = !saved.top.letzt || Date.now() - saved.top.letzt > streamPause(), jetzt = alt ? [] : Object.values(saved.top.nutzer), n = Math.max(1, Math.min(10, Math.round(Number(v.topAnzahl)) || 3));
  const zeit = w => (Object.hasOwn(BL.ZEITEN, w) ? String(w) : 'stream'), leute = {}, von = z => (leute[z] ||= (z === 'stream' ? jetzt : [...BL.zeitraum(besten, z), ...jetzt.filter(u => u.test)]).filter(u => !modAusgeblendet(u.plattform, u.name)));
  const zh = zeit(v.topZeit), zq = zeit(v.topQZeit);
  return { an: !!saved.rang.an, hoch: ranglisten(von(zh), n, v.topKanal === 'eigen' ? ['tiktok'] : null), quer: ranglisten(von(zq), n, v.topQKanal === 'eigen' ? ['twitch', 'youtube'] : null), zeit: { hoch: BL.ZEITEN[zh], quer: BL.ZEITEN[zq] } };
}
// ---------- Discord-Einblendung: Adresse je Name (leer = die vom ersten Namen), QR-Code hier gerechnet ----------
const DISCORD_BASIS = process.env.NODE_ENV !== 'production' && process.env.DISCORD_TEST_BASIS ? process.env.DISCORD_TEST_BASIS : undefined;
const dcEinladung = { code: '', at: 0, info: null, laeuft: null };
const dcAdresse = () => discordAdresse(settingsFor('vorne').discordAdresse);   // je Kanal; leer = dieser Kanal zeigt kein Discord
function discordInfo() { const a = dcAdresse(), e = a && a.code && dcEinladung.code === a.code && dcEinladung.info && dcEinladung.info.ok ? dcEinladung.info : {}; return { an: !!saved.discord.an, text: a ? a.text : '', link: a ? a.link : '', qr: a ? qrCode(a.link) : null, name: e.name || '', mitglieder: e.mitglieder || 0, online: e.online || 0 }; }
const discordSenden = () => broadcast('extra', { typ: 'discord', stand: discordInfo() }, ['vorne']);
async function discordPruefen(frisch) {   // Einladung nachsehen: höchstens eine Anfrage gleichzeitig, sonst alle 5 min
  const a = dcAdresse(); if (!a || !a.code) return null; const alt = dcEinladung.info, gleich = dcEinladung.code === a.code;
  if (gleich && dcEinladung.laeuft) return dcEinladung.laeuft; if (gleich && Date.now() - dcEinladung.at < (frisch ? 5000 : 290000)) return alt;
  Object.assign(dcEinladung, { code: a.code, at: Date.now(), info: gleich ? alt : null });
  const lauf = einladungHolen(a.code, DISCORD_BASIS).then(i => {
    if (dcEinladung.laeuft === lauf) dcEinladung.laeuft = null; if (dcEinladung.code !== a.code) return i; if (i.ok === null && alt && gleich) return i;   // kurz nicht erreichbar: alte Zahlen behalten
    if (i.ok === false && !(alt && alt.ok === false && gleich)) remember({ art: 'fehler', quelle: 'discord', text: '⚠️ Discord ' + a.text + ': ' + i.grund }); dcEinladung.info = i; discordSenden(); return i; });
  dcEinladung.laeuft = lauf; return lauf;
}
const dcZeigt = () => !!saved.discord.an && !!dcAdresse();
if (!PROBE) { setTimeout(() => { if (dcZeigt()) discordPruefen(); }, 3000).unref(); setInterval(() => { if (dcZeigt() && [...clients].some(c => c.role === 'vorne')) discordPruefen(); }, 300000).unref(); }
// ---------- Werbung: Karte und Werbe-Browserquelle, je Profil und Format einzeln (werbung.mjs) ----------
const werbungZeigt = (art, f) => saved.werbung[art][f] && WB.inhalt(settingsFor('vorne'))[art][f];
function werbungInfo() { const i = WB.inhalt(settingsFor('vorne')), z = a => ({ hoch: saved.werbung[a].hoch && i[a].hoch, quer: saved.werbung[a].quer && i[a].quer }); return { karte: z('werbung'), quelle: z('werbequelle'), link: i.link ? i.link.text : '', qr: i.link ? qrCode(i.link.link) : null, url: i.url }; }
const werbungSenden = () => broadcast('extra', { typ: 'werbung', stand: werbungInfo() }, ['vorne']);
const werbungSicht = () => { const i = WB.inhalt(settingsFor('vorne')), o = {}; for (const a of Object.keys(WB.ARTEN)) for (const f of ['hoch', 'quer']) { o[a + ':' + f] = saved.werbung[a][f] && i[a][f]; o[a + ':' + f + ':da'] = i[a][f]; } o['werbung:link'] = !!i.link; o['werbung:qr'] = !!(i.link && qrCode(i.link.link)); return o; };
let rangTimer = null, rangLetzt = '';
function rangSenden(immer) { const st = rangStand(), t = JSON.stringify(st); if (!immer && t === rangLetzt) return; rangLetzt = t; broadcast('extra', { typ: 'top', stand: st }, ['vorne']); }
if (!PROBE) setInterval(() => { if (saved.rang.an) rangSenden(); }, 600000).unref();   // Tageswechsel: abgelaufene Tage fallen auch ohne neues Ereignis heraus
function rangMelden() { rangTimer ||= setTimeout(() => { rangTimer = null; rangSenden(); }, 1500); }   // höchstens alle 1,5 s, Likes kommen in Massen
setInterval(rangSenden, 60000).unref();   // neuer Stream → Listen leeren sich auch ohne Ereignis

// ---------- Chat-Extras: erster Chatter, Musikwunsch per Befehl ----------
const chatV = () => settingsFor('vorne');
function chatExtras(m) {
  const v = chatV(), k = m.plattform + ':' + m.name.toLowerCase();
  if (saved.chatTag.letzt && Date.now() - saved.chatTag.letzt > streamPause()) saved.chatTag = { letzt: 0, erster: '', gesehen: [] };
  saved.chatTag.letzt = Date.now();
  if (!saved.chatTag.gesehen.includes(k)) {
    const erster = !saved.chatTag.gesehen.length;
    saved.chatTag.gesehen.push(k); if (saved.chatTag.gesehen.length > 3000) saved.chatTag.gesehen.shift();
    if (erster) saved.chatTag.erster = m.name;
    saveSettings();
    if (erster && v.erstAn !== false) { broadcast('extra', { typ: 'erster', name: m.name, plattform: m.plattform, avatar: m.avatar }, ['vorne']); remember({ art: 'aktion', quelle: 'chat', text: '🥇 Erster im Chat: ' + m.name }); }
    else if (!erster && v.neuAn === true) broadcast('extra', { typ: 'neu', name: m.name, plattform: m.plattform }, ['vorne']);
  }
  wunschChat(m, v); mitmachenChat(m, v);
}
// Musikwunsch: „!musik chill“ – sofort oder als Abstimmung (jede:r eine Stimme, letzte zählt), danach Sperre
const WUNSCH_ALIAS = { party: 'standard', standard: 'standard', edm: 'hype', hype: 'hype', techno: 'hype', funk: 'funk', funky: 'funk', disco: 'funk', chill: 'chill', chillig: 'chill',
  lofi: 'lofi', 'lo-fi': 'lofi', talk: 'lofi', fantasy: 'fantasy', abenteuer: 'fantasy', space: 'space', weltraum: 'space', weltall: 'space', synthwave: 'synthwave', retro: 'synthwave',
  '8bit': 'chiptune', '8-bit': 'chiptune', chiptune: 'chiptune', jumprun: 'chiptune', mittelalter: 'mittelalter', mystisch: 'mystisch', mystic: 'mystisch', weihnachten: 'weihnachten', xmas: 'weihnachten', christmas: 'weihnachten', silvester: 'silvester', neujahr: 'silvester' };
const wunsch = { laeuft: false, ende: 0, stimmen: new Map(), timer: null, sperreBis: 0, listeBis: 0 };
const wunschErlaubt = v => { const l = String(v.wunschGenres || '').toLowerCase().split(/[\s,;]+/).filter(Boolean); return MUSIK.filter(x => (!l.length || l.includes(x.id)) && !anlassZu().musik.includes(x.id)); };
function wunschGenre(w, v) {
  const t = String(w || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]/g, '');
  if (!t) return null;
  const erlaubt = wunschErlaubt(v), id = WUNSCH_ALIAS[t] || (erlaubt.find(x => x.id === t || x.name.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(t)) || {}).id;
  return erlaubt.find(x => x.id === id) || null;
}
const wunschStand = () => { const z = {}; for (const g of wunsch.stimmen.values()) z[g] = (z[g] || 0) + 1;
  return Object.entries(z).map(([id, n]) => ({ id, name: (MUSIK.find(x => x.id === id) || {}).name || id, n })).sort((a, b) => b.n - a.n); };
function wunschChat(m, v) {
  if (v.wunschAn === false) return;
  const bef = String(v.wunschBefehl || '!musik').trim().toLowerCase(), t = m.text.trim();
  if (!t.toLowerCase().startsWith(bef) || (t.length > bef.length && t[bef.length] !== ' ')) return;
  const arg = t.slice(bef.length).trim().split(/\s+/)[0] || '';
  const jetzt = Date.now();
  if (!arg) { if (jetzt > wunsch.listeBis) { wunsch.listeBis = jetzt + 30000; broadcast('extra', { typ: 'wunschliste', befehl: bef, genres: wunschErlaubt(v).map(x => ({ id: x.id, name: x.name })), sek: 12 }, ['vorne']); } return; }
  if (saved.musik.titel === 'aus') return;   // Musik ist aus → keine Wünsche
  const g = wunschGenre(arg, v); if (!g) return;
  if (!wunsch.laeuft && jetzt < wunsch.sperreBis) return;
  if ((v.wunschModus || 'abstimmung') === 'sofort') {
    wunsch.sperreBis = jetzt + Math.max(0, Number(v.wunschSperreMin ?? 5)) * 60000;
    setMusik({ titel: g.id }, 'Musikwunsch ' + m.name);
    broadcast('extra', { typ: 'wunschergebnis', name: g.name, von: m.name }, ['vorne']); return;
  }
  if (!wunsch.laeuft) {
    wunsch.laeuft = true; wunsch.stimmen = new Map(); wunsch.ende = jetzt + Math.max(15, Math.min(300, Number(v.wunschDauer) || 45)) * 1000;
    wunsch.timer = setTimeout(wunschEnde, wunsch.ende - jetzt);
  }
  wunsch.stimmen.set(m.plattform + ':' + m.name.toLowerCase(), g.id);
  broadcast('extra', { typ: 'wunsch', befehl: bef, ende: wunsch.ende, rest: Math.round((wunsch.ende - jetzt) / 1000), stand: wunschStand(), stimmen: wunsch.stimmen.size }, ['vorne']);
}
function wunschEnde() {
  clearTimeout(wunsch.timer); if (!wunsch.laeuft) return;
  const v = chatV(), st = wunschStand(); wunsch.laeuft = false;
  wunsch.sperreBis = Date.now() + Math.max(0, Number(v.wunschSperreMin ?? 5)) * 60000;
  if (!st.length) return broadcast('extra', { typ: 'wunschaus' }, ['vorne']);
  const top = st.filter(x => x.n === st[0].n), sieger = top[Math.floor(Math.random() * top.length)];
  setMusik({ titel: sieger.id }, 'Musikwunsch (Abstimmung)');
  broadcast('extra', { typ: 'wunschergebnis', name: sieger.name, stimmen: sieger.n, gesamt: wunsch.stimmen.size }, ['vorne']);
}

// ---------- Geschenk-Effekte: Geschenk schaltet für ~30 s Schnee, Konfetti, Herzen, Sterne oder Disco frei (+ Hue) ----------
const EFFEKTE = { schnee: { ico: '❄️', name: 'Schneefall', hue: { effekt: 'funkeln', farbe1: '#bfe9ff', farbe2: '#ffffff' } },
  konfetti: { ico: '🎊', name: 'Konfetti', hue: { effekt: 'regenbogen' } }, herzen: { ico: '💗', name: 'Herzregen', hue: { effekt: 'atmen', farbe1: '#ff2e63', farbe2: '#ff9ec7' } },
  sterne: { ico: '✨', name: 'Sternenregen', hue: { effekt: 'funkeln', farbe1: '#ffd54f', farbe2: '#7c4dff' } }, disco: { ico: '🪩', name: 'Disco', hue: { effekt: 'wechsel', farbe1: '#ff00c8', farbe2: '#00e5ff' } },
  feuerwerk: { ico: '🎆', name: 'Feuerwerk', hue: { effekt: 'funkeln', farbe1: '#ff8a00', farbe2: '#ffffff' } } };
let effektLaeuft = { id: '', bis: 0 };
function effektStarten(id, info = {}) {
  const e = EFFEKTE[id]; if (!e) return false;
  const v = chatV(); if (v.effAn === false && !info.immer) return false;
  const dauer = Math.max(5, Math.min(120, info.sek || Number(v.effDauer) || 30)) * 1000, jetzt = Date.now();
  // gleicher Effekt läuft schon → verlängern; anderer → ersetzen
  const bis = (effektLaeuft.id === id && effektLaeuft.bis > jetzt ? effektLaeuft.bis : jetzt) + dauer;
  effektLaeuft = { id, bis: Math.min(bis, jetzt + 180000) };
  broadcast('extra', { typ: 'effekt', effekt: id, ms: effektLaeuft.bis - jetzt, name: info.name || '', geschenk: info.geschenk || '' }, ['vorne']);
  if (v.effHue !== false && typeof hueBereit === 'function' && hueBereit() && saved.hue.alerts !== false)
    { hueAlert = { def: { farbe1: '#ff3d7f', farbe2: '#7c4dff', hell: 100, blitz: false, ...e.hue }, start: jetzt, bis: effektLaeuft.bis, spur: [], blitz: false, kat: 'effekt' }; hueGesendet = {}; hueTick(); }
  remember({ art: 'aktion', quelle: info.name ? 'geschenk' : 'knopf', text: e.ico + ' ' + e.name + (info.name ? ' von ' + info.name : '') });
  return true;
}
function effektVonGeschenk(a) {
  if (a.alert !== 'tiktok-gift') return;
  const v = chatV(), s = a.extraSettings || {}, gn = String(s.giftName || '').toLowerCase().trim(), muenzen = (Number(s.coins) || Number(s.value) || 0) * (Number(s.giftAmount) || 1);
  let id = '';
  for (const z of String(v.effZuordnung || '').split('\n')) { const [g, e] = z.split('=').map(x => x.trim().toLowerCase()); if (g && e && g === gn && EFFEKTE[e]) { id = e; break; } }
  if (!id && Number(v.effAbMuenzen) > 0 && muenzen >= Number(v.effAbMuenzen)) { const l = Object.keys(EFFEKTE); id = l[Math.floor(Math.random() * l.length)]; }
  if (id) effektStarten(id, { name: s.displayname || s.username || '', geschenk: s.giftName || '' });
}

setTimeout(() => { if (saved.tts.lokal !== false && settingsFor('vorne').ttsAn === true) vorwaermen(); }, 8000);   // Notfall-Stimme schon laden, damit die erste Ansage nicht wartet
// ---------- Like-Stufen je Zuschauer + Community-Meilensteine ----------
let likesSpeichern = null, likeProben = 0;
function likeStand() {
  if (saved.likes.letzt && Date.now() - saved.likes.letzt > streamPause()) saved.likes = { ...leererLikeStand(), kumulativ: saved.likes.kumulativ };
  clearTimeout(likesSpeichern); likesSpeichern = setTimeout(saveSettings, 3000);
  return saved.likes;
}
const communitySchritt = v => Math.max(100, Math.round(Number(v.communitySchritt) || 10000));
function likesPruefen(a, source) {
  const s = a.extraSettings || {}, d = a.dynamic || {}, v = settingsFor('vorne');
  if (source === 'test') return;
  const st = likeStand();
  if (a.alert === 'tiktok-like') {
    // Die ersten Likes nach dem Start mit Rohwerten ins Protokoll: zeigt, was Lumia wirklich schickt
    if (likeProben < 3) { likeProben++; remember({ art: 'info', quelle: 'likes', text: 'Like-Rohwerte: ' + ['amount', 'userLikeCount', 'totalLikeCount', 'likeCount'].map(k => k + '=' + (s[k] ?? '–')).join(', ') + ', value=' + (d.value ?? '–') }); }
    const r = likeZaehlen(st, s, d.value, stufenAus(v.likeStufen));
    a.likes = { neu: r.neu, summe: r.summe };
    if (r.stufe && v.likeStufenAn !== false) setTimeout(() => fireAlert({ alert: 'mm-like-stufe', extraSettings: { username: r.name, avatar: s.avatar || '', stufe: r.stufe, summe: r.summe } }, source), 0);
  } else if (a.alert === 'tiktok-totalLikes') st.gesamt = Math.max(st.gesamt, Number(s.totalLikeCount || s.amount || d.value) || 0);
  else return;
  st.letzt = Date.now();
  const c = communityPruefen(st, communitySchritt(v));
  if (c && v.communityAn !== false) setTimeout(() => fireAlert({ alert: 'mm-community', extraSettings: { username: '', stufe: c } }, source), 0);
}

// ---------- Zuschauerliste (Mod-Ansicht): wer kommt rein, wer ist noch da ----------
// Eigene Datei /data/gaeste.json, wird nirgendwohin geschickt. TikTok: Lumia-Ereignis „Entrance“ + jede Aktion; Twitch: Chat-Mitgliedschaft direkt (anonym, nur lesen); YouTube: nur wer etwas tut.
const GAESTE_FILE = path.join(DATA, 'gaeste.json');
const gaeste = { ...leererGaesteStand(), ...(() => { try { return JSON.parse(fs.readFileSync(GAESTE_FILE, 'utf8')) || {}; } catch { return {}; } })() };
for (const g of Object.values(gaeste.jetzt)) g.fest = false;   // nach einem Neustart meldet Twitch die Anwesenden neu
let gaesteTimer = null, gaesteDatei = null, gaesteTwitch = 'aus', gaesteAktivitaet = 0, eintrittProbe = false;
const gaesteAn = () => settingsFor('aktion').gaesteAn !== false;
const gaesteInfo = () => { const v = settingsFor('aktion'); if (!gaesteAn()) return { an: false };
  return { an: true, ...gaesteAnsicht(gaeste, { pause: streamPause(), dabeiMin: Math.max(2, Math.min(180, Number(v.gaesteDabeiMin) || 15)) }), twitch: twKanaele().length ? gaesteTwitch : 'fehlt' }; };
// Kanalname aus den Einstellungen, sonst der in der Moderation angemeldete Kanal
const twKanaele = () => { const l = twitchKanaele(settingsFor('aktion').gaesteTwitch), k = mod.twitch.daten(); return mod.twitch.eigen() && k.status === 'verbunden' ? twitchKanaele(k.name) : l.length ? l : k.status === 'verbunden' ? twitchKanaele(k.name) : []; };
const gaesteSpeichern = () => { gaesteDatei ||= setTimeout(() => { gaesteDatei = null; aufraeumen(gaeste, Math.max(1, Number(settingsFor('aktion').gaesteTage) || 180)); writeJson(GAESTE_FILE, gaeste); }, 5000); };
const gaesteSenden = () => { gaesteTimer ||= setTimeout(() => { gaesteTimer = null; broadcast('gaeste', gaesteInfo(), ['aktion']); }, 700); };   // höchstens gut 1× je Sekunde
function gastMelden(e, art) {
  const v = settingsFor('aktion');
  if (!e.test && !e.fest) { const kalt = Date.now() - gaesteAktivitaet > GAESTE_WACH; gaesteAktivitaet = Date.now(); if (kalt) twitchPruefen(); }
  if (!gaesteAn()) return;
  if (gast(gaeste, e, art, { pause: streamPause(), nie: new Set([...listeAus(v.gaesteNie), ...twKanaele()]) })) { gaesteSpeichern(); gaesteSenden(); }
}
const EINTRITT = /-(entrance|join|joined|viewerjoin|memberjoin)$/i;
function gastAlarm(a, source) {
  const s = a.extraSettings || {}, al = a.alert, pf = (/^(tiktok|twitch|youtube|kick|facebook)-/.exec(al) || [])[1], name = s.displayname || s.displayName || s.username; if (!pf || !name || /-session/.test(al)) return;
  gastMelden({ plattform: pf, login: s.username || name, name, menge: a.likes ? a.likes.neu : 1, test: source === 'test' }, EINTRITT.test(al) ? 'rein' : al === 'tiktok-like' ? 'likes' : ytArt(al) === 'abo' ? 'sonst' : /gift|bits|subscri|superchat|sticker|member|jewel|sponsor/i.test(al) ? 'geschenk' : 'sonst');
}
// ---------- Zuschauerzahl je Kanal + gesamt (Tablet). Einzige Ausnahme von „nie etwas an Lumia senden“: reine Leseabfrage in zuschauer.mjs, nur mit Schalter `zuschauerAn` ----------
let zuStand = null, zuZeit = 0, zuFehler = '', zuLaeuft = false, zuLetzt = '';
const zuschauerAn = () => settingsFor('aktion').zuschauerAn === true;
const zuschauerInfo = () => ({ ...zuschauerZahlen(), ankunft: ankunftInfo() });
const zuschauerZahlen = () => { if (!zuschauerAn()) return { an: false };
  if (lumia.status !== 'verbunden' && !zuExtern().length) return { an: true, gesamt: null, kanaele: [], hinweis: saved.lumia.an || !andereQuellen() ? 'Lumia ist nicht verbunden' : 'Noch keine Zahl' };
  const frisch = zuStand && Date.now() - zuZeit < 60000; return { an: true, ...(frisch ? zuStand : { gesamt: null, kanaele: [] }), hinweis: frisch ? '' : zuFehler }; };
// Zahlen von TikFinity/Streamer.bot (kommen von selbst) mit denen von Lumia zusammenlegen
const zuFremd = {}, andereQuellen = () => Object.values(saved.alarmquellen).some(x => x !== 'lumia');
const zuExtern = () => Object.entries(zuFremd).filter(([k, x]) => saved.alarmquellen[k] !== 'lumia' && Date.now() - x.zeit < 90000).map(([plattform, x]) => ({ plattform, zahl: x.zahl }));
const zuMischen = l => { const kanaele = [...((l && l.kanaele) || []).filter(k => (saved.alarmquellen[k.plattform] || 'lumia') === 'lumia'), ...zuExtern()], da = kanaele.filter(k => k.zahl !== null); return { gesamt: da.length ? da.reduce((s, k) => s + k.zahl, 0) : null, kanaele }; };
const zuschauerSenden = () => { const i = zuschauerInfo(), t = JSON.stringify(i); if (t !== zuLetzt) { zuLetzt = t; broadcast('zuschauer', i, ['aktion']); } };
// Kommt der Stream an? Fragt die Plattformen selbst, solange OBS sendet (YouTube seltener: Tageslimit). TikTok nur über die Zahlen von Lumia/TikFinity; unbekannt = nicht anzeigen.
let ankunft = {}, ankunftYt = 0; const ANKUNFT_MS = Number(process.env.NODE_ENV !== 'production' && process.env.ANKUNFT_MS) || 60000;
async function ankunftHolen() {
  if (!obsAusgabe.stream) { ankunft = {}; ankunftYt = 0; return zuschauerSenden(); } if (![...clients].some(c => c.role === 'aktion')) return;
  if (obsAusgabe.seit && Date.now() - obsAusgabe.seit < ANKUNFT_MS) return;   // die Plattformen brauchen einen Moment
  const pr = saved.profil, tL = await mod.live('twitch'); if (pr !== saved.profil) return; ankunft.twitch = tL; if (Date.now() - ankunftYt > 3 * ANKUNFT_MS) { ankunftYt = Date.now(); const yL = await mod.live('youtube'); if (pr !== saved.profil) return; ankunft.youtube = yL; }
  zuschauerSenden();
}
setInterval(() => ankunftHolen().catch(() => {}), ANKUNFT_MS);
const ankunftInfo = () => (obsAusgabe.stream ? ['tiktok', 'twitch', 'youtube'].map(p => ({ plattform: p, live: p === 'tiktok' ? (zuStand && Date.now() - zuZeit < 60000 && zuStand.kanaele.some(k => k.plattform === p) ? true : null) : ankunft[p] ?? null })).filter(x => x.live !== null) : []);
// Alarm „mehr als 10/25/50/100 Zuschauer“: je Kanal und gesamt, jede Marke einmal je Stream (Stand übersteht Neustarts)
function zuschauerMarken() {
  if (saved.zuMarken.letzt && Date.now() - saved.zuMarken.letzt > streamPause()) saved.zuMarken = leererMarkenStand();
  const v = settingsFor('vorne'), neu = markenPruefen(saved.zuMarken, zuStand, markenAus(v.zuMarken)); if (zuStand.kanaele.length) saveSettings();
  if (v.zuMarkenAn !== false) for (const x of neu) fireAlert({ alert: 'mm-zuschauer', extraSettings: { username: '', kanal: x.kanal, stufe: x.marke } }, 'lumia');
}
async function zuschauerHolen() {
  const mitLumia = lumia.status === 'verbunden' && !!secret.lumiaToken && Object.values(saved.alarmquellen).includes('lumia');
  if (zuLaeuft || !zuschauerAn() || !(mitLumia || zuExtern().length) || ![...clients].some(c => c.role === 'aktion' || c.role === 'deck' || (c.role === 'vorne' && settingsFor('vorne').zuMarkenAn !== false))) return zuschauerSenden();
  zuLaeuft = true;
  try { zuStand = zuMischen(mitLumia ? await zuschauerAbfragen({ host: saved.lumia.host, port: saved.lumia.port, token: secret.lumiaToken }).catch(e => { if (zuExtern().length) return null; throw e; }) : null); zuZeit = Date.now(); zuFehler = ''; zuschauerMarken(); if (obsAusgabe.stream) puls.max = Math.max(puls.max, zuStand.gesamt || 0); }
  catch (e) { if (e.message !== zuFehler) remember({ art: 'info', quelle: 'zuschauer', text: '⚠️ Zuschauerzahl: ' + e.message }); zuFehler = e.message; }
  finally { zuLaeuft = false; } zuschauerSenden();
}
setInterval(zuschauerHolen, Number(process.env.NODE_ENV !== 'production' && process.env.ZUSCHAUER_MS) || 15000);
const GAESTE_WACH = 3600e3;   // Twitch nur mitlesen, solange gestreamt wird: OBS sendet oder in der letzten Stunde war etwas los
const twitchLesen = twitchLeser({ url: process.env.NODE_ENV !== 'production' && process.env.TWITCH_IRC || undefined,
  status: x => { if (x === 'verbinde') for (const g of Object.values(gaeste.jetzt)) if (g.plattform === 'twitch') g.fest = false; if (x !== gaesteTwitch) { gaesteTwitch = x; gaesteSenden(); } },
  melden: (art, namen) => { for (const n of namen) gastMelden({ plattform: 'twitch', login: n, name: n, fest: true }, art); },
  chat: mod.chatMerken, geloescht: w => chatEntfernen(c => c.plattform === 'twitch' && (w.alle || (w.login ? modName(c.login || c.name) === w.login : c.id === w.id || mod.twitchId(c) === w.id))) });
function twitchPruefen() { const modAn = mod.twitch.daten().status === 'verbunden'; twitchLesen.setzen((gaesteAn() || modAn) && (obsAusgabe.stream || Date.now() - gaesteAktivitaet < GAESTE_WACH) ? twKanaele() : []); }
setInterval(() => { twitchPruefen(); if ([...clients].some(c => c.role === 'aktion')) gaesteSenden(); }, 20000);

// Alarm-Protokoll (übersteht Neustarts): was kam an, was hat die Animationsquelle daraus gemacht? Likes und Summen nicht, die würden alles verdrängen.
const ALARM_FILE = path.join(DATA, 'alarme.json'), alarmLog = (x => (Array.isArray(x) ? x : []))(readJson(ALARM_FILE, [])); let alarmTimer = null, alarmZahl = 0;
const alarmSpeichern = () => { alarmTimer ||= setTimeout(() => { alarmTimer = null; try { writeJson(ALARM_FILE, alarmLog); } catch {} }, 1500); };
const kurz = (v, n = 60) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
function alarmMerken(a, source) {
  if (/-like$|-session|-totalLikes$|goal/i.test(a.alert)) return;
  const s = a.extraSettings || {}; a.pid = Date.now().toString(36) + '-' + (++alarmZahl);
  alarmLog.unshift({ pid: a.pid, at: Date.now(), alert: kurz(a.alert), test: source === 'test', name: kurz(s.displayname || s.username || s.name), geschenk: kurz(s.giftName), muenzen: kurz(s.coins ?? s.value, 12), anzahl: kurz(s.giftAmount ?? s.amount, 12), felder: Object.keys(s).slice(0, 40).map(k => kurz(k, 30)), aus: {} });
  alarmLog.length = Math.min(alarmLog.length, 200); alarmSpeichern();
}
function fireAlert(alert, source) {
  if (!alert || typeof alert.alert !== 'string') return;
  if (source !== 'test' && alert.extraSettings && modAusgeblendet((/^(tiktok|twitch|youtube|kick)-/.exec(alert.alert) || [])[1] || (alert.alert === 'mm-like-stufe' ? 'tiktok' : ''), alert.extraSettings.username, alert.extraSettings.displayname)) { alarmMerken(alert, source); if (alert.pid) alarmLog[0].grund = 'Person ist im Stream ausgeblendet'; return; }   // ausgeblendete Person: kein Name im Bild, keine Ansage
  if (EINTRITT.test(alert.alert)) {   // Zuschauer kommt rein: nur für die Liste, löst keine Animation aus
    if (!eintrittProbe && source !== 'test') { eintrittProbe = true; remember({ art: 'info', quelle: 'zuschauer', text: alert.alert + ' kommt an, Felder: ' + Object.keys(alert.extraSettings || {}).join(', ').slice(0, 200) }); }
    if (source !== 'test') pfMerken(plattformVon(alert.alert)); return gastAlarm(alert, source);
  }
  alert.nr = variantenNr(alert);
  if (alert.alert === 'tiktok-gift') { const g = geschenkBild(alert.extraSettings), n = (alert.extraSettings || {}).giftName; alert.geschenk = { bild: g, ico: n ? symbol(n) : '' }; }
  likesPruefen(alert, source);
  alarmMerken(alert, source);
  broadcast('alert', alert, ['vorne']);
  monitorEintrag(alert, source);
  forwardStreamPrint(alert, source);
  geschenkGesehen(alert, source);
  zielZaehlen(alert, source);
  topEintrag(alert, source); glasRein(alert, source);
  gastAlarm(alert, source);
  effektVonGeschenk(alert);
  mitmachenAlarm(alert, source);
  silvGeschenk(alert);
  if (alert.alert === 'tiktok-like') hueLike();
  const s = alert.extraSettings || {};
  if (alert.alert === 'tiktok-like' && source !== 'test') return;   // einzelne Likes würden das Protokoll fluten
  remember({ art: 'alert', quelle: source, alert: alert.alert, text: [s.username || s.displayname, s.giftName, s.giftAmount && '× ' + s.giftAmount, s.stufe && Number(s.stufe).toLocaleString('de-DE') + (alert.alert === 'mm-zuschauer' ? ' Zuschauer (' + s.kanal + ')' : ' Likes'), s.amount && !s.giftName ? s.amount : ''].filter(Boolean).join(' ') });
}

// ---------- Danke-Glas: Geschenke, Bits, Abos … aller Kanäle fallen hinein (sammelt immer mit, zu sehen per Knopf) ----------
let glasSpeichern = null;
const glasInfo = () => ({ an: !!saved.glas.an, nr: saved.glas.nr, gesamt: saved.glas.gesamt, stuecke: saved.glas.stuecke });
const glasSenden = () => broadcast('extra', { typ: 'glas', stand: glasInfo() }, ['vorne']);
function glasRein(a, source) {
  const s = a.extraSettings || {}, v = settingsFor('vorne'), yt = ytArt(a.alert);
  const neu = stueckeAus(a, { yt, betrag: yt ? ytBetrag(s, a.dynamic || {}) || 0 : 0, symbol, bild: a.alert === 'tiktok-gift' ? geschenkBild(s) : '', follower: v.glasFollower === true });
  if (!neu.length) return;
  const e = einwerfen(saved.glas, neu, { test: source === 'test', faktor: (Number(v.glasStuecke) || 100) / 100, pause: streamPause() });
  clearTimeout(glasSpeichern); glasSpeichern = setTimeout(saveSettings, 2000);
  if (e.bereinigt && !e.voll) glasSenden(); else broadcast('extra', { typ: 'glas', neu: e.neu, voll: e.voll, nr: saved.glas.nr, gesamt: saved.glas.gesamt }, ['vorne']);
  if (e.voll && saved.glas.an) { remember({ art: 'info', quelle: 'glas', text: 'Danke-Glas ist voll, Glas ' + saved.glas.nr + ' beginnt' }); if (v.glasFeier !== false) setTimeout(() => effektStarten('konfetti', { immer: true, sek: 12 }), 2500); }
}

// ---------- Glücksrad, Infotafeln, Zuschauer-Licht ----------
const rad = { schlange: [], jetzt: null, timer: null, sperreBis: 0 };
const pfAktiv = {}, pfMerken = pf => { if (['tiktok', 'twitch', 'youtube'].includes(pf)) pfAktiv[pf] = Date.now(); };
const radInfo = () => ({ liste: saved.rad.liste, laeuft: rad.jetzt ? { name: rad.jetzt.name, grund: rad.jetzt.grund } : null, warten: rad.schlange.length });
const radMelden = () => broadcast('rad', radInfo(), ['aktion', 'studio']);
function radEintrag(e, feld) { saved.rad.liste.unshift({ id: crypto.randomUUID(), at: Date.now(), name: e.name, plattform: e.plattform, grund: e.grund, feld, test: !!e.test }); saved.rad.liste = saved.rad.liste.slice(0, 40); saveSettings(); }
// Im Silvester-Look dreht sich das Silvester-Rad (abschaltbar)
const radFelder = () => { const v = settingsFor('vorne'), s = silvLook() && v.silvRad !== false ? felderAus(v.silvRadFelder) : []; return s.length ? s : felderAus(v.radFelder); };
function radDrehen(e, wartenMs = 0) {
  if (!radFelder().length) return 'Im Glücksrad steht noch kein Feld (Studio → Mitmachen & Effekte → Glücksrad & Mitmachen)';
  if (rad.schlange.length >= 20) return 'Glücksrad: schon 20 Drehungen in der Schlange';
  rad.schlange.push({ name: String(e.name || '').slice(0, 40), plattform: e.plattform || '', grund: e.grund || '', test: !!e.test, ab: Date.now() + wartenMs });
  radMelden(); radWeiter(); return '';
}
function radWeiter() {
  if (rad.jetzt) return; clearTimeout(rad.timer); const n = rad.schlange[0]; if (!n) return;
  const warten = n.ab - Date.now(); if (warten > 0) { rad.timer = setTimeout(radWeiter, warten); return; }
  rad.schlange.shift();
  const v = settingsFor('vorne'), felder = radFelder(), i = ziehen(felder); if (i < 0) return radMelden();
  const dreh = Math.max(3, Math.min(20, Number(v.radSekunden) || 7)) * 1000; rad.jetzt = { ...n, feld: felder[i] };
  broadcast('extra', { typ: 'rad', felder: felder.map(f => f.text), i, dreh, name: n.name, plattform: n.plattform, grund: n.grund, versatz: Math.random() }, ['vorne']); radMelden();
  rad.timer = setTimeout(() => {
    const f = rad.jetzt.feld; radEintrag(rad.jetzt, f.text); remember({ art: 'aktion', quelle: 'glücksrad', text: '🎡 ' + (n.name ? n.name + ': ' : '') + f.text });
    if (f.aktion) aktionTun(f.aktion, { name: n.name, warten: 6500 });
    rad.timer = setTimeout(() => { rad.jetzt = null; radMelden(); radWeiter(); }, 7000); radMelden();
  }, dreh + 600);
}
// Werbefilm: liegt bei, läuft auf Knopfdruck über allem. „Löschen“ im Studio merkt sich saved.filmWeg, damit er nach einem Update nicht wiederkommt.
const FILM_MS = 48500; let filmBis = 0, filmUhr = null;
const filmInfo = () => { const u = f => { try { return `/werbefilm/film-${f}.mp4?v=` + fs.statSync(path.join(MEDIA, 'werbefilm', `film-${f}.mp4`)).size; } catch { return ''; } }, hoch = u('hoch'), quer = u('quer'); return { da: !!(hoch && quer) && !saved.filmWeg, datei: !!(hoch && quer), weg: !!saved.filmWeg, hoch, quer, laeuft: Date.now() < filmBis }; };
function filmZeigen(an) {
  clearTimeout(filmUhr); const f = filmInfo(), lief = f.laeuft; filmBis = an && f.da ? Date.now() + FILM_MS : 0; if (an && !f.da) return false; if (!an && !lief) return false;
  broadcast('extra', { typ: 'film', an: !!an, hoch: f.hoch, quer: f.quer }, ['vorne', 'hinten']); if (an) filmUhr = setTimeout(() => filmZeigen(false), FILM_MS - 50); return true;
}
function radStopp() {   // STOPP: nichts geht verloren, offene Drehungen stehen danach in der Liste
  clearTimeout(rad.timer); const schon = rad.jetzt && saved.rad.liste.some(x => x.feld === rad.jetzt.feld.text && Date.now() - x.at < 8000);
  for (const e of [...(rad.jetzt && !schon ? [rad.jetzt] : []), ...rad.schlange]) if (!e.test) radEintrag(e, '🔁 noch drehen (gestoppt)');
  rad.jetzt = null; rad.schlange = []; radMelden();
}
// Zuschauer-Licht: Lampen eine Weile einfarbig, danach von selbst zurück zum Thema (Alarme haben weiter Vorrang)
let zuschauerLicht = null, lichtSperre = 0;
function lichtFaerben(f, name) {
  if (!f || !hueBereit()) return false;
  const sek = Math.max(3, Math.min(600, Number(settingsFor('vorne').lichtSekunden) || 30));
  zuschauerLicht = { def: { effekt: 'farbe', farbe1: f.hex, farbe2: f.hex, hell: 100 }, start: Date.now(), bis: Date.now() + sek * 1000, spur: null }; hueGesendet = {}; hueTick();
  remember({ art: 'aktion', quelle: 'licht', text: '💡 Licht ' + f.name + (name ? ' von ' + name : '') + ' (' + sek + ' s)' }); return true;
}
// Look (Hintergrund + OBS-Szene) auf Zeit: danach zurück, außer es wurde inzwischen von Hand umgeschaltet
let lookZurueck = null;
function lookAufZeit(k, name) {
  const sp = saved.spiele.find(x => x.id === k.id); if (!sp) return 'Look „' + k.id + '“ gibt es nicht mehr';
  if (saved.spiel === sp.id && !lookZurueck) return 'Look läuft schon: ' + sp.name;
  const vorher = lookZurueck ? lookZurueck.vorher : saved.spiel; if (lookZurueck) clearTimeout(lookZurueck.t); lookZurueck = null;
  setModus('zocken', sp.id, 'mitmachen', false); remember({ art: 'aktion', quelle: 'mitmachen', text: '🎬 ' + sp.name + (name ? ' von ' + name : '') + (k.sek ? ' (' + k.sek + ' s)' : '') });
  if (k.sek && vorher && vorher !== sp.id) lookZurueck = { vorher, t: setTimeout(() => { lookZurueck = null; if (saved.spiel === sp.id) setModus('zocken', vorher, 'mitmachen', false); }, k.sek * 1000) };
  return '';
}
// Eine Aktion ausführen (Rad-Feld, Geschenk/Bits, Knopf) → '' oder Grund, warum nicht
function aktionTun(k, { name = '', plattform = '', grund = '', test = false, warten = 0 } = {}) {
  if (k.art === 'rad') return radDrehen({ name, plattform, grund, test }, warten);
  if (k.art === 'licht') return lichtFaerben(k.farbe, name) ? '' : 'Licht geht nicht: Hue ist aus oder nicht gekoppelt';
  if (k.art === 'effekt') return effektStarten(k.id, { name }) ? '' : 'Effekte sind abgeschaltet (Studio → Mitmachen & Effekte → Geschenk-Effekte)';
  if (k.art === 'look') return lookAufZeit(k, name);
  if (k.art === 'orakel') return orakel(name, warten);
  return 'Unbekannte Aktion';
}
function mitmachenAlarm(a, source) {
  const pf = plattformVon(a.alert); if (source !== 'test') pfMerken(pf);
  const s = a.extraSettings || {}, name = a.alert === 'mm-community' ? 'Community' : String(s.displayname || s.username || '');
  for (const r of ausgeloest(a, settingsFor('vorne'))) aktionTun(r.aktion, { name, plattform: pf, grund: r.was, test: source === 'test', warten: 6000 });   // erst der Alarm, dann das Rad
}
function mitmachenChat(m, v) {
  const t = m.text.trim().toLowerCase(), jetzt = Date.now(), rb = String(v.radBefehl || '').trim().toLowerCase(), lb = String(v.lichtBefehl || '').trim().toLowerCase();
  if (v.radChatAn === true && rb && t === rb && jetzt > rad.sperreBis) { rad.sperreBis = jetzt + Math.max(1, Number(v.radSperreMin) || 15) * 60000; radDrehen({ name: m.name, plattform: m.plattform, grund: 'Chat' }); }
  if (v.lichtChatAn !== false && lb && t.startsWith(lb + ' ') && jetzt > lichtSperre && lichtFaerben(farbe(t.slice(lb.length)), m.name)) lichtSperre = jetzt + Math.max(3, Number(v.lichtSperreSek) || 20) * 1000;
}
// Infotafel: von selbst nur für Plattformen, auf denen in den letzten 30 Minuten etwas los war
let tafelNaechste = 0, tafelRunde = 0;
function tafelZeigen(nur, vonHand) {
  const v = settingsFor('vorne'), aktiv = ['tiktok', 'twitch', 'youtube'].filter(p => Date.now() - (pfAktiv[p] || 0) < 1800e3), n = tafelRunde++;
  const wahl = (w, ohne) => { if (nur) return nur; if (w && w !== 'auto') return vonHand || aktiv.includes(w) ? w : ''; const l = aktiv.filter(p => p !== ohne); return l.length ? l[n % l.length] : vonHand ? (ohne ? 'twitch' : 'tiktok') : ''; };
  const zu = pf => { const z = pf ? tafel(pf, v, { licht: hueBereit(), looks: Object.fromEntries(saved.spiele.map(x => [x.id, x.name])), bilder: Object.fromEntries(Object.entries(saved.geschenke).filter(([, g]) => g.bild).map(([k, g]) => [k, g.bild])) }) : []; return z.length ? { pf, zeilen: z } : null; };
  const x = { typ: 'tafel', hoch: zu(wahl(v.tafelHoch || 'tiktok', '')), quer: zu(wahl(v.tafelQuer || 'auto', 'tiktok')), sek: Math.max(5, Math.min(120, Number(v.tafelSek) || 15)) };
  if (!x.hoch && !x.quer) return false; broadcast('extra', x, ['vorne']); return true;
}
setInterval(() => { const v = settingsFor('vorne'), jetzt = Date.now(); if (v.tafelAn !== true) { tafelNaechste = 0; return; }
  const alle = Math.max(1, Number(v.tafelAlleMin) || 10) * 60000; tafelNaechste ||= jetzt + alle; if (jetzt < tafelNaechste || rad.jetzt) return;
  tafelNaechste = jetzt + alle; tafelZeigen(); }, 5000);

// ---------- Silvester: Countdown, Feuerwerk um Mitternacht, Raketen zu Geschenken, Orakel ----------
const silv = { hand: 0, handJahr: 0, froh: 0, frohJahr: 0, timer: null, folge: [], musikVorher: '', orakel: -1 };
function silvLook() { return anlassAn('silvester') && saved.modus === 'zocken' && saved.spiel === 'silvester'; }
function silvUhrAn() { return anlassAn('silvester') && ((saved.silvester || {}).uhr ?? silvLook()); }
const silvInfo = () => { const v = settingsFor('vorne'); return silvPhase(Date.now(), { ...silv, an: silvUhrAn(), gefeiert: saved.silvester.gefeiert, vorlauf: Math.max(0, Math.min(120, Number(v.silvVorlauf) || 0)), abStd: v.silvAbStd }); };
const silvSenden = x => broadcast('extra', { typ: 'silvester', ...x }, ['vorne']);
// Läuft bei jeder Änderung und sonst minütlich (gleicht dabei die Uhr in den Quellen ab); kurz vor null punktgenau
function silvTakt() {
  clearTimeout(silv.timer); const x = silvInfo(); let warten = 60000;
  if (x.phase === 'zeit') {
    if (x.rest <= 0) return silvNull(x);
    warten = Math.min(warten, x.rest);
    const dankeMs = Math.max(0, Number(settingsFor('vorne').silvDankeMin ?? 10)) * 60000;
    if (!x.hand && dankeMs && saved.silvester.danke !== x.jahr) { if (x.rest <= dankeMs) { saved.silvester.danke = x.jahr; saveSettings(); if (x.rest > dankeMs - 90000) silvDanke(x.jahr); } else warten = Math.min(warten, x.rest - dankeMs); }
  }
  silvSenden(x); silv.timer = setTimeout(silvTakt, Math.max(5, warten));
}
function silvNull(x) {
  const jetzt = Date.now(); Object.assign(silv, { hand: 0, froh: jetzt, frohJahr: x.jahr });
  if (!x.hand || Math.abs(mitternacht(x.jahr) - jetzt) < 300000) Object.assign(saved.silvester, { gefeiert: x.jahr });   // von Hand kurz vor/nach Mitternacht gestartet: nicht gleich noch einmal feiern
  saveSettings(); silvSenden(silvInfo());
  effektStarten('feuerwerk', { immer: true, sek: 60 }); if (hueAlert && hueAlert.kat === 'effekt') { hueAlert.def = { ...hueAlert.def, effekt: 'regenbogen' }; hueAlert.blitz = true; }
  if (saved.musik.titel !== 'aus' && MUSIK.some(m => m.id === 'neujahr')) { if (saved.musik.titel !== 'neujahr') silv.musikVorher = saved.musik.titel; setMusik({ titel: 'neujahr' }, 'silvester'); }
  silv.folge.forEach(clearTimeout); silv.folge = [['silv-jahr', 11], ['silv-anstossen', 18], ['silv-glocke', 25]].map(([id, s]) => setTimeout(() => broadcast('aktion', { id }, ['vorne']), s * 1000));
  silv.folge.push(setTimeout(silvMusikZurueck, 145000));
  remember({ art: 'aktion', quelle: 'silvester', text: '🎆 ' + (x.hand ? 'Countdown von Hand: ' : '') + 'Frohes neues Jahr ' + x.jahr + '!' });
  silv.timer = setTimeout(silvTakt, 11000);
}
function silvMusikZurueck() { if (saved.musik.titel === 'neujahr' && silv.musikVorher) setMusik({ titel: silv.musikVorher, vonSpiel: silv.musikVorher === 'silvester' }); silv.musikVorher = ''; }
// STOPP beendet Probe und Feier; der echte Countdown läuft weiter (aus: Knopf „Countdown-Uhr“)
function silvStopp() { const lief = silv.hand || silv.froh || silv.folge.length; silv.hand = 0; silv.froh = 0; silv.folge.forEach(clearTimeout); silv.folge = []; if (lief) silvMusikZurueck(); silvTakt(); }
function silvDanke(jahr) { const n = topListe(10).length; if (n) broadcast('aktion', { id: 'abspann', titel: '💖 Danke für ' + (jahr - 1) + '!' }, ['vorne']); return n; }
function silvKnopf(was) {
  if (!anlassAn('silvester')) return 'Silvester ist ausgeschaltet (Studio → Mitmachen & Effekte → Anlässe)';
  const jetzt = Date.now();
  if (was === '10' || was === '60') { silv.folge.forEach(clearTimeout); silv.folge = []; Object.assign(silv, { froh: 0, handJahr: probeJahr(jetzt), hand: jetzt + (was === '10' ? 11000 : 60500) }); silvTakt(); return was === '10' ? 'Countdown läuft: letzte 10 Sekunden' : 'Countdown läuft: letzte Minute (STOPP bricht ab)'; }
  if (was === 'uhr') { saved.silvester.uhr = !silvUhrAn(); if (saved.silvester.uhr === silvLook()) saved.silvester.uhr = null; saveSettings(); silvTakt(); fensterMelden();
    const x = silvInfo(), std = Math.max(1, Number(settingsFor('vorne').silvAbStd) || 24); return !silvUhrAn() ? 'Countdown-Uhr aus' : x.phase === 'aus' ? 'Countdown-Uhr an – zu sehen ab ' + std + ' Stunden vor Mitternacht am 31.12.' : 'Countdown-Uhr an'; }
  if (was === 'danke') return silvDanke(probeJahr(jetzt)) ? 'Danke-Abspann läuft' : 'Noch keine Unterstützer in diesem Stream';
  if (was === 'rakete') { broadcast('extra', { typ: 'rakete', n: 1 }, ['vorne']); return 'Rakete gezündet'; }
  if (was === 'feuerwerk') { effektStarten('feuerwerk', { immer: true, sek: 20 }); return 'Feuerwerk läuft'; }
  if (was === 'orakel') { orakel(''); return 'Das Orakel spricht'; }
  return '';
}
function silvGeschenk(a) {
  const v = settingsFor('vorne'); if (!silvLook() || v.silvGeschenke === false) return;
  const w = geschenkWert(a); if (!w) return; const s = a.extraSettings || {}, name = String(s.displayname || s.username || '').slice(0, 24);
  if (w >= Math.max(1, Number(v.silvGrossAb) || 100)) { broadcast('extra', { typ: 'rakete', n: 3, name }, ['vorne']); effektStarten('feuerwerk', { immer: true, sek: 12, name }); }
  else broadcast('extra', { typ: 'rakete', n: Math.min(3, Math.max(1, Number(s.giftAmount) || 1)), name }, ['vorne']);
}
function orakel(name, warten = 0) {
  const l = String(settingsFor('vorne').silvOrakel || '').split('\n').map(x => x.trim()).filter(Boolean); if (!l.length) return 'Kein Orakel-Spruch eingetragen (Studio → Mitmachen & Effekte → Silvester)';
  let i; do i = crypto.randomInt(l.length); while (l.length > 1 && i === silv.orakel); silv.orakel = i;
  setTimeout(() => broadcast('extra', { typ: 'orakel', name: String(name || '').slice(0, 40), text: l[i].slice(0, 160), jahr: probeJahr(Date.now()) }, ['vorne']), warten); return '';
}
setTimeout(silvTakt, 500);

// ---------- Lumia-Verbindung ----------
const lumia = { status: 'aus', fehler: '', seit: null, ereignisse: 0 };
let ws = null, retry = null;
// Gesamtstand aller benutzten Quellen (eine getrennte Quelle macht die Ampel rot)
function alarmStand() {
  const q = [...new Set(Object.values(saved.alarmquellen))].map(id => ({ id, name: { lumia: 'Lumia', direkt: 'Twitch', streamerbot: 'Streamer.bot', tikfinity: 'TikFinity' }[id], ...(id === 'lumia' ? lumia : id === 'direkt' ? td.stand : id === 'streamerbot' ? sb.stand : tf.stand) })).filter(x => x.id !== 'lumia' || saved.lumia.an || !andereQuellen());
  const schlecht = q.find(x => x.status !== 'verbunden');
  return { status: schlecht ? schlecht.status : 'verbunden', fehler: q.length > 1 || !q.some(x => x.id === 'lumia') ? q.filter(x => x.fehler).map(x => x.fehler.includes(x.name) ? x.fehler : `${x.name}: ${x.fehler}`).join(' ') : lumia.fehler, seit: q[0] ? q[0].seit || null : null, ereignisse: q.reduce((a, x) => a + (x.ereignisse || 0), 0), namen: q.map(x => x.name).join(' + '), quellen: q };
}
function lumiaStatus() { broadcast('lumia', alarmStand(), ['studio', 'aktion']); }
const quelleFuer = pf => saved.alarmquellen[pf] || 'lumia';
const plattformAus = e => String((/^(tiktok|twitch|youtube)-/.exec(e.event || e.alert || '') || [])[1] || e.origin || '').toLowerCase();
// Feldnamen je neuer Ereignisart einmal ins Protokoll: zeigt beim ersten echten Stream, ob die Übersetzung passt (nur Namen, keine Inhalte)
const felderGesehen = new Set();
function felderMerken(quelle, art, d) { const k = quelle + art; if (felderGesehen.has(k)) return; felderGesehen.add(k); const l = x => Object.keys(x && typeof x === 'object' ? x : {}); remember({ art: 'info', quelle: 'quellen', text: `${quelle}: ${art} kommt an, Felder: ${l(d).join(', ').slice(0, 220)}${d && d.user ? ' · user: ' + l(d.user).join(', ').slice(0, 120) : ''}` }); }
const fremdRein = quelle => r => {
  if (r.zuschauer) { if (quelleFuer(r.zuschauer.plattform) === quelle) zuFremd[r.zuschauer.plattform] = { zahl: r.zuschauer.zahl, zeit: Date.now() }; return; }
  if (quelleFuer(plattformAus(r.alarm || r.chat)) !== quelle) return;
  if (r.chat) chatIn(r.chat, quelle); else fireAlert(r.alarm, quelle);
};
const fremdAn = q => Object.values(saved.alarmquellen).includes(q);
const sb = streamerbot({ ziel: () => fremdAn('streamerbot') && saved.streamerbot, plattformen: () => Object.keys(saved.alarmquellen).filter(k => saved.alarmquellen[k] === 'streamerbot'), passwort: () => secret.sbPasswort || '', raus: fremdRein('streamerbot'), felder: felderMerken, melden: () => lumiaStatus() });
const tf = tikfinity({ ziel: () => fremdAn('tikfinity') && saved.tikfinity, raus: fremdRein('tikfinity'), felder: felderMerken, melden: () => lumiaStatus(), serieMs: Number(process.env.NODE_ENV !== 'production' && process.env.SERIE_MS) || 8000 });
const td = twitchDirekt({ an: () => fremdAn('direkt'), konto: mod.twitch, rechte: mod.twRechte, raus: fremdRein('direkt'), felder: felderMerken, melden: () => lumiaStatus(),
  ...(process.env.NODE_ENV !== 'production' && process.env.TWITCH_WS ? { url: process.env.TWITCH_WS, zaehlMs: 500 } : {}) });
function lumiaConnect() {
  clearTimeout(retry);
  if (ws) { try { ws.onclose = null; ws.close(); } catch {} ws = null; }
  const { host, port, an } = saved.lumia;
  if (!an || !host || !secret.lumiaToken) { Object.assign(lumia, { status: 'aus', fehler: an ? 'Adresse oder Schlüssel fehlt' : '' }); return lumiaStatus(); }
  Object.assign(lumia, { status: 'verbinde', fehler: '' }); lumiaStatus();
  try {
    ws = new WebSocket(`ws://${host}:${Number(port) || 39231}/api?token=${encodeURIComponent(secret.lumiaToken)}&name=${encodeURIComponent('Live-Studio')}`);
  } catch (e) { Object.assign(lumia, { status: 'fehler', fehler: String(e.message || e) }); lumiaStatus(); retry = setTimeout(lumiaConnect, 10000); return; }
  ws.onopen = () => { Object.assign(lumia, { status: 'verbunden', fehler: '', seit: new Date().toISOString() }); lumiaStatus(); };
  // Achtung: Lumia führt jede gesendete Nachricht als Befehl aus – wir senden NICHTS.
  ws.onmessage = (m) => {
    let e; try { e = JSON.parse(typeof m.data === 'string' ? m.data : m.data.toString()); } catch { return; }
    if (e && (e.type === 'chat' || e.type === 'alert') && quelleFuer(plattformAus(e)) !== 'lumia') return;   // für diese Plattform ist eine andere Quelle gewählt
    if (e && e.type === 'chat') { lumia.ereignisse++; return chatIn(e, 'lumia'); }
    if (e && e.type === 'alert' && e.event) {
      lumia.ereignisse++;
      const d = e.data || {};
      fireAlert({ alert: e.event, origin: e.origin, dynamic: d.dynamic || {}, extraSettings: d.extraSettings || {} }, 'lumia');
    }
  };
  ws.onerror = () => {};
  ws.onclose = (ev) => {
    Object.assign(lumia, { status: 'getrennt', fehler: ev && ev.code === 1006 ? 'Keine Verbindung – Adresse, Schlüssel und LAN-Zugriff in Lumia prüfen' : '' });
    lumiaStatus(); retry = setTimeout(lumiaConnect, 5000);
  };
}

// ---------- Modus, Spiel, OBS ----------
const spielInfo = () => { const sp = saved.spiele.find(x => x.id === saved.spiel); return sp ? { id: sp.id, name: sp.name, kategorie: sp.kategorie || '', wandMonitor: hatBildschirm(sp), video: mitStand(sp.video || ''), videoQuer: mitStand(sp.videoQuer || ''), ohneFenster: !!sp.ohneFenster, atmo: sp.atmo || '', jingle: sp.jingle || '', start: sp.start || '', ende: sp.ende || '' } : null; };
// Musik: Titel + Lautstärke für alle hinteren Quellen (Lautstärke null = Wert aus den Hintergrund-Einstellungen)
// Dateigröße an die Adresse hängen: überarbeitete Titel kommen sofort, statt bis zu 1 Tag aus dem Zwischenspeicher der Browserquelle
const mitStand = f => { if (!/^\/(musik|hintergrund(\/spiele)?)\/[\w.-]+$/.test(f)) return f; try { return f + '?v=' + fs.statSync(path.join(MEDIA, f)).size; } catch { return f; } };
const musikInfo = () => {
  const t = saved.musik.titel, x = MUSIK.find(m => m.id === t);
  const vol = saved.musik.lautstaerke ?? settingsFor('hinten').musikLautstaerke ?? 35;
  const dateien = t === 'aus' ? [] : (x && x.dateien && x.dateien.length ? x.dateien : [settingsFor('hinten').musik, ...((x || MUSIK[0]).zusatz || [])].filter(Boolean)).map(mitStand);
  return { titel: t === 'aus' ? 'aus' : (x ? x.id : 'standard'), datei: dateien[0] || '', dateien, reihenfolge: saved.musik.reihenfolge || 'zufall', weiter: saved.musik.weiter || 0,
    lautstaerke: Number(vol), atmoAn: saved.atmo.an ?? (settingsFor('hinten').atmoAn !== false),
    atmoLautstaerke: Number(saved.atmo.lautstaerke ?? settingsFor('hinten').atmoLautstaerke ?? 30), liste: MUSIK.map(({ id, name, dateien, zusatz }) => ({ id, name, ...(anlassZu().musik.includes(id) ? { zu: true } : {}), probe: (dateien || [])[0] || (id === 'standard' ? settingsFor('hinten').musik : ''), dateien: (dateien || []).length || 1 + (zusatz || []).length, anzahl: (dateien || []).length || 1 + (zusatz || []).length })) };
};
function setMusik(m, quelle) {
  if (m.titel === 'an') m.titel = saved.musik.titel === 'aus' ? (saved.musik.vorher || 'standard') : saved.musik.titel; // Schnellknopf: letzten Titel wieder starten
  if (m.titel !== undefined) {
    if (m.titel === 'aus' && saved.musik.titel !== 'aus') saved.musik.vorher = saved.musik.titel;
    saved.musik.titel = m.titel === 'aus' || MUSIK.some(x => x.id === m.titel) ? m.titel : 'standard'; saved.musik.vonSpiel = !!m.vonSpiel; }
  if (m.reihenfolge === 'zufall' || m.reihenfolge === 'nacheinander') saved.musik.reihenfolge = m.reihenfolge;
  if (m.weiter) saved.musik.weiter = Date.now();
  const laut = w => Math.max(0, Math.min(100, Math.round(Number(w) || 0)));   // Tablet und Studio stellen denselben Wert ein
  if (Number.isFinite(m.schritt)) m.lautstaerke = musikInfo().lautstaerke + Math.max(-20, Math.min(20, m.schritt));   // Stream Deck: lauter/leiser
  if (m.lautstaerke !== undefined) { hintenSetzen('musikLautstaerke', laut(m.lautstaerke)); delete saved.musik.lautstaerke; }
  if (typeof m.atmoAn === 'boolean') { hintenSetzen('atmoAn', m.atmoAn); delete saved.atmo.an; }
  if (m.atmoLautstaerke !== undefined && m.atmoLautstaerke !== null) { hintenSetzen('atmoLautstaerke', laut(m.atmoLautstaerke)); delete saved.atmo.lautstaerke; }
  saveSettings(); broadcast('musik', musikInfo());
  if (typeof m.atmoAn === 'boolean' && quelle) remember({ art: 'modus', quelle, text: 'Hintergrund-Geräusche ' + (m.atmoAn ? 'an' : 'aus') });
  if (m.titel !== undefined && quelle) remember({ art: 'modus', quelle, text: 'Musik: ' + (saved.musik.titel === 'aus' ? 'aus' : (MUSIK.find(x => x.id === saved.musik.titel) || {}).name) });
}
// Fenster (1 = Spiel, 2 = Drucker-Kamera) per Knopf erzwingen: true/false, null = wie im Studio eingestellt („Fenster zeigen“)
const fensterStand = () => ({ 1: saved.fenster[1] ?? null, 2: saved.fenster[2] ?? null, 3: saved.fenster[3] ?? null });
function fensterSichtbar(nr) {
  if (saved.fenster[nr] === true || saved.fenster[nr] === false) return saved.fenster[nr];
  const w = settingsFor('hinten')['f' + nr + 'Wann'] || 'aus', sp = saved.spiele.find(x => x.id === saved.spiel);
  // wie im Hintergrund-Overlay (artJetzt): Thema ohne Spielfenster = „party“, sonst „zocken“
  const art = saved.modus === 'party' || (sp && sp.ohneFenster) ? 'party' : 'zocken';
  return w === 'immer' || w === art;
}
// Wand-Monitor nur sinnvoll, wenn kein Spielfenster offen ist und (je nach Einstellung) im Zockmodus → nur dann Kachel am iPad zeigen
const monitorArt = () => (saved.monitor === true ? 'liste' : saved.monitor || '');
// Chat und Bondrucker per Knopf erzwingen (true/false), null = wie im Studio eingestellt („… zeigen“)
saved.dienste ||= { an: false, docker: '/var/run/docker.sock', ausloeser: 'stream', auch: ['ollama', 'mail-sortierer', 'mailsort', 'postwart', 'protokoll'], nie: [], zurueckMin: 2, gestoppt: [] };
const dienste = { status: 'aus', fehler: '', liste: [], pause: false, obsLive: false, zurueckUm: 0 };
const artJetztServer = () => { const sp = saved.spiele.find(x => x.id === saved.spiel); return saved.modus === 'party' || (sp && sp.ohneFenster) ? 'party' : 'zocken'; };
function einblendungSichtbar(id) {
  const v = settingsFor('vorne');
  if (id === 'streamprint' && v.spArt === 'extern' && !v.spUrl) return false;
  if (saved.zwang[id] === true || saved.zwang[id] === false) return saved.zwang[id];
  const wann = (id === 'chat' ? v.chatWann || 'party' : v.spWann || 'aus');
  return wann === 'immer' || wann === artJetztServer();
}
const hatBildschirm = sp => !!sp && (sp.wandMonitor === true || (sp.wandMonitor !== false && /zockerbude/i.test((sp.video || '') + ' ' + (sp.videoQuer || '') + ' ' + sp.id)));
const monitorMoeglich = () => !fensterSichtbar(1) && ((settingsFor('hinten').monWann || 'zocken') === 'immer' || hatBildschirm(saved.spiele.find(x => x.id === saved.spiel)));
const quellNamen = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean);
// Welche der zugeordneten OBS-Quellen ist im offenen Fenster zu sehen? saved.obs.wahl[<fenster>] = {folge: zuletzt gewählte zuerst, aus: von Hand ausgeschaltet}.
// Entschieden wird je „Ort“ (Szene oder Gruppe, in jeder Leinwand): dort gilt die zuletzt gewählte, die es dort gibt – so bleibt die Hochkant-Quelle an, wenn man nur die Quer-Quelle tauscht. Nichts gewählt = alle.
const QUELL_FENSTER = { 1: 'spiel', 2: 'drucker', 3: 'schreibtisch' }; let quellenOrte = null;   // Quelle → Orte in OBS (nach dem ersten Durchgang)
const quellOrte = name => (quellenOrte ? (quellenOrte[name] || []).map(x => x.ort) : ['?']);
// Nur was im Bild sein kann: die laufende Szene (samt Gruppen) und die Hochkant-Leinwand; andere Szenen zählen für „zu sehen“ nicht
const quellImBild = name => (quellenOrte ? (quellenOrte[name] || []).filter(x => !x.haupt || !obs.aktuell || x.szene === obs.aktuell).map(x => x.ort) : ['?']);
const quellWahl = k => { const w = (saved.obs.wahl || {})[k] || {}, da = quellNamen((saved.obs.quellen || {})[k]), nur = l => (Array.isArray(l) ? l : []).filter(n => da.includes(n)); return { da, folge: nur(w.folge), aus: nur(w.aus) }; };
function quelleAktiv(k, name, ort) { const w = quellWahl(k), hier = w.folge.find(n => quellOrte(n).includes(ort)); return !w.aus.includes(name) && (!hier || hier === name); }
const quellenListe1 = nr => { const k = QUELL_FENSTER[nr]; return !saved.obs || !saved.obs.an || !fensterSichtbar(nr) ? [] : quellWahl(k).da.map(name => ({ name, an: quellImBild(name).some(o => quelleAktiv(k, name, o)), fehlt: !!quellenOrte && !quellOrte(name).length })); };
function quelleTippen(nr, name) {   // ausgeschaltete oder eine von mehreren → nur diese; ist sie schon allein zu sehen → aus. name '' = wieder alle
  const k = QUELL_FENSTER[nr], w = quellWahl(k); saved.obs.wahl ||= {};
  if (!name) { delete saved.obs.wahl[k]; return 'alle'; }
  const orte = quellImBild(name).filter(o => quelleAktiv(k, name, o)), allein = orte.length > 0 && orte.every(o => !w.da.some(n => n !== name && quellOrte(n).includes(o) && quelleAktiv(k, n, o)));
  saved.obs.wahl[k] = allein ? { folge: w.folge, aus: [...w.aus, name] } : { folge: [name, ...w.folge.filter(n => n !== name)], aus: w.aus.filter(n => n !== name) };
  return allein ? 'aus' : 'an';
}
const fensterSicht = () => ({ szeneMit: !saved.obs.szeneBleibt, szeneMitMoeglich: !!(saved.obs.an && saved.obs.steuern), quellen: { 1: quellenListe1(1), 2: quellenListe1(2), 3: quellenListe1(3) }, 1: fensterSichtbar(1), 2: fensterSichtbar(2), 3: fensterSichtbar(3), monitor: monitorArt() === 'liste' && monitorMoeglich(), 'monitor-drucker': monitorArt() === 'drucker' && monitorMoeglich(), monitorMoeglich: monitorMoeglich(), licht: !!(saved.hue && saved.hue.live), logo: !saved.logoAus && !!settingsFor('vorne').logoBild, chat: einblendungSichtbar('chat'), streamprint: einblendungSichtbar('streamprint'), streamprintMoeglich: true, logoMoeglich: !!settingsFor('vorne').logoBild, lichtMoeglich: !!(saved.hue && saved.hue.an && secret.hueUser && saved.hue.lampen.length), dienstePause: dienste.pause, diensteMoeglich: !!(saved.dienste && saved.dienste.an), ruhe: !saved.ruheAus, top: !!saved.rang.an, discord: dcZeigt(), discordMoeglich: !!dcAdresse(), ...werbungSicht(), glas: !!saved.glas.an, ziel: zielAn(), silvUhr: silvUhrAn() });
const fensterMelden = () => { broadcast('fenster', fensterSicht(), ['aktion', 'studio']); obsQuellenSync(); };
// OBS-Quellen zu den Fenstern mitschalten (in allen Szenen, in denen sie vorkommen). Eine Quelle für mehrere Fenster = sichtbar, wenn eines davon offen ist.
let quellenVersuche = {}, quellenTimer = null, quellenStand = {}, quellenLauf = null, quellenDanach = null, offenWar = '';
// Erst Quelle aus, dann wechselt das Bild; die neue Quelle geht erst an, wenn ihr Fenster ganz offen ist (abschaltbar: saved.obs.warten).
const fensterSeit = {}; let fensterWar = null, quellenWeckt = null;   // seit wann ist das Fenster offen (1–3, m = Drucker im Wand-Monitor)
const fensterAuf = () => { const s = fensterSicht(); return { 1: s[1], 2: s[2], 3: s[3], m: !!(s['monitor-drucker'] && s.monitorMoeglich) }; };
const oeffnenMs = k => { const id = k === 'm' ? 'mon' : 'f' + k, normal = k === 'm' ? 800 : Number(settingsFor('hinten').uebergangMs) || 1400, z = ['hoch', 'quer'].map(f => Number(((saved.auftritt || {})[f] || {})[id]?.dauer) * 1000 || normal); return Math.max(1000, ...z) + 150 + (Number(saved.obs.wartenPlus) || 0); };
function quellenWechsel() { const auf = fensterAuf(); for (const k in auf) if (auf[k]) fensterSeit[k] = Date.now(); }   // neuer Hintergrund oder neue Lage: offene Fenster gelten als neu geöffnet
const quellenVoraus = () => (saved.obs.warten === false ? Promise.resolve() : Promise.race([obsQuellenSync(), new Promise(r => setTimeout(r, 700))]));   // vor einem Szenenwechsel: höchstens kurz auf das Ausschalten warten
function obsQuellenSync() {   // läuft schon ein Durchgang → danach genau noch einer
  if (quellenLauf) return (quellenDanach ||= quellenLauf.then(() => { quellenDanach = null; return obsQuellenSync(); }));
  return (quellenLauf = quellenRunde().catch(e => console.error('OBS-Quellen:', e.message)).finally(() => { quellenLauf = null; }));
}
async function quellenRunde() {
  const auf = fensterAuf(), jetzt = Date.now(); for (const k in auf) if (auf[k] && fensterWar && !fensterWar[k]) { fensterSeit[k] = jetzt; const w = (saved.obs.wahl || {})[QUELL_FENSTER[k]]; if (w && w.aus && w.aus.length) { w.aus = []; saveSettings(); broadcast('fenster', fensterSicht(), ['aktion', 'studio']); } } fensterWar = auf;   // neu geöffnet: von Hand Ausgeschaltetes ist wieder an, sonst bliebe das Fenster leer
  const q = saved.obs.quellen || {};
  if (!saved.obs.an || obs.status !== 'verbunden' || !Object.values(q).some(Boolean)) return;
  let rest = 0; const da = k => { if (!auf[k]) return false; const r = saved.obs.warten === false ? 0 : (fensterSeit[k] || 0) + oeffnenMs(k) - jetzt; if (r > 0) rest = rest ? Math.min(rest, r) : r; return r <= 0; };
  const offen = { spiel: da(1), drucker: da(2), schreibtisch: da(3), monitor: da('m') }; clearTimeout(quellenWeckt); if (rest) quellenWeckt = setTimeout(obsQuellenSync, rest + 20);
  const gehoert = {}; for (const k in offen) for (const name of quellNamen(q[k])) (gehoert[name] ||= []).push(k);
  const sig = name => JSON.stringify(gehoert[name].map(k => { const w = quellWahl(k); return offen[k] ? [k, w.folge, w.aus] : 0; })), neu = Object.keys(gehoert).filter(name => quellenStand[name] !== sig(name));
  if (!neu.length) return;
  const vork = await quellVorkommenAlle(Object.keys(gehoert), await obsSzenenAlle()), alt = JSON.stringify(quellenOrte);
  quellenOrte = Object.fromEntries(Object.entries(vork).map(([n, l]) => [n, l.map(v => ({ ort: ortVon(v), szene: v.szene, haupt: v.leinwand.haupt }))])); if (JSON.stringify(quellenOrte) !== alt) broadcast('fenster', fensterSicht(), ['aktion', 'studio']);
  // Fenster geht auf oder zu: erst aus, dann an. Nur die Quelle im offenen Fenster getauscht: erst an, dann aus – sonst blitzt es dazwischen leer
  const jetztOffen = JSON.stringify(offen), tausch = jetztOffen === offenWar, fehler = new Set(); offenWar = jetztOffen;
  const plan = neu.flatMap(name => vork[name].map(v => ({ name, ref: v.ref, an: gehoert[name].some(k => offen[k] && quelleAktiv(k, name, ortVon(v))) }))).sort((a, b) => (tausch ? b.an - a.an : a.an - b.an)), stand = Object.fromEntries(neu.map(n => [n, sig(n)]));
  for (const x of plan) {
    const an = { ...x.ref, sceneItemEnabled: x.an }; let r = await obsRequest('SetSceneItemEnabled', an); if (!r.ok) r = await obsRequest('SetSceneItemEnabled', an);
    if (!r.ok) { fehler.add(x.name); remember({ art: 'fehler', quelle: 'obs', text: appName() + '-Quelle „' + x.name + '“ nicht geschaltet – ' + r.fehler }); }
  }
  for (const name of neu) {
    if (!vork[name].length) remember({ art: 'fehler', quelle: 'obs', text: appName() + '-Quelle „' + name + '“ in keiner Szene gefunden (auch nicht in der Hochkant-Leinwand)' });
    // Nur wirklich Geschaltetes als erledigt merken – sonst bliebe ein Fehler bis zum nächsten Verbinden stehen
    if (!fehler.has(name)) { quellenStand[name] = stand[name]; delete quellenVersuche[name]; }
    else if (obs.status === 'verbunden' && (quellenVersuche[name] = (quellenVersuche[name] || 0) + 1) <= 3) { clearTimeout(quellenTimer); quellenTimer = setTimeout(obsQuellenSync, 3000); }
  }
}
// Lage & Größe der OBS-Quellen (Spiel, Drucker, Schreibtisch) an die Fenster im Hintergrund anpassen – sonst ändert der Breite-Regler nur das Loch,
// das Spielbild darunter bleibt gleich groß. Gleiche Rechnung wie im Hintergrund-Overlay (rect), in Pixeln der OBS-Arbeitsfläche.
let lageStand = '', lageLaeuft = false, lageNochmal = false, lageTimer = null;
// Alle Szenen in allen OBS-Leinwänden (OBS 32+: z. B. die Hochkant-Leinwand von Aitum Vertical ist eine eigene „Canvas“ mit eigenen Szenen;
// ältere OBS ohne Leinwände: nur die normalen Szenen). Szenen werden über ihre UUID angesprochen, dann ist die Leinwand egal.
async function obsSzenenAlle() {
  const out = [];
  const cl = await obsRequest('GetCanvasList', {});
  if (cl.ok && Array.isArray(cl.data.canvases) && cl.data.canvases.length) {
    for (const c of cl.data.canvases) {
      const haupt = !!(c.canvasFlags || {}).MAIN, vs = c.canvasVideoSettings || {};
      const r = await obsRequest('GetSceneList', haupt ? {} : { canvasUuid: c.canvasUuid }); if (!r.ok) continue;
      for (const sc of r.data.scenes || []) out.push({ ref: sc.sceneUuid ? { sceneUuid: sc.sceneUuid } : { sceneName: sc.sceneName, ...(haupt ? {} : { canvasUuid: c.canvasUuid }) }, name: sc.sceneName,
        leinwand: { id: c.canvasUuid, name: c.canvasName || '', haupt, w: Number(vs.baseWidth) || 0, h: Number(vs.baseHeight) || 0 } });
    }
  } else for (const sceneName of obs.szenen) out.push({ ref: { sceneName }, name: sceneName, leinwand: { id: 'haupt', name: '', haupt: true, w: 0, h: 0 } });
  return out;
}
// Alle Vorkommen einer Quelle: Szenen und Gruppen darin, in allen Leinwänden
const ortVon = v => { const { sceneItemId, ...ort } = v.ref; return JSON.stringify(ort); };
async function quellVorkommenAlle(namen, szenen) {
  const treffer = Object.fromEntries(namen.map(n => [n, []]));
  for (const sz of szenen) {
    const r = await obsRequest('GetSceneItemList', sz.ref); if (!r.ok) continue;
    for (const it of r.data.sceneItems || []) {
      if (Object.hasOwn(treffer, it.sourceName)) treffer[it.sourceName].push({ szene: sz.name, ref: { ...sz.ref, sceneItemId: it.sceneItemId }, leinwand: sz.leinwand });
      if (it.isGroup) {
        const gref = it.sourceUuid ? { sceneUuid: it.sourceUuid } : { sceneName: it.sourceName, ...(sz.ref.canvasUuid ? { canvasUuid: sz.ref.canvasUuid } : {}) };
        const g = await obsRequest('GetGroupSceneItemList', gref);
        if (g.ok) for (const gi of g.data.sceneItems || []) if (Object.hasOwn(treffer, gi.sourceName)) treffer[gi.sourceName].push({ szene: sz.name, gruppe: true, ref: { ...gref, sceneItemId: gi.sceneItemId }, leinwand: sz.leinwand });
      }
    }
  }
  return treffer;
}
// Je Leinwand bekommt die erste Quelle eines Fensters, die dort vorkommt, Lage & Größe – in der Hochkant-Leinwand nach den Hochkant-Werten, in der Quer-Leinwand nach den Quer-Werten.
async function obsLageSync() {
  const q = saved.obs.quellen || {};
  if (saved.obs.lage === false || !saved.obs.an || obs.status !== 'verbunden' || !(q.spiel || q.drucker || q.schreibtisch)) return;
  if (lageLaeuft) { lageNochmal = true; return; }
  lageLaeuft = true;
  try {
    const vs = await obsRequest('GetVideoSettings', {});
    const hauptW = vs.ok ? vs.data.baseWidth : 1920, hauptH = vs.ok ? vs.data.baseHeight : 1080, h = settingsFor('hinten');
    const num = (v, d) => (v === '' || v === undefined || v === null || isNaN(Number(v)) ? d : Number(v));
    const QK = ['Wann', 'X', 'Y', 'Breite', 'Hoehe', 'Format'];
    const szenen = await obsSzenenAlle();
    const fenster = [[1, quellNamen(q.spiel)], [2, quellNamen(q.drucker)], [3, quellNamen(q.schreibtisch)]].filter(([, n]) => n.length);
    const vork = await quellVorkommenAlle([...new Set(fenster.flatMap(([, namen]) => namen))], szenen);
    const plan = [];
    for (const [n, namen] of fenster) {
      const gewaehlt = {}, folge = quellWahl(QUELL_FENSTER[n]).folge;   // je Leinwand die erste passende Quelle (dort aber in allen Szenen) und alle, die am Tablet schon ausgewählt wurden
      for (const name of namen) for (const v of vork[name]) {
        if ((gewaehlt[v.leinwand.id] ||= name) !== name && (v.gruppe || !folge.includes(name))) continue;
        const BW = v.leinwand.haupt ? hauptW : (v.leinwand.w || 1080), BH = v.leinwand.haupt ? hauptH : (v.leinwand.h || 1920), quer = BW > BH;
        const eigen = szenenLage(v.leinwand.haupt ? v.szene : obs.aktuell, quer ? 'quer' : 'hoch')['f' + n];
        const g = k => eigen ? eigen[{ X: 'x', Y: 'y', Breite: 'b', Hoehe: 'h', Format: 'format' }[k]] : (quer && h['f' + n + 'QuerEigen'] !== false && QK.includes(k) && h['f' + n + 'Q' + k] !== undefined && h['f' + n + 'Q' + k] !== '') ? h['f' + n + 'Q' + k] : h['f' + n + k];
        const W = BW * num(g('Breite'), 80) / 100, fmt = { '16:9': 16 / 9, '4:3': 4 / 3, '9:16': 9 / 16, '1:1': 1 }[g('Format')];
        const H = fmt ? W / fmt : BH * num(g('Hoehe'), 30) / 100;
        plan.push({ ref: v.ref, x: Math.round(BW * num(g('X'), 50) / 100 - W / 2), y: Math.round(BH * num(g('Y'), 40) / 100 - H / 2), w: Math.round(W), h: Math.round(H) });
      }
    }
    const stand = JSON.stringify([hauptW, hauptH, plan]); if (stand === lageStand) return;
    for (const z of plan) await obsRequest('SetSceneItemTransform', { ...z.ref, sceneItemTransform: { positionX: z.x, positionY: z.y, alignment: 5, rotation: 0,
      boundsType: 'OBS_BOUNDS_SCALE_OUTER', boundsAlignment: 0, boundsWidth: Math.max(1, z.w), boundsHeight: Math.max(1, z.h) } });
    lageStand = stand;
  } finally { lageLaeuft = false; if (lageNochmal) { lageNochmal = false; obsLageSync(); } }
}
// Szene schalten und nachsehen, ob OBS sie wirklich zeigt; sonst einmal wiederholen. Der letzte Tipp gewinnt (szeneNr).
let szeneNr = 0, szeneOffen = null;
async function szeneSchalten(sceneName) {
  const nr = ++szeneNr; let r;
  for (let i = 0; i < 2; i++) {
    r = await obsRequest('SetCurrentProgramScene', { sceneName });
    if (nr !== szeneNr) return { ok: true, ueberholt: true };
    if (r.ok) {
      const p = await obsRequest('GetCurrentProgramScene', {}), ist = p.ok && (p.data.sceneName || p.data.currentProgramSceneName);
      if (nr !== szeneNr) return { ok: true, ueberholt: true };
      if (!ist || ist === sceneName) return r;   // ohne Auskunft (ältere Gegenstelle) gilt die Bestätigung
      r = { ok: false, fehler: appName() + ' zeigt weiter „' + ist + '“' };
    } else if (obs.status !== 'verbunden') { szeneOffen = { seit: Date.now() }; break; }
    await new Promise(f => setTimeout(f, 400)); if (nr !== szeneNr) return { ok: true, ueberholt: true };
  }
  return r;
}
// Fensterknopf wechselt auf Wunsch auch die OBS-Szene (saved.obs.fensterSzenen {1,2,3}); beim Ausschalten geht es zurück.
// Hat jemand die Szene inzwischen anders gewechselt (OBS von Hand, neuer Hintergrund), bleibt sie beim Ausschalten stehen.
let fensterSzene = null;   // {szene, zurueck, at}
async function szeneFuerFenster(nr, an) {
  const wahl = saved.obs.fensterSzenen || {}, eigene = wahl[nr]; if (!eigene || !saved.obs.an) return '';
  const nah = !!fensterSzene && (obs.aktuell === fensterSzene.szene || Date.now() - fensterSzene.at < 2500);
  let ziel = eigene;
  if (!an) {
    if (!nah || fensterSzene.nr !== nr) return '';
    const offen = [2, 3, 1].find(x => x !== nr && wahl[x] && saved.fenster[x] === true && fensterSichtbar(x));   // ein anderes Fenster mit eigener Szene ist noch an
    ziel = offen ? wahl[offen] : fensterSzene.zurueck; fensterSzene = offen ? { nr: offen, szene: ziel, zurueck: fensterSzene.zurueck, at: Date.now() } : null;
    if (!ziel) return '';
  }
  if (obs.status !== 'verbunden') return appName() + ' nicht verbunden, Szene nicht gewechselt';
  if (obs.szenen.length && !obs.szenen.includes(ziel)) return appName() + '-Szene „' + ziel + '“ gibt es nicht';
  if (an) { const zurueck = nah ? fensterSzene.zurueck : obs.aktuell; fensterSzene = { nr, szene: ziel, zurueck: zurueck === ziel ? '' : zurueck, at: Date.now() }; }
  await quellenVoraus(); const r = await szeneSchalten(ziel); if (r.ueberholt) return '';
  if (r.ok) return 'Szene „' + ziel + '“';
  if (an) fensterSzene = null; remember({ art: 'fehler', quelle: 'obs', text: 'Szene „' + ziel + '“ nicht geschaltet – ' + r.fehler }); return 'Szene nicht gewechselt: ' + r.fehler;
}
// Während OBS getrennt war, wurde der Hintergrund gewechselt → Szene nachholen (nach über 10 Minuten nicht mehr, sonst springt das Bild überraschend)
function szeneNachholen() {
  const o = szeneOffen; szeneOffen = null; if (!o) return;
  if (Date.now() - o.seit > 600e3) return remember({ art: 'fehler', quelle: 'obs', text: appName() + ' ist wieder da. Die Szene habe ich nicht mehr umgeschaltet (länger als 10 Minuten her) – Hintergrund einmal antippen' });
  setModus(saved.modus, saved.modus === 'zocken' ? saved.spiel : undefined, 'obs-nachgeholt').then(t => { if (String(t).startsWith('OK:')) remember({ art: 'aktion', quelle: 'obs', text: 'Szene nach Verbindungsabbruch nachgeholt: ' + t.slice(3) }); });
}
// Welches Fenster schließt beim Einschalten welche anderen (Studio → OBS & Fenster-Quellen); Vorgabe: Spielfenster und Kameras wechseln sich ab
const FENSTER_ZU = { 1: [2, 3, 'monitor'], 2: [1], 3: [1] };
function fensterRegeln() {
  const r = saved.fensterRegeln || {}, zu = r.zu || {};
  return { zu: Object.fromEntries([1, 2, 3].map(n => [n, Array.isArray(zu[n]) ? [1, 2, 3, 'monitor'].filter(x => x !== n && zu[n].includes(x)) : FENSTER_ZU[n]])), zurueck: r.zurueck !== false };
}
function fensterZu(nr) {   // schließt, was die Regel sagt; gibt die Namen der wirklich geschlossenen zurück
  const weg = [];
  for (const x of fensterRegeln().zu[nr]) {
    if (x === 'monitor') { if (saved.monitor) { saved.monitor = false; weg.push('Wand-Monitor'); } }
    else if (x === 1) { if (spielZu()) weg.push('Spielfenster'); }
    else if (fensterSichtbar(x)) { saved.fenster[x] = false; weg.push(kamName(x)); }
  }
  return weg;
}
// Schließt eine Kamera das Spielfenster: Gemerkt wird, wie es vorher stand: letzte Kamera aus oder neuer Hintergrund → wieder so
function spielZu() { if (!fensterSichtbar(1)) return false; saved.spielVorher = { wert: saved.fenster[1] ?? null }; saved.fenster[1] = false; return true; }
function spielZurueck() { const v = saved.spielVorher; delete saved.spielVorher; if (!v) return false; saved.fenster[1] = v.wert ?? null; return true; }
function setModus(modus, spielId, quelle, fromObs, neu = false) {   // neu = anderes Profil: alles senden, aber Fenster und Musik des Profils so lassen
  if (modus !== 'zocken' && spielId === undefined) { const p = saved.spiele.find(x => x.id === 'party-buehne') || saved.spiele.find(x => x.kategorie === 'party'); if (p) { modus = 'zocken'; spielId = p.id; } }
  const m = modus === 'zocken' ? 'zocken' : 'party';
  const changed = neu || m !== saved.modus || (spielId !== undefined && spielId !== saved.spiel);
  const spielfensterVorher = fensterSichtbar(1);
  if (changed) fensterSzene = null;   // neuer Hintergrund bestimmt die Szene selbst
  saved.modus = m;
  if (spielId !== undefined) saved.spiel = saved.spiele.some(x => x.id === spielId) ? spielId : '';
  const wiederDa = changed && !neu && spielZurueck();
  // Geht durch den Wechsel das Spielfenster auf (z. B. Talk → WoW), gilt dieselbe Regel wie beim Spielfenster-Knopf:
  // die eingestellten anderen Fenster zu (und damit auch ihre OBS-Quellen)
  if ((changed && !neu && !spielfensterVorher && fensterSichtbar(1) && fensterZu(1).length) || wiederDa) broadcast('fensterstand', { fenster: fensterStand(), monitor: monitorArt() }, ['hinten']);
  saveSettings();
  if (changed) {
    broadcast('modus', { modus: saved.modus, spiel: spielInfo() }); quellenWechsel(); fensterMelden(); silvTakt();
    // Musik je Spiel: beim Zocken die Musik des Spiels, zurück in Modus 1 wieder Standard (nur wenn das Spiel sie gesetzt hatte)
    const sp = saved.spiele.find(x => x.id === saved.spiel);
    if (neu) broadcast('musik', musikInfo());
    else if (m === 'zocken' && sp && sp.musik && sp.musik !== saved.musik.titel && saved.musik.titel !== 'aus') setMusik({ titel: sp.musik, vonSpiel: true });
    // Hintergrund ohne eigene Musik: hatte der vorige Hintergrund die Musik gesetzt → zurück zur Standardmusik (von Hand gewählte Musik bleibt)
    else if ((m === 'party' || (sp && !sp.musik)) && saved.musik.vonSpiel && saved.musik.titel !== 'aus') setMusik({ titel: 'standard' });
    if (sp && !sp.ohneFenster) saved.letztesMitFenster = sp.id;
    hueRuhe();
    remember({ art: 'modus', quelle, text: saved.modus + (saved.modus === 'zocken' && spielInfo() ? ' · ' + spielInfo().name : '') });
  }
  // Rückmeldung für die Steuerung: was ist mit OBS passiert?
  let obsInfo = '';
  if (!fromObs) {
    const sp = saved.spiele.find(x => x.id === saved.spiel);
    // Spiel mit eigener Szene › Talk-Runde (ohne Spielfenster) → Party-Szene › Zock-Szene
    let scene = m === 'zocken' ? (sp && sp.szene) || (sp && sp.ohneFenster ? saved.obs.szeneParty || saved.obs.szeneZocken : saved.obs.szeneZocken) : saved.obs.szeneParty;
    let geraten = false;
    if (!scene && saved.obs.an && saved.obs.steuern && obs.status === 'verbunden') { scene = rateSzene(m === 'zocken' && !(sp && sp.ohneFenster) ? 'zocken' : 'party'); geraten = !!scene; }
    // Schalter „OBS-Szene wechselt mit“ aus: nur Hintergrund, Musik und Licht wechseln, die Szene bleibt stehen
    if (saved.obs.an && saved.obs.steuern && saved.obs.szeneBleibt) { szeneOffen = null; return Promise.resolve(obs.aktuell ? 'OK:' + obs.aktuell + ' (bleibt stehen)' : ''); }
    if (!saved.obs.an) obsInfo = appName() + '-Kopplung ist aus (Studio → OBS & Fenster-Quellen)';
    else if (!saved.obs.steuern) obsInfo = '„Hintergrund schaltet die ' + appName() + '-Szene“ ist aus';
    else if (!scene) obsInfo = 'Keine ' + appName() + '-Szene für ' + (sp ? '„' + sp.name + '“' : 'diesen Hintergrund') + ' eingestellt (Studio → OBS & Fenster-Quellen)';
    else if (obs.status !== 'verbunden') { obsInfo = appName() + ' nicht verbunden' + (obs.fehler ? ': ' + obs.fehler : '') + ' – Szene wird nachgeholt, sobald die Verbindung steht'; szeneOffen = { seit: Date.now() }; }
    else if (obs.szenen.length && !obs.szenen.includes(scene)) {
      // Name weicht ab (Groß/klein, Leerzeichen) oder Szene umbenannt → passende suchen
      const norm = x => String(x).toLowerCase().replace(/\s+/g, ' ').trim();
      const treffer = obs.szenen.find(n => norm(n) === norm(scene)) || rateSzene(m === 'zocken' && !(sp && sp.ohneFenster) ? 'zocken' : 'party');
      if (treffer) { const alt = scene; scene = treffer; geraten = norm(treffer) !== norm(alt); }
      else obsInfo = appName() + '-Szene „' + scene + '“ gibt es nicht (vorhanden: ' + obs.szenen.join(', ') + ')';
    }
    if (!obsInfo && scene && saved.obs.an && saved.obs.steuern && obs.status === 'verbunden') {
      szeneOffen = null;
      return quellenVoraus().then(() => szeneSchalten(scene)).then(r => {
        if (r.ueberholt) return '';
        if (!r.ok) { remember({ art: 'fehler', quelle: 'obs', text: 'Szene „' + scene + '“ nicht geschaltet – ' + r.fehler }); return 'Szene „' + scene + '“ nicht geschaltet – ' + r.fehler; }
        return 'OK:' + scene + (geraten ? ' (automatisch nach Namen gewählt – im Studio fest einstellen)' : '');
      });
    }
    if (obsInfo && saved.obs.an) remember({ art: 'fehler', quelle: 'obs', text: obsInfo });
  }
  return Promise.resolve(obsInfo);
}

// OBS (obs-websocket v5, in OBS ab Version 28 eingebaut: Werkzeuge → WebSocket-Server-Einstellungen)
const obs = { status: 'aus', fehler: '', szenen: [], aktuell: '', quellen: [] };
let ows = null, oretry = null, lastSetScene = '', lastSetAt = 0, reqId = 0;
const obsKurz = () => ({ an: !!saved.obs.an, app: saved.obs.app || 'obs', status: obs.status, fehler: obs.fehler, szene: obs.aktuell, stream: obsAusgabe.stream, dauer: obsAusgabe.stream && obsAusgabe.seit ? Date.now() - obsAusgabe.seit : null, warnung: obsAusgabe.stream ? STREAM_TEXT[puls.warnung] || '' : '' });
// Eigene Lage der Fenster 1–3 je OBS-Szene (Bildschirm-Ansicht → „Gilt für“); ohne Eintrag gilt die allgemeine Lage. Es zählt die laufende Szene der Hauptleinwand.
const szenenLage = (szene, fmt) => ((szene && saved.szenenLagen.find(x => x.szene === szene)) || {})[fmt] || {};
// Eine Hintergrund-Einstellung setzen (gleich der Vorgabe = nicht speichern)
function hintenSetzen(k, w) { const std = defaultsFor(saved.profil, 'hinten'); if (!(k in std)) return; const z = zielProfil('hinten', k).hinten; if (w === std[k]) delete z[k]; else z[k] = w; }
// Quer lief bisher „wie hochkant“ → Werte übernehmen, ab jetzt eigene
function querLoesen(id) { const h = settingsFor('hinten'); if (h[id + 'QuerEigen'] !== false) return; for (const k of ['Wann', 'X', 'Y', 'Breite', 'Hoehe', 'Format']) hintenSetzen(id + 'Q' + k, h[id + k]); hintenSetzen(id + 'QuerEigen', true); }
const flageInfo = () => ({ hoch: szenenLage(obs.aktuell, 'hoch'), quer: szenenLage(obs.aktuell, 'quer') });
let flageStand = '';
function flageMelden(vonHand) {   // vonHand = in der Bildschirm-Ansicht verschoben: Quelle zieht mit, ohne kurz auszugehen
  const s = JSON.stringify(flageInfo()); if (s === flageStand) return; if (flageStand && !vonHand && saved.obs.warten !== false) { quellenWechsel(); obsQuellenSync(); } flageStand = s;
  broadcast('fensterlage', flageInfo(), ['hinten']); clearTimeout(lageTimer); lageTimer = setTimeout(obsLageSync, 100);
}
let quellBildAlt = '';
const obsStatus = () => { flageMelden(); { const t = JSON.stringify(fensterSicht().quellen); if (t !== quellBildAlt) { quellBildAlt = t; broadcast('fenster', fensterSicht(), ['aktion', 'studio']); } } broadcast('obs', obs, ['studio']); broadcast('obskurz', obsKurz(), ['aktion']); if (obs.status !== 'verbunden' && toene) { toene = null; tonMelden(); } };
function obsSend(op, d) { if (ows && ows.readyState === 1) ows.send(JSON.stringify({ op, d })); }
const obsWartet = new Map();
// Anfrage an OBS; Promise mit der Antwort (oder Fehlertext nach 2 s)
function obsRequest(requestType, requestData) {
  if (requestType === 'SetCurrentProgramScene') { lastSetScene = requestData.sceneName; lastSetAt = Date.now(); }
  if (istStreamlabs()) return sl && sl.ue ? sl.ue.uebersetzen(requestType, requestData || {}) : Promise.resolve({ ok: false, fehler: 'Streamlabs nicht verbunden' });
  const requestId = String(++reqId);
  obsSend(6, { requestType, requestId, requestData });
  return new Promise(res => {
    const t = setTimeout(() => { obsWartet.delete(requestId); res({ ok: false, fehler: 'OBS antwortet nicht' }); }, requestType === 'GetSourceScreenshot' ? 6000 : 2000);
    obsWartet.set(requestId, d => { const st = d && d.requestStatus; clearTimeout(t); obsWartet.delete(requestId); res(st && st.result ? { ok: true, data: d.responseData || {} } : { ok: false, fehler: 'OBS: ' + ((st && st.comment) || 'Code ' + (st && st.code)) }); });
  });
}
// Szenen automatisch zuordnen, wenn im Studio keine gewählt ist (nach Namen)
function rateSzene(m) {
  const re = m === 'zocken' ? /zock|gam(e|ing)|spiel|play/i : /party|chat|talk|plaud|cam|kamera|haupt|main/i;
  return obs.szenen.find(n => re.test(n)) || '';
}
function obsScene(name) {
  obs.aktuell = name; obsStatus();
  if (!saved.obs.folgen) return;
  if (name === lastSetScene && Date.now() - lastSetAt < 5000) { lastSetScene = ''; return; } // Echo unserer eigenen Umschaltung (nur einmal schlucken)
  const sp = saved.spiele.find(x => x.szene && x.szene === name);
  if (sp) return setModus('zocken', sp.id, 'obs', true);
  if (saved.obs.szeneZocken && name === saved.obs.szeneZocken) {
    // Gaming-Szene, aber gerade läuft ein Hintergrund ohne Spielfenster (Talk, Party …) → zuletzt genutzter Hintergrund mit Spielfenster bzw. Zockerbude
    const jetzt = saved.spiele.find(x => x.id === saved.spiel);
    if (jetzt && jetzt.ohneFenster) { const ziel = saved.spiele.find(x => x.id === saved.letztesMitFenster && !x.ohneFenster) || saved.spiele.find(x => x.id === 'zockerbude') || saved.spiele.find(x => !x.ohneFenster); if (ziel) return setModus('zocken', ziel.id, 'obs', true); }
    return setModus('zocken', undefined, 'obs', true);
  }
  if (saved.obs.szeneParty && name === saved.obs.szeneParty) return setModus('party', undefined, 'obs', true);
}
const obsAusgabe = { stream: false, vcam: false, seit: 0 };
const obsLiveMelden = () => { streamGewechselt(); clipStreamWechsel(); broadcast('obskurz', obsKurz(), ['aktion']); return diensteObs(obsAusgabe.stream || (saved.dienste.ausloeser === 'stream+vcam' && obsAusgabe.vcam)); };
// Clip-Knopf: OBS hält mit dem Wiederholungspuffer die letzten Sekunden bereit, der Knopf speichert sie als Video auf dem PC.
// Einschalten muss Michael den Puffer in OBS selbst (Einstellungen → Ausgabe); am OBS-Profil ändern wir nichts.
saved.clips ||= [];
const clip = { moeglich: null, laeuft: false, vonUns: false, fehler: '', streamSeit: 0, stream: false, wartet: null, job: null };
const CLIP_HILFE = 'In OBS fehlt der Wiederholungspuffer: Einstellungen → Ausgabe → „Wiederholungspuffer aktivieren“ anhaken.';
const clipInfo = () => ({ moeglich: clip.moeglich !== false, laeuft: clip.laeuft, auto: saved.obs.clipAuto !== false, hoch: saved.obs.clipHoch !== false, fehler: clip.fehler, liste: saved.clips, letzter: (saved.clips[0] || {}).at || 0 });
const clipMelden = () => broadcast('clip', clipInfo(), ['aktion', 'studio']);
const clipBereit = () => (istStreamlabs() ? 'Clips gehen nur mit OBS, nicht mit Streamlabs' : !saved.obs.an || obs.status !== 'verbunden' ? 'OBS ist nicht verbunden' : '');
async function clipPuffer(an) {
  const f = clipBereit(); if (f) return { ok: false, fehler: f };
  const st = await obsRequest('GetReplayBufferStatus', {}); if (!st.ok) { clip.moeglich = false; clip.laeuft = false; clip.fehler = CLIP_HILFE; clipMelden(); return { ok: false, fehler: CLIP_HILFE }; }
  clip.moeglich = true; clip.fehler = '';
  if (!!st.data.outputActive !== an) { const r = await obsRequest(an ? 'StartReplayBuffer' : 'StopReplayBuffer', {}); if (!r.ok) { clip.fehler = r.fehler; clipMelden(); return { ok: false, fehler: r.fehler }; } clip.vonUns = an; }
  clip.laeuft = an; if (an) setTimeout(() => clipHochPuffer(true).catch(() => {}), 1500); clipMelden(); return { ok: true };
}
async function clipNachVerbinden() {   // nach dem (Neu-)Verbinden: Stand holen, bei laufendem Stream gleich einschalten
  if (istStreamlabs()) return; const st = await obsRequest('GetReplayBufferStatus', {});
  clip.moeglich = st.ok; clip.laeuft = !!(st.ok && st.data.outputActive); clip.fehler = st.ok ? '' : CLIP_HILFE;
  if (st.ok && !clip.laeuft && obsAusgabe.stream && saved.obs.clipAuto !== false) await clipPuffer(true); else clipMelden();
}
function clipStreamWechsel() {
  if (obsAusgabe.stream === clip.stream) return; clip.stream = obsAusgabe.stream;
  if (clip.stream) { clip.streamSeit = Date.now(); if (saved.obs.clipAuto !== false && !istStreamlabs()) clipPuffer(true); }
  else { clip.streamSeit = 0; if (clip.hochVonUns && obs.status === 'verbunden') clipHochPuffer(false).catch(() => {}); if (clip.vonUns && clip.laeuft && obs.status === 'verbunden') clipPuffer(false); }
}
function clipEreignis(art, d) {
  if (art === 'ReplayBufferStateChanged') { clip.laeuft = !!d.outputActive; if (!clip.laeuft) clip.vonUns = false; return clipMelden(); }
  const datei = kurz(String(d.savedReplayPath || '').split(/[\\/]/).pop(), 160), vorher = letzte.find(x => Date.now() - (x.at || 0) < 120000);
  saved.clips.unshift({ at: Date.now(), datei, streamMin: clip.streamSeit ? Math.floor((Date.now() - clip.streamSeit) / 60000) : null, anlass: vorher ? kurz([vorher.name, vorher.text].filter(Boolean).join(' '), 90) : '' });
  saved.clips.length = Math.min(saved.clips.length, 60); saveSettings(); clipMelden(); remember({ art: 'aktion', quelle: 'clip', text: '🎬 Clip gespeichert: ' + (datei || 'auf dem PC') });
  if (clip.wartet) clip.wartet(true);
}
// Hochkant-Plugin (Aitum Vertical, Restream Vertical): eigener Puffer „Backtrack“. Beide melden sich unter demselben Namen.
const HOCH_PLUGIN = 'aitum-vertical-canvas';
async function hochPlugin(requestType) { const r = await obsRequest('CallVendorRequest', { vendorName: HOCH_PLUGIN, requestType, requestData: {} }), d = r.ok ? r.data.responseData || {} : {}; return d.success === true ? d : null; }
async function clipHochPuffer(an) {   // nur wenn der normale Puffer läuft: ohne ihn öffnet das Plugin in OBS ein Fehlerfenster
  if (saved.obs.clipHoch === false || clipBereit()) return; const d = await hochPlugin('status'); if (!d || !!d.backtrack === an) return;
  if (an ? clip.laeuft : clip.hochVonUns) { await hochPlugin(an ? 'start_backtrack' : 'stop_backtrack'); clip.hochVonUns = an; }
}
async function clipHoch() {   // → Zusatz für die Rückmeldung am Tablet
  if (saved.obs.clipHoch === false) return ''; const d = await hochPlugin('status'); if (!d) return '';
  if (!d.backtrack) { await clipHochPuffer(true); return ' · Hochkant ist ab dem nächsten Clip dabei'; }
  const da = new Promise(res => { clip.hochWartet = res; setTimeout(() => res(false), 6000); }), r = await hochPlugin('save_backtrack'), gut = r && await da; clip.hochWartet = null;
  return gut ? ' · auch hochkant' : ' · Hochkant nicht bestätigt';
}
function clipSpeichern() {   // zwei schnelle Tipper = ein Clip
  clip.job ||= (async () => {
    const f = clipBereit(); if (f) return { ok: false, label: 'Clip: ' + f };
    const war = await obsRequest('GetReplayBufferStatus', {});
    if (!war.ok || !war.data.outputActive) { const r = await clipPuffer(true); return { ok: false, label: r.ok ? 'Clip-Puffer war aus und läuft jetzt. Beim nächsten Tipp wird gespeichert.' : 'Clip: ' + r.fehler }; }
    clip.laeuft = true; const da = new Promise(res => { clip.wartet = res; setTimeout(() => res(false), 10000); });
    const r = await obsRequest('SaveReplayBuffer', {}); if (!r.ok) return { ok: false, label: 'Clip nicht gespeichert – ' + r.fehler };
    const [gut, hoch] = await Promise.all([da, clipHoch().catch(() => '')]); if (gut && saved.clips[0] && / auch hochkant$/.test(hoch)) { saved.clips[0].hoch = true; saveSettings(); clipMelden(); }
    return gut ? { ok: true, label: '🎬 Clip gespeichert' + (saved.clips[0] && saved.clips[0].datei ? ': ' + saved.clips[0].datei : '') + hoch } : { ok: false, label: 'OBS hat den Clip noch nicht bestätigt – bitte im Aufnahme-Ordner nachsehen' };
  })().finally(() => { clip.job = null; clip.wartet = null; });
  return clip.job;
}
// ---------- Regie: laufende Ansage, Ton aus OBS, Stream-Zustand, Ablauf „Stream beginnen/beenden“, Vorschau, Rückgängig ----------
saved.ansage = ansageLaden(saved.ansage);
const ansageMelden = () => broadcast('ansage', ansageKurz(saved.ansage), ['aktion', 'studio']);
function ansageSetzen(a) { saved.ansage = a; saveSettings(); ansageMelden(); }
if (saved.ansage) setTimeout(() => hueAnsage(saved.ansage ? saved.ansage.id : 'aus'), 4000);
// Knöpfe, die im Bild etwas zeigen sollen: ohne Animationsquelle passiert dort nichts, das muss am Tablet stehen
function knopfHinweis(a) {
  if (['monitor', 'fenster', 'ruhe'].includes(a.id)) return a.id === 'fenster' && saved.obs.an && obs.status !== 'verbunden' && Object.values(saved.obs.quellen || {}).some(Boolean) ? appName() + ' ist nicht verbunden, deine Kameraquellen dort schalten gerade nicht mit.' : '';
  return quellenListe().some(q => q.rolle === 'vorne') ? '' : 'In ' + appName() + ' ist gerade keine Animationsquelle verbunden. Im Bild ist davon nichts zu sehen.';
}
// Im Studio bewusst umgestellt („Chat zeigen“, „Fenster zeigen“ …) → der Knopfstand vom Tablet gilt nicht länger. Ein neuer Hintergrund ändert daran nichts.
function knopfAufheben(vorher) {
  const v = settingsFor('vorne'), h = settingsFor('hinten'), neu = (b, n, ...k) => k.some(x => b[x] !== n[x]); let zwang = false, fenster = false;
  if (neu(vorher.vorne, v, 'chatWann')) { saved.zwang.chat = null; zwang = true; } if (neu(vorher.vorne, v, 'spWann', 'spQWann', 'spArt')) { saved.zwang.streamprint = null; zwang = true; }
  if (neu(vorher.vorne, v, 'zielAn')) { saved.ziel.aus = null; broadcast('ziel', zielInfo(), ZIEL_ROLLEN); zwang = true; }
  for (const n of [1, 2, 3]) if (neu(vorher.hinten, h, 'f' + n + 'Wann', 'f' + n + 'QWann')) { saved.fenster[n] = null; if (n === 1) delete saved.spielVorher; fenster = true; }
  if (neu(vorher.hinten, h, 'musikLautstaerke', 'atmoAn', 'atmoLautstaerke')) { delete saved.musik.lautstaerke; delete saved.atmo.an; delete saved.atmo.lautstaerke; broadcast('musik', musikInfo()); }
  if (fenster) broadcast('fensterstand', { fenster: fensterStand(), monitor: monitorArt() }, ['hinten']); if (zwang || fenster) fensterMelden();
}
// Früher hatten Tablet und Studio getrennte Lautstärken; was zuletzt galt, wird der gemeinsame Wert
for (const [o, k, f] of [[saved.musik, 'lautstaerke', 'musikLautstaerke'], [saved.atmo, 'an', 'atmoAn'], [saved.atmo, 'lautstaerke', 'atmoLautstaerke']]) if (o[k] !== undefined) { if (o[k] !== null) hintenSetzen(f, o[k]); delete o[k]; }

// Ton: Mikrofone und Lautstärken liegen in OBS, hier wird nur gelesen und geschaltet
saved.ton = { mikro: [], regler: [], pause: false, vonUns: [], ...(saved.ton || {}) };
let toene = null, tonMics = [], tonTimer = null, tonLauf = null;
const mikroNamen = () => { const da = (toene || []).map(x => x.name), w = saved.ton.mikro.filter(n => da.includes(n)); return w.length ? w : saved.ton.mikro.length ? [] : tonMics.filter(n => da.includes(n)); };
function tonInfo() {
  const m = mikroNamen(), l = toene || [], grund = istStreamlabs() ? 'Mikrofon und Lautstärken gehen nur mit OBS, nicht mit Streamlabs.' : !saved.obs.an ? 'Die Verbindung zu OBS ist ausgeschaltet.' : !toene ? 'OBS ist nicht verbunden.' : '';
  return { grund: grund || (m.length ? '' : saved.ton.mikro.length ? 'Dein Mikrofon „' + saved.ton.mikro[0] + '“ gibt es in OBS nicht mehr. Im Studio unter „Ton“ neu wählen.' : 'Noch kein Mikrofon gewählt. Im Studio unter „Ton“ einstellen.'), obs: !!toene, mikro: m, mikroStumm: m.length ? m.every(n => (l.find(x => x.name === n) || {}).stumm) : null,
    regler: saved.ton.regler.length ? saved.ton.regler.map(n => l.find(x => x.name === n)).filter(Boolean) : l.filter(x => !x.eigen).slice(0, 6), alle: l };
}
let tonLetzt = '';
function tonMelden() { const t = JSON.stringify(tonInfo()); if (t === tonLetzt) return; tonLetzt = t; broadcast('ton', JSON.parse(t), ['aktion', 'studio']); }
function tonLaden() {
  return (tonLauf ||= (async () => {
    if (istStreamlabs() || obs.status !== 'verbunden') { toene = null; return tonMelden(); }
    const [l, s] = await Promise.all([obsRequest('GetInputList', {}), obsRequest('GetSpecialInputs', {})]); if (!l.ok) return;
    tonMics = s.ok ? ['mic1', 'mic2', 'mic3', 'mic4'].map(k => s.data[k]).filter(Boolean) : [];
    const roh = await Promise.all((l.data.inputs || []).slice(0, 80).map(async x => { const inputName = x.inputName, [m, v] = await Promise.all([obsRequest('GetInputMute', { inputName }), obsRequest('GetInputVolume', { inputName })]);
      return m.ok && v.ok ? { name: inputName, stumm: !!m.data.inputMuted, db: dbRund(v.data.inputVolumeDb), eigen: x.inputKind === 'browser_source' || /^(LS |Live-Studio )/.test(inputName) } : null; }));   // Quellen ohne Ton lehnt OBS hier ab
    toene = roh.filter(Boolean); tonMelden();
  })().catch(e => console.error('Ton:', e.message)).finally(() => { tonLauf = null; }));
}
const dbRund = d => (Number.isFinite(d) ? Math.max(-60, Math.round(d * 2) / 2) : -60);
function tonEreignis(d) { const x = (toene || []).find(y => y.name === d.inputName); if (!x) return; if (typeof d.inputMuted === 'boolean') { x.stumm = d.inputMuted; if (!x.stumm) saved.ton.vonUns = saved.ton.vonUns.filter(n => n !== x.name); } if (d.inputVolumeDb !== undefined) x.db = dbRund(d.inputVolumeDb); tonMelden(); }
async function mikroSchalten(an, nur) {
  const m = nur || mikroNamen(), fehler = []; for (const inputName of m) { const r = await obsRequest('SetInputMute', { inputName, inputMuted: !an }), x = (toene || []).find(y => y.name === inputName); if (r.ok) { if (x) x.stumm = !an; } else fehler.push(r.fehler); }
  tonMelden(); return fehler[0] || '';
}
// Auf Wunsch: BRB und Pause schalten das Mikrofon stumm. Wieder auf geht es nur, wenn wir es waren, und nur durch einen Tipp.
async function mikroZurAnsage(id, gezeigt, sicher) {
  if (['brb', 'pause'].includes(id)) { if (!(saved.ton.pause || sicher) || tonInfo().mikroStumm !== false) return ''; const offen = mikroNamen().filter(n => !(toene.find(x => x.name === n) || {}).stumm), f = await mikroSchalten(false, offen); if (f) return '⚠ Mikrofon ist noch offen: ' + f; saved.ton.vonUns = offen; saveSettings(); return 'Mikrofon stumm'; }
  if (!saved.ton.vonUns.length || !['weiter', 'aus'].includes(gezeigt)) return ''; const l = saved.ton.vonUns.filter(n => (toene || []).some(x => x.name === n && x.stumm)); saved.ton.vonUns = []; saveSettings(); if (!l.length) return '';
  const f = await mikroSchalten(true, l); return f ? '⚠ Mikrofon ist noch stumm: ' + f : 'Mikrofon wieder an';
}

// Läuft der Stream sauber? Nur solange gestreamt wird, alle 5 s
let puls = { warnung: '', max: 0 }, warLive = false;
async function streamPuls() {
  if (!obsAusgabe.stream || obs.status !== 'verbunden' || istStreamlabs()) { if (puls.warnung) { puls.warnung = ''; broadcast('obskurz', obsKurz(), ['aktion']); } return; }
  const [a, b] = await Promise.all([obsRequest('GetStreamStatus', {}), obsRequest('GetStats', {})]); if (!a.ok) return; const s = a.data, t = b.ok ? b.data : {}, alt = puls.warnung;
  if (s.outputDuration > 0) obsAusgabe.seit = Date.now() - s.outputDuration;
  puls = { ...puls, ...streamBewerten(puls, { stau: Number(s.outputCongestion) || 0, verbindetNeu: !!s.outputReconnecting, netzWeg: s.outputSkippedFrames, netzGesamt: s.outputTotalFrames, bildWeg: t.renderSkippedFrames, bildGesamt: t.renderTotalFrames, codeWeg: t.outputSkippedFrames, codeGesamt: t.outputTotalFrames }) };
  if (puls.warnung !== alt) { broadcast('obskurz', obsKurz(), ['aktion']); if (puls.warnung) remember({ art: 'fehler', quelle: 'obs', text: STREAM_TEXT[puls.warnung] }); }
}
setInterval(() => streamPuls().catch(() => {}), Number(process.env.NODE_ENV !== 'production' && process.env.STREAM_MS) || 5000);
function streamGewechselt() {
  if (obsAusgabe.stream === warLive) return; warLive = obsAusgabe.stream;
  if (warLive) { if (!obsAusgabe.seit) obsAusgabe.seit = Date.now(); puls = { warnung: '', max: 0 }; saved.streamStart = { at: obsAusgabe.seit, werte: { ...zielWerte() }, clips: saved.clips.length ? saved.clips[0].at : 0 }; saveSettings(); }
  else {
    const st = saved.streamStart || { at: obsAusgabe.seit || Date.now(), werte: {} }, w = zielWerte(), diff = Object.fromEntries(Object.entries(w).map(([k, n]) => [k, n >= (st.werte[k] || 0) ? n - (st.werte[k] || 0) : n]));
    saved.letzterStream = { at: Date.now(), ...zusammenfassung({ dauerMs: Date.now() - (obsAusgabe.seit || st.at), werte: diff, top: topListe(3), clips: saved.clips.filter(x => x.at >= st.at).length, zuschauer: puls.max }) }; delete saved.streamStart; obsAusgabe.seit = 0; puls = { warnung: '', max: 0 };
    if (saved.ansage) { ansageSetzen(null); hueAnsage('aus'); broadcast('aktion', { id: 'szene:aus' }, ['vorne']); }   // eine Ansage von heute soll nicht im nächsten Stream stehen
  }
  ablaufMelden();
}
const zielWerte = () => saved.ziel.werte || {};

// Ablauf „Stream beginnen / beenden“. Startet nie von selbst: Schalter im Studio, PIN-Sitzung und eine einmalige Freigabe, dann Countdown mit „Abbrechen“.
saved.ablauf = { an: false, vorlauf: 5, ende: 20, ...(saved.ablauf || {}) };
const frei = freigaben(); let ablauf = null;
const ablaufGrund = () => (istStreamlabs() ? 'Geht nur mit OBS, nicht mit Streamlabs.' : !saved.ablauf.an ? 'Ausgeschaltet. Einschalten: Studio → Tablet-Steuerung → „Stream vom Tablet starten“.' : !modPin.da() ? 'Erst eine PIN festlegen: Studio → Verbindungen → Moderation.' : !saved.obs.an || obs.status !== 'verbunden' ? 'OBS ist nicht verbunden.' : '');
const ablaufInfo = () => ({ ...saved.ablauf, grund: ablaufGrund(), stream: obsAusgabe.stream, laeuft: ablauf ? { art: ablauf.art, rest: Math.max(0, ablauf.bis - Date.now()) } : null, fehler: ablaufFehler, letzter: saved.letzterStream || null });
let ablaufFehler = ''; const ablaufMelden = () => broadcast('ablauf', ablaufInfo(), ['aktion', 'studio']);
function ablaufAbbrechen(quelle) { if (!ablauf || ablauf.fest) return false; clearTimeout(ablauf.t); const art = ablauf.art; ablauf = null; remember({ art: 'aktion', quelle: 'knopf', text: 'Stream-' + (art === 'start' ? 'Start' : 'Ende') + ' abgebrochen' + (quelle ? ' (' + quelle + ')' : '') }); ablaufMelden(); return true; }
async function ablaufTun(x) {
  x.fest = true; const an = x.art === 'start', r = await obsRequest(an ? 'StartStream' : 'StopStream', {}); let da = false;
  for (let i = 0; r.ok && i < 16 && !da; i++) { await new Promise(f => setTimeout(f, 500)); const s = await obsRequest('GetStreamStatus', {}); da = s.ok && !!s.data.outputActive === an; }
  ablauf = null; ablaufFehler = da ? '' : (an ? 'Der Stream ist nicht gestartet' : 'Der Stream läuft noch') + ': ' + (r.ok ? 'OBS hat es nicht bestätigt. Bitte am PC nachsehen.' : r.fehler);
  if (da && obsAusgabe.stream !== an) { obsAusgabe.stream = an; obsLiveMelden(); }
  remember({ art: da ? 'aktion' : 'fehler', quelle: 'obs', text: da ? (an ? 'Stream gestartet' : 'Stream beendet') + ' (Tablet)' : ablaufFehler }); ablaufMelden();
}
function neuerStream() {   // alle Zähler auf null, wie nach der langen Pause
  saved.ziel.werte = {}; saved.ziel.stufen = {}; saved.ziel.letzt = 0; saved.likes = { ...leererLikeStand(), kumulativ: saved.likes.kumulativ }; saved.chatTag = { letzt: 0, erster: '', gesehen: [] }; saved.zuMarken = leererMarkenStand(); saved.top = { letzt: 0, nutzer: {} };
  saved.glas = { ...leeresGlas(), an: saved.glas.an, naechste: saved.glas.naechste }; saved.monLeer = saved.bonLeer = Date.now(); saveSettings(); broadcast('ziel', zielInfo(), ZIEL_ROLLEN); glasSenden(); rangSenden(true); broadcast('letzte', monitorListe(), ['hinten']); broadcast('extra', { typ: 'bonleer' }, ['vorne']);
}
function ablaufApi(b, pinFrei) {
  const nein = (fehler, status = 409) => ({ ok: false, fehler, status });
  if (b.einstellungen && typeof b.einstellungen === 'object') { const e = b.einstellungen, a = saved.ablauf; if (typeof e.an === 'boolean') a.an = e.an; if (e.vorlauf !== undefined) a.vorlauf = Math.max(3, Math.min(60, Math.round(Number(e.vorlauf)) || 5)); if (e.ende !== undefined) a.ende = Math.max(5, Math.min(180, Math.round(Number(e.ende)) || 20)); saveSettings(); ablaufMelden(); return { ok: true, ...ablaufInfo() }; }
  if (b.aktion === 'abbrechen') return ablaufAbbrechen() ? { ok: true, label: 'Abgebrochen' } : nein('Es läuft gerade nichts, was man abbrechen könnte');
  if (!['start', 'stopp'].includes(b.art)) return nein('Unbekannt', 400); const g = ablaufGrund(); if (g) return nein(g); if (!pinFrei) return nein('PIN fehlt', 401);
  if (ablauf) return nein('Läuft schon'); if (b.art === 'start' ? obsAusgabe.stream : !obsAusgabe.stream) return nein(b.art === 'start' ? 'Der Stream läuft schon' : 'Es läuft gerade kein Stream');
  if (b.aktion === 'freigeben') return { ok: true, code: frei.geben(b.art), gilt: 20 };
  if (b.aktion !== 'los' || !frei.einloesen(b.art, b.code)) return nein('Die Freigabe ist abgelaufen. Bitte noch einmal gedrückt halten.');
  ablaufFehler = ''; const start = b.art === 'start', sek = start ? saved.ablauf.vorlauf : saved.ablauf.ende, id = start ? 'start' : 'ende'; if (start && b.neu === true) neuerStream();
  ansageSetzen({ id, seit: Date.now(), bis: 0 }); hueAnsage(id); broadcast('aktion', { id: 'szene:' + id }, ['vorne']);
  const x = ablauf = { art: b.art, bis: Date.now() + sek * 1000 }; x.t = setTimeout(() => ablaufTun(x).catch(e => { ablauf = null; ablaufFehler = 'Das hat nicht geklappt'; console.error(e); ablaufMelden(); }), sek * 1000);
  remember({ art: 'aktion', quelle: 'knopf', text: start ? 'Stream startet in ' + sek + ' s' : 'Stream endet in ' + sek + ' s' }); ablaufMelden(); return { ok: true, label: start ? 'Stream startet in ' + sek + ' Sekunden' : 'Stream endet in ' + sek + ' Sekunden' };
}
// Vorschau am Tablet: kleines Standbild der laufenden Szene, nur auf Abruf. Stockt der Stream, macht sie Pause.
const bildStand = {};
async function vorschauBild(format) {
  if (istStreamlabs() || !saved.obs.an || obs.status !== 'verbunden') return { grund: 'OBS ist nicht verbunden.' }; if (puls.warnung) return { grund: 'Pause, damit der PC beim Streamen Luft hat.' };
  const st = bildStand[format]; if (st && (st.lauf || Date.now() - st.at < 1500)) return st.lauf || st.wert; const x = bildStand[format] = { at: 0 };
  return (x.lauf = (async () => {
    const g = await obsGroesse(), haupt = (g.w > g.h ? 'quer' : 'hoch') === format; let frage = { sourceName: obs.aktuell };
    if (!haupt) { const name = await hochkantSzene(), sz = name && (await obsSzenenAlle()).find(s => !s.leinwand.haupt && s.name === name && (s.leinwand.h >= s.leinwand.w) === (format === 'hoch')); if (!sz) return { grund: format === 'hoch' ? 'Keine Hochkant-Leinwand gefunden, die verrät, was sie zeigt.' : 'Keine Quer-Leinwand gefunden.' }; frage = sz.ref.sceneUuid ? { sourceUuid: sz.ref.sceneUuid } : { sourceName: name, canvasUuid: sz.ref.canvasUuid }; frage.name = name; }
    const { name = obs.aktuell, ...q } = frage, r = await obsRequest('GetSourceScreenshot', { ...q, imageFormat: 'jpg', imageWidth: format === 'hoch' ? 270 : 480, imageCompressionQuality: 55 }), d = r.ok ? String(r.data.imageData || '') : '';
    return /^data:image\/jpe?g;base64,[A-Za-z0-9+/=\s]+$/.test(d) ? { bild: d, szene: name } : { grund: 'OBS hat kein Bild geliefert.' };
  })().then(w => { x.wert = w; return w; }).finally(() => { x.at = Date.now(); x.lauf = null; }));
}
// Was läuft in der Alarm-Reihe? Hochkant und quer melden sich, „Überspringen“ trifft in beiden denselben Alarm.
const reihe = {}; const reiheInfo = () => { const l = Object.values(reihe).filter(r => quellenListe().some(q => q.rolle === 'vorne' && q.format === r.format)), a = l.find(r => r.laeuft) || l[0]; return a ? { laeuft: a.laeuft, warten: Math.max(...l.map(r => r.warten)) } : { laeuft: null, warten: 0 }; };
function reiheMelden(b) { const l = b.laeuft && typeof b.laeuft === 'object' ? { nr: kurz(b.laeuft.nr, 60), name: kurz(b.laeuft.name, 40), text: kurz(b.laeuft.text, 60) } : null; reihe[b.format] = { format: b.format, laeuft: l, warten: Math.max(0, Math.min(999, Number(b.warten) || 0)) }; broadcast('reihe', reiheInfo(), ['aktion']); }
async function regieAktion(a, req) {
  if (a.id === 'mikro') {
    const i = tonInfo(); if (i.mikroStumm === null) return { ok: false, label: 'Mikrofon: ' + i.grund }; const an = typeof a.an === 'boolean' ? a.an : i.mikroStumm; saved.ton.vonUns = []; const f = await mikroSchalten(an); saveSettings();
    const label = f ? '⚠ Mikrofon nicht umgeschaltet: ' + f : an ? 'Mikrofon ist an' : 'Mikrofon ist stumm'; remember({ art: f ? 'fehler' : 'aktion', quelle: 'knopf', text: label }); return { ok: !f, label, an: f ? !an : an };
  }
  if (a.id === 'ton') {
    const x = (toene || []).find(y => y.name === a.name); if (!x) return { ok: false, label: tonInfo().obs ? 'Diese Tonquelle gibt es in OBS nicht mehr' : 'OBS ist nicht verbunden' };
    if (typeof a.stumm === 'boolean') { const r = await obsRequest('SetInputMute', { inputName: x.name, inputMuted: a.stumm }); if (!r.ok) return { ok: false, label: r.fehler }; x.stumm = a.stumm; }
    if (Number.isFinite(a.db)) { const db = Math.max(-60, Math.min(0, a.db)), r = await obsRequest('SetInputVolume', { inputName: x.name, inputVolumeDb: db }); if (!r.ok) return { ok: false, label: r.fehler }; x.db = dbRund(db); }
    tonMelden(); return { ok: true, label: x.name + (x.stumm ? ' ist stumm' : ' ' + x.db + ' dB') };
  }
  if (a.id === 'laut' && Number.isFinite(a.schritt)) a.wert = (lautInfo()[a.feld] || 0) + Math.max(-20, Math.min(20, a.schritt));
  if (a.id === 'laut') {   // Alarme und Stimme leiser/lauter, ohne dass die Quelle neu lädt
    if (!['lautstaerke', 'ttsLautstaerke'].includes(a.feld) || !Number.isFinite(a.wert)) return { status: 400, ok: false, fehler: 'ungültig' }; const w = Math.max(0, Math.min(a.feld === 'lautstaerke' ? 100 : 150, Math.round(a.wert)));
    const z = zielProfil('vorne', a.feld).vorne; if (w === defaultsFor(saved.profil, 'vorne')[a.feld]) delete z[a.feld]; else z[a.feld] = w; saveSettings(); broadcast('lage', { werte: { [a.feld]: w } }, ['vorne']); broadcast('laut', lautInfo(), ['aktion', 'studio']); return { ok: true, label: (a.feld === 'lautstaerke' ? 'Alarme ' : 'Stimme ') + w + ' %' };
  }
  if (a.id === 'ueberspringen') { const r = reiheInfo(); if (!r.laeuft) return { ok: true, label: 'Gerade läuft kein Alarm' }; broadcast('extra', { typ: 'weiter', nr: r.laeuft.nr }, ['vorne']); remember({ art: 'aktion', quelle: 'knopf', text: 'Alarm übersprungen: ' + (r.laeuft.name || '') }); return { ok: true, label: 'Übersprungen' + (r.warten ? ', noch ' + r.warten + ' in der Reihe' : '') }; }
  return null;
}
const lautInfo = () => { const v = settingsFor('vorne'); return { lautstaerke: Number(v.lautstaerke ?? 80), ttsLautstaerke: Number(v.ttsLautstaerke ?? 100) }; };
const regieStand = () => ({ sicht: fensterSicht(), obskurz: obsKurz(), lumia: alarmStand(), quellen: quellenListe(), clip: clipInfo(), ton: tonInfo(), laut: lautInfo(), ablauf: ablaufInfo(), reihe: reiheInfo(), spielId: saved.spiel });

// Rückgängig für alles, was man im Studio verstellt: Stand vor der Änderung im Speicher, höchstens 15 Schritte
const undo = []; let undoNr = 0;
const undoStand = () => JSON.stringify({ profile: saved.profile, spiele: saved.spiele, kategorien: saved.kategorien, lagen: saved.lagen, auftritt: saved.auftritt, szenenLagen: saved.szenenLagen, anlaesse: saved.anlaesse });
const undoListe = () => undo.map(({ nr, at, text }) => ({ nr, at, text }));
function vorAenderung(art, text = '') {   // gleiche Stelle kurz hintereinander (Schieberegler, Tippen) = ein Schritt
  const l = undo[0]; if (l && l.art === art && Date.now() - l.zuletzt < 4000) { l.zuletzt = Date.now(); return; }
  undo.unshift({ nr: ++undoNr, at: Date.now(), zuletzt: Date.now(), art, text, stand: undoStand() }); undo.length = Math.min(undo.length, 15);
}
function rueckgaengig() {
  const x = undo.shift(); if (!x) return { ok: false, fehler: 'Es gibt nichts mehr rückgängig zu machen.' };
  Object.assign(saved, JSON.parse(x.stand)); if (!saved.spiele.some(y => y.id === saved.spiel)) saved.spiel = ''; saveSettings(); anlassSetzen(); broadcastAll(); broadcast('lage', { lagen: saved.lagen, werte: settingsFor('vorne') }, ['vorne']); broadcast('lage', { auftritt: saved.auftritt }, ['vorne', 'hinten']);
  broadcast('spiele', { spiele: saved.spiele, kategorien: saved.kategorien }); broadcast('modus', { modus: saved.modus, spiel: spielInfo() }); broadcast('musik', musikInfo()); flageMelden(true); clearTimeout(lageTimer); lageTimer = setTimeout(obsLageSync, 300); return { ok: true, rueck: undoListe() };
}
// ---------- Profile: umschalten, anlegen, umbenennen, entfernen (30 Tage Papierkorb) ----------
let profilFrage = { id: '', at: 0 };
const profilVerwaltung = () => ({ profil: saved.profil, profile: profilListe(), hoechstens: HOECHSTENS, korb: saved.profilKorb.map(({ id, name, at }) => ({ id, name, bis: at + KORB_TAGE * 864e5 })) });
const antwortProfil = (res, r) => json(res, r.fehler ? r.code || 400 : 200, { ...r, ...profilVerwaltung() });
function profileGeaendert(text) { undo.length = 0; saveSettings(); for (const k of BEREICHE) broadcast('settings', { bereich: k, werte: settingsFor(k) }, [k]); broadcast('profil', { profil: saved.profil, name: PRESETS[saved.profil].name }); deckMelden(); if (text) remember({ art: 'modus', quelle: 'studio', text }); return { ok: true }; }
const nameFrei = (name, ausser = '') => !profilListe().some(x => x.id !== ausser && schluessel(x.name) === schluessel(name));
function profilWechsel(id) {
  const alt = saved.profil;
  if (lookZurueck) clearTimeout(lookZurueck.t); lookZurueck = null; clearTimeout(wunsch.timer); if (wunsch.laeuft) { wunsch.laeuft = false; broadcast('extra', { typ: 'wunschaus' }, ['vorne']); } radStopp(); silvStopp(); clearTimeout(lageTimer);
  saved.pakete[alt] = packen(saved); bestenRuhe[alt] = { tage: besten.tage, gesamt: besten.gesamt };
  auspacken(saved, saved.pakete[id] || {}); delete saved.pakete[id]; saved.profil = id; grundstock();
  Object.assign(besten, bestenRuhe[id] || { tage: {}, gesamt: {} }); delete bestenRuhe[id]; bestenSpeichern(); letzte.splice(0, letzte.length, ...(Array.isArray(saved.letzte) ? saved.letzte : []));
  undo.length = 0; fensterSzene = null; lageStand = ''; rangLetzt = ''; anlassOffen = offene(saved.anlaesse); eigenStand = eigenKurz();
  const obsInfo = setModus('zocken', saved.spiel, 'profil', false, true); broadcastAll(); broadcast('profil', { profil: id, name: PRESETS[id].name }); broadcast('fensterstand', { fenster: fensterStand(), monitor: monitorArt() }, ['hinten']); broadcast('letzte', monitorListe(), ['hinten', 'aktion']);
  flageMelden(true); lageTimer = setTimeout(obsLageSync, 300); radMelden(); if (dcZeigt()) discordPruefen(); ankunft = {}; ankunftYt = 0; kontoPruefen(); gaesteSenden(); if (mod.twitch.daten().status === 'verbunden') mod.regelnLaden().then(deckMelden).catch(() => {}); deckMelden(); remember({ art: 'modus', quelle: 'knopf', text: 'Profil: ' + PRESETS[id].name }); return obsInfo || '';
}
function profilNeu(roh, von) {
  const r = namenPruefen([roh]); if (r.fehler) return r; const name = r.namen[0];
  if (saved.kanaele.length >= HOECHSTENS) return { fehler: 'Mehr als ' + HOECHSTENS + ' Profile gehen nicht. Entferne zuerst eins.' }; if (!nameFrei(name)) return { fehler: 'So heißt schon ein Profil. Bitte einen anderen Namen nehmen.' };
  if (von && !Object.hasOwn(PRESETS, von)) return { fehler: 'Das Profil, das du kopieren willst, gibt es nicht mehr.' }; if (!saved.kanaele.length) return profilName(saved.profil, name);
  const id = neueKennung(); saved.kanaele.push(name); saved.profilIds.push(id);
  if (von) {
    const altName = PRESETS[von].name; saved.pakete[id] = ohneZaehler(von === saved.profil ? packen(saved) : saved.pakete[von] || {}); saved.profile[id] = structuredClone(saved.profile[von]);
    for (const k of BEREICHE) nameErsetzen(saved.profile[id][k], altName, name, key => istText(k, key)); for (const sp of saved.pakete[id].spiele || []) nameErsetzen(sp, altName, name, key => key === 'start' || key === 'ende');
  } else { saved.pakete[id] = {}; saved.profile[id] = {}; }
  bestenRuhe[id] = { tage: {}, gesamt: {} }; kanaeleAnwenden(); return { ...profileGeaendert('Neues Profil: ' + name), neu: id };
}
function profilName(id, roh) {
  const r = namenPruefen([roh]); if (r.fehler) return r; const name = r.namen[0], i = saved.profilIds.indexOf(id); if (i < 0) return { fehler: 'Dieses Profil gibt es nicht mehr.', code: 404 };
  if (!nameFrei(name, id)) return { fehler: 'So heißt schon ein anderes Profil. Bitte einen anderen Namen nehmen.' };
  const alt = saved.kanaele[i]; saved.kanaele[i] = name; if (alt && alt !== name) for (const k of BEREICHE) nameErsetzen(saved.profile[id][k], alt, name, key => istText(k, key));
  kanaeleAnwenden(); return profileGeaendert(alt === name ? '' : alt ? 'Profil „' + alt + '“ heißt jetzt „' + name + '“' : 'Name eingetragen: ' + name);
}
function profilWeg(id) {
  const i = saved.profilIds.indexOf(id); if (i < 0) return { fehler: 'Dieses Profil gibt es nicht mehr.', code: 404 };
  if (saved.profilIds.length < 2) return { fehler: 'Ein Profil muss bleiben. Leg zuerst ein neues an oder benenne dieses um.', code: 409 }; if (id === saved.profil) return { fehler: 'Dieses Profil läuft gerade. Wechsle zuerst zu einem anderen.', code: 409 };
  const name = saved.kanaele[i]; saved.profilKorb.unshift({ id, name, at: Date.now(), profil: saved.profile[id], paket: saved.pakete[id] || {}, besten: bestenRuhe[id] || null });
  saved.kanaele.splice(i, 1); saved.profilIds.splice(i, 1); delete saved.profile[id]; delete saved.pakete[id]; delete bestenRuhe[id]; while (saved.profilKorb.length > 10) korbLeeren(saved.profilKorb.at(-1).id);
  kanaeleAnwenden(); bestenSpeichern(); return profileGeaendert('Profil entfernt: ' + name);
}
function profilZurueck(id) {
  const x = saved.profilKorb.find(y => y.id === id); if (!x) return { fehler: 'Dieses Profil liegt nicht mehr im Papierkorb.', code: 404 }; if (saved.kanaele.length >= HOECHSTENS) return { fehler: 'Mehr als ' + HOECHSTENS + ' Profile gehen nicht. Entferne zuerst eins.' };
  let name = x.name; for (let n = 2; !nameFrei(name); n++) name = x.name.slice(0, 34) + ' (' + n + ')';
  saved.profilKorb = saved.profilKorb.filter(y => y !== x); saved.kanaele.push(name); saved.profilIds.push(id); saved.profile[id] = x.profil || {}; saved.pakete[id] = x.paket || {}; bestenRuhe[id] = BL.laden(x.besten); kanaeleAnwenden(); bestenSpeichern(); return profileGeaendert('Profil zurückgeholt: ' + name);
}
// Endgültig: eigene Dateien nur weglegen; wegRaeumen löscht sie erst nach einem Tag und nur, wenn kein anderes Profil sie benutzt
function korbLeeren(id) { const x = saved.profilKorb.find(y => y.id === id); if (!x) return false; saved.profilKorb = saved.profilKorb.filter(y => y !== x); for (const f of new Set(JSON.stringify([x.profil, x.paket]).match(/\/uploads\/[\w.-]+/g) || [])) weglegen(f); mod.twitch.profilWeg(id); mod.youtube.profilWeg(id); return true; }
function profilEndgueltig(id) { if (!korbLeeren(id)) return { fehler: 'Dieses Profil liegt nicht mehr im Papierkorb.', code: 404 }; saveSettings(); return { ok: true }; }
if (!PROBE) setInterval(() => { for (const x of saved.profilKorb.filter(y => Date.now() - y.at > KORB_TAGE * 864e5)) korbLeeren(x.id); }, 3600e3).unref();

// ---------- Anlässe (Weihnachten, Silvester …): zu = aus Studio, Tablet und Stream Deck verschwunden ----------
const anlassListe = () => ANLAESSE.map(({ id, name, ico, zeit, text }) => ({ id, name, ico, zeit, text, wahl: wahlVon(saved.anlaesse, id), offen: anlassAn(id) }));
function anlassSetzen() {
  const neu = offene(saved.anlaesse), alt = anlassOffen; if (JSON.stringify(neu) === JSON.stringify(alt)) return; anlassOffen = neu; if (alt.silvester && !neu.silvester) silvStopp(); else silvTakt();
  if (alt.weihnachten !== neu.weihnachten) broadcast('settings', { bereich: 'vorne', werte: settingsFor('vorne') }, ['vorne']);
  broadcast('spiele', { spiele: saved.spiele, kategorien: saved.kategorien }, ['aktion', 'studio']); broadcast('anlaesse', { anlaesse: anlassListe(), anlassZu: anlassZu() }, ['studio']); broadcast('musik', musikInfo()); fensterMelden(); deckMelden();
}
// Datum erreicht: öffnen sofort, schließen erst nach dem Stream
if (!PROBE) setInterval(() => { const neu = offene(saved.anlaesse); if (obsAusgabe.stream && Object.keys(neu).some(k => anlassOffen[k] && !neu[k])) return; anlassSetzen(); }, 60e3).unref();

// Ersetzte Uploads erst nach einem Tag löschen, sonst liefe „Rückgängig“ ins Leere
saved.weg ||= [];
function weglegen(f) { if (typeof f === 'string' && /^\/uploads\/(?!ki-)[\w.-]+$/.test(f)) { saved.weg.push({ f, at: Date.now() }); saveSettings(); } }
function wegRaeumen() { const t = JSON.stringify([saved.profile, saved.spiele, saved.pakete, saved.profilKorb]), bleibt = []; for (const x of saved.weg) { if (t.includes(x.f)) continue; if (Date.now() - x.at < 24 * 3600e3) { bleibt.push(x); continue; } fs.rm(path.join(UPLOADS, path.basename(x.f)), () => {}); } if (bleibt.length !== saved.weg.length) { saved.weg = bleibt; saveSettings(); } }
if (!PROBE) { setTimeout(wegRaeumen, 60e3).unref(); setInterval(wegRaeumen, 3600e3).unref(); }

// Startklar-Prüfung: trägt den Stand zusammen, bewertet wird in app/startklar.mjs
let startklarStand = null, startklarJob = null;
async function elevenRest() {   // Kontingent nur, wenn der Schlüssel das Recht dazu hat; sonst unbekannt
  if (!secret.elevenlabsKey || !saved.tts.stimme) return {};
  try { const r = await fetch(TTS_BASE + '/v1/user/subscription', { headers: { 'xi-api-key': secret.elevenlabsKey }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) { const f = await elFehler(r); return /Berechtigung/.test(f) ? {} : { fehler: f }; }
    const j = await r.json(), rest = Number(j.character_limit) - Number(j.character_count); return Number.isFinite(rest) ? { rest: Math.max(0, rest) } : {};
  } catch { return { fehler: 'ElevenLabs ist gerade nicht erreichbar.' }; }
}
saved.einrichtung = { hak: {}, stumm: [], fertig: false, schritt: 0, ...(saved.einrichtung || {}), wahl: { hoch: true, quer: true, ...((saved.einrichtung || {}).wahl || {}) } };
const obsGroesse = async () => { const r = await obsRequest('GetVideoSettings', {}); return { w: (r.ok && Number(r.data.baseWidth)) || 1920, h: (r.ok && Number(r.data.baseHeight)) || 1080 }; };
async function einrichtungStand() {
  const E = saved.einrichtung, da = obs.status === 'verbunden' && !istStreamlabs(), szenen = da ? await obsSzenenAlle() : [], je = szenenJeFormat(szenen, da ? await obsGroesse() : { w: 1920, h: 1080 });
  // Adressen fürs Tablet: nur die Windows-Fassung kennt ihre echte Heimnetz-Adresse (im Container wäre es die des Docker-Netzes)
  const netz = process.env.LS_FEST === '1' ? Object.values(os.networkInterfaces()).flat().filter(x => x && x.family === 'IPv4' && !x.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address)).map(x => `http://${x.address}:${PORT}`) : [];
  return { mod: { twitch: mod.twitch.daten().status === 'verbunden', youtube: mod.youtube.daten().status === 'verbunden' }, wahl: E.wahl, hak: E.hak, fertig: E.fertig, schritt: E.schritt, plugins: da ? await obsPlugins(obsRequest, szenen) : null, szenen: { quer: je.quer.map(s => s.name), hoch: je.hoch.map(s => s.name) }, aktuell: obs.aktuell, adressen: netz };
}
function startklarPruefen() {
  startklarJob ||= (async () => {
    const da = !!saved.obs.an && obs.status === 'verbunden', echt = da && !istStreamlabs(), hueAn = !!(saved.hue.an && secret.hueUser);
    const ton = async () => { if (!echt) return null; const l = await obsRequest('GetInputList', { inputKind: 'browser_source' }); if (!l.ok) return null; const stumm = []; let n = 0;
      await Promise.all((l.data.inputs || []).slice(0, 60).map(async x => { const e = await obsRequest('GetInputSettings', { inputName: x.inputName }); if (!e.ok || !/\/quelle\/vorne/i.test(String((e.data.inputSettings || {}).url || ''))) return;
        const m = await obsRequest('GetInputMute', { inputName: x.inputName }); if (!m.ok) return; n++; if (m.data.inputMuted && !((saved.einrichtung || {}).stumm || []).includes(x.inputName)) stumm.push(x.inputName); })); return { stumm, n }; };
    const [t, stats, el] = await Promise.all([ton(), echt ? obsRequest('GetStats', {}) : null, elevenRest(), hueAn ? hueLampenLaden() : null, echt ? clipNachVerbinden() : null]);
    const v = settingsFor('vorne'), gewaehlt = hue.lampen.filter(x => saved.hue.lampen.includes(x.id)), tw = mod.twitch.daten(), yt = mod.youtube.daten(), F = fensterSicht();
    startklarStand = startklar({ at: Date.now(), lumia: { an: saved.lumia.an || andereQuellen(), ...(({ status, fehler, ereignisse, namen }) => ({ status, fehler, ereignisse, namen }))(alarmStand()) }, obs: { an: !!saved.obs.an, app: appName(), status: obs.status, fehler: obs.fehler, szene: obs.aktuell, stream: obsAusgabe.stream },
      quellen: quellenListe(), stumm: t && t.stumm, tonGeprueft: !!(t && t.n), stimme: { elevenlabs: !!(secret.elevenlabsKey && saved.tts.stimme), lokal: saved.tts.lokal !== false && lokalDa(), ...el },
      licht: { an: hueAn && saved.hue.lampen.length > 0, live: saved.hue.live, fehler: hue.status === 'fehler' ? hue.fehler : '', lampen: saved.hue.lampen.length, weg: gewaehlt.filter(x => !x.erreichbar).map(x => x.name) },
      mod: { twitch: tw.status === 'verbunden', youtube: yt.status === 'verbunden', fehler: [tw, yt].filter(x => x.status === 'abgelaufen').map(x => x.fehler).join(' ') }, clip: { ...clipInfo(), moeglich: clip.moeglich === true },
      plattePcGB: stats && stats.ok && Number.isFinite(stats.data.availableDiskSpace) ? stats.data.availableDiskSpace / 1024 : null, mikroStumm: tonInfo().mikroStumm, ansage: ansageKurz(saved.ansage).name || '', dauerhaft: datenDauerhaft, aus: [musikInfo().titel === 'aus' && 'Musik', saved.ziel.aus && 'Tagesziel', v.logoBild && !F.logo && 'Logo'].filter(Boolean) });
    broadcast('startklar', startklarStand, ['aktion', 'studio']); return startklarStand;
  })().finally(() => { startklarJob = null; });
  return startklarJob;
}
// Stream Deck: ein kleiner Gesamtstand statt vieler Einzelmeldungen, nur bei Änderung gesendet
function deckStand() {
  const m = musikInfo(), z = zielInfo(), zf = x => (x ? { wert: x.wert, ziel: x.ziel, einheit: x.einheit, plattform: x.plattform } : null), zu = zuschauerInfo(), r = mod.regeln() || {};
  return { fenster: fensterSicht(), musik: m.titel !== 'aus', laut: m.lautstaerke, alarmLaut: lautInfo().lautstaerke, atmo: !!m.atmoAn, spiel: saved.spiel, kanal: PRESETS[saved.profil].name, profil: saved.profil, profile: profilListe(), kameras: saved.kameras, sounds: eigeneSounds(),
    obs: { verbunden: obs.status === 'verbunden', stream: obsAusgabe.stream }, lumia: alarmStand().status === 'verbunden', zuschauer: zu.an ? zu.gesamt ?? null : null,
    ziel: { an: z.an, hoch: zf(z.hoch), quer: zf(z.quer) }, ansage: ansageKurz(saved.ansage).id, mikro: tonInfo().mikroStumm, clip: { laeuft: clip.laeuft, letzter: (saved.clips[0] || {}).at || 0 }, startklar: startklarStand ? { stand: startklarStand.stand, text: startklarStand.text } : null,
    mod: { an: mod.twitch.daten().status === 'verbunden' && !!secret.deckHash, langsam: !!r.langsam, schild: !!r.schild },
    anlassZu: anlassZu().knoepfe, looks: saved.spiele.filter(x => x.id === saved.spiel || !anlassZu().looks.includes(x.id)).map(x => ({ id: x.id, name: x.name, kategorie: x.kategorie || '', bild: (/^\/hintergrund\/([\w/-]+)\.mp4$/.exec(x.video || '') || [])[1] || '' })), favoriten: saved.favoriten || [], musikListe: m.liste.filter(x => !x.zu || x.id === m.titel).map(({ id, name }) => ({ id, name })), titel: m.titel,
    knoepfe: String(settingsFor('aktion').knoepfe || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(l => l[0]).slice(0, 60).map(([id, name]) => ({ id, name: name || id })) };
}
let deckTimer = null, deckLetzt = '';
function deckMelden() {
  if (deckTimer || ![...clients].some(c => c.role === 'deck')) return;
  deckTimer = setTimeout(() => { deckTimer = null; const t = JSON.stringify(deckStand()); if (t === deckLetzt) return; deckLetzt = t; for (const c of clients) if (c.role === 'deck') c.res.write(`event: deck\ndata: ${t}\n\n`); }, 80);
}
setInterval(() => { if (mod.twitch.daten().status === 'verbunden' && [...clients].some(c => c.role === 'deck')) mod.regelnLaden().then(deckMelden).catch(() => {}); }, 60000);
// Freigabe fürs Stream Deck: eigener Zufallsschlüssel, nur als Hash gespeichert, darf ausschließlich „langsam“ und „Schutzschild“ schalten
const deckHash = t => crypto.createHash('sha256').update('live-studio-deck:' + t).digest('hex');
const deckFrei = (req, b) => { const t = String(req.headers['x-deck'] || ''); return !!secret.deckHash && /^[\w-]{43}$/.test(t) && gleich(deckHash(t), secret.deckHash) && b.art === 'regel' && ['langsam', 'schild'].includes(b.regel) && typeof b.an === 'boolean'; };
// Streamlabs Desktop statt OBS: gleiche Funktionen über die Streamlabs-Fernsteuerung (app/streamlabs.mjs)
const istStreamlabs = () => saved.obs.app === 'streamlabs';
const appName = () => (istStreamlabs() ? 'Streamlabs' : 'OBS');
let sl = null;
async function slSzenenLaden() {
  if (!sl || !sl.ue) return;
  sl.ue.leeren(); const r = await sl.ue.uebersetzen('GetSceneList', {});
  if (r.ok) { obs.szenen = r.data.scenes.map(x => x.sceneName).reverse(); obs.aktuell = r.data.currentProgramSceneName || obs.aktuell; }
  const q = await sl.ue.uebersetzen('GetInputList', {}); if (q.ok) obs.quellen = (q.data.inputs || []).map(x => x.inputName).sort();
  obsStatus();
}
function slConnect() {
  const { host, port } = saved.obs;
  Object.assign(obs, { status: 'verbinde', fehler: '' }); obsStatus();
  if (!secret.slToken) { Object.assign(obs, { status: 'fehler', fehler: 'API-Token fehlt (Streamlabs → Einstellungen → Remote Control → Token anzeigen)' }); return obsStatus(); }
  const c = streamlabsVerbinden({ host, port: Number(port) || 59650, token: secret.slToken,
    onOffen: async () => {
      Object.assign(obs, { status: 'verbunden', fehler: '' }); await slSzenenLaden(); szeneNachholen();
      const a = await obsRequest('GetStreamStatus', {}); obsAusgabe.stream = !!(a.ok && a.data.outputActive); obsAusgabe.vcam = false; obsLiveMelden();
      quellenStand = {}; obsQuellenSync(); lageStand = ''; obsLageSync();
    },
    onZu: ({ fehler, code } = {}) => {
      if (sl !== c) return;
      Object.assign(obs, { status: fehler ? 'fehler' : 'getrennt', fehler: fehler || (code === 1006 ? 'Keine Verbindung – läuft Streamlabs? Adresse/Port (59650) und Windows-Firewall prüfen' : '') });
      obsStatus(); oretry = setTimeout(obsConnect, fehler ? 30000 : 5000);
    },
    onEreignis: (art, daten) => {
      if (!sl || !sl.ue) return;
      if (/(scene|source|item)(Added|Removed)$/.test(art)) sl.ue.leeren();
      if (art.endsWith('sceneSwitched')) obsScene((daten && daten.name) || '');
      else if (art.endsWith('streamingStatusChange')) { obsAusgabe.stream = istLive(daten); obsLiveMelden(); }
      else { clearTimeout(sl.t); sl.t = setTimeout(slSzenenLaden, 300); }
    } });
  c.ue = slUebersetzer(c.senden, () => ({ quer: saved.obs.leinwandQuer, hoch: saved.obs.leinwandHoch }));
  sl = c;
}
function obsConnect() {
  clearTimeout(oretry);
  if (ows) { try { ows.onclose = null; ows.close(); } catch {} ows = null; }
  if (sl) { const alt = sl; sl = null; alt.schliessen(); }
  if (istStreamlabs()) { if (!saved.obs.an || !saved.obs.host) { Object.assign(obs, { status: 'aus', fehler: saved.obs.an ? 'Adresse fehlt' : '' }); return obsStatus(); } return slConnect(); }
  const { host, port, an } = saved.obs;
  if (!an || !host) { Object.assign(obs, { status: 'aus', fehler: an ? 'Adresse fehlt' : '' }); return obsStatus(); }
  Object.assign(obs, { status: 'verbinde', fehler: '' }); obsStatus();
  try { ows = new WebSocket(`ws://${host}:${Number(port) || 4455}`); }
  catch (e) { Object.assign(obs, { status: 'fehler', fehler: 'Die Adresse „' + host + '“ stimmt nicht. Nur die IP-Adresse oder den Namen des PCs eintragen, z. B. 127.0.0.1' }); obsStatus(); return; }
  ows.onmessage = (m) => {
    let msg; try { msg = JSON.parse(String(m.data)); } catch { return; }
    if (msg.op === 0) { // Hello
      const d = { rpcVersion: 1, eventSubscriptions: 4 | 8 | 64 | 512 /* Scenes, Inputs, Outputs (Stream/virtuelle Kamera), Vendors (Hochkant-Plugin) */ };
      const a = msg.d && msg.d.authentication;
      if (a) {
        if (!secret.obsPasswort) { Object.assign(obs, { status: 'fehler', fehler: 'OBS verlangt ein Passwort' }); obsStatus(); return; }
        const sec = crypto.createHash('sha256').update(secret.obsPasswort + a.salt).digest('base64');
        d.authentication = crypto.createHash('sha256').update(sec + a.challenge).digest('base64');
      }
      obsSend(1, d);
    } else if (msg.op === 2) { // Identified
      Object.assign(obs, { status: 'verbunden', fehler: '' }); obsStatus();
      obsSend(6, { requestType: 'GetSceneList', requestId: 'szenen' });
      // Läuft schon ein Stream / die virtuelle Kamera? (für die Stream-Pause der Server-Dienste)
      setTimeout(async () => { const a = await obsRequest('GetStreamStatus', {}), b = await obsRequest('GetVirtualCamStatus', {});
        obsAusgabe.stream = !!(a.ok && a.data.outputActive); if (a.ok && a.data.outputDuration > 0) obsAusgabe.seit = Date.now() - a.data.outputDuration; obsAusgabe.vcam = !!(b.ok && b.data.outputActive); obsLiveMelden(); clipNachVerbinden(); }, 800);
      // Quellen-Liste fürs Studio + Fenster-Quellen einmal angleichen
      setTimeout(async () => { const r = await obsRequest('GetInputList', {}); if (r.ok) { obs.quellen = (r.data.inputs || []).map(x => x.inputName).sort(); obsStatus(); } quellenStand = {}; obsQuellenSync(); lageStand = ''; obsLageSync(); tonLaden(); }, 500);
    } else if (msg.op === 5 && msg.d && /^(Stream|Virtualcam)StateChanged$/.test(msg.d.eventType)) {
      obsAusgabe[msg.d.eventType.startsWith('Stream') ? 'stream' : 'vcam'] = !!(msg.d.eventData || {}).outputActive; obsLiveMelden();
    } else if (msg.op === 5 && msg.d && /^ReplayBuffer(StateChanged|Saved)$/.test(msg.d.eventType)) {
      clipEreignis(msg.d.eventType, msg.d.eventData || {});
    } else if (msg.op === 5 && msg.d && msg.d.eventType === 'VendorEvent') {
      const v = msg.d.eventData || {}; if (v.vendorName === HOCH_PLUGIN && v.eventType === 'backtrack_saved' && clip.hochWartet) clip.hochWartet(true);
    } else if (msg.op === 5 && msg.d && msg.d.eventType === 'CurrentProgramSceneChanged') {
      obsScene(msg.d.eventData.sceneName);
    } else if (msg.op === 5 && msg.d && /^Input(MuteState|Volume)Changed$/.test(msg.d.eventType)) {
      tonEreignis(msg.d.eventData || {});
    } else if (msg.op === 5 && msg.d && /^Input(Created|Removed|NameChanged)$/.test(msg.d.eventType)) {
      clearTimeout(tonTimer); tonTimer = setTimeout(tonLaden, 600);
      obsRequest('GetInputList', {}).then(r => { if (r.ok) { obs.quellen = (r.data.inputs || []).map(x => x.inputName).sort(); obsStatus(); } });
    } else if (msg.op === 5 && msg.d && /^Scene(Created|Removed|NameChanged)$/.test(msg.d.eventType)) {
      obsSend(6, { requestType: 'GetSceneList', requestId: 'szenen' });
    } else if (msg.op === 7 && msg.d && obsWartet.has(msg.d.requestId)) {
      obsWartet.get(msg.d.requestId)(msg.d);
    } else if (msg.op === 7 && msg.d && msg.d.requestId === 'szenen' && msg.d.responseData) {
      obs.szenen = (msg.d.responseData.scenes || []).map(x => x.sceneName).reverse();
      obs.aktuell = msg.d.responseData.currentProgramSceneName || obs.aktuell; obsStatus(); szeneNachholen();
    }
  };
  ows.onerror = () => {};
  ows.onclose = (ev) => {
    Object.assign(obs, { status: 'getrennt', fehler: ev && ev.code === 4009 ? 'Falsches OBS-Passwort' : ev && ev.code === 1006 ? 'Keine Verbindung – Adresse/Port/Firewall prüfen, WebSocket-Server in OBS an?' : '' });
    obsStatus(); oretry = setTimeout(obsConnect, 5000);
  };
}

// ---------- Server-Dienste während des Streams anhalten (Ollama, Mail-Sortierer, Protokoll … – alles, was die Grafikkarte nutzt) ----------
// Docker-Zugriff über den Socket (/var/run/docker.sock, in Unraid als Pfad zuordnen) oder eine Adresse (http://host:port).
// Live-Studio ruft NUR auf: Container auflisten/ansehen, stoppen, starten. Gestoppt werden die erkannten Grafikkarten-Container
// (Nvidia-Runtime, NVIDIA_VISIBLE_DEVICES, GPU-Geräteanfrage) und Container, deren Name ein Wort aus „auch“ enthält – außer „nie“ und Live-Studio selbst.
let diensteTimer = null;
function dockerApi(method, pfad) {
  const ziel = String(saved.dienste.docker || '/var/run/docker.sock').trim();
  return new Promise((resolve) => {
    const opt = { method, path: '/v1.41' + pfad, headers: { host: 'docker' }, timeout: 30000 };
    if (/^https?:\/\//.test(ziel)) { const u = new URL(ziel); opt.hostname = u.hostname; opt.port = u.port || 2375; } else opt.socketPath = ziel;
    const r = http.request(opt, res => { let d = ''; res.on('data', c => (d += c)); res.on('end', () => { let j = null; try { j = d ? JSON.parse(d) : null; } catch {} resolve({ ok: res.statusCode < 300 || res.statusCode === 304, code: res.statusCode, data: j, text: d }); }); });
    r.on('timeout', () => r.destroy(new Error('Zeitüberschreitung')));
    r.on('error', e => resolve({ ok: false, code: 0, fehler: e.code === 'ENOENT' ? 'Docker-Socket nicht gefunden – in Unraid den Pfad /var/run/docker.sock zuordnen' : e.code === 'EACCES' ? 'Kein Zugriff auf den Docker-Socket' : String(e.message || e) }));
    r.end();
  });
}
const nutztGpu = i => { const h = i.HostConfig || {}, env = (i.Config && i.Config.Env) || [];
  const nv = env.find(e => e.startsWith('NVIDIA_VISIBLE_DEVICES='));
  return h.Runtime === 'nvidia' || (nv && !/=(void|none|)$/.test(nv)) || (h.DeviceRequests || []).some(d => (d.Capabilities || []).flat().includes('gpu') || d.Driver === 'nvidia'); };
const eigeneId = () => { try { return fs.readFileSync('/etc/hostname', 'utf8').trim(); } catch { return ''; } };
async function diensteLesen() {
  if (!saved.dienste.an) { Object.assign(dienste, { status: 'aus', fehler: '', liste: [] }); return diensteStatus(); }
  const r = await dockerApi('GET', '/containers/json?all=1');
  if (!r.ok) { Object.assign(dienste, { status: 'fehler', fehler: r.fehler || ('Docker antwortet mit ' + r.code), liste: [] }); return diensteStatus(); }
  const ich = eigeneId(), auch = (saved.dienste.auch || []).map(x => String(x).toLowerCase()).filter(Boolean), nie = (saved.dienste.nie || []).map(x => String(x).toLowerCase());
  const liste = [];
  for (const c of r.data || []) {
    const name = String((c.Names || [])[0] || '').replace(/^\//, ''), n = name.toLowerCase();
    if (ich && String(c.Id).startsWith(ich)) continue;
    if (n.includes('live-studio')) continue;   // Live-Studio und sein Render-Server laufen beim Stream natürlich weiter
    const ins = await dockerApi('GET', '/containers/' + c.Id + '/json');
    const gpu = ins.ok && nutztGpu(ins.data), wort = auch.some(w => n.includes(w));
    liste.push({ id: c.Id.slice(0, 12), name, laeuft: c.State === 'running', gpu, wort, nie: nie.includes(n), stoppen: (gpu || wort) && !nie.includes(n), vonUns: saved.dienste.gestoppt.includes(name) });
  }
  liste.sort((a, b) => (b.stoppen - a.stoppen) || a.name.localeCompare(b.name));
  Object.assign(dienste, { status: 'verbunden', fehler: '', liste }); diensteStatus();
}
const diensteStatus = () => broadcast('dienste', { ...dienste, einstellungen: saved.dienste }, ['studio', 'aktion']);
async function diensteAnhalten(quelle) {
  clearTimeout(diensteTimer); dienste.zurueckUm = 0;
  await diensteLesen(); if (dienste.status !== 'verbunden') return dienste.fehler || 'Docker nicht erreichbar';
  const ziel = dienste.liste.filter(c => c.stoppen && c.laeuft), fertig = [];
  for (const c of ziel) {
    const r = await dockerApi('POST', '/containers/' + c.id + '/stop?t=20');
    if (r.ok) { fertig.push(c.name); if (!saved.dienste.gestoppt.includes(c.name)) saved.dienste.gestoppt.push(c.name); }
    else remember({ art: 'fehler', quelle: 'dienste', text: c.name + ' ließ sich nicht stoppen (' + (r.fehler || r.code) + ')' });
  }
  dienste.pause = true; saved.dienste.grund = quelle; saveSettings();
  remember({ art: 'aktion', quelle, text: 'Server-Dienste angehalten: ' + (fertig.join(', ') || 'keine liefen') });
  await diensteLesen(); fensterMelden();
  return 'Angehalten: ' + (fertig.join(', ') || 'keiner lief');
}
async function diensteFortsetzen(quelle) {
  clearTimeout(diensteTimer); dienste.zurueckUm = 0;
  const namen = [...saved.dienste.gestoppt], fertig = [];
  for (const name of namen) {
    const r = await dockerApi('POST', '/containers/' + encodeURIComponent(name) + '/start');
    if (r.ok || r.code === 404) { fertig.push(name); saved.dienste.gestoppt = saved.dienste.gestoppt.filter(x => x !== name); }
    else remember({ art: 'fehler', quelle: 'dienste', text: name + ' ließ sich nicht starten (' + (r.fehler || r.code) + ')' });
  }
  dienste.pause = false; saveSettings();
  remember({ art: 'aktion', quelle, text: 'Server-Dienste wieder gestartet: ' + (fertig.join(', ') || 'keine') });
  await diensteLesen(); fensterMelden();
  return 'Wieder gestartet: ' + (fertig.join(', ') || 'keiner');
}
// OBS meldet Stream (und optional virtuelle Kamera für TikTok LIVE Studio) → anhalten; Ende → nach „zurueckMin“ Minuten wieder starten
function diensteObs(live) {
  dienste.obsLive = live;
  if (!saved.dienste.an || saved.dienste.ausloeser === 'hand') return diensteStatus();
  if (live) { if (!dienste.pause || dienste.zurueckUm) diensteAnhalten('obs'); else saved.dienste.grund = 'obs'; }
  else if (dienste.pause && saved.dienste.grund === 'obs') {   // von Hand angehalten → bleibt angehalten
    clearTimeout(diensteTimer); const ms = Math.max(0, Number(saved.dienste.zurueckMin) || 0) * 60000;
    dienste.zurueckUm = Date.now() + ms; diensteStatus();
    diensteTimer = setTimeout(() => { if (!dienste.obsLive) diensteFortsetzen('obs'); }, ms);
  }
}
// Beim Start: waren Dienste von uns gestoppt, bleibt die Pause bestehen (wird nach dem Stream fortgesetzt bzw. von Hand)
if (saved.dienste.gestoppt.length) dienste.pause = true;
setTimeout(diensteLesen, 3000);

// ---------- Render-Server: unsichtbares OBS auf Unraid (Image live-studio-renderer) rechnet die Browserquellen und schickt sie per NDI an den Stream-PC ----------
// Live-Studio richtet es über dessen OBS-WebSocket ein: je Format eine Browserquelle + DistroAV-Filter „NDI-Ausgang“ (Bild mit Durchsichtigkeit + Ton).
saved.render ||= { host: '', port: 4455, url: '', formate: ['vorne-hoch', 'hinten-hoch', 'vorne-quer', 'hinten-quer'], fps: 0, stand: '' };
if (!saved.render.fpsAuto1) { if (Number(saved.render.fps) === 30) saved.render.fps = 0; saved.render.fpsAuto1 = true; } // alte feste 30 → automatisch wie PC
const RENDER_FORMATE = { 'vorne-hoch': [1080, 1920], 'vorne-quer': [1920, 1080], 'hinten-hoch': [1080, 1920], 'hinten-quer': [1920, 1080] };
const ndiName = f => 'Live-Studio ' + f.replace('-', ' ');
// Übertragung „SRT“: alle vier Bilder auf einer Fläche (Atlas), Durchsichtigkeit als Graubild in halber Größe darunter,
// die Grafikkarte des Servers verpackt das (NVENC) und schickt EINEN SRT-Stream an das OBS am PC. Dort setzt je Bild ein Shader Farbe + Maske wieder zusammen.
// Atlas nur aus den angehakten Bildern; sind keine Animationen dabei (Mischbetrieb), werden die Hintergründe auf 2/3 verkleinert übertragen
// (spart Bandbreite und vor allem Rechenarbeit der Grafikkarte am PC; dort wieder auf volle Größe gebracht).
const gerade = n => Math.round(n / 2) * 2;
function atlasLayout(R) {
  const fm = Object.keys(RENDER_FORMATE).filter(f => R.formate.includes(f));
  const sk = Number(R.skalierung) || (fm.some(f => f.startsWith('vorne')) ? 1 : 2 / 3);
  const hoch = fm.filter(f => /hoch/.test(f)), quer = fm.filter(f => /quer/.test(f)), pos = {};
  const hw = gerade(1080 * sk), hh = gerade(1920 * sk), qw = gerade(1920 * sk), qh = gerade(1080 * sk);
  hoch.forEach((f, i) => { pos[f] = [i * hw, 0, hw, hh]; });
  const x0 = hoch.length * hw; quer.forEach((f, i) => { pos[f] = [x0, i * qh, qw, qh]; });
  const farbW = Math.max(2, x0 + (quer.length ? qw : 0)), farbH = Math.max(hoch.length ? hh : 0, quer.length * qh, 2);
  return { sk, pos, w: gerade(farbW), farbH: gerade(farbH), h: gerade(farbH * 1.5) };
}
saved.render.modus ||= 'ndi'; saved.render.latenzMs ||= 400; if (!saved.render.latenz2) { if (saved.render.latenzMs === 600) saved.render.latenzMs = 400; saved.render.latenz2 = true; } saved.render.srtPort ||= 9710; saved.render.kbps ||= 40000; saved.render.codec ||= 'hevc';
const SHADER_MASKE = 'float4 mainImage(VertData v_in) : TARGET\n{\n    float a = image.Sample(textureSampler, v_in.uv).a;\n    return float4(a, a, a, 1.0);\n}\n';
const shaderZusammen = (A) => `// Live-Studio: Farbe (oben) + Durchsichtigkeit (Graubild in halber Größe unten) wieder zusammensetzen
float4 mainImage(VertData v_in) : TARGET
{
    float2 p = v_in.uv * uv_size;
    if (p.y >= ${A.farbH}.0) return float4(0.0, 0.0, 0.0, 0.0);
    float2 m = float2(p.x * 0.5, ${A.farbH}.0 + p.y * 0.5);
    float a = image.Sample(textureSampler, m / uv_size).r;
    a = saturate((a - 0.03) / 0.94);
    if (a <= 0.0) return float4(0.0, 0.0, 0.0, 0.0);
    float4 c = image.Sample(textureSampler, v_in.uv);
    return float4(saturate(c.rgb / a), a);
}
`;
const pcZiel = () => String(saved.render.ziel || saved.obs.host || '').trim();
// Kurze eigene OBS-Sitzung (getrennt von der Verbindung zum Stream-OBS)
function obsSitzung(host, port, passwort) {
  return new Promise((resolve) => {
    let ws, id = 0; const warte = new Map();
    const fertig = (x) => { clearTimeout(t); resolve(x); };
    const t = setTimeout(() => { try { ws.close(); } catch {} fertig({ fehler: 'Render-Server antwortet nicht (Adresse/Port prüfen, läuft der Container?)' }); }, 8000);
    try { ws = new WebSocket(`ws://${host}:${Number(port) || 4455}`); } catch (e) { return fertig({ fehler: String(e.message || e) }); }
    const send = (op, d) => ws.send(JSON.stringify({ op, d }));
    const anfrage = (requestType, requestData = {}) => new Promise(res => {
      const requestId = 'r' + (++id); const tt = setTimeout(() => { warte.delete(requestId); res({ ok: false, fehler: 'keine Antwort' }); }, 10000);
      warte.set(requestId, d => { clearTimeout(tt); warte.delete(requestId); const st = d.requestStatus || {}; res(st.result ? { ok: true, data: d.responseData || {} } : { ok: false, code: st.code, fehler: st.comment || 'Code ' + st.code }); });
      send(6, { requestType, requestId, requestData });
    });
    ws.onmessage = m => { let msg; try { msg = JSON.parse(String(m.data)); } catch { return; }
      if (msg.op === 0) { const d = { rpcVersion: 1, eventSubscriptions: 0 }; const a = msg.d && msg.d.authentication;
        if (a) { if (!passwort) { ws.close(); return fertig({ fehler: 'Der Render-Server verlangt ein Passwort' }); }
          const sec = crypto.createHash('sha256').update(passwort + a.salt).digest('base64'); d.authentication = crypto.createHash('sha256').update(sec + a.challenge).digest('base64'); }
        send(1, d); }
      else if (msg.op === 2) fertig({ anfrage, schliessen: () => { try { ws.close(); } catch {} } });
      else if (msg.op === 7 && warte.has(msg.d.requestId)) warte.get(msg.d.requestId)(msg.d); };
    ws.onclose = ev => fertig({ fehler: ev.code === 4009 ? 'Falsches Passwort für den Render-Server' : 'Verbindung zum Render-Server getrennt' + (ev.code === 1006 ? ' (nicht erreichbar)' : '') });
    ws.onerror = () => {};
  });
}
// Anklopfen beim SRT-Ausgang („Induction“-Paket): ein wartender Ausgang antwortet, ohne dass eine Verbindung entsteht; sendet er schon oder steht er, kommt nichts.
// Nötig, weil OBS „Ausgang aus“ meldet, solange er auf den ersten PC wartet – ein zweites StartStream in dieser Zeit legt den Ausgang (und OBS) lahm.
let anklopfenGeht = false, startOffen = false;
function srtWartet(host, port, frist = 1200) { return new Promise(res => {
  const u = dgram.createSocket('udp4'), p = Buffer.alloc(64); let zu = false;
  const ende = x => { if (zu) return; zu = true; clearInterval(iv); clearTimeout(to); try { u.close(); } catch {} if (x) anklopfenGeht = true; res(x); };
  p.writeUInt32BE(0x80000000, 0); p.writeUInt32BE(4, 16); p.writeUInt32BE(2, 20); p.writeUInt32BE(1, 24); p.writeUInt32BE(1500, 28); p.writeUInt32BE(8192, 32); p.writeUInt32BE(1, 36); p.writeUInt32BE(0x4c53, 40);
  const senden = () => { if (!zu) u.send(p, Number(port), host, () => {}); };
  const iv = setInterval(senden, 300), to = setTimeout(() => ende(false), frist);
  u.on('message', (m, von) => { if (von.port === Number(port) && m.length >= 16 && m.readUInt32BE(0) === 0x80000000) ende(true); });
  u.on('error', () => ende(false)); senden(); }); }
// Stand des Ausgangs: sendet | wartet (auf den PC) | haengt (an, aber weder Daten noch Antwort) | aus | unklar (OBS antwortet nicht)
async function ausgangStand(s, R) {
  const a = await s.anfrage('GetStreamStatus'); if (!a.ok) return { stand: 'unklar', mbit: 0 };
  if (await srtWartet(R.host, R.srtPort)) return { stand: 'wartet', mbit: 0 };
  const t = Date.now(); await new Promise(r => setTimeout(r, 1500)); const b = await s.anfrage('GetStreamStatus'); if (!b.ok) return { stand: 'unklar', mbit: 0 };
  const mbit = (Number(b.data.outputBytes || 0) - Number(a.data.outputBytes || 0)) * 8 / Math.max(1, Date.now() - t) / 1000;
  return { stand: !b.data.outputActive ? 'aus' : mbit > 0.05 ? 'sendet' : 'haengt', mbit };
}
// Nur starten, wenn der Ausgang wirklich steht. Konnte noch nie angeklopft werden (UDP gesperrt?), höchstens ein Startversuch.
async function ausgangStarten(s, R) {
  const st = await s.anfrage('GetStreamStatus'); if (!st.ok) return st;
  if (st.data.outputActive) { startOffen = false; return { ok: true }; }
  if (await srtWartet(R.host, R.srtPort)) return { ok: true };
  if (startOffen && !anklopfenGeht) return { ok: true };
  startOffen = true; return s.anfrage('StartStream');
}
async function renderEinrichten(basisUrl) {
  const R = saved.render;
  if (!R.host) return { ok: false, fehler: 'Adresse des Render-Servers fehlt' };
  const s = await obsSitzung(R.host, R.port, secret.renderPasswort); if (s.fehler) return { ok: false, fehler: s.fehler };
  const log = [];
  try {
    const v = await s.anfrage('GetVersion'); log.push('OBS ' + ((v.data || {}).obsVersion || '?'));
    // laufender Ausgang blockiert Änderungen an Bildrate/Arbeitsfläche → erst anhalten (bei SRT startet er am Ende neu)
    // Wartet er gerade auf den PC, würde Anhalten/Neustarten OBS einfrieren → kurz auf die Einwahl warten, sonst nur Einstellungen setzen
    let wartet = R.modus === 'srt' && await srtWartet(R.host, R.srtPort);
    for (let i = 0; wartet && i < 6; i++) { if (i === 2) await pcNeuEinwaehlen(); await new Promise(r => setTimeout(r, 1000)); wartet = await srtWartet(R.host, R.srtPort); }
    if (wartet) return { ok: false, fehler: 'Der Render-Server wartet auf dein OBS am PC, darum kann gerade nichts geändert werden. OBS am PC öffnen und „Empfang einrichten“ drücken – oder „⟳ Render-Server neu starten“ und danach nochmal hier drücken.', log };
    const st0 = await s.anfrage('GetStreamStatus'); if (st0.ok && st0.data.outputActive) { await s.anfrage('StopStream'); await new Promise(r => setTimeout(r, 2000)); }
    const fk = await s.anfrage('GetSourceFilterKindList');
    const kinds = (fk.data && fk.data.sourceFilterKinds) || [];
    const ndiKind = kinds.find(k => k === 'ndi_filter') || kinds.find(k => /ndi/i.test(k) && !/audio/i.test(k));
    if (fk.ok && !ndiKind) return { ok: false, fehler: 'Im Render-OBS fehlt das NDI-Plugin (DistroAV)', log };
    // Bildrate: 0 = wie das OBS am PC (gleicher Takt verhindert regelmäßiges Stocken beim NDI-Empfang)
    let fps = Number(R.fps) || 0;
    if (!fps) { const pc = await obsRequest('GetVideoSettings', {}).catch(() => null);
      const d = pc && pc.ok && pc.data; fps = d && d.fpsNumerator ? Math.round(d.fpsNumerator / (d.fpsDenominator || 1)) : 30;
      log.push('Bildrate wie OBS am PC: ' + fps + (d ? '' : ' (PC-OBS nicht verbunden – Standard)')); }
    fps = Math.max(10, Math.min(60, fps));
    const vs = await s.anfrage('GetVideoSettings');
    if (vs.ok && Math.round(vs.data.fpsNumerator / (vs.data.fpsDenominator || 1)) !== fps) {
      const sv = await s.anfrage('SetVideoSettings', { fpsNumerator: fps, fpsDenominator: 1 });
      log.push(sv.ok ? 'Render-OBS auf ' + fps + ' Bilder/s gestellt' : 'Bildrate im Render-OBS nicht änderbar: ' + sv.fehler); }
    const srt = R.modus === 'srt';
    // Arbeitsfläche: bei SRT die ganze Atlas-Fläche, sonst normal
    const A = atlasLayout(R); const zielW = srt ? A.w : 1920, zielH = srt ? A.h : 1080;
    if (vs.ok && (vs.data.baseWidth !== zielW || vs.data.baseHeight !== zielH || vs.data.outputWidth !== zielW || vs.data.outputHeight !== zielH)) {
      const sv = await s.anfrage('SetVideoSettings', { baseWidth: zielW, baseHeight: zielH, outputWidth: zielW, outputHeight: zielH });
      log.push(sv.ok ? 'Arbeitsfläche ' + zielW + '×' + zielH : 'Arbeitsfläche nicht änderbar: ' + sv.fehler); }
    const szene = 'Live-Studio Render';
    const sc = await s.anfrage('CreateScene', { sceneName: szene }); if (!sc.ok && sc.code !== 601) log.push('Szene: ' + sc.fehler);
    if (!srt) await s.anfrage('SetCurrentProgramScene', { sceneName: szene });
    const url = String(R.url || basisUrl).replace(/\/+$/, '');
    for (const f of Object.keys(RENDER_FORMATE)) {
      const name = 'LS ' + f, [w, h] = RENDER_FORMATE[f], an = R.formate.includes(f);
      const settings = { url: url + '/quelle/' + f, width: w, height: h, fps_custom: true, fps, reroute_audio: true, shutdown: !an, restart_when_active: false, css: '' };
      const neu = await s.anfrage('CreateInput', { sceneName: szene, inputName: name, inputKind: 'browser_source', inputSettings: settings, sceneItemEnabled: an });
      if (!neu.ok) { const u = await s.anfrage('SetInputSettings', { inputName: name, inputSettings: settings, overlay: true }); if (!u.ok) { log.push(name + ': ' + u.fehler); continue; } }
      const item = await s.anfrage('GetSceneItemId', { sceneName: szene, sourceName: name });
      if (item.ok) await s.anfrage('SetSceneItemEnabled', { sceneName: szene, sceneItemId: item.data.sceneItemId, sceneItemEnabled: an });
      if (ndiKind) {
        const fs2 = { ndi_filter_ndiname: ndiName(f) };
        const nf = await s.anfrage('CreateSourceFilter', { sourceName: name, filterName: 'NDI-Ausgang', filterKind: ndiKind, filterSettings: fs2 });
        if (!nf.ok) await s.anfrage('SetSourceFilterSettings', { sourceName: name, filterName: 'NDI-Ausgang', filterSettings: fs2, overlay: true });
        await s.anfrage('SetSourceFilterEnabled', { sourceName: name, filterName: 'NDI-Ausgang', filterEnabled: an && !srt });
      }
      // Ton: bei SRT nur die Hochkant-Bilder (sonst kämen die Geräusche doppelt in den einen Stream)
      await s.anfrage('SetInputMute', { inputName: name, inputMuted: !an || (srt && /quer/.test(f)) });
      if (an && !srt) log.push('✓ ' + f + ' → NDI „' + ndiName(f) + '“');
    }
    if (srt) { const a = await atlasEinrichten(s, R, log, fps); if (!a.ok) return { ok: false, fehler: a.fehler, log }; }
    R.stand = new Date().toISOString(); saveSettings();
    return { ok: true, log, ndi: srt ? [] : R.formate.map(ndiName) };
  } finally { s.schliessen(); }
}
// Atlas-Szenen im Render-OBS + Ausgang über die Grafikkarte (NVENC) als SRT an den PC
// Medienquelle am PC neu starten = neue Einwahl beim Render-Server
const pcNeuEinwaehlen = () => obs.status === 'verbunden' ? obsRequest('TriggerMediaInputAction', { inputName: 'Live-Studio Atlas (SRT)', mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART' }).catch(() => null) : null;
async function atlasEinrichten(s, R, log, fps) {
  const fk = await s.anfrage('GetSourceFilterKindList');
  if (!((fk.data && fk.data.sourceFilterKinds) || []).includes('shader_filter')) return { ok: false, fehler: 'Im Render-OBS fehlt das Plugin „Shaderfilter“ – Render-Server-Image aktualisieren' };
  const mk = async n => { const r = await s.anfrage('CreateScene', { sceneName: n }); if (!r.ok && r.code !== 601) log.push('Szene ' + n + ': ' + r.fehler); };
  const item = async (szene, quelle) => { let id = await s.anfrage('GetSceneItemId', { sceneName: szene, sourceName: quelle });
    if (!id.ok) { const c = await s.anfrage('CreateSceneItem', { sceneName: szene, sourceName: quelle }); if (!c.ok) { log.push(quelle + ' → ' + szene + ': ' + c.fehler); return null; } return c.data.sceneItemId; }
    return id.data.sceneItemId; };
  await mk('LS Farbe'); await mk('LS Maske'); await mk('Live-Studio Atlas');
  const A = atlasLayout(R); R.atlas = A;
  for (const f of Object.keys(RENDER_FORMATE)) {
    const id = await item('LS Farbe', 'LS ' + f); if (id === null) continue;
    const pf = A.pos[f], [w, h] = RENDER_FORMATE[f];
    if (pf) await s.anfrage('SetSceneItemTransform', { sceneName: 'LS Farbe', sceneItemId: id, sceneItemTransform: { positionX: pf[0], positionY: pf[1], scaleX: pf[2] / w, scaleY: pf[3] / h, rotation: 0, alignment: 5, boundsType: 'OBS_BOUNDS_NONE', cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 } });
    await s.anfrage('SetSceneItemEnabled', { sceneName: 'LS Farbe', sceneItemId: id, sceneItemEnabled: !!pf });
  }
  // Maske = Szene „LS Farbe“ mit Shader (Durchsichtigkeit als Graubild)
  const mId = await item('LS Maske', 'LS Farbe');
  if (mId !== null) await s.anfrage('SetSceneItemTransform', { sceneName: 'LS Maske', sceneItemId: mId, sceneItemTransform: { positionX: 0, positionY: 0, scaleX: 1, scaleY: 1, alignment: 5 } });
  const fs = { from_file: false, shader_text: SHADER_MASKE, override_entire_effect: false };
  const nf = await s.anfrage('CreateSourceFilter', { sourceName: 'LS Maske', filterName: 'Durchsichtigkeit', filterKind: 'shader_filter', filterSettings: fs });
  if (!nf.ok) await s.anfrage('SetSourceFilterSettings', { sourceName: 'LS Maske', filterName: 'Durchsichtigkeit', filterSettings: fs, overlay: true });
  // Atlas: Farbe oben, Maske halb so groß darunter
  const a1 = await item('Live-Studio Atlas', 'LS Farbe'), a2 = await item('Live-Studio Atlas', 'LS Maske');
  if (a1 !== null) await s.anfrage('SetSceneItemTransform', { sceneName: 'Live-Studio Atlas', sceneItemId: a1, sceneItemTransform: { positionX: 0, positionY: 0, scaleX: 1, scaleY: 1, alignment: 5, cropBottom: A.h - A.farbH } });
  if (a2 !== null) await s.anfrage('SetSceneItemTransform', { sceneName: 'Live-Studio Atlas', sceneItemId: a2, sceneItemTransform: { positionX: 0, positionY: A.farbH, scaleX: 0.5, scaleY: 0.5, alignment: 5, cropBottom: A.h - A.farbH } });
  log.push('Bildfläche ' + A.w + '×' + A.h + (A.sk < 1 ? ' (Hintergründe auf ' + Math.round(A.sk * 100) + ' %, am PC wieder volle Größe)' : ''));
  await s.anfrage('SetCurrentProgramScene', { sceneName: 'Live-Studio Atlas' });
  // Ausgang: einfacher Modus, NVENC, SRT an den PC
  const prof = [['Output', 'Mode', 'Simple'], ['SimpleOutput', 'StreamEncoder', R.codec === 'h264' ? 'nvenc' : 'nvenc_hevc'], ['SimpleOutput', 'VBitrate', String(R.kbps)],
    ['SimpleOutput', 'ABitrate', '192'], ['SimpleOutput', 'UseAdvanced', 'false'], ['SimpleOutput', 'NVENCPreset2', 'p4']];
  for (const [parameterCategory, parameterName, parameterValue] of prof) await s.anfrage('SetProfileParameter', { parameterCategory, parameterName, parameterValue });
  // Der Render-Server lauscht, das OBS am PC wählt sich ein (verbindet sich nach jedem Abbruch selbst neu, keine Firewall-Freigabe am PC nötig)
  const url = `srt://0.0.0.0:${R.srtPort}?mode=listener&latency=${R.latenzMs * 1000}&pkt_size=1316`;
  const ss = await s.anfrage('SetStreamServiceSettings', { streamServiceType: 'rtmp_custom', streamServiceSettings: { server: url, key: '', use_auth: false } });
  if (!ss.ok) return { ok: false, fehler: 'Stream-Ziel nicht setzbar: ' + ss.fehler };
  const go = await ausgangStarten(s, R);
  await new Promise(r => setTimeout(r, 3000));
  const st = await s.anfrage('GetStreamStatus');
  const laeuft = st.ok && st.data.outputActive;
  log.push((laeuft ? '✓ ' : '⚠️ ') + 'SRT über die Grafikkarte (' + (R.codec === 'h264' ? 'H.264' : 'HEVC') + ', ' + Math.round(R.kbps / 1000) + ' Mbit/s, ' + fps + ' Bilder/s) – wartet auf Port ' + R.srtPort +
    (laeuft ? ' (PC verbunden)' : go.ok ? ' auf den PC (jetzt „Empfang einrichten“)' : ' – startet nicht: ' + go.fehler));
  return { ok: true };
}
// Empfang am PC einrichten: Medienquelle (SRT, lauscht), je Bild eine Kopie (Source Clone) mit Shader + Zuschnitt;
// optional die NDI-Quellen in allen Szenen durch die neuen Quellen ersetzen (NDI wird nur ausgeblendet, nicht gelöscht).
async function pcEmpfang(umstellen) {
  const R = saved.render, log = [];
  if (obs.status !== 'verbunden') return { ok: false, fehler: 'Micha’s Saugut Live ist nicht mit dem OBS am PC verbunden (OBS & Fenster-Quellen)' };
  const ik = await obsRequest('GetInputKindList', {}), fk = await obsRequest('GetSourceFilterKindList', {});
  const kinds = (ik.data && ik.data.inputKinds) || [], fkinds = (fk.data && fk.data.sourceFilterKinds) || [];
  const fehlt = []; if (!kinds.includes('source-clone')) fehlt.push('„Source Clone“'); if (!fkinds.includes('shader_filter')) fehlt.push('„Shaderfilter“ (obs-shaderfilter)');
  if (fehlt.length) return { ok: false, fehler: 'Im OBS am PC fehlt: ' + fehlt.join(' und ') + '. Bitte installieren und OBS neu starten.' };
  const hilfe = 'Live-Studio Empfang', atlas = 'Live-Studio Atlas (SRT)';
  const cs = await obsRequest('CreateScene', { sceneName: hilfe }); if (!cs.ok && !/exist|601/i.test(cs.fehler)) log.push('Szene: ' + cs.fehler);
  if (!R.host) return { ok: false, fehler: 'Adresse des Render-Servers fehlt' };
  const ms = { is_local_file: false, input: `srt://${R.host}:${R.srtPort}?mode=caller&latency=${R.latenzMs * 1000}`, input_format: 'mpegts', hw_decode: true,
    // Kurz analysieren und nicht puffern – sonst bleibt der Rückstand vom Verbindungsaufbau (Standard bis 5 s Analyse) dauerhaft als Verzögerung stehen
    ffmpeg_options: 'analyzeduration=500000 probesize=2000000', close_when_inactive: false,
    restart_on_activate: false, clear_on_media_end: false, buffering_mb: R.latenzMs >= 800 ? 4 : 1, reconnect_delay_sec: 1 }; // Puffer macht SRT (latenzMs) – zusätzlicher Netzpuffer kostet nur Verzögerung (4 MB ≈ 0,8 s)
  const ci = await obsRequest('CreateInput', { sceneName: hilfe, inputName: atlas, inputKind: 'ffmpeg_source', inputSettings: ms, sceneItemEnabled: true });
  // Schlägt auch das Aktualisieren fehl, den Grund melden (vorher stand trotzdem ✓ da)
  const oder = async (erg, typ, daten, was) => { if (erg.ok) return true; const z = await obsRequest(typ, daten); if (z.ok) return true; log.push('⚠️ ' + was + ': ' + (z.fehler || erg.fehler)); return false; };
  if (await oder(ci, 'SetInputSettings', { inputName: atlas, inputSettings: ms, overlay: true }, 'Empfang „' + atlas + '“')) log.push('✓ Empfang „' + atlas + '“ holt den Stream von ' + R.host + ':' + R.srtPort);
  // Ton über das erste genutzte Hochkant-Bild (der Stream hat nur eine Tonspur)
  const tonF = R.formate.find(f => /hoch/.test(f)) || R.formate[0];
  const A = R.atlas || atlasLayout(R);
  for (const f of Object.keys(RENDER_FORMATE)) {
    const name = 'LS ' + f, [w, h] = RENDER_FORMATE[f], pf = A.pos[f]; if (!pf) continue;
    const [x, y, aw, ah] = pf;
    const cs2 = { source: atlas, audio: f === tonF };
    const c = await obsRequest('CreateInput', { sceneName: hilfe, inputName: name, inputKind: 'source-clone', inputSettings: cs2, sceneItemEnabled: false });
    if (!(await oder(c, 'SetInputSettings', { inputName: name, inputSettings: cs2, overlay: true }, 'Quelle „' + name + '“'))) continue;
    const sh = { from_file: false, shader_text: shaderZusammen(A), override_entire_effect: false };
    await oder(await obsRequest('CreateSourceFilter', { sourceName: name, filterName: 'Durchsichtigkeit', filterKind: 'shader_filter', filterSettings: sh }),
      'SetSourceFilterSettings', { sourceName: name, filterName: 'Durchsichtigkeit', filterSettings: sh, overlay: true }, name + ' · Durchsichtigkeit');
    const cr = { relative: true, left: x, top: y, right: A.w - x - aw, bottom: A.h - y - ah };
    await oder(await obsRequest('CreateSourceFilter', { sourceName: name, filterName: 'Zuschnitt', filterKind: 'crop_filter', filterSettings: cr }),
      'SetSourceFilterSettings', { sourceName: name, filterName: 'Zuschnitt', filterSettings: cr, overlay: true }, name + ' · Zuschnitt');
    // verkleinert übertragen → wieder auf volle Größe (Szenen behalten ihre Lage/Größe)
    const sc = { resolution: w + 'x' + h, sampling: 'bicubic' };
    await oder(await obsRequest('CreateSourceFilter', { sourceName: name, filterName: 'Volle Größe', filterKind: 'scale_filter', filterSettings: sc }),
      'SetSourceFilterSettings', { sourceName: name, filterName: 'Volle Größe', filterSettings: sc, overlay: true }, name + ' · Volle Größe');
    await obsRequest('SetSourceFilterEnabled', { sourceName: name, filterName: 'Volle Größe', filterEnabled: aw !== w });
    log.push('✓ Quelle „' + name + '“ (' + w + '×' + h + (f === tonF ? ', mit Ton' : '') + ')');
  }
  if (umstellen === 'srt') log.push(...await pcQuellenTauschen(umstellen));
  const pr = await empfangPruefen(); log.push(...pr.log);
  // Browserquellen erst ausblenden, wenn das Bild vom Server wirklich da ist – sonst stünde der Stream ohne Hintergrund da
  if (umstellen === 'einsetzen') log.push(...(pr.kommtAn ? await empfangEinsetzen() : ['⚠️ Deine Szenen sind unverändert: Es kommt noch kein Bild vom Server an. Erst die Meldung oben beheben, dann nochmal drücken.']));
  log.push(...await empfangSzenen());
  return { ok: true, log, bilder: pr.bilder };
}
// Ganze Strecke prüfen: Render-OBS (sendet? was zeichnet es?) → Medienquelle am PC → LS-Quellen → liegen sie sichtbar in der laufenden Szene?
// Von jeder Station ein kleines Bild, damit man sieht, wo es schwarz wird. Ändert nichts, außer einen stehenden Ausgang zu starten.
const obsFoto = async (frage, sourceName) => { const r = await frage('GetSourceScreenshot', { sourceName, imageFormat: 'jpg', imageWidth: 480, imageCompressionQuality: 60 });
  const d = r.ok ? String(r.data.imageData || '') : ''; return /^data:image\/jpe?g;base64,[A-Za-z0-9+/=\s]+$/.test(d) ? d : ''; };
async function empfangPruefen() {
  const R = saved.render, log = [], bilder = [], atlas = 'Live-Studio Atlas (SRT)', hilfe = 'Live-Studio Empfang';
  const foto = async (frage, quelle, titel) => { const daten = await obsFoto(frage, quelle); if (daten) bilder.push({ titel, daten }); else log.push('⚠️ Kein Foto von ' + titel); };
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const medien = async () => { const st = await obsRequest('GetMediaInputStatus', { inputName: atlas }); return st.ok ? String(st.data.mediaState || '').replace('OBS_MEDIA_STATE_', '') : 'FEHLT'; };
  let sendet = false;
  // 1. Render-Server
  const s = await obsSitzung(R.host, R.port, secret.renderPasswort);
  if (s.fehler) log.push('⚠️ 1. Render-Server: ' + s.fehler);
  else try {
    if (R.modus !== 'srt') log.push('⚠️ 1. Übertragung steht auf NDI – oben „SRT über die Grafikkarte“ wählen und „Render-Server einrichten“ drücken');
    let A = await ausgangStand(s, R);
    if (A.stand === 'aus' && R.modus === 'srt') { const go = await ausgangStarten(s, R); log.push((go.ok ? '✓ ' : '⚠️ ') + '1. Render-Server: Ausgang stand still, neu gestartet' + (go.ok ? '' : ' – ' + go.fehler)); }
    // Der PC wählt sich jede Sekunde neu ein; klappt das nicht, einmal die Medienquelle am PC anstoßen (bis ca. 20 s)
    for (let i = 0; i < 7 && A.stand !== 'sendet'; i++) { if (i === 2 && await medien() !== 'FEHLT') await pcNeuEinwaehlen(); await warte(1500); A = await ausgangStand(s, R); }
    sendet = A.stand === 'sendet';
    log.push(sendet ? '✓ 1. Render-Server sendet (' + A.mbit.toFixed(1) + ' Mbit/s)'
      : A.stand === 'wartet' ? '⚠️ 1. Render-Server ist bereit und wartet, aber dein PC kommt nicht bei ihm an (' + R.host + ', UDP-Port ' + R.srtPort + '). Am PC prüfen: Windows-Firewall bzw. Virenscanner für OBS, VPN aus, PC im richtigen Netz.'
      : A.stand === 'haengt' ? '⚠️ 1. Der Ausgang des Render-Servers hängt (an, sendet aber nichts) – „⟳ Render-Server neu starten“ drücken, eine Minute warten, nochmal prüfen'
      : '⚠️ 1. Render-Server sendet nicht (Ausgang ist aus) – „⟳ Render-Server neu starten“ drücken, eine Minute warten, nochmal prüfen');
    const sz = await s.anfrage('GetCurrentProgramScene'), name = sz.ok && (sz.data.currentProgramSceneName || sz.data.sceneName);
    if (R.modus === 'srt' && name && name !== 'Live-Studio Atlas') log.push('⚠️ 1. Im Render-OBS läuft die falsche Szene („' + name + '“) – „Render-Server einrichten“ drücken');
    await foto(s.anfrage, 'Live-Studio Atlas', '1. Render-Server zeichnet');
  } finally { s.schliessen(); }
  // 2. Medienquelle am PC
  const z = await medien();
  log.push(z === 'PLAYING' && sendet ? '✓ 2. Dein OBS spielt den Stream ab' : z === 'FEHLT' ? '⚠️ 2. In deinem OBS fehlt „' + atlas + '“ – „Empfang einrichten“ drücken' : '⚠️ 2. Dein OBS bekommt keinen Stream – Weg vom PC zu ' + R.host + ', Port ' + R.srtPort + ' (UDP)');
  if (z !== 'FEHLT' && sendet) await foto(obsRequest, atlas, '2. Kommt am PC an');
  // 3. LS-Quellen am PC
  const tonF = R.formate.find(f => /hoch/.test(f)) || R.formate[0];
  if (z !== 'FEHLT' && sendet) for (const f of R.formate) { await foto(obsRequest, 'LS ' + f, '3. LS ' + f);
    if (f === tonF) { const m = await obsRequest('GetInputMute', { inputName: 'LS ' + f }); if (m.ok && m.data.inputMuted) log.push('⚠️ 3. „LS ' + f + '“ ist in OBS stumm geschaltet – darüber kommt der Ton'); } }
  return { ok: true, log, bilder, kommtAn: sendet && z === 'PLAYING' };
}
// Hochkant-Plugins (Restream Vertical, Aitum Vertical): beide legen eine echte OBS-Leinwand an und verraten über denselben Namen ihre laufende Szene
async function hochkantSzene() {
  const r = await obsRequest('CallVendorRequest', { vendorName: HOCH_PLUGIN, requestType: 'current_scene', requestData: {} });
  const d = r.ok ? r.data.responseData || {} : {}; return d.success === true && typeof d.scene === 'string' ? d.scene : '';
}
const leinwandText = sz => (sz.leinwand.haupt ? '' : ' [' + (sz.leinwand.name || 'Hochkant') + ']');
// Liegen die LS-Quellen sichtbar in den eigenen Szenen – in der normalen und in der Hochkant-Leinwand?
async function empfangSzenen() {
  const log = [], hilfe = 'Live-Studio Empfang', R = saved.render, tonF = R.formate.find(f => /hoch/.test(f)) || R.formate[0];
  const sl2 = await obsRequest('GetSceneList', {}), laufend = sl2.ok ? sl2.data.currentProgramSceneName : '', hochLaufend = await hochkantSzene(), wo = {}, alle = await obsSzenenAlle();
  const lw = new Map(); let ton = false;
  for (const sz of alle) { if (sz.name === hilfe) continue; if (!lw.has(sz.leinwand.id)) lw.set(sz.leinwand.id, { sz, da: false, bekannt: sz.leinwand.haupt ? laufend : hochLaufend });
    const L = lw.get(sz.leinwand.id), r = await obsRequest('GetSceneItemList', sz.ref); if (!r.ok) continue;
    const posten = [...(r.data.sceneItems || [])];
    for (const it of r.data.sceneItems || []) if (it.isGroup) { const g = await obsRequest('GetGroupSceneItemList', it.sourceUuid ? { sceneUuid: it.sourceUuid } : { sceneName: it.sourceName });
      if (g.ok) posten.push(...(g.data.sceneItems || []).map(x => ({ ...x, sceneItemEnabled: x.sceneItemEnabled !== false && it.sceneItemEnabled !== false }))); }
    for (const it of posten) if (/^LS (vorne|hinten)-(hoch|quer)$/.test(it.sourceName)) { const an = it.sceneItemEnabled !== false;
      if (an && sz.name === L.bekannt) { L.da = true; if (it.sourceName === 'LS ' + tonF) ton = true; }
      (wo[it.sourceName] ||= []).push(sz.name + leinwandText(sz) + (an ? '' : ' (ausgeblendet)')); } }
  for (const [n, l] of Object.entries(wo)) log.push('4. „' + n + '“ liegt in: ' + l.join(', '));
  if (!Object.keys(wo).length) log.push('⚠️ 4. In deinen eigenen Szenen liegt noch keine „LS …“-Quelle, darum siehst und hörst du dort nichts. Knopf „Empfang einrichten + in meine Szenen einsetzen“ drücken. Von Hand: in OBS die Szene „' + hilfe + '“ öffnen, „LS hinten-…“ kopieren (Strg+C) und in deiner Szene einfügen (Rechtsklick → „Einfügen (Referenz)“).');
  else {
    for (const L of lw.values()) if (L.bekannt && !L.da) log.push('⚠️ 4. In der gerade laufenden Szene „' + L.bekannt + '“' + leinwandText(L.sz) + ' ist keine LS-Quelle eingeblendet – dort das Auge einschalten oder die Quelle einfügen.');
    if (!ton && laufend) log.push('⚠️ 4. Der Ton kommt über „LS ' + tonF + '“, und die ist in keiner laufenden Szene eingeblendet – so bleibt der Hintergrund stumm.');
  }
  if (![...lw.values()].some(L => !L.sz.leinwand.haupt) && R.formate.some(f => /hoch/.test(f))) log.push('ℹ️ Keine Hochkant-Leinwand gefunden. Restream Vertical oder Aitum Vertical muss in OBS geladen sein und OBS mindestens Version 32 haben, sonst sieht Live-Studio dort keine Szenen.');
  return log;
}
// Browserquellen durch die Quellen vom Server ersetzen; liegt in der laufenden Hochkant-Szene noch gar nichts von Live-Studio, dort neu einsetzen
async function empfangEinsetzen() {
  const log = await pcQuellenTauschen('srt', 'browser'), R = saved.render, hoch = await hochkantSzene(), A = R.atlas || atlasLayout(R), browser = new Map();
  const vonUns = async n => { if (/^LS (vorne|hinten)-/.test(n)) return true; if (!browser.has(n)) browser.set(n, !!(await liveStudioBrowser(n))); return browser.get(n); };
  for (const sz of await obsSzenenAlle()) {
    if (sz.leinwand.haupt || !hoch || sz.name !== hoch) continue; const { w, h } = sz.leinwand, fmt = w > h ? 'quer' : 'hoch', r = await obsRequest('GetSceneItemList', sz.ref); if (!r.ok) { log.push('⚠️ ' + sz.name + leinwandText(sz) + ': ' + r.fehler); continue; }
    const namen = (r.data.sceneItems || []).map(x => x.sourceName);
    for (const teil of ['hinten', 'vorne']) {
      const f = teil + '-' + fmt; if (!R.formate.includes(f) || !A.pos[f]) continue; let da = false; for (const n of namen) if (n === 'LS ' + f || (!/^LS /.test(n) && await vonUns(n) && (await liveStudioBrowser(n)).startsWith(teil))) da = true; if (da) continue;
      const c = await obsRequest('CreateSceneItem', { ...sz.ref, sourceName: 'LS ' + f, sceneItemEnabled: true }); if (!c.ok) { log.push('⚠️ ' + sz.name + leinwandText(sz) + ': ' + c.fehler); continue; }
      const [bw, bh] = RENDER_FORMATE[f], id = { ...sz.ref, sceneItemId: c.data.sceneItemId };
      if (w && h) await obsRequest('SetSceneItemTransform', { ...id, sceneItemTransform: { positionX: 0, positionY: 0, alignment: 5, rotation: 0, scaleX: w / bw, scaleY: h / bh } });
      if (teil === 'hinten') await obsRequest('SetSceneItemIndex', { ...id, sceneItemIndex: 0 });
      log.push('✓ ' + sz.name + leinwandText(sz) + ': „LS ' + f + '“ neu eingesetzt, ' + (teil === 'hinten' ? 'ganz unten. Spiel und Kameras müssen unter den Hintergrund, du selbst darüber – bitte einmal in die richtige Reihenfolge ziehen.' : 'ganz oben'));
    }
  }
  return log;
}
// Format einer Live-Studio-Browserquelle aus ihrer Adresse ('' = keine von uns); ohne -hoch/-quer entscheidet die Größe der Quelle
async function liveStudioBrowser(name) {
  const r = await obsRequest('GetInputSettings', { inputName: name }); if (!r.ok || r.data.inputKind !== 'browser_source') return '';
  const s = r.data.inputSettings || {}, m = /\/quelle\/(vorne|hinten)(?:-(hoch|quer))?(?:[/?#]|$)/i.exec(String(s.url || '')); if (!m) return '';
  return (m[1] + '-' + (m[2] || ((Number(s.width) || 800) > (Number(s.height) || 600) ? 'quer' : 'hoch'))).toLowerCase();
}
// NDI-Quellen ⇄ neue SRT-Quellen in allen Szenen (auch Hochkant-Leinwand und Gruppen). richtung 'srt' oder 'ndi'.
async function pcQuellenTauschen(richtung, art = 'ndi') {
  const log = [], szenen = await obsSzenenAlle(), artCache = {};
  const pos = (saved.render.atlas || atlasLayout(saved.render)).pos, ndiFormat = async (quelle) => {
    if (art === 'browser') { if (!(quelle in artCache)) { const f = await liveStudioBrowser(quelle); artCache[quelle] = saved.render.formate.includes(f) && pos[f] ? f : ''; } return artCache[quelle]; }
    if (!(quelle in artCache)) { const r = await obsRequest('GetInputSettings', { inputName: quelle });
      const n = r.ok && /ndi/i.test(r.data.inputKind || '') ? String((r.data.inputSettings || {}).ndi_source_name || '') : '';
      artCache[quelle] = Object.keys(RENDER_FORMATE).find(f => n.toLowerCase().includes(ndiName(f).toLowerCase())) || ''; }
    return artCache[quelle];
  };
  const liste = []; // { ref, items }
  for (const sz of szenen) { if (sz.name === 'Live-Studio Empfang') continue; const lt = sz.name + leinwandText(sz);
    const r = await obsRequest('GetSceneItemList', sz.ref); if (!r.ok) continue;
    liste.push({ ref: sz.ref, name: lt, items: r.data.sceneItems || [] });
    for (const it of r.data.sceneItems || []) if (it.isGroup) {
      const gref = it.sourceUuid ? { sceneUuid: it.sourceUuid } : { sceneName: it.sourceName };
      const g = await obsRequest('GetGroupSceneItemList', gref); if (g.ok) liste.push({ ref: gref, name: lt + ' / ' + it.sourceName, items: g.data.sceneItems || [], gruppe: true });
    }
  }
  let n = 0;
  for (const sz of liste) for (const it of sz.items) {
    const f = await ndiFormat(it.sourceName); if (!f) continue;
    const neu = 'LS ' + f; let neuItem = sz.items.find(x => x.sourceName === neu);
    if (art === 'browser' && (richtung === 'srt' ? it.sceneItemEnabled === false : !neuItem || neuItem.sceneItemEnabled === false)) continue;   // Ausgeblendetes bleibt, wie es ist
    if (richtung === 'srt') {
      if (!neuItem) {
        const c = await obsRequest('CreateSceneItem', { ...sz.ref, sourceName: neu, sceneItemEnabled: it.sceneItemEnabled }); if (!c.ok) { log.push('⚠️ ' + sz.name + ': ' + c.fehler); continue; }
        neuItem = { sceneItemId: c.data.sceneItemId };
        const tr = await obsRequest('GetSceneItemTransform', { ...sz.ref, sceneItemId: it.sceneItemId });
        if (tr.ok) { const t = { ...tr.data.sceneItemTransform };
          // angezeigte Größe übernehmen, nicht den Faktor (NDI mit niedriger Bandbreite liefert kleine Bilder, die OBS hochskaliert)
          const [nw, nh] = RENDER_FORMATE[f];
          if (t.width && t.height && (!t.boundsType || t.boundsType === 'OBS_BOUNDS_NONE')) { t.scaleX = Math.abs(t.width) / nw * Math.sign(t.scaleX || 1); t.scaleY = Math.abs(t.height) / nh * Math.sign(t.scaleY || 1); }
          for (const k of ['width', 'height', 'sourceWidth', 'sourceHeight']) delete t[k];
          if (!t.boundsType || t.boundsType === 'OBS_BOUNDS_NONE') { delete t.boundsWidth; delete t.boundsHeight; }
          await obsRequest('SetSceneItemTransform', { ...sz.ref, sceneItemId: neuItem.sceneItemId, sceneItemTransform: t }); }
        const ix = await obsRequest('GetSceneItemIndex', { ...sz.ref, sceneItemId: it.sceneItemId });
        if (ix.ok) await obsRequest('SetSceneItemIndex', { ...sz.ref, sceneItemId: neuItem.sceneItemId, sceneItemIndex: ix.data.sceneItemIndex + 1 });
      } else await obsRequest('SetSceneItemEnabled', { ...sz.ref, sceneItemId: neuItem.sceneItemId, sceneItemEnabled: true });
      await obsRequest('SetSceneItemEnabled', { ...sz.ref, sceneItemId: it.sceneItemId, sceneItemEnabled: false });
    } else {
      await obsRequest('SetSceneItemEnabled', { ...sz.ref, sceneItemId: it.sceneItemId, sceneItemEnabled: true });
      if (neuItem) await obsRequest('SetSceneItemEnabled', { ...sz.ref, sceneItemId: neuItem.sceneItemId, sceneItemEnabled: false });
    }
    n++; log.push('✓ ' + sz.name + ': ' + (richtung === 'srt' ? it.sourceName + ' → ' + neu : neu + ' → ' + it.sourceName));
  }
  if (!n && art === 'browser') log.push('Keine sichtbaren Browserquellen von Live-Studio zum Umschalten gefunden.');
  else if (!n) log.push('Keine NDI-Quellen von Live-Studio in deinen Szenen gefunden – füge die Quellen „LS …“ selbst hinzu (Rechtsklick → Hinzufügen → Bestehende).');
  return log;
}
// Animationen (vorne) am PC direkt als Browserquelle statt über den Render-Server (keine Verzögerung bei Alerts/Knöpfen).
// lokal=true: LS vorne-* ausblenden, die Browserquellen mit /quelle/vorne… einblenden; false umgekehrt. Hintergrund bleibt auf dem Server.
async function pcVorneLokal(lokal) {
  const log = [], szenen = await obsSzenenAlle(), art = {};
  const istVorneBrowser = async (quelle) => {
    if (!(quelle in art)) { const r = await obsRequest('GetInputSettings', { inputName: quelle });
      art[quelle] = r.ok && r.data.inputKind === 'browser_source' && /\/quelle\/vorne/i.test(String((r.data.inputSettings || {}).url || '')); }
    return art[quelle];
  };
  const listen = [];
  for (const sz of szenen) {
    const r = await obsRequest('GetSceneItemList', sz.ref); if (!r.ok) continue;
    listen.push({ ref: sz.ref, name: sz.name, items: r.data.sceneItems || [] });
    for (const it of r.data.sceneItems || []) if (it.isGroup) {
      const gref = it.sourceUuid ? { sceneUuid: it.sourceUuid } : { sceneName: it.sourceName };
      const g = await obsRequest('GetGroupSceneItemList', gref); if (g.ok) listen.push({ ref: gref, name: sz.name + ' / ' + it.sourceName, items: g.data.sceneItems || [] });
    }
  }
  let n = 0;
  for (const sz of listen) {
    const ls = sz.items.filter(it => /^LS vorne-/.test(it.sourceName)); if (!ls.length) continue;
    const br = []; for (const it of sz.items) if (await istVorneBrowser(it.sourceName)) br.push(it);
    if (lokal && !br.length) { log.push('⚠️ ' + sz.name + ': keine Live-Studio-Browserquelle (…/quelle/vorne…) gefunden – bitte dort selbst hinzufügen'); continue; }
    for (const it of ls) await obsRequest('SetSceneItemEnabled', { ...sz.ref, sceneItemId: it.sceneItemId, sceneItemEnabled: !lokal });
    for (const it of br) await obsRequest('SetSceneItemEnabled', { ...sz.ref, sceneItemId: it.sceneItemId, sceneItemEnabled: lokal });
    n++; log.push('✓ ' + sz.name + ': ' + (lokal ? ls.map(x => x.sourceName).join(', ') + ' → ' + br.map(x => x.sourceName).join(', ') : br.map(x => x.sourceName).join(', ') + ' → ' + ls.map(x => x.sourceName).join(', ')));
  }
  if (!n) log.push('Keine Szene mit „LS vorne-…“ gefunden – erst „Empfang einrichten + NDI-Quellen ersetzen“.');
  return log;
}
// Wächter: SRT-Ausgang im Render-OBS läuft? Sonst neu starten (z. B. nach Neustart des Containers oder wenn der PC später kommt)
let renderWache = false, haengtSeit = 0;
setInterval(async () => {
  const R = saved.render; if (R.modus !== 'srt' || !R.host || !R.aktiv || renderWache) return;
  renderWache = true;
  try { const s = await obsSitzung(R.host, R.port, secret.renderPasswort); if (s.fehler) { startOffen = false; haengtSeit = 0; return; }
    try { const A = await ausgangStand(s, R);
      if (A.stand === 'aus') await ausgangStarten(s, R); else startOffen = false;
      // an, aber über eine Minute weder Daten noch Antwort (z. B. lange Neuverbinden-Pause von OBS) → einmal aus und an
      if (A.stand !== 'haengt' || !anklopfenGeht) haengtSeit = 0;
      else if (!haengtSeit) haengtSeit = Date.now();
      else if (Date.now() - haengtSeit > 55000) { haengtSeit = 0; await s.anfrage('StopStream'); await new Promise(r => setTimeout(r, 2500)); await ausgangStarten(s, R); }
    } finally { s.schliessen(); }
  } catch {} finally { renderWache = false; }
}, 30000);
async function renderNeuLaden() {
  const s = await obsSitzung(saved.render.host, saved.render.port, secret.renderPasswort); if (s.fehler) return { ok: false, fehler: s.fehler };
  try { for (const f of saved.render.formate) await s.anfrage('PressInputPropertiesButton', { inputName: 'LS ' + f, propertyName: 'refreshnocache' }); return { ok: true }; } finally { s.schliessen(); }
}

// ---------- Philips Hue (lokale Bridge, API v1, nichts über die Cloud) ----------
// Licht passend zur laufenden Animation (Farbverlauf aus medien/animationen/farben.json), Grundlicht je Kanal/Modus,
// kurze Pulse bei Likes, gedimmt bei BRB/Pause. Vorheriger Lampenzustand wird gemerkt und beim Ausschalten zurückgesetzt.
const hue = { status: 'aus', fehler: '', lampen: [], vorher: null };
let HUE_FARBEN = {}; try { HUE_FARBEN = JSON.parse(fs.readFileSync(path.join(MEDIA, 'animationen', 'farben.json'), 'utf8')); } catch {}
const hueUrl = p => `http://${saved.hue.ip}/api/${secret.hueUser}${p}`;
const hueBereit = () => !!(saved.hue.an && saved.hue.live && saved.hue.ip && secret.hueUser && saved.hue.lampen.length);
const hueStatus = () => { broadcast('hue', hueInfo(), ['studio']); broadcast('fenster', fensterSicht(), ['aktion', 'studio']); };
const hueInfo = () => { const { vorher, ...h } = saved.hue; return { ...h, gekoppelt: !!secret.hueUser, status: hue.status, fehler: hue.fehler, lampenListe: hue.lampen.map(({ zustand, ...l }) => l),
  grundAktiv: { party: hueGrundDef('party', false), zocken: hueGrundDef('zocken', false) }, spotsAktiv: hueSpots(), effektListe: HUE_EFFEKTE, spielLicht: Object.fromEntries(saved.spiele.map(sp => [sp.id, hueSpielLicht(sp)])), kategorien: HUE_KAT.map(([id, label, gruppe]) => ({ id, label, gruppe, ...hueEffektDef(id) })) }; };
const hueOeffentlich = hueInfo;
function hexXy(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  const g = c => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
  const r = g(((n >> 16) & 255) / 255), gr = g(((n >> 8) & 255) / 255), b = g((n & 255) / 255);
  const X = r * 0.664511 + gr * 0.154324 + b * 0.162028, Y = r * 0.283881 + gr * 0.668433 + b * 0.047685, Z = r * 0.000088 + gr * 0.07231 + b * 0.986039;
  const s = X + Y + Z || 1; return [+(X / s).toFixed(4), +(Y / s).toFixed(4)];
}
// Farbraum je Lampe: liegt die Farbe außerhalb, zeigen manche Lampen (v. a. fremde Hersteller) Weiß → auf den nächsten Punkt im Dreieck ziehen
const HUE_GAMUT = { A: [[0.704, 0.296], [0.2151, 0.7106], [0.138, 0.08]], B: [[0.675, 0.322], [0.409, 0.518], [0.167, 0.04]], C: [[0.6915, 0.3083], [0.17, 0.7], [0.1532, 0.0475]] };
function xyImGamut(p, g) {
  if (!g) return p;
  const kreuz = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const [r, gr, b] = g, d1 = kreuz(r, gr, p), d2 = kreuz(gr, b, p), d3 = kreuz(b, r, p);
  if ((d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0)) return p;
  const naechst = (a, c) => { const dx = c[0] - a[0], dy = c[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return [a[0] + t * dx, a[1] + t * dy]; };
  const k = [naechst(r, gr), naechst(gr, b), naechst(b, r)].sort((u, v) => Math.hypot(u[0] - p[0], u[1] - p[1]) - Math.hypot(v[0] - p[0], v[1] - p[1]))[0];
  return [+k[0].toFixed(4), +k[1].toFixed(4)];
}
const hueGamut = id => { const l = hue.lampen.find(x => x.id === id); return l && l.gamut; };
const hueFehlerGemeldet = new Set();
// Senden mit Bremse (Bridge verträgt ~10 Befehle/s): je Lampe gilt nur der neueste Wunsch
const hueSoll = new Map(); let hueLaeuft = false;
function hueSetze(id, st) { hueSoll.set(id, { ...(hueSoll.get(id) || {}), ...st }); if (!hueLaeuft) hueSende(); }
async function hueSende() {
  hueLaeuft = true;
  while (hueSoll.size) {
    const [id, st] = hueSoll.entries().next().value; hueSoll.delete(id);
    try { const r = await fetch(hueUrl(`/lights/${id}/state`), { method: 'PUT', body: JSON.stringify(st), signal: AbortSignal.timeout(2500) }); const antwort = await r.text();
      // Fehler der Bridge je Lampe melden (einmal je Meldung), z. B. „Lampe nicht erreichbar“ oder „Farbe nicht verfügbar“
      try { for (const x of JSON.parse(antwort)) if (x && x.error) { const l = hue.lampen.find(y => y.id === id); const t = 'Hue: ' + (l ? l.name : 'Lampe ' + id) + ' – ' + x.error.description;
        if (!hueFehlerGemeldet.has(t)) { hueFehlerGemeldet.add(t); remember({ art: 'fehler', quelle: 'hue', text: t }); } } } catch {}
      if (hue.status !== 'verbunden') { hue.status = 'verbunden'; hue.fehler = ''; hueStatus(); } }
    catch { if (hue.status !== 'fehler') { hue.status = 'fehler'; hue.fehler = 'Hue Bridge nicht erreichbar (' + saved.hue.ip + ')'; hueStatus(); } }
    await new Promise(r => setTimeout(r, 110));
  }
  hueLaeuft = false;
}
const hueBri = (f = 1) => Math.max(1, Math.min(254, Math.round(254 * (Number(saved.hue.helligkeit) || 100) / 100 * f)));
// ---- Effekte: je Spot (links/rechts) eigene Farbe, Grundlicht je Kanal/Modus, eigener Effekt je Ereignis ----
const HUE_EFFEKTE = [
  ['ambilight', 'Ambilight (Farben der Bildhälften)'], ['ambibunt', 'Ambilight bunt (Haupt- + Zweitfarbe)'], ['farbe', 'Eine Farbe'], ['zweifarbig', 'Zwei Farben (links/rechts)'],
  ['atmen', 'Atmen (langsam, gegenläufig)'], ['pulsieren', 'Pulsieren (schnell, gemeinsam)'], ['wechsel', 'Wechselblinker (links ↔ rechts)'], ['regenbogen', 'Regenbogen'],
  ['feuer', 'Feuer (flackern)'], ['kaminfeuer', 'Kaminfeuer (echte Flammen: Glut → Flamme)'], ['flackern', 'Flackern in zwei Farben (Kamin/Kerzen)'], ['funkeln', 'Funkeln (Glitzer)'], ['kurz', 'Kurzer Farbblitz'], ['nichts', 'Nichts tun']];
const HUE_KAT = [
  ['g-klein', 'Geschenk klein (unter 100 Münzen)', 'TikTok', { effekt: 'ambilight' }],
  ['g-mittel', 'Geschenk mittel (100 – 999 Münzen)', 'TikTok', { effekt: 'ambilight', blitz: true }],
  ['g-gross', 'Geschenk groß (1.000 – 9.999 Münzen)', 'TikTok', { effekt: 'ambibunt', blitz: true }],
  ['g-episch', 'Geschenk episch (ab 10.000 Münzen)', 'TikTok', { effekt: 'regenbogen', blitz: true, dauer: 8 }],
  ['follow', 'Neuer Follower (TikTok + Twitch)', 'TikTok', { effekt: 'pulsieren', farbe1: '#00e5ff', farbe2: '#ff3d7f', dauer: 3 }],
  ['teilen', 'Live geteilt', 'TikTok', { effekt: 'zweifarbig', farbe1: '#00e5ff', farbe2: '#7cff6b', dauer: 3 }],
  ['superfan', 'Superfan', 'TikTok', { effekt: 'funkeln', farbe1: '#ffd54f', farbe2: '#ff3d7f', dauer: 5 }],
  ['schatzkiste', 'Schatzkiste', 'TikTok', { effekt: 'funkeln', farbe1: '#ffb300', farbe2: '#fff3c4', dauer: 5 }],
  ['likeziel', 'Like-Ziel erreicht', 'TikTok', { effekt: 'regenbogen', dauer: 6 }],
  ['battle', 'Battle vorbei', 'TikTok', { effekt: 'wechsel', farbe1: '#ff2a2a', farbe2: '#2a6bff', dauer: 5 }],
  ['likes', 'Likes', 'TikTok', { effekt: 'kurz', farbe1: '#ff4f9a', farbe2: '#ff4f9a' }],
  ['tw-sub', 'Sub / Resub / Geschenk-Subs', 'Twitch', { effekt: 'ambilight', blitz: true }],
  ['tw-bits', 'Bits', 'Twitch', { effekt: 'ambilight' }],
  ['tw-hype', 'Hype Train', 'Twitch', { effekt: 'feuer', dauer: 8 }],
  ['tw-raid', 'Raid', 'Twitch', { effekt: 'wechsel', farbe1: '#9146ff', farbe2: '#ff3d7f', dauer: 6, blitz: true }],
  ['yt-abo', 'Neues Abo', 'YouTube', { effekt: 'pulsieren', farbe1: '#ff0033', farbe2: '#ffffff', dauer: 3 }],
  ['yt-mitglied', 'Mitglied / verschenkte Mitgliedschaften', 'YouTube', { effekt: 'funkeln', farbe1: '#ff0033', farbe2: '#ffd54f', dauer: 5 }],
  ['yt-superchat', 'Super Chat / Super Sticker', 'YouTube', { effekt: 'ambilight', blitz: true }],
  ['knopf', 'Aktionsknöpfe (Tablet)', 'Sonstiges', { effekt: 'ambilight' }],
  ['a-start', 'Ansage „Startet gleich“ / „Weiter“', 'Ansagen', { effekt: 'atmen', farbe1: '#ff3d7f', farbe2: '#ffd54f' }],
  ['a-pause', 'Ansage Pause / Gleich weiter', 'Ansagen', { effekt: 'atmen', farbe1: '#7c4dff', farbe2: '#00c2ff', hell: 30 }],
  ['a-brb', 'Ansage BRB', 'Ansagen', { effekt: 'atmen', farbe1: '#00c2ff', farbe2: '#7c4dff', hell: 30 }],
  ['a-technik', 'Ansage Technik-Störung', 'Ansagen', { effekt: 'pulsieren', farbe1: '#ff2a1a', farbe2: '#ff2a1a', hell: 60 }],
  ['a-ende', 'Ansage Ende', 'Ansagen', { effekt: 'atmen', farbe1: '#ff3d7f', farbe2: '#ffd54f' }],
];
const HUE_GRUND_V = { party: { effekt: 'atmen', farbe1: '#ff3d7f', farbe2: '#7c4dff' }, zocken: { effekt: 'zweifarbig', farbe1: '#6a4bff', farbe2: '#00c2ff' } };
// Licht je „Was läuft gerade“ (Spiel/Thema) passend zum Hintergrund; überschreibbar im Studio (spiel.licht)
const HUE_SPIEL_LICHT = {
  'wow-forever': { effekt: 'flackern', farbe1: '#ff7a1a', farbe2: '#3a6bff' },      // Kaminfeuer links, kalte Nacht rechts
  'star-citizen': { effekt: 'atmen', farbe1: '#2a6bff', farbe2: '#9b5cff' },
  skerrion: { effekt: 'atmen', farbe1: '#8a3bff', farbe2: '#3b2aff' },
  retro: { effekt: 'atmen', farbe1: '#ff2bd6', farbe2: '#00e5ff' },
  rpg: { effekt: 'flackern', farbe1: '#ff8a2a', farbe2: '#2affb0' },                // Lagerfeuer + Portal
  scifi: { effekt: 'atmen', farbe1: '#00e5ff', farbe2: '#ff2bd6' },
  jumprun: { effekt: 'zweifarbig', farbe1: '#7cff6b', farbe2: '#5ac8ff' },
  pagonia: { effekt: 'zweifarbig', farbe1: '#ffc070', farbe2: '#ffe6c4' }, siedler4: { effekt: 'zweifarbig', farbe1: '#ffc070', farbe2: '#ffe6c4' },
  'aufbau-strategie': { effekt: 'flackern', farbe1: '#ffb347', farbe2: '#ffd08a', hell: 80 },   // Kerzen im Kriegsraum
  talk: { effekt: 'zweifarbig', farbe1: '#ffb36b', farbe2: '#c86bff', hell: 80 },
  weihnachten: { effekt: 'kaminfeuer', farbe1: '#ff3000', farbe2: '#ffb040' },      // Kaminfeuer: Glut (Farbe 1) ↔ Flamme (Farbe 2)
  silvester: { effekt: 'funkeln', farbe1: '#ffb020', farbe2: '#3a6bff' },           // Gold mit blauem Glitzern
  werkstatt: { effekt: 'zweifarbig', farbe1: '#00c2ff', farbe2: '#ffe6c4' },
  'party-buehne': { effekt: 'atmen', farbe1: '#ff3d7f', farbe2: '#7c4dff' },
  zockerbude: { effekt: 'zweifarbig', farbe1: '#6a4bff', farbe2: '#00c2ff' },
};
const hueEffektDef = k => { const v = (HUE_KAT.find(x => x[0] === k) || [])[3] || { effekt: 'farbe' }; return { farbe1: '#ff3d7f', farbe2: '#7c4dff', dauer: 0, hell: 100, blitz: false, ...v, ...(saved.hue.effekte[k] || {}) }; };
const hueSpielLicht = sp => (sp ? { farbe1: '#ff3d7f', farbe2: '#7c4dff', hell: 100, ...(HUE_SPIEL_LICHT[sp.id] || {}), ...(sp.licht || {}) } : null);
const hueGrundDef = (m = saved.modus, mitSpiel = true) => {
  const sp = mitSpiel && m === 'zocken' && saved.spiele.find(x => x.id === saved.spiel);
  const spl = sp && (sp.licht || HUE_SPIEL_LICHT[sp.id]) ? hueSpielLicht(sp) : null;
  return spl || { farbe1: '#ff3d7f', farbe2: '#7c4dff', hell: 100, ...HUE_GRUND_V[m], ...((saved.hue.grund.alle || {})[m] || {}) };
};
const hueSpots = () => saved.hue.lampen.map((id, i) => ({ id, seite: 'links', hell: 100, ...(i === 1 ? { seite: 'rechts' } : {}), ...(saved.hue.spots[id] || {}) }));
function hsvHex(h, s = 1, v = 1) { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); }
// Ein Effekt liefert je Spot {hex, f (Helligkeit 0..1), tt (Übergang in 1/10 s)} – oder null = nichts ändern
function mixHex(a, b, p) {
  const h = x => [1, 3, 5].map(i => parseInt(String(x).slice(i, i + 2), 16) || 0), A = h(a), B = h(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * p).toString(16).padStart(2, '0')).join('');
}
function hueEffekt(def, t, spot, spur) {
  const r = spot.seite === 'rechts', mitte = spot.seite === 'mitte', c1 = def.farbe1, c2 = def.farbe2 || c1, seiteF = r ? c2 : c1;
  switch (def.effekt) {
    case 'nichts': return null;
    case 'farbe': return { hex: c1, f: 1, tt: 4 };
    case 'zweifarbig': return { hex: mitte ? c1 : seiteF, f: 1, tt: 4 };
    case 'atmen': { const p = (Math.sin(t / 4000 * 2 * Math.PI + (r ? Math.PI : 0)) + 1) / 2; return { hex: mitte ? c1 : seiteF, f: 0.3 + 0.7 * p, tt: 3 }; }
    case 'pulsieren': { const p = (Math.sin(t / 1000 * 2 * Math.PI) + 1) / 2; return { hex: mitte ? c1 : seiteF, f: 0.2 + 0.8 * p, tt: 2 }; }
    case 'wechsel': { const an = (Math.floor(t / 500) % 2 === 0) !== r; return { hex: an ? c1 : c2, f: an ? 1 : 0.15, tt: 0 }; }
    case 'regenbogen': return { hex: hsvHex((t / 4000 * 360 + (r ? 180 : 0)) % 360), f: 1, tt: 3 };
    case 'feuer': return { hex: ['#ff2a00', '#ff5a00', '#ff8a10', '#ffb030'][Math.floor(Math.random() * 4)], f: 0.45 + Math.random() * 0.55, tt: 1 };
    case 'funkeln': return Math.random() < 0.3 ? { hex: c2, f: 1, tt: 0 } : { hex: c1, f: 0.55, tt: 2 };
    case 'kurz': return t < 700 ? { hex: c1, f: 1, tt: 1 } : null;
    case 'kaminfeuer': {
      // Flammen: je Spot eigenes, weiches „Rauschen“ aus mehreren Schwingungen + kleine Zufallszucker; hell = gelblicher, dunkel = rote Glut
      const sek = t / 1000, sd = spot.seite === 'rechts' ? 2.3 : spot.seite === 'mitte' ? 4.1 : 0.7;
      let n = 0.45 * Math.sin(sek * 1.3 + sd) + 0.3 * Math.sin(sek * 3.7 + sd * 2.1) + 0.25 * Math.sin(sek * 8.9 + sd * 3.3);
      n = (n + 1) / 2 + (Math.random() - 0.5) * 0.25;
      if (Math.random() < 0.04) n += 0.35;                    // kurz auflodern
      const p = Math.max(0, Math.min(1, n));
      return { hex: mixHex(c1, c2, p), f: 0.3 + 0.7 * p, tt: 2 };
    }
    case 'flackern': return { hex: mitte ? c1 : seiteF, f: 0.55 + Math.random() * 0.45, tt: 2 };
    case 'ambilight': case 'ambibunt': {
      if (!spur || !spur.length) return hueEffekt({ ...def, effekt: 'pulsieren' }, t, spot);
      const fr = spur[Math.min(spur.length - 1, Math.floor(t / 500))]; if (!fr) return { hex: (spur.find(Boolean) || [c1])[0], f: 0.12, tt: 3 };
      const [l, rr, h1, h2] = fr; const hex = def.effekt === 'ambibunt' ? (r ? h2 || h1 : h1 || l) : (mitte ? h1 || l : r ? rr : l);
      return { hex, f: 1, tt: 4 };
    }
  }
  return { hex: c1, f: 1, tt: 4 };
}
let hueSzene = null, hueAlert = null, hueLetzteAnim = { id: '', at: 0 }, hueLetzterLike = 0, hueGesendet = {}, hueTakt = null, hueGrundStart = Date.now();
const hueAnimBis = () => (hueAlert ? hueAlert.bis : 0);
function hueTick() {
  if (!hueBereit()) return;
  const jetzt = Date.now(); if (hueAlert && jetzt >= hueAlert.bis) hueAlert = null;
  if (zuschauerLicht && jetzt >= zuschauerLicht.bis) { zuschauerLicht = null; hueGesendet = {}; }
  const schicht = hueAlert || zuschauerLicht || { def: hueSzene ? hueEffektDef('a-' + hueSzene) : hueGrundDef(), start: hueGrundStart, spur: null };
  const t = jetzt - schicht.start;
  for (const spot of hueSpots()) {
    let e = schicht.blitz && t < 280 ? { hex: '#ffffff', f: 1, tt: 0 } : hueEffekt(schicht.def, schicht.blitz ? t - 280 : t, spot, schicht.spur);
    if (!e) { if (hueAlert && schicht.def.effekt === 'kurz') { hueAlert = null; } continue; }
    const st = { on: true, bri: hueBri(e.f * (Number(schicht.def.hell ?? 100) / 100) * (Number(spot.hell ?? 100) / 100)), xy: xyImGamut(hexXy(e.hex), hueGamut(spot.id)), transitiontime: Math.max(0, Math.round(e.tt)) };
    const sig = st.bri + '|' + st.xy.join(',');
    if (hueGesendet[spot.id] === sig) continue;
    hueGesendet[spot.id] = sig; hueSetze(spot.id, st);
  }
}
function hueTaktStarten() { clearInterval(hueTakt); hueTakt = setInterval(hueTick, 250); }
hueTaktStarten();
function hueRuhe() { hueGrundStart = Date.now(); hueGesendet = {}; hueTick(); }   // Grundlicht/Ansage neu ansetzen (Modus-, Kanal-, Einstellungswechsel)
function hueKat(id, info = {}) {
  if (info.basis) id = String(info.basis);   // Variante gezeigt, Licht richtet sich nach dem Ereignis
  if (info.alert === 'mm-like-stufe' || info.alert === 'mm-community' || info.alert === 'mm-zuschauer') return 'likeziel';
  const a = String(info.alert || ''), g = String(info.gruppe || ''), m = Number(info.muenzen) || 0;
  const yt = ytArt(a); if (yt) return yt === 'abo' ? 'yt-abo' : yt === 'superchat' || yt === 'sticker' || yt === 'jewels' ? 'yt-superchat' : 'yt-mitglied';
  if (id.startsWith('tw-')) return id === 'tw-follow' ? 'follow' : id.startsWith('tw-bits') ? 'tw-bits' : id.startsWith('tw-hypetrain') ? 'tw-hype' : id === 'tw-raid' ? 'tw-raid' : 'tw-sub';
  const ev = { folgen: 'follow', teilen: 'teilen', superfan: 'superfan', schatzkiste: 'schatzkiste', likeziel: 'likeziel', 'battle-sieg': 'battle' }[id]; if (ev && a) return ev;
  if (a === 'tiktok-gift' || ((g === 'geschenk' || g === 'stufe') && a)) return m >= 10000 ? 'g-episch' : m >= 1000 ? 'g-gross' : m >= 100 ? 'g-mittel' : 'g-klein';
  return 'knopf';
}
function hueStarteEffekt(kat, spurId, dauerFallback) {
  const def = hueEffektDef(kat); if (def.effekt === 'nichts') return;
  const spur = (HUE_FARBEN[spurId] || []);
  const dauer = (Number(def.dauer) > 0 ? Number(def.dauer) * 1000 : def.effekt === 'kurz' ? 800 : (spur.length ? spur.length * 500 : dauerFallback || 5000)) + (def.blitz ? 280 : 0);
  hueAlert = { def, start: Date.now(), bis: Date.now() + dauer, spur, blitz: !!def.blitz, kat }; hueGesendet = {}; hueTick();
}
function hueAnimation(id, info = {}) {
  if (!hueBereit() || saved.hue.alerts === false) return;
  const jetzt = Date.now(); if (hueLetzteAnim.id === id && jetzt - hueLetzteAnim.at < 2000) return;   // hoch + quer melden dieselbe Animation
  hueLetzteAnim = { id, at: jetzt };
  hueStarteEffekt(hueKat(id, info), id);
}
function hueLike() {
  if (!hueBereit() || saved.hue.likes === false || Date.now() < hueAnimBis() || Date.now() - hueLetzterLike < 3000) return;
  hueLetzterLike = Date.now(); hueStarteEffekt('likes', null, 800);
}
function hueAnsage(id) {
  if (saved.hue.szenen === false) return;
  hueSzene = ['start', 'weiter'].includes(id) ? 'start' : ['pause', 'gleich'].includes(id) ? 'pause' : ['brb', 'technik', 'ende'].includes(id) ? id : null;
  hueRuhe();
}
async function hueLampenLaden() {
  if (!saved.hue.ip || !secret.hueUser) return [];
  try {
    const d = await (await fetch(hueUrl('/lights'), { signal: AbortSignal.timeout(3000) })).json();
    if (Array.isArray(d) && d[0] && d[0].error) throw new Error(d[0].error.description);
    hue.lampen = Object.entries(d).map(([id, l]) => { const ctl = (l.capabilities && l.capabilities.control) || {};
      const gamut = Array.isArray(ctl.colorgamut) && ctl.colorgamut.length === 3 ? ctl.colorgamut : HUE_GAMUT[ctl.colorgamuttype] || (l.state && l.state.xy ? HUE_GAMUT.C : null);
      return { id, name: l.name, farbig: !!(l.state && l.state.xy), an: !!(l.state && l.state.on), zustand: l.state, gamut, modell: [l.manufacturername, l.modelid].filter(Boolean).join(' '), erreichbar: !(l.state && l.state.reachable === false) }; });
    hue.status = 'verbunden'; hue.fehler = '';
  } catch (e) { hue.status = 'fehler'; hue.fehler = 'Bridge antwortet nicht: ' + (e.message || e); }
  hueStatus(); return hue.lampen;
}
async function hueUmschalten(vorherAn) {   // nach Ein-/Ausschalten: Zustand merken bzw. zurücksetzen
  const jetztAn = hueBereit();
  if (jetztAn && !vorherAn) {
    await hueLampenLaden();
    saved.hue.vorher = Object.fromEntries(hue.lampen.filter(l => saved.hue.lampen.includes(l.id)).map(l => [l.id, l.zustand]));
    saveSettings(); hueRuhe();
  } else if (!jetztAn && vorherAn && saved.hue.vorher && saved.hue.ip && secret.hueUser) {
    for (const [id, z] of Object.entries(saved.hue.vorher)) {
      const st = { on: !!z.on, bri: z.bri, transitiontime: 10 }; if (z.colormode === 'ct' && z.ct) st.ct = z.ct; else if (z.xy) st.xy = z.xy;
      hueSoll.set(id, st);
    }
    saved.hue.vorher = null; saveSettings(); if (!hueLaeuft) hueSende();
  }
}

// ---------- HTTP ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
function sendFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Nicht gefunden'); }
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const head = { 'content-type': type, 'access-control-allow-origin': '*', 'accept-ranges': 'bytes',
      'cache-control': /\.(mp4|webm|mp3|png|jpg)$/i.test(file) ? 'public, max-age=86400' : 'no-cache' };
    const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
    if (range) {
      const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      if (start >= st.size || start > end) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${st.size}`, 'content-length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...head, 'content-length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
function safeJoin(base, rel) { const p = path.normalize(path.join(base, rel)); return p.startsWith(base + path.sep) || p === base ? p : null; }
function body(req, limit = 1e6) {
  return new Promise((ok, fail) => { let n = 0; const parts = [];
    req.on('data', c => { n += c.length; if (n > limit) { fail(new Error('zu groß')); req.destroy(); } else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', fail); });
}
const json = (res, code, v) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
const ROLES = ['vorne', 'hinten', 'studio', 'aktion', 'deck'];
const PAGES = { '/': 'studio/index.html', '/studio': 'studio/index.html', '/aktion': 'aktion/index.html', '/quelle/vorne': 'quelle/vorne.html', '/quelle/hinten': 'quelle/hinten.html',
  '/quelle/vorne-hoch': 'quelle/vorne.html', '/quelle/hinten-hoch': 'quelle/hinten.html', '/quelle/vorne-quer': 'quelle/vorne.html', '/quelle/hinten-quer': 'quelle/hinten.html' };
const UPLOAD_EXT = /^\.(mp4|webm|mp3|ogg|wav|png|jpg|jpeg|webp)$/i;

// ---------- Schutz (30.11.2026) ----------
// Host-Kopf nur aus dem Heimnetz: IP-Adressen (privat/lokal), localhost, Namen ohne Punkt (z. B. „powerserver“), .local/.lan/.home.arpa/.internal
// und Namen aus ERLAUBTE_HOSTS (Komma-Liste). Verhindert DNS-Rebinding (fremde Webseite, deren Name plötzlich auf 192.168.1.10 zeigt).
const ERLAUBTE_HOSTS = String(process.env.ERLAUBTE_HOSTS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
const privateIp = ip => /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(ip) && ip.split('.').length === 4
  || /^(::1|f[cd][0-9a-f]{2}:.*|fe80:.*|::ffff:(127|10|192\.168)\..*)$/i.test(ip);
function hostErlaubt(hostKopf) {
  let h = String(hostKopf || '').trim().toLowerCase();
  if (!h || h.length > 255) return false;
  if (h.startsWith('[')) { const e = h.indexOf(']'); if (e < 0) return false; h = h.slice(1, e); }
  else h = h.replace(/:\d{1,5}$/, '');
  if (h.endsWith('.')) h = h.slice(0, -1);
  if (ERLAUBTE_HOSTS.includes(h)) return true;
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  if (/^[\d.]+$/.test(h) || h.includes(':')) return privateIp(h);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(h)) return false;
  return !h.includes('.') || /\.(local|lan|home\.arpa|internal)$/.test(h);
}
// Schreibende API-Anfragen aus dem Browser nur von der eigenen Seite (CSRF). Programme ohne Origin (Lumia, curl) bleiben erlaubt.
function fremdeHerkunft(req) {
  const sfs = String(req.headers['sec-fetch-site'] || '');
  if (sfs && sfs !== 'same-origin' && sfs !== 'none') return true;
  const o = req.headers.origin;
  if (!o || o === 'null') return !!o;
  try { return new URL(o).host.toLowerCase() !== String(req.headers.host || '').toLowerCase(); } catch { return true; }
}
// Optional: STUDIO_PIN (Umgebungsvariable). Dann brauchen Seiten und /api ein Cookie, das man einmal mit ?pin=<PIN> bekommt
// (OBS-Browserquellen und Tablet: Adresse einmal mit ?pin=… öffnen). Medien/Uploads bleiben ohne PIN (Lumia-Overlays laden sie).
const STUDIO_PIN = String(process.env.STUDIO_PIN || '');
const PIN_TOKEN = STUDIO_PIN ? crypto.createHash('sha256').update('live-studio-pin:' + STUDIO_PIN).digest('hex') : '';
const gleich = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const pinCookie = req => (String(req.headers.cookie || '').match(/(?:^|;\s*)ls_pin=([0-9a-f]{64})/) || [])[1] || '';
const htmlEsc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- Sicherung (app/sicherung.mjs) ----------
const istLiveJetzt = () => obsAusgabe.stream || Date.now() - gaesteAktivitaet < 20 * 60e3;
// ---------- Selbst erzeugen (eigenes fal.ai-Konto) ----------
const eigeneSounds = () => ((saved.ki || {}).liste || []).filter(x => x.art === 'sound' && x.an && x.datei).map(x => ({ id: 'sound:ki-' + x.id, name: x.name }));
let eigenStand = '';
const eigenKurz = () => JSON.stringify([eigeneSounds(), MUSIK.some(x => x.id === 'eigene')]);
const ki = erzeugen({ saved: () => saved, geheim: () => secret, sichern: saveSettings, geheimSichern: () => writeJson(SECRET_FILE, secret), uploads: UPLOADS, melden: () => broadcast('ki', {}, ['studio']), protokoll: text => remember({ art: 'info', quelle: 'fal.ai', text }),
  fertig: () => { eigeneMusik(); if (saved.musik.titel === 'eigene') { if (MUSIK.some(x => x.id === 'eigene')) broadcast('musik', musikInfo()); else setMusik({ titel: 'standard' }); }
    const n = eigenKurz(); if (n !== eigenStand) { eigenStand = n; broadcast('eigene', {}, ['aktion']); } } });
eigenStand = eigenKurz(); if (!PROBE) setTimeout(() => ki.weiter(), 1500).unref();
const MM_IDS = new Map(((readJson(path.join(PUBLIC, 'schema/schema.json'), {}) || {}).liste || []).map(x => [x.id, x.label]));
// Wo wird eine Datei gerade benutzt? (vor dem Löschen)
function kiBenutzt(f) {
  for (const s of [saved.spiele, ...[...Object.values(saved.pakete), ...saved.profilKorb.map(x => x.paket)].map(p => (p && p.spiele) || [])].flat()) if ([s.video, s.videoQuer, s.atmo, s.jingle].includes(f)) return 'im Hintergrund „' + s.name + '“';
  for (const b of [...Object.values(saved.profile || {}), ...saved.profilKorb.map(x => x.profil)]) for (const t of ['vorne', 'hinten']) for (const [k, v] of Object.entries((b && b[t]) || {})) if (v === f) return k.startsWith('v') && MM_IDS.has(k.replace(/^vq?_/, '')) ? 'bei der Animation „' + (MM_IDS.get(k.replace(/^vq?_/, '')) || k) + '“' : 'bei den Sounds';
  return '';
}
function kiVerwenden(x, z) {
  const weg = t => { throw new KiFehler(t); }, feld = (k, v) => { zielProfil('vorne', k).vorne[k] = v; };
  if (x.art === 'animation') { if (!MM_IDS.has(z.id) || !('v_' + z.id in DEFAULTS.vorne)) weg('Diese Animation gibt es nicht.'); if (x.hoch) feld('v_' + z.id, x.hoch); if (x.quer && 'vq_' + z.id in DEFAULTS.vorne) feld('vq_' + z.id, x.quer); }
  else if (x.art === 'sound') { if (!/^(sound_[a-z]+|likeSound)$/.test(z.id) || !(z.id in DEFAULTS.vorne)) weg('Diesen Sound gibt es nicht.'); feld(z.id, x.datei); }
  else if (x.art === 'hintergrund' || x.art === 'atmo') {
    let sp = saved.spiele.find(s => s.id === z.id);
    if (!sp && z.neu === true && x.art === 'hintergrund') { if (saved.spiele.length >= 50) weg('Mehr als 50 Hintergründe gehen nicht.'); sp = { id: 'ki-' + x.id, name: x.name, kategorie: saved.kategorien[0].id, video: '', videoQuer: '', szene: '', musik: '', atmo: '', jingle: '', start: '', ende: '' }; while (saved.spiele.some(s => s.id === sp.id)) sp.id += '-2'; saved.spiele.push(sp); }
    if (!sp) weg('Diesen Hintergrund gibt es nicht.'); if (x.art === 'atmo') sp.atmo = x.datei; else { if (x.hoch) sp.video = x.hoch; if (x.quer) sp.videoQuer = x.quer; }
    saveSettings(); broadcast('spiele', { spiele: saved.spiele, kategorien: saved.kategorien }); if (saved.modus === 'zocken' && saved.spiel === sp.id) broadcast('modus', { modus: saved.modus, spiel: spielInfo() }); return;
  } else weg('Das lässt sich hier nicht einsetzen.');
  saveSettings(); broadcast('settings', { bereich: 'vorne', werte: settingsFor('vorne') }, ['vorne']);
}
async function kiApi(p, req, res) {
  if (p === '/api/ki' && req.method === 'GET') return json(res, 200, ki.stand());
  if (req.method !== 'POST') return json(res, 404, { fehler: 'unbekannt' });
  let b; try { b = JSON.parse((await body(req, 8000)).toString() || '{}'); } catch { b = null; } if (!b || typeof b !== 'object') return json(res, 400, { fehler: 'ungültig' });
  try {
    if (p === '/api/ki/schluessel') await ki.schluessel(b); else if (p === '/api/ki/limit') ki.limit(b.limit);
    else if (p === '/api/ki/preis') return json(res, 200, await ki.angebot(b)); else if (p === '/api/ki/start') ki.start(b.angebot);
    else if (p === '/api/ki/bibliothek') { const x = ki.eintrag(b.id); if (!x) throw new KiFehler('Das gibt es nicht mehr.', 404);
      if (b.aktion === 'verwenden') kiVerwenden(x, b.ziel && typeof b.ziel === 'object' ? b.ziel : {});
      else if (b.aktion === 'loeschen') { for (const f of [x.hoch, x.quer, x.datei]) { const wo = f && kiBenutzt(f); if (wo) throw new KiFehler('Wird noch benutzt: ' + wo + '. Stell dort erst etwas anderes ein.', 409); } ki.loeschen(x); }
      else ki.aendern(x, b); }
    else return json(res, 404, { fehler: 'unbekannt' });
    return json(res, 200, ki.stand());
  } catch (e) { if (e instanceof KiFehler) return json(res, e.code, { fehler: e.message }); throw e; }
}
const sich = sicherung({ daten: DATA, uploads: UPLOADS, saved: () => saved, gaeste: () => gaeste, bestenliste: bestenAlles, geheim: () => secret, live: istLiveJetzt, neustart, server: fileURLToPath(import.meta.url), ergebnis: sichErgebnis });
async function sichAntwort(res, f) {
  try { const x = await f(); if (!res.headersSent) json(res, 200, { ok: true, ...(x || {}) }); }
  catch (e) { if (!e.code || typeof e.code !== 'number') console.error('Sicherung:', e); if (!res.headersSent) { res.setHeader('connection', 'close'); json(res, typeof e.code === 'number' ? e.code : 500, { fehler: typeof e.code === 'number' ? e.message : 'Das hat nicht geklappt. Ist auf dem Datenträger noch Platz?' }); } else res.destroy(); }
}

// Dauerleitung einer Seite: Anfangsstand schicken, danach kommt alles über broadcast(). res = EventSource-Antwort oder WebSocket (strom.mjs)
function ereignisse(url, res, leitung) {
  const role = ROLES.includes(url.searchParams.get('rolle')) ? url.searchParams.get('rolle') : 'studio';
  const c = { res, role, format: ['hoch', 'quer'].includes(url.searchParams.get('format')) ? url.searchParams.get('format') : '', pfad: String(url.searchParams.get('pfad') || '').slice(0, 60),
    groesse: (Number(url.searchParams.get('w')) || 0) + '×' + (Number(url.searchParams.get('h')) || 0) }; clients.add(c);
  // Studio live informieren, welche Quellen (mit Format) gerade verbunden sind
  const quellenMelden = () => { if (role === 'vorne' || role === 'hinten') broadcast('quellen', quellenListe(), ['studio', 'aktion']); };
  leitung.on('close', () => { clients.delete(c); quellenMelden(); }); quellenMelden();
  res.write(`event: hallo\ndata: ${JSON.stringify({ modus: saved.modus, spiel: spielInfo(), musik: musikInfo(), fensterlage: flageInfo(), fenster: fensterStand(), monitor: monitorArt(), letzte: monitorListe(), logoAus: !!saved.logoAus, ruheAus: !!saved.ruheAus, zwang: saved.zwang, ziel: zielInfo(), silvester: silvInfo(), glas: glasInfo(), top: rangStand(), discord: discordInfo(), werbung: werbungInfo(), ansage: ansageKurz(saved.ansage), ...(role === 'aktion' || role === 'studio' ? regieStand() : {}), stand: STAND + (saved.eingespielt || '') })}\n\n`);
  if (role === 'deck') { res.write(`event: deck\ndata: ${JSON.stringify(deckStand())}\n\n`); if (mod.twitch.daten().status === 'verbunden') mod.regelnLaden().then(deckMelden).catch(() => {}); return; }
  if (role === 'studio') { res.write(`event: lumia\ndata: ${JSON.stringify(alarmStand())}\n\n`); res.write(`event: obs\ndata: ${JSON.stringify(obs)}\n\n`); }
}

const server = http.createServer(async (req, res) => {
  if (!hostErlaubt(req.headers.host)) { res.writeHead(421, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Unbekannte Adresse (Host). Micha’s Saugut Live über die IP im Heimnetz öffnen oder den Namen in ERLAUBTE_HOSTS eintragen.'); }
  let url, p;
  try { url = new URL(req.url, 'http://x'); p = decodeURIComponent(url.pathname); } catch { return json(res, 400, { fehler: 'Ungültige Adresse' }); }
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD' && p.startsWith('/api/') && req.headers['x-mm'] !== '1') return json(res, 403, { fehler: 'Kopf X-MM fehlt' });
    if (req.method !== 'GET' && req.method !== 'HEAD' && p.startsWith('/api/') && fremdeHerkunft(req)) return json(res, 403, { fehler: 'Anfrage von fremder Seite abgelehnt' });
    // Seiten des Studios/Tablets nicht einrahmen lassen (Clickjacking); OBS-Quellen sind kein iframe und bleiben unberührt
    if (PAGES[p] && !p.startsWith('/quelle/')) { res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Content-Security-Policy', "frame-ancestors 'none'"); }
    // Das Studio nennt bei jeder Änderung sein Profil. Wurde inzwischen (z. B. am Tablet) umgeschaltet, landet nichts im falschen; Einstellungen gehen noch ins genannte (siehe /api/settings)
    const seins = String(req.headers['x-profil'] || ''), fremd = !!seins && seins !== saved.profil && req.method === 'POST';
    if (fremd && p !== '/api/settings' && !/^\/api\/(profile?|kanaele|verlauf|sicherung(\/.*)?)$/.test(p)) return json(res, 409, { profil: true, fehler: 'Das Profil wurde gerade umgeschaltet. Die Änderung wurde nicht übernommen.' });
    if (PIN_TOKEN && (PAGES[p] || p.startsWith('/api/'))) {
      const pin = url.searchParams.get('pin');
      if (pin != null && gleich(pin, STUDIO_PIN)) {
        url.searchParams.delete('pin');
        res.writeHead(302, { 'set-cookie': `ls_pin=${PIN_TOKEN}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000`, location: url.pathname + url.search });
        return res.end();
      }
      if (!gleich(pinCookie(req), PIN_TOKEN)) {
        if (p.startsWith('/api/')) return json(res, 401, { fehler: 'PIN fehlt' });
        res.writeHead(401, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:20px system-ui;background:#16121f;color:#fff;padding:40px"><form method="get" action="${htmlEsc(url.pathname)}"><p>PIN für Micha’s Saugut Live:</p><input name="pin" type="password" autofocus style="font-size:22px"> <button>OK</button></form></body>`);
      }
    }
    if (p === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      return ereignisse(url, res, req);
    }
    if (p === '/api/mod' || p.startsWith('/api/mod/')) return await modApi(p, req, res);
    if (p === '/api/ki' || p.startsWith('/api/ki/')) return await kiApi(p, req, res);
    if (p === '/api/settings' && req.method === 'GET') return json(res, 200, {
      anlaesse: anlassListe(), anlassZu: anlassZu(), fensterRegeln: fensterRegeln(), szenenLagen: saved.szenenLagen, lagen: saved.lagen, auftritt: saved.auftritt, taktTeile: TAKT_TEILE, kanal: PRESETS[saved.profil].name, profil: saved.profil, profile: profilListe(), vorne: settingsFor('vorne'), hinten: settingsFor('hinten'), aktion: settingsFor('aktion'), kameras: saved.kameras, modus: saved.modus, spiel: saved.spiel, spiele: saved.spiele, kategorien: saved.kategorien, clip: clipInfo(), startklar: startklarStand, obsKurz: obsKurz(), ansage: ansageKurz(saved.ansage), ton: tonInfo(), tonWahl: { mikro: saved.ton.mikro, regler: saved.ton.regler, pause: saved.ton.pause }, ablauf: ablaufInfo(), rueck: undoListe(), musik: musikInfo(), fensterSicht: fensterSicht(), obs: { ...saved.obs, passwort: !!(saved.obs.app === 'streamlabs' ? secret.slToken : secret.obsPasswort) }, obsStatus: obs,
      lumia: { ...saved.lumia, schluessel: !!secret.lumiaToken }, tts: { ...saved.tts, lokalDa: lokalDa(), schluessel: !!secret.elevenlabsKey }, hue: hueOeffentlich(), status: alarmStand(), log,
      einrichtungFertig: saved.einrichtung.fertig, kanalNamen: saved.kanaele, renderAn: !!saved.render.host, alarmquellen: { wahl: saved.alarmquellen, twitchDa: mod.twitch.daten().status === 'verbunden', twitchLesen: mod.kannLesen(), streamerbot: { ...saved.streamerbot, passwort: !!secret.sbPasswort }, tikfinity: saved.tikfinity },
      film: filmInfo(), eigeneSounds: eigeneSounds(), version: VERSION, neu: istLiveJetzt() ? 0 : neuSeit(saved.neuGesehen).length, datenDauerhaft, programm: programm.info(),
      quellen: [...clients].reduce((a, c) => (a[c.role] = (a[c.role] || 0) + 1, a), {}),
      favoriten: saved.favoriten || [], quellenListe: quellenListe() });
    if (p === '/api/settings' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      if (seins && seins !== saved.profil) {
        if (!Object.hasOwn(PRESETS, seins) || b.reset || b.standard) return json(res, 409, { profil: true, fehler: 'Das Profil wurde gerade umgeschaltet. Die Änderung wurde nicht übernommen.' });
        for (const k of BEREICHE) { const def = defaultsFor(seins, k), ziel = saved.profile[seins][k]; for (const [key, v] of Object.entries(b[k] && typeof b[k] === 'object' ? b[k] : {})) if (Object.hasOwn(def, key) && ['string', 'number', 'boolean'].includes(typeof v)) { if (v === def[key]) delete ziel[key]; else ziel[key] = typeof v === 'string' ? v.slice(0, 5000) : v; } }
        saveSettings(); return json(res, 200, { ok: true, rueck: undoListe()[0] || null });
      }
      if (b.standard && BEREICHE.includes(b.standard.bereich) && Array.isArray(b.standard.felder)) { const k = b.standard.bereich, def = defaultsFor(saved.profil, k); b[k] = Object.fromEntries(b.standard.felder.filter(f => Object.hasOwn(def, f)).map(f => [f, def[f]])); }   // Studio: nur eine Seite auf die Vorgaben
      const vorher = { vorne: settingsFor('vorne'), hinten: settingsFor('hinten') }; if (BEREICHE.some(k => b[k] || b.reset === k)) vorAenderung('settings:' + BEREICHE.map(k => Object.keys(b[k] || {}).join()).join('|'), b.reset || b.standard ? 'Auf Standard gesetzt' : '');
      for (const k of ['vorne', 'hinten', 'aktion']) if (b[k] && typeof b[k] === 'object') {
        for (const [key, v] of Object.entries(b[k])) {
          const def = defaultsFor(saved.profil, k);
          if (!(key in def) || !['string', 'number', 'boolean'].includes(typeof v)) continue;
          const ziel = zielProfil(k, key)[k];
          if (v === def[key]) delete ziel[key]; else ziel[key] = typeof v === 'string' ? v.slice(0, 5000) : v;
        }
        broadcast('settings', { bereich: k, werte: settingsFor(k) }, [k === 'vorne' ? 'vorne' : k === 'hinten' ? 'hinten' : 'aktion']);
        if (k === 'hinten') { clearTimeout(lageTimer); lageTimer = setTimeout(obsLageSync, 300); }
      }
      if (b.reset && BEREICHE.includes(b.reset)) { const r = b.reset; if (r === 'vorne') { saved.lagen = { hoch: {}, quer: {} }; saved.auftritt = { hoch: {}, quer: {} }; } cur()[r] = {}; broadcast('settings', { bereich: b.reset, werte: settingsFor(b.reset) }, [b.reset]); }
      knopfAufheben(vorher);
      if (b.aktion && 'zuschauerAn' in b.aktion) zuschauerHolen();
      if (b.vorne && Object.keys(b.vorne).some(k => /^(werb|wq)/.test(k))) { werbungSenden(); fensterMelden(); }
      if (b.vorne && 'discordAdresse' in b.vorne) { fensterMelden(); if (dcZeigt()) discordPruefen(); }
      saveSettings(); return json(res, 200, { ok: true, rueck: undoListe()[0] || null });
    }
    if (p === '/api/discord' && req.method === 'POST') {   // Studio: gilt die Adresse, und wie lange noch?
      const roh = settingsFor('vorne').discordAdresse || '', a = dcAdresse(); fensterMelden();
      if (!a) return json(res, 200, { ok: true, art: roh ? 'falsch' : 'leer' }); const i = a.code ? await discordPruefen(true) : null; return json(res, 200, { ok: true, art: a.code ? 'einladung' : 'eigen', text: a.text, an: !!saved.discord.an, info: i });
    }
    // Bildschirm-Ansicht: eine Einblendung verschoben, gedreht oder in der Größe geändert – gilt sofort, ohne dass die Quelle neu lädt
    if (p === '/api/auftritt' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}'), fmt = b.format === 'quer' ? 'quer' : b.format === 'hoch' ? 'hoch' : '', id = String(b.id || ''), a = auftrittPruefen(id, b.auftritt);
      if (!fmt || !a) return json(res, 400, { ok: false, fehler: 'Ungültige Angabe' });
      vorAenderung('auftritt:' + id + fmt); if (a.art === 'blenden' && !a.alle && !a.dauer) delete saved.auftritt[fmt][id]; else saved.auftritt[fmt][id] = a; saveSettings(); broadcast('lage', { auftritt: saved.auftritt }, ['vorne', 'hinten']); return json(res, 200, { ok: true, auftritt: saved.auftritt });
    }
    if (p === '/api/verlauf' && req.method === 'GET') return json(res, 200, { version: VERSION, gesehen: saved.neuGesehen, neu: neuSeit(saved.neuGesehen).map(x => x.version), verlauf: VERLAUF });
    if (p === '/api/verlauf' && req.method === 'POST') { saved.neuGesehen = VERSION; saveSettings(); return json(res, 200, { ok: true }); }   // „Verstanden“ – die Version bestimmt der Server
    if (p === '/api/fenster' && req.method === 'POST') {   // Schild, Rahmen und „wann zu sehen“ eines Fensters, gilt sofort ohne Neuladen
      const b = JSON.parse((await body(req, 5000)).toString() || '{}'), fmt = ['hoch', 'quer'].includes(b.format) ? b.format : '', id = String(b.id || ''), w = fensterWerte(b.werte);
      if (!fmt || !/^f[123]$/.test(id) || !w) return json(res, 400, { ok: false, fehler: 'Ungültige Angabe' });
      vorAenderung('fenster:' + id + fmt); const vorher = { vorne: settingsFor('vorne'), hinten: settingsFor('hinten') };
      const std = defaultsFor(saved.profil, 'hinten'); if (fmt === 'quer' && 'Wann' in w) querLoesen(id);
      for (const [k, v] of Object.entries(w)) { const key = id + (fmt === 'quer' && JE_FORMAT.includes(k) ? 'Q' : '') + k; hintenSetzen(key, v === null ? std[key] : v); }
      knopfAufheben(vorher); saveSettings(); broadcast('lage', { werte: settingsFor('hinten') }, ['hinten']); if ('Wann' in w) fensterMelden();
      return json(res, 200, { ok: true, hinten: settingsFor('hinten'), fensterSicht: fensterSicht() });
    }
    if (p === '/api/lage' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}'), fmt = b.format === 'quer' ? 'quer' : b.format === 'hoch' ? 'hoch' : '', id = String(b.id || '');
      if (!fmt || !(TEILE.includes(id) || FENSTER_TEILE.includes(id) || id === 'alle')) return json(res, 400, { ok: false, fehler: 'Unbekannte Einblendung' });
      vorAenderung('lage:' + id + fmt);
      if (id === 'alle') { if (b.lage !== null) return json(res, 400, { ok: false, fehler: 'Nur Zurücksetzen möglich' }); saved.lagen[fmt] = {}; }
      else {
        const l = b.lage === null ? null : lagePruefen(id, b.lage); if (b.lage !== null && !l) return json(res, 400, { ok: false, fehler: 'Ungültige Lage' });
        if (b.szene !== undefined) {   // Fenster nur für eine bestimmte OBS-Szene
          const szene = typeof b.szene === 'string' ? b.szene.slice(0, 200) : ''; if (!szene || !/^f[123]$/.test(id)) return json(res, 400, { ok: false, fehler: 'Nur die drei Fenster haben je Szene eine eigene Lage' });
          let e = saved.szenenLagen.find(x => x.szene === szene);
          if (l) { if (!e) { if (saved.szenenLagen.length >= 60) return json(res, 400, { ok: false, fehler: 'Höchstens 60 Szenen mit eigener Lage' }); saved.szenenLagen.push(e = { szene, hoch: {}, quer: {} }); } e[fmt][id] = { ...l, format: l.format || 'frei' }; }
          else if (e) { delete e[fmt][id]; if (!Object.keys(e.hoch).length && !Object.keys(e.quer).length) saved.szenenLagen = saved.szenenLagen.filter(x => x !== e); }
          saveSettings(); flageMelden(true); clearTimeout(lageTimer); lageTimer = setTimeout(obsLageSync, 300);
          return json(res, 200, { ok: true, lagen: saved.lagen, hinten: settingsFor('hinten'), szenenLagen: saved.szenenLagen });
        }
        if (TEILE.includes(id)) { if (l) saved.lagen[fmt][id] = l; else delete saved.lagen[fmt][id]; }
        else {   // Kamera-Fenster und Wand-Monitor: normale Hintergrund-Einstellungen, damit OBS die Quelle darunter mitführt
          const quer = fmt === 'quer', n = quer ? id + 'Q' : id, std = defaultsFor(saved.profil, 'hinten'), setze = hintenSetzen;
          if (quer && id !== 'mon') querLoesen(id);
          for (const [k, w] of l ? [['X', l.x], ['Y', l.y], ['Breite', l.b], ['Hoehe', l.h], ...(l.format ? [['Format', l.format]] : []), ...(l.e ? [['Ecken', l.e.join(' ')]] : [])] : ['X', 'Y', 'Breite', 'Hoehe', 'Format', 'Ecken'].map(k => [k, std[n + k]])) setze(n + k, w);
          clearTimeout(lageTimer); lageTimer = setTimeout(obsLageSync, 300); broadcast('lage', { werte: settingsFor('hinten') }, ['hinten']);
        }
      }
      saveSettings(); if (!FENSTER_TEILE.includes(id)) broadcast('lage', { lagen: saved.lagen }, ['vorne']);
      return json(res, 200, { ok: true, lagen: saved.lagen, hinten: settingsFor('hinten') });
    }
    if (p === '/api/lumia' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const alt = saved.lumia || {};
      saved.lumia = { host: String(b.host || '').trim().slice(0, 100), port: Number(b.port) || 39231, an: !!b.an };
      const neu = typeof b.schluessel === 'string' && b.schluessel.trim();
      // Adresse geändert ohne neuen Schlüssel → alten Schlüssel nicht an die neue Adresse schicken
      if (!neu && secret.lumiaToken && (alt.host !== saved.lumia.host || Number(alt.port) !== saved.lumia.port)) { delete secret.lumiaToken; writeJson(SECRET_FILE, secret); }
      if (neu) { secret.lumiaToken = b.schluessel.trim(); writeJson(SECRET_FILE, secret); }
      if (b.schluesselLoeschen) { delete secret.lumiaToken; writeJson(SECRET_FILE, secret); }
      saveSettings(); lumiaConnect(); return json(res, 200, { ok: true });
    }
    if (p === '/api/alarmquellen' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 5000)).toString() || '{}'), neu = {};
      for (const k of Object.keys(WAHL)) neu[k] = WAHL[k].includes((b.wahl || {})[k]) ? b.wahl[k] : saved.alarmquellen[k];
      const adr = {};
      for (const k of ['streamerbot', 'tikfinity']) {
        const host = String((b[k] || {}).host || '').trim() || '127.0.0.1', port = Number((b[k] || {}).port) || { streamerbot: 8080, tikfinity: 21213 }[k];
        if (!/^[A-Za-z0-9.-]{1,100}$/.test(host) || !hostErlaubt(host) || !Number.isInteger(port) || port < 1 || port > 65535) return json(res, 400, { fehler: 'Bitte eine Adresse im Heimnetz eintragen, z. B. 127.0.0.1 oder 192.168.1.20.' });
        adr[k] = { host, port };
      }
      const pw = typeof b.passwort === 'string' ? b.passwort.trim() : '', anders = adr.streamerbot.host !== saved.streamerbot.host || adr.streamerbot.port !== saved.streamerbot.port;
      if (pw) secret.sbPasswort = pw.slice(0, 200); else if (anders || b.passwortLoeschen) delete secret.sbPasswort;   // altes Passwort nie an eine neue Adresse
      writeJson(SECRET_FILE, secret); saved.alarmquellen = neu; Object.assign(saved, adr); saveSettings(); sb.verbinden(); tf.verbinden(); td.verbinden(); lumiaStatus();
      return json(res, 200, { ok: true });
    }
    // Ausweichweg: Lumia (oder anderes) schickt Ereignisse per HTTP
    if (p === '/api/ereignis' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const e = b.type === 'alert' ? { alert: b.event, dynamic: b.data?.dynamic, extraSettings: b.data?.extraSettings } : b;
      fireAlert(e, 'http'); return json(res, 200, { ok: true });
    }
    if (p === '/api/test-chat' && req.method === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); chatIn({ origin: b.plattform, type: 'chat', data: { extraSettings: { username: b.name, message: b.text, userColor: b.farbe } } }, 'test'); return json(res, 200, { ok: true }); }
    if (p === '/api/chat' && req.method === 'GET') return json(res, 200, { chat: chatLog });
    if (p === '/api/alarme' && req.method === 'GET') return json(res, 200, alarmLog);
    if (p === '/api/alarme' && req.method === 'POST') { const b = JSON.parse((await body(req, 2000)).toString() || '{}'), e = alarmLog.find(x => x.pid === b.pid); if (e && ['hoch', 'quer'].includes(b.format)) { e.aus[b.format] = kurz(b.was, 80); alarmSpeichern(); } return json(res, 200, { ok: !!e }); }
    if (p === '/api/sicherung' && req.method === 'GET') return json(res, 200, sich.stand());
    if (p === '/api/sicherung/datei' && req.method === 'GET') { if (fremdeHerkunft(req)) return json(res, 403, { fehler: 'Anfrage von fremder Seite abgelehnt' }); return await sichAntwort(res, () => sich.senden(res)); }
    if (p === '/api/sicherung/pruefen' && req.method === 'POST') return await sichAntwort(res, () => sich.pruefen(req));
    if (p === '/api/sicherung' && req.method === 'POST') {
      const b = JSON.parse(String(await body(req, 4000)) || '{}');
      return await sichAntwort(res, () => { if (b.aktion === 'kopie') return sich.kopie(String(b.tag)); if (b.aktion === 'einspielen') { sich.einspielen(b.id); return { neustart: kannNeustarten }; } if (b.aktion === 'zurueck') { sich.zurueck(); return { neustart: kannNeustarten }; }
        if (b.aktion === 'verwerfen') { sich.leeren(); return {}; } if (b.aktion === 'vorher-loeschen') { sich.vorherLoeschen(); return {}; } throw Object.assign(new Error('unbekannt'), { code: 400 }); });
    }
    if (p === '/api/programm' && req.method === 'GET') return json(res, 200, programm.info());
    if (p === '/api/programm' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 5000)).toString() || '{}');
      if (!programm.an) return json(res, 400, { fehler: 'Nur in der Windows-Fassung. Den Container aktualisiert Unraid.' });
      if (b.aktion === 'suchen') { await Promise.race([programm.suchen(true), new Promise(r => setTimeout(r, 8000))]); return json(res, 200, { ok: true, ...programm.info() }); }
      if (b.aktion === 'auto') { programm.auto(b.an); return json(res, 200, { ok: true, ...programm.info() }); }
      if (b.aktion === 'installieren') { const r = programm.installieren(); return json(res, r.ok ? 200 : 409, r); }
      if (b.aktion === 'abmelden') { const r = await programm.abmelden(); return json(res, r.ok ? 200 : 409, r); }
      return json(res, 400, { fehler: 'Unbekannte Aktion' });
    }
    // ---------- Geführte Einrichtung ----------
    if (p === '/api/einrichtung' && req.method === 'GET') return json(res, 200, await einrichtungStand());
    if (p === '/api/einrichtung' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 4000)).toString() || '{}'), E = saved.einrichtung;
      if (b.wahl && typeof b.wahl === 'object') for (const k of ['hoch', 'quer']) if (typeof b.wahl[k] === 'boolean') E.wahl[k] = b.wahl[k];
      if (typeof b.hak === 'string' && /^[a-z]{2,20}$/.test(b.hak)) { if (b.an) E.hak[b.hak] = true; else delete E.hak[b.hak]; }
      if (typeof b.fertig === 'boolean') E.fertig = b.fertig;
      if (Number.isInteger(b.schritt) && b.schritt >= 0 && b.schritt < 20) E.schritt = b.schritt;
      saveSettings(); return json(res, 200, { ok: true });
    }
    if (p === '/api/einrichtung/quellen' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 4000)).toString() || '{}');
      if (istStreamlabs()) return json(res, 400, { fehler: 'Für Streamlabs gibt es den Knopf unter „OBS & Fenster-Quellen“.' });
      if (obs.status !== 'verbunden') return json(res, 400, { fehler: 'OBS ist nicht verbunden. Bitte erst den Schritt „OBS verbinden“ abschließen.' });
      const lokal = h => /^(localhost|127\.\d+\.\d+\.\d+|::1)$/i.test(String(h || '')); let basis = '';
      if (process.env.LS_FEST === '1' && lokal(saved.obs.host)) basis = 'http://127.0.0.1:' + PORT;
      else { try { const u = new URL(String(b.basis || '')); if (u.protocol === 'http:' && hostErlaubt(u.host) && (!lokal(u.hostname) || lokal(saved.obs.host))) basis = u.origin; } catch {} }
      if (!basis) return json(res, 400, { fehler: 'OBS läuft auf einem anderen Rechner. Öffne das Studio bitte über die Heimnetz-Adresse (z. B. http://192.168.1.10:8120) und versuche es noch einmal.' });
      const gr = await obsGroesse(), je = szenenJeFormat(await obsSzenenAlle(), gr), plan = [], fehlt = [];
      for (const f of ['quer', 'hoch']) { if (!saved.einrichtung.wahl[f]) continue; const s = je[f].find(x => x.name === (b.szenen || {})[f]); if (s) plan.push({ format: f, szene: s }); else fehlt.push(EINR_FORMAT[f].name); }
      if (!plan.length) return json(res, 400, { fehler: 'Bitte zuerst eine Szene auswählen.' });
      const r = await quellenAnlegen(obsRequest, plan, basis, gr); saved.einrichtung.stumm = r.stumm; saveSettings();
      if (fehlt.length) { r.ok = false; r.log.push('⚠️ Für ' + fehlt.join(' und ') + ' ist keine Szene ausgewählt.'); }
      remember({ art: r.ok ? 'aktion' : 'fehler', quelle: 'obs', text: 'Geführte Einrichtung: ' + r.log.join(' · ').slice(0, 300) });
      return json(res, 200, r);
    }
    if (p === '/api/startklar' && req.method === 'POST') return json(res, 200, await startklarPruefen());
    if (p === '/api/startklar' && req.method === 'GET') return json(res, 200, startklarStand || {});
    if (p === '/api/stinger' && req.method === 'GET') {   // Szenen-Übergänge zum Herunterladen; „privat“ liegt nur im Docker-Image, nicht in der Windows-Fassung
      const da = d => { try { return fs.readdirSync(path.join(MEDIA, d)).filter(f => /^[a-z0-9-]+\.webm$/.test(f)); } catch { return []; } };
      return json(res, 200, { liste: STINGER.map(([id, name, privat]) => { const d = 'stinger' + (privat ? '/privat' : ''), f = da(d), u = k => (f.includes(`${id}-${k}.webm`) ? `/${d}/${id}-${k}.webm` : ''); return { id, name, privat: !!privat, hoch: u('hoch'), quer: u('quer') }; }).filter(x => x.hoch || x.quer) });
    }
    if (p === '/api/film' && req.method === 'POST') { const b = JSON.parse((await body(req, 500)).toString() || '{}'); if (typeof b.weg !== 'boolean') return json(res, 400, { fehler: 'ungültig' });
      if (b.weg) { filmZeigen(false); saved.filmWeg = true; } else delete saved.filmWeg; saveSettings(); broadcast('spiele', {}, ['aktion']); return json(res, 200, { ok: true, film: filmInfo() }); }
    if (p === '/api/clip' && req.method === 'GET') return json(res, 200, clipInfo());
    if (p === '/api/clip' && req.method === 'POST') { const b = JSON.parse((await body(req, 2000)).toString() || '{}');
      if (typeof b.auto === 'boolean') { saved.obs.clipAuto = b.auto; saveSettings(); clipMelden(); if (b.auto && obsAusgabe.stream) await clipPuffer(true); return json(res, 200, { ok: true, ...clipInfo() }); }
      if (typeof b.hoch === 'boolean') { saved.obs.clipHoch = b.hoch; saveSettings(); clipMelden(); if (b.hoch && clip.laeuft) clipHochPuffer(true).catch(() => {}); return json(res, 200, { ok: true, ...clipInfo() }); }
      if (typeof b.puffer === 'boolean') { const r = await clipPuffer(b.puffer); return json(res, 200, { ok: r.ok, label: r.ok ? 'Clip-Puffer ' + (b.puffer ? 'läuft' : 'ist aus') : r.fehler, ...clipInfo() }); }
      if (b.leeren === true) { saved.clips = []; saveSettings(); clipMelden(); return json(res, 200, { ok: true, ...clipInfo() }); }
      return json(res, 400, { fehler: 'ungültig' }); }
    if (p === '/api/deck' && req.method === 'GET') return json(res, 200, deckStand());
    if (p === '/api/diag' && req.method === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); remember({ art: 'fehler', quelle: 'animation ' + String(b.format || '').slice(0, 5), text: String(b.text || '').slice(0, 200) + (b.anim ? ' [' + String(b.anim).slice(0, 40) + ']' : '') }); return json(res, 200, { ok: true }); }
    if (p === '/api/test' && req.method === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); fireAlert(b, 'test'); return json(res, 200, { ok: true }); }
    if (p === '/api/render' && req.method === 'GET') return json(res, 200, { ...saved.render, passwort: !!secret.renderPasswort, basis: 'http://' + (req.headers.host || '') });
    if (p === '/api/render' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}'), R = saved.render, altZiel = R.host + ':' + R.port;
      if (typeof b.host === 'string') R.host = b.host.trim().replace(/^wss?:\/\//, '').slice(0, 100);
      if (b.port !== undefined) R.port = Number(b.port) || 4455;
      if (typeof b.url === 'string') R.url = /^https?:\/\/[^\s]+$/.test(b.url.trim()) ? b.url.trim().slice(0, 200) : '';
      if (Array.isArray(b.formate)) R.formate = b.formate.filter(f => RENDER_FORMATE[f]);
      if (b.fps !== undefined) R.fps = Number(b.fps) ? Math.max(10, Math.min(60, Number(b.fps))) : 0;
      if (b.modus === 'ndi' || b.modus === 'srt') R.modus = b.modus;
      if (typeof b.ziel === 'string') R.ziel = b.ziel.trim().replace(/[^\w.:-]/g, '').slice(0, 100);
      if (b.srtPort !== undefined) R.srtPort = Math.max(1024, Math.min(65535, Number(b.srtPort) || 9710));
      if (b.kbps !== undefined) R.kbps = Math.max(5000, Math.min(120000, Number(b.kbps) || 40000));
      if (b.codec === 'hevc' || b.codec === 'h264') R.codec = b.codec;
      if (b.latenzMs !== undefined) R.latenzMs = Math.max(120, Math.min(3000, Number(b.latenzMs) || 600));
      if (!(typeof b.passwort === 'string' && b.passwort) && secret.renderPasswort && altZiel !== R.host + ':' + R.port) { delete secret.renderPasswort; writeJson(SECRET_FILE, secret); }
      if (typeof b.passwort === 'string' && b.passwort) { secret.renderPasswort = b.passwort; writeJson(SECRET_FILE, secret); }
      if (b.passwortLoeschen) { delete secret.renderPasswort; writeJson(SECRET_FILE, secret); }
      saveSettings(); return json(res, 200, { ok: true });
    }
    if (p === '/api/render/empfang' && req.method === 'POST' && istStreamlabs()) return json(res, 200, { ok: false, fehler: 'Mit Streamlabs nicht möglich – Streamlabs kann die nötigen OBS-Plugins (Shaderfilter, Source Clone) nicht laden. Die Live-Studio-Quellen laufen dort direkt als Browserquellen am PC.' });
    if (p === '/api/render/empfang' && req.method === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}');
      const r = b.pruefen ? (obs.status === 'verbunden' ? await (async () => { const e = await empfangPruefen(); e.log.push(...await empfangSzenen()); return e; })() : { ok: false, fehler: 'Micha’s Saugut Live ist nicht mit dem OBS am PC verbunden' }) : typeof b.vorneLokal === 'boolean' ? (obs.status === 'verbunden' ? { ok: true, log: await pcVorneLokal(b.vorneLokal) } : { ok: false, fehler: 'OBS am PC nicht verbunden' }) : b.nurTauschen ? (obs.status === 'verbunden' ? { ok: true, log: await (b.richtung === 'browser' ? pcQuellenTauschen('zurueck', 'browser') : pcQuellenTauschen(b.richtung === 'srt' ? 'srt' : 'ndi')) } : { ok: false, fehler: 'OBS am PC nicht verbunden' }) : await pcEmpfang(b.umstellen === 'einsetzen' ? 'einsetzen' : b.umstellen ? 'srt' : '');
      remember({ art: r.ok ? 'aktion' : 'fehler', quelle: 'render', text: r.ok ? (b.pruefen ? 'Empfang am PC geprüft' : 'Empfang am PC eingerichtet') : 'Empfang am PC: ' + r.fehler }); return json(res, 200, r); }
    if (p === '/api/render/einrichten' && req.method === 'POST') { const r = await renderEinrichten('http://' + (req.headers.host || '')); if (r.ok) { saved.render.aktiv = saved.render.modus === 'srt'; saveSettings(); } remember({ art: r.ok ? 'aktion' : 'fehler', quelle: 'render', text: r.ok ? 'Render-Server eingerichtet' : 'Render-Server: ' + r.fehler }); return json(res, 200, r); }
    if (p === '/api/render/neuladen' && req.method === 'POST') return json(res, 200, await renderNeuLaden());
    if (p === '/api/render/neustart' && req.method === 'POST') {
      // Container des Render-Servers neu starten (braucht den Docker-Zugang wie die Stream-Pause)
      const liste = await dockerApi('GET', '/containers/json?all=1');
      if (!liste.ok) return json(res, 200, { ok: false, fehler: (liste.fehler || 'Docker nicht erreichbar') + ' – Docker-Zugang unter „Server-Dienste“ einrichten' });
      const c = (liste.data || []).find(x => (x.Names || []).some(n => /live-studio-renderer/i.test(n)));
      if (!c) return json(res, 200, { ok: false, fehler: 'Kein Container „live-studio-renderer“ gefunden' });
      const r = await dockerApi('POST', '/containers/' + c.Id + '/restart?t=10');
      remember({ art: r.ok ? 'aktion' : 'fehler', quelle: 'render', text: r.ok ? 'Render-Server neu gestartet' : 'Render-Server Neustart: ' + (r.fehler || r.code) });
      return json(res, 200, r.ok ? { ok: true } : { ok: false, fehler: r.fehler || 'Docker antwortet mit ' + r.code });
    }
    if (p === '/api/dienste' && req.method === 'GET') { await diensteLesen(); return json(res, 200, { ...dienste, einstellungen: saved.dienste }); }
    if (p === '/api/dienste' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}'), d = saved.dienste;
      if (typeof b.an === 'boolean') d.an = b.an;
      if (typeof b.docker === 'string') d.docker = b.docker.trim().slice(0, 200) || '/var/run/docker.sock';
      if (['stream', 'stream+vcam', 'hand'].includes(b.ausloeser)) d.ausloeser = b.ausloeser;
      const liste = v => (Array.isArray(v) ? v : String(v || '').split(/[\n,]/)).map(x => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 40);
      if (b.auch !== undefined) d.auch = liste(b.auch);
      if (b.nie !== undefined) d.nie = liste(b.nie);
      if (b.zurueckMin !== undefined) d.zurueckMin = Math.max(0, Math.min(120, Number(b.zurueckMin) || 0));
      saveSettings(); await diensteLesen(); fensterMelden(); return json(res, 200, { ...dienste, einstellungen: d });
    }
    if (p === '/api/aktion' && req.method === 'POST') {
      const raw = (await body(req, 4000)).toString();
      let a; try { a = JSON.parse(raw); } catch { return json(res, 400, { fehler: 'ungültig' }); }
      // Spielfenster ein-/ausblenden: Stand im Server, damit alle Quellen (hoch/quer) gleich sind – auch nach dem Neuladen
      // Wand-Monitor: aus | 'liste' (letzte Unterstützer) | 'drucker' (Loch für die Drucker-Kamera); Kachel erneut = aus
      if (a.id === 'monitor' || a.id === 'monitor-drucker') {
        const ziel = a.id === 'monitor' ? 'liste' : 'drucker';
        let hinweis = '';
        if (monitorArt() === ziel && monitorMoeglich()) saved.monitor = false;   // war an und zu sehen → aus
        else {
          // Einschalten: der Monitor sitzt im Wand-Bildschirm (Zockerbude) – fehlt der, dorthin wechseln; das Spielfenster würde ihn verdecken → aus
          const jetzt = saved.spiele.find(x => x.id === saved.spiel);
          if (!hatBildschirm(jetzt) && (settingsFor('hinten').monWann || 'zocken') !== 'immer') {
            const z = saved.spiele.find(x => x.id === 'zockerbude' && hatBildschirm(x)) || saved.spiele.find(x => hatBildschirm(x));
            if (z) { setModus('zocken', z.id, 'knopf'); hinweis = ' · Hintergrund: ' + z.name; }
          }
          delete saved.spielVorher; if (fensterSichtbar(1)) { saved.fenster[1] = false; hinweis += ' · Spielfenster aus'; }
          saved.monitor = ziel;
          broadcast('fensterstand', { fenster: fensterStand(), monitor: saved.monitor }, ['hinten']);
        }
        a.id = 'monitor'; a.art = saved.monitor || ''; a.an = !!saved.monitor; saveSettings();
        a.label = 'Wand-Monitor ' + (saved.monitor === 'drucker' ? 'zeigt ' + kamLang(2) : saved.monitor ? 'zeigt die Unterstützer' : 'aus') + hinweis; fensterMelden();
      }
      if (a.id === 'dienste') {
        if (!saved.dienste.an) return json(res, 200, { ok: true, label: 'Stream-Pause für Server-Dienste ist aus (Studio → Server-Dienste)' });
        const an = a.an === undefined || a.an === null ? !dienste.pause : !!a.an;
        const label = an ? await diensteAnhalten('knopf') : await diensteFortsetzen('knopf');
        return json(res, 200, { ok: true, label: 'Server-Dienste · ' + label, an: dienste.pause });
      }
      if (a.id === 'quelle') {   // eine der zugeordneten OBS-Quellen im offenen Fenster zeigen
        const nr = Number(a.fenster), name = typeof a.name === 'string' ? a.name : '', FN = { 1: 'Spielfenster', 2: 'Fenster „' + kamName(2) + '“', 3: 'Fenster „' + kamName(3) + '“' }[nr];
        if (!FN || (name && !quellWahl(QUELL_FENSTER[nr]).da.includes(name))) return json(res, 400, { fehler: 'Diese Quelle ist dem Fenster nicht zugeordnet' });
        if (!fensterSichtbar(nr)) return json(res, 200, { ok: true, label: FN + ' ist zu – erst das Fenster öffnen' });
        const was = quelleTippen(nr, name); saveSettings(); broadcast('fenster', fensterSicht(), ['aktion', 'studio']);
        obsLageSync().catch(() => {}).then(() => obsQuellenSync());   // erst ins Fenster setzen, dann zeigen
        return json(res, 200, { ok: true, label: FN + ': ' + (was === 'alle' ? 'alle Quellen' : '„' + name + '“' + (was === 'aus' ? ' aus' : !quellImBild(name).length ? ' gewählt, liegt aber nicht in der laufenden Szene' : '')) + (obs.status === 'verbunden' ? '' : ' (gilt, sobald ' + appName() + ' verbunden ist)') });
      }
      const regie = await regieAktion(a, req); if (regie) return json(res, regie.status || 200, regie);
      if (a.id === 'clip') { const r = await clipSpeichern(); return json(res, 200, { ok: r.ok, label: r.label }); }
      if (a.id === 'startklar') { const r = await startklarPruefen(); return json(res, 200, { ok: true, label: 'Startklar: ' + r.text }); }
      if (a.id === 'rad') { const f = radDrehen({ name: a.name, grund: 'von Hand' }); return json(res, 200, { ok: !f, label: f || 'Glücksrad dreht' + (a.name ? ' für ' + String(a.name).slice(0, 40) : '') }); }
      if (a.id === 'rad:erledigt') { saved.rad.liste = saved.rad.liste.filter(x => (a.nr ? x.id !== a.nr : false)); saveSettings(); radMelden(); return json(res, 200, { ok: true, label: 'Erledigt' }); }
      if (a.id === 'gast:gegruesst' || a.id === 'gast:alle') {   // Mod-Ansicht: abhaken (an: false = zurücknehmen)
        const g = a.id === 'gast:gegruesst' && Object.hasOwn(gaeste.jetzt, String(a.nr)) ? gaeste.jetzt[a.nr] : null;
        if (a.id === 'gast:alle') for (const x of Object.values(gaeste.jetzt)) x.gegruesst = true; else if (g) g.gegruesst = a.an !== false;
        gaesteSpeichern(); gaesteSenden(); return json(res, 200, { ok: a.id === 'gast:alle' || !!g, label: a.id === 'gast:alle' ? 'Alle abgehakt' : g ? g.name + (g.gegruesst ? ' gegrüßt' : ' wieder in der Liste') : 'Nicht mehr in der Liste' });
      }
      if (typeof a.id === 'string' && a.id.startsWith('silvester:')) { const label = silvKnopf(a.id.slice(10)); return json(res, 200, { ok: !!label, label: label || 'Unbekannter Knopf' }); }
      if (a.id === 'tafel') { const pf = ['tiktok', 'twitch', 'youtube'].includes(a.plattform) ? a.plattform : ''; return json(res, 200, { ok: true, label: tafelZeigen(pf, true) ? 'Infotafel wird gezeigt' : 'Für diese Plattform steht nichts auf der Tafel' }); }
if (a.id === 'mitmachen') { const k = aktionAus(a.tun); const f = k ? aktionTun(k, { name: String(a.name || '').slice(0, 40), grund: 'von Hand' }) : 'Unbekannte Aktion'; return json(res, 200, { ok: !f, label: f || String(a.label || 'Ausgelöst').slice(0, 60) }); }
      if (a.id === 'favorit') {   // Lieblings-Looks oben am Tablet
        saved.favoriten = [...new Set((Array.isArray(a.liste) ? a.liste : []).map(String))].filter(id => saved.spiele.some(x => x.id === id)).slice(0, 12); saveSettings();
        return json(res, 200, { ok: true, label: saved.favoriten.length + ' Favoriten gespeichert' });
      }
      if (a.id === 'film') {   // Werbefilm: antippen startet, noch einmal antippen beendet
        const f = filmInfo(), an = !f.laeuft, wo = ['hoch', 'quer'].filter(k => quellenListe().some(q => q.rolle === 'vorne' && q.format === k)); if (!f.da) return json(res, 200, { ok: true, label: 'Werbefilm ist gelöscht (Studio → Einblendungen → Werbefilm)' });
        if (an && !wo.length) return json(res, 200, { ok: true, label: 'Werbefilm: keine Animationsquelle in OBS verbunden' });
        filmZeigen(an); const label = an ? 'Werbefilm läuft (45 s, ' + wo.map(k => (k === 'hoch' ? 'hochkant' : 'quer')).join(' + ') + ')' : 'Werbefilm beendet'; remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label, an });
      }
      if (a.id === 'stopp') {   // alles, was gerade läuft, sofort beenden: Animation, Warteschlange, Stimme, Effekt
        ablaufAbbrechen('STOPP'); filmZeigen(false); radStopp(); silvStopp(); zuschauerLicht = null; effektLaeuft && (effektLaeuft.id = ''); broadcast('extra', { typ: 'stopp' }, ['vorne']); if (hueAlert) { hueAlert = null; hueGesendet = {}; hueTick(); }
        remember({ art: 'aktion', quelle: 'knopf', text: 'STOPP: Animation, Stimme und Effekte beendet' }); return json(res, 200, { ok: true, label: 'Alles gestoppt', hinweis: saved.ansage ? 'Die Ansage „' + ANSAGEN[saved.ansage.id] + '“ bleibt im Bild, „Weiter“ beendet sie.' : '' });
      }
      if (typeof a.id === 'string' && a.id.startsWith('szene:')) {
        const x = ansageTippen(saved.ansage, a.id.slice(6), Number(settingsFor('vorne').szeneBrbMinuten) || 0), alt = saved.ansage; if (!x.zeigen) return json(res, 200, { ok: true, label: ANSAGEN[alt.id] + ' läuft schon', ansage: ansageKurz(alt) });
        if (x.zeigen === 'aus' && alt) a.label = 'Ansage „' + ANSAGEN[alt.id] + '“ beendet'; a.id = 'szene:' + x.zeigen; ansageSetzen(x.neu); if (saved.ansage && saved.ansage.bis) a.rest = saved.ansage.bis - Date.now();
        hueAnsage(x.zeigen); const m = await mikroZurAnsage(x.neu ? x.neu.id : '', x.zeigen, a.mikro === true); if (m) a.label = (a.label || (ANSAGEN[x.zeigen] ? 'Ansage „' + ANSAGEN[x.zeigen] + '“ läuft' : x.zeigen === 'weiter' ? 'Weiter geht’s' : 'Ansage weg')) + ' · ' + m;
      }
      if (a.id === 'licht') {
        const vorher = hueBereit(); saved.hue.live = a.an === undefined ? !saved.hue.live : !!a.an; saveSettings(); await hueUmschalten(vorher); hueStatus();
        a.label = 'Licht ' + (saved.hue.live ? 'folgt dem Stream' : 'normal (Hue wie vorher)');
        remember({ art: 'aktion', quelle: 'knopf', text: a.label }); return json(res, 200, { ok: true, label: a.label, an: saved.hue.live });
      }
      if (a.id === 'chat' || a.id === 'streamprint') {
        const an = a.an === undefined || a.an === null ? !einblendungSichtbar(a.id) : !!a.an;
        saved.zwang[a.id] = an; a.an = an; saveSettings(); fensterMelden();
        a.label = (a.id === 'chat' ? 'Chat ' : 'Bondrucker ') + (an ? 'an' : 'aus');
        if (a.id === 'streamprint' && settingsFor('vorne').spArt === 'extern' && !settingsFor('vorne').spUrl) a.label = 'Bondrucker: keine StreamPrint-Adresse eingestellt';
      }
      // Tagesziel-Balken ein/aus (gilt für alle Quellen)
      if (a.id === 'ziel') {
        const an = a.an === undefined || a.an === null ? !zielAn() : !!a.an;
        saved.ziel.aus = !an; a.an = an; saveSettings(); fensterMelden(); broadcast('ziel', zielInfo(), ['vorne', 'aktion', 'studio']);
        a.label = 'Tagesziel ' + (an ? 'an' : 'aus');
      }
      if (a.id === 'monitor:leeren' || a.id === 'bon:leeren') {
        const bon = a.id === 'bon:leeren', label = bon ? 'Bondrucker ist leer' : 'Unterstützer-Monitor ist leer'; saved[bon ? 'bonLeer' : 'monLeer'] = Date.now(); saveSettings();
        if (bon) broadcast('extra', { typ: 'bonleer' }, ['vorne']); else broadcast('letzte', monitorListe(), ['hinten']); remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label });
      }
      if (a.id === 'top') {
        saved.rang.an = a.an === undefined || a.an === null ? !saved.rang.an : !!a.an; saveSettings(); rangSenden(true); fensterMelden(); const v = settingsFor('vorne'), st = rangStand(), da = ['hoch', 'quer'].some(f => RANG_ARTEN.some(x => rangGewaehlt(v, f, x) && st[f][x].length));
        const label = 'Top ' + (Math.round(Number(v.topAnzahl)) || 3) + ' ' + (saved.rang.an ? 'an' + (da ? '' : ' – erscheint, sobald jemand etwas schickt') : 'aus'); remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label, an: saved.rang.an });
      }
      if (a.id === 'top:leeren') { saved.top = { letzt: 0, nutzer: {} }; besten.tage = {}; besten.gesamt = {}; writeJson(BESTEN_FILE, bestenAlles()); saveSettings(); rangSenden(); remember({ art: 'aktion', quelle: 'knopf', text: 'Top-Listen geleert' }); return json(res, 200, { ok: true, label: 'Top-Listen sind leer' }); }
      if (a.id === 'top:zeigen') {
        const v = settingsFor('vorne'), st = rangStand(), da = ['hoch', 'quer'].some(f => RANG_ARTEN.some(x => rangGewaehlt(v, f, x) && st[f][x].length)); if (!da) return json(res, 200, { ok: true, label: 'Noch steht niemand in der Liste' });
        broadcast('extra', { typ: 'top', stand: st, runde: true }, ['vorne']); return json(res, 200, { ok: true, label: 'Top-Listen laufen einmal durch' });
      }
      const wm = /^(werbung|werbequelle):(hoch|quer)$/.exec(String(a.id || ''));
      if (wm) {
        const [, art, f] = wm, name = WB.ARTEN[art] + ' ' + WB.FORMATE[f], an = a.an === undefined || a.an === null ? !werbungZeigt(art, f) : a.an === true;
        if (an && !WB.inhalt(settingsFor('vorne'))[art][f]) return json(res, 200, { ok: true, label: (art === 'werbung' ? 'Erst Text, Code oder Link eintragen' : 'Erst die Adresse der Werbe-Quelle eintragen') + (saved.kanaele.length > 1 ? ' (im Profil ' + PRESETS[saved.profil].name + ')' : '') + ': Studio → Einblendungen → ' + WB.ARTEN[art], an: false });
        saved.werbung[art][f] = an; saveSettings(); werbungSenden(); fensterMelden(); const label = name + (an ? ' an' : ' aus'); remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label, an });
      }
      if (a.id === 'discord') {
        if (!dcAdresse()) return json(res, 200, { ok: true, label: 'Erst die Adresse eintragen' + (saved.kanaele.length > 1 ? ' (im Profil ' + PRESETS[saved.profil].name + ')' : '') + ': Studio → Einblendungen → Discord', an: false });
        saved.discord.an = a.an === undefined || a.an === null ? !saved.discord.an : !!a.an; saveSettings(); discordSenden(); fensterMelden(); if (saved.discord.an) discordPruefen();
        const label = 'Discord ' + (saved.discord.an ? 'an' : 'aus'); remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label, an: saved.discord.an });
      }
      if (a.id === 'glas' || a.id === 'glas:leeren') {
        if (a.id === 'glas') saved.glas.an = a.an === undefined || a.an === null ? !saved.glas.an : !!a.an; else saved.glas = { ...leeresGlas(), an: saved.glas.an, naechste: saved.glas.naechste };
        saveSettings(); glasSenden(); fensterMelden(); const label = a.id === 'glas' ? 'Danke-Glas ' + (saved.glas.an ? 'an' : 'aus') : 'Danke-Glas geleert';
        remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label, an: saved.glas.an });
      }
      // Ruhe beim Zocken: Hintergrund als Standbild + keine Dauer-Animationen (Logo, Banner, Rahmen), solange das Spielfenster offen ist
      if (a.id === 'obsszene') {
        if (!saved.obs.an || !saved.obs.steuern) return json(res, 200, { ok: true, an: false, label: 'Hintergründe wechseln die ' + appName() + '-Szene gerade gar nicht (Studio → Verbindungen → OBS & Fenster-Quellen)' });
        saved.obs.szeneBleibt = a.an === undefined || a.an === null ? !saved.obs.szeneBleibt : !a.an; saveSettings(); fensterMelden();
        const label = saved.obs.szeneBleibt ? 'OBS-Szene bleibt jetzt stehen, nur der Hintergrund wechselt' : 'OBS-Szene wechselt ab dem nächsten Hintergrund wieder mit'; remember({ art: 'aktion', quelle: 'knopf', text: label }); return json(res, 200, { ok: true, label, an: !saved.obs.szeneBleibt });
      }
      if (a.id === 'ruhe') {
        saved.ruheAus = a.an === undefined ? !saved.ruheAus : !a.an; a.an = !saved.ruheAus; saveSettings();
        a.label = a.an ? 'Ruhe beim Zocken an (Hintergrund steht still, entlastet OBS)' : 'Ruhe beim Zocken aus (alles bewegt sich)'; fensterMelden();
      }
      if (a.id === 'logo') {
        saved.logoAus = a.an === undefined ? !saved.logoAus : !a.an; a.an = !saved.logoAus; saveSettings();
        a.label = settingsFor('vorne').logoBild ? (a.an ? 'Logo an' : 'Logo aus (Schriftzug)') : 'Kein Logo für dieses Profil eingestellt'; fensterMelden();
      }
      if (a.id === 'fenster2' || a.id === 'fenster3') { a.nr = Number(a.id.slice(7)); a.id = 'fenster'; }
      if (a.id === 'fenster') {
        const nr = [2, 3].includes(Number(a.nr)) ? Number(a.nr) : 1;
        const an = a.an === undefined ? !fensterSichtbar(nr) : !!a.an;
        saved.fenster[nr] = an; a.nr = nr; a.an = an;
        if (nr === 1) delete saved.spielVorher;
        const regel = fensterRegeln(), weg = an ? fensterZu(nr) : [], spielDa = nr !== 1 && !an && regel.zurueck && ![2, 3].some(x => fensterSichtbar(x) && regel.zu[x].includes(1)) && spielZurueck();
        if (weg.length || spielDa) broadcast('fensterstand', { fenster: fensterStand(), monitor: monitorArt() }, ['hinten']);
        saveSettings(); fensterMelden();
        a.label = ({ 1: 'Spielfenster ', 2: kamLang(2) + ' ', 3: kamLang(3) + ' ' })[nr] + (an ? 'an' : 'aus') + (weg.length ? ' · ' + weg.join(', ') + ' zu' : spielDa && fensterSichtbar(1) ? ' · Spielfenster wieder an' : '');
        // Spielfenster ohne eigene Szene, OBS steht noch auf der Szene einer Kamera → zurück
        const nurZurueck = nr === 1 && an && !(saved.obs.fensterSzenen || {})[1] && fensterSzene && !fensterSichtbar(fensterSzene.nr);
        const sz = nurZurueck ? await szeneFuerFenster(fensterSzene.nr, false) : await szeneFuerFenster(nr, an); if (sz) a.label += ' · ' + sz;
      }
      // Geschenk-Effekt von Hand (Tablet/Studio): Server startet ihn, damit Licht und alle Quellen gleich laufen
      if (typeof a.id === 'string' && a.id.startsWith('effekt:')) {
        const id = a.id.slice(7); const e = EFFEKTE[id];
        if (id === 'aus') {
          effektLaeuft = { id: '', bis: 0 };
          if (hueAlert && hueAlert.kat === 'effekt') { hueAlert = null; hueGesendet = {}; hueTick(); }
          broadcast('extra', { typ: 'effekt', effekt: 'aus', ms: 0 }, ['vorne']); remember({ art: 'aktion', quelle: 'knopf', text: '⏹ Effekt gestoppt' });
          return json(res, 200, { ok: true, label: '⏹ Effekt gestoppt' });
        }
        if (!e) return json(res, 400, { fehler: 'Unbekannter Effekt' });
        const ok = effektStarten(id, {});
        return json(res, 200, { ok, label: ok ? e.ico + ' ' + e.name : 'Geschenk-Effekte sind ausgeschaltet' });
      }
      broadcast('aktion', a, ['vorne', 'hinten']); remember({ art: 'aktion', quelle: 'knopf', text: a.label || a.id });
      return json(res, 200, { ok: true, label: a.label, hinweis: knopfHinweis(a), ansage: ansageKurz(saved.ansage) });
    }
    if (p === '/api/ablauf' && req.method === 'GET') return json(res, 200, ablaufInfo());
    if (p === '/api/ablauf' && req.method === 'POST') { const r = ablaufApi(JSON.parse((await body(req, 2000)).toString() || '{}'), modPin.frei(req)); return json(res, r.status || 200, r); }
    if (p === '/api/ton' && req.method === 'POST') {   // Studio: welche Quellen sind Mikrofone, welche Regler zeigt das Tablet
      const b = JSON.parse((await body(req, 10000)).toString() || '{}'), l = x => [...new Set((Array.isArray(x) ? x : []).filter(y => typeof y === 'string' && y).map(y => y.slice(0, 200)))].slice(0, 12);
      if (b.mikro) saved.ton.mikro = l(b.mikro); if (b.regler) saved.ton.regler = l(b.regler); if (typeof b.pause === 'boolean') saved.ton.pause = b.pause; saveSettings(); tonMelden(); return json(res, 200, { ok: true, ton: tonInfo() });
    }
    if (p === '/api/vorschau' && req.method === 'GET') return json(res, 200, await vorschauBild(url.searchParams.get('format') === 'hoch' ? 'hoch' : 'quer'));
    if (p === '/api/reihe' && req.method === 'POST') { const b = JSON.parse((await body(req, 2000)).toString() || '{}'); if (['hoch', 'quer'].includes(b.format)) reiheMelden(b); return json(res, 200, { ok: true }); }
    if (p === '/api/rueckgaengig' && req.method === 'POST') { const r = rueckgaengig(); return json(res, r.ok ? 200 : 409, r); }
    if (p === '/api/kameras' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 2000)).toString() || '{}'), nr = Number(b.nr), name = nameSauber(b.name).slice(0, 24).trim(); if (![2, 3].includes(nr) || !name) return json(res, 400, { fehler: 'Bitte einen Namen eintragen, höchstens 24 Zeichen.' });
      if (name.toLowerCase() === kamName(5 - nr).toLowerCase()) return json(res, 400, { fehler: 'So heißt schon die andere Kamera.' });
      saved.kameras[nr] = { ico: /druck/i.test(name) ? '🖨️' : /tisch|pc|bildschirm/i.test(name) ? '🖥️' : '📷', name }; saveSettings(); broadcast('kameras', saved.kameras, ['aktion', 'studio']); deckMelden(); return json(res, 200, { ok: true, kameras: saved.kameras });
    }
    if (p === '/api/qr' && req.method === 'GET') { const q = qrCode(String(new URL(req.url, 'http://x').searchParams.get('text') || '').slice(0, 200)); return json(res, q ? 200 : 400, q ? { qr: q } : { fehler: 'Text ist leer oder zu lang' }); }
    if (p === '/api/kanaele' && req.method === 'POST') {   // geführte Einrichtung: Name(n) eintragen
      const b = JSON.parse((await body(req, 4000)).toString() || '{}'), r = namenPruefen(b.namen); if (r.fehler) return json(res, 400, r);
      if (r.namen.length === 1) return antwortProfil(res, profilName(saved.profil, r.namen[0]));
      for (const [i, n] of r.namen.entries()) { const da = i < saved.kanaele.length || (!i && !saved.kanaele.length), x = da ? profilName(saved.profilIds[i], n) : profilNeu(n, ''); if (x.fehler) return antwortProfil(res, x); }
      return antwortProfil(res, { ok: true });
    }
    if (p === '/api/profile' && req.method === 'GET') return json(res, 200, profilVerwaltung());
    if (p === '/api/profile' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 4000)).toString() || '{}'), id = String(b.id || ''), f = { neu: () => profilNeu(b.name, String(b.von || '')), name: () => profilName(id, b.name), weg: () => profilWeg(id), zurueck: () => profilZurueck(id), endgueltig: () => profilEndgueltig(id) };
      return Object.hasOwn(f, String(b.aktion)) ? antwortProfil(res, f[b.aktion]()) : json(res, 400, { fehler: 'Unbekannte Aktion' });
    }
    if (p === '/api/profil' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}'), id = String(b.profil || ''); if (!Object.hasOwn(PRESETS, id)) return json(res, 400, { fehler: 'Dieses Profil gibt es nicht (mehr). Bitte die Seite neu laden.' });
      // Mitten im Stream ändert sich das ganze Bild → einmal nachfragen; ein zweiter Druck innerhalb von 6 s gilt als Ja (Stream Deck)
      if (id !== saved.profil && obsAusgabe.stream && b.sicher !== true && !(profilFrage.id === id && Date.now() - profilFrage.at < 6000)) { profilFrage = { id, at: Date.now() };
        return json(res, 409, { live: true, fehler: 'Du bist gerade live. Beim Wechsel zu „' + PRESETS[id].name + '“ ändern sich Hintergrund, Fenster und Musik sofort im Bild. Noch einmal drücken = wechseln.' }); }
      profilFrage = { id: '', at: 0 }; return json(res, 200, { ok: true, obs: id === saved.profil ? '' : await profilWechsel(id) });
    }
    if (p === '/api/anlaesse' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 2000)).toString() || '{}'), a = ANLAESSE.find(x => x.id === b.id); if (!a || !WAHLEN.includes(b.wahl)) return json(res, 400, { fehler: 'Diesen Anlass gibt es nicht.' });
      vorAenderung('anlass:' + a.id); if (b.wahl === 'auto') delete saved.anlaesse[a.id]; else saved.anlaesse[a.id] = b.wahl;
      saveSettings(); anlassSetzen(); return json(res, 200, { ok: true, anlaesse: anlassListe(), anlassZu: anlassZu(), rueck: undoListe()[0] || null });
    }
    if (p === '/api/modus' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const obsInfo = await setModus(b.modus, typeof b.spiel === 'string' ? b.spiel : undefined, 'knopf', false);
      return json(res, 200, { ok: true, obs: obsInfo });
    }
    // Nur die OBS-Quellen zu den Fenstern ändern (ohne neu zu verbinden) – das Studio speichert das sofort beim Auswählen
    if (p === '/api/fensterregeln' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 2000)).toString() || '{}'), alt = fensterRegeln(), zu = b.zu && typeof b.zu === 'object' ? b.zu : {};
      saved.fensterRegeln = { zu: Object.fromEntries([1, 2, 3].map(n => [n, Array.isArray(zu[n]) ? zu[n] : alt.zu[n]])), zurueck: typeof b.zurueck === 'boolean' ? b.zurueck : alt.zurueck };
      saved.fensterRegeln = fensterRegeln(); saveSettings(); return json(res, 200, { ok: true, regeln: saved.fensterRegeln });
    }
    if (p === '/api/obs/quellen' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      saved.obs.quellen = Object.fromEntries(['spiel', 'drucker', 'schreibtisch', 'monitor'].map(k => [k, quellNamen((b.quellen || {})[k] ?? (saved.obs.quellen || {})[k] ?? '').map(x => x.slice(0, 200)).slice(0, 8).join('\n')]));
      if (typeof b.lage === 'boolean') saved.obs.lage = b.lage;
      if (typeof b.warten === 'boolean') saved.obs.warten = b.warten; if (Number.isFinite(b.wartenPlus)) saved.obs.wartenPlus = Math.max(0, Math.min(5000, Math.round(b.wartenPlus)));
      if (b.fensterSzenen && typeof b.fensterSzenen === 'object') saved.obs.fensterSzenen = Object.fromEntries([1, 2, 3].map(k => [k, String(b.fensterSzenen[k] ?? (saved.obs.fensterSzenen || {})[k] ?? '').slice(0, 200)]));
      quellenStand = {}; lageStand = ''; saveSettings(); obsQuellenSync(); obsLageSync(); return json(res, 200, { ok: true, quellen: saved.obs.quellen });
    }
    // Streamlabs: Browserquellen von Live-Studio in allen Szenen anlegen und einpassen
    if (p === '/api/streamlabs/einrichten' && req.method === 'POST') {
      const b = JSON.parse((await body(req, 4000)).toString() || '{}');
      if (!istStreamlabs() || !sl || obs.status !== 'verbunden') return json(res, 200, { ok: false, fehler: 'Streamlabs ist nicht verbunden' });
      let basis = ''; try { const u = new URL(String(b.basis || '')); if (/^https?:$/.test(u.protocol) && hostErlaubt(u.host) && !/^(localhost|127\.|\[::1\])/i.test(u.host)) basis = u.origin; } catch {}
      if (!basis) return json(res, 200, { ok: false, fehler: 'Studio bitte über die Heimnetz-Adresse öffnen (z. B. http://192.168.1.10:8120), nicht über localhost – diese Adresse bekommt Streamlabs.' });
      const r = await slEinrichten(sl.senden, sl.ue, basis).catch(e => ({ ok: false, fehler: String(e.message || e).slice(0, 300) })); quellenStand = {}; lageStand = ''; obsQuellenSync(); obsLageSync(); await slSzenenLaden();
      remember({ art: r.ok ? 'aktion' : 'fehler', quelle: 'obs', text: r.ok ? 'Streamlabs eingerichtet' : 'Streamlabs einrichten: ' + r.fehler });
      return json(res, 200, r);
    }
    if (p === '/api/obs' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}'), altObs = (saved.obs?.host || '') + ':' + (saved.obs?.port || 4455);
      { const hn = String(b.host || '').trim(), pt = b.port === undefined || b.port === '' ? 1 : Number(b.port); if ((hn && !/^[A-Za-z0-9._-]{1,100}$/.test(hn)) || !Number.isInteger(pt) || pt < 1 || pt > 65535) return json(res, 400, { fehler: 'Adresse oder Port stimmt nicht. Bei „Adresse“ nur die IP-Adresse oder den Namen des PCs eintragen, z. B. 127.0.0.1, ohne http:// und ohne Port.' }); }
      const app = b.app === 'streamlabs' ? 'streamlabs' : 'obs', altApp = saved.obs.app === 'streamlabs' ? 'streamlabs' : 'obs';
      const wxh = v => (/^\s*\d{3,5}\s*[x×]\s*\d{3,5}\s*$/.test(String(v || '')) ? String(v).replace(/\s/g, '').replace('×', 'x') : '');
      saved.obs = { app, host: String(b.host || '').trim().slice(0, 100), port: Number(b.port) || (app === 'streamlabs' ? 59650 : 4455), an: !!b.an,
        leinwandQuer: wxh(b.leinwandQuer ?? saved.obs.leinwandQuer), leinwandHoch: wxh(b.leinwandHoch ?? saved.obs.leinwandHoch),
        szeneZocken: String(b.szeneZocken || ''), szeneParty: String(b.szeneParty || ''), folgen: b.folgen !== false, steuern: b.steuern !== false,
        quellen: Object.fromEntries(['spiel', 'drucker', 'schreibtisch', 'monitor'].map(k => [k, quellNamen((b.quellen || saved.obs.quellen || {})[k]).map(x => x.slice(0, 200)).slice(0, 8).join('\n')])),
        lage: typeof b.lage === 'boolean' ? b.lage : saved.obs.lage !== false, warten: saved.obs.warten !== false, wartenPlus: saved.obs.wartenPlus || 0, clipAuto: saved.obs.clipAuto !== false, fensterSzenen: saved.obs.fensterSzenen || {}, wahl: saved.obs.wahl || {} };
      quellenStand = {};
      // Geheimnis je Programm: OBS-Passwort bzw. Streamlabs-API-Token. Neue Adresse ohne neues Geheimnis → altes verwerfen (kein Abfluss an fremde Adresse)
      const gk = app === 'streamlabs' ? 'slToken' : 'obsPasswort';
      if (!(typeof b.passwort === 'string' && b.passwort) && secret[gk] && (altObs !== saved.obs.host + ':' + saved.obs.port || altApp !== app)) { delete secret[gk]; writeJson(SECRET_FILE, secret); }
      if (typeof b.passwort === 'string' && b.passwort) { secret[gk] = b.passwort.trim().slice(0, 500); writeJson(SECRET_FILE, secret); }
      if (b.passwortLoeschen) { delete secret[gk]; writeJson(SECRET_FILE, secret); }
      saveSettings(); obsConnect(); return json(res, 200, { ok: true });
    }
    // ---------- Hue ----------
    if (p === '/api/geschenke' && req.method === 'GET') return json(res, 200, { geschenke: geschenkListe() });
    if (p === '/api/geschenke/vergessen' && req.method === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); delete saved.geschenke[geschenkKey(b.name)]; saveSettings(); return json(res, 200, { geschenke: geschenkListe() }); }
    if (p === '/api/hue/anim' && req.method === 'POST') { const b = JSON.parse((await body(req, 2000)).toString() || '{}'); if (typeof b.id === 'string') hueAnimation(b.id.slice(0, 60), { alert: String(b.alert || '').slice(0, 60), gruppe: String(b.gruppe || '').slice(0, 20), muenzen: Number(b.muenzen) || 0 }); return json(res, 200, { ok: true }); }
    if (p === '/api/hue/suchen' && req.method === 'GET') {
      try { const r = await fetch('https://discovery.meethue.com/', { signal: AbortSignal.timeout(6000) }); const d = await r.json();
        return json(res, 200, { bridges: (Array.isArray(d) ? d : []).map(x => ({ id: x.id, ip: x.internalipaddress })).filter(x => x.ip) }); }
      catch { return json(res, 200, { bridges: [], fehler: 'Automatische Suche ging nicht – IP-Adresse der Bridge bitte von Hand eintragen (steht in der Hue-App unter Einstellungen → Bridges → i).' }); }
    }
    if (p === '/api/hue/koppeln' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const ip = String(b.ip || '').trim();
      if (!/^[0-9a-zA-Z.:\-\[\]]{3,60}$/.test(ip)) return json(res, 400, { fehler: 'Ungültige Adresse' });
      try {
        const r = await fetch(`http://${ip}/api`, { method: 'POST', body: JSON.stringify({ devicetype: 'live-studio#unraid' }), signal: AbortSignal.timeout(5000) });
        const d = await r.json(); const e = Array.isArray(d) && d[0];
        if (e && e.success && e.success.username) { secret.hueUser = e.success.username; writeJson(SECRET_FILE, secret); saved.hue.ip = ip; saveSettings(); await hueLampenLaden(); return json(res, 200, { ok: true, hue: hueOeffentlich() }); }
        if (e && e.error && e.error.type === 101) return json(res, 409, { fehler: 'Bitte zuerst den runden Knopf oben auf der Hue Bridge drücken und dann innerhalb von 30 Sekunden auf „Koppeln“.' });
        return json(res, 502, { fehler: 'Bridge meldet: ' + ((e && e.error && e.error.description) || 'unbekannte Antwort') });
      } catch { return json(res, 502, { fehler: 'Keine Hue Bridge unter ' + ip + ' erreichbar (gleiches Netz? richtige IP?)' }); }
    }
    if (p === '/api/hue/lampen' && req.method === 'GET') { await hueLampenLaden(); return json(res, 200, { hue: hueOeffentlich() }); }
    if (p === '/api/hue' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      const vorher = hueBereit(), h = saved.hue;
      if (typeof b.an === 'boolean') h.an = b.an;
      if (typeof b.live === 'boolean') h.live = b.live;
      if (Array.isArray(b.lampen)) h.lampen = b.lampen.map(String).filter(x => /^\w{1,40}$/.test(x)).slice(0, 20);
      for (const k of ['helligkeit', 'uebergang']) if (b[k] !== undefined) h[k] = Math.max(k === 'helligkeit' ? 5 : 0, Math.min(k === 'helligkeit' ? 100 : 30, Number(b[k]) || 0));
      for (const k of ['alerts', 'likes', 'szenen']) if (typeof b[k] === 'boolean') h[k] = b[k];
      // Effekt-Einstellungen prüfen: nur bekannte Effekte, Farben #rrggbb, Zahlen im Rahmen
      const effektOk = (v, alt = {}) => { const o = { ...alt };
        if (HUE_EFFEKTE.some(e => e[0] === v.effekt)) o.effekt = v.effekt;
        for (const k of ['farbe1', 'farbe2']) if (typeof v[k] === 'string' && /^#[0-9a-f]{6}$/i.test(v[k])) o[k] = v[k].toLowerCase();
        if (v.dauer !== undefined) o.dauer = Math.max(0, Math.min(60, Number(v.dauer) || 0));
        if (v.hell !== undefined) o.hell = Math.max(5, Math.min(100, Number(v.hell) || 100));
        if (typeof v.blitz === 'boolean') o.blitz = v.blitz; return o; };
      if (b.grund && typeof b.grund === 'object') for (const m of ['party', 'zocken']) if (b.grund[m] && typeof b.grund[m] === 'object') { const g = (h.grund.alle ||= {}); g[m] = effektOk(b.grund[m], g[m]); }
      if (b.effekte && typeof b.effekte === 'object') for (const [k, v] of Object.entries(b.effekte)) if (HUE_KAT.some(x => x[0] === k) && v && typeof v === 'object') h.effekte[k] = effektOk(v, h.effekte[k]);
      if (b.effekteZurueck) { h.effekte = {}; h.grund.alle = {}; }
      if (b.spots && typeof b.spots === 'object') for (const [id, v] of Object.entries(b.spots)) if (/^\w{1,40}$/.test(id) && v) {
        const o = h.spots[id] ||= {}; if (['links', 'rechts', 'mitte'].includes(v.seite)) o.seite = v.seite; if (v.hell !== undefined) o.hell = Math.max(5, Math.min(100, Number(v.hell) || 100)); }
      if (b.entkoppeln) { await hueUmschalten(vorher); delete secret.hueUser; writeJson(SECRET_FILE, secret); h.an = false; h.lampen = []; hue.lampen = []; hue.status = 'aus'; }
      saveSettings();
      if (!b.entkoppeln) { if (vorher !== hueBereit()) await hueUmschalten(vorher); else if (hueBereit()) hueRuhe(); }
      hueStatus(); return json(res, 200, { ok: true, hue: hueOeffentlich() });
    }
    if (p === '/api/hue/test' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      if (!hueBereit()) return json(res, 409, { fehler: 'Hue ist aus oder keine Lampe gewählt' });
      if (b.spiel) { const sp = saved.spiele.find(x => x.id === b.spiel); if (!sp) return json(res, 404, { fehler: 'Spiel unbekannt' });
        const def = { ...hueSpielLicht(sp), ...(b.licht && typeof b.licht === 'object' ? b.licht : {}) };
        hueAlert = { def, start: Date.now(), bis: Date.now() + 6000, spur: null, blitz: false, kat: 'test' }; hueGesendet = {}; hueTick(); return json(res, 200, { ok: true }); }
      if (b.kat && HUE_KAT.some(x => x[0] === b.kat)) {
        if (b.kat.startsWith('a-')) { hueSzene = b.kat.slice(2); hueRuhe(); setTimeout(() => { if (hueSzene === b.kat.slice(2)) { hueSzene = null; hueRuhe(); } }, 6000); }   // Ansage 6 s vorführen
        else hueStarteEffekt(b.kat, String(b.anim || { 'g-klein': 'rose', 'g-mittel': 'handherzen', 'g-gross': 'galaxie', 'g-episch': 'loewe', 'tw-sub': 'tw-sub', 'tw-bits': 'tw-bits-mittel', 'tw-hype': 'tw-hypetrain-start', 'tw-raid': 'tw-raid', 'yt-abo': 'yt-abo', 'yt-mitglied': 'yt-mitglied', 'yt-superchat': 'yt-sc-mittel', knopf: 'konfetti' }[b.kat] || ''));
      } else if (b.anim) { hueLetzteAnim = { id: '', at: 0 }; hueAnimation(String(b.anim), { alert: 'tiktok-gift', muenzen: 1000 }); }
      else if (b.farbe && /^#[0-9a-f]{6}$/i.test(b.farbe)) hueStarteEffekt('likes', null, 2500);
      return json(res, 200, { ok: true });
    }
    if (p === '/api/tts' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      try { return json(res, 200, { ok: true, ...await sprich(b.text, b.art) }); } catch (e) { return json(res, e.code || 500, { fehler: e.message }); }
    }
    if (p === '/api/tts/einstellungen' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      elPauseBis = 0; if (typeof b.lokal === 'boolean') saved.tts.lokal = b.lokal;
      if (typeof b.schluessel === 'string' && b.schluessel.trim()) { secret.elevenlabsKey = b.schluessel.replace(/[\s"'`]/g, ''); writeJson(SECRET_FILE, secret); }
      if (b.schluesselLoeschen) { delete secret.elevenlabsKey; writeJson(SECRET_FILE, secret); }
      for (const k of ['stimme', 'stimmeName', 'modell']) if (typeof b[k] === 'string') saved.tts[k] = b[k].slice(0, 100);
      for (const k of ['stabil', 'aehnlich']) if (b[k] !== undefined) saved.tts[k] = Math.max(0, Math.min(100, Number(b[k]) || 0));
      saveSettings(); return json(res, 200, { ok: true });
    }
    if (p === '/api/tts/stimmen' && req.method === 'GET') {
      if (!secret.elevenlabsKey) return json(res, 409, { fehler: 'Erst den ElevenLabs-Schlüssel speichern' });
      try {
        const r = await fetch(TTS_BASE + '/v1/voices', { headers: { 'xi-api-key': secret.elevenlabsKey }, signal: AbortSignal.timeout(15000) });
        if (!r.ok) return json(res, 502, { fehler: await elFehler(r) });
        const d = await r.json();
        return json(res, 200, { stimmen: (d.voices || []).map(v => ({ id: v.voice_id, name: v.name, art: v.category || '', sprache: (v.labels && (v.labels.language || v.labels.accent)) || '', probe: v.preview_url || '' })) });
      } catch (e) { return json(res, 502, { fehler: 'ElevenLabs nicht erreichbar' }); }
    }
    if (p.startsWith('/tts/') && /^\/tts\/[0-9a-f]{32}\.(mp3|wav)$/.test(p)) { const f = path.join(TTS_DIR, path.basename(p)); return fs.existsSync(f) ? sendFile(req, res, f) : json(res, 404, {}); }
    if (p === '/api/live' && req.method === 'GET') return json(res, 200, { chat: chatLog, letzte, bonAb: saved.bonLeer || 0, rad: radInfo(), gaeste: gaesteInfo(), zuschauer: zuschauerInfo() });
    if (p === '/api/top' && req.method === 'GET') return json(res, 200, { liste: topListe(Number(settingsFor('vorne').abspannAnzahl) || 10), erster: saved.chatTag.erster || '' });
    if (p === '/api/ziel' && req.method === 'GET') return json(res, 200, zielInfo());
    if (p === '/api/ziel' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      if (b.aktion === 'reset') { saved.ziel.werte = {}; saved.ziel.stufen = {}; saved.ziel.letzt = Date.now(); saveSettings(); broadcast('ziel', zielInfo(), ['vorne', 'aktion', 'studio']); remember({ art: 'aktion', quelle: 'knopf', text: 'Tagesziel zurückgesetzt' }); }
      else if (b.aktion === 'plus') { const l = zielCfgs(b.format === 'quer' ? 'quer' : 'hoch'), c = l[Number(b.nr)] || l[0]; zielAddieren({ [c.art]: Math.max(1, Math.round(c.schritt / 10)) }); }
      else return json(res, 400, { fehler: 'aktion fehlt' });
      return json(res, 200, zielInfo());
    }
    if (p === '/api/musik' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      setMusik({ titel: b.titel, lautstaerke: b.lautstaerke, reihenfolge: b.reihenfolge, weiter: b.weiter, atmoAn: typeof b.atmoAn === 'boolean' ? b.atmoAn : undefined, atmoLautstaerke: b.atmoLautstaerke, schritt: b.schritt }, 'knopf');
      return json(res, 200, { ok: true, musik: musikInfo() });
    }
    if (p === '/api/spiele' && req.method === 'POST') {
      const b = JSON.parse((await body(req)).toString() || '{}');
      if (b.eintrag && typeof b.eintrag === 'object' && !b.spiele) {   // nur einen Hintergrund ändern: zwei offene Studios überschreiben sich so nicht die ganze Liste
        const x = saved.spiele.find(y => y.id === b.eintrag.id); if (!x) return json(res, 404, { fehler: 'Diesen Hintergrund gibt es nicht mehr. Bitte die Seite neu laden.' });
        b.spiele = saved.spiele.map(y => (y === x ? { ...y, ...b.eintrag } : y)); }
      if (!Array.isArray(b.spiele)) return json(res, 400, { fehler: 'ungültig' });
      vorAenderung('spiele' + ((b.eintrag || {}).id || ''));
      if (Array.isArray(b.kategorien) && b.kategorien.length) {
        const ids = new Set();
        saved.kategorien = b.kategorien.slice(0, 20).map(k => { let id = String(k.id || k.name || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'kat';
          while (ids.has(id)) id += '-2'; ids.add(id); return { id, name: String(k.name || id).slice(0, 40), ico: String(k.ico || '').slice(0, 8) }; });
      }
      saved.spiele = b.spiele.slice(0, 50).map(x => ({ id: String(x.id || crypto.randomBytes(4).toString('hex')).replace(/[^a-z0-9-]/gi, '').slice(0, 40) || crypto.randomBytes(4).toString('hex'),
        name: String(x.name || 'Spiel').slice(0, 60), video: String(x.video || '').slice(0, 300), videoQuer: String(x.videoQuer || '').slice(0, 300), szene: String(x.szene || '').slice(0, 200), musik: MUSIK.some(m => m.id === x.musik) ? x.musik : '',
        kategorie: saved.kategorien.some(k => k.id === x.kategorie) ? x.kategorie : 'spiele', ohneFenster: !!x.ohneFenster, ...(typeof x.wandMonitor === 'boolean' ? { wandMonitor: x.wandMonitor } : {}), atmo: String(x.atmo || '').slice(0, 300), jingle: String(x.jingle || '').slice(0, 300), titel: kurz(x.titel, 140), twSpiel: x.twSpiel && /^\d{1,20}$/.test(String(x.twSpiel.id)) ? { id: String(x.twSpiel.id), name: kurz(x.twSpiel.name, 100) } : null, ...(x.licht && typeof x.licht === 'object' && HUE_EFFEKTE.some(e => e[0] === x.licht.effekt) ? { licht: { effekt: x.licht.effekt, farbe1: /^#[0-9a-f]{6}$/i.test(x.licht.farbe1) ? x.licht.farbe1 : '#ff3d7f', farbe2: /^#[0-9a-f]{6}$/i.test(x.licht.farbe2) ? x.licht.farbe2 : '#7c4dff', hell: Math.max(5, Math.min(100, Number(x.licht.hell) || 100)) } } : {}), start: String(x.start || '').slice(0, 160), ende: String(x.ende || '').slice(0, 160) }));
      if (!saved.spiele.some(x => x.id === saved.spiel)) saved.spiel = '';
      saveSettings(); broadcast('spiele', { spiele: saved.spiele, kategorien: saved.kategorien }); hueRuhe();
      if (saved.modus === 'zocken') broadcast('modus', { modus: saved.modus, spiel: spielInfo() });
      return json(res, 200, { ok: true, spiele: saved.spiele, kategorien: saved.kategorien, rueck: undoListe()[0] || null });
    }
    if (p.startsWith('/api/upload-spiel/') && req.method === 'POST') {
      const [, , , id, key] = p.split('/');
      const name = String(url.searchParams.get('name') || ''); const ext = path.extname(name).toLowerCase();
      const sp = saved.spiele.find(x => x.id === id);
      if (!sp || !['video', 'videoQuer', 'atmo'].includes(key) || !(key === 'atmo' ? /^\.(mp3|ogg|wav)$/i : /^\.(mp4|webm)$/i).test(ext)) return json(res, 400, { fehler: 'Spiel oder Dateityp ungültig' });
      const war = saved.profil, data = await body(req, 300e6); if (war !== saved.profil) return json(res, 409, { profil: true, fehler: 'Während des Hochladens wurde das Profil umgeschaltet. Bitte im richtigen Profil noch einmal hochladen.' });
      const file = `spiel-${id}-${key}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(UPLOADS, file), data);
      vorAenderung('upload:' + file, 'Datei ausgetauscht'); weglegen(sp[key]);
      sp[key] = '/uploads/' + file; saveSettings();
      if (saved.modus === 'zocken' && saved.spiel === id) broadcast('modus', { modus: saved.modus, spiel: spielInfo() });
      return json(res, 200, { ok: true, adresse: sp[key] });
    }
    if (p.startsWith('/api/upload/') && req.method === 'POST') {
      const [, , , bereich, key] = p.split('/');
      const name = String(url.searchParams.get('name') || '');
      const ext = path.extname(name).toLowerCase();
      if (!['vorne', 'hinten'].includes(bereich) || !(key in defaultsFor(saved.profil, bereich)) || !UPLOAD_EXT.test(ext)) return json(res, 400, { fehler: 'Feld oder Dateityp ungültig' });
      const war = saved.profil, data = await body(req, 300e6); if (war !== saved.profil) return json(res, 409, { profil: true, fehler: 'Während des Hochladens wurde das Profil umgeschaltet. Bitte im richtigen Profil noch einmal hochladen.' });
      const file = `${bereich}-${key}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(UPLOADS, file), data);
      vorAenderung('upload:' + file, 'Datei ausgetauscht'); const zp = zielProfil(bereich, key)[bereich], old = zp[key];
      zp[key] = '/uploads/' + file; saveSettings();
      weglegen(old);
      broadcast('settings', { bereich, werte: settingsFor(bereich) }, [bereich]);
      return json(res, 200, { ok: true, adresse: zp[key] });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 404, { fehler: 'unbekannt' });
    if (PAGES[p]) return sendFile(req, res, path.join(PUBLIC, PAGES[p]));
    // Tippfehler-tolerant: /Quelle/hinten_quer/ oder …-quer.html → auf die richtige Adresse umleiten
    { const n = p.toLowerCase().replace(/_/g, '-').replace(/\.html?$/, '').replace(/\/+$/, '') || '/';
      if (n !== p && PAGES[n]) { res.writeHead(302, { location: n + (url.search || '') }); return res.end(); } }
    if (/^\/quelle\//i.test(p)) {
      // Unbekannte Quellen-Adresse: sichtbare Hilfe statt leerer Seite (erscheint direkt in OBS)
      const liste = Object.keys(PAGES).filter(k => k.startsWith('/quelle/')).map(k => `<li><code>http://${htmlEsc(req.headers.host)}${k}</code></li>`).join('');
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(`<!doctype html><meta charset="utf-8"><body style="font:28px system-ui;color:#fff;background:#3a1020;padding:40px"><h1>Adresse unbekannt: ${htmlEsc(p)}</h1><p>Richtige Adressen für die Browserquelle:</p><ul>${liste}</ul></body>`);
    }
    if (p.startsWith('/uploads/')) { const f = safeJoin(UPLOADS, p.slice(9)); return f ? sendFile(req, res, f) : json(res, 400, {}); }
    { const m = p.match(/^\/sounds\/ki-([0-9a-f]{12})\.mp3$/), x = m && ki.eintrag(m[1]); if (x && x.art === 'sound' && x.datei) return sendFile(req, res, path.join(UPLOADS, path.basename(x.datei))); }   // eigener Sound-Knopf am Tablet
    const pub = safeJoin(PUBLIC, p.slice(1));
    if (pub && fs.existsSync(pub) && fs.statSync(pub).isFile()) return sendFile(req, res, pub);
    const med = safeJoin(MEDIA, p.slice(1));
    if (med) return sendFile(req, res, med);
    json(res, 404, {});
  } catch (e) { json(res, 500, { fehler: 'Interner Fehler' }); console.error(e); }
});
// Port belegt (z. B. Netzwerktyp „Host“ ohne Variable PORT, 8080 hat schon ein anderer Dienst) → auf 8120 ausweichen, damit die gewohnte Adresse weiter geht
let portVersuch = PORT;
server.on('upgrade', (req, socket) => {   // gleiche Prüfungen wie bei jeder Anfrage: Host, Herkunft, PIN
  let url; try { url = new URL(req.url, 'http://x'); } catch { return absage(socket, 400, 'Bad Request'); }
  if (!hostErlaubt(req.headers.host)) return absage(socket, 421, 'Misdirected Request');
  if (url.pathname !== '/api/events') return absage(socket, 404, 'Not Found');
  if (!req.headers.origin || fremdeHerkunft(req)) return absage(socket, 403, 'Forbidden');
  if (PIN_TOKEN && !gleich(pinCookie(req), PIN_TOKEN)) return absage(socket, 401, 'Unauthorized');
  const res = annehmen(req, socket); if (res) ereignisse(url, res, socket);
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && process.env.LS_FEST === '1') { console.error(`Port ${PORT} ist belegt`); process.exit(5); }
  if (e.code === 'EADDRINUSE' && portVersuch !== 8120) { console.log(`Port ${portVersuch} ist belegt – weiche auf 8120 aus`); portVersuch = 8120; setTimeout(() => server.listen(8120), 200); return; }
  console.error('Server-Fehler:', e.message); process.exit(1);
});
server.requestTimeout = 3600e3;   // große Sicherungen über WLAN hochladen dauert
// Probestart einer Sicherung: einmal alles berechnen, ohne Verbindungen nach außen, dann Schluss
if (PROBE) { const alles = () => { for (const f of BEREICHE) settingsFor(f); JSON.stringify([spielInfo(), musikInfo(), fensterStand(), fensterSicht(), monitorArt(), monitorListe(), zielInfo(), silvInfo(), glasInfo(), rangStand(), discordInfo(), werbungInfo(), gaesteInfo(), alarmStand(), hueOeffentlich(), clipInfo(), deckStand()]); }; alles(); for (const [id, x] of Object.entries(saved.pakete)) if (Object.hasOwn(PRESETS, id)) { auspacken(saved, x); saved.profil = id; grundstock(); alles(); } console.log('PROBE OK'); process.exit(0); }
sich.leeren(); sich.auto(); setInterval(() => sich.auto(), 3600e3).unref();
let gestartet = false;
server.listen(PORT, () => { if (gestartet) return; gestartet = true; console.log(`Live-Studio läuft auf Port ${server.address().port}`); lumiaConnect(); sb.verbinden(); tf.verbinden(); td.verbinden(); obsConnect(); if (saved.hue.ip && secret.hueUser) hueLampenLaden().then(() => { if (hueBereit()) hueRuhe(); }); });
// Windows-Fassung: Lizenz und Updates im Hintergrund. „Live“ = OBS streamt oder in den letzten 20 Minuten kam ein echtes Ereignis (LIVE Studio meldet sich nicht bei uns)
programm.starten(istLiveJetzt, () => broadcast('programm', programm.info(), ['studio']));

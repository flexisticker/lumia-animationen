// Profile: jedes hat seine eigenen Einstellungen. Das laufende Profil liegt in saved.*, ruhende als Paket in saved.pakete[<Kennung>].
// Jeder Schlüssel aus einstellungen.json steht hier genau einmal (Test: profiltest.cjs), sonst wirkt er still für alle Profile gemeinsam.
export const HOECHSTENS = 10, KORB_TAGE = 30;
// ganz im Profil
export const EIGEN = ['lagen', 'auftritt', 'szenenLagen', 'kameras', 'kamerasNeutral', 'spiele', 'kategorien', 'spieleVorgaben', 'favoriten', 'spiel', 'modus', 'letztesMitFenster', 'musik', 'atmo', 'fenster', 'spielVorher', 'monitor', 'zwang',
  'logoAus', 'ruheAus', 'fensterRegeln', 'rang', 'discord', 'werbung', 'filmWeg', 'tts', 'glas', 'ziel', 'likes', 'top', 'chatTag', 'zuMarken', 'letzte', 'monLeer', 'bonLeer', 'rad', 'anlaesse'];
// nur diese Felder im Profil, der Rest gemeinsam
export const TEILS = { hue: ['effekte', 'grund', 'helligkeit', 'uebergang', 'alerts', 'likes', 'szenen'], silvester: ['uhr'] };
// für alle Profile gemeinsam: Verbindungen, Technik, Verwaltung
export const GEMEINSAM = ['profile', 'profil', 'profilIds', 'profilStand', 'pakete', 'profilKorb', 'kanaele', 'kanalAblage', 'lumia', 'alarmquellen', 'streamerbot', 'tikfinity', 'obs', 'render', 'dienste', 'ton', 'ki', 'geschenke', 'modAus', 'modLog', 'ablauf', 'ansage',
  'einrichtung', 'neuGesehen', 'eingespielt', 'weg', 'clips', 'streamStart', 'letzterStream', 'hue', 'silvester', 'vorne', 'hinten', 'aktion', 'eigenerKanal', 'fensterAus', 'schildQuer', 'fpsAuto1',
  'kanalUebernahme1', 'kanalUebernahmeGespeichert', 'kanalUebernahmeListe', 'kanalUebernahmeSicherung'];
const kopie = x => (x === undefined ? undefined : structuredClone(x));
/** Alles, was zum laufenden Profil gehört, als Paket */
export function packen(s) {
  const p = {}; for (const k of EIGEN) if (s[k] !== undefined) p[k] = kopie(s[k]);
  for (const [o, felder] of Object.entries(TEILS)) if (s[o]) { p[o] = {}; for (const f of felder) if (s[o][f] !== undefined) p[o][f] = kopie(s[o][f]); }
  return p;
}
/** Paket zum laufenden Profil machen; was fehlt, wird entfernt und danach vom Aufrufer mit den Vorgaben gefüllt */
export function auspacken(s, p) {
  for (const k of EIGEN) if (p[k] === undefined) delete s[k]; else s[k] = kopie(p[k]);
  for (const [o, felder] of Object.entries(TEILS)) { s[o] ||= {}; for (const f of felder) if ((p[o] || {})[f] === undefined) delete s[o][f]; else s[o][f] = kopie(p[o][f]); }
}
/** Zählerstände des Streams weglassen (Duplikat fängt bei null an) */
export function ohneZaehler(p) { const q = kopie(p); for (const k of ['likes', 'top', 'chatTag', 'zuMarken', 'letzte', 'monLeer', 'bonLeer', 'rad', 'werbung']) delete q[k];
  if (q.ziel) q.ziel = { werte: {}, stufen: {}, letzt: 0, aus: q.ziel.aus ?? null }; if (q.glas) q.glas = { an: !!q.glas.an }; return q; }
/** Namen in Texten ersetzen (Umbenennen, Duplizieren), nur in Feldern mit Kanal-Texten */
export function nameErsetzen(werte, alt, neu, istText) { for (const [k, v] of Object.entries(werte || {})) if (istText(k) && k !== 'logoBild' && typeof v === 'string' && alt) werte[k] = v.replaceAll(alt, () => neu); }

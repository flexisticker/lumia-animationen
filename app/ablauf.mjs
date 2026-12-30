// Regie: laufende Ansage, Zustand des Streams, Mikrofone und der Ablauf „Stream beginnen/beenden“ (reine Rechenlogik, der Server führt aus).
import crypto from 'node:crypto';

// ---------- Ansagen, die stehen bleiben, bis man sie beendet ----------
export const ANSAGEN = { start: 'Startet gleich', pause: 'Kurze Pause', gleich: 'Gleich weiter', ende: 'Danke & Tschüss', brb: 'BRB', technik: 'Technik-Störung' };
const HOECHSTENS = 12 * 3600e3;   // ältere Ansagen gehören zu einem früheren Stream
export const ansageLaden = (a, jetzt = Date.now()) => (a && Object.hasOwn(ANSAGEN, a.id) && Number(a.seit) > jetzt - HOECHSTENS && a.seit <= jetzt + 60000 ? { id: a.id, seit: Number(a.seit), bis: Number(a.bis) || 0 } : null);
/** Neue Ansage aus einem Knopfdruck. Dieselbe noch einmal = beenden, zwei Tipper in 0,7 s = einer. */
export function ansageTippen(alt, id, minuten, jetzt = Date.now()) {
  if (!Object.hasOwn(ANSAGEN, id)) return { neu: null, zeigen: id };
  if (alt && alt.id === id) return jetzt - alt.seit < 700 ? { neu: alt, zeigen: '' } : { neu: null, zeigen: 'aus' };
  return { neu: { id, seit: jetzt, bis: id === 'brb' && minuten > 0 ? jetzt + minuten * 60000 : 0 }, zeigen: id };
}
/** Für die Anzeige nur Dauern, keine Uhrzeiten: Tablet, PC und Server gehen nie genau gleich */
export const ansageKurz = (a, jetzt = Date.now()) => (a ? { id: a.id, name: ANSAGEN[a.id], seit: Math.max(0, jetzt - a.seit), rest: a.bis ? Math.max(0, a.bis - jetzt) : null } : { id: '' });

// ---------- Stockt der Stream? ----------
// Zwei Messungen (alle 5 s) hintereinander schlecht = Hinweis, drei gute = weg.
export function streamBewerten(z, neu) {
  const d = (k, von) => (von && Number.isFinite(neu[k]) && Number.isFinite(von[k]) ? Math.max(0, neu[k] - von[k]) : 0), alt = z.alt;
  const teil = (weg, ges) => { const g = d(ges, alt); return g > 0 ? d(weg, alt) / g : 0; };
  let was = '';
  if (neu.verbindetNeu) was = 'netz'; else if (neu.stau > .35 || teil('netzWeg', 'netzGesamt') > .02) was = 'netz'; else if (teil('bildWeg', 'bildGesamt') > .03) was = 'grafik'; else if (teil('codeWeg', 'codeGesamt') > .03) was = 'pc';
  const schlecht = was ? (z.schlecht || 0) + 1 : 0, gut = was ? 0 : (z.gut || 0) + 1;
  const warnung = schlecht >= 2 || (was && neu.verbindetNeu) ? was : gut >= 3 ? '' : z.warnung || '';
  return { alt: neu, schlecht, gut, warnung };
}
export const STREAM_TEXT = { netz: 'Der Stream stockt: Dein Internet kommt beim Hochladen nicht mit.', grafik: 'Der Stream stockt: Die Grafikkarte im PC ist überlastet.', pc: 'Der Stream stockt: Der PC kommt beim Umrechnen nicht mit.' };

// ---------- Freigabe für „Stream starten/beenden“: einmal gültig, 20 Sekunden, nur für diese eine Sache ----------
export function freigaben(gilt = 20000) {
  let f = null; const hash = t => crypto.createHash('sha256').update(String(t)).digest();
  return {
    geben(art, jetzt = Date.now()) { const code = crypto.randomBytes(24).toString('base64url'); f = { art, h: hash(code), bis: jetzt + gilt }; return code; },
    einloesen(art, code, jetzt = Date.now()) { const x = f; f = null; return !!x && x.art === art && x.bis >= jetzt && crypto.timingSafeEqual(x.h, hash(code)); },
  };
}

// ---------- Zusammenfassung nach dem Stream ----------
export function zusammenfassung({ dauerMs, werte = {}, top = [], clips = 0, zuschauer = 0 }) {
  const z = n => Math.floor(Number(n) || 0).toLocaleString('de-DE'), min = Math.max(0, Math.round(dauerMs / 60000)), p = [];
  p.push(['Dauer', min >= 60 ? Math.floor(min / 60) + ' Std. ' + (min % 60) + ' min' : min + ' min']); if (zuschauer) p.push(['Höchststand Zuschauer', z(zuschauer)]);
  for (const [k, n] of [['likes', 'Likes'], ['follower', 'Neue Follower'], ['muenzen', 'Münzen'], ['geschenke', 'Geschenke'], ['teilen', 'Geteilt'], ['tw-abos', 'Twitch-Abos'], ['tw-bits', 'Bits'], ['yt-mitglieder', 'YouTube-Mitglieder'], ['yt-superchat', 'Super Chat (€)']]) if (Math.floor(Number(werte[k]) || 0) > 0) p.push([n, z(werte[k])]);
  if (clips) p.push(['Clips', z(clips)]); return { punkte: p, top: top.slice(0, 3).map(x => ({ name: String(x.name || '').slice(0, 40), text: String(x.text || '').slice(0, 60) })) };
}

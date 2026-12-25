// Like-Stufen je Zuschauer, Community-Meilensteine und die Nummer für wechselnde Varianten (hoch- und quer-Quelle zeigen dieselbe).
// Reine Rechenlogik ohne Netz: der Server reicht Ereignisse und Einstellungen herein und verteilt das Ergebnis.
import crypto from 'node:crypto';
export const LIKE_STUFEN = [100, 250, 500, 1000, 2000, 5000, 7500, 10000, 12500, 15000, 17500, 20000];
const z = x => { const n = Number(x); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; };

// „100 = herz, konfetti“ je Zeile → [100, …] aufsteigend; leer/unlesbar = Standard
export function stufenAus(text) {
  const l = [...new Set(String(text || '').split('\n').map(x => z(x.split('=')[0].replace(/[.\s]/g, ''))).filter(Boolean))].sort((a, b) => a - b).slice(0, 40);
  return l.length ? l : LIKE_STUFEN;
}
export const leererLikeStand = () => ({ letzt: 0, nutzer: {}, gesamt: 0, gesamtStufe: null, kumulativ: false });

/** Zählt ein tiktok-like. Lumia nennt userLikeCount und amount; ob das Päckchen oder schon die Summe je Person ist, steht nicht in der Doku.
 *  Ein Päckchen hat nie mehr als ein paar Dutzend Likes → ab einem Wert über 200 gilt er als Summe (gemerkt in stand.kumulativ).
 *  Rückgabe {neu, summe, stufe} – stufe = höchste neu erreichte Stufe oder 0 (mehrere auf einmal → nur die höchste). */
export function likeZaehlen(stand, s, wert, stufen, jetzt = Date.now()) {
  const name = String(s.username || s.displayname || '').normalize('NFKC').slice(0, 40).trim();
  const T = z(s.totalLikeCount), A = z(s.amount) === T && T > 200 ? 0 : z(s.amount) || z(s.likeCount) || z(wert), U = z(s.userLikeCount);
  const k = name.toLowerCase(), alt = (k && Object.hasOwn(stand.nutzer, k) && stand.nutzer[k]) || { summe: 0, stufe: 0 };
  const summenWert = U && U !== A ? Math.max(U, A) : (U || A);
  if (summenWert > 200) stand.kumulativ = true;
  const paket = Math.min(200, A || (U && !stand.kumulativ ? U : 0) || 1);
  const summe = stand.kumulativ && summenWert ? Math.max(alt.summe, summenWert) : alt.summe + paket;
  const neu = Math.max(1, Math.min(200, stand.kumulativ ? summe - alt.summe || 1 : paket));
  stand.letzt = jetzt; stand.gesamt = Math.max(stand.gesamt + neu, T);
  if (!k) return { neu, summe: 0, stufe: 0, name: '' };
  const erreicht = stufen.filter(x => x <= summe).pop() || 0, stufe = erreicht > alt.stufe ? erreicht : 0;
  stand.nutzer[k] = { summe, stufe: Math.max(alt.stufe, erreicht) };
  const keys = Object.keys(stand.nutzer);
  if (keys.length > 5000) for (const x of keys.sort((a, b) => stand.nutzer[a].summe - stand.nutzer[b].summe).slice(0, 500)) if (x !== k) delete stand.nutzer[x];
  return { neu, summe, stufe, name };
}
/** Community-Meilenstein: alle `schritt` Likes zusammen. Beim ersten Wert eines Lives nur merken (Programm spät gestartet), nicht nachfeiern. */
export function communityPruefen(stand, schritt) {
  schritt = Math.max(100, z(schritt) || 10000);
  const n = Math.floor(stand.gesamt / schritt);
  if (stand.schritt !== schritt || stand.gesamtStufe === null || stand.gesamtStufe === undefined) { stand.schritt = schritt; stand.gesamtStufe = n; return 0; }
  if (n <= stand.gesamtStufe) return 0;
  stand.gesamtStufe = n; return n * schritt;
}

// Fortlaufende Nummer je Alarm-Art: Quelle nimmt Variante nr % Anzahl → ab 2 Varianten nie zweimal dieselbe hintereinander
const nummern = new Map();
export function variantenNr(a) {
  const s = a.extraSettings || {}, bits = z(s.amount);
  const k = [a.alert, String(s.giftName || '').toLowerCase().slice(0, 60), s.stufe || '', /bits|superchat/i.test(a.alert) ? String(bits).length : ''].join('|');
  if (!nummern.has(k)) { if (nummern.size > 1000) nummern.delete(nummern.keys().next().value); nummern.set(k, crypto.randomInt(0, 5040)); }
  const n = nummern.get(k) + 1; nummern.set(k, n); return n;
}

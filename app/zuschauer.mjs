// Aktuelle Zuschauerzahl je Kanal + gesamt aus Lumia. Reine Leseabfrage: es gibt genau EINE erlaubte Nachricht (Wert einer Variable aus der festen Liste unten),
// nie Befehle, Chat oder Alarme. Läuft nur, wenn Michael den Schalter `zuschauerAn` umlegt (Standard aus).
export const KANAELE = ['tiktok', 'twitch', 'youtube', 'kick'];
const ERLAUBT = new Set(KANAELE.flatMap(k => [k + '_live', k + '_current_viewer_count']));
export const zahl = x => { if (typeof x === 'number') return Number.isFinite(x) && x >= 0 ? Math.floor(x) : null; const t = String(x ?? '').trim(); return /^\d{1,3}([.,]\d{3})+$/.test(t) ? Number(t.replace(/[.,]/g, '')) : /^\d{1,9}$/.test(t) ? Number(t) : null; };
const wahr = x => (x === true || x === 1 || /^(true|1)$/i.test(String(x))) ? true : (x === false || x === 0 || /^(false|0)$/i.test(String(x))) ? false : null;
/** werte = {variable: Wert} → {gesamt, kanaele: [{plattform, zahl}]}. Nur Kanäle, die live sind: Lumia behält nach dem Stream evtl. die letzte Zahl. */
export function auswerten(werte) {
  const kanaele = [];
  for (const k of KANAELE) { const live = wahr(werte[k + '_live']), n = zahl(werte[k + '_current_viewer_count']); if (live === true || (live === null && n)) kanaele.push({ plattform: k, zahl: n }); }
  const da = kanaele.filter(x => x.zahl !== null); return { gesamt: da.length ? da.reduce((s, x) => s + x.zahl, 0) : null, kanaele };
}
async function lesen({ host, port, token }, name) {
  if (!ERLAUBT.has(name)) throw new Error('nicht erlaubt');
  const r = await fetch(`http://${host}:${Number(port) || 39231}/api/send`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(4000),
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ type: 'get-variable-value', params: { name } }) });
  if (!r.ok) throw Object.assign(new Error('http'), { status: r.status });
  const j = await r.json(); return j && typeof j === 'object' ? j.message ?? null : null;
}
/** Alle Kanäle abfragen → Auswertung oder Fehler (Text für die Anzeige, ohne Interna) */
export async function abfragen(lumia) {
  const namen = [...ERLAUBT], l = await Promise.allSettled(namen.map(n => lesen(lumia, n))), gut = l.filter(x => x.status === 'fulfilled');
  if (!gut.length) { const s = l[0].reason && l[0].reason.status; throw new Error(s === 401 || s === 403 ? 'Lumia lehnt den API-Schlüssel ab' : s ? 'Lumia kennt die Abfrage nicht (Lumia aktualisieren?)' : 'Lumia antwortet nicht'); }
  return auswerten(Object.fromEntries(namen.map((n, i) => [n, l[i].status === 'fulfilled' ? l[i].value : null])));
}

// ---------- Marken: „mehr als 10 / 25 / 50 / 100 Zuschauer“, je Kanal und für alle zusammen ----------
export const MARKEN = [10, 25, 50, 100];
export function markenAus(text) {   // „10 = konfetti, applaus“ je Zeile → [10, …] aufsteigend, leer/unlesbar = Standard
  const l = [...new Set(String(text || '').split('\n').map(x => Number(x.split('=')[0].replace(/[.\s]/g, ''))).filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b).slice(0, 20);
  return l.length ? l : MARKEN;
}
export const leererMarkenStand = () => ({ letzt: 0, erreicht: {} });
/** Welche Marken wurden gerade neu überschritten? Jede zählt je Kanal nur einmal im Stream (Zuschauerzahlen schwanken), mehrere auf einmal → nur die höchste.
 *  „gesamt“ wird nur gefeiert, wenn mindestens zwei Kanäle live sind – sonst wäre es dieselbe Zahl wie beim Kanal und liefe doppelt. */
export function markenPruefen(stand, ansicht, marken, jetzt = Date.now()) {
  if (!ansicht || !ansicht.kanaele.length) return [];
  stand.letzt = jetzt; const neu = [], mehrere = ansicht.kanaele.filter(k => k.zahl).length > 1;
  for (const [kanal, n] of [...ansicht.kanaele.map(k => [k.plattform, k.zahl]), ['gesamt', ansicht.gesamt]]) {
    if (n === null) continue; const m = marken.filter(x => n > x).pop() || 0;
    if (m > (stand.erreicht[kanal] || 0)) { stand.erreicht[kanal] = m; if (kanal !== 'gesamt' || mehrere) neu.push({ kanal, marke: m, zahl: n }); }
  }
  return neu;
}

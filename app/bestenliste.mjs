// Bestenliste über längere Zeit: je Tag und insgesamt, was jede Person geschickt hat. Reine Rechenlogik; Datei /data/bestenliste.json (server.mjs, topEintrag).
export const ZEITEN = { stream: '', heute: 'heute', '7': 'letzte 7 Tage', '30': 'letzte 30 Tage', monat: 'diesen Monat', gesamt: 'insgesamt' };
const TAGE = 31, JE_TAG = 3000, GESAMT = 10000, NICHT = new Set(['name', 'plattform', 'bild', 'z']);
// Kalendertag in Deutschland, egal in welcher Zeitzone der Container läuft
const FMT = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
export const tagVon = ms => FMT.format(new Date(ms));
const vorTagen = (tag, n) => new Date(Date.parse(tag + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const objekt = x => !!x && typeof x === 'object' && !Array.isArray(x);
/** Gespeicherten Stand prüfen; Unbrauchbares fällt weg */
export function laden(x) {
  const s = { tage: {}, gesamt: {} }, personen = o => Object.fromEntries(Object.entries(objekt(o) ? o : {}).filter(([k, u]) => k.includes(':') && objekt(u) && typeof u.name === 'string'));
  if (objekt(x)) { for (const [t, o] of Object.entries(objekt(x.tage) ? x.tage : {})) if (/^\d{4}-\d\d-\d\d$/.test(t)) s.tage[t] = personen(o); s.gesamt = personen(x.gesamt); }
  return s;
}
function dazu(ziel, k, u, add) { const z = ziel[k] ||= { name: u.name, plattform: u.plattform }; z.name = u.name; if (u.bild) z.bild = u.bild; for (const [x, v] of Object.entries(add)) if (!NICHT.has(x) && Number.isFinite(v)) z[x] = (z[x] || 0) + v; return z; }
function kappen(o, max) { const k = Object.keys(o); if (k.length > max) for (const x of k.sort((a, b) => (o[a].punkte || 0) - (o[b].punkte || 0)).slice(0, Math.ceil(max / 20))) delete o[x]; }
/** add = was neu dazukommt, z. B. { muenzen: 5, punkte: 5 } */
export function eintragen(s, k, u, add, jetzt = Date.now()) {
  const tag = tagVon(jetzt); if (!s.tage[tag]) { s.tage[tag] = {}; aufraeumen(s, jetzt); }
  dazu(s.tage[tag], k, u, add); dazu(s.gesamt, k, u, add).z = tag; kappen(s.tage[tag], JE_TAG); kappen(s.gesamt, GESAMT);
}
/** Tage älter als ein Monat und Personen, die ein Jahr nichts mehr geschickt haben, vergessen */
export function aufraeumen(s, jetzt = Date.now()) {
  const tag = tagVon(jetzt), alt = vorTagen(tag, TAGE), jahr = vorTagen(tag, 365);
  for (const t of Object.keys(s.tage)) if (t < alt) delete s.tage[t]; for (const [k, u] of Object.entries(s.gesamt)) if (!u.z || u.z < jahr) delete s.gesamt[k];
}
/** Personen mit ihren Summen im gewählten Zeitraum */
export function zeitraum(s, zeit, jetzt = Date.now()) {
  if (zeit === 'gesamt') return Object.values(s.gesamt);
  const heute = tagVon(jetzt), ab = zeit === 'monat' ? heute.slice(0, 8) + '01' : zeit === 'heute' ? heute : vorTagen(heute, (Number(zeit) || 1) - 1), r = {};
  for (const t of Object.keys(s.tage).sort()) if (t >= ab && t <= heute) for (const [k, u] of Object.entries(s.tage[t])) dazu(r, k, u, u);
  return Object.values(r);
}

// Bildschirm-Ansicht: geprüfte Lage je Einblendung und Format. x/y = Mitte in % des Bildes, s = Größe (1 = normal), r = Drehung in Grad, b/h = Breite/Höhe in %.
export const TEILE = ['logo', 'banner', 'name', 'like', 'szene', 'chat', 'sp', 'ziel', 'wunsch', 'rad', 'tafel', 'abspann', 'silv', 'orakel', 'glas', 'top', 'discord', 'werb', 'wq'], KASTEN = ['chat', 'sp', 'ziel', 'top'], FENSTER = ['f1', 'f2', 'f3', 'mon'];
const zahl = (v, von, bis, stellen = 2) => { const n = typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? Number(Math.max(von, Math.min(bis, n)).toFixed(stellen)) : null; };
// Auftritt je Einblendung: wie sie erscheint, und bei Dauer-Einblendungen ein Takt (alle … Sekunden für … Sekunden; 0 = dauernd)
export const ARTEN = ['blenden', 'links', 'rechts', 'oben', 'unten'], TAKT = ['logo', 'banner', 'chat', 'sp', 'ziel', 'glas', 'discord', 'werb', 'wq'];
export function auftrittPruefen(id, a) {
  if (FENSTER.includes(id)) { const d = a && typeof a === 'object' ? zahl(a.dauer, .2, 5, 1) : null; return a && typeof a === 'object' && (d !== null || a.dauer === undefined) ? { art: 'blenden', alle: 0, sek: 0, ...(d ? { dauer: d } : {}) } : null; }   // Fenster und Wand-Monitor: nur das Tempo
  if (!TEILE.includes(id) || id === 'silv' || !a || typeof a !== 'object' || !ARTEN.includes(a.art)) return null; const o = { art: a.art, alle: 0, sek: 0 }, dauer = a.dauer === undefined ? undefined : zahl(a.dauer, .2, 5, 1); if (dauer === null) return null; if (dauer) o.dauer = dauer;   // Sekunden fürs Ein- und Ausblenden, ohne Angabe wie eingebaut
  if (a.alle && TAKT.includes(id)) { const alle = zahl(a.alle, 10, 300, 0), sek = zahl(a.sek, 3, 298, 0); if (alle === null || sek === null) return null; o.alle = alle; o.sek = Math.min(sek, alle - 2); }
  return o;
}
// Wand-Monitor: vier Ecken (links oben, rechts oben, links unten, rechts unten) als Abstand vom Rechteck in % seiner Breite/Höhe; das Viereck darf nicht umklappen
export function eckenPruefen(e) {
  if (!Array.isArray(e) || e.length !== 8) return null; const v = e.map(x => zahl(x, -200, 200)); if (v.includes(null)) return null;
  const p = [[v[0], v[1]], [100 + v[2], v[3]], [100 + v[6], 100 + v[7]], [v[4], 100 + v[5]]];
  return p.every((a, i) => { const b = p[(i + 1) % 4], c = p[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 300; }) ? v : null;
}
export function lagePruefen(id, l) {
  if (!l || typeof l !== 'object') return null; const x = zahl(l.x, 0, 100), y = zahl(l.y, 0, 100); if (x === null || y === null) return null;
  const o = { x, y };
  if (FENSTER.includes(id)) { const b = zahl(l.b, 3, 100), h = zahl(l.h, 3, 100); const e = id === 'mon' && l.e !== undefined ? eckenPruefen(l.e) : undefined; return b === null || h === null || e === null ? null : { ...o, b, h, ...(e ? { e } : {}), ...(typeof l.format === 'string' && /^(frei|16:9|4:3|1:1|9:16)$/.test(l.format) ? { format: l.format } : {}) }; }
  o.s = zahl(l.s, 0.2, 5, 3) ?? 1; o.r = zahl(l.r, -180, 180, 1) ?? 0;
  if (KASTEN.includes(id)) for (const [k, min] of [['b', 5], ['h', 4]]) { const v = zahl(l[k], min, 100); if (v !== null) o[k] = v; }
  return o;
}
// Alles andere an einem Fenster (Schild, Rahmen, wann zu sehen) aus der Bildschirm-Ansicht. null = Vorgabe. Unbekanntes oder Falsches → ganze Angabe abgelehnt
const F_WERT = {
  Wann: v => (['aus', 'immer', 'party', 'zocken'].includes(v) ? v : null), SchildPos: v => (['links', 'mitte', 'rechts'].includes(v) ? v : null), SchildX: v => zahl(v, -2000, 2000), SchildY: v => zahl(v, -100, 100), SchildGroesse: v => zahl(v, 30, 300),
  Schild: v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) : null), Rahmen: v => (typeof v === 'boolean' ? v : null), Rund: v => zahl(v, 0, 200, 0), ...Object.fromEntries([1, 2, 3].map(n => ['Farbe' + n, v => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null)])),
};
export const JE_FORMAT = ['Wann', 'SchildPos', 'SchildX', 'SchildY', 'SchildGroesse'];   // hochkant und quer getrennt, der Rest gilt für beide
export function fensterWerte(w) {
  if (!w || typeof w !== 'object' || Array.isArray(w) || !Object.keys(w).length) return null; const o = {};
  for (const [k, v] of Object.entries(w)) { if (!Object.hasOwn(F_WERT, k)) return null; o[k] = v === null ? null : F_WERT[k](v); if (v !== null && o[k] === null) return null; }
  return o;
}

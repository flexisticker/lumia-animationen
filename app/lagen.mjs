// Bildschirm-Ansicht: geprüfte Lage je Einblendung und Format. x/y = Mitte in % des Bildes, s = Größe (1 = normal), r = Drehung in Grad, b/h = Breite/Höhe in %.
export const TEILE = ['logo', 'banner', 'name', 'like', 'szene', 'chat', 'sp', 'ziel', 'wunsch', 'rad', 'tafel', 'abspann', 'silv', 'orakel', 'glas', 'top', 'discord'], KASTEN = ['chat', 'sp', 'ziel', 'top'], FENSTER = ['f1', 'f2', 'f3', 'mon'];
const zahl = (v, von, bis, stellen = 2) => { const n = typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? Number(Math.max(von, Math.min(bis, n)).toFixed(stellen)) : null; };
// Auftritt je Einblendung: wie sie erscheint, und bei Dauer-Einblendungen ein Takt (alle … Sekunden für … Sekunden; 0 = dauernd)
export const ARTEN = ['blenden', 'links', 'rechts', 'oben', 'unten'], TAKT = ['logo', 'banner', 'chat', 'sp', 'ziel', 'glas', 'discord'];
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

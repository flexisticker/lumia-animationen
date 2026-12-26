// Bildschirm-Ansicht: geprüfte Lage je Einblendung und Format. x/y = Mitte in % des Bildes, s = Größe (1 = normal), r = Drehung in Grad, b/h = Breite/Höhe in %.
export const TEILE = ['logo', 'banner', 'name', 'like', 'szene', 'chat', 'sp', 'ziel', 'wunsch', 'rad', 'tafel', 'abspann', 'silv', 'orakel', 'glas'], KASTEN = ['chat', 'sp', 'ziel'], FENSTER = ['f1', 'f2', 'f3', 'mon'];
const zahl = (v, von, bis, stellen = 2) => { const n = typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? Number(Math.max(von, Math.min(bis, n)).toFixed(stellen)) : null; };
export function lagePruefen(id, l) {
  if (!l || typeof l !== 'object') return null; const x = zahl(l.x, 0, 100), y = zahl(l.y, 0, 100); if (x === null || y === null) return null;
  const o = { x, y };
  if (FENSTER.includes(id)) { const b = zahl(l.b, 3, 100), h = zahl(l.h, 3, 100); return b === null || h === null ? null : { ...o, b, h, ...(typeof l.format === 'string' && /^(frei|16:9|4:3|1:1|9:16)$/.test(l.format) ? { format: l.format } : {}) }; }
  o.s = zahl(l.s, 0.2, 5, 3) ?? 1; o.r = zahl(l.r, -180, 180, 1) ?? 0;
  if (KASTEN.includes(id)) for (const [k, min] of [['b', 5], ['h', 4]]) { const v = zahl(l[k], min, 100); if (v !== null) o[k] = v; }
  return o;
}

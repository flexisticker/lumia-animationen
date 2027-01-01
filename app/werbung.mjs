// Werbung im Bild: Karte mit Text/Code/Link und Fenster für eine Werbe-Browserquelle. Je Profil und je Format einzeln, von sich aus immer aus.
const WIRT = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]{1,23}$/, HEIM = /\.(local|lan|home|internal|localhost|arpa|test|invalid|fritz\.box)$|^fritz\.box$/;
/** Nur öffentliche Internet-Adressen mit https; alles andere (Heimnetz, Zugangsdaten in der Adresse, andere Protokolle) = null */
export function adresse(text, laenge = 2000) {
  let t = String(text || '').trim(); if (!t || t.length > laenge || /[\s<>"'`\\]/.test(t)) return null; if (!/^[a-z][a-z0-9+.-]*:/i.test(t) || /^[a-z0-9.-]+:\d+(\/|$)/i.test(t)) t = 'https://' + t;
  let u; try { u = new URL(t); } catch { return null; } if (u.protocol === 'http:') u.protocol = 'https:'; if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  const w = u.hostname.toLowerCase(); return WIRT.test(w) && !HEIM.test(w) ? u : null;
}
/** Link auf der Karte: kurz zum Lesen, ganz für den QR-Code */
export function werbeLink(text) { const u = adresse(text, 300); return u ? { text: (u.hostname.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname.replace(/\/$/, ''))).slice(0, 80), link: u.href } : null; }
export const ARTEN = { werbung: 'Werbekarte', werbequelle: 'Werbe-Fenster' }, FORMATE = { hoch: 'hochkant', quer: 'quer' };
export const leer = () => ({ werbung: { hoch: false, quer: false }, werbequelle: { hoch: false, quer: false } });
/** Gespeicherten Stand säubern: nur ein ausdrückliches true schaltet ein */
export const laden = s => { const o = leer(); for (const a of Object.keys(ARTEN)) for (const f of Object.keys(FORMATE)) o[a][f] = !!(s && s[a] && s[a][f] === true); return o; };
/** Was ist je Format eingerichtet? v = Einstellungen „vorne“ */
export function inhalt(v) {
  const t = k => String(v[k] || '').trim(), link = werbeLink(v.werbLink), q = f => adresse(f === 'quer' && t('wqQUrl') ? v.wqQUrl : v.wqUrl), da = !!(t('werbTitel') || t('werbCode') || t('werbText') || link), url = f => (q(f) ? q(f).href : '');
  return { link, werbung: { hoch: da, quer: da }, url: { hoch: url('hoch'), quer: url('quer') }, werbequelle: { hoch: !!q('hoch'), quer: !!q('quer') } };
}

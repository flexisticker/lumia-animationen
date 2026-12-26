// Top 3: wer hat in diesem Stream am meisten geschickt? Reine Rechenlogik, Daten = saved.top.nutzer (server.mjs, topEintrag)
export const ARTEN = ['unterstuetzer', 'liker', 'muenzen', 'bits'];
const STANDARD = { hoch: ['unterstuetzer', 'liker'], quer: ['unterstuetzer', 'bits'] };
const n = x => Number(x) || 0, z = v => Math.round(v).toLocaleString('de-DE'), mehr = (v, e, m) => z(v) + ' ' + (Math.round(v) === 1 ? e : m);
// Unterstützer = alles, was Geld kostet, plus Raids; reines Liken, Folgen und Teilen zählt hier nicht
const wertVon = { unterstuetzer: u => n(u.punkte) - n(u.likes) / 100 - 5 * n(u.follow) - 5 * n(u.teilen), liker: u => n(u.likes), muenzen: u => n(u.muenzen), bits: u => n(u.bits) };
const texte = u => [u.muenzen && mehr(u.muenzen, 'Münze', 'Münzen'), u.bits && mehr(u.bits, 'Bit', 'Bits'), u.subs && (u.plattform === 'youtube' ? mehr(u.subs, 'Mitgliedschaft', 'Mitgliedschaften') : mehr(u.subs, 'Abo', 'Abos')), u.betrag && n(u.betrag).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' € Super Chat', u.raid && 'Raid mit ' + z(u.raid), u.superfan && 'Superfan'].filter(Boolean);
const textVon = { unterstuetzer: u => texte(u).slice(0, 2).join(' + ') || 'Danke!', liker: u => mehr(u.likes, 'Like', 'Likes'), muenzen: u => mehr(u.muenzen, 'Münze', 'Münzen'), bits: u => mehr(u.bits, 'Bit', 'Bits') };
export const gewaehlt = (v, format, art) => { const w = v[(format === 'quer' ? 'topQ_' : 'top_') + art]; return typeof w === 'boolean' ? w : STANDARD[format].includes(art); };
export function rangliste(nutzer, art, anzahl = 3, plattformen = null) {
  return nutzer.map(u => ({ u, w: wertVon[art](u) })).filter(x => x.w >= .995 && (!plattformen || plattformen.includes(x.u.plattform))).sort((a, b) => b.w - a.w || String(a.u.name ?? '').localeCompare(String(b.u.name ?? '')))
    .slice(0, anzahl).map(({ u }) => ({ name: u.name, plattform: u.plattform, text: textVon[art](u), ...(u.bild ? { bild: u.bild } : {}) }));
}
export const ranglisten = (nutzer, anzahl, plattformen) => Object.fromEntries(ARTEN.map(a => [a, rangliste(nutzer, a, anzahl, plattformen)]));

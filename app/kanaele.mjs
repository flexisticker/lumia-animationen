// Namen, unter denen gestreamt wird: einer oder zwei. Eine neue Installation hat keinen – die geführte Einrichtung fragt danach.
// Der erste Name liegt immer im Profil „michamodus“ (dort stehen auch die gemeinsamen Einstellungen, der Name des Profils ist nur intern).
export const OHNE_NAME = 'Live-Studio';
export const schluessel = n => String(n || '').toLowerCase().replace(/[\s_.-]/g, '');
export const sauber = n => String(n ?? '').replace(/[\p{Cc}\p{Cf}<>|]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
export function namenPruefen(liste) {
  if (!Array.isArray(liste) || liste.length < 1 || liste.length > 2 || liste.some(n => typeof n !== 'string')) return { fehler: 'Bitte einen oder zwei Namen eintragen.' };
  const namen = liste.map(sauber);
  if (namen.some(n => !schluessel(n))) return { fehler: namen.length > 1 ? 'Bitte beide Namen eintragen.' : 'Bitte deinen Namen eintragen.' };
  if (namen.length > 1 && schluessel(namen[0]) === schluessel(namen[1])) return { fehler: 'Beide Namen sind gleich. Nutzt du nur einen, wähle „Einen Namen“.' };
  return { namen };
}
export const kennungen = namen => (namen.length > 1 ? ['michamodus', schluessel(namen[1]) === '3dbymicha' ? '3dbymicha' : 'kanal2'] : ['michamodus']);
// Texte für einen Namen, den das Programm nicht kennt: die mitgelieferten Texte mit dem neuen Namen
export const neutral = (werte, name) => Object.fromEntries(Object.entries(werte).filter(([, v]) => typeof v === 'string' && v.includes('MichaModus'))
  .map(([k, v]) => [k, v.replaceAll('Willkommen im MichaModus', () => 'Willkommen bei ' + name).replaceAll('MichaModus', () => name)]));
// Texte beim Ändern der Namen mitnehmen: gleicher Name = seine Texte, umbenannt = Texte mit neuem Namen, abgewählt = in der Ablage aufheben
export function texteUmziehen(alt, neu, texteVon, ablage) {
  const wo = n => alt.findIndex(a => schluessel(a) === schluessel(n)), frei = i => alt[i] !== undefined && !neu.some(n => schluessel(n) === schluessel(alt[i]));
  alt.forEach((n, i) => { ablage['k:' + schluessel(n)] = structuredClone(texteVon(i)); });
  return neu.map((n, i) => {
    if (wo(n) >= 0) return structuredClone(texteVon(wo(n)));
    if (Object.hasOwn(ablage, 'k:' + schluessel(n))) return structuredClone(ablage['k:' + schluessel(n)]);
    if (!frei(i)) return {};
    return Object.fromEntries(Object.entries(texteVon(i)).map(([b, o]) => [b, Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, typeof v === 'string' && k !== 'logoBild' ? v.replaceAll(alt[i], () => n) : v]))]));
  });
}

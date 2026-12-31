// Namen der Profile. Eine neue Installation hat keinen, die geführte Einrichtung fragt danach. Das erste Profil heißt intern immer „michamodus“.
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

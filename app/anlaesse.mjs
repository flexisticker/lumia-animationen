// Anlässe (Weihnachten, Silvester, später Ostern …): ist einer zu, verschwindet alles davon aus Studio, Tablet und Stream Deck.
// Neuer Anlass = ein Eintrag hier: Zeitraum (auch als Funktion des Jahres), Hintergründe, Musik, Knöpfe (Kennung oder Anfang mit *), Studio-Reiter.
export const WAHLEN = ['auto', 'an', 'aus'];
export const ANLAESSE = [
  { id: 'weihnachten', name: 'Weihnachten', ico: '🎄', von: '11-20', bis: '01-06', zeit: '20. November bis 6. Januar', looks: ['weihnachten'], musik: ['weihnachten'], reiter: ['weihnachten'],
    knoepfe: ['xmas-*', 'xa-*', 'effekt:schnee', 'ordner:weihnachten', ...['hohoho', 'schlitten', 'glocken', 'schneeball', 'geschenk', 'elfen', 'rentier', 'zauber', 'knallbonbon', 'engel', 'knusper'].map(x => 'sound:' + x)],
    text: 'Weihnachts-Hintergrund mit Musik und Kaminfeuer, Knöpfe und Geräusche, Weihnachts-Alarme, Schneefall-Knopf.' },
  { id: 'silvester', name: 'Silvester', ico: '🎆', von: '12-27', bis: '01-02', zeit: '27. Dezember bis 2. Januar', looks: ['silvester'], musik: ['silvester', 'neujahr'], reiter: ['silvester'],
    knoepfe: ['silv-*', 'silvester:*', 'sound:silv-boeller', 'sound:silv-rakete', 'sound:silv-korken', 'effekt:feuerwerk', 'orakel', 'ordner:silvester'],
    text: 'Silvester-Hintergrund mit Party-Musik, Countdown-Uhr, Mitternachtsfeier, Raketen, Orakel, Feuerwerk-Knopf.' },
];
const TAG = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
/** Liegt der Tag (deutsche Zeit, beide Enden eingeschlossen) im Zeitraum? */
export function imZeitraum(a, jetzt = Date.now()) {
  const t = TAG.format(new Date(jetzt)), tag = t.slice(5), z = f => (typeof f === 'function' ? f(Number(t.slice(0, 4))) : f), von = z(a.von), bis = z(a.bis);
  return von <= bis ? tag >= von && tag <= bis : tag >= von || tag <= bis;
}
export const wahlVon = (wahl, id) => (WAHLEN.includes((wahl || {})[id]) ? wahl[id] : 'auto');
/** Welche Anlässe sind offen? → { weihnachten: true, … } */
export const offene = (wahl, jetzt = Date.now()) => Object.fromEntries(ANLAESSE.map(a => { const w = wahlVon(wahl, a.id); return [a.id, w === 'an' || (w === 'auto' && imZeitraum(a, jetzt))]; }));
/** Was ist gerade zu? Für Tablet, Studio und Stream Deck */
export function geschlossen(offen) {
  const z = ANLAESSE.filter(a => !offen[a.id]), l = k => z.flatMap(a => a[k]); return { ids: z.map(a => a.id), looks: l('looks'), musik: l('musik'), knoepfe: l('knoepfe'), reiter: l('reiter') };
}
export const passt = (muster, id) => muster.some(m => (m.endsWith('*') ? id.startsWith(m.slice(0, -1)) : m === id));

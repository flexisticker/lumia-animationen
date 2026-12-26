// Danke-Glas: aus Ereignissen werden Stücke, die ins Glas fallen. Reine Rechenlogik ohne Netz und Speicher (Test: werkzeuge/test/ansichttest.cjs).
// Stück = { id, i: Symbol, b: Bild-Adresse, r: Radius (Glasbreite = 100), t: aus einem Test }
export const PLATZ = 6900;   // so viel Fläche passt hinein, dann gilt das Glas als voll
const stufe = (w, grenzen, r) => r[grenzen.filter(g => w >= g).length];
export function stueckeAus(a, { yt = '', betrag = 0, symbol = () => '🎁', bild = '', follower = false } = {}) {
  const s = a.extraSettings || {}, d = a.dynamic || {}, n = x => Math.max(0, Number(x) || 0), al = String(a.alert || ''), viele = (i, r, z, b = '') => Array.from({ length: Math.max(1, Math.min(12, Math.round(z))) }, () => ({ i, r, ...(b ? { b } : {}) }));
  const menge = n(s.giftAmount || s.amount || d.value) || 1;
  if (al === 'tiktok-gift') { const m = n(s.giftAmount) || 1, w = n(s.coins) || n(s.value) || 1; return viele(symbol(s.giftName) || '🎁', stufe(w, [10, 100, 1000, 10000], [6, 7.5, 10, 14, 18]), m, bild); }
  if (al === 'twitch-bits') return viele('💎', stufe(menge, [100, 1000, 5000], [6, 8, 11, 15]), menge < 100 ? 1 + menge / 25 : 3);
  if (al === 'twitch-subscriber') return viele('💜', 10, 1);
  if (al === 'twitch-giftSubscription') return viele('🎁', 9, menge);
  if (yt === 'superchat') return viele('💰', stufe(betrag, [5, 20, 100], [8, 10, 13, 17]), 1);
  if (yt === 'sticker') return viele('💟', stufe(betrag, [5, 20, 100], [8, 10, 13, 17]), 1);
  if (yt === 'mitglied') return viele('👑', 10, 1);
  if (yt === 'geschenk') return viele('🎁', 9, menge);
  if (yt === 'jewels') return viele('💎', stufe(n(s.jewelsAmount || s.amount), [100, 1000], [7, 9, 12]), 1);
  if (follower && (al === 'tiktok-follower' || al === 'twitch-follower' || yt === 'abo')) return viele('❤️', 5, 1);
  return [];
}
export const leeresGlas = () => ({ an: false, letzt: 0, nr: 1, gesamt: 0, naechste: 1, stuecke: [] });
// Legt die Stücke ins Glas. Ergebnis: { neu, voll } – voll = das Glas ist übergelaufen und wird geleert, danach beginnt das nächste.
export function einwerfen(g, neu, { test = false, faktor = 1, pause = 6 * 3600e3, jetzt = Date.now() } = {}) {
  let bereinigt = false;
  if (g.letzt && jetzt - g.letzt > pause) { Object.assign(g, { nr: 1, gesamt: 0, stuecke: [] }); bereinigt = true; }
  if (!test && g.stuecke.some(x => x.t)) { const weg = g.stuecke.filter(x => x.t).length; g.stuecke = g.stuecke.filter(x => !x.t); g.gesamt = Math.max(0, g.gesamt - weg); bereinigt = true; }
  const dazu = neu.map(x => ({ ...x, r: Math.round(Math.max(4, Math.min(22, x.r * faktor)) * 10) / 10, id: g.naechste++, ...(test ? { t: 1 } : {}) }));
  g.stuecke.push(...dazu); g.gesamt += dazu.length; g.letzt = jetzt;
  const voll = g.stuecke.reduce((f, x) => f + Math.PI * x.r * x.r, 0) >= PLATZ; if (voll) { g.nr++; g.stuecke = []; }
  return { neu: dazu, voll, bereinigt };
}

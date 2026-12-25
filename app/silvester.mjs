// Silvester: Zielzeit und Phasen des Countdowns – reine Rechenlogik (Test: werkzeuge/test/silvestertest.cjs)
// Mitternacht in Deutschland ist am 31.12. immer 23:00 UTC (Winterzeit) – unabhängig davon, welche Zeitzone der Container hat.
export const mitternacht = jahr => Date.UTC(jahr - 1, 11, 31, 23, 0, 0);
export const naechstesJahr = t => { const j = new Date(t).getUTCFullYear() + 1; return t < mitternacht(j) ? j : j + 1; };
// Jahr, das ein von Hand gestarteter Countdown feiert: kurz nach Mitternacht noch das gerade begonnene
export const probeJahr = t => { const j = naechstesJahr(t); return t - mitternacht(j - 1) < 86400e3 ? j - 1 : j; };
export const FROH_MS = 10500;
// stand: { hand (Zeitpunkt der Null oder 0), handJahr, froh (Zeitpunkt der letzten Null oder 0), frohJahr, an (Uhr gewünscht), gefeiert (Jahr), vorlauf (s früher wegen Stream-Verzögerung), abStd }
// Die Null darf bis zu 5 s zu spät bemerkt werden (Rest dann negativ), sonst spränge das Ziel in der Sekunde um Mitternacht aufs nächste Jahr
export function phase(t, s) {
  if (s.froh && t - s.froh < FROH_MS) return { phase: 'froh', seit: t - s.froh, ms: FROH_MS, jahr: s.frohJahr };
  if (s.hand) return { phase: 'zeit', rest: s.hand - t, jahr: s.handJahr, hand: true };
  const jahr = naechstesJahr(t - 5000), rest = mitternacht(jahr) - (Number(s.vorlauf) || 0) * 1000 - t;
  return s.an && s.gefeiert !== jahr && rest <= Math.max(1, Number(s.abStd) || 24) * 3600e3 ? { phase: 'zeit', rest, jahr, hand: false } : { phase: 'aus' };
}
// Wie viel ist ein Geschenk wert (in Münzen/Bits)? 0 = kein Geschenk
export function geschenkWert(a) {
  const s = a.extraSettings || {}, d = a.dynamic || {}, al = String(a.alert || '');
  if (al === 'tiktok-gift') return (Number(s.coins) || Number(s.value) || 1) * (Number(s.giftAmount) || 1);
  if (al === 'twitch-bits') return Number(s.amount) || Number(d.value) || 1;
  if (/^twitch-(subscriber|giftSubscription)$/.test(al)) return 500;
  if (/^youtube-/.test(al) && !/session|goal/i.test(al)) { if (/super-?(chat|sticker)/i.test(al)) return Math.max(1, (Number(s.amount) || Number(d.value) || 1) * 100); if (/member|sponsor/i.test(al)) return 500; if (/^youtube-gifts?$/i.test(al)) return Number(s.jewelsAmount || s.amount || d.value) || 1; }
  return 0;
}

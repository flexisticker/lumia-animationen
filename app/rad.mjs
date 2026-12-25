// Glücksrad, Infotafeln, Zuschauer-Licht – reine Rechenlogik (Test: werkzeuge/test/radtest.cjs)
import { randomInt } from 'node:crypto';
const klein = s => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
export const FARBEN = { rot: '#ff0000', 'grün': '#00ff20', blau: '#0030ff', gelb: '#ffc800', orange: '#ff6000', lila: '#8a00ff', pink: '#ff1080', 'türkis': '#00e0d0', 'weiß': '#ffffff' };
const ALIAS = { gruen: 'grün', tuerkis: 'türkis', weiss: 'weiß', red: 'rot', green: 'grün', blue: 'blau', yellow: 'gelb', purple: 'lila', violett: 'lila', rosa: 'pink', white: 'weiß' };
export const farbe = t => { const k = klein(t), n = ALIAS[k] || k; return Object.hasOwn(FARBEN, n) ? { name: n, hex: FARBEN[n] } : null; };

// Aktionen: rad | licht:rot | effekt:schnee | look:<id>[:Sekunden, danach zurück]
export const EFFEKTNAMEN = { schnee: 'Schneefall', konfetti: 'Konfetti-Regen', herzen: 'Herzregen', sterne: 'Sternenregen', disco: 'Disco-Licht', feuerwerk: 'Feuerwerk' };
export function aktionAus(t) {
  const [art, was, sek] = String(t || '').split(':').map(x => x.trim()), a = klein(art);
  if (a === 'rad') return { art: 'rad' };
  if (a === 'orakel') return { art: 'orakel' };
  if (a === 'licht') { const f = farbe(was); return f && { art: 'licht', farbe: f }; }
  if (a === 'effekt') return Object.hasOwn(EFFEKTNAMEN, klein(was)) ? { art: 'effekt', id: klein(was) } : null;
  if (a === 'look') return /^[\w-]{1,60}$/.test(was || '') ? { art: 'look', id: was, sek: Math.max(0, Math.min(3600, Number(sek) || 0)) } : null;
  return null;
}
// Rad-Felder: je Zeile „Text | Gewicht | Aktion“ (Gewicht und Aktion freiwillig)
export function felderAus(text) {
  return String(text || '').split('\n').map(z => {
    const [t, ...rest] = z.split('|').map(x => x.trim()); if (!t) return null;
    const f = { text: t.slice(0, 60), gewicht: 1, aktion: null };
    for (const r of rest) { const n = Number(r.replace(',', '.')); if (r !== '' && Number.isFinite(n)) f.gewicht = Math.max(0, Math.min(100, n)); else { const k = aktionAus(r); if (k && k.art !== 'rad') f.aktion = k; } }
    return f.gewicht > 0 ? f : null;
  }).filter(Boolean).slice(0, 16);
}
// Zufall aus crypto, gewichtet; zufall(n) = 0 … n-1 (für Tests austauschbar)
export function ziehen(felder, zufall = randomInt) {
  const g = felder.map(f => Math.round(f.gewicht * 100)), summe = g.reduce((a, b) => a + b, 0); if (!summe) return -1;
  let r = zufall(summe); for (let i = 0; i < g.length; i++) { if (r < g[i]) return i; r -= g[i]; } return g.length - 1;
}
const ytArt = al => (/^youtube-/.test(al) && !/session|goal/i.test(al) ? (/super-?chat/i.test(al) ? 'superchat' : /^youtube-gifts?$/i.test(al) ? 'jewels' : '') : '');
export const menge = a => { const s = a.extraSettings || {}, d = a.dynamic || {}; return Number(s.amount) || Number(d.value) || (s.amountMicros ? Number(s.amountMicros) / 1e6 : 0) || Number(String(s.amountDisplayString || '').replace(/[^0-9,.]/g, '').replace(',', '.')) || 0; };
// Auslöser je Kanal, je Zeile „Auslöser = Aktion“:
//   Rose | 10 Bits (genau) | ab 100 Bits | 500 Likes (Stufe je Zuschauer) | Community | Punkte: <Belohnung> | Super Chat ab 2
export const KANALFELD = { tiktok: 'mitTiktok', twitch: 'mitTwitch', youtube: 'mitYoutube' };
const zahl = t => Number(String(t).replace(/\.(?=\d{3})/g, '').replace(',', '.')) || 0;
export function regelnAus(text) {
  return String(text || '').split('\n').map(z => { const i = z.lastIndexOf('='); if (i < 1) return null; const was = z.slice(0, i).trim().slice(0, 60), aktion = aktionAus(z.slice(i + 1)); return was && aktion ? { was, aktion } : null; }).filter(Boolean).slice(0, 40);
}
function passt(was, a, pf) {
  const s = a.extraSettings || {}, al = a.alert, w = klein(was); let m;
  if (pf === 'twitch') {
    if ((m = /^(ab )?([\d.]+) ?bits?$/.exec(w))) return al === 'twitch-bits' && (m[1] ? menge(a) >= zahl(m[2]) : menge(a) === zahl(m[2]));
    if ((m = /^punkte: ?(.+)$/.exec(w))) return al === 'twitch-points' && klein(s.rewardTitle || s.title || (a.dynamic || {}).name) === m[1];
    return false;
  }
  if (pf === 'youtube') return (m = /^super ?chat(?: ab)? ([\d.,]+)/.exec(w)) ? ytArt(al) === 'superchat' && menge(a) >= zahl(m[1]) : false;   // Währungen werden nicht umgerechnet
  if ((m = /^([\d.]+) ?likes?$/.exec(w))) return al === 'mm-like-stufe' && Number(s.stufe) === zahl(m[1]);
  if (w === 'community') return al === 'mm-community';
  return al === 'tiktok-gift' && klein(s.giftName) === w;
}
export const plattformVon = al => (/^mm-/.test(al) ? 'tiktok' : (/^(tiktok|twitch|youtube)-/.exec(al) || [])[1] || '');
export function ausgeloest(a, v) {
  const pf = plattformVon(String(a.alert || '')); if (v.mitAn === false || !pf) return [];
  return regelnAus(v[KANALFELD[pf]]).filter(r => passt(r.was, a, pf));
}
export const zeilenAus = t => String(t || '').split('\n').map(z => { const [was, ...rest] = z.split('|').map(x => x.trim()); return was && rest.length ? { was: was.slice(0, 40), text: rest.join(' | ').slice(0, 70) } : null; }).filter(Boolean);
// Symbol vor der Bezeichnung (Tafel, Ereignisliste, Bondrucker)
const SYMBOLE = { rose: '🌹', rosa: '🌸', tiktok: '🎵', gg: '🎮', 'ice cream cone': '🍦', 'heart me': '💖', 'thumbs up': '👍', 'finger heart': '🫰', panda: '🐼', 'friendship necklace': '📿', heart: '❤️', perfume: '🧴', 'love bang': '💥', doughnut: '🍩', donut: '🍩', 'love you': '💌', cap: '🧢', 'paper crane': '🕊️',
  'hat and mustache': '🎩', mic: '🎤', 'gingerbread heart': '🍪', 'hand hearts': '🫶', confetti: '🎊', sunglasses: '😎', corgi: '🐶', coral: '🪸', 'money gun': '💸', 'baby chicks': '🐥', swan: '🦢', train: '🚂', galaxy: '🌌', fireworks: '🎆', 'gift box': '🎁', 'whale diving': '🐋', motorcycle: '🏍️', 'private jet': '🛩️',
  'unicorn fantasy': '🦄', 'sports car': '🏎️', interstellar: '🌠', falcon: '🦅', 'rosa nebula': '🌺', 'tiktok shuttle': '🚀', lion: '🦁', universe: '🪐', community: '🏆', abo: '🔔', 'mitglied werden': '👑', teilen: '🔁', folgen: '➕', follow: '➕', raid: '🚀' };
export function symbol(was) {
  const w = klein(was); if (Object.hasOwn(SYMBOLE, w)) return SYMBOLE[w];
  return /gemeinsam/.test(w) ? '🏆' : /likes?$/.test(w) ? '❤️' : /bits?$/.test(w) ? '💎' : /^(kanal)?punkte/.test(w) ? '🔮' : /^super ?(chat|sticker)/.test(w) ? '💰' : /^!/.test(w) ? '💬' : /sub|abo/.test(w) ? '💜' : '🎁';
}
const aktionText = (k, looks) => k.art === 'rad' ? 'Glücksrad drehen' : k.art === 'licht' ? 'mein Licht wird ' + k.farbe.name : k.art === 'effekt' ? EFFEKTNAMEN[k.id] : k.art === 'orakel' ? 'Orakel-Spruch' : 'Szene: ' + (looks[k.id] || k.id);
// Infotafel je Plattform: was die Auslöser gerade wirklich tun + eigene Zeilen
export function tafel(pf, v, { licht = false, looks = {}, bilder = {} } = {}) {   // „Community“ = communitySchritt
  const l = [], geht = k => k.art !== 'licht' || licht;
  if (v.mitAn !== false) for (const r of regelnAus(v[KANALFELD[pf]])) if (geht(r.aktion)) l.push({ was: /^community$/i.test(r.was) ? (Number(v.communitySchritt) || 10000).toLocaleString('de-DE') + ' Likes gemeinsam' : r.was.replace(/^punkte: ?/i, 'Kanalpunkte: '), text: aktionText(r.aktion, looks), neu: true });
  if (licht && v.lichtChatAn !== false && klein(v.lichtBefehl)) l.push({ was: klein(v.lichtBefehl) + ' blau', text: 'Lichtfarbe wünschen (Chat)', neu: true });
  if (v.radChatAn === true && klein(v.radBefehl)) l.push({ was: klein(v.radBefehl), text: 'Glücksrad drehen (Chat)', neu: true });
  const alle = [...l, ...zeilenAus({ tiktok: v.tafelTiktok, twitch: v.tafelTwitch, youtube: v.tafelYoutube }[pf])].slice(0, 8);
  return alle.map(z => ({ ...z, ico: symbol(z.was), ...(pf === 'tiktok' && bilder[klein(z.was)] ? { bild: bilder[klein(z.was)] } : {}) }));
}

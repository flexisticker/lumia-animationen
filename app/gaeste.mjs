// Zuschauerliste: wer kommt rein, wer ist noch da, wer ist Stammgast – reine Rechenlogik + Twitch-Leser (nur lesen).
const TAG = 86400e3, MAX_JETZT = 3000, MAX_STAMM = 20000;
const BOTS = 'streamelements nightbot streamlabs soundalerts moobot wizebot fossabot sery_bot botrixoficial commanderroot anotherttvviewer lurxx blerp streamerbot kofistreambot own3d pokemoncommunitygame frostytoolsdotcom tangiabot playwithviewersbot dixperbro creatisbot regressz streamstickers songlistbot'.split(' ');
export const leererGaesteStand = () => ({ letzt: 0, jetzt: {}, stamm: {} });
export const listeAus = t => String(t || '').toLowerCase().split(/[\s,;]+/).map(x => x.replace(/^[@#]/, '')).filter(Boolean);
export const twitchKanaele = t => listeAus(t).map(x => x.replace(/^(https?:\/\/)?(www\.)?twitch\.tv\//, '')).filter(x => /^[a-z0-9_]{2,25}$/.test(x)).slice(0, 3);
const sauber = t => String(t || '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 40);
const gibt = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Lebenszeichen eintragen. art: rein | raus | chat | likes | geschenk | sonst. e = {plattform, login, name, menge, test}. nie = Set ausgeblendeter Namen. → true, wenn sich die Liste ändert */
export function gast(st, e, art, { jetzt = Date.now(), pause = 6 * 3600e3, nie = new Set() } = {}) {
  const name = sauber(e.name || e.login), login = sauber(e.login || e.name).toLowerCase(); if (!login || !name) return false;
  if (nie.has(login) || nie.has(name.toLowerCase()) || BOTS.includes(login)) return false;
  const k = e.plattform + ':' + login;
  if (st.letzt && jetzt - st.letzt > pause) st.jetzt = {};                 // neuer Stream → neue Liste
  if (!e.test) for (const [x, g] of Object.entries(st.jetzt)) if (g.test) delete st.jetzt[x];
  st.letzt = jetzt;
  let g = gibt(st.jetzt, k) ? st.jetzt[k] : null;
  if (art === 'raus') { if (!g) return false; g.fest = false; g.weg = jetzt; return true; }
  if (!g) {
    let besuche = 1;
    if (!e.test) { const s = gibt(st.stamm, k) ? st.stamm[k] : { besuche: 0, erst: jetzt }; s.besuche++; s.letzt = jetzt; st.stamm[k] = s; besuche = s.besuche; }
    g = st.jetzt[k] = { name, plattform: e.plattform, rein: jetzt, zuletzt: jetzt, besuche, chat: 0, likes: 0, geschenke: 0, ...(e.test ? { test: true } : {}) };
    const alle = Object.keys(st.jetzt); if (alle.length > MAX_JETZT) delete st.jetzt[alle.reduce((a, b) => (st.jetzt[b].zuletzt < st.jetzt[a].zuletzt ? b : a))];
  }
  if (name !== login) g.name = name;                                           // Anzeigename schlägt den kleingeschriebenen Twitch-Login
  g.zuletzt = jetzt; g.weg = 0; if (e.fest) g.fest = true;
  if (art === 'chat') g.chat++; else if (art === 'likes') g.likes += Math.max(1, Math.round(Number(e.menge) || 1)); else if (art === 'geschenk') g.geschenke++;
  return true;
}
/** Alte Besucher vergessen (Datenschutz + Dateigröße) */
export function aufraeumen(st, tage = 180, jetzt = Date.now()) {
  for (const [k, s] of Object.entries(st.stamm)) if (!(jetzt - s.letzt < tage * TAG)) delete st.stamm[k];
  const l = Object.entries(st.stamm); if (l.length > MAX_STAMM) { l.sort((a, b) => a[1].letzt - b[1].letzt); for (const [k] of l.slice(0, l.length - MAX_STAMM)) delete st.stamm[k]; }
}
const aktiv = g => g.chat * 5 + g.geschenke * 20 + Math.min(50, g.likes / 20);
/** Ansicht fürs Tablet: neu = noch nicht gegrüßt, dabei = noch da. Bei Andrang (> andrang) stehen Stammgäste und Aktive zuerst. */
export function gaesteAnsicht(st, { jetzt = Date.now(), pause = 6 * 3600e3, dabeiMin = 15, andrang = 15, max = 80 } = {}) {
  if (st.letzt && jetzt - st.letzt > pause) return { neu: [], dabei: [], anzahlNeu: 0, anzahlDabei: 0, andrang: false };
  const da = Object.entries(st.jetzt).filter(([, g]) => !g.weg && (g.fest || jetzt - g.zuletzt < dabeiMin * 60000)).map(([id, g]) => ({ id, ...g }));
  const neu = da.filter(g => !g.gegruesst), voll = neu.length > andrang, rang = g => (g.besuche > 1 ? 2 : 0) + (aktiv(g) > 0 ? 1 : 0);
  neu.sort((a, b) => (voll ? rang(b) - rang(a) : 0) || b.rein - a.rein);
  da.sort((a, b) => Math.min(b.besuche, 50) * 3 + aktiv(b) - Math.min(a.besuche, 50) * 3 - aktiv(a) || a.rein - b.rein);
  const z = ({ id, name, plattform, rein, besuche, chat, likes, geschenke, gegruesst, test }) => ({ id, name, plattform, rein, besuche, chat, likes, geschenke, gegruesst: !!gegruesst, test: !!test });
  return { neu: neu.slice(0, max).map(z), dabei: da.slice(0, max).map(z), anzahlNeu: neu.length, anzahlDabei: da.length, andrang: voll };
}
/** Eine IRC-Zeile von Twitch → {art, namen, kanal} | {art:'ping', text} | null */
export function ircZeile(z) {
  let m, tags = {};
  if (z[0] === '@') { const i = z.indexOf(' '); for (const t of z.slice(1, i).split(';')) { const j = t.indexOf('='); if (j > 0) tags[t.slice(0, j)] = t.slice(j + 1).replace(/\\s/g, ' '); } z = z.slice(i + 1); }
  // Chat mit Kennungen (nur für die Moderation: Nachricht löschen, Person sperren) + von Mods Entferntes
  if ((m = /^:([a-z0-9_]+)![^ ]+ PRIVMSG #([a-z0-9_]+) :(.*)$/.exec(z))) return { art: 'chat', namen: [], chat: { id: tags.id || '', nutzer: tags['user-id'] || '', login: m[1], name: tags['display-name'] || m[1], text: m[3].replace(/^\x01ACTION |\x01$/g, '') } };
  if (/^:tmi\.twitch\.tv CLEARMSG #/.test(z)) return { art: 'geloescht', namen: [], weg: { id: tags['target-msg-id'] || '' } };
  if ((m = /^:tmi\.twitch\.tv CLEARCHAT #[a-z0-9_]+(?: :([a-z0-9_]+))?$/.exec(z))) return { art: 'geloescht', namen: [], weg: { login: m[1] || '', alle: !m[1] } };
  if ((m = /^PING ?(.*)$/.exec(z))) return { art: 'ping', text: m[1] };
  if ((m = /^:([a-z0-9_]+)![^ ]+ (JOIN|PART) #([a-z0-9_]+)$/.exec(z))) return { art: m[2] === 'JOIN' ? 'rein' : 'raus', namen: [m[1]], kanal: m[3] };
  if ((m = /^:[^ ]+ 353 [^ ]+ = #([a-z0-9_]+) :(.*)$/.exec(z))) return { art: 'rein', namen: m[2].trim().split(' ').filter(Boolean), kanal: m[1] };
  if (/^:[^ ]+ 366 /.test(z)) return { art: 'bereit' };
  if (/^(:[^ ]+ )?RECONNECT/.test(z)) return { art: 'neu' };
  return null;
}
/** Twitch-Chat anonym mitlesen: meldet nur an (ohne Konto) und tritt dem Kanal bei, schreibt nie etwas in den Chat. */
export function twitchLeser({ url = 'wss://irc-ws.chat.twitch.tv:443', melden, status, chat, geloescht }) {
  let ws = null, kanaele = [], timer = null, versuch = 0, wach = null;
  const zu = () => { clearTimeout(timer); clearInterval(wach); if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; try { ws.close(); } catch {} ws = null; } };
  function auf() {
    zu(); if (!kanaele.length) return status('aus');
    const ich = 'justinfan' + (10000 + Math.floor(Math.random() * 80000)); let zuletzt = Date.now(); status('verbinde');
    const wieder = () => { zu(); status('getrennt'); timer = setTimeout(auf, Math.min(60000, 3000 * 2 ** versuch++)); };
    try { ws = new WebSocket(url); } catch { return wieder(); }
    ws.onopen = () => { ws.send('CAP REQ :twitch.tv/membership twitch.tv/tags twitch.tv/commands'); ws.send('NICK ' + ich); ws.send('JOIN ' + kanaele.map(k => '#' + k).join(',')); };
    ws.onmessage = m => { zuletzt = Date.now();
      for (const zeile of String(m.data).split('\r\n')) { const e = ircZeile(zeile); if (!e) continue;
        if (e.art === 'ping') ws.send('PONG ' + e.text); else if (e.art === 'neu') return wieder(); else if (e.art === 'bereit') { versuch = 0; status('verbunden'); }
        else if (e.art === 'chat') { if (chat && e.chat.id) chat(e.chat); } else if (e.art === 'geloescht') { if (geloescht) geloescht(e.weg); }
        else { const n = e.namen.filter(x => x !== ich); if (n.length) melden(e.art, n); } } };
    ws.onerror = () => {}; ws.onclose = wieder;
    wach = setInterval(() => { if (Date.now() - zuletzt > 7 * 60000) wieder(); }, 60000);   // Twitch schickt etwa alle 5 min ein PING
  }
  return { setzen(l) { if (l.join() === kanaele.join()) return; kanaele = l; versuch = 0; auf(); } };
}

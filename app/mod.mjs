// Moderation von Twitch und YouTube aus der Mod-Ansicht. Eigene Verbindung zu den offiziellen Schnittstellen (Anmeldung per Gerätecode), über Lumia läuft dabei nichts.
// Alle Tokens liegen nur in geheim.json (geheim.mod) und verlassen den Server nie; jede Aktion verlangt eine mit PIN geöffnete Sitzung (Fehler = gesperrt).
import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import { LESE_RECHTE } from './twitch-direkt.mjs';
import { promisify } from 'node:util';
const scrypt = promisify(crypto.scrypt);
export class ModFehler extends Error {}
const BASEN = { twAuth: 'https://id.twitch.tv/oauth2', twApi: 'https://api.twitch.tv/helix', gAuth: 'https://oauth2.googleapis.com', ytApi: 'https://youtube.googleapis.com/youtube/v3' };
const TW_RECHTE = 'moderator:manage:chat_messages moderator:manage:banned_users moderator:manage:chat_settings moderator:manage:shield_mode moderator:manage:shoutouts channel:manage:broadcast channel:manage:polls channel:manage:raids ' + LESE_RECHTE.join(' ');
export const DAUERN = [60, 600, 3600];
const norm = t => String(t || '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase(), wer = t => norm(t).replace(/^@/, '');

// ---------- PIN + Sitzungen ----------
export function pinSchutz(geheim, speichern) {
  const sitzungen = new Map(), H = 12 * 3600e3; let fehl = 0, sperre = 0;
  const hash = t => crypto.createHash('sha256').update(t).digest('hex'), roh = req => (/(?:^|;\s*)ls_mod=([0-9a-f]{64})(?:;|$)/.exec(String(req.headers.cookie || '')) || [])[1];
  const neu = () => { for (const [k, b] of sitzungen) if (b < Date.now()) sitzungen.delete(k); while (sitzungen.size >= 20) sitzungen.delete(sitzungen.keys().next().value);
    const t = crypto.randomBytes(32).toString('hex'); sitzungen.set(hash(t), Date.now() + H); return `ls_mod=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${H / 1000}`; };
  const da = () => !!(geheim.mod && geheim.mod.pin);
  return { da, frei: req => { const t = roh(req); return da() && !!t && (sitzungen.get(hash(t)) || 0) > Date.now(); },
    async setzen(pin) { pin = String(pin || ''); if (pin.length < 4 || pin.length > 40) throw new ModFehler('Die PIN braucht 4 bis 40 Zeichen'); const salt = crypto.randomBytes(16).toString('hex'), h = (await scrypt(pin, salt, 32)).toString('hex');
      (geheim.mod ||= {}).pin = { salt, h }; speichern(); sitzungen.clear(); return neu(); },
    async pruefen(pin) { if (!da()) throw new ModFehler('Noch keine PIN gesetzt (Studio → Moderation)');
      if (Date.now() < sperre) throw new ModFehler('Zu viele Fehlversuche. Bitte ' + Math.ceil((sperre - Date.now()) / 60000) + ' min warten.');
      if (++fehl >= 5) sperre = Date.now() + Math.min(15, 2 ** (fehl - 5)) * 60000;   // vor dem Rechnen zählen, sonst umgehen gleichzeitige Versuche die Sperre
      const p = geheim.mod.pin, h = await scrypt(String(pin || '').slice(0, 200), p.salt, 32); if (!crypto.timingSafeEqual(h, Buffer.from(p.h, 'hex'))) throw new ModFehler('PIN stimmt nicht');
      fehl = 0; sperre = 0; return neu(); },
    alleAus() { sitzungen.clear(); } };
}
async function holen(name, url, { method = 'GET', headers = {}, form, body } = {}) {
  let r; try { r = await fetch(url, { method, redirect: 'error', signal: AbortSignal.timeout(8000), headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) }, body: form ? new URLSearchParams(form) : body ? JSON.stringify(body) : undefined }); }
  catch { throw new ModFehler(name + ' antwortet gerade nicht'); }
  let j = {}; try { j = JSON.parse(await r.text()) || {}; } catch {} return { status: r.status, j };
}

// ---------- Konto: Anmeldung per Gerätecode, Token erneuern ----------
// slot '' = gemeinsame Anmeldung für alle Profile, sonst Kennung des Profils mit eigenem Kanal. vorlage() = Zugangsdaten der eigenen App aus einer anderen Anmeldung, doppelt() = Meldung, wenn der Kanal dort schon steckt
function konto(c, slot, geheim, speichern, melden, vorlage, doppelt) {
  let lauf = 0, warte = null, erneuert = null; const st = { status: 'aus', fehler: '', code: '', url: '' };
  const ort = () => { const m = geheim.mod; return !slot ? m : m && m.konten && Object.hasOwn(m.konten, slot) ? m.konten[slot] : null; }, g = () => { const o = ort(); return o ? o[c.id] : undefined; },
    ablegen = x => { const m = (geheim.mod ||= {}); if (slot) { m.konten ||= {}; if (!Object.hasOwn(m.konten, slot)) m.konten[slot] = {}; } ort()[c.id] = x; speichern(); }, setze = x => { Object.assign(st, { fehler: '', code: '', url: '' }, x); melden(); };
  if (g() && g().access) st.status = 'verbunden';
  const merken = (basis, j) => ({ ...basis, access: String(j.access_token), refresh: String(j.refresh_token || basis.refresh || ''), bis: Date.now() + (Number(j.expires_in) || 3600) * 1000 });
  async function erneuern() {
    return erneuert ||= (async () => { const alt = g(), n = lauf; if (!alt || !alt.refresh) throw new ModFehler(c.name + ' ist nicht verbunden');
      const { status, j } = await holen(c.name, c.auth + '/token', { method: 'POST', form: { client_id: alt.clientId, ...(alt.clientSecret ? { client_secret: alt.clientSecret } : {}), grant_type: 'refresh_token', refresh_token: alt.refresh } });
      if (n !== lauf) throw new ModFehler(c.name + ' ist nicht verbunden');
      if (status === 400 || status === 401) { delete g().access; delete g().refresh; speichern(); setze({ status: 'abgelaufen', fehler: 'Anmeldung abgelaufen. Bitte im Studio unter „Moderation“ neu verbinden.' }); throw new ModFehler(st.fehler); }
      if (status !== 200 || !j.access_token) throw new ModFehler(c.name + ' antwortet gerade nicht'); ablegen(merken(alt, j)); })().finally(() => { erneuert = null; });
  }
  return { st, g, slot, merk: {}, daten: () => ({ status: st.status, fehler: st.fehler, code: st.code, url: st.url, name: g() && g().access ? g().name : '', app: !!(g() && g().clientId) }), erneuern,
    async verbinden(clientId, clientSecret) {
      const alt = g() && g().clientId ? g() : vorlage() || {}; clientId = String(clientId || '').trim() || alt.clientId || ''; clientSecret = String(clientSecret || '').trim() || (clientId === alt.clientId && alt.clientSecret) || '';
      if (!c.idForm.test(clientId)) throw new ModFehler('Die Client-ID sieht nicht richtig aus'); if (c.mitSecret && !/^[\w.-]{10,100}$/.test(clientSecret)) throw new ModFehler('Der Clientschlüssel fehlt');
      const { status, j } = await holen(c.name, c.auth + c.geraet, { method: 'POST', form: { client_id: clientId, [c.scopeFeld]: c.scope } });
      if (status !== 200 || !j.device_code) throw new ModFehler(c.name + ' nimmt die Client-ID nicht an. ' + c.tipp);
      const n = ++lauf; clearTimeout(warte); let u = c.seite; try { const x = new URL(j.verification_uri || j.verification_url); if (x.protocol === 'https:' && c.host.test(x.hostname)) u = x.href; } catch {}
      setze({ status: 'warten', code: String(j.user_code || '').slice(0, 30), url: u });
      const ende = Date.now() + (Number(j.expires_in) || 1800) * 1000; let pause = (Number(j.interval) || 5) * 1000;
      const fragen = async () => { if (n !== lauf) return; if (Date.now() > ende) return setze({ status: 'aus', fehler: 'Der Code ist abgelaufen. Bitte neu starten.' });
        try { const r = await holen(c.name, c.auth + '/token', { method: 'POST', form: { client_id: clientId, ...(c.mitSecret ? { client_secret: clientSecret } : {}), [c.scopeFeld]: c.scope, device_code: j.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' } });
          if (n !== lauf) return; const f = norm(r.j.error === undefined || r.j.message ? r.j.message : r.j.error);
          if (r.status === 200 && r.j.access_token) { const neu = merken({ clientId, ...(c.mitSecret ? { clientSecret } : {}) }, r.j), ich = await c.wer(neu); if (n !== lauf) return; const d = doppelt(ich.nutzer); if (d) return setze({ status: 'aus', fehler: d }); ablegen({ ...neu, ...ich }); return setze({ status: 'verbunden' }); }
          if (/slow_down/.test(f)) pause += 5000; else if (r.status < 500 && !/authorization_pending/.test(f)) return setze({ status: 'aus', fehler: /denied/.test(f) ? 'Die Anmeldung wurde abgelehnt.' : 'Die Anmeldung hat nicht geklappt. Bitte neu starten.' });
        } catch (e) { if (n !== lauf) return; if (e.message !== c.name + ' antwortet gerade nicht') return setze({ status: 'aus', fehler: e instanceof ModFehler ? e.message : 'Die Anmeldung hat nicht geklappt.' }); }
        warte = setTimeout(fragen, pause); };
      warte = setTimeout(fragen, pause);
    },
    trennen(ganz) { lauf++; clearTimeout(warte); const o = ort(), id = g() && g().clientId; if (o) { delete o[c.id]; if (slot && !Object.keys(o).length) delete geheim.mod.konten[slot]; else if (!slot && !ganz && !c.mitSecret && id) o[c.id] = { clientId: id }; } speichern(); setze({ status: 'aus' }); },   // die Client-ID von Twitch ist kein Geheimnis und bleibt fürs nächste Verbinden stehen
    /** Aufruf mit Anmeldung; bei 401 einmal Token erneuern */
    async ruf(method, pfad, query = {}, body) {
      if (!g() || !g().access) throw new ModFehler(c.name + ' ist nicht verbunden (Studio → Moderation)'); if (g().bis - Date.now() < 300000) await erneuern();
      const los = () => holen(c.name, c.api + pfad + '?' + new URLSearchParams(query), { method, body, headers: c.kopf(g()) }); const mit = g().access; let r = await los(); if (r.status === 401) { if (g() && g().access === mit) await erneuern(); if (!g() || !g().access) throw new ModFehler(c.name + ' ist nicht verbunden (Studio → Moderation)'); r = await los(); } return r; } };   // hat eine andere Aktion schon erneuert, reicht der neue Versuch
}

// Ein Dienst, mehrere Anmeldungen: hat das laufende Profil einen eigenen Kanal, gilt nur der (auch abgelaufen – nie still auf den anderen ausweichen), sonst der gemeinsame.
const fest = new AsyncLocalStorage();   // eine laufende Aktion bleibt bei ihrem Kanal, auch wenn mittendrin das Profil wechselt
function dienst(c, geheim, speichern, melden, profil) {
  const alle = new Map(), slots = () => ['', ...Object.keys((geheim.mod || {}).konten || {})];
  const hol = slot => { if (!alle.has(slot)) alle.set(slot, konto(c, slot, geheim, speichern, melden, () => slots().map(s => hol(s).g()).find(x => x && x.clientId && (!c.mitSecret || x.clientSecret)),
    id => (slot && (hol('').g() || {}).nutzer === id ? 'Das ist derselbe Kanal wie der gemeinsame. Melde dich auf der Seite von ' + c.name + ' zuerst ab oder öffne den Link in einem privaten Fenster, dann mit dem anderen Kanal anmelden.' : ''))); return alle.get(slot); };
  const wahl = () => (hol(profil()).g() ? hol(profil()) : hol('')), jetzt = () => (fest.getStore() || {})[c.id] || wahl();
  const sicht = () => { const e = hol(profil()); return e.g() || e.st.status !== 'aus' || e.st.fehler ? e : hol(''); };   // was das Studio zeigt: auch eine gerade laufende Anmeldung
  return { wahl, g: () => jetzt().g(), daten: () => jetzt().daten(), erneuern: () => jetzt().erneuern(), ruf: (...a) => jetzt().ruf(...a), get merk() { return jetzt().merk; }, eigen: () => !!wahl().slot,
    ansicht: () => { const s = sicht(), d = s.daten(), gem = hol('').daten(); return { ...d, app: d.app || !!s.slot, eigen: !!s.slot, gemeinsam: gem.status === 'verbunden' ? gem.name : '' }; },
    async verbinden(id, schluessel, eigen) { return (eigen ? hol(profil()) : sicht()).verbinden(id, schluessel); }, trennen: () => sicht().trennen(),
    alle: () => slots().map(hol), alleTrennen() { for (const k of new Set([...slots().map(hol), ...alle.values()])) k.trennen(true); }, profilWeg(id) { if (id) { hol(id).trennen(); alle.delete(id); } } };
}

// ---------- Moderation ----------
export function moderation({ geheim, speichern, melden, protokoll, profil = () => '', basen = {} }) {
  const melde0 = melden; melden = () => fest.exit(melde0);   // was dadurch startet (Verbindungen, Uhren), darf nicht an diesem Kanal hängen bleiben
  const B = { ...BASEN, ...basen };
  const twKopf = x => ({ authorization: 'Bearer ' + x.access, 'client-id': x.clientId }), ytKopf = x => ({ authorization: 'Bearer ' + x.access });
  const tw = dienst({ id: 'twitch', name: 'Twitch', auth: B.twAuth, api: B.twApi, geraet: '/device', scopeFeld: 'scopes', scope: TW_RECHTE, idForm: /^[a-z0-9]{20,50}$/, tipp: 'Ist der Client-Typ auf „Öffentlich“ gestellt?', seite: 'https://www.twitch.tv/activate', host: /(^|\.)twitch\.tv$/, kopf: twKopf,
    async wer(x) { const r = await holen('Twitch', B.twAuth + '/validate', { headers: { authorization: 'OAuth ' + x.access } }); if (r.status !== 200 || !r.j.user_id) throw new ModFehler('Twitch hat die Anmeldung nicht bestätigt.'); return { nutzer: String(r.j.user_id), name: String(r.j.login), rechte: (Array.isArray(r.j.scopes) ? r.j.scopes : []).map(String).slice(0, 60) }; } }, geheim, speichern, melden, profil);
  const yt = dienst({ id: 'youtube', name: 'YouTube', auth: B.gAuth, api: B.ytApi, geraet: '/device/code', scopeFeld: 'scope', scope: 'https://www.googleapis.com/auth/youtube', mitSecret: true, idForm: /^[\w-]{10,120}\.apps\.googleusercontent\.com$/, tipp: 'Ist der Anwendungstyp „Fernseher und Geräte mit eingeschränkter Eingabe“?', seite: 'https://www.google.com/device', host: /(^|\.)google\.com$/, kopf: ytKopf,
    async wer(x) { const r = await holen('YouTube', B.ytApi + '/channels?part=snippet&mine=true', { headers: ytKopf(x) }), k = (r.j.items || [])[0]; if (r.status !== 200 || !k) throw new ModFehler(r.status === 403 ? 'YouTube lehnt ab. Ist die „YouTube Data API v3“ im Google-Projekt aktiviert?' : 'Zu diesem Google-Konto wurde kein YouTube-Kanal gefunden.'); return { nutzer: String(k.id), name: String((k.snippet || {}).title || 'YouTube-Kanal').slice(0, 60) }; } }, geheim, speichern, melden, profil);
  const fehlt = (name, r) => { const t = norm(r.j.message || (r.j.error && r.j.error.message)), grund = String((((r.j.error || {}).errors || [])[0] || {}).reason || ''); protokoll(name + ' ' + r.status + ': ' + (t || grund || 'ohne Angabe').slice(0, 160));
    return new ModFehler(/quota/i.test(grund + t) ? 'Das Tageslimit von YouTube ist aufgebraucht, morgen geht es wieder' : r.status === 429 ? name + ': zu schnell hintereinander, kurz warten' : /already banned/.test(t) ? 'Ist schon gebannt' : /not banned/.test(t) ? 'Ist gar nicht (mehr) gesperrt' : /may not be|cannot be (banned|timed)|moderator|owner/.test(t) && r.status === 400 ? 'Diese Person darf man nicht sperren (Kanalinhaber oder Mod)' : r.status === 403 ? name + ' erlaubt das nicht (Nachricht zu alt, von einem Mod oder Recht fehlt)' : r.status === 404 ? 'Schon weg oder nicht mehr zu finden' : name + ' hat abgelehnt (' + r.status + ')'); };
  const gut = (name, r) => { if (r.status < 200 || r.status > 299) throw fehlt(name, r); return r.j; };
  // Twitch: die Kennungen (Nachricht, Person) liefert der mitgelesene Chat
  const twChat = [], ichTw = () => ({ broadcaster_id: tw.g().nutzer, moderator_id: tw.g().nutzer });
  const twTreffer = m => { const ids = twChat.find(x => x.id === m.id); if (ids) return ids; const n = [wer(m.login), wer(m.name)].filter(Boolean); return twChat.findLast(x => (n.includes(x.login) || n.includes(wer(x.name))) && norm(x.text).slice(0, 280) === norm(m.text).slice(0, 280)); };
  async function twNutzer(login) { login = wer(login); if (!/^[a-z0-9_]{2,25}$/.test(login)) throw new ModFehler('Die Person wurde auf Twitch nicht gefunden'); const u = (gut('Twitch', await tw.ruf('GET', '/users', { login })).data || [])[0]; if (!u) throw new ModFehler('Die Person wurde auf Twitch nicht gefunden'); return String(u.id); }
  const nichtIch = (k, id) => { if (id === k.g().nutzer) throw new ModFehler('Das bist du selbst'); return id; };
  const twPerson = async m => { if (!tw.g() || !tw.g().access) throw new ModFehler('Twitch ist nicht verbunden (Studio → Moderation)'); return nichtIch(tw, (twTreffer(m) || {}).nutzer || await twNutzer(m.login || m.name)); };
  // YouTube: erst beim Antippen nachsehen (Tageslimit 10.000 Punkte: Nachsehen 5, Löschen und Sperren laut Google 20 bzw. 200)
  async function ytFinden(m, brauchtText) { const M = yt.merk; M.chats ||= { bis: 0, ids: [] }; M.liste ||= { bis: 0, l: [] };
    if (Date.now() > M.chats.bis) { const j = gut('YouTube', await yt.ruf('GET', '/liveBroadcasts', { part: 'snippet', broadcastStatus: 'active', broadcastType: 'all', maxResults: 5 })); M.chats = { ids: (j.items || []).map(x => x.snippet && x.snippet.liveChatId).filter(Boolean), bis: Date.now() + 120000 }; M.liste.bis = 0; }
    if (!M.chats.ids.length) { M.chats.bis = 0; throw new ModFehler('Auf YouTube läuft gerade kein Live mit Chat'); }
    if (Date.now() > M.liste.bis) { const l = []; for (const id of M.chats.ids) { const r = await yt.ruf('GET', '/liveChat/messages', { liveChatId: id, part: 'snippet,authorDetails', maxResults: 2000 }); if (r.status === 403 || r.status === 404) { M.chats.bis = 0; if (/quota/i.test(JSON.stringify(r.j))) throw fehlt('YouTube', r); continue; }
      for (const x of gut('YouTube', r).items || []) l.push({ id: x.id, chat: id, nutzer: String((x.authorDetails || {}).channelId || ''), name: wer((x.authorDetails || {}).displayName), text: norm((x.snippet || {}).displayMessage) }); } M.liste = { l, bis: Date.now() + 5000 }; }
    const n = [wer(m.login), wer(m.name)].filter(Boolean), gleich = M.liste.l.find(x => x.id === m.id); if (gleich) return gleich;
    const von = M.liste.l.filter(x => n.includes(x.name)), t = von.filter(x => x.text.slice(0, 280) === norm(m.text).slice(0, 280)), kand = t.length ? t : brauchtText ? [] : von;
    if (!kand.length) throw new ModFehler('Die Nachricht ist bei YouTube nicht mehr zu finden'); if (new Set(kand.map(x => x.nutzer)).size > 1) throw new ModFehler('Mehrere Leute heißen so. Bitte direkt bei YouTube moderieren, damit es nicht den Falschen trifft.'); return kand.at(-1);
  }
  const REGELN = { langsam: an => ({ slow_mode: an, ...(an ? { slow_mode_wait_time: 30 } : {}) }), follower: an => ({ follower_mode: an, ...(an ? { follower_mode_duration: 10 } : {}) }), emotes: an => ({ emote_mode: an }) };
  const regelnAus = d => ({ langsam: !!d.slow_mode, follower: !!d.follower_mode, emotes: !!d.emote_mode });
  const twDa = () => { if (!tw.g() || !tw.g().access) throw new ModFehler('Twitch ist nicht verbunden (Studio → Moderation)'); };
  async function rechteLaden() { if (!tw.g().rechte) try { const r = await holen('Twitch', B.twAuth + '/validate', { headers: { authorization: 'OAuth ' + tw.g().access } }); if (r.status === 200 && Array.isArray(r.j.scopes)) { tw.g().rechte = r.j.scopes.map(String).slice(0, 60); speichern(); } } catch {} return tw.g() && tw.g().rechte || []; }
  async function brauche(recht) { twDa();
    if (!(await rechteLaden()).includes(recht)) throw new ModFehler('Dafür fehlt deiner Twitch-Anmeldung noch ein Recht. Bitte einmal neu verbinden: Studio → Moderation → Twitch „Trennen“, dann „Verbinden“.'); }
  const kann = p => (p === 'twitch' ? tw : p === 'youtube' ? yt : null);
  const M0 = { twitch: tw, youtube: yt, regeln: () => tw.merk.regeln || null, twRechte: async () => { twDa(); return rechteLaden(); },
    kannLesen: () => !!(tw.g() && tw.g().access && LESE_RECHTE.every(r => (tw.g().rechte || []).includes(r))),
    /** Ist gerade ein Live zu sehen? true | false | null (nicht angemeldet oder keine Antwort) */
    async live(p) { const k = p === 'twitch' ? tw : yt; if (!k.g() || !k.g().access) return null;
      try { const r = p === 'twitch' ? await tw.ruf('GET', '/streams', { user_id: tw.g().nutzer }) : await yt.ruf('GET', '/liveBroadcasts', { part: 'id', broadcastStatus: 'active', broadcastType: 'all', maxResults: 5 }), l = p === 'twitch' ? r.j.data : r.j.items; return r.status === 200 && Array.isArray(l) ? l.length > 0 : null; } catch { return null; } },
    twitchId: m => (twTreffer(m) || {}).id || '',
    chatVergessen() { twChat.length = 0; }, chatMerken(x) { twChat.push(x); if (twChat.length > 500) twChat.shift(); },
    async loeschen(m) { const k = kann(m.plattform); if (!k) throw new ModFehler('Hier gibt es keinen Weg zum Löschen');
      if (k === tw) { const id = (twTreffer(m) || {}).id || (/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(m.id) ? m.id : ''); if (!id) throw new ModFehler('Diese Nachricht kennt Twitch hier nicht mehr. Auszeit oder Bann gehen trotzdem.'); return void gut('Twitch', await tw.ruf('DELETE', '/moderation/chat', { ...ichTw(), message_id: id })); }
      gut('YouTube', await yt.ruf('DELETE', '/liveChat/messages', { id: (await ytFinden(m, true)).id })); },
    /** sekunden 0 = Bann. Rückgabe = Angaben zum Aufheben */
    async sperren(m, sekunden) { const k = kann(m.plattform); if (!k) throw new ModFehler('Hier gibt es keinen Weg zum Sperren');
      if (k === tw) { const id = await twPerson(m); gut('Twitch', await tw.ruf('POST', '/moderation/bans', ichTw(), { data: { user_id: id, ...(sekunden ? { duration: sekunden } : {}) } })); return { plattform: 'twitch', id, konto: tw.g().nutzer, kanal: tw.g().name }; }
      const x = await ytFinden(m, false); nichtIch(yt, x.nutzer); const j = gut('YouTube', await yt.ruf('POST', '/liveChat/bans', { part: 'snippet' }, { snippet: { liveChatId: x.chat, type: sekunden ? 'temporary' : 'permanent', ...(sekunden ? { banDurationSeconds: String(sekunden) } : {}), bannedUserDetails: { channelId: x.nutzer } } })); return { plattform: 'youtube', id: String(j.id || ''), konto: yt.g().nutzer, kanal: yt.g().name }; },
    async aufheben(z) { const k = kann(z.plattform); if (k && z.konto && (k.g() || {}).nutzer !== z.konto) throw new ModFehler('Das war auf dem Kanal „' + z.kanal + '“. Wechsle zuerst in das Profil mit diesem Kanal.'); if (z.plattform === 'twitch') gut('Twitch', await tw.ruf('DELETE', '/moderation/bans', { ...ichTw(), user_id: z.id })); else if (z.plattform === 'youtube' && z.id) gut('YouTube', await yt.ruf('DELETE', '/liveChat/bans', { id: z.id })); else throw new ModFehler('Bitte direkt bei der Plattform aufheben'); },
    async regelnLaden() { const M = tw.merk; if (!tw.g() || !tw.g().access) return (M.regeln = null); const [a, b] = await Promise.all([tw.ruf('GET', '/chat/settings', ichTw()), tw.ruf('GET', '/moderation/shield_mode', ichTw())]); return (M.regeln = { ...regelnAus((gut('Twitch', a).data || [])[0] || {}), schild: !!((gut('Twitch', b).data || [])[0] || {}).is_active }); },
    async regel(id, an) { const M = tw.merk; if (!tw.g() || !tw.g().access) throw new ModFehler('Twitch ist nicht verbunden (Studio → Moderation)');
      if (id === 'schild') { gut('Twitch', await tw.ruf('PUT', '/moderation/shield_mode', ichTw(), { is_active: an })); M.regeln = { ...M.regeln, schild: an }; }
      else if (Object.hasOwn(REGELN, id)) M.regeln = { ...M.regeln, ...regelnAus((gut('Twitch', await tw.ruf('PATCH', '/chat/settings', ichTw(), REGELN[id](an))).data || [])[0] || {}) }; else throw new ModFehler('Unbekannte Regel'); return M.regeln; },
    // ---- Titel, Kategorie, Umfrage, Raid, Marker. Ältere Anmeldungen haben diese Rechte noch nicht, alles andere geht damit weiter ----
    kannSteuern: () => !!(tw.g() && tw.g().access && (tw.g().rechte || []).includes('channel:manage:broadcast')),
    async titel() { const x = {}; if (tw.g() && tw.g().access) { const d = (gut('Twitch', await tw.ruf('GET', '/channels', { broadcaster_id: tw.g().nutzer })).data || [])[0] || {}; x.twitch = { titel: String(d.title || ''), spiel: { id: String(d.game_id || ''), name: String(d.game_name || '') } }; } return x; },
    async spieleSuchen(t) { twDa(); t = String(t || '').trim().slice(0, 80); if (!t) return []; return (gut('Twitch', await tw.ruf('GET', '/search/categories', { query: t, first: 12 })).data || []).map(x => ({ id: String(x.id), name: String(x.name) })); },
    async titelSetzen({ titel, spiel }) { await brauche('channel:manage:broadcast'); titel = String(titel || '').replace(/\s+/g, ' ').trim(); if (!titel && !spiel) throw new ModFehler('Bitte einen Titel eintragen'); if ([...titel].length > 140) throw new ModFehler('Der Titel darf bei Twitch höchstens 140 Zeichen haben'); if (spiel && !/^\d{1,20}$/.test(String(spiel))) throw new ModFehler('Unbekannte Kategorie');
      gut('Twitch', await tw.ruf('PATCH', '/channels', { broadcaster_id: tw.g().nutzer }, { ...(titel ? { title: titel } : {}), ...(spiel ? { game_id: String(spiel) } : {}) })); },
    async ytTitel(titel) { titel = String(titel || '').replace(/\s+/g, ' ').trim(); if (!titel) throw new ModFehler('Bitte einen Titel eintragen'); if ([...titel].length > 100) throw new ModFehler('Bei YouTube darf der Titel höchstens 100 Zeichen haben'); if (/[<>]/.test(titel)) throw new ModFehler('YouTube erlaubt im Titel kein < und kein >');
      const l = gut('YouTube', await yt.ruf('GET', '/liveBroadcasts', { part: 'snippet', broadcastStatus: 'active', broadcastType: 'all', maxResults: 5 })).items || []; if (!l.length) throw new ModFehler('Auf YouTube läuft gerade kein Live. Der Titel lässt sich dort nur im laufenden Live ändern.');
      for (const x of l) gut('YouTube', await yt.ruf('PUT', '/liveBroadcasts', { part: 'snippet' }, { id: x.id, snippet: { title: titel, scheduledStartTime: x.snippet.scheduledStartTime, description: x.snippet.description || '' } })); },
    async umfrage({ frage, antworten, dauer }) { await brauche('channel:manage:polls'); frage = String(frage || '').trim(); const a = (Array.isArray(antworten) ? antworten : []).map(x => String(x || '').trim()).filter(Boolean).slice(0, 5); if (!frage || [...frage].length > 60) throw new ModFehler('Die Frage braucht 1 bis 60 Zeichen'); if (a.length < 2) throw new ModFehler('Bitte mindestens zwei Antworten eintragen'); if (a.some(x => [...x].length > 25)) throw new ModFehler('Eine Antwort darf höchstens 25 Zeichen haben');
      const r = await tw.ruf('POST', '/polls', {}, { broadcaster_id: tw.g().nutzer, title: frage, choices: a.map(title => ({ title })), duration: [60, 120, 300, 600].includes(Number(dauer)) ? Number(dauer) : 120 }); if (r.status === 403) { fehlt('Twitch', r); throw new ModFehler('Umfragen gibt es bei Twitch erst als Affiliate oder Partner'); } if (r.status === 400) { fehlt('Twitch', r); throw new ModFehler('Twitch nimmt die Umfrage nicht an. Läuft schon eine?'); } gut('Twitch', r); },
    async raid(login) { await brauche('channel:manage:raids'); const id = nichtIch(tw, await twNutzer(login)), r = await tw.ruf('POST', '/raids', { from_broadcaster_id: tw.g().nutzer, to_broadcaster_id: id }); if (r.status === 400 || r.status === 404) { fehlt('Twitch', r); throw new ModFehler('Raid geht nur, wenn beide auf Twitch live sind und der andere Raids erlaubt'); } gut('Twitch', r); },
    async raidAb() { await brauche('channel:manage:raids'); const r = await tw.ruf('DELETE', '/raids', { broadcaster_id: tw.g().nutzer }); if (r.status === 404) throw new ModFehler('Es läuft gerade kein Raid'); gut('Twitch', r); },
    async marker(text) { await brauche('channel:manage:broadcast'); const r = await tw.ruf('POST', '/streams/markers', {}, { user_id: tw.g().nutzer, description: String(text || '').slice(0, 140) }); if (r.status === 404 || r.status === 400) { fehlt('Twitch', r); throw new ModFehler('Marker gehen nur, während du auf Twitch live bist und „Vergangene Übertragungen speichern“ an ist'); } gut('Twitch', r); },
    async leeren() { if (!tw.g() || !tw.g().access) throw new ModFehler('Twitch ist nicht verbunden (Studio → Moderation)'); gut('Twitch', await tw.ruf('DELETE', '/moderation/chat', ichTw())); },
    async shoutout(login) { const id = await twPerson({ login }), r = await tw.ruf('POST', '/chat/shoutouts', { from_broadcaster_id: tw.g().nutzer, to_broadcaster_id: id, moderator_id: tw.g().nutzer }); if (r.status === 429) throw new ModFehler('Twitch erlaubt nur alle 2 Minuten einen Shoutout, je Kanal einmal pro Stunde'); if (r.status === 400) { fehlt('Twitch', r); throw new ModFehler('Shoutout geht nur, während du auf Twitch live bist und jemand zuschaut'); } gut('Twitch', r); },
    /** stündlich: Anmeldung prüfen (verlangt Twitch) und Token frisch halten */
    async pflegen() { for (const d of [tw, yt]) for (const k of d.alle()) if (k.g() && k.g().access) try { if (k.g().bis - Date.now() < 2 * 3600e3) await k.erneuern(); if (d === tw) { const r = await holen('Twitch', B.twAuth + '/validate', { headers: { authorization: 'OAuth ' + k.g().access } }); if (r.status === 401) await k.erneuern(); } } catch {} } };
  for (const [n, f] of Object.entries(M0)) if (typeof f === 'function' && n !== 'pflegen') M0[n] = (...a) => (fest.getStore() ? f(...a) : fest.run({ twitch: tw.wahl(), youtube: yt.wahl() }, () => f(...a)));
  return M0;
}

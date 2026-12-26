// Weitere Quellen für Alarme und Chat neben Lumia: Streamer.bot (Twitch, YouTube) und TikFinity (TikTok). Beide geben Ereignisse über einen lokalen WebSocket aus.
// Hier wird alles in dieselbe Form wie bei Lumia übersetzt ({alert, extraSettings, dynamic} bzw. {type:'chat', …}), damit Animationen, Ziele, Stimme und Rad unverändert laufen.
// An Streamer.bot geht nur Anmeldung + „Subscribe“ (Lesen), an TikFinity gar nichts – nie Aktionen, nie Chat.
// Datenformate: @streamerbot/client 2.0.2 (Typen) bzw. TikTok-Live-Connector 1.2.3 (TikFinity nutzt dessen Aufbau). YouTube-Felder sind dort nicht beschrieben → tolerant gelesen.
import crypto from 'node:crypto';
const n = (...w) => { for (const x of w) { const z = typeof x === 'string' ? Number(x.replace(',', '.')) : x; if (Number.isFinite(z) && z !== 0 && x !== '' && x !== null) return z; } return 0; };
const t = (...w) => { for (const x of w) if (typeof x === 'string' && x.trim()) return x.trim().slice(0, 300); return ''; };
const bild = (...w) => { const b = w.find(x => typeof x === 'string' && /^https:\/\//.test(x)); return b ? b.slice(0, 500) : ''; };
const o = x => (x && typeof x === 'object' ? x : {});

// ---------- Streamer.bot ----------
export const SB_EVENTS = {
  Twitch: ['ChatMessage', 'ChatMessageDeleted', 'Follow', 'Cheer', 'Sub', 'ReSub', 'GiftSub', 'GiftBomb', 'Raid', 'RewardRedemption', 'WatchStreak', 'HypeTrainStart', 'HypeTrainLevelUp', 'HypeTrainEnd', 'ViewerCountUpdate'],
  YouTube: ['Message', 'MessageDeleted', 'SuperChat', 'SuperSticker', 'NewSponsor', 'MemberMileStone', 'MembershipGift', 'NewSubscriber', 'StatisticsUpdated'],
};
function sbPerson(d) {
  const m = o(d.message), u = o(d.user || m.user), a = d.isAnonymous || m.isAnonymous || u.isAnonymous;
  if (a) return { username: '', displayname: 'Anonym', avatar: '' };
  const login = t(u.login, u.userName, m.username, d.user_login, d.userName, d.username, d.from_broadcaster_user_login), name = t(u.name, u.displayName, m.displayName, d.user_name, d.displayName, d.from_broadcaster_user_name, d.userName, d.username, login);
  // username = angezeigter Name: so nutzt ihn das ganze Programm auch bei Lumia
  return { username: name, displayname: name, login: login || name, avatar: bild(u.profileImageUrl, u.profilePicture, u.avatarUrl, u.avatar, m.profileImageUrl, d.profileImageUrl, d.avatar) };
}
const text = d => t(d.text, typeof d.message === 'string' ? d.message : '', o(d.message).message, o(d.message).text, o(d.message).displayMessage, d.systemMessage);
const stufe = x => { const z = n(String(x ?? '').replace(/\D/g, '')); return z >= 1000 ? z : z >= 1 && z <= 3 ? z * 1000 : 1000; };
export function vonStreamerbot(quelle, art, daten) {
  const d = o(daten), p = sbPerson(d), a = (alert, extra = {}, dynamic = {}) => ({ alarm: { alert, origin: quelle, extraSettings: { ...p, ...extra }, dynamic } });
  if (d.isTest === true && !p.username) p.username = p.displayname = 'Test';
  if (quelle === 'twitch') switch (art) {
    case 'ChatMessage': { const m = o(d.message), x = text(d); return x ? { chat: { type: 'chat', origin: 'twitch', data: { extraSettings: { ...p, username: p.login, message: x, userColor: t(m.color, o(d.user).color), id: t(m.msgId, d.messageId, d.msgId, d.id) } } } } : null; }
    case 'ChatMessageDeleted': { const id = t(d.targetMessageId, d.messageId, d.message_id, d.msgId); return id ? { chat: { type: 'chat', origin: 'twitch', data: { shouldRemove: id } } } : null; }
    case 'Follow': return a('twitch-follower');
    case 'Cheer': { const b = n(d.bits, o(d.message).bits); return b ? a('twitch-bits', { amount: b, message: text(d) }, { value: b }) : null; }
    case 'Sub': return a('twitch-subscriber', { subPlan: d.isPrime || o(d).is_prime ? 'Prime' : String(stufe(d.subTier ?? d.tier ?? d.sub_tier)), subMonths: 1, message: text(d) });
    case 'ReSub': return a('twitch-subscriber', { subPlan: d.isPrime || o(d).is_prime ? 'Prime' : String(stufe(d.subTier ?? d.tier ?? d.sub_tier)), subMonths: n(d.cumulativeMonths, d.cumulative_months, d.months) || 2, message: text(d) });
    case 'GiftSub': if (d.fromSubBomb || d.fromGiftBomb || o(d).fromCommunitySubGift || d.communityGiftId || d.community_gift_id) return null;   // gehört zur Bombe, die einen eigenen Alarm bekommt
      return a('twitch-giftSubscription', { giftAmount: 1, subPlan: String(stufe(d.subTier ?? d.tier)) });
    case 'GiftBomb': return a('twitch-giftSubscription', { giftAmount: n(d.gifts, d.giftCount, d.subBombCount, d.count, d.total, d.massGiftCount) || 1, subPlan: String(stufe(d.subTier ?? d.tier)) });
    case 'Raid': { const z = n(d.viewers, d.viewerCount) || 1; return a('twitch-raid', { viewers: z, amount: z }, { value: z }); }
    case 'RewardRedemption': return a('twitch-points', { rewardTitle: t(o(d.reward).title, d.rewardName, d.title), message: t(d.user_input, d.userInput) });
    case 'WatchStreak': return a('twitch-watchStreak', { streak: n(d.watchStreak, d.streak, d.streakCount, d.value) });
    case 'HypeTrainStart': return a('twitch-hypetrainStarted', { username: '', level: n(d.level) || 1 }, { value: n(d.level) || 1 });
    case 'HypeTrainLevelUp': return a('twitch-hypetrainLevelProgressed', { username: '', level: n(d.level) }, { value: n(d.level) });
    case 'HypeTrainEnd': return a('twitch-hypetrainEnded', { username: '', level: n(d.level) }, { value: n(d.level) });
    case 'ViewerCountUpdate': { const z = Number(d.viewers ?? d.viewerCount); return Number.isFinite(z) && z >= 0 ? { zuschauer: { plattform: 'twitch', zahl: Math.floor(z) } } : null; }
  }
  if (quelle === 'youtube') {
    const betrag = () => { const mikro = n(d.microAmount, d.amountMicros, o(d.message).amountMicros); const anzeige = t(d.amount, d.amountDisplayString, d.displayAmount, d.formattedAmount);
      return { amount: mikro ? mikro / 1e6 : typeof d.amount === 'number' ? d.amount : n(anzeige.replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '')), currency: t(d.currencyCode, d.currency) || (/€/.test(anzeige) ? 'EUR' : /\$/.test(anzeige) ? 'USD' : 'EUR') }; };
    switch (art) {
      case 'Message': { const x = text(d); return x ? { chat: { type: 'chat', origin: 'youtube', data: { extraSettings: { ...p, message: x, id: t(d.eventId, d.messageId, d.id, o(d.message).id) } } } } : null; }
      case 'MessageDeleted': { const id = t(d.targetMessageId, d.eventId, d.messageId, d.id); return id ? { chat: { type: 'chat', origin: 'youtube', data: { shouldRemove: id } } } : null; }
      case 'SuperChat': return a('youtube-superchat', { ...betrag(), message: text(d) });
      case 'SuperSticker': return a('youtube-supersticker', betrag());
      case 'NewSponsor': return a('youtube-member', { subMonths: 1, amount: 1 });
      case 'MemberMileStone': { const z = n(d.memberMonth, d.memberMonths, d.months) || 2; return a('youtube-member', { subMonths: z, months: z, amount: z, message: text(d) }); }
      case 'MembershipGift': { const z = n(d.count, d.giftCount, d.giftMembershipsCount, d.gifts) || 1; return a('youtube-memberGift', { giftAmount: z, amount: z }); }
      case 'NewSubscriber': return a('youtube-subscriber');
      case 'StatisticsUpdated': { const z = Number(d.concurrentViewers ?? o(d.statistics).concurrentViewers); return Number.isFinite(z) && z >= 0 ? { zuschauer: { plattform: 'youtube', zahl: Math.floor(z) } } : null; }
    }
  }
  return null;
}
const b64 = x => crypto.createHash('sha256').update(x).digest('base64');
export const sbAnmeldung = (passwort, salt, challenge) => b64(b64(passwort + salt) + challenge);

// ---------- TikFinity ----------
/** Übersetzer mit Gedächtnis: Geschenk-Serien (Rose ×1, ×2, ×3 …) werden erst am Ende einmal gemeldet; doppelte Meldungen fallen weg. */
export function tikfinityUebersetzer(raus, { serieMs = 8000 } = {}) {
  const serien = new Map(), gesehen = new Map();
  const neu = (k, ms) => { const j = Date.now(), alt = gesehen.get(k); if (gesehen.size > 3000) for (const [x, bis] of gesehen) if (bis < j || gesehen.size > 4000) gesehen.delete(x); if (alt && alt > j) return false; gesehen.set(k, j + ms); return true; };
  const wer = d => { const u = o(d.user), name = t(d.nickname, u.nickname, d.uniqueId, u.uniqueId); return { username: name, displayname: name, login: t(d.uniqueId, u.uniqueId) || name, avatar: bild(d.profilePictureUrl, u.profilePictureUrl, ...(o(d.userDetails).profilePictureUrls || [])) }; };
  const alarm = (alert, extraSettings, dynamic = {}) => raus({ alarm: { alert, origin: 'tiktok', extraSettings, dynamic } });
  const geschenk = (d, menge) => { const g = o(d.gift), x = o(d.extendedGiftInfo); const name = t(d.giftName, x.name, g.name); if (!name) return;
    alarm('tiktok-gift', { ...wer(d), giftName: name, giftId: String(d.giftId || g.gift_id || ''), coins: n(d.diamondCount, x.diamond_count) || 1, giftAmount: Math.max(1, menge), giftPictureUrl: bild(d.giftPictureUrl, ...(o(x.image).url_list || [])) }); };
  function rein(e) {
    const d = o(e.data), p = wer(d), id = t(String(d.msgId || '')); if (id && !neu(`${e.event}|${id}`, 600e3)) return;
    const pers = t(String(d.userId || '')) || p.login;
    switch (e.event) {
      case 'chat': if (t(d.comment)) raus({ chat: { type: 'chat', origin: 'tiktok', data: { extraSettings: { ...p, username: p.login, message: t(d.comment), id: id || undefined } } } }); return;
      case 'like': { const z = n(d.likeCount); if (z > 0) alarm('tiktok-like', { ...p, amount: z, totalLikeCount: n(d.totalLikeCount) }, { value: z }); return; }
      case 'follow': if (neu('folgt|' + pers, 3600e3)) alarm('tiktok-follower', p); return;
      case 'share': if (neu('teilt|' + pers, 30e3)) alarm('tiktok-share', p); return;
      case 'subscribe': if (neu('abo|' + pers, 600e3)) alarm('tiktok-superFan', { ...p, subMonths: n(d.subMonth) || 1 }); return;
      case 'member': return alarm('tiktok-entrance', p);
      case 'roomUser': { const z = Number(d.viewerCount); if (Number.isFinite(z) && z >= 0 && d.viewerCount !== null) raus({ zuschauer: { plattform: 'tiktok', zahl: Math.floor(z) } }); return; }
      case 'gift': {
        const g = o(d.gift), menge = n(d.repeatCount, g.repeat_count) || 1, serie = Number(d.giftType ?? g.gift_type) === 1, fertig = !!(d.repeatEnd ?? g.repeat_end), k = [pers, d.giftId || t(d.giftName), d.groupId || ''].join('|');
        if (!serie) return geschenk(d, menge);
        const s = serien.get(k); if (s) clearTimeout(s.uhr);
        if (!s && !neu('serie|' + k + (d.groupId ? '' : '|' + menge), d.groupId ? 600e3 : 3000) && !fertig) return;   // Nachzügler einer schon gemeldeten Serie
        if (fertig && !s && gesehen.get('fertig|' + k) > Date.now()) return;
        const ende = () => { serien.delete(k); gesehen.set('fertig|' + k, Date.now() + (d.groupId ? 600e3 : 3000)); const x = serie_max(s, d, menge); geschenk(x.d, x.menge); };
        if (fertig) return ende();
        const x = serie_max(s, d, menge); serien.set(k, { ...x, uhr: setTimeout(ende, serieMs) });   // Ende-Meldung kommt nicht immer an → nach Ruhe trotzdem melden
      }
    }
  }
  const serie_max = (s, d, menge) => (s && s.menge > menge ? { d: s.d, menge: s.menge } : { d, menge });
  return { rein, ende: () => { for (const s of serien.values()) clearTimeout(s.uhr); serien.clear(); } };
}

// ---------- Verbindungen (verbinden sich von selbst neu) ----------
function verbindung({ name, stand, melden, adresse, offen, nachricht, zu = () => {} }) {
  let ws = null, uhr = null, warte = null;
  const setzen = x => { Object.assign(stand, x); melden(); };
  function trennen() { clearTimeout(uhr); clearTimeout(warte); if (ws) { const w = ws; ws = null; w.onclose = w.onerror = w.onmessage = w.onopen = null; try { w.close(); } catch {} } zu(); }
  function verbinden() {
    trennen(); const url = adresse(); if (!url) return setzen({ status: 'aus', fehler: '' });
    if (stand.status !== 'getrennt') setzen({ status: 'verbinde', fehler: '' });
    const spaeter = fehler => { trennen(); setzen({ status: 'getrennt', fehler }); uhr = setTimeout(verbinden, 5000); };
    let w; try { w = ws = new WebSocket(url); } catch { return setzen({ status: 'fehler', fehler: 'Die Adresse ist ungültig.' }); }
    const bereit = () => { clearTimeout(warte); setzen({ status: 'verbunden', fehler: '', seit: new Date().toISOString() }); };
    warte = setTimeout(() => spaeter(`${name} antwortet nicht.`), 10000);
    w.onopen = () => offen({ senden: x => w.send(JSON.stringify(x)), bereit });
    w.onmessage = m => { let e; try { e = JSON.parse(typeof m.data === 'string' ? m.data : String(m.data)); } catch { return; } if (e && typeof e === 'object') try { nachricht(e, { senden: x => w.send(JSON.stringify(x)), bereit, abbruch: f => { trennen(); setzen({ status: 'fehler', fehler: f }); } }); } catch (x) { console.error(name, x.message); } };
    w.onerror = () => {}; w.onclose = () => spaeter(stand.status === 'verbunden' ? `Verbindung zu ${name} unterbrochen.` : `Keine Verbindung – läuft ${name}, und ist der Server dort eingeschaltet?`);
  }
  return { verbinden, trennen };
}
const url = (z, pfad = '/') => (z ? `ws://${z.host}:${z.port}${pfad}` : '');
export function streamerbot({ ziel, plattformen, passwort, raus, felder, melden }) {
  const stand = { status: 'aus', fehler: '', ereignisse: 0 };
  const abonnieren = v => v.senden({ request: 'Subscribe', id: 'live-studio-abo', events: Object.fromEntries(Object.entries(SB_EVENTS).filter(([k]) => plattformen().includes(k.toLowerCase()))) });
  const v = verbindung({ name: 'Streamer.bot', stand, melden, adresse: () => url(ziel()), offen: x => { setTimeout(() => { if (stand.status === 'verbinde' || stand.status === 'getrennt') try { abonnieren(x); } catch {} }, 1500); },   // ältere Versionen schicken kein „Hello“
    nachricht(e, x) {
      if (e.request === 'Hello') { if (!e.authentication) return abonnieren(x);
        if (!passwort()) return x.abbruch('Streamer.bot verlangt ein Passwort – bitte unten eintragen.');
        return x.senden({ request: 'Authenticate', id: 'live-studio-login', authentication: sbAnmeldung(passwort(), e.authentication.salt, e.authentication.challenge) }); }
      if (e.id === 'live-studio-login') return e.status === 'ok' ? abonnieren(x) : x.abbruch('Streamer.bot lehnt das Passwort ab.');
      if (e.id === 'live-studio-abo') return e.status === 'ok' ? x.bereit() : x.abbruch(/auth/i.test(String(e.error || '')) ? 'Streamer.bot verlangt ein Passwort – bitte unten eintragen.' : 'Streamer.bot lehnt die Ereignis-Liste ab (Version zu alt?).');
      const q = String(o(e.event).source || '').toLowerCase(), art = o(e.event).type; if (!plattformen().includes(q) || !(SB_EVENTS[q === 'twitch' ? 'Twitch' : 'YouTube'] || []).includes(art)) return;
      felder('Streamer.bot', `${q}.${art}`, e.data); const r = vonStreamerbot(q, art, e.data); if (r) { if (!r.zuschauer) stand.ereignisse++; raus(r); }
    } });
  return { stand, ...v };
}
export function tikfinity({ ziel, raus, felder, melden, serieMs }) {
  const stand = { status: 'aus', fehler: '', ereignisse: 0 }, u = tikfinityUebersetzer(r => { if (!r.zuschauer) stand.ereignisse++; raus(r); }, { serieMs });
  const v = verbindung({ name: 'TikFinity', stand, melden, adresse: () => url(ziel()), offen: x => x.bereit(), zu: () => u.ende(), nachricht(e) { if (typeof e.event !== 'string') return; felder('TikFinity', e.event, e.data); u.rein(e); } });
  return { stand, ...v };
}

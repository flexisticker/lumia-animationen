// Twitch ohne Zusatzprogramm: Alarme, Chat und Zuschauerzahl direkt von Twitch (EventSub über WebSocket) mit der Anmeldung aus „Moderation“.
// Reines Lesen: außer den Anmeldungen der Ereignisse (POST /eventsub/subscriptions) wird nichts geschickt. Feldnamen aus @twurple/eventsub-base 8.2.0.
const o = x => (x && typeof x === 'object' ? x : {}), t = x => (typeof x === 'string' ? x.trim().slice(0, 300) : ''), n = x => (Number.isFinite(Number(x)) ? Number(x) : 0);
export const LESE_RECHTE = ['moderator:read:followers', 'bits:read', 'channel:read:redemptions', 'channel:read:hype_train', 'user:read:chat'];
const ICH = i => ({ broadcaster_user_id: i }), MOD = i => ({ broadcaster_user_id: i, moderator_user_id: i }), CHAT = i => ({ broadcaster_user_id: i, user_id: i });
/** [Ereignis, Version, Bedingung, nötiges Recht, Name für die Anzeige] */
export const ABOS = [
  ['channel.chat.notification', '1', CHAT, 'user:read:chat', 'Abos'], ['channel.chat.message', '1', CHAT, 'user:read:chat', 'Chat'], ['channel.chat.message_delete', '1', CHAT, 'user:read:chat', 'Chat'],
  ['channel.follow', '2', MOD, 'moderator:read:followers', 'Follower'], ['channel.bits.use', '1', ICH, 'bits:read', 'Bits'], ['channel.raid', '1', i => ({ to_broadcaster_user_id: i }), '', 'Raids'],
  ['channel.channel_points_custom_reward_redemption.add', '1', ICH, 'channel:read:redemptions', 'Kanalpunkte'],
  ['channel.hype_train.begin', '2', ICH, 'channel:read:hype_train', 'Hype Train'], ['channel.hype_train.progress', '2', ICH, 'channel:read:hype_train', 'Hype Train'], ['channel.hype_train.end', '2', ICH, 'channel:read:hype_train', 'Hype Train'],
];
/** Übersetzer mit Gedächtnis (Hype-Train-Stufe) → {alarm} | {chat} | null; `wer` = Twitch-Kennung für das Profilbild */
export function twitchUebersetzer() {
  let stufe = 0;
  return (art, daten) => {
    const d = o(daten), p = (vor, anonym) => { if (anonym) return { username: '', displayname: 'Anonym', avatar: '' }; const login = t(d[vor + '_login']), name = t(d[vor + '_name']) || login; return { username: name, displayname: name, login, avatar: '' }; };
    const a = (alert, wen, extra = {}, dynamic = {}) => ({ alarm: { alert, origin: 'twitch', extraSettings: { ...wen, ...extra }, dynamic }, wer: wen.login ? String(d.user_id || d.chatter_user_id || d.from_broadcaster_user_id || '') : '' });
    const zug = alert => a(alert, { username: '', displayname: '' }, { level: n(d.level) || 1 }, { value: n(d.level) || 1 });
    switch (art) {
      case 'channel.chat.message': { const x = t(o(d.message).text); return x ? { chat: { type: 'chat', origin: 'twitch', data: { extraSettings: { ...p('chatter_user'), username: t(d.chatter_user_login), message: x, userColor: t(d.color), id: t(d.message_id) } } } } : null; }
      case 'channel.chat.message_delete': return t(d.message_id) ? { chat: { type: 'chat', origin: 'twitch', data: { shouldRemove: t(d.message_id) } } } : null;
      case 'channel.follow': return a('twitch-follower', p('user'));
      case 'channel.bits.use': return n(d.bits) > 0 ? a('twitch-bits', p('user', !d.user_login), { amount: n(d.bits), message: t(o(d.message).text) }, { value: n(d.bits) }) : null;
      case 'channel.raid': { const z = n(d.viewers) || 1; return a('twitch-raid', p('from_broadcaster_user'), { viewers: z, amount: z }, { value: z }); }
      case 'channel.channel_points_custom_reward_redemption.add': return a('twitch-points', p('user'), { rewardTitle: t(o(d.reward).title), message: t(d.user_input) });
      case 'channel.hype_train.begin': stufe = n(d.level) || 1; return zug('twitch-hypetrainStarted');
      case 'channel.hype_train.progress': { if (n(d.level) <= stufe) return null; const erst = !stufe; stufe = n(d.level); return erst ? null : zug('twitch-hypetrainLevelProgressed'); }   // kommt bei jedem Beitrag, nur eine neue Stufe zählt
      case 'channel.hype_train.end': stufe = 0; return zug('twitch-hypetrainEnded');
      case 'channel.chat.notification': {
        const wen = p('chatter_user', d.chatter_is_anonymous === true), x = o(d[d.notice_type]), plan = x.is_prime === true ? 'Prime' : String(x.sub_tier || '1000'), text = t(o(d.message).text);
        switch (d.notice_type) {   // „shared_chat_…“ gehört zum Kanal eines anderen und steht absichtlich nicht hier
          case 'sub': return a('twitch-subscriber', wen, { subPlan: plan, subMonths: 1, message: text });
          case 'resub': return a('twitch-subscriber', wen, { subPlan: plan, subMonths: n(x.cumulative_months) || 2, message: text });
          case 'gift_paid_upgrade': case 'prime_paid_upgrade': return a('twitch-subscriber', wen, { subPlan: plan, subMonths: 1, message: text });
          case 'sub_gift': return x.community_gift_id ? null : a('twitch-giftSubscription', wen, { giftAmount: 1, subPlan: plan });   // Teil einer Bombe: die hat einen eigenen Alarm
          case 'community_sub_gift': return a('twitch-giftSubscription', wen, { giftAmount: n(x.total) || 1, subPlan: plan });
          case 'watch_streak': return a('twitch-watchStreak', wen, { streak: n(x.streak_count ?? x.streak ?? x.count) });
        }
      }
    }
    return null;
  };
}
const NEU = 'Bitte einmal neu verbinden: Studio → Moderation → Twitch „Trennen“, dann „Verbinden“.';
/** konto = mod.twitch (ruf, g, daten), an() = ist diese Quelle gewählt? */
export function twitchDirekt({ an, konto, rechte, raus, felder, melden, url = 'wss://eventsub.wss.twitch.tv/ws', zaehlMs = 30000 }) {
  const stand = { status: 'aus', fehler: '', ereignisse: 0, fehlt: [], live: null }; let ws = null, uhr = null, puls = null, lauf = 0, versuch = 0, nutzer = '', gesehen = new Set(), ueb = twitchUebersetzer(); const bilder = new Map();
  const setzen = x => { Object.assign(stand, x); melden(); }, zu = w => { if (!w) return; w.onopen = w.onclose = w.onerror = w.onmessage = null; try { w.close(); } catch {} };
  function trennen() { lauf++; clearTimeout(uhr); clearTimeout(puls); zu(ws); ws = null; stand.live = null; }
  const spaeter = fehler => { trennen(); setzen({ status: 'getrennt', fehler }); uhr = setTimeout(verbinden, Math.min(60000, 3000 * 2 ** Math.min(versuch++, 5))); };
  async function bild(id) {
    if (!/^\d{1,20}$/.test(id)) return ''; if (bilder.has(id)) return bilder.get(id);
    const r = await Promise.race([konto.ruf('GET', '/users', { id }).catch(() => null), new Promise(f => setTimeout(f, 2000, null))]); const b = String(o((o(o(r).j).data || [])[0]).profile_image_url || ''), gut = /^https:\/\//.test(b) ? b.slice(0, 500) : '';
    if (r) { if (bilder.size > 1000) bilder.delete(bilder.keys().next().value); bilder.set(id, gut); } return gut;
  }
  async function abonnieren(sitzung, nr) {
    const hat = await rechte(), fehlt = new Set(); let gut = 0, grund = '';
    if (nr !== lauf) return;
    await Promise.all(ABOS.map(async ([type, version, bed, recht, name]) => {
      if (recht && !hat.includes(recht)) return void fehlt.add(name);
      try { const r = await konto.ruf('POST', '/eventsub/subscriptions', {}, { type, version, condition: bed(nutzer), transport: { method: 'websocket', session_id: sitzung } });
        if (r.status === 202 || r.status === 200 || r.status === 409) gut++; else { fehlt.add(name); if (r.status === 429) grund = 'Twitch nimmt gerade keine weitere Verbindung an.'; } } catch (e) { fehlt.add(name); grund = e.message; }
    }));
    if (nr !== lauf) return; const l = [...fehlt];
    if (gut < 2) { const s = !hat.includes('user:read:chat'); if (s) { trennen(); return setzen({ status: 'fehler', fehlt: l, fehler: 'Deiner Twitch-Anmeldung fehlen Leserechte. ' + NEU }); } return spaeter(grund || 'Twitch lehnt die Ereignisse ab.'); }
    versuch = 0; setzen({ status: 'verbunden', fehlt: l, fehler: l.length ? `Kommt noch nicht an: ${l.join(', ')}. ${NEU}` : '', seit: new Date().toISOString() });
  }
  function oeffnen(adresse, alt) {   // alt = bisherige Verbindung beim Umzug: bleibt offen, bis die neue begrüßt
    const nr = lauf; let w, still = 0; try { w = new WebSocket(adresse); } catch { return spaeter('Keine Verbindung zu Twitch.'); } if (!alt) ws = w;
    const wach = ms => { clearTimeout(puls); puls = setTimeout(() => spaeter('Twitch meldet sich nicht mehr, neuer Versuch läuft.'), ms); }; if (!alt) wach(15000);
    w.onerror = () => {}; w.onclose = () => { if (nr === lauf && (ws === w || alt)) spaeter('Verbindung zu Twitch unterbrochen, neuer Versuch läuft.'); };
    w.onmessage = async m => { let e; try { e = JSON.parse(String(m.data)); } catch { return; } if (nr !== lauf) return; const M = o(o(e).metadata), P = o(o(e).payload), S = o(P.session);
      if (still) wach(still);
      if (M.message_type === 'session_welcome') { still = (n(S.keepalive_timeout_seconds) || 10) * 1000 + 5000; wach(still); if (alt) { ws = w; zu(alt); alt = null; return; } return abonnieren(String(S.id || ''), nr); }
      if (M.message_type === 'session_reconnect') { let u; try { u = new URL(S.reconnect_url); } catch { return; } if (u.protocol !== new URL(url).protocol || (u.hostname !== new URL(url).hostname && !/\.twitch\.tv$/.test(u.hostname))) return; return oeffnen(u.href, w); }
      if (M.message_type === 'revocation') return spaeter('Twitch hat ein Ereignis abgemeldet, neuer Versuch läuft.');
      if (M.message_type !== 'notification') return;
      if (gesehen.has(M.message_id) || Date.now() - Date.parse(M.message_timestamp) > 600000) return; gesehen.add(M.message_id); if (gesehen.size > 2000) gesehen = new Set([...gesehen].slice(-1000));
      const art = String(o(P.subscription).type || ''); if (!ABOS.some(x => x[0] === art)) return; felder('Twitch', art, P.event); const r = ueb(art, P.event); if (!r) return; stand.ereignisse++;
      if (r.alarm && r.wer) r.alarm.extraSettings.avatar = await bild(r.wer); raus(r); };
  }
  function verbinden() {
    trennen(); if (!an()) return setzen({ status: 'aus', fehler: '', fehlt: [] }); const g = konto.g();
    if (konto.daten().status !== 'verbunden' || !g || !g.nutzer) return setzen({ status: 'fehler', fehlt: [], fehler: 'Twitch ist noch nicht angemeldet: Studio → Moderation.' });
    if (nutzer !== g.nutzer) { nutzer = g.nutzer; ueb = twitchUebersetzer(); } if (stand.status !== 'getrennt') setzen({ status: 'verbinde', fehler: '' }); oeffnen(url);
  }
  setInterval(async () => { if (stand.status !== 'verbunden') return; const nr = lauf; try { const r = await konto.ruf('GET', '/streams', { user_id: nutzer }); if (nr !== lauf || r.status !== 200 || !Array.isArray(r.j.data)) return; const s = r.j.data[0]; stand.live = !!s; if (s && Number.isFinite(Number(s.viewer_count))) raus({ zuschauer: { plattform: 'twitch', zahl: Math.max(0, Math.floor(Number(s.viewer_count))) } }); } catch {} }, zaehlMs);
  return { stand, verbinden, trennen, /** nach An-/Abmeldung in „Moderation“ */ pruefen() { const da = konto.daten().status === 'verbunden', g = konto.g(); if (an() && (da !== ['verbunden', 'verbinde', 'getrennt'].includes(stand.status) || (da && g && g.nutzer !== nutzer))) verbinden(); } };
}

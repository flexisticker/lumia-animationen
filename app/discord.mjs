// Discord-Einblendung: Adresse prüfen und (nur bei echten Discord-Einladungen) nachsehen, ob sie noch gilt. Es wird nur gelesen, nie etwas an Discord geschickt.
export function discordAdresse(text) {
  let t = String(text || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, ''); if (!t) return null;
  if (/^[A-Za-z0-9-]{2,40}$/.test(t)) t = 'discord.gg/' + t;   // nur der Code eingetippt
  const m = t.match(/^((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,20})((?:\/[A-Za-z0-9._~%-]+)*)$/i); if (!m || t.length > 90) return null;
  const wirt = m[1].toLowerCase(), code = ((wirt === 'discord.gg' && m[2].match(/^\/([A-Za-z0-9-]{2,40})$/)) || (/^(ptb\.|canary\.)?discord(app)?\.com$/.test(wirt) && m[2].match(/^\/invite\/([A-Za-z0-9-]{2,40})$/i)) || [])[1] || '';
  const kurz = code ? 'discord.gg/' + code : wirt + m[2]; return { text: kurz, link: 'https://' + kurz, code };
}
const zahl = v => (Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
export async function einladungHolen(code, basis = 'https://discord.com') {
  let r; try { r = await fetch(`${basis}/api/v10/invites/${encodeURIComponent(code)}?with_counts=true`, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(8000) }); } catch { return { ok: null, grund: 'Discord war gerade nicht erreichbar.' }; }
  if (r.status === 404) return { ok: false, grund: 'Diese Einladung gibt es nicht (mehr). Leg in Discord eine neue an: Server-Name → Leute einladen → „Einladungslink bearbeiten“ → „Läuft ab: Nie“.' };
  if (!r.ok) return { ok: null, grund: 'Discord hat gerade nicht geantwortet (' + r.status + ').' };
  const d = await r.json().catch(() => null); if (!d || !d.guild) return { ok: false, grund: 'Das ist keine Einladung zu einem Server.' };
  return { ok: true, name: String(d.guild.name || '').slice(0, 100), mitglieder: zahl(d.approximate_member_count), online: zahl(d.approximate_presence_count), bis: typeof d.expires_at === 'string' && !Number.isNaN(Date.parse(d.expires_at)) ? Date.parse(d.expires_at) : 0 };
}

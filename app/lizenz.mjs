// Lizenz der Windows-Fassung: Lizenzcode bei der Vedly-Zentrale freischalten, unterschriebene Lizenz prüfen, regelmäßig bestätigen.
// Ohne Internet gilt die letzte Lizenz höchstens 30 Tage weiter. Kann etwas nicht geprüft werden, gilt es als nicht freigeschaltet.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export const ZENTRALE = 'https://lizenz.vedly.de';
// Öffentlicher Schlüssel der Zentrale (nicht geheim; der Gegenschlüssel liegt nur dort)
const SCHLUESSEL = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA3u3S0i5Ntv4hPM5hA9kPAdILQMw/NPvWiLIfmvrlzXc=
-----END PUBLIC KEY-----`;
const TAG = 864e5;
export class LizenzFehler extends Error { constructor(text, status = 0) { super(text); this.status = status; } }
/** Unterschriebenen Text „<Daten>.<Signatur>“ prüfen → Inhalt oder null. */
export function geprueft(text, art, schluessel = SCHLUESSEL) {
  try {
    const [p, s, mehr] = String(text || '').split('.'); if (!p || !s || mehr !== undefined) return null;
    if (!crypto.verify(null, Buffer.from(p), schluessel, Buffer.from(s, 'base64url'))) return null;
    const d = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); return d && d.v === art ? d : null;
  } catch { return null; }
}
const datum = t => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
export function lizenz({ ordner, version = '', zentrale = ZENTRALE, schluessel = SCHLUESSEL }) {
  const datei = path.join(ordner, 'lizenz.json');
  let st = (() => { try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch { return {}; } })();
  const sichern = () => { fs.writeFileSync(datei + '.tmp', JSON.stringify(st, null, 2)); fs.renameSync(datei + '.tmp', datei); };
  if (!/^[0-9a-f-]{36}$/.test(st.installId || '')) { st = { installId: crypto.randomUUID() }; sichern(); }
  async function ruf(weg, daten, ms = 15000) {
    let r, d = {};
    try { r = await fetch(`${zentrale}/api/v1/live-studio/${weg}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(daten), signal: AbortSignal.timeout(ms), redirect: 'error' }); }
    catch { throw new LizenzFehler('Keine Verbindung zum Lizenz-Server. Bitte Internetverbindung prüfen.'); }
    try { d = await r.json(); } catch {}
    if (!r.ok) throw new LizenzFehler(String(d.error || `Lizenz-Server antwortet mit ${r.status}`).slice(0, 300), r.status);
    return d;
  }
  const inhalt = () => geprueft(st.text, 'ls1', schluessel);
  function stand(jetzt = Date.now()) {
    const l = inhalt(), nein = grund => ({ ok: false, grund, name: l ? l.name : '' });
    if (st.gesperrt) return nein(st.gesperrt);
    if (!l || l.installId !== st.installId) return nein('');
    if (l.validUntil && Date.parse(l.validUntil) + TAG <= jetzt) return nein(`Dein Zugang ist seit dem ${datum(l.validUntil)} abgelaufen.`);
    if (!(Date.parse(l.leaseUntil) > jetzt)) return nein('Die Lizenz konnte seit 30 Tagen nicht bestätigt werden. Bitte mit dem Internet verbinden.');
    return { ok: true, grund: '', name: l.name, art: l.art, code: '…' + l.keyHint, gueltigBis: l.validUntil || null, bezahltBis: l.bezahltBis || null, offlineBis: l.leaseUntil };
  }
  function nehmen(text) { const l = geprueft(text, 'ls1', schluessel); if (!l || l.installId !== st.installId) throw new LizenzFehler('Die Antwort des Lizenz-Servers ist ungültig.'); st = { installId: st.installId, text, bestaetigt: new Date().toISOString() }; sichern(); }
  const pc = () => os.hostname().slice(0, 60);
  return {
    stand, zentrale, schluessel,
    zugang: () => { const l = inhalt(); return l ? { licenseId: l.id, installId: st.installId } : null; },
    ruf,
    async freischalten(code) {
      const key = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
      if (!/^LIVE(-[A-Z0-9]{4}){4}$/.test(key)) throw new LizenzFehler('Der Code sieht so aus: LIVE-XXXX-XXXX-XXXX-XXXX. Bitte genau so eingeben wie in der Mail.');
      nehmen((await ruf('activate', { key, installId: st.installId, pc: pc(), version })).license); return stand();
    },
    /** Lizenz bestätigen. Ohne Verbindung bleibt alles, wie es ist (dann zählt die 30-Tage-Frist). */
    async bestaetigen(ms) {
      const l = inhalt(); if (!l) return stand();
      try { const r = await ruf('checkin', { licenseId: l.id, installId: st.installId, pc: pc(), version }, ms);
        if (r.gesperrt) { st.gesperrt = String(r.grund || 'Dein Zugang ist gesperrt.').slice(0, 300); if (r.neu) delete st.text; sichern(); } else nehmen(r.license);
      } catch (e) { if (!(e instanceof LizenzFehler)) throw e; }
      return stand();
    },
    async abmelden() { const l = inhalt(); if (l) await ruf('release', { licenseId: l.id, installId: st.installId }); st = { installId: st.installId }; sichern(); },
  };
}

// Einstieg der Windows-Fassung (gestartet von Live-Studio.exe): Lizenz prüfen, bereitliegendes Update einsetzen, Videos/Musik laden – erst dann läuft der Server.
// Solange etwas fehlt, zeigt die gleiche Adresse eine Einrichtungsseite, die nur an diesem PC erreichbar ist (127.0.0.1).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lizenz as lizenzAuf } from './lizenz.mjs';
import { aktualisierung } from './aktualisierung.mjs';
import { programm, UMSCHALTEN } from './programm.mjs';
const HIER = path.dirname(fileURLToPath(import.meta.url)), VERSION = path.join(HIER, '..');
const PROGRAMM = process.env.LS_PROGRAMM || path.resolve(VERSION, '..', '..'), BASIS = process.env.LS_BASIS;
if (!BASIS) { console.error('LS_BASIS fehlt'); process.exit(1); }
const DATEN = path.join(BASIS, 'daten'), MEDIEN = path.join(BASIS, 'medien'), LADEN = path.join(BASIS, 'laden');
fs.mkdirSync(DATEN, { recursive: true });
const v = JSON.parse(fs.readFileSync(path.join(VERSION, 'version.json'), 'utf8'));
const PORT = Number(process.env.PORT) || 8120, BELEGT = 5;
Object.assign(process.env, { PORT: String(PORT), DATA_DIR: DATEN, MEDIA_DIR: MEDIEN, NODE_ENV: 'production', LS_FEST: '1' });
// Endet das Startprogramm (auch durch Absturz), endet der Server mit
if (process.env.LS_STDIN === '1') { process.stdin.resume(); process.stdin.on('end', () => process.exit(0)); process.stdin.on('error', () => process.exit(0)); }
const E_DATEI = path.join(DATEN, 'programm.json'), einstellung = (() => { try { return JSON.parse(fs.readFileSync(E_DATEI, 'utf8')); } catch { return {}; } })();
const sichern = () => fs.writeFileSync(E_DATEI, JSON.stringify(einstellung, null, 2));
const TEST = v.test === true ? { zentrale: v.zentrale, schluessel: v.schluessel } : {};   // nur in Prüf-Paketen gesetzt (werkzeuge/test/windowstest.cjs, windows/programm/test.ps1)
const lizenz = lizenzAuf({ ordner: DATEN, version: v.version, ...TEST });
const updates = aktualisierung({ programm: PROGRAMM, medien: MEDIEN, laden: LADEN, build: v.build, lizenz, erlaubtHttp: v.test === true });
const SETTINGS = path.join(DATEN, 'einstellungen.json'), FLAGGE = path.join(BASIS, 'einrichtung.txt');
const kanalFehlt = () => !fs.existsSync(SETTINGS);

// ---------- Einrichtungsseite ----------
let seite = null, weiter = null, info = { schritt: 'start', text: '' };
const BILDER = { '/einrichtung.css': ['einrichtung.css', 'text/css; charset=utf-8'], '/einrichtung.js': ['einrichtung.js', 'text/javascript; charset=utf-8'], '/michamodus.png': ['michamodus.png', 'image/png'], '/3dbymicha.png': ['3dbymicha.png', 'image/png'] };
const json = (res, c, o) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const standJson = () => { const l = lizenz.stand(), s = updates.status; return { einrichtung: true, schritt: info.schritt, text: info.text, version: v.version, grund: l.grund, name: l.name || '', kanalFehlt: kanalFehlt(), fertig: s.fertig, gesamt: s.gesamt }; };
async function behandeln(req, res) {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  if (!['127.0.0.1', 'localhost'].includes(host)) return json(res, 421, { fehler: 'Einrichtung nur an diesem PC über http://localhost möglich.' });
  const p = new URL(req.url, 'http://x').pathname;
  if (req.method === 'POST') {
    const sfs = req.headers['sec-fetch-site'];
    if (req.headers['x-mm'] !== '1' || (sfs && sfs !== 'same-origin')) return json(res, 403, { fehler: 'Anfrage abgelehnt' });
    let b = ''; for await (const c of req) { b += c; if (b.length > 4000) return json(res, 413, { fehler: 'zu groß' }); }
    let d; try { d = JSON.parse(b || '{}'); } catch { return json(res, 400, { fehler: 'ungültig' }); }
    if (p === '/einrichtung/code' && info.schritt === 'code') {
      const name = String(d.kanal || '').replace(/[\p{Cc}\p{Cf}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (kanalFehlt() && !name) return json(res, 400, { fehler: 'Bitte den Namen deines Kanals eintragen.' });
      if (info.laeuft) return json(res, 429, { fehler: 'Läuft schon …' }); info.laeuft = true;
      try { await lizenz.freischalten(d.code); } catch (e) { return json(res, 400, { fehler: e.message }); } finally { info.laeuft = false; }
      if (kanalFehlt()) fs.writeFileSync(SETTINGS, JSON.stringify({ eigenerKanal: name }, null, 2));
      json(res, 200, { ok: true }); if (weiter) weiter(); return;
    }
    if (p === '/einrichtung/nochmal') { if (weiter) weiter(); return json(res, 200, { ok: true }); }
    return json(res, 404, { fehler: 'unbekannt' });
  }
  if (p === '/einrichtung/stand') return json(res, 200, standJson());
  if (BILDER[p]) { res.writeHead(200, { 'content-type': BILDER[p][1], 'cache-control': 'no-store' }); return res.end(fs.readFileSync(path.join(HIER, 'einrichtung', BILDER[p][0]))); }
  if (p.startsWith('/api/') || p.startsWith('/quelle/')) return json(res, 503, { fehler: 'Live-Studio ist noch nicht eingerichtet.' });
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
  res.end(fs.readFileSync(path.join(HIER, 'einrichtung', 'index.html')));
}
const portFehler = e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} ist belegt` : e.message); process.exit(e.code === 'EADDRINUSE' ? BELEGT : 1); };
async function zeigen(schritt, text = '') {
  Object.assign(info, { schritt, text }); if (seite) return;
  seite = http.createServer((q, s) => behandeln(q, s).catch(e => { console.error(e); if (!s.headersSent) json(s, 500, { fehler: 'Interner Fehler' }); }));
  seite.on('error', portFehler); await new Promise(r => seite.listen(PORT, '127.0.0.1', r)); fs.writeFileSync(FLAGGE, schritt);
  updates.bestaetigen();   // auch die Einrichtungsseite zeigt: diese Fassung startet
}
const klick = (ms = 0) => new Promise(r => { const t = ms ? setTimeout(() => { weiter = null; r(); }, ms) : null; weiter = () => { clearTimeout(t); weiter = null; r(); }; });

// ---------- Ablauf ----------
await lizenz.bestaetigen(8000);
while (!lizenz.stand().ok) { await zeigen('code'); await klick(); }
if (einstellung.auto !== false || einstellung.jetzt) { delete einstellung.jetzt; sichern(); if (await updates.einsetzen()) { console.log('Update eingesetzt – Neustart'); process.exit(UMSCHALTEN); } }
while (!updates.medienDa()) {   // erster Start (oder Dateien fehlen): Videos und Musik laden
  await zeigen('laden');
  try { const u = await updates.liste(); if (!u) throw new Error('Die Videos und die Musik sind noch nicht veröffentlicht. Bitte später noch einmal versuchen.');
    await updates.ladenAlle(updates.fehlendeMedien(u)); updates.medienEinsetzen(u); updates.status.phase = 'ruhe'; }
  catch (e) { console.error('Medien:', e.message); await zeigen('fehler', e.message); if (!lizenz.stand().ok) { await zeigen('code'); } await klick(60000); }
}
if (seite) { info.schritt = 'fertig'; await new Promise(r => setTimeout(r, 1500)); seite.closeAllConnections?.(); await new Promise(r => { seite.close(r); seite.closeAllConnections?.(); }); }
fs.rmSync(FLAGGE, { force: true });
programm.einrichten({ version: v.version, build: v.build, lizenz, updates, einstellung, sichern, ...(v.test === true ? { erstNach: 1500, takt: 500 } : {}) });
await import('./server.mjs');
// Antwortet der Server, gilt die Fassung als gesund (sonst geht das Startprogramm auf die vorige zurück)
for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 1000)); try { const r = await fetch(`http://127.0.0.1:${PORT}/api/programm`, { signal: AbortSignal.timeout(3000) }); if (r.status < 500) { updates.bestaetigen(); console.log('Bereit'); break; } } catch {} }

// Live-Studio auf dem Stream Deck. Läuft in der Stream-Deck-App (Node 24), ohne fremde Pakete.
// Verbindet sich mit der App (WebSocket am eigenen PC) und mit dem Live-Studio (Live-Stand per Server-Sent Events, Befehle per POST).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { FUNKTIONEN, funktion, belegung, bildName } from './funktionen.js';
const BILDER = path.join(path.dirname(fileURLToPath(import.meta.url)), '../imgs/tasten'), FELD = 'com.flexisticker.livestudio.feld';
const arg = n => { const i = process.argv.indexOf('-' + n); return i < 0 ? '' : process.argv[i + 1]; };
let info = {}; try { info = JSON.parse(arg('info') || '{}'); } catch {}
const groesse = {}; for (const d of info.devices || []) groesse[d.id] = d.size;
const tasten = new Map(), ort = {}; let global = {}, stand = null, online = false, grund = 'Verbinde …', offenesFeld = null, verbindung = null, neuTimer = null, globalDa = false;

// ---------- Stream-Deck-App ----------
const ws = new WebSocket('ws://127.0.0.1:' + Number(arg('port')));
const sende = o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
ws.onopen = () => { sende({ event: arg('registerEvent'), uuid: arg('pluginUUID') }); sende({ event: 'getGlobalSettings', context: arg('pluginUUID') }); };
ws.onclose = () => process.exit(0);
ws.onmessage = m => {
  let e; try { e = JSON.parse(String(m.data)); } catch { return; } const p = e.payload || {};
  if (e.event === 'willAppear') { tasten.set(e.context, { action: e.action, device: e.device, koord: p.coordinates, settings: p.settings || {}, bild: null, text: null }); zeichnen(e.context); }
  else if (e.event === 'willDisappear') tasten.delete(e.context);
  else if (e.event === 'didReceiveSettings') { const t = tasten.get(e.context); if (t) { t.settings = p.settings || {}; zeichnen(e.context); } }
  else if (e.event === 'didReceiveGlobalSettings') { globalDa = true; const alt = JSON.stringify(global); global = p.settings || {}; if (JSON.stringify(global) !== alt || !verbindung) verbinden(); }
  else if (e.event === 'deviceDidConnect' || e.event === 'deviceDidChange') { if (e.deviceInfo) groesse[e.device] = e.deviceInfo.size; alle(); }
  else if (e.event === 'keyDown') druck(e.context).catch(() => sende({ event: 'showAlert', context: e.context }));
  else if (e.event === 'propertyInspectorDidAppear') { offenesFeld = { action: e.action, context: e.context }; feldMelden(); }
  else if (e.event === 'propertyInspectorDidDisappear') { if (offenesFeld && offenesFeld.context === e.context) offenesFeld = null; }
  else if (e.event === 'systemDidWakeUp') verbinden();
};
function feldMelden() {   // Einstellfeld: Verbindung und Auswahlliste
  if (!offenesFeld) return;
  const gruppen = [...FUNKTIONEN.values()].filter(f => !f.ordner && !f.zurueck && !f.blaettern).map(f => [f.id, (f.beschreibung || f.name).replace(/-\n/g, '').replace(/\n/g, ' ') + (f.id.startsWith('sound:') ? ' (Ton)' : '')]);
  if (stand) gruppen.push(...stand.looks.map(l => ['look:' + l.id, 'Look: ' + l.name]), ...stand.musikListe.map(l => ['titel:' + l.id, 'Musik: ' + l.name]), ...[1, 2, 3].flatMap(n => ((stand.fenster.quellen || {})[n] || []).map(q => ['quelle:' + n + ':' + q.name, 'Quelle: ' + q.name])), ...(stand.sounds || []).map(x => [x.id, 'Eigener Sound: ' + x.name]), ...((stand.profile || []).length > 1 ? [['kanal', 'Kanal wechseln']] : []));
  sende({ event: 'sendToPropertyInspector', action: offenesFeld.action, context: offenesFeld.context, payload: { online, grund, liste: gruppen, freigabe: !!(stand && stand.mod.an) } });
}

// ---------- Live-Studio ----------
function adresse() { try { const u = new URL(String(global.adresse || 'http://192.168.1.10:8120').trim()); return /^https?:$/.test(u.protocol) ? u.origin : ''; } catch { return ''; } }
const kopf = () => ({ 'x-mm': '1', ...(global.freigabe ? { 'x-deck': String(global.freigabe).trim().slice(0, 100) } : {}), ...(global.pin ? { cookie: 'ls_pin=' + crypto.createHash('sha256').update('live-studio-pin:' + global.pin).digest('hex') } : {}) });
function getrennt(warum) { const war = online || grund !== warum; online = false; grund = warum; if (war) { alle(); feldMelden(); } }
async function verbinden() {
  clearTimeout(neuTimer); if (verbindung) verbindung.abort(); const v = verbindung = new AbortController(), a = adresse(); let wache;
  if (!a) return getrennt('Adresse ist ungültig');
  const warte = () => { clearTimeout(wache); wache = setTimeout(() => v.abort(), 50000); };   // der Server meldet sich alle 20 s
  try {
    warte(); const r = await fetch(a + '/api/events?rolle=deck', { headers: kopf(), signal: v.signal });
    if (r.status === 401) throw new Error('Studio-PIN fehlt oder ist falsch'); if (!r.ok || !/event-stream/.test(r.headers.get('content-type') || '')) throw new Error('Unter dieser Adresse antwortet kein Live-Studio');
    let puffer = ''; const dec = new TextDecoder();
    for await (const stueck of r.body) {
      if (v !== verbindung) return; warte(); puffer += dec.decode(stueck, { stream: true }); if (puffer.length > 2e6) throw new Error('Unerwartete Antwort'); let i;
      while ((i = puffer.indexOf('\n\n')) >= 0) { const block = puffer.slice(0, i); puffer = puffer.slice(i + 2); if (!/^event: deck$/m.test(block)) continue;
        const d = /^data: (.*)$/m.exec(block); if (!d) continue; try { stand = JSON.parse(d[1]); } catch { continue; } const neu = !online; online = true; grund = 'Verbunden'; alle(); if (neu) feldMelden(); }
    }
    throw new Error('Verbindung beendet');
  } catch (e) { if (v !== verbindung) return; getrennt(/PIN|Adresse|Unerwartet/.test(e.message) ? e.message : 'Live-Studio nicht erreichbar'); }
  finally { clearTimeout(wache); }
  neuTimer = setTimeout(verbinden, 3000);
}

// ---------- Tasten ----------
const speicher = new Map();
function bild(name) {   // fertige Bilder liegen im Plugin; gemerkt als Data-URL
  if (!speicher.has(name)) { let v = ''; for (const [end, typ] of [['png', 'png'], ['jpg', 'jpeg']]) { const f = path.join(BILDER, name + '.' + end); if (fs.existsSync(f)) { v = 'data:image/' + typ + ';base64,' + fs.readFileSync(f).toString('base64'); break; } } speicher.set(name, v); }
  return speicher.get(name);
}
export function umbruch(t, je = 9) {   // lange Namen auf höchstens 2 Zeilen
  const w = String(t).replace(/^\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*\s*/u, '').split(/\s+|(?<=\p{L}-)(?=\p{L})/u), z = ['']; for (const x of w) { const i = z.length - 1, v = z[i] + (/-$/.test(z[i]) ? '' : ' ') + x; if (z[i] && v.trim().length > je) z.push(x); else z[i] = v.trim(); }
  return z.slice(0, 2).map(x => (x.length > je + 2 ? x.slice(0, je + 1) + '…' : x)).join('\n');
}
function welche(t) {
  if (t.action !== FELD) return t.settings.funktion || '';
  const g = groesse[t.device] || { columns: 5, rows: 3 }, o = ort[t.device] || { seite: 'start', blatt: 0 }; if (!t.koord) return '';
  return belegung(o.seite, o.blatt, g.columns * g.rows, stand)[t.koord.row * g.columns + t.koord.column] || '';
}
function aussehen(id) {
  if (!id) return ['leer', '']; const f = funktion(id, stand); if (!f) return ['leer', ''];
  const frei = f.ordner || f.zurueck || f.blaettern; if (!online && !frei) return ['offline', ''];
  if (f.mod && !stand.mod.an) return [bildName(id) + '_zu', ''];
  if (f.stufe) return [bildName(id) + (f.stufe(stand) ? '_' + f.stufe(stand) : ''), ''];
  if (f.titel !== undefined) { const b = f.bild + (f.an(stand) ? '_an' : ''); return [bild(b) ? b : 'look_' + (f.an(stand) ? '_an' : ''), umbruch(f.titel)]; }
  return [bildName(id) + (f.an ? (f.an(stand) ? '_an' : '_aus') : ''), f.text ? f.text(stand) : ''];
}
function zeichnen(c) {
  const t = tasten.get(c); if (!t) return; const [b, text] = aussehen(welche(t));
  if (t.bild !== b) { t.bild = b; sende({ event: 'setImage', context: c, payload: { image: bild(b), target: 0 } }); }
  if (t.text !== text) { t.text = text; sende({ event: 'setTitle', context: c, payload: { title: text, target: 0 } }); }
}
const alle = () => { for (const c of tasten.keys()) zeichnen(c); };
async function druck(c) {
  const t = tasten.get(c); if (!t) return; const id = welche(t), f = id && funktion(id, stand); if (!f) return;
  const o = ort[t.device] || { seite: 'start', blatt: 0 }, geh = (seite, blatt) => { ort[t.device] = { seite, blatt, vorher: seite === 'start' ? null : blatt && seite === o.seite ? o.vorher : o }; alle(); };
  if (f.ordner) return geh(f.ordner, 0); if (f.zurueck) { ort[t.device] = o.vorher || { seite: 'start', blatt: 0 }; return alle(); }
  if (f.blaettern) { ort[t.device] = { ...o, blatt: o.blatt + 1 }; return alle(); }
  if (f.text) return;   // reine Anzeige
  if (!online || (f.mod && !stand.mod.an)) return sende({ event: 'showAlert', context: c });
  const [pfad, daten] = typeof f.tun === 'function' ? f.tun(stand) : f.tun;
  const r = await fetch(adresse() + pfad, { method: 'POST', headers: { ...kopf(), 'content-type': 'application/json' }, body: JSON.stringify(daten), signal: AbortSignal.timeout(20000) }), j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) return sende({ event: 'showAlert', context: c }); if (f.quittung) sende({ event: 'showOk', context: c });
}
setTimeout(() => { if (!globalDa) verbinden(); }, 1500);   // falls die App keine gespeicherten Einstellungen meldet

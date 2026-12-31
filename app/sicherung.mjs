// Sicherung: Einstellungen, Zuschauerliste und eigene Dateien als ZIP – nie Passwörter, Schlüssel oder Anmeldungen (geheim.json, Lizenz).
// Eingespielt wird in zwei Schritten: Datei prüfen und bereitlegen, dann beim Neustart tauschen (vor dem Lesen der Einstellungen, keine Datei ist offen).
// Der bisherige Stand bleibt unter /data/vorher liegen und lässt sich zurückholen. Startet Live-Studio mit dem neuen Stand nicht, geht es von selbst zurück.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { spawn } from 'node:child_process';

const START = crypto.randomBytes(6).toString('hex');   // ändert sich mit jedem Programmstart (Studio merkt daran, dass der Neustart fertig ist)
export const FORMAT = 2, GRENZE = 4e9, TAGE = 14;
const DATEI = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,180}\.(mp4|webm|mp3|ogg|wav|png|jpg|jpeg|webp)$/i, TEILE = ['einstellungen.json', 'gaeste.json', 'bestenliste.json', 'uploads'];
const lesen = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const objekt = x => !!x && typeof x === 'object' && !Array.isArray(x);
const weg = p => fs.rmSync(p, { recursive: true, force: true });
const schreiben = (f, t) => { fs.writeFileSync(f + '.tmp', t); fs.renameSync(f + '.tmp', f); };
class SicherungsFehler extends Error { constructor(text, code = 400) { super(text); this.code = code; } }
export { SicherungsFehler };

// ---------- ZIP (nur „gespeichert“, die Medien sind schon gepackt) ----------
function kopf(e, zentral) {
  const n = Buffer.from(e.name, 'latin1'), b = Buffer.alloc(zentral ? 46 : 30), d = new Date(e.zeit), v = zentral ? 2 : 0;
  b.writeUInt32LE(zentral ? 0x02014b50 : 0x04034b50, 0); if (zentral) b.writeUInt16LE(20, 4);
  b.writeUInt16LE(20, 4 + v);
  b.writeUInt16LE(d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, 10 + v); b.writeUInt16LE(Math.max(0, d.getFullYear() - 1980) << 9 | d.getMonth() + 1 << 5 | d.getDate(), 12 + v);
  b.writeUInt32LE(e.crc, 14 + v); b.writeUInt32LE(e.bytes, 18 + v); b.writeUInt32LE(e.bytes, 22 + v); b.writeUInt16LE(n.length, 26 + v);
  if (zentral) b.writeUInt32LE(e.ab, 42);
  return Buffer.concat([b, n]);
}
async function pruefsumme(datei) { let c = 0; for await (const t of fs.createReadStream(datei)) c = zlib.crc32(t, c); return c; }
/** eintraege: [{ name, zeit, daten: Buffer } | { name, zeit, datei, bytes, crc }] → { bytes, teile() } */
export function zip(eintraege) {
  let ab = 0; const l = eintraege.map(e => { const x = e.daten ? { ...e, bytes: e.daten.length, crc: zlib.crc32(e.daten) } : { ...e }; x.ab = ab; ab += 30 + x.name.length + x.bytes; return x; });
  const verz = Buffer.concat(l.map(e => kopf(e, true))), ende = Buffer.alloc(22); ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(l.length, 8); ende.writeUInt16LE(l.length, 10);
  const bytes = ab + verz.length + 22; if (bytes > GRENZE) throw new SicherungsFehler('Deine eigenen Dateien sind zusammen größer als 4 GB, das passt nicht in eine Sicherung.', 413);
  ende.writeUInt32LE(verz.length, 12); ende.writeUInt32LE(ab, 16);
  return { bytes, async *teile() { for (const e of l) { yield kopf(e, false); if (e.daten) { yield e.daten; continue; }
    let n = 0; for await (const t of fs.createReadStream(e.datei)) { n += t.length; yield t; } if (n !== e.bytes) throw new Error('Datei hat sich geändert: ' + e.name); } yield verz; yield ende; } };
}
/** Inhalt lesen und streng prüfen: nur bekannte Namen, nichts gepackt, nichts doppelt, Größen passen zur Datei */
export function inhalt(datei) {
  const kaputt = t => { throw new SicherungsFehler(t || 'Die Datei ist beschädigt oder nicht vollständig geladen.'); }, gesamt = fs.statSync(datei).size, fd = fs.openSync(datei, 'r');
  try {
    const n = Math.min(gesamt, 65557), e = Buffer.alloc(n); fs.readSync(fd, e, 0, n, gesamt - n); const p = e.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
    if (p < 0 || p + 22 > n) kaputt('Das ist keine Sicherung von Micha’s Saugut Live.');
    const zahl = e.readUInt16LE(p + 10), gr = e.readUInt32LE(p + 12), ab = e.readUInt32LE(p + 16); if (ab + gr > gesamt || gr > 20e6) kaputt();
    const v = Buffer.alloc(gr); fs.readSync(fd, v, 0, gr, ab); const l = new Map(); let q = 0, summe = 0;
    for (let i = 0; i < zahl; i++) {
      if (q + 46 > gr || v.readUInt32LE(q) !== 0x02014b50) kaputt();
      const flags = v.readUInt16LE(q + 8), art = v.readUInt16LE(q + 10), crc = v.readUInt32LE(q + 16), gepackt = v.readUInt32LE(q + 20), bytes = v.readUInt32LE(q + 24), nl = v.readUInt16LE(q + 28), start = v.readUInt32LE(q + 42), name = v.toString('latin1', q + 46, q + 46 + nl);
      q += 46 + nl + v.readUInt16LE(q + 30) + v.readUInt16LE(q + 32);
      if (name !== 'sicherung.json' && name !== 'einstellungen.json' && name !== 'gaeste.json' && name !== 'bestenliste.json' && !(name.startsWith('uploads/') && DATEI.test(name.slice(8)))) kaputt('Das ist keine unveränderte Sicherung von Live-Studio (unbekannter Inhalt).');
      if (art !== 0 || flags & 1 || gepackt !== bytes) kaputt('Die Sicherung wurde neu gepackt. Bitte die ursprüngliche ZIP-Datei nehmen, so wie Live-Studio sie erzeugt hat.');
      const k = Buffer.alloc(30); if (l.has(name) || start + 30 > ab || fs.readSync(fd, k, 0, 30, start) !== 30 || k.readUInt32LE(0) !== 0x04034b50) kaputt();
      const von = start + 30 + k.readUInt16LE(26) + k.readUInt16LE(28); summe += bytes; if (von + bytes > ab || summe > gesamt) kaputt();
      l.set(name, { name, von, bytes, crc });
    }
    return l;
  } finally { fs.closeSync(fd); }
}
async function holen(datei, e, ziel) {
  let c = 0; const mit = new Transform({ transform(t, _, w) { c = zlib.crc32(t, c); w(null, t); } });
  if (!e.bytes) fs.writeFileSync(ziel, ''); else await pipeline(fs.createReadStream(datei, { start: e.von, end: e.von + e.bytes - 1 }), mit, fs.createWriteStream(ziel));
  if (c !== e.crc) throw new SicherungsFehler('Die Datei ist beschädigt (' + e.name + '). Bitte noch einmal laden oder eine andere Sicherung nehmen.');
}

// ---------- Tausch beim Start (synchron, bevor irgendetwas gelesen wird) ----------
// Zu welcher Adresse gehört welches Passwort: ändert die Sicherung die Adresse, wird das Passwort verworfen (nie an eine neue Adresse schicken)
export const ZUGAENGE = {
  obsPasswort: ['OBS-Passwort', s => s.obs?.host + ':' + s.obs?.port], slToken: ['Streamlabs-Zugang', s => s.obs?.host + ':' + s.obs?.port], lumiaToken: ['Lumia-Zugang', s => s.lumia?.host + ':' + s.lumia?.port],
  sbPasswort: ['Streamer.bot-Passwort', s => s.streamerbot?.host + ':' + s.streamerbot?.port], renderPasswort: ['Render-Server-Passwort', s => s.render?.host + ':' + s.render?.port], hueUser: ['Kopplung mit der Hue-Bridge', s => s.hue?.ip],
  elevenlabsKey: ['ElevenLabs-Schlüssel', null], falKey: ['fal.ai-Schlüssel', null], mod: ['Moderation (PIN, Twitch- und YouTube-Anmeldung)', null], deckHash: ['Freigabe-Code fürs Stream Deck', null] };
export const verlieren = (alt, neu, geheim) => Object.entries(ZUGAENGE).filter(([k, [, adr]]) => geheim[k] && adr && adr(alt || {}) !== adr(neu || {})).map(([k]) => k);
const orte = d => ({ marke: path.join(d, 'einspielen.json'), stufe: path.join(d, '.einspielen'), vorher: path.join(d, 'vorher'), auto: path.join(d, 'sicherungen') });

/** Beim Programmstart: bereitgelegten Stand einsetzen. Liefert null (nichts zu tun) oder { ok, text, neu } */
export function einsetzen(daten) {
  const O = orte(daten), m = lesen(O.marke); if (!fs.existsSync(O.marke)) return null; weg(O.marke);
  const von = m && m.quelle === 'vorher' ? O.vorher : O.stufe; if (!m || !fs.existsSync(path.join(von, 'einstellungen.json'))) return { ok: false, text: 'Es lag nichts zum Einspielen bereit.' };
  const alt = path.join(daten, '.vorher-neu'), schritte = [], um = (a, b) => { fs.renameSync(a, b); schritte.push([a, b]); }; weg(alt); fs.mkdirSync(alt);
  const altS = lesen(path.join(daten, 'einstellungen.json')), geheimDatei = path.join(daten, 'geheim.json');
  try {
    for (const t of TEILE) { const hier = path.join(daten, t), neu = path.join(von, t); if (!fs.existsSync(neu)) continue; if (fs.existsSync(hier)) um(hier, path.join(alt, t)); um(neu, hier); }
    const S = lesen(path.join(daten, 'einstellungen.json')); S.eingespielt = Date.now();
    if (objekt(S.dienste)) Object.assign(S.dienste, { gestoppt: altS?.dienste?.gestoppt || [], grund: altS?.dienste?.grund || '' });   // gehört zum Server, nicht zur Sicherung
    if (objekt(S.hue)) { if (altS?.hue?.ip === S.hue.ip && altS?.hue?.vorher) S.hue.vorher = altS.hue.vorher; else delete S.hue.vorher; }
    const g = lesen(geheimDatei) || {}, ohne = verlieren(altS, S, g); if (ohne.length) { for (const k of ohne) delete g[k]; schreiben(geheimDatei, JSON.stringify(g, null, 2)); }
    schreiben(path.join(daten, 'einstellungen.json'), JSON.stringify(S, null, 2));
    fs.writeFileSync(path.join(alt, 'info.json'), JSON.stringify({ at: Date.now() })); weg(O.vorher); fs.renameSync(alt, O.vorher); weg(O.stufe);
    return { ok: true, neu: m.quelle !== 'vorher', text: m.grund ? m.grund : m.quelle === 'vorher' ? 'Der vorherige Stand ist wieder da.' : 'Die Sicherung ist eingespielt.', warn: !!m.grund };
  } catch (e) {
    console.error('Sicherung einsetzen:', e.message); for (const [a, b] of schritte.reverse()) try { fs.rmSync(a, { recursive: true, force: true }); fs.renameSync(b, a); } catch (x) { console.error(x.message); }
    return { ok: false, text: 'Einspielen hat nicht geklappt, der bisherige Stand ist unverändert.' };
  }
}
/** Einstellungen unlesbar (z. B. Stromausfall beim Schreiben): die neueste automatische Kopie nehmen statt mit leeren zu starten */
export function heilen(daten) {
  const f = path.join(daten, 'einstellungen.json'); if (!fs.existsSync(f) || objekt(lesen(f))) return null; const O = orte(daten);
  fs.renameSync(f, path.join(daten, 'einstellungen-defekt.json')); let l = []; try { l = fs.readdirSync(O.auto).filter(x => /^\d{4}-\d\d-\d\d\.json$/.test(x)).sort().reverse(); } catch {}
  for (const x of l) if (objekt(lesen(path.join(O.auto, x)))) { fs.copyFileSync(path.join(O.auto, x), f); return { ok: true, warn: true, text: `Die Einstellungen waren beschädigt. Micha’s Saugut Live hat die Kopie vom ${x.slice(8, 10)}.${x.slice(5, 7)}. genommen.` }; }
  return { ok: false, text: 'Die Einstellungen waren beschädigt und es gab keine Kopie.' };
}

/** Stürzt das Programm in der ersten Minute mit dem neuen Stand ab: zurück auf den alten und neu starten */
export function bewaehren(daten, neustart) {
  const f = code => { if (!code || code === 3 || code === 4 || code === 5) return; try { schreiben(orte(daten).marke, JSON.stringify({ quelle: 'vorher', grund: 'Mit der Sicherung ist Micha’s Saugut Live abgestürzt. Der vorherige Stand ist wieder da.' })); neustart(); } catch (e) { console.error(e.message); } };
  process.on('exit', f); setTimeout(() => process.off('exit', f), 60e3).unref();
}

// ---------- im laufenden Betrieb ----------
export function sicherung({ daten, uploads, saved, gaeste, bestenliste, geheim, live, neustart, server, ergebnis }) {
  const O = orte(daten), crcs = new Map(); let bereit = null, laeuft = false, letztes = ergebnis || null;
  const eigene = () => { try { return fs.readdirSync(uploads).filter(f => DATEI.test(f)).map(f => ({ f, s: fs.statSync(path.join(uploads, f)) })).filter(x => x.s.isFile()); } catch { return []; } };
  const groesse = d => { let n = 0; try { for (const f of fs.readdirSync(d, { withFileTypes: true })) n += f.isDirectory() ? groesse(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size; } catch {} return n; };
  const fehlend = (text, da) => [...new Set([...text.matchAll(/\/uploads\/([A-Za-z0-9_.-]+)/g)].map(x => x[1]))].filter(f => !da.has(f));
  const autoListe = () => { try { return fs.readdirSync(O.auto).filter(x => /^\d{4}-\d\d-\d\d\.json$/.test(x)).sort().reverse(); } catch { return []; } };
  const platz = () => { try { const s = fs.statfsSync(daten); return s.bavail * s.bsize; } catch { return Infinity; } };
  const einzeln = async f => { if (laeuft) throw new SicherungsFehler('Es läuft schon eine Sicherung. Bitte kurz warten.', 409); laeuft = true; try { return await f(); } finally { laeuft = false; } };
  const nichtLive = () => { if (live()) throw new SicherungsFehler('Gerade läuft ein Stream (oder es kamen in den letzten 20 Minuten noch Ereignisse). Einspielen startet Micha’s Saugut Live neu, das geht erst danach.', 409); };
  /** Startet das Programm mit diesem Stand überhaupt? Eigener Prozess auf einer Kopie, ohne Verbindungen nach außen */
  const probe = async () => {
    const d = path.join(daten, '.probe'); weg(d); fs.mkdirSync(d); try {
      for (const t of ['einstellungen.json', 'gaeste.json', 'bestenliste.json']) if (fs.existsSync(path.join(O.stufe, t))) fs.copyFileSync(path.join(O.stufe, t), path.join(d, t));
      const ok = await new Promise(r => { let aus = ''; const p = spawn(process.execPath, [server], { env: { ...process.env, DATA_DIR: d, LS_PROBE: '1' }, windowsHide: true }), t = setTimeout(() => p.kill(), 30e3);
        p.stdout.on('data', x => (aus += x)); p.stderr.on('data', x => (aus += x)); p.on('error', () => { clearTimeout(t); r(false); }); p.on('close', c => { clearTimeout(t); const gut = c === 0 && aus.includes('PROBE OK'); if (!gut) console.error('Sicherung, Probestart:', aus.slice(-1500)); r(gut); }); });
      if (!ok) throw new SicherungsFehler('Mit dieser Sicherung startet Micha’s Saugut Live nicht. Es wurde nichts geändert.');
    } finally { weg(d); }
  };
  const vorstellen = async (mehr) => {
    const text = fs.readFileSync(path.join(O.stufe, 'einstellungen.json'), 'utf8'), s = lesen(path.join(O.stufe, 'einstellungen.json')), up = path.join(O.stufe, 'uploads');
    if (!objekt(s) || !objekt(s.profile) || !Array.isArray(s.kanaele)) throw new SicherungsFehler('In der Sicherung stehen keine brauchbaren Einstellungen.');
    if (/"__proto__"\s*:/.test(text)) throw new SicherungsFehler('Das ist keine unveränderte Sicherung von Live-Studio.');
    await probe(); const da = new Set(fs.existsSync(up) ? fs.readdirSync(up) : eigene().map(x => x.f)), g = geheim(), ohne = verlieren(saved(), s, g);
    const neuEintragen = [...new Set([...ohne, ...(mehr.zugaenge || []).filter(k => Object.hasOwn(ZUGAENGE, k) && !g[k])])].map(k => ZUGAENGE[k][0]);
    return (bereit = { id: crypto.randomBytes(8).toString('hex'), at: mehr.at, art: mehr.art, namen: s.kanaele.map(String).slice(0, 10), dateien: fs.existsSync(up) ? da.size : null, bytes: groesse(O.stufe), gaeste: fs.existsSync(path.join(O.stufe, 'gaeste.json')), fehlen: fehlend(text, da).length, neuEintragen });
  };
  const leeren = () => { bereit = null; weg(O.stufe); weg(path.join(daten, '.eingang.zip')); };
  const auto = () => { const tag = new Date().toISOString().slice(0, 10), f = path.join(O.auto, tag + '.json'); try { if (fs.existsSync(f)) return; fs.mkdirSync(O.auto, { recursive: true }); schreiben(f, JSON.stringify(saved(), null, 2)); for (const x of autoListe().slice(TAGE)) weg(path.join(O.auto, x)); } catch (e) { console.error('Tägliche Kopie:', e.message); } };
  const los = quelle => { nichtLive(); schreiben(O.marke, JSON.stringify({ quelle })); setTimeout(neustart, 500); };
  return {
    auto, leeren,
    stand() { const l = eigene(), v = lesen(path.join(O.vorher, 'info.json')); return { dateien: l.length, bytes: l.reduce((a, x) => a + x.s.size, 0), auto: autoListe().map(x => x.slice(0, 10)), vorher: v ? { at: v.at, bytes: groesse(O.vorher) } : null, bereit, letztes, live: live(), start: START }; },
    /** Sicherung erzeugen und als Download senden */
    async senden(res) {
      const paket = await einzeln(async () => {
        const jetzt = Date.now(), text = JSON.stringify(saved(), null, 2), g = geheim(), dateien = [];
        for (const { f, s } of eigene()) { const k = f + '|' + s.size + '|' + s.mtimeMs; if (!crcs.has(k)) crcs.set(k, await pruefsumme(path.join(uploads, f))); dateien.push({ name: 'uploads/' + f, zeit: s.mtimeMs, datei: path.join(uploads, f), bytes: s.size, crc: crcs.get(k) }); }
        const info = { programm: 'Live-Studio', format: FORMAT, at: jetzt, zugaenge: Object.keys(ZUGAENGE).filter(k => g[k]) };
        return zip([['sicherung.json', JSON.stringify(info, null, 2)], ['einstellungen.json', text], ['gaeste.json', JSON.stringify(gaeste())], ['bestenliste.json', JSON.stringify(bestenliste())]].map(([name, t]) => ({ name, zeit: jetzt, daten: Buffer.from(t) })).concat(dateien));
      });
      const d = new Date(), z = n => String(n).padStart(2, '0');
      res.writeHead(200, { 'content-type': 'application/zip', 'content-length': paket.bytes, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-disposition': `attachment; filename="Live-Studio-Sicherung-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.zip"` });
      await pipeline(paket.teile(), res).catch(e => { if (e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Sicherung senden:', e.message); });
    },
    /** Hochgeladene Datei prüfen und bereitlegen – ändert noch nichts */
    pruefen: req => einzeln(async () => {
      leeren(); const ein = path.join(daten, '.eingang.zip'), soll = Number(req.headers['content-length']) || 0, zuGross = () => new SicherungsFehler('Die Datei ist zu groß (höchstens 4 GB).', 413);
      if (soll > GRENZE) throw zuGross(); if (soll * 2 + 50e6 > platz()) throw new SicherungsFehler('Auf dem Datenträger ist nicht genug Platz, um die Sicherung einzuspielen.', 507);
      try {
        let n = 0; await pipeline(req, new Transform({ transform(t, _, w) { n += t.length; w(n > GRENZE ? zuGross() : null, t); } }), fs.createWriteStream(ein));
        const l = inhalt(ein), klein = async (name, max) => { const e = l.get(name); if (!e) throw new SicherungsFehler('Das ist keine Sicherung von Micha’s Saugut Live.'); if (e.bytes > max) throw new SicherungsFehler('Die Sicherung enthält ungewöhnlich große Einstellungen.'); await holen(ein, e, path.join(O.stufe, name)); };
        fs.mkdirSync(path.join(O.stufe, 'uploads'), { recursive: true }); await klein('sicherung.json', 1e5); const info = lesen(path.join(O.stufe, 'sicherung.json')); weg(path.join(O.stufe, 'sicherung.json'));
        if (!objekt(info) || info.programm !== 'Live-Studio' || !Number.isInteger(info.format)) throw new SicherungsFehler('Das ist keine Sicherung von Micha’s Saugut Live.');
        if (info.format > FORMAT) throw new SicherungsFehler('Die Sicherung stammt aus einer neueren Version. Bitte Live-Studio zuerst aktualisieren.');
        await klein('einstellungen.json', 50e6); for (const t of ['gaeste.json', 'bestenliste.json']) if (l.has(t)) { await klein(t, 50e6); if (!objekt(lesen(path.join(O.stufe, t)))) weg(path.join(O.stufe, t)); }
        for (const e of l.values()) if (e.name.startsWith('uploads/')) await holen(ein, e, path.join(O.stufe, 'uploads', e.name.slice(8)));
        weg(ein); return await vorstellen({ at: Number(info.at) || 0, art: 'datei', zugaenge: Array.isArray(info.zugaenge) ? info.zugaenge : [] });
      } catch (e) { leeren(); throw e; }
    }),
    /** Tägliche Kopie bereitlegen (nur Einstellungen; Dateien und Zuschauerliste bleiben, wie sie sind) */
    kopie: tag => einzeln(async () => { if (!autoListe().includes(tag + '.json')) throw new SicherungsFehler('Diese Kopie gibt es nicht mehr.', 404); leeren();
      try { fs.mkdirSync(O.stufe, { recursive: true }); fs.copyFileSync(path.join(O.auto, tag + '.json'), path.join(O.stufe, 'einstellungen.json')); return await vorstellen({ at: Date.parse(tag + 'T12:00:00Z'), art: 'kopie' }); } catch (e) { leeren(); throw e; } }),
    einspielen(id) { if (laeuft || !bereit || bereit.id !== id) throw new SicherungsFehler('Die Sicherung liegt nicht mehr bereit. Bitte noch einmal auswählen.', 409); los('stufe'); },
    zurueck() { if (laeuft || !fs.existsSync(path.join(O.vorher, 'einstellungen.json'))) throw new SicherungsFehler('Es gibt keinen vorherigen Stand.', 409); los('vorher'); },
    vorherLoeschen() { weg(O.vorher); },
  };
}

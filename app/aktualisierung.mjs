// Updates der Windows-Fassung. Die Zentrale liefert eine unterschriebene Dateiliste (Prüfsummen), geladen wird nur, was fehlt oder sich geändert hat.
// Ordner:  <programm>/versionen/<Build>/{app,node,Live-Studio.exe,version.json}  ·  aktuell.txt | vorher.txt | probe.txt | gesperrt.txt (Startprogramm liest sie)
//          <laden>/<sha256>  fertig geladene, geprüfte Dateien  ·  <laden>/bereit.json  = Update liegt vollständig bereit
// Umgeschaltet wird nur beim Start. Startet die neue Fassung nicht, geht das Startprogramm (windows/programm/LiveStudio.cs) von selbst auf die alte zurück.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable, Transform } from 'node:stream';
import { auspacken, pfadOk } from './pak.mjs';
import { geprueft } from './lizenz.mjs';
const lies = f => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const schreib = (f, t) => { fs.writeFileSync(f + '.tmp', t); fs.renameSync(f + '.tmp', f); };
const liesJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const sha = f => new Promise((ja, nein) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', d => h.update(d)).on('error', nein).on('end', () => ja('sha256:' + h.digest('hex'))); });
const warte = ms => new Promise(r => setTimeout(r, ms));
export function aktualisierung({ programm, medien, laden, build, lizenz, erlaubtHttp = false }) {
  for (const d of [medien, laden, path.join(programm, 'versionen')]) fs.mkdirSync(d, { recursive: true });
  const F = n => path.join(programm, n), STAND = path.join(medien, '.stand.json'), BEREIT = path.join(laden, 'bereit.json');
  const status = { phase: 'ruhe', fertig: 0, gesamt: 0, version: '', build: 0, fehler: '', geprueft: null };
  const gesperrt = () => lies(F('gesperrt.txt')).split(/\s+/).filter(Boolean).map(Number);
  const ablage = d => path.join(laden, d.slice(7));
  const ohneOrdner = p => p.slice('medien/'.length);
  /** Liste holen und prüfen. null = nichts veröffentlicht. */
  async function liste() {
    const z = lizenz.zugang(); if (!z) throw new Error('Diese Installation ist nicht freigeschaltet.');
    const r = await lizenz.ruf('update', z, 30000); if (!r.update) return null;
    const u = geprueft(r.update, 'ls-update', lizenz.schluessel);
    if (!u || !Number.isSafeInteger(u.build) || !Array.isArray(u.dateien) || !u.dateien.length || u.dateien.length > 5000) throw new Error('Die Update-Liste ist nicht echt oder beschädigt – es wird nichts installiert.');
    for (const d of u.dateien) if (!pfadOk(d.pfad) || !/^(medien\/|programm\/(app|node|stimme)\.pak$)/.test(d.pfad) || !/^sha256:[0-9a-f]{64}$/.test(d.digest) || !Number.isSafeInteger(d.size)) throw new Error('Die Update-Liste ist beschädigt – es wird nichts installiert.');
    status.geprueft = new Date().toISOString(); return u;
  }
  const vorhanden = f => { try { return fs.statSync(f).size; } catch { return -1; } };
  function fehlendeMedien(u) {
    const st = liesJson(STAND, {}).dateien || {};
    return u.dateien.filter(d => d.pfad.startsWith('medien/') && !(st[d.pfad] === d.digest && vorhanden(path.join(medien, ohneOrdner(d.pfad))) === d.size));
  }
  async function dateiLaden(d, gezaehlt) {
    const ziel = ablage(d.digest); if (vorhanden(ziel) === d.size && await sha(ziel) === d.digest) { gezaehlt(d.size); return; }
    const z = lizenz.zugang(), auth = 'Basic ' + Buffer.from(`${z.licenseId}:${z.installId}`).toString('base64');
    for (let n = 1; ; n++) {
      let teil = 0;
      try {
        const a = await fetch(`${lizenz.zentrale}/api/v1/live-studio/datei/${d.digest}`, { headers: { authorization: auth }, signal: AbortSignal.timeout(30000), redirect: 'error' });
        const j = await a.json().catch(() => ({})); if (!a.ok) throw Object.assign(new Error(j.error || `Lizenz-Server antwortet mit ${a.status}`), { ende: [401, 403].includes(a.status) });
        if (new URL(j.url).protocol !== 'https:' && !erlaubtHttp) throw new Error('Unsichere Adresse');
        const stille = new AbortController(); let uhr = setTimeout(() => stille.abort(), 60000);
        const r = await fetch(j.url, { signal: stille.signal }); if (!r.ok || !r.body) throw new Error(`Download antwortet mit ${r.status}`);
        const h = crypto.createHash('sha256');
        try { await pipeline(Readable.fromWeb(r.body), new Transform({ transform(c, _e, cb) { teil += c.length; h.update(c); gezaehlt(c.length); clearTimeout(uhr); uhr = setTimeout(() => stille.abort(), 60000); cb(teil > d.size ? new Error('Datei größer als angekündigt') : null, c); } }), fs.createWriteStream(ziel + '.teil')); } finally { clearTimeout(uhr); }
        if (teil !== d.size || 'sha256:' + h.digest('hex') !== d.digest) throw new Error('Prüfsumme stimmt nicht');
        fs.renameSync(ziel + '.teil', ziel); return;
      } catch (e) { gezaehlt(-teil); fs.rmSync(ziel + '.teil', { force: true }); if (e.ende || n >= 4) throw new Error(`${path.basename(d.pfad)}: ${e.message}`); await warte(1500 * n * n); }
    }
  }
  /** Dateien laden (4 gleichzeitig). „weiter()“ false = anhalten, z. B. weil gerade gestreamt wird. */
  async function ladenAlle(dateien, weiter = () => true) {
    const offen = [...new Map(dateien.map(d => [d.digest, d])).values()]; status.phase = 'laden'; status.fertig = 0; status.gesamt = offen.reduce((a, d) => a + d.size, 0); status.fehler = '';
    let fehler = null;
    await Promise.all([1, 2, 3, 4].map(async () => { while (offen.length && !fehler) { if (!weiter()) { fehler = Object.assign(new Error('angehalten'), { pause: true }); return; } const d = offen.shift(); try { await dateiLaden(d, n => { status.fertig += n; }); } catch (e) { fehler ||= e; } } }));
    if (fehler) throw fehler;
  }
  /** Geladene Medien an ihren Platz legen (nur solange der Server nicht läuft – Windows gibt offene Dateien nicht frei). */
  function medienEinsetzen(u) {
    const alt = liesJson(STAND, {}).dateien || {}, neu = {}, brauchtNoch = new Map();
    const fehlt = new Set(fehlendeMedien(u).map(d => d.pfad)), alle = u.dateien.filter(d => d.pfad.startsWith('medien/'));
    for (const d of alle) if (fehlt.has(d.pfad)) brauchtNoch.set(d.digest, (brauchtNoch.get(d.digest) || 0) + 1);
    for (const d of alle) {
      if (fehlt.has(d.pfad)) { const ziel = path.join(medien, ohneOrdner(d.pfad)), q = ablage(d.digest); fs.mkdirSync(path.dirname(ziel), { recursive: true });
        const rest = brauchtNoch.get(d.digest) - 1; brauchtNoch.set(d.digest, rest); if (rest) fs.copyFileSync(q, ziel); else { fs.rmSync(ziel, { force: true }); fs.renameSync(q, ziel); } }
      neu[d.pfad] = d.digest;
    }
    for (const p of Object.keys(alt)) if (!(p in neu) && pfadOk(p) && p.startsWith('medien/')) fs.rmSync(path.join(medien, ohneOrdner(p)), { force: true });
    schreib(STAND, JSON.stringify({ build: u.build, dateien: neu }));
  }
  // Node.js und Stimme ändern sich selten: gleiche Prüfsumme wie in der laufenden Fassung → dort kopieren statt neu laden (spart rund 150 MB je Update)
  const HIER = F(`versionen/${build}`), eigene = (liesJson(path.join(HIER, 'version.json'), {}).pakete) || {};
  const TEILE = { node: ['node'], stimme: ['app/stimme/node_modules', 'app/stimme/modell'] };
  const paketName = d => (d.pfad.match(/^programm\/(\w+)\.pak$/) || [])[1];
  const schonDa = d => { const n = paketName(d); return !!TEILE[n] && eigene[n] === d.digest && TEILE[n].every(t => fs.existsSync(path.join(HIER, t))); };
  const paketGueltig = u => u && u.build > build && !gesperrt().includes(u.build);
  return {
    status, liste, fehlendeMedien, ladenAlle, medienEinsetzen,
    medienDa: () => { const s = liesJson(STAND, {}); return !!s.build && Object.keys(s.dateien || {}).every(p => fs.existsSync(path.join(medien, ohneOrdner(p)))); },
    /** Nach einem Update sehen; mit laden=true gleich herunterladen und bereitlegen. */
    async suchen({ holen = true, weiter } = {}) {
      if (['suche', 'laden'].includes(status.phase)) return status;
      if (status.phase !== 'bereit') status.phase = 'suche'; status.fehler = '';
      try {
        const u = await liste(), b = liesJson(BEREIT, null);
        if (!u || !(u.build > build)) { status.phase = 'ruhe'; status.version = ''; return status; }
        status.version = u.version; status.build = u.build;
        if (gesperrt().includes(u.build)) { status.phase = 'uebersprungen'; status.fehler = `Version ${u.version} ließ sich auf diesem PC nicht starten und wird übersprungen. Du nutzt weiter die vorige Version.`; return status; }
        if (b && b.build === u.build) { status.phase = 'bereit'; return status; }
        if (!holen) { status.phase = 'gefunden'; return status; }
        fs.rmSync(BEREIT, { force: true });
        await ladenAlle([...u.dateien.filter(d => d.pfad.startsWith('programm/') && !schonDa(d)), ...fehlendeMedien(u)], weiter);
        const behalten = new Set(u.dateien.map(d => d.digest.slice(7)));   // Reste abgebrochener, älterer Updates wegräumen
        for (const f of fs.readdirSync(laden)) if (/^[0-9a-f]{64}(\.teil)?$/.test(f) && !behalten.has(f)) fs.rmSync(path.join(laden, f), { force: true });
        schreib(BEREIT, JSON.stringify(u)); status.phase = 'bereit';
      } catch (e) { status.phase = e.pause ? 'pause' : 'fehler'; status.fehler = e.pause ? 'Wartet, bis der Stream vorbei ist.' : e.message; }
      return status;
    },
    /** Beim Start: liegt ein vollständiges Update bereit, einsetzen und umschalten. true = Startprogramm soll die neue Fassung starten. */
    async einsetzen() {
      const u = liesJson(BEREIT, null); if (!u) return false;
      if (!paketGueltig(u)) { fs.rmSync(BEREIT, { force: true }); return false; }
      const ziel = F(`versionen/${u.build}`), roh = ziel + '.neu';
      try {
        fs.rmSync(roh, { recursive: true, force: true }); fs.mkdirSync(roh, { recursive: true });
        for (const d of u.dateien.filter(x => x.pfad.startsWith('programm/'))) {
          if (schonDa(d)) { for (const t of TEILE[paketName(d)]) fs.cpSync(path.join(HIER, t), path.join(roh, t), { recursive: true }); continue; }
          const q = ablage(d.digest); if (await sha(q) !== d.digest) throw new Error('Prüfsumme stimmt nicht'); auspacken(fs.readFileSync(q), roh); }
        for (const d of fehlendeMedien(u)) if (vorhanden(ablage(d.digest)) !== d.size) throw new Error('Mediendatei fehlt');
        const v = liesJson(path.join(roh, 'version.json'), {}); if (v.build !== u.build || !fs.existsSync(path.join(roh, 'app/windows-start.mjs'))) throw new Error('Programmpaket passt nicht zur Liste');
        medienEinsetzen(u); fs.rmSync(ziel, { recursive: true, force: true }); fs.renameSync(roh, ziel);
        schreib(F('vorher.txt'), String(build)); schreib(F('probe.txt'), String(u.build)); schreib(F('aktuell.txt'), String(u.build));
        fs.rmSync(BEREIT, { force: true }); return true;
      } catch (e) { console.error('Update nicht eingesetzt:', e.message); fs.rmSync(BEREIT, { force: true }); fs.rmSync(roh, { recursive: true, force: true }); return false; }
    },
    /** Die laufende Fassung funktioniert: Probe beenden, ältere Fassungen und das alte Startprogramm aufräumen. */
    bestaetigen() {
      if (lies(F('probe.txt')) === String(build)) fs.rmSync(F('probe.txt'), { force: true });
      if (lies(F('aktuell.txt')) !== String(build)) return;
      const behalten = new Set([String(build), lies(F('vorher.txt'))]);
      try { for (const v of fs.readdirSync(F('versionen'))) if (!behalten.has(v)) fs.rmSync(F('versionen/' + v), { recursive: true, force: true }); } catch {}
      // Startprogramm selbst erneuern: ein laufendes .exe lässt sich unter Windows umbenennen, aber nicht überschreiben – gilt ab dem nächsten Start
      try { const neu = F(`versionen/${build}/Live-Studio.exe`), da = F('Live-Studio.exe'), alt = F('Live-Studio.alt.exe');
        try { fs.rmSync(alt, { force: true }); } catch {}
        if (fs.existsSync(neu) && fs.existsSync(da) && !fs.readFileSync(neu).equals(fs.readFileSync(da)) && !fs.existsSync(alt)) { fs.copyFileSync(neu, da + '.neu'); fs.renameSync(da, alt); try { fs.renameSync(da + '.neu', da); } catch (e) { fs.renameSync(alt, da); throw e; } }
      } catch (e) { console.error('Startprogramm nicht erneuert:', e.message); }
    },
  };
}

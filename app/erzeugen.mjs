// „Selbst erzeugen“ über das eigene fal.ai-Konto des Nutzers: Hintergründe, Animationen, Sounds, Geräusche, Musik.
// Regeln: Schlüssel bleibt auf dem Server · vor jedem Erzeugen ein Preis von fal (ohne Preis kein Auftrag) · Monatslimit gilt immer, im Zweifel zählt ein Schritt als bezahlt ·
// nie zweimal absenden (Stand jedes Schritts wird gespeichert, bevor er rausgeht) · Dateien nur von fal, Inhalt geprüft, eigener Dateiname.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { tagVon } from './bestenliste.mjs';

const TEST = process.env.NODE_ENV !== 'production' && process.env.FAL_TEST_BASIS, API = TEST || 'https://api.fal.ai', QUEUE = TEST || 'https://queue.fal.run', TAKT = TEST ? 60 : 3000, WARTEN = TEST ? 8000 : 25 * 60e3;
const dateiErlaubt = u => { try { const x = new URL(u); return TEST ? u.startsWith(TEST + '/') : x.protocol === 'https:' && !x.port && !x.username && (x.hostname === 'fal.media' || x.hostname.endsWith('.fal.media') || x.hostname === 'storage.googleapis.com'); } catch { return false; } };
const queueErlaubt = u => { try { return new URL(u).origin === new URL(QUEUE).origin; } catch { return false; } };
export class KiFehler extends Error { constructor(text, code = 400) { super(text); this.code = code; } }
const rund = x => Math.round(x * 1000) / 1000;

const BILD = 'fal-ai/nano-banana-2', FILM = 'minimax/h3-max/image-to-video', ANIM = 'minimax/h3-max/text-to-video', SFX = 'elevenlabs/sound-effects/v3', MUSIK = 'fal-ai/stable-audio-25/text-to-audio', LAUT = 'fal-ai/ffmpeg-api/loudnorm';
const LAUT_PREIS = 0.002, SEITE = { hoch: '9:16', quer: '16:9' }, PLATZHALTER = 'https://storage.googleapis.com/falserverless/example_inputs/hailuo23/pro_i2v_in.jpg';
export const STILE = { lofi: ['Lo-Fi', 'mellow lo-fi hip hop, warm electric piano, soft jazz guitar, clean recording'], edm: ['EDM', 'energetic festival EDM, big synth lead, punchy kick'], funk: ['Funk', 'groovy funk, slap bass, wah-wah guitar, tight brass'], synthwave: ['Synthwave', 'retro 80s synthwave, analog synths, gated drums'],
  chiptune: ['8-Bit', '8-bit chiptune, playful retro game melody'], orchester: ['Orchester', 'cinematic orchestra, strings, horns, percussion'], mittelalter: ['Mittelalter', 'medieval tavern folk, lute, flute, hand drum'], ambient: ['Ruhig / Ambient', 'calm ambient pads, slow evolving textures'], rock: ['Rock', 'driving instrumental rock, electric guitars, live drums'], jazz: ['Jazz', 'smooth jazz trio, piano, upright bass, brushed drums'] };
export const STIMMUNG = { froehlich: ['fröhlich', 'happy, uplifting'], entspannt: ['entspannt', 'relaxed, cozy'], episch: ['episch', 'epic, heroic'], spannend: ['spannend', 'tense, suspenseful'], vertraeumt: ['verträumt', 'dreamy, soft'], wild: ['wild', 'wild, high energy'] };
export const TEMPO = { langsam: ['langsam', '75 BPM'], mittel: ['mittel', '105 BPM'], schnell: ['schnell', '135 BPM'] };
const LAENGE = { sound: [1, 15, 4], musik: [30, 180, 150] };
// Fremdtext steht im Auftrag immer als Beschreibung in Anführungszeichen, nie als Anweisung
const zitat = t => '"' + t.replace(/["“”„\\]/g, '\'') + '"';

/** Eingabe des Studios prüfen */
export function pruefen(b) {
  const art = String(b?.art || ''); if (!['hintergrund', 'animation', 'sound', 'atmo', 'musik'].includes(art)) throw new KiFehler('Was soll erzeugt werden?');
  const text = String(b.text || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, art === 'sound' || art === 'atmo' ? 300 : 600);
  if (text.length < 4 && art !== 'musik') throw new KiFehler('Beschreib kurz, was du haben möchtest.');
  const p = { art, text }, film = art === 'hintergrund' || art === 'animation';
  if (film) { p.formate = ['hoch', 'quer'].filter(f => Array.isArray(b.formate) && b.formate.includes(f)); if (!p.formate.length) throw new KiFehler('Wähl mindestens ein Format aus.'); p.scharf = b.scharf === true; }
  if (LAENGE[art]) { const [von, bis, std] = LAENGE[art], n = Math.round(Number(b.sekunden)); p.sekunden = Number.isFinite(n) && n > 0 ? Math.min(bis, Math.max(von, n)) : std; }
  if (art === 'musik') { p.stil = Object.hasOwn(STILE, b.stil) ? b.stil : 'lofi'; p.stimmung = Object.hasOwn(STIMMUNG, b.stimmung) ? b.stimmung : 'entspannt'; p.tempo = Object.hasOwn(TEMPO, b.tempo) ? b.tempo : 'mittel'; }
  const z = b.ziel; if (z && ['thema', 'animation', 'sound'].includes(z.typ) && /^[A-Za-z0-9_-]{1,60}$/.test(z.id)) p.ziel = { typ: z.typ, id: z.id };
  return p;
}
/** Eingaben je Schritt. bild = Adresse des Standbilds (Hintergrund), roh = Adresse der Tondatei (Lautheit) */
export function eingabe(p, schritt, format, url) {
  const was = zitat(p.text), quer = format === 'quer';
  if (schritt === 'bild') return [BILD, { prompt: `Background scene for a live stream, ${quer ? 'wide 16:9 landscape' : 'tall 9:16 portrait'} composition. The scene, described by the user (possibly in German): ${was}. One continuous scene from edge to edge, detailed, atmospheric lighting, rich colors, original design. No people, no text, no logos, no brand names, no inset frames, no blank panels, no borders.`, aspect_ratio: SEITE[format], resolution: p.scharf ? '2K' : '1K', num_images: 1, output_format: 'png' }];
  if (schritt === 'film') return [FILM, { prompt: `Calm seamless ambient loop of exactly this scene (user description, possibly in German: ${was}). Locked static camera, no zoom, no cuts. Only subtle natural motion such as light flicker, drifting particles, clouds, water or leaves where they fit. Nothing new appears, nothing disappears, no people, no text.`, image_url: url, end_image_url: url, duration: 8, resolution: p.scharf ? '1080P' : '768P', generate_audio: false, prompt_expansion_mode: 'balanced' }];
  if (schritt === 'anim') return [ANIM, { prompt: `Full-frame celebration effect on a PURE BLACK background (solid #000000, no scenery, no floor, no smoke haze). Glossy 3D style, bright saturated colors, crisp clean edges. What happens, described by the user (possibly in German): ${was}. At the end everything fades to complete black. ${quer ? 'Wide 16:9 landscape' : 'Vertical'} composition, static camera, no text, no logos, no people. Audio: only matching sound effects, no music, no voices.`, duration: 5, resolution: p.scharf ? '1080P' : '768P', aspect_ratio: SEITE[format], generate_audio: true, prompt_expansion_mode: 'balanced' }];
  if (schritt === 'laut') return [LAUT, { audio_url: url, integrated_loudness: { sound: -14, atmo: -27, musik: -16 }[p.art], true_peak: -1.5, loudness_range: p.art === 'sound' ? 11 : 20 }];
  if (p.art === 'sound') return [SFX, { text: p.text, duration_seconds: p.sekunden, prompt_influence: 0.5, output_format: 'mp3_44100_192' }];
  if (p.art === 'atmo') return [SFX, { text: `Continuous steady background ambience, seamless loop, no music, no voices: ${p.text}`, duration_seconds: 30, loop: true, prompt_influence: 0.5, output_format: 'mp3_44100_192' }];
  return [MUSIK, { prompt: [STILE[p.stil][1], STIMMUNG[p.stimmung][1], TEMPO[p.tempo][1], p.text, 'instrumental, no vocals, clean mix'].filter(Boolean).join(', '), seconds_total: p.sekunden, guidance_scale: 7 }];
}
const schritte = p => (p.art === 'hintergrund' ? p.formate.flatMap(f => [['bild', f], ['film', f]]) : p.art === 'animation' ? p.formate.map(f => ['anim', f]) : [['ton', '']]);

/** Dateiart am Inhalt erkennen, nicht am Namen oder an der Angabe des Absenders */
export function dateiart(b) {
  const t = (a, e) => b.toString('latin1', a, e);
  if (t(4, 8) === 'ftyp') return ['film', '.mp4']; if (b.length > 4 && b.readUInt32BE(0) === 0x1a45dfa3) return ['film', '.webm'];
  if (t(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return ['ton', '.mp3']; if (t(0, 4) === 'RIFF' && t(8, 12) === 'WAVE') return ['ton', '.wav']; if (t(0, 4) === 'OggS') return ['ton', '.ogg']; return null;
}

export function erzeugen({ saved, geheim, sichern, geheimSichern, uploads, melden, fertig, protokoll }) {
  const K = () => { const k = (saved().ki ||= {}); k.limit = Number.isFinite(k.limit) ? k.limit : 5; if (!Array.isArray(k.liste)) k.liste = []; if (!Array.isArray(k.auftraege)) k.auftraege = []; const m = tagVon(Date.now()).slice(0, 7); if (k.monat !== m) { k.monat = m; k.summe = 0; } k.summe = Math.max(0, Number(k.summe) || 0); return k; };
  const angebote = new Map(), laeuft = new Set(); let letzterFehler = '';
  const ruf = (url, opt = {}) => { if (!geheim().falKey) throw new KiFehler('Es ist kein fal.ai-Schlüssel gespeichert.', 409); return fetch(url, { ...opt, redirect: 'error', headers: { authorization: 'Key ' + geheim().falKey, accept: 'application/json', ...(opt.body ? { 'content-type': 'application/json' } : {}), ...opt.headers }, signal: AbortSignal.timeout(20000) }); };
  async function falText(r) {
    let t = ''; try { t = (await r.text()).slice(0, 4000); } catch {}
    if (/balance|locked|exhausted|spending/i.test(t)) return 'Dein fal.ai-Guthaben ist leer oder das Konto ist gesperrt. Lade es bei fal.ai unter „Billing“ auf.';
    if (r.status === 401 || r.status === 403) return 'fal.ai nimmt den Schlüssel nicht an. Leg bei fal.ai einen neuen an und trag ihn hier ein.';
    if (/content_policy|safety|flagged/i.test(t)) return 'fal.ai hat die Beschreibung abgelehnt. Formulier sie anders, ohne Marken, echte Personen oder Anstößiges.';
    if (r.status === 429) return 'fal.ai hat gerade zu viel zu tun. Versuch es in ein paar Minuten noch einmal.';
    return r.status === 422 ? 'fal.ai konnte mit der Beschreibung nichts anfangen. Formulier sie anders.' : 'Bei fal.ai ist etwas schiefgegangen (' + r.status + ').';
  }
  const netz = () => new KiFehler('fal.ai ist gerade nicht erreichbar.', 502);
  // ---------- Preis ----------
  async function preise(p) {
    const l = schritte(p), zahl = x => (typeof x === 'string' || typeof x === 'number') && x !== '' && Number.isFinite(Number(x)) && Number(x) > 0 ? Number(x) : null; let r, d;
    if (p.art === 'musik') {
      try { r = await ruf(API + '/v1/models/pricing?endpoint_id=' + encodeURIComponent(MUSIK)); } catch (e) { throw e instanceof KiFehler ? e : netz(); }
      if (!r.ok) throw new KiFehler(await falText(r), 502); d = await r.json().catch(() => null);
      const x = (d?.prices || []).find(y => y.endpoint_id === MUSIK), n = x && x.currency === 'USD' && /^audios?$/.test(x.unit) ? zahl(x.unit_price) : null; if (!n) throw new KiFehler('fal.ai nennt für Musik gerade keinen Preis. Ohne Preis wird nichts erzeugt.', 502);
      return { ton: n };
    }
    try { r = await ruf(API + '/v1/models/pricing/estimate?expand=account_pricing', { method: 'POST', body: JSON.stringify({ items: l.map(([s, f]) => { const [endpoint_id, input] = eingabe(p, s, f, PLATZHALTER); return { endpoint_id, input }; }) }) }); } catch (e) { throw e instanceof KiFehler ? e : netz(); }
    if (!r.ok) throw new KiFehler(await falText(r), 502); d = await r.json().catch(() => null); const e = {};
    l.forEach(([s, f], i) => { const x = (d?.items || []).find(y => y.index === i), n = x && x.status === 'complete' && d.currency === 'USD' ? zahl(x.cost_total) ?? zahl(x.cost_subtotal) : null; if (!n) throw new KiFehler('fal.ai nennt gerade keinen festen Preis. Ohne Preis wird nichts erzeugt.', 502); e[s + f] = n; });
    return e;
  }
  const imLimit = preis => { const k = K(); if (rund(k.summe + preis) > k.limit) throw new KiFehler(`Das geht über dein Monatslimit: ${euro(k.summe)} von ${euro(k.limit)} sind schon verbraucht. Du kannst das Limit unten ändern.`, 409); };
  const euro = x => x.toFixed(2).replace('.', ',') + ' $';
  async function angebot(b) {
    const p = pruefen(b), je = await preise(p), ton = !p.formate; if (ton) je.laut = LAUT_PREIS;
    const preis = rund(Object.values(je).reduce((a, x) => a + x, 0)), id = crypto.randomBytes(16).toString('hex');
    for (const [k, v] of angebote) if (v.bis < Date.now()) angebote.delete(k); if (angebote.size > 50) angebote.clear(); angebote.set(id, { p, je, preis, bis: Date.now() + 10 * 60e3 });
    const k = K(); return { angebot: id, preis, passt: rund(k.summe + preis) <= k.limit, summe: k.summe, limit: k.limit };
  }
  // ---------- Auftrag ----------
  function start(id) {
    const a = angebote.get(String(id || '')); angebote.delete(String(id || '')); if (!a || a.bis < Date.now()) throw new KiFehler('Der Preis ist nicht mehr aktuell. Sieh ihn dir bitte noch einmal an.', 409);
    if (!geheim().falKey) throw new KiFehler('Es ist kein fal.ai-Schlüssel gespeichert.', 409); const k = K(); if (k.auftraege.length >= 3) throw new KiFehler('Es laufen schon drei Aufträge. Warte, bis einer fertig ist.', 429); imLimit(a.preis);
    const j = { id: crypto.randomBytes(6).toString('hex'), at: Date.now(), monat: k.monat, p: a.p, je: a.je, preis: a.preis, s: {}, dateien: {} }; k.summe = rund(k.summe + a.preis); k.auftraege.push(j); letzterFehler = ''; sichern(); melden(); lauf(j); return { id: j.id };
  }
  async function schritt(j, name, format, url) {
    const s = (j.s[name + format] ||= {}); if (s.url) return s.url;
    if (!s.status) {
      if (s.weg) throw new KiFehler('Das Programm wurde genau beim Absenden beendet. Der Auftrag wird zur Sicherheit nicht noch einmal geschickt.');
      const [modell, input] = eingabe(j.p, name, format, url); s.weg = true; sichern(); let r;
      try { r = await ruf(QUEUE + '/' + modell, { method: 'POST', body: JSON.stringify(input), headers: { 'x-fal-object-lifecycle-preference': '{"expiration_duration_seconds":86400}' } }); } catch (e) { if (e instanceof KiFehler) s.weg = false; throw e instanceof KiFehler ? e : netz(); }
      if (!r.ok) { if (r.status < 500) s.weg = false; throw new KiFehler(await falText(r)); }
      const d = await r.json().catch(() => ({})); if (!queueErlaubt(d.status_url) || !queueErlaubt(d.response_url)) throw new KiFehler('fal.ai hat unerwartet geantwortet.');
      s.status = d.status_url; s.antwort = d.response_url; s.seit = Date.now(); sichern();
    }
    for (;;) {
      if (Date.now() - s.seit > WARTEN) throw new KiFehler('fal.ai braucht zu lange. Der Auftrag wurde aufgegeben.');
      let d = null; try { const r = await ruf(s.status); if (r.ok) d = await r.json(); else if (r.status === 401 || r.status === 403 || r.status === 404) throw new KiFehler(await falText(r)); } catch (e) { if (e instanceof KiFehler) throw e; }
      if (d && d.status === 'COMPLETED') break; await new Promise(r => setTimeout(r, TAKT).unref());
    }
    for (let i = 0; ; i++) {
      let r; try { r = await ruf(s.antwort); } catch (e) { if (e instanceof KiFehler || i >= 4) throw e instanceof KiFehler ? e : netz(); await new Promise(w => setTimeout(w, TAKT).unref()); continue; }
      if (!r.ok) throw new KiFehler(await falText(r)); const d = await r.json().catch(() => null), u = d?.images?.[0]?.url || d?.video?.url || d?.audio?.url;
      if (!dateiErlaubt(u)) throw new KiFehler('fal.ai hat keine brauchbare Datei geliefert.'); s.url = u; sichern(); return u;
    }
  }
  async function laden(url, art, name) {
    for (let i = 0; ; i++) {
      const tmp = path.join(uploads, '.' + name + '.tmp');
      try {
        const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(180000) }); if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
        let n = 0; const f = fs.createWriteStream(tmp); try { for await (const t of r.body) { n += t.length; if (n > 200e6) throw new KiFehler('Die Datei von fal.ai ist zu groß.'); if (!f.write(t)) await new Promise(w => f.once('drain', w)); } } finally { await new Promise(w => f.end(w)); }
        const kopf = Buffer.alloc(16), fd = fs.openSync(tmp, 'r'); fs.readSync(fd, kopf, 0, 16, 0); fs.closeSync(fd); const a = dateiart(kopf); if (!a || a[0] !== art) throw new KiFehler('fal.ai hat keine brauchbare Datei geliefert.');
        fs.renameSync(tmp, path.join(uploads, name + a[1])); return '/uploads/' + name + a[1];
      } catch (e) { fs.rmSync(tmp, { force: true }); if (e instanceof KiFehler) throw e; if (i >= 3) throw new KiFehler('Die fertige Datei ließ sich nicht laden. Du findest sie noch einen Tag lang in deinem fal.ai-Konto.'); await new Promise(w => setTimeout(w, TAKT * (i + 1)).unref()); }
    }
  }
  async function teil(j, f) {
    const feld = f || 'datei'; if (j.dateien[feld]) return; const name = `ki-${j.p.art}-${j.id}${f ? '-' + f : ''}`; let u;
    if (j.p.art === 'hintergrund') u = await schritt(j, 'film', f, (j.s['film' + f] || {}).status ? '' : await schritt(j, 'bild', f));
    else if (j.p.art === 'animation') u = await schritt(j, 'anim', f);
    else { u = await schritt(j, 'ton', ''); try { u = await schritt(j, 'laut', '', u); } catch {} }   // Lautheit ist Zugabe: klappt sie nicht, bleibt der Ton, wie er ist
    j.dateien[feld] = await laden(u, f ? 'film' : 'ton', name); sichern(); melden();
  }
  async function lauf(j) {
    if (laeuft.has(j.id)) return; laeuft.add(j.id);   // ein Auftrag kurz nach dem Start darf nicht zusätzlich als „von vorhin“ abgeholt werden
    const erg = await Promise.allSettled((j.p.formate || ['']).map(f => teil(j, f))), k = K(), fehler = [...new Set(erg.filter(x => x.status === 'rejected').map(x => { if (!(x.reason instanceof KiFehler)) console.error(x.reason); return x.reason instanceof KiFehler ? x.reason.message : 'Es ist etwas schiefgegangen.'; }))];
    // Was nie rausging, kostet nichts; alles andere zählt vorsichtshalber
    const frei = Object.entries(j.je).filter(([n]) => !(j.s[n] && j.s[n].weg)).reduce((a, [, x]) => a + x, 0), preis = rund(j.preis - frei); if (j.monat === k.monat) k.summe = rund(Math.max(0, k.summe - frei));
    k.auftraege = k.auftraege.filter(x => x.id !== j.id); laeuft.delete(j.id); const p = j.p;
    if (Object.keys(j.dateien).length) k.liste.unshift({ id: j.id, at: Date.now(), art: p.art, name: (p.text || [STILE[p.stil]?.[0], STIMMUNG[p.stimmung]?.[0]].join(', ')).slice(0, 60), ...j.dateien, preis, p, ...(p.art === 'musik' || p.art === 'sound' ? { an: true } : {}) });
    letzterFehler = fehler.join(' '); protokoll(fehler.length ? '⚠️ Selbst erzeugen: ' + letzterFehler : 'Selbst erzeugt: ' + k.liste[0].name); sichern(); fertig(); melden();
  }
  // ---------- Studio ----------
  const oeffentlich = x => ({ id: x.id, at: x.at, art: x.art, name: x.name, hoch: x.hoch, quer: x.quer, datei: x.datei, preis: x.preis, an: x.an, p: x.p });
  return {
    angebot, start, eintrag: id => K().liste.find(x => x.id === id),
    stand() { const k = K(); return { schluessel: !!geheim().falKey, limit: k.limit, summe: k.summe, fehler: letzterFehler, liste: k.liste.map(oeffentlich), auftraege: k.auftraege.map(j => ({ id: j.id, at: j.at, art: j.p.art, text: j.p.text, preis: j.preis, fertig: Object.values(j.s).filter(s => s.url).length, gesamt: Object.keys(j.je).length })), stile: STILE_NAMEN }; },
    async schluessel(b) {
      if (b.loeschen === true) { delete geheim().falKey; geheimSichern(); melden(); return; }
      const neu = String(b.schluessel || '').replace(/[\s"'`]/g, '').replace(/^Key/i, ''), alt = geheim().falKey; if (!/^[\x21-\x7e]{20,300}$/.test(neu)) throw new KiFehler('Das sieht nicht wie ein fal.ai-Schlüssel aus. Kopier ihn bitte noch einmal ganz.');
      let r; try { r = await fetch(API + '/v1/models/pricing?endpoint_id=' + encodeURIComponent(MUSIK), { redirect: 'error', headers: { authorization: 'Key ' + neu }, signal: AbortSignal.timeout(20000) }); } catch { throw netz(); }
      if (!r.ok) throw new KiFehler(await falText(r)); if (geheim().falKey === alt) geheim().falKey = neu; geheimSichern(); letzterFehler = ''; melden();
    },
    limit(v) { const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 200) throw new KiFehler('Das Limit liegt zwischen 0 und 200 $ im Monat.'); K().limit = rund(n); sichern(); melden(); },
    aendern(x, b) { if (typeof b.name === 'string' && b.name.trim()) x.name = b.name.trim().slice(0, 60); if (typeof b.an === 'boolean' && 'an' in x) x.an = b.an; sichern(); fertig(); melden(); },
    loeschen(x) { const k = K(); k.liste = k.liste.filter(y => y !== x); for (const f of [x.hoch, x.quer, x.datei]) if (f) fs.rmSync(path.join(uploads, path.basename(f)), { force: true }); sichern(); fertig(); melden(); },
    /** nach einem Neustart: laufende Aufträge weiter abholen (nichts wird neu abgeschickt, was schon raus ist) */
    weiter() { for (const f of fs.readdirSync(uploads)) if (/^\.ki-.*\.tmp$/.test(f)) fs.rmSync(path.join(uploads, f), { force: true }); for (const j of [...K().auftraege]) { if (j && j.p && j.s && j.je && j.dateien) lauf(j); else K().auftraege = K().auftraege.filter(x => x !== j); } },
  };
}
const STILE_NAMEN = { stil: STILE, stimmung: STIMMUNG, tempo: TEMPO };
for (const [k, o] of Object.entries(STILE_NAMEN)) STILE_NAMEN[k] = Object.fromEntries(Object.entries(o).map(([i, x]) => [i, x[0]]));

// Zuschauerzahl je Kanal + gesamt und Alarme „mehr als 10/25/50/100“ gegen einen Lumia-Nachbau (WebSocket + /api/send). Startet alles selbst. BILDER=<Ordner> legt Bildschirmfotos ab.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8181, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
const L = { werte: {}, anfragen: [], ws: [], status: 200, sockets: new Set() };
const lumia = http.createServer((q, s) => { let b = ''; q.on('data', x => b += x).on('end', () => { L.anfragen.push({ m: q.method, u: q.url, a: q.headers.authorization, b }); s.statusCode = L.status; s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ status: L.status, message: L.werte[JSON.parse(b).params.name] ?? '' })); }); })
  .on('connection', so => { L.sockets.add(so); so.on('close', () => L.sockets.delete(so)); })
  .on('upgrade', (q, so) => { so.on('error', () => {}); so.write('HTTP/1.1 101 x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    so.on('data', b => { if ((b[0] & 15) === 1) L.ws.push('text'); }); }).listen(8182);
(async () => {
  const Z = await import(W + '/app/zuschauer.mjs'), an = (t, tw, y) => Z.auswerten({ tiktok_live: t !== undefined, tiktok_current_viewer_count: t, twitch_live: tw !== undefined, twitch_current_viewer_count: tw, youtube_live: y !== undefined, youtube_current_viewer_count: y });
  ok('Summe über alle Kanäle, Zahlen als Text gehen', Z.auswerten({ tiktok_live: 'true', tiktok_current_viewer_count: '1.234', twitch_live: true, twitch_current_viewer_count: 6 }).gesamt === 1240);
  ok('Offline-Kanal mit alter Zahl zählt nicht', Z.auswerten({ tiktok_live: 'false', tiktok_current_viewer_count: 80 }).kanaele.length === 0); ok('live ohne Zahl = unbekannt, nicht 0', Z.auswerten({ twitch_live: true }).gesamt === null);
  const st = Z.leererMarkenStand(), pr = (...x) => Z.markenPruefen(st, an(...x), Z.MARKEN).map(e => e.kanal + e.marke).join();
  ok('genau 10 ist nicht „mehr als 10“', pr(10) === ''); ok('nur ein Kanal: kein doppelter Gesamt-Alarm', pr(11) === 'tiktok10'); ok('Schwanken feiert nicht erneut', pr(8) === '' && pr(12) === '');
  ok('je Kanal und gesamt', pr(20, 11) === 'twitch10,gesamt25', JSON.stringify(st.erreicht)); ok('mehrere Marken auf einmal: nur die höchste', pr(130, 11) === 'tiktok100,gesamt100'); ok('Marken einstellbar', Z.markenAus('5 = x\n\n200 = y\nquatsch').join() === '5,200' && Z.markenAus('').join() === '10,25,50,100');

  const d = fs.mkdtempSync(os.tmpdir() + '/zuschauer'), start = () => spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P, ZUSCHAUER_MS: 400 }, stdio: ['ignore', 'pipe', 'pipe'] });
  let srv = start(), log = '', br; const hoer = () => { srv.stdout.on('data', x => log += x); srv.stderr.on('data', x => log += x); }; hoer();
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json()); await warte(1500);
  const setze = (t, tw, y) => { L.werte = { tiktok_live: t !== undefined, twitch_live: tw !== undefined, youtube_live: y !== undefined, tiktok_current_viewer_count: t ?? '', twitch_current_viewer_count: tw ?? '', youtube_current_viewer_count: y ?? '' }; };
  try {
    const js = []; br = await chromium.launch(); const seite = async (u, w, h) => { const p = await br.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => js.push(e.message)); await p.goto(U + u); await warte(600); return p; };
    const hoch = await seite('/quelle/vorne-hoch?probe=1', 540, 960), quer = await seite('/quelle/vorne-quer?probe=1', 960, 540), t = await seite('/aktion', 1180, 820), m = await seite('/aktion?ansicht=mod', 1280, 720);
    const txt = p => p.textContent('#zuschauer'), leer = () => Promise.all([hoch, quer].map(p => p.evaluate(() => { MM_PROBE.leer(); MM_PROBE.gespielt.length = 0; }))), gesp = p => p.evaluate(() => MM_PROBE.gespielt), wart = p => p.evaluate(() => MM_PROBE.warten());
    setze(7); await post('/api/lumia', { host: '127.0.0.1', port: 8182, an: true, schluessel: 'probe-schluessel' }); await warte(1500);
    ok('Schalter aus (Standard): keine einzige Anfrage an Lumia', L.anfragen.length === 0 && /ist aus/.test(await txt(t)), await txt(t));
    await post('/api/settings', { aktion: { zuschauerAn: true } }); await warte(900);
    ok('Anzeige am Tablet und in der Mod-Ansicht', /Gesamt7/.test(await txt(t)) && /TikTok7/.test(await txt(t)) && /Gesamt7/.test(await txt(m)), await txt(t));
    const erlaubt = b => { const j = JSON.parse(b); return j.type === 'get-variable-value' && Object.keys(j).join() === 'type,params' && /^(tiktok|twitch|youtube|kick)_(live|current_viewer_count)$/.test(j.params.name); };
    setze(12); await warte(1000); let g = (await gesp(hoch))[0] || {}; ok('mehr als 10 auf TikTok: Alarm mit Dankesatz', /Über 10 Zuschauer auf TikTok/.test(g.t) && /zehn/.test(g.tts) && /TikTok/.test(g.tts) && /dank/i.test(g.tts), g.t + ' | ' + g.tts);
    ok('hoch = quer', JSON.stringify((await gesp(quer))[0]) === JSON.stringify(g)); ok('nur ein Alarm', (await gesp(hoch)).length + (await wart(hoch)).length === 1);
    if (process.env.BILDER) { await warte(700); await hoch.screenshot({ path: process.env.BILDER + '/zu-hoch.png' }); await quer.screenshot({ path: process.env.BILDER + '/zu-quer.png' }); }
    await leer(); setze(31, 14, 9); await warte(1000); const alle = [...(await gesp(hoch)).map(x => x.t), ...(await wart(hoch)).map(x => x.text)];
    ok('TikTok 25, Twitch 10 und gesamt 50 zusammen', alle.length === 3 && alle.some(x => /25.*TikTok/.test(x)) && alle.some(x => /10.*Twitch/.test(x)) && alle.some(x => /50.*allen Kanälen/.test(x)), alle.join(' | ')); ok('Gesamtzahl stimmt', /Gesamt54/.test(await txt(t)) && /YouTube9/.test(await txt(t)), await txt(t));
    ok('Ereignisliste nennt Kanal', /über 25 Zuschauer auf TikTok/.test(await m.textContent('#ereignisse')) && /über 50 Zuschauer zusammen/.test(await m.textContent('#ereignisse')));
    if (process.env.BILDER) { await t.screenshot({ path: process.env.BILDER + '/zu-tablet.png' }); await m.screenshot({ path: process.env.BILDER + '/zu-mod.png' }); await t.setViewportSize({ width: 390, height: 780 }); await warte(200); await t.screenshot({ path: process.env.BILDER + '/zu-handy.png' }); await t.setViewportSize({ width: 1180, height: 820 }); }
    await leer(); await post('/api/test', { alert: 'mm-zuschauer', extraSettings: { username: '', kanal: 'gesamt', stufe: 100 } }); await warte(600); g = (await gesp(hoch))[0] || {}; ok('Test-Knopf: alle zusammen, eigener Satz, ohne Kanalnamen', /hundert/.test(g.tts) && !/TikTok|Twitch/.test(g.tts + g.t) && /dank/i.test(g.tts), g.tts);
    await leer(); await warte(1000); srv.kill(); await warte(500); srv = start(); hoer(); await warte(4500); await leer(); setze(33, 15, 9); await warte(1500); ok('Neustart: dieselben Marken feiern nicht noch einmal', (await gesp(hoch)).length === 0 && (await wart(hoch)).length === 0);
    await post('/api/settings', { vorne: { zuMarkenAn: false } }); await warte(1500); setze(60, 15, 9); await warte(1000); ok('Alarme abschaltbar, Anzeige bleibt', (await gesp(hoch)).length === 0 && /TikTok60/.test(await txt(t)), await txt(t));
    setze(); await warte(1000); ok('niemand live: keine falsche Zahl', /Gesamt–/.test(await txt(t)) && /kein Kanal live/.test(await txt(t)), await txt(t));
    ok('an Lumia ging nur die Leseabfrage, über WebSocket nichts', L.anfragen.length > 0 && L.ws.length === 0 && L.anfragen.every(x => x.m === 'POST' && x.u === '/api/send' && erlaubt(x.b)), L.anfragen.length + ' Abfragen');
    ok('Schlüssel nie an den Browser', !JSON.stringify(await (await fetch(U + '/api/live')).json()).includes('probe-schluessel') && !(await (await fetch(U + '/api/settings')).text()).includes('probe-schluessel'));
    await post('/api/settings', { aktion: { zuschauerAn: false } }); await warte(500); const n = L.anfragen.length; await warte(1200); ok('ausgeschaltet: keine Abfragen mehr', L.anfragen.length === n && /ist aus/.test(await txt(t)));
    ok('keine JS-Fehler', !js.length, js.join(' / '));
  } catch (e) { ok('Testlauf', false, e.stack + '\n' + log.slice(-1500)); }
  if (br) await br.close(); srv.kill(); for (const s of L.sockets) s.destroy(); lumia.close(); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

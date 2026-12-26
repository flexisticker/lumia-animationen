// Zuschauerliste: Rechenlogik + Twitch-Nachbau (IRC über WebSocket) + Mod-Ansicht. Startet alles selbst. BILDER=<Ordner> legt Bildschirmfotos ab.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), http = require('http'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8171, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
const irc = { empfangen: [], verb: null, zahl: 0, sende(t) { const b = Buffer.from(t + '\r\n'), k = b.length < 126 ? Buffer.from([0x81, b.length]) : Buffer.from([0x81, 126, b.length >> 8, b.length & 255]); this.verb.write(Buffer.concat([k, b])); } };
const tw = http.createServer().on('upgrade', (q, so) => { irc.verb = so; irc.zahl++; so.on('error', () => {});
  so.write('HTTP/1.1 101 x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  so.on('data', b => { while (b.length > 6) { const op = b[0] & 15, n = b[1] & 127; const m = b.subarray(2, 6), t = Buffer.from(b.subarray(6, 6 + n).map((c, i) => c ^ m[i % 4])).toString(); b = b.subarray(6 + n); if (op !== 1) continue; irc.empfangen.push(t);
    if (t.startsWith('JOIN')) irc.sende(':tmi.twitch.tv 353 justinfan1 = #michatv :kevin nightbot michatv lurker_lea\r\n:tmi.twitch.tv 366 justinfan1 #michatv :End of /NAMES list'); } }); }).listen(8172);
(async () => {
  const G = await import(W + '/app/gaeste.mjs'), T0 = 1e12, min = 60000, st = G.leererGaesteStand(), g = (pf, name, art, t, x) => G.gast(st, { plattform: pf, login: name, name, ...x }, art, { jetzt: T0 + t * min });
  g('tiktok', 'Anna', 'rein', 0); g('tiktok', 'Anna', 'chat', 1); g('tiktok', 'Ben', 'likes', 2, { menge: 40 }); g('twitch', 'kevin', 'rein', 2, { fest: true }); G.gast(st, { plattform: 'twitch', login: 'kevin', name: 'Kevin' }, 'chat', { jetzt: T0 + 3 * min });
  const a = t => G.gaesteAnsicht(st, { jetzt: T0 + t * min }), nam = l => l.map(x => x.name).join();
  ok('Neueste oben, Anzeigename statt Login', nam(a(3).neu) === 'Kevin,Ben,Anna' || nam(a(3).neu) === 'Ben,Kevin,Anna', nam(a(3).neu));
  ok('TikTok gilt nach 15 min ohne Lebenszeichen als weg, Twitch bleibt', nam(a(18).dabei) === 'Kevin', nam(a(18).dabei)); g('twitch', 'kevin', 'raus', 19); ok('Twitch meldet: gegangen', a(19).dabei.length === 0);
  ok('nightbot + eigene Konten nie', !g('twitch', 'nightbot', 'rein', 19) && !G.gast(st, { plattform: 'tiktok', login: 'michamodus', name: 'MichaModus' }, 'chat', { nie: new Set(['michamodus']) }) && !g('tiktok', '\u200b', 'rein', 19));
  g('tiktok', 'Anna', 'rein', 24 * 60); ok('nächster Stream: 2. Besuch, sonst leere Liste', a(24 * 60).dabei.length === 1 && a(24 * 60).neu[0].besuche === 2); g('tiktok', 'Anna', 'rein', 24 * 60 + 5); ok('im selben Stream zählt es nicht doppelt', a(24 * 60 + 5).neu[0].besuche === 2);
  for (let i = 0; i < 20; i++) g('tiktok', 'Neu' + i, 'rein', 24 * 60 + 6); ok('Andrang: Stammgast steht oben', a(24 * 60 + 6).andrang && a(24 * 60 + 6).neu[0].name === 'Anna');
  g('tiktok', '__proto__', 'rein', 24 * 60 + 6); g('tiktok', 'constructor', 'chat', 24 * 60 + 6); ok('böse Namen harmlos', st.jetzt['tiktok:constructor'].chat === 1 && ({}).chat === undefined);
  G.aufraeumen(st, 180, T0 + 180 * 24 * 60 * min + 60 * min); ok('nach 180 Tagen vergessen', !st.stamm['tiktok:ben'] && !!st.stamm['tiktok:anna']);
  ok('Kanalnamen geprüft', G.twitchKanaele('https://twitch.tv/MichaTV, #zwei, bö se\r\nQUIT').join() === 'michatv,zwei,se,quit'.split(',').slice(0, 3).join(), G.twitchKanaele('https://twitch.tv/MichaTV, #zwei, bö se\r\nQUIT').join());

  const d = fs.mkdtempSync(os.tmpdir() + '/gaeste'), start = () => spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P, TWITCH_IRC: 'ws://127.0.0.1:8172' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let srv = start(), log = ''; const hoer = () => { srv.stdout.on('data', x => log += x); srv.stderr.on('data', x => log += x); }; hoer();
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json()), live = async () => (await (await fetch(U + '/api/live')).json()).gaeste; await warte(1500); let br;
  try {
    ok('ohne Kanalname: Hinweis, keine Verbindung zu Twitch', (await live()).twitch === 'fehlt' && irc.zahl === 0);
    await post('/api/settings', { aktion: { gaesteTwitch: 'MichaTV' } }); await warte(300); ok('ohne Stream wird Twitch nicht mitgelesen', irc.zahl === 0);
    const js = []; br = await chromium.launch(); const seite = async (u, w, h) => { const p = await br.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => js.push(e.message)); await p.goto(U + u); await warte(500); return p; };
    const vo = await seite('/quelle/vorne-hoch?probe=1', 540, 960), m = await seite('/aktion?ansicht=mod', 1280, 720), txt = s => m.textContent(s);
    await post('/api/ereignis', { alert: 'tiktok-entrance', extraSettings: { username: 'lisa_star', displayname: 'Lisa <b>Star</b>' } }); await warte(1300);
    ok('TikTok-Zuschauerin erscheint, Name nie als HTML', (await txt('#gastNeu')).includes('Lisa <b>Star</b>') && !(await m.$('#gastNeu b b'))); ok('Reinkommen löst keine Animation aus', await vo.evaluate(() => MM_PROBE.gespielt.length === 0 && MM_PROBE.warten().length === 0));
    await warte(500); ok('Twitch liest jetzt mit, nur Anmeldung ohne Konto', irc.zahl === 1 && irc.empfangen.length === 3 && /^NICK justinfan\d+$/.test(irc.empfangen[1]) && irc.empfangen[2] === 'JOIN #michatv', irc.empfangen.join(' | '));
    ok('stille Twitch-Zuschauer da, Bot + eigener Kanal nicht', /lurker_lea/.test(await txt('#gastNeu')) && !/nightbot|michatv/i.test(await txt('#gaeste')));
    irc.sende('PING :tmi.twitch.tv'); irc.sende(':tom_tw!tom_tw@tom_tw.tmi.twitch.tv JOIN #michatv\r\n:kevin!kevin@kevin.tmi.twitch.tv PART #michatv'); await warte(1200);
    ok('PING beantwortet, sonst nie etwas gesendet', irc.empfangen[3] === 'PONG :tmi.twitch.tv' && irc.empfangen.length === 4); ok('Twitch: rein und raus', /tom_tw/.test(await txt('#gastDabei')) && !/kevin/.test(await txt('#gastDabei')));
    await post('/api/ereignis', { alert: 'youtube-subscriber', extraSettings: { username: 'YT_Paul' } }); await post('/api/ereignis', { alert: 'tiktok-like', extraSettings: { username: 'lisa_star', displayname: 'Lisa <b>Star</b>', amount: 15 } }); await warte(1300);
    ok('YouTube-Abo ist kein Geschenk', (await live()).dabei.find(x => x.name === 'YT_Paul').geschenke === 0); ok('Likes zählen bei derselben Person', /15 Likes/.test(await txt('#gastDabei')) && (await live()).dabei.filter(x => /Lisa/.test(x.name)).length === 1); if (process.env.BILDER) await m.screenshot({ path: process.env.BILDER + '/gaeste-mod.png' });
    const vor = (await live()).anzahlNeu; await m.click('#gastNeu .gast:has-text("Lisa") button'); await m.mouse.move(5, 5); await warte(1800); ok('abgehakt: aus „Reingekommen“ weg, bei „Dabei“ noch da', !/Lisa/.test(await txt('#gastNeu')) && /Lisa/.test(await txt('#gastDabei')) && (await live()).anzahlNeu === vor - 1);
    await m.click('#gastDabei .gast:has-text("Lisa") button'); await m.mouse.move(5, 5); await warte(1800); ok('zurücknehmen geht', /Lisa/.test(await txt('#gastNeu')));
    await m.hover('#gastNeu .gast'); await post('/api/ereignis', { alert: 'tiktok-entrance', extraSettings: { username: 'Drängler' } }); await warte(900); const waehrend = /Drängler/.test(await txt('#gastNeu')); await warte(1500); ok('unter dem Finger verschiebt sich nichts, danach schon', !waehrend && /Drängler/.test(await txt('#gastNeu')));
    await m.click('#chatFilter button:nth-child(3)'); ok('Filter Twitch gilt auch hier', await m.$$eval('.gast:not([hidden])', z => z.length > 0 && z.every(x => x.dataset.pf === 'twitch'))); await m.click('#chatFilter button:nth-child(1)');
    irc.verb.destroy(); await warte(4500); ok('Abbruch: verbindet sich neu', irc.zahl === 2 && (await live()).twitch === 'verbunden');
    await m.click('#alleGegruesst'); await warte(1200); ok('alle abhaken', (await live()).anzahlNeu === 0);
    await warte(4500); srv.kill(); await warte(500); srv = start(); hoer(); await warte(1800); const n = await live(); ok('Neustart: Gegrüßte bleiben gegrüßt', n.anzahlNeu === 0 && n.dabei.some(x => /Lisa/.test(x.name) && x.gegruesst && x.besuche === 1), n.anzahlDabei);
    await post('/api/settings', { aktion: { gaesteAn: false } }); await warte(300); const t = await seite('/aktion', 1180, 820); await t.click('#tabs button[data-t=live]'); ok('abschaltbar', (await live()).an === false && !(await t.isVisible('#gaeste')) && await t.isVisible('#ereignisse'));
    ok('keine JS-Fehler', !js.length, js.join(' / '));
  } catch (e) { ok('Testlauf', false, e.stack + '\n' + log.slice(-1500)); }
  if (br) await br.close(); srv.kill(); tw.close(); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

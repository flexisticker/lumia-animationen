// Glücksrad, Auslöser je Kanal, Zuschauer-Licht, Infotafel – Logik + Browser (hoch + quer) + Tablet + Studio. Startet alles selbst. BILDER=<Ordner> legt Bildschirmfotos ab.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8165, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
(async () => {
  const R = await import(W + '/app/rad.mjs'), A = (alert, x) => ({ alert, extraSettings: x });
  const f = R.felderAus('Trinken | 2\nRot | 1 | licht:rot\nTanz | look:talk:60\nNie | 0\n\nBöse | 1 | shell:rm'); ok('Felder lesen', f.length === 4 && f[0].gewicht === 2 && f[1].aktion.farbe.hex === '#ff0000' && f[2].aktion.sek === 60 && f[3].aktion === null);
  const n = [0, 0, 0, 0]; for (let i = 0; i < 20000; i++) n[R.ziehen(f)]++; ok('Gewichte stimmen (2:1:1:1)', Math.abs(n[0] / 20000 - .4) < .02 && n.slice(1).every(x => Math.abs(x / 20000 - .2) < .02), n.join(' '));
  const V = { mitTwitch: '10 Bits = licht:rot\nab 1.000 Bits = effekt:disco\nPunkte: Glücksrad = rad', mitTiktok: 'Rose = licht:rot\n500 Likes = rad\nCommunity = effekt:schnee', mitYoutube: 'Super Chat ab 2,50 = rad' }, g = (al, x) => R.ausgeloest(A(al, x), V).map(r => r.aktion.art).join();
  ok('Bits genau / ab', g('twitch-bits', { amount: 10 }) === 'licht' && g('twitch-bits', { amount: 11 }) === '' && g('twitch-bits', { amount: 5000 }) === 'effekt');
  ok('Kanalpunkte, Rose, Likes, Community, Super Chat', g('twitch-points', { rewardTitle: 'glücksrad' }) === 'rad' && g('tiktok-gift', { giftName: 'ROSE' }) === 'licht' && g('tiktok-gift', { giftName: 'Rosenstrauß' }) === '' && g('mm-like-stufe', { stufe: 500 }) === 'rad' && g('mm-community', {}) === 'effekt' && g('youtube-superchat', { amount: 2.5 }) === 'rad' && g('youtube-superchat', { amount: 2 }) === '');
  ok('fremder Kanal löst nichts aus, Hauptschalter wirkt', g('youtube-sessionSuperchat', { amount: 99 }) === '' && !R.ausgeloest(A('tiktok-gift', { giftName: 'Rose' }), { ...V, mitAn: false }).length && R.aktionAus('licht:constructor') === null && R.aktionAus('effekt:toString') === null);

  const lampen = {}; const hue = http.createServer((q, a) => { let b = ''; q.on('data', d => b += d).on('end', () => { a.setHeader('content-type', 'application/json'); const m = /lights\/(\d+)\/state/.exec(q.url); if (m) { lampen[m[1]] = JSON.parse(b); return a.end('[{"success":{}}]'); }
    if (q.method === 'POST') return a.end('[{"success":{"username":"testuser"}}]');
    a.end(JSON.stringify({ 1: { name: 'Links', state: { on: true, reachable: true, bri: 100, xy: [.3, .3] }, capabilities: { control: { colorgamuttype: 'C' } } } })); }); }).listen(8166);
  const d = fs.mkdtempSync(os.tmpdir() + '/rad');
  const srv = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; srv.stdout.on('data', x => log += x); srv.stderr.on('data', x => log += x);
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json()), get = p => fetch(U + p).then(r => r.json()); await warte(1500); let br;
  try {
    await post('/api/hue/koppeln', { ip: '127.0.0.1:8166' }); await post('/api/hue', { an: true, live: true, lampen: ['1'] });
    await post('/api/settings', { vorne: { radSekunden: 3, vorladenAn: false } }); const js = [];
    br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const seite = async (u, w, h) => { const p = await br.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => js.push(u + ': ' + e.message)); await p.goto(U + u); await warte(500); return p; }, bild = (p, n) => process.env.BILDER && p.screenshot({ path: process.env.BILDER + '/' + n + '.png' });
    const h = await seite('/quelle/vorne-hoch', 540, 960), q = await seite('/quelle/vorne-quer', 960, 540), t = await seite('/aktion', 1180, 820), st = await seite('/studio#mitmachen', 1200, 1000);
    for (const p of [h, q]) await p.addStyleTag({ content: 'html{background:#345}' });
    await t.click('#tabs button[data-t=ansagen]'); await t.fill('#name', 'GamerJoe'); await t.click('#tabs button[data-t=effekte]'); await bild(t, 'mit-tablet'); await t.click('#mitGross .btn:nth-child(1)'); await warte(2000);
    ok('Rad dreht in hoch + quer', await h.isVisible('#rad.show') && await q.isVisible('#rad.show')); await warte(2300);
    const e1 = await h.textContent('.rad-erg'), e2 = await q.textContent('.rad-erg'), L = (await get('/api/live')).rad.liste; ok('beide zeigen dasselbe Ergebnis, Liste auch', e1 && e1 === e2 && L[0].feld === e1 && L[0].name === 'GamerJoe', e1);
    const unterZeiger = p => p.evaluate(() => { const c = document.querySelector('#rad canvas'), m = new DOMMatrix(getComputedStyle(c).transform), n = window.MM_N; return ((Math.atan2(m.b, m.a) * 180 / Math.PI + 360) % 360); });
    const winkel = await unterZeiger(h), felder = R.felderAus((await get('/api/settings')).vorne.radFelder), w = 360 / felder.length, idx = Math.round(((360 - winkel) % 360) / w) % felder.length; ok('der Zeiger steht wirklich auf diesem Feld', felder[idx].text === e1, felder[idx].text); await bild(h, 'rad-hoch'); await bild(q, 'rad-quer');
    await t.click('#tabs button[data-t=live]'); ok('Aufgabe steht am Tablet', (await t.textContent('#aufgaben')).includes(e1)); await bild(t, 'mit-aufgaben'); await t.click('.aufgabe button'); await warte(300); ok('abhaken', !(await get('/api/live')).rad.liste.length && !(await t.$('.aufgabe')));
    await post('/api/aktion', { id: 'rad', name: 'X' }); await post('/api/aktion', { id: 'stopp' }); await warte(400); ok('STOPP: Rad weg, Drehung bleibt als Aufgabe', !(await h.isVisible('#rad.show')) && /noch drehen/.test((await get('/api/live')).rad.liste[0].feld));
    // Licht: Rose → rot, danach Chat → blau, dann zurück
    await post('/api/settings', { vorne: { lichtSekunden: 3, lichtSperreSek: 3 } }); for (const p of [h, q]) await p.goto('about:blank');   // ohne Animations-Quelle: nur das Zuschauer-Licht, kein Alarm-Licht
    await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'A', giftName: 'Rose', coins: 1 } }); await warte(700); const rot = lampen[1].xy; ok('Rose färbt die Lampe rot', rot[0] > .6, rot.join('/'));
    await warte(3000); ok('danach zurück zum Grundlicht', lampen[1].xy[0] < .6 || lampen[1].xy.join() !== rot.join(), lampen[1].xy.join('/'));
    await post('/api/test-chat', { plattform: 'youtube', name: 'Tom', text: '!licht blau' }); await warte(600); ok('Chat „!licht blau“', lampen[1].xy[0] < .2 && lampen[1].xy[1] < .12, lampen[1].xy.join('/'));
    // Look auf Zeit
    const vorher = (await get('/api/settings')).spiel; await post('/api/aktion', { id: 'mitmachen', tun: 'look:talk:1' }); const m1 = (await get('/api/settings')).spiel; await warte(1400); ok('Szene auf Zeit und zurück', m1 === 'talk' && (await get('/api/settings')).spiel === vorher, vorher + ' → ' + m1 + ' → zurück');
    // Infotafel
    await h.goto(U + '/quelle/vorne-hoch'); await q.goto(U + '/quelle/vorne-quer'); await warte(900); for (const p of [h, q]) await p.addStyleTag({ content: 'html{background:#345}' }); await post('/api/aktion', { id: 'tafel' }); await warte(800);
    const ta = await h.textContent('#tafel'), tb = await q.textContent('#tafel'); ok('Tafel hoch = TikTok, quer = Twitch, mit echten Auslösern', /TikTok/.test(ta) && /Rose.*rot/.test(ta) && /Twitch/.test(tb) && /100 Bits.*Glücksrad/.test(tb) && /!licht/.test(tb)); await bild(h, 'tafel-hoch'); await bild(q, 'tafel-quer');
    ok('Symbole vor jeder Zeile', /🌹Rose/.test(ta) && /🫰Finger Heart/.test(ta) && /❤️500 Likes/.test(ta) && /💎10 Bits/.test(tb));
    // Verlosung ankündigen: Schatzkiste / Geschenketüte
    for (const [id, titel] of [['schatz', 'Schatzkiste!'], ['tuete', 'Geschenketüte!']]) { await post('/api/aktion', { id: 'stopp' }); await warte(400); await post('/api/aktion', { id }); await warte(1500);
      const k = p => p.evaluate(() => { const c = [...document.querySelectorAll('.card:not(.out)')].pop(), r = c && c.querySelector('.sub').getBoundingClientRect(); return c ? c.querySelector('.name').textContent.replace(/\u00a0/g, ' ') + '|' + (r.left >= 0 && r.right <= innerWidth) : ''; });
      const kh = await k(h), kq = await k(q); ok('Knopf ' + titel + ' in hoch + quer, Text im Bild', kh === titel + '|true' && kq === kh, kh + ' / ' + kq); }
    // Eingebauter Bondrucker
    await post('/api/aktion', { id: 'stopp' }); await warte(600);
    const kachel = t.locator('#fenster .btn', { hasText: 'Bondrucker' }); await t.click('#tabs button[data-t=looks]'); await kachel.click(); await warte(700); ok('Kachel „Bondrucker“ schaltet ihn ein, ohne StreamPrint', await h.isVisible('#sp.show #bon') && await q.isVisible('#sp.show #bon') && /zu sehen/.test(await kachel.textContent()));
    for (const [alert, x] of [['tiktok-follower', { username: 'Anna' }], ['tiktok-gift', { username: 'Lisa_Star', giftName: 'Corgi', coins: 299 }], ['twitch-raid', { username: 'EinSehrLangerTwitchName2026', viewers: 42 }]]) await post('/api/test', { alert, extraSettings: x });
    await h.waitForFunction(() => document.querySelectorAll('.zettel').length >= 4 && !document.querySelector('.bon.druckt'), null, { timeout: 12000 }); const zt = await h.$$eval('.zettel', z => z.slice(-3).map(x => x.textContent + '|' + x.offsetHeight)); ok('Zettel in Reihenfolge, größer je Wert', /Anna/.test(zt[0]) && /🐶.*Corgi/.test(zt[1]) && /EinSehrLangerTwitchName2026.*42/.test(zt[2]) && Number(zt[2].split('|')[1]) > Number(zt[1].split('|')[1]) && Number(zt[1].split('|')[1]) > Number(zt[0].split('|')[1]), zt.join(' / ')); await bild(h, 'bon-hoch'); await bild(q, 'bon-quer');
    await h.reload(); await warte(900); ok('nach Neuladen hängen die Zettel noch da', await h.$$eval('.zettel', z => z.length) >= 4 && await h.isVisible('#sp.show')); await kachel.click(); await warte(900); ok('wieder aus', !(await h.$('#sp.show')));
    // Studio
    await st.bringToFront(); await st.waitForSelector('.mitzeile'); ok('Studio: Zeilen für Rad + 3 Kanäle', await st.$$eval('.mitzeile', z => z.length) === 12 + 4 + 4 + 1); await bild(st, 'mit-studio');
    await st.fill('.card:nth-of-type(1) .mitzeile input', '20 Liegestütze'); await st.press('.card:nth-of-type(1) .mitzeile input', 'Tab'); await st.locator('.mitzeile select').nth(1).selectOption('look:talk:60'); await warte(500); ok('Studio speichert Text + Aktion', /^20 Liegestütze \| 2 \| look:talk:60\n10 Liegestütze/.test((await get('/api/settings')).vorne.radFelder));
    ok('keine JS-Fehler', !js.length, js.join(' / '));
  } catch (e) { ok('Testlauf', false, e.stack + '\n' + log.slice(-1500)); }
  if (br) await br.close(); srv.kill(); hue.close(); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

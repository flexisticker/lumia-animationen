// Silvester: Zielzeit, Countdown (von Hand + echte Mitternacht mit verstellter Serveruhr), Raketen, Orakel, Rad, STOPP, Geschenkbild am Namen. Startet alles selbst. BILDER=<Ordner> legt Bildschirmfotos ab.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8175, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
(async () => {
  const S = await import(W + '/app/silvester.mjs'), t = s => Date.parse(s), N = t('2026-12-31T23:00:00Z'), st = { hand: 0, froh: 0, an: true, gefeiert: 0, vorlauf: 0, abStd: 24 };
  ok('Mitternacht in Deutschland, unabhängig von der Container-Zeitzone', S.mitternacht(2027) === N && S.naechstesJahr(N - 1) === 2027 && S.naechstesJahr(N) === 2028);
  ok('Probe-Jahr: davor 2027, kurz nach Mitternacht noch 2027, im Sommer das nächste', S.probeJahr(N - 5000) === 2027 && S.probeJahr(N + 60000) === 2027 && S.probeJahr(t('2027-06-01T00:00:00Z')) === 2028);
  ok('Uhr erst ab 24 Stunden vorher, vorgezogen um die Stream-Verzögerung', S.phase(N - 25 * 3600e3, st).phase === 'aus' && S.phase(N - 3600e3, st).rest === 3600e3 && S.phase(N - 3600e3, { ...st, vorlauf: 8 }).rest === 3592e3);
  ok('schon gefeiert / abgeschaltet → aus', S.phase(N - 3000, { ...st, gefeiert: 2027 }).phase === 'aus' && S.phase(N - 3000, { ...st, an: false }).phase === 'aus');
  ok('Null genau zu Mitternacht und kurz danach noch bemerkt', S.phase(N, st).rest === 0 && S.phase(N + 40, st).jahr === 2027 && S.phase(N + 40, { ...st, gefeiert: 2027 }).phase === 'aus');
  ok('Geschenkwert', S.geschenkWert({ alert: 'tiktok-gift', extraSettings: { coins: 5, giftAmount: 3 } }) === 15 && S.geschenkWert({ alert: 'twitch-bits', extraSettings: { amount: 200 } }) === 200 && S.geschenkWert({ alert: 'tiktok-like' }) === 0);

  const lampen = {}; const hue = http.createServer((q, a) => { let b = ''; q.on('data', d => b += d).on('end', () => { a.setHeader('content-type', 'application/json'); const m = /lights\/(\d+)\/state/.exec(q.url); if (m) { (lampen[m[1]] ||= []).push(JSON.parse(b)); return a.end('[]'); }
    if (q.method === 'POST') return a.end('[{"success":{"username":"testuser"}}]'); a.end(JSON.stringify({ 1: { name: 'Links', state: { on: true, reachable: true, bri: 100, xy: [.3, .3] }, capabilities: { control: { colorgamuttype: 'C' } } } })); }); }).listen(8176);
  const d = fs.mkdtempSync(os.tmpdir() + '/silv'), srvs = [];
  // jetzt = diese Uhrzeit bekommt der Server (nur im Test), damit die echte Mitternacht prüfbar ist
  const start = (port, daten, jetzt) => { const pre = jetzt ? ['--import', 'data:text/javascript,' + encodeURIComponent(`const v=${t(jetzt)}-Date.now(),n=Date.now.bind(Date);Date.now=()=>n()+v;`)] : [];
    const s = spawn('node', [...pre, 'app/server.mjs'], { cwd: W, env: { ...process.env, TZ: 'UTC', DATA_DIR: daten, MEDIA_DIR: W + '/medien', PORT: port }, stdio: ['ignore', 'pipe', 'pipe'] }); s.log = ''; s.stdout.on('data', x => s.log += x); s.stderr.on('data', x => s.log += x); srvs.push(s); return s; };
  const srv = start(P, d); const post = (p, b, u = U) => fetch(u + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json()), get = (p, u = U) => fetch(u + p).then(r => r.json()); await warte(1500); let br;
  try {
    await post('/api/hue/koppeln', { ip: '127.0.0.1:8176' }); await post('/api/hue', { an: true, live: true, lampen: ['1'] });
    await post('/api/settings', { vorne: { vorladenAn: false, radSekunden: 3 } }); const js = [];
    br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const seite = async (u, w, h, basis = U) => { const p = await br.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => js.push(u + ': ' + e.message)); await p.goto(basis + u); await p.addStyleTag({ content: 'html{background:#234}' }); return p; };
    const bild = async (p, n) => { if (process.env.BILDER) await p.screenshot({ path: path.join(process.env.BILDER, n + '.png') }); };
    const h = await seite('/quelle/vorne-hoch', 540, 960), q = await seite('/quelle/vorne-quer', 960, 540), tab = await seite('/aktion', 1180, 820), hin = await seite('/quelle/hinten-quer', 960, 540); await warte(900);
    const art = p => p.getAttribute('#silv', 'data-art'), text = p => p.textContent('#silv');
    // Look
    await post('/api/modus', { modus: 'zocken', spiel: 'silvester' }); await warte(800); let e = await get('/api/settings');
    const film = await hin.waitForFunction(() => [...document.querySelectorAll('video')].some(v => /silvester-quer/.test(v.currentSrc) && v.readyState > 1), null, { timeout: 12000 }).then(() => true, () => false);
    ok('Look: Musik mit 4 Titeln', e.spiel === 'silvester' && e.musik.titel === 'silvester' && e.musik.dateien.length === 4, e.musik.titel + ' ' + e.musik.dateien.length); ok('Look: Hintergrundfilm läuft', film); await bild(hin, 'silv-hinten');
    // Geschenkbild + Rakete
    const png = await h.screenshot({ clip: { x: 0, y: 0, width: 8, height: 8 } }); for (const p of [h, q]) await p.route('https://bild.test/*', r => r.fulfill({ contentType: 'image/png', body: png }));
    await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'GamerJoe', giftName: 'Rose', coins: 1, giftPictureUrl: 'https://bild.test/rose.png' } }); await warte(1500);
    const kb = p => p.evaluate(() => { const c = document.querySelector('.card'), b = c && c.querySelector('.geschenk-bild'); return b ? (b.querySelector('img') ? 'bild' : b.textContent) + '|' + (b.getBoundingClientRect().bottom <= c.querySelector('.name').getBoundingClientRect().top + 4) : 'fehlt'; });
    ok('Originalbild des Geschenks steht vor dem Namen (hoch + quer)', await kb(h) === 'bild|true' && await kb(q) === 'bild|true', await kb(h) + ' ' + await kb(q)); ok('kleines Geschenk zündet eine Rakete', await h.evaluate(() => MM.stand().funken > 0)); await bild(h, 'silv-geschenk-hoch'); await bild(q, 'silv-geschenk-quer');
    await post('/api/aktion', { id: 'stopp' }); await warte(900); await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'Lisa', giftName: 'Rose', coins: 1, giftPictureUrl: 'javascript:alert(1)' } }); await warte(1200); ok('ohne brauchbares Bild: Symbol', (await kb(h)).startsWith('🌹'), await kb(h));
    await post('/api/aktion', { id: 'stopp' }); await warte(900); await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'BigSpender', giftName: 'Galaxy', coins: 1000 } }); await warte(3200); ok('großes Geschenk: ganzes Feuerwerk', await q.evaluate(() => MM.stand().effekt === 'feuerwerk' && MM.stand().funken > 60)); await bild(q, 'silv-feuerwerk-quer'); await bild(h, 'silv-feuerwerk-hoch');
    // Orakel + Rad
    await post('/api/aktion', { id: 'stopp' }); await post('/api/aktion', { id: 'silvester:orakel' }); await warte(700); const o1 = await h.textContent('#orakel'); ok('Orakel: gleicher Spruch hoch + quer', o1.length > 20 && o1 === await q.textContent('#orakel') && !/\{JAHR\}/.test(o1), o1.slice(0, 70)); await bild(h, 'silv-orakel');
    await post('/api/aktion', { id: 'rad', name: 'Tom' }); await warte(4200); const rl = (await get('/api/live')).rad.liste[0]; ok('Silvester-Rad statt des normalen', e.vorne.silvRadFelder.includes(rl.feld) && !(await h.isVisible('#orakel.show')), rl.feld); await post('/api/aktion', { id: 'stopp' });
    // Tablet + Danke
    await tab.click('#tabs button[data-t=effekte]'); await bild(tab, 'silv-tablet'); ok('Tablet: Bereich Silvester mit Knöpfen, Uhr leuchtet', await tab.locator('#silvester .btn').count() === 22 && await tab.locator('#silvester .btn.active', { hasText: 'Countdown-Uhr' }).count() === 1, await tab.locator('#silvester .btn').count());
    // Countdown von Hand
    lampen[1] = []; await tab.locator('#silvester .btn', { hasText: 'Letzte 10 Sekunden' }).click(); await warte(2300); const z1 = await text(h), z2 = await text(q); ok('Zahlen groß in hoch + quer, gleich', await art(h) === 'zahl' && Math.abs(z1 - z2) <= 1 && z1 >= 7, z1 + '/' + z2); await bild(h, 'silv-zahl-hoch'); await bild(q, 'silv-zahl-quer');
    await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'Wartet', giftName: 'Rose', coins: 1 } }); await warte(1500); ok('Alarm wartet während der letzten Sekunden', !(await h.evaluate(() => MM.stand().laeuft)) && await h.evaluate(() => MM.stand().warten === 1));
    await warte(8200); const jahr = String(S.probeJahr(Date.now())); ok('Null: Frohes neues Jahr', await art(h) === 'froh' && await art(q) === 'froh' && (await text(h)).includes(jahr), await text(h)); e = await get('/api/settings'); ok('Neujahrs-Musik, Licht dreht auf', e.musik.titel === 'neujahr' && new Set(lampen[1].map(x => String(x.xy))).size > 3); await bild(h, 'silv-froh-hoch'); await bild(q, 'silv-froh-quer');
    await h.reload(); await warte(1000); ok('nach Neuladen läuft die Feier weiter', await art(h) === 'froh'); await h.addStyleTag({ content: 'html{background:#234}' }); ok('danach die goldene Jahreszahl', await q.waitForFunction(() => MM.stand().laeuft === 'silv-jahr', null, { timeout: 22000 }).then(() => true, () => false)); await warte(1200); await bild(q, 'silv-jahr-quer');
    await post('/api/aktion', { id: 'stopp' }); await warte(700); e = await get('/api/settings'); ok('STOPP: Feier weg, Party-Musik zurück', !['froh', 'zahl'].includes(await art(q)) && e.musik.titel === 'silvester' && !(await q.evaluate(() => MM.stand().funken)));
    await post('/api/aktion', { id: 'silvester:60' }); await warte(1500); ok('letzte Minute groß', await art(h) === 'gross', await text(h)); await bild(h, 'silv-minute-hoch'); await bild(q, 'silv-minute-quer'); await post('/api/aktion', { id: 'stopp' }); await warte(300); ok('STOPP bricht den Countdown ab', await art(h) !== 'gross');
    const nix = await post('/api/aktion', { id: 'silvester:quatsch' }); ok('unbekannter Knopf wird abgelehnt', nix.ok === false);
    // Echte Mitternacht: Server glaubt, es sei kurz vor Neujahr
    const P2 = 8177, U2 = 'http://127.0.0.1:' + P2, d2 = fs.mkdtempSync(os.tmpdir() + '/silv'); let s2 = start(P2, d2, '2026-12-31T20:45:30Z'); await warte(1500); await post('/api/settings', { vorne: { vorladenAn: false } }, U2); await post('/api/modus', { modus: 'zocken', spiel: 'silvester' }, U2);
    const h2 = await seite('/quelle/vorne-hoch', 540, 960, U2), q2 = await seite('/quelle/vorne-quer', 960, 540, U2); await warte(900); ok('kleine Uhr zählt bis Mitternacht', await art(h2) === 'uhr' && /Noch 2:14:\d\d bis 2027/.test(await text(h2)), await text(h2)); await bild(h2, 'silv-uhr-hoch'); await bild(q2, 'silv-uhr-quer');
    const u1 = await post('/api/aktion', { id: 'silvester:uhr' }, U2); await warte(400); const aus = await art(h2); await post('/api/aktion', { id: 'silvester:uhr' }, U2); await warte(400); ok('Uhr per Knopf aus und an', aus === 'aus' && await art(h2) === 'uhr', u1.label);
    s2.kill(); await warte(400); start(P2, d2, '2026-12-31T22:59:49Z'); await warte(6200); ok('Quelle findet nach einem Server-Neustart von selbst wieder in den Countdown', await art(h2) === 'zahl', await text(h2)); await warte(6500);
    ok('Punkt Mitternacht von selbst', await art(h2) === 'froh' && /2027/.test(await text(h2))); const g = JSON.parse(fs.readFileSync(d2 + '/einstellungen.json')).silvester; ok('nur einmal gefeiert, Uhr danach aus', g.gefeiert === 2027);
    ok('keine Fehler in den Seiten', !js.length, js.slice(0, 3).join(' | '));
  } catch (e) { ok('Ablauf', false, e.stack.split('\n').slice(0, 3).join(' ')); console.log(srvs.map(s => s.log.slice(-600)).join('\n')); }
  if (br) await br.close(); srvs.forEach(s => s.kill()); hue.close(); console.log(fehler ? '\n' + fehler + ' FEHLER' : '\nALLES OK'); process.exit(fehler ? 1 : 0);
})();

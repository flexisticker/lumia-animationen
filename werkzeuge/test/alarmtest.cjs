// Alarme: Like-Stufen, Community, Varianten, Raid, Stimmen (ElevenLabs-Nachbau + Notfall-Stimme). Startet Server und Nachbau selbst.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8161, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
(async () => {
  let kaputt = false, elTexte = []; const mp3 = fs.readFileSync(W + '/medien/sounds/prost.mp3');
  const el = http.createServer((q, a) => { let b = ''; q.on('data', d => b += d).on('end', () => { if (kaputt) { a.writeHead(500); return a.end('{}'); } elTexte.push(JSON.parse(b).text); a.writeHead(200, { 'content-type': 'audio/mpeg' }); a.end(mp3); }); }).listen(8162);
  const d = fs.mkdtempSync(os.tmpdir() + '/alarm'); 
  const srv = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P, TTS_BASE: 'http://127.0.0.1:8162' }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; srv.stdout.on('data', x => log += x); srv.stderr.on('data', x => log += x);
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json());
  await warte(1500); let br;
  try {
    await post('/api/tts/einstellungen', { schluessel: 'testschluessel', stimme: 'abc' });
    const g = await post('/api/tts', { text: 'Hallo Welt', art: 'gut' }); ok('ElevenLabs spricht', g.stimme === 'elevenlabs', g.url);
    const l = await post('/api/tts', { text: 'Danke Sandra, einhundert Likes!', art: 'lokal' }); ok('kleine Alarme: kostenlose Stimme', l.stimme === 'lokal' && /\.wav$/.test(l.url), l.fehler || l.url);
    const wav = Buffer.from(await (await fetch(U + l.url)).arrayBuffer()); ok('WAV abrufbar', wav.toString('latin1', 0, 4) === 'RIFF' && wav.length > 40000, wav.length);
    kaputt = true; const n = await post('/api/tts', { text: 'Danke für den Raid', art: 'gut' }); ok('ElevenLabs aus → Notfall-Stimme', n.stimme === 'lokal' && n.notfall, n.fehler);
    kaputt = false; await post('/api/tts/einstellungen', {});
    await post('/api/settings', { vorne: { ttsAn: true, vorladenAn: false, pauseMs: 50 } });
    br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const S = {}; for (const [f, w, h] of [['hoch', 540, 960], ['quer', 960, 540]]) { const p = S[f] = await br.newPage({ viewport: { width: w, height: h } }); p.f = []; p.on('pageerror', e => p.f.push(e.message));
      await p.goto(U + '/quelle/vorne-' + f + '?probe=1'); }
    await warte(2000);
    const leer = async () => { for (let i = 0; i < 2; i++) for (const p of Object.values(S)) await p.evaluate(() => MM_PROBE.leer()); };
    const prot = async f => S[f].evaluate(() => MM_PROBE.gespielt);
    const einzel = async (alert, extraSettings, pfad = '/api/test') => { const v = (await prot('hoch')).length; await post(pfad, { alert, extraSettings }); await warte(700); const h = (await prot('hoch'))[v], q = (await prot('quer')).slice(-1)[0]; await leer(); return { ...h, q: q && q.a, gleich: !!h && !!q && h.a === q.a && h.tts === q.tts }; };
    const st = []; for (const n of [100, 1000, 5000, 20000]) st.push(await einzel('mm-like-stufe', { username: 'Sandra', stufe: n }));
    ok('Stufen laufen mit Namen + Stimme', st.every(x => x.u === 'Sandra' && /Sandra/.test(x.tts)) && st[0].st === 'lokal' && st[3].st === 'gut', st.map(x => x.a + '/' + x.st).join(' ')); console.log('     ' + st.map(x => x.tts).join('\n     '));
    ok('hoch und quer zeigen und sagen dasselbe', st.every(x => x.gleich), st.map(x => x.a + '=' + x.q).join(' '));
    const f = []; for (let i = 0; i < 4; i++) f.push(await einzel('tiktok-follower', { username: 'Joe' }));
    ok('Follows: nie zweimal dasselbe hintereinander', f.every((x, i) => !i || (x.a !== f[i - 1].a && x.tts !== f[i - 1].tts)), f.map(x => x.a).join(' '));
    const rd = await einzel('twitch-raid', { username: 'Gamer_Joe', viewers: 42 }); ok('Raid mit Name, Zahl, Effekt', rd.a === 'tw-raid' && rd.ef === 'disco' && /Gamer Joe/.test(rd.tts) && /zweiundvierzig/.test(rd.tts), rd.tts);
    ok('Kanalpunkte + Serie + Jewels', (await einzel('twitch-points', { username: 'A', rewardTitle: 'Trinken' })).t.includes('Trinken') && /fünf|5/.test((await einzel('twitch-watchStreak', { username: 'A', streak_count: 5, channel_points_awarded: 450, amount: 450 })).tts) && /Rakete/.test((await einzel('youtube-gifts', { username: 'A', giftName: 'Rakete', jewelsAmount: 500 })).tts));
    ok('Lumia-Summenalarm youtube-sessionMembers löst nichts aus', !(await einzel('youtube-sessionMembers', { username: 'A' })).a);
    // Vorrang: Raid überholt wartende kleine Alarme
    for (const i of [1, 2, 3]) await post('/api/test', { alert: 'tiktok-share', extraSettings: { username: 'T' + i } }); await post('/api/test', { alert: 'twitch-raid', extraSettings: { username: 'R', viewers: 5 } }); await warte(300);
    ok('Raid steht vorne in der Warteschlange', await S.hoch.evaluate(() => (MM_PROBE.warten()[0] || {}).basis === 'tw-raid')); await leer();
    // Echte Likes über den HTTP-Eingang
    const pfad = '/api/ereignis'; const vor = (await prot('hoch')).length;
    for (let i = 0; i < 70; i++) await post(pfad, { alert: 'tiktok-like', extraSettings: { username: 'Mia', amount: 15 } }); await warte(500);
    const auf = JSON.stringify([...(await prot('hoch')).slice(vor).map(x => x.t), ...(await S.hoch.evaluate(() => MM_PROBE.warten().map(q => q.text)))]); ok('70 × 15 Likes → 100, 250, 500, 1.000 genau einmal', ['100', '250', '500', '1.000'].every(n => auf.split('hat ' + n + ' Likes').length === 2), pfad); await leer();
    const c = async T => { const v = (await prot('hoch')).length; await post(pfad, { alert: 'tiktok-like', extraSettings: { username: 'Z', amount: 1, totalLikeCount: T } }); await warte(600); const x = (await prot('hoch')).slice(v); await leer(); return x.map(y => y.u).join(); };
    const cs = [await c(9990), await c(10003), await c(10050)]; ok('Community-Alarm einmal bei 10.000', cs[0] === '' && cs[1] === 'IHR ALLE' && cs[2] === '', cs.join('|'));
    ok('keine JS-Fehler', !S.hoch.f.length && !S.quer.f.length, [...S.hoch.f, ...S.quer.f].join(' / '));
  } catch (e) { ok('Testlauf', false, e.stack + '\n' + log.slice(-1500)); }
  if (br) await br.close(); srv.kill(); el.close(); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

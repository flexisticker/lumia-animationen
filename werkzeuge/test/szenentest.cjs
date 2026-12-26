// Fensterknopf wechselt die OBS-Szene und beim Ausschalten zurück (OBS-Nachbau). Startet alles selbst.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8371, O = 8372, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
(async () => {
  const d = fs.mkdtempSync(os.tmpdir() + '/szenen'); let log = ''; const srv = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P } }), ob = spawn('node', ['werkzeuge/test/obs-nachbau.mjs'], { cwd: W, env: { ...process.env, OBS_PORT: O } });
  srv.stdout.on('data', x => log += x); srv.stderr.on('data', x => log += x);
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json()), S = () => fetch(U + '/api/settings').then(r => r.json()), szene = async () => { await warte(350); return (await S()).obsStatus.aktuell; }, tipp = (id, an) => post('/api/aktion', { id, ...(an === undefined ? {} : { an }) });
  let br; try {
    await warte(1500); const verb = { host: '127.0.0.1', port: O, an: true, passwort: 'x', szeneZocken: 'Gaming', szeneParty: 'Just Chatting', steuern: true, folgen: true };
    await post('/api/obs', verb); await warte(1200); ok('OBS verbunden', (await S()).obsStatus.status === 'verbunden'); await post('/api/modus', { modus: 'zocken', spiel: 'talk' }); ok('Talk = Just Chatting', await szene() === 'Just Chatting');
    await tipp('fenster', true); ok('ohne Einstellung kein Szenenwechsel', await szene() === 'Just Chatting'); await tipp('fenster', false);
    await post('/api/obs/quellen', { fensterSzenen: { 1: 'Vertikal', 2: 'BRB', 3: 'Gibt es nicht' } });
    let r = await tipp('fenster', true); ok('Spielfenster an → Szene', await szene() === 'Vertikal', r.label); ok('Hintergrund bleibt dabei', (await S()).spiel === 'talk', (await S()).spiel);
    r = await tipp('fenster', false); ok('Spielfenster aus → zurück', await szene() === 'Just Chatting', r.label);
    await tipp('fenster', true); await tipp('fenster2', true); { const f = (await S()).fensterSicht; ok('Drucker-Kamera an → Spielfenster zu', f[2] && !f[1] && await szene() === 'BRB'); } await tipp('fenster2', false); ok('Drucker aus → Spielfenster und seine Szene wieder da', await szene() === 'Vertikal' && (await S()).fensterSicht[1]); await tipp('fenster', false); ok('alles aus → ursprüngliche Szene', await szene() === 'Just Chatting');
    await tipp('fenster', true); await tipp('fenster', false); ok('schnell hintereinander', await szene() === 'Just Chatting');
    // Beide Kameras an, dann ein Tipp aufs Spielfenster: Kameras zu, Spielfenster auf, Szene gewechselt
    await tipp('fenster2', true); await tipp('fenster3', true); await tipp('fenster', true); const F = (await S()).fensterSicht;
    ok('ein Tipp: Kameras zu, Spielfenster auf, Szene da', F[1] === true && !F[2] && !F[3] && await szene() === 'Vertikal', JSON.stringify({ 1: F[1], 2: F[2], 3: F[3] })); await tipp('fenster', false); ok('danach zurück zur Szene von vorher', await szene() === 'Just Chatting');
    await post('/api/obs/quellen', { fensterSzenen: { 1: '' } }); await tipp('fenster2', true); ok('nur Drucker hat eine Szene', await szene() === 'BRB'); await tipp('fenster', true); ok('… Spielfenster an → zurück zur vorigen Szene', await szene() === 'Just Chatting' && !(await S()).fensterSicht[2]); await tipp('fenster', false); await post('/api/obs/quellen', { fensterSzenen: { 1: 'Vertikal' } });
    await tipp('fenster2', true); await tipp('fenster3', true); await tipp('fenster2', false); ok('eine Kamera noch an → Spielfenster bleibt zu', !(await S()).fensterSicht[1]); await tipp('fenster3', false); ok('war es vorher zu, bleibt es zu', !(await S()).fensterSicht[1]);
    r = await tipp('fenster3', true); ok('fehlende Szene: klare Meldung', /gibt es nicht/.test(r.label), r.label); await tipp('fenster3', false);
    await tipp('fenster', true); await post('/api/modus', { modus: 'zocken', spiel: 'wow-forever' }); ok('neuer Hintergrund bestimmt die Szene', await szene() === 'Gaming'); await tipp('fenster2', true); await post('/api/modus', { modus: 'zocken', spiel: 'star-citizen' }); { const f = (await S()).fensterSicht; ok('Kamera an, neues Spiel → Spielfenster auf, Kamera zu', f[1] && !f[2] && await szene() === 'Gaming'); } await warte(2600); await tipp('fenster', false); ok('danach springt nichts mehr zurück', await szene() === 'Gaming');
    await post('/api/obs', { ...verb, passwort: '' }); ok('Einstellung bleibt beim Speichern der Verbindung', (await S()).obs.fensterSzenen[1] === 'Vertikal'); await warte(1200);
    br = await chromium.launch(); const s = await br.newPage({ viewport: { width: 1280, height: 1000 } }), js = []; s.on('pageerror', e => js.push(e.message)); await s.goto(U + '/studio#obs'); const sel = s.locator('#fenster-szenen select').nth(1); await sel.selectOption('Gaming'); await warte(500); ok('im Studio einstellbar', (await S()).obs.fensterSzenen[2] === 'Gaming' && (await S()).obs.fensterSzenen[1] === 'Vertikal'); ok('keine Seitenfehler', !js.length, js.join());
    // Regeln: welches Fenster schließt welches
    await s.locator('#fenster-regeln input').nth(3).click(); await s.locator('#fenster-regeln input').nth(4).click(); await s.locator('#fenster-regeln input').nth(9).click(); await warte(500); const R = (await S()).fensterRegeln; ok('Regeln im Studio einstellbar', JSON.stringify(R) === JSON.stringify({ zu: { 1: [2, 3, 'monitor'], 2: [3], 3: [1] }, zurueck: false }), JSON.stringify(R));
    await tipp('fenster', true); await tipp('fenster2', true); let G = (await S()).fensterSicht; ok('Drucker lässt Spielfenster jetzt offen', G[1] && G[2]); await tipp('fenster3', true); G = (await S()).fensterSicht; ok('Schreibtisch schließt Spielfenster', !G[1] && G[3]); await tipp('fenster2', true); G = (await S()).fensterSicht; ok('Drucker schließt Schreibtisch', G[2] && !G[3]); await tipp('fenster2', false); ok('ohne Haken kommt das Spielfenster nicht zurück', !(await S()).fensterSicht[1]);
    await post('/api/fensterregeln', { zu: { 1: ['x', 1, 2], 2: 'böse' } }); ok('Unsinn wird verworfen', JSON.stringify((await S()).fensterRegeln.zu[1]) === '[2]' && (await S()).fensterRegeln.zu[2].length === 1);
    if (process.env.BILDER) await s.locator('#fenster-regeln').screenshot({ path: process.env.BILDER + '/regeln.png' });
    if (process.env.BILDER) await s.locator('#fenster-szenen').screenshot({ path: process.env.BILDER + '/szenen.png' });
  } catch (e) { ok('Ablauf', false, e.stack + log.slice(-800)); } finally { if (br) await br.close(); srv.kill(); ob.kill(); fs.rmSync(d, { recursive: true, force: true }); }
  console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

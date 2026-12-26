// Sicherung: herunterladen, auf leerer Installation einspielen, zurückholen, kaputte Dateien, Passwörter, Absturz. Startet alles selbst.
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8481, P2 = 8482, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
const d = fs.mkdtempSync(os.tmpdir() + '/sich'), A = d + '/a', B = d + '/b', C = d + '/c'; for (const x of [A, B, C]) fs.mkdirSync(x);
const logs = {}, start = (dir, port, env = {}) => { const p = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, KANAELE: '', DATA_DIR: dir, MEDIA_DIR: W + '/medien', PORT: port, ...env } }); logs[port] = ''; for (const s of [p.stdout, p.stderr]) s.on('data', x => (logs[port] += x)); return p; };
const js = (dir, f = 'einstellungen.json') => JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8'));
(async () => {
  let a, b, br; try {
    a = start(A, P, { KANAELE: 'Testkanal' }); b = start(B, P2); const U = 'http://127.0.0.1:' + P, V = 'http://127.0.0.1:' + P2, da = async u => { for (let i = 0; i < 80; i++) { try { return await (await fetch(u + '/api/sicherung')).json(); } catch { await warte(250); } } throw new Error('kein Start'); }; await da(U); await da(V);
    const post = (u, p, x, h = {}) => fetch(u + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1', ...h }, body: x instanceof Buffer ? x : JSON.stringify(x) }), S = u => fetch(u + '/api/settings').then(r => r.json());
    const bild = Buffer.alloc(300000, 7); await post(U, '/api/upload/vorne/logoBild?name=logo.png', bild); await post(U, '/api/settings', { vorne: { chatGroesse: 4.5 } });
    await post(U, '/api/obs', { host: '127.0.0.1', port: 8499, an: false, passwort: 'geheimesPW123' }); fs.writeFileSync(A + '/uploads/.versteckt', 'x');
    const logo = (await S(U)).vorne.logoBild; ok('Ausgangslage', /^\/uploads\//.test(logo), logo);
    // --- Herunterladen
    const r = await fetch(U + '/api/sicherung/datei'), z = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(d + '/s.zip', z); ok('Datei kommt mit Namen und Größe', /Live-Studio-Sicherung-.*\.zip/.test(r.headers.get('content-disposition')) && Number(r.headers.get('content-length')) === z.length, z.length);
    ok('normales ZIP, fremde Programme lesen es', execFileSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(" ".join(sorted(z.namelist())))', d + '/s.zip']).toString().trim() === ['einstellungen.json', 'gaeste.json', 'bestenliste.json', 'sicherung.json', logo.slice(1)].sort().join(' '));
    ok('kein Passwort in der Datei', !z.includes('geheimesPW123') && js(A, 'geheim.json').obsPasswort === 'geheimesPW123');
    ok('fremde Webseite darf nicht laden', (await fetch(U + '/api/sicherung/datei', { headers: { 'sec-fetch-site': 'cross-site' } })).status === 403);
    // --- Kaputte und fremde Dateien: abgelehnt, nichts geändert
    const vorher = fs.readFileSync(B + '/einstellungen.json', { flag: 'a+' }).toString(), pruef = x => post(V, '/api/sicherung/pruefen', x).then(async q => [q.status, (await q.json()).fehler]);
    const tausch = (alt, neu) => { const x = Buffer.from(z); let i = -1; while ((i = x.indexOf(alt, i + 1)) >= 0) x.write(neu, i, 'latin1'); return x; }, krumm = Buffer.from(z); krumm[z.indexOf(Buffer.alloc(50, 7)) + 9] = 8;
    const py = (n, code) => { execFileSync('python3', ['-I', '-c', 'import zipfile,sys,json\n' + code, d + '/s.zip', d + '/' + n]); return fs.readFileSync(d + '/' + n); };
    const umbau = extra => `a=zipfile.ZipFile(sys.argv[1]);b=zipfile.ZipFile(sys.argv[2],"w")\nfor n in a.namelist():\n  t=a.read(n)\n  if n=="einstellungen.json":\n    s=json.loads(t);${extra};t=json.dumps(s)\n  b.writestr(n,t)\nb.close()`;
    for (const [n, x] of [['Unsinn', Buffer.from('hallo')], ['halb geladen', z.subarray(0, z.length - 5000)], ['Bild verändert', krumm], ['Pfad nach außen', tausch('uploads/vorne', 'uploads/../..')], ['gepackt', py('p.zip', 'a=zipfile.ZipFile(sys.argv[1]);b=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED)\nfor n in a.namelist(): b.writestr(n,a.read(n))\nb.close()')], ['Einstellungen ohne Profile', py('q.zip', umbau('s={"a":1}'))], ['Stand, mit dem nichts startet', py('r.zip', umbau('s["spiele"]={"a":5};s["profile"]={"x":None}'))]]) { const [c, f] = await pruef(x); ok('abgelehnt: ' + n, c === 400 && f, f); }
    ok('danach nichts verändert und nichts liegen geblieben', fs.readFileSync(B + '/einstellungen.json').toString() === vorher || !vorher, fs.readdirSync(B).join(' ')); ok('keine Reste', !fs.readdirSync(B).some(f => /^\.(ein|probe|vorher)/.test(f)));
    ok('einspielen ohne geprüfte Datei geht nicht', (await post(V, '/api/sicherung', { aktion: 'einspielen', id: 'x' })).status === 409);
    // --- Umzug auf leere Installation über die Oberfläche
    br = await chromium.launch(); const s = await br.newPage({ viewport: { width: 1280, height: 1100 } }), fe = []; s.on('pageerror', e => fe.push(e.message)); s.on('dialog', x => x.accept()); const foto = async n => { if (process.env.BILDER) await s.screenshot({ path: process.env.BILDER + '/' + n + '.png', fullPage: true }); };
    await s.goto(V + '/studio'); await s.locator('#einr-sicherung').click(); await s.setInputFiles('#sich-datei', d + '/p.zip'); await s.waitForFunction(() => /neu gepackt/.test(document.querySelector('#sich-fehler')?.textContent), null, { timeout: 20000 }); ok('Fehler steht in der Oberfläche', true);
    await s.setInputFiles('#sich-datei', d + '/s.zip'); await s.locator('#sich-einspielen').waitFor({ timeout: 30000 }); const t = await s.locator('#sich-ein').innerText(); ok('Vorschau nennt Name, Dateien und fehlende Zugänge', /Testkanal/.test(t) && /1 in der Sicherung/.test(t) && /OBS-Passwort/.test(t) && !/null|undefined/.test(t), t.replace(/\n/g, ' ')); await foto('sich-bereit');
    ok('bis hier nichts geändert', !(await S(V)).kanalNamen.length); await s.locator('#sich-einspielen').click(); await s.locator('#sich-ergebnis').waitFor({ timeout: 40000 }); await foto('sich-fertig');
    let n = await S(V); ok('Einstellungen da', n.kanalNamen[0] === 'Testkanal' && n.vorne.chatGroesse === 4.5 && n.vorne.logoBild === logo); ok('eigene Datei da und gleich', Buffer.from(await (await fetch(V + logo)).arrayBuffer()).equals(bild)); ok('gleicher Prozess (Container läuft weiter)', b.exitCode === null);
    // --- Zurückholen
    await s.locator('#sich-zurueck').click(); await s.waitForFunction(() => /vorherige Stand ist wieder da/.test(document.querySelector('#sich-ergebnis')?.textContent), null, { timeout: 40000 }); n = await S(V); ok('vorheriger Stand zurück', !n.kanalNamen.length && !fs.readdirSync(B + '/uploads').length); ok('Studio ohne JS-Fehler', !fe.length, fe.join(' | '));
    // --- Andere Adresse in der Sicherung: Passwort wird verworfen; gleiche Adresse: bleibt
    const spiel = async (u, x) => { const alt = (await da(u)).start, j = await (await post(u, '/api/sicherung/pruefen', x)).json(); if (!j.ok) throw new Error(j.fehler); const e = await post(u, '/api/sicherung', { aktion: 'einspielen', id: j.id }); if (!e.ok) throw new Error((await e.json()).fehler); for (let i = 0; i < 80; i++) { await warte(250); try { const q = await da(u); if (q.start !== alt) return [j, q]; } catch {} } throw new Error('kein Neustart'); };
    let [j] = await spiel(U, z); ok('gleiche Adresse: Passwort bleibt', js(A, 'geheim.json').obsPasswort === 'geheimesPW123' && !j.neuEintragen.length);
    [j] = await spiel(U, py('t.zip', umbau('s["obs"]["host"]="10.9.9.9"'))); ok('andere Adresse: Passwort weg und angekündigt', !js(A, 'geheim.json').obsPasswort && j.neuEintragen.includes('OBS-Passwort'));
    // --- Tägliche Kopie: nur Einstellungen, eigene Dateien bleiben
    const kopie = (await da(U)).auto[0]; ok('tägliche Kopie angelegt', /^\d{4}-/.test(kopie), kopie); const k = await (await post(U, '/api/sicherung', { aktion: 'kopie', tag: kopie })).json(); ok('Kopie bereit, Dateien bleiben', k.ok && k.dateien === null); ok('Kopie mit Pfad abgelehnt', (await post(U, '/api/sicherung', { aktion: 'kopie', tag: '../einstellungen' })).status === 404);
    // --- Läuft ein Stream, wird nicht eingespielt
    const g = await (await post(U, '/api/sicherung/pruefen', z)).json(); const tw = await post(U, '/api/sicherung', { aktion: 'verwerfen' }); ok('Abbrechen räumt auf', tw.ok && !(await da(U)).bereit && !fs.existsSync(A + '/.einspielen'));
    // --- Absturz kurz nach dem Einspielen → von selbst zurück
    a.kill(); await warte(400); fs.mkdirSync(A + '/.einspielen'); const gut = js(A); fs.writeFileSync(A + '/.einspielen/einstellungen.json', JSON.stringify({ ...gut, spiele: { a: 5 }, profile: { x: null } })); fs.writeFileSync(A + '/einspielen.json', '{"quelle":"stufe"}');
    a = start(A, P); await warte(2500); const q = await da(U); ok('Absturz → vorheriger Stand, läuft wieder', q.letztes && /abgestürzt/.test(q.letztes.text) && (await S(U)).kanalNamen[0] === 'Testkanal', q.letztes && q.letztes.text);
    // --- Beschädigte Einstellungen
    a.kill(); await warte(400); fs.writeFileSync(A + '/einstellungen.json', ''); a = start(A, P); const h = await da(U); ok('leere Einstellungsdatei → Kopie des Tages', (await S(U)).kanalNamen[0] === 'Testkanal' && /beschädigt/.test(h.letztes.text), h.letztes.text);
  } catch (e) { ok('Ablauf', false, e.stack + '\n' + JSON.stringify(logs).slice(-1500)); } finally { if (br) await br.close(); a && a.kill('SIGKILL'); b && b.kill('SIGKILL'); fs.rmSync(d, { recursive: true, force: true }); }
  console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

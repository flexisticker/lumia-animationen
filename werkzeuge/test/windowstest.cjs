// Windows-Fassung ohne Windows prüfen: Lizenz, Einrichtungsseite, Medien laden, Update, Rückfall-Dateien, Sperre – gegen den Nachbau der Zentrale.
// Der Startteil (LiveStudio.cs) wird hier nur nachgeahmt; echt läuft er in der GitHub Action (windows/programm/test.ps1).
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.resolve(__dirname, '../..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'lswin-')), ZP = 8241, P = 8242, A = `http://127.0.0.1:${P}`, Z = `http://127.0.0.1:${ZP}`;
let fehler = 0; const ok = (b, t) => { console.log((b ? '✓ ' : '✗ ') + t); if (!b) fehler++; }, warte = ms => new Promise(r => setTimeout(r, ms));
const holen = async (u, o) => { try { const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(4000), ...o }); return { status: r.status, d: await r.json().catch(() => null) }; } catch { return { status: 0 }; } };
const post = (u, d, h = {}) => holen(A + u, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1', ...h }, body: JSON.stringify(d || {}) });
const bis = async (f, t, s = 20) => { for (let i = 0; i < s * 5; i++) { if (await f()) return ok(true, t); await warte(200); } ok(false, t + ' (Zeit abgelaufen)'); console.log(log.slice(-1500)); };
const prog = path.join(T, 'programm'), basis = path.join(T, 'daten bäse'), lies = f => { try { return fs.readFileSync(path.join(prog, f), 'utf8').trim(); } catch { return ''; } };
let log = '', kind = null, laufen = true, codes = [];
function starten() { const b = lies('aktuell.txt'), d = path.join(prog, 'versionen', b); kind = spawn(process.execPath, [path.join(d, 'app/windows-start.mjs')], { cwd: d, env: { PATH: process.env.PATH, HOME: T, NO_PROXY: '*', LS_PROGRAMM: prog, LS_BASIS: basis, LS_STDIN: '1', PORT: String(P) }, stdio: ['pipe', 'pipe', 'pipe'] });
  kind.stdout.on('data', x => { log += x; }); kind.stderr.on('data', x => { log += '! ' + x; }); kind.on('exit', c => { codes.push(c); if (laufen && (c === 3 || c === 4)) starten(); }); }
(async () => {
  const z = spawn(process.execPath, [path.join(W, 'windows/programm/zentrale-nachbau.mjs'), String(ZP), T], { stdio: 'inherit' }); await warte(600);
  const med = path.join(T, 'medien'); fs.mkdirSync(path.join(med, 'sounds'), { recursive: true }); fs.mkdirSync(path.join(med, 'hintergrund')); fs.writeFileSync(path.join(med, 'sounds/a.mp3'), 'A'.repeat(5000)); fs.writeFileSync(path.join(med, 'sounds/gleich.mp3'), 'A'.repeat(5000)); fs.writeFileSync(path.join(med, 'hintergrund/x.mp4'), 'x1');
  fs.writeFileSync(path.join(T, 'exe'), 'exe'); fs.writeFileSync(path.join(T, 'node.exe'), 'node'); const st = path.join(T, 'stimme'); fs.mkdirSync(path.join(st, 'node_modules/x'), { recursive: true }); fs.mkdirSync(path.join(st, 'modell')); fs.writeFileSync(path.join(st, 'modell/m'), 'm');fs.writeFileSync(path.join(st, 'node_modules/x/i.js'), '');
  const bauen = (n, mehr = []) => execFileSync(process.execPath, [path.join(W, 'windows/programm/pakete.mjs'), '--build', String(n), '--version', '2.0.' + n, '--node', path.join(T, 'node.exe'), '--stimme', st, '--exe', path.join(T, 'exe'), '--aus', path.join(T, 'p' + n), '--medien', med, '--test', path.join(T, 'test.json'), ...mehr]);
  bauen(1); fs.rmSync(path.join(med, 'hintergrund/x.mp4')); fs.writeFileSync(path.join(med, 'hintergrund/x.mp4'), 'x2neu'); fs.rmSync(path.join(med, 'sounds/a.mp3')); fs.writeFileSync(path.join(med, 'sounds/b.mp3'), 'B'); bauen(2);
  ok(fs.readFileSync(path.join(T, 'p1/oci/programm/node.pak')).equals(fs.readFileSync(path.join(T, 'p2/oci/programm/node.pak'))), 'unverändertes Paket bleibt gleich (wird nicht neu geladen)');
  // wie nach dem Setup
  fs.mkdirSync(prog); fs.cpSync(path.join(T, 'p1/versionen'), path.join(prog, 'versionen'), { recursive: true }); fs.writeFileSync(path.join(prog, 'aktuell.txt'), '1'); fs.writeFileSync(path.join(prog, 'Live-Studio.exe'), 'exe');
  await holen(`${Z}/pruef/paket?oci=${T}/p1/oci&build=1&version=2.0.1`); starten();
  const stand = () => holen(A + '/einrichtung/stand').then(r => r.d || {});
  await bis(async () => (await stand()).schritt === 'code', 'Einrichtung fragt nach dem Code');
  ok((await holen(A + '/api/settings')).status === 503, 'ohne Lizenz kein Zugriff auf das Programm');
  ok((await post('/einrichtung/code', { code: 'x' }, { 'x-mm': '' })).status === 403, 'Eingabe ohne Kennung abgelehnt');
  ok(/unbekannt/.test((await post('/einrichtung/code', { code: 'LIVE-AAAA-BBBB-CCCC-DDDD' })).d.fehler), 'falscher Code: klare Meldung');
  await holen(Z + '/pruef/kaputt?an=1'); ok((await post('/einrichtung/code', { code: ' live-test-test-test-test ' })).status === 200, 'richtiger Code angenommen');
  await bis(async () => (await stand()).schritt === 'fehler', 'verfälschte Dateien werden abgelehnt', 40); ok(!fs.existsSync(path.join(basis, 'medien/sounds/a.mp3')), 'nichts Verfälschtes eingesetzt');
  await holen(Z + '/pruef/kaputt?an=0'); await post('/einrichtung/nochmal');
  await bis(async () => (await holen(A + '/api/programm')).d?.an, 'Server läuft nach dem Laden');
  ok((await holen(A + '/api/settings')).d.kanalNamen.length === 0, 'frisch installiert: noch kein Name'); ok((await post('/api/kanaele', { namen: ['Zocker$&Tom <b>'] })).status === 200, 'Name eingetragen');
  const s = (await holen(A + '/api/settings')).d; ok(s.kanal === 'Zocker$&Tom b' && s.profile.length === 1, 'eigener Kanal: ' + s.kanal); ok(!JSON.stringify([s.vorne, s.hinten, s.aktion]).includes('MichaModus') && !/3dbymicha/i.test(JSON.stringify([s.vorne, s.hinten, s.aktion, s.profile.map(x => x.name)])), 'keine fremden Kanalnamen in den Texten');
  ok(s.programm.lizenz.ok && s.programm.version === '2.0.1' && !JSON.stringify(s.programm).includes('LIVE-TEST'), 'Lizenzstand ohne vollen Code'); ok(fs.readFileSync(path.join(basis, 'medien/sounds/gleich.mp3'), 'utf8').length === 5000, 'doppelte Datei zweimal eingesetzt');
  await bis(() => fs.existsSync(path.join(basis, 'daten/einstellungen.json')) && !fs.existsSync(path.join(basis, 'einrichtung.txt')), 'Einrichtung abgeschlossen');
  // Update
  const vor = (await holen(Z + '/pruef/stand')).d.geladen; await holen(`${Z}/pruef/paket?oci=${T}/p2/oci&build=2&version=2.0.2`); await post('/api/programm', { aktion: 'suchen' });
  await bis(async () => (await holen(A + '/api/programm')).d?.update.phase === 'bereit', 'Update geladen'); const nach = (await holen(Z + '/pruef/stand')).d.geladen; ok(nach - vor === 3, `nur Geändertes geladen (${nach - vor} Dateien)`);
  ok(lies('aktuell.txt') === '1', 'im laufenden Betrieb wird nichts umgeschaltet'); ok((await post('/api/programm', { aktion: 'installieren' })).status === 200, 'installieren angenommen');
  await bis(async () => (await holen(A + '/api/programm')).d?.version === '2.0.2', 'neue Version läuft'); ok(codes.join() === '3,4', 'Neustart, dann Umschalten: ' + codes);
  await bis(() => lies('probe.txt') === '', 'neue Version als gesund bestätigt'); ok(lies('vorher.txt') === '1' && fs.existsSync(path.join(prog, 'versionen/1')), 'vorige Version bleibt als Rückfall');
  ok(fs.readFileSync(path.join(basis, 'medien/hintergrund/x.mp4'), 'utf8') === 'x2neu' && !fs.existsSync(path.join(basis, 'medien/sounds/a.mp3')) && fs.existsSync(path.join(basis, 'medien/sounds/b.mp3')), 'Medien erneuert, entfallene gelöscht');
  ok((await holen(A + '/api/settings')).d.kanal === 'Zocker$&Tom b', 'Einstellungen erhalten');
  // gesperrte Fassung, falsche Unterschrift, offline, Sperre
  fs.writeFileSync(path.join(prog, 'gesperrt.txt'), '3\n'); await holen(`${Z}/pruef/paket?oci=${T}/p2/oci&build=3&version=2.0.3`); await post('/api/programm', { aktion: 'suchen' }); ok((await holen(A + '/api/programm')).d.update.phase === 'uebersprungen', 'nicht startende Fassung wird übersprungen');
  await holen(`${Z}/pruef/paket?oci=${T}/p1/oci&build=1&version=2.0.1`); await post('/api/programm', { aktion: 'suchen' }); ok((await holen(A + '/api/programm')).d.update.phase === 'ruhe', 'kein Zurück auf ältere Version');
  await holen(Z + '/pruef/aus?an=1'); kind.kill(); await warte(500); starten(); await bis(async () => (await holen(A + '/api/programm')).d?.an, 'startet auch ohne Internet'); await holen(Z + '/pruef/aus?an=0');
  await holen(Z + '/pruef/sperren?grund=Test-Sperre'); kind.kill(); await warte(500); starten(); await bis(async () => (await stand()).grund === 'Test-Sperre', 'Sperre greift beim Start mit Grund');
  await holen(Z + '/pruef/sperren'); ok((await post('/einrichtung/code', { code: 'LIVE-TEST-TEST-TEST-TEST' })).status === 200, 'nach Entsperren wieder frei'); await bis(async () => (await holen(A + '/api/programm')).d?.an, 'Server läuft wieder');
  { const f = path.join(basis, 'daten/lizenz.json'), l = JSON.parse(fs.readFileSync(f)), [p, u] = l.text.split('.'), d = JSON.parse(Buffer.from(p, 'base64url')); d.name = 'Fremd'; l.text = Buffer.from(JSON.stringify(d)).toString('base64url') + '.' + u; await holen(Z + '/pruef/aus?an=1'); kind.kill(); await warte(500); fs.writeFileSync(f, JSON.stringify(l)); starten(); await bis(async () => (await stand()).schritt === 'code', 'gefälschte Lizenzdatei gilt nicht'); }
  ok(fs.readFileSync(path.join(prog, 'versionen/2/node/node.exe'), 'utf8') === 'node' && fs.existsSync(path.join(prog, 'versionen/2/app/stimme/modell/m')), 'Node und Stimme aus der vorigen Version übernommen');
  laufen = false; codes = []; kind.stdin.end(); await bis(() => codes.length === 1, 'endet mit dem Startprogramm');
  z.kill(); fs.rmSync(T, { recursive: true, force: true }); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})().catch(e => { console.log('FEHLER', e, log.slice(-2000)); process.exit(1); });

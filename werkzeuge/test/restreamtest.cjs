// „Empfang einrichten + in meine Szenen einsetzen“ mit der Leinwand „Restream Vertical“ (Nachbau nach dem Quellcode des Plugins 1.2.2). Startet alles selbst.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), W = path.join(__dirname, '../..'), warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
async function lauf(titel, nr, env, pruefen) {
  const P = 8200 + nr, O = 4480 + nr, R = 4490 + nr, U = 'http://127.0.0.1:' + P, d = fs.mkdtempSync(os.tmpdir() + '/restream'), kinder = []; let olog = '';
  const start = (a, e) => { const k = spawn('node', a, { cwd: W, env: { ...process.env, ...e } }); k.stdout.on('data', x => { if (/obs-nachbau/.test(a[0])) olog += x; }); k.stderr.on('data', x => process.stderr.write(x)); kinder.push(k); };
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json());
  try {
    start(['werkzeuge/test/obs-nachbau.mjs'], { OBS_PORT: O, OBS_CANVAS: '1', ...env }); start(['werkzeuge/test/render-nachbau.mjs', String(R)], {}); start(['app/server.mjs'], { DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P });
    for (let i = 0; i < 60 && !(await fetch(U + '/api/deck').then(r => r.ok).catch(() => 0)); i++) await warte(100);
    await post('/api/obs', { an: true, host: '127.0.0.1', port: O }); await post('/api/render', { host: '127.0.0.1', port: R, modus: 'srt', formate: ['hinten-hoch', 'hinten-quer'] }); await warte(700); await post('/api/render/einrichten', {});
    const vert = () => fetch('http://127.0.0.1:' + O + '/restream').then(r => r.json()), r = await post('/api/render/empfang', { umstellen: 'einsetzen' }); console.log(titel); await pruefen({ r, text: (r.log || [r.fehler]).join('\n'), vert, post, olog: () => olog });
  } catch (e) { ok(titel, false, e.stack); } finally { for (const k of kinder) k.kill(); }
}
Promise.all([
  lauf('Browserquelle liegt schon in der Restream-Szene', 1, { OBS_RESTREAM: 'browser' }, async ({ text, vert, post }) => {
    let v = await vert(); const an = n => (v.find(x => x.sourceName === n) || {}).sceneItemEnabled; ok('durch „LS hinten-hoch“ ersetzt, Browserquelle nur ausgeblendet', an('LS hinten-hoch') === true && an('Hintergrund') === false, JSON.stringify(v)); ok('Spielquelle unberührt', an('Spiel-Vertikal') === true); ok('Meldung nennt die Leinwand', /V-Gaming \[Restream Vertical\]: Hintergrund → LS hinten-hoch/.test(text)); ok('Animationen am PC bleiben Browserquelle', !/vorne-hoch/.test(text.replace(/4\. .*/g, '')));
    await post('/api/render/empfang', { umstellen: 'einsetzen' }); v = await vert(); ok('zweimal drücken legt nichts doppelt an', v.filter(x => x.sourceName === 'LS hinten-hoch').length === 1 && v.length === 3);
    await post('/api/render/empfang', { nurTauschen: true, richtung: 'browser' }); v = await vert(); ok('Zurück zu Browserquellen', an('LS hinten-hoch') === false && an('Hintergrund') === true); }),
  lauf('Restream-Szene noch ohne Live-Studio', 2, { OBS_RESTREAM: 'leer' }, async ({ text, vert, olog }) => { const v = await vert(); ok('„LS hinten-hoch“ in die laufende Hochkant-Szene gesetzt, bildfüllend und unten', v.some(x => x.sourceName === 'LS hinten-hoch' && x.sceneItemEnabled) && /neu eingesetzt/.test(text) && /SetSceneItemTransform.*"scaleX":1,"scaleY":1/.test(olog()) && /SetSceneItemIndex.*"sceneItemIndex":0/.test(olog())); ok('nichts anderes eingesetzt', v.length === 2); }),
  lauf('Kein Bild vom Server', 3, { OBS_RESTREAM: 'browser', OBS_OHNE_BILD: '1' }, async ({ text, vert }) => { const v = await vert(); ok('Szenen bleiben unverändert', v.length === 2 && v.every(x => x.sceneItemEnabled) && /Szenen sind unverändert/.test(text)); }),
  lauf('Ohne Hochkant-Leinwand', 4, { OBS_CANVAS: '' }, async ({ text }) => ok('Hinweis auf Plugin und OBS-Version', /Keine Hochkant-Leinwand gefunden/.test(text))),
]).then(() => { console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0); });

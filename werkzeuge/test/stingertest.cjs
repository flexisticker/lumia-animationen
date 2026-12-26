// Seite „Szenen-Übergänge“: Vorschau, Download, Anleitung; private Übergänge nur, wenn die Dateien da sind (Docker), und die Windows-Pakete enthalten sie nicht.
process.env.KANAELE ??= 'MichaModus,3dbymicha';
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8391, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
(async () => {
  const d = fs.mkdtempSync(os.tmpdir() + '/stinger'); let log = ''; const start = (media, daten) => { const p = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: daten, MEDIA_DIR: media, PORT: P } }); p.stdout.on('data', x => log += x); p.stderr.on('data', x => log += x); return p; };
  fs.mkdirSync(d + '/a'); fs.mkdirSync(d + '/b'); let srv = start(W + '/medien', d + '/a'), br; const liste = async () => (await (await fetch(U + '/api/stinger')).json()).liste;
  try {
    await warte(1500); let L = await liste(); ok('drei Übergänge, je hochkant und quer', L.length === 3 && L.every(x => x.hoch && x.quer), L.map(x => x.name).join(', ')); ok('der eigene ist als eigener markiert', L.filter(x => x.privat).map(x => x.id).join() === 'micha');
    const kopf = await fetch(U + L[0].quer); ok('Datei kommt als WebM', kopf.status === 200 && /webm/.test(kopf.headers.get('content-type')));
    for (const f of L.flatMap(x => [x.hoch, x.quer])) { const a = execFileSync('ffmpeg', ['-v', 'error', '-ss', '1', '-c:v', 'libvpx-vp9', '-i', W + '/medien' + f, '-frames:v', '1', '-vf', 'scale=96:-2,format=rgba,alphaextract', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']); const min = a.reduce((m, v) => Math.min(m, v), 255); if (min < 250) ok('bei 1000 ms ganz verdeckt: ' + f, false, min); } ok('alle bei 1000 ms lückenlos deckend', !fehler);
    br = await chromium.launch(); const js = [], s = await br.newPage({ viewport: { width: 1400, height: 1000 } }); s.on('pageerror', e => js.push(e.message)); await s.goto(U + '/studio'); await warte(700); await s.evaluate(() => go('stinger')); await s.waitForSelector('.sti'); await warte(900);
    ok('sechs Vorschaufilme und Knöpfe', await s.locator('.sti video').count() === 6 && await s.locator('.sti [data-laden]').count() === 6);
    const [dl] = await Promise.all([s.waitForEvent('download'), s.locator('[data-sti="wolken"] [data-laden="hoch"]').click()]); ok('Speichern lädt die richtige Datei', dl.suggestedFilename() === 'wolken-hoch.webm' && fs.statSync(await dl.path()).size === fs.statSync(W + '/medien/stinger/wolken-hoch.webm').size);
    await s.locator('[data-sti="farbwelle"] button').first().click(); ok('Vorschau läuft, Ton nur einmal', await s.waitForFunction(() => { const v = [...document.querySelectorAll('[data-sti="farbwelle"] video')]; return v.some(x => x.currentTime > 0.1) && v.filter(x => !x.muted).length === 1; }, null, { timeout: 8000, polling: 60 }).then(() => true, () => false));
    ok('Anleitung nennt 1000 ms und verlinkte Szenen', /1000 ms/.test(await s.locator('#stinger-anleitung').innerText()) && await s.locator('#verlinkte-szenen').count() === 1);
    if (process.env.BILDER) { await s.evaluate(() => document.querySelectorAll('.sti video').forEach(v => { v.pause(); v.currentTime = 1; })); await warte(900); await s.screenshot({ path: process.env.BILDER + '/stinger.png', fullPage: true }); await s.setViewportSize({ width: 390, height: 844 }); await warte(500); await s.screenshot({ path: process.env.BILDER + '/stinger-handy.png' }); }
    ok('Handy: nichts läuft seitlich heraus', (await s.setViewportSize({ width: 390, height: 844 }), await warte(300), await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)));
    // Fassung für andere: Ordner „privat“ fehlt
    srv.kill(); await warte(500); fs.mkdirSync(d + '/m/stinger', { recursive: true }); for (const f of fs.readdirSync(W + '/medien')) if (f !== 'stinger') fs.symlinkSync(W + '/medien/' + f, d + '/m/' + f); for (const f of fs.readdirSync(W + '/medien/stinger')) if (f.endsWith('.webm')) fs.symlinkSync(W + '/medien/stinger/' + f, d + '/m/stinger/' + f);
    srv = start(d + '/m', d + '/b'); await warte(1500); L = await liste(); ok('ohne private Dateien nur die zwei allgemeinen', L.map(x => x.id).join() === 'farbwelle,wolken', L.map(x => x.id).join());
    const pak = fs.readFileSync(W + '/windows/programm/pakete.mjs', 'utf8'), yml = fs.readFileSync(W + '/.github/workflows/docker.yml', 'utf8'); ok('Windows-Pakete lassen private Übergänge weg', pak.includes("startsWith('medien/stinger/privat/')) continue") && /rm -rf medien\/stinger\/privat && mv medien/.test(yml)); ok('keine Seitenfehler', !js.length, js.join());
  } catch (e) { ok('Ablauf', false, e.stack + log.slice(-600)); } finally { if (br) await br.close(); srv.kill(); fs.rmSync(d, { recursive: true, force: true }); }
  console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

// Lage der Fenster je OBS-Szene: Bildschirm-Ansicht, Hintergrund-Quelle und OBS-Quellen (OBS-Nachbau). Startet alles selbst.
process.env.KANAELE ??= 'MichaModus,3dbymicha';
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8401, O = 8402, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
const bis = async (f, n = 60) => { for (let i = 0; i < n; i++) { if (await Promise.resolve(f()).catch(() => false)) return true; await warte(100); } return false; };
(async () => {
  const d = fs.mkdtempSync(os.tmpdir() + '/lage'), start = () => { const p = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P } }); p.stdout.on('data', x => log += x); p.stderr.on('data', x => log += x); return p; };
  let log = '', obsLog = '', srv = start(); const ob = spawn('node', ['werkzeuge/test/obs-nachbau.mjs'], { cwd: W, env: { ...process.env, OBS_PORT: O } }); ob.stdout.on('data', x => obsLog += x);
  const post = async (p, b) => { const r = await fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; }, S = () => fetch(U + '/api/settings').then(r => r.json()), wechsel = n => fetch('http://127.0.0.1:' + O + '/wechsel?name=' + encodeURIComponent(n));
  let br; try {
    await warte(1500); await post('/api/obs', { host: '127.0.0.1', port: O, an: true, passwort: 'x', steuern: false, folgen: false }); ok('OBS verbunden, Szenen gelesen', await bis(async () => { const o = (await S()).obsStatus; return o.status === 'verbunden' && o.szenen.length === 4; }));
    const quellen = (await S()).obsStatus.quellen || []; await post('/api/obs/quellen', { quellen: { spiel: quellen.find(x => /spiel/i.test(x)) || quellen[0] } });
    await post('/api/modus', { modus: 'zocken', spiel: 'wow-forever' }); await wechsel('Gaming');
    br = await chromium.launch(); const js = [], seite = async (u, w, h) => { const p = await br.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(6000); p.on('pageerror', e => js.push(u + ': ' + e.message)); await p.goto(U + u); await warte(900); return p; };
    const hoch = await seite('/quelle/hinten-hoch', 540, 960), quer = await seite('/quelle/hinten-quer', 960, 540), rahmen = p => p.evaluate(() => { const r = document.querySelector('.frame').parentElement.getBoundingClientRect(), f = document.querySelector('.frame').getBoundingClientRect(), k = r.width && r.width < innerWidth ? r : f; return { x: (k.left + k.width / 2) / innerWidth * 100, y: (k.top + k.height / 2) / innerHeight * 100, b: k.width / innerWidth * 100 }; });
    const s = await seite('/studio', 1500, 1000); await s.evaluate(() => go('ansicht')); ok('Ansicht lädt', await bis(() => s.evaluate(() => window.MM_AN && window.MM_AN.bereit)));
    const wahl = await s.locator('#anSzene option').allTextContents(); ok('Szenen aus OBS zur Auswahl, laufende markiert', wahl.length === 5 && wahl.some(x => /Gaming.*läuft gerade/.test(x)), wahl.join(' | '));
    const h0 = await rahmen(hoch), q0 = await rahmen(quer);
    await s.selectOption('#anSzene', 'Gaming'); await bis(() => s.evaluate(() => window.MM_AN && window.MM_AN.bereit)); await warte(1200);
    // Fenster 1 anwählen und Werte eintippen (gleicher Weg wie beim Ziehen: /api/lage mit Szene)
    await s.evaluate(() => { AN.einrasten = false; }); const box = await s.evaluate(() => { const e = document.querySelector('.an-box[data-id="f1"]').getBoundingClientRect(), b = document.querySelector('.an-buehne').getBoundingClientRect(); return { x: e.left + e.width / 2, y: e.top + e.height / 2, H: b.height }; });
    await s.mouse.move(box.x, box.y); await s.mouse.down(); await s.mouse.move(box.x, box.y + box.H * .06, { steps: 4 }); await s.mouse.move(box.x, box.y + box.H * .12, { steps: 4 }); await s.mouse.up(); await warte(500);
    let E = await S(), g = (E.szenenLagen.find(x => x.szene === 'Gaming') || { hoch: {} }).hoch.f1; const vor = E.hinten.f1Y; ok('nur für „Gaming“ gespeichert, allgemein unverändert', g && Math.abs(g.y - (vor + 12)) < 1, JSON.stringify(g) + ' allgemein ' + vor);
    ok('gilt sofort im Hochkant-Hintergrund', await bis(async () => Math.abs((await rahmen(hoch)).y - h0.y - 12) < 1.5), JSON.stringify(await rahmen(hoch))); ok('Quer bleibt', Math.abs((await rahmen(quer)).y - q0.y) < .5);
    if (process.env.BILDER) await s.screenshot({ path: process.env.BILDER + '/lage-szene.png' });
    await wechsel('BRB'); ok('andere Szene → allgemeine Lage', await bis(async () => Math.abs((await rahmen(hoch)).y - h0.y) < .5)); obsLog = '';
    await post('/api/lage', { szene: 'Gaming', format: 'quer', id: 'f1', lage: { x: 30, y: 40, b: 40, h: 40, format: 'frei' } }); await warte(600); obsLog = ''; await wechsel('Gaming'); ok('zurück → eigene Lage, hoch und quer', await bis(async () => Math.abs((await rahmen(hoch)).y - h0.y - 12) < 1.5 && Math.abs((await rahmen(quer)).x - 30) < 1.5));
    await warte(900); await hoch.reload(); await warte(900); ok('bleibt nach Neuladen der Quelle', Math.abs((await rahmen(hoch)).y - h0.y - 12) < 1.5);
    srv.kill(); await warte(500); srv = start(); await warte(1800); ok('übersteht einen Neustart', (await S()).szenenLagen.length === 1);
    const falsch = await post('/api/lage', { szene: 'Gaming', format: 'hoch', id: 'ziel', lage: { x: 1, y: 1, s: 1, r: 0 } }); ok('nur Fenster haben eine Lage je Szene', falsch.status === 400, falsch.fehler);
    await s.goto(U + '/studio'); await warte(700); await s.evaluate(() => { AN.szene = 'Gaming'; go('ansicht'); }); await bis(() => s.evaluate(() => window.MM_AN && window.MM_AN.bereit)); await warte(1200);
    await s.locator('.an-name', { hasText: 'Spielfenster' }).click(); await s.getByRole('button', { name: 'Wie allgemein' }).click(); await warte(500); E = (await S()).szenenLagen; ok('„Wie allgemein“ löscht nur dieses Format', E.length === 1 && !E[0].hoch.f1 && E[0].quer.f1, JSON.stringify(E));
    await post('/api/lage', { szene: 'Gaming', format: 'quer', id: 'f1', lage: null }); ok('letzte eigene Lage weg → Szene weg', (await S()).szenenLagen.length === 0); ok('keine Seitenfehler', !js.length, js.join());
  } catch (e) { ok('Ablauf', false, e.stack + log.slice(-800)); } finally { if (br) await br.close(); srv.kill(); ob.kill(); fs.rmSync(d, { recursive: true, force: true }); }
  console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

// Tablet-Steuerung: Reiter, Ampeln, Notfall-Leiste, STOPP, Favoriten, Live-Ansicht. Startet den Server selbst. BILDER=<Ordner> legt Bildschirmfotos ab.
process.env.KANAELE ??= 'MichaModus,3dbymicha';   // frische Daten hätten sonst noch keinen Namen
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const W = path.join(__dirname, '../..'), P = 8163, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms));
let fehler = 0; const ok = (n, b, x) => { console.log((b ? '  ✓ ' : '  ✗ ') + n + (x === undefined ? '' : '  [' + x + ']')); if (!b) fehler++; };
(async () => {
  const d = fs.mkdtempSync(os.tmpdir() + '/tablet'), srv = spawn('node', ['app/server.mjs'], { cwd: W, env: { ...process.env, DATA_DIR: d, MEDIA_DIR: W + '/medien', PORT: P }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; srv.stdout.on('data', x => log += x); srv.stderr.on('data', x => log += x);
  const post = (p, b) => fetch(U + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }).then(r => r.json()), get = () => fetch(U + '/api/settings').then(r => r.json());
  await warte(1500); let br;
  try {
    br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const f = [];
    const seite = async (u, w, h) => { const p = await br.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => f.push(u + ': ' + e.message)); await p.goto(U + u); await warte(700); return p; };
    const vo = await seite('/quelle/vorne-hoch?probe=1', 540, 960), t = await seite('/aktion', 1180, 820), tab = n => t.click(`#tabs button[data-t=${n}]`), bild = n => process.env.BILDER && t.screenshot({ path: process.env.BILDER + '/' + n + '.png' });
    ok('startet mit „Looks“', await t.getAttribute('#az', 'data-tab') === 'looks');
    ok('Ampel Quellen gelb (Hintergrund fehlt)', /warn/.test(await t.getAttribute('#aQuellen', 'class')), await t.getAttribute('#aQuellen', 'title'));
    await seite('/quelle/hinten-hoch', 540, 960); await warte(300); ok('Ampel Quellen wird live grün', /ok/.test(await t.getAttribute('#aQuellen', 'class')));
    ok('Favoriten stehen groß oben', await t.$$eval('#spiele .gross .btn', x => x.length) >= 4);
    await t.click('#spiele .btn[data-spiel=talk]'); await warte(500); ok('Look schaltet, Kopfzeile zeigt ihn', (await get()).spiel === 'talk' && /Talk/.test(await t.textContent('#jetzt')), await t.textContent('#jetzt'));
    await post('/api/modus', { modus: 'zocken', spiel: 'wow-forever' }); await warte(300); ok('Umschalten von außen zieht nach', /WoW/i.test(await t.textContent('#jetzt')));
    ok('laufender Look leuchtet, mit Vorschaubild', await t.$eval('#spiele .btn.active', b => b.dataset.spiel === 'wow-forever' && b.classList.contains('bild') && getComputedStyle(b).boxShadow.includes('inset')));
    await t.click('#favEdit'); await t.click('#spiele .btn[data-spiel=talk]'); await t.click('#favEdit'); await warte(300); ok('Favorit abwählbar + gespeichert', !(await get()).favoriten.includes('talk') && !(await t.$('#spiele .gross .btn[data-spiel=talk]')) && !!(await t.$('#spiele .btn[data-spiel=talk]')));
    for (const [w, h, n] of [[1180, 820, 'quer'], [820, 1180, 'hoch'], [390, 780, 'handy']]) { await t.setViewportSize({ width: w, height: h });
      for (const r of ['live', 'looks', 'ansagen', 'musik', 'effekte', 'mehr']) { await tab(r); const m = await t.evaluate(() => { const s = document.querySelector('.nf.stopp').getBoundingClientRect(), i = document.querySelector('.inhalt'); return { unten: s.bottom <= innerHeight + 1 && s.height >= 44, breit: i.scrollWidth <= i.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1 }; });
        if (!m.unten || !m.breit) ok(`${n}/${r}: STOPP sichtbar, nichts ragt raus`, false, JSON.stringify(m)); } ok(n + ': alle Reiter passen, STOPP immer sichtbar', true); }
    await t.setViewportSize({ width: 1180, height: 820 });
    // Chat + Ereignisse
    await tab('looks'); for (const [plattform, name, text] of [['twitch', 'Kevin', 'Hallo <b>zusammen</b>'], ['tiktok', 'Lisa_Star', 'Welches Spiel ist das?'], ['youtube', 'Tom aus Berlin', 'Läuft super flüssig heute']]) await post('/api/test-chat', { plattform, name, text }); await warte(400);
    ok('neue Nachrichten zählen am Reiter „Live“', Number(await t.textContent('.zahl')) > 0, await t.textContent('.zahl')); await tab('live'); ok('Zähler weg nach Öffnen', await t.textContent('.zahl') === '');
    for (const [alert, x] of [['tiktok-follower', { username: 'Anna' }], ['twitch-raid', { username: 'GamerJoe', viewers: 42 }], ['twitch-bits', { username: 'Lisa', amount: 500 }], ['mm-like-stufe', { username: 'Sandra', stufe: 5000 }]]) await post('/api/test', { alert, extraSettings: x });
    await warte(500); const er = await t.$$eval('#ereignisse .zeile', z => z.map(x => x.textContent)); ok('Ereignisse mit Name und Plattform', er.length === 4 && /GamerJoe/.test(er.join()) && /Twitch/.test(er.join()), er.length); await bild('live');
    await t.click('#chatFilter button:nth-child(3)'); ok('Filter Twitch', await t.$$eval('.zeile:not([hidden])', z => z.length && z.every(x => x.dataset.pf === 'twitch'))); await t.click('#chatFilter button:nth-child(1)');
    ok('Fremdtext nie als HTML', !(await t.$('#chatListe .txt b')) && /<b>/.test(await t.textContent('#chatListe')));
    // Zwei Bildschirme
    const [mod] = await Promise.all([t.waitForEvent('popup'), t.click('#modFenster')]); mod.on('pageerror', e => f.push('mod: ' + e.message)); await mod.setViewportSize({ width: 1280, height: 720 }); await warte(900);
    ok('Mod-Fenster: nur Chat + Ereignisse, Verlauf schon da', !(await mod.isVisible('#tabs')) && !(await mod.isVisible('#notfall')) && await mod.isVisible('#chatListe') && await mod.$$eval('.zeile', z => z.length) >= 7);
    ok('Steuerung springt auf „Looks“', await t.getAttribute('#az', 'data-tab') === 'looks');
    await post('/api/test-chat', { plattform: 'tiktok', name: 'Neu', text: 'kommt live an' }); await warte(300); ok('neue Nachricht läuft im Mod-Fenster ein', /kommt live an/.test(await mod.textContent('#chatListe')));
    if (process.env.BILDER) await mod.screenshot({ path: process.env.BILDER + '/mod.png' }); await mod.close();
    const st = await seite('/aktion?ansicht=steuerung', 1180, 820); ok('Steuerung allein: ohne Live-Reiter, mit STOPP', !(await st.isVisible('#tabs button[data-t=live]')) && await st.isVisible('.nf.stopp')); await st.close();
    // STOPP
    await post('/api/aktion', { id: 'effekt:schnee' }); await warte(400); await tab('musik'); await t.click('.nf.stopp'); await warte(500);
    ok('STOPP beendet Animation, Warteschlange, Effekt', await vo.evaluate(() => MM_PROBE.warten().length === 0 && !(window.MM && MM.busy && MM.busy())));
    const vor = await t.textContent('.nf.musik span:last-child'); await t.click('.nf.musik'); await warte(400); ok('Musik-Notknopf wechselt', vor !== await t.textContent('.nf.musik span:last-child'), vor + ' → ' + await t.textContent('.nf.musik span:last-child'));
    for (const r of ['looks', 'ansagen', 'musik', 'effekte', 'mehr']) { await tab(r); await warte(120); await bild(r); }
    await t.setViewportSize({ width: 820, height: 1180 }); await tab('looks'); await bild('looks-hoch'); await t.setViewportSize({ width: 390, height: 780 }); await bild('looks-handy');
    ok('keine JS-Fehler', !f.length, f.join(' / '));
  } catch (e) { ok('Testlauf', false, e.stack + '\n' + log.slice(-1500)); }
  if (br) await br.close(); srv.kill(); console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

// Studio-Menü: jede Einstellung ist über Kacheln erreichbar, Suche, Schalter, Zurück, Seite zurücksetzen. Startet alles selbst. BILDER=<Ordner> legt Bildschirmfotos ab.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), { chromium } = require('playwright');
const W = path.join(__dirname, '../..'), P = 8421, U = 'http://127.0.0.1:' + P, warte = ms => new Promise(r => setTimeout(r, ms)); let fehler = 0;
const ok = (n, x, i = '') => { console.log((x ? '✓ ' : '✗ ') + n + (i !== '' && !x ? ' – ' + i : '')); if (!x) fehler++; };
(async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-menue-')), srv = spawn('node', [W + '/app/server.mjs'], { env: { ...process.env, KANAELE: 'Fritz TV,Zweiter', DATA_DIR: D, MEDIA_DIR: W + '/medien', PORT: String(P) }, stdio: 'ignore' }); let br;
  const S = () => fetch(U + '/api/settings').then(r => r.json()), bis = async (f, ms = 6000) => { const e = Date.now() + ms; while (Date.now() < e) { try { if (await f()) return true; } catch {} await warte(80); } return false; };
  try {
    await bis(() => S()); br = await chromium.launch(); const js = [], s = await br.newPage({ viewport: { width: 1360, height: 1000 } }); s.on('pageerror', e => js.push(e.message)); s.on('dialog', d => d.accept());
    const foto = async n => { if (process.env.BILDER) await s.screenshot({ path: process.env.BILDER + '/menue-' + n + '.png' }); };
    await s.goto(U + '/studio'); await s.waitForSelector('nav [data-seite=alarme]'); ok('Menü mit neun Punkten', await s.locator('nav [data-seite]').count() === 9); await warte(300); await foto('start');
    // Jeder Reiter hat eine Kachel, jede Einstellung ist auf einer Seite zu finden (oder bewusst nur in der Bildschirm-Ansicht)
    const e = await s.evaluate(() => { const da = new Set(KACHELN.map(k => k.ziel[0] + '/' + (k.ziel[1] || '')).concat(KACHELN.filter(k => k.ziel[2]).map(k => k.ziel[0] + '/' + k.ziel[2]))), ohne = [], falsch = [];
      for (const b of ['vorne', 'hinten']) for (const t of Object.keys(SCHEMA[b].bereich.options)) if (!da.has(b + '/' + t)) ohne.push(b + '/' + t);
      for (const k of KACHELN) if (k.an && !(k.an in SCHEMA.vorne)) falsch.push(k.an);
      return { ohne, falsch }; });
    ok('jeder Reiter hat eine Kachel', !e.ohne.length, e.ohne.join(', ')); ok('Schalter zeigen auf echte Einstellungen', !e.falsch.length, e.falsch.join(', '));
    const fehlt = await s.evaluate(async () => { const weg = [], pause = ms => new Promise(r => setTimeout(r, ms));
      for (const b of ['vorne', 'hinten', 'aktion']) { const da = new Set(); for (const t of b === 'aktion' ? [undefined] : Object.keys(SCHEMA[b].bereich.options)) { go(b, t); for (const d of document.querySelectorAll('#main details')) d.open = true; await pause(40); for (const x of document.querySelectorAll('[data-feld]')) da.add(x.dataset.feld); for (const x of document.querySelectorAll('[data-ani]')) if (x.querySelector('summary input')) da.add('an_' + x.dataset.ani); }
        for (const [k, f] of Object.entries(SCHEMA[b])) if (k !== 'bereich' && !VERSTECKT(b, k) && !da.has(k)) weg.push(b + '.' + k); } return weg; });
    ok('jede Einstellung ist erreichbar', !fehlt.length, fehlt.length + ': ' + fehlt.slice(0, 8).join(', '));
    await s.reload(); await s.waitForSelector('nav [data-seite=alarme]');   // die vielen Vorschau-Videos von eben belegen sonst die Verbindungen
    // Alle Seiten öffnen
    const leer = await s.evaluate(async () => { const l = []; for (const id of new Set([...MENUE.map(x => x[0]), ...KACHELN.map(k => k.ziel[0])])) { go(id); await new Promise(r => setTimeout(r, 60)); for (let i = 0; i < 40 && !document.querySelector('#main h1'); i++) await new Promise(r => setTimeout(r, 50)); if (!document.querySelector('#main h1')) l.push(id); if (!MENUE.some(x => x[0] === id) && !document.querySelector('.pfad')) l.push('Pfad:' + id); if (!document.querySelector('nav button.on')) l.push('Menü:' + id); } return l; }); ok('alle Seiten öffnen, Menüpunkt markiert', !leer.length, leer.join(', '));
    // Kacheln und Schalter
    await s.reload(); for (const x of ['alarme', 'einblendungen', 'spass', 'bild', 'verbindungen', 'hilfe']) { await s.click('nav [data-seite=' + x + ']'); await warte(150); await foto(x); }
    await s.click('nav [data-seite=alarme]'); await s.click('button[role=switch][aria-label="Like-Fontäne"]'); ok('Schalter auf der Kachel speichert', await bis(async () => (await S()).vorne.likeAn === false)); await s.click('nav [data-seite=einblendungen]'); await s.click('button[role=switch][aria-label="Danke-Glas"]'); ok('Schalter wie am Tablet', await bis(async () => (await S()).fensterSicht.glas === true)); ok('Kachel zeigt es sofort', await bis(() => s.evaluate(() => document.querySelector('[role=switch][aria-label="Danke-Glas"]').getAttribute('aria-checked') === 'true')));
    // Format-Umschalter, Zurück im Browser, Adresse
    await s.click('.th-auf:has-text("Tagesziel")'); ok('Tagesziel hochkant', s.url().endsWith('#vorne/ziel')); await foto('ziel'); await s.click('[data-tab=zielq]'); ok('umgeschaltet auf quer', await s.locator('[data-feld=zielQArt]').count() === 1); await s.goBack(); ok('Zurück im Browser', await bis(() => s.evaluate(() => !!document.querySelector('[data-feld=zielArt]')))); await s.click('.pfad a'); ok('Zurück zur Übersicht der Einblendungen', await s.isVisible('.thema'));
    // Suche
    await s.fill('#suche', 'fontane'); ok('Suche ohne Umlaut', /Like-Fontäne/.test(await s.textContent('.treffer'))); await s.fill('#suche', 'super chat gross'); await foto('suche'); await s.press('#suche', 'Enter'); ok('Suche springt zur Einstellung und klappt auf', await bis(() => s.locator('[data-feld=ytScGross]').isVisible()));
    await s.fill('#suche', 'sportwagen'); await s.press('#suche', 'Enter'); ok('Suche findet Animation', await bis(() => s.evaluate(() => (document.querySelector('[data-ani=sportwagen]') || {}).open))); await foto('geschenk'); await s.fill('#suche', 'gibtsnicht'); ok('nichts gefunden: Hinweis', /Nichts gefunden/.test(await s.textContent('.treffer'))); await s.press('#suche', 'Escape');
    ok('Hilfe-Discord im Menü und unter Hilfe', (await s.getAttribute('.recht .fragen', 'href')) === await s.evaluate(() => HILFE_DISCORD) && await s.evaluate(() => { go('hilfe'); return document.querySelector('#hilfe-discord a').href === HILFE_DISCORD; })); await foto('hilfe');
    // Nur diese Seite zurücksetzen
    const p = (b, w) => fetch(U + b, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(w) }); const vor = (await S()).vorne.bannerText; await p('/api/settings', { vorne: { bannerText: 'Quatsch', zielWert: 77 } }); await s.goto(U + '/studio#vorne/banner'); await s.reload(); await s.click('#seite-standard'); ok('Seite zurückgesetzt, eigener Name bleibt', await bis(async () => (await S()).vorne.bannerText === vor) && /Fritz/i.test(vor), vor); ok('andere Seiten unverändert', (await S()).vorne.zielWert === 77); await foto('banner');
    await s.setViewportSize({ width: 390, height: 844 }); await s.goto(U + '/studio#einblendungen'); await s.reload(); await warte(500); ok('Handy: nichts ragt heraus', await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await foto('handy');
    ok('keine JS-Fehler', !js.length, js.join(' | '));
  } catch (x) { ok('Ablauf', false, x.message); } finally { if (br) await br.close(); srv.kill(); fs.rmSync(D, { recursive: true, force: true }); }
  console.log(fehler ? fehler + ' FEHLER' : 'ALLES OK'); process.exit(fehler ? 1 : 0);
})();

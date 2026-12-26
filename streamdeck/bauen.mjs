// Zeichnet alle Tastenbilder (144 × 144) aus streamdeck/symbole + Vorschaubildern der Looks. Aufruf: node streamdeck/bauen.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { execSync } from 'node:child_process';
import { FUNKTIONEN, bildName } from './com.flexisticker.livestudio.sdPlugin/bin/funktionen.js';
const HIER = path.dirname(fileURLToPath(import.meta.url)), ZIEL = HIER + '/com.flexisticker.livestudio.sdPlugin/imgs', T = ZIEL + '/tasten', { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T, { recursive: true });
const F = { rot: ['#ff5a6a', '#b3122a'], ansage: ['#ffb84d', '#a85a00'], weiter: ['#4fe08f', '#0e7a48'], clip: ['#ff7ad1', '#9c1f74'], kamera: ['#5cc8ff', '#0f5f9c'], look: ['#b48bff', '#5a2bc4'], musik: ['#ff8fb8', '#a82060'], effekt: ['#ffe066', '#9c6b00'], bild: ['#4fe3dc', '#0a6f74'], spass: ['#ff9d6b', '#a83f10'], mod: ['#8fa8ff', '#2f46b8'], neutral: ['#cfc6e8', '#4a3f66'], gelb: ['#ffd166', '#8a5a00'], an: ['#4fe08f', '#0e7a48'] };
const svg = n => fs.readFileSync(HIER + '/symbole/' + n + '.svg', 'utf8').replace(/<!--.*?-->/gs, '');
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// art: voll (normale Taste, farbig) | an (hell, grüner Rahmen) | aus (dunkel, Symbol in Farbe) | grau
function taste({ name = '', ico, farbe, art = 'voll', marke = '' }) {
  const [hell, dunkel] = F[farbe] || F.neutral, zeilen = name.split('\n'), lang = Math.max(...zeilen.map(z => z.length)), px = zeilen.length > 1 ? 21 : lang > 9 ? 22 : 25, oben = name ? (zeilen.length > 1 ? 14 : 19) : 18, g = name ? (zeilen.length > 1 ? 62 : 72) : 78;
  const grund = art === 'an' ? `linear-gradient(160deg,${hell},${dunkel})` : art === 'voll' ? `linear-gradient(160deg,${dunkel},#140d24 135%)` : 'linear-gradient(160deg,#241a3a,#120c1f)', stift = art === 'grau' ? '#6b6080' : art === 'aus' ? hell : '#fff', text = art === 'aus' ? '#b9aed3' : art === 'grau' ? '#6b6080' : '#fff';
  return `<div class="t" style="background:${grund}">${art === 'an' ? '<i class="rand"></i><i class="punkt"></i>' : ''}<div class="s" style="top:${oben}px;width:${g}px;height:${g}px;margin-left:${-g / 2}px;color:${stift}">${svg(ico)}</div>${marke ? `<b class="m">${marke}</b>` : ''}<div class="n" style="font-size:${px}px;color:${text}">${zeilen.map(esc).join('<br>')}</div></div>`;
}
const look = (jpg, an) => `<div class="t" style="background:#120c1f">${jpg ? `<img src="data:image/jpeg;base64,${fs.readFileSync(jpg).toString('base64')}">` : ''}<i class="ver"></i>${an ? '<i class="rand"></i><i class="punkt"></i>' : ''}</div>`;
const css = `*{margin:0;box-sizing:border-box}body{background:transparent;font-family:Inter,sans-serif}.t{position:relative;width:144px;height:144px;overflow:hidden}.s{position:absolute;left:50%}.s svg{width:100%;height:100%;stroke-width:2.1;filter:drop-shadow(0 2px 5px rgba(0,0,0,.45))}.n{position:absolute;left:2px;right:2px;bottom:9px;text-align:center;font-weight:800;line-height:1.08;letter-spacing:-.02em;text-shadow:0 1px 3px rgba(0,0,0,.6)}.rand{position:absolute;inset:0;border:7px solid #3dff93;z-index:2}.punkt{position:absolute;right:14px;top:14px;width:17px;height:17px;border-radius:50%;background:#3dff93;box-shadow:0 0 0 4px rgba(0,0,0,.45);z-index:3}.m{position:absolute;right:10px;top:10px;font-size:20px}img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ver{position:absolute;inset:0;background:linear-gradient(rgba(10,6,20,0) 38%,rgba(10,6,20,.9) 78%)}`;
const auftraege = [], dazu = (datei, html, gr = 144, typ = 'png') => auftraege.push({ datei, html, gr, typ });
for (const f of FUNKTIONEN.values()) {
  const b = T + '/' + bildName(f.id);
  if (f.stufen) { dazu(b, taste({ ...f, art: 'voll' })); for (const [k, [name, farbe]] of Object.entries(f.stufen)) dazu(b + '_' + k, taste({ ...f, name, farbe, art: k === 'ok' ? 'an' : 'voll', ico: k === 'ok' ? f.ico : 'info' })); continue; }
  if (f.an) { dazu(b + '_an', taste({ ...f, art: 'an' })); dazu(b + '_aus', taste({ ...f, art: 'aus' })); if (f.mod) dazu(b + '_zu', taste({ ...f, name: 'Freigabe\nfehlt', art: 'grau' })); continue; }
  if (f.text) { dazu(b, taste({ ...f, name: '', art: 'voll' }).replace('top:18px', 'top:16px').replace(/78px/g, '66px').replace('-39px', '-33px')); continue; }
  dazu(b, taste(f));
}
dazu(T + '/leer', '<div class="t" style="background:#0d0817"></div>'); dazu(T + '/offline', taste({ name: 'Live-Studio\nnicht da', ico: 'zap', art: 'grau' }));
for (const [n, ico, farbe] of [['look_', 'layout-grid', 'look'], ['titel_', 'music', 'musik']]) { const l = a => taste({ ico, farbe, art: a }).replace('top:18px', 'top:14px').replace(/78px/g, '62px').replace('-39px', '-31px'); dazu(T + '/' + n, l('voll')); dazu(T + '/' + n + '_an', l('an')); }
const jpgs = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? jpgs(d + '/' + e.name) : /\.jpg$/.test(e.name) ? [d + '/' + e.name] : []));
for (const j of jpgs(HIER + '/../medien/hintergrund')) { const n = path.basename(j, '.jpg'); dazu(T + '/look_' + n, look(j, false), 144, 'jpeg'); dazu(T + '/look_' + n + '_an', look(j, true), 144, 'jpeg'); }
const br = await chromium.launch(), seite = async (gr, faktor) => { const p = await br.newPage({ viewport: { width: gr, height: gr }, deviceScaleFactor: faktor }); return p; }, p = await seite(144, 1);
for (const a of auftraege) { await p.setContent(`<style>${css}</style>${a.html}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: a.datei + (a.typ === 'jpeg' ? '.jpg' : '.png'), type: a.typ, ...(a.typ === 'jpeg' ? { quality: 88 } : {}) }); }
// Symbole für die Stream-Deck-App: Aktionsliste einfarbig weiß (20 px), Kategorie (28 px), Plugin (256 px) – je doppelt aufgelöst
const klein = async (name, ico, gr) => { for (const f of [1, 2]) { const q = await seite(gr, f); await q.setContent(`<style>*{margin:0}svg{display:block;width:${gr}px;height:${gr}px;color:#fff}</style>${svg(ico)}`); await q.screenshot({ path: ZIEL + '/' + name + (f === 2 ? '@2x' : '') + '.png', omitBackground: true }); await q.close(); } };
for (const f of [1, 2]) { const q = await seite(72, f); await q.setContent(`<style>${css}.g{zoom:.5}</style><div class="g">${taste({ name: 'Live-Studio\nnicht da', ico: 'zap', art: 'grau' })}</div>`); await q.screenshot({ path: ZIEL + '/start' + (f === 2 ? '@2x' : '') + '.png' }); await q.close(); }
await klein('feld', 'layout-grid', 20); await klein('einzeln', 'square', 20); await klein('kategorie', 'zap', 28);
for (const f of [1, 2]) { const q = await seite(256, f); await q.setContent(`<style>*{margin:0}img{display:block;width:256px;height:256px}</style><img src="data:image/png;base64,${fs.readFileSync(HIER + '/logo.png').toString('base64')}">`); await q.screenshot({ path: ZIEL + '/plugin' + (f === 2 ? '@2x' : '') + '.png', omitBackground: true }); await q.close(); }
await br.close(); fs.copyFileSync(HIER + '/symbole/LICENSE', HIER + '/com.flexisticker.livestudio.sdPlugin/imgs/LICENSE-Lucide.txt'); console.log(auftraege.length + ' Tastenbilder');

// Stellt die Windows-Fassung zusammen (läuft in der GitHub Action auf Windows, zum Testen auch unter Linux):
//   <aus>/versionen/<build>/  Programmordner fürs Setup   ·   <aus>/oci/{programm/*.pak, medien/…}  Dateien für die automatischen Updates
// node pakete.mjs --build 12 --version 2.0.12 --node node.exe --stimme <Ordner mit node_modules + modell> --exe Live-Studio.exe --aus <Ordner> [--medien <Ordner>] [--test <JSON-Datei>] [--kaputt]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { packen, auspacken } from '../../app/pak.mjs';
const wurzel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), A = {}; const v = process.argv.slice(2);
for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) A[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true;
for (const k of ['build', 'version', 'node', 'stimme', 'exe', 'aus']) if (!A[k]) throw new Error('--' + k + ' fehlt');
const build = Number(A.build), aus = path.resolve(A.aus), app = path.join(wurzel, 'app');
if (!Number.isSafeInteger(build) || build < 1) throw new Error('--build ungültig');
const baum = (d, als, raus = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name), p = `${als}/${e.name}`; if (fs.statSync(f).isDirectory()) baum(f, p, raus); else raus.push([p, f]); } return raus; };
fs.rmSync(aus, { recursive: true, force: true }); fs.mkdirSync(path.join(aus, 'oci/programm'), { recursive: true });
const info = path.join(aus, 'version.json');
const infoSchreiben = pakete => fs.writeFileSync(info, JSON.stringify({ build, version: A.version, pakete, ...(A.test ? { test: true, ...JSON.parse(fs.readFileSync(A.test, 'utf8')) } : {}) }));
let start = path.join(app, 'windows-start.mjs');
if (A.kaputt) { start = path.join(aus, 'kaputt.mjs'); fs.writeFileSync(start, "console.error('absichtlich kaputt'); process.exit(1);\n"); }   // nur für die Prüfung des Rückfalls
const teile = {
  app: [...fs.readdirSync(app).filter(f => f.endsWith('.mjs') && f !== 'windows-start.mjs').map(f => [`app/${f}`, path.join(app, f)]), ['app/windows-start.mjs', start], ...baum(path.join(app, 'public'), 'app/public'), ...baum(path.join(app, 'einrichtung'), 'app/einrichtung'),
    ['app/stimme/arbeiter.cjs', path.join(app, 'stimme/arbeiter.cjs')], ['app/stimme/package.json', path.join(app, 'stimme/package.json')], ['Live-Studio.exe', path.resolve(A.exe)], ['version.json', info]],
  node: [['node/node.exe', path.resolve(A.node)]],
  stimme: ['node_modules', 'modell'].flatMap(d => baum(path.join(path.resolve(A.stimme), d), `app/stimme/${d}`)).filter(([p]) => !p.includes('/.bin/')),
};
const pakete = {}, ziel = path.join(aus, 'versionen', String(build));
for (const n of ['node', 'stimme', 'app']) { if (n === 'app') infoSchreiben(pakete); const e = teile[n], p = packen(e); if (n !== 'app') pakete[n] = 'sha256:' + crypto.createHash('sha256').update(p).digest('hex'); fs.writeFileSync(path.join(aus, `oci/programm/${n}.pak`), p); auspacken(p, ziel); console.log(`${n}.pak ${(p.length / 1048576).toFixed(1)} MB, ${e.length} Dateien`); }
const medien = path.resolve(A.medien === true || !A.medien ? path.join(wurzel, 'medien') : A.medien);
for (const [p, f] of baum(medien, 'medien')) { if (p.startsWith('medien/stinger/privat/')) continue;   // Übergänge mit Michaels Logos nur in seinem Docker
  if (!/^[A-Za-z0-9_./-]+$/.test(p) || /\/\./.test(p)) throw new Error('Dateiname nur aus Buchstaben, Ziffern, _ . -: ' + p); const z = path.join(aus, 'oci', p); fs.mkdirSync(path.dirname(z), { recursive: true }); try { fs.linkSync(f, z); } catch { fs.copyFileSync(f, z); } }
console.log('Fertig: Fassung', A.version, 'Build', build);

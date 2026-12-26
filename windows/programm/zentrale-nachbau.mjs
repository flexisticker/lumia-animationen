// Nachbau der Lizenz-Zentrale nur für Prüfungen (Schnittstelle wie tassenanimierer/zentrale/livestudio.js), eigenes Schlüsselpaar.
// node zentrale-nachbau.mjs <Port> <Arbeitsordner>   ·   /pruef/paket?oci=<Ordner>&build=2&version=2.0.2   ·   /pruef/sperren?grund=…   ·   /pruef/aus?an=1   ·   /pruef/kaputt?an=1 (falsche Dateien)
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const [port, ordner] = [Number(process.argv[2]), path.resolve(process.argv[3])]; fs.mkdirSync(ordner, { recursive: true });
const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
fs.writeFileSync(path.join(ordner, 'test.json'), JSON.stringify({ zentrale: `http://127.0.0.1:${port}`, schluessel: publicKey.export({ type: 'spki', format: 'pem' }) }));
const sign = o => { const p = Buffer.from(JSON.stringify(o)).toString('base64url'); return `${p}.${crypto.sign(null, Buffer.from(p), privateKey).toString('base64url')}`; };
const CODE = 'LIVE-TEST-TEST-TEST-TEST', ID = crypto.randomUUID(); let paket = null, dateien = new Map(), grund = '', weg = false, falsch = false, geladen = 0; const pcs = new Set();
const liz = i => sign({ v: 'ls1', id: ID, name: 'Test Person', installId: i, keyHint: 'TEST', art: 'vip', validUntil: null, bezahltBis: null, issuedAt: new Date().toISOString(), leaseUntil: new Date(Date.now() + 30 * 864e5).toISOString() });
const lauf = (d, p = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? lauf(path.join(d, e.name), p + e.name + '/') : [p + e.name]);
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'), P = u.pathname, j = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  if (P === '/pruef/paket') { const oci = u.searchParams.get('oci'); dateien = new Map(); paket = { v: 'ls-update', build: Number(u.searchParams.get('build')), version: u.searchParams.get('version'), dateien: lauf(oci).map(p => { const f = path.join(oci, p), b = fs.readFileSync(f), digest = 'sha256:' + crypto.createHash('sha256').update(b).digest('hex'); dateien.set(digest, f); return { pfad: p, digest, size: b.length }; }) }; return j(200, { dateien: paket.dateien.length }); }
  if (P === '/pruef/sperren') { grund = u.searchParams.get('grund') || ''; return j(200, {}); }
  if (P === '/pruef/aus') { weg = u.searchParams.get('an') === '1'; return j(200, {}); }
  if (P === '/pruef/kaputt') { falsch = u.searchParams.get('an') === '1'; return j(200, {}); }
  if (P === '/pruef/stand') return j(200, { geladen, pcs: pcs.size });
  if (weg) return s.destroy();
  if (P.startsWith('/blob/')) { const f = dateien.get(P.slice(6)); if (!f) return j(404, {}); geladen++; const b = fs.readFileSync(f); if (falsch) b[0] ^= 1; s.writeHead(200, { 'content-length': b.length }); return s.end(b); }
  const m = P.match(/^\/api\/v1\/live-studio\/(\w+)(?:\/(.+))?$/); if (!m) return j(404, {});
  if (m[1] === 'datei') { const [l, i] = Buffer.from(String(q.headers.authorization || '').slice(6), 'base64').toString().split(':'); return l === ID && pcs.has(i) && dateien.has(m[2]) ? j(200, { url: `http://127.0.0.1:${port}/blob/${m[2]}` }) : j(401, { error: 'nicht aktiviert' }); }
  let t = ''; for await (const c of q) t += c; const b = JSON.parse(t || '{}');
  if (m[1] === 'activate') { if (b.key !== CODE) return j(404, { error: 'Lizenzcode unbekannt – bitte genau so eingeben wie in der Mail.' }); if (grund) return j(403, { error: grund }); pcs.add(b.installId); return j(200, { license: liz(b.installId) }); }
  if (!pcs.has(b.installId)) return m[1] === 'checkin' ? j(200, { gesperrt: true, neu: true, grund: 'nicht freigeschaltet' }) : j(401, { error: 'nicht aktiviert' });
  if (m[1] === 'checkin') return j(200, grund ? { gesperrt: true, grund } : { license: liz(b.installId) });
  if (m[1] === 'release') { pcs.delete(b.installId); return j(200, { ok: true }); }
  if (m[1] === 'update') return j(200, { update: paket ? sign(paket) : null });
  return j(404, {});
}).listen(port, '127.0.0.1', () => console.log('Zentrale-Nachbau bereit'));

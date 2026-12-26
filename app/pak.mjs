// Programmpaket (.pak): gzip( JSON-Liste [{p: Pfad, n: Bytes}] + Zeilenende + Dateien hintereinander ). Immer gleich gepackt (ohne Datum), damit
// unveränderte Pakete dieselbe Prüfsumme behalten und beim Update nicht neu geladen werden.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
export const pfadOk = p => typeof p === 'string' && p.length < 240 && /^[^\\:*?"<>|\u0000-\u001f]+$/.test(p) && !p.startsWith('/') && p.split('/').every(t => t && t !== '.' && t !== '..' && !/[. ]$/.test(t));
export function packen(eintraege) {   // [[Pfad im Paket, Datei]]
  const alle = [...eintraege].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([p, f]) => { if (!pfadOk(p)) throw new Error('Pfad nicht erlaubt: ' + p); return { p, d: fs.readFileSync(f) }; });
  return zlib.gzipSync(Buffer.concat([Buffer.from(JSON.stringify(alle.map(x => ({ p: x.p, n: x.d.length }))) + '\n'), ...alle.map(x => x.d)]), { level: 9 });
}
export function auspacken(puffer, ziel) {
  const roh = zlib.gunzipSync(puffer, { maxOutputLength: 600e6 }), z = roh.indexOf(10), liste = JSON.parse(roh.subarray(0, z).toString('utf8'));
  let pos = z + 1; const basis = path.resolve(ziel) + path.sep;
  if (!liste.every(x => pfadOk(x.p) && Number.isSafeInteger(x.n) && x.n >= 0) || pos + liste.reduce((a, x) => a + x.n, 0) !== roh.length) throw new Error('Programmpaket ist beschädigt');
  for (const x of liste) { const f = path.resolve(ziel, x.p); if (!f.startsWith(basis)) throw new Error('Programmpaket ist beschädigt');
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, roh.subarray(pos, pos + x.n)); pos += x.n; }
}

// Nachbau von fal.ai (Preis, Warteschlange, Dateien). node fal-nachbau.mjs <Port> <Ordner mit film.mp4 + ton.wav>. Steuerung: GET /pruef/<fehler>?an=1, GET /pruef/stand
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const P = Number(process.argv[2]), D = process.argv[3], U = 'http://127.0.0.1:' + P, jobs = new Map(), st = { gesendet: [], schluessel: 'test-id-1234567890:test-geheimnis-abcdef', pause: 150, leer: false, laut: true, fremd: false, preis: true };
http.createServer(async (q, r) => {
  const u = new URL(q.url, U), j = (c, v) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(v)); }; let t = ''; for await (const x of q) t += x;
  if (u.pathname === '/pruef/stand') return j(200, { gesendet: st.gesendet }); if (u.pathname.startsWith('/pruef/')) { const k = u.pathname.slice(7), v = u.searchParams.get('an'); st[k] = typeof st[k] === 'number' ? Number(v) : v === '1'; return j(200, st); }
  if (u.pathname.startsWith('/dateien/')) { r.writeHead(200, { 'content-type': 'application/octet-stream' }); return r.end(fs.readFileSync(path.join(D, path.basename(u.pathname)))); }
  if (q.headers.authorization !== 'Key ' + st.schluessel) return j(401, { detail: 'No user found for Key ID and Secret' });
  if (u.pathname === '/v1/models/pricing') return j(200, { prices: [{ endpoint_id: u.searchParams.get('endpoint_id'), unit_price: 0.2, unit: 'audios', currency: 'USD' }] });
  if (u.pathname === '/v1/models/pricing/estimate') { const l = JSON.parse(t).items; return j(200, { currency: 'USD', items: l.map((x, index) => { const i = x.input, n = /nano/.test(x.endpoint_id) ? (i.resolution === '2K' ? 0.12 : 0.08) : /minimax/.test(x.endpoint_id) ? i.duration * (i.resolution === '1080P' ? 0.16 : 0.08) : i.duration_seconds * 0.002; return { index, endpoint_id: x.endpoint_id, status: st.preis ? 'complete' : 'partial', cost_subtotal: n.toFixed(9), cost_total: n.toFixed(9) }; }) }); }
  let m = u.pathname.match(/^\/requests\/(\d+)(\/status)?$/);
  if (m) { const x = jobs.get(m[1]); if (!x) return j(404, { detail: 'nicht da' }); if (m[2]) return j(200, { status: Date.now() - x.at > st.pause ? 'COMPLETED' : 'IN_PROGRESS' });
    if (/loudnorm/.test(x.modell) && !st.laut) return j(500, { detail: 'kaputt' }); if (st.fremd) return j(200, { audio: { url: 'http://127.0.0.1:1/geheim.mp3' } });
    return j(200, /nano/.test(x.modell) ? { images: [{ url: U + '/dateien/bild.png' }] } : /minimax/.test(x.modell) ? { video: { url: U + '/dateien/film.mp4' } } : { audio: { url: U + '/dateien/ton.wav' } }); }
  if (q.method === 'POST') { if (st.leer) return j(403, { detail: 'User is locked. Reason: Exhausted balance.' }); const id = String(jobs.size + 1); jobs.set(id, { at: Date.now(), modell: u.pathname.slice(1) }); st.gesendet.push({ modell: u.pathname.slice(1), input: JSON.parse(t) }); return j(200, { request_id: id, status: 'IN_QUEUE', status_url: `${U}/requests/${id}/status`, response_url: `${U}/requests/${id}` }); }
  j(404, {});
}).listen(P, '127.0.0.1');

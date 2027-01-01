// Ereignisse über WebSocket statt EventSource (Grund siehe app/web/studio/strom.js). Nur Server → Seite; was die Seite schickt, wird nicht gelesen.
import crypto from 'node:crypto';
export function rahmen(text) {
  const d = Buffer.from(text), n = d.length, k = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : Buffer.alloc(10);
  if (n >= 65536) { k[0] = 0x81; k[1] = 127; k.writeBigUInt64BE(BigInt(n), 2); } return Buffer.concat([k, d]);
}
export function absage(socket, code, text) { socket.on('error', () => {}); socket.end(`HTTP/1.1 ${code} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }
/** Handschlag; gibt ein Ding mit write() zurück, das sich wie die EventSource-Antwort benutzen lässt, oder null */
export function annehmen(req, socket) {
  const key = String(req.headers['sec-websocket-key'] || ''); if (!/^websocket$/i.test(req.headers.upgrade || '') || req.headers['sec-websocket-version'] !== '13' || !/^[A-Za-z0-9+/]{22}==$/.test(key)) { absage(socket, 400, 'Bad Request'); return null; }
  socket.on('error', () => socket.destroy()); socket.setNoDelay(true); socket.setTimeout(0);
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  socket.on('data', d => { if ((d[0] & 15) === 8) socket.end(Buffer.from([0x88, 0])); }); socket.on('end', () => socket.end());
  return { write: text => socket.writable && socket.write(rahmen(text)) };
}

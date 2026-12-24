// Nachbau der Streamlabs-Desktop-Fernsteuerung (JSON-RPC über rohen WebSocket, Port 59651), nur für Tests.
// SL_DUAL=1: Dual Output (jede Quelle hat einen zweiten Knoten mit display 'vertical'). Token: test-token.
// GET /stream?an=1|0 → streamingStatusChange, /wechsel?name= → Szene wechseln, /zustand → JSON
import http from 'node:http'; import crypto from 'node:crypto';
const DUAL = !!process.env.SL_DUAL;
let nid = 100, live = false;
const quellen = [['s1', 'Spiel-Capture', 'game_capture', 1920, 1080], ['s2', 'Drucker-Cam', 'dshow_input', 1280, 720], ['s3', 'Schreibtisch-Cam', 'dshow_input', 1920, 1080]].map(([sourceId, name, type, width, height]) => ({ sourceId, id: sourceId, name, type, width, height, settings: {}, muted: false }));
const knoten = (sceneId, sourceId, nurQuer) => { const q = quellen.find(x => x.sourceId === sourceId); const n = [{ id: 'n' + nid, sceneItemId: 'i' + nid++, sourceId, sceneId, name: q.name, visible: true, sceneNodeType: 'item', display: 'horizontal', transform: {} }];
  if (DUAL && !nurQuer) n.push({ id: 'n' + nid, sceneItemId: 'i' + nid++, sourceId, sceneId, name: q.name, visible: true, sceneNodeType: 'item', display: 'vertical', transform: {} }); return n; };
let punkte = 2; setInterval(() => (punkte = 2), 1000);
const szenen = [{ id: 'sc1', name: 'Just Chatting', nodes: [] }, { id: 'sc2', name: 'Gaming', nodes: [] }];
szenen[0].nodes.push(...knoten('sc1', 's2'), ...knoten('sc1', 's3')); szenen[1].nodes.push(...knoten('sc2', 's1'), ...knoten('sc2', 's2'));
let aktiv = 'sc1'; const alle = [];
const ereignis = (resourceId, data) => { for (const s of alle) s({ jsonrpc: '2.0', id: null, result: { _type: 'EVENT', resourceId, emitter: 'STREAM', data } }); };
const findItem = res => { const m = res.match(/^SceneItem\["([^"]+)","([^"]+)","([^"]+)"\]$/); if (!m) return null; const sc = szenen.find(s => s.id === m[1]); return sc && sc.nodes.find(n => n.sceneItemId === m[2]); };
const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x');
  if (u.pathname === '/stream') { live = u.searchParams.get('an') === '1'; ereignis('StreamingService.streamingStatusChange', live ? 'live' : 'offline'); return res.end('stream ' + live); }
  if (u.pathname === '/wechsel') { const sc = szenen.find(s => s.name === u.searchParams.get('name')); if (sc) { aktiv = sc.id; ereignis('ScenesService.sceneSwitched', { id: sc.id, name: sc.name }); } return res.end(String(!!sc)); }
  if (u.pathname === '/zustand') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ aktiv, szenen, quellen, live })); }
  res.statusCode = 404; res.end(); });
srv.on('upgrade', (req, sock) => {
  if (req.url !== '/api/websocket') return sock.destroy();
  const key = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + key + '\r\n\r\n');
  const send = o => { const b = Buffer.from(JSON.stringify(o)); const h = b.length < 126 ? Buffer.from([0x81, b.length]) : b.length < 65536 ? Buffer.from([0x81, 126, b.length >> 8, b.length & 255]) : Buffer.concat([Buffer.from([0x81, 127, 0, 0, 0, 0]), Buffer.from([b.length >>> 24, (b.length >> 16) & 255, (b.length >> 8) & 255, b.length & 255])]); sock.write(Buffer.concat([h, b])); };
  let auth = false, buf = Buffer.alloc(0);
  sock.on('error', () => {});
  sock.on('close', () => { const i = alle.indexOf(send); if (i >= 0) alle.splice(i, 1); });
  sock.on('data', d => { buf = Buffer.concat([buf, d]);
    while (buf.length > 2) { let len = buf[1] & 127, off = 2; if (len === 126) { len = buf.readUInt16BE(2); off = 4; } if (buf.length < off + 4 + len) return;
      const mask = buf.slice(off, off + 4), data = Buffer.from(buf.slice(off + 4, off + 4 + len).map((x, i) => x ^ mask[i % 4])); const op = buf[0] & 15; buf = buf.slice(off + 4 + len);
      if (op === 8) { sock.end(); return; } if (op !== 1) continue;
      const m = JSON.parse(data), { resource, args = [] } = m.params || {};
      const ok = result => send({ jsonrpc: '2.0', id: m.id, result }), err = message => send({ jsonrpc: '2.0', id: m.id, error: { code: -32600, message } });
      if (m.method === 'auth') { auth = args[0] === 'test-token'; if (auth) alle.push(send); auth ? ok(true) : err('Invalid token'); continue; }
      if (!auth) { err('Authorization required'); continue; }
      if (!['getScenes', 'getSources', 'getSource', 'activeSceneId', 'getModel', 'baseResolutions', 'getSettingsFormData'].includes(m.method)) console.log('ANFRAGE', m.method, resource, JSON.stringify(args).slice(0, 200));
      if (['sceneSwitched', 'sceneAdded', 'sceneRemoved', 'itemAdded', 'itemRemoved', 'sourceAdded', 'sourceRemoved', 'sourceUpdated', 'streamingStatusChange'].includes(m.method)) ok({ _type: 'SUBSCRIPTION', resourceId: resource + '.' + m.method });
      else if (m.method === 'getScenes' && punkte < 1) { console.log('LIMIT getScenes'); err('Reached the limit of calls for "ScenesService.getScenes"'); }
      else if (m.method === 'state' && resource === 'DualOutputService') ok({ dualOutputMode: DUAL });
      else if (m.method === 'createOrAssignOutputNode' && resource === 'DualOutputService') { const sc = szenen.find(s => s.id === args[3]), n = sc && sc.nodes.find(x => x.id === args[0].id); if (!n) { err('no node'); continue; } const v = { ...n, id: 'n' + nid, sceneItemId: 'i' + nid++, display: 'vertical', visible: true, transform: {} }; sc.nodes.unshift(v); ok(v); ereignis('ScenesService.itemAdded', v); }
      else if (m.method === 'getScenes' && punkte--) ok(szenen.map(s => ({ _type: 'HELPER', resourceId: `Scene["${s.id}"]`, ...s, nodes: s.nodes.map(n => ({ ...n, resourceId: `SceneItem["${s.id}","${n.sceneItemId}","${n.sourceId}"]` })) })));
      else if (m.method === 'activeSceneId') ok(aktiv);
      else if (m.method === 'makeSceneActive') { const sc = szenen.find(s => s.id === args[0]); if (!sc) { err('no scene'); continue; } aktiv = sc.id; ok(true); ereignis('ScenesService.sceneSwitched', { id: sc.id, name: sc.name }); }
      else if (m.method === 'getSources') ok(quellen.map(q => ({ _type: 'HELPER', resourceId: `Source["${q.sourceId}"]`, ...q })));
      else if (m.method === 'getSource') ok(quellen.find(q => q.sourceId === args[0]) || null);
      else if (m.method === 'getModel' && resource === 'StreamingService') ok({ streamingStatus: live ? 'live' : 'offline' });
      else if (m.method === 'baseResolutions') DUAL ? ok({ horizontal: { baseWidth: 1920, baseHeight: 1080 }, vertical: { baseWidth: 720, baseHeight: 1280 } }) : err('unknown method');
      else if (m.method === 'getSettingsFormData') ok([{ nameSubCategory: 'Untitled', parameters: [{ name: 'Base', value: process.env.SL_BASE || '1920x1080' }] }]);
      else if (m.method === 'setVisibility' || m.method === 'setTransform') { const n = findItem(resource); if (!n) { err('no item'); continue; } if (m.method === 'setVisibility') n.visible = !!args[0]; else n.transform = args[0]; ok(null); }
      else if (m.method === 'createSource') { const q = { sourceId: 'q' + nid++, name: args[0], type: args[1], settings: args[2], width: args[2].width, height: args[2].height, muted: false }; q.id = q.sourceId; quellen.push(q); ok({ _type: 'HELPER', resourceId: `Source["${q.sourceId}"]`, ...q }); ereignis('SourcesService.sourceAdded', q); }
      else if (m.method === 'updateSettings') { const q = quellen.find(x => resource === `Source["${x.sourceId}"]`); if (!q) { err('no source'); continue; } Object.assign(q.settings, args[0]); ok(null); }
      else if (m.method === 'setMuted') { const q = quellen.find(x => resource === `AudioSource["${x.sourceId}"]`); if (q) q.muted = !!args[0]; ok(null); }
      else if (m.method === 'addSource') { const sc = szenen.find(s => resource === `Scene["${s.id}"]`); if (!sc) { err('no scene'); continue; } const n = knoten(sc.id, args[0], true); sc.nodes.unshift(...n); ereignis('ScenesService.itemAdded', n[0]); ok({ ...n[0], resourceId: `SceneItem["${sc.id}","${n[0].sceneItemId}","${n[0].sourceId}"]` }); }
      else err('unknown method ' + m.method);
    } });
});
srv.listen(Number(process.env.SL_PORT || 59651), () => console.log('streamlabs-nachbau ' + (process.env.SL_PORT || 59651) + (DUAL ? ' (Dual Output)' : '')));

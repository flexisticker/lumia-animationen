import http from 'node:http'; import crypto from 'node:crypto';
const restream = [{ sourceName: 'Spiel-Vertikal', sceneItemId: 11, sceneItemEnabled: true }, ...(process.env.OBS_RESTREAM === 'browser' ? [{ sourceName: 'Hintergrund', sceneItemId: 12, sceneItemEnabled: true }] : [])];
let cur = 'Just Chatting', live = false, puffer = false, clips = 0; const szenen = ['Just Chatting', 'Gaming', 'BRB', 'Vertikal'];
const ton = { 'Drucker-Cam': null, Mikrofon: { stumm: false, db: 0 }, Musik: { stumm: false, db: -12 }, 'Spiel-Ton': { stumm: false, db: -20 } }; let stoert = false, zaehl = 0, seit = 0;
const alle = []; const srv = http.createServer((req, res) => { const u = new URL(req.url, 'http://x'); if (u.pathname === '/stream') { live = u.searchParams.get('an') === '1'; seit = Date.now(); for (const s of alle) s({ op: 5, d: { eventType: 'StreamStateChanged', eventData: { outputActive: live, outputState: live ? 'OBS_WEBSOCKET_OUTPUT_STARTED' : 'OBS_WEBSOCKET_OUTPUT_STOPPED' } } }); return res.end('stream ' + live); }
  if (u.pathname === '/stoert') { stoert = u.searchParams.get('an') === '1'; return res.end(); }
  if (u.pathname === '/ton') return res.end(JSON.stringify({ ...ton, live }));
  if (u.pathname === '/restream') return res.end(JSON.stringify(restream));
  if (u.pathname === '/wechsel') { cur = u.searchParams.get('name'); for (const s of alle) s({ op: 5, d: { eventType: 'CurrentProgramSceneChanged', eventData: { sceneName: cur } } }); } res.end(cur); }); srv.on('upgrade', (req, sock) => {
  const key = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + key + '\r\n\r\n');
  const send = o => { const b = Buffer.from(JSON.stringify(o)); const h = b.length < 126 ? Buffer.from([0x81, b.length]) : Buffer.from([0x81, 126, b.length >> 8, b.length & 255]); sock.write(Buffer.concat([h, b])); };
  alle.push(send); send({ op: 0, d: { rpcVersion: 1 } });
  let buf = Buffer.alloc(0);
  sock.on('data', d => { buf = Buffer.concat([buf, d]);
    while (buf.length > 2) { let len = buf[1] & 127, off = 2; if (len === 126) { len = buf.readUInt16BE(2); off = 4; } if (buf.length < off + 4 + len) return;
      const mask = buf.slice(off, off + 4), data = Buffer.from(buf.slice(off + 4, off + 4 + len).map((x, i) => x ^ mask[i % 4])); const op = buf[0] & 15; buf = buf.slice(off + 4 + len);
      if (op !== 1) continue; const m = JSON.parse(data);
      if (m.op === 1) send({ op: 2, d: { negotiatedRpcVersion: 1 } });
      if (m.op === 6) { const r = m.d; if (['SetSceneItemEnabled', 'SetCurrentProgramScene', 'SetSceneItemTransform'].includes(r.requestType)) console.log('ANFRAGE', r.requestType, JSON.stringify(r.requestData || {}));
        const ok = d => send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 }, responseData: d } });
        // OBS_CANVAS=1: zusätzlich eine Hochkant-Leinwand (wie Aitum Vertical in OBS 32) mit eigener Szene
        if (r.requestType === 'GetCanvasList') { if (process.env.OBS_CANVAS) ok({ canvases: [{ canvasName: 'Main', canvasUuid: 'main', canvasFlags: { MAIN: true }, canvasVideoSettings: { baseWidth: Number(process.env.OBS_B || 1080), baseHeight: Number(process.env.OBS_H || 1920) } },
          { canvasName: process.env.OBS_RESTREAM ? 'Restream Vertical' : 'Vertical', canvasUuid: 'v', canvasFlags: { MAIN: false }, canvasVideoSettings: { baseWidth: 1080, baseHeight: 1920 } }] });
          else send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: false, code: 204, comment: 'unknown request' } } }); }
        // OBS_RESTREAM=browser|leer: Leinwand „Restream Vertical“ (Plugin 1.2.2), mit Browserquelle bzw. ganz ohne Live-Studio; merkt sich Einsetzen und Augen
        // OBS_HOCHPUFFER=1: Hochkant-Plugin mit eigenem Clip-Puffer („Backtrack“)
        else if (process.env.OBS_HOCHPUFFER && r.requestType === 'CallVendorRequest' && r.requestData.requestType !== 'current_scene') { const w = r.requestData.requestType; console.log('PLUGIN', w); if (/^(start|stop)_/.test(w)) globalThis.hochPuffer = w.startsWith('start');
          ok({ responseData: { success: true, backtrack: !!globalThis.hochPuffer } }); if (w === 'save_backtrack') setTimeout(() => send({ op: 5, d: { eventType: 'VendorEvent', eventData: { vendorName: 'aitum-vertical-canvas', eventType: 'backtrack_saved', eventData: {} } } }), 150); }
        else if (process.env.OBS_RESTREAM && r.requestType === 'CallVendorRequest') ok({ vendorName: 'aitum-vertical-canvas', requestType: 'current_scene', responseData: r.requestData.vendorName === 'aitum-vertical-canvas' ? { scene: 'V-Gaming', success: true } : {} });
        else if (process.env.OBS_RESTREAM && r.requestType === 'GetSceneItemList' && r.requestData.sceneUuid === 'u-vg') ok({ sceneItems: restream });
        else if (process.env.OBS_RESTREAM && r.requestType === 'GetInputSettings' && r.requestData.inputName === 'Hintergrund') ok({ inputKind: 'browser_source', inputSettings: { url: 'http://192.168.1.10:8120/quelle/hinten', width: 1080, height: 1920 } });
        else if (process.env.OBS_RESTREAM && r.requestData && r.requestData.sceneUuid === 'u-vg' && ['CreateSceneItem', 'SetSceneItemEnabled'].includes(r.requestType)) {
          if (r.requestType === 'CreateSceneItem') { restream.push({ sourceName: r.requestData.sourceName, sceneItemId: 50 + restream.length, sceneItemEnabled: r.requestData.sceneItemEnabled }); ok({ sceneItemId: 49 + restream.length }); }
          else { restream.find(x => x.sceneItemId === r.requestData.sceneItemId).sceneItemEnabled = r.requestData.sceneItemEnabled; ok({}); } }
        else if (r.requestType === 'GetSceneList' && (r.requestData || {}).canvasUuid === 'v') ok({ scenes: [{ sceneName: 'V-Gaming', sceneUuid: 'u-vg' }] });
        else if (r.requestType === 'GetSceneItemList' && (r.requestData || {}).sceneUuid === 'u-vg') ok({ sceneItems: [{ sourceName: 'Spiel-Vertikal', sceneItemId: 11 }, { sourceName: 'Drucker-Cam-Vertikal', sceneItemId: 12 }, { sourceName: 'NDI-Quer_Front', sceneItemId: 13 }] });
        else if (r.requestType === 'GetStreamStatus') ok({ outputActive: live, outputDuration: live ? Date.now() - seit : 0, outputCongestion: stoert ? .9 : 0, outputReconnecting: false, outputSkippedFrames: 0, outputTotalFrames: (zaehl += 100) });
        else if (/^(Start|Stop)Stream$/.test(r.requestType)) { console.log('ANFRAGE', r.requestType); ok({}); setTimeout(() => { live = r.requestType === 'StartStream'; seit = Date.now(); for (const s of alle) s({ op: 5, d: { eventType: 'StreamStateChanged', eventData: { outputActive: live, outputState: live ? 'OBS_WEBSOCKET_OUTPUT_STARTED' : 'OBS_WEBSOCKET_OUTPUT_STOPPED' } } }); }, 200); }
        // Ton: nur mit OBS_TON=1 gibt es echte Tonquellen, sonst lehnt OBS ab (Quelle ohne Ton)
        else if (r.requestType === 'GetSpecialInputs') ok(process.env.OBS_TON ? { mic1: 'Mikrofon', mic2: null } : {});
        else if (['GetInputVolume', 'SetInputVolume', 'SetInputMute'].includes(r.requestType) || (r.requestType === 'GetInputMute' && process.env.OBS_TON && ton[r.requestData.inputName])) { const t = process.env.OBS_TON && ton[r.requestData.inputName];
          if (!t) send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: false, code: 607, comment: 'The specified input does not support audio.' } } });
          else if (r.requestType === 'GetInputMute') ok({ inputMuted: t.stumm }); else if (r.requestType === 'GetInputVolume') ok({ inputVolumeDb: t.db, inputVolumeMul: 1 });
          else { console.log('ANFRAGE', r.requestType, JSON.stringify(r.requestData)); if (r.requestType === 'SetInputMute') t.stumm = r.requestData.inputMuted; else t.db = r.requestData.inputVolumeDb; ok({}); for (const s of alle) s({ op: 5, d: { eventType: r.requestType === 'SetInputMute' ? 'InputMuteStateChanged' : 'InputVolumeChanged', eventData: { inputName: r.requestData.inputName, inputMuted: t.stumm, inputVolumeDb: t.db } } }); } }
        // Wiederholungspuffer (Clip-Knopf); OBS_OHNE_PUFFER=1 = in OBS nicht eingeschaltet
        else if (/ReplayBuffer/.test(r.requestType) && (process.env.OBS_OHNE_PUFFER || (r.requestType === 'SaveReplayBuffer' && !puffer))) send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: false, code: process.env.OBS_OHNE_PUFFER ? 604 : 501, comment: 'Replay buffer is not available.' } } });
        else if (r.requestType === 'GetReplayBufferStatus') ok({ outputActive: puffer });
        else if (/^(Start|Stop)ReplayBuffer$/.test(r.requestType)) { puffer = r.requestType === 'StartReplayBuffer'; ok({}); send({ op: 5, d: { eventType: 'ReplayBufferStateChanged', eventData: { outputActive: puffer } } }); }
        else if (r.requestType === 'SaveReplayBuffer') { ok({}); setTimeout(() => send({ op: 5, d: { eventType: 'ReplayBufferSaved', eventData: { savedReplayPath: 'D:/Videos/Replay ' + ++clips + '.mkv' } } }), 200); }
        else if (r.requestType === 'GetStats') ok({ availableDiskSpace: 512000 });
        else if (r.requestType === 'GetVirtualCamStatus') ok({ outputActive: false });
        else if (r.requestType === 'GetSceneList') send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 }, responseData: { currentProgramSceneName: cur, scenes: szenen.map(sceneName => ({ sceneName })) } } });
        else if (r.requestType === 'GetInputList' && (r.requestData || {}).inputKind === 'browser_source') ok({ inputs: [{ inputName: 'Animationen hoch' }] });
        else if (r.requestType === 'GetInputList') send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 }, responseData: { inputs: [...(process.env.OBS_TON ? ['Mikrofon', 'Musik', 'Spiel-Ton'].map(inputName => ({ inputName })) : []), { inputName: 'Drucker-Cam' }, { inputName: 'Schreibtisch-Cam' }, { inputName: 'Spiel-Capture' }, { inputName: 'Spiel-Vertikal' }, { inputName: 'Drucker-Cam-Vertikal' }] } } });
        else if (r.requestType === 'GetSceneItemList') { const items = { 'Just Chatting': [['Drucker-Cam', 1], ['Schreibtisch-Cam', 2], ['NDI-Hoch_Front', 21], ['LS vorne-hoch', 22], ['Animationen hoch', 23]], 'Gaming': [['Spiel-Capture', 3], ['Drucker-Cam', 4], ['Hochkant-Gruppe', 5, true]], 'BRB': [], 'Vertikal': [['Drucker-Cam-Vertikal', 7]] }[r.requestData.sceneName] || [];
          send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 }, responseData: { sceneItems: items.map(([sourceName, sceneItemId, isGroup]) => ({ sourceName, sceneItemId, isGroup: !!isGroup })) } } }); }
        else if (r.requestType === 'GetGroupSceneItemList') send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 }, responseData: { sceneItems: r.requestData.sceneName === 'Hochkant-Gruppe' ? [{ sourceName: 'Spiel-Vertikal', sceneItemId: 1 }] : [] } } });
        else if (r.requestType === 'GetVideoSettings') send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 }, responseData: { baseWidth: Number(process.env.OBS_B || 1080), baseHeight: Number(process.env.OBS_H || 1920), fpsNumerator: Number(process.env.OBS_FPS || 60), fpsDenominator: 1 } } });
        else if (r.requestType === 'SetSceneItemTransform') send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 } } });
        else if (r.requestType === 'SetSceneItemEnabled') send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: { result: true, code: 100 } } });
        // Empfang (SRT): Plugins, Quellen anlegen, NDI-Quellen finden und ersetzen
        else if (r.requestType === 'GetInputKindList') ok({ inputKinds: ['ffmpeg_source', 'browser_source', 'ndi_source', ...(process.env.OBS_OHNE_CLONE ? [] : ['source-clone'])] });
        else if (r.requestType === 'GetSourceFilterKindList') ok({ sourceFilterKinds: ['crop_filter', 'shader_filter'] });
        else if (r.requestType === 'GetInputSettings') { const n = r.requestData.inputName; ok(n === 'Animationen hoch' ? { inputKind: 'browser_source', inputSettings: { url: 'http://192.168.1.10:8120/quelle/vorne-hoch' } } : n.startsWith('NDI-') ? { inputKind: 'ndi_source', inputSettings: { ndi_source_name: n === 'NDI-Hoch_Front' ? 'LIVE-STUDIO-RENDERER (Live-Studio vorne hoch)' : 'LIVE-STUDIO-RENDERER (Live-Studio vorne quer)' } } : { inputKind: 'dshow_input', inputSettings: {} }); }
        else if (r.requestType === 'CreateSceneItem') { console.log('ANFRAGE CreateSceneItem', JSON.stringify(r.requestData)); ok({ sceneItemId: 99 }); }
        else if (r.requestType === 'GetCurrentProgramScene') ok({ sceneName: cur, currentProgramSceneName: cur });
        else if (r.requestType === 'GetSceneItemTransform') ok({ sceneItemTransform: { positionX: 10, positionY: 20, scaleX: 0.5, scaleY: 0.5, width: 540, height: 960, sourceWidth: 1080, sourceHeight: 1920, boundsType: 'OBS_BOUNDS_NONE', boundsWidth: 0, boundsHeight: 0, alignment: 5, rotation: 0, cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 } });
        else if (r.requestType === 'GetMediaInputStatus') ok({ mediaState: process.env.OBS_OHNE_BILD ? 'OBS_MEDIA_STATE_OPENING' : 'OBS_MEDIA_STATE_PLAYING' });
        else if (r.requestType === 'GetSourceScreenshot') ok({ imageData: 'data:image/jpg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQ==' });
        else if (r.requestType === 'GetInputMute') ok({ inputMuted: !!process.env.OBS_STUMM });
        else if (r.requestType === 'GetSceneItemIndex') ok({ sceneItemIndex: 2 });
        else if (['CreateScene', 'CreateInput', 'CreateSourceFilter', 'SetInputSettings', 'SetSourceFilterSettings', 'SetSceneItemIndex'].includes(r.requestType)) { console.log('ANFRAGE', r.requestType, JSON.stringify(r.requestData || {}).slice(0, 200)); ok({}); }
        else if (r.requestType === 'SetCurrentProgramScene') { const ok = szenen.includes(r.requestData.sceneName); if (ok) cur = r.requestData.sceneName;
          send({ op: 7, d: { requestId: r.requestId, requestType: r.requestType, requestStatus: ok ? { result: true, code: 100 } : { result: false, code: 600, comment: 'No source was found by the name of `' + r.requestData.sceneName + '`.' } } });
          if (ok) send({ op: 5, d: { eventType: 'CurrentProgramSceneChanged', eventData: { sceneName: cur } } }); } } } });
}); srv.listen(Number(process.env.OBS_PORT) || 4466, () => console.log('mock obs 4466'));

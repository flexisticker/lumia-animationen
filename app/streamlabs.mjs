// Streamlabs Desktop – Fernsteuerung (Einstellungen → Remote Control, Port 59650, Token).
// Spricht JSON-RPC 2.0 über den rohen WebSocket von SockJS (ws://<PC>:59650/api/websocket).
// slUebersetzen() bildet die wenigen obs-websocket-Anfragen nach, die Live-Studio nutzt – so bleibt der übrige Code gleich.

export function streamlabsVerbinden({ host, port, token, onOffen, onZu, onEreignis }) {
  const ws = new WebSocket(`ws://${host}:${Number(port) || 59650}/api/websocket`);
  let id = 0; const wartet = new Map();
  const senden = (method, resource, args) => new Promise(res => {
    if (ws.readyState !== 1) return res({ ok: false, fehler: 'Streamlabs nicht verbunden' });
    const rid = ++id;
    const t = setTimeout(() => { wartet.delete(rid); res({ ok: false, fehler: 'Streamlabs antwortet nicht' }); }, 4000);
    wartet.set(rid, m => { clearTimeout(t); wartet.delete(rid); res(m.error ? { ok: false, fehler: 'Streamlabs: ' + (m.error.message || JSON.stringify(m.error)).slice(0, 200) } : { ok: true, data: m.result }); });
    ws.send(JSON.stringify({ jsonrpc: '2.0', id: rid, method, params: { resource, args: args || [] } }));
  });
  ws.onopen = async () => {
    const a = await senden('auth', 'TcpServerService', [token || '']);
    if (!a.ok || a.data === false) { ws.onclose = null; try { ws.close(); } catch {} onZu && onZu({ fehler: 'Streamlabs: API-Token falsch (Einstellungen → Remote Control → Token anzeigen)' }); return; }
    for (const [res, ev] of [['ScenesService', 'sceneSwitched'], ['ScenesService', 'sceneAdded'], ['ScenesService', 'sceneRemoved'], ['ScenesService', 'itemAdded'], ['ScenesService', 'itemRemoved'], ['SourcesService', 'sourceAdded'], ['SourcesService', 'sourceRemoved'], ['SourcesService', 'sourceUpdated'], ['StreamingService', 'streamingStatusChange']]) await senden(ev, res);
    onOffen && onOffen();
  };
  ws.onmessage = e => {
    let m; try { m = JSON.parse(String(e.data)); } catch { return; }
    if (m.id != null && wartet.has(m.id)) return wartet.get(m.id)(m);
    const r = m.result;
    if (r && r._type === 'EVENT') onEreignis && onEreignis(String(r.resourceId || ''), r.data);
  };
  ws.onerror = () => {};
  ws.onclose = ev => { for (const f of wartet.values()) f({ error: { message: 'Verbindung getrennt' } }); onZu && onZu({ code: ev && ev.code }); };
  return { senden, schliessen: () => { ws.onclose = null; try { ws.close(); } catch {} } };
}

const LIVE = s => ['live', 'starting', 'reconnecting'].includes(String(s || '').toLowerCase());
export const istLive = LIVE;
const vertikal = n => String(n.display || '').toLowerCase() === 'vertical';
const parseWxH = v => { const m = String(v || '').match(/(\d{3,5})\s*[x×]\s*(\d{3,5})/); return m ? { w: Number(m[1]), h: Number(m[2]) } : null; };

// Übersetzer mit kurzem Zwischenspeicher der Szenen (eine Runde Abfragen = ein getScenes)
export function slUebersetzer(senden, optionen = {}) {
  // Streamlabs erlaubt nur 2 × getScenes je Sekunde („Reached the limit of calls“) → Abfragen bündeln, Abstand halten, bei Grenze wiederholen
  let cache = null, cacheZeit = 0, laeuft = null, letzte = 0, stand = 0;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const holen = async () => {
    for (let versuch = 0; ; versuch++) {
      const warte = letzte + 600 - Date.now(); if (warte > 0) await pause(warte);
      const vorher = stand; letzte = Date.now();
      const r = await senden('getScenes', 'ScenesService');
      if (!r.ok) { if (versuch < 3 && /limit/i.test(r.fehler)) { await pause(1000); continue; } throw new Error(r.fehler); }
      if (vorher !== stand && versuch < 3) continue; // während der Abfrage hat sich etwas geändert
      cache = (r.data || []).map(s => ({ id: s.id, name: s.name, nodes: (s.nodes || []).filter(n => n.sceneNodeType !== 'folder' && n.sourceId) }));
      cacheZeit = Date.now(); return cache;
    }
  };
  const szenen = async () => {
    if (cache && Date.now() - cacheZeit < 3000) return cache;
    laeuft ||= holen().finally(() => { laeuft = null; });
    return laeuft;
  };
  const leeren = () => { cache = null; stand++; };
  const dual = async () => {
    if ((await szenen()).some(s => s.nodes.some(vertikal))) return true;
    const r = await senden('state', 'DualOutputService'); return !!(r.ok && r.data && r.data.dualOutputMode);
  };
  // Leinwand-Größen: erst die Dual-Output-Auflösungen, dann die Video-Einstellungen, sonst Vorgabe/Studio-Eintrag
  const aufloesung = async () => {
    const o = optionen(), out = { horizontal: parseWxH(o.quer), vertical: parseWxH(o.hoch) };
    if (!out.horizontal || !out.vertical) {
      const r = await senden('baseResolutions', 'VideoSettingsService');
      const b = r.ok && r.data || {};
      if (!out.horizontal && b.horizontal && b.horizontal.baseWidth) out.horizontal = { w: b.horizontal.baseWidth, h: b.horizontal.baseHeight };
      if (!out.vertical && b.vertical && b.vertical.baseWidth) out.vertical = { w: b.vertical.baseWidth, h: b.vertical.baseHeight };
    }
    if (!out.horizontal) {
      const r = await senden('getSettingsFormData', 'SettingsService', ['Video']);
      if (r.ok && Array.isArray(r.data)) for (const sek of r.data) for (const p of sek.parameters || []) if (/^base/i.test(p.name || '')) out.horizontal ||= parseWxH(p.value);
    }
    out.horizontal ||= { w: 1920, h: 1080 }; out.vertical ||= { w: 1080, h: 1920 };
    return out;
  };
  const szeneVonRef = async ref => {
    const l = await szenen(), u = String(ref.sceneUuid || ''), [sid, disp] = u.split('|');
    const sc = u ? l.find(s => s.id === sid) : l.find(s => s.name === ref.sceneName);
    return { sc, vert: disp === 'vertical' };
  };
  const knoten = async (ref) => {
    const { sc, vert } = await szeneVonRef(ref); if (!sc) return null;
    const n = sc.nodes.find(x => String(x.sceneItemId) === String(ref.sceneItemId) && vertikal(x) === vert);
    return n ? { sc, n, vert } : null;
  };
  const itemRes = (sc, n) => n.resourceId || `SceneItem["${sc.id}","${n.sceneItemId}","${n.sourceId}"]`;
  const ok = data => ({ ok: true, data: data || {} }), nein = fehler => ({ ok: false, fehler });

  async function uebersetzen(typ, d = {}) {
    try {
      switch (typ) {
        case 'GetCanvasList': {
          if (!(await dual())) return nein('Streamlabs: kein Dual Output');
          const a = await aufloesung();
          return ok({ canvases: [{ canvasName: 'Horizontal', canvasUuid: 'horizontal', canvasFlags: { MAIN: true }, canvasVideoSettings: { baseWidth: a.horizontal.w, baseHeight: a.horizontal.h } },
            { canvasName: 'Vertikal', canvasUuid: 'vertical', canvasFlags: { MAIN: false }, canvasVideoSettings: { baseWidth: a.vertical.w, baseHeight: a.vertical.h } }] });
        }
        case 'GetSceneList': {
          const l = await szenen(), disp = d.canvasUuid === 'vertical' ? 'vertical' : 'horizontal';
          const akt = await senden('activeSceneId', 'ScenesService'), aktName = (l.find(s => s.id === (akt.ok && akt.data)) || {}).name || '';
          return ok({ currentProgramSceneName: aktName, scenes: l.slice().reverse().map(s => ({ sceneName: s.name, sceneUuid: s.id + '|' + disp })) });
        }
        case 'GetSceneItemList': {
          const { sc, vert } = await szeneVonRef(d); if (!sc) return nein('Streamlabs: Szene nicht gefunden');
          return ok({ sceneItems: sc.nodes.filter(n => vertikal(n) === vert).map(n => ({ sceneItemId: n.sceneItemId, sourceName: n.name, sceneItemEnabled: n.visible !== false, isGroup: false })) });
        }
        case 'GetGroupSceneItemList': return ok({ sceneItems: [] });
        case 'SetSceneItemEnabled': {
          const k = await knoten(d); if (!k) return nein('Streamlabs: Quelle in der Szene nicht gefunden');
          const r = await senden('setVisibility', itemRes(k.sc, k.n), [!!d.sceneItemEnabled]); return r.ok ? ok() : r;
        }
        case 'GetVideoSettings': { const a = await aufloesung(); return ok({ baseWidth: a.horizontal.w, baseHeight: a.horizontal.h, fpsNumerator: 30, fpsDenominator: 1 }); }
        case 'SetSceneItemTransform': {
          // Rechteck füllen (wie OBS „Größe außen anpassen“): skalieren, bis es bedeckt ist, Überstand abschneiden
          const k = await knoten(d); if (!k) return nein('Streamlabs: Quelle in der Szene nicht gefunden');
          const t = d.sceneItemTransform || {}, src = await senden('getSource', 'SourcesService', [k.n.sourceId]);
          const sw = Number(src.ok && src.data && src.data.width) || 0, sh = Number(src.ok && src.data && src.data.height) || 0;
          if (!sw || !sh) return nein('Streamlabs: Größe der Quelle „' + k.n.name + '“ unbekannt (Kamera/Spiel aktiv?)');
          const bw = Math.max(1, t.boundsWidth || sw), bh = Math.max(1, t.boundsHeight || sh), s = Math.max(bw / sw, bh / sh);
          const cx = Math.max(0, (sw * s - bw) / s / 2), cy = Math.max(0, (sh * s - bh) / s / 2);
          const r = await senden('setTransform', itemRes(k.sc, k.n), [{ position: { x: Math.round(t.positionX || 0), y: Math.round(t.positionY || 0) }, scale: { x: s, y: s },
            crop: { left: Math.round(cx), right: Math.round(cx), top: Math.round(cy), bottom: Math.round(cy) }, rotation: 0 }]);
          return r.ok ? ok() : r;
        }
        case 'SetCurrentProgramScene': {
          const sc = (await szenen()).find(s => s.name === d.sceneName); if (!sc) return nein('Streamlabs: Szene „' + d.sceneName + '“ gibt es nicht');
          const r = await senden('makeSceneActive', 'ScenesService', [sc.id]); return r.ok ? ok() : r;
        }
        case 'GetInputList': {
          const r = await senden('getSources', 'SourcesService'); if (!r.ok) return r;
          return ok({ inputs: (r.data || []).filter(x => x.type !== 'scene').map(x => ({ inputName: x.name, inputKind: x.type })) });
        }
        case 'GetStreamStatus': { const r = await senden('getModel', 'StreamingService'); return ok({ outputActive: !!(r.ok && r.data && LIVE(r.data.streamingStatus)) }); }
        case 'GetVirtualCamStatus': return ok({ outputActive: false });
        default: return nein('Mit Streamlabs nicht möglich (' + typ + ')');
      }
    } catch (e) { return nein(String(e.message || e)); }
  }
  return { uebersetzen, szenen, leeren, aufloesung, dual };
}

// „In Streamlabs einrichten“: je Leinwand die passenden Browserquellen (Hintergrund unten, Animationen oben) in allen Szenen anlegen,
// auf die Leinwand einpassen und in der jeweils anderen Leinwand ausblenden. Vorhandene Quellen (gleicher Name) werden wiederverwendet.
export async function slEinrichten(senden, ue, basis) {
  const log = [];
  const a = await ue.aufloesung(), dual = await ue.dual();
  const fmt = g => (g.w > g.h ? 'quer' : 'hoch');
  const leinwand = { horizontal: fmt(a.horizontal), ...(dual ? { vertical: fmt(a.vertical) } : {}) };
  const formate = [...new Set(Object.values(leinwand))];
  const groesse = f => (f === 'hoch' ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 });
  const NAME = { hinten: 'Live-Studio Hintergrund', vorne: 'Live-Studio Animationen' };
  const quellen = await senden('getSources', 'SourcesService'); if (!quellen.ok) return { ok: false, fehler: quellen.fehler };
  const ids = {};
  for (const f of formate) for (const teil of ['hinten', 'vorne']) {
    const name = NAME[teil] + ' ' + f, g = groesse(f);
    const settings = { url: basis + '/quelle/' + teil + '-' + f, width: g.w, height: g.h, fps: 30, reroute_audio: true, shutdown: false, restart_when_active: false };
    const da = (quellen.data || []).find(x => x.name === name);
    if (da) { ids[name] = da.sourceId || da.id; const r = await senden('updateSettings', `Source["${ids[name]}"]`, [settings]); log.push((r.ok ? '✓ ' : '⚠️ ') + name + ' aktualisiert' + (r.ok ? '' : ': ' + r.fehler)); }
    else { const r = await senden('createSource', 'SourcesService', [name, 'browser_source', settings]);
      if (!r.ok) { log.push('⚠️ ' + name + ': ' + r.fehler); continue; }
      ids[name] = (r.data && (r.data.sourceId || r.data.id)) || ''; log.push('✓ ' + name + ' angelegt'); }
    // Ton nur einmal: bei zwei Formaten die Quer-Quellen stumm (Musik/Ansagen kommen über die Hochkant-Quellen)
    if (formate.length > 1 && f === 'quer' && ids[name]) await senden('setMuted', `AudioSource["${ids[name]}"]`, [true]);
  }
  ue.leeren();
  // In jede Szene einfügen (Reihenfolge: erst Hintergrund, dann Animationen → beide liegen oben, Animationen ganz oben)
  for (const sc of await ue.szenen()) {
    let neu = 0;
    for (const f of formate) for (const teil of ['hinten', 'vorne']) {
      const name = NAME[teil] + ' ' + f; if (!ids[name]) continue;
      if (sc.nodes.some(n => n.sourceId === ids[name])) continue;
      const r = await senden('addSource', `Scene["${sc.id}"]`, [ids[name]]); if (r.ok) neu++; else log.push('⚠️ ' + sc.name + ': ' + r.fehler);
    }
    if (neu) log.push('✓ Szene „' + sc.name + '“: ' + neu + ' Quelle(n) eingefügt');
  }
  ue.leeren();
  // Dual Output: addSource legt nur den Quer-Eintrag an. Den Hochkant-Eintrag desselben Bildes erzeugt Streamlabs über den DualOutputService
  // (createOrAssignOutputNode braucht vom Eintrag nur id + sourceId). Szenen ganz ohne Hochkant-Einträge bekommen alle Quellen (von unten nach oben).
  if (dual) for (const sc of await ue.szenen()) {
    const hoch = sc.nodes.filter(vertikal), leer = !hoch.length; let neu = 0;
    for (const n of sc.nodes.filter(x => !vertikal(x)).reverse()) {
      if (hoch.some(v => v.sourceId === n.sourceId) || !(leer || Object.values(ids).includes(n.sourceId))) continue;
      const r = await senden('createOrAssignOutputNode', 'DualOutputService', [{ id: n.id || n.sceneItemId, sourceId: n.sourceId }, 'vertical', false, sc.id]);
      if (r.ok) neu++; else { log.push('⚠️ ' + sc.name + ' hochkant: ' + r.fehler); break; }
    }
    if (neu) log.push('✓ Szene „' + sc.name + '“: ' + neu + ' Quelle(n) in die Hochkant-Leinwand gelegt');
  }
  ue.leeren();
  // Einpassen und je Leinwand nur das passende Format zeigen
  let vertGefunden = false;
  for (const sc of await ue.szenen()) for (const n of sc.nodes) {
    const name = Object.keys(ids).find(k => ids[k] === n.sourceId); if (!name) continue;
    const disp = vertikal(n) ? 'vertical' : 'horizontal'; if (disp === 'vertical') vertGefunden = true;
    const soll = leinwand[disp] || leinwand.horizontal, f = name.endsWith('hoch') ? 'hoch' : 'quer', L = disp === 'vertical' ? a.vertical : a.horizontal, g = groesse(f);
    const res = n.resourceId || `SceneItem["${sc.id}","${n.sceneItemId}","${n.sourceId}"]`;
    const sv = await senden('setVisibility', res, [f === soll]); if (!sv.ok) log.push('⚠️ ' + sc.name + ' · ' + name + ': ' + sv.fehler);
    if (f === soll) await senden('setTransform', res, [{ position: { x: 0, y: 0 }, scale: { x: L.w / g.w, y: L.h / g.h }, crop: { left: 0, right: 0, top: 0, bottom: 0 }, rotation: 0 }]);
  }
  if (dual && !vertGefunden) log.push('⚠️ Dual Output ist an, aber die Quellen tauchen in der Hochkant-Leinwand nicht auf – bitte diese Meldungen weitergeben.');
  log.push('Leinwand: ' + a.horizontal.w + '×' + a.horizontal.h + (dual ? ' + Hochkant ' + a.vertical.w + '×' + a.vertical.h : '') + ' · Kameras/Spiel bitte unter den Live-Studio-Quellen lassen.');
  return { ok: true, log };
}

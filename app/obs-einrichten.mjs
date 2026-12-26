// Geführte Einrichtung: Live-Studio-Browserquellen in OBS anlegen und erkennen, was in OBS vorhanden ist. Ändert nur eigene Quellen, wiederholbar.
export const FORMAT = { quer: { w: 1920, h: 1080, name: 'quer' }, hoch: { w: 1080, h: 1920, name: 'hochkant' } };
const NAME = { hinten: 'Live-Studio Hintergrund', vorne: 'Live-Studio Animationen' };
/** Passende Leinwand je Format. szenen = obsSzenenAlle(); groesse = Hauptleinwand {w,h} */
export function szenenJeFormat(szenen, groesse) {
  const art = s => { const w = s.leinwand.w || (s.leinwand.haupt ? groesse.w : 0), h = s.leinwand.h || (s.leinwand.haupt ? groesse.h : 0); return !w || !h ? '' : h > w ? 'hoch' : 'quer'; };
  return { quer: szenen.filter(s => art(s) === 'quer'), hoch: szenen.filter(s => art(s) === 'hoch') };
}
/** plan = [{format, szene: {ref, name, leinwand}}] → {ok, log[], stumm[]}. Bei zwei Formaten bekommt nur das erste den Ton (sonst doppelt). */
export async function quellenAnlegen(anfrage, plan, basis, groesse) {
  const log = [], stumm = []; let fehler = 0; const weg = t => { fehler++; log.push('⚠️ ' + t); };
  for (const [i, { format, szene }] of plan.entries()) {
    const F = FORMAT[format], wo = '„' + szene.name + '“';
    const l = await anfrage('GetSceneItemList', szene.ref); if (!l.ok) { weg(wo + ': ' + l.fehler); continue; }
    const da = {};   // Rolle → vorhandene Live-Studio-Quelle dieses Formats
    for (const it of l.data.sceneItems || []) {
      if (it.inputKind && it.inputKind !== 'browser_source') continue;
      const s = await anfrage('GetInputSettings', { inputName: it.sourceName }), m = s.ok && s.data.inputKind === 'browser_source' && /\/quelle\/(vorne|hinten)(?:-(hoch|quer))?(?:[/?#]|$)/i.exec(String((s.data.inputSettings || {}).url || ''));
      if (m && (!m[2] || m[2].toLowerCase() === format)) da[m[1].toLowerCase()] ||= it;
    }
    for (const rolle of ['hinten', 'vorne']) {
      const titel = `${NAME[rolle]} ${F.name}`;
      if (da[rolle]) { log.push(`✓ ${titel}: ist in ${wo} schon da (${da[rolle].sourceName})`); if (da[rolle].sceneItemEnabled === false) await anfrage('SetSceneItemEnabled', { ...szene.ref, sceneItemId: da[rolle].sceneItemId, sceneItemEnabled: true }); }
      let name = da[rolle] ? da[rolle].sourceName : titel;
      if (!da[rolle]) {
        const einst = { url: `${basis}/quelle/${rolle}-${format}`, width: F.w, height: F.h, fps_custom: true, fps: 30, reroute_audio: true, shutdown: false, restart_when_active: false, css: '' };
        const gibt = await anfrage('GetInputSettings', { inputName: titel }); let r;
        if (gibt.ok && gibt.data.inputKind === 'browser_source') { await anfrage('SetInputSettings', { inputName: titel, inputSettings: einst, overlay: true }); r = await anfrage('CreateSceneItem', { ...szene.ref, sourceName: titel, sceneItemEnabled: true }); }
        else r = await anfrage('CreateInput', { ...szene.ref, inputName: titel, inputKind: 'browser_source', inputSettings: einst, sceneItemEnabled: true });
        if (!r.ok) { weg(titel + ': ' + r.fehler); continue; }
        const id = r.data.sceneItemId, b = szene.leinwand.w || (szene.leinwand.haupt && groesse.w) || F.w, h = szene.leinwand.h || (szene.leinwand.haupt && groesse.h) || F.h;
        if (id !== undefined) {
          await anfrage('SetSceneItemTransform', { ...szene.ref, sceneItemId: id, sceneItemTransform: { positionX: 0, positionY: 0, rotation: 0, alignment: 5, boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: b, boundsHeight: h } });
          if (rolle === 'hinten') await anfrage('SetSceneItemIndex', { ...szene.ref, sceneItemId: id, sceneItemIndex: 0 });   // Hintergrund ganz nach unten, damit nichts Vorhandenes verdeckt wird
        }
        log.push(`✓ ${titel}: in ${wo} angelegt`);
      }
      if (rolle === 'vorne' || !da[rolle]) { if (i > 0) { const m = await anfrage('SetInputMute', { inputName: name, inputMuted: true }); if (m.ok) stumm.push(name); } }
    }
  }
  if (plan.length > 1 && stumm.length) log.push('ℹ️ Der Ton kommt nur von „' + FORMAT[plan[0].format].name + '“, sonst wäre alles doppelt zu hören.');
  return { ok: !fehler, log, stumm };
}
/** Welche Plugins kennt OBS? true/false, null = nicht feststellbar */
export async function plugins(anfrage, szenen) {
  const [k, f] = await Promise.all([anfrage('GetInputKindList', { unversioned: true }), anfrage('GetSourceFilterKindList', {})]), da = (r, feld, namen) => (r.ok && Array.isArray(r.data[feld]) ? namen.some(n => r.data[feld].includes(n)) : null);
  return { clone: da(k, 'inputKinds', ['source-clone']), ndi: da(k, 'inputKinds', ['ndi_source']), shader: da(f, 'sourceFilterKinds', ['shader_filter']), hochkant: szenen.some(s => !s.leinwand.haupt && s.leinwand.h > s.leinwand.w) };
}

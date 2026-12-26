// Einstellfeld in der Stream-Deck-App
let ws, uuid, einst = {}, glob = {}; const $ = id => document.getElementById(id), sende = o => ws.send(JSON.stringify(o));
window.connectElgatoStreamDeckSocket = (port, id, event, info, aktion) => {
  uuid = id; const a = JSON.parse(aktion); einst = (a.payload && a.payload.settings) || {}; $('wahl').hidden = !/\.taste$/.test(a.action);
  ws = new WebSocket('ws://127.0.0.1:' + port); ws.onopen = () => { sende({ event, uuid }); sende({ event: 'getGlobalSettings', context: uuid }); };
  ws.onmessage = m => { const e = JSON.parse(m.data), p = e.payload || {};
    if (e.event === 'didReceiveGlobalSettings') { glob = p.settings || {}; for (const k of ['adresse', 'freigabe', 'pin']) $(k).value = glob[k] || ''; }
    if (e.event === 'sendToPropertyInspector') { $('stand').textContent = p.online ? 'Verbunden mit dem Live-Studio' + (p.freigabe ? ', Moderation freigegeben' : '') : p.grund; $('stand').className = p.online ? 'ok' : '';
      const s = $('funktion'); s.replaceChildren(new Option('– bitte wählen –', ''), ...(p.liste || []).map(([w, t]) => new Option(t, w))); s.value = einst.funktion || ''; } };
};
$('funktion').onchange = e => { einst = { ...einst, funktion: e.target.value }; sende({ event: 'setSettings', context: uuid, payload: einst }); };
// Neue Adresse: alte Geheimnisse nicht an ein anderes Gerät schicken
$('adresse').onchange = () => { if ($('adresse').value.trim() !== (glob.adresse || '')) for (const k of ['freigabe', 'pin']) if ($(k).value === (glob[k] || '')) $(k).value = ''; };
$('speichern').onclick = () => { glob = { adresse: $('adresse').value.trim(), freigabe: $('freigabe').value.trim(), pin: $('pin').value }; sende({ event: 'setGlobalSettings', context: uuid, payload: glob }); $('stand').textContent = 'Gespeichert, verbinde …'; $('stand').className = ''; };

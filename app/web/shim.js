// MichaModus Studio – Verbindung der Browserquellen/Seiten zum Programm (ersetzt die Lumia-Overlay-Schnittstelle)
(function () {
  const ROLE = document.documentElement.dataset.rolle; // vorne | hinten | aktion
  const BEREICH = { vorne: 'vorne', hinten: 'hinten', aktion: 'aktion' }[ROLE];
  const handlers = {};
  const state = { modus: 'party' };
  const post = (url, data) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(data) });
  window.Overlay = {
    data: {},
    on(ev, cb) { (handlers[ev] ||= []).push(cb); },
    async callCommand(cmd, vars) { const r = await post('/api/aktion', JSON.parse(vars.aktion)); if (!r.ok) throw new Error('Fehler'); return r.json().catch(() => ({})); },
    async getVariable(name) { return name === 'mm_modus' ? state.modus : null; },
    async setVariable(name, value) {
      if (name === 'mm_modus' || name === 'mm_spiel') {
        const r = await post('/api/modus', name === 'mm_modus' ? { modus: value } : { modus: 'zocken', spiel: value });
        if (!r.ok) throw new Error('Fehler'); return (await r.json()).obs || '';
      }
      if (name === 'mm_musik') { const r = await post('/api/musik', value); if (!r.ok) throw new Error('Fehler'); }
      if (name === 'mm_profil') { const r = await post('/api/profil', { profil: value }); if (!r.ok) throw new Error('Fehler'); }
    },
    async saveStorage() {}, async getStorage() { return null; }, async deleteStorage() {},
  };
  const emit = (ev, d) => (handlers[ev] || []).forEach(cb => { try { cb(d); } catch (e) { console.error(e); } });
  window.MM_START = async function (start) {
    const s = await (await fetch('/api/settings', { cache: 'no-store' })).json();
    Overlay.data = s[BEREICH] || {}; window.MM_EIGENE = s.eigeneSounds || []; window.MM_FILM = s.film || null; window.MM_OBS = s.obsKurz || null; window.MM_LUMIA = s.status || null; window.MM_QUELLEN = s.quellenListe || []; window.MM_FAVORITEN = s.favoriten || []; state.modus = s.modus; window.MM_PROFILE = s.profile || []; window.MM_PROFIL = s.profil; window.MM_SPIELE = s.spiele || []; window.MM_KATEGORIEN = s.kategorien || []; window.MM_SPIEL = s.spiel; window.MM_MODUS = s.modus; window.MM_MUSIK = s.musik; window.MM_FENSTER = s.fensterSicht;
    window.MM_LAGEN = s.lagen || {}; window.MM_AUFTRITT = s.auftritt || {}; const ANSICHT = /[?&]ansicht=1/.test(location.search);   // Bildschirm-Ansicht im Studio: nur Beispiele, keine Verbindung
    if (ANSICHT) { Overlay.data.lautstaerke = 0; if (ROLE === 'hinten') { window.MM_MUSIK = null; Object.assign(Overlay.data, { musikAn: false, atmoAn: false, modusSound: '', videoAn: false }); } }
    start(); if (ANSICHT) return;
    let busy = () => window.MM && window.MM.busy && window.MM.busy();
    function connect() {
      const fmt = /-quer\b/.test(location.pathname) ? 'quer' : /-hoch\b/.test(location.pathname) ? 'hoch' : (innerWidth > innerHeight ? 'quer' : 'hoch');
      const es = new EventSource('/api/events?rolle=' + ROLE + '&format=' + fmt + '&pfad=' + encodeURIComponent(location.pathname) + '&w=' + innerWidth + '&h=' + innerHeight);
      const modusMsg = d => { state.modus = d.modus; emit('overlaycontent', { content: 'spiel:' + JSON.stringify(d.spiel || null) }); emit('overlaycontent', { content: 'modus:' + state.modus }); };
      const musikMsg = m => { if (!m) return; window.MM_MUSIK = m; emit('overlaycontent', { content: 'musik:' + JSON.stringify(m) }); };
      es.addEventListener('hallo', e => { const d = JSON.parse(e.data);
        // Neuer Programmstand (Update) → Seite neu laden, sobald nichts läuft (sonst lief alter Code weiter, bis man in OBS neu lädt)
        if (d.stand) { if (window.MM_STAND && window.MM_STAND !== d.stand) { const neu = () => (busy() ? setTimeout(neu, 500) : location.reload()); return neu(); } window.MM_STAND = d.stand; } modusMsg(d); musikMsg(d.musik); emit('overlaycontent', { content: 'flage:' + JSON.stringify(d.fensterlage || {}) }); emit('overlaycontent', { content: 'fenster:' + JSON.stringify(d.fenster || {}) }); emit('letzte', { liste: d.letzte || [], monitor: d.monitor }); emit('overlaycontent', { content: JSON.stringify({ id: 'logo', an: !d.logoAus }) }); emit('overlaycontent', { content: JSON.stringify({ id: 'ruhe', an: !d.ruheAus }) }); for (const id of ['chat', 'streamprint']) emit('overlaycontent', { content: JSON.stringify({ id, an: d.zwang ? d.zwang[id] ?? null : null }) }); if (d.silvester) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'silvester', ...d.silvester }) }); if (d.ziel) { window.MM_ZIEL = d.ziel; emit('overlaycontent', { content: 'ziel:' + JSON.stringify(d.ziel) }); } });
      es.addEventListener('hallo', e => { const t = JSON.parse(e.data).top; if (t) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'top', stand: t }) }); });
      es.addEventListener('hallo', e => { const t = JSON.parse(e.data).discord; if (t) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'discord', stand: t }) }); });
      es.addEventListener('hallo', e => { const g = JSON.parse(e.data).glas; if (g) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'glas', stand: g }) }); });
      es.addEventListener('lage', e => { const d = JSON.parse(e.data); if (d.lagen) window.MM_LAGEN = d.lagen; if (d.auftritt) { window.MM_AUFTRITT = d.auftritt; return emit('auftritt'); } if (d.werte) Object.assign(Overlay.data, d.werte); emit('lage'); });
      es.addEventListener('extra', e => emit('overlaycontent', { content: 'extra:' + e.data }));
      es.addEventListener('ziel', e => { window.MM_ZIEL = JSON.parse(e.data); emit('overlaycontent', { content: 'ziel:' + e.data }); });
      if (ROLE === 'aktion') es.addEventListener('eigene', () => location.reload());   // neuer eigener Sound oder eigene Musik
      es.addEventListener('musik', e => musikMsg(JSON.parse(e.data)));
      es.addEventListener('chat', e => emit('chat', JSON.parse(e.data)));
      es.addEventListener('rad', e => emit('rad', JSON.parse(e.data)));
      es.addEventListener('clip', e => emit('clip', JSON.parse(e.data)));
      es.addEventListener('startklar', e => emit('startklar', JSON.parse(e.data)));
      es.addEventListener('zuschauer', e => emit('zuschauer', JSON.parse(e.data)));
      es.addEventListener('mod', () => emit('mod'));
      es.addEventListener('gaeste', e => emit('gaeste', JSON.parse(e.data)));
      es.addEventListener('letzte', e => emit('letzte', { liste: JSON.parse(e.data) }));
      es.addEventListener('fensterlage', e => emit('overlaycontent', { content: 'flage:' + e.data }));
      es.addEventListener('fensterstand', e => { const d = JSON.parse(e.data); emit('overlaycontent', { content: 'fenster:' + JSON.stringify(d.fenster || {}) }); emit('letzte', { monitor: d.monitor }); });
      es.addEventListener('fenster', e => { window.MM_FENSTER = JSON.parse(e.data); emit('fenster', window.MM_FENSTER); });
      es.addEventListener('alert', e => emit('alert', JSON.parse(e.data)));
      es.addEventListener('obskurz', e => { window.MM_OBS = JSON.parse(e.data); emit('obs', window.MM_OBS); });
      es.addEventListener('lumia', e => emit('lumia', JSON.parse(e.data)));
      es.addEventListener('quellen', e => emit('quellen', JSON.parse(e.data)));
      es.addEventListener('aktion', e => emit('overlaycontent', { content: JSON.stringify(JSON.parse(e.data)) }));
      es.addEventListener('modus', e => modusMsg(JSON.parse(e.data)));
      es.addEventListener('spiele', () => { if (ROLE === 'aktion') setTimeout(() => location.reload(), 300); });
      es.addEventListener('settings', e => {
        const d = JSON.parse(e.data); if (d.bereich !== BEREICH) return;
        // Neue Einstellungen: Seite neu laden, sobald gerade nichts läuft
        const reload = () => (busy() ? setTimeout(reload, 500) : location.reload());
        setTimeout(reload, 150);
      });
      es.onerror = () => { es.close(); setTimeout(connect, 3000); };
    }
    connect();
  };
})();

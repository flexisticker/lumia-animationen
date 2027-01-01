// MichaModus Studio – Verbindung der Browserquellen/Seiten zum Programm (ersetzt die Lumia-Overlay-Schnittstelle)
(function () {
  const ROLE = document.documentElement.dataset.rolle; // vorne | hinten | aktion
  const BEREICH = { vorne: 'vorne', hinten: 'hinten', aktion: 'aktion' }[ROLE];
  const handlers = {};
  const state = { modus: 'party' };
  // Ein Tipp ohne Verbindung wird sofort abgelehnt und nie nachgeholt: sonst schaltet er Minuten später etwas um
  let verbunden = true;
  const KEIN_NETZ = 'Keine Verbindung zu Saugut Live, nichts passiert. Bitte noch einmal tippen, wenn sie wieder da ist.';
  async function post(url, data) {
    if (ROLE === 'aktion' && !verbunden) throw Object.assign(new Error(KEIN_NETZ), { netz: true });
    const lang = /^(clip|dienste|startklar|mikro|fenster|monitor|szene|quelle)/.test((data || {}).id || '') || url === '/api/modus' || url === '/api/profil';
    try { return await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(data), signal: AbortSignal.timeout(lang ? 30000 : 8000) }); }
    catch (e) { throw Object.assign(new Error(e.name === 'TimeoutError' ? 'Saugut Live hat nicht geantwortet. Bitte nachsehen, ob es geklappt hat.' : KEIN_NETZ), { netz: true }); }
  }
  async function antwort(r) { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.fehler || (r.status === 401 ? 'Bitte die Seite neu öffnen und die PIN eingeben.' : 'Das hat nicht geklappt.')); return d; }
  window.Overlay = {
    data: {},
    on(ev, cb) { (handlers[ev] ||= []).push(cb); },
    async callCommand(cmd, vars) { return antwort(await post('/api/aktion', JSON.parse(vars.aktion))); },
    async getVariable(name) { return name === 'mm_modus' ? state.modus : null; },
    async setVariable(name, value) {
      if (name === 'mm_modus' || name === 'mm_spiel') {
        const r = await post('/api/modus', name === 'mm_modus' ? { modus: value } : { modus: 'zocken', spiel: value });
        return (await antwort(r)).obs || '';
      }
      if (name === 'mm_musik') await antwort(await post('/api/musik', value));
      if (name === 'mm_profil') await antwort(await post('/api/profil', { profil: value, sicher: true }));
    },
    async saveStorage() {}, async getStorage() { return null; }, async deleteStorage() {},
  };
  const emit = (ev, d) => (handlers[ev] || []).forEach(cb => { try { cb(d); } catch (e) { console.error(e); } });
  // Neu laden nur, wenn das Programm antwortet, sonst stünde in OBS oder am Tablet eine Fehlerseite
  const neuLaden = async () => { try { const r = await fetch('/api/deck', { cache: 'no-store', signal: AbortSignal.timeout(3000) }); if (r.ok || r.status === 401) return location.reload(); } catch (e) {} setTimeout(neuLaden, 2000); };
  window.MM_START = async function (start) {
    // Beim Anschalten von PC und Tablet ist das Programm oft noch nicht da: weiter versuchen statt leerer Seite
    let s = null; while (!s) { try { const r = await fetch('/api/settings', { cache: 'no-store' }); if (r.status === 401) return location.reload(); s = await r.json(); } catch (e) { if (ROLE === 'aktion' && !document.getElementById('warteAuf')) { const w = document.createElement('p'); w.id = 'warteAuf'; w.textContent = 'Warte auf Saugut Live …'; w.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;margin:0;background:#120c1f;color:#fff;font:700 24px system-ui;z-index:99'; document.body.append(w); } await new Promise(f => setTimeout(f, 2000)); } }
    { const w = document.getElementById('warteAuf'); if (w) w.remove(); } window.MM_ANSAGE = s.ansage || null; window.MM_TON = s.ton || null; window.MM_LAUT = { lautstaerke: (s.vorne || {}).lautstaerke ?? 80, ttsLautstaerke: (s.vorne || {}).ttsLautstaerke ?? 100 }; window.MM_ABLAUF = s.ablauf || null; window.MM_KANAL = s.kanal || ''; { const zu = s.anlassZu || {}; window.MM_ZU = id => (zu.knoepfe || []).some(m => (m.endsWith('*') ? id.startsWith(m.slice(0, -1)) : m === id)); window.MM_LOOKS_ZU = zu.looks || []; }
    Overlay.data = s[BEREICH] || {}; window.MM_KAMERAS = s.kameras || {}; window.MM_EIGENE = s.eigeneSounds || []; window.MM_FILM = s.film || null; window.MM_OBS = s.obsKurz || null; window.MM_LUMIA = s.status || null; window.MM_QUELLEN = s.quellenListe || []; window.MM_FAVORITEN = s.favoriten || []; state.modus = s.modus; window.MM_PROFILE = s.profile || []; window.MM_PROFIL = s.profil; window.MM_SPIELE = s.spiele || []; window.MM_KATEGORIEN = s.kategorien || []; window.MM_SPIEL = s.spiel; window.MM_MODUS = s.modus; window.MM_MUSIK = s.musik; window.MM_FENSTER = s.fensterSicht;
    window.MM_LAGEN = s.lagen || {}; window.MM_AUFTRITT = s.auftritt || {}; const ANSICHT = /[?&]ansicht=1/.test(location.search);   // Bildschirm-Ansicht im Studio: nur Beispiele, keine Verbindung
    if (ANSICHT) { Overlay.data.lautstaerke = 0; if (ROLE === 'hinten') { window.MM_MUSIK = null; Object.assign(Overlay.data, { musikAn: false, atmoAn: false, modusSound: '', videoAn: false }); } }
    start(); if (ANSICHT) return;
    let busy = () => window.MM && window.MM.busy && window.MM.busy();
    let quelle = null, zuletzt = Date.now(), warteT = null;
    const melde = an => { if (verbunden === an) return; verbunden = an; emit('verbindung', an); };
    // Tote Leitung erkennen (WLAN weg, Tablet hat geschlafen): der Server schickt alle 15 s ein Lebenszeichen
    const pruefen = () => { if (Date.now() - zuletzt > 45000) { zuletzt = Date.now(); melde(false); connect(); } };
    setInterval(pruefen, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - zuletzt > 20000) { zuletzt = Date.now(); connect(); } });
    function connect() { clearTimeout(warteT); if (quelle) quelle.close();
      const fmt = /-quer\b/.test(location.pathname) ? 'quer' : /-hoch\b/.test(location.pathname) ? 'hoch' : (innerWidth > innerHeight ? 'quer' : 'hoch');
      const es = quelle = new EventSource('/api/events?rolle=' + ROLE + '&format=' + fmt + '&pfad=' + encodeURIComponent(location.pathname) + '&w=' + innerWidth + '&h=' + innerHeight);
      es.addEventListener('puls', () => { zuletzt = Date.now(); });
      const modusMsg = d => { state.modus = d.modus; emit('overlaycontent', { content: 'spiel:' + JSON.stringify(d.spiel || null) }); emit('overlaycontent', { content: 'modus:' + state.modus }); };
      const musikMsg = m => { if (!m) return; window.MM_MUSIK = m; emit('overlaycontent', { content: 'musik:' + JSON.stringify(m) }); };
      es.addEventListener('hallo', e => { zuletzt = Date.now(); const d = JSON.parse(e.data); melde(true);
        // Neuer Programmstand (Update) → Seite neu laden, sobald nichts läuft (sonst lief alter Code weiter, bis man in OBS neu lädt)
        if (d.stand) { if (window.MM_STAND && window.MM_STAND !== d.stand) { const neu = () => (busy() ? setTimeout(neu, 500) : neuLaden()); return neu(); } window.MM_STAND = d.stand; } modusMsg(d); musikMsg(d.musik); emit('overlaycontent', { content: 'flage:' + JSON.stringify(d.fensterlage || {}) }); emit('overlaycontent', { content: 'fenster:' + JSON.stringify(d.fenster || {}) }); emit('letzte', { liste: d.letzte || [], monitor: d.monitor }); emit('overlaycontent', { content: JSON.stringify({ id: 'logo', an: !d.logoAus }) }); emit('overlaycontent', { content: JSON.stringify({ id: 'ruhe', an: !d.ruheAus }) }); for (const id of ['chat', 'streamprint']) emit('overlaycontent', { content: JSON.stringify({ id, an: d.zwang ? d.zwang[id] ?? null : null }) }); if (d.silvester) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'silvester', ...d.silvester }) }); if (d.ziel) { window.MM_ZIEL = d.ziel; emit('overlaycontent', { content: 'ziel:' + JSON.stringify(d.ziel) }); } });
      // Nach jedem (Neu-)Verbinden der komplette Stand, nichts bleibt auf dem Bild von vorhin stehen
      es.addEventListener('hallo', e => { const d = JSON.parse(e.data); emit('overlaycontent', { content: 'ansage:' + JSON.stringify(d.ansage || { id: '' }) }); emit('ansage', d.ansage || { id: '' }); if (ROLE !== 'aktion') return;
        if (d.sicht) { window.MM_FENSTER = d.sicht; emit('fenster', d.sicht); } if (d.obskurz) { window.MM_OBS = d.obskurz; emit('obs', d.obskurz); } for (const k of ['lumia', 'quellen', 'clip', 'ton', 'laut', 'ablauf', 'reihe']) if (d[k]) emit(k, d[k]); emit('neuverbunden'); });
      for (const k of ['ansage', 'ton', 'laut', 'ablauf', 'reihe']) es.addEventListener(k, e => emit(k, JSON.parse(e.data)));
      es.addEventListener('hallo', e => { const t = JSON.parse(e.data).top; if (t) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'top', stand: t }) }); });
      es.addEventListener('hallo', e => { const t = JSON.parse(e.data).discord; if (t) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'discord', stand: t }) }); });
      es.addEventListener('hallo', e => { const t = JSON.parse(e.data).werbung; if (t) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'werbung', stand: t }) }); });
      es.addEventListener('hallo', e => { const g = JSON.parse(e.data).glas; if (g) emit('overlaycontent', { content: 'extra:' + JSON.stringify({ typ: 'glas', stand: g }) }); });
      es.addEventListener('lage', e => { const d = JSON.parse(e.data); if (d.lagen) window.MM_LAGEN = d.lagen; if (d.auftritt) { window.MM_AUFTRITT = d.auftritt; return emit('auftritt'); } if (d.werte) Object.assign(Overlay.data, d.werte); emit('lage'); });
      es.addEventListener('extra', e => emit('overlaycontent', { content: 'extra:' + e.data }));
      es.addEventListener('ziel', e => { window.MM_ZIEL = JSON.parse(e.data); emit('overlaycontent', { content: 'ziel:' + e.data }); });
      if (ROLE === 'aktion') for (const k of ['eigene', 'kameras', 'profil']) es.addEventListener(k, () => ruhigNeu());   // neuer eigener Sound oder eigene Musik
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
      es.addEventListener('spiele', () => { if (ROLE === 'aktion') ruhigNeu(); });
      es.addEventListener('settings', e => {
        const d = JSON.parse(e.data); if (d.bereich !== BEREICH) return;
        // Neue Einstellungen: Seite neu laden, sobald gerade nichts läuft
        if (ROLE === 'aktion') return ruhigNeu(); const reload = () => (busy() ? setTimeout(reload, 500) : neuLaden());
        setTimeout(reload, 150);
      });
      es.onerror = () => { if (quelle !== es) return; es.close(); melde(false); clearTimeout(warteT); warteT = setTimeout(connect, 3000); };
    }
    connect();
    // Tablet: neu laden erst, wenn 2,5 s niemand etwas angetippt hat und kein Eingabefeld offen ist
    let finger = 0, neuT = null; addEventListener('pointerdown', () => { finger = Date.now(); }, true); addEventListener('keydown', () => { finger = Date.now(); }, true);
    function ruhigNeu() { clearTimeout(neuT); const a = document.activeElement; neuT = setTimeout(() => ((a && a === document.activeElement && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'range' && a.value) || Date.now() - finger < 2500 || busy() ? ruhigNeu() : neuLaden()), 400); }
  };
})();

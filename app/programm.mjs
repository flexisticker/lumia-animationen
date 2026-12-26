// Windows-Fassung im laufenden Betrieb: Lizenz bestätigen, Updates im Hintergrund laden. Im Docker-Container ist alles hier abgeschaltet.
// Ein laufender Stream wird nie unterbrochen: geladen, gesperrt und neu gestartet wird erst, wenn nichts mehr läuft.
export const NEUSTART = 3, UMSCHALTEN = 4;
const TAKT_LIZENZ = 12 * 3600e3, TAKT_UPDATE = 6 * 3600e3;
let P = null, live = () => false, melden = () => {};
export const programm = {
  get an() { return !!P; },
  /** Von windows-start.mjs vor dem Server gesetzt: { version, build, lizenz, updates, einstellung } */
  einrichten(teile) { P = teile; },
  /** Vom Server: „läuft gerade ein Stream?“ und eine Meldung ans Studio bei Änderungen */
  starten(istLive, geaendert) {
    if (!P) return; live = istLive; melden = geaendert;
    const suchen = () => programm.suchen();
    setTimeout(suchen, P.erstNach ?? 120e3).unref(); setInterval(suchen, TAKT_UPDATE).unref();
    setInterval(() => P.lizenz.bestaetigen().catch(() => {}), TAKT_LIZENZ).unref();
    let letzte = ''; setInterval(() => {
      const s = JSON.stringify(programm.info()); if (s !== letzte) { letzte = s; melden(); }
      if (P.updates.status.phase === 'pause' && !live()) suchen();
      if (!P.lizenz.stand().ok && !live()) { console.log('Lizenz nicht mehr gültig – Neustart zur Einrichtungsseite'); process.exit(NEUSTART); }
    }, P.takt ?? 5000).unref();
  },
  info() {
    if (!P) return { an: false };
    const l = P.lizenz.stand(), s = P.updates.status;
    return { an: true, version: P.version, build: P.build, auto: P.einstellung.auto !== false, live: live(), lizenz: l,
      update: { phase: s.phase, version: s.version, fehler: s.fehler, geprueft: s.geprueft, prozent: s.gesamt ? Math.min(100, Math.floor(s.fertig / s.gesamt * 100)) : 0, mb: Math.round(s.gesamt / 1048576) } };
  },
  async suchen(vonHand = false) { if (!P) return; if (!vonHand && live()) { return; } await P.updates.suchen({ holen: vonHand || P.einstellung.auto !== false, weiter: () => !live() }); melden(); },
  auto(an) { P.einstellung.auto = !!an; P.sichern(); if (an) programm.suchen(); melden(); },
  /** Bereitliegendes Update jetzt einsetzen (Neustart, ein paar Sekunden). */
  installieren() {
    if (live()) return { ok: false, fehler: 'Gerade läuft ein Stream (oder es kamen eben noch Ereignisse). Das Update wird beim nächsten Programmstart eingesetzt.' };
    if (P.updates.status.phase !== 'bereit') return { ok: false, fehler: 'Es liegt kein fertig geladenes Update bereit.' };
    P.einstellung.jetzt = true; P.sichern(); setTimeout(() => process.exit(NEUSTART), 400); return { ok: true, label: 'Update wird eingesetzt – Micha’s Live Studio ist gleich wieder da.' };
  },
  async abmelden() {
    if (live()) return { ok: false, fehler: 'Gerade läuft ein Stream.' };
    try { await P.lizenz.abmelden(); } catch (e) { return { ok: false, fehler: e.message }; }
    setTimeout(() => process.exit(NEUSTART), 400); return { ok: true, label: 'Dieser PC ist abgemeldet.' };
  },
};

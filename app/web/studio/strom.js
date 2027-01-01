// Dauerleitung zum Server. Browser erlauben je Adresse nur 6 gleichzeitige HTTP-Verbindungen – für alle Quellen in OBS zusammen. Eine EventSource belegt davon dauerhaft eine,
// ab 6 offenen Seiten lud deshalb keine Musik mehr. WebSockets zählen dort nicht mit. Klappt der WebSocket nicht (z. B. Proxy davor), geht es wie früher über EventSource.
class MMStrom {
  constructor(pfad) { this.pfad = pfad; this.h = {}; this.onerror = null; this.zu = false; this.auf(); }
  addEventListener(art, f) { (this.h[art] ||= []).push(f); }
  close() { this.zu = true; clearTimeout(this.t); for (const v of [this.v, this.probe]) if (v) { v.onclose = v.onerror = v.onmessage = null; v.close(); } this.v = this.probe = null; }
  melde(text) { const m = /^event: (\S+)\ndata: ([\s\S]*?)\n\n$/.exec(text); if (m) this.gib(m[1], m[2]); }
  gib(art, data) { if (!this.zu) for (const f of this.h[art] || []) try { f({ data }); } catch (e) { setTimeout(() => { throw e; }); } }
  weg() { this.v = null; if (this.zu) return; if (this.onerror) this.onerror(); if (!this.zu) this.t = setTimeout(() => this.auf(), 3000); }
  ws() { return new WebSocket(location.origin.replace(/^http/, 'ws') + this.pfad); }
  auf() {
    if (MMStrom.alt) return this.ersatz(); let da = false, w; try { w = this.v = this.ws(); } catch (e) { MMStrom.alt = true; return this.ersatz(); }
    w.onopen = () => { da = true; }; w.onmessage = e => this.melde(e.data); w.onclose = () => { if (!da) MMStrom.alt = true; this.weg(); };
  }
  ersatz() {
    const e = this.v = new EventSource(this.pfad), arten = new Set(), dran = () => { for (const a of Object.keys(this.h)) if (!arten.has(a)) { arten.add(a); e.addEventListener(a, x => { if (this.v === e) this.gib(a, x.data); }); } };
    setTimeout(dran); MMStrom.alt = false;   // beim nächsten Abbruch wieder zuerst der WebSocket
    e.onerror = () => { if (this.v !== e) return; e.close(); this.weg(); };
    e.onopen = () => { this.t = setTimeout(() => {   // Server war nur kurz weg: auf den WebSocket umsteigen, sobald er geht
      if (this.zu || this.v !== e) return; const w = this.probe = this.ws(); w.onopen = () => { this.probe = null; if (this.zu || this.v !== e) return w.close(); this.v = w; e.close(); w.onclose = () => this.weg(); }; w.onmessage = x => this.melde(x.data); w.onclose = () => { this.probe = null; }; }, 5000); };
  }
}

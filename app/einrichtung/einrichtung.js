const $ = i => document.getElementById(i); let war = '';
const meldung = t => { $('meldung').textContent = t || ''; $('meldung').hidden = !t; };
const senden = (weg, d) => fetch(weg, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(d || {}) }).then(r => r.json());
const mb = n => (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 0 });
async function stand() {
  try {
    const r = await fetch('/einrichtung/stand', { cache: 'no-store' }), d = await r.json().catch(() => null);
    if (!d || !d.einrichtung) { if (r.status === 404 || r.ok) location.href = '/studio'; }   // der richtige Server ist da
    else {
      for (const s of ['code', 'laden', 'fehler', 'fertig']) $(s).hidden = d.schritt !== s;
      if (d.schritt !== war) { war = d.schritt; meldung(d.schritt === 'code' ? d.grund : d.schritt === 'fehler' ? d.text : ''); if (d.schritt === 'code') $('key').focus(); }
      $('kanalzeile').hidden = !d.kanalFehlt; $('fuer').textContent = d.name ? ' für ' + d.name : ''; $('version').textContent = 'Version ' + d.version;
      if (d.gesamt) { const p = Math.floor(d.fertig / d.gesamt * 100); $('balken').value = p; $('zahl').textContent = `${mb(d.fertig)} von ${mb(d.gesamt)} MB (${p} %)`; }
    }
  } catch {}
  setTimeout(stand, 1000);
}
$('code').onsubmit = async e => { e.preventDefault(); $('los').disabled = true; meldung('');
  try { const r = await senden('/einrichtung/code', { code: $('key').value, kanal: $('kanal').value }); if (r.fehler) meldung(r.fehler); } catch { meldung('Keine Verbindung zum Programm. Läuft Live-Studio noch?'); }
  $('los').disabled = false; };
$('nochmal').onclick = () => senden('/einrichtung/nochmal').catch(() => {});
stand();

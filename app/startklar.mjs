// Startklar-Prüfung vor dem Stream: bewertet einen zusammengetragenen Stand (reine Rechenlogik, der Server liefert die Daten).
// Stand je Punkt: ok | gelb (geht, aber ansehen) | rot (muss vor dem Stream weg) | aus (nicht eingerichtet, zählt nicht)
const FORMATE = { hoch: 'hochkant (TikTok)', quer: 'quer (Twitch)' };
export function startklar(d) {
  const p = [], rein = (id, name, stand, text, seite, tun) => p.push({ id, name, stand, text, seite, ...(tun ? { tun } : {}) }), knopf = (id, text, x) => ({ id, text, aktion: { id, ...x } });   // tun = Knopf, der es gleich behebt
  // Alarme
  const L = d.lumia;
  if (!L.an) rein('lumia', 'Alarme', 'rot', 'Ausgeschaltet – es kommen keine Geschenke, Follower und Abos an.', 'lumia');
  else if (L.status !== 'verbunden') rein('lumia', `Alarme (${L.namen || 'Lumia'})`, 'rot', (L.fehler || 'Nicht verbunden') + ` Läuft ${L.namen || 'Lumia'} auf dem PC?`, 'lumia');
  else rein('lumia', `Alarme (${L.namen || 'Lumia'})`, 'ok', L.ereignisse ? 'Verbunden, ' + L.ereignisse + ' Ereignisse seit dem Start' : 'Verbunden, aber noch kein Ereignis seit dem Start', 'lumia');
  // OBS
  const O = d.obs;
  if (!O.an) rein('obs', O.app, 'aus', 'Kopplung ist aus – Szenen und Kameras schalten dann nicht mit.', 'obs');
  else if (O.status !== 'verbunden') rein('obs', O.app, 'rot', O.fehler || 'Nicht verbunden. Läuft ' + O.app + ' auf dem PC?', 'obs');
  else rein('obs', O.app, 'ok', 'Verbunden, Szene „' + (O.szene || '?') + '“' + (O.stream ? ', Stream läuft' : ''), 'obs');
  // Animations- und Hintergrundquellen
  for (const [rolle, name] of [['vorne', 'Animationen im Bild'], ['hinten', 'Hintergrund im Bild']]) {
    const q = d.quellen.filter(x => x.rolle === rolle), je = f => q.filter(x => x.format === f).length;
    const doppelt = Object.keys(FORMATE).filter(f => je(f) > 1), da = Object.keys(FORMATE).filter(je);
    if (!q.length) rein(rolle, name, 'rot', 'Keine Quelle verbunden. In OBS die Browserquelle „' + rolle + '“ aktualisieren.', 'quellen');
    else if (doppelt.length && rolle === 'vorne') rein(rolle, name, 'gelb', doppelt.map(f => FORMATE[f]).join(' und ') + ' ist mehrfach offen – Töne können doppelt kommen.', 'quellen');
    else rein(rolle, name, da.length === 1 ? 'gelb' : 'ok', da.length === 1 ? 'Nur ' + FORMATE[da[0]] + ' ist verbunden. Reicht, wenn du nur dort streamst.' : da.length ? 'Hochkant und quer verbunden' : 'Verbunden', 'quellen');
  }
  // Ton der Browserquellen in OBS
  if (O.an && O.status === 'verbunden' && d.stumm) {
    if (d.stumm.length) rein('ton', 'Ton der Animationen', 'rot', 'In OBS stumm: ' + d.stumm.join(', '), 'obs');
    else if (d.tonGeprueft) rein('ton', 'Ton der Animationen', 'ok', 'Nicht stummgeschaltet', 'obs');
  }
  // Stimme
  const V = d.stimme;
  if (V.elevenlabs && V.fehler) rein('stimme', 'Stimme', V.lokal ? 'gelb' : 'rot', V.fehler + (V.lokal ? ' Bis dahin spricht die kostenlose Stimme.' : ''), 'sprache');
  else if (V.elevenlabs && V.rest !== null && V.rest !== undefined && V.rest < 2000) rein('stimme', 'Stimme', V.lokal ? 'gelb' : 'rot', 'ElevenLabs hat nur noch ' + V.rest.toLocaleString('de-DE') + ' Zeichen übrig.' + (V.lokal ? ' Danach spricht die kostenlose Stimme.' : ''), 'sprache');
  else if (V.elevenlabs) rein('stimme', 'Stimme', 'ok', 'ElevenLabs bereit' + (V.rest ? ', noch ' + V.rest.toLocaleString('de-DE') + ' Zeichen' : '') + (V.lokal ? ', Ersatzstimme auch' : ''), 'sprache');
  else if (V.lokal) rein('stimme', 'Stimme', 'gelb', 'ElevenLabs ist nicht eingerichtet, es spricht nur die kostenlose Stimme.', 'sprache');
  else rein('stimme', 'Stimme', 'aus', 'Keine Stimme eingerichtet.', 'sprache');
  // Licht
  const H = d.licht;
  if (!H.an) rein('licht', 'Licht (Hue)', 'aus', 'Nicht eingerichtet oder ausgeschaltet.', 'licht');
  else if (H.fehler) rein('licht', 'Licht (Hue)', 'gelb', H.fehler, 'licht');
  else if (H.weg.length) rein('licht', 'Licht (Hue)', 'gelb', 'Nicht erreichbar: ' + H.weg.join(', ') + '. Lampe am Schalter eingeschaltet?', 'licht');
  else rein('licht', 'Licht (Hue)', H.live ? 'ok' : 'gelb', H.live ? H.lampen + ' Lampe(n) folgen dem Stream' : 'Bereit, aber „Licht folgt dem Stream“ ist aus.', 'licht', H.live ? null : knopf('licht', 'Einschalten', { an: true }));
  // Moderation
  const M = d.mod;
  if (M.fehler) rein('mod', 'Moderation', 'gelb', M.fehler, 'moderation');
  else if (!M.twitch && !M.youtube) rein('mod', 'Moderation', 'aus', 'Weder Twitch noch YouTube angemeldet.', 'moderation');
  else rein('mod', 'Moderation', 'ok', [M.twitch && 'Twitch', M.youtube && 'YouTube'].filter(Boolean).join(' und ') + ' angemeldet', 'moderation');
  // Clip
  const C = d.clip;
  if (!O.an || O.status !== 'verbunden') rein('clip', 'Clip-Knopf', 'aus', 'Braucht die Verbindung zu OBS.', 'obs');
  else if (!C.moeglich) rein('clip', 'Clip-Knopf', 'gelb', C.fehler || 'Wiederholungspuffer ist in OBS nicht eingeschaltet.', 'obs');
  else rein('clip', 'Clip-Knopf', C.laeuft || C.auto ? 'ok' : 'gelb', C.laeuft ? 'Puffer läuft, du kannst jederzeit speichern' : C.auto ? 'Bereit, startet mit dem Stream' : 'Puffer ist aus. Einmal „Clip“ drücken startet ihn.', 'obs', C.laeuft || C.auto ? null : knopf('clip', 'Puffer starten'));
  // Platz und Daten
  if (typeof d.plattePcGB === 'number') rein('platte', 'Speicherplatz am PC', d.plattePcGB < 3 ? 'rot' : d.plattePcGB < 15 ? 'gelb' : 'ok', Math.round(d.plattePcGB) + ' GB frei', 'obs');
  if (!d.dauerhaft) rein('daten', 'Einstellungen', 'rot', 'Werden beim nächsten Update gelöscht. In Unraid fehlt der Pfad /data.', 'start');
  const AN = { Musik: knopf('musik', 'Musik an'), Tagesziel: knopf('ziel', 'Tagesziel zeigen'), Logo: knopf('logo', 'Logo zeigen') };
  d.aus.forEach(x => rein('aus-' + x, x, 'gelb', 'Ist gerade ausgeschaltet.', 'start', AN[x]));
  // Mikrofon und Ansage: beides fällt sonst erst im Stream auf
  if (d.mikroStumm) rein('mikro', 'Mikrofon', 'rot', 'Ist in OBS stumm, dich hört niemand.', 'ton', knopf('mikro', 'Mikrofon an', { an: true }));
  else if (d.mikroStumm === false) rein('mikro', 'Mikrofon', 'ok', 'Nicht stumm', 'ton');
  if (d.ansage) rein('ansage', 'Ansage', 'gelb', '„' + d.ansage + '“ steht noch im Bild.', 'start', knopf('szene:aus', 'Ansage wegnehmen'));
  const stand = p.some(x => x.stand === 'rot') ? 'rot' : p.some(x => x.stand === 'gelb') ? 'gelb' : 'ok', n = s => p.filter(x => x.stand === s).length;
  return { stand, punkte: p, at: d.at || Date.now(), text: stand === 'ok' ? 'Alles bereit' : stand === 'gelb' ? 'Startklar, ' + n('gelb') + (n('gelb') === 1 ? ' Hinweis' : ' Hinweise') : n('rot') + (n('rot') === 1 ? ' Problem' : ' Probleme') };
}

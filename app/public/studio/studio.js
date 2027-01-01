// MichaModus Studio – Verwaltung
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (v !== undefined && v !== null) e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k)); return e; };
// Jede Änderung nennt ihr Profil: wurde inzwischen umgeschaltet, lehnt das Programm ab und die Seite zeigt das neue
const post = async (url, data, raw) => { const r = await fetch(url, { method: 'POST', headers: { ...(raw ? {} : { 'content-type': 'application/json' }), 'x-mm': '1', ...(S ? { 'x-profil': S.profil } : {}) }, body: raw ? data : JSON.stringify(data) });
  if (r.status === 409) { const j = await r.clone().json().catch(() => ({})); if (j.profil) { toast(j.fehler, 'err'); setTimeout(profilNeuLaden, 50); } } return r; };
let S = null, SCHEMA = null, LIST = [];
const page = { id: 'start', tab: {} };
const ausAdresse = () => { const [id, tab] = decodeURIComponent(location.hash.slice(1)).split('/'); page.id = id || 'start'; if (tab) page.tab[id] = tab; }; try { ausAdresse(); } catch {}
const adresse = () => page.id + (SCHEMA && (SCHEMA[page.id] || {}).bereich && page.tab[page.id] ? '/' + page.tab[page.id] : '');

async function load() {
  [S, SCHEMA] = await Promise.all([fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()), fetch('/schema/schema.json').then(r => r.json())]);
  LIST = SCHEMA.liste; document.title = S.kanal + ' Studio'; $('.brand b').textContent = 'Micha’s Saugut Live';
  if ((!S.kanalNamen.length && page.id !== 'sicherung') || (S.programm && S.programm.an && !S.einrichtungFertig && !location.hash)) page.id = 'anleitung';   // frisch installiertes Windows-Programm: gleich zur geführten Einrichtung
  renderNav(); render(); neuZeigen();
}
// Ampel je Verbindung (für Menü und Übersicht): ok | warn | err | aus
function ampel(id) {
  if (!S) return 'aus';
  const q = S.quellenListe || [];
  const m = { verbunden: 'ok', verbinde: 'warn', getrennt: 'err', fehler: 'err' };
  if (id === 'lumia') return S.lumia.an || Object.values(S.alarmquellen.wahl).some(x => x !== 'lumia') ? m[S.status.status] || 'warn' : 'aus';
  if (id === 'obs') return S.obs.an ? m[(S.obsStatus || {}).status] || 'warn' : 'aus';
  if (id === 'licht') return S.hue && S.hue.an && S.hue.gekoppelt ? (S.hue.status === 'fehler' ? 'err' : S.hue.lampen.length ? 'ok' : 'warn') : 'aus';
  if (id === 'dienste') return !DIENSTE || !DIENSTE.einstellungen.an ? 'aus' : DIENSTE.status === 'verbunden' ? 'ok' : 'err';
  if (id === 'sprache') return S.tts && S.tts.schluessel ? (S.tts.stimme ? 'ok' : 'warn') : 'aus';
  if (id === 'quellen') return q.some(x => x.rolle === 'vorne') && q.some(x => x.rolle === 'hinten') ? 'ok' : q.length ? 'warn' : 'err';
  return '';
}
// Windows-Fassung: eigene Seite für Updates und Lizenz; was es nur auf dem Unraid-Server gibt, entfällt (dort rechnet alles der PC selbst)
const NUR_SERVER = ['dienste', 'render'];
const gibtEs = id => S && S.programm && S.programm.an ? !NUR_SERVER.includes(id) : id !== 'programm';
// Alle Kacheln flach, je mit ihrer Übersichtsseite
const KACHELN = Object.entries(THEMEN).flatMap(([seite, t]) => t.gruppen.flatMap(([, l]) => l.map(k => ({ ...k, seite }))));
const kachelZu = (id, tab) => { const t = tab || (page.von && page.von.id === id && page.von.seite); return KACHELN.filter(k => k.ziel[0] === id && (!k.ziel[1] || k.ziel[1] === tab || k.ziel[2] === tab)).sort((a, b) => (b.seite === t) - (a.seite === t))[0]; };
const anZu = () => S.anlassZu || { ids: [], looks: [], musik: [], knoepfe: [], reiter: [] }, istZu = id => anZu().knoepfe.some(m => (m.endsWith('*') ? id.startsWith(m.slice(0, -1)) : m === id)), lookZu = id => anZu().looks.includes(id) && S.spiel !== id;   // geschlossene Anlässe verschwinden
const kachelDa = k => gibtEs(k.ziel[0]) && !anZu().reiter.includes(k.ziel[1]);
const reiter = id => page.tab[id] || (((SCHEMA[id] || {}).bereich || {}).value);
function go(id, tab, feld) {
  if (THEMEN[page.id]) page.von = { id, seite: page.id };
  page.id = id; if (tab) page.tab[id] = tab; page.feld = feld || null; if (feld) aufklappen(feld);
  if (decodeURIComponent(location.hash.slice(1)) !== adresse()) location.hash = adresse();
  menuAuf(false); renderNav(); render(); if (!feld) scrollTo(0, 0);
}
function menuAuf(an) { const a = document.querySelector('aside'), b = $('#menuAuf'); a.classList.toggle('auf', an); b.setAttribute('aria-expanded', String(an)); b.textContent = an ? '✕ Schließen' : '☰ Menü'; }
document.addEventListener('click', e => { if (e.target.id === 'menuAuf') menuAuf(!document.querySelector('aside').classList.contains('auf')); });
addEventListener('hashchange', () => { if (!S || decodeURIComponent(location.hash.slice(1)) === adresse()) return; try { ausAdresse(); } catch { return; } page.feld = null; renderNav(); render(); scrollTo(0, 0); });   // „Zurück“ im Browser
function toast(text, art, knopf) {
  let t = $('#toast'); if (!t) { t = h('div', { id: 'toast' }); document.body.append(t); } t.setAttribute('role', art === 'err' ? 'alert' : 'status');
  t.replaceChildren(h('span', {}, text), ...(knopf ? [h('button', { class: 'b', onclick: () => { t.className = ''; knopf[1](); } }, knopf[0])] : art === 'err' ? [h('button', { class: 'b', 'aria-label': 'Meldung schließen', onclick: () => (t.className = '') }, '✕')] : []));
  t.className = 'show ' + (art || ''); clearTimeout(t.tm); t.tm = setTimeout(() => (t.className = ''), knopf || art === 'err' ? 10000 : art === 'warn' ? 6000 : 2600);
}
const vorschau = src => src ? src + (src.includes('#') ? '' : '#t=1.2') : src;   // Vorschaubild aus der Mitte statt schwarzem ersten Bild
const renderNavRuhig = () => { if ((document.activeElement || {}).id !== 'suche') renderNav(); };   // Suche beim Tippen nicht wegzeichnen
function renderNav() {
  const nav = $('#nav'); nav.innerHTML = ''; $('#version').textContent = 'Version ' + S.version + ' · Was ist neu?';
  nav.append(h('a', { class: 'steuer', href: '/aktion' }, '🎛️ Steuerung öffnen'));
  if ((S.profile || []).length === 1 && (S.kanalNamen || []).length) nav.append(h('div', { class: 'kanalbox', id: 'kanal-einer' }, h('b', {}, S.kanal)));
  if ((S.profile || []).length > 1) {
    const sel = h('select', { class: 'kanal', id: 'profil-wahl', 'aria-label': 'Profil', onchange: e => profilWechseln(e.target.value) });
    for (const p of S.profile) { const o = h('option', { value: p.id }, p.name); if (p.id === S.profil) o.selected = true; sel.append(o); }
    nav.append(h('div', { class: 'kanalbox' }, sel, h('small', {}, 'Du bearbeitest dieses Profil. Verbindungen gelten für alle, nur Twitch und YouTube gehen auch je Profil.')));
  }
  nav.append(sucheFeld());
  const k = kachelZu(page.id, SCHEMA && (SCHEMA[page.id] || {}).bereich ? reiter(page.id) : null), direkt = MENUE.some(([id]) => id === page.id), an = direkt ? page.id : k ? k.seite : 'start';
  const probleme = ['lumia', 'obs', 'licht', 'sprache', 'dienste', 'quellen'].filter(gibtEs).map(ampel), punkt = probleme.includes('err') ? 'err' : probleme.includes('warn') ? 'warn' : 'ok';
  for (const [id, ico, label] of MENUE) nav.append(h('button', { class: id === an ? 'on' : '', 'data-seite': id, 'aria-current': id === an ? 'page' : null, onclick: () => go(id) }, h('span', { class: 'ico' }, ico), h('span', { class: 'txt' }, label),
    id === 'verbindungen' ? h('i', { class: 'dot ' + punkt, title: { ok: 'alles gut', warn: 'etwas fehlt noch', err: 'Problem bei einer Verbindung' }[punkt] }) : null));
}
// ---------- Suche: Seiten, Themen und einzelne Einstellungen ----------
const suchForm = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/([aou])e/g, '$1');   // größe = groesse = grosse
const SYNONYME = ['folgen folgt follow follower', 'kamera cam fenster', 'schild name beschriftung', 'text satz spruch', 'laut lautstarke volume leiser lauter ton', 'mikro mikrofon mic', 'hintergrund spiel look thema', 'alarm alert benachrichtigung', 'stimme sprache tts vorlesen', 'abo sub subscriber abonnent', 'geschenk gift', 'szene ansage', 'overlay einblendung browserquelle', 'titel kategorie', 'loschen entfernen weg', 'bild vorschau'].map(z => z.split(' ')), gleich = w => [w, ...SYNONYME.filter(g => g.some(x => x === w || (w.length > 3 && x.startsWith(w)))).flat()];
let suchText = '', SUCHE = null;
function suchListe() {
  if (SUCHE) return SUCHE; const l = [];
  for (const [id, ico, name] of MENUE) l.push({ ico, name, wo: '', los: () => go(id), t: name + (id === 'erzeugen' ? ' neu generieren ki fal hintergrund animation sound musik geräusche bibliothek' : id === 'ansicht' ? ' verschieben größe lage position drehen einblendezeit' : id === 'spiele' ? ' was läuft gerade thema look musik' : ''), rang: 0 });
  l.push({ ico: '💬', name: 'Fragen? Discord öffnen', wo: 'Testen & Hilfe', los: () => { window.open(HILFE_DISCORD, '_blank', 'noopener'); renderNav(); }, t: 'fragen hilfe support problem kontakt discord', rang: 1 });
  for (const k of KACHELN) if (kachelDa(k)) l.push({ ico: k.ico, name: k.name, wo: THEMEN[k.seite].titel, los: () => (k.ansicht ? ansichtZu(k.ansicht, true) : go(k.ziel[0], k.ziel[1])), t: k.name + ' ' + k.text + ' ' + k.wort, rang: 1 });
  l.push({ ico: '↶', name: 'Letzte Änderung rückgängig machen', wo: 'nimmt den letzten gespeicherten Schritt zurück', los: zurueckNehmen, t: 'ruckgangig zurucknehmen zurucksetzen undo versehen', rang: 1 }, { ico: '📃', name: 'Impressum und Datenschutz', wo: 'ganz unten im Menü', los: () => { $('.recht').scrollIntoView({ block: 'center' }); renderNav(); }, t: 'impressum datenschutz bedingungen rechtliches', rang: 1 });
  for (const g of S.spiele || []) if (!lookZu(g.id)) l.push({ ico: '🎮', name: g.name, wo: 'Hintergründe & Spiele', los: () => { page.spiel = g.id; go('spiele'); }, t: g.name + ' hintergrund spiel musik gerausche licht szene titel', rang: 1.2 });
  for (const g of GESCHENKE || []) l.push({ ico: '🎁', name: g.name, wo: 'Geschenke zuordnen', los: () => { gSuche = g.name; gFilter = 'alle'; go('geschenke'); }, t: g.name + ' geschenk gift animation', rang: 1.6 });
  for (const b of ['vorne', 'hinten', 'aktion']) for (const [key, f] of Object.entries(SCHEMA[b])) { if (key === 'bereich' || VERSTECKT(b, key)) continue;
    const tab = f.visibleIf ? [].concat(f.visibleIf.equals)[0] : null, k = kachelZu(b, tab); if (!k || !kachelDa(k)) continue; const a = animFeld(b, key); if (a && a[1] !== 'an' && a[1] !== 'v') continue;
    const name = a ? f.label.replace(a[1] === 'an' ? /: an$/ : /: eigenes Video.*$/, a[1] === 'an' ? '' : ': eigenes Video') : f.label.split(' (')[0]; if (a && a[1] === 'v' && !SCHEMA[b]['an_' + a[2]]) continue;
    l.push({ ico: k.ico, name, wo: k.name + (tab === k.ziel[2] ? ' (quer)' : ''), los: () => go(b, tab, key), t: name + ' ' + f.label + ' ' + k.name, rang: 2 }); }
  for (const x of l) x.t = suchForm(x.t); return (SUCHE = l);
}
function sucheFeld() {
  const liste = h('div', { class: 'treffer', role: 'listbox' }), feld = h('input', { type: 'search', id: 'suche', placeholder: '🔍 Einstellung suchen …', 'aria-label': 'Einstellung suchen', autocomplete: 'off' }); feld.value = suchText;
  const zeig = () => { const w = suchForm(feld.value).split(/\s+/).filter(Boolean); suchText = feld.value; if (!w.length) return liste.replaceChildren();
    const nah = suchListe(), gr = w.map(gleich), voll = nah.filter(x => gr.every(g => g.some(y => x.t.includes(y)))), treff = x => gr.filter(g => g.some(y => x.t.includes(y))).length, best = voll.length ? 0 : Math.max(0, ...nah.map(treff)), f = (voll.length ? voll : best ? nah.filter(x => treff(x) === best) : []).map(x => [x.rang + (w.every(y => suchForm(x.name).includes(y)) ? -.8 : w.some(y => suchForm(x.name).includes(y)) ? 0 : w.every(y => x.t.includes(y)) ? 1.5 : 2.5), x]).sort((a, b) => a[0] - b[0]).slice(0, 14).map(x => x[1]);
    liste.replaceChildren(...(f.length && !voll.length ? [h('p', { class: 'hint' }, 'Kein genauer Treffer. Am ehesten passt:')] : []), ...(f.length ? f.map(x => h('button', { role: 'option', onclick: () => { suchText = ''; x.los(); } }, h('span', { class: 'ico' }, x.ico), h('span', { class: 'txt' }, x.name, x.wo ? h('small', {}, x.wo) : null))) : [h('p', { class: 'hint' }, 'Nichts gefunden. Versuch ein anderes Wort.')])); };
  feld.onfocus = async () => { if (GESCHENKE || feld.holt) return; feld.holt = true; try { GESCHENKE = (await fetch('/api/geschenke').then(r => r.json())).geschenke; SUCHE = null; } catch {} }; feld.oninput = zeig; feld.onkeydown = e => { if (e.key === 'Enter') { const b = $('button', liste); if (b) b.click(); } if (e.key === 'Escape') { feld.value = ''; zeig(); } }; zeig();
  return h('div', { class: 'suche' }, feld, liste);
}
// ---------- Übersichtsseiten mit Kacheln ----------
async function schalten(id, label) { const r = await post('/api/aktion', { id, label }), d = await r.json().catch(() => ({})); toast(d.label || (r.ok ? '✓' : 'Hat nicht geklappt'), r.ok ? '' : 'warn'); }
function themenSeite(m, seite) {
  const T = THEMEN[seite], F = S.fensterSicht || {}, nm = k => (k.ansicht === 'f2' ? kamLang(2) : k.ansicht === 'f3' ? kamLang(3) : k.name), ic = k => (k.ansicht === 'f2' ? kam(2).ico : k.ansicht === 'f3' ? kam(3).ico : k.ico);
  m.append(h('h1', {}, T.titel), h('p', { class: 'hint' }, T.text));
  if (seite === 'hilfe') m.append(h('div', { class: 'card info', id: 'hilfe-discord' }, h('span', { style: 'flex:1' }, h('b', {}, '💬 Du hast eine Frage?'), h('br'), 'Auf unserem Discord bekommst du Hilfe.'), h('a', { class: 'b p', href: HILFE_DISCORD, target: '_blank', rel: 'noopener noreferrer' }, 'Discord öffnen')));
  for (const [name, liste] of T.gruppen) { const da = liste.filter(kachelDa); if (!da.length) continue; if (name) m.append(h('h2', {}, name));
    m.append(h('div', { class: 'themen' }, ...da.map(k => { const amp = seite === 'verbindungen' ? ampel(k.ziel[0]) : '';
      let schalter = null; const an = k.an ? S.vorne[k.an] !== false && !!S.vorne[k.an] : k.knopf ? !!F[k.knopf[1]] : null;
      if (an !== null) { schalter = h('button', { class: 'ea' + (an ? ' an' : ''), role: 'switch', 'aria-checked': String(an), 'aria-label': k.name, title: an ? 'Ausschalten' : 'Einschalten', onclick: async e => { e.stopPropagation(); if (k.an) { queueSave('vorne', k.an, !an); render(); } else await schalten(k.knopf[0], k.name); } }, an ? 'an' : 'aus'); }
      return h('div', { class: 'thema' + (amp ? ' ' + amp : '') }, h('button', { class: 'th-auf', onclick: () => (k.ansicht ? ansichtZu(k.ansicht, true) : go(k.ziel[0], k.ziel[1])) }, h('span', { class: 'ico' }, ic(k)), h('b', {}, nm(k)), h('small', {}, k.text)), schalter, amp ? h('i', { class: 'dot ' + amp, title: { ok: 'verbunden', warn: 'unvollständig', err: 'Problem', aus: 'aus' }[amp] }) : null); }))); }
}
function status(st) {
  const map = { verbunden: ['ok', 'verbunden'], verbinde: ['warn', 'verbinde …'], getrennt: ['err', 'getrennt'], fehler: ['err', 'Fehler'], aus: ['', 'aus'] };
  const [c, t] = map[st.status] || ['', st.status]; return h('span', { class: 'pill ' + c }, (st.namen || 'Lumia') + ': ' + t);
}
function render() {
  if (S.kanalNamen && !S.kanalNamen.length && page.id !== 'anleitung' && page.id !== 'sicherung') { page.id = 'anleitung'; renderNav(); toast('Trag zuerst deinen Namen ein, dann geht es hier weiter.', 'warn'); }
  const m = $('#main'); m.innerHTML = '';
  if (S.datenDauerhaft === false) m.append(h('div', { class: 'card warnbox' }, h('b', {}, '⚠ Einstellungen werden nicht dauerhaft gespeichert!'),
    h('p', {}, 'Der Container hat keinen Daten-Ordner. Bei jedem Update gehen alle Einstellungen verloren. In Unraid beim Container auf „Edit“ → „Add another Path, Port, Variable…“ → Config Type „Path“, Container Path ', h('code', {}, '/data'), ', Host Path ', h('code', {}, '/mnt/user/appdata/live-studio'), ' → Speichern. Danach einmal alles einstellen – ab dann bleibt es erhalten.')));
  if (!S.einrichtungFertig && anlSchritt !== null && page.id !== 'anleitung' && S.kanalNamen.length) m.append(h('div', { class: 'card info', id: 'einr-zurueck' }, h('span', { style: 'flex:1' }, '🧭 Du bist mitten in der Einrichtung (Schritt ' + (anlSchritt + 1) + ').'), h('button', { class: 'b p', onclick: () => go('anleitung') }, '← Zurück zur Einrichtung')));
  { const k = !MENUE.some(([id]) => id === page.id) && kachelZu(page.id, SCHEMA && (SCHEMA[page.id] || {}).bereich ? reiter(page.id) : null); if (k) m.append(h('p', { class: 'pfad' }, h('a', { href: '#' + k.seite, onclick: e => { e.preventDefault(); go(k.seite); } }, '← ' + THEMEN[k.seite].titel))); }
  if (THEMEN[page.id]) return themenSeite(m, page.id);
  ({ start, profile: profilePage, anlaesse: anlaessePage, programm: programmPage, lumia: lumiaPage, vorne: () => settingsPage('vorne'),
    ansicht: ansichtPage, galerie, ton: tonPage, hinten: () => settingsPage('hinten'),
    aktion: () => settingsPage('aktion'), test, quellen, mitmachen: mitmachenPage, spiele: spielePage, obs: obsPage, licht: lichtPage, geschenke: geschenkePage, sprache: sprachePage, dienste: dienstePage, render: renderPage, moderation: modPage, anleitung: anleitungPage, protokoll: protokollPage, deck: deckPage, stinger: stingerPage, film: filmPage, sicherung: sicherungPage, neu: neuPage, erzeugen: erzeugenPage }[page.id] || start)(m);
}
// ---------- Übersicht ----------
function start(m) {
  m.append(h('h1', {}, 'Übersicht'), h('p', { class: 'hint' }, 'Was ist verbunden, was läuft gerade? Rot oder gelb: antippen und einrichten.'));
  const q = S.quellenListe || [], zahl = (r, f) => q.filter(x => x.rolle === r && (!f || x.format === f)).length;
  const kachel = (id, ico, titel, text) => { const a = ampel(id); return h('button', { class: 'stand ' + a, title: text, onclick: () => go(id) }, h('i', { class: 'dot ' + a }), h('span', {}, h('b', {}, ico + ' ' + titel), h('small', {}, text))); };
  const L = S.status, O = S.obsStatus || {}, H = S.hue || {};
  m.append(h('div', { class: 'staende' },
    kachel('lumia', '🔌', 'Alarme (' + (L.namen || 'Lumia') + ')', ampel('lumia') === 'aus' ? 'Aus – ohne Quelle kommen keine TikTok-/Twitch-Ereignisse an.' : L.status === 'verbunden' ? 'Verbunden · ' + (L.ereignisse || 0) + ' Ereignisse seit dem Start' : (L.fehler || 'Nicht verbunden')),
    kachel('obs', '🎥', S.obs.app === 'streamlabs' ? 'Streamlabs' : 'OBS', !S.obs.an ? 'Aus – Szenenwechsel und Quellen schalten gehen nur mit OBS-Kopplung.' : O.status === 'verbunden' ? 'Verbunden · Szene „' + (O.aktuell || '?') + '“' : (O.fehler || 'Nicht verbunden')),
    kachel('licht', '💡', 'Licht (Hue)', !H.gekoppelt ? 'Noch nicht gekoppelt.' : !H.an ? 'Gekoppelt, aber aus.' : H.status === 'fehler' ? H.fehler : (H.lampen || []).length + ' Lampe(n) · ' + (H.live ? 'folgt dem Stream' : 'pausiert')),
    kachel('sprache', '🗣️', 'Sprachausgabe', !(S.tts && S.tts.schluessel) ? 'Kein ElevenLabs-Schlüssel – Danke-Stimme ist aus.' : S.tts.stimme ? 'Stimme: ' + (S.tts.stimmeName || S.tts.stimme) : 'Schlüssel da, aber keine Stimme gewählt.'),
    kachel('quellen', '🔗', 'Browserquellen', 'Vorne: ' + zahl('vorne', 'hoch') + ' hoch / ' + zahl('vorne', 'quer') + ' quer · Hinten: ' + zahl('hinten', 'hoch') + ' hoch / ' + zahl('hinten', 'quer') + ' quer · Tablet: ' + zahl('aktion'))));
  if (!S.einrichtungFertig) m.append(h('div', { class: 'card', id: 'einr-hinweis' }, h('b', {}, '🧭 Neu hier?'), h('p', { class: 'hint' }, 'Die geführte Einrichtung geht mit dir Schritt für Schritt durch: Programme und Plugins, OBS, Alarme und Chat, Browserquellen, Kameras und Tablet.'), h('div', { class: 'row' }, h('button', { class: 'b p', onclick: () => go('anleitung') }, 'Einrichtung starten'), h('button', { class: 'b', onclick: async () => { await post('/api/einrichtung', { fertig: true }); S.einrichtungFertig = true; render(); } }, 'Brauche ich nicht'))));
  m.append(regieKarte()); startklarKarte(m);
  // Was läuft gerade (ersetzt den alten Modus): Schnellwahl nach Kategorien
  m.append(h('h2', {}, 'Hintergründe & Spiele'));
  for (const k of [...(S.kategorien || []), { id: null, name: 'Sonstiges', ico: '✨' }]) {
    const eintraege = (S.spiele || []).filter(g => !lookZu(g.id) && (k.id === null ? !(S.kategorien || []).some(x => x.id === g.kategorie) : g.kategorie === k.id));
    if (!eintraege.length) continue;
    m.append(h('div', { class: 'row' }, h('span', { class: 'hint', style: 'min-width:9em' }, (k.ico || '') + ' ' + k.name),
      ...eintraege.map(g => h('button', { class: 'b' + (S.spiel === g.id ? ' p' : ''), onclick: async () => {
        const r = await post('/api/modus', { modus: 'zocken', spiel: g.id }); const d = await r.json().catch(() => ({})); S.spiel = g.id; render();
        if (d.obs) toast(String(d.obs).startsWith('OK:') ? 'OBS-Szene: ' + d.obs.slice(3) : d.obs, String(d.obs).startsWith('OK:') ? '' : 'warn'); } }, g.name))));
  }
  // Fenster & Kameras wie am Tablet
  const F = S.fensterSicht || {};
  const fk = [['fenster', 1, '🪟 Spielfenster'], ['fenster2', 2, kam(2).ico + ' ' + kam(2).name], ['fenster3', 3, kam(3).ico + ' ' + kam(3).name]];
  fk.push(['monitor', 'monitor', '📺 Monitor: Unterstützer'], ['monitor-drucker', 'monitor-drucker', '📺 Monitor: ' + kam(2).name]);
  if (F.logoMoeglich) fk.push(['logo', 'logo', '🏷️ Logo']);
  fk.push(['chat', 'chat', '💬 Chat']); if (F.streamprintMoeglich) fk.push(['streamprint', 'streamprint', '🧾 Bondrucker']); fk.push(['glas', 'glas', '🫙 Danke-Glas'], ['top', 'top', '🏆 Top 3'], ['discord', 'discord', '🎧 Discord']);
  for (const [a, l] of [['werbung', '📢 Werbekarte'], ['werbequelle', '🪧 Werbe-Fenster']]) for (const [f, n] of [['hoch', 'hochkant'], ['quer', 'quer']]) if (F[a + ':' + f + ':da']) fk.push([a + ':' + f, a + ':' + f, l + ' ' + n]);
  if (F.lichtMoeglich) fk.push(['licht', 'licht', '💡 Licht folgt dem Stream']);
  fk.push(['ruhe', 'ruhe', '🎮 Ruhe beim Zocken']); if (F.szeneMitMoeglich) fk.push(['obsszene', 'szeneMit', '🎬 OBS-Szene wechselt mit']);
  fk.push(['ziel', 'ziel', '🎯 Tagesziel']);
  if (F.diensteMoeglich) fk.push(['dienste', 'dienstePause', '🧠 Server-Dienste pausiert']);
  m.append(h('h2', {}, 'Kameras & Fenster'), h('div', { class: 'row' }, ...fk.map(([id, k, l]) => h('button', { class: 'b schalter' + (F[k] ? ' an' : ''), onclick: async () => {
    const r = await post('/api/aktion', { id, label: l }); const d = await r.json().catch(() => ({})); if (d.label) toast(d.label); } }, l, h('small', {}, F[k] ? 'an' : 'aus')))),
    h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Leeren:'), ...[['monitor:leeren', '📺 Unterstützer-Monitor'], ['bon:leeren', '🧾 Bondrucker'], ['glas:leeren', '🫙 Danke-Glas']].map(([id, l]) => h('button', { class: 'b', onclick: async () => { if (!confirm(l + ' wirklich leeren?')) return; const r = await post('/api/aktion', { id }); const d = await r.json().catch(() => ({})); toast(d.label || 'Geleert'); } }, l))),
    ...[[1, '🪟 Im Spielfenster'], [2, kam(2).ico + ' Im Fenster „' + kam(2).name + '“'], [3, kam(3).ico + ' Im Fenster „' + kam(3).name + '“']].map(([nr, l]) => [nr, l, (F.quellen || {})[nr] || []]).filter(x => x[2].length).map(([nr, l, q]) => h('div', { class: 'row quellwahl' }, h('b', { style: 'min-width:190px' }, l),
      ...[...q, ...(q.length > 1 && q.some(x => !x.an && !x.fehlt) ? [{ name: '', text: 'Alle zeigen' }] : [])].map(x => h('button', { class: 'b schalter' + (x.an ? ' an' : ''), onclick: async () => { const r = await post('/api/aktion', { id: 'quelle', fenster: nr, name: x.name }); const d = await r.json().catch(() => ({})); toast(d.label || d.fehler || 'Das hat nicht geklappt', r.ok ? '' : 'err'); } }, x.text || x.name, x.text ? null : h('small', {}, x.fehlt ? 'nicht in OBS' : x.an ? 'zu sehen' : 'aus'))))),
    h('p', { class: 'hint' }, 'Welche OBS-Quelle zu welchem Fenster mitgeschaltet wird, stellst du unter ', h('a', { href: '#obs', onclick: e => { e.preventDefault(); go('obs'); } }, 'OBS & Fenster-Quellen'), ' ein.'));
  {
    const PFN = { tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube' }, zz = n => Math.round(n || 0).toLocaleString('de-DE'), zBox = h('div', {});
    const zLaden = () => fetch('/api/ziel').then(r => r.json()).then(i => zBox.replaceChildren(...(i.an ? [] : [h('p', { class: 'hint' }, 'Tagesziel ist aus.')]), ...[['hoch', 'Hochkant'], ['quer', 'Quer']].flatMap(([f, l]) => i[f].liste.map((z, nr) => h('div', { class: 'row', style: 'margin-bottom:8px' }, h('b', { style: 'min-width:90px' }, nr ? '' : l),
      h('span', {}, (PFN[z.plattform] ? PFN[z.plattform] + ' · ' : '') + zz(z.wert) + ' / ' + zz(z.ziel) + ' ' + z.einheit + (z.stufe ? ' · Stufe ' + (z.stufe + 1) : '')), h('button', { class: 'b', onclick: async () => { await post('/api/ziel', { aktion: 'plus', format: f, nr }); zLaden(); } }, '+10 % (Test)')))))).catch(() => {}); zLaden();
    m.append(h('h2', {}, 'Tagesziel'), zBox, h('div', { class: 'row' },
      h('button', { class: 'b', onclick: async () => { if (!confirm('Alle Tagesziele auf 0 zurücksetzen?')) return; await post('/api/ziel', { aktion: 'reset' }); zLaden(); toast('Tagesziel zurückgesetzt'); } }, '↺ Zurücksetzen')),
      h('p', { class: 'hint' }, 'Was gezählt wird, Zielwert und Texte stellst du unter Einblendungen → „Tagesziel“ ein. Nach einer längeren Pause (neuer Stream) beginnt es automatisch wieder bei 0.'));
  }
  m.append(h('h2', {}, 'Ansagen'), h('div', { class: 'row' }, ...[['szene:start', '⏳ Startet gleich'], ['szene:gleich', '⏱️ Gleich weiter'], ['szene:ende', '👋 Ende'], ['abspann', '🏆 Abspann'], ['top:zeigen', '🥇 Top 3 einmal zeigen'], ['szene:aus', '✖️ Ansage weg'], ['likes', '💗 Like-Fontäne']]
    .map(([id, l]) => h('button', { class: 'b' + ((S.ansage || {}).id && id === 'szene:' + S.ansage.id ? ' an' : ''), onclick: () => tun(id, l) }, l))));
  m.append(h('h2', {}, 'Effekte'), h('div', { class: 'row' }, ...[['effekt:schnee', '❄️ Schnee'], ['effekt:konfetti', '🎊 Konfetti'], ['effekt:herzen', '💗 Herzen'], ['effekt:sterne', '✨ Sterne'], ['effekt:disco', '🪩 Disco'], ['effekt:feuerwerk', '🎆 Feuerwerk'], ['effekt:aus', '⏹️ Effekt stoppen']].filter(([id]) => !istZu(id))
    .map(([id, l]) => h('button', { class: 'b', onclick: async () => { const r = await post('/api/aktion', { id, label: l }); const d = await r.json().catch(() => ({})); toast(d.label || l); } }, l))),
    h('p', { class: 'hint' }, 'Welche Geschenke einen Effekt auslösen, stellst du unter Mitmachen & Effekte → „Geschenk-Effekte“ ein.'));
  m.append(h('h2', {}, 'Letzte Ereignisse'), h('div', { class: 'card log', id: 'log' }, ...(S.log || []).map(logLine)));
}
const logLine = e => h('div', {}, new Date(e.at).toLocaleTimeString('de-DE') + ' · ' + ({ alert: '🎁', aktion: '👆', modus: '🎮', fehler: '⚠️' }[e.art] || '') + ' ' + (e.alert || '') + ' ' + (e.text || '') + (e.quelle ? ' (' + e.quelle + ')' : ''));
// ---------- Render-Server (OBS auf Unraid rechnet die Browserquellen, NDI zum Stream-PC) ----------
async function renderPage(m) {
  const R = await fetch('/api/render').then(r => r.json()).catch(() => ({ formate: [] }));
  const host = h('input', { type: 'text', value: R.host || '', placeholder: 'z. B. 192.168.1.20 (eigene IP des Containers bei br0)' });
  const port = h('input', { type: 'number', value: R.port || 4455 });
  const pw = h('input', { type: 'password', placeholder: R.passwort ? '•••••••• (gespeichert – nur zum Ändern ausfüllen)' : 'wie in der Unraid-Vorlage „OBS-WebSocket-Passwort“' });
  const url = h('input', { type: 'text', value: R.url || '', placeholder: R.basis + ' (leer = diese Adresse)' });
  const fps = h('input', { type: 'number', min: 0, max: 60, value: R.fps || 0 });
  const NAMEN = { 'vorne-hoch': 'Animationen hochkant (TikTok)', 'hinten-hoch': 'Hintergrund hochkant', 'vorne-quer': 'Animationen quer (Twitch)', 'hinten-quer': 'Hintergrund quer' };
  const boxen = Object.keys(NAMEN).map(f => { const c = h('input', { type: 'checkbox', value: f, ...((R.formate || []).includes(f) ? { checked: '' } : {}) }); return [f, c]; });
  const ausgabe = h('div', { class: 'card log', style: 'display:none' });
  const modus = h('select', {}, h('option', { value: 'srt', ...(R.modus === 'srt' ? { selected: '' } : {}) }, 'SRT über die Grafikkarte (empfohlen – entlastet den Server-Prozessor)'),
    h('option', { value: 'ndi', ...(R.modus !== 'srt' ? { selected: '' } : {}) }, 'NDI (braucht viel Prozessor auf dem Server)'));
  const ziel = h('input', { type: 'text', value: R.ziel || '', placeholder: 'leer = Adresse des OBS am PC (wie unter „OBS & Fenster-Quellen“)' });
  const srtPort = h('input', { type: 'number', value: R.srtPort || 9710 });
  const kbps = h('input', { type: 'number', min: 5000, max: 120000, step: 1000, value: R.kbps || 40000 });
  const codec = h('select', {}, ...[['hevc', 'HEVC (H.265) – bessere Qualität'], ['h264', 'H.264 – falls HEVC nicht geht']].map(([v, l]) => h('option', { value: v, ...(R.codec === v ? { selected: '' } : {}) }, l)));
  const latenz = h('input', { type: 'number', min: 120, max: 3000, step: 50, value: R.latenzMs || 600 });
  const srtBox = h('div', {}, field('SRT-Port (UDP)', srtPort), field('Puffer (ms) – höher = ruhiger, aber später', latenz), field('Bitrate (kbit/s)', kbps), field('Codec', codec));
  const sichtbar = () => { srtBox.style.display = modus.value === 'srt' ? '' : 'none'; };
  modus.onchange = sichtbar; sichtbar();
  const zeige = (r, titel) => { ausgabe.style.display = ''; ausgabe.innerHTML = ''; ausgabe.append(h('div', {}, r.ok ? '✓ ' + titel : '⚠️ ' + r.fehler), ...(r.log || []).map(l => h('div', { class: l.startsWith('⚠') ? 'warntext' : '' }, l)),
    ...(r.bilder || []).map(b => h('div', { style: 'display:inline-block;margin:10px 10px 0 0;vertical-align:top' }, h('div', { class: 'hint' }, b.titel), h('img', { src: b.daten, alt: b.titel, style: 'max-width:240px;max-height:240px;border:1px solid #666;background:#444' }))));
    ausgabe.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(r.ok ? titel : r.fehler, r.ok && !(r.log || []).some(l => l.startsWith('⚠')) ? '' : 'warn'); };
  // Knopf mit sichtbarem Ablauf: sperrt sich, zeigt „läuft“, und meldet auch Verbindungsfehler
  const ablauf = (daten, titel, vorher) => async e => { const b = e.currentTarget, t = b.textContent; b.disabled = true; b.textContent = '⏳ läuft …';
    try { if (vorher) await vorher(); const a = await post('/api/render/empfang', daten); zeige(await a.json().catch(() => ({ ok: false, fehler: 'Micha’s Saugut Live antwortet nicht richtig (Code ' + a.status + ')' })), titel); }
    catch (x) { zeige({ ok: false, fehler: 'Micha’s Saugut Live nicht erreichbar: ' + x.message }); } finally { b.disabled = false; b.textContent = t; } };
  const speichern = () => post('/api/render', { host: host.value, port: port.value, passwort: pw.value, url: url.value, fps: fps.value, formate: boxen.filter(([, c]) => c.checked).map(([f]) => f),
    modus: modus.value, ziel: ziel.value, srtPort: srtPort.value, latenzMs: latenz.value, kbps: kbps.value, codec: codec.value });
  m.append(h('h1', {}, 'Render-Server'),
    h('p', { class: 'hint' }, 'Statt dass OBS auf deinem PC die Animationen und den Hintergrund berechnet, macht das ein unsichtbares OBS auf dem Unraid-Server (Container „live-studio-renderer“). Es schickt das fertige Bild mit Durchsichtigkeit und Ton per NDI an dein OBS. Dein PC zeigt es nur noch an – das entlastet ihn, wenn ein Spiel die Grafikkarte auslastet.'),
    h('div', { class: 'card' },
      field('Adresse des Render-Servers', host), field('OBS-WebSocket-Port', port), field('Passwort', pw),
      field('Adresse von Micha’s Saugut Live (aus Sicht des Render-Servers)', url),
      field('Bilder pro Sekunde (0 = automatisch wie OBS am PC)', fps),
      field('Übertragung', modus), srtBox,
      h('div', {}, h('b', {}, 'Welche Bilder?'), ...boxen.map(([f, c]) => h('label', { class: 'row' }, c, ' ' + NAMEN[f] + ' → NDI „Live-Studio ' + f.replace('-', ' ') + '“'))),
      h('p', { class: 'hint' }, 'NDI: nur anhaken, was du wirklich nutzt – jedes Bild braucht etwa 120–150 Mbit/s und viel Prozessor. SRT: alle vier Bilder gehen zusammen in einem Stream, die Grafikkarte verpackt.'),
      h('div', { class: 'row' },
        h('button', { class: 'b', onclick: async () => { await speichern(); pw.value = ''; toast('✓ Gespeichert'); } }, 'Speichern'),
        h('button', { class: 'b p', onclick: async () => { await speichern(); pw.value = ''; ausgabe.style.display = ''; ausgabe.textContent = 'richte ein …';
          zeige(await post('/api/render/einrichten', {}).then(x => x.json()), 'Render-Server eingerichtet'); } }, 'Render-Server einrichten'),
        h('button', { class: 'b', onclick: async () => { const r = await post('/api/render/neuladen', {}).then(x => x.json()); toast(r.ok ? 'Quellen im Render-Server neu geladen' : r.fehler, r.ok ? '' : 'warn'); } }, '↻ Quellen neu laden'),
        h('button', { class: 'b', onclick: async () => { if (!confirm('Render-Server (OBS auf Unraid) neu starten? Das NDI-Bild ist dabei ca. 20 Sekunden weg.')) return;
          const r = await post('/api/render/neustart', {}).then(x => x.json()); toast(r.ok ? 'Render-Server startet neu (ca. 20 s)' : r.fehler, r.ok ? '' : 'warn'); } }, '⟳ Render-Server neu starten'))),
    ausgabe,
    h('h2', {}, 'Empfang am PC bei SRT'),
    h('div', { class: 'card' },
      h('p', {}, '1. In deinem OBS am PC zwei kostenlose Plugins installieren (beide von exeldro, obsproject.com → Plugins): „Shaderfilter“ (obs-shaderfilter) und „Source Clone“. Danach OBS neu starten.'),
      h('p', {}, '2. „Empfang einrichten“ legt in deinem OBS die Szene „Live-Studio Empfang“ an: eine Medienquelle, die den Stream empfängt, und vier Quellen „LS vorne-hoch“, „LS hinten-hoch“, „LS vorne-quer“, „LS hinten-quer“ (gleiche Größe wie bisher, mit Durchsichtigkeit).'),
      h('p', {}, '„… in meine Szenen einsetzen“ ersetzt danach deine sichtbaren Live-Studio-Browserquellen durch die vom Server (gleiche Lage, Größe und Ebene), auch in der Hochkant-Leinwand von Restream Vertical oder Aitum Vertical. Die Browserquellen werden nur ausgeblendet, und nur wenn wirklich ein Bild ankommt.'),
      h('p', {}, '3. „NDI-Quellen ersetzen“ setzt in allen Szenen (auch Hochkant) die passende LS-Quelle an die Stelle der NDI-Quelle und blendet NDI nur aus – zurück geht jederzeit mit „Zurück zu NDI“.'),
      h('p', { class: 'hint' }, 'Dein OBS wählt sich beim Render-Server ein und verbindet sich nach einem Abbruch selbst neu. Reihenfolge egal – beide Knöpfe dürfen jederzeit wiederholt werden.'),
      h('div', { class: 'row' },
        h('button', { class: 'b p', onclick: ablauf({ umstellen: 'einsetzen' }, 'Empfang eingerichtet und in deine Szenen eingesetzt', speichern) }, 'Empfang einrichten + in meine Szenen einsetzen'),
        h('button', { class: 'b', onclick: ablauf({ nurTauschen: true, richtung: 'browser' }, 'Zurück zu den Browserquellen') }, 'Zurück zu Browserquellen'),
        h('button', { class: 'b', onclick: ablauf({}, 'Empfang am PC eingerichtet', speichern) }, 'Nur Empfang einrichten'),
        h('button', { class: 'b', onclick: ablauf({ umstellen: true }, 'Empfang eingerichtet und NDI-Quellen ersetzt', speichern) }, 'Empfang einrichten + NDI-Quellen ersetzen'),
        h('button', { class: 'b', onclick: ablauf({ nurTauschen: true, richtung: 'ndi' }, 'Zurück zu NDI') }, 'Zurück zu NDI'),
        h('button', { class: 'b', onclick: ablauf({ pruefen: true }, 'Prüfung fertig') }, '🔍 Bild & Ton prüfen')),
      h('p', { class: 'hint' }, 'Mischbetrieb: Animationen sofort am PC (Browserquelle, keine Verzögerung bei Alarmen und Knöpfen), nur der Hintergrund kommt vom Server. Dafür oben „Animationen hochkant/quer“ abhaken und „Render-Server einrichten“ drücken – der Ton der Animationen kommt dann vom PC.'),
      h('div', { class: 'row' },
        h('button', { class: 'b p', onclick: ablauf({ vorneLokal: true }, 'Animationen laufen jetzt direkt am PC') }, 'Animationen direkt am PC'),
        h('button', { class: 'b', onclick: ablauf({ vorneLokal: false }, 'Animationen kommen wieder vom Server') }, 'Animationen wieder vom Server'))),
    h('h2', {}, 'In deinem OBS (Stream-PC) bei NDI'),
    h('div', { class: 'card' }, ...[
      '1. Plugin „DistroAV“ installieren (kostenlos, github.com/DistroAV/DistroAV) – es bringt die NDI-Laufzeit mit.',
      '2. Server und PC sind in verschiedenen Netzen: „NDI Access Manager“ (aus den kostenlosen NDI Tools) öffnen → Remote Sources → die Adresse des Render-Servers eintragen.',
      '3. In jeder Szene die Live-Studio-Browserquelle ausblenden und an derselben Stelle eine Quelle „NDI™ Source“ mit dem passenden Namen „… (Live-Studio vorne hoch)“ usw. hinzufügen (gleiche Größe, gleiche Ebene).',
      '4. Ton: Die NDI-Quelle bringt den Ton mit – die alten Browserquellen ausgeblendet lassen, sonst kommt er doppelt.',
      '5. Zurück jederzeit: NDI-Quelle aus-, Browserquelle einblenden.'].map(t => h('p', {}, t))));
}
// ---------- Server-Dienste: während des Streams anhalten ----------
let DIENSTE = null;
fetch('/api/dienste').then(r => r.json()).then(d => { DIENSTE = d; if (S) renderNavRuhig(); }).catch(() => {});
function dienstePage(m) {
  const D = DIENSTE || { einstellungen: {}, liste: [] }, E = D.einstellungen || {};
  const an = h('input', { type: 'checkbox', ...(E.an ? { checked: '' } : {}) });
  const docker = h('input', { type: 'text', value: E.docker || '/var/run/docker.sock' });
  const ausl = h('select', {}, ...[['stream', 'Automatisch, wenn OBS streamt'], ['stream+vcam', 'Automatisch, wenn OBS streamt oder die virtuelle Kamera läuft (TikTok LIVE Studio)'], ['hand', 'Nur per Knopf']]
    .map(([v, l]) => h('option', { value: v, ...(E.ausloeser === v ? { selected: '' } : {}) }, l)));
  const auch = h('textarea', { rows: 3 }, (E.auch || []).join('\n'));
  const nie = h('textarea', { rows: 2 }, (E.nie || []).join('\n'));
  const zur = h('input', { type: 'number', min: 0, max: 120, value: E.zurueckMin ?? 2 });
  const speichern = async () => { const r = await post('/api/dienste', { an: an.checked, docker: docker.value, ausloeser: ausl.value, auch: auch.value, nie: nie.value, zurueckMin: zur.value });
    DIENSTE = await r.json(); toast('✓ Gespeichert'); renderNav(); render(); };
  m.append(h('h1', {}, 'Server-Dienste (Stream-Pause)'),
    h('p', { class: 'hint' }, 'Während du streamst, werden Dienste auf dem Server gestoppt, die die Grafikkarte nutzen (z. B. Ollama), und solche, deren Name ein Wort aus der Liste enthält (Mail-Sortierer, Protokoll …). Nach dem Stream startet Micha’s Saugut Live genau diese wieder. Micha’s Saugut Live selbst wird nie gestoppt.'),
    h('div', { class: 'card' },
      h('label', { class: 'row' }, an, ' Stream-Pause einschalten'),
      field('Wann anhalten', ausl),
      field('Nach dem Stream wieder starten nach … Minuten', zur),
      field('Zusätzlich stoppen: Container, deren Name eines dieser Wörter enthält (je Zeile eins)', auch),
      field('Nie stoppen (genaue Container-Namen, je Zeile einer)', nie),
      field('Docker-Zugang', docker),
      h('p', { class: 'hint' }, 'In Unraid beim Live-Studio-Container einen Pfad hinzufügen: Container-Pfad und Host-Pfad je /var/run/docker.sock. Micha’s Saugut Live nutzt ihn nur zum Auflisten, Stoppen und Starten.'),
      h('div', { class: 'row' }, h('button', { class: 'b p', onclick: speichern }, 'Speichern'))),
    h('h2', {}, 'Status'),
    h('div', { class: 'card' },
      h('p', {}, !E.an ? 'Aus.' : D.status === 'verbunden' ? (D.pause ? '⏸️ Dienste sind angehalten' + (D.zurueckUm ? ' – starten wieder um ' + new Date(D.zurueckUm).toLocaleTimeString('de-DE') : '') + '.' : '▶️ Dienste laufen normal.') + (D.obsLive ? ' OBS ist live.' : '') : '⚠️ ' + (D.fehler || 'Docker nicht erreichbar')),
      h('div', { class: 'row' },
        h('button', { class: 'b', onclick: async () => { const r = await post('/api/aktion', { id: 'dienste', an: true }); toast((await r.json()).label); } }, '⏸️ Jetzt anhalten'),
        h('button', { class: 'b', onclick: async () => { const r = await post('/api/aktion', { id: 'dienste', an: false }); toast((await r.json()).label); } }, '▶️ Wieder starten'),
        h('button', { class: 'b', onclick: async () => { DIENSTE = await fetch('/api/dienste').then(r => r.json()); render(); } }, '↻ Neu einlesen')),
      ...(D.liste || []).filter(c => c.stoppen || c.vonUns).map(c => h('div', {}, (c.laeuft ? '🟢 ' : '⚪ ') + c.name + ' · ' + [c.gpu && 'nutzt die Grafikkarte', c.wort && 'Name in der Liste', c.vonUns && 'von Micha’s Saugut Live gestoppt'].filter(Boolean).join(', '))),
      (D.liste || []).some(c => c.stoppen) || !E.an ? '' : h('p', { class: 'hint' }, 'Kein passender Container gefunden.')));
}
// ---------- Sprachausgabe (ElevenLabs) ----------
function sprachePage(m) {
  const T = S.tts || {};
  m.append(h('h1', {}, 'Sprachausgabe: Stimme'), h('p', { class: 'hint' }, 'Bei Geschenken, Follows, Subs, Bits und Raids sagt eine Stimme „Danke …“ mit dem Namen. Die Stimme kommt von deinem ElevenLabs-Konto. Der Schlüssel bleibt nur auf deinem Gerät. Die Texte stellst du unter „Alarme & Danke → Danke-Stimme: Texte“ ein und schaltest sie dort an.'));
  const key = h('input', { type: 'password', placeholder: T.schluessel ? '•••••••• (gespeichert – nur zum Ändern ausfüllen)' : 'API-Schlüssel aus ElevenLabs (Profil → API Keys)' });
  const stimme = h('select', {}, h('option', { value: T.stimme || '' }, T.stimme ? (T.stimmeName || T.stimme) : '– erst Stimmen laden –'));
  const modell = h('select', {}, ...[['eleven_multilingual_v2', 'Multilingual v2 (beste Qualität)'], ['eleven_flash_v2_5', 'Flash v2.5 (schnell, günstig)'], ['eleven_turbo_v2_5', 'Turbo v2.5']]
    .map(([v, l]) => h('option', { value: v, ...(T.modell === v ? { selected: '' } : {}) }, l)));
  const stabil = h('input', { type: 'range', min: 0, max: 100, value: T.stabil ?? 50 }), aehnlich = h('input', { type: 'range', min: 0, max: 100, value: T.aehnlich ?? 75 });
  const info = h('span', { class: 'hint' }, '');
  const probe = h('audio', { controls: '', style: 'width:100%;margin-top:8px' });
  const probeInfo = h('span', { class: 'hint' }, ''), lokal = h('input', { type: 'checkbox', onchange: e => post('/api/tts/einstellungen', { lokal: e.target.checked }) }); lokal.checked = T.lokal !== false;
  const testText = h('input', { type: 'text', value: 'Danke Sandra für 5 Rosen! Schön, dass du da bist!' });
  const speichern = () => post('/api/tts/einstellungen', { schluessel: key.value, stimme: stimme.value, stimmeName: stimme.selectedOptions[0] ? stimme.selectedOptions[0].textContent : '', modell: modell.value, stabil: stabil.value, aehnlich: aehnlich.value });
  const laden = async () => { info.textContent = 'lädt …'; if (key.value) await speichern();
    const r = await fetch('/api/tts/stimmen'); const d = await r.json();
    if (!r.ok) { info.textContent = d.fehler || 'Fehler'; return; }
    stimme.innerHTML = ''; d.stimmen.forEach(v => stimme.append(h('option', { value: v.id, ...(v.id === T.stimme ? { selected: '' } : {}) }, v.name + (v.sprache ? ' · ' + v.sprache : '') + (v.art ? ' (' + v.art + ')' : ''))));
    info.textContent = d.stimmen.length + ' Stimmen geladen'; };
  m.append(h('div', { class: 'card' },
    field('ElevenLabs-Schlüssel', key), h('div', { class: 'row' }, h('button', { class: 'b', onclick: laden }, 'Stimmen laden'), info),
    field('Stimme', stimme),
    field('… oder Stimmen-ID von Hand (aus ElevenLabs → Voices → „ID kopieren“)', h('input', { type: 'text', placeholder: 'z. B. 21m00Tcm4TlvDq8ikWAM', oninput: e => { const v = e.target.value.trim(); if (!v) return; let o = [...stimme.options].find(x => x.value === v); if (!o) { o = h('option', { value: v }, 'Eigene ID: ' + v); stimme.append(o); } stimme.value = v; } })),
    field('Modell', modell), field('Stabilität (links = lebendiger)', stabil), field('Ähnlichkeit zur Stimme', aehnlich),
    h('div', { class: 'row', style: 'margin-top:12px' },
      h('button', { class: 'b p', onclick: async () => { await speichern(); key.value = ''; info.textContent = 'gespeichert'; S = await fetch('/api/settings').then(r => r.json()); } }, 'Speichern'),
      T.schluessel ? h('button', { class: 'b', onclick: async () => { if (confirm('Schlüssel löschen?')) { await post('/api/tts/einstellungen', { schluesselLoeschen: true }); await reload(); } } }, 'Schlüssel löschen') : null)),
    h('div', { class: 'card' }, h('b', {}, 'Probe'), field('Text', testText),
      h('div', { class: 'row' }, ...[['gut', '▶ ElevenLabs-Stimme'], ['lokal', '▶ Kostenlose Stimme']].map(([art, l]) => h('button', { class: 'b', onclick: async () => { await speichern(); key.value = ''; probeInfo.textContent = 'erzeugt …';
        const r = await post('/api/tts', { text: testText.value, art }); const d = await r.json();
        if (!r.ok) { probeInfo.textContent = d.fehler || 'Fehler'; return; } probeInfo.textContent = d.notfall ? 'Notfall-Stimme spricht' + (d.fehler ? ': ' + d.fehler : '') : d.stimme === 'lokal' ? 'kostenlose Stimme' : 'ElevenLabs'; probe.src = d.url; probe.play(); } }, l)), probeInfo), probe),
    h('div', { class: 'card' }, h('b', {}, 'Kostenlose Stimme (läuft ohne Internet)'),
      h('p', { class: 'hint' }, T.lokalDa ? 'Spricht die kleinen Like-Stufen und springt automatisch ein, wenn ElevenLabs ausfällt oder das Guthaben leer ist.' : 'Ist in dieser Installation nicht enthalten. Bitte das neueste Update laden.'),
      field('Kostenlose Stimme benutzen', lokal)),
    h('p', { class: 'hint' }, 'Kosten: ElevenLabs rechnet nach Zeichen ab. Gleiche Sätze (z. B. „Danke fürs Folgen, Anna!“) werden zwischengespeichert und nicht erneut berechnet.'));
}
// ---------- Lumia ----------
// Welche Quelle passt je Plattform am besten zu dem, was eingerichtet ist? → [Quelle, Grund]
function empfehlung(pf) {
  const lumia = !!(S.lumia.an && S.lumia.host && S.lumia.schluessel), win = !!(S.programm && S.programm.an), da = id => (S.status.quellen || []).some(x => x.id === id && x.status === 'verbunden');
  if (pf === 'tiktok') return lumia ? ['lumia', 'Lumia ist bei dir eingerichtet und meldet mehr als TikFinity, zum Beispiel auch Schatzkiste und Superfan.'] : win ? ['tikfinity', 'Braucht nur die TikFinity-App auf diesem PC, kein weiteres Programm.'] : ['lumia', 'TikFinity lässt sich laut Anbieter nur vom selben PC aus abfragen. Dein Programm läuft auf einem Server.'];
  if (pf === 'twitch' && S.alarmquellen.twitchLesen) return ['direkt', 'Du bist bei Twitch angemeldet. Alarme und Chat kommen dann ohne Umweg von Twitch selbst, es muss kein weiteres Programm laufen.'];
  if (lumia && !(da('streamerbot') && !da('lumia'))) return ['lumia', pf === 'youtube' ? 'Lumia ist bei dir eingerichtet. Bei Streamer.bot teilen sich alle Nutzer ein Tageskontingent für YouTube, ist es leer, kommt bis zum nächsten Tag nichts mehr.' : 'Lumia ist bei dir eingerichtet. ' + (S.alarmquellen.twitchDa ? 'Für „Direkt von Twitch“ fehlt deiner Anmeldung noch die Leseerlaubnis.' : '„Direkt von Twitch“ geht, sobald du unter „Moderation“ bei Twitch angemeldet bist.')];
  return ['streamerbot', lumia ? 'Streamer.bot ist gerade verbunden, Lumia nicht.' : 'Kostenlos und ohne Lumia nutzbar.'];
}
const rat = pf => { const [q, grund] = empfehlung(pf); return h('p', { class: 'hint', 'data-rat': pf, 'data-quelle': q }, '★ ' + grund); };
function lumiaPage(m) {
  const L = S.lumia;
  const Q = S.alarmquellen, wahl = { ...Q.wahl }, NAME = { lumia: 'Lumia Stream', direkt: 'Direkt von Twitch (ohne Zusatzprogramm)', streamerbot: 'Streamer.bot (kostenlos)', tikfinity: 'TikFinity (Desktop-App)' };
  const auswahl = (pf, liste) => h('select', { 'data-pf': pf, onchange: e => { wahl[pf] = e.target.value; zeigen(); } }, ...liste.map(x => { const p = h('option', { value: x }, NAME[x] + (empfehlung(pf)[0] === x ? ' ★ empfohlen' : '')); if (wahl[pf] === x) p.selected = true; return p; }));
  const ein = (art, wert, mehr) => h('input', { type: art, value: wert, ...mehr }), sbH = ein('text', Q.streamerbot.host), sbP = ein('number', Q.streamerbot.port), sbW = ein('password', '', { autocomplete: 'off', placeholder: Q.streamerbot.passwort ? '•••••••• (gespeichert)' : 'nur wenn in Streamer.bot eingeschaltet' }), tfH = ein('text', Q.tikfinity.host), tfP = ein('number', Q.tikfinity.port);
  const kSb = h('div', { class: 'card' }, h('b', {}, 'Streamer.bot (Twitch und YouTube)'), h('ol', {}, h('li', {}, 'Streamer.bot auf dem Stream-PC installieren und dort Twitch bzw. YouTube anmelden.'), h('li', {}, 'In Streamer.bot unter „Servers/Clients“ → „WebSocket Server“ den Server starten und „Auto Start“ anhaken.'), h('li', {}, 'Läuft Micha’s Saugut Live auf einem anderen Rechner (z. B. einem Server): dort als Adresse 0.0.0.0 eintragen, ein Passwort setzen und hier die IP des Stream-PCs eintragen.')), field('Adresse', sbH), field('Port', sbP), field('Passwort', sbW));
  const kTf = h('div', { class: 'card' }, h('b', {}, 'TikFinity (TikTok)'), h('ol', {}, h('li', {}, 'Die TikFinity-Desktop-App auf dem Stream-PC installieren und mit deinem TikTok-Namen verbinden.'), h('li', {}, 'Die App muss während des Streams laufen. Sie gibt Alarme und Chat nur auf demselben PC weiter.')), h('p', { class: 'hint' }, S.programm && S.programm.an ? 'Passt für diese Windows-Fassung ohne weitere Einstellung.' : 'Achtung: Micha’s Saugut Live läuft hier auf dem Server. TikFinity ist laut Anbieter nur vom selben PC aus erreichbar – das klappt mit der Windows-Fassung von Micha’s Saugut Live.'), field('Adresse', tfH), field('Port', tfP));
  const kTd = h('div', { class: 'card', id: 'k-direkt' }, h('b', {}, 'Direkt von Twitch'), Q.twitchLesen ? h('p', {}, h('span', { class: 'pill ok' }, '✓ Anmeldung passt')) : h('p', { class: 'warntext' }, Q.twitchDa ? 'Deiner Anmeldung fehlt noch die Leseerlaubnis. Öffne „Moderation“ und drücke bei Twitch einmal „Trennen“, dann „Verbinden“.' : 'Du bist noch nicht bei Twitch angemeldet. Das geht einmalig unter „Moderation“.'),
    h('p', { class: 'hint' }, 'Bringt Follower, Abos, Geschenk-Abos, Bits, Raids, Kanalpunkte, Hype Train, Chat und Zuschauerzahl. Die Twitch-Alarme aus Lumia werden dann nicht mehr beachtet, doppelt kommt nichts.'), Q.twitchLesen ? null : h('button', { class: 'b', onclick: () => go('moderation') }, 'Zur Moderation →'));
  const lum = h('div'); const zeigen = () => { const w = Object.values(wahl); kTd.hidden = !w.includes('direkt'); kSb.hidden = !w.includes('streamerbot'); kTf.hidden = !w.includes('tikfinity'); lum.hidden = !w.includes('lumia'); };
  m.append(h('h1', {}, 'Alarme & Chat'), h('p', { class: 'hint' }, 'Woher kommen Geschenke, Follower, Abos und der Chat? Je Plattform genau eine Quelle, damit nichts doppelt kommt. Der Stern zeigt, was wir dir mit deiner jetzigen Einrichtung empfehlen.'),
    h('div', { class: 'card' }, field('TikTok', auswahl('tiktok', ['lumia', 'tikfinity']), rat('tiktok')), field('Twitch', auswahl('twitch', ['lumia', 'direkt', 'streamerbot']), rat('twitch')), field('YouTube', auswahl('youtube', ['lumia', 'streamerbot']), rat('youtube')),
      h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'b p', id: 'quellen-speichern', onclick: async () => {
        const r = await post('/api/alarmquellen', { wahl, streamerbot: { host: sbH.value, port: sbP.value }, tikfinity: { host: tfH.value, port: tfP.value }, passwort: sbW.value }); const j = await r.json().catch(() => ({})); toast(r.ok ? '✓ Gespeichert' : j.fehler || 'Das hat nicht geklappt', r.ok ? '' : 'err'); if (r.ok) { await reload(); } } }, 'Quellen speichern'), status(S.status)),
      ...(S.status.quellen || []).filter(x => x.fehler).map(x => h('p', { class: 'hint' }, x.fehler))), kTd, kSb, kTf, lum);
  m = lum; zeigen(); m.append(h('h2', {}, 'Lumia Stream'));
  const win = S.programm && S.programm.an, host = h('input', { type: 'text', value: L.host || (win ? '127.0.0.1' : ''), placeholder: 'z. B. 192.168.1.20' });
  const port = h('input', { type: 'number', value: L.port || 39231 });
  const key = h('input', { type: 'password', placeholder: L.schluessel ? '•••••••• (gespeichert – nur zum Ändern ausfüllen)' : 'API-Schlüssel aus Lumia' });
  const an = h('input', { type: 'checkbox' }); an.checked = !!L.an || !L.host;
  m.append(h('div', { class: 'card' },
    field('Verbindung an', an), field(win ? 'Adresse (Lumia auf diesem PC: 127.0.0.1)' : 'IP-Adresse des Stream-PCs', host), field('Port', port), field('API-Schlüssel', key),
    h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'b p', onclick: async () => {
      if (an.checked && !host.value.trim()) return toast('Bitte noch die Adresse des Stream-PCs eintragen.', 'err'); if (an.checked && !key.value.trim() && !L.schluessel) return toast('Bitte noch den API-Schlüssel aus Lumia eintragen.', 'err'); await post('/api/lumia', { host: host.value, port: port.value, an: an.checked, schluessel: key.value }); key.value = ''; await reload(); } }, 'Speichern & verbinden'),
      L.schluessel ? h('button', { class: 'b', onclick: async () => { if (confirm('Schlüssel löschen?')) { await post('/api/lumia', { ...L, schluesselLoeschen: true }); await reload(); } } }, 'Schlüssel löschen') : null,
      status(S.status)),
    S.status.fehler ? h('p', { class: 'hint' }, S.status.fehler) : null));
  m.append(h('div', { class: 'card' }, h('b', {}, 'So richtest du Lumia ein'), h('ol', {},
    h('li', {}, 'Lumia → Einstellungen → API → „Enable Developers API“ anhaken und den Schlüssel (Token) kopieren.'),
    ...(win ? [] : [h('li', {}, 'Dort den Zugriff aus dem Netzwerk (LAN-Zugriff) erlauben und Lumia neu starten.'), h('li', {}, 'In der Windows-Firewall eingehend Port 39231 (TCP) für Lumia erlauben.')]),
    h('li', { id: 'lumia-alarme-an' }, h('b', {}, 'Die Alarme in Lumia müssen eingeschaltet bleiben'), ' und der Stream-Modus („Stream Mode“) an. Laut Lumia-Anleitung schickt Lumia ausgeschaltete Alarme nicht weiter. Damit nichts doppelt kommt, nimm in Lumia nur den Inhalt heraus: Overlay, Ton, Stimme und Licht.'),
    h('li', {}, 'Hier den Schlüssel eintragen und auf „Speichern & verbinden“. Lumia zeigt dann „Live-Studio verbunden“.'))));
}
// ---------- Geführte Einrichtung ----------
// Programme mit offizieller Quelle. wann: immer | hoch | bot | tikfinity | lumia | server (nur Render-Server) | deck
const PROGRAMME = [
  { id: 'obs', name: 'OBS Studio', art: 'Pflicht', wann: 'immer', wozu: 'Dein Sendeprogramm. Darin liegen Spiel, Kameras und die Bilder von Micha’s Saugut Live. Version 30 oder neuer, für hochkant und quer zusammen am besten die neueste.', url: 'https://obsproject.com/download' },
  { id: 'vertikal', name: 'Hochkant-Leinwand für OBS: Aitum Vertical', art: 'Pflicht für TikTok und quer gleichzeitig', wann: 'beide', wozu: 'Gibt OBS ein zweites, hochkantes Bild (1080 × 1920) neben dem normalen. Nur eins der beiden Hochkant-Plugins installieren. „Verlinkte Szenen“ sind schon eingebaut, die Anleitung steht darunter.', url: 'https://obsproject.com/forum/resources/aitum-vertical.1715/', plugin: 'hochkant' },
  { id: 'restream', name: 'oder: Restream Vertical', art: 'Alternative', wann: 'beide', wozu: 'Macht dasselbe, auch mit verlinkten Szenen, und passt, wenn du über Restream sendest. Der Download steht im Hilfe-Artikel.', url: 'https://support.restream.io/en/articles/11730141-stream-vertical-and-horizontal-at-the-same-time-from-obs', plugin: 'hochkant' },
  { id: 'lumia', name: 'Lumia Stream', art: 'Eine Alarm-Quelle ist Pflicht', wann: 'lumia', wozu: 'Holt Geschenke, Follower, Abos und Chat von TikTok, Twitch und YouTube.', url: 'https://lumiastream.com/download' },
  { id: 'streamerbot', name: 'Streamer.bot', art: 'Eine Alarm-Quelle ist Pflicht', wann: 'streamerbot', wozu: 'Kostenlos. Holt Alarme und Chat von Twitch und YouTube. ZIP entpacken und Streamer.bot.exe starten.', url: 'https://streamer.bot' },
  { id: 'tikfinity', name: 'TikFinity (Desktop-App)', art: 'Eine Alarm-Quelle ist Pflicht', wann: 'tikfinity', wozu: 'Holt Alarme und Chat von TikTok. Der Anbieter hat freie und bezahlte Fassungen; ob die freie reicht, siehst du dort.', url: 'https://tikfinity.zerody.one/app/' },
  { id: 'ttstudio', name: 'TikTok LIVE Studio', art: 'Optional', wann: 'hoch', wozu: 'Nur nötig, wenn du für TikTok keinen eigenen Streamschlüssel hast. Es nimmt dann das Hochkant-Bild aus OBS als virtuelle Kamera.', url: 'https://www.tiktok.com/studio/download' },
  { id: 'deck', name: 'Stream Deck (Elgato)', art: 'Optional', wann: 'immer', wozu: 'Für die Tasten am Stream Deck, ab Version 7.1. Das Plugin von Micha’s Saugut Live liegt unter „Stream Deck & Clips“.', url: 'https://www.elgato.com/us/en/downloads' },
  { id: 'clone', name: 'OBS-Plugin Source Clone (Quellenspiegel)', art: 'Nur mit Render-Server (SRT)', wann: 'server', wozu: 'Teilt das Bild vom Render-Server in OBS in die einzelnen Ebenen auf.', url: 'https://obsproject.com/forum/resources/source-clone.1632/', plugin: 'clone' },
  { id: 'shader', name: 'OBS-Plugin Shaderfilter', art: 'Nur mit Render-Server (SRT)', wann: 'server', wozu: 'Macht das Bild vom Render-Server wieder durchsichtig.', url: 'https://obsproject.com/forum/resources/obs-shaderfilter.1736/', plugin: 'shader' },
  { id: 'ndi', name: 'OBS-Plugin DistroAV (NDI)', art: 'Nur mit Render-Server (NDI)', wann: 'server', wozu: 'Nur wenn du statt SRT den NDI-Weg nutzt. Braucht zusätzlich die NDI-Laufzeit, der Link dazu steht beim Plugin.', url: 'https://obsproject.com/forum/resources/distroav-network-audio-video-in-obs-studio-using-ndi-technology.528/', plugin: 'ndi' },
];
let anlNamen = null, anlSchritt = null, anlLog = [];   // anlLog: Ergebnis von „In OBS anlegen“ übersteht das Neuzeichnen, wenn sich die Quellen verbinden
async function anleitungPage(haupt) {
  const m = h('div', { id: 'anleitung' }); haupt.append(m); let E; try { E = await (await fetch('/api/einrichtung', { cache: 'no-store' })).json(); } catch { E = null; } if (page.id !== 'anleitung' || !m.isConnected) return;
  if (!E) { m.append(h('p', {}, 'Keine Antwort vom Programm.')); return; }
  const q = S.quellenListe || [], O = S.obsStatus || {}, obsDa = S.obs.an && O.status === 'verbunden', W = E.wahl, aq = S.alarmquellen.wahl, SL = S.obs.app === 'streamlabs', win = S.programm && S.programm.an;
  const neu = () => { if (page.id === 'anleitung') render(); }, merke = d => post('/api/einrichtung', d), link = (u, t) => h('a', { class: 'b', href: u, target: '_blank', rel: 'noopener noreferrer' }, t);
  const formate = ['quer', 'hoch'].filter(f => W[f]), fName = { quer: 'Quer (Twitch, YouTube)', hoch: 'Hochkant (TikTok)' };
  const benutzt = pf => (pf === 'tiktok' ? W.hoch : W.quer), quellen = new Set(Object.entries(aq).filter(([p]) => benutzt(p)).map(([, x]) => x));
  const noetig = p => ({ immer: true, hoch: W.hoch, beide: W.hoch && W.quer, server: !win && (S.renderAn || E.hak.server), lumia: quellen.has('lumia'), streamerbot: quellen.has('streamerbot'), tikfinity: quellen.has('tikfinity') })[p.wann];
  const erkannt = p => (p.plugin && E.plugins ? E.plugins[p.plugin] === true : p.id === 'obs' ? obsDa && !SL : ['lumia', 'streamerbot', 'tikfinity'].includes(p.id) ? (S.status.quellen || []).some(x => x.id === p.id && x.status === 'verbunden') : false);
  const programme = PROGRAMME.filter(noetig), pflicht = programme.filter(p => /Pflicht/.test(p.art)), quelleDa = f => ['vorne', 'hinten'].every(r => q.some(x => x.rolle === r && x.format === f));
  const auto = t => h('span', { class: 'pill ok' }, '✓ ' + t), warte = t => h('span', { class: 'pill warn' }, t);
  const art = Object.values(aq).every(x => x === 'lumia') ? 'lumia' : Object.values(aq).every(x => x !== 'lumia') ? 'frei' : 'gemischt';
  const alarmWahl = h('select', { id: 'einr-alarm', onchange: async e => { const v = e.target.value; if (v === 'gemischt') return; e.target.blur();
    await post('/api/alarmquellen', { wahl: v === 'lumia' ? { tiktok: 'lumia', twitch: 'lumia', youtube: 'lumia' } : { tiktok: 'tikfinity', twitch: 'streamerbot', youtube: 'streamerbot' }, streamerbot: S.alarmquellen.streamerbot, tikfinity: S.alarmquellen.tikfinity }); await reload(); } },
    ...[['lumia', 'Lumia Stream (alle Plattformen in einem Programm)'], ['frei', 'Ohne Lumia: Streamer.bot (Twitch, YouTube) + TikFinity (TikTok)'], ...(art === 'gemischt' ? [['gemischt', 'Eigene Mischung (unter „Alarme & Chat“ eingestellt)']] : [])].map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = v === art; return o; }));
  const schritte = [
    { name: 'Dein Stream', fertig: formate.length > 0 && S.kanalNamen.length > 0, bau: k => {
      const feld1 = h('input', { type: 'text', id: 'einr-name1', maxlength: 40, autocomplete: 'off', value: anlNamen ?? S.kanalNamen[S.profile.findIndex(p => p.id === S.profil)] ?? '', placeholder: 'So steht er später im Bild', oninput: e => (anlNamen = e.target.value) }), meld = h('p', { class: 'hint warntext', id: 'einr-name-fehler' });
      k.append(field('Wie heißt dein Stream?', feld1), h('p', { class: 'hint' }, 'Streamst du unter mehreren Namen? Weitere legst du danach unter „Profile“ an, jedes mit eigenen Einstellungen.'),
        h('div', { class: 'row', style: 'margin:12px 0 22px' }, h('button', { class: 'b' + (S.kanalNamen.length ? '' : ' p'), id: 'einr-namen-ok', onclick: async e => { const btn = e.currentTarget; btn.disabled = true; const a = await post('/api/kanaele', { namen: [feld1.value] }), j = await a.json().catch(() => ({})); btn.disabled = false;
          if (!a.ok) { meld.textContent = j.fehler || 'Das hat nicht geklappt'; return; } anlNamen = null; await reload(); renderNav(); toast('✓ Name gespeichert'); } }, S.kanalNamen.length ? 'Name ändern' : 'Speichern'), S.kanalNamen.length ? auto(S.kanal) : null, S.kanalNamen.length ? h('button', { class: 'b', onclick: () => go('profile') }, '👤 Profile') : null, meld), S.kanalNamen.length ? '' : h('p', { class: 'hint' }, 'Du hast schon eine Sicherung von einem anderen PC oder Server? ', h('button', { class: 'b', id: 'einr-sicherung', onclick: () => go('sicherung') }, '💾 Sicherung einspielen')));
      const box = f => { const c = h('input', { type: 'checkbox', 'data-wahl': f, onchange: async e => { await merke({ wahl: { [f]: e.target.checked } }); neu(); } }); c.checked = W[f]; return h('label', { class: 'row', style: 'gap:10px;margin:8px 0' }, c, fName[f]); };
      k.append(h('p', {}, 'Wo streamst du? Danach richten sich alle weiteren Schritte.'), box('hoch'), box('quer'), h('p', { style: 'margin-top:18px' }, 'Was machst du meistens? Dazu stellen wir den passenden Hintergrund ein, ändern kannst du ihn jederzeit.'), h('div', { class: 'row', id: 'einr-art' }, ...[['zockerbude', '🎮 Zocken'], ['talk', '💬 Reden'], ['werkstatt', '🛠️ Basteln & Werkstatt']].filter(([x]) => S.spiele.some(g => g.id === x)).map(([x, l]) => h('button', { class: 'b' + (S.spiel === x ? ' p' : ''), 'data-art': x, onclick: async () => { await post('/api/modus', { modus: 'zocken', spiel: x }); S.spiel = x; neu(); } }, l))), field('Womit holst du Alarme und Chat?', alarmWahl), formate.length ? null : h('p', { class: 'hint warntext' }, 'Bitte mindestens eins ankreuzen.')); } },
    { name: 'Programme & Plugins', fertig: pflicht.every(p => erkannt(p) || E.hak[p.id] || (p.id === 'vertikal' && E.hak.restream)), bau: k => {
      k.append(h('p', {}, 'Lade nur, was hier steht, und nur über diese Links. OBS vor dem Installieren eines Plugins schließen. Was Micha’s Saugut Live selbst erkennt, wird grün; den Rest hakst du ab.'));
      for (const p of programme) { const c = h('input', { type: 'checkbox', 'data-hak': p.id, onchange: async e => { await merke({ hak: p.id, an: e.target.checked }); neu(); } }); c.checked = !!E.hak[p.id];
        k.append(h('div', { class: 'card', style: 'margin:10px 0' }, h('div', { class: 'row', style: 'gap:10px;align-items:center' }, h('b', {}, p.name), h('span', { class: 'pill' + (/Pflicht/.test(p.art) ? ' warn' : '') }, p.art), erkannt(p) ? auto('erkannt') : h('label', { class: 'row', style: 'gap:6px' }, c, 'installiert')), h('p', { class: 'hint' }, p.wozu), link(p.url, 'Zur offiziellen Seite ↗'))); if (p.id === 'restream') k.append(verlinktKarte()); }
      if (!win) { const c = h('input', { type: 'checkbox', onchange: async e => { await merke({ hak: 'server', an: e.target.checked }); neu(); } }); c.checked = !!E.hak.server; k.append(h('label', { class: 'row', style: 'gap:8px' }, c, 'Ich nutze den Render-Server (zeigt die Plugins dafür)')); }
      k.append(h('p', { class: 'hint' }, 'Streamst du mit einem anderen Alarm-Programm als hier angezeigt? Das stellst du im Schritt „Alarme & Chat“ um.')); } },
    { name: 'OBS verbinden', fertig: obsDa, bau: k => {
      if (SL) { k.append(h('p', {}, 'Du nutzt Streamlabs. Verbindung und Quellen richtest du auf der OBS-Seite mit einem Knopf ein.'), h('button', { class: 'b p', onclick: () => go('obs') }, 'Zur Streamlabs-Einrichtung')); return; }
      const host = h('input', { type: 'text', id: 'einr-host', value: S.obs.host || (win ? '127.0.0.1' : ''), placeholder: 'z. B. 192.168.1.20' }), port = h('input', { type: 'number', value: S.obs.port || 4455 }), pw = h('input', { type: 'password', id: 'einr-pw', autocomplete: 'off', placeholder: S.obs.passwort ? '•••••••• (gespeichert)' : 'aus „Verbindungsinfo anzeigen“' });
      k.append(h('ol', {}, h('li', {}, 'OBS öffnen → Werkzeuge → WebSocket-Server-Einstellungen.'), h('li', {}, '„WebSocket-Server aktivieren“ anhaken, Port 4455 lassen, auf „Übernehmen“.'), h('li', {}, 'Auf „Verbindungsinfo anzeigen“ klicken und das Passwort hier einfügen.')),
        field(win ? 'Adresse (OBS auf diesem PC: 127.0.0.1)' : 'IP-Adresse des Stream-PCs', host), field('Port', port), field('Passwort', pw), h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'b p', id: 'einr-verbinden', onclick: async () => {
          const ro = await post('/api/obs', { ...S.obs, app: 'obs', host: host.value, port: port.value, an: true, passwort: pw.value }); if (!ro.ok) return toast((await ro.json().catch(() => ({}))).fehler || 'Das hat nicht geklappt', 'err'); pw.value = ''; toast('Verbinde mit OBS …'); setTimeout(async () => { await reload(); }, 1500); } }, 'Verbinden'), obsStatusPill(O)), !obsDa && O.fehler ? h('p', { class: 'hint warntext' }, O.fehler) : null); } },
    { name: 'Alarme & Chat', fertig: S.status.status === 'verbunden', bau: k => {
      const NAME = { lumia: 'Lumia Stream', direkt: 'Twitch selbst', streamerbot: 'Streamer.bot', tikfinity: 'TikFinity' };
      k.append(h('p', {}, 'Geschenke, Follower, Abos und der Chat kommen über:'), h('ul', {}, ...Object.entries(aq).filter(([p]) => benutzt(p)).map(([p, x]) => h('li', {}, ({ tiktok: 'TikTok', twitch: 'Twitch', youtube: 'YouTube' })[p] + ': ' + NAME[x]))),
        h('p', { class: 'hint' }, 'Auf der nächsten Seite wählst du je Plattform das Programm und siehst, was du dort eintragen musst. Danach hierher zurück.'), h('div', { class: 'row' }, h('button', { class: 'b p', onclick: () => go('lumia') }, 'Alarme & Chat einrichten'), status(S.status)), S.status.fehler ? h('p', { class: 'hint warntext' }, S.status.fehler) : null); } },
    { name: 'Bilder in OBS einsetzen', fertig: formate.length > 0 && formate.every(quelleDa), bau: k => {
      const wahl = {}; k.append(h('p', {}, 'Micha’s Saugut Live liefert je Bildformat zwei Ebenen: den Hintergrund und die Animationen. Wähle die Szene, der Knopf legt beide an.'));
      if (!obsDa) { k.append(h('p', { class: 'hint warntext' }, 'Dafür muss OBS verbunden sein. ', h('button', { class: 'b', onclick: () => zu(2) }, 'OBS verbinden'))); return; }
      if (SL) { k.append(h('button', { class: 'b p', onclick: () => go('obs') }, 'In Streamlabs einrichten')); return; }
      for (const f of formate) { const l = E.szenen[f]; if (!l.length) { k.append(h('p', { class: 'hint warntext' }, fName[f] + ': ' + (f === 'hoch' ? 'OBS hat noch kein Hochkant-Bild. Installiere ein Hochkant-Plugin (Schritt 2) und starte OBS neu. Streamst du nur hochkant, stelle OBS unter Einstellungen → Video auf 1080 × 1920.' : 'Die Leinwand in OBS steht auf hochkant. Unter Einstellungen → Video 1920 × 1080 wählen.'))); continue; }
        wahl[f] = l.includes(E.aktuell) ? E.aktuell : l[0]; const sel = h('select', { 'data-szene': f, onchange: e => (wahl[f] = e.target.value) }, ...l.map(n => { const o = h('option', { value: n }, n); o.selected = n === wahl[f]; return o; })); k.append(field('Szene für ' + fName[f], sel)); }
      const aus = h('div', { id: 'einr-log', class: 'hint' }, ...anlLog.map(t => h('div', {}, t)));
      k.append(h('div', { class: 'row', style: 'margin:12px 0' }, h('button', { class: 'b p', id: 'einr-quellen', ...(Object.keys(wahl).length ? {} : { disabled: '' }), onclick: async e => { const b = e.currentTarget; b.disabled = true; aus.textContent = 'Lege die Quellen an …';
        const r = await post('/api/einrichtung/quellen', { szenen: wahl, basis: location.origin }), j = await r.json().catch(() => ({})); b.disabled = false; anlLog = j.log || [j.fehler || 'Das hat nicht geklappt']; if (!aus.isConnected) neu(); aus.replaceChildren(...anlLog.map(t => h('div', {}, t))); toast(j.ok ? '✓ In OBS angelegt' : 'Bitte die Hinweise lesen', j.ok ? '' : 'warn'); } }, 'In OBS anlegen'), ...formate.map(f => quelleDa(f) ? auto(fName[f] + ' verbunden') : warte(fName[f] + ': noch nicht verbunden'))), aus,
        h('b', {}, 'Richtige Reihenfolge in OBS (von oben nach unten)'), h('ol', {}, h('li', {}, 'Live-Studio Animationen'), h('li', {}, 'Deine freigestellte Kamera'), h('li', {}, 'Live-Studio Hintergrund'), h('li', {}, 'Spiel, Drucker- und Schreibtisch-Kamera (sie scheinen durch die Fenster im Hintergrund)')),
        h('p', { class: 'hint' }, 'Der Hintergrund wird ganz unten eingefügt, damit er nichts verdeckt. Ziehe Spiel und Zusatzkameras in OBS danach unter ihn.')); } },
    { name: 'Spiel & Kameras', optional: true, fertig: Object.values(S.obs.quellen || {}).some(Boolean), bau: k => k.append((S.fensterSicht || {})[1] ? '' : h('p', { class: 'warntext', id: 'einr-fensterzu' }, 'Gerade ist das Spielfenster zu, eine Spielquelle bleibt deshalb in OBS ausgeblendet. ', h('button', { class: 'b', onclick: async () => { const g = S.spiele.find(x => x.id === S.spiel); if (g && g.ohneFenster) { await post('/api/modus', { modus: 'zocken', spiel: 'zockerbude' }); } else await post('/api/aktion', { id: 'fenster', an: true }); setTimeout(reload, 600); } }, 'Spielfenster öffnen')), h('p', {}, 'Ordne den Fenstern im Hintergrund deine OBS-Quellen zu. Dann gehen sie mit dem Knopf am Tablet auf und zu, auf Wunsch mit Szenenwechsel.'), h('div', { class: 'row' }, h('button', { class: 'b p', onclick: () => go('obs') }, 'Quellen zuordnen'), h('button', { class: 'b', onclick: () => go('ansicht') }, 'Fenster verschieben'))) },
    { name: 'Tablet', optional: true, fertig: q.some(x => x.rolle === 'aktion'), bau: k => { k.append(tabletKarte(), h('p', { class: 'hint' }, 'Am iPad: Teilen → „Zum Home-Bildschirm“.' + (win ? ' Lädt nichts, fehlt die Firewall-Freigabe: Setup noch einmal starten und „Zugriff vom Tablet“ anhaken.' : '')), q.some(x => x.rolle === 'aktion') ? auto('Steuerung ist verbunden') : warte('noch nicht verbunden')); } },
    { name: 'Moderation', optional: true, fertig: !!(E.mod.twitch || E.mod.youtube), bau: k => k.append(h('p', {}, 'Nachrichten löschen, Auszeit und Bann direkt aus dem gemeinsamen Chat, für Twitch und YouTube. Dafür legst du beim jeweiligen Dienst einmal eine eigene kostenlose Anwendung an. Was du dort einträgst, steht Schritt für Schritt auf der nächsten Seite.'),
      h('p', { class: 'hint' }, 'Zuerst vergibst du eine PIN, damit nicht jeder im Heimnetz moderieren kann. TikTok bietet dafür keinen offiziellen Weg.'), h('div', { class: 'row' }, h('button', { class: 'b p', id: 'einr-mod', onclick: () => go('moderation') }, 'Moderation einrichten'), ...[['twitch', 'Twitch'], ['youtube', 'YouTube']].map(([d, n]) => E.mod[d] ? auto(n + ' verbunden') : warte(n + ': nicht verbunden')))) },
    { name: 'Test', fertig: !!E.fertig, bau: k => { const ohneBild = !q.some(x => x.rolle === 'vorne'); k.append(ohneBild ? h('p', { class: 'warntext' }, 'In OBS ist noch keine Animationsquelle verbunden, vom Test ist deshalb nichts zu sehen. ', h('button', { class: 'b', onclick: () => zu(4) }, 'Bilder in OBS einsetzen')) : '', h('p', {}, 'Löse einen Alarm aus und schau in OBS, ob er erscheint und zu hören ist.'), h('div', { class: 'row' }, W.hoch ? h('button', { class: 'b', onclick: async () => { await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'Test', giftName: 'Rose', giftAmount: 1, coins: 1 } }); toast('Rose geschickt'); } }, '🌹 TikTok-Rose') : null, W.quer ? h('button', { class: 'b', onclick: async () => { await post('/api/test', { alert: 'twitch-follower', extraSettings: { username: 'Test' } }); toast('Follower geschickt'); } }, '💜 Twitch-Follower') : null)); startklarKarte(k);
      k.append(h('button', { class: 'b p', id: 'einr-fertig', onclick: async () => { const rest = schritte.filter(x => !x.fertig && !x.optional && x.name !== 'Test').map(x => x.name); if (rest.length && !confirm('Noch offen: ' + rest.join(', ') + '. Trotzdem abschließen?')) return; await merke({ fertig: true }); S.einrichtungFertig = true; toast('✓ Einrichtung abgeschlossen'); go('start'); } }, 'Einrichtung abschließen')); } },
  ];
  const offen = schritte.findIndex(s => !s.fertig && !s.optional); if (anlSchritt === null) anlSchritt = Math.min(E.schritt || 0, schritte.length - 1);
  const zu = i => { anlSchritt = i; merke({ schritt: i }); neu(); scrollTo(0, 0); }, i = anlSchritt, s = schritte[i], karte = h('div', { class: 'card', id: 'einr-karte' }, h('h2', { style: 'margin-top:0' }, 'Schritt ' + (i + 1) + ' von ' + schritte.length + ': ' + s.name));
  const anfuegen = karte.append.bind(karte); karte.append = (...x) => anfuegen(...x.filter(y => y !== null && y !== undefined));   // sonst steht „null“ auf der Seite
  s.bau(karte); karte.append(h('div', { class: 'row', style: 'margin-top:20px;justify-content:space-between' }, i ? h('button', { class: 'b', onclick: () => zu(i - 1) }, '← Zurück') : h('span'), i < schritte.length - 1 ? h('button', { class: 'b' + (s.fertig || s.optional ? ' p' : ''), id: 'einr-weiter', ...(S.kanalNamen.length ? {} : { disabled: '', title: 'Bitte zuerst deinen Namen speichern' }), onclick: () => zu(i + 1) }, s.fertig ? 'Weiter →' : s.optional ? 'Weiter →' : 'Später machen →') : null));
  m.append(h('h1', {}, 'Geführte Einrichtung'), h('p', { class: 'hint' }, offen < 0 ? 'Alles erledigt.' : 'Schritt für Schritt zum fertigen Stream. Du kannst jederzeit unterbrechen, der Stand bleibt gespeichert.'),
    h('div', { class: 'row', style: 'gap:6px;margin:12px 0' }, ...schritte.map((x, n) => h('button', { class: 'b' + (n === i ? ' p' : ''), 'data-schritt': n, 'data-fertig': x.fertig ? '1' : '0', onclick: () => zu(n) }, (x.fertig ? '✓ ' : (n + 1) + '. ') + x.name + (x.optional && !x.fertig ? ' (optional)' : '')))), karte);
}
// ---------- Moderation: PIN, Twitch, YouTube ----------
// YouTube: Google verlangt fünf Stationen – immer nur eine zeigen, jede mit Knopf zur richtigen Seite
let ytSchritt = null;
function ytFuehrung(k, link, eintragen) {
  const w = t => h('b', { style: 'user-select:all' }, t), li = (...x) => h('li', { style: 'margin:7px 0' }, ...x), projekt = 'Live-Studio', kasten = h('div', { id: 'yt-fuehrung' }), auf = u => h('p', {}, h('a', { class: 'b p', href: u, target: '_blank', rel: 'noopener noreferrer' }, 'Google-Seite öffnen ↗'));
  const oben = h('p', { class: 'hint' }, 'Steht ganz oben auf der Google-Seite ein anderes Projekt als „Live-Studio“? Dann dort anklicken und „Live-Studio“ wählen.');
  const S5 = [
    ['Projekt anlegen', 'https://console.cloud.google.com/projectcreate', [li('Mit dem Google-Konto anmelden, zu dem dein YouTube-Kanal gehört. Beim ersten Mal die Nutzungsbedingungen bestätigen.'), li('Projektname: ', w(projekt), '. Alles andere so lassen.'), li('Auf „Erstellen“ klicken und kurz warten, bis Google fertig meldet.')], 'Kosten entstehen dabei nicht. Fragt Google nach einer Zahlungsart oder einem Testguthaben, überspringe das.'],
    ['YouTube freischalten', 'https://console.cloud.google.com/apis/library/youtube.googleapis.com', [li('Auf den blauen Knopf „Aktivieren“ klicken.'), li('Steht dort schon „Verwalten“, ist es bereits erledigt.')]],
    ['App benennen', 'https://console.cloud.google.com/auth/overview', [li('Auf „Erste Schritte“ (Get started) klicken.'), li('App-Name: ', w(projekt), '. Nutzersupport-E-Mail: deine eigene auswählen. Weiter.'), li('Zielgruppe: ', w('Extern'), '. Weiter.'), li('Kontaktdaten: noch einmal deine E-Mail-Adresse. Weiter.'), li('Der Richtlinie zustimmen, dann „Erstellen“.')], 'Kein Logo hochladen, sonst will Google die App erst prüfen. Fragt Google nach Startseite, Datenschutz, Nutzungsbedingungen oder autorisierten Domains, lass die Felder leer.'],
    ['App veröffentlichen', 'https://console.cloud.google.com/auth/audience', [li('Auf „App veröffentlichen“ klicken und bestätigen.'), li('Danach steht dort „In Produktion“. Eine Überprüfung durch Google musst du nicht beantragen.')], 'Lässt sich der Knopf nicht drücken? Dann weiter unten bei „Testnutzer“ deine eigene E-Mail-Adresse hinzufügen und hier weitermachen. Die Anmeldung läuft dann aber nach 7 Tagen ab und muss erneuert werden.'],
    ['Zugang holen und eintragen', 'https://console.cloud.google.com/auth/clients/create', [li('Anwendungstyp: der Eintrag, der mit ', w('Fernseh…'), ' beginnt (Fernsehgeräte und Geräte mit begrenzter Eingabe). Kein anderer funktioniert.'), li('Name: ', w(projekt), ', dann „Erstellen“.'), li('Google zeigt jetzt Client-ID und Clientschlüssel. ', h('b', {}, 'Das Fenster noch nicht schließen'), ', den Schlüssel zeigt Google nur dieses eine Mal.'), li('Beides hier unten einfügen und auf „Verbinden“ drücken.')], 'Schlüssel weg? Einfach auf derselben Seite noch einen Client erstellen.'],
  ];
  const merk = v => { try { if (v === undefined) return Number(localStorage.getItem('yt-schritt')) || 0; localStorage.setItem('yt-schritt', v); } catch { return 0; } };
  if (ytSchritt === null) ytSchritt = k.app ? 4 : Math.min(4, Math.max(0, merk()));
  const zu = n => { ytSchritt = n; merk(n); malen(); };
  const malen = () => { const n = ytSchritt, [name, url, punkte, tipp] = S5[n]; eintragen.hidden = n < 4 && k.status === 'aus';
    kasten.replaceChildren(h('p', { class: 'hint' }, 'Google verlangt fünf kurze Stationen, einmalig. Es ist freiwillig: Alles andere läuft auch ohne.'), h('h3', { style: 'margin:14px 0 4px' }, `Station ${n + 1} von 5: ${name}`), auf(url), n ? oben : '', h('ol', {}, ...punkte), tipp ? h('p', { class: 'hint' }, tipp) : '',
      h('div', { class: 'row', style: 'margin:14px 0;justify-content:space-between' }, n ? h('button', { class: 'b', onclick: () => zu(n - 1) }, '← Zurück') : h('span'), n < 4 ? h('button', { class: 'b p', id: 'yt-weiter', onclick: () => zu(n + 1) }, 'Erledigt, weiter →') : h('span'))); };
  malen(); return k.status === 'warten' ? h('details', {}, h('summary', {}, 'Stationen noch einmal ansehen'), kasten) : kasten;
}
async function modPage(haupt) {
  const m = h('div'); haupt.append(m);
  const kopf = [h('h1', {}, 'Moderation'), h('p', { class: 'hint' }, 'Nachrichten löschen, Auszeit, Bann und mehr – für Twitch und YouTube direkt aus dem gemeinsamen Chat in der Mod-Ansicht. Du musst jeden Dienst einmal verbinden.')];
  let D; try { D = await (await fetch('/api/mod', { cache: 'no-store' })).json(); } catch { D = null; } if (page.id !== 'moderation') return;
  const neu = () => { if (page.id === 'moderation') render(); }, ruf = async (pfad, d, ok) => { const r = await post('/api/mod' + pfad, d), j = await r.json().catch(() => ({})); toast(r.ok ? ok : j.fehler || 'Das hat nicht geklappt', r.ok ? '' : 'warn'); if (r.ok) neu(); return r.ok; };
  const link = (u, t) => h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', style: 'color:#9fd0ff' }, t || u), teile = [...kopf]; if (!D) { m.replaceChildren(...kopf, h('div', { class: 'card' }, 'Keine Antwort vom Programm.')); return; }
  const pin = h('input', { type: 'password', autocomplete: 'off', placeholder: 'mindestens 4 Zeichen' }), zurueck = h('button', { class: 'b', onclick: () => { if (confirm('PIN und beide Anmeldungen löschen? Danach musst du Twitch und YouTube neu verbinden.')) ruf('/zuruecksetzen', {}, '✓ Zurückgesetzt'); } }, 'PIN vergessen');
  const pinKarte = (titel, text, knopf, pfad) => h('form', { class: 'card', onsubmit: e => { e.preventDefault(); ruf(pfad, { pin: pin.value }, '✓ ' + (pfad === '/pin' ? 'Entsperrt' : 'PIN gespeichert')); } }, h('b', {}, titel), h('p', { class: 'hint' }, text), field('PIN', pin), h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'b p' }, knopf), D.pinDa ? zurueck : null));
  if (!D.pinDa) teile.push(pinKarte('Schritt 1: PIN festlegen', 'Mit den Mod-Knöpfen kann man Leute sperren. Deshalb fragt jedes Gerät einmal nach dieser PIN, danach bleibt es 12 Stunden offen.', 'PIN speichern', '/pin-setzen'));
  else if (!D.frei) teile.push(pinKarte('PIN eingeben', 'Zum Einrichten bitte entsperren.', 'Entsperren', '/pin'));
  else {
    const karte = (dienst, name, schritte, mitSecret) => { const k = D.konten[dienst], kurzN = name.split(' ')[0], id = h('input', { type: 'text', autocomplete: 'off', placeholder: k.app ? '(gespeichert – nur zum Ändern ausfüllen)' : 'Client-ID' }), geheim = h('input', { type: 'password', autocomplete: 'off', placeholder: k.app ? '•••••••• (gespeichert)' : 'Clientschlüssel' }), unten = h('div', { id: dienst + '-eintragen' });
      if (k.status !== 'verbunden' && !k.eigen) unten.append(field('Client-ID', id), mitSecret ? field('Clientschlüssel', geheim) : '');
      return h('div', { class: 'card' }, h('div', { class: 'row' }, h('b', {}, name), h('span', { class: 'pill ' + ({ verbunden: 'ok', warten: 'warn', abgelaufen: 'err' }[k.status] || '') }, { verbunden: 'verbunden: ' + k.name, warten: 'wartet auf dich', abgelaufen: 'Anmeldung abgelaufen' }[k.status] || 'nicht verbunden')),
        D.mehrere ? h('p', { class: 'hint', 'data-kanal': dienst }, k.eigen ? 'Eigener Kanal für das Profil „' + D.profil + '“. Andere Profile behalten ihren.' : k.status === 'verbunden' ? 'Gilt für alle Profile ohne eigenen Kanal, gerade auch für „' + D.profil + '“.' : 'Diese Anmeldung gilt für alle Profile. Danach kannst du jedem Profil einen eigenen Kanal geben.') : null,
        k.fehler ? h('p', { class: 'warntext' }, k.fehler) : null,
        dienst === 'twitch' && k.status === 'verbunden' && !(D.steuern && D.lesen) ? h('p', { class: 'warntext', id: 'tw-rechte' }, (D.steuern ? 'Neu: Alarme und Chat direkt von Twitch, ohne Zusatzprogramm. Dafür' : 'Neu: Stream-Titel, Kategorie, Umfragen, Raids und Marker vom Tablet aus, dazu Alarme direkt von Twitch. Dafür') + ' fehlt deiner Anmeldung noch die Erlaubnis. Einmal „Trennen“, dann „Verbinden“ drücken. Alles andere läuft auch ohne weiter.') : null,
        k.status === 'warten' ? h('div', {}, h('p', {}, 'Öffne ', link(k.url, 'diese Seite von ' + name.split(' ')[0]), k.eigen ? ', melde dich mit dem Kanal für „' + D.profil + '“ an und bestätige diesen Code:' : ', melde dich mit deinem Kanal an und bestätige diesen Code:'), k.eigen ? h('p', { class: 'warntext' }, dienst === 'youtube' ? 'Google fragt, welchen Kanal du nehmen willst: wähle den für „' + D.profil + '“. Liegt er in einem anderen Google-Konto, dort auf „Anderes Konto verwenden“ klicken.' : 'Dein Browser ist dort vermutlich noch mit dem anderen Kanal angemeldet. Öffne den Link am besten in einem privaten Fenster (Rechtsklick auf den Link).') : '', h('p', { style: 'font-size:34px;font-weight:800;letter-spacing:.12em' }, k.code), h('p', { class: 'hint' }, 'Die Seite hier merkt von selbst, wenn du fertig bist.')) : null,
        dienst === 'youtube' && k.status === 'warten' ? h('ul', {}, h('li', {}, 'Wähle das Google-Konto und den Kanal, auf dem du streamst.'), h('li', {}, 'Google warnt, dass es die App nicht überprüft hat. Das ist deine eigene App von eben: „Erweitert“ (oder „Weitere Informationen“) → „Weiter zu Live-Studio“.'), h('li', {}, 'Fragt Google nach dem Zugriff auf dein YouTube-Konto, stimme zu. Sonst kann Micha’s Saugut Live nichts löschen.')) : null,
        dienst === 'youtube' ? h('p', { class: 'hint', id: 'yt-recht' }, 'Das Programm nutzt die YouTube API Services. Mit dem Verbinden gelten die ', link('https://www.youtube.com/t/terms', 'Nutzungsbedingungen von YouTube'), ' und die ', link('https://policies.google.com/privacy', 'Datenschutzerklärung von Google'), '. Was wir mit den Daten machen, steht in unserem ', link('https://lizenz.vedly.de/live-studio/datenschutz', 'Datenschutz'), '. Zugriff entziehen: hier auf „Trennen“ oder im ', link('https://myaccount.google.com/permissions', 'Google-Konto'), '.') : null,
        k.status === 'verbunden' || k.eigen ? null : dienst === 'youtube' ? ytFuehrung(k, link, unten) : h('details', k.app ? {} : { open: '' }, h('summary', {}, 'So geht es'), h('ol', {}, ...schritte.map(s => h('li', {}, ...[s].flat())))),
        unten.appendChild(h('div', { class: 'row', style: 'margin-top:12px' }, k.status === 'verbunden' ? null : h('button', { class: 'b p', onclick: () => ruf('/verbinden', { dienst, clientId: id.value, clientSecret: geheim.value }, '✓ Code ist da') }, k.status === 'warten' ? 'Neuen Code holen' : 'Verbinden'),
          D.mehrere && !k.eigen && k.status === 'verbunden' ? h('button', { class: 'b p', 'data-eigen': dienst, onclick: () => ruf('/verbinden', { dienst, eigen: true }, '✓ Code ist da') }, 'Eigenen ' + kurzN + '-Kanal für „' + D.profil + '“ verbinden') : null,
          k.status === 'aus' && !k.eigen ? null : h('button', { class: 'b', onclick: () => { if (k.status !== 'verbunden' || confirm(k.eigen ? 'Eigenen Kanal für „' + D.profil + '“ trennen?' + (k.gemeinsam ? ' Danach gilt hier wieder „' + k.gemeinsam + '“.' : '') : name + ' trennen?')) ruf('/trennen', { dienst }, '✓ Getrennt'); } }, k.status !== 'verbunden' && k.status !== 'abgelaufen' ? 'Abbrechen' : 'Trennen'))) && unten); };
    teile.push(karte('twitch', 'Twitch', [['Öffne ', link('https://dev.twitch.tv/console/apps/create'), ' und melde dich mit deinem Twitch-Konto an (Twitch verlangt dafür die Zwei-Faktor-Anmeldung).'], ['Trage in das Formular ein:', h('table', { class: 'tab', id: 'tw-formular', style: 'margin:8px 0' }, ...[
      ['Name', 'Live-Studio ' + (S.kanalNamen[0] || 'dein Kanalname'), 'Muss bei Twitch einmalig sein. Ist er vergeben, hänge etwas an.'],
      ['OAuth Redirect URLs', 'https://localhost', 'Danach auf „Hinzufügen“ klicken. Nur ein Pflichtfeld, Micha’s Saugut Live benutzt die Adresse nicht.'],
      ['Kategorie', 'Chat Bot', ''],
      ['Client-Typ', 'Öffentlich', 'Voreingestellt ist „Vertraulich“. Damit klappt die Anmeldung hier nicht.']].map(([f, w, t]) => h('tr', {}, h('td', { style: 'padding:6px 14px 6px 0;vertical-align:top' }, f), h('td', { style: 'padding:6px 0' }, h('b', { style: 'user-select:all' }, w), t ? h('div', { class: 'hint' }, t) : null))))],
      'Auf „Erstellen“ klicken, bei der neuen Anwendung „Verwalten“ öffnen und die Client-ID kopieren. Einen Clientschlüssel brauchst du nicht.', 'Client-ID hier unten einfügen und auf „Verbinden“ drücken. Es erscheint ein Code: Den bestätigst du bei Twitch mit dem Konto, auf dem du streamst.']),
      karte('youtube', 'YouTube (Google)', [], true),
      h('div', { class: 'card' }, h('b', {}, 'TikTok'), h('p', { class: 'hint' }, 'TikTok bietet keinen offiziellen Weg, Zuschauer von außen stummzuschalten oder zu blockieren. In der Mod-Ansicht kannst du jemanden aus deinem Stream ausblenden (Chat, Alarme, Ansagen) und mit einem Tipp das Profil öffnen. Stummschalten machst du oder deine TikTok-Moderatoren in TikTok selbst.')),
      pinKarte('PIN ändern', 'Alle anderen Geräte müssen die neue PIN eingeben.', 'Neue PIN speichern', '/pin-setzen'));
  }
  m.replaceChildren(...teile);
}
// ---------- Startklar, Alarm-Protokoll, Clips, Stream Deck ----------
const SK_ART = { ok: ['ok', 'bereit'], gelb: ['warn', 'Hinweis'], rot: ['err', 'Problem'], aus: ['', 'nicht genutzt'] };
function startklarKarte(m) {
  const liste = h('div'), titel = h('b', {}, 'Startklar für den Stream?'), knopf = h('button', { class: 'b p' }, 'Jetzt prüfen');
  const zeig = s => { if (!s || !s.punkte) return; titel.textContent = s.text; const rang = { rot: 0, gelb: 1, ok: 2, aus: 3 };
    liste.replaceChildren(h('table', { class: 'tab', style: 'width:100%;margin-top:10px' }, ...[...s.punkte].sort((a, b) => rang[a.stand] - rang[b.stand]).map(p => h('tr', {}, h('td', { style: 'white-space:nowrap;padding:5px 12px 5px 0;vertical-align:top' }, h('i', { class: 'dot ' + SK_ART[p.stand][0], title: SK_ART[p.stand][1] }), ' ', p.name), h('td', { style: 'padding:5px 0' }, p.text, ' ', p.tun ? h('button', { class: 'b', onclick: async () => { await (p.tun.id === 'musik' ? post('/api/musik', { titel: 'an' }) : tun(p.tun.aktion.id, p.tun.text, p.tun.aktion)); knopf.click(); } }, p.tun.text) : null, ' ', p.seite !== 'start' && ['rot', 'gelb'].includes(p.stand) ? h('a', { href: '#' + p.seite, onclick: e => { e.preventDefault(); go(p.seite); } }, 'Öffnen →') : null))))); };
  knopf.onclick = async () => { knopf.disabled = true; knopf.textContent = 'Prüfe …'; try { S.startklar = await (await post('/api/startklar', {})).json(); zeig(S.startklar); } catch { toast('Prüfung nicht möglich', 'warn'); } knopf.disabled = false; knopf.textContent = 'Neu prüfen'; };
  zeig(S.startklar); m.append(h('div', { class: 'card' }, h('div', { class: 'row' }, titel, knopf), h('p', { class: 'hint' }, 'Prüft vor dem Start Lumia, OBS, alle Browserquellen, Ton, Stimme, Licht, Moderation, Clip-Knopf und Speicherplatz.'), liste));
}
async function protokollPage(haupt) {
  const m = h('div'); haupt.append(m); let L; try { L = await (await fetch('/api/alarme', { cache: 'no-store' })).json(); } catch { L = null; } if (page.id !== 'protokoll') return;
  const suche = h('input', { type: 'text', placeholder: 'Name oder Geschenk suchen, z. B. heart me' }), tests = h('input', { type: 'checkbox' }), t = h('table', { class: 'tab', style: 'width:100%;border-spacing:0' });
  const ergebnis = e => { if (e.grund) return ['err', e.grund]; const a = Object.entries(e.aus || {}); if (!a.length) return Date.now() - e.at < 4000 ? ['warn', 'läuft …'] : ['err', 'Keine Animationsquelle hat geantwortet. War die Browserquelle in OBS offen?'];
    const gut = a.some(([, w]) => /^gezeigt|dazugezählt/.test(w)); return [gut ? 'ok' : /wartet/.test(a[0][1]) ? 'warn' : 'err', a.map(([f, w]) => (f === 'hoch' ? 'Hochkant: ' : 'Quer: ') + w).join(' · ')]; };
  const zeichnen = () => { const w = suche.value.trim().toLowerCase(), z = (L || []).filter(e => (tests.checked || !e.test) && (!w || [e.name, e.geschenk, e.alert].join(' ').toLowerCase().includes(w)));
    t.replaceChildren(h('tr', {}, ...['Zeit', 'Wer', 'Was', 'Ergebnis'].map(x => h('th', { style: 'text-align:left;padding:6px 10px 6px 0' }, x))), ...z.map(e => { const [a, text] = ergebnis(e), c = { style: 'padding:7px 10px 7px 0;border-top:1px solid #2a2045;vertical-align:top' };
      return h('tr', {}, h('td', { ...c, title: new Date(e.at).toLocaleString('de-DE') }, new Date(e.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })), h('td', c, e.name || '–'), h('td', c, (e.geschenk ? e.geschenk + (Number(e.anzahl) > 1 ? ' × ' + e.anzahl : '') + (e.muenzen ? ' (' + e.muenzen + (e.muenzen === '1' ? ' Münze)' : ' Münzen)') : '') : e.alert) + (e.test ? ' · Test' : ''), h('br'), h('small', { class: 'hint', title: 'Felder: ' + (e.felder || []).join(', ') }, e.alert)), h('td', c, h('i', { class: 'dot ' + a }), ' ', text)); }));
    if (!z.length) t.append(h('tr', {}, h('td', { colspan: 4, class: 'hint', style: 'padding:12px 0' }, w ? 'Nichts gefunden. Dann hat Lumia dieses Ereignis nicht geschickt (oder es ist älter als die letzten 200).' : 'Noch nichts angekommen.'))); };
  suche.oninput = tests.onchange = zeichnen; zeichnen();
  m.append(h('h1', {}, 'Alarm-Protokoll'), h('p', { class: 'hint' }, 'Die letzten 200 Ereignisse aus Lumia und was daraus wurde. Fehlt ein Geschenk hier ganz, hat Lumia es nicht geschickt. Dann nachsehen, ob der Alarm in Lumia eingeschaltet ist und der Stream-Modus läuft. Likes stehen nicht drin, davon kommen zu viele.'),
    h('div', { class: 'card' }, h('div', { class: 'row' }, suche, h('label', { class: 'row', style: 'gap:6px' }, tests, 'Tests zeigen'), h('button', { class: 'b', onclick: () => render() }, '↻ Aktualisieren'))), h('div', { class: 'card', style: 'overflow-x:auto' }, L ? t : 'Keine Antwort vom Programm.'));
}
// ---------- Selbst erzeugen (eigenes fal.ai-Konto) ----------
const KI_ART = { hintergrund: ['🖼️', 'Hintergrund', 'z. B. gemütliche Waldhütte bei Nacht, Laternen, leichter Schneefall vor dem Fenster', 'Ein bewegter Hintergrund, 8 Sekunden als Schleife.'], animation: ['🎬', 'Animation', 'z. B. ein goldener Drache fliegt durchs Bild und speit Konfetti', '5 Sekunden mit Ton. Der schwarze Rand verschwindet im Stream von selbst.'],
  sound: ['🔊', 'Sound', 'z. B. kurze Fanfare mit Trompeten, danach Jubel', 'Kurzer Ton für Ansagen oder als eigener Knopf am Tablet.'], atmo: ['🌲', 'Geräusche', 'z. B. knisterndes Lagerfeuer im Wald, leiser Wind, Grillen', '30 Sekunden als Schleife, passend zu einem Hintergrund.'], musik: ['🎵', 'Musik', 'Wünsche dazu, am besten auf Englisch, z. B. with accordion (darf leer bleiben)', 'Ohne Gesang. Fertige Titel landen in der Playlist „Eigene Musik“.'] };
const kiForm = { art: 'hintergrund', text: '', formate: ['hoch', 'quer'], scharf: false, sekunden: { sound: 4, musik: 150 }, stil: 'lofi', stimmung: 'entspannt', tempo: 'mittel', ziel: null }; let KI = null, kiPreis = null, kiFilter = '';
const dollar = x => (x > 0 && x < 0.01 ? 'unter 0,01 $' : Number(x || 0).toFixed(2).replace('.', ',') + ' $');
const kiKnopf = (art, ziel, formate) => h('button', { class: 'b', onclick: () => { Object.assign(kiForm, { art, ziel, text: '', formate: formate || ['hoch', 'quer'] }); kiPreis = null; go('erzeugen'); } }, '🪄 Neu generieren');
const kiZielName = z => (!z ? '' : z.typ === 'thema' ? (S.spiele.find(x => x.id === z.id) || {}).name : z.typ === 'animation' ? (LIST.find(x => x.id === z.id) || {}).label : (((SCHEMA.vorne[z.id] || {}).label || '').replace(/^Sound: /, ''))) || '';
async function kiPost(was, d) { try { const r = await post('/api/ki/' + was, d), j = await r.json(); if (!r.ok) { toast(j.fehler || 'Das hat nicht geklappt', 'warn'); return { fehler: j.fehler || 'Das hat nicht geklappt' }; } return j; } catch { toast('Keine Verbindung zum Programm', 'warn'); return { fehler: 'Keine Verbindung zum Programm' }; } }
function erzeugenPage(m) {
  m.append(h('h1', {}, 'Selbst erzeugen'), h('p', { class: 'hint' }, 'Beschreib, was du haben möchtest. Erzeugt wird es bei fal.ai über dein eigenes Konto. Du siehst vorher immer den Preis.'), h('div', { id: 'ki-form' }), h('div', { id: 'ki-lauf' }), h('div', { id: 'ki-bib' }), h('div', { id: 'ki-konto' })); kiZeichnen(true);
}
async function kiZeichnen(alles) {
  let d; try { d = await (await fetch('/api/ki', { cache: 'no-store' })).json(); } catch { return; } const vorher = KI; KI = d; if (page.id !== 'erzeugen' || !$('#ki-form')) return;
  if (alles || !vorher || vorher.schluessel !== KI.schluessel) { kiFormular(); kiKonto(); } else if ($('#ki-stand')) $('#ki-stand').textContent = kiStandText();
  kiLauf(); const b = $('#ki-bib'); if (alles || !b.contains(document.activeElement) || !document.activeElement.matches('input,select')) kiBib();
}
const kiStandText = () => 'Diesen Monat verbraucht: ' + dollar(KI.summe) + ' von ' + dollar(KI.limit);
function kiFormular() {
  const box = $('#ki-form'); box.innerHTML = '';
  if (!KI.schluessel) {
    const key = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Schlüssel hier einfügen', id: 'ki-key' }), los = h('button', { class: 'b p', onclick: async () => { los.disabled = true; const r = await kiPost('schluessel', { schluessel: key.value }); los.disabled = false; if (r.fehler) meld.textContent = r.fehler; else { toast('✓ Verbunden'); kiZeichnen(true); } } }, 'Verbinden'), meld = h('p', { class: 'hint warntext' });
    const link = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
    return box.append(h('div', { class: 'card' }, h('h2', {}, 'Zuerst dein fal.ai-Konto verbinden'), h('ol', {}, h('li', {}, 'Leg dir bei ', link('fal.ai', 'https://fal.ai'), ' ein Konto an.'), h('li', {}, 'Lade unter ', link('Billing', 'https://fal.ai/dashboard/billing'), ' etwas Guthaben auf. Bezahlt wird nur, was du erzeugst.'), h('li', {}, 'Erstell unter ', link('Keys', 'https://fal.ai/dashboard/keys'), ' einen Schlüssel mit der Berechtigung „API“ und füg ihn hier ein.')),
      field('fal.ai-Schlüssel', key), h('div', { class: 'row' }, los), meld, h('p', { class: 'hint' }, 'Der Schlüssel bleibt auf deinem Gerät und wird hier nie wieder angezeigt. Deine Beschreibungen gehen zum Erzeugen an fal.ai.')));
  }
  const F = kiForm, A = KI_ART[F.art], film = F.art === 'hintergrund' || F.art === 'animation', neu = () => { kiPreis = null; preis(); };
  const wahl = (k, l) => h('select', { 'aria-label': l, onchange: e => { F[k] = e.target.value; neu(); } }, ...Object.entries(KI.stile[k]).map(([v, t]) => h('option', { value: v, ...(F[k] === v ? { selected: '' } : {}) }, t)));
  const text = h('textarea', { id: 'ki-text', rows: 3, maxlength: F.art === 'sound' || F.art === 'atmo' ? 300 : 600, placeholder: A[2], style: 'width:100%;box-sizing:border-box', oninput: e => { F.text = e.target.value; neu(); } }); text.value = F.text;
  const format = f => { const i = h('input', { type: 'checkbox', 'data-format': f, onchange: () => { F.formate = ['hoch', 'quer'].filter(x => x === f ? i.checked : F.formate.includes(x)); neu(); } }); i.checked = F.formate.includes(f); return h('label', { class: 'row', style: 'gap:6px' }, i, f === 'hoch' ? 'hochkant (TikTok)' : 'quer (Twitch)'); };
  const scharf = h('input', { type: 'checkbox', onchange: () => { F.scharf = scharf.checked; neu(); } }); scharf.checked = F.scharf;
  const dauer = (von, bis, st) => { const v = h('span', { class: 'val' }, F.sekunden[F.art] + ' s'); return h('span', {}, h('input', { type: 'range', min: von, max: bis, step: st, value: F.sekunden[F.art], oninput: e => { F.sekunden[F.art] = Number(e.target.value); v.textContent = e.target.value + ' s'; neu(); } }), v); };
  const unten = h('div', { id: 'ki-preis' }), daten = () => ({ art: F.art, text: F.text, formate: F.formate, scharf: F.scharf, sekunden: F.sekunden[F.art], stil: F.stil, stimmung: F.stimmung, tempo: F.tempo, ziel: F.ziel });
  let nr = 0; function preis() {
    nr++; unten.innerHTML = ''; const P = kiPreis;
    if (!P) { const k = h('button', { class: 'b p', id: 'ki-preis-knopf', onclick: async () => { const n = nr; k.disabled = true; k.textContent = '⏳ Preis wird geholt …'; const r = await kiPost('preis', daten()); if (n !== nr) return; if (r.fehler) { preis(); return unten.append(h('p', { class: 'hint warntext' }, r.fehler)); } kiPreis = r; preis(); } }, 'Preis ansehen'); return unten.append(h('div', { class: 'row' }, k, h('span', { class: 'hint' }, 'kostet noch nichts'))); }
    if (P.fehler || !P.passt) return unten.append(h('p', { class: 'hint warntext' }, `Das kostet ${dollar(P.preis)} und geht über dein Monatslimit (${dollar(P.summe)} von ${dollar(P.limit)} verbraucht). Unten kannst du das Limit ändern.`));
    const k = h('button', { class: 'b p', id: 'ki-start', onclick: async () => { k.disabled = true; const r = await kiPost('start', { angebot: P.angebot }); kiPreis = null; preis(); if (r.fehler) return unten.append(h('p', { class: 'hint warntext' }, r.fehler)); toast('Wird erzeugt'); F.ziel = null; F.text = ''; kiZeichnen(true); } }, 'Für ' + dollar(P.preis) + ' erzeugen');
    unten.append(h('div', { class: 'row' }, k, h('button', { class: 'b', onclick: () => { kiPreis = null; preis(); } }, 'Doch nicht')));
  }
  const zn = kiZielName(F.ziel);
  box.append(h('div', { class: 'tabs' }, ...Object.entries(KI_ART).map(([id, a]) => h('button', { class: id === F.art ? 'on' : '', 'data-ki': id, onclick: () => { F.art = id; F.ziel = null; kiPreis = null; kiFormular(); } }, a[0] + ' ' + a[1]))),
    h('div', { class: 'card' }, zn ? h('p', {}, 'Für: ', h('b', {}, zn)) : null, h('p', { class: 'hint' }, A[3]), F.art === 'musik' ? h('div', { class: 'row' }, wahl('stil', 'Stil'), wahl('stimmung', 'Stimmung'), wahl('tempo', 'Tempo')) : null, field(F.art === 'musik' ? 'Wünsche dazu' : 'Beschreibung', text),
      film ? field('Format', h('div', { class: 'row' }, format('hoch'), format('quer'))) : null, film ? field('Schärfer (Full HD, etwa doppelter Preis)', scharf) : null, F.art === 'sound' ? field('Länge', dauer(1, 15, 1)) : F.art === 'musik' ? field('Länge', dauer(30, 180, 10)) : null, unten, h('p', { class: 'hint', id: 'ki-stand' }, kiStandText())));
  preis();
}
function kiLauf() {
  const box = $('#ki-lauf'); box.innerHTML = ''; if (KI.fehler) box.append(h('div', { class: 'card info' }, '⚠️ ' + KI.fehler));
  if (KI.auftraege.length) box.append(h('div', { class: 'card' }, h('h2', {}, 'Wird gerade erzeugt'), ...KI.auftraege.map(a => h('p', { class: 'ki-auf' }, '⏳ ' + KI_ART[a.art][1] + (a.text ? ': ' + a.text.slice(0, 90) : '') + ' · Schritt ' + Math.min(a.fertig + 1, a.gesamt) + ' von ' + a.gesamt)), h('p', { class: 'hint' }, 'Das dauert von einigen Sekunden bis zu ein paar Minuten. Du kannst die Seite verlassen.')));
}
function kiBib() {
  const box = $('#ki-bib'); box.innerHTML = ''; if (!KI.liste.length) return;
  const arten = [...new Set(KI.liste.map(x => x.art))], tun = async (x, d) => { const r = await kiPost('bibliothek', { id: x.id, ...d }); if (!r.fehler) { KI = r; if (d.aktion === 'verwenden') { toast('✓ Eingesetzt'); S = await fetch('/api/settings', { cache: 'no-store' }).then(y => y.json()); } kiBib(); } };
  if (!arten.includes(kiFilter)) kiFilter = '';
  const einsetzen = x => {
    const l = x.art === 'animation' ? LIST.filter(a => 'v_' + a.id in SCHEMA.vorne).map(a => [a.id, a.label]) : x.art === 'sound' ? Object.entries(SCHEMA.vorne).filter(([, f]) => f.type === 'soundupload').map(([k, f]) => [k, f.label.replace(/^Sound: /, '')]) : x.art === 'musik' ? null : S.spiele.map(s => [s.id, s.name]); if (!l) return null;
    const sel = h('select', { 'aria-label': 'Wo einsetzen?' }, h('option', { value: '' }, x.art === 'animation' ? 'Welche Animation ersetzen?' : x.art === 'sound' ? 'Bei welcher Ansage?' : 'Bei welchem Hintergrund?'), x.art === 'hintergrund' ? h('option', { value: '+' }, '+ als neuen Hintergrund anlegen') : null, ...l.map(([v, t]) => h('option', { value: v }, t))); const z = (x.p || {}).ziel; if (z && l.some(([v]) => v === z.id)) sel.value = z.id;
    return h('div', { class: 'row' }, sel, h('button', { class: 'b p', onclick: () => (sel.value ? tun(x, { aktion: 'verwenden', ziel: sel.value === '+' ? { neu: true } : { id: sel.value } }) : toast('Wähl zuerst aus, wo es hin soll.', 'warn')) }, 'Einsetzen')); };
  const schalter = x => { if (!('an' in x)) return null; const i = h('input', { type: 'checkbox', onchange: () => tun(x, { an: i.checked }) }); i.checked = !!x.an; return h('label', { class: 'row', style: 'gap:6px' }, i, x.art === 'musik' ? 'in der Playlist „Eigene Musik“' : 'als Knopf am Tablet'); };
  box.append(h('h2', {}, 'Meine Bibliothek'), arten.length > 1 ? h('div', { class: 'tabs' }, ...['', ...arten].map(a => h('button', { class: a === kiFilter ? 'on' : '', onclick: () => { kiFilter = a; kiBib(); } }, a ? KI_ART[a][0] + ' ' + KI_ART[a][1] : 'Alles'))) : null,
    h('div', { class: 'ki-liste' }, ...KI.liste.filter(x => !kiFilter || x.art === kiFilter).map(x => h('div', { class: 'card ki-x', 'data-id': x.id },
      x.datei ? h('audio', { src: x.datei, controls: '', preload: 'none' }) : h('div', { class: 'ki-filme' }, ...['hoch', 'quer'].filter(f => x[f]).map(f => h('video', { src: vorschau(x[f]), class: f, controls: '', loop: '', preload: 'metadata' }))),
      h('input', { type: 'text', value: x.name, 'aria-label': 'Name', maxlength: 60, onchange: e => tun(x, { name: e.target.value }) }), h('small', { class: 'hint' }, KI_ART[x.art][1] + ' · ' + new Date(x.at).toLocaleDateString('de-DE') + ' · ' + dollar(x.preis)), einsetzen(x), schalter(x),
      h('div', { class: 'row' }, h('button', { class: 'b', onclick: () => { const p = x.p || {}; Object.assign(kiForm, { art: x.art, text: p.text || '', formate: p.formate || ['hoch', 'quer'], scharf: !!p.scharf, stil: p.stil || kiForm.stil, stimmung: p.stimmung || kiForm.stimmung, tempo: p.tempo || kiForm.tempo, ziel: p.ziel || null }); if (p.sekunden) kiForm.sekunden[x.art] = p.sekunden; kiPreis = null; kiFormular(); scrollTo(0, 0); } }, '🪄 Neu generieren'),
        h('button', { class: 'b', onclick: () => { if (confirm('„' + x.name + '“ löschen? Das geht nicht rückgängig.')) tun(x, { aktion: 'loeschen' }); } }, 'Löschen'))))));
}
function kiKonto() {
  const box = $('#ki-konto'); box.innerHTML = ''; if (!KI.schluessel) return; const l = h('input', { type: 'number', min: 0, max: 200, step: 1, value: KI.limit, id: 'ki-limit', style: 'width:110px', onchange: async () => { const r = await kiPost('limit', { limit: l.value === '' ? NaN : Number(l.value) }); if (r.fehler) l.value = KI.limit; else { toast('✓ Gespeichert'); kiPreis = null; kiZeichnen(true); } } });
  box.append(h('div', { class: 'card' }, h('h2', {}, 'Konto und Limit'), field('Höchstens im Monat ausgeben ($)', l), h('p', { class: 'hint' }, 'Ist das Limit erreicht, wird nichts mehr erzeugt. Gezählt wird, was dieses Programm erzeugt. Abgebrochene Aufträge zählen vorsichtshalber mit.'),
    h('div', { class: 'row' }, h('button', { class: 'b', onclick: async () => { if (confirm('fal.ai-Schlüssel entfernen? Deine Bibliothek bleibt.') && !(await kiPost('schluessel', { loeschen: true })).fehler) kiZeichnen(true); } }, 'Schlüssel entfernen'))));
}
// ---------- Version und „Was ist neu?“ ----------
const NEU_ART = { neu: 'Neu', besser: 'Besser', behoben: 'Behoben' };
const neuEintrag = x => h('section', { class: 'neu-v' }, h('h3', {}, x.titel, h('small', {}, 'Version ' + x.version + ' · ' + x.datum.split('-').reverse().join('.'))), h('ul', {}, ...x.punkte.map(([a, t]) => h('li', {}, h('i', { class: 'neu-art ' + a }, NEU_ART[a] || a), h('span', {}, t)))));
const verlaufHolen = () => fetch('/api/verlauf', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
const neuGelesen = () => { S.neu = 0; return post('/api/verlauf', {}); };
async function neuPage(haupt) {
  const m = h('div', { id: 'neu' }); haupt.append(m); const D = await verlaufHolen(); if (page.id !== 'neu' || !m.isConnected) return; m.append(h('h1', {}, 'Was ist neu?'));
  if (!D) return m.append(h('p', { class: 'hint' }, 'Keine Antwort vom Programm. Bitte die Seite neu laden.'));
  m.append(h('p', { class: 'hint' }, 'Du nutzt Version ' + D.version + '. Neues steht oben.'), h('div', { class: 'card' }, ...D.verlauf.map(neuEintrag))); if (D.neu.length) neuGelesen();
}
// nach einem Update einmal von selbst, aber nie während eines Streams (S.neu ist dann 0) und nicht vor der ersten Einrichtung
async function neuZeigen() {
  if (!S.neu || page.id === 'neu' || page.id === 'anleitung' || $('#neu-fenster')) return; const D = await verlaufHolen(); if (!D || !D.neu.length || $('#neu-fenster')) return;
  const zu = () => { d.close(); d.remove(); }, d = h('dialog', { id: 'neu-fenster', 'aria-labelledby': 'neu-titel' }, h('h2', { id: 'neu-titel' }, '🎁 Was ist neu?'), h('div', { class: 'neu-liste' }, ...D.verlauf.filter(x => D.neu.includes(x.version)).map(neuEintrag)),
    h('div', { class: 'row' }, h('button', { class: 'b p', onclick: () => { neuGelesen(); zu(); } }, 'Verstanden'), h('button', { class: 'b', onclick: () => { neuGelesen(); zu(); go('neu'); } }, 'Ganzer Verlauf')));
  d.addEventListener('cancel', e => { e.preventDefault(); neuGelesen(); zu(); }); document.body.append(d); d.showModal();
}
// ---------- Programm & Updates (nur Windows-Fassung) ----------
function programmPage(m) {
  const P = S.programm || {}; if (!P.an) return m.append(h('h1', {}, 'Programm & Updates'), h('p', { class: 'hint' }, 'Diese Seite gibt es nur in der Windows-Fassung.'));
  const U = P.update, L = P.lizenz, datum = t => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const text = { ruhe: 'Du hast die neueste Version.', suche: 'Sehe nach …', laden: `Version ${U.version} wird geladen: ${U.prozent} % von ${U.mb} MB`, bereit: `Version ${U.version} ist geladen und wird beim nächsten Programmstart eingesetzt.`,
    gefunden: `Version ${U.version} ist da.`, pause: `Version ${U.version}: wartet, bis der Stream vorbei ist.`, fehler: U.fehler, uebersprungen: U.fehler }[U.phase] || '';
  const tun = async (daten, knopf) => { if (knopf) knopf.disabled = true; try { const r = await (await post('/api/programm', daten)).json(); toast(r.fehler || r.label || '✓ Erledigt', r.fehler ? 'err' : ''); if (r.update) { S.programm = r; render(); renderNav(); } } catch { toast('Keine Verbindung zum Programm', 'err'); } if (knopf) knopf.disabled = false; };
  m.append(h('h1', {}, 'Programm & Updates'),
    h('div', { class: 'card' }, h('h2', {}, 'Version ' + P.version), h('p', {}, text || 'Noch nicht nachgesehen.'),
      U.phase === 'laden' ? h('progress', { max: 100, value: U.prozent, style: 'width:100%' }) : '',
      h('div', { class: 'row' },
        U.phase === 'bereit' ? h('button', { class: 'b p', onclick: e => tun({ aktion: 'installieren' }, e.target) }, 'Jetzt installieren (Neustart)') : h('button', { class: 'b', onclick: e => tun({ aktion: 'suchen' }, e.target) }, 'Nach Updates sehen')),
      P.live && U.phase === 'bereit' ? h('p', { class: 'hint' }, 'Gerade wird gestreamt – installieren geht erst danach.') : '',
      h('label', { class: 'check' }, (() => { const i = h('input', { type: 'checkbox', onchange: e => tun({ aktion: 'auto', an: e.target.checked }) }); i.checked = P.auto; return i; })(), ' Updates automatisch laden und beim Start einsetzen'),
      h('p', { class: 'hint' }, 'Während eines Streams wird nie geladen oder neu gestartet. Startet eine neue Version nicht, läuft von selbst wieder die vorige. Deine Einstellungen bleiben bei jedem Update erhalten.')),
    h('div', { class: 'card' }, h('h2', {}, 'Lizenz'), h('p', {}, L.ok ? `Freigeschaltet für ${L.name} (Code ${L.code})` + (L.art === 'vip' ? ' · V.I.P.' : L.bezahltBis ? ' · Abo bezahlt bis ' + datum(L.bezahltBis) : '') : (L.grund || 'Nicht freigeschaltet')),
      L.ok && L.gueltigBis && L.art === 'vip' ? h('p', { class: 'hint' }, 'Gültig bis ' + datum(L.gueltigBis)) : '',
      h('button', { class: 'b', onclick: e => { if (confirm('Diesen PC abmelden? Danach läuft Micha’s Saugut Live hier erst wieder nach Eingabe des Lizenzcodes. Einstellungen bleiben erhalten.')) tun({ aktion: 'abmelden' }, e.target); } }, 'Diesen PC abmelden'),
      h('p', { class: 'hint' }, 'Zum Umziehen auf einen neuen PC: hier abmelden, dort mit demselben Code freischalten.')));
}
// ---------- Sicherung ----------
async function sicherungPage(haupt) {
  const m = h('div', { id: 'sicherung' }); haupt.append(m); let D = null; try { D = await (await fetch('/api/sicherung', { cache: 'no-store' })).json(); } catch {} if (page.id !== 'sicherung' || !m.isConnected) return;
  if (!D) { m.append(h('p', {}, 'Keine Antwort vom Programm.')); return; }
  const gr = b => (b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB'), zeit = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }), tag = t => t.split('-').reverse().join('.'), neu = () => { if (page.id === 'sicherung') render(); };
  const tun = async d => { try { const r = await post('/api/sicherung', d), j = await r.json(); if (!r.ok) toast(j.fehler || 'Das hat nicht geklappt', 'warn'); return r.ok ? j : null; } catch { toast('Keine Verbindung zum Programm', 'warn'); return null; } };
  const gesperrt = D.live ? 'Gerade läuft ein Stream (oder es kamen in den letzten 20 Minuten noch Ereignisse). Einspielen startet Micha’s Saugut Live neu und geht erst danach.' : '';
  const neustart = async (d, frage) => { if (!confirm(frage)) return; const alt = D.start, j = await tun(d); if (!j) return;
    if (!j.neustart) { m.replaceChildren(h('div', { class: 'card' }, h('b', {}, 'Bitte Micha’s Saugut Live jetzt einmal neu starten.'), h('p', {}, 'Beim Start wird der neue Stand eingesetzt.'))); return; }
    m.replaceChildren(h('div', { class: 'card', id: 'sich-warten' }, h('b', {}, '⏳ Micha’s Saugut Live startet neu …'), h('p', { class: 'hint' }, 'Das dauert ein paar Sekunden. Die Seite lädt sich danach selbst.')));
    for (let i = 0; i < 120; i++) { await new Promise(r => setTimeout(r, 1000)); try { const x = await (await fetch('/api/sicherung', { cache: 'no-store' })).json(); if (x.start !== alt) { location.hash = 'sicherung'; location.reload(); return; } } catch {} }
    m.replaceChildren(h('div', { class: 'card warnbox' }, h('b', {}, 'Micha’s Saugut Live antwortet nicht.'), h('p', {}, 'Bitte einmal von Hand neu starten.'))); };
  m.append(h('h1', {}, 'Sicherung'), h('p', { class: 'hint' }, 'Eine Datei mit allen Profilen und Einstellungen, der Zuschauerliste und deinen eigenen Videos, Bildern und Tönen. Damit holst du alles zurück oder ziehst auf einen anderen PC oder Server um.'));
  if (D.letztes) m.append(h('div', { class: 'card' + (D.letztes.ok && !D.letztes.warn ? '' : ' warnbox'), id: 'sich-ergebnis' }, h('b', {}, (D.letztes.ok && !D.letztes.warn ? '✓ ' : '⚠ ') + D.letztes.text)));
  const laden = h('button', { class: 'b p', id: 'sich-laden', onclick: () => { h('a', { href: '/api/sicherung/datei', download: '' }).click(); toast('Sicherung wird zusammengestellt …'); } }, '⬇ Sicherung herunterladen');
  m.append(h('div', { class: 'card' }, h('h2', {}, 'Sichern'), h('p', {}, D.dateien ? `Einstellungen und ${D.dateien === 1 ? 'eine eigene Datei' : D.dateien + ' eigene Dateien'} (${gr(D.bytes)}).` : 'Einstellungen (eigene Dateien hast du noch keine hochgeladen).'), h('div', { class: 'row' }, laden),
    h('p', { class: 'hint' }, 'Passwörter, Schlüssel und Anmeldungen sind nie dabei. Die trägst du nach einem Umzug neu ein. Die Datei enthält Namen deiner Zuschauer, gib sie deshalb nicht weiter. Mitgelieferte Animationen und Musik fehlen absichtlich, die bringt das Programm selbst mit.')));
  const B = D.bereit, ein = h('div', { class: 'card', id: 'sich-ein' }, h('h2', {}, 'Einspielen')); m.append(ein);
  if (B) { const z = [`Stand vom ${B.art === 'kopie' ? new Date(B.at).toLocaleDateString('de-DE') : zeit(B.at)}` + (B.namen.length ? ` (${B.namen.join(' + ')})` : ''), B.dateien === null ? 'Nur Einstellungen. Eigene Dateien und Zuschauerliste bleiben, wie sie sind.' : `Ersetzt werden: Einstellungen${B.gaeste ? ', Zuschauerliste' : ''} und alle eigenen Dateien (${B.dateien} in der Sicherung).`];
    ein.append(h('p', {}, h('b', {}, '✓ Geprüft und bereit. Noch ist nichts geändert.')), h('ul', {}, ...z.map(x => h('li', {}, x)), B.fehlen ? h('li', { class: 'warntext' }, B.fehlen === 1 ? 'Eine eigene Datei fehlt dort und muss danach neu gewählt werden.' : B.fehlen + ' eigene Dateien fehlen dort und müssen danach neu gewählt werden.') : null, B.neuEintragen.length ? h('li', { class: 'warntext' }, 'Danach neu eintragen: ' + B.neuEintragen.join(', ') + '.') : null),
      gesperrt ? h('p', { class: 'warntext' }, gesperrt) : '', h('div', { class: 'row' }, h('button', { class: 'b p', id: 'sich-einspielen', ...(gesperrt ? { disabled: '' } : {}), onclick: () => neustart({ aktion: 'einspielen', id: B.id }, 'Diesen Stand jetzt einspielen? Micha’s Saugut Live startet dabei neu. Der jetzige Stand bleibt als „vorheriger Stand“ erhalten.') }, 'Jetzt einspielen'), h('button', { class: 'b', id: 'sich-verwerfen', onclick: async () => { await tun({ aktion: 'verwerfen' }); neu(); } }, 'Abbrechen'))); }
  else { const meld = h('p', { class: 'hint warntext', id: 'sich-fehler' }), balken = h('progress', { max: 100, value: 0, style: 'width:100%;display:none' }), datei = h('input', { type: 'file', accept: '.zip,application/zip', id: 'sich-datei', style: 'display:none' });
    const waehlen = h('button', { class: 'b', id: 'sich-waehlen', onclick: () => datei.click() }, '📂 Sicherung auswählen …');
    datei.onchange = () => { const f = datei.files[0]; if (!f) return; meld.textContent = ''; waehlen.disabled = true; balken.style.display = ''; waehlen.textContent = '⏳ wird geladen und geprüft …'; const x = new XMLHttpRequest(); x.open('POST', '/api/sicherung/pruefen'); x.setRequestHeader('x-mm', '1'); x.upload.onprogress = e => (balken.value = e.loaded / e.total * 100);
      const ende = t => { waehlen.disabled = false; waehlen.textContent = '📂 Sicherung auswählen …'; balken.style.display = 'none'; datei.value = ''; meld.textContent = t; };
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} if (x.status === 200) neu(); else ende(j.fehler || 'Das hat nicht geklappt.'); }; x.onerror = () => ende('Die Übertragung wurde abgebrochen.'); x.send(f); };
    ein.append(h('p', {}, 'Die Datei wird zuerst geprüft. Geändert wird erst, wenn du danach „Jetzt einspielen“ drückst.'), h('div', { class: 'row' }, waehlen, datei), balken, meld); }
  if (D.vorher) m.append(h('div', { class: 'card', id: 'sich-vorher' }, h('h2', {}, 'Vorheriger Stand'), h('p', {}, `So war es vor dem letzten Einspielen (${zeit(D.vorher.at)}, ${gr(D.vorher.bytes)}).`), gesperrt ? h('p', { class: 'warntext' }, gesperrt) : null, h('div', { class: 'row' },
    h('button', { class: 'b', id: 'sich-zurueck', ...(gesperrt ? { disabled: '' } : {}), onclick: () => neustart({ aktion: 'zurueck' }, 'Zum vorherigen Stand zurückgehen? Micha’s Saugut Live startet dabei neu.') }, '↩ Zurückholen'), h('button', { class: 'b', onclick: async () => { if (!confirm('Den vorherigen Stand endgültig löschen?')) return; await tun({ aktion: 'vorher-loeschen' }); neu(); } }, 'Löschen (Platz frei machen)'))));
  m.append(h('div', { class: 'card', id: 'sich-auto' }, h('h2', {}, 'Tägliche Kopien'), h('p', {}, 'Micha’s Saugut Live legt jeden Tag von selbst eine Kopie der Einstellungen an und behält die letzten 14. Praktisch, wenn du dich verstellt hast.'), D.auto.length ? h('div', { class: 'row' }, ...D.auto.map(t => h('button', { class: 'b', 'data-tag': t, onclick: async e => { e.currentTarget.disabled = true; await tun({ aktion: 'kopie', tag: t }); neu(); scrollTo(0, 0); } }, tag(t)))) : h('p', { class: 'hint' }, 'Noch keine vorhanden.'),
    h('p', { class: 'hint' }, 'Diese Kopien liegen auf demselben Gerät. Gegen einen Defekt hilft nur eine heruntergeladene Sicherung an einem anderen Ort.')));
}
// Verlinkte Szenen: Hochkant-Szene schaltet mit der Hauptszene um. Steckt in Aitum Vertical und Restream Vertical, kein extra Plugin.
const verlinktKarte = () => h('div', { class: 'card', id: 'verlinkte-szenen', style: 'margin:10px 0' }, h('b', {}, '🔗 Verlinkte Szenen: hochkant schaltet mit'), h('p', { class: 'hint' }, 'Dafür brauchst du kein extra Plugin, das kann dein Hochkant-Plugin schon. Einmal verknüpft, wechselt die Hochkant-Szene von selbst mit, wenn du oder Micha’s Saugut Live die normale OBS-Szene umschaltest.'),
  h('ol', {}, h('li', {}, 'In OBS die normale Szene anklicken, zum Beispiel „Gaming“.'), h('li', {}, 'Im Hochkant-Fenster (Dock „Vertical“) oben die passende Hochkant-Szene auswählen.'), h('li', {}, 'Direkt neben der Szenen-Auswahl auf das Schloss klicken. Geschlossenes Schloss heißt: verknüpft.'), h('li', {}, 'Für jede Szene wiederholen, danach einmal hin und her schalten und schauen, ob beide Bilder mitgehen.')),
  h('p', { class: 'hint' }, 'Anderer Weg: im Dock „Vertical Scenes“ Rechtsklick auf die Hochkant-Szene → „Linked Scenes“ → normale Szene anhaken.'));
// Werbefilm: ansehen, im Stream zeigen, löschen (und zurückholen)
function filmPage(m) {
  const F = S.film || {}, neu = async (weg, text) => { const r = await post('/api/film', { weg }).catch(() => null); if (!r || !r.ok) return toast('Hat nicht geklappt', 'warn'); S.film = (await r.json()).film; toast(text); render(); };
  m.append(h('h1', {}, '📽️ Werbefilm'));
  if (!F.datei) return m.append(h('p', { class: 'hint' }, 'Der Film ist noch nicht geladen. Schau in ein paar Minuten noch einmal nach.'));
  if (F.weg) return m.append(h('div', { class: 'card' }, h('p', {}, 'Der Werbefilm ist gelöscht. Es gibt keinen Knopf mehr dafür, auch nicht nach einem Update.'), h('button', { class: 'b', id: 'film-zurueck', onclick: () => neu(false, 'Werbefilm ist wieder da') }, 'Film zurückholen')));
  m.append(h('p', { class: 'hint' }, '45 Sekunden über Micha’s Saugut Live. Er läuft über dem ganzen Bild: hochkant in der Hochkant-Quelle, quer in der Quer-Quelle, beide starten zusammen. Alarme warten so lange, die Hintergrundmusik wird leise.'),
    h('div', { class: 'card sti', style: 'max-width:720px' }, h('div', { class: 'sti-filme' }, ...['quer', 'hoch'].map(f => h('video', { src: F[f] + '#t=3', controls: '', preload: 'metadata', playsinline: '', class: f }))),
      h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('button', { class: 'b p', id: 'film-start', onclick: () => schalten('film', 'Werbefilm') }, '▶ Im Stream zeigen / beenden'), h('button', { class: 'b', id: 'film-weg', onclick: () => { if (confirm('Werbefilm löschen? Der Knopf am Tablet verschwindet. Du kannst ihn hier wieder zurückholen.')) neu(true, 'Werbefilm gelöscht'); } }, 'Löschen'))),
    h('p', { class: 'hint' }, 'Am Tablet liegt der Knopf unter „Ansagen“. STOPP beendet den Film sofort.'));
}
// Übergänge zum Herunterladen, in OBS als „Stinger“ einzubauen. OBS lässt neue Übergänge nicht von außen anlegen, deshalb die Anleitung.
async function stingerPage(haupt) {
  const m = h('div', { id: 'stinger' }); haupt.append(m); let L = []; try { L = (await (await fetch('/api/stinger', { cache: 'no-store' })).json()).liste; } catch {} if (page.id !== 'stinger' || !m.isConnected) return;
  m.append(h('h1', {}, 'Szenen-Übergänge für OBS'), h('p', {}, 'Statt hart umzuschalten, fliegt beim Szenenwechsel eine kurze Animation mit Sound durchs Bild. Solange sie alles verdeckt, wechselt OBS dahinter die Szene.'));
  const FN = { hoch: 'Hochkant (TikTok)', quer: 'Quer (Twitch, YouTube)' };
  m.append(h('h2', {}, '1. Aussuchen und speichern'), h('div', { class: 'sti-liste' }, ...L.map(x => {
    const filme = ['quer', 'hoch'].filter(f => x[f]).map(f => { const v = h('video', { src: x[f], preload: 'metadata', playsinline: '', class: f }); v.volume = .7; v.addEventListener('loadedmetadata', () => { if (v.paused) v.currentTime = 1; }, { once: true }); return [f, v]; });
    return h('div', { class: 'card sti', 'data-sti': x.id }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('b', {}, x.name), x.privat ? h('span', { class: 'pill' }, 'nur für dich') : null), h('div', { class: 'sti-filme' }, ...filme.map(([, v]) => v)),
      h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('button', { class: 'b', onclick: () => { m.querySelectorAll('video').forEach(v => { v.pause(); v.muted = true; }); filme.forEach(([, v], i) => { v.muted = i > 0; v.currentTime = 0; v.play().catch(() => {}); }); } }, '▶ Ansehen'),
        ...filme.map(([f]) => h('button', { class: 'b p', 'data-laden': f, onclick: () => { h('a', { href: x[f], download: x[f].split('/').pop() }).click(); toast('Gespeichert im Ordner „Downloads“'); } }, '⬇ ' + (f === 'hoch' ? 'Hochkant' : 'Quer'))))); })));
  if (!L.length) m.append(h('p', { class: 'hint' }, 'Die Übergänge sind noch nicht geladen. Schau in ein paar Minuten noch einmal nach.'));
  m.append(h('h2', {}, '2. In OBS einbauen (einmalig)'), h('div', { class: 'card', id: 'stinger-anleitung' }, h('ol', {}, h('li', {}, 'Lege die Datei auf dem Stream-PC in einen festen Ordner, zum Beispiel „Dokumente\\OBS“. OBS spielt sie immer von dort ab, also nicht verschieben oder löschen.'),
    h('li', {}, 'In OBS im Bereich „Szenenübergänge“ auf + klicken und „Stinger“ wählen. Den Bereich siehst du nicht? Oben im Menü Docks → „Szenenübergänge“ anhaken.'), h('li', {}, 'Einen Namen eingeben, zum Beispiel „Mein Übergang“, dann OK.'), h('li', {}, 'Bei „Videodatei“ auf „Durchsuchen“ und die gespeicherte Datei auswählen.'),
    h('li', {}, 'Übergangspunkttyp: „Zeit“. ', h('b', {}, 'Übergangspunkt: 1000 ms.'), ' Das ist der Moment, in dem das Bild ganz verdeckt ist. Der Wert passt für alle Übergänge hier.'),
    h('li', {}, 'Audioüberwachung so lassen. Bei „Audio-Überblendungsstil“ passt „Überblenden“. Mit OK schließen.'), h('li', {}, 'Den neuen Übergang im Bereich „Szenenübergänge“ ausgewählt lassen. Ab jetzt läuft er bei jedem Szenenwechsel, auch wenn Micha’s Saugut Live umschaltet.')),
    h('p', { class: 'hint' }, 'Die Beschriftungen können je nach OBS-Version etwas anders heißen. Neue Übergänge lassen sich in OBS nicht von außen anlegen, deshalb musst du diesen Schritt einmal selbst machen.')),
    h('h2', {}, '3. Hochkant-Bild (Aitum Vertical oder Restream Vertical)'), h('div', { class: 'card' }, h('ol', {}, h('li', {}, 'Das Hochkant-Bild hat eigene Übergänge: im Menü Docks → „Vertical Scene Transitions“ anhaken.'), h('li', {}, 'Dort genauso + → „Stinger“, aber die Hochkant-Datei nehmen und wieder 1000 ms eintragen.')), h('p', { class: 'hint' }, 'Hörst du den Sound doppelt, weil beide Bilder gleichzeitig laufen? Dann den Ton nur beim Quer-Übergang lassen und beim Hochkant-Übergang leiser stellen.')), verlinktKarte());
}
async function deckPage(haupt) {
  const m = h('div'); haupt.append(m); let D = {}, C = {}; try { [D, C] = await Promise.all(['/api/mod', '/api/clip'].map(u => fetch(u, { cache: 'no-store' }).then(r => r.json()))); } catch {} if (page.id !== 'deck') return;
  const auto = h('input', { type: 'checkbox' }); auto.checked = C.auto !== false; auto.onchange = async () => { await post('/api/clip', { auto: auto.checked }); toast('✓ Gespeichert'); };
  const hochC = h('input', { type: 'checkbox' }); hochC.checked = C.hoch !== false; hochC.onchange = async () => { await post('/api/clip', { hoch: hochC.checked }); toast('✓ Gespeichert'); };
  const code = h('div'), holen = async an => { const r = await post('/api/mod/deck', { an }), j = await r.json().catch(() => ({})); if (!r.ok) return toast(j.fehler === 'PIN fehlt' ? 'Bitte erst unter „Moderation“ die PIN eingeben' : j.fehler || 'Das hat nicht geklappt', 'warn'); if (!an) { toast('✓ Freigabe gelöscht'); return render(); }
    const i = h('input', { type: 'text', readonly: '', value: j.code, onclick: e => e.target.select() }); code.replaceChildren(h('p', {}, 'Dieser Code erscheint nur einmal. Trage ihn in der Stream-Deck-App bei einer Live-Studio-Taste unter „Freigabe-Code“ ein:'), i); i.select(); };
  m.append(h('h1', {}, 'Stream Deck & Clips'), h('div', { class: 'card' }, h('b', {}, 'Stream-Deck-Plugin'), h('p', { class: 'hint' }, 'Für das Stream Deck mit 15 Tasten, braucht die Stream-Deck-App ab Version 7.1.'),
      h('ol', {}, h('li', {}, 'Diese Seite am Stream-PC öffnen, Datei laden und doppelklicken, dann „Installieren“.'), h('li', {}, 'In der Stream-Deck-App ein neues, leeres Profil anlegen.'), h('li', {}, 'Rechts unter „Micha’s Saugut Live“ die Aktion „Tastenfeld“ auf alle 15 Tasten ziehen. Belegung, Symbole und Ordner erscheinen von selbst.'), h('li', {}, 'Bleibt alles grau: eine Taste anklicken und unten die Adresse prüfen: ', h('b', {}, location.origin))),
      h('div', { class: 'row' }, h('button', { class: 'b p', onclick: () => h('a', { href: '/streamdeck/Live-Studio.streamDeckPlugin', download: 'Live-Studio.streamDeckPlugin' }).click() }, '⬇ Plugin laden')), h('p', { class: 'hint' }, 'Lieber selbst sortieren? Die Aktion „Einzelne Funktion“ legt genau eine Funktion auf eine beliebige Taste.')),
    h('div', { class: 'card' }, h('b', {}, 'Moderation auf dem Stream Deck'), h('p', { class: 'hint' }, 'Schutzschild und langsamer Chat bei Twitch brauchen eine eigene Freigabe, damit nicht jedes Gerät im Heimnetz moderieren kann. Der Code kann nur diese beiden Schalter bedienen, niemanden sperren.'),
      h('p', {}, h('span', { class: 'pill ' + (D.deck ? 'ok' : '') }, D.deck ? 'Freigabe erteilt' : 'keine Freigabe')), h('div', { class: 'row' }, D.frei ? h('button', { class: 'b' + (D.deck ? '' : ' p'), onclick: () => holen(true) }, D.deck ? 'Neuen Code erzeugen' : 'Code erzeugen') : h('button', { class: 'b', onclick: () => go('moderation') }, 'Erst PIN eingeben →'), D.deck && D.frei ? h('button', { class: 'b', onclick: () => holen(false) }, 'Freigabe löschen') : null), code),
    h('div', { class: 'card' }, h('b', {}, 'Clip-Knopf'), h('p', { class: 'hint' }, 'Speichert die letzten Sekunden aus OBS als Video auf dem Stream-PC, im Aufnahme-Ordner von OBS. Mit Aitum Vertical oder Restream Vertical kommt ein zweites Video vom Hochkant-Bild dazu.'),
      C.fehler ? h('p', { class: 'warntext' }, C.fehler) : null, h('ol', {}, h('li', {}, 'In OBS: Einstellungen → Ausgabe → „Wiederholungspuffer aktivieren“ anhaken.'), h('li', {}, 'Als Länge 60 Sekunden eintragen, dann OK.')),
      h('label', { class: 'row', style: 'gap:8px' }, auto, 'Puffer mit dem Stream automatisch starten'), h('label', { class: 'row', style: 'gap:8px;margin-top:8px' }, hochC, 'Auch vom Hochkant-Bild speichern (braucht eins der beiden Plugins)'), h('div', { class: 'row', style: 'margin-top:10px' }, h('span', { class: 'pill ' + (C.laeuft ? 'ok' : '') }, C.laeuft ? 'Puffer läuft' : 'Puffer ist aus'), h('button', { class: 'b', onclick: async () => { const j = await (await post('/api/clip', { puffer: !C.laeuft })).json(); toast(j.label, j.ok ? '' : 'warn'); render(); } }, C.laeuft ? 'Puffer stoppen' : 'Puffer starten'), h('button', { class: 'b p', onclick: async () => { const j = await (await post('/api/aktion', { id: 'clip' })).json(); toast(j.label, j.ok ? '' : 'warn'); render(); } }, '🎬 Clip speichern'))),
    h('div', { class: 'card log' }, h('b', {}, 'Gespeicherte Clips'), ...((C.liste || []).length ? C.liste.map(x => h('div', {}, new Date(x.at).toLocaleString('de-DE') + (x.streamMin === null ? '' : ' · Minute ' + x.streamMin) + (x.anlass ? ' · ' + x.anlass : '') + (x.datei ? ' · ' + x.datei : '') + (x.hoch ? ' · auch hochkant' : ''))) : [h('div', {}, 'Noch keine.')])));
}
// ---------- Einstellungsseiten aus dem Schema ----------
let feldNr = 0; function field(label, input, extra) { const z = 'input:not([type=file]):not([type=color]),select,textarea', i = input && input.nodeType === 1 ? (input.matches(z) ? input : input.querySelector(z)) : null; if (i && !i.id) i.id = 'fe' + ++feldNr; return h('div', { class: 'f' }, h('label', i ? { for: i.id } : {}, label), h('div', {}, input, extra || null)); }
// ---------- Sichern: sofort, nichts geht still verloren, zehn Sekunden Zeit zum Zurücknehmen ----------
let pending = {}, pendingProfil = '', timer = null, sendet = false;
const offenDa = () => Object.keys(pending).length > 0, tippt = () => !!document.activeElement && document.activeElement.matches('input:not([type=checkbox]):not([type=radio]),select,textarea');
const saveZeigen = (text, fehler) => { const b = $('#save'); b.firstElementChild.textContent = text || 'Änderungen werden gespeichert …'; b.classList.toggle('fehler', !!fehler); b.classList.toggle('show', offenDa() || sendet); };
function queueSave(bereich, key, value) { if (offenDa() && pendingProfil !== S.profil) speichernLos(); pendingProfil = S.profil; (pending[bereich] ||= {})[key] = value; S[bereich][key] = value; clearTimeout(timer); timer = setTimeout(speichernLos, 600); saveZeigen(); }
async function speichernLos() {
  if (sendet || !offenDa()) return; sendet = true; const p = pending, prof = pendingProfil; pending = {}; let r = null, j = {};
  try { r = await fetch('/api/settings', { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1', 'x-profil': prof }, body: JSON.stringify(p), signal: AbortSignal.timeout(10000) }); j = await r.json().catch(() => ({})); } catch {} sendet = false;
  if (r && r.ok) { gespeichert(j.rueck); if (p.vorne && 'discordAdresse' in p.vorne && $('#dcKarte')) $('#dcKarte').pruefen(); if (p.vorne && $('#werbeKarte') && Object.keys(p.vorne).some(k => /^(werb|wq)/.test(k))) $('#werbeKarte').pruefen(); if (offenDa()) speichernLos(); return saveZeigen(); }
  if (r && r.status >= 400 && r.status < 500) { saveZeigen(); return toast('Nicht gespeichert: ' + (j.fehler || 'Das Programm hat die Änderung abgelehnt.'), 'err'); }
  if (offenDa() && pendingProfil !== prof) { saveZeigen(); return toast('Nicht gespeichert: Die Verbindung war weg, als das Profil umgeschaltet wurde. Bitte die letzte Änderung wiederholen.', 'err'); } pendingProfil = prof;
  for (const [b, w] of Object.entries(p)) pending[b] = { ...w, ...(pending[b] || {}) };   // Neueres gewinnt
  saveZeigen('⚠ Noch nicht gespeichert. Keine Verbindung, ich versuche es weiter …', true); clearTimeout(timer); timer = setTimeout(speichernLos, 3000);
}
addEventListener('beforeunload', e => { if (offenDa() || sendet) { e.preventDefault(); e.returnValue = ''; } });
function gespeichert(rueck, text) { toast(text || '✓ Gespeichert', '', rueck ? ['Rückgängig', zurueckNehmen] : null); if (rueck) letzterSchritt = Date.now(); }
let letzterSchritt = 0;
async function zurueckNehmen() {
  if (offenDa()) await speichernLos(); const r = await post('/api/rueckgaengig', {}).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; if (!r || !r.ok || j.ok === false) return toast(j.fehler || 'Das hat nicht geklappt', 'err');
  if (document.activeElement) document.activeElement.blur(); await reload(); const n = (j.rueck || []).length; toast('↶ Zurückgenommen', '', n ? ['Noch einen Schritt zurück', zurueckNehmen] : null); if (n) letzterSchritt = Date.now();
}
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.defaultPrevented && !tippt() && page.id !== 'ansicht' && Date.now() - letzterSchritt < 600000) { e.preventDefault(); zurueckNehmen(); } });
addEventListener('unhandledrejection', e => { if (e.reason instanceof TypeError && /fetch|network|load failed/i.test(e.reason.message)) toast('Keine Verbindung zum Programm. Das ist gerade nicht passiert.', 'err'); });
// ---------- Regie auf der Übersicht: was läuft, Notfall, Musik, Ton ----------
const uhr = ms => { const x = Math.max(0, Math.floor(ms / 1000)), h2 = Math.floor(x / 3600); return (h2 ? h2 + ':' + String(Math.floor(x / 60) % 60).padStart(2, '0') : Math.floor(x / 60)) + ':' + String(x % 60).padStart(2, '0'); };
const tun = async (id, label, mehr) => { const r = await post('/api/aktion', { id, label, ...mehr }).catch(() => null), d = r ? await r.json().catch(() => ({})) : {}; toast(r && r.ok && d.ok !== false ? [d.label || label, d.hinweis].filter(Boolean).join(' · ') : d.fehler || d.label || 'Keine Verbindung, nichts passiert', r && r.ok && d.ok !== false ? (d.hinweis ? 'warn' : '') : 'err'); return d; };
function regieKarte() {
  const A = S.ansage || {}, T = S.ton || {}, M = S.musik || {}, laeuft = M.titel && M.titel !== 'aus', k = h('div', { class: 'card', id: 'regie' }), titel = (M.liste || []).find(x => x.id === M.titel);
  const b = (id, l, an, mehr) => h('button', { class: 'b' + (an ? ' an' : ''), 'aria-pressed': String(!!an), onclick: () => tun(id, l, mehr) }, l);
  k.append(A.id ? h('p', { class: 'regie-an' }, h('b', {}, '📣 „' + A.name + '“ steht gerade im Stream'), ' ', h('button', { class: 'b', onclick: () => tun('szene:weiter', 'Weiter') }, '🚀 Weiter')) : '',
    h('div', { class: 'row' }, b('szene:brb', '🚶 BRB', A.id === 'brb'), b('szene:pause', '☕ Pause', A.id === 'pause'), b('szene:technik', '🛠️ Technik', A.id === 'technik'), b('szene:weiter', '🚀 Weiter'),
      h('button', { class: 'b' + (T.mikroStumm ? ' rot' : ''), title: T.grund || '', ...(T.mikroStumm === null || T.mikroStumm === undefined ? { onclick: () => go('ton') } : { onclick: () => tun('mikro', 'Mikrofon') }) }, T.mikroStumm ? '🔇 Mikrofon ist stumm' : T.mikroStumm === false ? '🎙️ Mikrofon an' : '🎙️ Mikrofon wählen'),
      h('button', { class: 'b stopp', title: 'Beendet Animation, Warteschlange, Stimme und Effekte sofort', onclick: () => tun('stopp', 'STOPP') }, '⛔ STOPP')),
    h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'b', onclick: () => post('/api/musik', { titel: laeuft ? 'aus' : 'an' }) }, laeuft ? '🔇 Musik aus' : '🎵 Musik an'), laeuft && (titel || {}).dateien > 1 ? h('button', { class: 'b', onclick: () => post('/api/musik', { weiter: true }) }, '⏭ Nächstes Stück') : null,
      h('span', { class: 'hint', style: 'margin:0' }, laeuft ? 'Läuft: ' + ((titel || {}).name || M.titel) : 'Musik ist aus'), h('span', { style: 'flex:1' }), h('button', { class: 'b', onclick: () => go('ton') }, '🎚️ Ton & Lautstärken')));
  return k;
}
// ---------- Ton ----------
function tonPage(m) {
  const T = S.ton || { alle: [] }, W = S.tonWahl || { mikro: [], regler: [], pause: false }, echt = (T.alle || []).filter(x => !x.eigen), sichern = async p => { const r = await post('/api/ton', p).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; if (!r || !r.ok) return toast(j.fehler || 'Das hat nicht geklappt', 'err'); Object.assign(W, p); S.tonWahl = W; if (j.ton) S.ton = j.ton; toast('✓ Gespeichert'); render(); };
  m.append(h('h1', {}, 'Ton & Mikrofon'), h('p', { class: 'hint' }, 'Alle Lautstärken an einem Ort. Dieselben Regler findest du am Tablet unter „Musik“.'));
  const regler = (label, b, key) => { const f = SCHEMA[b][key]; return f ? field(label, control(b, key, { ...f, options: { ...(f.options || {}), suffix: ' %' } })) : null; };
  m.append(h('h2', {}, 'Töne aus Saugut Live'), h('div', { class: 'card' }, regler('🎁 Alarme & Animationen', 'vorne', 'lautstaerke'), regler('🗣️ Danke-Stimme', 'vorne', 'ttsLautstaerke'), regler('📣 Sounds der Ansagen', 'vorne', 'szeneSoundLaut'), regler('💗 Like-Sound', 'vorne', 'likeSoundLaut'), regler('🧾 Bondrucker', 'vorne', 'spLaut'), regler('🎵 Musik', 'hinten', 'musikLautstaerke'), regler('🌲 Geräusche zum Hintergrund', 'hinten', 'atmoLautstaerke')));
  m.append(h('h2', {}, 'Mikrofon und Töne aus OBS'));
  if (!T.obs) { m.append(h('div', { class: 'card info' }, h('span', { style: 'flex:1' }, T.grund || 'OBS ist nicht verbunden.'), h('button', { class: 'b p', onclick: () => go('obs') }, 'OBS verbinden'))); return; }
  const haken = (feld, n) => { const i = h('input', { type: 'checkbox', 'aria-label': n }); i.checked = W[feld].includes(n) || (!W[feld].length && (feld === 'mikro' ? T.mikro.includes(n) : T.regler.some(x => x.name === n))); i.onchange = () => { const jetzt = W[feld].length ? W[feld] : feld === 'mikro' ? T.mikro : T.regler.map(x => x.name); sichern({ [feld]: i.checked ? [...new Set([...jetzt, n])] : jetzt.filter(x => x !== n) }); }; return i; };
  m.append(h('div', { class: 'card', style: 'overflow-x:auto' }, echt.length ? h('table', { class: 'tab', id: 'ton-tab' }, h('tr', {}, ...['Quelle in OBS', 'Ist mein Mikrofon', 'Regler am Tablet', 'Jetzt'].map(t => h('th', {}, t))), ...echt.map(x => h('tr', {}, h('td', {}, h('b', {}, x.name)), h('td', {}, haken('mikro', x.name)), h('td', {}, haken('regler', x.name)),
    h('td', {}, h('button', { class: 'b' + (x.stumm ? ' rot' : ''), onclick: () => tun('ton', x.name, { name: x.name, stumm: !x.stumm }) }, x.stumm ? '🔇 stumm' : '🔊 ' + String(x.db).replace('.', ',') + ' dB'))))) : 'In OBS gibt es keine Quelle mit Ton.'),
    h('p', { class: 'hint' }, 'Der Mikrofon-Knopf am Tablet und am Stream Deck schaltet alle angehakten Mikrofone zusammen. Lauter als 0 dB stellt Saugut Live nie ein.'));
  const p = h('input', { type: 'checkbox', id: 'ton-pause' }); p.checked = !!W.pause; p.onchange = () => sichern({ pause: p.checked });
  m.append(h('div', { class: 'card' }, h('label', { class: 'row', style: 'gap:10px' }, p, h('span', {}, h('b', {}, 'Bei „BRB“ und „Pause“ das Mikrofon stumm schalten'), h('br'), 'Mit „Weiter“ geht es wieder an. Nach einem Neustart des Programms oder wenn du es selbst stumm hattest, bleibt es stumm.'))));
}
// Stream vom Tablet starten und beenden
function ablaufKarte() {
  const A = S.ablauf || {}, sichern = async e => { const r = await post('/api/ablauf', { einstellungen: e }).catch(() => null), j = r ? await r.json().catch(() => ({})) : {}; if (!r || !r.ok) return toast(j.fehler || 'Das hat nicht geklappt', 'err'); S.ablauf = j; toast('✓ Gespeichert'); render(); };
  const an = h('input', { type: 'checkbox', id: 'ablauf-an' }); an.checked = !!A.an; an.onchange = () => sichern({ an: an.checked }); const zahl = (k, min, max) => { const i = h('input', { type: 'number', min, max, value: A[k], style: 'width:90px' }); i.onchange = () => sichern({ [k]: Number(i.value) }); return i; };
  return h('div', { class: 'card', id: 'ablauf-karte' }, h('h2', { style: 'margin-top:0' }, 'Stream vom Tablet starten'), h('label', { class: 'row', style: 'gap:10px' }, an, 'Knöpfe „Stream beginnen“ und „Stream beenden“ am Tablet zeigen'),
    A.an ? field('Sekunden „Startet gleich“ vor dem Start', zahl('vorlauf', 3, 60)) : null, A.an ? field('Sekunden „Danke & Tschüss“ vor dem Ende', zahl('ende', 5, 180)) : null, A.an && A.grund ? h('p', { class: 'hint warntext' }, A.grund) : null,
    h('p', { class: 'hint' }, 'Geschaltet wird OBS, so wie es eingerichtet ist. Der Knopf muss zwei Sekunden gedrückt werden, dazu kommt die Mod-PIN und ein Countdown zum Abbrechen. Eine eigene Hochkant-Leinwand (Restream oder Aitum) startest du weiter in OBS, und TikTok LIVE Studio lässt sich von außen nicht starten.'));
}
function tabletKarte() {
  const box = h('div', { class: 'row', style: 'gap:18px;align-items:center' }, h('span', { class: 'hint' }, 'Adresse wird geholt …'));
  (async () => { let E = {}; try { E = await (await fetch('/api/einrichtung', { cache: 'no-store' })).json(); } catch {} const adr = (S.programm && S.programm.an ? E.adressen || [] : [location.origin]).map(a => a + '/aktion'); if (!box.isConnected && !box.parentNode) return;
    if (!adr.length) return box.replaceChildren(h('span', { class: 'warntext' }, 'Dieser PC ist gerade mit keinem Heimnetz verbunden.')); const q = await fetch('/api/qr?text=' + encodeURIComponent(adr[0])).then(r => r.json()).catch(() => null);
    box.replaceChildren(q && q.qr ? qrBild(q.qr) : '', h('div', {}, h('p', { style: 'margin:0 0 8px' }, 'Mit der Kamera vom Tablet oder Handy scannen. Es muss im selben WLAN sein.'), ...adr.map(a => h('div', { class: 'copy', style: 'margin:6px 0' }, h('code', { style: 'font-size:17px' }, a), h('button', { class: 'b', onclick: e => copy(a, e.target) }, 'Kopieren'))))); })();
  return box;
}
function qrBild(z) { const n = z.length + 8, ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', `0 0 ${n} ${n}`); s.setAttribute('class', 'qr'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'QR-Code zur Tablet-Steuerung'); s.setAttribute('shape-rendering', 'crispEdges'); let d = ''; z.forEach((r, y) => [...r].forEach((c, x) => { if (c === '1') d += `M${x + 4} ${y + 4}h1v1h-1z`; })); p.setAttribute('d', d); s.append(p); return s; }
// „Im Stream testen“ dort, wo man etwas ändert
const T_ = (alert, l, x) => [l, () => post('/api/test', { alert, extraSettings: { username: 'Testnutzer', avatar: '/icon-klein.png', ...x } })], K_ = (id, l) => [l, () => post('/api/aktion', { id, label: l })];
const PROBEN = { ereignis: [T_('tiktok-follower', 'Neuer Follower'), T_('tiktok-share', 'Geteilt'), T_('tiktok-superFan', 'Superfan'), T_('tiktok-treasureChest', 'Schatzkiste')], geschenk: [T_('tiktok-gift', 'Rose', { giftName: 'Rose', coins: 1, giftAmount: 1 })], stufe: [[1, 'klein'], [300, 'mittel'], [2000, 'groß'], [20000, 'riesig']].map(([c, l]) => T_('tiktok-gift', l, { giftName: 'Testgeschenk', coins: c, giftAmount: 1 })),
  likestufen: [100, 1000, 10000].map(n => T_('mm-like-stufe', n.toLocaleString('de-DE') + ' Likes', { stufe: n })), likes: [T_('tiktok-like', '10 Likes', { amount: 10 })], twitch: [T_('twitch-follower', 'Follower'), T_('twitch-subscriber', 'Abo', { subPlan: '1000' }), T_('twitch-bits', '500 Bits', { amount: 500 }), T_('twitch-raid', 'Raid mit 42', { viewers: 42 })], youtube: [T_('youtube-subscriber', 'Abo'), T_('youtube-member', 'Mitglied'), T_('youtube-superchat', 'Super Chat 10 €', { amount: 10, currency: 'EUR', message: 'Weiter so!' })],
  name: [T_('tiktok-follower', 'Neuer Follower')], sprache: [T_('tiktok-gift', 'Rose', { giftName: 'Rose', coins: 1, giftAmount: 5 }), T_('tiktok-follower', 'TikTok-Follower'), T_('twitch-subscriber', 'Twitch-Abo', { subPlan: '1000' })], zuschauer: [T_('mm-zuschauer', '25 Zuschauer', { username: '', kanal: 'gesamt', stufe: 25 })],
  chat: [['Nachricht', () => post('/api/test-chat', { plattform: 'tiktok', name: 'Testnutzer', text: 'Hallo zusammen, wie geht’s? 😄' })]], szenen: [K_('szene:start', 'Startet gleich'), K_('szene:pause', 'Pause'), K_('szene:brb', 'BRB'), K_('szene:technik', 'Technik'), K_('szene:ende', 'Ende'), K_('szene:aus', '✕ Ansage weg')], abspann: [K_('abspann', 'Abspann')], top: [K_('top:zeigen', 'Einmal zeigen')], effekt: [K_('effekt:schnee', 'Schnee'), K_('effekt:konfetti', 'Konfetti'), K_('effekt:aus', '⏹ Stopp')], rad: [K_('rad', 'Glücksrad')], tafel: [K_('tafel', 'Infotafel')] };
function probenZeile(tab) {
  const l = PROBEN[String(tab || '').replace(/q$/, '')]; if (!l) return null; const live = (S.obsKurz || {}).stream;
  return h('div', { class: 'card proben' + (live ? ' live' : '') }, h('b', {}, live ? '🔴 Testen (du bist live, Zuschauer sehen das!)' : '▶ Im Stream testen'), ...l.map(([n, los]) => h('button', { class: 'b', onclick: async () => { if (offenDa()) await speichernLos(); await los(); toast((S.quellenListe || []).some(q => q.rolle === 'vorne') ? '„' + n + '“ läuft in deinen Browserquellen' : 'Geschickt, aber in OBS ist keine Animationsquelle verbunden. Zu sehen ist nichts.', (S.quellenListe || []).some(q => q.rolle === 'vorne') ? '' : 'warn'); } }, n)),
    /^(ereignis|twitch|youtube|geschenk|stufe)$/.test(tab) ? h('button', { class: 'b', style: 'margin-left:auto', onclick: () => go('vorne', 'sprache') }, '🗣️ Was die Stimme dazu sagt') : null);
}
// Namen der beiden Kameras (gelten in Studio, Tablet und Stream Deck)
const kam = n => ((S && S.kameras) || {})[n] || { name: 'Kamera ' + n, ico: '📷' }, kamLang = n => (/kamera|cam/i.test(kam(n).name) ? kam(n).name : kam(n).name + '-Kamera');
function control(bereich, key, f) {
  const v = S[bereich][key];
  const set = val => queueSave(bereich, key, val);
  switch (f.type) {
    case 'checkbox': { const i = h('input', { type: 'checkbox' }); i.checked = !!v; i.onchange = () => set(i.checked); return i; }
    case 'textarea': { const i = h('textarea', { rows: f.rows || 4, placeholder: f.placeholder || '' }); i.value = v ?? ''; i.oninput = () => set(i.value); return i; }
    case 'number': { const i = h('input', { type: 'number', value: v ?? '' }); i.oninput = () => set(i.value === '' ? '' : Number(i.value)); return i; }
    case 'colorpicker': { const i = h('input', { type: 'color', value: v || '#ffffff' }); i.oninput = () => set(i.value); return i; }
    case 'dropdown': { const i = h('select'); for (const [k, l] of Object.entries(f.options || {})) { const o = h('option', { value: k }, l); if (k === v) o.selected = true; i.append(o); } i.onchange = () => set(i.value); return i; }
    case 'slider': { const o = f.options || {}; const i = h('input', { type: 'range', min: o.min ?? 0, max: o.max ?? 100, step: o.step ?? 1, value: v ?? 0 });
      const val = h('span', { class: 'val' }, (v ?? 0) + (o.suffix || '')); i.oninput = () => { val.textContent = i.value + (o.suffix || ''); set(Number(i.value)); }; return h('span', {}, i, val); }
    case 'videoupload': case 'soundupload': case 'imageupload': return mediaControl(bereich, key, f, v);
    default: { const i = h('input', { type: 'text', value: v ?? '', placeholder: f.placeholder || '' }); i.oninput = () => set(i.value); return i; }
  }
}
function mediaControl(bereich, key, f, v) {
  const isVideo = f.type === 'videoupload';
  const fallback = bereich !== 'vorne' ? '' : key.startsWith('vq_') ? S.vorne.medienAdresse + key.slice(3) + '-quer.mp4' : key.startsWith('v_') ? S.vorne.medienAdresse + key.slice(2) + '.mp4' : '';
  const src = v || fallback;
  const prev = f.type === 'imageupload' && src ? h('img', { src, alt: '', class: 'bildvor' }) : isVideo && src ? h('video', { src: vorschau(src), muted: '', preload: 'metadata', onclick: e => { e.target.muted = !e.target.muted; e.target.currentTime = 0; e.target.play(); } }) : null;
  const file = h('input', { type: 'file', accept: f.accept || (isVideo ? 'video/*' : f.type === 'imageupload' ? 'image/*' : 'audio/*'), style: 'display:none' });
  const info = h('code', {}, v ? v : (fallback ? 'Standard: ' + fallback : 'keine Datei'));
  file.onchange = async () => { const fl = file.files[0]; if (!fl) return; info.textContent = 'lädt hoch …';
    const r = await post(`/api/upload/${bereich}/${key}?name=${encodeURIComponent(fl.name)}`, fl, true).catch(() => null);
    if (r && r.ok) { await reload(); gespeichert((await r.json().catch(() => ({}))).rueck, '✓ Hochgeladen'); } else { const t = r ? (await r.json().catch(() => ({}))).fehler : 'Keine Verbindung zum Programm'; info.textContent = 'Nicht hochgeladen: ' + (t || 'Datei zu groß oder falsches Format'); toast(info.textContent, 'err'); } };
  const neuBei = bereich !== 'vorne' ? null : isVideo && /^vq?_/.test(key) ? kiKnopf('animation', { typ: 'animation', id: key.replace(/^vq?_/, '') }, [key.startsWith('vq_') ? 'quer' : 'hoch']) : f.type === 'soundupload' ? kiKnopf('sound', { typ: 'sound', id: key }) : null;
  return h('div', { class: 'media' }, prev, info, h('button', { class: 'b', onclick: () => file.click() }, 'Eigene Datei …'), neuBei,
    v ? h('button', { class: 'b', onclick: async () => { await post('/api/settings', { [bereich]: { [key]: '' } }); await reload(); } }, 'Standard') : null, file);
}
// Glücksrad & Mitmachen: Zeilen zusammenklicken (gespeichert als Text in den Einstellungen „vorne“)
function mitmachenPage() {
  const m = $('#main'), V = S.vorne, speichern = async (k, v) => { V[k] = v; const r = await post('/api/settings', { vorne: { [k]: v } }); if (r.ok) gespeichert((await r.json().catch(() => ({}))).rueck); else toast('Nicht gespeichert', 'err'); };
  const FARB = ['rot', 'grün', 'blau', 'gelb', 'orange', 'lila', 'pink', 'türkis', 'weiß'], EFF = { schnee: '❄️ Schneefall', konfetti: '🎊 Konfetti', herzen: '💗 Herzen', sterne: '✨ Sterne', disco: '🪩 Disco', feuerwerk: '🎆 Feuerwerk' };
  const aktionen = (wert, mitRad, neu) => { const s = h('select', { onchange: () => neu(s.value) }), dazu = (z, v, l) => { const o = h('option', { value: v }, l); z.append(o); }, gr = (l, f) => { const g = h('optgroup', { label: l }); f(g); s.append(g); };
    if (mitRad) dazu(s, 'rad', '🎡 Glücksrad drehen'); else dazu(s, '', 'nur Text');
    gr('Licht', g => FARB.forEach(f => dazu(g, 'licht:' + f, '💡 Licht ' + f))); gr('Effekt', g => Object.entries(EFF).filter(([k]) => !istZu('effekt:' + k)).forEach(([k, l]) => dazu(g, 'effekt:' + k, l))); if (!istZu('orakel')) dazu(s, 'orakel', '🔮 Orakel-Spruch');
    gr('Szene wechseln (60 Sekunden, dann zurück)', g => S.spiele.filter(x => !lookZu(x.id)).forEach(x => dazu(g, 'look:' + x.id + ':60', '🎬 ' + x.name)));
    if (wert && ![...s.options].some(o => o.value === wert)) dazu(s, wert, wert); s.value = wert || (mitRad ? 'rad' : ''); return s; };
  // Editor: rows = Liste von Arrays, zelle(row, speichern) = Bedienelemente
  const editor = (rows, zelle, leer, sichern, knopf) => { const box = h('div', {}), zeichne = () => { box.innerHTML = ''; rows.forEach((r, i) => box.append(h('div', { class: 'mitzeile' }, ...zelle(r, () => sichern(rows)), h('button', { class: 'b', title: 'Zeile löschen', onclick: () => { rows.splice(i, 1); zeichne(); sichern(rows); } }, '✕'))));
      box.append(h('button', { class: 'b', onclick: () => { rows.push(leer()); zeichne(); const l = box.querySelectorAll('.mitzeile'); l[l.length - 1].querySelector('input').focus(); } }, '+ ' + knopf)); }; zeichne(); return box; };
  m.append(h('h1', {}, 'Glücksrad & Mitmachen'), h('p', { class: 'hint' }, 'Was Zuschauer auslösen können. Speichert sofort. Von Hand geht alles am Tablet unter „Effekte“.'));
  const felder = String(V.radFelder || '').split('\n').filter(z => z.trim()).map(z => { const [t, ...r] = z.split('|').map(x => x.trim()); return { t, g: r.find(x => x && !isNaN(Number(x.replace(',', '.')))) || '1', a: r.find(x => /^((licht|effekt|look):|orakel$)/.test(x)) || '' }; });
  m.append(h('div', { class: 'card' }, h('h2', {}, '🎡 Felder im Glücksrad'), h('p', { class: 'hint' }, 'Höchstens 16. Bitte nur Spaß-Aktionen, keine Gewinne: Bits und Geschenke dürfen nicht der Einsatz für etwas Wertvolles sein.'),
    editor(felder, (r, los) => { const g = h('select', { title: 'Wie oft', onchange: () => { r.g = g.value; los(); } }, ...[['0.5', 'selten'], ['1', 'normal'], ['2', 'oft'], ['4', 'sehr oft']].map(([v, l]) => h('option', { value: v }, l))); if (![...g.options].some(o => o.value === r.g)) g.append(h('option', { value: r.g }, r.g + '×')); g.value = r.g;
      return [h('input', { type: 'text', value: r.t, maxlength: 60, placeholder: 'z. B. 10 Liegestütze', onchange: e => { r.t = e.target.value.replace(/[|\n]/g, ' ').trim(); los(); } }), g, aktionen(r.a, false, a => { r.a = a; los(); })]; },
      () => ({ t: '', g: '1', a: '' }), l => speichern('radFelder', l.filter(r => r.t).map(r => [r.t, r.g, r.a].filter(Boolean).join(' | ')).join('\n')), 'Feld'),
    h('div', { class: 'row' }, h('button', { class: 'b p', onclick: async () => { const r = await (await post('/api/aktion', { id: 'rad', name: 'Probe' })).json(); toast(r.label); } }, '▶ Probe drehen (im Stream)'))));
  const an = h('input', { type: 'checkbox', onchange: e => speichern('mitAn', e.target.checked) }); an.checked = V.mitAn !== false;
  m.append(h('div', { class: 'card' }, field('Geschenke, Bits & Co. lösen Aktionen aus', an)));
  for (const [k, titel, hinweis, bsp] of [['mitTiktok', 'TikTok', 'Name des Geschenks auf Englisch (Rose, Finger Heart …), „500 Likes“ (Stufe je Zuschauer) oder „Community“ (gemeinsames Like-Ziel). Das Rad besser über Likes statt über Geschenke starten.', 'Rose'],
    ['mitTwitch', 'Twitch', '„100 Bits“ = genau 100, „ab 100 Bits“ = 100 oder mehr, „Punkte: Glücksrad“ = Kanalpunkte-Belohnung mit genau diesem Namen.', '100 Bits'], ['mitYoutube', 'YouTube', '„Super Chat ab 2“ = Betrag in der Währung des Zuschauers.', 'Super Chat ab 2']]) {
    const rows = String(V[k] || '').split('\n').filter(z => z.includes('=')).map(z => { const i = z.lastIndexOf('='); return { w: z.slice(0, i).trim(), a: z.slice(i + 1).trim() }; });
    m.append(h('div', { class: 'card' }, h('h2', {}, titel), h('p', { class: 'hint' }, hinweis), editor(rows, (r, los) => [h('input', { type: 'text', value: r.w, maxlength: 60, placeholder: 'z. B. ' + bsp, onchange: e => { r.w = e.target.value.replace(/[=\n]/g, ' ').trim(); los(); } }), aktionen(r.a, true, a => { r.a = a; los(); })],
      () => ({ w: '', a: 'rad' }), l => speichern(k, l.filter(r => r.w).map(r => r.w + ' = ' + r.a).join('\n')), 'Auslöser'),
      h('div', { class: 'row' }, h('button', { class: 'b', onclick: async () => { const r = await (await post('/api/aktion', { id: 'tafel', plattform: titel.toLowerCase() })).json(); toast(r.label); } }, '📋 Infotafel im Stream zeigen'))));
  }
  const zu = (t, l) => h('button', { class: 'b', onclick: () => go('vorne', t) }, l);
  m.append(h('div', { class: 'card' }, h('h2', {}, 'Feinheiten'), h('p', { class: 'hint' }, 'Platz und Größe im Bild, Ansagetexte, Chat-Befehle (!licht, !rad), Lichtdauer und wie oft die Infotafel erscheint.'), h('div', { class: 'row' }, zu('rad', 'Glücksrad'), zu('mitmachen', 'Licht & Chat-Befehle'), zu('tafel', 'Infotafel'))));
}
const VERSTECKT = (b, k) => b === 'vorne' ? LAGE_FELD.test(k) : b === 'hinten' && /^monQ?(Ecken|Perspektive(Unten)?)$/.test(k);   // stellt man in der Bildschirm-Ansicht ein
const animFeld = (b, k) => b === 'vorne' && /^(an|v|vq|l|ab)_(.+)$/.exec(k);
const offen = new Set(), aufklappen = feld => { const a = /^(?:an|v|vq|l|ab)_(.+)$/.exec(feld), g = gruppeVon(feld); if (a) offen.add('a:' + a[1]); else if (g) offen.add(g[1]); };
const klappe = (id, attrs, kopf, inhalt) => { const d = h('details', attrs, h('summary', {}, kopf)), fuellen = () => { if (d.dataset.da) return; d.dataset.da = 1; d.append(inhalt()); };   // Inhalt erst beim Aufklappen (Vorschau-Videos)
  if (offen.has(id)) { d.open = true; fuellen(); } d.addEventListener('toggle', () => { if (d.open) { offen.add(id); fuellen(); } else offen.delete(id); }); return d; };
const schonOffen = new Set();
function settingsPage(bereich) {
  const m = $('#main'), schema = SCHEMA[bereich], cur = schema.bereich ? reiter(bereich) : null, K = kachelZu(bereich, cur) || { name: cur, text: '', ziel: [bereich, cur], ico: '' }; page.tab[bereich] = cur || undefined;
  const kopf = h('div', { class: 'row kopf' }, h('h1', {}, K.ico + ' ' + K.name)); m.append(kopf, h('p', { class: 'hint' }, K.text + ' Änderungen gelten sofort.'));
  if (anZu().reiter.includes(cur)) m.append(h('div', { class: 'card info', id: 'anlass-zu' }, h('span', { style: 'flex:1' }, 'Dieser Anlass ist gerade zu. Was du hier einstellst, wirkt erst, wenn er wieder offen ist.'), h('button', { class: 'b', onclick: () => go('anlaesse') }, 'Anlässe')));
  if (K.ziel[2]) m.append(h('div', { class: 'tabs format' }, ...[[K.ziel[1], '📱 Hochkant (TikTok)'], [K.ziel[2], '🖥️ Quer (Twitch)']].map(([t, l]) => h('button', { class: t === cur ? 'on' : '', 'data-tab': t, onclick: () => go(bereich, t) }, l))));
  let fields = Object.entries(schema).filter(([k, f]) => k !== 'bereich' && !VERSTECKT(bereich, k) && (!cur || !f.visibleIf || [].concat(f.visibleIf.equals).includes(cur))).sort((a, b) => (a[1].order || 0) - (b[1].order || 0));
  const mitLage = bereich === 'vorne' ? Object.entries(schema).some(([k, f]) => LAGE_FELD.test(k) && f.visibleIf && [].concat(f.visibleIf.equals).includes(cur)) || /^(glas|topq?|discord|werbung|werbequelle|zielq?|streamprintq?|name|szenen)$/.test(cur) : bereich === 'hinten' && /^(f[123]q?|mon)$/.test(cur);
  if (mitLage) kopf.append(h('button', { class: 'b', title: 'Mit der Maus schieben, drehen und vergrößern', onclick: () => ansichtZu(cur) }, '📐 Im Bild verschieben'));
  if (bereich === 'vorne' && cur === 'discord') m.append(discordKarte()); if (bereich === 'vorne' && /^werb/.test(cur)) m.append(werbeKarte(cur)); if (bereich === 'vorne') { const pz = probenZeile(cur); if (pz) m.append(pz); }
  if (bereich === 'aktion') m.append(h('div', { class: 'card', id: 'tablet-adresse' }, h('h2', { style: 'margin-top:0' }, 'So kommt die Steuerung aufs Tablet'), tabletKarte()), ablaufKarte());
  // Warnung: Reiter für ein Format, für das gerade keine Quelle verbunden ist (häufigster Grund für „es ändert sich nichts“)
  if (bereich === 'hinten' && /^f[123]q?$/.test(page.tab[bereich] || '')) {
    const t = page.tab[bereich], quer = t.endsWith('q'), ql = (S.quellenListe || []).filter(q => q.rolle === 'hinten');
    const passend = ql.filter(q => q.format === (quer ? 'quer' : 'hoch')).length, andere = ql.length - passend;
    if (!passend) m.append(h('div', { class: 'card warnbox' }, h('b', {}, '⚠ Keine ' + (quer ? 'Quer-' : 'Hochkant-') + 'Quelle verbunden'),
      h('p', {}, 'Änderungen für dieses Format siehst du nur in einer Quelle mit der Adresse ', h('code', {}, location.origin + '/quelle/hinten-' + (quer ? 'quer' : 'hoch')), '. ',
        andere ? 'Deine verbundene Quelle ist ' + (quer ? 'hochkant' : 'quer') + ' – wechsle hier oben auf „' + (quer ? 'Hochkant' : 'Quer') + '“ oder ändere in OBS die Adresse der Quelle.' : 'Gerade ist gar keine Hintergrund-Quelle verbunden (OBS offen?).')));
  }
  if (bereich === 'hinten' && /^f[123]q?$/.test(page.tab[bereich] || '')) {
    const k = { 1: 'spiel', 2: 'drucker', 3: 'schreibtisch' }[page.tab[bereich][1]], q = String((S.obs.quellen || {})[k] || '').split('\n').filter(Boolean).join(' + ');
    m.append(h('div', { class: 'card info' }, '🎥 OBS-Quelle(n) zu diesem Fenster: ', q ? h('b', {}, q) : h('i', {}, 'keine – Fenster blendet nur den Hintergrund aus'), ' ',
      h('button', { class: 'b', onclick: () => go('obs') }, q ? 'ändern' : 'Quelle zuordnen →')));
  }
  // Wichtiges oben, der Rest in Gruppen zum Aufklappen; Animationen als Liste (an/aus, Lautstärke, eigenes Video)
  const zeile = ([k, f]) => { const z = field(f.label, control(bereich, k, f)); z.dataset.feld = k; return z; }, haupt = [], gruppen = new Map(), anims = new Map();
  for (const x of fields) { const a = animFeld(bereich, x[0]), g = !a && gruppeVon(x[0]); if (a) { if (!anims.has(a[2])) anims.set(a[2], []); anims.get(a[2]).push(x); } else if (g) { if (!gruppen.has(g[1])) gruppen.set(g[1], { offen: g[2], liste: [] }); gruppen.get(g[1]).liste.push(x); } else haupt.push(x); }
  if (!haupt.length && gruppen.size === 1) { haupt.push(...[...gruppen.values()][0].liste); gruppen.clear(); }
  if (haupt.length) m.append(h('div', { class: 'card' }, ...haupt.map(zeile)));
  const g1 = (name, g) => { if (g.offen && !g.gesehen && !schonOffen.has(bereich + cur + name)) { schonOffen.add(bereich + cur + name); offen.add(name); } m.append(klappe(name, { class: 'card sek' }, name, () => h('div', {}, ...g.liste.map(zeile)))); };
  for (const [name, g] of gruppen) if (name !== TECHNIK) g1(name, g);
  if (anims.size) m.append(h('h2', {}, anims.size + ' Animationen'), h('div', { class: 'anis' }, ...[...anims].map(([id, l]) => { const a = LIST.find(x => x.id === id) || { id, datei: id + '.mp4' }, an = l.find(([k]) => k === 'an_' + id), eigen = S[bereich]['v_' + id] || S[bereich]['vq_' + id], name = a.label || (an ? an[1].label.replace(/: an$/, '') : id);
    const kasten = an ? control(bereich, 'an_' + id, an[1]) : null; if (kasten) { kasten.title = 'Animation an/aus'; kasten.setAttribute('aria-label', name + ' an/aus'); }
    const k = klappe('a:' + id, { class: 'ani', 'data-ani': id }, h('span', { class: 'ani-kopf' }, kasten, h('b', {}, name), eigen ? h('small', {}, 'eigenes Video') : null, h('button', { class: 'b', title: 'Mit Ton ansehen', onclick: e => { e.preventDefault(); vorspielen(a, name); } }, '▶')), () => h('div', {}, ...l.filter(([k]) => k !== 'an_' + id).map(([k, f]) => zeile([k, { ...f, label: f.label.startsWith(name + ': ') ? f.label.slice(name.length + 2).replace(/^./, c => c.toUpperCase()) : f.label }]))));
    return k; })));
  if (gruppen.has(TECHNIK)) g1(TECHNIK, gruppen.get(TECHNIK));
  if (bereich !== 'aktion') { const ql = (S.quellenListe || []).filter(q => q.rolle === bereich), hoch = ql.filter(q => q.format === 'hoch').length, quer = ql.filter(q => q.format === 'quer').length;
    m.append(h('p', { class: 'hint quellzeile' }, 'Verbunden: ', h('span', { class: 'pill ' + (hoch ? 'ok' : '') }, 'Hochkant ' + hoch), ' ', h('span', { class: 'pill ' + (quer ? 'ok' : '') }, 'Quer ' + quer), ' ', h('a', { href: '#quellen', onclick: e => { e.preventDefault(); go('quellen'); } }, 'Adressen für OBS'))); }
  // Nur diese Seite zurücksetzen – nicht alles auf einmal
  m.append(h('div', { class: 'row' }, h('button', { class: 'b', id: 'seite-standard', onclick: async () => { if (!confirm('„' + K.name + '“ auf die Vorgaben zurücksetzen (auch eigene Texte und Videos dieser Seite)? Alle anderen Seiten bleiben, wie sie sind.')) return; const r = await post('/api/settings', { standard: { bereich, felder: fields.map(([k]) => k) } }); const zr = r.ok ? (await r.json().catch(() => ({}))).rueck : null; await reload(); if (r.ok) gespeichert(zr, '✓ Zurückgesetzt'); else toast('Hat nicht geklappt', 'err'); } }, 'Diese Seite auf Standard')));
  if (/^topq?$/.test(cur || '')) $('#seite-standard').after(h('button', { class: 'b', id: 'top-leeren', onclick: async () => { if (confirm('Alle Top-Listen leeren, auch die Tage davor und „Insgesamt“? Das geht nicht rückgängig.')) await schalten('top:leeren', 'Top-Listen leeren'); } }, 'Top-Listen leeren'));
  if (page.feld) { const f = page.feld, a = animFeld(bereich, f); setTimeout(() => { const z = $('[data-feld="' + f + '"]') || (a && $('[data-ani="' + a[2] + '"]')); if (z) { z.scrollIntoView({ block: 'center' }); z.classList.add('blink'); } }, 30); page.feld = null; }
}
// ---------- Spiele & OBS ----------
function obsStatusPill(st) {
  const map = { verbunden: ['ok', 'verbunden'], verbinde: ['warn', 'verbinde …'], getrennt: ['err', 'getrennt'], fehler: ['err', 'Fehler'], aus: ['', 'aus'] };
  const [c, t] = map[(st || {}).status] || ['', '?']; return h('span', { class: 'pill ' + c }, (S.obs.app === 'streamlabs' ? 'Streamlabs' : 'OBS') + ': ' + t + (st && st.aktuell ? ' · Szene „' + st.aktuell + '“' : ''));
}
function sceneSelect(value, onchange, leer) {
  const sel = h('select', { onchange: e => onchange(e.target.value) });
  sel.append(h('option', { value: '' }, leer));
  const list = [...new Set([...(S.obsStatus.szenen || []), value].filter(Boolean))];
  for (const n of list) { const o = h('option', { value: n }, n); if (n === value) o.selected = true; sel.append(o); }
  return sel;
}
function obsPage(m) {
  const O = { ...S.obs };
  m.append(h('h1', {}, 'OBS / Streamlabs & Fenster-Quellen'), h('p', { class: 'hint' }, 'Gilt für OBS Studio und Streamlabs Desktop (Auswahl unten). Wählst du einen Hintergrund, springt OBS in die passende Szene, und umgekehrt. Geht ein Fenster auf oder zu, wird die zugehörige OBS-Quelle mit ein- und ausgeschaltet.'));
  const host = h('input', { type: 'text', value: O.host || '', placeholder: S.programm && S.programm.an ? '127.0.0.1' : 'IP des Stream-PCs, z. B. 192.168.1.20' });
  const SL = O.app === 'streamlabs';
  const port = h('input', { type: 'number', value: O.port || (SL ? 59650 : 4455) });
  const pw = h('input', { type: 'password', placeholder: O.passwort ? '•••••••• (gespeichert – nur zum Ändern ausfüllen)' : SL ? 'API-Token aus Streamlabs' : 'Passwort aus OBS' });
  const app = h('select', { onchange: () => { port.value = app.value === 'streamlabs' ? 59650 : 4455; pw.placeholder = app.value === 'streamlabs' ? 'API-Token aus Streamlabs' : 'Passwort aus OBS'; } },
    h('option', { value: 'obs', ...(SL ? {} : { selected: '' }) }, 'OBS Studio'), h('option', { value: 'streamlabs', ...(SL ? { selected: '' } : {}) }, 'Streamlabs Desktop'));
  const lwQ = h('input', { type: 'text', value: O.leinwandQuer || '', placeholder: 'automatisch (z. B. 1920x1080)' });
  const lwH = h('input', { type: 'text', value: O.leinwandHoch || '', placeholder: 'automatisch (z. B. 1080x1920)' });
  const an = h('input', { type: 'checkbox' }); an.checked = !!O.an;
  const folgen = h('input', { type: 'checkbox' }); folgen.checked = O.folgen !== false;
  const steuern = h('input', { type: 'checkbox' }); steuern.checked = O.steuern !== false;
  let sz = O.szeneZocken || '', sp = O.szeneParty || '';
  const verbunden = (S.obsStatus || {}).status === 'verbunden';
  // 1. Fenster ↔ Quellen (zuerst, weil man das am häufigsten sucht) – speichert sofort
  const qu = { spiel: '', drucker: '', schreibtisch: '', monitor: '', ...(O.quellen || {}) };
  const F = S.fensterSicht || {};
  const dl = h('datalist', { id: 'obs-quellen' }, ...(S.obsStatus.quellen || []).map(n => h('option', { value: n })));
  // Je Fenster mehrere OBS-Quellen (z. B. Hauptbild + eigene Quelle fürs Hochkant-Bild) – alle schalten gemeinsam
  const zeile = (k, ico, name, sicht) => {
    const namen = () => String(qu[k] || '').split('\n').map(x => x.trim()).filter(Boolean);
    const box = h('div', {});
    const speichern = async liste => { qu[k] = liste.join('\n'); const r = await post('/api/obs/quellen', { quellen: { [k]: qu[k] } });
      if (r.ok) { S.obs.quellen = (await r.json()).quellen; toast(liste.length ? name + ': ' + liste.map(x => '„' + x + '“').join(' + ') : name + ': keine OBS-Quelle mehr'); } zeichnen(); };
    const zeichnen = () => {
      box.innerHTML = '';
      const liste = namen(), bekannt = S.obsStatus.quellen || [];
      for (const [j, n] of liste.entries()) {
        const unbekannt = verbunden && bekannt.length && !bekannt.includes(n);
        box.append(h('div', { class: 'row', style: 'gap:6px;align-items:center;margin-bottom:4px' }, h('span', { class: 'pill' + (unbekannt ? '' : ' ok') }, n), j === 0 && k !== 'monitor' ? h('span', { class: 'hint' }, 'Hauptquelle (Lage & Größe)') : null,
          unbekannt ? h('span', { class: 'hint warntext' }, '⚠ gibt es in OBS nicht') : null,
          h('button', { class: 'b', title: 'Entfernen', onclick: () => speichern(liste.filter((_, x) => x !== j)) }, '✕')));
      }
      const i = h('input', { type: 'text', list: 'obs-quellen', placeholder: liste.length ? '+ weitere Quelle (z. B. fürs Hochkant-Bild) …' : (verbunden ? 'Quelle wählen oder Namen tippen …' : 'Namen der OBS-Quelle genau wie in OBS tippen') });
      const dazu = () => { const v = i.value.trim(); if (v && !liste.includes(v)) speichern([...liste, v]); };
      i.onchange = dazu; i.onkeydown = e => { if (e.key === 'Enter') dazu(); };
      box.append(i);
    };
    zeichnen();
    return h('div', { class: 'qzeile' }, h('div', { class: 'qname' }, h('span', { class: 'ico' }, ico), h('b', {}, name), h('span', { class: 'pill ' + (sicht ? 'ok' : '') }, sicht ? 'gerade zu' + ' sehen' : 'zu')), box);
  };
  const fr = S.fensterRegeln, frName = { 1: '🪟 Spielfenster', 2: kam(2).ico + ' ' + kam(2).name, 3: kam(3).ico + ' ' + kam(3).name, monitor: '📺 Wand-Monitor' };
  const frSichern = async () => { const r = await post('/api/fensterregeln', fr).catch(() => ({})); if (r.ok) S.fensterRegeln = Object.assign(fr, r.regeln); toast(r.ok ? '✓ Gespeichert' : 'Das hat nicht geklappt', r.ok ? '' : 'err'); };
  const frHaken = (an, text, wechsel) => h('label', { class: 'row', style: 'gap:7px;align-items:center;margin:0' }, h('input', { type: 'checkbox', ...(an ? { checked: '' } : {}), onchange: e => { wechsel(e.target.checked); frSichern(); } }), h('span', {}, text));
  m.append(h('h2', {}, 'Welche Fenster schließen sich gegenseitig?'), h('div', { class: 'card', id: 'fenster-regeln' },
    h('p', { class: 'hint' }, 'Schaltest du links ein Fenster ein, gehen die angehakten von selbst zu – am Tablet, im Studio, am Stream Deck und beim Wechsel zu einem Hintergrund mit Spielfenster. Klappt auch ohne OBS. Wird sofort gespeichert.'),
    ...[1, 2, 3].map(n => h('div', { class: 'row', style: 'gap:8px 20px;align-items:center;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid var(--line, #3b2d63)' }, h('b', { style: 'min-width:12.5em' }, frName[n] + ' an'), h('span', { class: 'hint', style: 'margin:0' }, 'schließt:'),
      ...[1, 2, 3, 'monitor'].filter(x => x !== n).map(x => frHaken(fr.zu[n].includes(x), frName[x], an => { fr.zu[n] = an ? [...fr.zu[n], x] : fr.zu[n].filter(y => y !== x); })))),
    h('div', { style: 'padding-top:12px' }, frHaken(fr.zurueck, 'Kamera wieder aus → Spielfenster kommt zurück, wenn sie es geschlossen hatte', an => { fr.zurueck = an; }))));
  m.append(h('h2', {}, 'Welche OBS-Quelle gehört zu welchem Fenster?'), h('div', { class: 'card' }, dl,
    h('p', { class: 'hint' }, 'Ist ein Fenster zu, werden alle eingetragenen Quellen in OBS ausgeblendet (in allen Szenen und Gruppen, in denen sie vorkommen) – und beim Öffnen wieder eingeblendet. Mehrere Quellen je Fenster möglich: Ist das Fenster offen, wählst du am Tablet aus, welche davon zu sehen ist. Liegt eine eigene Quelle fürs Hochkant-Bild in einer anderen Szene, bleibt sie dabei an. Spart Rechenleistung, z. B. bei Kameras. Leer lassen = nicht mitschalten. Wird sofort gespeichert.'),
    h('label', { class: 'row', style: 'gap:8px;align-items:center;flex-wrap:nowrap;margin:6px 0 10px' }, h('input', { type: 'checkbox', ...(S.obs.lage !== false ? { checked: '' } : {}), onchange: async e => { await post('/api/obs/quellen', { lage: e.target.checked }); S.obs.lage = e.target.checked; toast(e.target.checked ? 'Lage & Größe werden in OBS mitgeführt' : 'Lage & Größe nicht mehr mitführen'); } }),
      h('span', {}, h('b', {}, 'Lage & Größe in OBS mitführen'), ' – Spiel und Kameras werden in OBS genau in ihr Fenster gesetzt (Lage und Größe aus der Bildschirm-Ansicht). Aus = du stellst die Quellen in OBS selbst ein.')),
    h('label', { class: 'row', style: 'gap:8px;align-items:center;flex-wrap:nowrap;margin:6px 0 4px' }, h('input', { type: 'checkbox', id: 'obs-warten', ...(S.obs.warten !== false ? { checked: '' } : {}), onchange: async e => { const an = e.target.checked, r = await post('/api/obs/quellen', { warten: an }); if (r.ok) S.obs.warten = an; toast(r.ok ? (an ? 'Quelle kommt erst, wenn das Fenster offen ist' : 'Quelle und Fenster kommen gleichzeitig') : 'Das hat nicht geklappt', r.ok ? '' : 'warn'); } }),
      h('span', {}, h('b', {}, 'Quelle erst zeigen, wenn das Fenster offen ist'), ' – beim Wechsel gehen die alten Quellen sofort aus, die neue kommt, sobald ihr Fenster ganz da ist.')),
    h('label', { class: 'row', style: 'gap:8px;align-items:center;margin:0 0 10px 26px' }, 'Zusätzlich warten', (() => { const i = h('input', { type: 'number', id: 'obs-plus', min: 0, max: 5, step: .1, style: 'width:80px', value: (S.obs.wartenPlus || 0) / 1000 }); i.onchange = async () => { const ms = Math.round(Math.max(0, Math.min(5, Number(i.value) || 0)) * 1000), r = await post('/api/obs/quellen', { wartenPlus: ms }); if (r.ok) S.obs.wartenPlus = ms; i.value = ms / 1000; toast(r.ok ? '✓ Gespeichert' : 'Das hat nicht geklappt', r.ok ? '' : 'warn'); }; return i; })(), h('span', { class: 'hint', style: 'margin:0' }, 'Sekunden. Nur nötig, wenn die Quelle bei dir noch zu früh kommt, zum Beispiel beim Hintergrund vom Render-Server.')),
    zeile('spiel', '🪟', 'Spielfenster', F[1]), zeile('drucker', kam(2).ico, kamLang(2), F[2]), zeile('schreibtisch', kam(3).ico, kamLang(3), F[3]), zeile('monitor', '📺', kam(2).name + ' im Wand-Monitor', F['monitor-drucker']),
    !verbunden ? h('p', { class: 'hint warntext' }, 'OBS ist gerade nicht verbunden – deshalb gibt es keine Auswahlliste. Du kannst die Namen trotzdem eintippen, geschaltet wird sobald OBS verbunden ist.') : null));
  const fs = S.obs.fensterSzenen ||= {}, fsFeld = (nr, name) => field(name, sceneSelect(fs[nr] || '', async v => { fs[nr] = v; const r = await post('/api/obs/quellen', { fensterSzenen: { [nr]: v } }); toast(r.ok ? (v ? name + ' wechselt zu „' + v + '“' : name + ' wechselt keine Szene') : 'Das hat nicht geklappt', r.ok ? '' : 'err'); }, '– Szene nicht wechseln –'));
  m.append(h('h2', {}, 'Szenenwechsel beim Antippen eines Fensters'), h('div', { class: 'card', id: 'fenster-szenen' },
    h('p', { class: 'hint' }, 'Schaltest du das Fenster am Tablet, im Studio oder am Stream Deck ein, springt ' + (SL ? 'Streamlabs' : 'OBS') + ' in die gewählte Szene. Beim Ausschalten geht es zurück in die Szene von vorher. Hast du die Szene zwischendurch selbst gewechselt, bleibt sie. Wird sofort gespeichert.'),
    fsFeld(1, 'Spielfenster'), fsFeld(2, kamLang(2)), fsFeld(3, kamLang(3)), !verbunden ? h('p', { class: 'hint warntext' }, 'Die Szenenliste füllt sich, sobald die Verbindung steht.') : null));
  if (SL) {
    const out = h('div', {});
    m.append(h('h2', {}, 'Streamlabs per Knopfdruck einrichten'), h('div', { class: 'card' },
      h('p', { class: 'hint' }, 'Legt in Streamlabs die Browserquellen „Live-Studio Hintergrund“ und „Live-Studio Animationen“ an (hochkant und/oder quer, passend zu deinen Leinwänden), fügt sie in alle Szenen ganz oben ein, passt sie auf die Leinwand ein und blendet in der Hochkant-Leinwand nur die Hochkant-Quellen ein. Mehrfach drücken ist ungefährlich – vorhandene Quellen werden nur aktualisiert.'),
      h('div', { class: 'row' }, h('button', { class: 'b p', ...(verbunden ? {} : { disabled: '' }), onclick: async e => {
        e.target.disabled = true; out.innerHTML = ''; out.append(h('p', { class: 'hint' }, 'Richte ein …'));
        const r = await (await post('/api/streamlabs/einrichten', { basis: location.origin })).json(); e.target.disabled = false; out.innerHTML = '';
        if (!r.ok) { out.append(h('p', { class: 'hint warntext' }, r.fehler)); toast(r.fehler, 'warn'); return; }
        for (const z of r.log || []) out.append(h('div', { class: z.startsWith('⚠') ? 'hint warntext' : 'hint' }, z)); toast('Streamlabs eingerichtet'); } }, '✨ In Streamlabs einrichten'),
        verbunden ? null : h('span', { class: 'hint' }, 'Erst unten verbinden.')),
      out,
      h('p', { class: 'hint' }, 'Danach in Streamlabs prüfen: Kameras und Spiel liegen unter den Live-Studio-Quellen. Die Szenen aus OBS holst du dir einmalig in Streamlabs über Einstellungen → Szenensammlungen → „Aus OBS importieren“.')));
  }
  const vT = h('h2', {}, 'Verbindung & Szenen'), vK = h('div', { class: 'card', id: 'obs-verbindung' }), vRein = (...x) => vK.append(...x.flat().filter(Boolean)); if (verbunden) m.append(vT, vK); else m.querySelector('.hint').after(vT, vK);
  vRein(
    field('Programm', app), field('Verbindung an', an), field('IP-Adresse des Stream-PCs', host), field('Port', port), field(SL ? 'API-Token' : 'Passwort', pw),
    SL ? field('Leinwand quer (nur falls falsch erkannt)', lwQ) : null, SL ? field('Leinwand hochkant / Dual Output (nur falls falsch erkannt)', lwH) : null,
    field('Szene für Hintergründe mit Spielfenster (Spiele, Werkstatt)', sceneSelect(sz, v => (sz = v), '– automatisch (Name enthält „Gaming“, „Zock“ …) –')),
    field('Szene für Hintergründe ohne Spielfenster (Talk, Party, Specials)', sceneSelect(sp, v => (sp = v), '– automatisch (Name enthält „Party“, „Chat“ …) –')),
    field('OBS-Szene schaltet den Hintergrund', folgen), field('Hintergrund schaltet die OBS-Szene', steuern),
    h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'b p', onclick: async () => {
      const r = await post('/api/obs', { app: app.value, leinwandQuer: lwQ.value, leinwandHoch: lwH.value, host: host.value, port: port.value, an: an.checked, passwort: pw.value, szeneZocken: sz, szeneParty: sp, folgen: folgen.checked, steuern: steuern.checked, quellen: qu }); if (!r.ok) return toast((await r.json().catch(() => ({}))).fehler || 'Das hat nicht geklappt', 'err');
      pw.value = ''; toast('Gespeichert – verbinde mit ' + (app.value === 'streamlabs' ? 'Streamlabs' : 'OBS') + ' …'); setTimeout(reload, 1500); } }, 'Speichern & verbinden'), obsStatusPill(S.obsStatus)),
    S.obsStatus.fehler ? h('p', { class: 'hint warntext' }, S.obsStatus.fehler) : null,
    SL ? h('p', { class: 'hint' }, 'In Streamlabs Desktop: Einstellungen (Zahnrad) → Remote Control → auf den QR-Code klicken → „Details anzeigen“ → Token kopieren und hier eintragen. Port 59650. Fragt Windows nach der Firewall, „Zulassen“ (privates Netzwerk). Was mit Streamlabs nicht geht: Empfang vom Render-Server (braucht OBS-Plugins).') :
    h('p', { class: 'hint' }, 'In OBS: Werkzeuge → WebSocket-Server-Einstellungen → „WebSocket-Server aktivieren“, Port 4455, Passwort festlegen (dort auch „Verbindungsinfo anzeigen“). Die Szenen-Listen füllen sich nach dem Verbinden. Eigene Szene je Spiel stellst du unter „Hintergründe & Spiele“ ein.'));
}
// Stream-Titel je Hintergrund: das Tablet fragt beim Wechsel nach, ob er übernommen werden soll
function titelFeld(g, save) {
  const ti = h('input', { type: 'text', maxlength: 140, value: g.titel || '', placeholder: 'z. B. Raid-Abend mit der Gilde, komm rein!', onchange: async e => { g.titel = e.target.value; await save(); } }), erg = h('div', { class: 'row', style: 'margin-top:6px' });
  const su = h('input', { type: 'text', value: (g.twSpiel || {}).name || '', placeholder: 'Spiel oder Kategorie suchen, z. B. World of Warcraft' }); let t;
  su.oninput = () => { clearTimeout(t); t = setTimeout(async () => { if (!su.value.trim()) { erg.replaceChildren(); if (g.twSpiel) { g.twSpiel = null; await save(); } return; } const r = await post('/api/mod/spiele', { text: su.value }), j = await r.json().catch(() => ({}));
    if (!r.ok) return erg.replaceChildren(h('span', { class: 'hint warntext' }, r.status === 401 ? 'Zum Suchen erst unter „Moderation“ die PIN eingeben.' : j.fehler || 'Suche geht gerade nicht'), h('button', { class: 'b', onclick: () => go('moderation') }, 'Moderation →'));
    erg.replaceChildren(...(j.liste.length ? j.liste.map(x => h('button', { class: 'b', onclick: async () => { g.twSpiel = x; su.value = x.name; erg.replaceChildren(); await save(); } }, x.name)) : [h('span', { class: 'hint' }, 'Nichts gefunden')])); }, 500); };
  return h('div', {}, field('Stream-Titel für Twitch und YouTube (optional)', ti, h('span', { class: 'hint' }, 'Wechselst du am Tablet auf diesen Hintergrund, fragt es, ob der Titel geändert werden soll.')), field('Kategorie auf Twitch (optional)', h('div', {}, su, erg)));
}
function spielePage(m) {
  m.append(h('h1', {}, 'Hintergründe & Spiele'), h('p', { class: 'hint' }, 'Spiele und Themen (z. B. Party-Bühne, Zockerbude, Werkstatt, Weihnachten): je eins mit eigenem Hintergrund für Hoch- und Querformat, Musik, Geräuschen, Hue-Licht und auf Wunsch eigener OBS-Szene. Gilt nur für dieses Profil. Tippe einen Eintrag an, um ihn zu bearbeiten.'));
  // Spiele
  const list = S.spiele.map(x => ({ ...x }));
  const kats = (S.kategorien || []).map(k => ({ ...k }));
  const save = async eintrag => { const r = await post('/api/spiele', eintrag && eintrag.id ? { eintrag } : { spiele: list, kategorien: kats }); const d = await r.json(); if (d.spiele) S.spiele = d.spiele; if (d.kategorien) { S.kategorien = d.kategorien; kats.splice(0, kats.length, ...d.kategorien.map(k => ({ ...k }))); } if (r.ok) gespeichert(d.rueck); else toast(d.fehler || 'Nicht gespeichert', 'err'); };
  // Kategorien: Reihenfolge = Reihenfolge am Tablet
  const katBox = h('details', { class: 'card' }); m.append(katBox);
  const drawKats = () => {
    katBox.innerHTML = '';
    katBox.append(h('summary', {}, h('b', {}, '🗂️ Kategorien'), h('span', { class: 'hint' }, kats.map(k => (k.ico || '') + ' ' + k.name).join(' · '))));
    kats.forEach((k, j) => {
      const anzahl = list.filter(g => g.kategorie === k.id).length;
      katBox.append(h('div', { class: 'row' },
        h('input', { type: 'text', value: k.ico || '', style: 'width:3.2em;text-align:center', title: 'Symbol (Emoji)', onchange: async e => { k.ico = e.target.value; await save(); drawKats(); draw(); } }),
        h('input', { type: 'text', value: k.name, onchange: async e => { k.name = e.target.value; await save(); drawKats(); draw(); } }),
        h('span', { class: 'hint' }, anzahl + ' Einträge'),
        h('button', { class: 'b', disabled: j === 0 ? '' : null, onclick: async () => { kats.splice(j - 1, 0, kats.splice(j, 1)[0]); await save(); drawKats(); draw(); } }, '↑'),
        h('button', { class: 'b', disabled: j === kats.length - 1 ? '' : null, onclick: async () => { kats.splice(j + 1, 0, kats.splice(j, 1)[0]); await save(); drawKats(); draw(); } }, '↓'),
        anzahl ? null : h('button', { class: 'b', title: 'Leere Kategorie entfernen', onclick: async () => { kats.splice(j, 1); await save(); drawKats(); draw(); } }, '✕')));
    });
    katBox.append(h('button', { class: 'b', onclick: async () => { const n = prompt('Name der neuen Kategorie (z. B. „Kreativ“ oder „Musik“):'); if (!n) return; kats.push({ id: n, name: n, ico: '✨' }); await save(); katBox.open = true; drawKats(); draw(); } }, '+ Kategorie'));
  };
  const box = h('div', {}); m.append(box); let offen = page.spiel ? list.findIndex(x => x.id === page.spiel) : -1;
  const draw = () => {
    box.innerHTML = ''; { const n = list.filter(g => lookZu(g.id)).map(g => g.name); if (n.length) box.append(h('p', { class: 'hint', id: 'anlass-weg' }, 'Gerade ausgeblendet: ' + n.join(', ') + '. ', h('a', { href: '#anlaesse', onclick: e => { e.preventDefault(); go('anlaesse'); } }, 'Anlässe einstellen'))); }
    const reihen = [...kats.map(k => ({ k, eintraege: list.map((g, i) => [g, i]).filter(([g]) => !lookZu(g.id) && g.kategorie === k.id) })),
      { k: { id: '', name: 'Sonstiges', ico: '✨' }, eintraege: list.map((g, i) => [g, i]).filter(([g]) => !lookZu(g.id) && !kats.some(k => k.id === g.kategorie)) }];
    reihen.forEach(({ k, eintraege }) => {
    if (!eintraege.length && !k.id) return;
    box.append(h('h2', {}, (k.ico ? k.ico + ' ' : '') + k.name));
    eintraege.forEach(([g, i]) => { const alles = save, saveEin = () => alles(g); return karte(g, i, saveEin, alles); });
    });
    function karte(g, i, save, saveAlles) {
      const zeigen = h('button', { class: 'b p', onclick: async () => { const r = await post('/api/modus', { modus: 'zocken', spiel: g.id }), d = await r.json().catch(() => ({})); S.spiel = g.id; toast('Läuft jetzt: ' + g.name + (d.obs && !String(d.obs).startsWith('OK:') ? ' · ' + d.obs : ''), d.obs && !String(d.obs).startsWith('OK:') ? 'warn' : ''); } }, '▶ Jetzt zeigen');
      const entfernen = h('button', { class: 'b', style: 'margin-left:auto', onclick: async () => { if (confirm('„' + g.name + '“ entfernen?')) { list.splice(i, 1); offen = -1; await saveAlles(); draw(); } } }, 'Entfernen');
      const kopfText = () => [g.video ? '🖼️ eigener Hintergrund' : '', g.musik ? '🎵 ' + ((S.musik.liste.find(x => x.id === g.musik) || {}).name || g.musik) : '', g.szene ? '🎥 ' + g.szene : '', g.ohneFenster ? 'ohne Spielfenster' : ''].filter(Boolean).join(' · '), kopfHint = h('span', { class: 'hint' }, kopfText());
      const probe = h('audio', { controls: '', preload: 'none', style: 'height:34px;max-width:260px' }), hoeren = () => { const x = S.musik.liste.find(y => y.id === g.musik); probe.style.display = x && x.probe ? '' : 'none'; if (x && x.probe) probe.src = x.probe; }; hoeren();
      const musikFeld = field('Musik', h('div', { class: 'row' }, h('select', { style: 'width:auto;flex:1', onchange: async e => { g.musik = e.target.value; await save(); hoeren(); kopfHint.textContent = kopfText(); } },
        h('option', { value: '' }, '– Musik nicht wechseln –'), ...(S.musik ? S.musik.liste : []).filter(x => !x.zu || x.id === g.musik).map(x => h('option', { value: x.id, ...(g.musik === x.id ? { selected: '' } : {}) }, x.name))), probe));
      const name = h('input', { type: 'text', value: g.name, oninput: e => { g.name = e.target.value; } , onchange: save });
      const vid = key => {
        const file = h('input', { type: 'file', accept: 'video/mp4,video/webm', style: 'display:none' });
        const info = h('code', {}, g[key] || 'Standard-Hintergrund');
        file.onchange = async () => { const fl = file.files[0]; if (!fl) return; await save(); info.textContent = 'lädt hoch …';
          const r = await post(`/api/upload-spiel/${S.spiele[i].id}/${key}?name=${encodeURIComponent(fl.name)}`, fl, true);
          if (r.ok) { g[key] = (await r.json()).adresse; info.textContent = g[key]; } else info.textContent = 'Fehler'; };
        return h('div', { class: 'media' }, g[key] ? h('video', { src: vorschau(g[key]), muted: '', preload: 'metadata' }) : null, info, h('button', { class: 'b', onclick: () => file.click() }, 'Video …'), file, kiKnopf('hintergrund', { typ: 'thema', id: S.spiele[i].id }, [key === 'video' ? 'hoch' : 'quer']),
          g[key] ? h('button', { class: 'b', onclick: async () => { g[key] = ''; await save(); draw(); } }, 'Standard') : null);
      };
      const auf = h('details', { class: 'card spiel', ...(offen === i ? { open: '' } : {}) },
        h('summary', {}, h('b', {}, g.name || 'Ohne Namen'), kopfHint,
          S.spiel === S.spiele[i].id ? h('span', { class: 'pill ok' }, 'läuft gerade') : null),
        h('div', { class: 'row', style: 'margin-bottom:10px' }, zeigen, entfernen), field('Name', name), musikFeld,
        field('Kategorie', h('select', { onchange: async e => { g.kategorie = e.target.value; offen = i; await save(); drawKats(); draw(); } }, ...kats.map(x => h('option', { value: x.id, ...(g.kategorie === x.id ? { selected: '' } : {}) }, (x.ico || '') + ' ' + x.name)))), field('Hintergrund hochkant (TikTok)', vid('video')), field('Hintergrund quer (Twitch)', vid('videoQuer')),
        field('Licht (Hue)', (() => { const E = (S.hue && S.hue.effektListe) || [], v = { ...((S.hue && S.hue.spielLicht && S.hue.spielLicht[g.id]) || {}), ...(g.licht || {}) };
          if (!E.length) return h('span', { class: 'hint' }, 'Hue ist noch nicht eingerichtet (Verbindungen → Licht).');
          const sel = h('select', {}, ...E.map(([id, l]) => h('option', { value: id }, l))); sel.value = v.effekt || 'zweifarbig';
          const f1 = h('input', { type: 'color', value: v.farbe1 || '#ff3d7f', title: 'Farbe 1 (linker Spot)' }), f2 = h('input', { type: 'color', value: v.farbe2 || '#7c4dff', title: 'Farbe 2 (rechter Spot)' });
          const hl = h('input', { type: 'range', min: 5, max: 100, value: v.hell ?? 100 }), hw = h('span', { class: 'val' }, (v.hell ?? 100) + ' %');
          const neu = () => ({ effekt: sel.value, farbe1: f1.value, farbe2: f2.value, hell: Number(hl.value) });
          let t; const los = () => { hw.textContent = hl.value + ' %'; clearTimeout(t); t = setTimeout(async () => { g.licht = neu(); await save(); }, 400); };
          sel.onchange = los; f1.oninput = los; f2.oninput = los; hl.oninput = los;
          return h('div', { class: 'efzeile' }, sel, h('span', { class: 'farben' }, f1, f2), h('span', { class: 'efhell' }, '☀', hl, hw),
            h('button', { class: 'b', title: 'Licht 6 s vorführen', onclick: async () => { await save(); const r = await post('/api/hue/test', { spiel: S.spiele[i].id, licht: neu() }); if (!r.ok) toast((await r.json()).fehler, 'warn'); } }, '▶'));
        })()),
        field('Geräusche (Atmo)', (() => { const file = h('input', { type: 'file', accept: 'audio/mpeg,audio/ogg,audio/wav', style: 'display:none' });
          const name = (g.video || '').match(/\/hintergrund\/(?:spiele\/)?([a-z0-9-]+?)(?:-quer)?\.mp4$/i);
          const info = h('code', {}, g.atmo || (name ? 'passend zum Hintergrund: /atmo/' + name[1] + '.mp3' : 'keine'));
          const probe = h('audio', { controls: '', preload: 'none', src: g.atmo || (name ? '/atmo/' + name[1] + '.mp3' : ''), style: 'height:32px;max-width:220px' });
          file.onchange = async () => { const fl = file.files[0]; if (!fl) return; await save(); info.textContent = 'lädt hoch …';
            const r = await post(`/api/upload-spiel/${S.spiele[i].id}/atmo?name=${encodeURIComponent(fl.name)}`, fl, true);
            if (r.ok) { g.atmo = (await r.json()).adresse; info.textContent = g.atmo; probe.src = g.atmo; toast('Geräusche gespeichert'); } else info.textContent = 'Fehler'; };
          return h('div', { class: 'media' }, probe, info, h('button', { class: 'b', onclick: () => file.click() }, 'Eigene Datei …'), file, kiKnopf('atmo', { typ: 'thema', id: S.spiele[i].id }),
            g.atmo ? h('button', { class: 'b', onclick: async () => { g.atmo = ''; await save(); draw(); } }, 'Standard') : null); })()),
        field('Eigene OBS-Szene (optional)', sceneSelect(g.szene, async v => { g.szene = v; await save(); }, '– Gaming-Szene –')),
        field('Start-Ansage für dieses Spiel (optional, Titel | Unterzeile)', h('input', { type: 'text', value: g.start || '', placeholder: 'z. B. Raid-Abend in Azeroth! | Gleich geht\'s los', onchange: async e => { g.start = e.target.value; await save(); } })),
        field('Ende-Ansage für dieses Spiel (optional)', h('input', { type: 'text', value: g.ende || '', placeholder: 'z. B. GG & gute Nacht! | Morgen wieder', onchange: async e => { g.ende = e.target.value; await save(); } })),
        field('Wand-Monitor möglich (Hintergrund hat den Bildschirm wie die Zockerbude)', h('input', { type: 'checkbox', ...((g.wandMonitor === true || (g.wandMonitor !== false && /zockerbude/i.test((g.video || '') + ' ' + (g.videoQuer || '') + ' ' + g.id))) ? { checked: '' } : {}), onchange: async e => { g.wandMonitor = e.target.checked; await save(); } })),
        field('Kein Spielfenster (z. B. Talk-Runde)', h('input', { type: 'checkbox', ...(g.ohneFenster ? { checked: '' } : {}), onchange: async e => { g.ohneFenster = e.target.checked; await save(); } })),
        titelFeld(g, save));
      auf.ontoggle = () => { if (auf.open) offen = i; };
      box.append(auf); if (offen === i && page.spiel) { page.spiel = null; setTimeout(() => auf.scrollIntoView({ block: 'start' }), 30); }
    }
    box.append(h('button', { class: 'b', onclick: async () => { list.push({ name: 'Neuer Hintergrund', kategorie: (kats[0] || {}).id || 'spiele', video: '', videoQuer: '', szene: '', musik: '' }); await save(); list.splice(0, list.length, ...S.spiele.map(x => ({ ...x }))); offen = list.length - 1; draw(); } }, '+ Hintergrund hinzufügen'));
  };
  drawKats(); draw();
}
// ---------- Licht (Philips Hue) ----------
function lichtPage(m) {
  const H = S.hue || { lampen: [], lampenListe: [] };
  m.append(h('h1', {}, 'Licht (Philips Hue)'), h('p', { class: 'hint' }, 'Deine Hue-Lampen leuchten in den Farben der laufenden Animation (Rose = rot, Löwe = gold, Galaxie = violett …), kurz pink bei Likes, gedimmt bei BRB/Pause. Sonst Grundlicht je Modus. Läuft direkt über die Bridge im Heimnetz – nichts über die Cloud. Lumia darf trotzdem weiter auf die Bridge zugreifen; stell dort aber keine eigenen Licht-Alerts für dieselben Lampen ein, sonst kämpfen beide.'));
  const fehler = h('p', { class: 'hint warntext' }, H.fehler || '');
  if (!H.gekoppelt) {
    const ip = h('input', { type: 'text', value: H.ip || '', placeholder: 'z. B. 192.168.1.50' });
    const gefunden = h('div', { class: 'row' });
    m.append(h('div', { class: 'card' }, h('b', {}, 'Bridge koppeln (einmalig)'),
      h('ol', {}, h('li', {}, 'Bridge suchen lassen oder die IP-Adresse eintragen (Hue-App → Einstellungen → Bridges → ⓘ).'),
        h('li', {}, 'Den runden Knopf oben auf der Hue Bridge drücken.'), h('li', {}, 'Innerhalb von 30 Sekunden hier auf „Koppeln“ tippen.')),
      h('div', { class: 'row' }, h('button', { class: 'b', onclick: async () => { gefunden.textContent = 'suche …';
        const d = await fetch('/api/hue/suchen').then(r => r.json()); gefunden.innerHTML = '';
        if (!d.bridges.length) gefunden.append(h('span', { class: 'hint' }, d.fehler || 'Keine Bridge gefunden – IP bitte von Hand eintragen.'));
        d.bridges.forEach(b => gefunden.append(h('button', { class: 'b', onclick: () => { ip.value = b.ip; } }, 'Bridge ' + b.ip))); } }, '🔍 Bridge suchen'), gefunden),
      field('IP-Adresse der Bridge', ip),
      h('div', { class: 'row' }, h('button', { class: 'b p', onclick: async () => {
        const r = await post('/api/hue/koppeln', { ip: ip.value.trim() }); const d = await r.json();
        if (!r.ok) { fehler.textContent = d.fehler; toast('Koppeln hat nicht geklappt', 'warn'); return; }
        S.hue = d.hue; toast('✓ Bridge gekoppelt'); render(); } }, '🔗 Koppeln')), fehler));
    return;
  }
  const speichern = async (daten, text) => { const r = await post('/api/hue', daten); const d = await r.json(); if (d.hue) S.hue = d.hue; toast(r.ok ? text || '✓ Gespeichert' : (d.fehler || 'Fehler'), r.ok ? '' : 'warn'); renderNav(); return d; };
  const schalter = (key, label, hinweis) => { const i = h('input', { type: 'checkbox' }); i.checked = H[key] !== false; i.onchange = () => speichern({ [key]: i.checked }); return field(label, i, hinweis ? h('span', { class: 'hint' }, ' ' + hinweis) : null); };
  const regler = (key, label, min, max, einheit, fmt = x => x + einheit) => { const i = h('input', { type: 'range', min, max, value: H[key] }); const v = h('span', { class: 'val' }, fmt(H[key]));
    let t; i.oninput = () => { v.textContent = fmt(i.value); clearTimeout(t); t = setTimeout(() => speichern({ [key]: Number(i.value) }), 300); }; return field(label, h('span', {}, i, v)); };
  m.append(h('div', { class: 'card' }, h('div', { class: 'row' }, h('span', { class: 'pill ' + (H.status === 'verbunden' ? 'ok' : H.status === 'fehler' ? 'err' : '') }, 'Bridge ' + H.ip + ': ' + ({ verbunden: 'verbunden', fehler: 'Fehler', aus: 'bereit' }[H.status] || H.status))), fehler,
    schalter('an', 'Licht-Steuerung an', '(aus = Lampen bekommen ihren vorherigen Zustand zurück)'),
    schalter('live', 'Licht folgt dem Stream', '(auch am Tablet als Kachel „Licht“ schaltbar)')));
  const E = H.effektListe || [], ohneFarbe = ['ambilight', 'ambibunt', 'regenbogen', 'feuer', 'nichts'];
  // Effekt-Zeile: Auswahl + Farben + Dauer/Helligkeit/Blitz (sofort gespeichert)
  const effektZeile = (wert, speichern, opt = {}) => {
    const v = { ...wert };
    const sel = h('select', {}, ...E.map(([id, l]) => h('option', { value: id }, l))); sel.value = v.effekt;
    const f1 = h('input', { type: 'color', value: v.farbe1 || '#ffffff', title: 'Farbe 1 (linker Spot)' }), f2 = h('input', { type: 'color', value: v.farbe2 || v.farbe1 || '#ffffff', title: 'Farbe 2 (rechter Spot)' });
    const farben = h('span', { class: 'farben' }, f1, f2);
    const hell = h('input', { type: 'range', min: 5, max: 100, value: v.hell ?? 100, title: 'Helligkeit' }), hellW = h('span', { class: 'val' }, (v.hell ?? 100) + ' %');
    const dauer = opt.dauer ? h('input', { type: 'number', min: 0, max: 60, value: v.dauer || 0, title: '0 = so lange wie die Animation', class: 'dauer' }) : null;
    const blitz = opt.blitz ? h('label', { class: 'mini' }, h('input', { type: 'checkbox', ...(v.blitz ? { checked: '' } : {}) }), ' Blitz') : null;
    const zeigen = () => { farben.style.visibility = ohneFarbe.includes(sel.value) ? 'hidden' : ''; };
    let t; const neu = () => ({ effekt: sel.value, farbe1: f1.value, farbe2: f2.value, hell: Number(hell.value), ...(dauer ? { dauer: Number(dauer.value) || 0 } : {}), ...(blitz ? { blitz: blitz.querySelector('input').checked } : {}) });
    const los = () => { zeigen(); clearTimeout(t); t = setTimeout(() => speichern(neu()), 350); };
    sel.onchange = los; f1.oninput = los; f2.oninput = los; hell.oninput = () => { hellW.textContent = hell.value + ' %'; los(); }; if (dauer) dauer.oninput = los; if (blitz) blitz.onchange = los;
    zeigen();
    return h('div', { class: 'efzeile' }, sel, farben, h('span', { class: 'efhell' }, '☀', hell, hellW), dauer ? h('span', { class: 'mini' }, dauer, ' s') : null, blitz, opt.test || null);
  };
  // Spots: welche Lampen, welche Seite, eigene Helligkeit
  const spots = h('div', {});
  for (const l of H.lampenListe || []) {
    const an = H.lampen.includes(l.id), sp = (H.spotsAktiv || []).find(x => x.id === l.id) || { seite: 'links', hell: 100 };
    const i = h('input', { type: 'checkbox', ...(an ? { checked: '' } : {}), ...(l.farbig ? {} : { disabled: '' }) });
    i.onchange = () => { const neu = i.checked ? [...new Set([...H.lampen, l.id])] : H.lampen.filter(x => x !== l.id); H.lampen = neu; speichern({ lampen: neu }, i.checked ? '„' + l.name + '“ macht mit' : '„' + l.name + '“ macht nicht mehr mit').then(render); };
    const seite = h('select', { onchange: e => speichern({ spots: { [l.id]: { seite: e.target.value } } }, '„' + l.name + '“: ' + e.target.selectedOptions[0].textContent) },
      ...[['links', 'steht links (linke Bildhälfte)'], ['rechts', 'steht rechts (rechte Bildhälfte)'], ['mitte', 'Mitte (Hauptfarbe)']].map(([v, t]) => h('option', { value: v, ...(sp.seite === v ? { selected: '' } : {}) }, t)));
    const hl = h('input', { type: 'range', min: 5, max: 100, value: sp.hell ?? 100 }), hw = h('span', { class: 'val' }, (sp.hell ?? 100) + ' %'); let tm;
    hl.oninput = () => { hw.textContent = hl.value + ' %'; clearTimeout(tm); tm = setTimeout(() => speichern({ spots: { [l.id]: { hell: Number(hl.value) } } }, 'Helligkeit „' + l.name + '“'), 350); };
    spots.append(h('div', { class: 'spot' + (l.farbig ? '' : ' grau') }, h('label', { class: 'lampe' }, i, ' 💡 ', h('b', {}, l.name), l.farbig ? '' : h('span', { class: 'hint' }, ' (kann keine Farben)'), l.modell ? h('span', { class: 'hint' }, ' · ' + l.modell) : '', l.erreichbar === false ? h('span', { class: 'hint', style: 'color:#ff6b6b' }, ' · nicht erreichbar (Strom/Funk?)') : ''),
      an ? h('div', { class: 'row' }, seite, h('span', { class: 'efhell' }, '☀', hl, hw)) : null));
  }
  m.append(h('h2', {}, '1. Spots'), h('div', { class: 'card' }, h('p', { class: 'hint' }, 'Haken = macht mit. Die Seite bestimmt beim Ambilight, welche Bildhälfte der Spot nachleuchtet, und bei zweifarbigen Effekten, welche Farbe er bekommt (links = Farbe 1, rechts = Farbe 2).'),
    spots.childNodes.length ? spots : h('p', { class: 'hint' }, 'Keine Lampen geladen.'),
    h('button', { class: 'b', onclick: async () => { const d = await fetch('/api/hue/lampen').then(r => r.json()); S.hue = d.hue; render(); toast('Lampenliste neu geladen'); } }, '↻ Lampen neu laden')));
  // Grundlicht kommt jetzt vom gewählten Hintergrund
  m.append(h('h2', {}, '2. Grundlicht'), h('div', { class: 'card' }, h('p', { class: 'hint' }, 'Das Grundlicht (solange kein Alarm läuft) gehört jetzt zum jeweiligen Hintergrund: Hintergründe & Spiele → Eintrag aufklappen → „Licht (Hue)“.'),
    h('button', { class: 'b', onclick: () => go('spiele') }, '→ Hintergründe & Spiele')));
  // Effekte je Ereignis
  const gruppen = {};
  for (const k of H.kategorien || []) (gruppen[k.gruppe] ||= []).push(k);
  const ef = h('div', { class: 'card' }, h('p', { class: 'hint' }, 'Je Ereignis ein eigener Licht-Effekt. „Dauer 0“ = so lange wie die Animation. „Blitz“ = kurzer weißer Blitz zum Start. Ambilight folgt den Farben der laufenden Animation – linker Spot linke Bildhälfte, rechter Spot rechte. ▶ spielt nur das Licht vor.'));
  for (const [gr, liste] of Object.entries(gruppen)) {
    ef.append(h('h3', {}, gr));
    for (const k of liste) ef.append(field(k.label, effektZeile(k, v => speichern({ effekte: { [k.id]: v } }, k.label + ': gespeichert'),
      { dauer: !k.id.startsWith('a-'), blitz: !k.id.startsWith('a-') && k.id !== 'likes', test: h('button', { class: 'b', title: 'Licht vorführen', onclick: async () => { const r = await post('/api/hue/test', { kat: k.id }); if (!r.ok) toast((await r.json()).fehler, 'warn'); } }, '▶') })));
  }
  m.append(h('h2', {}, '3. Effekte je Ereignis'), ef);
  m.append(h('h2', {}, 'Allgemein'), h('div', { class: 'card' },
    schalter('alerts', 'Licht bei Alarmen und Aktionsknöpfen'), schalter('likes', 'Licht bei Likes', '(höchstens alle 3 s)'), schalter('szenen', 'Licht bei Ansagen'),
    regler('helligkeit', 'Gesamt-Helligkeit', 5, 100, ' %'),
    h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'b', onclick: async () => { if (confirm('Alle Licht-Effekte und das Grundlicht dieses Profils auf die Vorschläge zurücksetzen?')) { await speichern({ effekteZurueck: true }, 'Vorschläge wiederhergestellt'); render(); } } }, 'Effekte auf Vorschläge zurücksetzen'))));
  m.append(h('h2', {}, 'Ausprobieren mit Animation'), h('div', { class: 'card' }, h('div', { class: 'row' },
    ...[['rose', '🌹 Rose'], ['einhorn', '🦄 Einhorn'], ['feuerwerk', '🎆 Feuerwerk'], ['galaxie', '🌌 Galaxie'], ['wal', '🐋 Wal']].map(([id, l]) => h('button', { class: 'b', onclick: async () => { const r = await post('/api/hue/test', { anim: id }); if (!r.ok) toast((await r.json()).fehler, 'warn'); } }, l))),
    h('p', { class: 'hint' }, 'Spielt nur das Licht ab (wie ein Geschenk mit 1.000 Münzen) – im Stream passiert nichts. Zum Testen mit Bild: Seite „Geschenke“ → „Im Stream testen“.')),
    h('div', { class: 'row' }, h('button', { class: 'b', onclick: async () => { if (confirm('Bridge entkoppeln? Danach musst du neu koppeln.')) { await speichern({ entkoppeln: true }, 'Bridge entkoppelt'); render(); } } }, 'Bridge entkoppeln')));
}
// ---------- Geschenke: welches Münz-Geschenk zeigt welche Animation? ----------
let GESCHENKE = null, gFilter = 'alle', gSuche = '', gQuer = false;
const gNorm = x => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();
function zuordnungen() { const m = new Map(); for (const l of gNorm(S.vorne.eigeneZuordnung).split('\n')) { const [g, id] = l.split('=').map(x => x && x.trim()); if (g && id) m.set(g, id); } return m; }
// gleiche Regeln wie die vordere Quelle (overlay giftAnim): eigene Zuordnung › passende Animation › Stufe nach Münzen
function geschenkAnim(g) {
  const n = gNorm(g.name), eigen = zuordnungen().get(n), byId = id => LIST.find(a => a.id === id);
  if (eigen && byId(eigen)) return { a: byId(eigen), art: 'eigen' };
  const direkt = LIST.find(a => a.gruppe === 'geschenk' && (a.match || []).some(x => gNorm(x) === n));
  if (direkt && S.vorne['an_' + direkt.id] !== false) return { a: direkt, art: 'passend' };
  const stufen = LIST.filter(a => a.gruppe === 'stufe').map(a => ({ a, ab: Number(S.vorne['ab_' + a.id] ?? a.ab) || 0 })).sort((x, y) => y.ab - x.ab);
  const t = stufen.find(t => (g.muenzen || 1) >= t.ab);
  return t ? { a: t.a, art: 'stufe', aus: direkt && S.vorne['an_' + direkt.id] === false } : { a: null, art: 'keine' };
}
function animSrc(a) { if (!a) return ''; return (gQuer && (S.vorne['vq_' + a.id] || (!S.vorne['v_' + a.id] && a.quer && S.vorne.medienAdresse + a.quer))) || S.vorne['v_' + a.id] || S.vorne.medienAdresse + a.datei; }
function vorspielen(a, titel) {
  const zu = () => box.remove();
  const v = h('video', { src: animSrc(a), autoplay: '', controls: '', playsinline: '' });
  const box = h('div', { class: 'vorspiel', onclick: e => { if (e.target === box) zu(); } }, h('div', { class: 'vs-inhalt' + (gQuer ? ' quer' : '') }, h('div', { class: 'row' }, h('b', {}, titel), h('button', { class: 'b', onclick: zu }, '✕ Schließen')), v));
  document.body.append(box); v.play().catch(() => {});
}
async function geschenkePage(m) {
  m.append(h('h1', {}, 'Geschenke'), h('p', { class: 'hint' }, 'Alle Münz-Geschenke, sortiert nach Münzen: welche Animation läuft, wenn jemand es schickt. Gelb = noch keine eigene Animation, es läuft eine Stufe. Geschenke, die im Live ankommen, kommen automatisch dazu. Münzwerte der Startliste sind ungefähr.'));
  if (!GESCHENKE) { m.append(h('p', { class: 'hint' }, 'lädt …')); GESCHENKE = (await fetch('/api/geschenke').then(r => r.json())).geschenke; if (page.id === 'geschenke') render(); return; }
  const liste = GESCHENKE.map(g => ({ ...g, z: geschenkAnim(g) }));
  const n = { alle: liste.length, stufe: liste.filter(g => g.z.art === 'stufe' || g.z.art === 'keine').length, live: liste.filter(g => g.gesehen).length };
  const such = h('input', { type: 'text', placeholder: 'Geschenk suchen …', value: gSuche, oninput: e => { gSuche = e.target.value; zeichne(); } });
  m.append(h('div', { class: 'card' }, h('div', { class: 'row' },
    h('div', { class: 'tabs', style: 'margin:0' }, ...[['alle', 'Alle'], ['stufe', 'Ohne eigene Animation'], ['live', 'Im Live gesehen']].map(([k, l]) => h('button', { class: gFilter === k ? 'on' : '', onclick: () => { gFilter = k; render(); } }, l + ' (' + n[k] + ')'))),
    h('div', { class: 'tabs', style: 'margin:0' }, h('button', { class: gQuer ? '' : 'on', onclick: () => { gQuer = false; render(); } }, 'Vorschau hochkant'), h('button', { class: gQuer ? 'on' : '', onclick: () => { gQuer = true; render(); } }, 'quer'))),
    h('div', { style: 'margin-top:10px' }, such)));
  const box = h('div', { class: 'gliste' }); m.append(box);
  const optionen = () => { const grp = { geschenk: 'Geschenk-Animationen', stufe: 'Stufen', likestufen: 'Like-Stufen', knopf: 'Aktionsknöpfe', ereignis: 'Ereignisse' };
    return [h('option', { value: '' }, 'automatisch'), ...Object.entries(grp).map(([g, l]) => h('optgroup', { label: l }, ...LIST.filter(a => a.gruppe === g && !istZu(a.id)).map(a => h('option', { value: a.id }, a.label || a.id))))]; };
  const zuweisen = (g, id) => {
    const zeilen = String(S.vorne.eigeneZuordnung || '').split('\n').filter(l => l.trim() && gNorm(l.split('=')[0]) !== gNorm(g.name));
    if (id) zeilen.push(gNorm(g.name) + ' = ' + id);
    queueSave('vorne', 'eigeneZuordnung', zeilen.join('\n')); zeichne();
  };
  function zeichne() {
    box.innerHTML = '';
    let l = GESCHENKE.map(g => ({ ...g, z: geschenkAnim(g) }));
    if (gFilter === 'stufe') l = l.filter(g => g.z.art === 'stufe' || g.z.art === 'keine'); else if (gFilter === 'live') l = l.filter(g => g.gesehen).sort((a, b) => (b.anzahl || 0) - (a.anzahl || 0));
    if (gSuche.trim()) { const q = gNorm(gSuche); l = l.filter(g => gNorm(g.name).includes(q) || gNorm(g.z.a && (g.z.a.label || g.z.a.id)).includes(q)); }
    if (!l.length) box.append(h('p', { class: 'hint' }, 'Nichts gefunden.'));
    for (const g of l) {
      const { a, art } = g.z, eigen = zuordnungen().get(gNorm(g.name));
      const sel = h('select', { onchange: e => zuweisen(g, e.target.value) }, ...optionen()); sel.value = eigen && LIST.some(x => x.id === eigen) ? eigen : '';
      box.append(h('div', { class: 'gzeile ' + art },
        a ? h('video', { class: 'gvor' + (gQuer ? ' quer' : ''), src: vorschau(animSrc(a)), muted: '', preload: 'metadata', title: 'Abspielen mit Ton', onclick: () => vorspielen(a, g.name + ' → ' + (a.label || a.id)) }) : h('div', { class: 'gvor leer' }, '–'),
        h('div', { class: 'ginfo' },
          h('div', { class: 'gname' }, g.bild ? h('img', { src: g.bild, alt: '', referrerpolicy: 'no-referrer' }) : null, h('b', {}, g.name),
            h('span', { class: 'muenzen' }, '🪙 ' + (g.muenzen ? g.muenzen.toLocaleString('de-DE') : '?')),
            g.gesehen ? h('span', { class: 'pill ok' }, (g.anzahl || 0) + '× im Live') : null),
          h('div', { class: 'hint' }, art === 'eigen' ? '✔ Eigene Zuordnung: ' + (a.label || a.id) : art === 'passend' ? '✔ Eigene Animation: ' + (a.label || a.id)
            : art === 'stufe' ? '⚠ Keine eigene Animation – es läuft „' + (a.label || a.id) + '“' + (g.z.aus ? ' (eigene Animation ist ausgeschaltet)' : '') : '⚠ Wird nicht gezeigt (unter der Mindest-Münzzahl)')),
        h('div', { class: 'gaktion' }, field('Animation', sel),
          h('div', { class: 'row' }, a ? h('button', { class: 'b', onclick: () => vorspielen(a, g.name + ' → ' + (a.label || a.id)) }, '▶ Ansehen') : null,
            h('button', { class: 'b', onclick: async () => { await post('/api/test', { alert: 'tiktok-gift', extraSettings: { username: 'Test', giftName: g.name, coins: g.muenzen || 1, giftAmount: 1, avatar: '/icon.png' } }); toast('„' + g.name + '“ läuft im Stream'); } }, 'Im Stream testen'),
            g.gesehen && !g.katalog ? h('button', { class: 'b', title: 'Aus der Liste entfernen', onclick: async () => { if (!confirm('„' + g.name + '“ aus der Liste entfernen?')) return; GESCHENKE = (await (await post('/api/geschenke/vergessen', { name: g.name })).json()).geschenke; zeichne(); } }, '🗑') : null))));
    }
  }
  zeichne();
  m.append(h('p', { class: 'hint' }, 'Hinweis: Schickt jemand mehrere Geschenke auf einmal, entscheidet bei den Stufen die Summe der Münzen. Eigene Zuordnungen stehen auch unter „Alarme & Danke → Lautstärke & Ablauf“.'));
}
// ---------- Galerie ----------
let galQuer = false;
function galerie(m) {
  const umsch = h('div', { class: 'tabs row' }, h('button', { class: 'b' + (galQuer ? '' : ' on'), onclick: () => { galQuer = false; render(); } }, 'Hochkant 9:16'), h('button', { class: 'b' + (galQuer ? ' on' : ''), onclick: () => { galQuer = true; render(); } }, 'Quer 16:9'));
  m.append(h('h1', {}, 'Animationen ansehen'), h('p', { class: 'hint' }, 'Klick aufs Video = mit Ton abspielen. „Im Stream zeigen“ spielt die Animation live in allen Browserquellen (hochkant und quer, jede in ihrem Format).'), umsch);
  const NAMES = { geschenk: 'TikTok-Geschenke', stufe: 'TikTok-Stufen (alle anderen Geschenke)', likestufen: 'Like-Stufen (100 bis 20.000, mit Musik)', ereignis: 'TikTok-Ereignisse', twitch: 'Twitch', knopf: 'Aktionsknöpfe' };
  for (const [g, name] of Object.entries(NAMES)) {
    const items = LIST.filter(a => a.gruppe === g && !istZu(a.id)); if (!items.length) continue;
    m.append(h('h2', {}, name), h('div', { class: 'anims' }, ...items.map(a => {
      const src = (galQuer && (S.vorne['vq_' + a.id] || (!S.vorne['v_' + a.id] && a.quer && S.vorne.medienAdresse + a.quer))) || S.vorne['v_' + a.id] || S.vorne.medienAdresse + a.datei;
      return h('div', { class: 'anim' }, h('video', { src: vorschau(src), preload: 'metadata', muted: '', onclick: e => { e.target.muted = false; e.target.currentTime = 0; e.target.play(); } }),
        h('div', { class: 'm' }, h('b', {}, a.label + (S.vorne['an_' + a.id] === false ? ' (aus)' : '')), h('button', { class: 'b', onclick: () => post('/api/aktion', { id: a.id, label: a.label, name: 'Test' }) }, 'Im Stream zeigen')));
    })));
  }
}
// ---------- Testen ----------
function test(m) {
  m.append(h('h1', {}, 'Testen'), h('p', { class: 'hint' }, 'Löst echte TikTok-Ereignisse aus, wie sie von Lumia kommen würden – inkl. Name, Zähler und Zuordnung.'));
  const name = h('input', { type: 'text', value: 'Testnutzer' });
  m.append(h('div', { class: 'card' }, field('Name', name)));
  const send = (alert, extra) => post('/api/test', { alert, extraSettings: { username: name.value, avatar: '/icon.png', ...extra } });
  const chatText = h('input', { type: 'text', value: 'Hallo zusammen, wie geht\'s? 😄' });
  m.append(h('div', { class: 'card' }, h('b', {}, 'Chat testen'), field('Nachricht', chatText), h('div', { class: 'row' },
    ...[['tiktok', 'TikTok'], ['twitch', 'Twitch'], ['youtube', 'YouTube']].map(([pf, l]) => h('button', { class: 'b', onclick: () => post('/api/test-chat', { plattform: pf, name: name.value, text: chatText.value }) }, 'Chat ' + l)))));
  const gifts = [['Rose', 1], ['GG', 1], ['TikTok', 1], ['Finger Heart', 5], ['Heart Me', 1], ['Doughnut', 30], ['Perfume', 20], ['Hand Hearts', 100], ['Sunglasses', 199], ['Money Gun', 500], ['Corgi', 299], ['Baby Chicks', 500], ['Galaxy', 1000], ['Lion', 29999], ['Universe', 34999], ['Blumenstrauß (Stufe)', 30], ['Teures Geschenk (Stufe)', 5000]];
  m.append(h('h2', {}, 'Geschenke'), h('div', { class: 'row' }, ...gifts.map(([g, c]) => h('button', { class: 'b', onclick: () => send('tiktok-gift', { giftName: g.replace(/ \(Stufe\)$/, ''), coins: c, giftAmount: 1 }) }, g))),
    h('h2', {}, 'Ereignisse'), h('div', { class: 'row' }, ...[['tiktok-follower', 'Neuer Follower'], ['tiktok-share', 'Teilen'], ['tiktok-superFan', 'Superfan'], ['tiktok-treasureChest', 'Schatzkiste'], ['tiktok-totalLikes', 'Like-Ziel'], ['tiktok-battleEnd', 'Battle-Ende']]
      .map(([a, l]) => h('button', { class: 'b', onclick: () => send(a, {}) }, l))),
    h('h2', {}, 'Twitch'), h('div', { class: 'row' }, ...[['twitch-follower', 'Follow', {}], ['twitch-subscriber', 'Sub', { subPlan: '1000' }], ['twitch-subscriber', 'Prime-Sub', { subPlan: 'Prime' }],
      ['twitch-subscriber', 'Resub 12 Monate', { subPlan: '1000', subMonths: 12 }], ['twitch-giftSubscription', '5 Geschenk-Subs', { giftAmount: 5, amount: 5 }],
      ['twitch-bits', '50 Bits', { amount: 50 }], ['twitch-bits', '500 Bits', { amount: 500 }], ['twitch-bits', '2000 Bits', { amount: 2000 }], ['twitch-bits', '10000 Bits', { amount: 10000 }],
      ['twitch-hypetrainStarted', 'Hype Train Start', {}], ['twitch-hypetrainLevelProgressed', 'Hype Train Level 3', { level: 3 }], ['twitch-hypetrainEnded', 'Hype Train Ende', { level: 4 }], ['twitch-raid', 'Raid 5', { viewers: 5 }], ['twitch-raid', 'Raid 42', { viewers: 42 }], ['twitch-points', 'Kanalpunkte', { rewardTitle: 'Trink einen Schluck' }], ['twitch-watchStreak', 'Zuschau-Serie 5', { streak: 5 }]]
      .map(([a, l, x]) => h('button', { class: 'b', onclick: () => send(a, x) }, l))),
    h('h2', {}, 'YouTube'), h('div', { class: 'row' }, ...[['youtube-subscriber', 'Abo', {}], ['youtube-member', 'Mitglied', {}], ['youtube-member', 'Mitglied 6 Monate', { months: 6 }],
      ['youtube-giftMembership', '5 Mitgliedschaften verschenkt', { giftAmount: 5 }], ['youtube-superchat', 'Super Chat 2 €', { amount: 2, currency: 'EUR', message: 'Grüße aus dem Chat!' }],
      ['youtube-superchat', 'Super Chat 10 €', { amount: 10, currency: 'EUR', message: 'Weiter so!' }], ['youtube-superchat', 'Super Chat 50 €', { amount: 50, currency: 'EUR' }],
      ['youtube-superchat', 'Super Chat 100 €', { amount: 100, currency: 'EUR' }], ['youtube-supersticker', 'Super Sticker 5 €', { amount: 5, currency: 'EUR' }], ['youtube-gifts', 'Geschenk 500 Jewels', { giftName: 'Rakete', jewelsAmount: 500 }]]
      .map(([a, l, x]) => h('button', { class: 'b', onclick: () => send(a, x) }, l))),
    h('h2', {}, 'Likes'), h('div', { class: 'row' }, ...[10, 50, 200, 1000].map(n => h('button', { class: 'b', onclick: () => send('tiktok-like', { amount: n }) }, n + ' Likes'))),
    h('h2', {}, 'Like-Stufen (eine Person) & Community'), h('div', { class: 'row' }, ...[100, 250, 500, 1000, 2000, 5000, 7500, 10000, 12500, 15000, 17500, 20000].map(n => h('button', { class: 'b', onclick: () => send('mm-like-stufe', { stufe: n }) }, n.toLocaleString('de-DE'))),
      h('button', { class: 'b', onclick: () => send('mm-community', { username: '', stufe: 10000 }) }, '🏆 Community 10.000')),
    h('h2', {}, 'Zuschauer-Marken (mehr als …)'), ...[['tiktok', 'TikTok'], ['twitch', 'Twitch'], ['youtube', 'YouTube'], ['gesamt', 'Alle zusammen']].map(([k, l]) => h('div', { class: 'row' }, ...[10, 25, 50, 100].map(n => h('button', { class: 'b', onclick: () => send('mm-zuschauer', { username: '', kanal: k, stufe: n }) }, l + ' ' + n)))));
}
// ---------- Browserquellen ----------
function quellen(m) {
  const o = location.origin;
  const copyRow = (label, url, text) => h('div', { class: 'card' }, h('b', {}, label), h('p', { class: 'hint' }, text),
    h('div', { class: 'copy' }, h('code', {}, url), h('button', { class: 'b', onclick: e => copy(url, e.target) }, 'Kopieren')));
  m.append(h('h1', {}, 'Browserquellen für OBS / TikTok LIVE Studio'), h('p', { class: 'hint' }, 'Einmal einrichten, danach steuerst du alles hier und am Tablet. Hochkant (TikTok): Quellen in 1080 × 1920. Quer (Twitch): die …-quer-Adressen in 1920 × 1080 – dort kommen die 16:9-Animationen und Hintergründe. Beide Formate laufen gleichzeitig, jeder Alert erscheint in allen Quellen.'),
    copyRow('0. Ganz unten: Spielaufnahme und/oder Drucker-Kamera', '–', 'Als normale OBS-Quellen (Spielaufnahme, Videoaufnahmegerät, Medienquelle/RTSP). Sie sind durch Fenster 1 und 2 sichtbar – Lage und Größe stellst du in der Bildschirm-Ansicht ein und schiebst die Quelle in OBS passend darunter.'),
    copyRow('1. Hinten – hochkant (1080 × 1920)', o + '/quelle/hinten-hoch', 'Hintergrund, Musik und die Fenster für Spiel und Kamera.'),
    copyRow('1. Hinten – quer (1920 × 1080)', o + '/quelle/hinten-quer', 'Dasselbe im Querformat für Twitch.'),
    copyRow('2. Deine Kamera (freigestellt)', '–', 'Deine Kamera mit Hintergrund-Entfernung kommt zwischen die beiden Quellen.'),
    copyRow('3. Vorne – hochkant (1080 × 1920)', o + '/quelle/vorne-hoch', 'Animationen, Spendername, Banner, Like-Fontäne, Ansagen.'),
    copyRow('3. Vorne – quer (1920 × 1080)', o + '/quelle/vorne-quer', 'Dieselben Alarme als 16:9-Animationen für Twitch.'),
    h('div', { class: 'card' }, h('b', {}, 'Tablet-Steuerung'), h('p', { class: 'hint' }, 'Auf dem Tablet öffnen und „Zum Startbildschirm hinzufügen“.'), tabletKarte()),
    h('div', { class: 'card' }, h('b', {}, 'Wichtig in OBS'), h('ul', {}, h('li', {}, '„Audio über OBS steuern“ anhaken, damit Sounds und Musik im Stream landen.'), h('li', {}, '„Quelle herunterfahren, wenn nicht sichtbar“ AUS lassen.'))));
}
function copy(text, btn) {
  const done = () => { const t = btn.textContent; btn.textContent = 'Kopiert ✓'; setTimeout(() => (btn.textContent = t), 1500); };
  const old = () => { const ta = h('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, old); else old();
}
// ---------- Profile ----------
let profilLaedt = false;
async function profilNeuLaden() { if (profilLaedt) return; profilLaedt = true; try { await speichernLos(); AN.szene = ''; AN.zurueck = []; AN.wahl = ''; page.spiel = null; await reload(); renderNav(); } finally { profilLaedt = false; } }
async function profilWechseln(id) {
  await speichernLos(); let r = await post('/api/profil', { profil: id }), j = await r.json().catch(() => ({}));
  if (r.status === 409 && j.live) { if (!confirm(j.fehler.replace(/ Noch einmal drücken.*/, '') + '\n\nWirklich jetzt wechseln?')) return renderNav(); r = await post('/api/profil', { profil: id, sicher: true }); j = await r.json().catch(() => ({})); }
  await profilNeuLaden(); toast(r.ok ? '✓ Profil: ' + S.kanal : j.fehler || 'Das hat nicht geklappt', r.ok ? '' : 'err');
}
async function profilePage(haupt) {
  const m = h('div'); haupt.append(m); let P; try { P = await (await fetch('/api/profile', { cache: 'no-store' })).json(); } catch { return m.append(h('p', {}, 'Keine Antwort vom Programm.')); } if (page.id !== 'profile') return;
  const tun = async (b, text) => { const r = await post('/api/profile', b), j = await r.json().catch(() => ({})); if (!r.ok) { toast(j.fehler || 'Das hat nicht geklappt', 'err'); return false; } await reload(); renderNav(); toast(text); return true; };
  m.append(h('h1', {}, 'Profile'), h('p', { class: 'hint' }, 'Jedes Profil hat seine eigenen Hintergründe, Fenster-Plätze, Kameranamen, Alarme, Texte, Musik, Einblendungen und Zählerstände. Gemeinsam sind nur die Verbindungen: OBS mit seinen Quellen, Lumia, Streamer.bot, TikFinity, Twitch, YouTube, Lampen, Stream Deck und Ton.'));
  const voll = P.profile.length >= P.hoechstens;
  m.append(h('div', { class: 'profile' }, ...P.profile.map(p => { const an = p.id === P.profil, grund = P.profile.length < 2 ? 'Ein Profil muss bleiben.' : an ? 'Läuft gerade. Wechsle zuerst zu einem anderen, dann kannst du es entfernen.' : '';
    return h('div', { class: 'card profil' + (an ? ' an' : ''), 'data-profil': p.id }, h('div', { class: 'row' }, h('b', { style: 'font-size:18px;flex:1' }, p.name), an ? h('span', { class: 'pill ok' }, 'läuft gerade') : h('button', { class: 'b p', onclick: () => profilWechseln(p.id) }, 'Wechseln')),
      h('div', { class: 'row' }, h('button', { class: 'b', onclick: () => { const n = prompt('Neuer Name für „' + p.name + '“. Er ersetzt den alten auch in deinen Texten.', p.name); if (n && n.trim() !== p.name) tun({ aktion: 'name', id: p.id, name: n }, '✓ Umbenannt'); } }, 'Umbenennen'),
        h('button', { class: 'b', disabled: voll ? '' : null, title: voll ? 'Höchstens ' + P.hoechstens + ' Profile' : null, onclick: () => { const n = prompt('Name für die Kopie von „' + p.name + '“:', ''); if (n) tun({ aktion: 'neu', name: n, von: p.id }, '✓ Kopie angelegt'); } }, 'Kopieren'),
        h('button', { class: 'b', disabled: grund ? '' : null, title: grund || null, 'data-weg': p.id, onclick: () => { if (confirm('„' + p.name + '“ entfernen? Du kannst es 30 Tage lang zurückholen.')) tun({ aktion: 'weg', id: p.id }, '✓ Entfernt, 30 Tage zurückholbar'); } }, 'Entfernen')), grund && P.profile.length > 1 ? h('p', { class: 'hint' }, grund) : null); })));
  const name = h('input', { type: 'text', id: 'profil-name', maxlength: 40, autocomplete: 'off', placeholder: 'So steht er später im Bild' }), anlegen = async () => { if (!name.value.trim()) return toast('Bitte zuerst einen Namen eintragen.', 'err'); if (await tun({ aktion: 'neu', name: name.value }, '✓ Profil angelegt. Zum Einrichten auf „Wechseln“ drücken.')) name.value = ''; };
  name.onkeydown = e => { if (e.key === 'Enter') anlegen(); };
  m.append(h('h2', {}, 'Neues Profil'), h('div', { class: 'card' }, field('Name', name), h('p', { class: 'hint' }, 'Fängt mit allen Standard-Einstellungen, Hintergründen und Animationen an. Dein laufendes Profil bleibt, wie es ist.'), h('button', { class: 'b p', id: 'profil-neu', disabled: voll ? '' : null, onclick: anlegen }, '+ Profil anlegen'), voll ? h('p', { class: 'warntext' }, 'Mehr als ' + P.hoechstens + ' Profile gehen nicht. Entferne zuerst eins.') : null));
  if (P.korb.length) m.append(h('h2', {}, 'Entfernte Profile'), h('div', { class: 'card', id: 'profil-korb' }, ...P.korb.map(x => h('div', { class: 'row', style: 'margin-bottom:8px' }, h('b', { style: 'flex:1' }, x.name), h('span', { class: 'hint' }, 'bis ' + new Date(x.bis).toLocaleDateString('de-DE')), h('button', { class: 'b', onclick: () => tun({ aktion: 'zurueck', id: x.id }, '✓ Zurückgeholt') }, 'Zurückholen'), h('button', { class: 'b', onclick: () => { if (confirm('„' + x.name + '“ endgültig löschen? Das lässt sich nicht rückgängig machen.')) tun({ aktion: 'endgueltig', id: x.id }, '✓ Gelöscht'); } }, 'Endgültig löschen')))));
}
// ---------- Anlässe ----------
function anlaessePage(m) {
  m.append(h('h1', {}, 'Anlässe'), h('p', { class: 'hint' }, 'Ist ein Anlass zu, verschwindet alles davon aus Studio, Tablet und Stream Deck: Hintergrund, Musik, Knöpfe und Effekte. Deine Einstellungen dazu bleiben gespeichert. Gilt nur für dieses Profil.'));
  for (const a of S.anlaesse || []) m.append(h('div', { class: 'card', 'data-anlass': a.id }, h('div', { class: 'row' }, h('b', { style: 'font-size:18px;flex:1' }, a.ico + ' ' + a.name), h('span', { class: 'pill ' + (a.offen ? 'ok' : '') }, a.offen ? 'zu sehen' : 'ausgeblendet')), h('p', { class: 'hint' }, a.text),
    h('div', { class: 'tabs' }, ...[['auto', 'Von selbst'], ['an', 'Immer an'], ['aus', 'Aus']].map(([w, l]) => h('button', { class: a.wahl === w ? 'on' : '', 'data-wahl': w, onclick: async () => { const r = await post('/api/anlaesse', { id: a.id, wahl: w }), j = await r.json().catch(() => ({})); if (!r.ok) return toast(j.fehler || 'Das hat nicht geklappt', 'err'); await reload(); gespeichert(j.rueck); } }, l))),
    h('p', { class: 'hint' }, 'Von selbst: ' + a.zeit + '. Läuft am letzten Tag noch ein Stream, wird erst danach ausgeblendet.')));
}
async function reload() { SUCHE = null; S = await fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()); document.title = S.kanal + ' Studio'; $('.brand b').textContent = 'Micha’s Saugut Live'; render(); }
// Live: Status und Ereignisse
const es = new EventSource('/api/events?rolle=studio');
let wegSeit = 0, bandT = null, schonDa = false; const netzBand = (text, gut) => { let b = $('#netzband'); if (!text) return b && b.remove(); if (!b) document.body.prepend(b = h('div', { id: 'netzband', role: 'alert' })); b.className = gut ? 'gut' : ''; b.textContent = text; };
const neuLaden = () => (offenDa() || sendet || tippt() || Date.now() - letzterSchritt < 10000 ? setTimeout(neuLaden, 1000) : location.reload());
es.onerror = () => { if (wegSeit) return; wegSeit = Date.now(); bandT = setTimeout(() => netzBand('Keine Verbindung zu Saugut Live. Dein Stream läuft in OBS weiter, hier wirkt gerade nichts. Neuer Versuch läuft …'), 2000); };
es.addEventListener('hallo', e => { const d = JSON.parse(e.data); clearTimeout(bandT); if ($('#netzband')) { netzBand('✓ Wieder verbunden', true); setTimeout(() => { if (!wegSeit) netzBand(); }, 3000); } wegSeit = 0;
  if (d.stand) { if (window.MM_STAND && window.MM_STAND !== d.stand) return neuLaden(); window.MM_STAND = d.stand; }
  if (schonDa && S) speichernLos().then(async () => { if (offenDa()) return; if (tippt() || page.id === 'ansicht') S = await fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()); else { await reload(); renderNavRuhig(); } }).catch(() => {}); schonDa = true; });
for (const [ev, k, seiten] of [['ansage', 'ansage', ['start']], ['musik', 'musik', ['start']], ['ton', 'ton', ['start', 'ton']], ['ablauf', 'ablauf', ['aktion']]]) es.addEventListener(ev, e => { if (!S) return; S[k] = JSON.parse(e.data); if (seiten.includes(page.id) && !tippt()) { const y = scrollY; render(); scrollTo(0, y); } });
es.addEventListener('profil', e => { if (S && JSON.parse(e.data).profil !== S.profil) profilNeuLaden().then(() => toast('Profil gewechselt: ' + S.kanal)); });
es.addEventListener('anlaesse', e => { if (!S) return; Object.assign(S, JSON.parse(e.data)); SUCHE = null; if (!tippt() && page.id !== 'ansicht' && page.id !== 'anlaesse') { const y = scrollY; render(); scrollTo(0, y); } });
es.addEventListener('kameras', e => { if (!S) return; S.kameras = JSON.parse(e.data); SUCHE = null; if (!tippt() && page.id !== 'ansicht') render(); });
// Geführte Einrichtung: Häkchen springen von selbst um, sobald sich etwas verbindet (nicht mitten im Tippen)
for (const t of ['lumia', 'obs', 'quellen']) es.addEventListener(t, () => setTimeout(() => { if (S && page.id === 'anleitung' && !document.activeElement.matches('input:not([type=checkbox]),select')) render(); }, 50));
es.addEventListener('lumia', e => { if (!S) return; S.status = JSON.parse(e.data); renderNavRuhig(); if (['start', 'lumia'].includes(page.id)) render(); });
es.addEventListener('mod', () => { if (page.id === 'moderation' && ![...document.querySelectorAll('#main input')].some(x => x.value)) render();   /* Eingefügtes nicht wegwerfen: den Clientschlüssel zeigt Google nur einmal */ });
es.addEventListener('log', e => { if (!S) return; const l = JSON.parse(e.data); S.log = [l, ...(S.log || [])].slice(0, 50); const box = $('#log'); if (box) box.prepend(logLine(l)); });
es.addEventListener('quellen', e => { if (!S) return; S.quellenListe = JSON.parse(e.data);
  renderNavRuhig(); if ((page.id === 'hinten' || page.id === 'vorne') && !document.activeElement.matches('input,select,textarea')) { const y = scrollY; render(); scrollTo(0, y); } });
es.addEventListener('obs', e => { if (!S) return; S.obsStatus = JSON.parse(e.data); renderNavRuhig(); if (['obs', 'start'].includes(page.id) && !document.activeElement.matches('input,select')) render(); });
es.addEventListener('fenster', e => { if (!S) return; S.fensterSicht = JSON.parse(e.data); if (page.id === 'ansicht' && AN.melden) AN.melden(); if (page.id === 'start' || page.id === 'obs' || THEMEN[page.id]) { if (!document.activeElement.matches('input,select,textarea')) render(); } });
es.addEventListener('programm', e => { if (!S) return; S.programm = JSON.parse(e.data); if (page.id === 'programm') render(); });
es.addEventListener('ki', () => { if (S && page.id === 'erzeugen') kiZeichnen(); });
es.addEventListener('hue', e => { if (!S) return; S.hue = JSON.parse(e.data); renderNavRuhig(); if (page.id === 'start' || (page.id === 'licht' && !document.activeElement.matches('input,select'))) render(); });
es.addEventListener('dienste', e => { DIENSTE = JSON.parse(e.data); if (!S) return; renderNavRuhig(); if (page.id === 'dienste' && !document.activeElement.matches('input,select,textarea')) render(); });
es.addEventListener('geschenke', e => { if (!S) return; GESCHENKE = JSON.parse(e.data); if (page.id === 'geschenke' && !document.activeElement.matches('input,select')) render(); });
es.addEventListener('profil', async () => { if (!S) return; await reload(); renderNav(); });
es.addEventListener('modus', e => { if (!S) return; const d = JSON.parse(e.data); S.modus = d.modus; S.spiel = (d.spiel && d.spiel.id) || ''; if (page.id === 'start') render(); });
load();

// ---------- Bildschirm-Ansicht: alle Einblendungen mit der Maus (oder dem Finger) schieben, drehen, vergrößern ----------
// Gezeigt wird die echte Einblendungs-Seite (?ansicht=1) in Originalgröße, nur verkleinert; darüber liegen die Griffe.
// Discord: sagt, ob die Adresse gilt und wie lange noch (Discord lässt Einladungen von sich aus nach 7 Tagen ablaufen)
function discordKarte() {
  const k = h('div', { class: 'card info', id: 'dcKarte' }, 'Adresse wird geprüft …');
  const pruefen = async () => {
    const d = await post('/api/discord', {}).then(r => r.json()).catch(() => null); if (!k.isConnected) return; const i = d && d.info, z = v => Number(v).toLocaleString('de-DE'); k.classList.toggle('warn', !!d && (d.art === 'falsch' || (!!i && i.ok === false)));
    const text = !d ? 'Prüfung hat nicht geklappt.' : d.art === 'leer' ? 'Trag unten die Adresse ein. In Discord: Server-Name antippen → „Leute einladen“ → „Einladungslink bearbeiten“ → „Läuft ab: Nie“ → Link kopieren.' : d.art === 'falsch' ? 'Das sieht nicht nach einer Adresse aus. Richtig ist zum Beispiel discord.gg/deincode.'
      : d.art === 'eigen' ? 'Eigene Adresse: ' + d.text + '. Ob sie zu deinem Server führt, kann ich nicht prüfen, bitte einmal selbst öffnen.' : i.ok ? '✓ ' + (i.name || 'Server gefunden') + (i.mitglieder ? ' · ' + z(i.mitglieder) + ' Mitglieder' : '') + (i.bis ? ' · ⚠️ Die Einladung läuft am ' + new Date(i.bis).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) + ' ab. Besser eine mit „Läuft ab: Nie“ nehmen.' : ' · läuft nicht ab') : i.grund;
    k.replaceChildren(h('span', {}, text), ...(d && d.text ? [h('button', { class: 'b' + (d.an ? '' : ' p'), onclick: async () => { const r = await post('/api/aktion', { id: 'discord' }).then(x => x.json()).catch(() => ({})); toast(r.label || 'Hat nicht geklappt'); pruefen(); } }, d.an ? 'Ausblenden' : 'Einblenden'), h('button', { class: 'b', onclick: pruefen }, 'Neu prüfen')] : []), h('p', { class: 'hint' }, 'Kommt sie nur alle paar Minuten, stört sie nicht: Bildschirm-Ansicht → Discord → „Wann: in festem Abstand“.' + ((S.profile || []).length > 1 ? ' Adresse, Überschrift und Zeile gelten nur für ' + S.kanal + '. Ohne Adresse zeigt dieser Kanal kein Discord.' : '')));
  };
  k.pruefen = pruefen; setTimeout(pruefen, 0); return k;
}
// Werbung: Schalter je Format, gilt nur für dieses Profil
function werbeKarte(art) {
  const k = h('div', { class: 'card info', id: 'werbeKarte' }), quelle = art === 'werbequelle', name = quelle ? 'Werbe-Fenster' : 'Werbekarte', adr = f => String((f === 'quer' && S.vorne.wqQUrl) || S.vorne.wqUrl || '');
  const malen = async frisch => {
    if (frisch) { if (offenDa()) await speichernLos(); S.fensterSicht = (await fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()).catch(() => S)).fensterSicht; } if (frisch && !k.isConnected) return; const F = S.fensterSicht || {}, da = F[art + ':hoch:da'] || F[art + ':quer:da'];
    k.replaceChildren(h('b', {}, name + ' im Stream zeigen' + ((S.profile || []).length > 1 ? ' (nur im Profil ' + S.kanal + ')' : '')), h('div', { class: 'row' }, ...[['hoch', '📱 Hochkant (TikTok)'], ['quer', '🖥️ Quer (Twitch, YouTube)']].map(([f, l]) => { const an = !!F[art + ':' + f]; return h('button', { class: 'b schalter' + (an ? ' an' : ''), 'data-werbung': f, 'aria-pressed': String(an), onclick: async () => { if (offenDa()) await speichernLos(); const r = await post('/api/aktion', { id: art + ':' + f }).then(x => x.json()).catch(() => ({})); toast(r.label || 'Hat nicht geklappt', r.label ? '' : 'err'); malen(true); } }, l, h('small', {}, an ? 'an' : 'aus')); })),
      da ? '' : h('p', { class: 'warntext' }, quelle ? (adr('hoch') ? 'Diese Adresse geht nicht. Sie muss mit https:// beginnen und im Internet liegen.' : 'Trag unten zuerst die Adresse ein, die dir der Werbe-Anbieter für die Browserquelle gegeben hat.') : S.vorne.werbLink ? 'Der Link geht so nicht. Richtig ist zum Beispiel shop.de/?ref=micha.' : 'Trag unten zuerst Überschrift, Code oder Link ein.'),
      !quelle && da && S.vorne.werbLink && !F['werbung:link'] ? h('p', { class: 'warntext' }, 'Der Link geht so nicht und wird weggelassen. Richtig ist zum Beispiel shop.de/?ref=micha.') : '',
      !quelle && F['werbung:link'] && !F['werbung:qr'] ? h('p', { class: 'hint' }, 'Der Link ist zu lang für den QR-Code (höchstens 106 Zeichen). Nimm einen Kurzlink.') : '',
      h('p', { class: 'hint' }, 'Von sich aus ist Werbung überall aus. Schickst du dasselbe Querbild gleichzeitig an Twitch und YouTube, ist sie auf beiden zu sehen. Nur alle paar Minuten zeigen: Bildschirm-Ansicht → ' + name + ' → „Wann: in festem Abstand“.'),
      quelle ? h('details', {}, h('summary', {}, 'Es ist nichts zu sehen?'), h('ul', {}, h('li', {}, 'Viele Anbieter zeigen nur etwas, wenn gerade eine Kampagne läuft. Oft gibt es auf ihrer Seite einen Test-Knopf.'), h('li', {}, 'Manche Anbieter verbieten, dass ihre Quelle in einem anderen Programm steckt. Dann füge sie in OBS als eigene Browserquelle ein.'), h('li', {}, 'Lies nach, ob der Anbieter verlangt, dass die Quelle dauernd an ist. Dann nicht in Abständen zeigen.'))) : '');
  };
  k.pruefen = () => malen(true); malen(); setTimeout(() => malen(true), 0); return k;
}
var LAGE_FELD = /^(name(Q?X|QY|Position|Q?Groesse)|likeTagQ?(X|Y|Groesse)|szeneQ?(X|Y|Groesse)|zielQ?(X|Y|Breite|Groesse)|logo(X|Y|Groesse)|banner(Groesse|Abstand)|chat(X|Y|Breite|Hoehe)|spQ?(X|Y|Breite|Hoehe)|spQEigen|wunschQ?[XY]|abspannQ?Y|(rad|tafel|silv|top|discord|werb|wq)Q?(X|Y|Groesse))$/;
const LIVE_AUS = { werb: 'werbung', wq: 'werbequelle' };   // ausgeschaltete Werbung liegt in der Ansicht nicht im Weg
const AN = { format: 'hoch', szene: '', wahl: '', zu: { hoch: null, quer: null }, zurueck: [], einrasten: true, eckenEinzeln: true, zusammen: true, kette: { hoch: [], quer: [] } };
try { const k = JSON.parse(localStorage.anKette || '{}'); AN.zusammen = k.zusammen !== false; for (const f of ['hoch', 'quer']) if (Array.isArray(k[f])) AN.kette[f] = k[f].map(String).slice(0, 30); } catch {}
// Bildschirm-Ansicht mit einem bestimmten Teil öffnen; Reiter der Einstellungen („f2q“, „zielq“) → Format + Teil
function ansichtZu(tab, formatLassen) {
  const t = String(tab || ''), quer = /^(f[123]|ziel|top|streamprint)q$/.test(t), id = quer ? t.slice(0, -1) : t; if (!formatLassen && /^(f[123]|ziel|top|streamprint)q?$/.test(t)) AN.format = quer ? 'quer' : 'hoch';
  AN.wahl = { banner: S.vorne.logoBild ? 'logo' : 'banner', streamprint: 'sp', werbung: 'werb', werbequelle: 'wq', szenen: 'szene', likes: 'like' }[id] || id; AN.zeigen = true; AN.szene = ''; AN.zurueck = []; go('ansicht');
}
const anKetteMerken = () => { try { localStorage.anKette = JSON.stringify({ ...AN.kette, zusammen: AN.zusammen }); } catch {} };
// Rechteck (0,0,w,h) auf vier Ecken abbilden, gleiche Rechnung wie im Hintergrund-Overlay
function anSchraeg(w, h, q) {
  const mul = (a, b) => a.map((_, n) => [0, 1, 2].reduce((s, k) => s + a[3 * (n / 3 | 0) + k] * b[3 * k + n % 3], 0)), adj = m => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const basis = p => { const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1], a = adj(m), v = [0, 3, 6].map(i => a[i] * p[6] + a[i + 1] * p[7] + a[i + 2]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); }, t = mul(basis(q), adj(basis([0, 0, w, 0, 0, h, w, h]))).map((x, _, l) => x / l[8]);
  return 'matrix3d(' + [t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, 1].join(',') + ')';
}
const anEckenGut = v => { const p = [[v[0], v[1]], [100 + v[2], v[3]], [100 + v[6], 100 + v[7]], [v[4], 100 + v[5]]]; return v.every(x => Math.abs(x) <= 200) && p.every((a, i) => { const b = p[(i + 1) % 4], c = p[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 320; }); };
const AN_FENSTER = () => [['f1', 'Spielfenster', '🪟'], ['f2', kamLang(2), kam(2).ico], ['f3', kamLang(3), kam(3).ico], ['mon', 'Wand-Monitor', '📺']];
const AN_OBS = { f1: 'spiel', f2: 'drucker', f3: 'schreibtisch', mon: 'monitor' };
function ansichtPage(m) {
  const quer = AN.format === 'quer', W = quer ? 1920 : 1080, H = quer ? 1080 : 1920; let HI = null, api = null, liste = [], f = 1, zug = null; const boxen = {};
  m.append(h('h1', {}, 'Bildschirm-Ansicht'), h('p', { class: 'hint' }, 'Antippen und schieben. Ecken ändern die Größe, der runde Griff oben dreht. Kameras, Fenster und ihre Schilder gehören dazu: antippen, rechts erscheint alles Weitere. Alles gilt sofort im Stream, hochkant und quer getrennt.'));
  const formatKnopf = (id, t) => h('button', { class: AN.format === id ? 'on' : '', onclick: () => { AN.format = id; AN.wahl = ''; AN.zurueck = []; render(); } }, t);
  const undo = h('button', { class: 'b', onclick: () => rueckgaengig() }, '↶ Rückgängig'), rast = h('input', { type: 'checkbox' }); rast.checked = AN.einrasten; rast.onchange = () => (AN.einrasten = rast.checked);
  const zus = h('input', { type: 'checkbox', id: 'anZusammen' }); zus.checked = AN.zusammen; zus.onchange = () => { AN.zusammen = zus.checked; anKetteMerken(); alleZeichnen(); listeZeigen(); };
  m.append(h('div', { class: 'row an-leiste' }, h('div', { class: 'tabs' }, formatKnopf('hoch', 'Hochkant (TikTok)'), formatKnopf('quer', 'Quer (Twitch)')), undo, h('label', { class: 'mini' }, rast, 'Einrasten'), h('label', { class: 'mini', title: 'Mit 🔗 verbundene Teile wandern und wachsen gemeinsam' }, zus, 'Verbundene (🔗) zusammen'),
    h('button', { class: 'b', onclick: async () => { if (!confirm('Alle Einblendungen im ' + (quer ? 'Quer' : 'Hochkant') + '-Bild auf die Standard-Lage zurücksetzen?')) return; const r = await post('/api/lage', { format: AN.format, id: 'alle', lage: null }); if (r.ok) { S.lagen[AN.format] = {}; AN.zurueck = []; render(); toast('Standard-Lage'); } } }, 'Alles auf Standard')));
  const laufend = (S.obsStatus || {}).aktuell || '', szNamen = [...new Set([...((S.obsStatus || {}).szenen || []), ...S.szenenLagen.map(x => x.szene), AN.szene].filter(Boolean))], hatEigene = n => { const e = S.szenenLagen.find(x => x.szene === n); return !!e && Object.keys(e[AN.format] || {}).length > 0; };
  const szWahl = h('select', { id: 'anSzene', onchange: e => { AN.szene = e.target.value; AN.wahl = ''; AN.zurueck = []; render(); } }, h('option', { value: '' }, 'alle Szenen (allgemein)'), ...szNamen.map(n => h('option', { value: n, ...(n === AN.szene ? { selected: '' } : {}) }, n + (hatEigene(n) ? ' ●' : '') + (n === laufend ? ' – läuft gerade' : ''))));
  m.append(h('div', { class: 'row an-szene', style: 'gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px' }, h('b', {}, 'Fensterlage gilt für'), szWahl,
    h('span', { class: 'hint', style: 'margin:0' }, !szNamen.length ? 'Sobald OBS verbunden ist, stehen hier deine Szenen.' : AN.szene ? 'Die Lage der Fenster gilt jetzt nur, wenn OBS diese Szene zeigt. Was du nicht verschiebst, bleibt wie allgemein.' : '● = Szene mit eigener Fensterlage')));
  const sp = (S.spiele || []).find(x => x.id === S.spiel) || {};
  const buehne = h('div', { class: 'an-buehne ' + AN.format, tabindex: '0' }), flaeche = h('div', { class: 'an-flaeche' }), griffe = h('div', { class: 'an-griffe' }), linieX = h('i', { class: 'an-linie x' }), linieY = h('i', { class: 'an-linie y' });
  const rahmen = h('iframe', { src: '/quelle/vorne-' + AN.format + '?ansicht=1', title: 'Einblendungen', tabindex: '-1' }); rahmen.style.cssText = `width:${W}px;height:${H}px`;
  const hinter = h('iframe', { src: '/quelle/hinten-' + AN.format + '?ansicht=1', title: 'Hintergrund und Fenster', tabindex: '-1' }); hinter.style.cssText = rahmen.style.cssText; flaeche.append(hinter, rahmen); buehne.append(flaeche, griffe, linieX, linieY);
  const tafel = h('div', { class: 'an-tafel' }), detail = h('div', { class: 'card an-detail' }), auswahl = h('div', { class: 'an-liste' }); tafel.append(detail, auswahl); m.append(h('div', { class: 'an-raum ' + AN.format }, buehne, tafel));
  const passen = () => { if (!buehne.isConnected) return; f = buehne.clientWidth / W; rahmen.style.transform = hinter.style.transform = `scale(${f})`; }; const ro = new ResizeObserver(() => { if (!buehne.isConnected) return ro.disconnect(); passen(); alleZeichnen(); }); ro.observe(buehne);

  // Fenster und Wand-Monitor kommen aus den Hintergrund-Einstellungen
  const istF = id => /^(f[123]|mon)$/.test(id), num = (v, d) => (v === '' || v == null || isNaN(Number(v)) ? d : Number(v));
  const szEintrag = id => (AN.szene && id !== 'mon' && ((S.szenenLagen.find(x => x.szene === AN.szene) || {})[AN.format] || {})[id]) || null;
  // Schilder s1–s3 gehören zu den Fenstern f1–f3: Lage und Größe misst und rechnet die echte Hintergrund-Seite (HI) darunter
  const istS = id => /^s[123]$/.test(id), fZu = id => 'f' + id[1], schildK = id => fZu(id) + (quer ? 'Q' : '') + 'Schild', zuerstFenster = l => [...l].sort((a, b) => istS(a[0]) - istS(b[0]));
  const schildRoh = id => Object.fromEntries(['Pos', 'X', 'Y', 'Groesse'].map(k => ['Schild' + k, S.hinten[schildK(id) + k]])), schildHat = id => !!String(S.hinten[fZu(id) + 'Schild'] || '').trim();
  function fWerte(id) {
    const eigen = szEintrag(id); if (eigen) { const l = { ...eigen }, v = { '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1, '9:16': 9 / 16 }[l.format]; if (v) l.h = l.b * W / v / H; return l; }
    const g = k => { const q = S.hinten[id + 'Q' + k]; return quer && (id === 'mon' || S.hinten[id + 'QuerEigen'] !== false) && q !== undefined && q !== '' ? q : S.hinten[id + k]; };
    const l = { x: num(g('X'), 50), y: num(g('Y'), 45), b: num(g('Breite'), 40), h: num(g('Hoehe'), 30) }; if (id !== 'mon') { l.format = g('Format') || 'frei'; const v = { '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1, '9:16': 9 / 16 }[l.format]; if (v) l.h = l.b * W / v / H; } else { const e = String(S.hinten[quer ? 'monQEcken' : 'monEcken'] || '').trim().split(/\s+/).map(Number); l.e = e.length === 8 && e.every(Number.isFinite) ? e : [0, 0, 0, num(g('Perspektive'), 0), 0, 0, 0, -num(g('PerspektiveUnten'), 0)]; } return l;
  }
  const lageJetzt = id => istS(id) ? HI.mass(id[1]).lage : (istF(id) ? { ...(zug && zug.id === id && zug.neu ? zug.neu : (zug && zug.mitNeu && zug.mitNeu[id]) || fWerte(id)) } : api.mass(id).lage);
  const mitVon = id => (AN.zusammen && AN.kette[AN.format].includes(id) ? liste.map(x => x.id).filter(x => x !== id && AN.kette[AN.format].includes(x) && (!istS(x) || schildHat(x))) : []);   // verbundene Teile
  function rechteck(id) { if (istS(id)) { const k = HI.mass(id[1]); return { x: k.x, y: k.y, b: k.b, h: k.h, r: 0, px: k.lage.x, py: k.lage.y }; } if (istF(id)) { const l = lageJetzt(id); return { x: l.x - l.b / 2, y: l.y - l.h / 2, b: l.b, h: l.h, r: 0, px: l.x, py: l.y }; } const k = api.mass(id); return { x: k.x, y: k.y, b: k.b, h: k.h, r: k.lage.r, px: k.lage.x, py: k.lage.y }; }
  const offen = id => (istS(id) ? AN.zu[AN.format][fZu(id)] !== true && schildHat(id) : AN.zu[AN.format][id] !== true);
  function setzen(id, l) {
    if (istS(id)) { if (l && l.w) HI.werte(Object.fromEntries(Object.entries(l.w).map(([k, v]) => [fZu(id) + (quer ? 'Q' : '') + k, v]))); else if (l) HI.schild(id[1], l); return zeichnen(id); } if (!istF(id)) { if (l) (S.lagen[AN.format] ||= {})[id] = l; else delete (S.lagen[AN.format] || {})[id]; api.setze(id, l); if (id === 'logo') for (const x of ['banner']) zeichnen(x); } zeichnen(id); }
  async function speichern(id, l, vorher) {
    if (vorher !== undefined) { AN.zurueck.push([[id, vorher]]); if (AN.zurueck.length > 60) AN.zurueck.shift(); } undo.disabled = !AN.zurueck.length;
    if (istS(id)) return fensterSpeichern(fZu(id), !l ? { SchildPos: null, SchildX: null, SchildY: null, SchildGroesse: null } : l.w || HI.schild(id[1], l), true);
    const r = await post('/api/lage', { format: AN.format, id, lage: l, ...(AN.szene && /^f[123]$/.test(id) ? { szene: AN.szene } : {}) }).catch(() => null), d = r && (await r.json().catch(() => ({}))); if (!r || !r.ok) { toast((d && d.fehler) || 'Speichern hat nicht geklappt', 'warn'); return; }
    if (d.szenenLagen) S.szenenLagen = d.szenenLagen; if (istF(id)) S.hinten = d.hinten; zeichnen(id); if (id === AN.wahl) detailZeigen();
  }
  // Schild, Rahmen, Farben, „wann zu sehen“ (alles außer der Lage des Fensters)
  async function fensterSpeichern(id, werte, leise) {
    const r = await post('/api/fenster', { format: AN.format, id, werte }).catch(() => null), d = r && (await r.json().catch(() => ({}))); if (!r || !r.ok) { toast((d && d.fehler) || 'Speichern hat nicht geklappt', 'warn'); return false; }
    S.hinten = d.hinten; S.fensterSicht = d.fensterSicht; HI.werte(hWerte()); zeichnen(id); if (!leise) toast('✓ Gespeichert'); if (!zug) detailZeigen(); return true;
  }
  const hWerte = () => Object.fromEntries(Object.entries(S.hinten).filter(([k]) => /^f[123]/.test(k)));
  const gespeichert = id => { if (istS(id)) return { w: schildRoh(id) }; if (AN.szene && /^f[123]$/.test(id)) return szEintrag(id) && { ...szEintrag(id) }; if (istF(id)) return fWerte(id); const l = (S.lagen[AN.format] || {})[id]; return l ? { ...l } : null; };
  function rueckgaengig() { const z = AN.zurueck.pop(); if (!z) return; AN.wahl = z[0][0]; for (const [id, l] of z) { if (id === AN.wahl) { AN.zu[AN.format][istS(id) ? fZu(id) : id] = false; if (!istF(id) && !istS(id)) api.zeige(id, true); } if (!istF(id) && !istS(id)) setzen(id, l); } alleSpeichern(z); listeZeigen(); }
  async function alleSpeichern(paare, vorher) { if (vorher) { AN.zurueck.push(vorher); if (AN.zurueck.length > 60) AN.zurueck.shift(); } for (const [id, l] of zuerstFenster(paare)) await speichern(id, l); }   // ein Schritt für „Rückgängig“

  function zeichnen(id) {
    if (!api) return; const b = boxen[id]; if (!b) return; const an = offen(id); if (/^f[123]$/.test(id)) { HI.fenster(id[1], an, lageJetzt(id)); zeichnen('s' + id[1]); } b.style.display = an ? '' : 'none'; if (!an) return;
    const r = rechteck(id), px = v => v.toFixed(2) + '%'; b.style.left = px(r.x); b.style.top = px(r.y); b.style.width = px(r.b); b.style.height = px(r.h);
    b.style.transformOrigin = r.b && r.h ? ((r.px - r.x) / r.b * 100) + '% ' + ((r.py - r.y) / r.h * 100) + '%' : ''; b.style.transform = r.r ? `rotate(${r.r}deg)` : '';
    b.style.zIndex = id === AN.wahl ? 900 : Math.max(1, 800 - Math.round(r.b * r.h / 13)); b.classList.toggle('on', id === AN.wahl); b.classList.toggle('unten', r.y < 5); b.classList.toggle('mit', id !== AN.wahl && !!AN.wahl && mitVon(AN.wahl).includes(id));
    if (id === 'mon') {   // schräges Viereck statt Rechteck, mit Beispieltext
      const e = lageJetzt(id).e, bw = r.b / 100 * buehne.clientWidth, bh = r.h / 100 * buehne.clientHeight, q = [e[0], e[1], 100 + e[2], e[3], e[4], 100 + e[5], 100 + e[6], 100 + e[7]], pr = b.querySelector('.an-probe');
      b.querySelector('polygon').setAttribute('points', [[0, 1], [2, 3], [6, 7], [4, 5]].map(([i, j]) => q[i] + ',' + q[j]).join(' ')); Object.assign(pr.style, { width: bw + 'px', height: bh + 'px', fontSize: Math.max(6, Math.min(bh / 7, bw / 13)) + 'px', transform: anSchraeg(bw, bh, q.map((v, i) => v / 100 * (i % 2 ? bh : bw))) });
      b.querySelectorAll('.an-griff.vier').forEach((g, i) => { g.style.left = q[2 * i] + '%'; g.style.top = q[2 * i + 1] + '%'; g.style.display = AN.eckenEinzeln ? '' : 'none'; }); for (const k of ['ol', 'or', 'ul', 'ur']) b.querySelector('.an-griff.' + k).style.display = AN.eckenEinzeln ? 'none' : '';
    }
  }
  function alleZeichnen() { if (api) for (const x of liste) zeichnen(x.id); }
  function waehlen(id) { AN.wahl = id; alleZeichnen(); listeZeigen(); detailZeigen(); }

  // ---- Ziehen ----
  function start(e, id, art, sx = 0, sy = 0) {
    if (e.button) return; e.preventDefault(); e.stopPropagation(); if (tastZeit) tastFertig(); if (AN.wahl !== id) waehlen(id); buehne.focus({ preventScroll: true });
    const l = lageJetzt(id), r = rechteck(id), box = buehne.getBoundingClientRect(); zug = { id, art, sx, sy, l, r, x0: e.clientX, y0: e.clientY, box, vorher: gespeichert(id), neu: null, zeiger: e.pointerId, mit: ['schieben', 'ecke'].includes(art) ? mitVon(id).map(k => ({ id: k, l: lageJetzt(k), vorher: gespeichert(k) })) : [], mitNeu: {} };
    zug.mitte = { x: box.left + r.px / 100 * box.width, y: box.top + r.py / 100 * box.height }; zug.w0 = Math.atan2(e.clientY - zug.mitte.y, e.clientX - zug.mitte.x); try { griffe.setPointerCapture(e.pointerId); } catch {}
  }
  function bewegen(e) {
    if (!zug || e.pointerId !== zug.zeiger) return; const { l, r, art, sx, sy, box, id } = zug, dx = (e.clientX - zug.x0) / box.width * 100, dy = (e.clientY - zug.y0) / box.height * 100; if (!zug.neu && Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0) < 3) return;
    const n = { ...l }, rasten = AN.einrasten && !e.altKey, grenze = v => Math.max(0, Math.min(100, v)); linieX.style.display = linieY.style.display = 'none';
    if (art === 'schieben') {
      n.x = grenze(l.x + dx); n.y = grenze(l.y + dy);
      if (rasten) {   // Bildmitte, Rand (3 %), Mitte anderer Einblendungen
        const nah = 7 / box.width * 100, nahY = 7 / box.height * 100, mx = r.x + r.b / 2 - r.px, my = r.y + r.h / 2 - r.py, andere = liste.filter(x => x.id !== id && offen(x.id) && !(istF(id) && x.id === 's' + id[1])).map(x => rechteck(x.id));
        const suche = (v, z, tol) => z.filter(([p]) => Math.abs(p - v) < tol).sort((a, b) => Math.abs(a[0] - v) - Math.abs(b[0] - v))[0];
        const tx = suche(n.x, [[50 - mx, 50], [3 + r.px - r.x, 3], [97 - (r.x + r.b - r.px), 97], ...andere.map(o => [o.x + o.b / 2 - mx, o.x + o.b / 2])], nah), ty = suche(n.y, [[50 - my, 50], [3 + r.py - r.y, 3], [97 - (r.y + r.h - r.py), 97], ...andere.map(o => [o.y + o.h / 2 - my, o.y + o.h / 2])], nahY);
        if (tx) { n.x = grenze(tx[0]); linieX.style.cssText = `display:block;left:${tx[1]}%`; } if (ty) { n.y = grenze(ty[0]); linieY.style.cssText = `display:block;top:${ty[1]}%`; }
      }
    } else if (art === 'vier') {   // eine Ecke des Wand-Monitors; umklappen geht nicht
      const v = [...l.e]; v[2 * sx] = Math.round((v[2 * sx] + dx / l.b * 100) * 100) / 100; v[2 * sx + 1] = Math.round((v[2 * sx + 1] + dy / l.h * 100) * 100) / 100; if (!anEckenGut(v)) return; n.e = v;
    } else if (art === 'drehen') {
      let w = (l.r || 0) + (Math.atan2(e.clientY - zug.mitte.y, e.clientX - zug.mitte.x) - zug.w0) * 180 / Math.PI; w = ((w + 540) % 360) - 180; if (rasten) { const z = Math.round(w / 15) * 15; if (Math.abs(z - w) < 3) w = z; } n.r = w;
    } else {   // Größe: der Griff folgt dem Zeiger, die gegenüberliegende Seite bleibt stehen (auch gedreht)
      const a = (l.r || 0) * Math.PI / 180, X = e.clientX - zug.x0, Y = e.clientY - zug.y0, lx = X * Math.cos(a) + Y * Math.sin(a), ly = -X * Math.sin(a) + Y * Math.cos(a), bw = r.b / 100 * box.width, bh = r.h / 100 * box.height; let vx = 0, vy = 0;
      if (art === 'ecke' && !istF(id)) { let k = ((bw + sx * lx) * bw + (bh + sy * ly) * bh) / (bw * bw + bh * bh); k = Math.max((istS(id) ? .3 : .2) / l.s, Math.min((istS(id) ? 3 : 5) / l.s, k)); n.s = l.s * k; vx = sx * (k - 1) * bw / 2; vy = sy * (k - 1) * bh / 2; }
      else {
        let nb = Math.max(24, bw + sx * lx), nh = Math.max(16, bh + sy * ly); const fest = istF(id) && l.format && l.format !== 'frei';
        if (art === 'ecke' && fest) { const k = Math.max(nb / bw, 24 / bw); nb = bw * k; nh = bh * k; } else if (fest) n.format = 'frei';
        const s = l.s || 1; nb = Math.min(nb, box.width * s); nh = Math.min(nh, box.height * s); if (sx) n.b = nb / box.width * 100 / s; if (sy) n.h = nh / box.height * 100 / s; if (!sx && l.h !== undefined) n.b = l.b; vx = sx * (nb - bw) / 2; vy = sy * (nh - bh) / 2;
      }
      n.x = grenze(l.x + (vx * Math.cos(a) - vy * Math.sin(a)) / box.width * 100); n.y = grenze(l.y + (vx * Math.sin(a) + vy * Math.cos(a)) / box.height * 100);
    }
    if (zug.mit.length && art === 'schieben') for (const k of ['x', 'y']) { let d = n[k] - l[k]; for (const o of zug.mit) d = Math.max(-o.l[k], Math.min(100 - o.l[k], d)); n[k] = l[k] + d; }   // Abstände bleiben auch am Rand gleich
    zug.neu = n; if (istF(id)) zeichnen(id); else setzen(id, n); if (zug.mit.length) { mitBewegen(l, n, art === 'ecke'); schilderNach([[id, n], ...Object.entries(zug.mitNeu)]); } detailZeigen();
  }
  const schilderNach = paare => { for (const [k, w] of paare) if (istS(k)) setzen(k, w); };   // Schilder wandern mit ihrem Fenster, danach genau an ihr Ziel setzen
  function mitBewegen(l, n, groesse) {   // Verbundene um dieselbe Strecke verschieben bzw. um denselben Faktor vergrößern
    const k = !groesse ? 1 : istF(zug.id) ? Math.sqrt((n.b / l.b) * (n.h / l.h)) : n.s / l.s, g = v => Math.max(0, Math.min(100, v));
    for (const o of zug.mit) { const w = { ...o.l, x: g(n.x + (o.l.x - l.x) * k), y: g(n.y + (o.l.y - l.y) * k) }; if (groesse) { if (istF(o.id)) { w.b = Math.max(3, Math.min(100, o.l.b * k)); w.h = Math.max(3, Math.min(100, o.l.h * k)); } else w.s = Math.max(.2, Math.min(5, o.l.s * k)); } zug.mitNeu[o.id] = w; setzen(o.id, istF(o.id) ? null : w); }
  }
  function ende(e) {
    if (!zug || (e && e.pointerId !== zug.zeiger)) return; const z = zug; linieX.style.display = linieY.style.display = 'none';
    if (e && e.type === 'pointercancel' && z.neu) { zug = null; for (const o of [z, ...z.mit]) if (istF(o.id)) zeichnen(o.id); for (const o of [z, ...z.mit]) if (!istF(o.id)) setzen(o.id, o.vorher); return detailZeigen(); }
    const alle = [z, ...z.mit]; if (z.neu) alleSpeichern([[z.id, z.neu], ...z.mit.map(o => [o.id, z.mitNeu[o.id]])], alle.map(o => [o.id, o.vorher])).finally(() => { if (zug === z) zug = null; for (const o of alle) zeichnen(o.id); }); if (!z.neu || !alle.some(o => istF(o.id))) zug = null;
  }
  griffe.addEventListener('pointermove', bewegen); griffe.addEventListener('pointerup', ende); griffe.addEventListener('pointercancel', ende);
  griffe.addEventListener('pointerdown', e => { if (e.target === griffe) waehlen(''); });
  let tastZeit = null, tastVor = null, tastId = '';
  buehne.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return rueckgaengig(); } const id = AN.wahl, p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!id || !p || !api || (zug && zug.zeiger !== -1)) return; e.preventDefault();
    const l = lageJetzt(id), w = e.shiftKey ? 2 : .25; l.x = Math.max(0, Math.min(100, l.x + p[0] * w)); l.y = Math.max(0, Math.min(100, l.y + p[1] * w)); wertSetzen(id, l);
  });
  function wertSetzen(id, l) {   // Tastatur und Zahlenfelder
    if (tastZeit && tastId !== id) tastFertig(); const alt = lageJetzt(id), mit = mitVon(id); if (!tastZeit) { tastVor = [id, ...mit].map(k => [k, gespeichert(k)]); tastId = id; }
    const neu = { [id]: l }; for (const k of mit) { const o = lageJetzt(k), g = v => Math.max(0, Math.min(100, v)); neu[k] = { ...o, x: g(o.x + l.x - alt.x), y: g(o.y + l.y - alt.y) }; }
    zug = { id, neu: l, mit: [], mitNeu: neu, zeiger: -1 }; for (const [k, w] of zuerstFenster(Object.entries(neu))) setzen(k, istF(k) ? null : w); clearTimeout(tastZeit); tastZeit = setTimeout(tastFertig, 350);
  }
  function tastFertig() {
    clearTimeout(tastZeit); tastZeit = null; const z = zug, v = tastVor; tastVor = null; if (!z || z.zeiger !== -1) return; zug = null;
    for (const [k, w] of Object.entries(z.mitNeu)) if (istF(k) && AN.szene && k !== 'mon') { let e = S.szenenLagen.find(x => x.szene === AN.szene); if (!e) S.szenenLagen.push(e = { szene: AN.szene, hoch: {}, quer: {} }); e[AN.format][k] = { ...w }; } else if (istF(k)) { const q = k + (quer ? 'Q' : ''); Object.assign(S.hinten, { [q + 'X']: w.x, [q + 'Y']: w.y, [q + 'Breite']: w.b, [q + 'Hoehe']: w.h, ...(w.e ? { [q + 'Ecken']: w.e.join(' ') } : {}) }); }
    alleSpeichern(Object.entries(z.mitNeu), v);
  }

  // Ein/Aus im Stream, immer hochkant und quer zusammen: [Knopf wie am Tablet, Zustand, möglich?] oder eine Einstellung
  const LIVE = { logo: ['logo', 'logo', 'logoMoeglich'], ziel: ['ziel', 'ziel'], chat: ['chat', 'chat'], sp: ['streamprint', 'streamprint'], glas: ['glas', 'glas'], top: ['top', 'top'], discord: ['discord', 'discord', 'discordMoeglich'], ...Object.fromEntries([['werb', 'werbung'], ['wq', 'werbequelle']].map(([id, a]) => [id, [a + ':' + AN.format, a + ':' + AN.format, a + ':' + AN.format + ':da']])), f1: ['fenster', 1], f2: ['fenster2', 2], f3: ['fenster3', 3], mon: ['monitor', 'monitor'], silv: ['silvester:uhr', 'silvUhr'] };
  const LIVE_FELD = { banner: S.vorne.logoBild ? 'logoSlogans' : 'bannerAn', name: 'nameAn' };
  function liveKnopf(x, id) {
    const F = S.fensterSicht || {}, L = LIVE[x.id], feld = LIVE_FELD[x.id]; if (!feld && (!L || (L[2] && !F[L[2]]))) return null; const an = feld ? S.vorne[feld] !== false : !!F[L[1]];
    return h('button', { class: 'ea' + (an ? ' an' : ''), ...(id ? { id } : {}), role: 'switch', 'aria-checked': String(an), 'aria-label': x.name + ' im Stream', title: (an ? 'Ausschalten' : 'Einschalten') + (['werb', 'wq'].includes(x.id) ? ' im Stream, nur ' + (AN.format === 'quer' ? 'quer' : 'hochkant') : ' im Stream, hochkant und quer'), onclick: async e => {
      e.stopPropagation(); e.currentTarget.disabled = true; if (feld) queueSave('vorne', feld, !an); else await schalten(L[0], x.name);
      if (!feld) S.fensterSicht = (await fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()).catch(() => S)).fensterSicht; const jetzt = feld ? !an : !!S.fensterSicht[L[1]]; if (buehne.isConnected && jetzt !== offen(x.id)) umschalten(x.id, jetzt, true); else if (buehne.isConnected) { listeZeigen(); detailZeigen(); } } }, an ? 'an' : 'aus');
  }
  // ---- Liste und Werte ----
  function listeZeigen() {
    const zeile = x => { const an = offen(x.id), auge = h('button', { class: 'an-auge', 'aria-label': x.name + (an ? ' hier ausblenden' : ' hier zeigen'), title: 'Nur in dieser Ansicht ein-/ausblenden', ...(istS(x.id) && !schildHat(x.id) ? { disabled: '' } : {}), onclick: e => { e.stopPropagation(); umschalten(x.id, !an); } }, an ? '👁' : '–'), kn = AN.kette[AN.format].includes(x.id), kette = h('button', { class: 'an-kette' + (kn ? ' an' : ''), 'aria-pressed': String(kn), 'aria-label': x.name + (kn ? ' nicht mehr verbinden' : ' mit anderen verbinden'), title: 'Verbundene Teile (🔗) bewegen sich zusammen', onclick: e => { e.stopPropagation(); const K = AN.kette[AN.format]; if (kn) K.splice(K.indexOf(x.id), 1); else K.push(x.id); anKetteMerken(); alleZeichnen(); listeZeigen(); } }, '🔗');
      return h('div', { class: 'an-zeile' + (x.id === AN.wahl ? ' on' : '') + (an ? '' : ' zu') }, h('button', { class: 'an-name', onclick: () => { if (!offen(x.id)) umschalten(x.id, true); waehlen(x.id); } }, x.ico + ' ' + x.name + (istS(x.id) && !schildHat(x.id) ? ' (kein Text)' : '')), liveKnopf(x), kette, auge); };
    const t = (n, l) => (l.length ? [h('h3', {}, n), ...l.map(zeile)] : []);
    auswahl.replaceChildren(...t('Einblendungen', liste.filter(x => !x.selten && !istF(x.id) && !istS(x.id))), ...t('Nur manchmal zu sehen', liste.filter(x => x.selten)), ...t('Kameras & Fenster', liste.filter(x => istF(x.id) || istS(x.id))), h('p', { class: 'hint' }, '🔗 an zwei oder mehr Teilen: Schieben und Eckengriffe gelten für alle verbundenen. Oben mit einem Häkchen abschaltbar.'), h('p', { class: 'hint' }, '„an/aus“ schaltet im Stream, immer für hochkant und quer zusammen (Werbung nur im Format, das du gerade siehst). Das Auge blendet nur hier in der Ansicht aus.'));
  }
  function umschalten(id, an, bleibt) { AN.zu[AN.format][istS(id) ? fZu(id) : id] = !an; if (!istF(id) && !istS(id)) api.zeige(id, an); if (!an && !bleibt && (AN.wahl === id || (istF(id) && AN.wahl === 's' + id[1]) || (istS(id) && AN.wahl === fZu(id)))) AN.wahl = ''; alleZeichnen(); listeZeigen(); detailZeigen(); }
  function detailZeigen() {
    const x = liste.find(y => y.id === AN.wahl); if (!x) { detail.replaceChildren(h('b', {}, 'Nichts ausgewählt'), h('p', { class: 'hint' }, 'Tippe im Bild oder in der Liste etwas an.')); return; } if (detail.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName) && !zug) return;
    const l = lageJetzt(x.id), feld = (name, k, faktor, min, max, einheit) => { const i = h('input', { type: 'number', value: String(Math.round(l[k] * faktor * 10) / 10), min, max, step: '0.5' }); i.onchange = () => { const v = Number(i.value); if (i.value === '' || !Number.isFinite(v)) return; i.blur(); wertSetzen(x.id, { ...lageJetzt(x.id), [k]: Math.max(min, Math.min(max, v)) / faktor, ...(istF(x.id) && x.id !== 'mon' && k === 'h' ? { format: 'frei' } : {}) }); }; return h('label', { class: 'an-wert' }, h('span', {}, name), i, h('small', {}, einheit)); };
    if (istS(x.id)) return schildDetail(x, feld);
    const nurSzene = AN.szene && /^f[123]$/.test(x.id), eigen = nurSzene ? !!szEintrag(x.id) : istF(x.id) || !!(S.lagen[AN.format] || {})[x.id];
    detail.replaceChildren(h('b', {}, x.ico + ' ' + x.name), ...(!istF(x.id) && liveKnopf(x) ? [h('div', { class: 'an-live', style: 'margin-top:10px' }, h('b', {}, 'Jetzt im Stream'), liveKnopf(x, 'anLive'))] : []), h('div', { class: 'an-werte' }, feld('Links', 'x', 1, 0, 100, '%'), feld('Oben', 'y', 1, 0, 100, '%'), ...(istF(x.id) ? [] : [feld('Größe', 's', 100, 20, 500, '%'), feld('Drehung', 'r', 1, -180, 180, '°')]), ...(l.b !== undefined ? [feld('Breite', 'b', 1, 5, 100, '%')] : []), ...(l.h !== undefined ? [feld('Höhe', 'h', 1, 4, 100, '%')] : [])),
      ...(x.id !== 'silv' ? [auftrittFeld(x)] : []), ...(x.id === 'mon' ? [h('div', { class: 'tabs' }, ...[[true, 'Ecken einzeln (schräg)'], [false, 'Ecken zusammen (Größe)']].map(([w, t]) => h('button', { class: AN.eckenEinzeln === w ? 'on' : '', onclick: () => { AN.eckenEinzeln = w; zeichnen('mon'); detailZeigen(); } }, t))), h('button', { class: 'b', onclick: () => wertSetzen('mon', { ...lageJetzt('mon'), e: [0, 0, 0, 0, 0, 0, 0, 0] }) }, 'Gerade ausrichten')] : []),
      ...(istF(x.id) ? [h('p', { class: 'hint' }, x.id === 'mon' ? 'Zieh die vier Ecken auf die Ecken der Wand oder des Bildschirms. Die Lage gilt für alle Hintergründe dieses Profils. Für einen anderen Hintergrund als die Zockerbude dort unter „Hintergründe & Spiele“ das Häkchen „Wand-Monitor möglich“ setzen.' : 'Die zugeordnete OBS-Quelle zieht mit. Drehen geht bei Fenstern nicht.')] : []), ...(istF(x.id) ? [fensterFeld(x)] : []),
      h('button', { class: 'b', ...(eigen ? {} : { disabled: '' }), onclick: async () => { const v = gespeichert(x.id); if (!istF(x.id)) setzen(x.id, null); await speichern(x.id, null, v); detailZeigen(); } }, nurSzene ? 'Wie allgemein' : 'Auf Standard'));
  }

  // ---- Kamera-Fenster und Schilder: alles, was es dazu einzustellen gibt ----
  const waehler = (id, werte, wert, fn) => { const s = h('select', { id }, ...werte.map(([v, t]) => h('option', { value: v }, t))); s.value = wert; s.onchange = () => { const v = s.value; s.blur(); fn(v); }; return s; };
  const schildText = n => { const i = h('input', { type: 'text', id: 'anSchildText', maxlength: 60, value: S.hinten[n + 'Schild'] || '', placeholder: 'leer = kein Schild' }); i.oninput = () => { HI.werte({ [n + 'Schild']: i.value }); zeichnen('s' + n[1]); }; i.onchange = () => { i.blur(); fensterSpeichern(n, { Schild: i.value }).then(listeZeigen); }; return h('label', {}, 'Text', i); };
  // OBS-Quelle an das Fenster binden: geht mit ihm an und aus und zieht bei Lage und Größe mit
  function obsZeile(id, quellen) {
    const k = AN_OBS[id], liste = quellen ? quellen.split(' + ') : [], bekannt = (S.obsStatus || {}).status === 'verbunden' ? S.obsStatus.quellen || [] : [], link = h('button', { class: 'b', onclick: () => go('obs') }, quellen ? 'Ändern' : 'Zuordnen');
    if (!bekannt.length) return [h('div', { class: 'an-live' }, h('span', {}, '🎥 ' + (quellen || 'Keine OBS-Quelle zugeordnet')), link)];
    const wahl = waehler('anObs', [['', 'keine'], ...[...new Set([...bekannt, ...liste.slice(0, 1)])].map(n => [n, n])], liste[0] || '', async v => { const neu = [v, ...liste.slice(1).filter(n => n !== v)].filter(Boolean).join('\n'), r = await post('/api/obs/quellen', { quellen: { [k]: neu } }).catch(() => null); if (!r || !r.ok) return toast('Speichern hat nicht geklappt', 'warn'); S.obs.quellen = (await r.json()).quellen; toast(v ? '„' + v + '“ hängt jetzt an diesem Fenster' : 'Keine OBS-Quelle mehr zugeordnet'); detailZeigen(); });
    return [h('label', {}, 'OBS-Quelle', wahl), liste.length > 1 ? h('div', { class: 'an-live' }, h('span', {}, 'dazu: ' + liste.slice(1).join(' + ')), link) : null, id !== 'mon' && quellen && S.obs.lage === false ? h('p', { class: 'hint warntext' }, 'Die Quelle zieht nicht mit, weil „Lage & Größe in OBS mitführen“ unter „OBS & Fenster-Quellen“ aus ist.') : null].filter(Boolean);
  }
  function fensterFeld(x) {
    const id = x.id, mon = id === 'mon', H2 = S.hinten, quellen = String((S.obs.quellen || {})[AN_OBS[id]] || '').split('\n').filter(Boolean).join(' + ');
    const nr = id[1], name = /^f[23]$/.test(id) ? (() => { const i = h('input', { type: 'text', id: 'anKamera', maxlength: 24, value: kam(nr).name }); i.onchange = async () => { i.blur(); const r = await post('/api/kameras', { nr: Number(nr), name: i.value }), j = await r.json().catch(() => ({})); if (!r.ok) return toast(j.fehler || 'Das hat nicht geklappt', 'err'); S.kameras = j.kameras; for (const y of liste) if (y.id === id) y.name = kamLang(nr); toast('✓ Heißt jetzt überall „' + kam(nr).name + '“'); listeZeigen(); detailZeigen(); }; return h('label', {}, 'Name der Kamera', i); })() : null;
    const kopf = [name, h('div', { class: 'an-live' }, h('b', {}, 'Jetzt im Stream'), liveKnopf(x, 'anLive')), ...obsZeile(id, quellen)];
    if (mon) return h('div', { class: 'an-auftritt' }, ...kopf.filter(Boolean), h('button', { class: 'b', onclick: () => go('hinten', 'mon') }, 'Titel, Anzahl, Schrift …'));
    const F = SCHEMA.hinten, q = quer && H2[id + 'QuerEigen'] !== false ? 'Q' : '', farbe = n => { const i = h('input', { type: 'color', value: H2[id + 'Farbe' + n] || '#ffffff', 'aria-label': 'Rahmenfarbe ' + n }); i.oninput = () => HI.werte({ [id + 'Farbe' + n]: i.value }); i.onchange = () => { i.blur(); fensterSpeichern(id, { ['Farbe' + n]: i.value }); }; return i; };
    const rahmenAn = h('input', { type: 'checkbox', id: 'anRahmen' }); rahmenAn.checked = H2[id + 'Rahmen'] !== false; rahmenAn.onchange = () => { rahmenAn.blur(); fensterSpeichern(id, { Rahmen: rahmenAn.checked }); };
    const rund = h('input', { type: 'range', id: 'anRund', min: 0, max: 200, step: 1, value: num(H2[id + 'Rund'], 24) }); rund.oninput = () => HI.werte({ [id + 'Rund']: Number(rund.value) }); rund.onchange = () => { rund.blur(); fensterSpeichern(id, { Rund: Number(rund.value) }); };
    return h('div', { class: 'an-auftritt' }, ...kopf.filter(Boolean),
      h('label', {}, 'Von selbst', waehler('anFWann', Object.entries(F[id + 'Wann'].options), H2[id + q + 'Wann'] || 'aus', v => fensterSpeichern(id, { Wann: v }))),
      h('label', {}, 'Form', waehler('anFormat', Object.entries(F[id + 'Format'].options).map(([v, t]) => [v, v === 'frei' ? 'frei' : t]), lageJetzt(id).format || 'frei', v => { wertSetzen(id, { ...lageJetzt(id), format: v }); tastFertig(); })),
      h('label', {}, 'Rahmen', h('span', { class: 'an-farben' }, rahmenAn, farbe(1), farbe(2), farbe(3))), h('label', {}, 'Ecken', rund), h('label', {}, 'Schild', h('button', { class: 'b', id: 'anZumSchild', onclick: () => waehlen('s' + id[1]) }, schildHat('s' + id[1]) ? 'Schild bearbeiten' : 'Schild anlegen')),
      h('p', { class: 'hint' }, '„Von selbst“ heißt: ohne dass du den Schalter antippst. Lage, Größe, „Von selbst“ und Lage des Schilds gelten nur für ' + (quer ? 'quer' : 'hochkant') + '. Rahmen, Farben, Ecken und Text gelten für beide Bilder.'));
  }
  function schildDetail(x, feld) {
    const n = fZu(x.id), da = schildHat(x.id), vor = SCHEMA.hinten, eigen = ['Pos', 'X', 'Y', 'Groesse'].some(k => S.hinten[schildK(x.id) + k] !== vor[schildK(x.id) + k].value), setz = w => { AN.zurueck.push([[x.id, gespeichert(x.id)]]); undo.disabled = false; fensterSpeichern(n, w); };
    detail.replaceChildren(h('b', {}, x.ico + ' ' + x.name), h('div', { class: 'an-auftritt' }, schildText(n)),
      ...(da ? [h('div', { class: 'an-werte' }, feld('Links', 'x', 1, 0, 100, '%'), feld('Oben', 'y', 1, 0, 100, '%'), feld('Größe', 's', 100, 30, 300, '%')),
        h('div', { class: 'tabs', id: 'anSchildPos' }, ...[['links', 'Links'], ['mitte', 'Mitte'], ['rechts', 'Rechts']].map(([v, t]) => h('button', { onclick: () => setz({ SchildPos: v, SchildX: 0, SchildY: 0 }) }, t)))] : []),
      h('p', { class: 'hint' }, 'Das Schild hängt an seinem Fenster und wandert mit. Links, Mitte und Rechts setzen es wieder oben ans Fenster. Lage und Größe gelten nur für ' + (quer ? 'quer' : 'hochkant') + ', der Text für beide Bilder.'),
      h('button', { class: 'b', onclick: () => waehlen(n) }, 'Zum Fenster'), ' ', h('button', { class: 'b', ...(eigen ? {} : { disabled: '' }), onclick: () => setz({ SchildPos: null, SchildX: null, SchildY: null, SchildGroesse: null }) }, 'Auf Standard'));
  }

  // ---- Auftritt: wie und wann erscheint sie? ----
  function auftrittFeld(x) {
    const F = istF(x.id), S2 = (S.auftritt ||= { hoch: {}, quer: {} })[AN.format], a = { art: 'blenden', alle: 0, sek: 10, ...(S2[x.id] || {}) }, frisch = p => ({ art: 'blenden', alle: 0, sek: 10, ...((S.auftritt[AN.format] || {})[x.id] || {}), ...p }), takt = (S.taktTeile || []).includes(x.id);
    const sichern = async p => { const neu = S.auftritt[AN.format][x.id] = frisch(p); const r = await post('/api/auftritt', { format: AN.format, id: x.id, auftritt: neu }).catch(() => null), d = r && (await r.json().catch(() => ({}))); if (!r || !r.ok) return toast((d && d.fehler) || 'Speichern hat nicht geklappt', 'warn'); S.auftritt = d.auftritt; toast('✓ Gespeichert'); detailZeigen(); };
    const wahl = (id, werte, wert, fn) => { const s = h('select', { id }, ...werte.map(([v, t]) => h('option', { value: v }, t))); s.value = wert; s.onchange = () => { const v = s.value; s.blur(); fn(v); }; return s; };
    const zahl = (id, name, wert, min, max, fn) => { const i = h('input', { type: 'number', id, value: String(wert), min, max, step: '1' }); i.onchange = () => { const v = Math.round(Number(i.value)); if (!Number.isFinite(v)) return; i.blur(); fn(Math.max(min, Math.min(max, v))); }; return h('label', { class: 'an-wert' }, h('span', {}, name), i, h('small', {}, 's')); };
    const normal = x.id === 'mon' ? .8 : F ? (Number(S.hinten.uebergangMs) || 1400) / 1000 : a.art === 'blenden' ? .5 : .8, komma = v => v.toFixed(1).replace('.', ',') + ' s', tempoText = h('small', { id: 'anTempoText' }), regler = h('input', { type: 'range', id: 'anTempo', min: .2, max: 5, step: .1, value: a.dauer || normal, 'aria-label': 'Geschwindigkeit' });
    const zeigen = () => { tempoText.textContent = a.dauer || regler.dataset.neu ? komma(Number(regler.value)) : 'normal (' + komma(normal) + ')'; }; zeigen(); regler.oninput = () => { regler.dataset.neu = '1'; zeigen(); };
    regler.onchange = () => { const d = Math.round(Number(regler.value) * 10) / 10; regler.blur(); if (!F) api.probe(x.id, a.art, d); sichern({ dauer: d }); };
    const tempo = h('div', { class: 'an-tempo' }, h('span', {}, F ? 'Auf- und Zugehen' : 'Geschwindigkeit'), h('small', {}, 'schnell'), regler, h('small', {}, 'langsam'), tempoText, a.dauer ? h('button', { class: 'b', title: 'Wieder normale Geschwindigkeit', onclick: () => sichern({ dauer: undefined }) }, '↺') : null);
    if (F) return h('div', { class: 'an-auftritt' }, tempo);
    return h('div', { class: 'an-auftritt' }, h('label', {}, 'Erscheint', wahl('anArt', [['blenden', 'blendet ein'], ['links', 'fährt von links ein'], ['rechts', 'fährt von rechts ein'], ['oben', 'fährt von oben ein'], ['unten', 'fährt von unten ein']], a.art, v => { api.probe(x.id, v, a.dauer); sichern({ art: v }); })), tempo,
      ...(takt ? [h('label', {}, 'Wann', wahl('anWann', [['dauernd', 'dauernd zu sehen'], ['takt', 'in festem Abstand']], a.alle ? 'takt' : 'dauernd', v => sichern({ alle: v === 'takt' ? 60 : 0, sek: 10 })))] : []),
      ...(takt && a.alle ? [h('div', { class: 'an-werte' }, zahl('anAlle', 'Kommt alle', a.alle, 10, 300, v => sichern({ alle: v })), zahl('anSek', 'Bleibt', a.sek, 3, a.alle - 2, v => sichern({ sek: v })))] : []),
      h('p', { class: 'hint' }, x.id === 'top' ? 'Wechsel und Pause stellst du unter „Einblendungen“ → „Top-Listen“ ein.' : x.id === 'ziel' && !a.alle ? 'Mehrere Ziele im Wechsel legst du unter „Animationen & Einblendungen“ → „Tagesziel“ an.' : x.id === 'tafel' ? 'Den Abstand stellst du unter „Glücksrad & Mitmachen“ ein.' : !takt ? 'Kommt von selbst, sobald etwas passiert.' : a.alle ? 'Der Schalter am Tablet muss dafür an sein.' + (['sp', 'glas'].includes(x.id) ? ' Kommt etwas Neues, erscheint es sofort.' : '') : ''), h('button', { class: 'b', onclick: () => api.probe(x.id, a.art, a.dauer) }, '▶ Ansehen'));
  }

  AN.melden = () => { if (buehne.isConnected && api && !zug) { listeZeigen(); detailZeigen(); } };
  rahmen.onload = () => { const warte = (n = 0) => { if (!rahmen.isConnected) return; const a = rahmen.contentWindow && rahmen.contentWindow.MM_ANSICHT; HI = (hinter.contentWindow && hinter.contentWindow.MM_HINTEN) || null; if (!a || !HI) return n > 60 ? toast('Ansicht konnte nicht laden', 'warn') : setTimeout(warte, 100, n + 1);
    api = a; liste = [...a.liste().filter(x => x.da), ...AN_FENSTER().flatMap(([id, name, ico]) => [{ id, name, ico }, ...(id === 'mon' ? [] : [{ id: 's' + id[1], name: 'Schild: ' + name, ico: '🪧' }])])]; HI.spiel(sp.id ? sp : null); AN.zu[AN.format] ||= Object.fromEntries(liste.map(x => [x.id, !!x.selten || x.id === 'mon' || (LIVE_AUS[x.id] && !(S.fensterSicht || {})[LIVE_AUS[x.id] + ':' + AN.format]) || (istF(x.id) && !(S.fensterSicht || {})[x.id[1]])])); if (AN.zeigen) { AN.zeigen = false; const id = AN.wahl; if (!liste.some(x => x.id === id)) AN.wahl = ''; else AN.zu[AN.format][id] = false; }
    for (const x of a.liste()) a.zeige(x.id, x.da && offen(x.id)); griffe.replaceChildren();
    for (const x of liste) {
      const b = h('div', { class: 'an-box' + (istF(x.id) ? ' fenster' : '') }, h('span', { class: 'an-schild' }, x.ico + ' ' + x.name)); b.dataset.id = x.id; if (x.id === 'mon') { const n = 'http://www.w3.org/2000/svg', v = document.createElementNS(n, 'svg'); v.setAttribute('viewBox', '0 0 100 100'); v.setAttribute('preserveAspectRatio', 'none'); v.setAttribute('class', 'an-vier'); v.append(document.createElementNS(n, 'polygon')); b.classList.add('vier'); b.prepend(v, h('div', { class: 'an-probe' }, '🏆 Danke an euch!', h('br'), 'Anna · 5× Rose', h('br'), 'Ben · 100 Bits')); } b.addEventListener('pointerdown', e => start(e, x.id, 'schieben'));
      const griff = (k, art, sx, sy, t) => { const g = h('i', { class: 'an-griff ' + k, title: t }); g.addEventListener('pointerdown', e => start(e, x.id, art, sx, sy)); b.append(g); };
      for (const [k, sx, sy] of [['ol', -1, -1], ['or', 1, -1], ['ul', -1, 1], ['ur', 1, 1]]) griff(k, 'ecke', sx, sy, 'Größe'); const seiten = istF(x.id) ? 'bh' : x.kasten || ''; if (seiten.includes('b')) { griff('l', 'seite', -1, 0, 'Breite'); griff('r', 'seite', 1, 0, 'Breite'); } if (seiten.includes('h')) { griff('o', 'seite', 0, -1, 'Höhe'); griff('u', 'seite', 0, 1, 'Höhe'); } if (!istF(x.id) && !istS(x.id)) griff('dreh', 'drehen', 0, 0, 'Drehen');
      if (x.id === 'mon') for (let i = 0; i < 4; i++) { const g = h('i', { class: 'an-griff vier', title: 'Ecke ziehen' }); g.addEventListener('pointerdown', e => start(e, 'mon', 'vier', i)); b.append(g); }
      boxen[x.id] = b; griffe.append(b);
    }
    passen(); alleZeichnen(); listeZeigen(); detailZeigen(); undo.disabled = !AN.zurueck.length; window.MM_AN = { rechteck, bereit: true }; for (const ms of [300, 1200]) setTimeout(() => { if (rahmen.isConnected && !zug) alleZeichnen(); }, ms); }; warte(); };
}

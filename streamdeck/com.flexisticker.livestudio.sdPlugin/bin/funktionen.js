// Was die Tasten können, wie sie aussehen und in welchem Ordner sie liegen. Wird vom Plugin und vom Symbol-Bau (streamdeck/bauen.mjs) benutzt.
// ico = Datei aus streamdeck/symbole, farbe = Gruppe, an(s) = echter Zustand aus dem Live-Studio (dann gibt es ein Symbol für an und eins für aus)
const aktion = (id, name, ico, farbe, x = {}) => ({ id, name, ico, farbe, tun: ['/api/aktion', { id, label: name.replace('\n', ' ') }], ...x });
const schalter = (id, name, ico, farbe, an, x = {}) => ({ ...aktion(id, name, ico, farbe), an, ...x });
const ordner = (id, name, ico, farbe) => ({ id: 'ordner:' + id, name, ico, farbe, ordner: id });
const anim = (id, name, ico, farbe = 'spass') => aktion(id, name, ico, farbe);

// Ansage: farbig wie jede Taste, leuchtet grün, solange sie im Bild steht
const ansage = (id, name, ico) => ({ ...aktion('szene:' + id, name, ico, 'ansage'), an: s => s.ansage === id, voll: true });

const LISTE = [
  aktion('stopp', 'STOPP', 'octagon-x', 'rot'),
  ansage('brb', 'BRB', 'footprints'), ansage('pause', 'Pause', 'coffee'), ansage('technik', 'Technik', 'wrench'), aktion('szene:weiter', 'Weiter', 'rocket', 'weiter'),
  schalter('clip', 'Clip', 'clapperboard', 'clip', s => s.clip.laeuft, { quittung: true }),
  schalter('fenster', 'Spiel', 'gamepad-2', 'kamera', s => s.fenster[1]), schalter('fenster2', 'Drucker', 'printer', 'kamera', s => s.fenster[2]), schalter('fenster3', 'Tisch', 'monitor', 'kamera', s => s.fenster[3]),
  { id: 'startklar', name: 'Startklar?', ico: 'circle-check', farbe: 'neutral', tun: ['/api/startklar', {}], stufe: s => (s.startklar ? s.startklar.stand : ''), stufen: { ok: ['Startklar', 'an'], gelb: ['Hinweis', 'gelb'], rot: ['Problem', 'rot'] } },
  // Mikrofon: grün = offen, rot = stumm, ohne Farbe = OBS nicht da oder kein Mikrofon gewählt
  { id: 'mikro', name: 'Mikrofon', ico: 'mic', farbe: 'neutral', tun: ['/api/aktion', { id: 'mikro' }], stufe: s => (s.mikro === false ? 'ok' : s.mikro ? 'rot' : ''), stufen: { ok: ['Mikro an', 'an'], rot: ['STUMM', 'rot', 'mic-off'] } },
  ordner('quellen', 'Quellen', 'cable', 'kamera'), ordner('looks', 'Looks', 'layout-grid', 'look'), ordner('musik', 'Musik', 'music', 'musik'), ordner('effekte', 'Effekte', 'sparkles', 'effekt'), ordner('bild', 'Im Bild', 'layers', 'bild'), ordner('mehr', 'Mehr', 'ellipsis', 'neutral'),
  ordner('ansagen', 'Ansagen', 'megaphone', 'ansage'), ordner('spass', 'Gimmicks', 'party-popper', 'spass'), ordner('sounds', 'Sounds', 'volume-2', 'spass'), ordner('mod', 'Mod', 'shield', 'mod'), ordner('profile', 'Profile', 'users', 'neutral'), ordner('silvester', 'Silvester', 'rocket', 'effekt'), ordner('weihnachten', 'Advent', 'tree-pine', 'weiter'),
  { id: 'zurueck', name: 'Zurück', ico: 'arrow-left', farbe: 'neutral', zurueck: true }, { id: 'weiter', name: 'Mehr', ico: 'chevrons-right', farbe: 'neutral', blaettern: true },
  // Musik
  { id: 'musik', name: 'Musik', ico: 'music', farbe: 'musik', an: s => s.musik, tun: s => ['/api/musik', { titel: s.musik ? 'aus' : 'an' }] },
  { id: 'musik:weiter', name: 'Nächstes\nStück', ico: 'skip-forward', farbe: 'musik', tun: ['/api/musik', { weiter: true }] },
  { id: 'musik:leiser', name: 'Musik\nleiser', ico: 'volume-1', farbe: 'musik', tun: ['/api/musik', { schritt: -10 }] }, { id: 'musik:lauter', name: 'Musik\nlauter', ico: 'volume-2', farbe: 'musik', tun: ['/api/musik', { schritt: 10 }] },
  { ...aktion('laut:leiser', 'Alarme\nleiser', 'volume-1', 'clip'), tun: ['/api/aktion', { id: 'laut', feld: 'lautstaerke', schritt: -10 }] }, { ...aktion('laut:lauter', 'Alarme\nlauter', 'volume-2', 'clip'), tun: ['/api/aktion', { id: 'laut', feld: 'lautstaerke', schritt: 10 }] },
  aktion('ueberspringen', 'Nächster\nAlarm', 'skip-forward', 'clip'),
  { id: 'atmo', name: 'Geräusche', ico: 'leaf', farbe: 'musik', an: s => s.atmo, tun: s => ['/api/musik', { atmoAn: !s.atmo }] },
  // Effekte
  aktion('effekt:schnee', 'Schnee', 'snowflake', 'effekt'), aktion('effekt:konfetti', 'Konfetti', 'party-popper', 'effekt'), aktion('effekt:herzen', 'Herzen', 'heart', 'effekt'), aktion('effekt:sterne', 'Sterne', 'star', 'effekt'), aktion('effekt:disco', 'Disco', 'disc-3', 'effekt'), aktion('effekt:feuerwerk', 'Feuerwerk', 'rocket', 'effekt'), aktion('effekt:aus', 'Effekt aus', 'square', 'rot'),
  aktion('rad', 'Glücksrad', 'ferris-wheel', 'effekt'), aktion('likes', 'Likes', 'heart', 'spass'),
  // Im Bild
  schalter('chat', 'Chat', 'message-square', 'bild', s => s.fenster.chat), schalter('streamprint', 'Bondrucker', 'receipt', 'bild', s => s.fenster.streamprint), schalter('logo', 'Logo', 'tag', 'bild', s => s.fenster.logo), schalter('ziel', 'Tagesziel', 'target', 'bild', s => s.fenster.ziel), schalter('glas', 'Danke-Glas', 'amphora', 'bild', s => s.fenster.glas), schalter('top', 'Top 3', 'star', 'bild', s => s.fenster.top), schalter('discord', 'Discord', 'headphones', 'bild', s => s.fenster.discord),
  ...[['werbung', 'Karte'], ['werbequelle', 'Fenster']].flatMap(([a, n]) => [['hoch', 'hoch'], ['quer', 'quer']].map(([f, l]) => schalter(a + ':' + f, 'Werbe-\n' + n + ' ' + l, 'megaphone', 'bild', s => s.fenster[a + ':' + f]))),
  schalter('monitor', 'Monitor\nLeute', 'tv', 'bild', s => s.fenster.monitor), schalter('monitor-drucker', 'Monitor\nDrucker', 'tv', 'bild', s => s.fenster['monitor-drucker']), aktion('tafel', 'Infotafel', 'info', 'bild'), aktion('abspann', 'Abspann', 'trophy', 'bild'),
  // Mehr
  schalter('licht', 'Licht', 'lightbulb', 'neutral', s => s.fenster.licht), schalter('ruhe', 'Ruhe', 'moon', 'neutral', s => s.fenster.ruhe), schalter('obsszene', 'Szene\nwechselt', 'clapperboard', 'neutral', s => s.fenster.szeneMitMoeglich && s.fenster.szeneMit), schalter('dienste', 'Server\nPause', 'server', 'neutral', s => s.fenster.dienstePause),
  { id: 'zahl:zuschauer', name: '', ico: 'users', farbe: 'neutral', text: s => (s.zuschauer === null ? '–' : String(s.zuschauer)), beschreibung: 'Anzeige: Zuschauer' },
  { id: 'zahl:hoch', name: '', ico: 'target', farbe: 'bild', text: s => prozent(s.ziel.hoch), beschreibung: 'Anzeige: Tagesziel hochkant' }, { id: 'zahl:quer', name: '', ico: 'target', farbe: 'mod', text: s => prozent(s.ziel.quer), beschreibung: 'Anzeige: Tagesziel quer' },
  // Ansagen
  ansage('start', 'Startet\ngleich', 'hourglass'), ansage('gleich', 'Gleich\nweiter', 'timer'), ansage('ende', 'Tschüss', 'hand'), aktion('film', 'Werbefilm', 'tv', 'ansage'), aktion('szene:aus', 'Ansage weg', 'square', 'rot'), aktion('schatz', 'Schatz-\nkiste', 'gem', 'ansage'), aktion('tuete', 'Geschenk-\ntüte', 'gift', 'ansage'),
  // Gimmicks
  anim('airhorn', 'Airhorn', 'megaphone'), anim('torjubel', 'Torjubel', 'goal'), anim('trommelwirbel', 'Trommel', 'drum'), anim('applaus', 'Applaus', 'hand'), anim('konfetti', 'Kanone', 'party-popper'), anim('verlosung', 'Verlosung', 'dice-5'), anim('fanfare', 'Fanfare', 'trophy'), anim('lacher', 'Lacher', 'laugh'), anim('wow', 'Wow', 'zap'), anim('rimshot', 'Ba-dum-tss', 'drum'), anim('herzregen', 'Herzregen', 'heart'), anim('partyalarm', 'Partyalarm', 'disc-3'),
  // Sounds
  anim('sound:yt-applaus', 'Applaus', 'volume-2'), anim('sound:yt-fanfare', 'Fanfare', 'volume-2'), anim('sound:yt-glocke', 'Glocke', 'bell'), anim('sound:yt-kasse', 'Kasse', 'receipt'), anim('sound:yt-sticker', 'Plopp', 'volume-2'), anim('sound:silv-jubel', 'Jubel', 'users'), anim('sound:silv-troete', 'Tröte', 'megaphone'), anim('sound:prost', 'Prost', 'glass-water'),
  // Moderation (braucht Freigabe-Code)
  { id: 'mod:schild', name: 'Schutz-\nschild', ico: 'shield', farbe: 'mod', mod: true, an: s => s.mod.schild, tun: s => ['/api/mod/aktion', { art: 'regel', regel: 'schild', an: !s.mod.schild }] }, { id: 'mod:langsam', name: 'Langsamer\nChat', ico: 'turtle', farbe: 'mod', mod: true, an: s => s.mod.langsam, tun: s => ['/api/mod/aktion', { art: 'regel', regel: 'langsam', an: !s.mod.langsam }] },
  // Silvester + Weihnachten
  schalter('silvester:uhr', 'Countdown', 'clock', 'effekt', s => s.fenster.silvUhr), aktion('silvester:10', 'Letzte\n10 Sek.', 'timer', 'effekt'), aktion('silvester:60', 'Letzte\nMinute', 'hourglass', 'effekt'), aktion('silvester:danke', 'Danke fürs\nJahr', 'heart', 'effekt'), aktion('silvester:rakete', 'Rakete', 'rocket', 'effekt'), aktion('silvester:feuerwerk', 'Feuerwerk', 'sparkles', 'effekt'), aktion('silvester:orakel', 'Orakel', 'wand-sparkles', 'effekt'), aktion('sound:silv-boeller', 'Böller', 'bomb', 'effekt'), aktion('sound:silv-korken', 'Korken', 'glass-water', 'effekt'), aktion('silv-anstossen', 'Anstoßen', 'glass-water', 'effekt'),
  aktion('sound:hohoho', 'Ho ho ho', 'laugh', 'weiter'), aktion('sound:schlitten', 'Schlitten', 'bell', 'weiter'), aktion('sound:zauber', 'Zauber', 'wand-sparkles', 'weiter'), aktion('xmas-schnee', 'Schneefall', 'snowflake', 'weiter'), aktion('xmas-geschenke', 'Geschenke', 'gift', 'weiter'), aktion('xmas-baum', 'Baum', 'tree-pine', 'weiter'), aktion('xmas-sternschnuppe', 'Stern-\nschnuppe', 'star', 'weiter')
];
function prozent(z) { return !z || !z.ziel ? '–' : Math.min(100, Math.floor(z.wert / z.ziel * 100)) + ' %'; }
export const FUNKTIONEN = new Map(LISTE.map(f => [f.id, f]));
export const SEITEN = {
  start: ['stopp', 'szene:brb', 'szene:pause', 'szene:technik', 'szene:weiter', 'clip', 'fenster', 'fenster2', 'fenster3', 'mikro', 'ordner:looks', 'ordner:musik', 'ordner:effekte', 'ordner:bild', 'ordner:mehr'],
  musik: ['musik', 'musik:weiter', 'musik:leiser', 'musik:lauter', 'laut:leiser', 'laut:lauter', 'atmo'], effekte: ['effekt:schnee', 'effekt:konfetti', 'effekt:herzen', 'effekt:sterne', 'effekt:disco', 'effekt:feuerwerk', 'rad', 'likes', 'ordner:spass', 'ordner:sounds', 'ordner:silvester', 'ordner:weihnachten', 'effekt:aus'],
  bild: ['chat', 'streamprint', 'logo', 'ziel', 'glas', 'top', 'discord', 'monitor', 'monitor-drucker', 'tafel', 'abspann', 'zahl:hoch', 'zahl:quer', 'werbung:hoch', 'werbung:quer', 'werbequelle:hoch', 'werbequelle:quer'], mehr: ['startklar', 'ordner:quellen', 'kanal', 'ordner:profile', 'ueberspringen', 'ordner:ansagen', 'ordner:spass', 'ordner:sounds', 'ordner:mod', 'licht', 'ruhe', 'dienste', 'obsszene', 'zahl:zuschauer'],
  ansagen: ['szene:start', 'szene:pause', 'szene:gleich', 'szene:weiter', 'szene:brb', 'szene:technik', 'szene:ende', 'film', 'abspann', 'schatz', 'tuete', 'likes', 'szene:aus'],
  spass: ['airhorn', 'torjubel', 'trommelwirbel', 'applaus', 'konfetti', 'verlosung', 'fanfare', 'lacher', 'wow', 'rimshot', 'herzregen', 'partyalarm'], sounds: ['sound:yt-applaus', 'sound:yt-fanfare', 'sound:yt-glocke', 'sound:yt-kasse', 'sound:yt-sticker', 'sound:silv-jubel', 'sound:silv-troete', 'sound:prost'],
  mod: ['mod:schild', 'mod:langsam', 'chat', 'zahl:zuschauer'], silvester: ['silvester:uhr', 'silvester:10', 'silvester:60', 'silvester:danke', 'silvester:rakete', 'silvester:feuerwerk', 'silvester:orakel', 'silv-anstossen', 'sound:silv-boeller', 'sound:silv-korken'], weihnachten: ['sound:hohoho', 'sound:schlitten', 'sound:zauber', 'xmas-schnee', 'xmas-geschenke', 'xmas-baum', 'xmas-sternschnuppe']
};
export const bildName = id => id.replace(/[^a-z0-9-]/gi, '_');
// Looks und Musiktitel kommen live aus dem Live-Studio
export function funktion(id, s) {
  // Selbst benannte Kamera: gleiche Taste, aber mit ihrem Namen
  const kam = { fenster2: 2, fenster3: 3 }[id], kn = kam && s && s.kameras && s.kameras[kam] && s.kameras[kam].name; if (kn && kn !== { 2: 'Drucker', 3: 'Schreibtisch' }[kam]) return { ...FUNKTIONEN.get(id), titel: kn, bild: 'kam_' };
  if (FUNKTIONEN.has(id)) return FUNKTIONEN.get(id);
  if (id === 'kanal') { const l = (s && s.profile) || [], i = l.findIndex(x => x.id === s.profil); return l.length < 2 ? null : { id, titel: l[i < 0 ? 0 : i].name, bild: 'kanal_', an: () => false, tun: ['/api/profil', { profil: l[(i + 1) % l.length].id }] }; }
  if (id.startsWith('profil:')) { const x = ((s && s.profile) || []).find(p => p.id === id.slice(7)); return x && { id, titel: x.name, bild: 'kanal_', an: st => st.profil === x.id, tun: ['/api/profil', { profil: x.id }] }; }
  if (id.startsWith('quelle:')) { const nr = Number(id[7]), name = id.slice(9), da = st => ((st.fenster.quellen || {})[nr] || []).find(q => q.name === name); return s && da(s) ? { id, titel: name, bild: 'quelle_', an: st => !!(da(st) || {}).an, tun: ['/api/aktion', { id: 'quelle', fenster: nr, name }] } : null; }
  if (id.startsWith('sound:ki-')) { const x = s && (s.sounds || []).find(q => q.id === id); return x && { id, titel: x.name, bild: 'titel_', an: () => false, tun: ['/api/aktion', { id, label: x.name }] }; }
  if (id.startsWith('look:')) { const x = s && s.looks.find(l => l.id === id.slice(5)); return x && { id, titel: x.name, bild: x.bild ? 'look_' + x.bild.split('/').pop() : 'look_', ico: 'layout-grid', an: st => st.spiel === x.id, tun: ['/api/modus', { modus: 'zocken', spiel: x.id }] }; }
  if (id.startsWith('titel:')) { const x = s && s.musikListe.find(l => l.id === id.slice(6)); return x && { id, titel: x.name, bild: 'titel_', ico: 'music', an: st => st.titel === x.id, tun: ['/api/musik', { titel: x.id }] }; }
  return null;
}
// Alle Tasten eines Ordners, ohne Zurück/Blättern/STOPP
// Ist ein Anlass zu (Weihnachten, Silvester), fehlen seine Tasten in allen Ordnern
const zu = (id, s) => ((s && s.anlassZu) || []).some(m => (m.endsWith('*') ? id.startsWith(m.slice(0, -1)) : m === id));
export function inhalt(seite, s) { return inhaltAlles(seite, s).filter(id => !zu(id, s)); }
function inhaltAlles(seite, s) {
  if (seite === 'profile') return ((s && s.profile) || []).map(p => 'profil:' + p.id);
  if (seite === 'looks') { const fav = (s && s.favoriten) || [], l = ((s && s.looks) || []).map(x => x.id); return [...fav.filter(x => l.includes(x)), ...l.filter(x => !fav.includes(x))].map(x => 'look:' + x); }
  if (seite === 'quellen') return [1, 2, 3].flatMap(n => ((((s && s.fenster) || {}).quellen || {})[n] || []).filter(q => !q.fehlt).map(q => 'quelle:' + n + ':' + q.name));
  const l = (SEITEN[seite] || []).filter(x => { const n = ((s && s.profile) || []).length; return x === 'kanal' ? n === 2 : x === 'ordner:profile' ? n > 2 : x === 'obsszene' ? !!(s && s.fenster && s.fenster.szeneMitMoeglich) : true; }); if (seite === 'sounds') return [...l, ...((s && s.sounds) || []).map(x => x.id)]; return seite === 'musik' ? [...l, ...((s && s.musikListe) || []).map(x => 'titel:' + x.id)] : l;
}
// Belegung für ein Gerät mit n Tasten: Startseite fest, in Ordnern oben links Zurück und unten rechts immer STOPP
export function belegung(seite, blatt, n, s) {
  const alles = inhalt(seite, s), start = seite === 'start'; if (start && n >= alles.length) return alles;
  const fest = start ? 1 : 2, platz = n - fest, viele = alles.length > platz, je = Math.max(1, viele ? platz - 1 : platz), blaetter = Math.max(1, Math.ceil(alles.length / je)), b = ((blatt % blaetter) + blaetter) % blaetter;
  const teil = alles.slice(b * je, b * je + je), z = start ? [] : ['zurueck']; z.push(...teil); while (z.length < n - 1 - (viele ? 1 : 0)) z.push(''); if (viele) z.push('weiter'); z.push('stopp'); return z.slice(0, n);
}

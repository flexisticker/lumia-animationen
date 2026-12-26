// QR-Code ohne fremde Pakete: Text (bis 106 Byte) → Zeilen aus 0/1. Byte-Modus, Fehlerkorrektur M, Größe 1–6.
const GROESSEN = [null, [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]], [16, [27, 27, 27, 27]]];   // je Größe: Prüfbytes je Block, Datenbytes der Blöcke
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const mal = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function pruefbytes(daten, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const neu = [...g, 0]; for (let j = 0; j < g.length; j++) neu[j + 1] ^= mal(g[j], EXP[i]); g = neu; }
  const r = [...daten, ...Array(n).fill(0)]; for (let i = 0; i < daten.length; i++) { const f = r[i]; if (f) for (let j = 0; j < g.length; j++) r[i + j] ^= mal(g[j], f); }
  return r.slice(daten.length);
}
const MASKEN = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
function strafe(m) {
  const n = m.length; let p = 0, dunkel = 0;
  for (const quer of [true, false]) for (let a = 0; a < n; a++) {
    let s = ''; for (let b = 0; b < n; b++) s += quer ? m[a][b] : m[b][a];
    for (const l of s.match(/0{5,}|1{5,}/g) || []) p += l.length - 2;
    for (const muster of ['10111010000', '00001011101']) for (let i = s.indexOf(muster); i >= 0; i = s.indexOf(muster, i + 1)) p += 40;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dunkel += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
  return p + Math.floor(Math.abs(dunkel * 20 / (n * n) - 10)) * 10;
}
export function qrCode(text) {
  const bytes = [...new TextEncoder().encode(String(text))], v = GROESSEN.findIndex(g => g && g[1].reduce((a, b) => a + b) >= bytes.length + 2); if (!bytes.length || v < 0) return null;
  const [pb, bloecke] = GROESSEN[v], platz = bloecke.reduce((a, b) => a + b);
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
  const daten = bits.match(/.{8}/g).map(b => parseInt(b, 2)); for (let i = 0; daten.length < platz; i++) daten.push(i % 2 ? 0x11 : 0xec);
  const teile = []; let ab = 0; for (const l of bloecke) { const d = daten.slice(ab, ab += l); teile.push([d, pruefbytes(d, pb)]); }
  const folge = []; for (const [k, l] of [[0, bloecke[0]], [1, pb]]) for (let i = 0; i < l; i++) for (const t of teile) folge.push(t[k][i]);
  bits = folge.map(b => b.toString(2).padStart(8, '0')).join('');
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(0)), fest = Array.from({ length: n }, () => Array(n).fill(false)), setz = (x, y, w) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = w ? 1 : 0; fest[y][x] = true; } };
  for (let i = 0; i < n; i++) { setz(i, 6, i % 2 === 0); setz(6, i, i % 2 === 0); }
  const quadrat = (cx, cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); setz(cx + x, cy + y, r === 4 ? d !== 2 && d !== 4 : d !== 1); } };
  quadrat(3, 3, 4); quadrat(n - 4, 3, 4); quadrat(3, n - 4, 4); if (v > 1) quadrat(n - 7, n - 7, 2);
  const format = maske => {
    let r = maske; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = ((maske << 10) | r) ^ 0x5412, b = i => (f >> i) & 1;   // Stufe M = 00
    for (let i = 0; i <= 5; i++) setz(8, i, b(i)); setz(8, 7, b(6)); setz(8, 8, b(7)); setz(7, 8, b(8)); for (let i = 9; i < 15; i++) setz(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) setz(n - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) setz(8, n - 15 + i, b(i)); setz(8, n - 8, 1);
  };
  format(0); let i = 0;
  for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let z = 0; z < n; z++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - z : z; if (!fest[y][x]) { m[y][x] = i < bits.length ? Number(bits[i]) : 0; i++; } } }
  const maskieren = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fest[y][x] && MASKEN[k](x, y) === 0) m[y][x] ^= 1; };
  let beste = 0, wenig = Infinity; for (let k = 0; k < 8; k++) { maskieren(k); format(k); const s = strafe(m); if (s < wenig) { wenig = s; beste = k; } maskieren(k); }
  maskieren(beste); format(beste); return m.map(z => z.join(''));
}

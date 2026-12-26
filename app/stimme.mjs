// Lokale deutsche Stimme (Piper „Thorsten“, über sherpa-onnx als WebAssembly): kostenlos, ohne Internet. Für kleine Alarme und als Notfall, wenn ElevenLabs ausfällt.
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HIER = path.dirname(fileURLToPath(import.meta.url));   // nie .pathname: ergäbe unter Windows „/C:/…“
const MODELL = process.env.STIMME_MODELL || path.join(HIER, 'stimme', 'modell');
let arbeiter = null, nr = 0, fehlerBis = 0; const offen = new Map();
export const lokalDa = () => fs.existsSync(path.join(MODELL, 'tokens.txt')) && fs.existsSync(path.join(HIER, 'stimme', 'node_modules', 'sherpa-onnx'));
function starten() {
  if (arbeiter) return arbeiter;
  const a = arbeiter = new Worker(path.join(HIER, 'stimme', 'arbeiter.cjs'), { workerData: { modell: MODELL } });
  const aus = e => { if (arbeiter === a) arbeiter = null; fehlerBis = Date.now() + 30000; for (const o of offen.values()) o.nein(e); offen.clear(); };
  a.on('message', m => { const o = offen.get(m.nr); if (!o) return; offen.delete(m.nr); m.fehler ? o.nein(new Error(m.fehler)) : o.ja(Buffer.from(m.wav)); });
  a.on('error', aus); a.on('exit', () => aus(new Error('Notfall-Stimme beendet')));
  a.unref(); return a;
}
export function vorwaermen() { if (lokalDa()) try { starten(); } catch {} }
export function lokalSprechen(text) {
  if (!lokalDa()) return Promise.reject(new Error('Notfall-Stimme ist in dieser Installation nicht enthalten'));
  if (!arbeiter && Date.now() < fehlerBis) return Promise.reject(new Error('Notfall-Stimme startet nicht'));
  if (offen.size >= 12) return Promise.reject(new Error('Notfall-Stimme ausgelastet'));
  return new Promise((ja, nein) => {
    const id = ++nr, uhr = setTimeout(() => { offen.delete(id); nein(new Error('Notfall-Stimme antwortet nicht')); }, 20000);
    offen.set(id, { ja: b => { clearTimeout(uhr); ja(b); }, nein: e => { clearTimeout(uhr); nein(e); } });
    try { starten().postMessage({ nr: id, text }); } catch (e) { offen.delete(id); clearTimeout(uhr); nein(e); }
  });
}

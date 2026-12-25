// Notfall-Stimme: läuft in einem eigenen Thread, damit das Live-Studio beim Rechnen nicht stockt. Ohne Internet.
const { parentPort, workerData } = require('node:worker_threads');
const fs = require('node:fs'), path = require('node:path');
const M = workerData.modell, datei = fs.readdirSync(M).find(f => f.endsWith('.onnx'));
const tts = require('sherpa-onnx').createOfflineTts({ offlineTtsModelConfig: { offlineTtsVitsModelConfig: { model: path.join(M, datei), lexicon: '', tokens: path.join(M, 'tokens.txt'),
  dataDir: path.join(M, 'espeak-ng-data'), noiseScale: 0.667, noiseScaleW: 0.8, lengthScale: 1 }, numThreads: 1, debug: 0, provider: 'cpu' }, maxNumSentences: 1 });
function wav(samples, rate) {
  let max = 0.01; for (const x of samples) max = Math.max(max, Math.abs(x));
  const g = Math.min(4, 0.89 / max), b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i] * g)) * 32767), 44 + i * 2);
  return b;
}
parentPort.on('message', ({ nr, text }) => {
  try { const a = tts.generate({ text, sid: 0, speed: 1 }); parentPort.postMessage({ nr, wav: wav(a.samples, a.sampleRate) }); }
  catch (e) { parentPort.postMessage({ nr, fehler: String((e && e.message) || e) }); }
});
parentPort.postMessage({ bereit: true });

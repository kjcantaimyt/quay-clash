// Light retro processing for voice clips, keeping speech intelligible:
// trim silence → high-pass (~140 Hz) → resample to 16 kHz mono →
// gentle 10-bit-style quantisation with a little band-limit grit →
// normalise to −1 dBFS → write 8-bit unsigned PCM WAV (small, retro, decodes everywhere).
// Usage: node tools/process-voices.mjs   (reads tools/voice-raw, writes assets/voice)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const RAW = path.join(ROOT, 'tools', 'voice-raw');
const OUT = path.join(ROOT, 'assets', 'voice');
fs.mkdirSync(OUT, { recursive: true });
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'voice-lines.json'), 'utf8'));
const RATE = 16000;

function readWav(buf) {
  let p = 12, fmt = null, data = null;
  while (p < buf.length - 8) {
    const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(p + 10), rate: buf.readUInt32LE(p + 12), bits: buf.readUInt16LE(p + 22) };
    if (id === 'data') data = buf.subarray(p + 8, p + 8 + size);
    p += 8 + size + (size & 1);
  }
  const n = data.length / (fmt.bits / 8) / fmt.ch, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let c = 0; c < fmt.ch; c++) { const o = (i * fmt.ch + c) * (fmt.bits / 8); v += fmt.bits === 16 ? data.readInt16LE(o) / 32768 : (data[o] - 128) / 128; }
    out[i] = v / fmt.ch;
  }
  return { rate: fmt.rate, s: out };
}
function process({ rate, s }) {
  // trim
  const th = 0.01; let a = 0, b = s.length - 1;
  while (a < s.length && Math.abs(s[a]) < th) a++;
  while (b > a && Math.abs(s[b]) < th) b--;
  s = s.subarray(Math.max(0, a - (rate * 0.01) | 0), Math.min(s.length, b + (rate * 0.06) | 0));
  // high-pass (one-pole)
  const hp = new Float32Array(s.length); const k = Math.exp(-2 * Math.PI * 140 / rate); let px = 0, py = 0;
  for (let i = 0; i < s.length; i++) { py = k * (py + s[i] - px); px = s[i]; hp[i] = py; }
  // resample (linear) to RATE with a simple pre-average
  const n = Math.floor(hp.length * RATE / rate), out = new Float32Array(n), step = rate / RATE;
  for (let i = 0; i < n; i++) { const x = i * step, i0 = Math.floor(x), f = x - i0; out[i] = (hp[i0] || 0) * (1 - f) + (hp[i0 + 1] || 0) * f; }
  // normalise + soft clip
  let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
  const g = 0.89 / (peak || 1);
  for (let i = 0; i < n; i++) { const v = out[i] * g * 1.15; out[i] = Math.tanh(v) * 0.95; }
  // gentle retro quantisation (10-bit grid; final file is 8-bit)
  for (let i = 0; i < n; i++) out[i] = Math.round(out[i] * 512) / 512;
  return out;
}
function writeWav8(file, s) {
  const data = Buffer.alloc(s.length);
  for (let i = 0; i < s.length; i++) data[i] = Math.max(0, Math.min(255, Math.round(s[i] * 127 + 128)));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE, 28);
  h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}
const manifest = { generated: new Date().toISOString().slice(0, 10), placeholder: true, engine: 'Windows OneCore TTS (George/Hazel/Susan) + tools/process-voices.mjs', clips: {} };
let total = 0, bytes = 0;
for (const [id, texts] of Object.entries(cfg.lines)) {
  if (id.startsWith('_')) continue;
  const spk = cfg.speakers[id.split('.')[0]];
  manifest.clips[id] = [];
  texts.forEach((text, i) => {
    const src = path.join(RAW, `${id}.${i}.wav`);
    if (!fs.existsSync(src)) return;
    const s = process(readWav(fs.readFileSync(src)));
    const file = `${id}.${i}.wav`;
    writeWav8(path.join(OUT, file), s);
    bytes += s.length + 44; total++;
    const shown = text.replace('F M', 'FM').replace('ninety eight point three', '98.3').replace(/K. O./g, 'K.O.');
    manifest.clips[id].push({ file, text: shown, speaker: spk.name, dur: Math.round(s.length / RATE * 100) / 100 });
  });
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`processed ${total} clips, ${(bytes / 1024).toFixed(0)} KB → assets/voice`);

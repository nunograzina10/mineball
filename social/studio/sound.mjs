// The sound under a video, worked out from numbers, so no post ever uses music somebody else owns: a deep, slow pulse with the
// hum of a stadium far away, and one low hit on every cut. Returns a WAV file.
const RATE = 44100;
export function beat(seconds, cuts = [], bpm = 76) {
  const n = Math.round(seconds * RATE), mix = new Float32Array(n), step = 60 / bpm;
  let seed = 7, low = 0, lower = 0;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const add = (at, length, sound) => { const s = Math.round(at * RATE); for (let i = 0; i < length * RATE && s + i < n; i++) if (s + i >= 0) mix[s + i] += sound(i / RATE); };
  const drum = (at, loud, from, long) => { let ph = 0; add(at, long * 5, (t) => { ph += 2 * Math.PI * (44 + from * Math.exp(-t * 26)) / RATE; return loud * (Math.sin(ph) + .22 * Math.sin(2 * ph)) * Math.exp(-t / long) * Math.min(1, t * 400); }); };
  for (let i = 0; i < n; i++) { low += .022 * (noise() - low); lower += .022 * (low - lower); mix[i] += lower * 1.5 * (.8 + .2 * Math.sin(i / RATE * 1.3)) * Math.min(1, i / RATE / .4); }
  for (let at = 0; at < seconds - .6; at += step) { drum(at, .30, 40, .16); drum(at + step * .28, .16, 30, .12); }
  cuts.forEach((at) => drum(at, .62, 120, .38));
  const fade = 0.35 * RATE, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(32000 * Math.tanh(mix[i] * Math.min(1, (n - i) / fade))), 44 + i * 2);
  return buf;
}

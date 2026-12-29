// A plain drum beat, worked out from numbers, so no post ever uses music somebody else owns. A ball that is kicked,
// bounced or caught gets a thump at that moment. Returns a WAV file.
const RATE = 44100;
export function beat(seconds, hits = [], bpm = 104) {
  const n = Math.round(seconds * RATE), mix = new Float32Array(n), step = 60 / bpm;
  let seed = 7;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const add = (at, length, sound) => { const s = Math.round(at * RATE); for (let i = 0; i < length * RATE && s + i < n; i++) if (s + i >= 0) mix[s + i] += sound(i / RATE); };
  const drum = (at, loud) => { let ph = 0; add(at, 0.32, (t) => { ph += 2 * Math.PI * (46 + 95 * Math.exp(-t * 32)) / RATE; return loud * Math.sin(ph) * Math.exp(-t * 11); }); };
  const clap = (at, loud) => { let low = 0; add(at, 0.16, (t) => { const x = noise(); low += 0.35 * (x - low); return loud * (x - low) * (Math.exp(-t * 34) + 0.7 * Math.exp(-Math.abs(t - 0.012) * 260)); }); };
  const tick = (at, loud) => { let was = 0; add(at, 0.045, (t) => { const x = noise(), y = x - was; was = x; return loud * y * Math.exp(-t * 95); }); };
  const thump = (at) => { let ph = 0; add(at, 0.2, (t) => { ph += 2 * Math.PI * (85 + 190 * Math.exp(-t * 48)) / RATE; return 0.85 * Math.sin(ph) * Math.exp(-t * 21) + 0.18 * noise() * Math.exp(-t * 130); }); };
  for (let b = 0, at = 0; at < seconds - 0.4; b++, at = b * step) {
    const k = b % 4;
    if (k === 0 || k === 2) drum(at, 0.55);
    if (k === 1) drum(at + step / 2, 0.38);
    if (k === 1 || k === 3) clap(at, 0.2);
    tick(at + step / 2, 0.07);
  }
  hits.forEach(thump);
  const fade = 0.35 * RATE, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(32000 * Math.tanh(mix[i] * Math.min(1, (n - i) / fade))), 44 + i * 2);
  return buf;
}

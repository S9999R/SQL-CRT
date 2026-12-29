// Every sound is synthesised here, so there are no audio files to license or load.
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

// One key press or release. size: 1 = letter key, larger = wider key with a deeper, looser sound.
export function keySample(rate, { up = false, size = 1, seed = 1 }) {
  const r = rng(seed * 7919 + (up ? 13 : 0) + size * 101), n = Math.floor(rate * (up ? 0.07 : 0.13)), out = new Float32Array(n);
  const pitch = (0.94 + r() * 0.12) / Math.sqrt(size);
  const ring = (at, freq, decay, amp) => {
    const s = Math.floor(at * rate), w = 2 * Math.PI * freq / rate;
    for (let i = s; i < n; i++) { const t = (i - s) / rate; out[i] += Math.sin(w * (i - s)) * Math.exp(-t / decay) * amp; }
  };
  const burst = (at, decay, amp, low) => {        // low: 0 = bright click, towards 1 = dull thud
    let y = 0; const s = Math.floor(at * rate);
    for (let i = s; i < n; i++) { const x = r() * 2 - 1; y += (x - y) * (1 - low); out[i] += (low ? y : x) * Math.exp(-(i - s) / rate / decay) * amp; }
  };
  if (up) {
    burst(0, 0.0012, 0.22, 0.2); ring(0, 1500 * pitch, 0.005, 0.12); ring(0.001, 780 * pitch, 0.008, 0.10); ring(0, 3400 * pitch, 0.003, 0.08);
  } else {
    const land = 0.009 + r() * 0.005;             // the switch clicks first, then the cap hits the plate
    burst(0, 0.0010, 0.42, 0); ring(0, 3900 * pitch, 0.0025, 0.22); ring(0, 2150 * pitch, 0.004, 0.18);
    burst(land, 0.0050, 0.62, 0.42); ring(land, 230 * pitch, 0.014, 0.20); ring(land, 760 * pitch, 0.010, 0.22); ring(land, 1480 * pitch, 0.008, 0.24); ring(land, 2450 * pitch, 0.005, 0.16);
    ring(land, 2900 * pitch, 0.045, 0.018);       // faint spring
    if (size > 1.5) { burst(land + 0.012, 0.004, 0.22, 0.4); ring(land + 0.012, 980 * pitch, 0.012, 0.12); }   // stabiliser rattle
  }
  return out;
}

export class Sound {
  constructor() { this.muted = false; this.ctx = null; this.takes = {}; }
  start() {                                       // browsers only allow this from a key press or a tap
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(), r = rng(99);
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.9; this.out.connect(c.destination);
    const buf = (len, fn) => { const b = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i / c.sampleRate, i); return b; };
    this.room = c.createConvolver();              // a small, hard-walled room
    this.room.buffer = buf(0.28, t => (r() * 2 - 1) * Math.exp(-t / 0.055));
    const wet = c.createGain(); wet.gain.value = 0.16; this.room.connect(wet).connect(this.out);
    for (const size of [1, 2, 4]) for (const up of [false, true]) this.takes[size + up] = [1, 2, 3, 4, 5].map(seed => {
      const s = keySample(c.sampleRate, { up, size, seed }), b = c.createBuffer(1, s.length, c.sampleRate); b.copyToChannel(s, 0); return b;
    });
    // mains hum from the lamp and the computer fan
    let y = 0; const fan = c.createBufferSource(); fan.buffer = buf(4, () => (y += ((r() * 2 - 1) - y) * 0.03)); fan.loop = true;
    const g = c.createGain(); g.gain.value = 0.10; fan.connect(g).connect(this.out); fan.start();
    for (const [f, a] of [[60, 0.010], [120, 0.007], [240, 0.002]]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f; k.gain.value = a; o.connect(k).connect(this.out); o.start(); }
  }
  key(code, up, pan = 0) {
    if (!this.ctx || this.muted) return;
    const size = code === 'Space' ? 4 : /Enter|Shift|Backspace|Tab|CapsLock|Numpad0/.test(code) ? 2 : 1, c = this.ctx;
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    s.buffer = this.takes[size + up][Math.floor(Math.random() * 5)]; s.playbackRate.value = 0.97 + Math.random() * 0.06;
    g.gain.value = (up ? 0.32 : 0.55) * (0.85 + Math.random() * 0.3); if (p.pan) p.pan.value = pan;
    s.connect(g).connect(p); p.connect(this.out); p.connect(this.room); s.start();
  }
  setMuted(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02); }
}

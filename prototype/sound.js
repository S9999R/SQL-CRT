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
  constructor(phone = false) { this.phone = phone; this.muted = false; this.ctx = null; this.takes = {}; }
  start() {                                       // browsers only allow this from a key press or a tap
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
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
    // Backrooms-style light hum: a mains buzz with two slightly different pitches, so it slowly beats
    this.hum = c.createGain(); this.humLevel = c.createGain(); this.humLevel.gain.value = this.phone ? 1 : 0.315; this.hum.connect(this.humLevel).connect(this.out); this.hum.gain.setValueAtTime(0, c.currentTime); this.hum.gain.linearRampToValueAtTime(1, c.currentTime + 2);
    const add = (node, level, ...via) => { const g = c.createGain(); g.gain.value = level; [node, ...via, g, this.hum].reduce((x, y) => (x.connect(y), y)); node.start(); return g; };
    const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; };
    const filter = (type, f, q = 0.7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    add(osc('sine', 60), 0.030); add(osc('sawtooth', 119.7), 0.085, filter('bandpass', 480, 0.8)); add(osc('sawtooth', 120.3), 0.110, filter('bandpass', 1100, 1.4));
    add(osc('sawtooth', 240.4), 0.016, filter('highpass', 2200));
    // phone speakers play almost nothing below 500 Hz, so there the buzz is carried by its upper harmonics
    if (this.phone) { add(osc('sawtooth', 119.8), 0.18, filter('bandpass', 1500, 0.9)); add(osc('sawtooth', 120.4), 0.13, filter('bandpass', 2700, 1.2)); }
    let y = 0; const air = c.createBufferSource(); air.buffer = buf(4, () => (y += ((r() * 2 - 1) - y) * 0.03)); air.loop = true; add(air, 0.10);
    const drift = osc('sine', 0.11), depth = c.createGain(); depth.gain.value = 0.18; drift.connect(depth).connect(this.hum.gain); drift.start();
    this.noise = buf(1, () => r() * 2 - 1);
    this.filter = filter; this.osc = osc;
  }
  key(code, up, pan = 0) {
    if (!this.ctx || this.muted) return;
    const size = code === 'Space' ? 4 : /Enter|Shift|Backspace|Tab|CapsLock|Numpad0/.test(code) ? 2 : 1, c = this.ctx;
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    s.buffer = this.takes[size + up][Math.floor(Math.random() * 5)]; s.playbackRate.value = 0.97 + Math.random() * 0.06;
    g.gain.value = (up ? 0.32 : 0.55) * (0.85 + Math.random() * 0.3); if (p.pan) p.pan.value = pan;
    s.connect(g).connect(p); p.connect(this.out); p.connect(this.room); s.start();
  }
  // one filtered burst of noise: footsteps, thuds, crackle
  hit(freq, decay, level, delay = 0, type = 'lowpass') {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), g = c.createGain(), f = this.filter(type, freq);
    s.buffer = this.noise; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    s.connect(f).connect(g); g.connect(this.out); g.connect(this.room); s.start(t, Math.random() * 0.5); s.stop(t + decay + 0.02);
  }
  creak(seconds, from, to, level) {                 // stick-slip: a slow pulse train ringing through metal
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime, o = this.osc('sawtooth', from), f = this.filter('bandpass', 700, 5), g = c.createGain();
    o.frequency.linearRampToValueAtTime(to, t + seconds * 0.6); o.frequency.linearRampToValueAtTime(from * 0.8, t + seconds); f.frequency.linearRampToValueAtTime(1250, t + seconds);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.15); g.gain.linearRampToValueAtTime(0, t + seconds);
    o.connect(f).connect(g); g.connect(this.out); g.connect(this.room); o.start(); o.stop(t + seconds);
  }
  step() { this.hit(170, 0.13, 0.9); this.hit(900, 0.05, 0.12, 0.02); }
  open() { this.hit(1800, 0.04, 0.5, 0, 'bandpass'); this.hit(260, 0.10, 0.6, 0.03); this.creak(1.3, 26, 58, 0.16); }
  shut() { this.hit(110, 0.5, 1.6); this.hit(1500, 0.06, 0.4, 0.02, 'bandpass'); }
  sit() { this.hit(520, 0.35, 0.35, 0, 'bandpass'); this.hit(150, 0.2, 0.7, 0.38); }
  flicker(level) {                                  // called as the lamp drops (0) and recovers (1)
    if (!this.ctx) return; this.hum.gain.setTargetAtTime(0.35 + 0.65 * level, this.ctx.currentTime, 0.008);
    this.hit(3600, 0.018 + Math.random() * 0.03, 0.10 + Math.random() * 0.12, 0, 'bandpass');
  }
  tone(type, freq, seconds, level, delay = 0) {
    if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime + delay, o = this.osc(type, freq), g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.008); g.gain.setValueAtTime(level, t + seconds * 0.7); g.gain.linearRampToValueAtTime(0, t + seconds);
    o.connect(g); g.connect(this.out); g.connect(this.room); o.start(t); o.stop(t + seconds);
  }
  right() { this.tone('square', 660, 0.09, 0.06); this.tone('square', 990, 0.16, 0.06, 0.1); }
  wrong() { this.tone('square', 148, 0.28, 0.09); }
  eye() { this.tone('triangle', 196, 0.9, 0.10); this.tone('sine', 784, 0.7, 0.05, 0.25); }
  pull() { this.hit(900, 0.25, 0.25, 0.1, 'bandpass'); this.hit(2200, 0.03, 0.4, 1.0, 'bandpass'); }                // cloth, then a switch
  zap(seconds) {                                    // the button, then mains current: a harsh buzz torn up by crackle
    this.hit(2600, 0.02, 0.6, 0, 'bandpass'); this.tone('sawtooth', 100, seconds, 0.20); this.tone('square', 203, seconds, 0.07);
    for (let t = 0; t < seconds * 0.9; t += 0.02 + Math.random() * 0.05) this.hit(2200 + Math.random() * 3000, 0.02 + Math.random() * 0.03, 0.25 + Math.random() * 0.35, t, 'bandpass');
  }
  // ---- the fight with Jake
  lampOff() { this.hit(1900, 0.03, 0.7, 0, 'bandpass'); this.hit(300, 0.12, 0.7, 0.01); }
  lampOn() { this.hit(2600, 0.02, 0.6, 0, 'bandpass'); this.hit(420, 0.09, 0.6, 0.012); }
  drag() { for (let t = 0; t < 0.75; t += 0.028 + Math.random() * 0.03) this.hit(330 + Math.random() * 260, 0.05, 0.22 + Math.random() * 0.16, t, 'bandpass'); this.hit(120, 0.22, 0.9, 0.85); }      // something heavy over the floor
  tick(level = 1) { this.hit(3100, 0.018, 0.30 * level, 0, 'bandpass'); this.hit(700, 0.03, 0.22 * level); }
  pat() { this.hit(240, 0.09, 0.55); }
  grab() { this.hit(1500, 0.05, 0.35, 0, 'bandpass'); this.hit(3400, 0.03, 0.30, 0.09, 'bandpass'); }
  cock() { this.hit(2400, 0.02, 0.5, 0, 'bandpass'); this.hit(1500, 0.03, 0.5, 0.07, 'bandpass'); }
  dry() { this.hit(2900, 0.02, 0.6, 0, 'bandpass'); this.hit(900, 0.04, 0.4); }
  shot() { this.hit(5200, 0.05, 1.3, 0, 'highpass'); this.hit(900, 0.22, 2.0); this.hit(150, 0.55, 2.2); this.hit(600, 0.9, 0.30, 0.06); }
  silence(on) { if (this.ctx) { this.hum.disconnect(); if (!on) this.hum.connect(this.humLevel); } }
  setMuted(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02); }
}

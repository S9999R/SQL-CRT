// Compares how loud the two hums of the test page are to the ear (A-weighted), and that the Backrooms one loops without a click. Run: node art/motion/loudness.mjs
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const here = import.meta.dirname, demo = fs.readFileSync(path.join(here, 'demo.js'), 'utf8'), tubes = demo.slice(demo.indexOf('function tubes'), demo.indexOf('let yellow')), LOUD = +demo.match(/LOUD = ([\d.]+)/)[1], sound = fs.readFileSync(path.join(here, '../../prototype/sound.js'), 'utf8');
const b = await playwright.chromium.launch(), p = await b.newPage(); await p.goto('about:blank');
console.log(await p.evaluate(async ({ tubes, LOUD, sound }) => {
  const make = new Function(tubes + 'return tubes')(), lines = sound.split('\n'), from = lines.findIndex(l => l.includes('this.hum = c.createGain')), to = lines.findIndex((l, i) => i > from && l.includes("osc('sine', 0.11)")), game = new Function('c', 'buf', 'r', lines.slice(from, to).join('\n'));
  const A = f => { const q = f * f; return 1.2589 * 12194 ** 2 * q * q / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); };
  const ear = d => { const N = 32768, o = d.length - N - 100, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = d[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    for (let i = 1, j = 0; i < N; i++) { let t = N >> 1; for (; j & t; t >>= 1) j ^= t; j ^= t; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
    for (let L = 2; L <= N; L <<= 1) for (let i = 0; i < N; i += L) for (let k = 0; k < L / 2; k++) { const a = -2 * Math.PI * k / L, c = Math.cos(a), s = Math.sin(a), u = i + k, v = u + L / 2, x = re[v] * c - im[v] * s, y = re[v] * s + im[v] * c; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; }
    let sum = 0; const band = {}; for (let i = 1; i < N / 2; i++) { const f = i * 48000 / N, e = (re[i] ** 2 + im[i] ** 2) * A(f) ** 2; sum += e; const k = f < 200 ? '0-200' : f < 700 ? '200-700' : f < 2500 ? '700-2500' : '2500+'; band[k] = (band[k] || 0) + e; } for (const k in band) band[k] = Math.round(100 * band[k] / sum) + '%'; return { dB: +(10 * Math.log10(sum)).toFixed(1), band }; };
  const out = {};
  for (const phone of [false, true]) {
    const c = new OfflineAudioContext(1, 48000 * 6, 48000), self = { phone, out: c.destination }; game.call(self, c, (sec, f) => { const b = c.createBuffer(1, 48000 * sec, 48000), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / 48000); return b; }, Math.random); out[phone ? 'game hum, phone' : 'game hum'] = ear((await c.startRendering()).getChannelData(0));
    const e = new OfflineAudioContext(1, 48000 * 6, 48000), s = e.createBufferSource(), g = e.createGain(), t0 = performance.now(); s.buffer = make(e); out.ms = Math.round(performance.now() - t0); g.gain.value = LOUD * (phone ? 1.7 * 0.5 : 0.16); s.connect(g).connect(e.destination); s.start(); out[phone ? 'backrooms, phone' : 'backrooms'] = ear((await e.startRendering()).getChannelData(0));
    const d = s.buffer.getChannelData(0); let step = 0; for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); out.seam = `${Math.abs(d[0] - d[d.length - 1]).toFixed(3)} against ${step.toFixed(3)} inside`;
  } return out; }, { tubes, LOUD, sound })); await b.close();

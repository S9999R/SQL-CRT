// How loud the hums of the test page are to the ear (A-weighted), and the gain that makes the recordings as loud as the game's own hum. Run: node art/motion/loudness.mjs
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const here = import.meta.dirname, files = Object.fromEntries(['hum1', 'hum2'].map(n => [n, fs.readFileSync(path.join(here, n + '.mp3')).toString('base64')])), sound = fs.readFileSync(path.join(here, '../../prototype/sound.js'), 'utf8');
const b = await playwright.chromium.launch(), p = await b.newPage(); await p.goto('about:blank');
console.log(await p.evaluate(async ({ files, sound }) => {
  const lines = sound.split('\n'), from = lines.findIndex(l => l.includes('this.hum = c.createGain')), to = lines.findIndex((l, i) => i > from && l.includes("osc('sine', 0.11)")), game = new Function('c', 'buf', 'r', lines.slice(from, to).join('\n'));
  const A = f => { const q = f * f; return 1.2589 * 12194 ** 2 * q * q / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); };
  const ear = d => { const N = 32768, o = d.length - N - 100, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = d[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    for (let i = 1, j = 0; i < N; i++) { let t = N >> 1; for (; j & t; t >>= 1) j ^= t; j ^= t; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
    for (let L = 2; L <= N; L <<= 1) for (let i = 0; i < N; i += L) for (let k = 0; k < L / 2; k++) { const a = -2 * Math.PI * k / L, c = Math.cos(a), s = Math.sin(a), u = i + k, v = u + L / 2, x = re[v] * c - im[v] * s, y = re[v] * s + im[v] * c; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; }
    let sum = 0; const band = {}; for (let i = 1; i < N / 2; i++) { const f = i * 48000 / N, e = (re[i] ** 2 + im[i] ** 2) * A(f) ** 2; sum += e; const k = f < 200 ? '0-200' : f < 700 ? '200-700' : f < 2500 ? '700-2500' : '2500+'; band[k] = (band[k] || 0) + e; } for (const k in band) band[k] = Math.round(100 * band[k] / sum) + '%'; return { dB: +(10 * Math.log10(sum)).toFixed(1), band }; };
  const out = {};
  for (const phone of [false, true]) {
    const c = new OfflineAudioContext(1, 48000 * 6, 48000), self = { phone, out: c.destination }; game.call(self, c, (sec, f) => { const b = c.createBuffer(1, 48000 * sec, 48000), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(i / 48000); return b; }, Math.random); out[phone ? 'game hum, phone' : 'game hum'] = ear((await c.startRendering()).getChannelData(0));
    const want = out[phone ? 'game hum, phone' : 'game hum'].dB; for (const n in files) { const b = await c.decodeAudioData(Uint8Array.from(atob(files[n]), x => x.charCodeAt(0)).buffer), e = ear(b.getChannelData(0)); out[n + (phone ? ', phone' : '')] = { gain: +(10 ** ((want - e.dB) / 20) / (phone ? 0.5 : 0.16)).toFixed(3), band: e.band }; }
  } return out; }, { files, sound })); await b.close();

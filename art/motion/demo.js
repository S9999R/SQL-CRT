// A page to compare how the room moves: the real game with a few buttons on top. It is not part of the game.
// Build it: node art/motion/build.mjs <empty-folder>
const p = window.__proto, wait = s => new Promise(r => setTimeout(r, s * 1000)), $ = id => document.getElementById(id);
const panel = document.createElement('section'); panel.id = 'motion'; panel.hidden = true; panel.setAttribute('aria-label', 'Compare the movement'); document.body.append(panel);
const group = (title, buttons) => { const g = document.createElement('div'), h = document.createElement('h2'); h.textContent = title; g.append(h, ...Object.entries(buttons).map(([text, run]) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => run(b); return b; })); panel.append(g); return g; };

const speed = n => b => { p.motion = n; for (const x of speeds.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); };
const speeds = group('Movement', { 'Retro 24': speed(24), 'Smooth 60': speed(1000), 'Older 12': speed(12) }); speeds.querySelector('button').setAttribute('aria-pressed', 'true');

// ---- another sound for the lamp: the loud buzz of old office tubes, as in the Backrooms. Made here, not a recording.
// Two ballasts slightly out of tune, each with the sharp upper tones of a 120 Hz buzz, and the air of a big empty room. Every tone fits the loop, so it has no seam.
function tubes(c) {
  const rate = 24000, sec = 8, N = rate * sec, b = c.createBuffer(1, N, rate), d = b.getChannelData(0), bump = (f, at, wide) => Math.exp(-(((f - at) / wide) ** 2)); let low = 0, seed = 7;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const [hz, loud] of [[120, 1], [120.375, 0.55]]) for (let k = 1; k * hz < 7000; k++) {
    const f = k * hz, a = loud * (0.42 / k ** 0.75 + 0.62 * bump(f, 420, 200) + 0.10 * bump(f, 1800, 700) + 0.03 * bump(f, 4300, 1200)) * (0.7 + 0.6 * rand()), w = 2 * Math.PI * Math.round(f * sec) / N, p = 2.4 * rand(); let x = Math.sin(p), y = Math.cos(p); const s = Math.sin(w), q = Math.cos(w);
    for (let i = 0; i < N; i++) { d[i] += a * x; const n = x * q + y * s; y = y * q - x * s; x = n; }
  }
  const air = new Float32Array(N + rate); for (let i = 0; i < air.length; i++) { low += (rand() * 2 - 1 - low) * 0.06; air[i] = low; }
  let sum = 0; for (let i = 0; i < N; i++) { const t = Math.min(1, i / rate), slow = 1 + 0.07 * Math.sin(2 * Math.PI * 3 * i / N) + 0.04 * Math.sin(2 * Math.PI * 7 * i / N + 1); d[i] = d[i] * slow + 1.1 * (air[i] * Math.sqrt(t) + (i < rate ? air[N + i] * Math.sqrt(1 - t) : 0)); sum += d[i] * d[i]; }
  const k = 1 / Math.sqrt(sum / N); for (let i = 0; i < N; i++) d[i] *= k; return b;
}
let yellow = null; const LOUD = 0.027;                             // as loud to the ear as the hum of the game, see art/motion/loudness.mjs
const hum = which => b => {
  const { sound } = p; sound.start(); if (!sound.ctx) return; const c = sound.ctx;
  if (!yellow) { const s = c.createBufferSource(); s.buffer = tubes(c); s.loop = true; yellow = c.createGain(); yellow.gain.value = 0; s.connect(yellow).connect(sound.hum); s.start(); }
  yellow.gain.setTargetAtTime(which === 'tubes' ? LOUD * (sound.phone ? 1.7 : 1) : 0, c.currentTime, 0.08); sound.lamp.gain.setTargetAtTime(which === 'game' ? 1 : 0, c.currentTime, 0.08); sound.humLevel.gain.setTargetAtTime(level() * (loud ? 3 : 1), c.currentTime, 0.08); mark(hums, b);
};
const level = () => p.sound.phone ? 0.5 : 0.16; let loud = false; const mark = (g, b) => { for (const x of g.querySelectorAll('button:not([data-own])')) x.setAttribute('aria-pressed', x === b); };
const hums = group('Light hum', { 'Game hum': hum('game'), 'Backrooms': hum('tubes'), 'Louder': b => { loud = !loud; b.setAttribute('aria-pressed', loud); const on = hums.querySelector('[aria-pressed=true]:not([data-own])'); on.click(); } }); hums.lastChild.dataset.own = 1; hums.querySelector('button').setAttribute('aria-pressed', 'true'); hums.lastChild.setAttribute('aria-pressed', 'false');

let turn = 0;                                                   // pressing another button stops the scene that is running
const scene = run => async () => { const mine = ++turn; p.jake.hold(false); p.jake.calmDown(); p.lesson.ui.quiet(); await run(() => mine !== turn); };
const walk = scene(async stop => { panel.hidden = true; p.go('seat'); $('enter').click(); await seated(); if (stop()) return; start(); });
group('Try it', {
  'Walk in again': walk,
  'Jake explains': scene(async () => { p.go('jake'); p.lesson.ui.say('A primary key names one row. It can never be empty, and no two rows can share it. Look at the screen.', {}); }),
  'Shock device': scene(async stop => { p.go('jake'); await wait(0.8); if (stop()) return; p.jake.hold(true); await wait(2.6); if (stop()) return; p.jake.press(); await wait(0.18); p.lesson.ui.zap(0.8); await wait(1.6); if (!stop()) p.jake.hold(false); }),
  'Jake waves': scene(async stop => { p.go('jake'); await wait(0.8); if (stop()) return; p.jake.goodbye(); await wait(2.4); if (!stop()) p.jake.calmDown(); }),
  'Look around': scene(async () => { p.go('seat'); $('hint').textContent = 'Drag to look around.'; }),
  'Use the computer': scene(async () => { document.activeElement.blur(); p.go('screen'); $('hint').textContent = 'Type something. This part stays smooth.'; }),
});
const seated = async () => { while ($('menu').hidden) await wait(0.05); };
function start() { $('levels').click(); $('levels').hidden = true; $('menu').hidden = true; p.lesson.ui.quiet(); $('hint').hidden = false; p.go('seat'); $('hint').textContent = 'Pick a movement, then press something to try.'; panel.hidden = false; }
await seated(); start();

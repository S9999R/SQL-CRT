// A page to compare how the room moves: the real game with a few buttons on top. It is not part of the game.
// Build it: node art/motion/build.mjs <empty-folder>
const p = window.__proto, wait = s => new Promise(r => setTimeout(r, s * 1000)), $ = id => document.getElementById(id);
const panel = document.createElement('section'); panel.id = 'compare'; panel.hidden = true; panel.setAttribute('aria-label', 'Compare the movement'); document.body.append(panel);
const group = (title, buttons) => { const g = document.createElement('div'), h = document.createElement('h2'); h.textContent = title; g.append(h, ...Object.entries(buttons).map(([text, run]) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => run(b); return b; })); panel.append(g); return g; };

const speed = n => b => { p.motion = n; for (const x of speeds.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); };
const speeds = group('Movement', { 'Retro 24': speed(24), 'Smooth 60': speed(1000), 'Older 12': speed(12) }); speeds.querySelector('button').setAttribute('aria-pressed', 'true');

// ---- other sounds for the lamp: two real recordings, both CC0 from freesound.org. Each file repeats itself after `period` samples of 48 kHz, so it loops without a seam.
// `gain` makes each one as loud to the ear as the hum of the game, see loudness.mjs.
const TAKES = {
  hum1: { period: 575887, gain: 0.336, phone: 1.76 },                // "Fluorescent lightbulb hum buzz (Extended)" by Developer_Jake, freesound.org/s/638895
  hum2: { period: 575800, gain: 0.289, phone: 1.76 },                // "Backrooms Ambience" by Resaural, freesound.org/s/626096
};
const takes = {}, take = name => takes[name] ||= (async () => {
  const c = p.sound.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = await c.decodeAudioData(await (await fetch(name + '.mp3')).arrayBuffer());
  s.loop = true; s.loopStart = 0.25; s.loopEnd = 0.25 + TAKES[name].period / 48000; g.gain.value = 0; s.connect(g).connect(p.sound.hum); s.start(0, 0.25); return g;
})();
let playing = 'game';
const hum = which => async b => {
  const { sound } = p; sound.start(); const c = sound.ctx; if (!c) return; playing = which; mark(hums, b); if (TAKES[which]) await take(which);
  const set = (param, v) => param.setTargetAtTime(v, c.currentTime, 0.08); set(sound.lamp.gain, playing === 'game' ? 1 : 0); set(sound.humLevel.gain, level() * (loud ? 3 : 1));
  for (const n in takes) set((await takes[n]).gain, n === playing ? TAKES[n].gain * (sound.phone ? TAKES[n].phone : 1) : 0);
};
const level = () => p.sound.phone ? 0.5 : 0.16; let loud = false; const mark = (g, b) => { for (const x of g.querySelectorAll('button:not([data-own])')) x.setAttribute('aria-pressed', x === b); };
const hums = group('Light hum', { 'Game hum': hum('game'), 'Backrooms 1': hum('hum1'), 'Backrooms 2': hum('hum2'), 'Louder': b => { loud = !loud; b.setAttribute('aria-pressed', loud); const on = hums.querySelector('[aria-pressed=true]:not([data-own])'); on.click(); } }); hums.lastChild.dataset.own = 1; hums.querySelector('button').setAttribute('aria-pressed', 'true'); hums.lastChild.setAttribute('aria-pressed', 'false');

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
function start() { $('levels').click(); $('levels').hidden = $('motion').hidden = true; $('menu').hidden = true; p.lesson.ui.quiet(); $('hint').hidden = false; p.go('seat'); $('hint').textContent = 'Pick a movement, then press something to try.'; panel.hidden = false; }
await seated(); start();

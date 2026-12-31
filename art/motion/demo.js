// A page to compare how the room moves: the real game with a few buttons on top. It is not part of the game.
// Build it: node art/motion/build.mjs <empty-folder>
const p = window.__proto, wait = s => new Promise(r => setTimeout(r, s * 1000)), $ = id => document.getElementById(id);
const panel = document.createElement('section'); panel.id = 'compare'; panel.hidden = true; panel.setAttribute('aria-label', 'Compare the movement'); document.body.append(panel);
const group = (title, buttons) => { const g = document.createElement('div'), h = document.createElement('h2'); h.textContent = title; g.append(h, ...Object.entries(buttons).map(([text, run]) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => run(b); return b; })); panel.append(g); return g; };

const speed = n => b => { p.motion = n; for (const x of speeds.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); };
const speeds = group('Movement', { 'Retro 24': speed(24), 'Smooth 60': speed(1000), 'Older 12': speed(12) }); speeds.querySelector('button').setAttribute('aria-pressed', 'true');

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

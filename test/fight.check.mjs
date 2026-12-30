// Plays the fight with Jake in a real browser: win it, die in it, check its rules, and fit it on a phone.
// Run: node test/fight.check.mjs [screenshot-folder] [win,die,rules,phone]
import assert from 'assert/strict'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
const root = path.join(import.meta.dirname, '../prototype'), out = process.argv[2], TYPE = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', glb: 'model/gltf-binary', woff2: 'font/woff2', wasm: 'application/wasm' };

// ---- the questions, without a browser
const { QUIZ } = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(root, 'quiz.js'), 'utf8')));
const asked = new Set();
for (const [chapter, cards] of Object.entries(QUIZ)) {
  for (const c of cards) {
    const at = `${chapter}: ${c.ask}`;
    assert.ok(Number.isInteger(c.slide) && c.slide > 0, 'slide number: ' + at); assert.ok(typeof c.why === 'string' && c.why.trim(), 'why: ' + at);
    if (c.options) { assert.ok(!('is' in c), 'not both kinds: ' + at); assert.equal(new Set(c.options).size, 4, '4 different options: ' + at); assert.equal(c.options.length, 4, '4 options: ' + at); } else assert.equal(typeof c.is, 'boolean', 'true or false: ' + at);
    assert.ok(!asked.has(c.ask), 'asked twice: ' + at); asked.add(c.ask);
  }
  const four = cards.filter(c => c.options).length; assert.ok(four >= 10 && cards.length - four >= 10, `${chapter} has ${four} four-choice and ${cards.length - four} true-or-false`);
}
console.log('questions passed');

let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('.').pop()] || 'text/html' }); r.end(d); })).listen(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
const HANDS = ['1. Rock', '2. Paper', '3. Scissors'], FILL = [0.999, 0.4, 0.3, 0];       // a fixed rand() while the options are shuffled puts the right one on key 1, 2, 3 or 4

async function play(name, options, walk, door = true) {     // door: walk into the room first
  const p = await browser.newPage(options); p.setDefaultTimeout(40000); p.on('pageerror', e => errors.push(name + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); else if (m.type() === 'warning' && !/GPU|WebGL|swiftshader/i.test(m.text())) console.log(name, 'warning:', m.text()); });
  const shot = async n => { if (out) await p.screenshot({ path: `${out}/${name}-${n}.png` }); };
  const says = re => p.waitForFunction(r => new RegExp(r).test(document.querySelector('#say p').textContent), re.source);
  await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction('window.__proto?.ready');
  if (options.hasTouch) await p.tap('text=Play on phone anyway');
  if (door) { await p.click('#enter'); await p.waitForSelector('#menu:not([hidden])'); }
  // the fight's dice, its clock, and a note of everything it does
  await p.evaluate(async () => {
    const { QUIZ } = await import('./quiz.js'), f = __proto.fight;
    window.T = { cards: QUIZ['Chapter 6'], queue: [], fill: null, rate: 6, late: false, log: [] };
    f.rand = () => T.queue.length ? T.queue.shift() : T.fill ?? Math.random();
    Object.defineProperty(f, 'speed', { get: () => f.answer && f.seconds && !T.late ? 1 : T.rate, configurable: true });      // a question waits for the test, unless the test lets it run out
    const { hands, spin, fire, choose } = f;
    f.hands = async function () { T.log.push({ what: 'hands', held: this.held }); const won = await hands.call(this); T.log.push({ what: 'won', won }); return won; };
    f.spin = function (mine) { T.log.push({ what: 'spin', mine }); return spin.call(this, mine); };
    f.fire = function (at) { T.log.push({ what: 'fire', at }); return fire.call(this, at); };
    const { start } = f, { say, light } = f.ui;
    f.start = function (chapter, again) { T.log.push({ what: 'start', again: !!again }); return start.call(this, chapter, again); };
    f.ui.say = (text, ...rest) => { T.log.push({ what: 'say', text, view: __proto.view }); return say(text, ...rest); };
    f.ui.light = v => { if (v === 0) T.log.push({ what: 'dark' }); return light(v); };
    f.choose = async function (text, labels, o) { const from = this.clock, old = [...document.querySelectorAll('#say div button')]; if (old[0]?.disabled) T.marks = old.map(b => b.className); const pick = await choose.call(this, text, labels, o); T.log.push({ what: 'choose', text, labels, seconds: o?.seconds || 0, took: this.clock - from, pick }); return pick; };
  });
  const state = () => p.evaluate(() => { const f = __proto.fight; return { on: f.on, inside: f.inside, life: f.life && { ...f.life }, held: f.held, target: f.target, seconds: f.seconds, clock: f.clock, view: __proto.view, fires: T.log.filter(e => e.what === 'fire').map(e => e.at) }; });
  // the next set of buttons he offers that the test has not seen yet
  const prompt = async () => (await p.waitForFunction(() => { const say = document.querySelector('#say'), b = [...say.querySelectorAll('div button:not(:disabled)')]; if (say.hidden || !b.length || b[0].dataset.seen) return false; b[0].dataset.seen = 1; return { labels: b.map(x => x.textContent), title: say.querySelector('h2').textContent }; })).jsonValue();
  const press = (label, force = false) => options.hasTouch ? p.tap(`#say button:text-is("${label}")`, { force }) : p.click(`#say button:text-is("${label}")`, { force });
  const expect = async (labels, why) => { const got = await prompt(); assert.deepEqual(got.labels, labels, why); return got; };
  const row = t => p.locator('details[open] button').filter({ hasText: new RegExp('^' + t) });
  const chapter = async () => { if (!await p.locator('details[open]').count()) await p.click('summary:has-text("Chapter 6")'); };
  const code = async () => { await p.fill('#code', 'opentests'); await p.press('#code', 'Enter'); };
  const lives = async (you, jake) => { const s = await state(); assert.deepEqual(s.life, { you, jake }); assert.equal(await p.getAttribute('#lives', 'aria-label'), `You have ${you} lives, Jake has ${jake}`); };
  // he talks, you skip or hear the rules, and rock, paper, scissors is next
  const begin = async (skip = true, again = false) => {
    await p.waitForFunction(() => __proto.fight.inside); await expect(['Next', 'Skip the rules']);
    const since = await p.evaluate(() => T.log.slice(T.log.map(e => e.what).lastIndexOf('start'))), line = since.findIndex(e => e.text === 'Oh. You passed the test.'), dark = since.findIndex(e => e.what === 'dark');
    assert.equal(since[0].again, again, 'whether the scene at the computer is left out'); assert.ok(dark > 0, 'the lamp goes off');
    if (again) assert.equal(line, -1, 'Fight again skips the scene'); else { assert.ok(line > 0 && line < dark, 'he says you passed, then the lamp goes off'); assert.equal(since[line].view, 'jake', 'you look at him when he says it'); }
    if (skip) return press('Skip the rules');
    await press('Next'); let lines = 0; for (;;) { await p.waitForFunction(() => document.querySelector('#say div button:not([data-seen])')); if (await p.locator('#say button:text-is("Next")').count() === 0) break; await expect(['Next']); await shot(`rules-${++lines}`); await press('Next'); }
    assert.equal(lines, 4, 'the rules are four lines');
  };
  // one rock, paper, scissors and the spin after it, up to the question
  const round = async ({ target, win = true, draw = false, card = null, fill = null, keys = false }) => {
    const pick = async () => { const got = await expect(HANDS, 'rock, paper, scissors comes before the spin'); const s = await state(); assert.equal(s.held, null, 'the gun is on the table'); return got; };
    const rock = () => keys ? p.keyboard.press('1') : press(HANDS[0]);
    await pick();
    if (draw) { await p.evaluate(() => { T.queue = [0.5 / 3]; }); const spins = await p.evaluate(() => T.log.filter(e => e.what === 'spin').length); await rock(); await says(/^The same\. Again\./); await pick(); assert.equal(await p.evaluate(() => T.log.filter(e => e.what === 'spin').length), spins, 'no spin after a draw'); await shot('draw'); }
    // you play rock: he loses with scissors and wins with paper
    await p.evaluate(([win, target, card, fill]) => { T.queue = [(win ? 2.5 : 1.5) / 3, target === 'jake' ? 0.2 : 0.8, 0.5]; T.fill = fill; if (card !== null) __proto.fight.deck = [T.cards[card]]; }, [win, target, card, fill]);
    await rock(); const after = win ? 'Spin' : 'Next'; await expect([after], 'the winner spins'); await says(win ? /You win\. Spin the gun\.$/ : /I win\. I spin the gun\.$/); await press(after);
    const q = await (await p.waitForFunction(() => {
      const f = __proto.fight, say = document.querySelector('#say'), text = say.querySelector('p').textContent, b = [...say.querySelectorAll('div button:not(:disabled)')], c = T.cards.find(c => (c.options ? '' : 'True or false? ') + c.ask === text);
      if (!c || !b.length || !f.answer || !f.seconds) return false; b[0].dataset.seen = 1; const labels = b.map(x => x.textContent), names = labels.map(l => l.replace(/^\d\. /, ''));
      return { labels, names, exam: !c.options, right: c.options ? names.indexOf(c.options[0]) : +!c.is, options: c.options || ['True', 'False'], title: say.querySelector('h2').textContent, seconds: f.seconds, target: f.target };
    })).jsonValue();
    assert.equal(q.target, target); assert.equal(await p.evaluate(() => T.queue.length), 0, 'the dice were all used'); assert.equal(q.title, target === 'jake' ? 'Your shot' : 'Jake asks', 'who gets the question'); await p.waitForSelector('#countdown:not([hidden]) .cd-case'); const left = parseInt(await p.textContent('#countdown [role=timer]'), 10); assert.ok(left <= q.seconds && left > q.seconds - 15, `the countdown says ${left} of ${q.seconds}`);
    if (q.exam) assert.deepEqual(q.labels, ['1. True', '2. False']); else { assert.equal(q.labels.length, 4); assert.deepEqual(q.labels.map(l => l.slice(0, 3)), ['1. ', '2. ', '3. ', '4. ']); assert.deepEqual([...q.names].sort(), [...q.options].sort()); }
    return q;
  };
  // answer 'right', 'wrong' or 'late', then go through what follows
  const answer = async (q, how, { keys = false } = {}) => {
    const before = await state(), i = how === 'right' ? q.right : (q.right + 1) % q.labels.length;
    if (how === 'late') await p.evaluate(() => { T.late = true; }); else if (keys) await p.keyboard.press(String(i + 1)); else await press(q.labels[i], true);
    const mine = before.target === 'jake', good = how === 'right', next = await expect([good && mine ? 'Shoot' : 'Next']);
    assert.equal(next.title, 'Jake'); assert.ok(await p.isHidden('#countdown'), 'no countdown after the answer'); assert.equal(await p.locator('#say.cd-shaking').count(), 0, 'the boxes are still after the answer');
    const [timed, told] = await p.evaluate(() => { T.late = false; return [T.log.filter(e => e.seconds).at(-1), document.querySelector('#say p').textContent]; });
    assert.equal(timed.pick, how === 'late' ? -1 : i, 'the button that was answered'); assert.equal(timed.seconds, q.seconds);
    if (how === 'late') assert.ok(timed.took >= q.seconds - 0.01 && timed.took < q.seconds + 8, `the clock ran ${timed.took} of ${q.seconds} seconds`);
    const marks = await p.evaluate(() => T.marks ?? [...document.querySelectorAll('#say div button')].map(b => b.className)); await p.evaluate(() => { T.marks = null; });
    assert.deepEqual(marks, q.labels.map((_, k) => k === q.right ? 'right' : k === timed.pick ? 'wrong' : ''), 'the right answer is shown, and your wrong one');
    await says(good ? (mine ? /Shoot\.$/ : /You are safe\.$/) : how === 'late' ? /^Too late\./ : /^Wrong\./);
    assert.deepEqual((await state()).life, before.life, 'nothing is shot yet'); assert.equal((await state()).fires.length, before.fires.length);
    if (good && mine) {      // the shot waits for you, however long
      const from = (await state()).clock; await p.waitForFunction(t => __proto.fight.clock > t + 6, from); const s = await state(); assert.deepEqual(s.life, before.life, 'no shot before Shoot is pressed'); assert.equal(s.fires.length, before.fires.length); await shot('shoot');
    }
    await press(next.labels[0]);
    return { told, i };
  };
  // let the clock of a question run down until the answer boxes shake, then hold it there
  const shake = async () => { await p.evaluate(() => { T.late = true; }); await p.waitForFunction(() => { if (!document.querySelector('#say.cd-shaking')) return false; T.late = false; return true; }); };
  // after a round: wait until he is asking for rock, paper, scissors again, or it is over
  const settled = () => p.waitForFunction(() => [...document.querySelectorAll('#say div button:not([data-seen])')].some(b => b.textContent === '1. Rock') || document.querySelector('#dead').open || !__proto.fight.on);
  const bright = async () => { const png = (await p.screenshot({ clip: { x: 450, y: 80, width: 320, height: 380 } })).toString('base64'); return p.evaluate(async png => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = 32; c.height = 38; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 32, 38); const d = g.getImageData(0, 0, 32, 38).data; let sum = 0; for (let k = 0; k < d.length; k += 4) sum += d[k] + d[k + 1] + d[k + 2]; return sum / (32 * 38 * 3); }, png); };
  await walk({ p, shot, says, state, prompt, press, expect, row, chapter, code, lives, begin, round, answer, settled, bright, shake });
  await p.close();
}

const desktop = { viewport: { width: 1000, height: 640 }, reducedMotion: 'no-preference' }, calm = { ...desktop, reducedMotion: 'reduce' }, phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' };
const parts = {
  win: [desktop, async ({ p, shot, says, state, expect, row, chapter, code, lives, begin, round, answer, settled, press, shake }) => {
    // the menu row, read before anything is done: locked exactly when the game does not put the fight first
    const first = await p.evaluate(() => __proto.fightFirst), [locked, label] = await p.evaluate(() => { const b = [...document.querySelectorAll('#menu li button')].find(b => b.textContent.startsWith('Boss fight: Jake')); return [b.disabled, b.textContent]; });
    assert.equal(typeof first, 'boolean'); assert.equal(locked, !first, 'the fight is locked exactly when it is not put first'); assert.match(label, first ? /Ready/ : /Locked: pass the test first/);
    assert.equal(await p.isVisible('#straight'), first, 'the second button on the title screen');
    if (!first) { await p.click('#enter'); await p.waitForSelector('#menu:not([hidden])'); await chapter(); assert.ok(await row('Boss fight: Jake').isDisabled()); await code(); assert.ok(await row('Boss fight: Jake').isEnabled(), 'OPENTESTS opens the fight'); }
    await shot('start'); await p.evaluate(() => { T.rate = 1; }); if (first) await p.click('#straight'); else await row('Boss fight: Jake').click(); assert.ok(await p.isHidden('#menu') && await p.isHidden('#title')); assert.deepEqual(await state().then(s => [s.on, s.inside, s.view]), [true, false, 'seat'], 'it starts at the computer');
    await says(/^Oh\. You passed the test\.$/); assert.deepEqual(await state().then(s => [s.inside, s.view]), [false, 'jake']); await shot('passed');
    await p.waitForFunction(() => T.log.some(e => e.what === 'dark')); await shot('dark'); await p.evaluate(() => { T.rate = 6; }); await p.waitForFunction(() => __proto.fight.inside); await lives(3, 3); await begin(false);
    // draw first; the gun at Jake, at you, at Jake (though he spins it), at Jake
    let jake = 3;
    for (const [n, o] of [{ target: 'jake', draw: true }, { target: 'you', win: false }, { target: 'jake', win: false }, { target: 'jake' }].entries()) {
      const q = await round(o); await lives(3, jake); await shot(`question-${n}`); if (n === 1) { await shake(); await shot('shaking'); } await answer(q, 'right'); if (o.target === 'jake') jake--;
      if (jake) { await settled(); await lives(3, jake); const eye = await p.evaluate(() => { const { jake } = __proto.fight; return [jake.lit, jake.glow > 0, jake.eye.core.visible]; }); assert.deepEqual(eye, Array(3).fill(jake === 1), 'his eye is red with one life left, and only then'); if (jake === 1) await shot('eye'); }
    }
    await p.waitForFunction(() => !__proto.fight.on); await says(/^You win\. Chapter 6 is done\.$/); await expect(['Fight again', 'Levels']);
    const s = await state(); assert.deepEqual([s.on, s.inside, s.view, s.life], [false, false, 'jake', { you: 3, jake: 0 }]); assert.deepEqual(s.fires, ['jake', 'jake', 'jake'], 'three shots, all at Jake');
    assert.deepEqual(await p.evaluate(() => __proto.lesson.saved.beaten), ['Chapter 6']); assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('sql-crt')).beaten), ['Chapter 6']);
    assert.ok(await p.isHidden('#lives') && await p.isHidden('#countdown')); assert.equal(await p.evaluate(() => document.body.classList.contains('fight') || document.querySelector('#say').classList.contains('quiz')), false); await shot('won');
    // rock, paper, scissors before every spin, and the winner spins
    const order = await p.evaluate(() => T.log.filter(e => ['hands', 'won', 'spin'].includes(e.what)));
    assert.deepEqual(order.map(e => e.what), Array(4).fill(['hands', 'won', 'spin']).flat()); assert.deepEqual(order.filter(e => e.what === 'spin').map(e => e.mine), [true, false, false, true]);
    await shot('won-room'); await press('Levels'); assert.ok(await p.isVisible('#menu'), 'his Levels button opens the menu'); await chapter(); assert.match(await row('Boss fight: Jake').textContent(), /Won/);
    // once more, then the second button of a new win: Fight again
    await row('Boss fight: Jake').click(); await begin(); await lives(3, 3); await p.evaluate(() => { __proto.fight.life.jake = 1; });
    await answer(await round({ target: 'jake' }), 'right'); await p.waitForFunction(() => !__proto.fight.on); await expect(['Fight again', 'Levels']);
    await press('Fight again'); assert.equal((await state()).on, true, 'Fight again starts a new fight'); await begin(true, true); await lives(3, 3);
    // leave while the boxes are shaking
    await round({ target: 'jake' }); await shake(); await p.click('#levels'); assert.ok(await p.isVisible('#menu')); assert.equal((await state()).on, false);
    for (const id of ['#say', '#countdown', '#lives']) assert.ok(await p.isHidden(id), id + ' is hidden'); assert.deepEqual(await p.evaluate(() => [document.querySelector('#say').className, document.querySelector('#say').style.getPropertyValue('--cd-k'), document.body.className]), ['', '', ''], 'nothing still shakes');
  }, false],
  die: [calm, async ({ p, shot, state, prompt, press, expect, row, chapter, code, lives, begin, round, answer, settled, bright }) => {
    await chapter(); await code(); const room = await bright(); assert.ok(room > 4, 'the room is lit: ' + room);
    await row('Boss fight: Jake').click(); await begin();
    for (const you of [2, 1, 0]) { const q = await round({ target: 'you', win: you !== 1 }); await answer(q, 'wrong'); if (you) { await settled(); await lives(you, 3); } }
    await p.waitForSelector('#dead[open]'); await lives(0, 3); assert.deepEqual((await state()).fires, ['you', 'you', 'you']); assert.equal(await p.textContent('#how'), 'Jake hit you three times.'); assert.equal(await p.textContent('#again'), 'Fight again'); assert.equal(await p.textContent('#giveup'), 'Back to the levels'); await shot('dead');
    await p.click('#again'); assert.ok(await p.isHidden('#dead')); assert.equal((await state()).on, true, 'a new fight'); await begin(true, true); await lives(3, 3);
    // leave in the middle of a question
    await round({ target: 'you' }); await shot('leaving'); await p.click('#levels');
    const clean = async when => {
      assert.ok(await p.isVisible('#menu'), when + ': the menu is open'); assert.deepEqual(await state().then(s => [s.on, s.inside, s.view]), [false, false, 'seat'], when);
      for (const id of ['#say', '#lives', '#countdown', '#dead']) assert.ok(await p.isHidden(id), `${when}: ${id} is hidden`);
      assert.deepEqual(await p.evaluate(() => [document.querySelector('#say').className, document.body.className]), ['', ''], when + ': no classes left');
      await p.waitForFunction(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))); const now = await bright(); assert.ok(Math.abs(now - room) < room * 0.15, `${when}: the room is lit again, ${now} against ${room}`);
    };
    await clean('Levels'); await shot('left'); await p.keyboard.press('1'); assert.ok(await p.isHidden('#say'), 'the number keys do nothing now');
    // once more, on the last life, and back to the levels from the dialog
    await chapter(); await row('Boss fight: Jake').click(); await begin(); await lives(3, 3); await p.evaluate(() => { __proto.fight.life.you = 1; });
    await answer(await round({ target: 'you' }), 'wrong'); await p.waitForSelector('#dead[open]'); await p.click('#giveup'); await clean('Back to the levels');
    // the box in the room is Jake's again, not the quiz's
    assert.equal(await p.textContent('#say h2'), 'Jake', 'the heading of his box');
  }],
  rules: [calm, async ({ p, shot, state, row, chapter, code, lives, begin, round, answer, settled }) => {
    // passing the chapter test starts the fight by itself
    await chapter(); await code(); await row('Test').click(); await p.waitForSelector('#say:not([hidden]) >> text=Next'); assert.equal((await state()).on, false);
    await p.evaluate(() => __proto.lesson.pass()); assert.equal((await state()).on, true, 'passing the test starts the fight'); assert.deepEqual(await p.evaluate(() => __proto.lesson.saved.passed), ['Chapter 6']); await begin();
    const { four, exam } = await p.evaluate(() => ({ four: T.cards.findIndex(c => c.options), exam: [T.cards.findIndex(c => c.is === true), T.cards.findIndex(c => c.is === false)] }));
    const clocks = [], turn = async (o, how, you, jake) => {
      const q = await round({ keys: true, ...o }); clocks.push([o.target, q.seconds]); if (o.fill !== undefined) assert.equal(q.right, FILL.indexOf(o.fill), 'the right option is where the test put it');
      if (q.exam) { const clock = (await state()).clock; await p.keyboard.press('3'); await p.keyboard.press('4'); await p.waitForFunction(t => __proto.fight.clock > t, clock); assert.equal(await p.locator('#say div button:not(:disabled)').count(), 2, 'keys 3 and 4 answer nothing on true or false'); }
      const r = await answer(q, how, { keys: true }); await shot(`turn-${clocks.length}`); await settled(); await lives(you, jake); return r;
    };
    await turn({ target: 'you', card: four, fill: FILL[0] }, 'right', 3, 3);               // key 1; you are safe
    await turn({ target: 'jake', card: four, fill: FILL[3] }, 'wrong', 3, 3);              // your shot, wrong: nobody is hurt
    await turn({ target: 'you', card: four, fill: FILL[1], win: false }, 'right', 3, 3);   // key 2
    const late = await turn({ target: 'jake', card: exam[0] }, 'late', 3, 3); assert.match(late.told, /No shot for you\.$/);
    await turn({ target: 'you', card: exam[1] }, 'late', 2, 3);                            // too late on his turn: you are hit
    await turn({ target: 'you', card: four, fill: FILL[2] }, 'right', 2, 3);               // key 3
    await turn({ target: 'you', card: exam[0], win: false }, 'right', 2, 3);
    await turn({ target: 'jake', card: four, fill: FILL[3] }, 'right', 2, 2);              // key 4, then Shoot
    assert.deepEqual(clocks.filter(c => c[0] === 'you').map(c => c[1]), [30, 30, 30, 30, 30], 'the clock is always 30 seconds');
    assert.deepEqual(clocks.filter(c => c[0] === 'jake').map(c => c[1]), [30, 30, 30], 'your own shot always has 30');
    assert.deepEqual((await state()).fires, ['you', 'jake']);
  }],
  phone: [phone, async ({ p, shot, state, row, chapter, code, begin, round, answer, settled, prompt }) => {
    // nothing off the screen, nothing on top of anything else, no text cut off
    const fits = async when => {
      const bad = await p.evaluate(when => {
        const bad = [], shown = e => e && e.getClientRects().length, box = e => e.getBoundingClientRect(), name = e => e.id || e.textContent.slice(0, 40);
        const say = document.querySelector('#say'), buttons = [...say.querySelectorAll('div button')], lives = document.querySelector('#lives'), nav = [...document.querySelectorAll('nav button')].filter(shown), clock = document.querySelector('#countdown .cd-case');
        if (!shown(say) || !shown(lives) || !buttons.length) return ['the panel, the lives or the buttons are not shown'];
        const inside = (a, b) => a.left >= b.left - 0.5 && a.top >= b.top - 0.5 && a.right <= b.right + 0.5 && a.bottom <= b.bottom + 0.5, screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
        const apart = (a, b) => a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;
        for (const e of [say, lives, ...buttons, ...nav, ...(shown(clock) ? [clock] : [])]) if (!inside(box(e), screen)) bad.push('off the screen: ' + name(e));
        for (const e of [...buttons, say.querySelector('p')]) if (!inside(box(e), box(say))) bad.push('outside the panel: ' + name(e));
        const all = [lives, ...buttons, ...nav, ...(shown(clock) ? [clock] : [])]; all.forEach((a, i) => all.slice(i + 1).forEach(b => { if (!apart(box(a), box(b))) bad.push(`overlap: ${name(a)} / ${name(b)}`); }));
        for (const e of [lives, ...nav, ...(shown(clock) ? [clock] : [])]) if (!apart(box(e), box(say))) bad.push('on the panel: ' + name(e));
        for (const e of [say, lives, ...buttons, say.querySelector('p')]) if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) bad.push('text does not fit: ' + name(e));
        if (when.startsWith('question') && !shown(clock)) bad.push('no countdown');
        return bad;
      }, when);
      await shot(when); assert.deepEqual(bad, [], when);
    };
    await chapter(); await code(); await row('Boss fight: Jake').tap(); await p.waitForFunction(() => __proto.fight.inside); await p.waitForSelector('#say button:text-is("Skip the rules")'); await fits('hello'); await begin();
    const worst = await p.evaluate(() => { const top = size => T.cards.indexOf([...T.cards].sort((a, b) => size(b) - size(a))[0]); return [top(c => c.ask.length + (c.options ? 0 : 15)), top(c => c.ask.length + (c.options || []).join('').length), top(c => Math.max(0, ...(c.options || []).map(o => o.length))), top(c => (c.options?.[0].length || 0) + c.why.length)]; });
    for (const [n, card] of [...new Set(worst)].entries()) {
      await p.waitForSelector('#say button:text-is("1. Rock")'); await fits(`hands-${n}`);
      const q = await round({ target: 'you', card }); await fits(`question-${n}`);
      // the countdown grows as time runs out: it has to fit at its full size too
      await p.evaluate(() => { document.querySelector('#countdown').style.setProperty('--cd-p', 1); }); await fits(`question-${n}-full-size`);
      // wrong on purpose to see the long explanation too; the lives are put back so that nobody dies here
      await p.evaluate(() => { __proto.fight.life.you = 3; }); await p.tap(`#say button:text-is("${q.labels[(q.right + 1) % q.labels.length]}")`, { force: true }); await prompt(); await fits(`why-${n}`); await p.tap('#say button:text-is("Next")'); await settled();
    }
  }],
};
const names = (process.argv[3] || 'win,die,rules,phone').split(',');
try { for (const k of names) { const [options, walk, door] = parts[k], t = Date.now(); await play(k, options, walk, door); console.log(`${k} passed in ${Math.round((Date.now() - t) / 1000)}s`); } assert.deepEqual(errors, []); console.log('fight check passed'); }
catch (e) { if (errors.length) console.log('page errors:', errors); throw e; }
finally { await browser.close(); server.close(); }

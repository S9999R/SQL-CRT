// Plays the game in a real browser: walk in, learn, practise, die in the test, pass the test.
// Run: node test/room.check.mjs [screenshot-folder] [learn,die,pass,phone]
import assert from 'assert/strict'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const root = path.join(import.meta.dirname, '../prototype'), out = process.argv[2], TYPE = { html: 'text/html', js: 'text/javascript', png: 'image/png', mp3: 'audio/mpeg', glb: 'model/gltf-binary', woff2: 'font/woff2', wasm: 'application/wasm' };
const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('.').pop()] || 'text/html' }); r.end(d); })).listen(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
async function play(name, options, walk, part) {
  const p = await browser.newPage(options); p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(name + ': ' + m.text()));
  const shot = async n => { if (out) await p.screenshot({ path: `${out}/${name}-${n}.png` }); }, is = k => p.evaluate(k => __proto[k], k);
  const says = re => p.waitForFunction(r => new RegExp(r).test(document.querySelector('#say p').textContent), re.source);      // his lines appear letter by letter
  await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction('window.__proto?.ready'); await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => __proto.jake.bent), [347, 359], 'every finger and the thumb bends around the device'); await shot('1-hall');
  assert.equal(await p.isVisible('#computer'), !!options.hasTouch, 'only phones get the computer notice');
  if (options.hasTouch) { await shot('0-notice'); await p.tap('text=Play on phone anyway'); assert.ok(await p.isHidden('#computer')); }
  // walking in: how near the door comes to your eyes, in metres, while it is beside you
  await p.evaluate(() => { window.near = 9; const look = () => { const { door, camera } = __proto, eye = door.worldToLocal(camera.position.clone()); if (eye.x > -0.05 && eye.x < 0.93 && __proto.view === 'hall') near = Math.min(near, Math.abs(eye.z)); requestAnimationFrame(look); }; look(); });
  await p.click('#enter'); assert.match(await p.innerText('#by'), /Mohammed Alrashdi/); assert.ok(await p.isVisible('#by'), 'the name stays on while you play');
  if (walk) { await p.waitForTimeout(900); await shot('2-door'); await p.waitForFunction(() => /Sit down/.test(document.querySelector('#say p').textContent)); await shot('2-sit'); await p.waitForSelector('#menu:not([hidden])'); const near = await p.evaluate(() => window.near); assert.ok(near > 0.25 && near < 2, `the door never goes through you: ${near}`); }
  await p.waitForSelector('#menu:not([hidden])', { timeout: 30000 }); assert.equal(await is('view'), 'seat'); await p.waitForTimeout(400); await shot('3-menu');
  await p.click('summary:has-text("Chapter 7")'); await p.click('summary:has-text("Chapter 6")');
  assert.equal(await p.locator('details[open]').count(), 1, 'opening a chapter closes the other one'); await shot('4-open');
  await p.click('summary:has-text("Chapter 6")'); assert.equal(await p.locator('details[open]').count(), 0, 'clicking the arrow again closes it');
  await p.click('summary:has-text("Chapter 6")'); assert.ok(await p.isDisabled('details[open] button:has-text("Test")'), 'the test is locked at first');
  const testRow = 'details[open] button:has-text("Test")', code = async (c, line) => {      // typed on the computer, with a level open
    await p.click('details[open] li button'); await p.evaluate(() => __proto.go('screen')); await p.keyboard.type(c); await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => __proto.term.notes.join(' ')), line); await p.waitForTimeout(600); await shot('4-code'); await p.evaluate(() => __proto.lesson.leave()); await p.click('#levels'); };
  assert.equal(await p.locator('#menu input').count(), 0, 'nothing in the menu tells about codes'); await code('nope', ''); assert.ok(await p.isDisabled(testRow), 'a wrong code opens nothing'); await code('opentests', 'ALL TESTS ARE OPEN.'); assert.ok(await p.isEnabled(testRow), 'the code opens the test'); assert.ok(await p.isDisabled('.secret button'), 'but not the boss fight');
  await p.click(testRow); await p.waitForSelector('#say:not([hidden]) >> text=Next'); assert.equal(await p.evaluate(() => __proto.lesson.mode), 'test'); await p.evaluate(() => __proto.lesson.leave()); await p.click('#levels');
  await code('opentests;', 'THE TESTS ARE LOCKED AGAIN.'); assert.ok(await p.isDisabled(testRow), 'the code again locks it');
  const { width: W, height: H } = p.viewportSize(), press = async (...v) => { const [x, y] = await p.evaluate(v => __proto.where(...v), v); await p.mouse.click(x * W, y * H); await p.waitForTimeout(500); };
  const view = v => p.waitForFunction(v => __proto.view === v && !__proto.lesson.busy, v, { timeout: 20000 }), log = () => p.evaluate(() => __proto.term.notes.join(' '));
  const answer = async sql => { await p.evaluate(s => { __proto.term.edit(s, s.length); }, sql); await p.keyboard.press('Enter'); await p.waitForFunction(() => /WRONG|CORRECT|stuck/.test(__proto.term.notes.join(' ')), null, { timeout: 30000 }); };
  const right = 'CREATE TABLE DEPT_LOCATIONS (Dnumber INT NOT NULL, Dlocation VARCHAR(15) NOT NULL);';
  if (part === 'learn') {
    await p.click('text=1. Create a table'); assert.ok(await p.isHidden('#menu')); await p.waitForTimeout(1500); assert.match(await p.evaluate(() => __proto.term.log[0]), /^\* EXAMPLE/, 'the example is marked'); await p.evaluate(() => __proto.go('screen')); await p.waitForTimeout(900); await shot('5-explain'); await p.evaluate(() => __proto.lesson.explain());
    // looking at the screen, or into the menu, does not lose what Jake was saying
    await p.click('text=Next'); const second = await p.evaluate(() => __proto.lesson.level.explain[1]), stays = async why => { assert.equal(await is('view'), 'seat', why); assert.ok(await p.isVisible('#say >> text=Next'), why); assert.equal(await p.textContent('#say p'), second, why); };
    await p.waitForTimeout(700); await press(0, 1.1, -0.49); assert.equal(await is('view'), 'screen'); assert.ok(await p.isHidden('#say')); await p.waitForTimeout(700); await press(0, 1.1, -0.49); await stays('leaning back'); await shot('5-back');
    await p.evaluate(() => __proto.go('screen')); await p.keyboard.press('Escape'); await stays('Escape'); await p.click('#levels'); await p.click('#levels'); await stays('closing the menu');
    await p.waitForTimeout(900); await press(0.86, 1.3, -1.0); await says(/What do you need/); await p.click('text=Go on'); await stays('Go on'); await p.waitForTimeout(700);
    await p.click('text=Next'); await p.click('text=Try it'); await p.click('text=To the screen'); await p.waitForTimeout(700); assert.equal(await is('view'), 'screen');
    assert.ok(await p.evaluate(async () => { const { sound } = __proto, a = sound.ctx.createAnalyser(), d = new Float32Array(2048); sound.humLevel.connect(a); await new Promise(r => setTimeout(r, 300)); a.getFloatTimeDomainData(d); sound.humLevel.disconnect(a); return sound.lamp.buffer?.duration > 12 && d.some(v => Math.abs(v) > 0.0005); }), 'the light hums');
    const sounds = []; for (let i = 0; i < 4; i++) { await p.waitForTimeout(300); sounds.push(await p.evaluate(() => `${document.getElementById('mute').textContent} ${__proto.sound.out.gain.value.toFixed(2)}`)); await p.click('#mute'); }
    assert.deepEqual(sounds, ['Sound: normal 0.90', 'Sound: low 0.45', 'Sound: mute 0.00', 'Sound: normal 0.90'], 'the sound button goes round'); await p.click('#mute'); await p.click('#mute');
    const motion = () => p.evaluate(() => [__proto.motion, document.getElementById('motion').textContent]), change = () => options.hasTouch ? p.tap('#motion') : p.click('#motion');
    assert.deepEqual(await motion(), [24, 'Motion: retro'], 'the game starts in 24 steps a second'); await change(); assert.deepEqual(await motion(), [1000, 'Motion: smooth']); assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('sql-crt')).smooth), 'the choice is kept');
    await p.keyboard.type(' '); assert.equal(await p.evaluate(() => __proto.term.text), ' ', 'you can type on after pressing it'); await p.keyboard.press('Backspace'); await shot('5-motion'); await change(); assert.deepEqual(await motion(), [24, 'Motion: retro'], 'and back');
    await press(0, 1.1, -0.49); assert.equal(await is('view'), 'seat', 'pressing the screen again leans back'); await press(0, 1.1, -0.49); assert.equal(await is('view'), 'screen', 'pressing the screen focuses it');
    await p.keyboard.type('create table x'); await p.keyboard.press('Enter'); await p.keyboard.type('(a int);'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => /WRONG/.test(__proto.term.notes.join(' ')), null, { timeout: 30000 }); assert.match(await log(), /no table called/); assert.equal(await is('view'), 'screen', 'no shock in practice'); await shot('6-wrong');
    await p.keyboard.press('Escape'); assert.equal(await is('view'), 'seat'); await press(0.86, 1.3, -1.0); assert.equal(await is('view'), 'jake'); await p.click('text=Hint'); await says(/^Put a comma/); await shot('7-hint');
    await p.click('text=To the screen'); await p.evaluate(() => { __proto.term.note(''); }); await answer(right.replace('15) NOT NULL', '15)'));
    assert.match(await log(), /Dlocation can still be empty/); assert.equal(await p.evaluate(() => __proto.term.text), right.replace('15) NOT NULL', '15)'), 'the command stays after a mistake'); await shot('7-fix');
    await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); if (options.hasTouch) { await p.tap('[value=ArrowLeft]'); await p.tap('[value=ArrowRight]'); }
    await p.keyboard.type(' NOT NULL wrong word '); await p.keyboard.press('Control+Backspace'); assert.match(await p.evaluate(() => __proto.term.text), /NULL wrong \);$/, 'Ctrl+Backspace deletes one word');
    for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Control+Delete'); assert.match(await p.evaluate(() => __proto.term.text), /NULL \);$/, 'Ctrl+Delete deletes the next word'); await p.keyboard.press('Delete'); assert.equal(await p.evaluate(() => __proto.term.text), right); await p.keyboard.press('Enter'); await p.waitForFunction(() => /CORRECT/.test(__proto.term.notes.join(' '))); await view('seat'); await says(/Next: Keys and rules/); await shot('8-next');
    await p.click('#say >> text=Levels'); assert.match(await p.textContent('button:has-text("1. Create a table")'), /Done/); await p.reload(); await p.waitForFunction('window.__proto?.ready'); assert.deepEqual(await p.evaluate(() => __proto.lesson.saved.done), { 'Chapter 6': [0] }, 'progress is saved');
  } else {
    await p.click('details[open] button:has-text("2. Keys")'); await p.evaluate(() => { const { lesson } = __proto; lesson.saved.done['Chapter 6'] = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; lesson.i = 1; lesson.finish(); });
    await says(/Now I test you/); await p.click('#say >> text=Take the test'); await p.waitForTimeout(1000); await shot('9-pocket'); await p.waitForSelector('#say:not([hidden]) >> text=Next', { timeout: 20000 }); await p.waitForTimeout(1800); await shot('9-device');
    await p.click('text=Next'); await p.click('text=Start the test');
    for (const c of ['drop jake', 'opentests;']) { await p.waitForFunction(() => __proto.view === 'screen' && !__proto.term.busy); await p.keyboard.type(c); await p.keyboard.press('Enter'); await p.waitForTimeout(1300); assert.deepEqual(await p.evaluate(() => [__proto.term.notes.join(' '), __proto.term.text, __proto.lesson.strikes, __proto.view, !!__proto.lesson.saved.secret, !!__proto.lesson.saved.open]), ['NOT IN THE TEST.', '', 0, 'screen', false, false], 'a code in the test does nothing and is no mistake'); }
    const tasks = await p.evaluate(() => __proto.lesson.questions.map(t => t.answer + (t.kind ? '' : ';')));
    // the red eye comes with the second mistake, the wave with the third
    const miss = async n => { await answer('SELECT 1;'); await p.waitForFunction(n => { const { jake, lesson, view } = __proto; return view === 'jake' && lesson.strikes === n && (n > 1 || jake.pressed > 0) && jake.glow === +(n > 1) && jake.wave === +(n > 2); }, n); if (n > 1) await shot(n > 2 ? '12-wave' : '11-eye'); if (n === 1) { await p.waitForTimeout(230); await shot('10-shock'); } };
    for (const n of part === 'die' ? [1, 2] : [1]) { await miss(n); await p.click('text=To the screen', { timeout: 20000 }); assert.equal(await p.evaluate(() => __proto.lesson.strikes), n); assert.equal(await p.evaluate(() => __proto.term.text), 'SELECT 1;', 'the command survives a shock'); await p.evaluate(() => { __proto.term.note(''); }); }
    if (part === 'die') {
      await p.waitForTimeout(600); await shot('11-screen'); await p.evaluate(() => { const { jake, lesson: { ui } } = __proto, { zap, die } = ui; window.waves = []; ui.zap = s => { waves.push(jake.waves); zap(s); }; ui.die = () => { waves.push(jake.waves); die(); }; }); await miss(3); await p.waitForSelector('#dead[open]', { timeout: 20000 }); await p.waitForTimeout(300); await shot('13-dead'); const [zap, end] = await p.evaluate(() => window.waves); assert.ok(zap >= 1.9 && zap < 3 && end >= 4 && end < 6, `shock starts on wave 3 and ends on wave 5: ${zap}, ${end}`);
      await p.click('text=Take the test again'); assert.deepEqual(await p.evaluate(() => [__proto.lesson.strikes, __proto.lesson.q, __proto.view]), [0, 0, 'screen']); assert.ok(await p.evaluate(() => !__proto.jake.lit && !__proto.jake.bye));
    } else {
      for (let i = 0; i < tasks.length; i++) { await p.waitForFunction(i => __proto.lesson.q === i && !__proto.lesson.busy, i, { timeout: 20000 }); await answer(tasks[i]); }
      await p.waitForFunction(() => /You lived/.test(document.querySelector('#say p').textContent), null, { timeout: 20000 }); await shot('13-passed'); await p.click('#say >> text=Levels'); assert.match(await p.textContent('details:has-text("Chapter 6") li:last-child button'), /Passed/);
    }
  }
  await p.close();
}
const desktop = { viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' }, phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' };
const parts = { learn: ['desktop', desktop, true, 'learn'], die: ['desktop', desktop, false, 'die'], pass: ['phone', phone, false, 'pass'], phone: ['phone', phone, false, 'learn'] };
// A missing file, a crashed graphics card or no 3D at all: the page says so and never shows the title over a black room
async function broken() {
  for (const f of fs.readdirSync(root, { recursive: true, withFileTypes: true })) if (f.isFile()) assert.match(f.name, /\.(html|js|json|png|mp3|woff2|wasm|md)$|LICENSE$/, 'visitors of a shared page do not get this kind of file: ' + f.name);
  const port = server.address().port, open = async (before, after, words) => {
    const p = await browser.newPage(); await before(p); await p.goto(`http://127.0.0.1:${port}/`); await after(p); await p.waitForFunction(w => document.querySelector('#load')?.textContent.includes(w), words, { timeout: 40000 }); assert.ok(await p.isVisible('text=Try again')); return p; };
  for (const file of ['room.json', 'desk_lamp.png']) { const p = await open(p => p.route('**/' + file, r => r.fulfill({ status: 403 })), async () => {}, 'Could not load ' + file); assert.ok(await p.isHidden('#title')); await p.unroute('**/' + file); await p.click('text=Try again'); await p.waitForFunction('window.__proto?.ready'); await p.close(); }
  await (await open(async () => {}, async p => { await p.waitForFunction('window.__proto?.ready'); await p.evaluate(() => document.querySelector('#view').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); }, 'graphics stopped')).close();
  await (await open(p => p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }), async () => {}, 'cannot show 3D')).close();
}
try { for (const k of (process.argv[3] || 'learn,die,pass,phone,broken').split(',')) await (k === 'broken' ? broken() : play(...parts[k])); assert.deepEqual(errors, []); console.log('room check passed'); }
finally { await browser.close(); server.close(); }

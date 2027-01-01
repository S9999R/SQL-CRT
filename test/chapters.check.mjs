// Plays whole chapters in a real browser: every sub-level, then the chapter test with one mistake and its shock.
// Run: node test/chapters.check.mjs [screenshot-folder or ""] [6,7,8,9,14] [phone]
import assert from 'assert/strict'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
import { CHAPTERS } from '../prototype/levels.js';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const root = path.join(import.meta.dirname, '../prototype'), [, , out, which, phone] = process.argv, TYPE = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', mp3: 'audio/mpeg', glb: 'model/gltf-binary', woff2: 'font/woff2', wasm: 'application/wasm' };
const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('.').pop()] || 'text/html' }); r.end(d); })).listen(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [], pages = [];
async function play(chapter) {
  const p = await browser.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' } : { viewport: { width: 1000, height: 600 }, reducedMotion: 'reduce' }), n = chapter.name.split(' ')[1]; p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push(`${n}: ${e.message}`)); p.on('console', m => m.type() === 'error' && errors.push(`${n}: ${m.text()}`));
  const shot = async name => { if (out) await p.screenshot({ path: `${out}/${n}-${name}.png` }); }, term = f => p.evaluate(f);
  pages.push(p);
  await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction('window.__proto?.ready'); if (phone) await p.tap('text=Play on phone anyway'); await p.click('#enter'); await p.waitForSelector('#menu:not([hidden])');
  await p.click(`summary:has-text("${chapter.name}")`); const rows = p.locator('details[open] li button'); assert.equal(await rows.count(), chapter.levels.length + 1); assert.ok(await rows.last().isDisabled(), 'the test is locked at first');
  // write an answer the way a player does: letters on the keyboard, symbols with the bar for the first one and pasted in after that
  const write = async (task, text, bar) => {
    await p.waitForFunction(ask => __proto.lesson.task?.ask === ask && !__proto.lesson.busy && !__proto.term.busy && !__proto.term.text, task.ask); assert.equal(await p.locator('#symbols').isVisible(), task.kind === 'algebra', 'symbol buttons only for algebra');
    if (bar && /^π /.test(text)) { await p.click('#symbols button[aria-label=pi]'); text = text.slice(2); }
    await p.evaluate(t => __proto.term.type(t), text.slice(0, -1)); await p.keyboard.type(text.slice(-1)); if (task.kind !== 'pick') await p.keyboard.type(';');
  };
  const enter = async want => { await p.keyboard.press('Enter'); await p.waitForFunction(() => /^(CORRECT|WRONG|Not|The computer)/.test(__proto.term.notes.join(' '))); const note = await term(() => __proto.term.notes.join(' ')); assert.match(note, want); return note; };
  // press the top of the monitor, which his box never covers, to lean in or back
  const monitor = async to => { await p.waitForTimeout(120); const { width, height } = p.viewportSize(), [x, y] = await p.evaluate(() => __proto.where(0, 1.2, -0.49)); await (phone ? p.touchscreen.tap(x * width, y * height) : p.mouse.click(x * width, y * height)); await p.waitForFunction(v => __proto.view === v, to); };
  let first = true, seen = 0;
  for (const [i, l] of chapter.levels.entries()) {
    if (!i) await rows.first().click(); else { await p.waitForFunction(name => document.querySelector('#say p').textContent.includes(name), `Next: ${l.name}.`); await p.click('#say button:text-is("Next")'); }
    await p.waitForFunction(i => __proto.lesson.i === i && __proto.lesson.mode === 'explain', i);
    for (const [k, page] of l.explain.entries()) {
      await p.waitForFunction(t => document.querySelector('#say p').textContent === t, page); const box = await p.locator('#say').boundingBox(), view = p.viewportSize(); assert.ok(box.y > view.height * 0.35 && box.y + box.height <= view.height, `Jake's words fit: ${page}`);
      if (!k) await shot(`${i + 1}-explain`); const example = await term(() => __proto.term.log.join());
      await monitor('screen'); assert.ok(await p.isHidden('#say')); await monitor('seat'); assert.deepEqual(await p.evaluate(() => [document.querySelector('#say').hidden, document.querySelector('#say p').textContent, __proto.term.log.join()]), [false, page, example], 'after a look at the example Jake still says: ' + page); seen++;
      await p.click(k < l.explain.length - 1 ? '#say button:text-is("Next")' : '#say button:text-is("Try it")');
    }
    for (const [k, t] of l.practice.entries()) { if (first && await p.isVisible('#say button:text-is("To the screen")')) await p.click('#say button:text-is("To the screen")'); await write(t, t.answer, first); await p.waitForTimeout(150); if (!k) await shot(`${i + 1}-task`); await enter(/^CORRECT/); first = false; }
  }
  await p.waitForFunction(() => /Now I test you/.test(document.querySelector('#say p').textContent)); await p.click('#say button:text-is("Take the test")'); await p.waitForSelector('#say:not([hidden]) button:text-is("Next")'); await p.click('#say button:text-is("Next")'); await p.click('#say button:text-is("Start the test")');
  const tasks = chapter.levels.flatMap(l => l.test); assert.equal(await term(() => __proto.lesson.questions.length), tasks.length);
  for (const [i, t] of tasks.entries()) {
    if (!i) {
      await write(t, t.kind === 'pick' ? (t.answer === 'A' ? 'B' : 'A') : 'SELECT 1'); await enter(/^WRONG/); await p.waitForFunction(() => __proto.lesson.strikes === 1 && __proto.jake.pressed > 0); await p.click('#say button:text-is("To the screen")'); await p.evaluate(() => { __proto.term.edit('', 0); __proto.term.note(''); });
    }
    await write(t, t.answer); await p.waitForTimeout(150); if (i < 2) await shot(`test-${i + 1}`); await enter(/^CORRECT/);
  }
  const boss = n === '14'; await p.waitForFunction(boss => boss ? __proto.fight.on && __proto.fight.inside : /You lived/.test(document.querySelector('#say p').textContent), boss); assert.ok(await p.evaluate(c => __proto.lesson.saved.passed.includes(c), chapter.name)); await p.click(boss ? '#levels' : '#say button:text-is("Levels")'); assert.match(await p.locator('#menu details').last().textContent(), boss ? /^Boss fight.*Ready/ : /^Boss fight.*Locked/); assert.match(await rows.last().textContent(), /Passed/); await shot('passed'); await p.close();
  console.log(`${chapter.name}: ${chapter.levels.length} sub-levels, ${seen} pages from Jake, ${tasks.length} test questions, passed`);
}
try { for (const n of (which || '6,7,8,9,14').split(',')) await play(CHAPTERS.find(c => c.name === 'Chapter ' + n)); assert.deepEqual(errors, []); }
catch (e) { const p = pages.at(-1); if (!p.isClosed()) console.log(await p.evaluate(() => JSON.stringify({ mode: __proto.lesson.mode, i: __proto.lesson.i, busy: __proto.lesson.busy, task: __proto.lesson.task?.ask, jake: document.querySelector('#say p').textContent, typed: __proto.term.text, notes: __proto.term.notes }))); throw e; }
finally { await browser.close(); server.close(); }

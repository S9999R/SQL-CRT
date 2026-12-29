// Plays the room prototype in a real browser: walk in, pick a level, type, ask Jake. Run: node test/room.check.mjs [screenshot-folder]
import assert from 'assert/strict'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const root = path.join(import.meta.dirname, '../prototype'), out = process.argv[2], TYPE = { html: 'text/html', js: 'text/javascript', png: 'image/png', glb: 'model/gltf-binary', woff2: 'font/woff2' };
const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('.').pop()] || 'text/html' }); r.end(d); })).listen(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
async function play(name, options, walk) {
  const p = await browser.newPage(options); p.on('pageerror', e => errors.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && errors.push(name + ': ' + m.text()));
  const shot = async n => { if (out) await p.screenshot({ path: `${out}/${name}-${n}.png` }); }, is = k => p.evaluate(k => __proto[k], k), line = () => p.evaluate(() => __proto.term.line), said = () => p.textContent('#say p');
  await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction('window.__proto?.ready'); await p.waitForTimeout(300); await shot('1-hall');
  assert.equal(await p.isVisible('#computer'), !!options.hasTouch, 'only phones get the computer notice');
  if (options.hasTouch) { await shot('0-notice'); await p.tap('text=Play on phone anyway'); assert.ok(await p.isHidden('#computer')); }
  await p.click('#enter');
  if (walk) { await p.waitForTimeout(900); await shot('2-door'); await p.waitForFunction(() => /Sit down/.test(document.querySelector('#say p').textContent)); await shot('2-sit'); }
  await p.waitForSelector('#menu:not([hidden])', { timeout: 30000 }); assert.equal(await is('view'), 'seat'); await p.waitForTimeout(400); await shot('3-menu');
  await p.click('summary:has-text("Chapter 7")'); await p.click('summary:has-text("Chapter 6")');
  assert.equal(await p.locator('details[open]').count(), 1, 'opening a chapter closes the other one'); await shot('4-open');
  await p.click('summary:has-text("Chapter 6")'); assert.equal(await p.locator('details[open]').count(), 0, 'clicking the arrow again closes it');
  await p.click('summary:has-text("Chapter 6")'); await p.click('text=1. Create a table'); assert.ok(await p.isHidden('#menu')); await p.waitForTimeout(1500); await shot('5-explain');
  await p.click('text=Next'); await p.click('text=Next'); await p.click('text=Got it'); assert.ok(await p.isHidden('#say'));
  const { width: W, height: H } = p.viewportSize(), at = async (x, y, z) => p.evaluate(v => __proto.where(...v), [x, y, z]), press = async (...v) => { const [x, y] = await at(...v); await p.mouse.click(x * W, y * H); await p.waitForTimeout(500); };
  await press(0, 1.1, -0.49); assert.equal(await is('view'), 'screen', 'pressing the screen focuses it');
  await p.keyboard.type('select 1;'); assert.equal(await line(), 'select 1;'); await shot('6-screen');
  await press(0, 1.1, -0.49); assert.equal(await is('view'), 'seat', 'pressing it again leans back');
  await press(0.86, 1.3, -1.0); assert.equal(await is('view'), 'jake'); await p.click('text=Hint'); await p.waitForTimeout(900); assert.match(await said(), /^Put a comma/); await shot('7-hint');
  await press(0.86, 1.4, -1.0); assert.equal(await is('view'), 'seat', 'pressing Jake again turns away');
  await p.keyboard.type('x'); assert.equal(await is('view'), 'screen', 'typing leans in'); await p.keyboard.press('Escape'); assert.equal(await is('view'), 'seat');
  await p.close();
}
try { await play('desktop', { viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' }, true); await play('phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, false); assert.deepEqual(errors, []); console.log('room check passed'); }
finally { await browser.close(); server.close(); }

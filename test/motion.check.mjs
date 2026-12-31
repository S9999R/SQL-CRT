// The room moves 24 times a second and the computer 60: feeds the game a steady 60 frames a second and counts what changes.
// Run: node test/motion.check.mjs
import assert from 'assert/strict'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { createRequire } from 'module';
let playwright; try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const root = path.join(import.meta.dirname, '../prototype'), TYPE = { html: 'text/html', js: 'text/javascript', png: 'image/png', glb: 'model/gltf-binary', woff2: 'font/woff2', wasm: 'application/wasm' };
const server = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('.').pop()] || 'text/html' }); r.end(d); })).listen(0);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await browser.newPage({ viewport: { width: 320, height: 240 } });
await p.addInitScript(() => { let cb, ms = 0; window.requestAnimationFrame = f => { cb = f; return 1; }; window.tick = () => { const f = cb; ms += 1000 / 60; f(ms); }; });
await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction('window.__proto?.ready', null, { polling: 100 });
const count = (seconds, before = '') => p.evaluate(([seconds, before]) => {      // how often each thing changes in a second
  eval(before); const n = { jake: 0, player: 0 }; let was;
  for (let i = 0; i < seconds * 60; i++) {
    tick(); const s = { jake: __proto.jake.b.head.o.quaternion.toArray().join(), player: __proto.where(0.3, 1, -1).join() };
    for (const k in n) if (was && s[k] !== was[k]) n[k]++; was = s;
  }
  for (const k in n) n[k] = Math.round(n[k] / seconds * 10) / 10; return n;
}, [seconds, before]);
const near = (n, want, what) => assert.ok(Math.abs(n - want) <= 1.5, `${what}: ${n} a second, not ${want}`);
await p.evaluate(() => document.getElementById('enter').click());
let n = await count(4, 'for (let i = 0; i < 60; i++) tick()'); near(n.jake, 24, 'Jake while you walk in'); assert.ok(n.player > 15 && n.player <= 25, 'walking in: ' + n.player);
await p.evaluate(() => { for (let i = 0; i < 180; i++) tick(); }); assert.equal(await p.evaluate(() => __proto.view), 'seat', 'you sit down');
n = await count(1, '__proto.go("jake")'); near(n.jake, 24, 'Jake'); near(n.player, 24, 'turning to Jake');
n = await count(0.5, '__proto.go("screen")'); near(n.player, 24, 'leaning in');
await p.evaluate(() => { for (let i = 0; i < 120; i++) tick(); });
assert.ok(await p.evaluate(() => { const k = __proto.keys.KeyA, y = []; k.held = true; for (let i = 0; i < 3; i++) { tick(); y.push(k.down); } return y[0] > 0 && y[1] > y[0] && y[2] > y[1]; }), 'a key moves on every frame'); n = await count(1); near(n.jake, 24, 'Jake beside the screen');
n = await count(1, '__proto.motion = 1000; __proto.go("jake")'); near(n.jake, 59, 'smooth Jake'); near(n.player, 59, 'smooth turning');
const words = await p.evaluate(() => { __proto.motion = 24; const box = document.querySelector('#say p'), seen = []; __proto.lesson.ui.say('x'.repeat(200), {}); for (let i = 0; i < 60; i++) { tick(); seen.push(box.textContent.length); } return seen; }), grew = words.filter((n, i) => i && n !== words[i - 1]);
near(grew.length, 24, 'Jake\'s words'); near(words.at(-1), 24, 'one letter a step');
await browser.close(); server.close(); console.log('motion check passed');

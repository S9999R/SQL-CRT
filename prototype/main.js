import * as THREE from 'three';
import { model } from './bytes.js';
import { Sound } from './sound.js';
import { Terminal } from './terminal.js';
import { Jake } from './man.js';
import { CHAPTERS } from './levels.js';
import { SYMBOLS } from './algebra.js';
import { Lesson } from './lesson.js';
import { Fight } from './fight.js';

const $ = id => document.getElementById(id), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(hover:none) and (pointer:coarse)').matches;
const sound = new Sound(phone), term = new Terminal();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- where the player can be (metres; y up, -z is towards the back wall)
const SCREEN = V(0, 1.105, -0.49), CHAIR = V(0, 0.5, 0.72);
const VIEWS = {
  hall: { pos: V(0, 1.62, 3.55), at: V(0, 1.45, 0), fov: 50, wide: 34 },
  seat: { pos: V(0.06, 1.34, 0.72), at: V(0.22, 1.115, -0.6), fov: 55, wide: 54 },
  screen: { pos: V(0, 1.16, 0.02), at: V(0, 1.078, -0.5), fov: 38, wide: 36 },
  jake: { pos: V(0.44, 1.46, 0.22), at: V(0.84, 1.50, -1.0), fov: 46, wide: 36 },
};
const ROWS = 324;                                               // how many pixels tall the room is drawn
let view = 'hall';

// ---- renderer: the room is drawn small and scaled up; only the glass is drawn sharp, so its text stays readable
// Something is wrong for good: say what, over everything, instead of a dark room with a title
function stuck(text) {
  const box = $('load') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'load' })), b = document.createElement('button'); box.setAttribute('role', 'alert'); b.textContent = 'Try again'; b.onclick = () => location.reload();
  box.replaceChildren(text, b); b.focus();
}
if (!document.createElement('canvas').getContext('webgl2')) { stuck('This browser cannot show 3D. Turn on graphics acceleration in its settings, or try another browser.'); throw new Error('no WebGL 2'); }
canvas.addEventListener('webglcontextlost', () => stuck('The graphics stopped. This device may be low on memory: close other tabs.'));
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.03, 30);
const low = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const light = { lamp: { value: 1.25 }, crt: { value: 1.7 } };

const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { t: { value: low.texture }, size: { value: new THREE.Vector2() }, zap: { value: 0 }, hurt: { value: 0 }, tint: { value: new THREE.Color(.16, .24, .34) }, on: { value: 1 } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 size; uniform float zap,hurt,on; uniform vec3 tint;
    float bayer(vec2 p){ p=floor(mod(p,4.)); vec2 a=mod(p,2.), b=floor(p/2.); 
      float x=mod(a.x+a.y,2.)*2.+a.y, y=mod(b.x+b.y,2.)*2.+b.y; return (x*4.+y+.5)/16.; }
    void main(){ vec3 c=texture2D(t,u).rgb; c+=tint*zap*(.35+c*3.); c=c/(1.+c*.22);
      vec2 d=u-.5; c*=1.-dot(d,d)*.9; c=mix(c,vec3(.16,.006,.004),hurt*min(1.,.10+dot(d,d)*2.4))*on;
      c=pow(max(c,0.),vec3(1./2.2)); c=floor(c*40.+bayer(u*size))/40.;       // few colours, dithered
      gl_FragColor=vec4(c,1.); }`,
}));
post.frustumCulled = false; const postScene = new THREE.Scene(); postScene.add(post); const flat = new THREE.Camera();

const glassTex = new THREE.CanvasTexture(term.canvas); glassTex.flipY = false; glassTex.generateMipmaps = true; glassTex.minFilter = THREE.LinearMipmapLinearFilter; glassTex.anisotropy = 4;
const glass = new THREE.ShaderMaterial({
  uniforms: { t: { value: glassTex }, sharp: { value: 0 }, time: { value: 0 }, power: { value: 1 } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float sharp,time,power;
    void main(){ vec2 d=u-.5; float ink=texture2D(t,u).r;
      float glow=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; glow+=texture2D(t,u+vec2(cos(a),sin(a))*.007).r; } glow/=8.;
      float edge=smoothstep(.0,.05,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));
      float line=.90+.10*sin(u.y*480.*3.14159), roll=.012*smoothstep(.94,1.,fract(u.y+time*.13));
      vec3 c=vec3(.030,.075,.048)*(1.25-dot(d,d)*1.6)+roll;
      c+=vec3(.55,1.,.68)*(ink*.92+glow*.22)*line; c*=power*mix(.55,1.,edge);
      if(sharp<.5) c=pow(c,vec3(2.2))*1.15;
      gl_FragColor=vec4(c,1.); }`,
});

function bakedMaterial(name) {                                  // two baked light layers, mixed live
  const load = p => { const t = textures.load(`assets/${name}_${p}.png`); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  const m = new THREE.MeshBasicMaterial({ map: load('lamp') }), crt = load('crt');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tCrt: { value: crt }, kLamp: light.lamp, kCrt: light.crt });
    s.fragmentShader = 'uniform sampler2D tCrt; uniform float kLamp,kCrt;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = texture2D(map,vMapUv).rgb*kLamp + texture2D(tCrt,vMapUv).rgb*kCrt;');
  };
  return m;
}
const manager = new THREE.LoadingManager(), textures = new THREE.TextureLoader(manager);
manager.onProgress = (_, a, b) => { $('load').textContent = `Loading the room... ${a} of ${b}`; };
const lost = new Set(); manager.onError = url => { lost.add(url.split('/').pop()); };      // three.js calls onLoad also when files are missing

const keys = {}, hidden = new THREE.MeshBasicMaterial({ colorWrite: false }); let jake, glassMesh, door, ready = false;
model('assets/room.json', manager, g => {
  const mats = {}; scene.add(g.scene);
  g.scene.traverse(o => {
    if (!o.isMesh) return; o.frustumCulled = !o.isSkinnedMesh;
    if (o.name === 'Screen') { glassMesh = o; o.material = glass; return; }
    if (o.name === 'Door') door = o;
    const n = o.material.name; o.material = mats[n] ||= bakedMaterial(n);
    if (o.name.startsWith('Key_')) keys[o.name.slice(4)] = { o, y: o.position.clone(), down: 0, held: false, n: V(0, 1, 0).applyQuaternion(o.quaternion) };
  });
  jake = new Jake(g.scene);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2) })); bulb.position.set(0.22, 2.115, -0.45); scene.add(bulb);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.0, 1.35, 24, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: light.lamp },
    vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec2 u; varying vec3 n,v; uniform float k; void main(){ float f=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(1.,.74,.44)*k*.030*u.y*u.y*f*f,1.); }',
  })); cone.position.set(0.22, 1.40, -0.45); cone.userData.fx = true; scene.add(cone);
}).catch(e => console.warn(e));      // the manager knows, and the page says so
manager.onLoad = async () => { if (lost.size) return stuck(`Could not load ${[...lost].slice(0, 3).join(', ')}. Check your connection.`); try { await Promise.all([document.fonts.load('32px VT323'), document.fonts.load('32px Symbols', 'σ')]); } catch { /* falls back to monospace */ } term.dirty = true; ready = true; $('load').remove(); $('title').hidden = $('enter').hidden = false; $('enter').focus(); if (phone) $('computer').showModal(); };

// ---- typing: real keys, taps on the 3D keys, and phone keyboards all end up here
const CODE = { ' ': 'Space', '-': 'Minus', '_': 'Minus', '=': 'Equal', '+': 'Equal', ',': 'Comma', '<': 'Comma', '.': 'Period', '>': 'Period', '/': 'Slash', '?': 'Slash', ';': 'Semicolon', ':': 'Semicolon', "'": 'Quote', '"': 'Quote', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', '`': 'Backquote', '!': 'Digit1', '@': 'Digit2', '#': 'Digit3', '$': 'Digit4', '%': 'Digit5', '^': 'Digit6', '&': 'Digit7', '*': 'Digit8', '(': 'Digit9', ')': 'Digit0' };
const codeOf = c => CODE[c] || (/[0-9]/.test(c) ? 'Digit' + c : /[a-z]/i.test(c) ? 'Key' + c.toUpperCase() : 'KeyX');
const charOf = Object.fromEntries(Object.entries(CODE).filter(([c]) => !'_+<>?:"!@#$%^&*()'.includes(c)).map(([c, k]) => [k, c]));
const pan = code => keys[code] ? THREE.MathUtils.clamp((keys[code].y.x + 0.1) * 2.2, -0.6, 0.6) : 0;
function press(code) { sound.start(); const k = keys[code]; if (k) k.held = true; sound.key(code, false, pan(code)); }
function release(code) { const k = keys[code]; if (k) k.held = false; sound.key(code, true, pan(code)); }
function tap(code) { press(code); setTimeout(() => release(code), 85); }
const EDIT = /^(Arrow(Left|Right|Up|Down)|Home|End|Delete)$/;
function act(code, ch, word) { if (word) term.wipe(code === 'Delete'); else if (code === 'Backspace') term.back(); else if (code === 'Enter' || code === 'NumpadEnter') term.enter(); else if (EDIT.test(code)) term.move(code); else if (ch) term.type(ch); }

addEventListener('keydown', e => {
  const word = (e.ctrlKey || e.altKey) && !e.metaKey && /^(Backspace|Delete)$/.test(e.code);      // Alt is what a Mac uses
  if ((e.ctrlKey || e.metaKey || e.altKey) && !word || !e.code || e.code === 'Tab') return;
  if (view === 'hall') { if (intro && !e.repeat) skip = true; return; }     // the door button handles its own keys
  if (fight.on) return fight.key(e);
  if (lesson.busy || $('dead').open || $('computer').open) return;
  if (e.code === 'Escape') { if ($('menu').hidden) back(); else if (lesson.mode) { toggleMenu(false); back(); } return; }
  if (!$('menu').hidden || document.activeElement?.matches('button,summary') && /Enter|Space/.test(e.code)) return;
  if (e.key.length === 1 && view !== 'screen') go('screen');    // start typing and you lean in
  if (!e.repeat) press(e.code);                                 // holding a key down only clicks once, like a real one
  act(e.code, e.key.length === 1 ? e.key : '', word);
  if (e.key.length === 1 || /^(Backspace|Enter|NumpadEnter)$/.test(e.code) || EDIT.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { if (keys[e.code]?.held) release(e.code); });
addEventListener('blur', () => { for (const k of Object.values(keys)) k.held = false; });
$('kb').addEventListener('beforeinput', e => {
  if (e.inputType === 'deleteContentBackward') { tap('Backspace'); term.back(); } else if (e.inputType === 'deleteWordBackward') { tap('Backspace'); term.wipe(); } else if (e.inputType === 'insertLineBreak') { tap('Enter'); term.enter(); }
  else for (const c of (e.data || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '--').replace(/–/g, '-')) { if (c >= ' ' && c <= '~') { tap(codeOf(c)); term.type(c); } }
  e.preventDefault();
});
$('kb').addEventListener('input', () => { $('kb').value = ''; });

// ---- looking around
const look = { yaw: 0, pitch: 0 }, ray = new THREE.Raycaster(); let drag = null;
const zone = (what, pos, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.copy(pos); m.name = what; m.updateMatrixWorld(); return m; };
const zones = [zone('screen', V(0, 1.09, -0.70), 0.46, 0.42, 0.42), zone('jake', V(0.86, 1.0, -1.03), 0.62, 1.75, 0.45)];   // simple boxes, never drawn
function under(e) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / canvas.clientHeight * 2), camera);
  return ray.intersectObjects([...zones, ...(view === 'seat' ? Object.values(keys).map(k => k.o) : [])], false)[0]?.object.name;
}
const seated = () => ready && view !== 'hall' && $('menu').hidden && !lesson.busy && !fight.on;
canvas.addEventListener('pointerdown', e => { sound.start(); drag = { x: e.clientX, y: e.clientY, moved: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* already released */ } });
const hand = (e, press) => fight.point(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / canvas.clientHeight * 2, camera, press);      // on the table of the fight
canvas.addEventListener('pointermove', e => {
  if (!drag || fight.on) { canvas.style.cursor = (fight.on ? hand(e) : seated() && under(e)) ? 'pointer' : 'default'; return; }      // in the fight you only choose: the view is fixed
  if (view === 'hall') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  const lim = view === 'seat' ? [1.9, 0.75] : [0.25, 0.2];
  look.yaw = THREE.MathUtils.clamp(look.yaw + dx * 0.0042, -lim[0], lim[0]); look.pitch = THREE.MathUtils.clamp(look.pitch + dy * 0.0035, -lim[1], lim[1]);
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('pointerup', e => {
  const tapped = drag && drag.moved < 8; drag = null; if (!tapped) return;
  if (view === 'hall') { if (intro) skip = true; return; }
  if (fight.on) { hand(e, true); return; }
  if (!seated()) return; const hit = under(e);
  if (hit?.startsWith('Key_')) { const c = hit.slice(4); tap(c); act(c, /^Key[A-Z]$/.test(c) ? c[3] : /^(Digit|Numpad)\d$/.test(c) ? c.slice(-1) : charOf[c] || ''); return; }
  if (hit && hit !== view) go(hit); else back();                // pressing the same thing again leans back
  if (view === 'screen' && e.pointerType !== 'mouse') $('kb').focus();
  if (view === 'jake') lesson.ask();
});

// ---- moving between the chair, the screen and Jake
const click = phone ? 'Tap' : 'Click';
const HINTS = { seat: `${click} the screen to type. ${click} Jake for help.`, screen: phone ? 'Tap the screen again to lean back.' : 'Arrow keys move the cursor. Ctrl+Backspace deletes a word. Click the screen again to lean back.', jake: `${click} Jake again to turn away.` };
const back = () => { go('seat'); lesson.resume(); };
function go(to) {
  view = to; $('move').hidden = !phone || to !== 'screen'; look.yaw = look.pitch = 0; $('hint').textContent = HINTS[to]; quiet();
  if (to !== 'screen') $('kb').blur(); else if (phone) $('kb').focus();
}

// ---- Jake's text box: lines appear letter by letter, then its buttons
let talk = null;
function say(text, buttons, target = SCREEN, whole = false) {      // whole: no letter by letter
  talk = whole ? null : { text, at: now }; $('say').hidden = false; $('say').classList.remove('tip'); $('say').children[1].textContent = whole ? text : '';
  if (target && !whole) jake.gesture(now, Math.min(7, 1.5 + text.length / 28), target);
  $('say').children[2].replaceChildren(...Object.entries(buttons).map(([label, run]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = run; return b; }));
  $('say').querySelector('button')?.focus({ preventScroll: true });
}
function quiet() { talk = null; if ($('say').contains(document.activeElement)) document.activeElement.blur(); $('say').hidden = true; }      // a hidden button must not keep the keys
// ---- level menu
function toggleMenu(open) { if (open) go('seat'); $('menu').hidden = !open; $('hint').hidden = open; $('levels').setAttribute('aria-expanded', open); }
function die(how, again) { sound.silence(true); $('how').textContent = how; $('again').textContent = again; $('dead').showModal(); }
const lesson = new Lesson({ term, sound, jake: () => jake, say, quiet, go, zap, menu: () => toggleMenu(true), die: () => die('Three mistakes. Your sub-levels are still done.', 'Take the test again'), fight: c => fight.start(c), door: toDoor, changed: () => rows.forEach(r => r()) }), rows = [];
const fight = new Fight({ sound, say, quiet, calm, manager: THREE.DefaultLoadingManager, lamp: light.lamp, lives: $('lives'), box: $('say'),
  light: v => { post.material.uniforms.on.value = v; document.body.classList.toggle('out', !v); }, flash: () => { zapped = 1; zapFor = 0.3; post.material.uniforms.tint.value.setRGB(.20, .13, .05); }, hurt: v => { post.material.uniforms.hurt.value = v; }, slam: v => { slam = v; },
  enter: c => { term.load(lesson.saved.passed.includes(c.name) ? [`${c.name.toUpperCase()} TEST`, '-'.repeat(41), 'ALL ANSWERS CORRECT.', 'YOU PASSED.'] : ['SECRET BOSS FIGHT', '-'.repeat(41)], []); go('seat'); $('hint').hidden = true; }, jump: v => { look.yaw = look.pitch = 0; cam.pos.copy(v.pos); cam.at.copy(v.at); },
  leave: () => { cam.pos.copy(VIEWS.jake.pos); cam.at.copy(VIEWS.jake.at); $('hint').hidden = !$('menu').hidden; }, die: () => die('Three bullets. That was your last life.', 'Fight again'),
  won: c => { if (!lesson.saved.beaten.includes(c.name)) lesson.saved.beaten.push(c.name); lesson.save(); $('won').showModal(); } });
function row(list, label, run, state) {                         // state() -> [note, locked, current]
  const li = document.createElement('li'), b = document.createElement('button'), note = document.createElement('small'); b.append(label, note); b.onclick = run; li.append(b); list.append(li);
  rows.push(() => { const [text, locked, current] = state(); note.textContent = text; b.disabled = !!locked; if (current) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
}
for (const c of CHAPTERS) {
  const d = document.createElement('details'), list = document.createElement('ol'); d.name = 'chapter';     // same name: opening one closes the others
  const s = document.createElement('summary'), topic = document.createElement('span'); topic.textContent = c.topic; s.append(c.name, topic); d.append(s, list); $('menu').append(d);
  c.levels.forEach((l, i) => row(list, `${i + 1}. ${l.name || l}`, () => {
    if (!l.show) return say(`${c.name} is not ready yet. Start with Chapter 6.`, { OK: quiet }, null);
    toggleMenu(false); lesson.open(c, i); lesson.save();
  }, () => [!l.show ? 'Soon' : lesson.isDone(c, i) ? 'Done' : '', false, lesson.mode && lesson.level === l]));
  row(list, 'Test', () => { toggleMenu(false); lesson.test(c); }, () => lesson.saved.passed.includes(c.name) ? ['Passed'] : lesson.canTest(c) ? ['Ready'] : [`Locked: finish all ${c.levels.length} first`, true]);
}
const final = CHAPTERS.at(-1), secret = document.createElement('ol'); secret.className = 'secret'; $('menu').append(secret);      // the end of the course, in a red box
row(secret, 'Secret boss fight', () => { toggleMenu(false); lesson.leave(); fight.start(final); }, () => lesson.saved.beaten.includes(final.name) ? ['Won'] : lesson.canFight(final) ? ['Open'] : [`Locked: finish all of ${final.name} and its test`, true]);
lesson.save();
$('levels').onclick = () => { if (fight.on) { fight.stop(); toggleMenu(true); quiet(); return; } if (lesson.busy) return; if ($('menu').hidden) toggleMenu(true); else if (lesson.mode) { toggleMenu(false); back(); } };
// you stand at the door again, as at the start: after the fight is won and its message closed, or after the code that clears everything
function toDoor() {
  fight.stop(); lesson.leave(); term.load([], ['READY.', '']); go('hall'); cam.pos.copy(VIEWS.hall.pos); cam.at.copy(VIEWS.hall.at);
  $('menu').hidden = document.querySelector('nav').hidden = true; $('title').hidden = $('enter').hidden = false; $('enter').focus();
}
$('won').addEventListener('close', toDoor);
$('dead').addEventListener('cancel', e => e.preventDefault());
$('again').onclick = () => { $('dead').close(); sound.silence(false); if (fight.on) fight.start(fight.chapter, true); else lesson.begin(); };
$('giveup').onclick = () => { $('dead').close(); sound.silence(false); fight.stop(); lesson.leave(); toggleMenu(true); quiet(); };
addEventListener('click', () => { if (sound.ctx) sound.start(); });        // a phone pauses sound after a call or an app switch; any tap brings it back
for (const b of $('move').children) { b.onpointerdown = e => e.preventDefault(); b.onclick = () => { tap(b.value); term.move(b.value); }; }      // phone keyboards have no arrows; keep theirs open
for (const [s, word] of Object.entries(SYMBOLS)) { const b = document.createElement('button'); b.textContent = s; b.title = word === 'natural join' ? word : `${word} (or type the word)`; b.setAttribute('aria-label', word); b.onpointerdown = e => e.preventDefault(); b.onclick = () => { if (lesson.busy) return; tap('KeyX'); term.type(s + ' '); }; $('symbols').append(b); }
const VOLUMES = [['normal', 1], ['low', 0.5], ['mute', 0]];       // half is 6 dB less
$('mute').onclick = () => { const [name, volume] = VOLUMES[(VOLUMES.findIndex(v => v[1] === sound.volume) + 1) % VOLUMES.length]; sound.start(); sound.setVolume(volume); $('mute').textContent = 'Sound: ' + name; };

// ---- walking in: [seconds, position, looking at]
const WALK = [[0, VIEWS.hall.pos, VIEWS.hall.at], [0.9, V(0, 1.62, 3.45), V(0, 1.42, 0)], [2.7, V(-0.12, 1.62, 1.45), V(0.25, 1.33, -0.8)], [4.6, V(-0.14, 1.62, 1.38), V(0.45, 1.40, -0.9)], [5.3, V(-0.10, 1.55, 1.05), V(0.2, 0.95, -0.6)], [6.1, VIEWS.seat.pos, VIEWS.seat.at]];
const SHUT = 2.8;                                               // you are inside: the door is shut behind you. It does not swing, because you stand where it would pass
const CUES = [[0, () => sound.open()], ...[1.1, 1.55, 2.0, 2.45].map(t => [t, () => sound.step()]), [SHUT, () => sound.shut()], [3.2, () => say('There you are. Sit down.', {}, CHAIR)], [4.85, () => sound.step()], [5.4, () => sound.sit()]];      // in order of time
let intro = null, skip = false;
$('enter').onclick = () => { sound.start(); $('title').hidden = $('enter').hidden = true; intro = { at: now, cues: [...CUES] }; skip = calm; };
function walk() {
  const t = now - intro.at; while (intro.cues.length && t >= intro.cues[0][0] && !skip) intro.cues.shift()[1]();
  const ease = x => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  door.rotation.y = t < SHUT ? 1.75 * ease((t - 0.25) / 1.3) : 0;
  if (skip || t >= 6.1) {
    intro = null; door.rotation.y = 0; document.querySelector('nav').hidden = false; toggleMenu(true); cam.pos.copy(VIEWS.seat.pos); cam.at.copy(VIEWS.seat.at);
    lesson.warm().catch(() => {});                              // it tries again when the first answer is checked
    say('Pick where you want to start.', {}, null); $('menu').querySelector('summary').focus({ preventScroll: true }); return;
  }
  const i = WALK.findIndex(w => w[0] > t), [t0, p0, a0] = WALK[i - 1], [t1, p1, a1] = WALK[i], k = ease((t - t0) / (t1 - t0));
  cam.pos.lerpVectors(p0, p1, k); cam.at.lerpVectors(a0, a1, k); if (i === 2) cam.pos.y += 0.022 * Math.sin((t - 0.9) * 13.9) * Math.sin(k * Math.PI);
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr); const h = Math.round(visualViewport?.height || innerHeight);      // a phone keyboard shrinks this
  canvas.style.height = h + 'px'; renderer.setSize(innerWidth, h, false);
  const px = Math.max(1, Math.round(canvas.height / ROWS)); low.setSize(Math.ceil(canvas.width / px), Math.ceil(canvas.height / px));
  post.material.uniforms.size.value.set(low.width, low.height); camera.aspect = innerWidth / h;
}
addEventListener('resize', resize); visualViewport?.addEventListener('resize', resize); resize();

const cam = { pos: VIEWS.hall.pos.clone(), at: VIEWS.hall.at.clone(), fov: 50 }, rad = THREE.MathUtils.degToRad;
function aim(dt) {
  const v = fight.inside ? fight.view : VIEWS[view], k = calm ? 1 : 1 - Math.exp(-dt * 5);
  if (intro) walk();
  if (!intro && view !== 'hall') {
    const d = v.at.clone().sub(v.pos); if (view === 'seat' && camera.aspect < 0.8) d.y -= 0.24;      // tall phones: less ceiling
    else if (!$('menu').hidden) d.x -= 0.12;                    // make room for the menu
    const len = d.length(), yaw = Math.atan2(d.x, -d.z) - look.yaw, pit = THREE.MathUtils.clamp(Math.asin(d.y / len) + look.pitch, -1.35, 1.2);
    cam.pos.lerp(v.pos, k); cam.at.lerp(V(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)).multiplyScalar(len).add(v.pos), k);
  }
  const need = 2 * Math.atan(Math.tan(rad(v.wide) / 2) / camera.aspect) * 180 / Math.PI;       // keep the subject in frame on tall phones
  cam.fov += (Math.min(96, Math.max(v.fov, need)) - cam.fov) * k;
  camera.position.copy(cam.pos); if (!calm && zapped > 0) camera.position.add(V(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(0.03 * zapped)); camera.fov = cam.fov; camera.updateProjectionMatrix(); camera.lookAt(cam.at);
  if (slam) { const r = n => (Math.random() - 0.5) * n * slam; camera.translateX(r(0.05)); camera.translateY(r(0.05)); camera.rotateX(r(0.09)); camera.rotateY(r(0.09)); camera.rotateZ(r(0.05)); }      // you are hit: a quick shake round the same view, never away from it
}

// Old games moved in few steps a second. Jake, his words, your own body, the fight, the door and the light move in `motion` steps; what you do on the computer stays smooth.
let motion, moved = 0, owed = 0;
const setMotion = smooth => { motion = smooth ? 1000 : 24; $('motion').textContent = 'Motion: ' + (smooth ? 'smooth' : 'retro'); };      // smooth: every frame the screen can show, 60 on most
setMotion(lesson.saved.smooth); $('motion').onclick = () => { lesson.saved.smooth = !lesson.saved.smooth; setMotion(lesson.saved.smooth); lesson.save(); };
for (const n of ['motion', 'mute']) $(n).onpointerdown = $(n).onmousedown = e => e.preventDefault();      // you keep typing where you were
const atScreen = () => view === 'screen' && !intro && !fight.inside && cam.pos.distanceTo(VIEWS.screen.pos) < 0.006;       // you have leaned in and hold still

// The lamp stutters: a few uneven drops, then steady again. Shallow, and at most three dips, so it never strobes.
let now = 0, last = 0, flick = [], next = 5, lamp = 1;
function stutter() {
  if (now > next) { let t = now; flick = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, (_, i) => [t += 0.05 + Math.random() * 0.16, i % 2 ? 1 : 0.55 + Math.random() * 0.3]); flick.push([t + 0.08, 1]); next = t + 4 + Math.random() * 9; }
  while (flick.length && now >= flick[0][0]) { const level = flick.shift()[1]; if (!calm) lamp = level; sound.flicker(level === 1 ? 1 : 0); }
}
// A shock: one jolt of light that fades, never a strobe. With reduced motion there is no flash or shaking, only the sound.
let zapped = 0, zapFor = 1, slam = 0;
function zap(seconds) { zapped = 1; zapFor = seconds; post.material.uniforms.tint.value.setRGB(.16, .24, .34); sound.zap(seconds); }
function frame(ms) {
  requestAnimationFrame(frame); const t = ms / 1000, real = t - last, dt = Math.min(0.05, real); last = t; now += dt; if (!ready) return;
  const step = Math.floor(now * motion) !== Math.floor((now - dt) * motion) ? now - moved : 0; owed += Math.min(1, real);      // the fight keeps real time, also on a slow computer
  if (step) { moved = now; fight.update(owed, camera); owed = 0; } if (step || atScreen()) aim(atScreen() ? dt : step); $('symbols').hidden = view !== 'screen' || term.kind !== 'algebra'; if (term.draw(now)) glassTex.needsUpdate = true; glass.uniforms.time.value = calm ? 0 : now;
  if (step) {
    stutter(); zapped = Math.max(0, zapped - step / zapFor); const jolt = calm ? 0 : zapped;
    post.material.uniforms.zap.value = jolt; light.lamp.value = 1.25 * lamp * (1 - 0.5 * jolt); light.crt.value = 1.7 + 2 * jolt + (calm ? 0 : 0.05 * Math.sin(now * 11));
    if (!fight.inside) jake.update(now, step, camera.position, calm);
    if (talk) { const m = Math.min(60, motion), n = Math.floor(now * m) - Math.floor(talk.at * m); if (n <= talk.text.length + 20) $('say').children[1].textContent = calm ? talk.text : talk.text.slice(0, n); }
  }
  for (const k of Object.values(keys)) { const to = k.held ? 1 : 0; if (k.down !== to) { k.down += Math.sign(to - k.down) * Math.min(Math.abs(to - k.down), dt * 22); k.o.position.copy(k.y).addScaledVector(k.n, -0.0042 * k.down); } }
  glass.uniforms.sharp.value = 0; renderer.setRenderTarget(low); renderer.setClearColor(0x020302, 1); renderer.clear(); renderer.render(fight.inside ? fight.scene : scene, camera);
  renderer.setRenderTarget(null); renderer.clear(); renderer.render(postScene, flat);
  if (fight.inside) return;
  // second pass: depth of everything, then the glass at full resolution
  renderer.clearDepth(); scene.traverse(o => { if (o.userData.fx) o.visible = false; }); glassMesh.visible = false; scene.overrideMaterial = hidden; renderer.render(scene, camera);
  scene.overrideMaterial = null; glassMesh.visible = true; glass.uniforms.sharp.value = 1;
  camera.layers.set(1); glassMesh.layers.enable(1); renderer.render(scene, camera); camera.layers.set(0);
  scene.traverse(o => { if (o.userData.fx) o.visible = true; });
}
requestAnimationFrame(frame);
const where = (x, y, z) => { const p = V(x, y, z).project(camera); return [(p.x + 1) / 2, (1 - p.y) / 2]; };
window.__proto = { go, get motion() { return motion; }, set motion(n) { motion = n; }, where, term, keys, sound, light, lesson, fight, camera, get view() { return view; }, get jake() { return jake; }, get door() { return door; }, get ready() { return ready; } };      // for the automated check

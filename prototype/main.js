import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';
import { Sound } from './sound.js';
import { Terminal } from './terminal.js';
import { Man } from './man.js';

const $ = id => document.getElementById(id), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new Sound(), term = new Terminal();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- places to look from (metres; y up, -z is away from the player)
const SCREEN = V(-0.10, 1.105, -0.49);
const VIEWS = {
  Seat: { pos: V(0.03, 1.34, 0.72), at: V(0.17, 1.075, -0.6), fov: 53, wide: 54 },
  Screen: { pos: V(-0.10, 1.16, 0.02), at: V(-0.10, 1.078, -0.5), fov: 38, wide: 36 },
  Keyboard: { pos: V(-0.06, 1.22, -0.02), at: V(-0.06, 0.80, -0.36), fov: 48, wide: 62 },
  Him: { pos: V(0.36, 1.42, 0.10), at: V(0.74, 1.40, -1.0), fov: 46, wide: 40 },
  Room: { orbit: V(0, 0.95, -0.1), dist: 5.6, yaw: 0.62, pitch: 0.52, fov: 36, wide: 40 },
};
const PIXELS = { Chunky: 216, Medium: 324, Fine: 480 };
let view = 'Seat', rowsWanted = PIXELS.Medium;

// ---- renderer: the room is drawn small and scaled up; only the glass is drawn sharp, so its text stays readable
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.03, 30);
const low = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const light = { lamp: { value: 1.25 }, crt: { value: 1.7 } };

const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { t: { value: low.texture }, size: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 size;
    float bayer(vec2 p){ p=floor(mod(p,4.)); vec2 a=mod(p,2.), b=floor(p/2.); 
      float x=mod(a.x+a.y,2.)*2.+a.y, y=mod(b.x+b.y,2.)*2.+b.y; return (x*4.+y+.5)/16.; }
    void main(){ vec3 c=texture2D(t,u).rgb; c=c/(1.+c*.22);
      vec2 d=u-.5; c*=1.-dot(d,d)*.9;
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
manager.onError = url => { $('load').textContent = 'Could not load ' + url.split('/').pop() + '. Reload to try again.'; };

const keys = {}, hidden = new THREE.MeshBasicMaterial({ colorWrite: false }); let man, glassMesh, ready = false;
new GLTFLoader(manager).load('assets/room.glb', g => {
  const mats = {}; scene.add(g.scene);
  g.scene.traverse(o => {
    if (!o.isMesh) return; o.frustumCulled = !o.isSkinnedMesh;
    if (o.name === 'Screen') { glassMesh = o; o.material = glass; return; }
    const n = o.material.name; o.material = mats[n] ||= bakedMaterial(n);
    if (o.name.startsWith('Key_')) keys[o.name.slice(4)] = { o, y: o.position.clone(), down: 0, held: false, n: V(0, 1, 0).applyQuaternion(o.quaternion) };
  });
  man = new Man(g.scene);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2) })); bulb.position.set(0.22, 2.115, -0.45); scene.add(bulb);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.0, 1.35, 24, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: light.lamp },
    vertexShader: 'varying vec2 u; varying vec3 n,v; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec2 u; varying vec3 n,v; uniform float k; void main(){ float f=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(1.,.74,.44)*k*.030*u.y*u.y*f*f,1.); }',
  })); cone.position.set(0.22, 1.40, -0.45); cone.userData.fx = true; scene.add(cone);
});
manager.onLoad = async () => { try { await document.fonts.load('32px VT323'); } catch { /* falls back to monospace */ } term.dirty = true; ready = true; $('load').remove(); };

// ---- typing: real keys, taps on the 3D keys, and phone keyboards all end up here
const CODE = { ' ': 'Space', '-': 'Minus', '_': 'Minus', '=': 'Equal', '+': 'Equal', ',': 'Comma', '<': 'Comma', '.': 'Period', '>': 'Period', '/': 'Slash', '?': 'Slash', ';': 'Semicolon', ':': 'Semicolon', "'": 'Quote', '"': 'Quote', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', '`': 'Backquote', '!': 'Digit1', '@': 'Digit2', '#': 'Digit3', '$': 'Digit4', '%': 'Digit5', '^': 'Digit6', '&': 'Digit7', '*': 'Digit8', '(': 'Digit9', ')': 'Digit0' };
const codeOf = c => CODE[c] || (/[0-9]/.test(c) ? 'Digit' + c : /[a-z]/i.test(c) ? 'Key' + c.toUpperCase() : 'KeyX');
const charOf = Object.fromEntries(Object.entries(CODE).filter(([c]) => !'_+<>?:"!@#$%^&*()'.includes(c)).map(([c, k]) => [k, c]));
const pan = code => keys[code] ? THREE.MathUtils.clamp((keys[code].y.x + 0.1) * 2.2, -0.6, 0.6) : 0;
const hint = () => $('hint').hidden = true;
function press(code) { sound.start(); hint(); const k = keys[code]; if (k) k.held = true; sound.key(code, false, pan(code)); }
function release(code) { const k = keys[code]; if (k) k.held = false; sound.key(code, true, pan(code)); }
function tap(code) { press(code); setTimeout(() => release(code), 85); }
function act(code, ch) { if (code === 'Backspace') term.back(); else if (code === 'Enter' || code === 'NumpadEnter') term.enter(); else if (ch) term.type(ch); }

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !e.code) return;
  const onButton = document.activeElement?.tagName === 'BUTTON' && /^(Enter|Space|Tab)$/.test(e.code);
  if (onButton) return;
  if (!e.repeat) press(e.code);                                 // holding a key down only clicks once, like a real one
  act(e.code, e.key.length === 1 ? e.key : '');
  if (e.key.length === 1 || /^(Backspace|Enter|NumpadEnter|Arrow.*)$/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { if (keys[e.code]?.held) release(e.code); });
addEventListener('blur', () => { for (const k of Object.values(keys)) k.held = false; });
$('kb').addEventListener('beforeinput', e => {
  if (e.inputType === 'deleteContentBackward') { tap('Backspace'); term.back(); } else if (e.inputType === 'insertLineBreak') { tap('Enter'); term.enter(); }
  else for (const c of e.data || '') { if (c >= ' ' && c <= '~') { tap(codeOf(c)); term.type(c); } }
  e.preventDefault();
});
$('kb').addEventListener('input', () => { $('kb').value = ''; });

// ---- looking around
const look = { yaw: 0, pitch: 0 }, ray = new THREE.Raycaster(); let drag = null;
canvas.addEventListener('pointerdown', e => { sound.start(); drag = { x: e.clientX, y: e.clientY, moved: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch { /* already released */ } });
canvas.addEventListener('pointermove', e => {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 20) hint();
  const lim = VIEWS[view].orbit ? [9, 0.6] : [1.9, 0.75];
  look.yaw = THREE.MathUtils.clamp(look.yaw + dx * 0.0042, -lim[0], lim[0]); look.pitch = THREE.MathUtils.clamp(look.pitch + dy * 0.0035, -lim[1], lim[1]);
});
canvas.addEventListener('pointercancel', () => { drag = null; });
canvas.addEventListener('pointerup', e => {
  const tapped = drag && drag.moved < 8; drag = null; if (!tapped || !ready) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const hit = ray.intersectObjects(scene.children, true).find(h => !h.object.userData.fx)?.object; if (!hit) return;
  if (hit === glassMesh) { if (view !== 'Screen') setView('Screen'); if (e.pointerType !== 'mouse') $('kb').focus(); }
  else if (hit.name.startsWith('Key_')) { const c = hit.name.slice(4); tap(c); act(c, /^Key[A-Z]$/.test(c) ? c[3] : /^(Digit|Numpad)\d$/.test(c) ? c.slice(-1) : charOf[c] || ''); }
});

// ---- controls
const blurAfter = b => b.addEventListener('pointerup', () => setTimeout(() => b.blur()));
function choices(box, names, get, set) {
  const paint = () => [...box.children].forEach(b => b.setAttribute('aria-pressed', b.textContent === get()));
  for (const n of names) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { sound.start(); set(n); paint(); }; blurAfter(b); box.append(b); } paint(); return paint;
}
function setView(n) { view = n; look.yaw = look.pitch = 0; paintViews(); }
const paintViews = choices($('views'), Object.keys(VIEWS), () => view, n => { view = n; look.yaw = look.pitch = 0; });
choices($('pixels'), Object.keys(PIXELS), () => Object.keys(PIXELS).find(k => PIXELS[k] === rowsWanted), n => { rowsWanted = PIXELS[n]; resize(); });
$('mute').onclick = () => { sound.start(); sound.setMuted(!sound.muted); $('mute').setAttribute('aria-pressed', sound.muted); }; blurAfter($('mute')); blurAfter($('talk'));
const LINE = 'To make a table, name it first. Then list each column and its type. Look at the screen.'; let said = -1;
$('talk').onclick = () => { sound.start(); said = now; man?.explain(now, 7.5); $('say').hidden = false; $('say').textContent = ''; };

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  const px = Math.max(1, Math.round(canvas.height / rowsWanted)); low.setSize(Math.ceil(canvas.width / px), Math.ceil(canvas.height / px));
  post.material.uniforms.size.value.set(low.width, low.height); camera.aspect = innerWidth / innerHeight;
}
addEventListener('resize', resize); resize();

const cam = { pos: VIEWS.Seat.pos.clone(), at: VIEWS.Seat.at.clone(), fov: 50 }, rad = THREE.MathUtils.degToRad;
function aim(dt) {
  const v = VIEWS[view], k = calm ? 1 : 1 - Math.exp(-dt * 5); let pos, at;
  if (v.orbit) { const y = v.yaw - look.yaw, p = THREE.MathUtils.clamp(v.pitch + look.pitch, 0.05, 1.4), d = v.dist; at = v.orbit; pos = V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(d).add(at); }
  else {
    pos = v.pos; const d = v.at.clone().sub(v.pos); if (view === 'Seat' && camera.aspect < 0.8) d.y -= 0.24;      // tall phones: less ceiling
    const len = d.length(), yaw = Math.atan2(d.x, -d.z) - look.yaw, pit = THREE.MathUtils.clamp(Math.asin(d.y / len) + look.pitch, -1.35, 1.2);
    at = V(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)).multiplyScalar(len).add(pos);
  }
  cam.pos.lerp(pos, k); cam.at.lerp(at, k);
  const need = 2 * Math.atan(Math.tan(rad(v.wide) / 2) / camera.aspect) * 180 / Math.PI;       // keep the subject in frame on tall phones
  cam.fov += (Math.min(96, Math.max(v.fov, need)) - cam.fov) * k;
  camera.position.copy(cam.pos); camera.fov = cam.fov; camera.updateProjectionMatrix(); camera.lookAt(cam.at);
}

let now = 0, last = 0, dip = 0, next = 6;
function frame(ms) {
  requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(0.05, t - last); last = t; now += dt; if (!ready) return;
  aim(dt); if (term.draw(now)) glassTex.needsUpdate = true; glass.uniforms.time.value = calm ? 0 : now;
  if (!calm && now > next) { dip = 0.35; next = now + 7 + Math.random() * 12; } dip = Math.max(0, dip - dt);       // the bulb browns out now and then
  light.lamp.value = (VIEWS[view].orbit ? 2.2 : 1.25) * (1 - (dip > 0 ? 0.22 * Math.abs(Math.sin(dip * 38)) : 0)); light.crt.value = 1.7 + (calm ? 0 : 0.05 * Math.sin(now * 11));
  for (const k of Object.values(keys)) { const to = k.held ? 1 : 0; if (k.down !== to) { k.down += Math.sign(to - k.down) * Math.min(Math.abs(to - k.down), dt * 22); k.o.position.copy(k.y).addScaledVector(k.n, -0.0042 * k.down); } }
  man.update(now, dt, camera.position, SCREEN, calm);
  if (said >= 0) { const n = Math.floor((now - said) * 24); if (n <= LINE.length + 24) $('say').textContent = LINE.slice(0, n); if (now - said > 8.5) { said = -1; $('say').hidden = true; } }
  glass.uniforms.sharp.value = 0; renderer.setRenderTarget(low); renderer.setClearColor(0x020302, 1); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.clear(); renderer.render(postScene, flat);
  // second pass: depth of everything, then the glass at full resolution
  renderer.clearDepth(); scene.traverse(o => { if (o.userData.fx) o.visible = false; }); glassMesh.visible = false; scene.overrideMaterial = hidden; renderer.render(scene, camera);
  scene.overrideMaterial = null; glassMesh.visible = true; glass.uniforms.sharp.value = 1;
  camera.layers.set(1); glassMesh.layers.enable(1); renderer.render(scene, camera); camera.layers.set(0);
  scene.traverse(o => { if (o.userData.fx) o.visible = true; });
}
requestAnimationFrame(frame);
window.__proto = { setView, term, keys, sound, get man() { return man; }, get ready() { return ready; }, light };      // for the automated check

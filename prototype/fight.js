// The fight with Jake: one revolver, no questions. Its bullets have a red tip, live, or a blue tip, blank; you see how many of each, not the order.
// On your turn you look down at the table: click the gun, then JAKE or YOU, the words on the cloth. A live one costs a life. Blank on yourself: you go again. Blank on the other: the turn goes over.
import * as THREE from 'three';
import { model } from './bytes.js';
import { Jake, UP, FWD, LEFT } from './man.js';

const LIVES = 3, STOP = Symbol('stopped'), COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'], other = who => who === 'you' ? 'jake' : 'you';
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t), spot = (l, u, f) => V(0, u, 0).addScaledVector(LEFT, l).addScaledVector(FWD, f), way = (l, u, f) => spot(l, u, f).normalize();
const FLOOR = 0.37, TOP = FLOOR + 0.745, MIDDLE = spot(0, TOP + 0.0245, 0.86);                      // as in art/fight_table.py: Jake sits at the origin, you sit 1.8 m in front of him
const EYE = spot(0, FLOOR + 1.27, 1.80), CAMERA = { table: { pos: EYE, at: spot(0, 1.27, 0.45), fov: 57, wide: 40 }, jake: { pos: EYE, at: spot(0, 1.23, 0.10), fov: 54, wide: 36 }, gun: { pos: spot(0, FLOOR + 1.42, 1.62), at: spot(0, TOP - 0.02, 0.86), fov: 47, wide: 34 }, start: { pos: spot(0, FLOOR + 1.36, 1.72), at: spot(0, TOP + 0.02, 0.72), fov: 44, wide: 34 }, bullets: { pos: spot(-0.17, FLOOR + 1.16, 1.48), at: spot(-0.235, TOP + 0.045, 0.86), fov: 36, wide: 27 },
  over: { pos: spot(0, TOP + 1.02, 1.52), at: spot(0, TOP, 0.90), fov: 54, wide: 50 } };      // looking down at the whole table
// Jake's hands: where the wrist is, where the fingers point, where the thumb side points.
// Crossed, as in art/fight_table.py: the left forearm lies above the right one with a finger of air between them and his jacket, the left hand rests on his right arm, the right hand is tucked under his left arm.
const flat = s => ({ at: spot(0.200 * s, TOP + 0.046, 0.400), along: way(-0.42 * s, -0.05, 0.90), top: way(-s, 0, -0.4) });
const LOW = 0.72;
const POSE = { table: { L: flat(1), R: flat(-1) }, crossed: { L: { body: true, at: spot(-0.049, 1.277, 0.238), along: way(-0.441, -0.033, -0.092), top: way(-0.11, 0.98, 0.17), elbow: way(1.08, -0.97, 1.13) }, R: { body: true, at: spot(0.048, 1.178, 0.184), along: way(0.235, 0.043, -0.082), top: way(-0.10, 0.97, 0.21), elbow: way(-0.62, -1.22, 0.70) } }, show: { at: spot(-0.13, 1.27, 0.40), along: way(0.05, 1, 0.10), top: LEFT }, aim: { at: spot(-0.13, 1.37, 0.46) },
  gun: { at: MIDDLE.clone().addScaledVector(FWD, -0.12).addScaledVector(LEFT, -0.10).add(V(0, 0.055, 0)), along: FWD.clone().addScaledVector(UP, -0.25).normalize(), top: LEFT },      // on the grip of the gun on the table. He only reaches it when he leans LOW
  dark: { L: { ...flat(1), at: spot(0.24, TOP + 0.10, 0.10) }, R: { ...flat(-1), at: spot(-0.24, TOP + 0.10, 0.10) } }, head: { at: spot(-0.335, 1.60, 0.10), along: way(1, 0.04, -0.12), top: way(0, 1, 0.1) }, load: { at: spot(-0.10, TOP + 0.17, 0.52), along: way(0.85, 0.25, 0.30), top: way(-0.25, 1, 0) } };
// the gun when it is yours, seen from your eyes: x right, y up, -z ahead. `at` is its drum, the muzzle is 20 cm along. You do not see your hand
const MINE = { hold: { at: V(0.042, -0.055, -0.30), along: V(-0.80, 0.58, -0.10), top: V(0.35, 0.45, 0.80) }, aim: { at: V(0.078, -0.066, -0.16), along: V(-0.055, 0.13, -1), top: V(0, 1, 0) }, head: { at: V(0, -0.118, -0.265), along: V(0, 0.35, 0.94), top: V(0, 1, 0) } };
const WIDE = 9;                                                  // the pool of light, in metres around the middle of the table, when you see everything
const HATCH = 0.2375, DEEP = 0.27;      // the hole in the table, inside the brass ring: the gun comes up out of it
const CHAMBER = Math.PI / 3, PITCH = 0.036, RIGHT = UP.clone().cross(FWD), RACK = MIDDLE.clone().addScaledVector(RIGHT, -0.325).setY(TOP);      // the rack that comes up on the left of the gun, and the height of one bullet in it

const RULES = ['No questions this time. Only this gun.', 'I show you the bullets. A red tip is live. A blue tip is blank. Then I load them, and nobody knows the order.', 'On your turn, touch the gun. Then point it at me or at yourself. A live one costs one life. We have three each.',
  'A blank on yourself: you go again. A blank on me: my turn.', 'You start.'];

export class Fight {
  constructor(ui) { Object.assign(this, { ui, on: false, inside: false, clock: 0, jobs: [], view: CAMERA.table, rand: Math.random, speed: 1, pool: { value: WIDE }, hole: { value: 0 }, lift: 0, sunk: 0, slide: 0, up: 0, hover: 0, choice: null, bare: false }); }
  has(c) { return c.name === 'Chapter 14'; }
  load() {                                                       // only fetched when somebody gets this far
    return this.loading ||= model('assets/fight.json').then(async g => {
      const s = this.scene = new THREE.Scene(), names = ['man', 'set', 'ground'], maps = await Promise.all(names.map(n => new THREE.TextureLoader().loadAsync(`assets/fight_${n}.png`)));
      this.mats = names.map((n, i) => { const t = maps[i]; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; const m = new THREE.MeshBasicMaterial({ map: t }); g.scene.getObjectByName(n).material = m; return m; });
      s.add(g.scene); g.scene.getObjectByName('man').frustumCulled = false; this.jake = new Jake(g.scene);
      const pixels = async url => { const t = await new THREE.TextureLoader().loadAsync(url), m = new THREE.MeshBasicMaterial({ map: t }); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; this.mats.push(m); return m; };
      const [iron, steelSkin] = await Promise.all([model('assets/gun.json'), pixels('assets/gun.png')]); this.gun = iron.scene; this.gun.matrixAutoUpdate = false; s.add(this.gun); this.parts = Object.fromEntries(this.gun.children.map(o => { o.material = steelSkin; return [o.name, o]; }));
      this.shade = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(0.,0.,0.,.55*smoothstep(.5,.1,length(u))); }' })); this.shade.scale.z = 0.45; s.add(this.shade);
      this.spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.4) })); this.spark.visible = false; s.add(this.spark);
      // small colours for round things, dark at the sides as if the lamp shone on them
      const shine = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([1, 0.72, 0.42, 0.25, 0.25, 0.42, 0.72, 1].flatMap(k => [r * k, g * k, b * k, 255])), 8, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; const m = new THREE.MeshBasicMaterial({ map: t }); this.mats.push(m); return m; };
      // bullets: only the tip tells which kind it is
      const [bullet, metal] = await Promise.all([model('assets/bullet.json'), pixels('assets/bullet.png')]);
      const round = Object.fromEntries(bullet.scene.children.map(o => [o.name, new THREE.Mesh(o.geometry, metal)]));
      this.bullets = [0, 1, 2, 3, 4, 5].map(() => { const b = new THREE.Group(), live = round.live.clone(), blank = round.blank.clone(); b.add(round.case.clone(), live, blank); b.paint = on => { b.live = live.visible = on; blank.visible = !on; }; b.visible = false; b.scale.setScalar(2.1); return b; });
      // the rack: a narrow case that stands up out of a slot in the table. The bullets lie in it on their side, one above the other
      const plain = (...c) => { const t = new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1), m = new THREE.MeshBasicMaterial({ map: t }); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; this.mats.push(m); return m; }, oak = plain(74, 50, 32), oakTop = plain(104, 72, 45), dark = plain(20, 15, 11), trim = plain(150, 111, 50), slab = (w, h, d, x, y, z, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), m), H = 6 * PITCH + 0.06;
      this.rack = new THREE.Group(); this.rack.add(slab(0.112, H, 0.010, 0, -H / 2, -0.014, dark), slab(0.010, H, 0.034, -0.056, -H / 2, 0, oak), slab(0.010, H, 0.034, 0.056, -H / 2, 0, oak), slab(0.126, 0.010, 0.040, 0, -0.005, 0, oakTop), slab(0.126, 0.003, 0.0405, 0, -0.0115, 0, trim));
      const slot = new THREE.Group(); slot.add(slab(0.140, 0.002, 0.054, 0, 0.0005, 0, trim), slab(0.130, 0.002, 0.044, 0, 0.001, 0, oak)); for (const o of [slot, this.rack]) { o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, UP, FWD)); o.rotateY(0.26); o.position.copy(RACK); s.add(o); }
      // the words on the cloth: you click one of them to say who
      await document.fonts.load('40px "Share Tech Mono"'); this.words = Object.fromEntries([['jake', 'JAKE', 0.655, 0.31], ['you', 'YOU', 1.29, 0.26]].map(([who, text, far, wide]) => {
        const c = Object.assign(document.createElement('canvas'), { width: 128, height: 64 }), x = c.getContext('2d'); x.font = '40px "Share Tech Mono"'; x.fillStyle = '#fff'; x.textAlign = 'center'; const w = x.measureText(text).width; x.setTransform(122 / w, 0, 0, 2, 64, 60); x.fillText(text, 0, 0); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter;
        const o = new THREE.Mesh(new THREE.PlaneGeometry(wide, 0.16), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, FWD.clone().negate(), UP)); o.position.copy(spot(0, TOP + 0.005, far)); o.visible = false; s.add(o); return [who, o]; }));
      // the round plate is cut out of the table top; under it is a dark shaft
      const set = g.scene.getObjectByName('set'), wood = shine(74, 50, 32), black = new THREE.MeshBasicMaterial({ color: 0 }); set.updateWorldMatrix(true, false);
      // two half circles close the hole. Each one is the table top itself, cut out, with a wooden edge
      this.doors = [-1, 1].map(side => {
        const o = new THREE.Group(), top = new THREE.Mesh(set.geometry, set.material.clone()), rim = Math.atan2(RIGHT.x * side, RIGHT.z * side), edge = new THREE.Mesh(new THREE.PlaneGeometry(2 * HATCH, 0.018), wood); top.applyMatrix4(set.matrixWorld); this.mats.push(top.material);
        edge.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(FWD.clone().multiplyScalar(side), UP, RIGHT.clone().multiplyScalar(-side))); edge.position.copy(MIDDLE).setY(TOP - 0.009); o.add(top, edge, new THREE.Mesh(new THREE.CylinderGeometry(HATCH, HATCH, 0.018, 20, 1, true, rim - Math.PI / 2, Math.PI).translate(MIDDLE.x, TOP - 0.009, MIDDLE.z), wood)); o.side = side; o.top = top; s.add(o); return o; });
      // the bar that carries the gun
      const steel = shine(120, 124, 130); this.bar = new THREE.Group(); this.bar.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, DEEP + 0.1, 10).translate(0, -(DEEP + 0.1) / 2, 0), steel)); const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.007, 0.022).translate(0, -0.0035, 0), steel); cradle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, UP, FWD)); this.bar.add(cradle); s.add(this.bar);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(HATCH, HATCH, DEEP + 0.03, 40, 1, true).translate(MIDDLE.x, TOP - (DEEP + 0.03) / 2, MIDDLE.z), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(vec3(.030,.021,.013)*pow(u.y,5.),1.); }' }));
      this.shaft = new THREE.Group(); this.shaft.add(wall, new THREE.Mesh(new THREE.CircleGeometry(HATCH, 40).rotateX(-Math.PI / 2).translate(MIDDLE.x, TOP - DEEP - 0.028, MIDDLE.z), black)); s.add(this.shaft);
      const inside = `length(at.xz-middle.xz)<${HATCH}&&at.y>${(TOP - DEEP - 0.04).toFixed(3)}`; this.dim(set.material, `vec3 at=spotAt; if(hole>.5&&${inside}) discard;`); for (const o of this.doors) this.dim(o.top.material, `vec3 at=spotAt-shift; if(!(${inside}&&at.y>${(TOP - 0.006).toFixed(3)})||dot(at.xz-middle.xz,vec2(${(RIGHT.x * o.side).toFixed(5)},${(RIGHT.z * o.side).toFixed(5)}))<0.) discard;`, o.position);
      for (const m of this.mats) if (!m.customProgramCacheKey.mine) this.dim(m);
    }).catch(e => { this.loading = null; throw e; });
  }

  // nothing outside the pool of light can be seen. `cut` drops the parts of the table that are not there
  dim(m, cut = '', shift = V()) {
    m.customProgramCacheKey = Object.assign(() => 'dim' + cut, { mine: true });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { pool: this.pool, hole: this.hole, shift: { value: shift }, middle: { value: MIDDLE }, night: { value: new THREE.Color(0x020302) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 spotAt;').replace('#include <project_vertex>', '#include <project_vertex>\nspotAt=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 spotAt; uniform float pool,hole; uniform vec3 middle,night,shift;').replace('#include <map_fragment>', cut + '\n#include <map_fragment>').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,night,smoothstep(pool*.6,pool,distance(spotAt,middle)));\n#include <opaque_fragment>');
    };
  }

  // ---- time: everything waits on the fight's own clock, and stop() ends whatever is waiting
  job(seconds, step) { return new Promise((done, fail) => this.jobs.push({ from: this.clock, seconds, step, done, fail })); }
  wait(seconds) { return this.job(seconds); }
  tween(seconds, step) { return this.job(seconds, k => step(ease(k))); }
  stop() {
    const was = this.on; this.on = this.inside = false; for (const j of this.jobs.splice(0)) j.fail(STOP); this.answer = this.choice = null; if (!was) return;
    const { ui } = this; ui.light(1); ui.hurt(0); ui.slam(0); ui.sound.silence(false); ui.sound.cut(false); ui.lives.hidden = true; this.pool.value = WIDE; this.lift = this.sunk = this.slide = this.up = 0; this.bare = false; for (const b of this.bullets || []) b.visible = false; document.body.classList.remove('fight'); ui.quiet(); ui.leave();
  }
  // `again` leaves out the slow start and everything he says in it
  start(chapter, again = false) {
    if (!this.has(chapter)) return false; if (this.on) this.stop(); this.on = true; this.chapter = chapter; this.life = { you: LIVES, jake: LIVES }; this.drum = null; this.loads = 0; document.body.classList.add('fight'); this.ui.enter(chapter);
    this.play(again).catch(e => { if (e === STOP) return; console.warn(e); this.stop(); this.ui.say('The fight could not load. Check your connection and try again from the levels.', { OK: this.ui.quiet }, null); }); return true;
  }

  // ---- the story
  async play(again) {
    const { ui } = this, { sound } = ui, loaded = this.load(); loaded.catch(() => {});
    if (!again) await this.wait(1.4); sound.lampOff(); sound.silence(true); ui.light(0); ui.quiet(); await Promise.all([loaded, this.wait(again ? 1 : 2)]);
    const { jake } = this; this.lift = this.sunk = this.slide = 0; this.bare = true; this.held = null; this.mix = 0; this.kick = this.sway = this.nerve = this.spun = this.cocked = this.pulled = this.rock = 0; this.mine = { ...MINE.hold }; jake.fingers = {}; jake.glow = 0; jake.lit = false; jake.gaze = null; jake.lean = -0.06; jake.nod = 0.55;
    // only the table. It opens, and the gun comes up. Then his hands come out of the dark, and then the rest of him
    this.view = CAMERA.start; ui.jump(this.view); this.pool.value = 0.01; this.inside = true; for (const s of 'LR') jake.reach[s] = { k: 1, ...POSE.dark[s] }; ui.light(1);
    sound.lampOn(); sound.silence(false); await this.tween(ui.calm || again ? 0.6 : 0.15, k => { this.pool.value = 0.50 * k; }); if (!ui.calm && !again) { await this.wait(0.12); this.pool.value = 0.30; await this.wait(0.10); this.pool.value = 0.50; }
    if (again) this.bare = false; else { await this.wait(1.5); await this.open(); await this.wait(1.2); } const slow = again ? 0.5 : 1.7; await this.arm('L', POSE.table.L, slow); sound.pat(); await this.wait(again ? 0 : 0.5); await this.arm('R', POSE.table.R, slow); sound.pat(); await this.wait(again ? 0.2 : 1.1);
    this.view = CAMERA.table; await this.tween(again ? 0.8 : 3.4, k => { this.pool.value = 0.50 + 0.95 * k; jake.lean = -0.06 + 0.12 * k; }); await this.tween(again ? 0.4 : 1.1, k => { jake.nod = 0.55 * (1 - k); this.pool.value = 1.45 + 1.2 * k; }); this.pool.value = WIDE;
    if (!again && await this.choose('We meet again.', ['Next', 'Skip the rules']) === 0) for (const line of RULES) await this.choose(line, ['Next']);
    this.score(); let turn = 'you';
    while (this.life.you && this.life.jake) { if (!this.live) await this.fill(); turn = await this.go(turn); }
    if (!this.life.you) return ui.die();
    await this.wait(1.2); sound.lampOff(); sound.silence(true); ui.light(0); ui.lives.hidden = true; await this.wait(1.6); ui.won(this.chapter);      // it stays dark until the message is closed
  }

  // ---- the hole in the table: two halves sink a little and slide apart like doors, a bar lifts the gun up above them, they close under it, and the gun comes down on them
  async open() {
    const { sound } = this.ui, step = (seconds, run, noise) => { noise?.call(sound); return this.tween(seconds, run); };
    await step(0.5, k => { this.sunk = k; }, sound.latch); await this.wait(0.2); await step(1.2, k => { this.slide = k; }, sound.slide); sound.latch(); await this.wait(0.6);
    this.lift = -DEEP; this.bare = false; await step(2, k => { this.lift = -DEEP + (DEEP + 0.07) * k; }, sound.slide); sound.latch(); await this.wait(0.4);
    await step(1.1, k => { this.slide = 1 - k; }, sound.slide); await step(0.35, k => { this.sunk = 1 - k; }, sound.latch); await this.wait(0.2); await step(0.35, k => { this.lift = 0.07 * (1 - k); }); this.lift = 0; sound.pat();
  }

  // ---- the drum: true is live. `used` is what came out since it was last mixed
  get live() { return this.drum ? this.drum.filter(Boolean).length : 0; }
  get left() { return this.drum.length - this.used.length; }
  shuffle() { this.drum = this.mixed(this.drum); this.used = []; }
  // three to six bullets, at least one of each. The rack comes up beside the gun with the bullets in it and goes down again. Then he takes the gun and spins the drum
  async fill() {
    const { ui, jake } = this, all = 3 + Math.floor(this.rand() * (this.loads++ ? 4 : 2)), live = 1 + Math.floor(this.rand() * Math.ceil(all * 2 / 3)), kinds = this.mixed(Array.from({ length: all }, (_, i) => i < live)), shown = this.bullets.slice(0, all);
    this.drum = null; this.used = []; this.score(); ui.quiet(); this.view = CAMERA.bullets; await this.wait(0.5);
    shown.forEach((b, i) => { this.rack.add(b); b.paint(kinds[i]); b.rotation.set(0, 0, -Math.PI / 2); b.position.set(-0.043, -0.016 - PITCH * (i + 0.5), 0.004); b.visible = true; }); const high = all * PITCH + 0.022;
    ui.sound.latch(); ui.sound.slide(); await this.tween(1.3, k => { this.up = high * k; }); ui.sound.latch();
    ui.say(`${COUNT[live]} live. ${COUNT[all - live]} blank.`, {}, null); await this.wait(2); ui.quiet(); ui.sound.slide(); await this.tween(0.7, k => { this.up = high * (1 - k); }); ui.sound.latch(); for (const b of shown) b.visible = false;      // four seconds in all
    this.view = CAMERA.table; await this.wait(0.5);
    await this.grab(0.55); await Promise.all([this.arm('R', POSE.load, 0.7), this.bow(0.06, 0.7), this.tween(0.7, k => { this.mix = k; })]);
    this.drum = kinds; this.shuffle(); await this.whirr(); this.score(); await this.putDown();
  }
  // the drum spins, and the hand that holds the gun shakes it
  async whirr() { let last = -1; const from = this.spun; await this.job(1.3, k => { this.spun = from + 11 * CHAMBER * (1 - (1 - k) ** 2); this.sway = this.held ? 0.018 * Math.abs(Math.sin(k * 5 * Math.PI)) : 0; const n = Math.floor((1 - (1 - k) ** 2) * 22); if (n !== last) { last = n; this.ui.sound.tick(0.3 + 0.5 * k); } }); this.sway = 0; }

  // the thumb pulls the hammer back, and that turns the drum to the next bullet
  cock() { const from = this.spun; this.ui.sound.cock(); return this.tween(0.30, k => { this.cocked = k; this.spun = from + CHAMBER * k; }); }

  // ---- one turn. Gives whose turn is next. Nobody says a word: the camera over the table means it is yours
  async go(who) {
    const { ui } = this; let at;
    if (who === 'you') at = await this.yours();
    else { this.view = CAMERA.table; await this.wait(0.7); at = this.live * 2 < this.left + (this.rand() < 0.5 ? 0.5 : 0) ? 'jake' : 'you'; await this.wait(0.8); await this.take(at); }      // he only knows what you know: how many bullets are left. At half and half he guesses
    const self = who === at, bullet = this.drum[this.used.length], calm = this.nerve; await this.job(self ? 1.7 : 0.9, k => { this.nerve = calm + k * (self ? 0.8 : 0.2); this.pulled = Math.max(0, 5 * k - 4); }); this.nerve = calm; this.cocked = 0; this.drum[this.used.length] = false; this.used.push(bullet);
    if (bullet) await this.fire(at); else { ui.sound.dry(); await this.job(0.12, k => { this.kick = 0.10 * Math.sin(k * Math.PI); }); this.kick = 0; await this.job(0.9, k => { this.pulled = Math.max(0, 1 - 4 * k); }); }      // a blank: the hammer clicks and the gun jerks a little
    if (this.life.you && this.life.jake) { await this.putDown(); if (!this.live) await this.wait(0.6); }
    return self && !bullet ? who : other(who);
  }
  // your turn: click the gun, then the word on the table. Nothing to aim
  async yours() {
    const { ui } = this; this.view = CAMERA.over; await this.pick('gun');
    ui.quiet(); ui.sound.grab(); this.held = 'you'; this.mine = { ...MINE.hold }; await this.tween(0.8, k => { this.mix = k; this.nerve = 0.3 * k; });
    const at = await this.pick('who'); ui.sound.tick(0.7);
    this.view = CAMERA.jake; const fear = at === 'jake' ? 0.1 : 0.5; await Promise.all([this.reach(at === 'jake' ? MINE.aim : MINE.head, 0.8), this.tween(0.8, k => { this.nerve = 0.3 + fear * k; })]);
    await this.cock(); return at;
  }
  pick(step) { return new Promise((done, fail) => { const timer = { from: this.clock, seconds: Infinity, done() {}, fail }; this.jobs.push(timer); this.choice = { step, hot: null, done: what => { this.jobs = this.jobs.filter(j => j !== timer); this.choice = null; done(what); } }; }); }
  // what lies under the mouse, in clip space. A press takes it. While he talks, a press anywhere goes on
  point(x, y, camera, press) {
    if (!this.inside) return false; const c = this.choice; if (!c) { if (press) this.answer?.(0); return !!this.answer; }
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x, y), camera); const at = ray.ray.intersectPlane(new THREE.Plane(UP, -TOP - 0.03), V()); let hot = null;
    if (at) { at.sub(MIDDLE).setY(0); const far = at.dot(FWD), on = THREE.MathUtils.clamp(at.dot(LEFT), -0.17, 0.17); hot = c.step === 'gun' ? at.distanceTo(LEFT.clone().multiplyScalar(on)) < 0.085 && 'gun' : far < -0.12 ? 'jake' : far > 0.16 && 'you'; }
    this.heat(hot || null); if (press && hot) c.done(hot); return !!hot;
  }
  heat(hot) {
    const c = this.choice, { ui } = this; if (c.hot === hot) return; c.hot = hot; if (hot) ui.sound.tick(0.35); if (c.step !== 'gun') return;
    if (hot) { ui.quiet(); ui.box.hidden = false; ui.box.classList.add('tip'); ui.box.children[1].textContent = "Revolver\nA blank on yourself skips Jake's turn."; ui.box.children[2].replaceChildren(); } else ui.quiet();
  }
  bow(to, seconds) { const { jake } = this, from = jake.lean; return this.tween(seconds, k => { jake.lean = from + (to - from) * k; }); }
  // his hand goes to the gun and closes round the grip
  async grab(seconds) { await Promise.all([this.arm('R', POSE.gun, seconds), this.bow(LOW, seconds), this.fold(this.jake.fingers, 'grip', seconds)]); this.ui.sound.grab(); this.held = 'jake'; }
  // Jake picks the gun up and points it at you, or holds it to his own head
  async take(who) {
    const { jake } = this; this.view = CAMERA.jake; await this.grab(0.55);
    const aim = who === 'jake' ? POSE.head : { at: POSE.aim.at, along: EYE.clone().sub(POSE.aim.at).add(V(0, -0.06, 0)).normalize(), top: UP }; await Promise.all([this.arm('R', aim, 0.7), this.tween(0.7, k => { this.mix = Math.min(1, k * 1.6); }), this.bow(0.04, 0.7)]); await this.cock();
  }
  async putDown() {
    const { ui, jake } = this, who = this.held; ui.quiet(); this.view = CAMERA.table;
    if (who === 'you') { await this.tween(1, k => { this.mix = 1 - k; }); this.held = null; this.nerve = 0; ui.sound.pat(); return this.wait(0.45); }      // you see it go all the way back, and it lies still
    await Promise.all([this.arm('R', POSE.gun, 0.7), this.bow(LOW, 0.7), this.tween(0.7, k => { this.mix = 1 - k; })]);
    this.nerve = 0; ui.sound.pat(); await this.job(0.45, k => { this.rock = (1 - k) ** 2 * Math.sin(k * 5 * Math.PI); }); this.rock = 0;      // it meets the table and rocks a little, with his hand still on it: see update()
    await Promise.all([this.arm('R', POSE.table.R, 0.5), this.fold(jake.fingers, null, 0.3), this.bow(0.06, 0.6)]); this.held = null;
  }
  async fire(at) {
    const { ui, jake } = this; ui.quiet(); ui.sound.shot(); if (!ui.calm) { ui.flash(); this.spark.visible = true; } this.life[at]--; this.score(); const dead = !this.life[at];
    const kick = this.job(0.45, k => { this.kick = Math.sin(Math.min(1, k * 1.3) * Math.PI) * (1 - k * 0.4); this.pulled = Math.max(0, 2 - 3 * k) / 2; if (k > 0.2) this.spark.visible = false; }).then(() => { this.kick = 0; });
    if (at === 'you') {      // the flash and, in the same moment, one quick shake while you still look ahead, then nothing at all for two seconds: no picture, no sound. Then a shock to the heart, and you are back
      await this.job(ui.calm ? 0.12 : 0.15, k => { if (!ui.calm) ui.slam(1 - 0.4 * k); ui.hurt(k); }); ui.slam(0); ui.light(0); ui.sound.cut(true); ui.lives.hidden = true; await Promise.all([kick, this.wait(2)]); ui.sound.silence(true); ui.sound.cut(false); if (dead) return;
      ui.sound.shock(); await this.wait(2.8); ui.sound.gasp(); ui.sound.silence(false); this.score(); await this.tween(1.8, k => { ui.light(Math.min(1, k * 2.5)); ui.hurt(1 - k); });
    }
    else { await Promise.all([kick, this.tween(0.16, k => { jake.lean = 0.06 - 0.34 * k; jake.nod = -0.25 * k; })]); if (dead) { const drop = this.held === 'jake'; await Promise.all([...(drop ? [this.arm('R', POSE.table.R, 0.6), this.fold(jake.fingers, null, 0.4), this.tween(0.6, k => { this.mix = 1 - k; })] : []), this.tween(0.9, k => { jake.lean = -0.28 + 0.98 * k; jake.nod = -0.25 + 0.95 * k; })]); ui.sound.shut(); } else { if (jake.lit) ui.sound.eye(); await this.tween(0.8, k => { jake.lean = -0.28 + 0.34 * k; jake.nod = -0.25 * (1 - k); }); } }
    await this.wait(0.4);
  }

  // ---- words and buttons
  mixed(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // Shows a line with buttons and waits for a press: gives the number of the button.
  choose(text, labels) {
    const { ui } = this; return new Promise((done, fail) => {
      const timer = { from: this.clock, seconds: Infinity, done() {}, fail }; this.jobs.push(timer); this.answer = i => { this.answer = null; this.jobs = this.jobs.filter(j => j !== timer); done(i); };
      ui.say(text, Object.fromEntries(labels.map((l, i) => [l, () => this.answer?.(i)])), null);
    });
  }
  // without a mouse: the arrows go to Jake or to you, Enter takes it
  key(e) {
    const c = this.choice, to = { ArrowUp: 'jake', ArrowDown: 'you' }[e.key]; if (!c || e.repeat) return;
    if (to) { e.preventDefault(); this.heat(c.step === 'gun' ? 'gun' : to); } else if (e.key === 'Enter' && (c.hot || c.step === 'gun')) { e.preventDefault(); c.done(c.hot || 'gun'); }
  }
  score() { this.jake.lit = this.life.jake === 1;      // one life left: his right eye turns red, as in the test
    const hearts = n => '\u25A0'.repeat(n) + '\u25A1'.repeat(LIVES - n), { lives } = this.ui; lives.hidden = false; lives.setAttribute('aria-label', `You have ${this.life.you} lives, Jake has ${this.life.jake}`); lives.replaceChildren('YOU ', Object.assign(document.createElement('b'), { textContent: hearts(this.life.you) }), 'JAKE ', Object.assign(document.createElement('b'), { textContent: hearts(this.life.jake) })); }

  // ---- moving hands
  glide(now, to, seconds) { const from = { at: now.at.clone(), along: now.along.clone(), top: now.top.clone() }; return this.tween(seconds, k => { now.at = from.at.clone().lerp(to.at, k); for (const n of ['along', 'top']) now[n] = from[n].clone().lerp(to[n], k).normalize(); }); }
  arm(side, to, seconds) {
    const r = this.jake.reach[side], from = r.elbow, end = Jake.elbow(side); if (!r.body) return this.glide(r, to, seconds);
    const c = this.jake.chest; r.at = r.at.clone().applyMatrix4(c); for (const n of ['along', 'top']) r[n] = r[n].clone().transformDirection(c); r.body = false;      // his hand leaves his own body
    return Promise.all([this.glide(r, to, seconds), this.tween(seconds, k => { r.elbow = from.clone().lerp(end, k); })]);
  }
  reach(to, seconds) { return this.glide(this.mine, to, seconds); }
  fold(shape, name, seconds) { const from = { ...shape }; return this.tween(seconds, k => { shape.grip = (from.grip || 0) * (1 - k) + (name === 'grip' ? k : 0); }); }

  // ---- every frame
  update(dt, camera) {
    if (!this.on) return; this.clock += dt * this.speed;
    for (const j of [...this.jobs]) { if (!this.jobs.includes(j)) continue; const k = Math.min(1, (this.clock - j.from) / j.seconds); j.step?.(k); if (k >= 1) { this.jobs = this.jobs.filter(x => x !== j); j.done(); } }
    if (!this.inside) return; const { jake, gun, ui } = this, show = jake.reach.R, up = this.sway || 0, kick = this.kick || 0, his = this.held === 'jake'; for (const m of this.mats) m.color.setScalar(ui.lamp.value * 1.3);
    // fear: the hand stays where it is, but it trembles, fast and uneven, up and down and to the sides
    const t = this.clock, tremble = n => ui.calm ? 0 : this.nerve * (0.65 + 0.35 * Math.sin(2.3 * t + n)) * (Math.sin(47 * t + 2 * n) + 0.6 * Math.sin(71 * t + 5 * n)), was = show.at.clone(), { along, top } = show; show.at.y += up;
    if (his) { show.at.addScaledVector(along, -0.09 * kick).add(V(tremble(1), tremble(2), tremble(3)).multiplyScalar(0.0022)); show.at.y += 0.05 * kick; if (kick) show.along = along.clone().addScaledVector(UP, 0.45 * kick).normalize(); }
    // on the table `lift` and `twist` are its rocking, and a hand on it does the same
    const rest = MIDDLE.clone().addScaledVector(LEFT, -0.045), lift = 0.008 * Math.abs(this.rock), twist = new THREE.Quaternion().setFromAxisAngle(UP, 0.07 * this.rock);
    if (his && this.rock) { show.at.sub(rest).applyQuaternion(twist).add(rest).addScaledVector(UP, lift); show.along = along.clone().applyQuaternion(twist); show.top = top.clone().applyQuaternion(twist); }
    jake.update(this.clock, dt, camera.position, ui.calm); show.at = was; show.along = along; show.top = top;
    // your gun jumps with the shot. On a narrow phone it comes closer to the middle
    camera.updateMatrixWorld(); const m = this.mine, turn = v => v.applyQuaternion(camera.quaternion), at = m.at.clone(), side = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * -at.z; at.x = Math.min(at.x, side * 0.62); if (camera.aspect < 1) at.multiplyScalar(1.5);
    const breath = ui.calm ? 0 : 1; at.add(V(0.0016 * tremble(1) + 0.0020 * breath * Math.sin(0.9 * t), 0.0020 * tremble(2) + 0.0030 * breath * Math.sin(1.7 * t) + 0.03 * kick, 0)).addScaledVector(m.along, -0.07 * kick); const ahead = turn(m.along.clone().add(V(0.010 * tremble(3), 0.012 * tremble(4), 0))).addScaledVector(UP, 0.7 * kick).normalize().negate(), right = turn(m.top.clone()).cross(ahead).normalize(), frame = new THREE.Matrix4().makeBasis(right, ahead.clone().cross(right), ahead).setPosition(at.applyMatrix4(camera.matrixWorld));
    const { choice } = this; this.hover += ((choice?.hot === 'gun') - this.hover) * Math.min(1, dt * 9);
    for (const who of ['jake', 'you']) { const o = this.words[who]; o.visible = choice?.step === 'who'; o.material.color.setScalar(choice?.hot === who ? 1 : 0.42); }
    this.hole.value = +(this.sunk > 0); this.shaft.visible = this.sunk > 0; for (const o of this.doors) { o.position.set(0, -0.024 * this.sunk, 0).addScaledVector(RIGHT, o.side * (HATCH + 0.02) * this.slide); o.visible = this.sunk > 0; } this.bar.visible = this.lift !== 0; this.bar.position.copy(MIDDLE).setY(TOP + this.lift + 0.003); this.rack.position.y = TOP - 0.003 + this.up; this.rack.visible = this.up > 0;
    // the gun: on the table on its side, or in a hand, or on its way
    const to = LEFT, across = to.clone().cross(UP), lying = new THREE.Matrix4().makeBasis(UP.clone().negate(), across, to.clone().negate()); if (lying.determinant() < 0) lying.makeBasis(UP, across, to.clone().negate());
    gun.visible = !this.bare; lying.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(twist)).setPosition(rest.addScaledVector(UP, 0.05 * this.hover + lift + this.lift)); this.shade.position.copy(MIDDLE).setY(TOP + 0.004); this.shade.rotation.y = Math.atan2(to.x, to.z) + Math.PI / 2; this.shade.visible = this.mix < 0.3 && !this.bare && this.lift === 0;
    if (this.held && this.mix > 0) { const hand = his ? jake.rightHand.multiply(jake.gunAt) : frame, p = V(), p2 = V(), r = new THREE.Quaternion(), r2 = r.clone(), one = V(); lying.decompose(p, r, one); hand.decompose(p2, r2, one); lying.compose(p.lerp(p2, this.mix).addScaledVector(UP, 0.07 * Math.sin(Math.PI * this.mix)), r.slerp(r2, this.mix), V(1, 1, 1)); }
    this.parts.drum.rotation.z = this.spun; this.parts.hammer.rotation.x = 0.62 * this.cocked; this.parts.trigger.rotation.x = -0.42 * this.pulled; gun.matrix.copy(lying); gun.matrixWorldNeedsUpdate = true; this.spark.position.set(0, 0.025, -0.24).applyMatrix4(lying);
  }
}

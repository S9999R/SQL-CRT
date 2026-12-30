// The fight with Jake: rock, paper, scissors; the winner spins the gun; whoever it does not point at uses it. A right answer decides the shot.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js';
import { Jake, UP, FWD, LEFT } from './man.js';
import { QUIZ } from './quiz.js';
import { Countdown } from './countdown.js';

const LIVES = 3, SECONDS = 30, STOP = Symbol('stopped'), HANDS = ['Rock', 'Paper', 'Scissors'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t), spot = (l, u, f) => V(0, u, 0).addScaledVector(LEFT, l).addScaledVector(FWD, f), way = (l, u, f) => spot(l, u, f).normalize();
const FLOOR = 0.37, TOP = FLOOR + 0.745, MIDDLE = spot(0, TOP + 0.0245, 0.80);                      // as in art/fight_table.py: Jake sits at the origin, you sit 1.8 m in front of him
const EYE = spot(0, FLOOR + 1.27, 1.80), CAMERA = { table: { pos: EYE, at: spot(0, 1.27, 0.45), fov: 57, wide: 40 }, jake: { pos: EYE, at: spot(0, 1.23, 0.10), fov: 54, wide: 36 }, gun: { pos: spot(0, FLOOR + 1.42, 1.62), at: spot(0, TOP - 0.02, 0.86), fov: 47, wide: 34 } };
// Jake's hands: where the wrist is, where the fingers point, where the thumb side points
const flat = s => ({ at: spot(0.200 * s, TOP + 0.046, 0.400), along: way(-0.42 * s, -0.05, 0.90), top: way(-s, 0, -0.4) });
const POSE = { table: { L: flat(1), R: flat(-1) }, crossed: { L: { at: spot(-0.050, 1.185, 0.130), along: way(-1, 0.20, -0.25), top: UP }, R: { at: spot(0.045, 1.225, 0.160), along: way(1, 0.14, -0.30), top: UP } }, show: { at: spot(-0.13, 1.27, 0.40), along: way(0.05, 1, 0.10), top: LEFT }, aim: { at: spot(-0.13, 1.37, 0.46) } };
// your own hand, seen from your eyes: x right, y up, -z ahead
const MINE = { away: { at: V(0.20, -0.62, -0.30), along: V(0, 1, -0.4), top: V(-1, 0, 0) }, show: { at: V(0.215, -0.075, -0.56), along: V(-0.10, 1, -0.22), top: V(-1, -0.1, 0) }, aim: { at: V(0.130, -0.150, -0.44), along: V(-0.11, 0.13, -1), top: V(0, 1, 0) } };

export class Fight {
  constructor(ui) { Object.assign(this, { ui, on: false, inside: false, clock: 0, jobs: [], view: CAMERA.table, rand: Math.random, speed: 1, count: new Countdown({ calm: ui.calm, box: ui.box }) }); }
  has(c) { return !!QUIZ[c.name]; }
  load() {                                                       // only fetched when somebody gets this far
    return this.loading ||= new GLTFLoader().loadAsync('assets/fight.glb').then(async g => {
      const s = this.scene = new THREE.Scene(), names = ['man', 'set', 'gun', 'ground'], maps = await Promise.all(names.map(n => new THREE.TextureLoader().loadAsync(`assets/fight_${n}.png`)));
      this.mats = names.map((n, i) => { const t = maps[i]; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; const m = new THREE.MeshBasicMaterial({ map: t }); g.scene.getObjectByName(n).material = m; return m; });
      s.add(g.scene); g.scene.getObjectByName('man').frustumCulled = false; this.jake = new Jake(g.scene); this.hand = this.jake.copyHand(); this.hand.material = this.mats[0].clone(); this.hand.material.side = THREE.DoubleSide; this.mats.push(this.hand.material); s.add(this.hand);
      this.gun = g.scene.getObjectByName('gun'); s.attach(this.gun); this.gun.matrixAutoUpdate = false;
      this.shade = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor=vec4(0.,0.,0.,.55*smoothstep(.5,.1,length(u))); }' })); this.shade.scale.z = 0.45; s.add(this.shade);
      this.spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.4, 1.4) })); this.spark.visible = false; s.add(this.spark);
    }).catch(e => { this.loading = null; throw e; });
  }

  // ---- time: everything waits on the fight's own clock, and stop() ends whatever is waiting
  job(seconds, step) { return new Promise((done, fail) => this.jobs.push({ from: this.clock, seconds, step, done, fail })); }
  wait(seconds) { return this.job(seconds); }
  tween(seconds, step) { return this.job(seconds, k => step(ease(k))); }
  stop() {
    const was = this.on; this.on = this.inside = false; for (const j of this.jobs.splice(0)) j.fail(STOP); this.answer = null; if (!was) return;
    const { ui } = this; ui.light(1); ui.hurt(0); ui.sound.silence(false); ui.lives.hidden = true; this.count.hide(); document.body.classList.remove('fight'); ui.box.classList.remove('quiz'); ui.quiet(); ui.leave();
  }
  // `again` leaves out the scene at the computer
  start(chapter, again = false) {
    if (!this.has(chapter)) return false; if (this.on) this.stop(); this.on = true; this.chapter = chapter; this.life = { you: LIVES, jake: LIVES }; this.deck = []; document.body.classList.add('fight'); this.ui.enter(chapter);
    this.play(again).catch(e => { if (e === STOP) return; console.warn(e); this.stop(); this.ui.say('The fight could not load. Check your connection and try again from the levels.', { OK: this.ui.quiet }, null); }); return true;
  }

  // ---- the story
  async play(again) {
    const { ui } = this, { sound } = ui, loaded = this.load(); loaded.catch(() => {});
    if (!again) { await this.wait(1.6); ui.turn(); await this.wait(1.1); ui.say('Oh. You passed the test.', {}, null); await this.wait(2.6); ui.quiet(); }
    await this.wait(0.4); sound.lampOff(); sound.silence(true); ui.light(0); await this.wait(0.8); sound.drag(); await this.wait(1.3); sound.drag(); await Promise.all([loaded, this.wait(1.4)]);
    const { jake } = this; this.angle = 158; this.held = null; this.mix = 0; this.kick = this.sway = 0; this.mine = { ...MINE.away }; this.shape = {}; jake.fingers = {}; jake.nod = 0;
    // he leans back with his arms crossed and looks to his right, until he sees you
    this.view = CAMERA.jake; ui.jump(this.view); this.inside = true; jake.lean = -0.20; jake.glow = 0; jake.gaze = spot(-2.4, 1.45, 0.9); jake.yaw = -1; for (const s of 'LR') jake.reach[s] = { k: 1, ...POSE.crossed[s] }; this.score();
    sound.lampOn(); sound.silence(false); await this.tween(ui.calm ? 0.5 : 0.12, k => ui.light(k)); await this.wait(1.7); jake.gaze = null; await this.wait(1.2);
    this.view = CAMERA.table; await Promise.all([this.tween(0.9, k => { jake.lean = -0.20 + 0.26 * k; }), this.arm('L', POSE.table.L, 0.8), this.arm('R', POSE.table.R, 0.95)]); sound.pat();
    if (await this.choose('There you are. Now we play for real.', ['Next', 'Skip the rules']) === 0) for (const line of ['Rock, paper, scissors. The winner spins the gun.', 'It points at me: you use it. It points at you: I use it.', `Before each shot there is a question. You have ${SECONDS} seconds. On your turn, a right answer lets you shoot.`, 'On my turn, a right answer saves you. A wrong answer, and I shoot. Three hits and you are dead. Same for me.']) await this.choose(line, ['Next']);
    while (this.life.you && this.life.jake) await this.round();
    if (!this.life.you) { await this.tween(1.2, k => { ui.light(1 - k); }); return ui.die(); }
    await this.wait(1.2); sound.lampOff(); sound.silence(true); ui.light(0); await this.wait(1.6); const c = this.chapter; sound.lampOn(); this.stop(); ui.won(c);
  }
  async round() {
    const { ui, jake } = this, mine = await this.hands(); await this.spin(mine);
    const you = this.target === 'jake'; await this.take(you ? 'you' : 'jake'); const right = await this.quiz(you);
    if (you ? right : !right) { if (you) { await this.choose('Right. The gun is on me. Shoot.', ['Shoot']); } else await this.wait(0.3); await this.fire(you ? 'jake' : 'you'); } else if (you) { ui.sound.dry(); await this.wait(0.5); }
    if (this.life.you && this.life.jake) await this.putDown();
  }

  // ---- rock, paper, scissors. True when you win
  async hands() {
    const { jake, ui } = this; this.view = CAMERA.table;
    for (let line = 'Rock, paper, scissors. Pick one.'; ; line = 'The same. Again.') {
      const pick = await this.choose(line, HANDS, { grid: 3 }), his = Math.floor(this.rand() * 3); ui.quiet();
      await Promise.all([this.arm('R', POSE.show, 0.45), this.reach(MINE.show, 0.45), this.fold(jake.fingers, 'rock', 0.35), this.fold(this.shape, 'rock', 0.35)]);
      await this.job(1.2, k => { const beat = Math.floor(k * 3); this.sway = 0.055 * Math.abs(Math.sin(k * 3 * Math.PI)); if (beat !== this.beat) { this.beat = beat; ui.sound.tick(0.7); } }); this.sway = 0;
      ui.sound.pat(); await Promise.all([this.fold(jake.fingers, HANDS[his].toLowerCase(), 0.12), this.fold(this.shape, HANDS[pick].toLowerCase(), 0.12)]);
      const result = (pick - his + 3) % 3, text = `You: ${HANDS[pick].toLowerCase()}. Me: ${HANDS[his].toLowerCase()}.`;
      if (result) await this.choose(`${text} ${result === 1 ? 'You win. Spin the gun.' : 'I win. I spin the gun.'}`, [result === 1 ? 'Spin' : 'Next']); else { ui.say(text, {}, null); await this.wait(1.4); }
      await Promise.all([this.arm('R', POSE.table.R, 0.4), this.reach(MINE.away, 0.4), this.fold(jake.fingers, null, 0.3), this.fold(this.shape, null, 0.3)]); if (result) return result === 1;
    }
  }
  // the winner flicks the gun; where it stops is a coin toss
  async spin(mine) {
    const { ui, jake } = this; ui.quiet(); this.target = this.rand() < 0.5 ? 'jake' : 'you'; const from = this.angle, end = (this.target === 'jake' ? 0 : 180) + (this.rand() - 0.5) * 26, turn = from + 360 * 5 + ((end - from) % 360 + 360) % 360; this.view = CAMERA.gun;
    await this.wait(0.35); if (!mine) await Promise.all([this.arm('R', { at: spot(-0.12, TOP + 0.10, 0.56), along: way(0.35, -0.35, 0.85), top: way(1, 0, -0.4) }, 0.4), this.tween(0.4, k => { jake.lean = 0.06 + 0.24 * k; })]); else await this.reach({ at: V(0.13, -0.26, -0.42), along: V(-0.35, -0.25, -1), top: V(-1, 0.2, 0.3) }, 0.4);
    ui.sound.grab(); let last = Math.floor(from / 45); const back = mine ? this.reach(MINE.away, 0.5) : Promise.all([this.arm('R', POSE.table.R, 0.6), this.tween(0.6, k => { jake.lean = 0.30 - 0.24 * k; })]);
    await Promise.all([back, this.job(3.6, k => { this.angle = from + (turn - from) * (1 - (1 - k) ** 3); const n = Math.floor(this.angle / 45); if (n !== last) { last = n; ui.sound.tick(0.35 + 0.65 * k); } })]); this.angle = turn % 360;
    ui.say(this.target === 'jake' ? 'It points at me. You use it.' : 'It points at you. I use it.', {}, null); await this.wait(1.5); ui.quiet();
  }
  // one of you picks the gun up and it is already aimed: there is nothing to move
  async take(who) {
    const { ui, jake } = this; this.view = CAMERA.jake; this.held = who; ui.sound.grab();
    if (who === 'you') { this.mine = { ...MINE.away }; this.shape = { grip: 1 }; await Promise.all([this.reach(MINE.aim, 0.7), this.tween(0.7, k => { this.mix = k; })]); }
    else { const near = Jake.frame(V(0, 0, 0), FWD, UP), at = MIDDLE.clone().addScaledVector(FWD, -0.20); at.y += 0.03; await Promise.all([this.arm('R', { at, along: FWD, top: LEFT }, 0.45), this.fold(jake.fingers, 'grip', 0.45), this.tween(0.45, k => { jake.lean = 0.06 + 0.30 * k; })]);
      const aim = { at: POSE.aim.at, along: EYE.clone().sub(POSE.aim.at).add(V(0, -0.06, 0)).normalize(), top: UP }; await Promise.all([this.arm('R', aim, 0.7), this.tween(0.7, k => { this.mix = Math.min(1, k * 1.6); jake.lean = 0.36 - 0.32 * k; })]); }
    ui.sound.cock();
  }
  async putDown() {
    const { ui, jake } = this, who = this.held; ui.quiet(); this.view = CAMERA.table;
    if (who === 'you') await Promise.all([this.reach(MINE.away, 0.7), this.tween(0.6, k => { this.mix = 1 - k; })]);
    else { await Promise.all([this.arm('R', { at: MIDDLE.clone().addScaledVector(FWD, -0.20).add(V(0, 0.03, 0)), along: FWD, top: LEFT }, 0.6), this.tween(0.6, k => { this.mix = 1 - k; jake.lean = 0.04 + 0.30 * k; })]); await Promise.all([this.arm('R', POSE.table.R, 0.5), this.fold(jake.fingers, null, 0.4), this.tween(0.5, k => { jake.lean = 0.34 - 0.28 * k; })]); }
    this.held = null; this.shape = {}; ui.sound.pat(); await this.wait(0.3);
  }
  async fire(at) {
    const { ui, jake } = this; ui.quiet(); ui.sound.shot(); if (!ui.calm) { ui.flash(); this.spark.visible = true; } this.life[at]--; this.score(); const dead = !this.life[at];
    const kick = this.job(0.45, k => { this.kick = Math.sin(Math.min(1, k * 1.3) * Math.PI) * (1 - k * 0.4); if (k > 0.2) this.spark.visible = false; }).then(() => { this.kick = 0; });
    if (at === 'you') await Promise.all([kick, this.tween(dead ? 0.5 : 1.3, k => ui.hurt(dead ? k : 1 - k))]);
    else { await Promise.all([kick, this.tween(0.16, k => { jake.lean = 0.06 - 0.34 * k; jake.nod = -0.25 * k; })]); if (dead) { await Promise.all([this.tween(0.9, k => { jake.lean = -0.28 + 0.98 * k; jake.nod = -0.25 + 0.95 * k; })]); ui.sound.shut(); } else { if (jake.lit) ui.sound.eye(); await this.tween(0.8, k => { jake.lean = -0.28 + 0.34 * k; jake.nod = -0.25 * (1 - k); }); } }
    await this.wait(0.4);
  }

  // ---- the question: four answers, one clock. True when it is right
  async quiz(you) {
    if (!this.deck.length) this.deck = this.mixed(QUIZ[this.chapter.name]); const { ui } = this, card = this.deck.pop(), exam = !card.options, options = exam ? ['True', 'False'] : this.mixed(card.options), right = exam ? +!card.is : options.indexOf(card.options[0]);
    const pick = await this.choose(exam ? 'True or false? ' + card.ask : card.ask, options, { grid: 2, seconds: SECONDS, title: you ? 'Your shot' : 'Jake asks' }), good = pick === right; ui.sound[good ? 'right' : 'wrong']();
    const b = [...ui.box.children[2].children]; b.forEach((x, i) => { x.disabled = true; if (i === right) x.className = 'right'; else if (i === pick) x.className = 'wrong'; });
    if (good) { await this.wait(1); if (!you) await this.choose('Right. You are safe.', ['Next']); return true; }
    await this.wait(1.4); await this.choose(`${pick < 0 ? 'Too late.' : 'Wrong.'} ${exam ? '' : 'The answer is: ' + card.options[0] + '. '}${card.why} (Slide 6-${card.slide}.)${you ? ' No shot for you.' : ''}`, ['Next']); return false;
  }
  mixed(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // Shows a line with buttons and waits for a press: gives the number of the button, or -1 when the time is up.
  choose(text, labels, { grid = 0, seconds = 0, title = 'Jake' } = {}) {
    const { ui } = this; return new Promise((done, fail) => {
      const over = i => { this.answer = null; this.jobs = this.jobs.filter(j => j !== timer); this.count.hide(); done(i); };
      ui.box.classList.toggle('quiz', !!grid); ui.say(text, Object.fromEntries(labels.map((l, i) => [grid ? `${i + 1}. ${l}` : l, () => this.answer?.(i)])), null); ui.box.children[0].textContent = title; ui.box.children[2].style.gridTemplateColumns = grid === 3 ? '1fr 1fr 1fr' : ''; if (grid) document.activeElement?.blur();
      if (seconds) this.count.show(seconds); let left = -1;
      const timer = { from: this.clock, seconds: seconds || Infinity, step: k => { if (!seconds) return; const s = Math.ceil(seconds * (1 - k)); this.count.set(seconds * (1 - k), seconds); if (s !== left) { left = s; if (s <= 10) ui.sound.tick(s <= 5 ? 1 : 0.5); } }, done: () => over(-1), fail };
      this.jobs.push(timer); this.seconds = seconds; this.answer = i => { if (i < labels.length) over(i); };
    });
  }
  key(e) { const n = '1234'.indexOf(e.key); if (n >= 0 && !e.repeat && this.ui.box.classList.contains('quiz')) this.answer?.(n); }
  score() { this.jake.lit = this.life.jake === 1;      // one life left: his right eye turns red, as in the test
    const hearts = n => '\u25A0'.repeat(n) + '\u25A1'.repeat(LIVES - n), { lives } = this.ui; lives.hidden = false; lives.setAttribute('aria-label', `You have ${this.life.you} lives, Jake has ${this.life.jake}`); lives.replaceChildren('YOU ', Object.assign(document.createElement('b'), { textContent: hearts(this.life.you) }), 'JAKE ', Object.assign(document.createElement('b'), { textContent: hearts(this.life.jake) })); }

  // ---- moving hands
  glide(now, to, seconds) { const from = { at: now.at.clone(), along: now.along.clone(), top: now.top.clone() }; return this.tween(seconds, k => { now.at = from.at.clone().lerp(to.at, k); for (const n of ['along', 'top']) now[n] = from[n].clone().lerp(to[n], k).normalize(); }); }
  arm(side, to, seconds) { return this.glide(this.jake.reach[side], to, seconds); }
  reach(to, seconds) { return this.glide(this.mine, to, seconds); }
  fold(shape, name, seconds) { const from = { ...shape }; return this.tween(seconds, k => { for (const n of ['grip', 'rock', 'scissors', 'paper']) shape[n] = (from[n] || 0) * (1 - k) + (n === name ? k : 0); }); }

  // ---- every frame
  update(dt, camera) {
    if (!this.on) return; this.clock += dt * this.speed;
    for (const j of [...this.jobs]) { if (!this.jobs.includes(j)) continue; const k = Math.min(1, (this.clock - j.from) / j.seconds); j.step?.(k); if (k >= 1) { this.jobs = this.jobs.filter(x => x !== j); j.done(); } }
    if (!this.inside) return; const { jake, gun, ui } = this, show = jake.reach.R, up = this.sway || 0, kick = this.kick || 0, his = this.held === 'jake'; for (const m of this.mats) m.color.setScalar(ui.lamp.value * 1.3);
    show.at.y += up; if (his) { show.at.addScaledVector(FWD, -0.07 * kick); show.at.y += 0.05 * kick; } const along = show.along; if (his && kick) show.along = along.clone().addScaledVector(UP, 0.45 * kick).normalize();
    jake.update(this.clock, dt, camera.position, ui.calm); show.at.y -= up; if (his) { show.at.addScaledVector(FWD, 0.07 * kick); show.at.y -= 0.05 * kick; } show.along = along;
    camera.updateMatrixWorld(); const m = this.mine, turn = v => v.clone().applyQuaternion(camera.quaternion), at = m.at.clone(), side = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * -at.z; at.x = Math.min(at.x, side * 0.62); at.y += up;      // on a narrow phone the hand comes closer to the middle if (this.held === 'you') { at.z += 0.05 * kick; at.y += 0.03 * kick; }
    const frame = Jake.frame(at.applyMatrix4(camera.matrixWorld), turn(m.along).addScaledVector(UP, this.held === 'you' ? 0.5 * kick : 0), turn(m.top)); this.hand.follow(frame); this.hand.visible = m.at.y > -0.6;
    ['grip', 'rock', 'scissors', 'paper'].forEach((n, i) => { this.hand.morphTargetInfluences[2 + i] = this.shape[n] || 0; });
    // the gun: on the table on its side, or in a hand, or on its way
    const a = THREE.MathUtils.degToRad(this.angle), to = FWD.clone().multiplyScalar(-Math.cos(a)).addScaledVector(LEFT, Math.sin(a)), across = to.clone().cross(UP), lying = new THREE.Matrix4().makeBasis(UP.clone().negate(), across, to.clone().negate()); if (lying.determinant() < 0) lying.makeBasis(UP, across, to.clone().negate());
    lying.setPosition(MIDDLE.clone().addScaledVector(to, -0.045)); this.shade.position.copy(MIDDLE).setY(TOP + 0.004); this.shade.rotation.y = Math.atan2(to.x, to.z) + Math.PI / 2; this.shade.visible = this.mix < 0.3;
    if (this.held && this.mix > 0) { const hand = (his ? jake.rightHand : frame).multiply(jake.gunAt), p = V(), p2 = V(), r = new THREE.Quaternion(), r2 = r.clone(), one = V(); lying.decompose(p, r, one); hand.decompose(p2, r2, one); lying.compose(p.lerp(p2, this.mix), r.slerp(r2, this.mix), V(1, 1, 1)); }
    gun.matrix.copy(lying); gun.matrixWorldNeedsUpdate = true; this.spark.position.set(0, 0.025, -0.24).applyMatrix4(lying);
  }
}

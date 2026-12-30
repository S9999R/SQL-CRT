import * as THREE from 'three';
// Moves Jake's bones directly: breathing, following you with his blank face, and pointing at the screen.
const YAW = THREE.MathUtils.degToRad(-20);                       // how he was turned in Blender
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW)), LEFT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW));
const q = () => new THREE.Quaternion(), rot = (axis, a) => q().setFromAxisAngle(axis, a), ease = t => t * t * (3 - 2 * t);
export const RAISE = 0.4, WAVE = 0.34;                            // his goodbye, in seconds: the arm comes up, then one swing to a side

export class Jake {
  constructor(root) {
    root.updateMatrixWorld(true); this.b = {};
    root.traverse(o => { if (o.isBone) { const w = o.getWorldQuaternion(q()); this.b[o.name] = { o, rest: o.quaternion.clone(), w, inv: w.clone().invert(), at: o.getWorldPosition(new THREE.Vector3()) }; } });
    this.point = 0; this.yaw = 0; this.pitch = 0; this.until = 0; this.held = false; this.out = 0; this.pressed = -9; this.makeGrip(root.getObjectByName('man')); this.device = this.makeDevice(); this.lit = false; this.glow = 0; this.eye = this.makeEye(); this.bye = false; this.byeAt = 0; this.wave = 0; this.target = new THREE.Vector3(0, 1, 0);
  }
  set(name, r) { const b = this.b[name]; b.o.quaternion.copy(b.rest).multiply(b.inv).multiply(r).multiply(b.w); }   // r is a turn in room axes
  // How the left hand holds the shock device. In Blender the hand is one stiff open shape, so its fingers are bent here, as two extra shapes of the mesh:
  // 0 = fingers around the box with the thumb waiting beside the button, 1 = the thumb pushed down.
  // Box axes: x to the fingertips' side, y to its top, z out of its front. The numbers for the open fingers are the ones in art/build_scene.py.
  makeGrip(mesh) {
    const W = this.b.handL.at, v = (...a) => new THREE.Vector3(...a), sum = (o, ...p) => { const r = o.clone(); for (let i = 0; i < p.length; i += 2) r.addScaledVector(p[i], p[i + 1]); return r; };
    const d = sum(W.clone().sub(this.b.foreL.at).normalize(), FWD, -0.10, UP, -0.35).normalize(), fw = sum(FWD, d, -FWD.dot(d)).normalize(), inn = d.clone().cross(fw).normalize(); if (inn.dot(LEFT) > 0) inn.negate();
    const Y = sum(v(), fw, 0.72, d, 0.69).normalize(), X = Y.clone().cross(inn).normalize(), C = sum(W, d, 0.072, fw, 0.008), box = (x, y, z) => sum(C, X, x, Y, y, inn, z), dir = (...p) => sum(v(), ...p).normalize();
    this.frame = { quat: q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, inn)), at: box(0, 0, 0.027) };
    const walk = (pts, len) => { for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); if (len <= l) return pts[i - 1].clone().lerp(pts[i], len / l); len -= l; } return pts.at(-1).clone(); };
    const digits = [0.072, 0.080, 0.075, 0.060].map((ln, i) => {
      const a = sum(W, d, 0.092 - 0.004 * Math.abs(i - 1), fw, 0.031 - i * 0.0205), b = sum(a, dir(d, 1, inn, 0.22), ln * 0.45), c = sum(b, dir(d, 1, inn, 0.75), ln * 0.32), e = sum(c, dir(d, 1, inn, 1.2), ln * 0.25), y = 0.036 - i * 0.019;
      const way = [a, box(i < 3 ? 0.034 : 0.043, y, 0.003), box(0.043, y - 0.001, 0.027), box(0.020, y - 0.003, 0.047)], hold = [a, ...[0.42, 0.72, 1].map(t => walk(way, t * ln * 1.18))];
      return { open: [a, b, c, e], hold, push: hold };
    });
    const t0 = sum(W, d, 0.028, fw, 0.026), t1 = sum(t0, dir(d, 1, fw, 0.9, inn, 0.3), 0.034), t2 = sum(t1, dir(d, 1, fw, 0.2, inn, 0.35), 0.034);
    digits.push({ open: [t0, t1, t2], hold: [t0, box(-0.047, 0.000, 0.036), box(-0.017, 0.016, 0.061)], push: [t0, box(-0.045, 0.002, 0.035), box(-0.004, 0.022, 0.050)] });
    // which part of the hand is a point on? The parts are separate pieces, so follow the triangles
    const P = mesh.geometry.attributes.position, I = mesh.geometry.index.array, par = [...Array(P.count).keys()], root = i => par[i] === i ? i : (par[i] = root(par[i])), seen = new Map(), at = i => v().fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(n => n.toFixed(4)).join(); seen.has(k) ? par[root(i)] = root(seen.get(k)) : seen.set(k, i); }
    for (let i = 0; i < I.length; i += 3) { par[root(I[i])] = root(I[i + 1]); par[root(I[i + 1])] = root(I[i + 2]); }
    const parts = new Map(); for (let i = 0; i < P.count; i++) if (at(i).distanceTo(W) < 0.25) { const k = root(i); parts.has(k) ? parts.get(k).push(i) : parts.set(k, [i]); }
    const back = mesh.matrixWorld.clone().invert(), hold = new Float32Array(P.count * 3), push = new Float32Array(P.count * 3), along = (p, i) => sum(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)], -1).normalize();
    for (const ids of parts.values()) {
      const mid = ids.reduce((m, i) => m.add(at(i)), v()).divideScalar(ids.length), size = Math.max(...ids.map(i => at(i).distanceTo(mid))); if (size > 0.055) continue;
      const g = digits.reduce((a, b) => { const far = o => o.open.reduce((m, p) => m.add(p), v()).divideScalar(o.open.length).distanceTo(mid); return far(b) < far(a) ? b : a; }); if (g.open.reduce((m, p) => m.add(p), v()).divideScalar(g.open.length).distanceTo(mid) > 0.012) continue;
      for (const i of ids) {
        const p = at(i), n = g.open.reduce((a, o, k) => o.distanceTo(p) < g.open[a].distanceTo(p) ? k : a, 0), from = p.clone().sub(g.open[n]);
        const bent = to => from.clone().applyQuaternion(q().setFromUnitVectors(along(g.open, n), along(to, n))).add(to[n]).applyMatrix4(back), h = bent(g.hold); this.bent = (this.bent || 0) + 1;
        h.clone().sub(p.applyMatrix4(back)).toArray(hold, i * 3); bent(g.push).sub(h).toArray(push, i * 3);
      }
    }
    mesh.geometry.morphTargetsRelative = true; mesh.geometry.morphAttributes.position = [hold, push].map(a => new THREE.BufferAttribute(a, 3)); mesh.updateMorphTargets(); mesh.material.needsUpdate = true; this.hands = mesh;
  }
  // the shock device: a small box with a red button, kept in the coat pocket on his left side
  makeDevice() {
    const d = new THREE.Group(), part = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, [].concat(color).map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }))); if (m.material.length === 1) m.material = m.material[0]; m.position.set(x, y, z); d.add(m); return m; };
    const g = k => [k, k, k * 0.9]; part(new THREE.BoxGeometry(0.062, 0.120, 0.022), [g(0.020), g(0.035), g(0.05), g(0.01), g(0.030), g(0.02)], 0, 0, 0); part(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 12).rotateX(Math.PI / 2), [g(0.012), g(0.012), g(0.012)], 0.001, 0.026, 0.0115);
    this.button = part(new THREE.CylinderGeometry(0.0135, 0.0145, 0.010, 10).rotateX(Math.PI / 2), [[0.30, 0.02, 0.015], [0.62, 0.05, 0.03], [0.2, 0.01, 0.01]], 0.001, 0.026, 0.016);
    this.led = part(new THREE.BoxGeometry(0.007, 0.007, 0.004), [[0.1, 0.9, 0.25]], 0.020, 0.052, 0.012); part(new THREE.BoxGeometry(0.005, 0.075, 0.005), [g(0.07)], -0.022, 0.096, 0);
    d.position.copy(this.frame.at); d.quaternion.copy(this.frame.quat); this.b.handL.o.attach(d); d.visible = false; return d;
  }
  // a small red light deep in his right eye hole; the halo is one soft sprite
  makeEye() {
    const at = this.b.head.at.clone().addScaledVector(LEFT, -0.038).addScaledVector(UP, 0.149), c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), new THREE.MeshBasicMaterial({ color: 0 })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.position.copy(at).addScaledVector(FWD, 0.106); halo.position.copy(at).addScaledVector(FWD, 0.135); halo.scale.setScalar(0.05); halo.userData.fx = true;
    this.b.head.o.attach(core); this.b.head.o.attach(halo); core.visible = false; return { core, halo };
  }
  // the test is over, or starts again
  calmDown() { this.lit = this.bye = false; }
  goodbye() { this.bye = true; this.byeAt = performance.now(); }
  get waves() { return this.bye ? Math.max(0, (performance.now() - this.byeAt) / 1000 - RAISE) / WAVE : 0; }          // how many times his hand has gone to one side
  hold(on) { this.held = on; if (on) this.until = 0; }
  press() { this.pressed = this.now; }
  gesture(now, seconds, target) { this.until = now + seconds; this.target = target; }
  update(now, dt, camera, calm) {
    this.now = now;
    const screen = this.target;
    const talking = now < this.until, k = 1 - Math.exp(-dt * 3), sway = calm ? 0 : 1;
    this.point = Math.max(0, Math.min(1, this.point + (talking ? dt : -dt) / 0.9)); const p = ease(this.point);
    const glance = talking && (now % 4.5) < 2, d = (glance ? screen : camera).clone().sub(this.b.head.at).normalize();
    const flat = Math.atan2(d.dot(LEFT), d.dot(FWD)), nod = -Math.asin(d.y);
    this.yaw += (THREE.MathUtils.clamp(flat, -1.0, 1.0) - this.yaw) * k; this.pitch += (THREE.MathUtils.clamp(nod, -0.35, 0.5) - this.pitch) * k;
    const br = Math.sin(now * 1.35) * sway, sl = Math.sin(now * 0.43) * sway, beat = talking ? Math.sin(now * 3.1) * Math.sin(now * 1.3) * sway : 0;
    this.set('spine', rot(LEFT, 0.006 * br + 0.015 * p).multiply(rot(FWD, 0.010 * sl)));
    this.set('chest', rot(LEFT, -0.012 * br).multiply(rot(UP, this.yaw * 0.12 - 0.10 * p)));
    this.set('head', rot(UP, this.yaw * 0.88 + 0.02 * sl).multiply(rot(LEFT, this.pitch * 0.8 + 0.05 * beat)).multiply(rot(FWD, 0.05 + 0.03 * sl)));
    // left arm: hanging, or down to the coat pocket on his left side, then out and up in front of his chest with the device
    this.out = Math.max(0, Math.min(1, this.out + (this.held ? dt : -dt) / 1.3)); const a = ease(Math.min(1, this.out / 0.45)), h = ease(Math.max(0, (this.out - 0.45) / 0.55)), push = Math.max(0, 1 - Math.abs(now - this.pressed - 0.12) / 0.12);
    const dir = (l, u, f) => new THREE.Vector3().addScaledVector(LEFT, l).addScaledVector(UP, u).addScaledVector(FWD, f).normalize(), Sl = this.b.upperL.at, El = this.b.foreL.at, Wl = this.b.handL.at;
    const turn = (from, pocket, out, up) => { const o = q().setFromUnitVectors(from, out); return q().slerp(q().setFromUnitVectors(from, pocket), a).slerp(o, h).slerp(o.clone().slerp(q().setFromUnitVectors(from, up), h), h); };
    const Lu = turn(El.clone().sub(Sl).normalize(), dir(0.28, -0.80, -0.52), dir(0.34, -0.93, 0.10), dir(0.00, -0.86, 0.50)).premultiply(rot(FWD, 0.010 * br)), along = Wl.clone().sub(El).normalize(), Lf = turn(along, dir(-0.10, -0.93, 0.36), dir(0.30, -0.05, 0.95), dir(-0.42, 0.78, 0.47));
    // the front of the box looks at you with its top up; the wrist and the forearm share that turn
    const face = dir(-0.34, 0.10 - 0.05 * push, 0.92), side = UP.clone().addScaledVector(LEFT, -0.12).cross(face).normalize(), show = q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, face.clone().cross(side), face)).multiply(this.frame.quat.clone().invert());
    const wrist = Lf.clone().invert().multiply(show); if (wrist.w < 0) wrist.set(-wrist.x, -wrist.y, -wrist.z, -wrist.w); const twist = rot(along, 2 * Math.atan2(along.dot(wrist), wrist.w) * h); Lf.multiply(twist); const bend = q().slerp(Lf.clone().invert().multiply(show), h);
    this.set('upperL', Lu); this.set('foreL', Lu.clone().invert().multiply(Lf).multiply(rot(LEFT, (-0.05 + 0.02 * sl) * (1 - a)))); this.set('handL', bend);
    this.hands.morphTargetInfluences[0] = ease(Math.max(0, Math.min(1, (this.out - 0.2) / 0.2))); this.hands.morphTargetInfluences[1] = ease(push);
    this.device.visible = this.out > 0.40; this.button.position.z = 0.016 - 0.005 * push; this.led.material.color.setRGB(...(now - this.pressed < 1 ? [1.6, 0.1, 0.05] : [0.1, 0.9, 0.25]));
    // the eye comes up slowly, then breathes a little
    this.glow = Math.max(0, Math.min(1, this.glow + (this.lit ? dt : -dt) / 0.7)); const lum = ease(this.glow) * (1 + 0.15 * sl); this.eye.core.visible = this.glow > 0; this.eye.core.material.color.setRGB(4 * lum, 0.12 * lum, 0.06 * lum); this.eye.halo.material.color.setRGB(0.9 * lum, 0.03 * lum, 0.015 * lum);
    // right arm: aim the elbow part of the way, then the forearm and open hand at the glass
    const S = this.b.upperR.at, E = this.b.foreR.at, W = this.b.handR.at, to = screen.clone().sub(S).normalize();
    const upper = to.clone().multiplyScalar(0.62).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    const fore = to.clone().add(new THREE.Vector3(0, 0.30 + 0.10 * beat, 0)).normalize();
    const Ru = q().slerp(q().setFromUnitVectors(E.clone().sub(S).normalize(), upper), p).premultiply(rot(FWD, -0.010 * br));
    const Rf = q().slerp(q().setFromUnitVectors(W.clone().sub(E).normalize(), fore), p);
    // or raise it, open hand towards you, and wave goodbye
    this.wave = Math.max(0, Math.min(1, this.bye ? (performance.now() - this.byeAt) / 1000 / RAISE : this.wave - dt / 0.8)); const w = ease(this.wave), swing = this.waves * Math.PI, tilt = Math.sin(swing) * w, down = W.clone().sub(E).normalize();
    Ru.slerp(q().setFromUnitVectors(E.clone().sub(S).normalize(), dir(-0.62, -0.62, 0.30)), w);
    Rf.slerp(rot(FWD, 0.30 * tilt).multiply(q().setFromUnitVectors(down, dir(-0.18, 0.95, 0.22))), w);
    this.set('upperR', Ru); this.set('foreR', Ru.clone().invert().multiply(Rf)); this.set('handR', rot(LEFT, 0.12 * beat * p).multiply(rot(FWD, 0.18 * Math.sin(swing - 0.9) * w)));
  }
}

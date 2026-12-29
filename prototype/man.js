import * as THREE from 'three';
// Moves Jake's bones directly: breathing, following you with his blank face, and pointing at the screen.
const YAW = THREE.MathUtils.degToRad(-20);                       // how he was turned in Blender
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW)), LEFT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW));
const q = () => new THREE.Quaternion(), rot = (axis, a) => q().setFromAxisAngle(axis, a), ease = t => t * t * (3 - 2 * t);

export class Jake {
  constructor(root) {
    root.updateMatrixWorld(true); this.b = {};
    root.traverse(o => { if (o.isBone) { const w = o.getWorldQuaternion(q()); this.b[o.name] = { o, rest: o.quaternion.clone(), w, inv: w.clone().invert(), at: o.getWorldPosition(new THREE.Vector3()) }; } });
    this.point = 0; this.yaw = 0; this.pitch = 0; this.until = 0; this.held = false; this.out = 0; this.pressed = -9; this.device = this.makeDevice(); this.target = new THREE.Vector3(0, 1, 0);
  }
  set(name, r) { const b = this.b[name]; b.o.quaternion.copy(b.rest).multiply(b.inv).multiply(r).multiply(b.w); }   // r is a turn in room axes
  // the shock device: a small box with a red button, kept inside the jacket
  makeDevice() {
    const d = new THREE.Group(), part = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, [].concat(color).map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) }))); if (m.material.length === 1) m.material = m.material[0]; m.position.set(x, y, z); d.add(m); return m; };
    const g = k => [k, k, k * 0.9]; part(new THREE.BoxGeometry(0.062, 0.125, 0.028), [g(0.020), g(0.035), g(0.05), g(0.01), g(0.030), g(0.02)], 0, 0, 0);
    this.button = part(new THREE.CylinderGeometry(0.017, 0.019, 0.014, 10).rotateX(Math.PI / 2), [[0.30, 0.02, 0.015], [0.62, 0.05, 0.03], [0.2, 0.01, 0.01]], 0, 0.022, 0.018);
    this.led = part(new THREE.BoxGeometry(0.007, 0.007, 0.004), [[0.1, 0.9, 0.25]], 0.019, 0.050, 0.015); part(new THREE.BoxGeometry(0.005, 0.075, 0.005), [g(0.07)], -0.022, 0.098, 0);
    const hand = this.b.handL; d.position.copy(hand.at).addScaledVector(UP, -0.105).addScaledVector(LEFT, -0.028); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), LEFT).multiply(rot(new THREE.Vector3(0, 0, 1), Math.PI));
    hand.o.attach(d); d.visible = false; return d;
  }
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
    // left arm: hanging, or into the jacket and out again with the device held up
    this.out = Math.max(0, Math.min(1, this.out + (this.held ? dt : -dt) / 1.3)); const a = ease(Math.min(1, this.out / 0.45)), h = ease(Math.max(0, (this.out - 0.45) / 0.55)), push = Math.max(0, 1 - Math.abs(now - this.pressed - 0.12) / 0.12);
    const dir = (l, u, f) => new THREE.Vector3().addScaledVector(LEFT, l).addScaledVector(UP, u).addScaledVector(FWD, f).normalize(), Sl = this.b.upperL.at, El = this.b.foreL.at, Wl = this.b.handL.at;
    const turn = (from, pocket, up) => q().slerp(q().setFromUnitVectors(from, pocket), a).slerp(q().setFromUnitVectors(from, up), h);
    const Lu = turn(El.clone().sub(Sl).normalize(), dir(0.45, -0.85, -0.1), dir(0.22, -0.90, 0.30)).premultiply(rot(FWD, 0.010 * br)), Lf = turn(Wl.clone().sub(El).normalize(), dir(-0.75, 0.25, 0.5), dir(-0.30, 0.80, 0.55 + 0.12 * push)).multiply(rot(UP, 1.2 * h));
    this.set('upperL', Lu); this.set('foreL', Lu.clone().invert().multiply(Lf).multiply(rot(LEFT, (-0.05 + 0.02 * sl) * (1 - a)))); this.set('handL', rot(LEFT, 0.1 * push));
    this.device.visible = this.out > 0.42; this.button.position.z = 0.018 - 0.008 * push; this.led.material.color.setRGB(...(now - this.pressed < 1 ? [1.6, 0.1, 0.05] : [0.1, 0.9, 0.25]));
    // right arm: aim the elbow part of the way, then the forearm and open hand at the glass
    const S = this.b.upperR.at, E = this.b.foreR.at, W = this.b.handR.at, to = screen.clone().sub(S).normalize();
    const upper = to.clone().multiplyScalar(0.62).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    const fore = to.clone().add(new THREE.Vector3(0, 0.30 + 0.10 * beat, 0)).normalize();
    const Ru = q().slerp(q().setFromUnitVectors(E.clone().sub(S).normalize(), upper), p).premultiply(rot(FWD, -0.010 * br));
    const Rf = q().slerp(q().setFromUnitVectors(W.clone().sub(E).normalize(), fore), p);
    this.set('upperR', Ru); this.set('foreR', Ru.clone().invert().multiply(Rf)); this.set('handR', rot(LEFT, 0.12 * beat * p));
  }
}

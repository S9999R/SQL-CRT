import * as THREE from 'three';
// Moves Jake's bones directly: breathing, following you with his blank face, and pointing at the screen.
const YAW = THREE.MathUtils.degToRad(-20);                       // how he was turned in Blender
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW)), LEFT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW));
const q = () => new THREE.Quaternion(), rot = (axis, a) => q().setFromAxisAngle(axis, a), ease = t => t * t * (3 - 2 * t);

export class Jake {
  constructor(root) {
    root.updateMatrixWorld(true); this.b = {};
    root.traverse(o => { if (o.isBone) { const w = o.getWorldQuaternion(q()); this.b[o.name] = { o, rest: o.quaternion.clone(), w, inv: w.clone().invert(), at: o.getWorldPosition(new THREE.Vector3()) }; } });
    this.point = 0; this.yaw = 0; this.pitch = 0; this.until = 0; this.target = new THREE.Vector3(0, 1, 0);
  }
  set(name, r) { const b = this.b[name]; b.o.quaternion.copy(b.rest).multiply(b.inv).multiply(r).multiply(b.w); }   // r is a turn in room axes
  gesture(now, seconds, target) { this.until = now + seconds; this.target = target; }
  update(now, dt, camera, calm) {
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
    this.set('upperL', rot(FWD, 0.010 * br)); this.set('foreL', rot(LEFT, -0.05 + 0.02 * sl));
    // right arm: aim the elbow part of the way, then the forearm and open hand at the glass
    const S = this.b.upperR.at, E = this.b.foreR.at, W = this.b.handR.at, to = screen.clone().sub(S).normalize();
    const upper = to.clone().multiplyScalar(0.62).add(new THREE.Vector3(0, -0.75, 0)).normalize();
    const fore = to.clone().add(new THREE.Vector3(0, 0.30 + 0.10 * beat, 0)).normalize();
    const Ru = q().slerp(q().setFromUnitVectors(E.clone().sub(S).normalize(), upper), p).premultiply(rot(FWD, -0.010 * br));
    const Rf = q().slerp(q().setFromUnitVectors(W.clone().sub(E).normalize(), fore), p);
    this.set('upperR', Ru); this.set('foreR', Ru.clone().invert().multiply(Rf)); this.set('handR', rot(LEFT, 0.12 * beat * p));
  }
}

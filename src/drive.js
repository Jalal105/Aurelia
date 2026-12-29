import { sample, path, tangent, obstacles, vec } from "./world.js";
import { MathUtils as M } from "three";
const clamp = M.clamp;
// Peak friction coefficient, rolling drag, suspension excitation.
export const surfaces = {
  Asphalt: [1.18, 0.014, 0.001],
  Gravel: [0.73, 0.055, 0.018],
  Sand: [0.49, 0.14, 0.026],
  Grass: [0.64, 0.081, 0.021],
};
export class Drive {
  constructor() {
    this.abs = this.tc = this.esc = true;
    this.reset(0);
  }
  reset(i) {
    const d = tangent(i);
    Object.assign(this, {
      x: path[i].x - d.z * 2.3,
      z: path[i].z + d.x * 2.3,
      yaw: Math.atan2(-d.x, -d.z),
      speed: 0,
      side: 0,
      spin: 0,
      steer: 0,
      roll: 0,
      pitch: 0,
      bounce: 0,
      vertical: 0,
      slip: 0,
      info: sample(path[i].x, path[i].z),
    });
  }
  step(dt, input, wet) {
    const { gas, brake, turn, hand } = input;
    const info = (this.info = sample(this.x, this.z));
    const [base, resist, rough] = surfaces[info.surface];
    const mu = base * (1 - wet * (info.surface === "Asphalt" ? 0.32 : 0.17)),
      v = this.speed,
      u = Math.abs(v);
    this.steer = M.damp(
      this.steer,
      (turn * 0.55) / (1 + 0.00195 * v * v),
      10,
      dt,
    );
    const stop = v >= 0 ? brake : gas;
    const stopping = stop && u > 0.24;
    const demand = stopping
      ? -Math.sign(v) * stop * 15
      : (gas * 9) / (1 + u * 0.021) - brake * 5;
    const limit = 9.81 * mu;
    const locked = stopping && !this.abs && Math.abs(demand) > limit;
    const spinning = !stopping && !this.tc && Math.abs(demand) > limit;
    const ax = clamp(demand, -limit, limit) * (locked || spinning ? 0.73 : 1);
    const drag = resist * 9.81 + 0.00115 * v * v + (hand ? 4.8 : 0);
    const next = v + ax * dt;
    this.speed = clamp(
      Math.sign(next) * Math.max(0, Math.abs(next) - drag * dt),
      -12,
      78,
    );
    // Bicycle model in body axes. Front load rises as the car decelerates.
    const load = clamp(0.5 - ax * 0.016, 0.32, 0.68);
    const angleF =
      Math.atan2(this.side + 1.36 * this.spin, Math.max(3, u)) -
      Math.sign(v) * this.steer;
    const angleR = Math.atan2(this.side - 1.36 * this.spin, Math.max(3, u));
    const tire = (a) => -Math.sin(1.38 * Math.atan(9 * a));
    const grip =
      limit * Math.sqrt(Math.max(0.33, 1 - 0.67 * (ax / limit) ** 2));
    const f = grip * load * tire(angleF) * (locked ? 0.19 : 1);
    const r =
      grip * (1 - load) * tire(angleR) * (hand ? 0.22 : spinning ? 0.42 : 1);
    this.spin += ((f - r) * 0.94 - this.spin * 0.52) * dt;
    if (this.esc && !hand)
      this.spin = M.damp(
        this.spin,
        clamp(
          (v * this.steer) / 2.72,
          -limit / Math.max(3, u),
          limit / Math.max(3, u),
        ),
        4,
        dt,
      );
    this.spin *= Math.min(1, u * 0.67);
    this.side += (f + r - v * this.spin) * dt;
    this.side *= Math.exp(-dt * (u < 3 ? 10 : this.esc && !hand ? 1.9 : 0.49));
    this.slip = Math.abs(angleR) + (locked || spinning ? 0.36 : 0);
    this.yaw += this.spin * dt;
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    this.x += (-s * this.speed - c * this.side) * dt;
    this.z += (-c * this.speed + s * this.side) * dt;
    for (const [x, z, radius] of obstacles) {
      const dx = this.x - x,
        dz = this.z - z,
        d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        const d = Math.sqrt(d2) || 0.001;
        this.x = x + (dx * radius) / d;
        this.z = z + (dz * radius) / d;
        this.speed *= -0.24;
        this.side *= 0.2;
        this.spin = 0;
      }
    }
    if (this.x < -48 || this.x > 735 || Math.abs(this.z) > 614) {
      this.x = clamp(this.x, -48, 735);
      this.z = clamp(this.z, -614, 614);
      this.speed *= -0.35;
    }
    this.roll = M.damp(this.roll, -(f + r) * 0.008, 7, dt);
    this.pitch = M.damp(this.pitch, ax * 0.006, 6, dt);
    const road =
      rough * Math.sin(this.z * 1.5 + this.x * 0.7) * Math.min(1, u * 0.15);
    this.vertical += ((road - this.bounce) * 290 - this.vertical * 15) * dt;
    this.bounce += this.vertical * dt;
  }
}
export function follow(car, camera, d, dt, inside, brake) {
  const { root, body, wheels, tail, dash, gauges } = car;
  root.position.set(d.x, 0, d.z);
  root.rotation.y = d.yaw;
  body.visible = !inside;
  dash.visible = inside;
  body.position.y = d.bounce;
  body.rotation.set(d.pitch, 0, d.roll);
  wheels.forEach(({ anchor, spin, front }) => {
    spin.rotation.x -= (d.speed * dt) / 0.36;
    anchor.rotation.y = front ? d.steer : 0;
  });
  tail.color.r = brake ? 14 : 3;
  gauges.forEach(
    (g, i) => (g.visible = i <= (Math.abs(d.speed) % 13) * 1.4 + 2),
  );
  const a = inside
    ? d.yaw
    : (camera.userData.yaw = M.damp(
        camera.userData.yaw ?? d.yaw,
        d.yaw,
        8,
        dt,
      ));
  const local = (x, y, z) =>
    vec(x, y, z)
      .applyAxisAngle(vec(0, 1, 0), a)
      .add(root.position);
  camera.position.copy(
    inside
      ? local(-0.35, 1.14 + d.bounce, 0.046)
      : local(0, 2.03 + d.bounce * 0.28, 6.24 + Math.abs(d.speed) * 0.016),
  );
  camera.lookAt(inside ? local(-0.35, 1, -12) : local(0, 0.82, -4.75));
  camera.fov = inside ? 76 : 54 + Math.abs(d.speed) * 0.19;
  camera.updateProjectionMatrix();
}

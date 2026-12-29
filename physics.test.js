import assert from "node:assert/strict";
import { Drive } from "./src/drive.js";
import { sample, curve } from "./src/world.js";
const run = (wet, assists, turn = 0) => {
  const d = new Drive();
  d.x = 2;
  d.z = -25;
  d.yaw = 0;
  d.abs = d.tc = d.esc = assists;
  for (let j = 0; j < 360; j++)
    d.step(1 / 120, { gas: 1, brake: 0, turn, hand: false }, wet);
  const speed = d.speed,
    z = d.z;
  d.speed = 20;
  for (let j = 0; j < 900 && d.speed > 0.3; j++)
    d.step(1 / 120, { gas: 0, brake: 1, turn: 0, hand: false }, wet);
  return { speed, distance: z - d.z, x: d.x, yaw: d.yaw };
};
const dry = run(0, true),
  wet = run(1, true),
  locked = run(1, false);
console.log({ dry, wet, locked, length: curve.getLength() });
assert(dry.distance < wet.distance);
assert(wet.distance < locked.distance);
assert(run(0, true, 1).x < 2);
assert(run(0, true, -1).x > 2);
for (const [x, z, name] of [
  [1, 0, "Asphalt"],
  [-30, 0, "Sand"],
  [100, -150, "Gravel"],
  [100, 0, "Grass"],
])
  assert.equal(sample(x, z).surface, name);
// A steering bot verifies that all 20 timing gates are reachable in order.
import { path } from "./src/world.js";
for (const wetness of [0, 1]) {
  const car = new Drive();
  let gate = 1;
  for (let j = 0; j < 24000 && gate <= 20; j++) {
    const target = path[(car.info.index + 5) % 800];
    const error = Math.atan2(car.x - target.x, car.z - target.z) - car.yaw;
    const turn = Math.max(-1, Math.min(1, Math.sin(error) * 1.45));
    car.step(
      1 / 120,
      { turn, gas: car.speed < 18 ? 1 : 0, brake: 0, hand: false },
      wetness,
    );
    const p = path[(gate * 40) % 800];
    if (Math.hypot(car.x - p.x, car.z - p.z) < 6.3) gate++;
  }
  console.log({ wetness, gate });
  assert.equal(gate, 21);
}

import * as T from "three";
import { path, tangent, box, vec, world, vecColor } from "./world.js";
import { surfaces, U } from "./wet.js";
import { lighting } from "./scene.js";
import { buildCar } from "./car.js";
import { Drive, follow } from "./drive.js";
import { weather, audio } from "./weather.js";
const $ = (id) => document.getElementById(id);
const state = {
  clock: U(0),
  rain: U(0),
  warm: U(0.91),
  Wetness: U(0.78),
  PuddleMask: U(0.94),
  sun: U(vec()),
  inside: U(0),
  bloom: U(0.23),
  threshold: U(1.45),
  mist: U(0.0019),
  lift: U(vec()),
  gain: U(vec(1, 1, 1)),
  balance: U(vec(1, 1, 1)),
  contrast: U(1.08),
  gamma: U(1),
  saturation: U(1.08),
};
const { scene, camera, renderer, draw, resize } = lighting(state);
const materials = surfaces(state),
  ground = world(scene, materials.road, materials.lake);
const car = buildCar(scene, materials.paint),
  drive = new Drive(),
  rainFX = weather(scene),
  keys = new Set();
let high = true,
  frame = 0,
  mode = 0,
  paused = false,
  mute = false,
  synth,
  manual = false,
  trial = false,
  gate = 1,
  elapsed = 0,
  best = Infinity;
const modes = [
  ["SUNSET", 0, 0.91, 0.78],
  ["DAYLIGHT", 0, 0, 0],
  ["STORM", 1, 0.26, 1],
  ["DYNAMIC", 0, 0, 0],
];
const marker = new T.Group();
scene.add(marker);
const banner = new T.MeshBasicMaterial({
  color: vecColor(1.18, 1.7, 0.03),
  side: T.DoubleSide,
});
for (let s of [-1, 1]) {
  box(marker, banner, s * 5.6, 2.5, 0, 0.34, 5, 0.19);
  box(marker, banner, s * 5, 4.9, 0, 1.56, 0.22, 0.19);
}
marker.visible = false;
function nextGate() {
  const i = (gate * 40) % 800,
    d = tangent(i);
  marker.position.copy(path[i]);
  marker.rotation.y = Math.atan2(-d.x, -d.z);
}
function reset() {
  drive.reset(trial ? (gate - 1) * 40 : drive.info.index);
  camera.userData.yaw = drive.yaw;
  frame = 0;
}
function toggleTrial() {
  trial = !trial;
  gate = 1;
  elapsed = 0;
  marker.visible = trial;
  if (trial) {
    reset();
    nextGate();
  }
  $("trial").innerText = $("start").innerText = trial
    ? "END TRIAL · T"
    : "TIME TRIAL · T";
  if (paused) menu();
}
function menu() {
  paused = !paused;
  $("panel").hidden = !paused;
  keys.clear();
  synth?.(drive, 0, true);
}
function climate() {
  mode = (mode + 1) % 4;
  manual = false;
}
function view() {
  state.inside.value = 1 - state.inside.value;
  frame = 0;
}
function sound() {
  mute = !mute;
  $("sound").innerText = mute ? "Unmute · M" : "Mute · M";
  synth?.(drive, state.rain.value, mute || paused);
}
const actions = {
  KeyC: view,
  KeyT: toggleTrial,
  KeyV: climate,
  KeyR: reset,
  Escape: menu,
  KeyM: sound,
};
function unlock() {
  if (!synth && window.AudioContext) synth = audio();
}
onkeydown = (e) => {
  unlock();
  if (e.code === "Space") e.preventDefault();
  if (!e.repeat) actions[e.code]?.();
  keys.add(e.code);
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();
  if (!paused) menu();
};
for (const [id, fn] of Object.entries({
  view,
  trial: toggleTrial,
  start: toggleTrial,
  weather: climate,
  tune: menu,
  resume: menu,
  reset,
  sound,
}))
  $(id).onclick = () => {
    unlock();
    fn();
    $(id).blur();
  };
document.querySelectorAll("[data-key]").forEach((b) => {
  b.onpointerdown = (e) => {
    unlock();
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.key);
  };
  b.onlostpointercapture = () => keys.delete(b.dataset.key);
});
for (const [key, name] of Object.entries({
  abs: "ABS",
  tc: "Traction control",
  esc: "Stability control",
  high: "High resolution",
})) {
  const row = document.createElement("label");
  row.innerHTML = name + "<input type=checkbox checked>";
  row.lastChild.onchange = (e) => {
    if (key === "high") {
      high = e.target.checked;
      resize(high);
      frame = 0;
    } else drive[key] = e.target.checked;
  };
  $("assists").append(row);
}
for (const [key, max] of Object.entries({
  Wetness: 1,
  PuddleMask: 1,
  bloom: 0.8,
  threshold: 4,
  contrast: 1.5,
  saturation: 2,
  gamma: 2,
})) {
  const row = document.createElement("label");
  row.innerHTML =
    key +
    '<input type=range min="' +
    (["gamma", "contrast"].includes(key) ? 0.5 : 0) +
    '" max="' +
    max +
    '" step=".01" value="' +
    state[key].value +
    '">';
  row.lastChild.oninput = (e) => {
    state[key].value = +e.target.value;
    if (key === "Wetness") manual = true;
  };
  if (key === "Wetness") row.lastChild.id = "wet";
  $("sliders").append(row);
}
const map = $("map").getContext("2d");
function hud() {
  const u = Math.abs(drive.speed);
  $("speed").textContent = String(Math.round(u * 3.6)).padStart(3, "0");
  $("gear").textContent =
    u < 0.25
      ? "N"
      : drive.speed < 0
        ? "R"
        : Math.min(6, 1 + Math.floor(u / 13));
  $("meter").style.clipPath = "inset(0 " + (100 - (u % 13) * 7.69) + "% 0 0)";
  $("surface").textContent = (
    drive.info.surface +
    "  /  " +
    Math.round(state.Wetness.value * 100) +
    "% WET"
  ).toUpperCase();
  $("weather").textContent = modes[mode][0] + "  ↻";
  $("race").innerHTML = trial
    ? '<small class="lime">GATE ' +
      gate +
      " / 20 &nbsp; · &nbsp; " +
      Math.round(car.root.position.distanceTo(marker.position)) +
      " M</small><br>" +
      elapsed.toFixed(2) +
      " S"
    : isFinite(best)
      ? "BEST LAP &nbsp; " + best.toFixed(2) + " S"
      : "";
  map.clearRect(0, 0, 320, 320);
  map.save();
  map.translate(160, 160);
  map.rotate(drive.yaw);
  map.scale(0.92, 0.92);
  map.translate(-drive.x, -drive.z);
  map.beginPath();
  for (const p of path) map.lineTo(p.x, p.z);
  map.strokeStyle = "#141d26";
  map.lineWidth = 18;
  map.stroke();
  map.strokeStyle = "white";
  map.lineWidth = 10;
  map.stroke();
  map.beginPath();
  map.moveTo(0, -150);
  map.lineTo(450, -150);
  map.strokeStyle = "#af987c";
  map.lineWidth = 5;
  map.stroke();
  if (trial) {
    map.fillStyle = "#dbff43";
    map.beginPath();
    map.arc(marker.position.x, marker.position.z, 14, 0, 7);
    map.fill();
  }
  map.restore();
  map.fillStyle = "#dbff43";
  map.beginPath();
  map.moveTo(160, 134);
  map.lineTo(179, 180);
  map.lineTo(160, 170);
  map.lineTo(141, 180);
  map.closePath();
  map.lineWidth = 5;
  map.strokeStyle = "#17242e";
  map.stroke();
  map.fill();
}
onresize = () => {
  resize(high);
  frame = 0;
};
onresize();
let last = performance.now(),
  acc = 0,
  prev = [];
function loop(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  const pad = navigator.getGamepads?.()[0];
  const buttons = pad?.buttons.map((b) => b.pressed) || [];
  [
    [0, view],
    [3, climate],
    [9, menu],
    [2, reset],
  ].forEach(([i, fn]) => {
    if (buttons[i] && !prev[i]) fn();
  });
  prev = buttons;
  if (!paused || frame === 0) {
    const step = paused ? 0 : dt;
    const time = (state.clock.value += step);
    const cycle = 0.5 - 0.5 * Math.cos(time * 0.045),
      dynamic = mode === 3;
    const damp = (k, target, rate) =>
      (state[k].value = T.MathUtils.damp(state[k].value, target, rate, step));
    damp(
      "rain",
      dynamic ? T.MathUtils.smoothstep(cycle, 0.42, 0.86) : modes[mode][1],
      1,
    );
    damp("warm", dynamic ? 1 - cycle : modes[mode][2], 0.74);
    if (!manual) damp("Wetness", dynamic ? cycle : modes[mode][3], 0.32);
    $("wet").value = state.Wetness.value;
    const rain = state.rain.value,
      wet = state.Wetness.value;
    state.mist.value = 0.0019 + 0.006 * rain;
    state.balance.value.set(
      1 + 0.05 * state.warm.value - 0.12 * rain,
      1,
      1 + 0.08 * rain,
    );
    const down = (a, b) => +(keys.has(a) || keys.has(b));
    const axis = pad?.axes[0] || 0;
    const input = {
      gas: down("KeyW", "ArrowUp") || pad?.buttons[7]?.value || 0,
      brake: down("KeyS", "ArrowDown") || pad?.buttons[6]?.value || 0,
      turn:
        down("KeyA", "ArrowLeft") - down("KeyD", "ArrowRight") ||
        (Math.abs(axis) > 0.1 ? -axis : 0),
      hand: keys.has("Space") || buttons[1],
    };
    acc += step;
    while (acc >= 1 / 120) {
      drive.step(1 / 120, input, wet);
      acc -= 1 / 120;
      if (trial) {
        elapsed += 1 / 120;
        if (
          Math.hypot(drive.x - marker.position.x, drive.z - marker.position.z) <
          6.3
        ) {
          if (++gate > 20) {
            best = Math.min(best, elapsed);
            toggleTrial();
          } else nextGate();
        }
      }
    }
    follow(
      car,
      camera,
      drive,
      step,
      state.inside.value,
      input.brake || input.hand,
    );
    rainFX(time, step, drive, rain, wet, camera);
    synth?.(drive, rain, mute || paused);
    draw(car.root, () =>
      materials.reflect(renderer, scene, camera, ground, car.root, frame, high),
    );
    hud();
    frame++;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

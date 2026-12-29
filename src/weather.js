import * as T from "three";
import { mesh } from "./world.js";
export const windshield = `
vec2 glass(vec2 uv,out float blade){
 vec2 q=uv-vec2(.52,-.16);float a=atan(q.x,q.y);
 float sweep=sin(clock*4.)*1.12;
 float rim=1.-smoothstep(.81,.84,length(q));
 blade=rim*(1.-smoothstep(.008,.016,abs(a-sweep)))*.95;
 float clear=rim*(1.-smoothstep(.02,.52,abs(a-sweep)));
 vec2 p=uv*vec2(53.,29.);p.y+=clock*(.12+hash(vec2(floor(p.x),2.))*1.24);
 vec2 d=fract(p)-.5;float radius=hash(floor(p))*.31;
 return d*(1.-smoothstep(radius,radius+.045,length(d)))*.056*rain*(1.-clear);
}`;
export function weather(scene) {
  const streaks = new Float32Array(1600 * 6),
    spray = new Float32Array(500 * 3).fill(-500);
  const line = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      color: 0xb8cde3,
      transparent: true,
      depthWrite: false,
    }),
  );
  const drops = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xccddea,
      size: 0.072,
      transparent: true,
      depthWrite: false,
    }),
  );
  for (const [o, a] of [
    [line, streaks],
    [drops, spray],
  ]) {
    o.frustumCulled = false;
    o.geometry.setAttribute("position", new T.BufferAttribute(a, 3));
    scene.add(o);
  }
  const seeds = Array.from({ length: 1600 }, () => [
    Math.random() * 36,
    Math.random() * 14,
    Math.random() * 36,
  ]);
  let cursor = 0;
  const mod = (v, n) => v - n * Math.floor(v / n);
  return function update(t, dt, d, rain, wet, camera) {
    line.material.opacity = 0.31 * rain;
    line.visible = rain > 0.005;
    const { x, z } = camera.position;
    if (line.visible)
      seeds.forEach(([a, b, c], i) => {
        const X = x + mod(a + t * 3 - x, 36) - 18,
          Z = z + mod(c + t - z, 36) - 18,
          Y = mod(b - t * 19, 14);
        streaks.set(
          [X, Y, Z, X + 0.049, Math.max(0.01, Y - 0.32), Z + 0.017],
          i * 6,
        );
      });
    line.geometry.attributes.position.needsUpdate = true;
    for (let j = 0; j < spray.length; j += 3) spray[j + 1] -= dt * 1.8;
    const asphalt = d.info.surface === "Asphalt",
      speed = Math.abs(d.speed);
    drops.material.color.setHex(
      asphalt ? 0xcadeef : d.info.surface === "Grass" ? 0x8b924f : 0xc89962,
    );
    drops.material.opacity = 0.47;
    drops.material.size = asphalt ? 0.074 : 0.115;
    function emit(x, y, z) {
      spray.set([x, y, z], cursor);
      cursor = (cursor + 3) % spray.length;
    }
    for (
      let i = 0;
      i < Math.floor(dt * speed * 35 * (asphalt ? wet : 1));
      i++
    ) {
      const offset =
          (Math.random() > 0.5 ? 1 : -1) * (0.8 + Math.random() * 0.42),
        back = 1.6 + Math.random() * 1.3;
      emit(
        d.x + Math.cos(d.yaw) * offset + Math.sin(d.yaw) * back,
        0.09 + Math.random() * Math.min(0.93, speed * 0.043),
        d.z - Math.sin(d.yaw) * offset + Math.cos(d.yaw) * back,
      );
    }
    for (let i = 0; i < dt * rain * 1350; i++)
      emit(
        x + Math.random() * 16 - 8,
        Math.random() * 0.13,
        z + Math.random() * 16 - 8,
      );
    drops.geometry.attributes.position.needsUpdate = true;
  };
}
// Synthesized engine harmonics, road noise and tire scrub. Created on user input.
export function audio() {
  const a = new AudioContext(),
    osc = a.createOscillator(),
    gain = a.createGain();
  osc.type = "triangle";
  gain.gain.value = 0.047;
  osc.connect(gain).connect(a.destination);
  osc.start();
  const noise = a.createBufferSource(),
    b = a.createBuffer(1, a.sampleRate, a.sampleRate);
  const channel = b.getChannelData(0);
  for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
  noise.buffer = b;
  noise.loop = true;
  const filter = a.createBiquadFilter(),
    g = a.createGain();
  filter.type = "bandpass";
  noise.connect(filter).connect(g).connect(a.destination);
  noise.start();
  return (d, r, mute) => {
    const u = Math.abs(d.speed),
      freq = { Asphalt: 510, Gravel: 1660, Grass: 880, Sand: 330 }[
        d.info.surface
      ];
    osc.frequency.setTargetAtTime(
      43 + (u / (1 + Math.floor(u / 13) * 0.68)) * 8,
      a.currentTime,
      0.05,
    );
    filter.frequency.value = freq + 950 * r + Math.min(1700, d.slip * 3100);
    gain.gain.value = mute ? 0 : 0.045;
    g.gain.value = mute
      ? 0
      : r * 0.052 + Math.min(0.19, u * 0.0018 + d.slip * 0.23);
  };
}

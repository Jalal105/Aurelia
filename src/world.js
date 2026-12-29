import { earth, spruce, curbTrim } from "./terrain.js";
import * as T from "three";
export const vec = (x, y, z) => new T.Vector3(x, y, z);
export const mat = (color, roughness = 0.8, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, material);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
export const box = (p, m, x, y, z, w, h, d) =>
  mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
export const curve = new T.CatmullRomCurve3(
  [
    [0, 0],
    [0, -150],
    [55, -315],
    [275, -470],
    [485, -360],
    [500, -140],
    [340, 70],
    [490, 330],
    [270, 510],
    [40, 340],
  ].map(([x, z]) => vec(x, 0, z)),
  true,
);
export const path = curve.getSpacedPoints(800);
export function tangent(i) {
  return path[(i + 1) % 800]
    .clone()
    .sub(path[(i + 799) % 800])
    .normalize();
}
export function sample(x, z) {
  let d = Infinity,
    index = 0;
  for (let i = 0; i < 800; i++) {
    const p = path[i],
      q = path[i + 1],
      a = q.x - p.x,
      b = q.z - p.z;
    const t = T.MathUtils.clamp(
      ((x - p.x) * a + (z - p.z) * b) / (a * a + b * b),
      0,
      1,
    );
    const r = (x - p.x - a * t) ** 2 + (z - p.z - b * t) ** 2;
    if (r < d) {
      d = r;
      index = i;
    }
  }
  let distance = Math.sqrt(d);
  const cross = x > 0 && x < 450 ? Math.abs(z + 150) : Infinity;
  const surface =
    distance < 6
      ? "Asphalt"
      : Math.min(distance - 6, cross) < 3.6
        ? "Gravel"
        : x < -18
          ? "Sand"
          : "Grass";
  return { index, distance, surface };
}
export const obstacles = [];
export function world(scene, road, water) {
  let seed = 79;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ground = new T.Group();
  scene.add(ground);
  // Keep the driving plain level so a single road reflection works across the loop.
  function plane(m, x, z, w, h, y) {
    const o = mesh(ground, new T.PlaneGeometry(w, h), m, x, y, z);
    o.rotation.x = -Math.PI / 2;
    o.receiveShadow = true;
  }
  plane(earth(0x768047), 365, 0, 766, 1300, -0.055);
  plane(earth(0xd4aa74), -34, 0, 32, 1300, -0.05);
  plane(water, -675, 0, 1250, 3400, -0.12);
  plane(earth(0x957452), 225, -150, 450, 7, -0.03);
  const batches = [];
  function batch(geo, m, shadow = false) {
    const items = [];
    batches.push(() => {
      if (!items.length) return;
      const o = new T.InstancedMesh(geo, m, items.length);
      items.forEach(([a, c], i) => {
        o.setMatrixAt(i, a);
        if (c) o.setColorAt(i, c);
      });
      o.castShadow = shadow;
      o.receiveShadow = true;
      scene.add(o);
    });
    return (x, y, z, w, h, d, angle = 0, c) => {
      const a = new T.Object3D();
      a.position.set(x, y, z);
      a.scale.set(w, h, d);
      a.rotation.y = angle;
      a.updateMatrix();
      items.push([a.matrix, c]);
    };
  }
  const block = (c, sh) => batch(new T.BoxGeometry(), mat(c), sh);
  const curb = batch(new T.BoxGeometry(), curbTrim());
  const steel = block(0x818892, true),
    stripe = block(0xf5ead5),
    post = block(0x282e36, true);
  const led = batch(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ color: vecColor(4, 2.6, 1.3) }),
  );
  const points = [],
    uv = [],
    indices = [];
  let length = 0;
  for (let i = 0; i <= 800; i++) {
    const p = path[i],
      t = tangent(i),
      n = vec(-t.z, 0, t.x),
      ang = Math.atan2(-t.x, -t.z);
    if (i) length += p.distanceTo(path[i - 1]);
    for (let side of [-1, 1]) {
      const q = p.clone().addScaledVector(n, side * 6);
      points.push(q.x, 0, q.z);
      uv.push(side * 6, length);
      if (i === 800) continue;
      if (
        ((i > 80 && i < 126) || (i > 350 && i < 413) || (i > 577 && i < 639)) &&
        side === 1
      )
        curb(q.x, 0.022, q.z, 0.52, 0.076, 3.26, ang);
      stripe(
        q.x - n.x * 0.36 * side,
        0.009,
        q.z - n.z * 0.36 * side,
        0.14,
        0.009,
        3.15,
        ang,
      );
      if (side === -1 && i > 7 && i < 55) {
        steel(q.x - n.x, 0.62, q.z - n.z, 0.13, 0.26, 3.25, ang);
        post(q.x - n.x, 0.34, q.z - n.z, 0.11, 0.68, 0.11, ang);
        obstacles.push([q.x - n.x, q.z - n.z, 1.6]);
      } else if (i % 4 === 0 && Math.abs(q.z + 150) > 5) {
        post(q.x, 0.42, q.z, 0.12, 0.84, 0.12, ang);
        led(q.x, 0.72, q.z, 0.14, 0.13, 0.14, ang);
      }
      if (i % 10 === 2 && side === 1) {
        const x = q.x + n.x * 2,
          z = q.z + n.z * 2;
        post(x, 3.7, z, 0.14, 7.4, 0.14);
        post(x - n.x * 1.3, 7.4, z - n.z * 1.3, 2.75, 0.13, 0.15, ang);
        led(x - n.x * 2.3, 7.3, z - n.z * 2.3, 0.96, 0.09, 0.25, ang);
        obstacles.push([x, z, 1]);
      }
    }
    if (i < 800) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      if (i % 3 === 0) stripe(p.x, 0.008, p.z, 0.16, 0.01, 3.6, ang);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  mesh(ground, g, road).receiveShadow = true;
  // Nested ridges, with rock, tree-line and snow bands.
  for (let ring = 0; ring < 3; ring++) {
    const geo = new T.PlaneGeometry(1, 1, 360, 32),
      pos = geo.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const a = ((i % 361) / 360) * Math.PI * 2,
        v = Math.floor(i / 361) / 32;
      const r = 690 + ring * 290 + v * 290 + 25 * Math.sin(15 * a);
      const H =
        (125 +
          ring * 90 +
          66 * Math.sin(a * 9 + ring) +
          36 * Math.sin(a * 23) +
          17 * Math.sin(a * 55) +
          rand() * 14) *
        v;
      pos.setXYZ(i, 240 + r * Math.sin(a), H - 8, r * Math.cos(a));
      const col = new T.Color(
        H > 300 + rand() * 42 ? 0xf8eef5 : H > 90 ? 0x625c65 : 0x344842,
      ).multiplyScalar(0.6 + rand() * 0.5);
      colors.push(...col.toArray());
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    mesh(
      scene,
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  }
  const trunk = block(0x41342d, true),
    pine = batch(new T.PlaneGeometry(), spruce(), true),
    rock = batch(new T.DodecahedronGeometry(1), mat(0x746b60));
  for (let i = 0; i < 2500; i++) {
    const x = rand() * 750 - 46,
      z = rand() * 1250 - 625;
    if (
      sample(x, z).distance < 11 ||
      Math.abs(z + 150) < 7 ||
      (x < -20 && rand() < 0.83)
    )
      continue;
    const h = 4 + rand() * 15;
    if (i % 5 === 0) {
      rock(x, 0, z, h * 0.18, h * 0.15, h * 0.19, h);
      obstacles.push([x, z, h * 0.15 + 0.6]);
      continue;
    }
    trunk(x, h * 0.23, z, 0.36, h * 0.48, 0.36);
    obstacles.push([x, z, 1]);
    const c = new T.Color(0xeaf2eb).multiplyScalar(0.6 + rand() * 0.6);
    for (let j = 0; j < 2; j++)
      pine(x, h * 0.5, z, h * 0.53, h, 1, (j * Math.PI) / 2 + h, c);
  }
  const walls = block(0xdec09b, true),
    glass = block(0x213442),
    roof = block(0x493d34);
  for (let i = 0; i < 12; i++) {
    const x = 42 + rand() * 38,
      z = 25 - i * 13;
    if (sample(x, z).distance < 16) continue;
    walls(x, 3, z, 10, 6, 9);
    roof(x, 6, z, 11, 0.4, 10);
    for (let k of [1.5, 4.4]) {
      glass(x - 5, k, z, 0.1, 1.8, 7);
      roof(x - 5, k + 1, z, 2, 0.17, 8);
    }
    obstacles.push([x, z, 6.5]);
  }
  batches.forEach((f) => f());
  return ground;
}
export function vecColor(r, g, b) {
  return new T.Color().setRGB(r, g, b);
}

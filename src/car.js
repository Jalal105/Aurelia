import * as T from "three";
import { box, mesh, mat, vec, vecColor } from "./world.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export function buildCar(scene, paint) {
  const root = new T.Group(),
    body = new T.Group(),
    wheels = [];
  scene.add(root);
  root.add(body);
  const black = mat(0x101117, 0.37, 0.24),
    rubber = mat(0x121214),
    chrome = mat(0x999ca1, 0.26, 0.64),
    windowMat = mat(0x172636, 0.15, 0.28);
  const light = (c) => new T.MeshBasicMaterial({ color: c });
  const tail = light(vecColor(4, 0.012, 0.002)),
    white = light(vecColor(3.5, 4, 5));
  const round = (m, x, y, z, w, h, d, r = 0.04) =>
    mesh(body, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
  // Loft contours through bumper, haunch, waist and deck cross-sections.
  function shell(rows, m) {
    const a = [],
      idx = [];
    for (const [z, w, b, h, t] of rows) {
      const k = a.length / 3;
      for (const [x, y] of [
        [-w * 0.9, b],
        [-w, b + 0.09],
        [-w, h - 0.09],
        [-w * 0.93, h],
        [-t, h + 0.025],
        [0, h + 0.04],
        [t, h + 0.025],
        [w * 0.93, h],
        [w, h - 0.09],
        [w, b + 0.09],
        [w * 0.9, b],
      ])
        a.push(x, y, z);
      if (k)
        for (let j = k; j < k + 10; j++)
          idx.push(j - 11, j, j + 1, j - 11, j + 1, j - 10);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    m.side = T.DoubleSide;
    mesh(body, g, m);
  }
  shell(
    [
      [-2.25, 0.88, 0.19, 0.53, 0.6],
      [-2, 0.99, 0.17, 0.68, 0.55],
      [-1.45, 1.04, 0.19, 0.81, 0.64],
      [-0.85, 0.98, 0.2, 0.78, 0.6],
      [0, 0.96, 0.18, 0.79, 0.7],
      [0.9, 1.04, 0.2, 0.86, 0.65],
      [1.43, 1.08, 0.19, 0.93, 0.71],
      [1.95, 1.04, 0.18, 0.86, 0.77],
      [2.18, 0.97, 0.24, 0.84, 0.75],
    ],
    paint,
  );
  shell(
    [
      [-1.14, 0.87, 0.66, 0.76, 0.6],
      [-0.32, 0.81, 0.73, 1.16, 0.58],
      [0.05, 0.8, 0.74, 1.22, 0.62],
      [0.63, 0.81, 0.76, 1.21, 0.63],
      [1.64, 0.89, 0.76, 0.9, 0.65],
    ],
    windowMat,
  );
  round(paint, 0.0, 1.245, 0.23, 1.39, 0.077, 0.98);
  round(paint, 0, 0.39, 2.115, 1.96, 0.38, 0.19, 0.084);
  round(black, 0, 0.688, 2.133, 1.935, 0.282, 0.127, 0.06);
  round(paint, 0, 0.855, 2.14, 1.95, 0.067, 0.18);
  round(black, 0, 0.256, 2.174, 1.75, 0.18, 0.135);
  round(black, 0, 0.158, 2.146, 2.02, 0.054, 0.29);
  round(paint, 0, 0.36, -2.16, 1.82, 0.32, 0.18);
  round(black, 0, 0.24, -2.235, 1.65, 0.16, 0.08);
  round(black, 0, 0.96, 2.03, 2.12, 0.055, 0.23, 0.022);
  round(tail, 0, 0.935, 2.135, 0.56, 0.017, 0.017);
  for (let i = -4; i <= 4; i++)
    box(body, black, i * 0.151, 0.204, 2.225, 0.022, 0.141, 0.21);
  for (let i = 0; i < 6; i++)
    box(
      body,
      black,
      0,
      1.178 - i * 0.042,
      0.82 + i * 0.132,
      1.34,
      0.027,
      0.09,
    ).rotation.x = 0.29;
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#f8f5ed";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#13171e";
  ctx.font = "bold 94px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("AURELIA", 256, 101);
  const plate = new T.CanvasTexture(cv);
  plate.colorSpace = T.SRGBColorSpace;
  box(
    body,
    new T.MeshBasicMaterial({ map: plate }),
    0,
    0.462,
    2.218,
    0.51,
    0.128,
    0.018,
  );
  for (let s of [-1, 1]) {
    round(paint, s * 0.958, 0.564, 0.04, 0.058, 0.42, 1.6).name = "Door";
    round(black, s * 0.995, 0.179, 0.02, 0.113, 0.096, 1.79);
    round(black, s * 0.997, 0.665, 0.49, 0.029, 0.033, 0.18);
    round(black, s * 0.8, 1, 0.21, 0.051, 0.46, 0.065);
    round(paint, s * 0.766, 1.054, 1.08, 0.113, 0.081, 1.14).rotation.x = 0.31;
    round(paint, s * 0.75, 1, -0.666, 0.068, 0.074, 1.0).rotation.x = -0.48;
    round(black, s * 0.97, 0.904, -0.58, 0.38, 0.048, 0.075);
    round(paint, s * 1.116, 0.94, -0.58, 0.22, 0.123, 0.235);
    round(black, s * 1.116, 0.94, -0.462, 0.171, 0.085, 0.012);
    round(black, s * 0.61, 0.9, 2, 0.047, 0.17, 0.14);
    for (let j = 0; j < 2; j++)
      round(
        tail,
        s * 0.626,
        0.714 - j * 0.067,
        2.203,
        0.561 - j * 0.06,
        0.032,
        0.02,
        0.009,
      ).rotation.z = s * 0.064;
    for (let j = 0; j < 11; j++)
      box(
        body,
        chrome,
        s * (0.06 + j * 0.024),
        0.69,
        2.198,
        0.006,
        0.097,
        0.01,
      );
    round(white, s * 0.65, 0.525, -2.243, 0.39, 0.053, 0.029);
    for (const [rad, m, z] of [
      [0.088, chrome, 2.234],
      [0.07, black, 2.246],
    ])
      mesh(
        body,
        new T.CylinderGeometry(rad, rad, 0.089, 28),
        m,
        s * 0.752,
        0.347,
        z,
      ).rotation.x = Math.PI / 2;
    round(black, s * 0.39, 0.766, 0.45, 0.52, 0.73, 0.27);
    for (let front of [true, false]) {
      const anchor = new T.Group(),
        spin = new T.Group();
      root.add(anchor);
      anchor.add(spin);
      anchor.position.set(s * 0.974, 0.354, front ? -1.394 : 1.389);
      const disk = (p, m, r, w, offset) => {
        const o = mesh(
          p,
          new T.CylinderGeometry(r, r, w, 40),
          m,
          s * offset,
          0,
          0,
        );
        o.rotation.z = Math.PI / 2;
        return o;
      };
      disk(spin, rubber, 0.36, 0.277, 0);
      disk(spin, black, 0.27, 0.015, 0.138);
      const lod = new T.LOD(),
        detail = new T.Group();
      lod.addLevel(detail, 0);
      lod.addLevel(new T.Group(), 14);
      spin.add(lod);
      disk(detail, chrome, 0.21, 0.012, 0.15);
      disk(detail, black, 0.068, 0.025, 0.18);
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        box(
          detail,
          black,
          s * 0.17,
          0.148 * Math.cos(a),
          0.148 * Math.sin(a),
          0.027,
          0.23,
          0.032,
        ).rotation.x = a;
      }
      box(anchor, paint, s * 0.16, 0, 0.182, 0.036, 0.18, 0.072);
      box(root, black, s * 0.65, 0.283, anchor.position.z, 0.65, 0.065, 0.095);
      wheels.push({ anchor, spin, front });
    }
  }
  // Cockpit layer stays visible when the exterior is culled.
  const dash = new T.Group();
  root.add(dash);
  const vinyl = mat(0x383c44, 0.94);
  box(dash, vinyl, 0, 0.615, -0.859, 2.35, 0.52, 0.65);
  box(dash, black, -0.35, 0.861, -0.771, 0.58, 0.13, 0.16);
  box(dash, chrome, 0, 0.766, -0.512, 2.35, 0.016, 0.04);
  const dial = light(vecColor(0.06, 1.8, 2.3));
  for (let i of [-1, 1]) {
    mesh(
      dash,
      new T.TorusGeometry(0.054, 0.003, 8, 48),
      dial,
      -0.35 + i * 0.124,
      0.853,
      -0.668,
    );
    box(
      dash,
      tail,
      -0.35 + i * 0.124,
      0.853,
      -0.664,
      0.003,
      0.064,
      0.003,
    ).rotation.z = i * 0.73;
  }
  mesh(
    dash,
    new T.TorusGeometry(0.164, 0.019, 10, 40),
    black,
    -0.35,
    0.755,
    -0.438,
  ).rotation.x = -0.29;
  box(dash, black, -0.35, 0.75, -0.436, 0.3, 0.052, 0.035);
  const gauges = [];
  for (let i = 0; i < 18; i++)
    gauges.push(
      box(dash, white, -0.522 + i * 0.02, 0.937, -0.758, 0.011, 0.011, 0.014),
    );
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  const shade = mesh(
    root,
    new T.PlaneGeometry(2.35, 4.8),
    new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.42 }),
    0,
    0.023,
    0,
  );
  shade.rotation.x = -Math.PI / 2;
  const beams = [];
  for (let s of [-1, 1]) {
    const head = new T.SpotLight(0xd4ecff, 105, 38, 0.42, 0.58, 1.4);
    root.add(head, head.target);
    head.position.set(s * 0.67, 0.62, -2.31);
    head.target.position.set(s * 1.8, 0, -13);
    beams.push(head);
  }
  return { root, body, tail, wheels, dash, gauges, beams };
}

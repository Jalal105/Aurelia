import * as T from "three";
import { noise } from "./wet.js";
import { mat } from "./world.js";
// Generate an alpha-tested spruce card once. Broad boughs contain smaller drooping twigs.
export function spruce() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 768;
  const ctx = canvas.getContext("2d");
  let seed = 777;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function stroke(x, y, u, v, w, c) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  stroke(192, 6, 192, 690, 6, "#716250");
  for (let j = 0; j < 400; j++) {
    const y = 664 - j * 1.61,
      f = y / 660,
      s = j % 2 ? 1 : -1;
    const reach = (8 + 155 * f ** 0.77) * (0.23 + rnd() * 0.77),
      drop = reach * (0.05 + 0.48 * rnd()) - 12;
    const color = ["#648563", "#426a56", "#294c3b", "#213b35", "#839761"][
      Math.floor(rnd() * 5)
    ];
    stroke(192, y, 192 + s * reach, y + drop, 3, "#334535");
    for (let i = 0; i < reach; i += 1.5) {
      const x = 192 + s * i,
        h = y + (drop * i) / reach;
      const len = (1 - i / reach) * (0.12 + rnd() * 0.23) * reach + 4;
      stroke(
        x,
        h,
        x + s * len * 0.64,
        h + len * (rnd() * 1.6 - 0.42),
        1.5 + rnd() * 3,
        color,
      );
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.38,
    roughness: 1,
  });
}
export function earth(color) {
  const m = mat(color);
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec2 patchUV;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\npatchUV=(modelMatrix*vec4(transformed,1.)).xz;",
      );
    s.fragmentShader =
      "varying vec2 patchUV;\n" +
      noise +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float f=noise2(patchUV*.15)*.55+noise2(patchUV*1.6)*.32+noise2(patchUV*13.)*.27;
 diffuseColor.rgb*=.27+f*f*1.46;
 `,
      );
  };
  return m;
}
// A single concrete trim strip shared by the modular curb pieces.
export function curbTrim() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ded7c8";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#ad4831";
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = "#433f3c";
  ctx.fillRect(0, 0, 3, 64);
  ctx.fillRect(128, 0, 3, 64);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = "rgba(30,27,22,.21)";
    ctx.fillRect(Math.random() * 256, Math.random() * 64, 2, 1);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map, roughness: 0.71 });
}

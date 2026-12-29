import * as T from "three";
import { mat, vec } from "./world.js";
export const U = (value) => ({ value });
export const noise = `
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise2(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
`;
// One repeating aggregate tile. Pack occlusion, roughness and metalness into RGB.
function textures() {
  const data = [0, 1, 2].map(() => new Uint8Array(256 * 256 * 4));
  for (let i = 0; i < 256 * 256; i++) {
    const v = Math.random(),
      a = 135 + v * 100;
    data[0].set([a, a + 2, a + 4, 255], i * 4);
    data[1].set(
      [100 + Math.random() * 55, 100 + Math.random() * 55, 255, 255],
      i * 4,
    );
    data[2].set([202 + v * 53, 175 + v * 78, 0, 255], i * 4);
  }
  const [map, normalMap, orm] = data.map((d) => {
    const t = new T.DataTexture(d, 256, 256);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(0.65, 0.65);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipMapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  });
  map.colorSpace = T.SRGBColorSpace;
  return { map, normalMap, aoMap: orm, roughnessMap: orm, metalnessMap: orm };
}
export function surfaces(state) {
  const probes = [];
  function surface(kind, height) {
    const lake = kind === "lake",
      paint = kind === "paint";
    const rt = new T.WebGLRenderTarget(512, 288, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
    const mirror = new T.PerspectiveCamera(),
      matrix = new T.Matrix4();
    probes.push({ rt, mirror, matrix, height, paint });
    const m = paint
      ? mat(0xffa600, 0.21, 0.48)
      : lake
        ? mat(0x164157, 0.2)
        : new T.MeshStandardMaterial({
            ...textures(),
            color: 0x858993,
            metalness: 1,
          });
    m.customProgramCacheKey = () => kind;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, state, {
        reflected: U(rt.texture),
        projectMirror: U(matrix),
      });
      s.vertexShader =
        "varying vec3 wp;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;",
        );
      s.fragmentShader =
        `varying vec3 wp;
 uniform sampler2D reflected;
 uniform mat4 projectMirror;
 uniform float Wetness,PuddleMask,clock,rain;
 ${noise}
 ` +
        s.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            `
 #include <roughnessmap_fragment>
 vec2 p=wp.xz;
 float field=noise2(p*vec2(.52,.23))*.68+noise2(p*1.4)*.23+noise2(p*5.)*.09;
 float pool=${lake ? "1." : paint ? "0." : "smoothstep(.61,.76,field+PuddleMask*.21)*Wetness"};
 float film=${paint ? "0." : lake ? "1." : "Wetness"};
 diffuseColor.rgb*=1.-.32*film-.21*pool;
 roughnessFactor=mix(roughnessFactor*(1.-film*.58),.064,pool);
 `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
 #include <normal_fragment_maps>
 // Random expanding rings in world space, shared by normal and reflection distortion.
 vec2 cell=p*3.,delta=fract(cell)-.5;
 float age=fract(clock*1.8+hash(floor(cell)));
 float ring=length(delta)-age*.46;
 vec2 ripple=delta*sin(90.*ring)*exp(-abs(ring)*34.)*(1.-age)*rain;
 vec2 wave=vec2(noise2(p*4.+clock*.3),noise2(p*7.-clock*.4))-.5;
 vec2 tilt=(wave*${lake ? ".047" : ".009"}+ripple*.26)*pool;
 normal=normalize(mix(normal,normalize(vNormal),pool*.82)+mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y));
 `,
          )
          .replace(
            "#include <opaque_fragment>",
            `
 vec4 projected=projectMirror*vec4(wp,1.);
 vec2 st=projected.xy/projected.w*.5+.5+tilt;
 float border=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
 float fres=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
 float mip=roughnessFactor*4.+min(3.,length(vViewPosition)*.012);
 float strength=${paint ? "(.12+.45*fres)*smoothstep(.74,.99,(normal*mat3(viewMatrix)).y)" : "(.055+.22*fres)*film+(.32+.37*fres)*pool"};
 outgoingLight=mix(outgoingLight,textureLod(reflected,st,mip).rgb,clamp(strength,0.,.91)*smoothstep(0.,.045,border)*step(0.,projected.w));
 #include <opaque_fragment>`,
          );
    };
    return m;
  }
  const road = surface("road", 0),
    lake = surface("lake", -0.12),
    paint = surface("paint", 0.94);
  function reflect(renderer, scene, camera, ground, car, frame, quality) {
    ground.visible = false;
    const shown = car.visible;
    for (const [i, { rt, mirror, matrix, height, paint }] of probes.entries()) {
      if (frame && i > 0 && frame % (quality ? 2 : 4) !== i - 1) continue;
      if (i === 0 && !state.Wetness.value && frame) continue;
      car.visible = shown && !paint;
      const h = paint ? height + car.position.y : height;
      mirror.copy(camera);
      mirror.position.y = 2 * h - camera.position.y;
      const dir = camera.getWorldDirection(vec());
      dir.y *= -1;
      mirror.up.set(0, -1, 0);
      mirror.lookAt(dir.add(mirror.position));
      mirror.updateMatrixWorld();
      matrix.multiplyMatrices(
        mirror.projectionMatrix,
        mirror.matrixWorldInverse,
      );
      rt.setSize(
        quality ? (paint ? 384 : 768) : 320,
        quality ? (paint ? 216 : 432) : 180,
      );
      renderer.setRenderTarget(rt);
      renderer.render(scene, mirror);
    }
    car.visible = shown;
    ground.visible = true;
  }
  return { road, lake, paint, reflect };
}

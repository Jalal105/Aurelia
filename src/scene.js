import * as T from "three";
import { mesh, vec } from "./world.js";
import { U, noise } from "./wet.js";
import { windshield } from "./weather.js";
export function lighting(state) {
  const renderer = new T.WebGLRenderer({ powerPreference: "high-performance" });
  document.body.prepend(renderer.domElement);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.07, 3200);
  const light = new T.DirectionalLight(0xffdbab, 3),
    ambient = new T.HemisphereLight(0xfff5ed, 0x967670, 1.6);
  scene.add(light, light.target, ambient);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -44,
    right: 44,
    top: 44,
    bottom: -44,
    near: 0.1,
    far: 230,
  });
  light.shadow.mapSize.set(1536, 1536);
  light.shadow.normalBias = 0.025;
  const sky = mesh(
    scene,
    new T.SphereGeometry(2400, 36, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: state,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;uniform float clock,rain,warm;uniform vec3 sun;
 ${noise}
 void main(){
 vec3 d=normalize(ray);float y=max(.001,d.y);
 float s=max(0.,dot(d,sun));
 vec3 horizon=mix(vec3(1.45,1.65,1.9),vec3(2.,.97,.54),warm);
 vec3 sky=mix(horizon,vec3(.054,.23,.54),1.-exp(-y*4.4));
 sky+=vec3(1.,.58,.24)*(pow(s,9.)*.7+pow(s,190.)*2.1+18.*smoothstep(.99968,.99985,s));
 vec2 p=d.xz/(y+.05)*1.65+clock*.008;
 float n=0.,a=.53;
 for(int i=0;i<5;i++){n+=a*noise2(p);p=p*2.09+7.;a*=.51;}
 float clouds=smoothstep(.43-rain*.32,.69,n)*smoothstep(.01,.13,y);
 vec3 c=mix(vec3(1.7,1.56,1.5),vec3(.23,.28,.39),smoothstep(.49,.82,n))+pow(s,12.)*vec3(1.7,.81,.37);
 gl_FragColor=vec4(mix(mix(sky,c,clouds),mix(vec3(.56,.67,.8),vec3(.055,.08,.145),n),rain*.94),1.);
 }`,
    }),
  );
  const hdr = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const glow = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const quad = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const common = {
    ...state,
    source: U(hdr.texture),
    depthTex: U(hdr.depthTexture),
    bloomTex: U(glow.texture),
    pixel: U(new T.Vector2()),
    invProj: U(camera.projectionMatrixInverse),
    camWorld: U(camera.matrixWorld),
  };
  function pass(code) {
    return new T.ShaderMaterial({
      uniforms: common,
      depthTest: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
 varying vec2 v;uniform sampler2D source,depthTex,bloomTex;uniform vec2 pixel;
 uniform float clock,rain,warm,inside,bloom,threshold,mist,contrast,saturation,gamma;
 uniform vec3 sun,lift,gain,balance;uniform mat4 invProj,camWorld;
 ${noise}
 ${code}`,
    });
  }
  const bright = pass(`void main(){vec3 sum=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 vec3 a=texture2D(source,v+vec2(float(i),float(j))*pixel).rgb;
 float l=max(a.r,max(a.g,a.b));sum+=a*max(0.,l-threshold)/max(.001,l);}
 gl_FragColor=vec4(sum/9.,1.);}`);
  const finish = pass(`${windshield}
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
 vec2 st=v;float blade=0.;
 if(inside>.5&&rain>.01)st+=glass(v,blade);
 vec3 color=texture2D(source,st).rgb;
 vec4 view=invProj*vec4(st*2.-1.,texture2D(depthTex,st).r*2.-1.,1.);
 vec3 ray=mat3(camWorld)*(view.xyz/view.w);
 float dist=length(ray);vec3 d=normalize(ray);
 // Integrate low mist along the view ray. Noise breaks up the forward scattering lobe.
 float fog=0.,shaft=0.,stepSize=min(dist,1100.)/8.;
 for(int i=0;i<8;i++){
 vec3 p=camWorld[3].xyz+d*(float(i)+.5)*stepSize;
 float density=exp(-max(0.,p.y)*.014)*stepSize*mist;
 fog+=density;shaft+=density*smoothstep(.4,.78,noise2((p.xz-sun.xz*p.y)*.023+clock*.015));
 }
 vec3 air=mix(mix(vec3(.8,1.,1.32),vec3(1.45,.81,.53),warm),vec3(.32,.41,.52),rain);
 color=mix(color,air,(1.-exp(-fog))*smoothstep(3.,22.,dist)*(1.-smoothstep(1800.,2250.,dist)));
 color+=vec3(1.,.64,.31)*pow(max(0.,dot(d,sun)),20.)*min(shaft,1.)*(1.-rain);
 vec3 halo=vec3(0.);float w=0.;
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
 vec2 k=vec2(float(i),float(j));float m=exp(-dot(k,k)*.38);
 halo+=texture2D(bloomTex,st+k*pixel*3.).rgb*m;w+=m;}
 color=aces((color+bloom*halo/w)*balance*.79);
 color=pow(max(vec3(0.),(color+lift)*gain),vec3(1./gamma));
 color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,saturation);
 color=(color-.5)*contrast+.5;
 color*=1.-.38*dot(v-.5,v-.5);
 gl_FragColor=vec4(pow(max(vec3(0.),color),vec3(.4545))*(1.-blade),1.);
 }`);
  const screen = mesh(quad, new T.PlaneGeometry(2, 2), bright);
  function resize(high) {
    const scale = Math.min(
      high ? 1.4 : 0.76,
      (high ? 1920 : 1080) / innerWidth,
      devicePixelRatio,
    );
    const w = Math.max(4, Math.floor(innerWidth * scale)),
      h = Math.max(4, Math.floor(innerHeight * scale));
    renderer.setSize(w, h, false);
    hdr.setSize(w, h);
    glow.setSize(w >> 1, h >> 1);
    common.pixel.value.set(1 / w, 1 / h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function draw(car, reflections) {
    const r = state.rain.value,
      a = state.warm.value;
    state.sun.value.set(-0.33, 0.58 - 0.4 * a, -1).normalize();
    light.position.copy(car.position).addScaledVector(state.sun.value, 105);
    light.target.position.copy(car.position);
    light.intensity = (3.6 - a) * (1 - 0.88 * r);
    light.color.setRGB(1, 1 - 0.32 * a, 1 - 0.59 * a);
    ambient.intensity = 1.62 - 0.66 * r;
    sky.position.copy(camera.position);
    renderer.shadowMap.needsUpdate = true;
    reflections();
    renderer.setRenderTarget(hdr);
    renderer.render(scene, camera);
    screen.material = bright;
    renderer.setRenderTarget(glow);
    renderer.render(quad, ortho);
    screen.material = finish;
    renderer.setRenderTarget(null);
    renderer.render(quad, ortho);
  }
  return { renderer, scene, camera, resize, draw };
}

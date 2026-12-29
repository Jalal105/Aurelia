# Aurelia | Cape Sol

A single-player arcade driving prototype in Three.js and WebGL 2. Drive a 2.59 km closed circuit, cross the interior on gravel or leave the road to explore grassland and beach. Start a time trial to activate 20 sequential gates. The best lap lasts until you reload.

## Run and rebuild

Open **Aurelia.html** locally in a desktop browser with hardware acceleration, WebGL 2 and renderable half-float color buffers. All graphics and sound are generated locally. No web server, downloads or account are needed to play. The first shader compilation may take several seconds. For a slower machine, open Setup, uncheck High resolution and resume.

For source changes, use Node.js 22 or 24 with npm. In the extracted folder run these commands in order.

```sh
npm ci
npm test
npm run build
```

The build embeds the bundled JavaScript and the Three.js license into the HTML shell. Edit src files and rebuild instead of modifying the minified bundle. The build uses esbuild. Three.js is pinned by the lockfile because the material patches depend on its shader chunk names.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W or up | Right trigger |
| Brake, then reverse | S or down | Left trigger |
| Steer | A/D or left/right | Left stick |
| Handbrake | Space | B |
| Cockpit / chase | C | A |
| Change weather | V | Y |
| Reset at closest road or previous gate | R | X |
| Time trial on/off | T | Setup button in menu |
| Pause and tune | Escape | Start |
| Mute | M | Setup button in menu |

Menu controls use mouse or touch. Tap a control or press a key to enable synthesized audio. Touch controls provide steering, gas and brake. Weather cycles through sunset after rain, clear daylight, storm and a repeating dynamic cycle lasting about 140 seconds. Rain changes faster than surface moisture. Moving the Wetness slider overrides the weather's surface setting until the next weather change.

## Implementation and tuning

The entry point in src/main.js owns state, timing, input, HUD and checkpoint progression. Distances use meters, angles use radians, speed uses m/s internally and the HUD displays km/h. The simulation uses 120 Hz steps with a 100 ms catch-up cap. Extremely slow rendering slows simulation and the lap clock. Timing is local and unsuitable for competitive leaderboards.

### 1. Scene, lighting and post-processing

src/scene.js renders shadowed directional and hemispheric lighting into a linear half-float target with depth. The sky uses five octaves of procedural noise and a moving solar direction. A half-resolution bright pass feeds the final full-screen shader, which reconstructs view rays from depth, integrates mist, adds bloom, applies an ACES-style fitted curve and grades the result.

| Parameter | Starting point | Effect and cost |
| --- | --- | --- |
| High resolution | On | Caps width at 1920 and pixel ratio at 1.4. Off caps width at 1080 and ratio at 0.76. This is the first setting to change for performance. |
| Shadow map | 1536 square | Try 1024 for lower bandwidth. The car-centered 88 m span trades coverage against shadow sharpness. |
| threshold / bloom | 1.45 / 0.23 | Threshold selects highlights in linear HDR units. Gain sets the halo. Raise threshold before reducing gain if daylight glows. Zero gain still executes both passes. |
| Mist | 0.0019 to 0.0079 | Density increases with rain. Eight view samples integrate height falloff and noise. To use four, change the loop bound and step divisor together. Shafts approximate forward scattering and have no shadow-volume occlusion. |
| lift / gamma / gain | 0 / 1 / 1 | Per-channel lift raises blacks. Gamma above one brightens midtones. RGB gain scales the result before gamma. |
| contrast / saturation | 1.08 / 1.08 | Applied around 0.5 and relative to luminance. Values near one preserve the filmic response. |
| balance / warm | RGB / 0–1 | main.js adjusts red and blue for sunset and storms. Change green for tint. This is a parametric grade without a LUT asset. |

### 2. Surfaces and planar reflections

src/wet.js generates an albedo tile, tangent normal map and packed occlusion, roughness and metalness tile. Asphalt metalness is zero. World-space noise selects puddles independently of the repeating micro-grain. A wet film darkens the diffuse layer and lowers roughness. The pool normal retains 18% of the aggregate normal before animated ripples are added.

- Wetness (0–1) controls film, puddle strength, spray and physical grip. PuddleMask (0–1) expands visible pools by biasing the noise threshold. It does not change friction locally.
- The mirrored cameras use horizontal planes at 0 m for asphalt, −0.12 m for the lake and approximately 0.94 m for the deck. The deck pass excludes the car. Its shader fades the result on sloped panels. Curved side panels use direct material lighting.
- Projected samples use a mip level of four times roughness plus up to three levels of distance blur. Increasing either coefficient smooths shimmer and loses detail. A clear road skips its probe after initialization.
- On high, the wet road updates every frame at 768 × 432. Lake and paint alternate at 768 × 432 and 384 × 216. Low uses 320 × 180 and updates each secondary target once per four frames. Reusing old projections can show lag on fast turns. Ground is hidden during reflections to prevent recursion, so reflected terrain and below-plane clipping are approximate.

src/world.js samples 800 segments along a closed Catmull–Rom spline. The same points drive geometry, map, gates and contact classification. Road edges, curbs, guardrails and modular houses use instancing. src/terrain.js generates the curb trim, cutout spruce cards and ground noise. src/car.js lofts body sections and adds individual components. The wheel assemblies drop fine spokes and rotors past 14 m. The player normally remains within that range. The shell has no separate distant LOD.

### 3. Rain and windshield

src/weather.js wraps 1,600 wind-driven segments around the camera. A 500-point pool handles short splashes, dust and tire spray. Lower both the array allocation and seed count if reducing streaks. Increase the 3 m/s lateral wind or the 19 m/s fall speed together with the segment endpoint offsets to preserve alignment. The wet shader generates expanding ripple rings separately.

Cockpit glass uses animated droplet cells to offset scene UVs. A sweeping blade suppresses nearby distortion. It has no persistent water simulation or fluid transport. Engine harmonics and filtered noise respond to speed, slip, terrain and rain. They are synthesized effects without recorded engine samples.

### 4. Vehicle and camera

src/drive.js integrates body-frame longitudinal and lateral velocity and yaw rate. Axle slip angles use a 2.72 m wheelbase. The lateral curve is −sin(1.38 atan(9α)). Increasing 9 sharpens turn-in. Acceleration shifts load rearward and braking shifts it forward. Stronger longitudinal forces leave less friction for turning.

| Surface | Dry peak coefficient | Rolling coefficient | Bump amplitude in m |
| --- | ---: | ---: | ---: |
| Asphalt | 1.18 | 0.014 | 0.001 |
| Gravel | 0.73 | 0.055 | 0.018 |
| Sand | 0.49 | 0.14 | 0.026 |
| Grass | 0.64 | 0.081 | 0.021 |

At full wetness asphalt loses 32% of peak grip and other surfaces lose 17%. ABS limits braking losses, TC suppresses wheelspin losses and stability control damps lateral velocity and corrects yaw. Handbrake reduces rear lateral force to 22% and releases stability correction. The model approximates wheel lock and spin at axle level. It does not integrate individual tire rotation for force calculation.

The body spring uses stiffness 290 and damping 15 for unit mass. Raising damping reduces bounce. Pitch and roll follow acceleration visually. Chase yaw damping is 8 per second. Raise it for less lag. The cockpit aligns immediately. Road height is fixed, collision volumes are circles and suspension arms are visual geometry. Reset if caught between obstacles.

## Verification and limits

The included Node tests compare braking from 20 m/s, check steering direction and surface classification, and drive through all gates in dry and wet conditions. The tests exercise the path and physics without spawning scenery. The reference stops to 0.3 m/s take about 21.1 m dry, 27.7 m wet with ABS and 36.3 m wet without ABS. These are simulation outputs, not measurements of a real vehicle.

This is a bounded free-roam prototype with one vehicle and a time trial. Its art is procedural. Production photorealism would require authored meshes and scanned materials, terrain elevation, spatial streaming, a full vehicle rig, lighting calibration and profiling on target GPUs. There is no traffic, rival AI, multiplayer or persistent progression.
#   A u r e l i a  
 
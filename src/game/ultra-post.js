// Moved from js/ultra-post.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { FullScreenQuad, Pass } from './helpers.js';
import { DEFAULT_ATMOSPHERE } from './data/look.js';
import { events } from './events.js';
import { camera, renderer, scene } from './scene.js';
import { RIM, SURF_TEX, VIS, reducedMotion, visuals } from './visuals.js';
import { Game } from './game.js';
import { effectSlots } from './effect-slots.js';
import { bakedLight } from './baked-light.js';
import { late } from './late.js';
// ============================================================================
// 9c. The light pass: ambient occlusion, volumetric light, metal reflections and shockwaves.
// ============================================================================
// Drawing only, like section 9b: it reads the scene, the camera and the player's position and never changes the game.
// Plugged into visuals through its hooks (quality, stage, beforeDraw, afterDraw, resize); off, it costs nothing.
//
// Each frame:   scene (HDR)
//   -> a depth + normal pre-pass at `aoScale` of the screen (no glows, sprites or particles)  ->  light buffer:
//      ambient occlusion (alpha) + in-scattered light (rgb: every near point light, analytically; the moon's own glow
//      is baked, js/baked-light.js)  ->  depth-aware blur  ->  composite (shockwaves bend the image)
// (pass 418) The moon's real-time shadow map and its rays through it are gone: no preset drew them since pass 411
// (2.7 ms a frame on the laptop, docs/speed.md); baked light gives the moon's shade.
//   -> bloom -> tone mapping -> grade (also flash and hurt feedback; no extra lens pass).
const ultraPost = (() => {
  const U = VIS.ultra, SC = U.scatter, MAXL = SC.lights, MAXW = U.waves.max;
  const quality = () => visuals.quality();
  let budgetOf = null, budgetIs = null;   // the preset's cinematic budget, looked up once per preset (no string per frame)
  const budget = () => { const q = quality(); if (q !== budgetOf) { budgetOf = q; budgetIs = VIS.cinematic[q.label.toLowerCase()]; } return budgetIs; };
  let on = false, W = 1, H = 1, soft = 1, open = false, envTex = null, lastDef = null, sweeps = 0;
  const v3 = new THREE.Vector3();

  // ---- lights ------------------------------------------------------------------------------------------------------
  const owned = [];   // js/ultra-fx.js adds its fixed impact light

  // ---- render targets ----------------------------------------------------------------------------------------------
  const rt = (w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, ...opts });
  let gbuf = null, lightA = null, lightB = null;
  const visRT = rt(MAXL, 1);   // one texel per light: how much of it is in view (not behind a wall)
  function makeTargets() {
    for (const t of [gbuf, lightA, lightB]) if (t) { t.dispose(); if (t.depthTexture) t.depthTexture.dispose(); }
    const k = budget().aoScale * soft;   // the light buffer: a share of the screen, capped on dense screens (qualityDraw)
    const hw = Math.max(1, Math.round(W * k)), hh = Math.max(1, Math.round(H * k));
    gbuf = rt(hw, hh, { depthBuffer: true, depthTexture: new THREE.DepthTexture(hw, hh) });
    lightA = rt(hw, hh, { type: THREE.HalfFloatType }); lightB = rt(hw, hh, { type: THREE.HalfFloatType });
    for (const m of [lightMat, blurMat, visMat]) { m.uniforms.tDepth.value = gbuf.depthTexture; }
    lightMat.uniforms.tNormal.value = gbuf.texture;
    lightMat.uniforms.uRes.value.set(hw, hh);
    compMat.uniforms.tLight.value = lightA.texture;
    compMat.uniforms.tDepth.value = gbuf.depthTexture;
  }

  // ---- shaders -----------------------------------------------------------------------------------------------------
  const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const VIEW_POS = `vec3 viewPos(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    vec4 q = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return q.xyz / q.w;
  }`;
  const lightArrays = () => ({
    uLPos: { value: Array.from({ length: MAXL }, () => new THREE.Vector3()) },
    uLCol: { value: Array.from({ length: MAXL }, () => new THREE.Vector3()) },
    uLRange: { value: new Float32Array(MAXL) }, uLCount: { value: 0 },
  });
  // Which lights are in view: 9 depth taps round each light's spot on screen.
  const visMat = new THREE.ShaderMaterial({
    defines: { MAXL },
    uniforms: { tDepth: { value: null }, uProj: { value: camera.projectionMatrix }, uInvProj: { value: camera.projectionMatrixInverse },
                uOff: { value: SC.offscreen }, uAspect: { value: 1 }, ...lightArrays() },
    vertexShader: QUAD_VERT,
    fragmentShader: `uniform sampler2D tDepth; uniform mat4 uProj, uInvProj; uniform float uOff, uAspect;
uniform vec3 uLPos[MAXL]; uniform int uLCount;
${VIEW_POS}
void main() {
  int i = int(gl_FragCoord.x); float v = 0.0;
  if (i < uLCount) {
    vec3 lp = uLPos[i];
    vec4 c = uProj * vec4(lp, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5;
    if (lp.z > -0.2 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) v = uOff;
    else {
      float r = clamp(0.3 / -lp.z, 0.004, 0.05);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
        vec2 s = clamp(uv + vec2(float(x), float(y) * uAspect) * r, 0.001, 0.999);
        v += step(viewPos(s).z, lp.z + 0.7);
      }
      v /= 9.0;
    }
  }
  gl_FragColor = vec4(v, 0.0, 0.0, 1.0);
}` });
  // Ambient occlusion (alpha) and in-scattered light (rgb), at reduced size.
  const lightMat = new THREE.ShaderMaterial({
    defines: { MAXL, AO_SAMPLES: U.ao.samples },
    uniforms: { tDepth: { value: null }, tNormal: { value: null }, tVis: { value: visRT.texture },
                uProj: { value: camera.projectionMatrix }, uInvProj: { value: camera.projectionMatrixInverse }, uRes: { value: new THREE.Vector2(1, 1) },
                uAoRadius: { value: U.ao.radius }, uAoBias: { value: U.ao.bias }, uMinH: { value: SC.minH }, uMaxDist: { value: SC.maxDist },
                ...lightArrays() },
    vertexShader: QUAD_VERT,
    fragmentShader: `uniform sampler2D tDepth, tNormal, tVis;
uniform mat4 uProj, uInvProj; uniform vec2 uRes;
uniform float uAoRadius, uAoBias, uMinH, uMaxDist;
uniform vec3 uLPos[MAXL]; uniform vec3 uLCol[MAXL]; uniform float uLRange[MAXL]; uniform int uLCount;
varying vec2 vUv;
${VIEW_POS}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float d = texture2D(tDepth, vUv).x;
  vec3 P = viewPos(vUv);
  bool sky = d > 0.99999;
  vec3 dir = normalize(P);
  float L = sky ? uMaxDist : min(length(P), uMaxDist);
  // ambient occlusion: a cosine-weighted spiral of taps in the hemisphere round the normal
  float ao = 1.0;
  if (!sky) {
    vec3 N = normalize(texture2D(tNormal, vUv).xyz * 2.0 - 1.0);
    float a0 = ign(gl_FragCoord.xy) * 6.2831853;
    vec3 rv = vec3(cos(a0), sin(a0), 0.37);
    vec3 T = normalize(rv - N * dot(rv, N)), B = cross(N, T);
    float occ = 0.0, rad = uAoRadius * clamp(-P.z / 3.0, 0.35, 1.0);
    for (int i = 0; i < AO_SAMPLES; i++) {
      float f = (float(i) + 0.5) / float(AO_SAMPLES), ph = float(i) * 2.3999632;
      vec3 k = vec3(cos(ph) * sqrt(f), sin(ph) * sqrt(f), sqrt(1.0 - f));
      vec3 Sp = P + (T * k.x + B * k.y + N * k.z) * rad * mix(0.12, 1.0, f * f);
      vec4 o = uProj * vec4(Sp, 1.0); vec2 suv = o.xy / o.w * 0.5 + 0.5;
      if (suv.x < 0.0 || suv.y < 0.0 || suv.x > 1.0 || suv.y > 1.0) continue;
      float sz = viewPos(suv).z;
      float range = smoothstep(0.0, 1.0, rad / max(abs(P.z - sz), 1e-3));
      occ += step(Sp.z + uAoBias, sz) * range;
    }
    ao = 1.0 - occ / float(AO_SAMPLES);
  }
  // point lights in the fog: the inverse-square glow integrated along the view ray, inside each light's reach
  vec3 sc = vec3(0.0);
  for (int i = 0; i < MAXL; i++) {
    if (i >= uLCount) break;
    vec3 lp = uLPos[i]; float R = uLRange[i];
    float tc = dot(lp, dir), h = max(length(lp - dir * tc), uMinH);
    if (h >= R) continue;
    float hl = sqrt(R * R - h * h), t0 = max(0.0, tc - hl), t1 = min(L, tc + hl);
    if (t1 <= t0) continue;
    float I = (atan((t1 - tc) / h) - atan((t0 - tc) / h)) / h, w = 1.0 - h / R;
    float vis = texture2D(tVis, vec2((float(i) + 0.5) / float(MAXL), 0.5)).r;
    sc += uLCol[i] * I * w * w * vis;
  }
  gl_FragColor = vec4(sc, ao);
}` });
  // Depth-aware blur, run once across and once down.
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tLight: { value: null }, tDepth: { value: null }, uDir: { value: new THREE.Vector2() }, uInvProj: { value: camera.projectionMatrixInverse } },
    vertexShader: QUAD_VERT,
    fragmentShader: `uniform sampler2D tLight, tDepth; uniform vec2 uDir; uniform mat4 uInvProj; varying vec2 vUv;
${VIEW_POS}
void main() {
  float z0 = viewPos(vUv).z, s = max(-z0 * 0.04, 0.06);
  vec4 sum = vec4(0.0); float ws = 0.0;
  for (int i = -4; i <= 4; i++) {
    vec2 uv = vUv + uDir * float(i);
    float w = exp(-float(i * i) * 0.18) * exp(-abs(viewPos(uv).z - z0) / s);
    sum += texture2D(tLight, uv) * w; ws += w;
  }
  gl_FragColor = sum / max(ws, 1e-4);
}` });
  // Composite: the shockwaves bend the image, then occlusion darkens it (not what glows) and the scattered light adds.
  // (pass 418) The pre-pass from the scene's own depth: where the scene's target keeps a depth texture (Normal: no
  // MSAA, js/style-lab.js `sceneDepth`), the light buffer's depth is read from it and its normals are worked out from
  // the depth's slope (the nearer neighbour on each axis, so an edge takes no slope across it), instead of drawing
  // every solid mesh a second time. On the laptop that second draw was most of the light pass's 2.6 ms in Corvel.
  // What writes the scene's depth occludes here too (grass, banners, a halftone or dissolving foe's own depth), where
  // the old pre-pass left them out: no change a blind reader saw in Corvel's frames.
  const sceneDepthMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, uInvProj: { value: camera.projectionMatrixInverse }, uTexel: { value: new THREE.Vector2(1, 1) } },
    vertexShader: QUAD_VERT,
    fragmentShader: `uniform sampler2D tScene; uniform mat4 uInvProj; uniform vec2 uTexel; varying vec2 vUv;
vec3 at(vec2 uv) { float d = texture2D(tScene, uv).x; vec4 q = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
void main() {
  float d = texture2D(tScene, vUv).x;
  vec3 P = at(vUv), l = at(vUv - vec2(uTexel.x, 0.0)), r = at(vUv + vec2(uTexel.x, 0.0));
  vec3 b = at(vUv - vec2(0.0, uTexel.y)), t = at(vUv + vec2(0.0, uTexel.y));
  vec3 dx = abs(r.z - P.z) < abs(P.z - l.z) ? r - P : P - l;
  vec3 dy = abs(t.z - P.z) < abs(P.z - b.z) ? t - P : P - b;
  vec3 N = normalize(cross(dx, dy));
  gl_FragColor = vec4(N * 0.5 + 0.5, 1.0);
  gl_FragDepth = d;
}`,
    depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth,
  });
  const compMat = new THREE.ShaderMaterial({
    defines: { MAXW },
    uniforms: { tDiffuse: { value: null }, tLight: { value: null }, tDepth: { value: null },
                uInvProj: { value: camera.projectionMatrixInverse }, uInvView: { value: camera.matrixWorld },
                uMist: { value: 0 }, uMistColor: { value: new THREE.Color() }, uMistBase: { value: 0 },
                uAoStr: { value: U.ao.strength }, uAoPow: { value: U.ao.power },
                uBright: { value: new THREE.Vector2(...U.ao.keepBright) }, uAspect: { value: 1 }, uWaveW: { value: U.waves.width },
                uWaves: { value: Array.from({ length: MAXW }, () => new THREE.Vector4()) } },
    vertexShader: QUAD_VERT,
    fragmentShader: `uniform sampler2D tDiffuse, tLight, tDepth; uniform float uAoStr, uAoPow, uAspect, uWaveW; uniform vec2 uBright;
uniform mat4 uInvProj, uInvView; uniform float uMist, uMistBase; uniform vec3 uMistColor;
uniform vec4 uWaves[MAXW]; varying vec2 vUv;
${VIEW_POS}
void main() {
  vec2 uv = vUv;
  for (int i = 0; i < MAXW; i++) {
    vec4 w = uWaves[i];
    if (w.w <= 0.0) continue;
    vec2 d = (vUv - w.xy) * vec2(uAspect, 1.0); float r = length(d), x = (r - w.z) / uWaveW;
    uv -= d / max(r, 1e-4) / vec2(uAspect, 1.0) * w.w * x * exp(-x * x);
  }
  vec3 c = texture2D(tDiffuse, uv).rgb; vec4 l = texture2D(tLight, uv);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(1.0, pow(clamp(l.a, 0.0, 1.0), uAoPow), uAoStr * (1.0 - smoothstep(uBright.x, uBright.y, lum)));
  // Analytically integrate a ground-hugging exponential layer along the ray.
  // The existing depth buffer stops it at walls, bodies and floors; no extra pass.
  vec3 p = viewPos(uv), wp = (uInvView * vec4(p, 1.0)).xyz;
  float h0 = max(uInvView[3].y - uMistBase, 0.0) / ${VIS.cinematic.mist.height};
  float h1 = max(wp.y - uMistBase, 0.0) / ${VIS.cinematic.mist.height};
  float dh = h1 - h0;
  float integral = abs(dh) < 0.001 ? exp(-h0) : (exp(-h0) - exp(-h1)) / dh;
  float mist = min(${VIS.cinematic.mist.max}, 1.0 - exp(-uMist * min(length(p), ${VIS.cinematic.mist.distance.toFixed(1)}) * integral));
  gl_FragColor = vec4(mix(c + l.rgb, uMistColor, mist), 1.0);
}` });
  const quad = new FullScreenQuad(null);
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); quad.render(renderer); };

  // ---- the depth pre-pass: what it leaves out (glows, sprites, particles, swaying grass and banners) ---------------
  const normalMat = new THREE.MeshNormalMaterial();
  let noDepth = [], extraLights = [];
  const sceneRoots = [];   // rigs and pooled effects attach at the scene root; compare references, not only their count
  const rootCounts = [];   // projectile looks / glows can also be added inside their pooled root
  const hidden = [], clearColor = new THREE.Color();
  const lit = m => m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial);
  function sweep() {   // only when scene membership changes or a stage / quality change explicitly requests it
    sweeps++;
    noDepth = []; extraLights = [];
    reflected.clear();
    sceneRoots.length = rootCounts.length = 0;
    for (const o of scene.children) { sceneRoots.push(o); rootCounts.push(o.children.length); }
    const stageLights = new Set(visuals.lights());
    scene.traverse(o => {
      if (o.isPointLight) { if (!o.userData.ultra && !stageLights.has(o)) extraLights.push(o); return; }
      if (!(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (o.isMesh) for (const mm of Array.isArray(o.material) ? o.material : [o.material]) {
        bakedLight.prepare(mm);   // baked light (js/baked-light.js), blood decals too
        // three.js draws a two-sided transparent material twice, back faces then front, switching its program both
        // times every frame. Added light without depth writes sums the same in any order: one pass, the same picture.
        if (mm.transparent && mm.side === THREE.DoubleSide && mm.blending === THREE.AdditiveBlending && !mm.depthWrite) mm.forceSinglePass = true;
      }
      if (o.isSprite || o.isPoints || o.isLine || o.userData.noDepth || !m || (m.transparent && !m.depthWrite) || m.blending === THREE.AdditiveBlending) {
        noDepth.push(o); return;
      }
      if (!lit(m)) return;
      reflect(m);
    });
  }
  // Metal reflections: the level's environment on every metallic material (armour, weapons, iron).
  const reflected = new Set();
  function reflect(m) {
    if (!quality().reflections || !m.isMeshStandardMaterial || ((!m.userData.weathered || !budget().weatheredEnv) && m.metalness < U.env.metalFrom) || !envTex) {
      if (envTex && m.envMap === envTex) { m.envMap = null; m.needsUpdate = true; }   // reflected under another preset, then untracked
      return;
    }
    reflected.add(m);
    if (m.envMap === envTex) return;
    if (!m.envMap) m.needsUpdate = true;
    m.envMap = envTex; m.envMapIntensity = m.userData.weathered ? VIS.cinematic.surface.environment : U.env.intensity;
  }
  function unreflect() { for (const m of reflected) { m.envMap = null; m.needsUpdate = true; } reflected.clear(); }
  // The environment: a dim sphere of the level's fog and moonlight, with warm fire low round the horizon (and the sun).
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null;
  // One sky ball for every level, its colours set per level: a new material each time would compile again at each cut.
  const envMat = new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
                uFire: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uHor, uBot, uFire, uSun, uSunDir; varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  vec3 c = d.y > 0.0 ? mix(uHor, uTop, smoothstep(0.0, 0.7, d.y)) : mix(uHor, uBot, smoothstep(0.0, 0.4, -d.y));
  float az = atan(d.z, d.x);
  c += uFire * pow(max(0.0, sin(az * 3.0 + 0.7)), 10.0) * exp(-abs(d.y + 0.05) * 7.0);
  c += uSun * (pow(max(dot(d, uSunDir), 0.0), 40.0) + 0.15 * pow(max(dot(d, uSunDir), 0.0), 4.0));
  gl_FragColor = vec4(c, 1.0);
}` });
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), envMat));
  // three.js draws its own background box in fromScene with a fresh MeshBasicMaterial it disposes after, which would
  // drop that program each time. This twin (same settings, too small to reach the near plane) keeps it alive.
  const keeper = new THREE.Mesh(new THREE.BoxGeometry(1e-4, 1e-4, 1e-4), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false }));
  keeper.frustumCulled = false; envScene.add(keeper);
  function buildEnv(def) {
    const A = { ...DEFAULT_ATMOSPHERE, ...(def.atmosphere || {}) }, fog = new THREE.Color(A.fog), moon = new THREE.Color(A.moon.color).multiplyScalar(A.moon.intensity * 0.35);
    const sky = A.sky || null, u = envMat.uniforms;
    u.uSunDir.value.set(...(sky ? sky.sunDir : [0.4, 0.15, -0.6])).normalize();
    u.uTop.value.copy(fog).multiplyScalar(1.4).add(moon); u.uHor.value.copy(fog).multiplyScalar(2.2).addScalar(0.04);
    u.uBot.value.copy(fog).multiplyScalar(0.35); u.uFire.value.set(U.env.fire).multiplyScalar(1.6);
    u.uSun.value.set(sky ? sky.sun : U.env.fire).multiplyScalar(sky ? 6 : 1.5);
    const next = pmrem.fromScene(envScene, 0, 0.1, 50);
    if (envTarget) envTarget.dispose();
    envTarget = next; envTex = next.texture;
    for (const m of reflected) m.envMap = envTex;
  }

  // ---- screen pulses: shockwaves, flash, hurt ----------------------------------------------------------------------------
  const waves = [];   // { x, y, z, age, k, size }
  const pulse = { flash: 0, hurt: 0, flashColor: new THREE.Color(1, 1, 1) };

  // ---- the light pass, after the scene render ------------------------------------------------------------------------
  // 1. depth + normals, without what glows or sways; a dissolving body leaves no occlusion behind
  function depthPass(r, target = gbuf) {
    hidden.length = 0;
    for (const o of noDepth) if (o.visible) { o.visible = false; hidden.push(o); }
    for (const e of Game.enemies) if (e.rig.root.visible && (e.rig.alphaK < 0.99 || e.rig.seeThin || e.rig.far)) {   // seeThin: a halftone foe (js/foe-fade.js); far: farFoes
      e.rig.root.visible = false; hidden.push(e.rig.root); }
    const bg = scene.background, override = scene.overrideMaterial, clearA = r.getClearAlpha();
    r.getClearColor(clearColor);
    scene.background = null; scene.overrideMaterial = normalMat;
    try { r.setRenderTarget(target); r.setClearColor(0x8080ff, 1); r.clear(); r.render(scene, camera); }
    finally {
      scene.overrideMaterial = override; scene.background = bg; r.setClearColor(clearColor, clearA);
      for (const o of hidden) o.visible = true;
    }
  }
  // Warm-up (visuals.warmUp) draws through a small pipeline without this pass: its normal-material variants (skinned,
  // instanced, coloured instances) are compiled here, while everything is shown, instead of at their first play frame.
  // Into a small copy of the depth target (a program does not depend on the size), as the rest of the warm-up draws.
  let warmBuf = null;
  visuals.hooks.warm.push(() => {
    if (!on || !gbuf) return;
    const size = visuals.quality().warmupSize || 32;
    // Its own target, never gbuf.clone(): a clone shares the texture's image, so resizing it would shrink the live one.
    if (warmBuf && warmBuf.width !== size) { warmBuf.dispose(); warmBuf.depthTexture.dispose(); warmBuf = null; }
    if (!warmBuf) warmBuf = rt(size, size, { depthBuffer: true, depthTexture: new THREE.DepthTexture(size, size) });
    const target = renderer.getRenderTarget();
    try { depthPass(renderer, warmBuf); } finally { renderer.setRenderTarget(target); }
  });
  // The target the scene was drawn into this frame (the composer's first pass renders into its read buffer).
  let sceneTarget = null, fromScene = 0;   // fromScene: frames whose light buffer came from the scene's depth
  { const P = visuals.composer.passes[0], draw = P.render.bind(P); P.render = (r, w, read, ...rest) => { sceneTarget = read; return draw(r, w, read, ...rest); }; }
  class UltraLightPass extends Pass {
    constructor() { super(); this.needsSwap = true; }
    render(r, writeBuffer, readBuffer) {
      const sd = !ultraPost.prepassAlways && sceneTarget && !sceneTarget.samples && sceneTarget.depthTexture;   // prepassAlways: cost runs
      if (sd) {
        sceneDepthMat.uniforms.tScene.value = sd; sceneDepthMat.uniforms.uTexel.value.set(1 / sceneTarget.width, 1 / sceneTarget.height);
        pass(sceneDepthMat, gbuf); fromScene++;
      } else depthPass(r);
      // 2. light visibility, 3. occlusion + scattered light, 4. blur, 5. composite
      if (quality().volumetrics) pass(visMat, visRT);
      pass(lightMat, lightA);
      blurMat.uniforms.tLight.value = lightA.texture; blurMat.uniforms.uDir.value.set(1 / lightA.width, 0); pass(blurMat, lightB);
      blurMat.uniforms.tLight.value = lightB.texture; blurMat.uniforms.uDir.value.set(0, 1 / lightA.height); pass(blurMat, lightA);
      compMat.uniforms.tDiffuse.value = readBuffer.texture;
      pass(compMat, this.renderToScreen ? null : writeBuffer);
    }
  }
  const lightPass = new UltraLightPass();
  lightPass.enabled = false;
  visuals.composer.insertPass(lightPass, 1);   // right after the scene render, before bloom

  // ---- per frame ------------------------------------------------------------------------------------------------------
  const lightList = [], lightSlots = [];   // lightSlots: reused records, so a frame allocates nothing
  const byScore = (a, b) => b.score - a.score;
  function consider(l, k, drawn = true) {   // drawn: only a light the scene draws (a baked source glows undrawn)
    if ((drawn && !l.visible) || !(l.intensity > 0)) return;
    for (let a = l.parent; a; a = a.parent) if (!a.visible) return;
    l.getWorldPosition(v3);
    const R = Math.min(l.distance > 0 ? l.distance : 14, 16) * SC.reach, d2 = v3.distanceToSquared(camera.position);
    if (d2 > (R + SC.maxDist) ** 2) return;
    const L = lightSlots[lightList.length] || (lightSlots[lightList.length] = { x: 0, y: 0, z: 0, R: 0, col: null, I: 0, score: 0 });
    L.x = v3.x; L.y = v3.y; L.z = v3.z; L.R = R; L.col = l.color; L.I = l.intensity * k; L.score = l.intensity * R * R / (d2 + 4);
    lightList.push(L);
  }
  // The lights glowing in the fog this frame: the stage's lit ones and any effect lights, the most striking first.
  function gatherLights() {
    lightList.length = 0;
    const k = SC.light * (scene.fog ? scene.fog.density : SC.fogRef) / SC.fogRef;
    if (bakedLight.active()) for (const l of visuals.lightSources()) consider(l, k, false);   // baked: the sources themselves
    else for (const l of visuals.lights()) consider(l, k);
    for (const l of extraLights) consider(l, k);
    for (const l of owned) if (l.isPointLight && l.userData.flash) consider(l, k);
    lightList.sort(byScore);
    const n = quality().volumetrics ? Math.min(MAXL, budget().scatterLights, lightList.length) : 0, view = camera.matrixWorldInverse;
    for (const M of [lightMat, visMat]) M.uniforms.uLCount.value = n;
    for (let i = 0; i < n; i++) {
      const L = lightList[i];
      v3.set(L.x, L.y, L.z).applyMatrix4(view);
      lightMat.uniforms.uLPos.value[i].copy(v3); visMat.uniforms.uLPos.value[i].copy(v3);
      lightMat.uniforms.uLCol.value[i].set(L.col.r * L.I, L.col.g * L.I, L.col.b * L.I);
      lightMat.uniforms.uLRange.value[i] = L.R;
    }
  }
  // (pass 418) Foes far from the camera (CONFIG.VISUALS.farFoes): past `plain` m a foe is a few dozen pixels tall, so it
  // keeps no ink shell (thinner than a pixel there; nor a place in the old pre-pass, where it is drawn); past `hide` m
  // (0: never) it is not drawn. A boss and the foe locked on stay whole. Layers, not `visible`: the game's own showing
  // and hiding stays its own. (A rig part added while it is hidden keeps its own layers: `hide` is off.)
  function farFoes() {
    const F = VIS.farFoes, plain2 = F.plain * F.plain, hide2 = F.hide > 0 ? F.hide * F.hide : Infinity, c = camera.position;
    for (const e of Game.enemies) {
      const R = e.rig;
      if (!R) continue;
      const d2 = (R.root.position.x - c.x) ** 2 + (R.root.position.z - c.z) ** 2;
      const whole = Game.lock === e || (e.isBoss && e.isBoss());
      const far = whole || d2 < plain2 ? 0 : d2 < hide2 ? 1 : 2;
      if ((R.far || 0) === far) continue;
      if (R.inkMeshes) for (const o of R.inkMeshes) o.layers.mask = far ? 0 : 1;
      if (far === 2 || R.far === 2) {
        R.root.traverse(o => { if (!o.userData.ink) o.layers.mask = far === 2 ? 0 : 1; });
        R.shadow.layers.mask = far === 2 ? 0 : 1;
      }
      R.far = far;
    }
  }
  function decay(dt) {
    const D = U.lens.decay;
    pulse.flash = Math.max(0, pulse.flash - pulse.flash * D.flash * dt - 0.01 * dt);
    pulse.hurt = Math.max(0, pulse.hurt - pulse.hurt * D.hurt * dt - 0.01 * dt);
    const L = visuals.passes.grade.uniforms;
    L.uFlash.value = pulse.flash; L.uFlashCol.value.copy(pulse.flashColor); L.uHurt.value = Math.max(pulse.hurt, visuals.lowHealth() * 0.35);
    // shockwaves: each frame re-projected, so they stay on the spot they started from (dropped once motion is reduced)
    const Wv = U.waves, list = compMat.uniforms.uWaves.value;
    if (waves.length && reducedMotion()) waves.length = 0;
    for (let i = waves.length - 1; i >= 0; i--) if ((waves[i].age += dt) >= Wv.time) waves.splice(i, 1);
    for (let i = 0; i < MAXW; i++) {
      const w = waves[i];
      if (!w) { list[i].set(0, 0, 0, 0); continue; }
      v3.set(w.x, w.y, w.z).project(camera);
      const p = w.age / Wv.time;
      if (v3.z > 1) { list[i].set(0, 0, 0, 0); continue; }
      list[i].set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, Wv.size * w.size * (0.08 + 0.92 * Math.sqrt(p)), Wv.strength * w.k * (1 - p) * (1 - p));
    }
  }

  function setQuality(q) {
    const b = budget();
    if (lightMat.defines.AO_SAMPLES !== b.aoSamples) { lightMat.defines.AO_SAMPLES = b.aoSamples; lightMat.needsUpdate = true; }
    on = q.ao || q.volumetrics || q.refraction;
    lightPass.enabled = on;
    lightMat.uniforms.uAoRadius.value = q.ao ? U.ao.radius : 0;
    // Clear the previous scattering when a preset without volumetrics follows in the same scene.
    if (!q.volumetrics) lightMat.uniforms.uLCount.value = 0;
    compMat.uniforms.uAoStr.value = q.ao ? U.ao.strength : 0;
    waves.length = 0;
    pulse.flash = pulse.hurt = 0;
    visuals.passes.grade.uniforms.uFlash.value = visuals.passes.grade.uniforms.uHurt.value = 0;
    RIM.strength.value = VIS.rim.strength;
    for (const l of owned) { if (q.combatFx) scene.add(l); else scene.remove(l); }
    for (const e of [...(Game.enemies || []), ...Game.allies()]) if (e && e.rig) e.rig.shadow.material.opacity = 0.45 * e.rig.alphaK;
    unreflect();   // the sweep below reflects again what this preset reflects
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    for (const t of Object.values(SURF_TEX)) { t.anisotropy = aniso; t.needsUpdate = true; }
    scene.traverse(o => {
      if (o.userData.legacyEffectLight) o.visible = false;
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) m.needsUpdate = true;
    });   // every shader built again for the preset (reflections, light)
    if (q.reflections && lastDef && !envTex) buildEnv(lastDef);
    sweep();
  }

  visuals.hooks.quality.push(setQuality);
  visuals.hooks.resize.push((w, h, softShare = 1) => {
    W = w; H = h; soft = softShare;
    if (on) makeTargets();
    else if (gbuf) {
      for (const t of [gbuf, lightA, lightB]) { t.dispose(); if (t.depthTexture) t.depthTexture.dispose(); }
      gbuf = lightA = lightB = null;
    }
    compMat.uniforms.uAspect.value = visMat.uniforms.uAspect.value = w / h;
  });
  // A restored WebGL context brings render targets back empty: the reflections are built again on the next draw.
  events.on('graphicsRestored', () => { if (envTarget) envTarget.dispose(); envTarget = envTex = null; });
  visuals.hooks.stage.push(def => {
    open = !!(def.atmosphere && def.atmosphere.sky);
    if (lastDef !== def) { if (envTarget) envTarget.dispose(); envTarget = envTex = null; }
    lastDef = def;
    reflected.clear();   // release materials belonging to disposed stages and rigs
    if (quality().reflections && !envTex) buildEnv(def);
    sweep();
    waves.length = 0;
  });
  visuals.hooks.beforeDraw.push(() => {
    const dt = effectSlots.real(), q = quality();
    farFoes();
    if (!on && !q.reflections && !q.combatFx) return;
    if (q.reflections && !envTex && lastDef) buildEnv(lastDef);
    let changed = sceneRoots.length !== scene.children.length;
    for (let i = 0; !changed && i < sceneRoots.length; i++) { const o = scene.children[i]; changed = o !== sceneRoots[i] || o.children.length !== rootCounts[i]; }
    // Spectral weapons attach inside a rig. Track that small socket too so new glows / lights are classified once.
    const allies = Game.allies();
    for (let i = 0, n = allies.length + Game.enemies.length; i < n; i++) {
      const b = i < allies.length ? allies[i] : Game.enemies[i - allies.length];
      if (!b || !b.rig) continue;
      const R = b.rig, count = R.weapon.children.length;
      if (R.ultraWeaponChildren !== count) { R.ultraWeaponChildren = count; changed = true; }
    }
    if (changed) sweep();
    if (q.combatFx) decay(dt);
    if (!on) return;
    if (q.volumetrics) gatherLights();
    // a dissolving body's blob shadow fades with it
    for (let i = 0, n = allies.length + Game.enemies.length; i < n; i++) {
      const b = i < allies.length ? allies[i] : Game.enemies[i - allies.length];
      if (b && b.rig) b.rig.shadow.material.opacity = 0.45 * b.rig.alphaK;
    }
    compMat.uniforms.uMist.value = open ? budget().mist : 0;
    compMat.uniforms.uMistColor.value.copy(scene.fog.color).multiplyScalar(1.35);
    compMat.uniforms.uMistBase.value = lastDef?.spawn?.y || 0;
  });

  return {
    prepassAlways: false,   // tools: draw the light buffer's depth and normals as before pass 418 (a second scene draw)
    on: () => on,
    // A light of js/ultra-fx.js: in the scene only while Ultra is on (`flash` lights also glow in the fog).
    own(light) { light.userData.ultra = true; owned.push(light); if (quality().combatFx) scene.add(light); },
    // A shockwave from world point p: k its strength (1 = a heavy blow), size its reach on screen. None with reduced motion.
    wave(p, k = 1, size = 1) { if (!quality().refraction || reducedMotion()) return; waves.push({ x: p.x, y: p.y, z: p.z, age: 0, k, size }); if (waves.length > MAXW) waves.shift(); },
    // A full-screen flash (of `color`) and / or hurt vignette, 0..1. Reduced motion keeps a subtle share of each.
    pulse({ flash = 0, color = 0xffffff, hurt = 0 } = {}) {
      if (!quality().combatFx) return;
      if (reducedMotion()) { flash *= VIS.reducedMotion.flash; hurt *= VIS.reducedMotion.hurt; }
      pulse.hurt = Math.min(1, Math.max(pulse.hurt, hurt));
      if (flash > pulse.flash) { pulse.flash = flash; pulse.flashColor.set(color); }
    },
    // Tests: whether an object is kept out of the depth / normal pre-pass (glows, particles, lightning).
    excluded: o => noDepth.includes(o),
    info: () => ({ on, lights: lightList.length, noDepth: noDepth.length, reflected: reflected.size, waves: waves.length,
                   aoSamples: lightMat.defines.AO_SAMPLES, fromScene,
                   scatteringLights: lightMat.uniforms.uLCount.value, bufferSize: gbuf ? [gbuf.width, gbuf.height] : null,
                   sweeps,
                   ao: quality().ao, volumetrics: quality().volumetrics, reflections: quality().reflections }),
  };
})();

late.register({ get ultraPost() { return ultraPost; } });
export { ultraPost };

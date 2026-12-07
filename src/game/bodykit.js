// Moved from js/bodykit.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { PLAYER_DEF } from './data/player.js';
import { TEXTURE_SETTINGS } from './data/textures.js';
import { MODEL_DEFS, MODEL_SETTINGS, MODEL_VARIANTS } from './data/models.js';
import { HIP, LEG_SEG } from './rig.js';
import { late } from './late.js';
// ============================================================================
// Body kit: geometry helpers, reusable parts, weapons and the model builder
// ============================================================================
// buildModelRig(rig, id) dresses a Rig from MODEL_DEFS[id] (js/data/models.js). The skeleton is fixed so every
// existing animation keeps working untouched:
//   root > tip > spin (hips) > chest > neck > head          legL/legR (hips) > kneeL/kneeR
//                     chest > armL/armR (shoulders) > elbowL/elbowR > weapon (right hand)
// plus any extra `bones` a definition adds (hanging cloth), reachable as rig.bones[name].
// Geometry is built once per model id (shared by every enemy of that type); materials are cloned per rig because
// each body flashes, glows and fades on its own, but they share the cached textures.
// Death dissolve: the body breaks up into ash with a glowing ember edge as `uniform.value` goes 0 -> 1. Noise comes
// from the mesh-local position, so it needs no extra data. Built on addRim (js/visuals.js).
const DISSOLVE_NOISE = `
float dHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dissolveNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dHash(i), dHash(i + vec3(1,0,0)), f.x), mix(dHash(i + vec3(0,1,0)), dHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dHash(i + vec3(0,0,1)), dHash(i + vec3(1,0,1)), f.x), mix(dHash(i + vec3(0,1,1)), dHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;
function addDissolve(mat, rim, uniform, front = 0, rimColor = null) {
  late.addRim(mat, rim, front, rimColor);
  const rimPatch = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    rimPatch(sh);
    sh.uniforms.uDissolve = uniform;
    sh.vertexShader = 'varying vec3 vDPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDPos = position;');
    sh.fragmentShader = 'uniform float uDissolve; varying vec3 vDPos;\n' + DISSOLVE_NOISE + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float dThr = uDissolve * 1.2 - 0.1; float dn = 1.0; if (uDissolve > 0.001) { dn = dissolveNoise(vDPos * 14.0); if (dn < dThr) discard; }')
      .replace('#include <opaque_fragment>', // the ember edge is a glow: counted as emissive too, so a style's bands (js/style-lab.js) leave it as it is (pass 118)
        'if (uDissolve > 0.001) { vec3 dEmber = vec3(1.6, 0.55, 0.12) * smoothstep(dThr + 0.1, dThr, dn) * 2.2; outgoingLight += dEmber; totalEmissiveRadiance += dEmber; }\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'rimDissolve2';
  return mat;
}
// A style's tintFromSkin (js/data/styles.js): the hit flash takes the body's own texture colours (its emissive map is its
// map), while uSkinK is 1 (Rig.setTint's `skin`). The tells (a heavy coming, a guard crack) keep their own colours at 0.
function skinTint(mat) {
  const patch = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), u = { value: 0 };
  mat.emissiveMap = mat.map; mat.userData.skinK = u;
  mat.onBeforeCompile = function (sh, r) {
    patch.call(this, sh, r); sh.uniforms.uSkinK = u;
    sh.fragmentShader = 'uniform float uSkinK;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= mix(vec3(1.0), texture2D(emissiveMap, vEmissiveMapUv).rgb, uSkinK);
#endif`);
  };
  const baseKey = key(); mat.customProgramCacheKey = () => baseKey + '|skinTint';
  return mat;
}
// (pass 348, js/foe-fade.js) A foe between the camera and the player is drawn as a halftone screen with an ink rim:
// while `u` (the share of the screen it keeps, 0..1) is under 1, only dots of a fixed screen grid (`cell` px, each dot
// sized so `u` of the screen stays) are drawn, the rest discarded so the player shows clean between them, and the
// body's edge (where it turns away from the camera) is drawn whole in flat ink, so the foe keeps a crisp outline; the
// dots take `tone` of the ink over the body's own colours.
// At 1 the branch is skipped: one program for both, a thinned foe costs no compile.
function seeThrough(mat, u) {
  const patch = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), S = CONFIG.camera.see;
  mat.userData.seeBody = true;   // js/style-lab.js keeps it in its pre-pass list (js/foe-fade.js hides a thinned one itself)
  mat.onBeforeCompile = function (sh, r) {
    patch.call(this, sh, r); sh.uniforms.uSee = u;
    // which pixels stay is decided before the style's own shading (js/style-lab.js, inside opaque_fragment); their colour
    // after it, so the ink stays flat whatever the body's bands, emissive or hit tint (pass 348's review)
    sh.fragmentShader = 'uniform float uSee;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `float seeInk = 0.0;
if (uSee < 0.999) {
  float seeEdge = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
  if (seeEdge > ${S.edge.toFixed(3)}) seeInk = 1.0;
  else {
    vec2 seeC = fract(gl_FragCoord.xy / ${S.cell.toFixed(1)}) - 0.5;
    if (dot(seeC, seeC) > uSee * 0.3183) discard;
    seeInk = ${S.tone.toFixed(3)};
  }
}
#include <opaque_fragment>
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${S.ink.map(v => v.toFixed(3)).join(', ')}), seeInk);`);
  };
  const baseKey = key() + `|see${S.cell},${S.edge},${S.tone},${S.ink}`; mat.customProgramCacheKey = () => baseKey;
  return mat;
}
// KIT binds every vertex rigidly to one bone (weight 1,0,0,0). Skip the three unused bone-texture fetches,
// preserving the same geometry, pose and lighting. Other rigs and Three's shadow materials keep their own shaders.
function rigidSkinning(mat) {
  const patch = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = sh => {
    patch(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <skinbase_vertex>', `
      #ifdef USE_SKINNING
        mat4 boneMatX = getBoneMatrix(skinIndex.x);
        mat4 boneMatY = mat4(0.0), boneMatZ = mat4(0.0), boneMatW = mat4(0.0);
      #endif`);
  };
  const baseKey = key(); mat.customProgramCacheKey = () => baseKey + '|rigidSkin';
  return mat;
}
// Pose bones Rig.reset leaves alone (or resets only in part, the knees' bend): a model's rest sets them (pass 456)
const RESET_TOO = ['chest', 'elbowL', 'elbowR', 'kneeL', 'kneeR'];
// Model detail (the Ultra preset): while a model is built, every round primitive takes `k` times its segments, so limbs,
// rims, horns and tubes come out smooth. KIT.setDetail picks k; each detail level has its own cache (bodies spawned
// after a change use it). Also used by parts defined in data, which build inside modelParts.
const KIT_GEO = (() => {
  let k = 1;
  const s = (n, min = 3) => Math.max(min, Math.round(n * k));
  return {
    set(mult) { k = mult; }, get: () => k,
    Sphere: (r, w = 32, h = 16, ...rest) => new THREE.SphereGeometry(r, s(w), s(h, 2), ...rest),
    Cylinder: (rt, rb, h, rs = 32, hs = 1, ...rest) => new THREE.CylinderGeometry(rt, rb, h, s(rs), hs, ...rest),
    Cone: (r, h, rs = 32, hs = 1, ...rest) => new THREE.ConeGeometry(r, h, s(rs), hs, ...rest),
    Torus: (r, t, rs = 12, ts = 48, arc) => new THREE.TorusGeometry(r, t, s(rs), s(ts), arc),
    Lathe: (pts, seg = 12, ...rest) => new THREE.LatheGeometry(pts, s(seg), ...rest),
    Tube: (path, ts = 64, r = 1, rs = 8, closed = false) => new THREE.TubeGeometry(path, s(ts), r, s(rs), closed),
    Circle: (r, seg = 32, ...rest) => new THREE.CircleGeometry(r, s(seg), ...rest),
    Ring: (ri, ro, ts = 32, ...rest) => new THREE.RingGeometry(ri, ro, s(ts), ...rest),
  };
})();
const KIT = (() => {
  const TAU = Math.PI * 2, V3 = THREE.Vector3, V2 = THREE.Vector2, MS = MODEL_SETTINGS;
  const modelCache = new Map();
  let limbSides = MS.limbSides;   // radial segments of limbs for the model being built
  let detail = { geo: 1, tex: 1 };   // KIT.setDetail: segment and texture-size multipliers for models built from now on
  const texSize = spec => Math.min(TEXTURE_SETTINGS.ultraMax, Math.round((spec.size ?? MS.texSize) * detail.tex));

  // ---- geometry helpers ------------------------------------------------------------------------------------
  const xf = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
    geo.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
    return geo;
  };
  const uvScale = (geo, su, sv = su) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
  const hash3 = (a, b, c, s) => {
    let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5;
  };
  // Dents and uneven edges: every vertex at the same spot moves the same way, so seams never open.
  const roughen = (geo, amt, seed = 1) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.round(x * 300), b = Math.round(y * 300), c = Math.round(z * 300);
      p.setXYZ(i, x + hash3(a, b, c, seed) * amt, y + hash3(a, b, c, seed + 1) * amt, z + hash3(a, b, c, seed + 2) * amt);
    }
    return geo;
  };
  const deform = (geo, fn) => { const p = geo.attributes.position, v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } return geo; };
  // A solid of revolution: profile [[radius, y]] listed bottom to top; ovalZ squashes depth.
  const lathe = (profile, seg, ovalZ = 1) => xf(KIT_GEO.Lathe(profile.map(([r, y]) => new V2(r, y)), seg), 0, 0, 0, 0, 0, 0, 1, 1, ovalZ);
  // A limb hanging down from its joint: profile [[t 0..1 along the length, radius]].
  const limb = (len, prof, thick = 1, ovalZ = 0.92) =>
    uvScale(lathe(prof.slice().reverse().map(([t, r]) => [r * thick, -t * len]), limbSides, ovalZ), 1.4, len / MS.texMeters);
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
  const plate = (pts, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 3 });
    return uvScale(g, 1 / MS.texMeters);
  };
  // Preserve each part's indices: expanding every triangle duplicated vertex data and skinning work for no visual gain.
  const mergeGeos = list => {
    let n = 0, indices = 0;
    for (const g of list) { n += g.attributes.position.count; indices += g.index ? g.index.count : g.attributes.position.count; }
    const out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
      const ref = list.find(g => g.attributes[name]);
      if (!ref) continue;
      const size = ref.attributes[name].itemSize, arr = new ref.attributes[name].array.constructor(n * size); let o = 0;
      for (const g of list) { if (g.attributes[name]) arr.set(g.attributes[name].array, o * size); o += g.attributes.position.count; }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const idx = n > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let vertex = 0, at = 0;
    for (const g of list) {
      const count = g.index ? g.index.count : g.attributes.position.count;
      for (let i = 0; i < count; i++) idx[at++] = vertex + (g.index ? g.index.getX(i) : i);
      vertex += g.attributes.position.count;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    for (const g of list) g.dispose();
    return out;
  };
  const sphere = (r, w, h) => uvScale(KIT_GEO.Sphere(r, w, h), 2, 1);
  const tube = (r0, r1, len, seg = 6, open = false) => uvScale(KIT_GEO.Cylinder(r0, r1, len, seg, 1, open), 1.2, len / MS.texMeters);

  // ---- core body pieces (built from the definition's proportions) ----------------------------------------
  const sideOf = bone => bone.endsWith('L') ? 'L' : 'R';
  const limbTweak = (M, bone) => ({ len: 1, thick: 1, ...(M.limbs && M.limbs[bone]) });
  // Sculpted anatomy (detail.anatomy): the same bones and outer envelope (armour still fits), but sculpted:
  // muscled limbs (deltoid, biceps, forearm, quadriceps, calf), caps over the joints instead of balls, fists with
  // fingers closed round the grip, a torso with chest and shoulder blades, boots with a heel.
  function ultraBody(M) {
    const P = M.proportions, B = M.body, out = [];
    const add = (bone, slot, geo) => { if (slot) out.push({ bone, slot, geo }); };
    const tw = P.torsoW / 0.2, oz = P.torsoD / P.torsoW;
    // a muscle: radial bulge of `amt` (fraction) toward +z (front) or -z (back), centred at t (0..1 down the limb)
    const bulge = (geo, len, t0, t1, amt, front = 1, side = 0) => deform(geo, v => {
      const t = -v.y / len; if (t < t0 || t > t1) return;
      const k = Math.sin((t - t0) / (t1 - t0) * Math.PI), r = Math.hypot(v.x, v.z) || 1, dir = (v.z * front + v.x * side) / r;
      if (dir > 0) { const m = 1 + amt * k * dir; v.x *= m; v.z *= m; }
    });
    if (B.pelvis) add('spin', B.pelvis, uvScale(lathe([[0.1, -0.1], [0.14, -0.085], [0.165, -0.05], [0.178, -0.01], [0.18, 0.02], [0.172, 0.06], [0.16, 0.08]].map(([r, y]) => [r * tw, y]), 10, oz * 1.1), 1.5, 1));
    if (B.torso) {
      const g = lathe([[0.15, -0.06], [0.158, 0.0], [0.168, 0.05], [0.188, 0.14], [0.21, 0.22], [0.238, 0.31], [0.26, 0.4], [0.28, 0.46], [0.286, 0.5],
                       [0.276, 0.535], [0.25, 0.565], [0.21, 0.59], [0.16, 0.612], [0.11, 0.632], [0.08, 0.65]].map(([r, y]) => [r * tw, y]), 12, oz);   // sloped shoulders (v6.0)
      deform(g, v => {
        const ax = Math.abs(v.x) / tw;
        if (v.z > 0 && v.y > 0.33 && v.y < 0.52 && ax > 0.03 && ax < 0.22) v.z *= 1 + 0.06 * Math.sin((v.y - 0.33) / 0.19 * Math.PI) * Math.sin((ax - 0.03) / 0.19 * Math.PI);   // the chest
        if (v.z < 0) { v.z *= 0.94; if (ax < 0.035) v.z *= 0.96; if (v.y > 0.36 && v.y < 0.52 && ax > 0.06 && ax < 0.2) v.z *= 1.04; }   // flatter back, spine groove, shoulder blades
        if (v.y > 0.05 && v.y < 0.24) { const k = 1 - 0.04 * Math.sin((v.y - 0.05) / 0.19 * Math.PI); v.x *= k; }   // the waist
      });
      add('chest', B.torso, uvScale(g, 1.8, 1.2));
    }
    add('neck', B.neck, tube(P.headR * 0.4, P.headR * 0.5, 0.17, 10));
    const skull = deform(sphere(P.headR, 14, 10), v => {
      if (v.y < 0) { const k = 1 - 0.38 * (-v.y / P.headR); v.x *= k; v.z *= k; v.z += v.y * 0.1; }
      if (v.z > 0) v.z *= 0.9; v.y *= 1.08;
      if (v.z > P.headR * 0.5 && Math.abs(v.y) < P.headR * 0.25 && Math.abs(v.x) > P.headR * 0.15 && Math.abs(v.x) < P.headR * 0.55) v.z -= P.headR * 0.06;   // eye sockets
    });
    if (B.head) {
      add('head', B.head, xf(skull, 0, P.headR * 0.9, 0.01));
      add('head', B.head, xf(sphere(P.headR * 0.9, 8, 4), 0, P.headR * 1.25, P.headR * 0.45, 0, 0, 0, 1, 0.22, 0.4));   // heavy brow
      add('head', B.head, xf(KIT_GEO.Cone(P.headR * 0.13, P.headR * 0.42, 6), 0, P.headR * 0.85, P.headR * 0.92, 1.35, 0, 0, 1, 1, 0.8));   // the nose
      for (const sx of [-1, 1]) add('head', B.head, xf(sphere(P.headR * 0.22, 6, 4), sx * P.headR * 0.95, P.headR * 0.9, -P.headR * 0.05, 0, 0, 0, 0.35, 1, 0.7));   // ears
    }
    for (const bone of ['armL', 'armR']) {
      const t = limbTweak(M, bone), len = 0.3 * t.len, s = P.armR / 0.052, k = s * t.thick;
      const up = limb(len, [[0, 0.058], [0.08, 0.064], [0.22, 0.063], [0.42, 0.058], [0.6, 0.054], [0.78, 0.048], [0.92, 0.045], [1, 0.044]], k);
      bulge(up, len, 0.3, 0.8, 0.12, 1); bulge(up, len, 0.15, 0.6, 0.06, -1);   // biceps, triceps
      add(bone, B.arms, up);
      add(bone, B.arms, xf(sphere(0.064 * k, 10, 6), 0, 0.005, 0, 0, 0, 0, 1.08, 0.92, 1));   // the deltoid cap
      const el = 'elbow' + sideOf(bone);
      const fore = limb(len, [[0, 0.046], [0.1, 0.05], [0.28, 0.049], [0.5, 0.044], [0.75, 0.036], [0.9, 0.032], [1, 0.03]], k);
      bulge(fore, len, 0.05, 0.5, 0.08, 1, sideOf(bone) === 'L' ? 1 : -1);   // the forearm's muscle, toward the thumb
      add(el, B.arms, fore);
      add(el, B.arms, xf(sphere(0.042 * k, 8, 5), 0, 0, -0.012 * k, 0, 0, 0, 0.9, 0.8, 0.9));   // the elbow
      // the fist: a palm and four fingers closed round a grip along z, a thumb across them
      const h = P.handR, hy = -len - 0.03;
      add(el, B.hands, xf(sphere(h, 10, 6), 0, hy, 0.01, 0, 0, 0, 0.78, 1.05, 0.95));
      for (let i = 0; i < 4; i++) {
        const z = 0.01 + (i - 1.5) * h * 0.46, fr = h * (0.42 - Math.abs(i - 1.2) * 0.04);
        add(el, B.hands, xf(KIT_GEO.Torus(fr, h * 0.19, 6, 8, Math.PI * 1.25), 0.002, hy - h * 0.62, z, 0, 0, Math.PI * 0.62));
      }
      add(el, B.hands, xf(KIT_GEO.Cylinder(h * 0.19, h * 0.16, h * 0.9, 6), h * 0.32 * (sideOf(bone) === 'L' ? 1 : -1), hy - h * 0.55, 0.01 + h * 0.5, 0.5, 0, Math.PI / 2));
    }
    for (const bone of ['legL', 'legR']) {
      const t = limbTweak(M, bone), s = P.legR / 0.07, knee = 'knee' + sideOf(bone), k = s * t.thick;
      const thigh = limb(LEG_SEG, [[0, 0.078], [0.12, 0.081], [0.35, 0.077], [0.6, 0.068], [0.85, 0.058], [1, 0.054]], k, 1);
      bulge(thigh, LEG_SEG, 0.15, 0.85, 0.07, 1);   // quadriceps
      add(bone, B.legs, thigh);
      const shin = limb(LEG_SEG, [[0, 0.054], [0.1, 0.059], [0.28, 0.061], [0.5, 0.052], [0.75, 0.042], [0.9, 0.038], [1, 0.037]], k, 1);
      bulge(shin, LEG_SEG, 0.08, 0.55, 0.16, -1);   // the calf
      add(knee, B.legs, shin);
      add(knee, B.legs, xf(sphere(0.035 * k, 8, 6), 0, -0.005, 0.045 * k, 0, 0, 0, 1, 1.15, 0.6));   // the kneecap
      const L = P.footLen;
      const foot = new THREE.ExtrudeGeometry(shape([[-0.075, 0], [L - 0.08, 0], [L - 0.035, 0.02], [L - 0.05, 0.045], [L - 0.13, 0.078], [-0.03, 0.1], [-0.075, 0.07]]),
        { depth: 0.11, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 3, curveSegments: 4 });
      xf(foot, 0, 0, -0.055, 0, 0, 0); foot.rotateY(-Math.PI / 2); xf(foot, 0, -LEG_SEG - 0.0, 0);
      add(knee, B.feet, uvScale(foot, 1 / MS.texMeters));
      add(knee, B.feet, xf(KIT_GEO.Cylinder(0.04 * k, 0.045 * k, 0.03, 10), 0, -LEG_SEG + 0.015, -0.04, 0, 0, 0, 1, 1, 0.9));   // the heel
    }
    return out;
  }
  function bodyParts(M) {
    if (anatomy) return ultraBody(M);
    const P = M.proportions, B = M.body, out = [];
    const add = (bone, slot, geo) => { if (slot) out.push({ bone, slot, geo }); };   // a null slot: that part is left out
    const tw = P.torsoW / 0.2, oz = P.torsoD / P.torsoW;
    if (B.pelvis) add('spin', B.pelvis, uvScale(lathe([[0.1, -0.1], [0.17, -0.06], [0.18, 0.02], [0.16, 0.08]].map(([r, y]) => [r * tw, y]), 8, oz * 1.1), 1.5, 1));
    if (B.torso) add('chest', B.torso, uvScale(lathe([[0.15, -0.06], [0.17, 0.05], [0.21, 0.22], [0.26, 0.4], [0.286, 0.5], [0.25, 0.565], [0.17, 0.605], [0.08, 0.64]].map(([r, y]) => [r * tw, y]), 8, oz), 1.8, 1.2));   // sloped shoulders (v6.0)
    add('neck', B.neck, tube(P.headR * 0.4, P.headR * 0.46, 0.17, 6));
    // Skull: the lower half narrows to a jaw; the face is flatter than the back of the head.
    const skull = deform(sphere(P.headR, 10, 7), v => {
      if (v.y < 0) { const k = 1 - 0.38 * (-v.y / P.headR); v.x *= k; v.z *= k; v.z += v.y * 0.1; }
      if (v.z > 0) v.z *= 0.9; v.y *= 1.08;
    });
    if (B.head) {
      add('head', B.head, xf(skull, 0, P.headR * 0.9, 0.01));
      add('head', B.head, xf(sphere(P.headR * 0.9, 6, 3), 0, P.headR * 1.25, P.headR * 0.45, 0, 0, 0, 1, 0.22, 0.4));   // heavy brow
    }
    for (const bone of ['armL', 'armR']) {
      const t = limbTweak(M, bone), len = 0.3 * t.len, s = P.armR / 0.052;
      add(bone, B.arms, limb(len, [[0, 0.058], [0.2, 0.063], [0.7, 0.05], [1, 0.044]], s * t.thick));
      add(bone, B.arms, sphere(0.062 * s * t.thick, 6, 4));
      const el = 'elbow' + sideOf(bone);
      add(el, B.arms, limb(len, [[0, 0.045], [0.25, 0.046], [0.8, 0.036], [1, 0.032]], s * t.thick));
      add(el, B.hands, xf(sphere(P.handR, 6, 4), 0, -len - 0.03, 0.01, 0, 0, 0, 0.9, 1.15, 0.8));
    }
    for (const bone of ['legL', 'legR']) {
      const t = limbTweak(M, bone), s = P.legR / 0.07, knee = 'knee' + sideOf(bone);
      add(bone, B.legs, limb(LEG_SEG, [[0, 0.078], [0.3, 0.074], [1, 0.054]], s * t.thick, 1));
      add(knee, B.legs, limb(LEG_SEG, [[0, 0.054], [0.25, 0.058], [0.7, 0.045], [1, 0.037]], s * t.thick, 1));
      const L = P.footLen;
      const foot = new THREE.ExtrudeGeometry(shape([[-0.07, 0], [L - 0.08, 0], [L - 0.04, 0.035], [L - 0.12, 0.075], [-0.06, 0.1]]),
        { depth: 0.11, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 2 });
      xf(foot, 0, 0, -0.055, 0, 0, 0); foot.rotateY(-Math.PI / 2); xf(foot, 0, -LEG_SEG - 0.0, 0);
      add(knee, B.feet, uvScale(foot, 1 / MS.texMeters));
    }
    return out;
  }

  // ---- accessories: name -> (options, model) => geometry list, in the bone's own frame ------------------------
  // The Hollow Soldier's gambeson profile [[radius, y]] (chest frame), which its cross straps follow.
  const GAMBESON = [[0.2, -0.08], [0.25, 0.22], [0.295, 0.4], [0.32, 0.5], [0.255, 0.57], [0.13, 0.625], [0.115, 0.66]];
  const KIT_PARTS = {
    // Vertebrae pushing through the skin of a hunched back.
    spineBumps() {
      return [0.08, 0.2, 0.32, 0.44].map((y, i) => {
        const s = 1 - Math.abs(i - 1.2) * 0.12, c = KIT_GEO.Cone(0.03 * s, 0.075 * s, 5);
        return xf(c, hash3(i, 1, 1, 9) * 0.03, y, -0.125 - i * 0.004, -Math.PI / 2 + 0.25, 0, 0);
      });
    },
    // Half a breastplate: a curved, buckled plate across one side of the chest.
    breastHalf(o) {
      const s = o.side ?? 1, g = plate([[-0.08, 0], [0.09, 0.015], [0.1, 0.22], [0.03, 0.29], [-0.07, 0.24]], 0.014, 0.007);
      deform(g, v => { v.z -= v.x * v.x * 3.2; });
      xf(g, s * 0.1, 0.1, 0.095, 0.12, s * 0.35, s * 0.1); roughen(g, 0.01, 8);
      return [g];
    },
    pouch(o) { return [xf(plate([[-0.045, 0], [0.045, 0], [0.05, 0.1], [-0.05, 0.1]], 0.05, 0.012), o.x ?? 0, -0.05, o.z ?? 0.1, 0.1, -0.5, 0.1)]; },
    // A flared skirt of mail plates, uneven at the hem.
    mailSkirt() {
      const g = lathe([[0.19, 0.02], [0.2, -0.1], [0.235, -0.24], [0.245, -0.3]], 8, 0.8);
      deform(g, v => { if (v.y < -0.2) v.y -= (hash3(Math.round(v.x * 90), Math.round(v.z * 90), 4, 6) + 0.5) * 0.08; });
      return [uvScale(g, 2.5, 1)];
    },
    // A scarf around the neck.
    scarf() { return [uvScale(xf(KIT_GEO.Torus(0.085, 0.03, 4, 9), 0, 0.02, 0.0, Math.PI / 2, 0, 0.1, 1, 1, 0.9), 4, 1)]; },
    // A round shield slung on the back, face out: wooden dish, iron rim and boss.
    shieldBack(o) { return KIT_PARTS.roundShield({ at: [0, 0.3, -0.34], rot: [-Math.PI / 2, 0, 0.18], r: 0.21, face: 'wood', metal: 'iron' }); },
    // A round shield: dish, rim and boss, axis along +y before `rot` turns it; `at` places it in the bone's frame.
    roundShield(o) {
      const k = (o.r ?? 0.21) / 0.21, dish = lathe([[0, -0.02], [0.2, -0.02], [0.213, 0.0], [0.2, 0.02], [0.065, 0.04], [0.05, 0.075], [0, 0.082]].map(([r, y]) => [r * k, y]), 10);
      const rim = xf(KIT_GEO.Torus(0.208 * k, 0.013, 3, 14), 0, 0.0, 0, Math.PI / 2, 0, 0);
      const boss = lathe([[0, 0.03], [0.062, 0.035], [0.05, 0.075], [0, 0.088]], 7);
      const place = g => xf(g, ...o.at, ...o.rot);
      roughen(dish, 0.01, 12);
      return [{ slot: o.face, geo: place(uvScale(dish, 2, 1)) }, { slot: o.metal, geo: place(rim) }, { slot: o.metal, geo: place(boss) }];
    },
    // A tall kite shield on the left forearm, face forward: board (slot), iron boss and strap (`metal`).
    kiteShield(o) {
      const w = o.w ?? 0.6, h = o.h ?? 0.95, d = 0.05, at = o.at ?? [0.04, -0.16, 0.19];
      const board = plate([[-w / 2, h * 0.5], [w / 2, h * 0.5], [w / 2, h * 0.15], [w * 0.3, -h * 0.25], [0, -h * 0.5], [-w * 0.3, -h * 0.25], [-w / 2, h * 0.15]], d, 0.012);
      roughen(board, 0.008, 14);
      const boss = xf(lathe([[0, 0], [0.075, 0], [0.058, 0.045], [0, 0.058]], 7), 0, h * 0.1, d + 0.01, Math.PI / 2, 0, 0);
      const strap = plate([[-0.03, h * 0.46], [0.03, h * 0.46], [0.03, -h * 0.3], [-0.03, -h * 0.3]], 0.012, 0.005);
      xf(strap, 0, 0, d + 0.012);
      return [board, boss, strap].map((g, i) => ({ slot: i ? o.metal : o.slot, geo: xf(g, ...at) }));
    },
    // A rounded close helm (Undead Knight): a domed skull, a brow ridge over the eye slit, a beaked visor below it,
    // and a broad flared gorget sitting on the shoulders. Eyes glow in the slit (y ≈ 0.16 × size).
    closeHelm(o) {
      const s = o.size ?? 1;
      const dome = lathe([[0.125, 0.12], [0.148, 0.16], [0.147, 0.21], [0.125, 0.26], [0.075, 0.293], [0, 0.302]].map(([r, y]) => [r * s, y * s]), 8, 1.06);
      const skull = lathe([[0.13, -0.04], [0.14, 0.02], [0.145, 0.12]].map(([r, y]) => [r * s, y * s]), 8, 1.0);
      const visor = deform(sphere(0.1 * s, 8, 5), v => { if (v.z > 0) v.z *= 1 + 0.35 * Math.max(0, 1 - Math.abs(v.x) / (0.07 * s)); });
      xf(visor, 0, 0.08 * s, 0.03 * s, 0, 0, 0, 1.35, 0.95, 1.12);
      const brow = xf(KIT_GEO.Torus(0.15 * s, 0.014 * s, 3, 9, Math.PI), 0, 0.165 * s, 0, Math.PI / 2, 0, 0, 1, 1.08, 1);
      const comb = xf(plate([[-0.13, 0], [0.13, 0], [0.1, 0.03], [-0.12, 0.03]], 0.014, 0.004), 0, 0.28 * s, 0.0, 0, Math.PI / 2, 0, s);
      const gorget = lathe([[0.25, -0.2], [0.23, -0.15], [0.18, -0.09], [0.145, -0.04]].map(([r, y]) => [r * s, y * s]), 8, 0.9);
      for (const g of [dome, skull, visor, gorget]) roughen(g, 0.006, 33);
      return [uvScale(dome, 3, 1), uvScale(skull, 3, 1), uvScale(visor, 2, 1), brow, comb, uvScale(gorget, 3, 1)];
    },
    // Banded tassets on the hips: curved lames over each thigh and the seat; the front is open over the trousers.
    tassets(o, M) {
      const tw = M.proportions.torsoW / 0.2, out = [];
      for (const [mid, span] of [[1.0, 1.35], [-1.0, 1.35], [Math.PI, 1.9]])
        for (let i = 0; i < 3; i++) {
          const r = (0.2 + i * 0.022) * tw, g = KIT_GEO.Cylinder(r, r + 0.02 * tw, 0.11, 6, 1, true, mid - span / 2, span);
          out.push(uvScale(xf(g, 0, -0.02 - i * 0.095, 0, 0, 0, 0, 1, 1, 0.82), 2, 0.5));
        }
      out.push(uvScale(xf(KIT_GEO.Torus(0.2 * tw, 0.024, 3, 12), 0, 0.05, 0, Math.PI / 2, 0, 0, 1, 1, 0.8), 6, 1));   // the fauld at the waist
      return out;
    },
    // A cloth peak on top of a hood (executioner, lancer): leans back.
    hoodPeak(o) { return [uvScale(xf(KIT_GEO.Cone(0.14 * (o.size ?? 1), 0.34 * (o.height ?? 1), 7, 1, true), 0, 0.3, -0.04, -0.35, 0, 0), 2, 1)]; },
    // A quiver on the back with arrows poking out.
    quiver(o) {
      const out = [{ slot: 'leather', geo: uvScale(xf(tube(0.055, 0.045, 0.5, 6), -0.1, 0.28, -0.22, 0.2, 0, 0.35), 1, 1) }];
      for (let i = 0; i < 3; i++) out.push({ slot: 'wood', geo: xf(KIT_GEO.Cone(0.016, 0.07, 4), -0.1 + i * 0.03 - 0.03 + 0.1 * 0.35 * 0, 0.58 + i * 0.02, -0.28 - 0.0, 0.2, 0, 0.35 + i * 0.12) });
      return out;
    },
    // A feathered cap: a shallow dome tilted over one eye, a long plume trailing behind.
    featherCap(o) {
      const cap = xf(KIT_GEO.Sphere(0.135, 8, 4, 0, TAU, 0, 1.25), 0, 0.13, 0, 0.15, 0, -0.15);
      const plume = xf(KIT_GEO.Cone(0.02, 0.4, 4), -0.13, 0.27, -0.1, 0.7, 0, 0.9);
      return [{ slot: o.slot, geo: uvScale(cap, 2, 1) }, { slot: o.plumeSlot, geo: plume }];
    },
    // A long beast's tail from the base of the spine, curving back and down to the floor, tapering in two lengths (Margit).
    tail(o) {
      const s = o.size ?? 1, V = (x, y, z) => new V3(x * s, y * s, z * s);
      const a = KIT_GEO.Tube(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, -0.12, -0.22), V(0.02, -0.36, -0.42), V(0.05, -0.62, -0.55)]), 8, 0.075 * s, 6, false);
      const b = KIT_GEO.Tube(new THREE.CatmullRomCurve3([V(0.05, -0.6, -0.54), V(0.09, -0.86, -0.6), V(0.16, -1.02, -0.48), V(0.24, -1.08, -0.3)]), 8, 0.045 * s, 5, false);
      const tip = xf(KIT_GEO.Cone(0.045 * s, 0.2 * s, 5), 0.29 * s, -1.08 * s, -0.2 * s, Math.PI / 2, 0, 0);
      return [uvScale(a, 3, 1), uvScale(b, 3, 1), tip];
    },
    // A crown of twisted horn tendrils rising from the brow and temples (Margit): `count` curling spikes round the head.
    hornCrown(o) {
      const s = o.size ?? 1, n = o.count ?? 9, out = [];
      for (let i = 0; i < n; i++) {
        const a = -1.5 + 3.0 * i / (n - 1), len = (0.16 + 0.1 * hash3(i, 2, 3, 41)) * s;
        const g = KIT_GEO.Cone(0.03 * s, len, 5, 3);
        deform(g, v => { const t = (v.y + len / 2) / len; v.z += t * t * 0.08 * s; v.x += Math.sin(t * 5 + i) * 0.015 * s; });
        xf(g, Math.sin(a) * 0.13 * s, 0.17 * s + len * 0.4, Math.cos(a) * 0.1 * s, -0.35, 0, -Math.sin(a) * 0.55);
        out.push(roughen(g, 0.006, 40 + i));
      }
      out.push(roughen(xf(KIT_GEO.Torus(0.135 * s, 0.022 * s, 4, 12, Math.PI * 1.3), 0, 0.17 * s, 0.01, Math.PI / 2, 0, Math.PI * 0.85), 0.008, 49));
      return out;
    },
    // A ram's spiral horn of growth on the back of a shoulder (Margit): a tube coiling out flat, tapering.
    ramHorn(o) {
      const s = o.size ?? 1, sd = o.side ?? 1, pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * Math.PI * 3.2, r = (0.17 - 0.12 * t) * s; pts.push(new V3(sd * (0.02 + t * 0.05) * s, Math.cos(a) * r, -Math.sin(a) * r - 0.05 * s)); }
      const g = KIT_GEO.Tube(new THREE.CatmullRomCurve3(pts), 32, 0.045 * s, 6, false);
      const ribs = [];
      for (let i = 1; i < 12; i++) { const p = pts[i]; ribs.push(xf(KIT_GEO.Torus((0.05 - i * 0.002) * s, 0.008 * s, 3, 7), p.x, p.y, p.z, 0, Math.PI / 2, 0)); }
      return [uvScale(g, 4, 1), ...ribs];
    },
    // A long robe from the waist to the floor (Margit): flared, hanging in folds, its hem torn ragged; `len` m long.
    robeSkirt(o) {
      const L = o.len ?? 0.95, r0 = o.top ?? 0.22, r1 = o.hem ?? 0.42;
      const g = lathe([[r0, 0.04], [r0 + 0.02, -L * 0.25], [r0 + (r1 - r0) * 0.6, -L * 0.6], [r1, -L * 0.9], [r1 + 0.02, -L]], 16, o.oval ?? 0.85);
      deform(g, v => {
        const a = Math.atan2(v.z, v.x), t = late.clamp01(-v.y / L), fold = Math.sin(a * 9 + (o.seed ?? 0)) * 0.035 * t;
        v.x += Math.cos(a) * fold; v.z += Math.sin(a) * fold;
        if (t > 0.85) v.y -= (hash3(Math.round(a * 20), 3, 7, o.seed ?? 1) + 0.5) * 0.09 * t;
      });
      return [uvScale(roughen(g, 0.01, 61), 4, 2)];
    },
    // A hunched mound of back and shoulders under the cloth (Margit): a lumpy dome over the upper back.
    hunch(o) {
      const s = o.size ?? 1, g = sphere(0.3 * s, 10, 7);
      xf(g, 0, o.y ?? 0.42, o.z ?? -0.08, 0, 0, 0, 1.15, 0.85, 0.95); roughen(g, 0.025, 67);
      return [uvScale(g, 3, 2)];
    },
    // A knotted rope sash across the body with two hanging ends (Margit's cord).
    ropeSash(o) {
      const s = o.size ?? 1, band = xf(KIT_GEO.Torus(0.24 * s, 0.018, 4, 14), 0, o.y ?? 0.05, 0, Math.PI / 2 + 0.25, 0, 0.2, 1, 1, 0.8);
      const ends = [-1, 1].map(i => xf(tube(0.016, 0.012, 0.42, 4), 0.06 * i, (o.y ?? 0.05) - 0.24, 0.2, 0.15, 0, i * 0.1));
      return [band, ...ends, xf(sphere(0.04, 5, 4), 0, (o.y ?? 0.05) - 0.02, 0.2)];
    },
    // A wild mane of white hair: `count` tapering locks bursting out round the back, sides and top of the head.
    mane(o) {
      const n = o.count ?? 16, L = o.len ?? 0.4, out = [];
      for (let i = 0; i < n; i++) {
        const a = -2.0 + (i / (n - 1)) * 4.0, up = -1.05 + 0.5 * (hash3(i, 7, 3, 2) + 0.5), len = L * (0.7 + 0.6 * (hash3(i, 1, 9, 4) + 0.5));   // a = 0: straight back
        const g = plate([[-0.09, 0], [0.09, 0], [0.05, len * 0.6], [0, len]], 0.008, 0.003);
        deform(g, v => { const t = v.y / len; v.z += t * t * 0.14; v.x += Math.sin(t * 3 + i) * 0.03; });   // each lock curls down at the end
        xf(g, 0, 0, 0, -Math.PI / 2 + up, 0, 0);   // lie the lock backward (-z), tilted by `up`
        g.rotateY(a); xf(g, -Math.sin(a) * 0.09, 0.14 + 0.04 * Math.cos(i * 1.7), -Math.cos(a) * 0.09 - 0.02);
        out.push(g);
      }
      return out.map(g => uvScale(g, 1, 2));
    },
    // A round gold medallion pinned on the chest (chest frame).
    medallion(o) {
      const [x, y, z] = o.at ?? [0.12, 0.45, 0.2], r = o.r ?? 0.07;
      return [xf(KIT_GEO.Cylinder(r, r, 0.02, 12), x, y, z, Math.PI / 2, 0, 0), xf(KIT_GEO.Torus(r * 0.75, 0.01, 3, 12), x, y, z + 0.012),
              ...[0, 1, 2, 3].map(i => xf(new THREE.BoxGeometry(0.012, r * 1.5, 0.012), x, y, z + 0.014, 0, 0, i * Math.PI / 4))];
    },
    // The gold border of a cape section: two bands (`trim` m wide) down its edges, curved exactly as capeSegment,
    // a hair behind its outer face. Same fields as capeSegment.
    capeTrim(o) {
      const out = [], tw = o.trim ?? 0.05;
      for (const s of [-1, 1]) {
        const g = new THREE.PlaneGeometry(1, 1, 1, 2);
        deform(g, v => {
          const t = 0.5 - v.y, w = o.w0 + (o.w1 - o.w0) * t, x = s * (w / 2 - tw * (v.x + 0.5));
          v.x = x; v.z = x * x * (o.bow ?? 1.4) - 0.008; v.y = -t * o.len;
        });
        out.push(uvScale(g, 1, o.len / MS.texMeters));
      }
      return out;
    },
    // A parrying dagger in the left hand (blade forward), in the forearm's frame.
    dagger(o) {
      const blade = plate([[0.05, -0.022], [0.4, -0.02], [0.52, 0], [0.4, 0.02], [0.05, 0.022]], 0.012, 0.004);
      blade.rotateY(-Math.PI / 2); xf(blade, 0.006, -0.32, 0.0);
      const guard = xf(tube(0.012, 0.012, 0.2, 4), 0, -0.32, 0.05, 0, 0, Math.PI / 2);
      return [{ slot: o.slot, geo: blade }, { slot: o.guardSlot ?? 'iron', geo: xf(guard, 0, 0, 0) }];
    },
    // Knuckles and joints: lumps of bone at the given points of the bone's frame.
    knobs(o) { return o.at.map(([x, y, z, r]) => roughen(xf(sphere(r, 6, 4), x, y, z), r * 0.25, 51)); },
    // Curved horns on a helmet.
    horns(o) {
      const out = [];
      for (const s of [-1, 1]) {
        const g = KIT_GEO.Cone(0.06 * (o.size ?? 1), 0.38 * (o.size ?? 1), 5, 3);
        deform(g, v => { const t = (v.y + 0.19 * (o.size ?? 1)) / (0.38 * (o.size ?? 1)); v.x += t * t * 0.28 * s * (o.size ?? 1); v.z += t * 0.04; });
        xf(g, s * 0.16 * (o.size ?? 1), 0.26, 0.0, 0, 0, -s * 0.4);
        out.push(g);
      }
      return out;
    },
    // Spikes on a shoulder: cones fanning up and out.
    spikes(o) {
      return (o.at ?? [[0.06, 0.1, 0.0], [0.1, 0.06, 0.07], [0.1, 0.06, -0.07]]).map(([x, y, z]) => {
        const sd = o.side ?? 1;
        return xf(KIT_GEO.Cone(0.03, 0.14 * (o.size ?? 1), 4), x * sd, y, z, 0, 0, -0.9 * sd);
      });
    },
    // A chain of links sagging between two points of the bone's frame.
    chain(o) {
      const out = [], n = o.links ?? 10, a = new V3(...o.from), b = new V3(...o.to);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * (o.sag ?? 0.06);
        const g = KIT_GEO.Torus(0.022, 0.006, 3, 5); g.scale(1, 1.4, 1);
        out.push(xf(g, p.x, p.y, p.z, 0, i % 2 ? Math.PI / 2 : 0, 0));
      }
      return out;
    },
    // A helm shaped like a bell, with a loop on top.
    bellHelm(o) {
      const s = o.size ?? 1;
      const g = lathe([[0.2, -0.04], [0.185, 0.02], [0.15, 0.12], [0.115, 0.21], [0.07, 0.27], [0.0, 0.295]].map(([r, y]) => [r * s, y * s]), 10);
      roughen(g, 0.01, 61);
      return [uvScale(g, 3, 1), xf(KIT_GEO.Torus(0.04 * s, 0.012, 3, 6), 0, 0.33 * s, 0, 0, Math.PI / 2, 0), uvScale(xf(KIT_GEO.Torus(0.2 * s, 0.014, 3, 10), 0, -0.035 * s, 0, Math.PI / 2, 0, 0), 4, 1)];
    },
    // A skirt flaring out like a bell.
    bellSkirt() {
      const g = lathe([[0.31, -0.5], [0.28, -0.4], [0.23, -0.22], [0.2, -0.06], [0.2, 0.05]], 10, 0.85);
      roughen(g, 0.012, 71);
      return [uvScale(g, 3, 1), uvScale(xf(KIT_GEO.Torus(0.31, 0.02, 3, 10), 0, -0.5, 0, Math.PI / 2, 0, 0, 1, 1, 0.85), 4, 1)];
    },
    // ---- the Hollow Soldier (v5.5; its gambeson, knee cops and boots are js/kit-premium.js's) ----
    // A quilted skirt to mid-thigh (spin frame), a band of mail peeking under the hem when `mail` names a slot.
    quiltSkirt(o, M) {
      const tw = M.proportions.torsoW / 0.2, h = o.hem ?? -0.27;
      const g = lathe([[0.245, h], [0.225, -0.12], [0.205, 0.0], [0.195, 0.1]].map(([r, y]) => [r * tw, y]), 8, 0.78);
      deform(g, v => { if (v.y < h + 0.05) v.y += hash3(Math.round(v.x * 60), Math.round(v.z * 60), 7, 3) * 0.04; });
      const out = [uvScale(g, 2, 0.8)];
      if (o.mail) out.push({ slot: o.mail, geo: uvScale(lathe([[0.25 * tw, h - 0.06], [0.245 * tw, h + 0.03]], 8, 0.8), 3, 0.3) });
      return out;
    },
    // Two leather straps crossed over the chest, laid on the gambeson's front (chest frame).
    crossStraps(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW;
      const rAt = y => { const P = GAMBESON; for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const t = (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1]); return (P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t) * tw; } return P[P.length - 1][0] * tw; };
      return [-1, 1].map(s => {
        const a = new V2(-0.19 * s, 0.53), b = new V2(0.16 * s, 0.1), d = b.clone().sub(a), len = d.length();
        const g = new THREE.BoxGeometry(len, o.w ?? 0.045, 0.014, 4, 1, 1);
        xf(g, (a.x + b.x) / 2, (a.y + b.y) / 2, 0, 0, 0, Math.atan2(d.y, d.x));
        deform(g, v => { const r = rAt(v.y), x = Math.min(Math.abs(v.x), r * 0.97); v.z += r * oz * Math.sqrt(1 - (x / r) ** 2) + 0.012 + (s > 0 ? 0.006 : 0); });
        return uvScale(g, 1.5, 0.3);
      });
    },
    // A big square pouch with a flap at the front hip (spin frame).
    satchel(o) {
      const x = o.x ?? 0.13, z = o.z ?? 0.17;
      const bag = xf(plate([[-0.065, 0], [0.065, 0], [0.07, 0.13], [-0.07, 0.13]], 0.055, 0.014), x, -0.2, z - 0.03, 0.08, 0.35, 0.05);
      const flap = xf(new THREE.BoxGeometry(0.15, 0.075, 0.012), x + 0.02, -0.1, z + 0.045, -0.25, 0.35, 0.05);
      return [bag, flap];
    },
    // A morion helmet (head frame): a dome with a raised crest and a brim swept up at front and back.
    morion(o, M) {
      const s = (o.size ?? 1) * M.proportions.headR / 0.118;
      const dome = lathe([[0.152, 0.14], [0.145, 0.21], [0.1, 0.285], [0.0, 0.305]].map(([r, y]) => [r * s, y * s]), 8);
      const brim = lathe([[0.15 * s, 0.142 * s], [0.2 * s, 0.15 * s]], 8);
      deform(brim, v => { const f = (v.z * v.z) / (v.x * v.x + v.z * v.z + 1e-6); v.y += 0.09 * f * Math.hypot(v.x, v.z) / 0.2; if (v.z > 0.1) v.z *= 1.15; });
      const comb = xf(KIT_GEO.Sphere(0.13 * s, 6, 2, 0, TAU, 0, Math.PI / 2), 0, 0.245 * s, 0, 0, 0, 0, 0.05, 0.55, 1);
      roughen(dome, 0.008, 81); roughen(brim, 0.008, 82);
      return [uvScale(xf(dome, 0, -0.01, -0.005), 3, 1), uvScale(xf(brim, 0, -0.01, -0.005), 3, 1), comb];
    },
    // A broken arrow still stuck in the back
    // A cloth wrap over the lower face with eye sockets left dark: the face is hidden but readable.
    faceWrap(o, M) {
      const r = M.proportions.headR, band = uvScale(xf(tube(r * 0.97, r * 0.9, 0.085, 8, true), 0, r * 0.62, 0.012, 0.12, 0, 0, 1, 1, 1.05), 2, 0.5);
      const eye = s => xf(sphere(0.02, 5, 3), s * r * 0.4, r * 1.12, r * 0.84, 0, 0, 0, 1.3, 0.8, 0.6);
      return [band, { slot: 'leather', geo: eye(-1) }, { slot: 'leather', geo: eye(1) }];
    },
    // ---- the Rogue (v5.5) ----
    // A strap round the torso at height y (chest frame), its buckle at the front in `buckle`'s slot.
    strap(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW, r = (o.r ?? 0.22) * tw;
      const band = uvScale(xf(KIT_GEO.Torus(r, 0.016, 3, 12), 0, o.y, 0, Math.PI / 2, 0, o.tilt ?? 0, 1, 1, oz), 6, 1);
      const buckle = xf(plate([[-0.025, -0.022], [0.025, -0.022], [0.025, 0.022], [-0.025, 0.022]], 0.008, 0.004), o.bx ?? 0.05, o.y, r * oz + 0.004);
      return [band, { slot: o.buckle, geo: buckle }];
    },
    // A small flask on the belt.
    flask(o) { return [xf(lathe([[0, 0], [0.03, 0], [0.036, 0.02], [0.03, 0.07], [0.016, 0.09], [0.018, 0.115], [0, 0.115]], 6), o.x ?? 0.2, -0.04, o.z ?? 0.06, 0.1, 0, -0.12)]; },
    // A broken arrow still stuck in the back: the shaft, and fletching at the end.
    arrowBroken() {
      const dir = new V3(0.15, 0.55, -0.82).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir);
      const shaft = tube(0.009, 0.009, 0.4, 4), vane = new THREE.PlaneGeometry(0.05, 0.1);
      const place = (g, along) => { g.applyQuaternion(q); g.translate(0.07 + dir.x * along, 0.28 + dir.y * along, -0.12 + dir.z * along); return g; };
      return [place(shaft, 0.2), place(xf(vane, 0, 0.14, 0), 0.2), place(xf(vane.clone(), 0, 0.14, 0, 0, Math.PI / 2, 0), 0.2)];
    },
    // ---- the Shield Warden (v5.5, after the reference art) ----
    // A cylindrical flat-topped greathelm with a sharp central vertical nasal bar, a horizontal eye-slit band, and
    // vertical breathing bars down the face.
    towerHelm(o) {
      const s = o.size ?? 1;
      const body = lathe([[0.125, -0.05], [0.145, 0.03], [0.148, 0.16], [0.144, 0.27], [0.135, 0.285], [0, 0.29]].map(([r, y]) => [r * s, y * s]), 8, 1.05);
      deform(body, v => { if (v.z > 0.04 * s) v.z += (0.14 * s - Math.min(0.14 * s, Math.abs(v.x))) * 0.22; });   // slight prow down the front
      roughen(body, 0.006, 35);
      const crownRim = xf(KIT_GEO.Torus(0.143 * s, 0.011 * s, 3, 8), 0, 0.275 * s, 0.005 * s, Math.PI / 2, 0, 0, 1, 1.06, 1);
      const brow = xf(KIT_GEO.Torus(0.152 * s, 0.013 * s, 3, 7, Math.PI * 1.05), 0, 0.172 * s, 0.006 * s, Math.PI / 2, 0, -0.08, 1, 1.08, 1);
      const cheekBand = xf(KIT_GEO.Torus(0.15 * s, 0.01 * s, 3, 7, Math.PI * 1.05), 0, 0.132 * s, 0.006 * s, Math.PI / 2, 0, -0.08, 1, 1.08, 1);
      const nasal = xf(new THREE.BoxGeometry(0.022 * s, 0.32 * s, 0.026 * s), 0, 0.125 * s, 0.165 * s);
      const bars = [-2.5, -1.2, 1.2, 2.5].map(i => {
        const a = i * 0.22;
        return xf(new THREE.BoxGeometry(0.011 * s, 0.15 * s, 0.014 * s), Math.sin(a) * 0.145 * s, 0.055 * s, Math.cos(a) * 0.156 * s, 0, a, 0);
      });
      return [uvScale(body, 3, 1), crownRim, brow, cheekBand, nasal, ...bars];
    },
    // High spiked/crenellated collar and shoulder plates rising around the helm, plus a V-shaped plackart ridge on the chest.
    neckGuard(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW, out = [];
      const collar = lathe([[0.22 * tw, 0.52], [0.18 * tw, 0.59], [0.16 * tw, 0.65]].map(([r, y]) => [r, y]), 7, oz * 1.05);
      out.push(uvScale(collar, 2, 0.5));
      // Spiked vertical fins rising from the right shoulder guard and left high bevors
      for (const [x, y, z, h, rz, ry] of [
        [-0.24, 0.62, 0.04, 0.19, 0.22, 0.15], [-0.27, 0.6, -0.03, 0.22, 0.32, 0], [-0.23, 0.58, -0.1, 0.17, 0.25, -0.2],
        [0.2, 0.6, 0.05, 0.15, -0.2, -0.15], [0.22, 0.59, -0.04, 0.16, -0.25, 0.1],
      ]) {
        const fin = xf(KIT_GEO.Cone(0.032, h, 4), x * tw, y + h * 0.45, z, 0, ry, rz);
        out.push(fin);
      }
      // Diagonal overlapping chest bevel straps (V-shaped cuirass ribs)
      for (const s of [-1, 1]) {
        out.push(uvScale(xf(new THREE.BoxGeometry(0.24 * tw, 0.032, 0.022), s * 0.09 * tw, 0.37, 0.175 * tw * oz, 0.15, -s * 0.35, -s * 0.52), 1, 0.3));
        out.push(uvScale(xf(new THREE.BoxGeometry(0.22 * tw, 0.028, 0.02), s * 0.08 * tw, 0.26, 0.165 * tw * oz, 0.12, -s * 0.35, -s * 0.48), 1, 0.3));
      }
      return out;
    },
    // Heavy bulbous groin/codpiece plate at the front of the fauld, with waist belt bands above it (spin frame).
    codpiece(o, M) {
      const tw = M.proportions.torsoW / 0.2;
      const pouch = deform(sphere(0.11, 6, 4), v => { if (v.y < 0) v.x *= 0.78; v.z *= 0.85; });
      xf(pouch, 0, -0.13, 0.165 * tw, 0.15, 0, 0, 0.92, 1.35, 0.9); roughen(pouch, 0.006, 44);
      const belt2 = uvScale(xf(KIT_GEO.Torus(0.205 * tw, 0.016, 3, 8), 0, 0.01, 0, Math.PI / 2, 0, -0.06, 1, 1, 0.82), 5, 1);
      return [uvScale(pouch, 1.5, 1.5), belt2];
    },
    // A towering, ornate rectangular greatshield with horned top corners, curved inward like a pavilion, and raised
    // gothic X-rib and arch filigree over a fire-and-soot recessed face. Held on `elbowL`.
    greatshield(o) {
      const w = o.w ?? 0.74, h = o.h ?? 1.48, d = 0.038, at = o.at ?? [0.08, -0.22, 0.22], rot = o.rot ?? [0, 0, 0];
      const hw = w / 2, hh = h / 2;
      const bow = g => deform(g, v => {
        const nx = v.x / hw, ny = v.y / hh;
        // Concave top edge between two sweeping horn tips; gentle taper near the bottom
        if (ny > 0.68) v.y += (nx * nx * 0.14 - 0.05) * h * ((ny - 0.68) / 0.32);
        if (ny < -0.55) v.x *= 1 - 0.14 * ((-0.55 - ny) / 0.45);
        v.z -= (nx * nx) * 0.095;   // curve the shield face around the bearer
      });
      // Main recessed panel (`o.slot`: fiery rusted iron)
      const board = plate([
        [-hw, hh * 0.96], [0, hh * 0.85], [hw, hh * 0.96],
        [hw * 0.98, -hh * 0.65], [hw * 0.78, -hh * 0.96], [0, -hh], [-hw * 0.78, -hh * 0.96], [-hw * 0.98, -hh * 0.65],
      ], d, 0.01);
      bow(board); roughen(board, 0.006, 91);

      const trim = [];
      // Outer heavy frame rails (left, right, horned top arch, bottom bevel)
      const railL = xf(new THREE.BoxGeometry(0.055, h * 0.96, d + 0.026, 1, 3, 1), -hw + 0.022, -0.01 * h, d * 0.5);
      const railR = xf(new THREE.BoxGeometry(0.055, h * 0.96, d + 0.026, 1, 3, 1), hw - 0.022, -0.01 * h, d * 0.5);
      const railT = xf(new THREE.BoxGeometry(w * 1.02, 0.055, d + 0.028, 4, 1, 1), 0, hh * 0.88, d * 0.5);
      const railB = xf(new THREE.BoxGeometry(w * 0.84, 0.05, d + 0.024, 3, 1, 1), 0, -hh * 0.96, d * 0.5);
      // Inner secondary border rails
      const inL = xf(new THREE.BoxGeometry(0.026, h * 0.84, 0.022, 1, 2, 1), -hw * 0.78, -0.02 * h, d + 0.008);
      const inR = xf(new THREE.BoxGeometry(0.026, h * 0.84, 0.022, 1, 2, 1), hw * 0.78, -0.02 * h, d + 0.008);
      const inT = xf(new THREE.BoxGeometry(w * 0.78, 0.032, 0.022, 3, 1, 1), 0, hh * 0.75, d + 0.008);
      trim.push(railL, railR, railT, railB, inL, inR, inT);

      // Swept top horn tips on the upper corners
      for (const s of [-1, 1]) {
        const horn = KIT_GEO.Cone(0.042, 0.18, 4);
        xf(horn, s * (hw + 0.01), hh * 1.01, -0.08, -0.15, 0, -s * 0.38);
        trim.push(horn);
      }

      // Central vertical spine and X-shaped gothic tracery ribs meeting at a central boss
      const spine = xf(new THREE.BoxGeometry(0.034, h * 0.86, 0.026, 1, 2, 1), 0, -0.02 * h, d + 0.012);
      trim.push(spine);
      for (const s of [-1, 1]) {
        // Upper sweeping curve from top inner corner to center boss
        const upRib = new THREE.BoxGeometry(0.032, h * 0.46, 0.024, 1, 3, 1);
        deform(upRib, v => { v.x += s * (v.y / (h * 0.23)) * (hw * 0.34); });
        xf(upRib, s * hw * 0.34, hh * 0.32, d + 0.012);
        // Lower gothic arch rib from center boss down to bottom corners
        const dnRib = new THREE.BoxGeometry(0.032, h * 0.56, 0.024, 1, 3, 1);
        deform(dnRib, v => { const t = (0.5 - v.y / (h * 0.56)); v.x += s * Math.pow(late.clamp01(t), 0.75) * (hw * 0.66); });
        xf(dnRib, 0, -hh * 0.36, d + 0.012);
        // Inner lower lancet arch rib
        const inArch = new THREE.BoxGeometry(0.024, h * 0.46, 0.02, 1, 3, 1);
        deform(inArch, v => { const t = (0.5 - v.y / (h * 0.46)); v.x += s * Math.pow(late.clamp01(t), 0.8) * (hw * 0.32); });
        xf(inArch, 0, -hh * 0.44, d + 0.01);
        trim.push(upRib, dnRib, inArch);
      }
      for (const g of trim) bow(g);

      // Ornate central cross-boss and side clasps at waist height
      const cy = hh * 0.08;
      const boss = xf(lathe([[0, 0], [0.068, 0], [0.052, 0.038], [0, 0.052]], 6), 0, cy, d + 0.015, Math.PI / 2, 0, 0);
      const crossH = xf(new THREE.BoxGeometry(w * 0.86, 0.036, 0.026, 3, 1, 1), 0, cy, d + 0.008); bow(crossH);
      const claspL = xf(new THREE.BoxGeometry(0.08, 0.07, 0.038), -hw * 0.85, cy, d - 0.04);
      const claspR = xf(new THREE.BoxGeometry(0.08, 0.07, 0.038), hw * 0.85, cy, d - 0.04);
      trim.push(boss, crossH, claspL, claspR);

      const place = g => xf(g, at[0], at[1], at[2], rot[0], rot[1], rot[2]);
      return [
        { slot: o.slot, geo: place(uvScale(board, 1.5, 2.2)) },
        ...trim.map(g => ({ slot: o.metal, geo: place(uvScale(g, 1.5, 1.5)) })),
      ];
    },
    // ---- the Executioner (v5.5, after the reference art) ----
    // Swept-back auburn hair with a widow's peak, sideburns and a short knotted ponytail at the nape (head frame).
    sweptHair(o, M) {
      const r = M.proportions.headR * (o.size ?? 1), out = [];
      const cap = deform(KIT_GEO.Sphere(r * 1.07, 9, 6, 0.55, TAU - 1.1, 0, 2.05), v => {
        if (v.z > 0) v.y += 0.025 * Math.max(0, 1 - Math.abs(v.x) / (r * 0.45));   // widow's peak hairline
        if (v.z < 0) { v.z -= 0.03 * (1 - v.y / r); v.y -= 0.015; }
        v.x += Math.sin(v.y * 28 + v.z * 18) * 0.005;
      });
      out.push(uvScale(xf(cap, 0, r * 0.94, -0.008), 2, 1.5));
      for (let i = -2; i <= 2; i++) {   // swept-back crown ridges
        const ridge = xf(KIT_GEO.Cone(0.024 * (1 - Math.abs(i) * 0.1), 0.16, 4), i * 0.028, r * 1.72 - Math.abs(i) * 0.015, 0.01, -1.25, 0, -i * 0.18);
        out.push(uvScale(ridge, 1, 1));
      }
      const tail = xf(KIT_GEO.Cone(0.036, 0.18, 5), 0, r * 0.55, -r * 1.05, 2.6, 0, 0);
      out.push(uvScale(tail, 1, 1));
      return out;
    },
    // A diagonal strap and dark eye patch across one eye, plus sculpted nose bridge and brow (head frame).
    eyePatch(o, M) {
      const r = M.proportions.headR, sd = o.side ?? 1;
      const strap = uvScale(xf(KIT_GEO.Torus(r * 0.99, 0.011, 3, 12), 0, r * 1.04, 0.008, Math.PI / 2 - 0.14, 0.34 * sd, 0, 1.01, 0.94, 1), 3, 0.5);
      const patch = xf(sphere(0.028, 6, 4), sd * r * 0.36, r * 0.98, r * 0.85, 0.1, sd * 0.3, -0.22 * sd, 1.25, 0.82, 0.45);
      const nose = xf(KIT_GEO.Cone(0.018, 0.058, 4), 0, r * 0.86, r * 0.95, 0.32, Math.PI / 4, 0);
      const brow = xf(new THREE.BoxGeometry(0.044, 0.012, 0.018), -sd * r * 0.36, r * 1.12, r * 0.88, 0, -sd * 0.2, sd * 0.12);
      return [strap, patch, { slot: o.skin ?? 'skin', geo: nose }, { slot: o.hair ?? 'hair', geo: brow }];
    },
    // An upturned, V-notched collar around the neck (chest frame), framing the throat above the feathered hauberk.
    openCollar(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW;
      const g = KIT_GEO.Cylinder(0.21 * tw, 0.175 * tw, 0.11, 10, 1, true, 0.45, TAU - 0.9);
      g.rotateY(Math.PI);   // leave the V-opening at the front (+z)
      deform(g, v => { if (v.z > 0) v.y -= 0.03 * (v.z / (0.2 * tw)); });
      return [uvScale(xf(g, 0, 0.585, -0.01, 0.08, 0, 0, 1, 1, oz * 1.05), 3, 0.6)];
    },
    // Layered leaf-shaped feather scales cascading down the chest, shoulders and hips: each scale is a pointed diamond
    // vane with a raised spine, overlapping the row below it.
    featherMantle(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW, out = [];
      const rows = o.rows ?? [
        { y: 0.49, r: 0.305, n: 8, w: 0.072, h: 0.16, tilt: 0.26 },
        { y: 0.35, r: 0.28, n: 8, w: 0.07, h: 0.165, tilt: 0.2 },
        { y: 0.21, r: 0.25, n: 7, w: 0.068, h: 0.155, tilt: 0.16 },
      ];
      for (let ri = 0; ri < rows.length; ri++) {
        const R = rows[ri];
        for (let i = 0; i < R.n; i++) {
          const a = ((i + (ri & 1) * 0.5) / R.n) * TAU, sn = Math.sin(a), cs = Math.cos(a);
          const x = sn * R.r * tw, z = cs * R.r * tw * oz, yaw = Math.atan2(sn, cs / oz);
          const vane = KIT_GEO.Cone(R.w, R.h, 4, 1);
          vane.translate(0, -R.h * 0.45, 0); vane.rotateX(Math.PI); vane.scale(1, 1, 0.24);
          out.push(uvScale(xf(vane, x, R.y + hash3(i, ri, 2, 19) * 0.012, z, R.tilt, yaw, hash3(i, ri, 5, 23) * 0.12), 0.7, 0.7));
        }
      }
      return out;
    },
    // A wide multi-band cummerbund sash wrapped round the waist, with a diagonal baldric strap and hanging cord tassels.
    waistSash(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW, out = [], cords = [];
      for (let i = 0; i < 4; i++) {
        const y = 0.01 + i * 0.032, r = (0.205 + i * 0.006) * tw;
        out.push(uvScale(xf(KIT_GEO.Torus(r, 0.018, 3, 12), 0, y, 0, Math.PI / 2 + (i % 2 ? 0.04 : -0.03), 0, i * 0.2, 1, 1, oz * 0.96), 5, 0.6));
      }
      // Diagonal leather strap cutting down from the chest across the sash, plus hanging cord loops at the right hip.
      const strap = uvScale(xf(KIT_GEO.Torus(0.22 * tw, 0.014, 3, 12), 0, 0.08, 0.005, Math.PI / 2 + 0.34, 0, -0.28, 1.02, 1, oz * 0.98), 5, 0.5);
      cords.push(strap);
      for (let i = 0; i < 3; i++) {
        cords.push(xf(tube(0.009, 0.006, 0.26 - i * 0.03, 4), (0.15 + i * 0.025) * tw, -0.11, (0.12 - i * 0.02) * tw * oz, 0.08, 0, 0.12 - i * 0.06));
      }
      return [...out.map(geo => ({ slot: o.slot, geo })), ...cords.map(geo => ({ slot: o.cord ?? o.slot, geo }))];
    },
    // An A-line skirt to above the knees with a broad embroidered bottom border and two vertical front trim bands (spin frame).
    borderedSkirt(o, M) {
      const tw = M.proportions.torsoW / 0.2, h0 = o.top ?? -0.02, h1 = o.hem ?? -0.44, bh = o.border ?? 0.095;
      const body = uvScale(lathe([[0.275 * tw, h1 + bh], [0.25 * tw, (h0 + h1) * 0.5], [0.205 * tw, h0]], 12, 0.78), 3, 1.2);
      const hem = uvScale(lathe([[0.288 * tw, h1], [0.278 * tw, h1 + bh + 0.008]], 12, 0.79), 5, 0.6);
      const strips = [-1, 1].map(s => {
        const g = new THREE.PlaneGeometry(0.052, (h0 - (h1 + bh)) + 0.02, 1, 3);
        deform(g, v => {
          const y = (h0 + h1 + bh) * 0.5 + v.y, t = (h0 - y) / (h0 - h1);
          const r = (0.205 + 0.073 * t) * tw, x = s * 0.095 * tw + v.x;
          v.x = x; v.y = y; v.z = Math.sqrt(Math.max(0, r * r - x * x)) * 0.79 + 0.008;
        });
        return uvScale(g, 0.5, 2);
      });
      return [{ slot: o.slot, geo: body }, { slot: o.trim ?? o.slot, geo: hem }, ...strips.map(geo => ({ slot: o.trim ?? o.slot, geo }))];
    },
    // ---- the Ashen Lancer (v5.5, after the reference art) ----
    // A compact skeletal skull and face under a coarse woven burlap hood (`o.hood`): cranium, brow ridge, open jaw,
    // dark eye sockets and nasal cavity (`o.void`), upper and lower teeth, and a deep draped hood with a rear tail —
    // all in ~220 triangles so a normal enemy can wear it with body.head = null and stay well inside the 1,500 budget.
    skeletalSkull(o, M) {
      const r = M.proportions.headR, out = [];
      // Cranium and upper face
      const cranium = deform(sphere(r, 5, 4), v => {
        if (v.y < 0) { const k = 1 - 0.35 * (-v.y / r); v.x *= k; v.z *= k; }
        if (v.z > 0) v.z *= 0.92;
        v.y *= 1.06;
      });
      xf(cranium, 0, r * 0.92, 0.008); roughen(cranium, 0.006, 37);
      // Heavy brow ridge and lower jaw
      const brow = xf(new THREE.BoxGeometry(r * 1.38, r * 0.22, r * 0.55), 0, r * 1.18, r * 0.65, 0.12, 0, 0);
      const jaw = deform(sphere(r * 0.68, 4, 3), v => { if (v.y > 0) v.y *= 0.15; v.z += 0.16 * r; });
      xf(jaw, 0, r * 0.34, 0.01, 0.28, 0, 0, 0.88, 0.55, 0.9);
      out.push({ slot: o.slot, geo: cranium }, { slot: o.slot, geo: brow }, { slot: o.slot, geo: jaw });
      // Dark eye sockets, nasal cavity, and diagonal brow crack
      for (const s of [-1, 1]) {
        out.push({ slot: o.void, geo: xf(sphere(r * 0.24, 4, 3), s * r * 0.38, r * 0.98, r * 0.78, 0, 0, 0, 1.05, 1.1, 0.7) });
      }
      out.push({ slot: o.void, geo: xf(KIT_GEO.Cone(r * 0.11, r * 0.28, 3), 0, r * 0.72, r * 0.9, Math.PI, 0, 0) });
      out.push({ slot: o.void, geo: xf(new THREE.BoxGeometry(0.012, r * 0.55, 0.014), r * 0.16, r * 1.15, r * 0.92, 0, 0, -0.45) });
      // Upper and lower teeth
      for (let i = -1.5; i <= 1.5; i++) {
        out.push({ slot: o.slot, geo: xf(KIT_GEO.Cone(r * 0.044, r * 0.15, 3), i * r * 0.16, r * 0.46, r * 0.86 - Math.abs(i) * r * 0.03, Math.PI, 0, 0) });
        out.push({ slot: o.slot, geo: xf(KIT_GEO.Cone(r * 0.04, r * 0.12, 3), i * r * 0.15, r * 0.12, r * 0.88 - Math.abs(i) * r * 0.03, 0.25, 0, 0) });
      }
      if (o.hood) {
        const hs = o.hoodSize ?? 1.14, close = o.close ?? 0.35, tail = o.tail ?? 0.42;
        const hood = KIT_GEO.Sphere(0.158 * hs, 7, 4, Math.PI / 2 + 0.75 - close, TAU - 1.5 + 2 * close, 0, 2.25);
        deform(hood, v => {
          if (v.z < 0 && v.y < 0.08) { v.z -= (0.08 - v.y) * 0.9 * tail; v.y -= (-v.z) * 0.15 * tail; }
          if (v.y > 0.1) v.z += (v.y - 0.1) * 0.35;
        });
        xf(hood, 0, 0.115, 0.0, 0.2, 0, 0, 1.02, 1.06, 1.06); roughen(hood, 0.012, 21);
        out.push({ slot: o.hood, geo: uvScale(hood, 2, 1) });
      }
      return out;
    },
    // A wide, ragged burlap shroud/poncho draped over the shoulders and chest (chest frame), parting in a V down
    // the front to expose the skeletal ribcage and spine underneath, with a twisted dark reddish-brown neck cord.
    shroud(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW;
      // Open-front mantle cylinder from y = -0.05 up to the shoulders (y = 0.58).
      const mantle = KIT_GEO.Cylinder(0.245 * tw, 0.305 * tw, 0.62, 6, 2, true, 0.26, TAU - 0.52);
      deform(mantle, v => {
        const t = (0.31 - v.y) / 0.62;   // 0 at shoulders, 1 at lower hem
        if (v.z > 0) {
          const vGap = t < 0.7 ? (1 - t * 0.85) * 0.055 * tw : (t - 0.7) * 0.14 * tw;
          v.x += Math.sign(v.x || 1) * vGap;
          if (t > 0.65 && Math.abs(v.x) < 0.2 * tw) v.y -= 0.09 * (t - 0.65);
        }
        // Drape wide over both shoulders like a seamless poncho covering the upper arms (sx ≈ ±0.31)
        if (t < 0.6) v.x *= 1 + (0.6 - t) * 1.05;
        if (t > 0.7) v.y += hash3(Math.round(v.x * 40), Math.round(v.z * 40), 5, 19) * 0.065;   // ragged uneven hem
        v.x += hash3(Math.round(v.y * 30), Math.round(v.z * 30), 2, 23) * 0.012;
      });
      xf(mantle, 0, 0.26, -0.008, 0.04, 0, 0, 1, 1, oz * 1.2);
      // Shoulder cowl wrapping around the upper shoulders and neck base, curving down over the shoulder joints
      const cowl = KIT_GEO.Cylinder(0.145 * tw, 0.34 * tw, 0.19, 6, 1, true, 0.44, TAU - 0.88);
      deform(cowl, v => {
        if (v.y < 0) {
          v.x *= 1.24;   // flare wide over the left and right shoulder caps
          v.y -= Math.abs(v.x) * 0.16;   // droop down over the outer shoulders
          if (v.z < 0) v.z *= 0.62;   // hug the upper back cleanly so it never pokes out behind
        }
        if (v.z > 0) v.y -= 0.035 * (v.z / (0.22 * tw));
        v.y += hash3(Math.round(v.x * 50), Math.round(v.z * 50), 3, 29) * 0.012;
      });
      xf(cowl, 0, 0.525, -0.005, 0.03, 0, 0, 1, 1, oz * 1.08);
      // Twisted dark reddish-brown rope/cloth collar around the neck opening
      const cord = uvScale(xf(KIT_GEO.Torus(0.145 * tw, 0.028, 3, 5), 0, 0.56, 0.018, Math.PI / 2 + 0.22, 0, 0, 1.08, 1, oz * 1.14), 4, 1);
      const out = [{ slot: o.slot, geo: uvScale(mantle, 2.2, 1.4) }, { slot: o.slot, geo: uvScale(cowl, 2.2, 0.8) }];
      if (o.collar) out.push({ slot: o.collar, geo: cord });
      if (o.ribs) {
        // Dark hollow chest cavity behind the ribs, plus prominent bleached sternum and 4 pairs of downward-curving ribs
        const voidCore = xf(tube(0.135 * tw, 0.115 * tw, 0.48, 4, true), 0, 0.28, -0.01, 0, 0, 0, 1, 1, oz * 0.78);
        if (o.void) out.push({ slot: o.void, geo: voidCore });
        const bones = [
          // Central sternum/spine column
          xf(new THREE.BoxGeometry(0.024, 0.42, 0.022), 0, 0.28, 0.092 * tw * oz, -0.03, 0, 0),
        ];
        for (let i = 0; i < 4; i++) {
          const y = 0.14 + i * 0.09, w = (0.135 + 0.03 * Math.sin((i / 3) * Math.PI)) * tw;
          for (const s of [-1, 1]) {
            const rib = new THREE.BoxGeometry(w, 0.02, 0.02, 1, 1, 1);
            bones.push(xf(rib, s * w * 0.46, y, 0.088 * tw * oz, 0.12, s * 0.35, s * 0.22));
          }
        }
        for (const geo of bones) out.push({ slot: o.ribs, geo: uvScale(geo, 1, 1) });
      }
      return out;
    },
    // ---- the Toll Wisp (v5.5, after the reference art) ----
    // An enormous wide-brimmed dark felt wizard hat (`o.slot`) with an undulating drooped brim, a patterned outer brim
    // border band (`o.brimTrim`), a dark underside (`o.void`), a tall slouching pointed crown whose tip hooks to the
    // left (+x, viewer's right), and a double-coiled pale twisted rope hatband (`o.rope`) with frayed hanging tassels (~210 tris).
    wispHat(o) {
      const s = o.size ?? 1, hat = [], rope = [], trim = [], dark = [];
      const brimWave = (x, z, r) => {
        const a = Math.atan2(z, x), u = clamp((r - 0.14 * s) / (0.42 * s), 0, 1);
        return (-0.052 * u * u + Math.sin(a * 2 + 0.4) * 0.016 * u - Math.cos(a - 0.3) * 0.012 * u) * s;
      };
      // Wide drooped brim (radius 0.55 m = 1.1 m across) with upper and lower faces
      const brim = lathe([
        [0.13, 0.135], [0.25, 0.142], [0.39, 0.136], [0.50, 0.124], [0.555, 0.112],
        [0.50, 0.114], [0.37, 0.124], [0.23, 0.13], [0.13, 0.125],
      ].map(([r, y]) => [r * s, y * s]), 12, 0.94);
      deform(brim, v => { v.y += brimWave(v.x, v.z, Math.hypot(v.x, v.z)); });
      xf(brim, 0, 0.01 * s, 0.01 * s, 0.05, 0, -0.04); roughen(brim, 0.005, 101);
      hat.push(uvScale(brim, 3, 3));

      // Decorative lighter geometric border band along the upper outer rim of the brim
      const brimBand = lathe([[0.43 * s, 0.133 * s], [0.535 * s, 0.118 * s]], 12, 0.94);
      deform(brimBand, v => { v.y += brimWave(v.x, v.z, Math.hypot(v.x, v.z)) + 0.004 * s; });
      xf(brimBand, 0, 0.01 * s, 0.01 * s, 0.05, 0, -0.04);
      trim.push(uvScale(brimBand, 6, 1));

      // Deep dark underside disc beneath the crown and inner brim so the face below sits in shadow
      const under = lathe([[0.0, 0.122 * s], [0.34 * s, 0.118 * s]], 8, 0.94);
      under.rotateX(Math.PI); xf(under, 0, 0.245 * s, 0.01 * s, 0.05, 0, -0.04);
      dark.push(under);

      // Tall slouching conical crown that bends backward and to the left (+x, viewer's right) into a hooked tip
      const crown = KIT_GEO.Cylinder(0.012 * s, 0.175 * s, 0.56 * s, 8, 5, true);
      deform(crown, v => {
        const t = clamp((v.y + 0.28 * s) / (0.56 * s), 0, 1);   // 0 at base, 1 at tip
        // Taper with a soft mid-crown bulge and crease folds
        const k = t < 0.55 ? 1 + 0.08 * Math.sin((t / 0.55) * Math.PI) : 1 - (t - 0.55) * 0.35;
        v.x *= k; v.z *= k * 0.94;
        // Slouch curve: sweeps up, then bends strongly toward +x (viewer's right) and -z, hooking down at the tip
        v.x += (t * t * 0.19 + Math.max(0, t - 0.65) ** 2 * 0.65) * s;
        v.z -= (t * t * 0.09 + Math.max(0, t - 0.6) ** 2 * 0.22) * s;
        v.y = (0.135 + t * 0.48 - Math.max(0, t - 0.68) ** 2 * 1.15) * s;
      });
      xf(crown, 0, 0.01 * s, 0.01 * s, 0.05, 0, -0.04); roughen(crown, 0.008, 103);
      hat.push(uvScale(crown, 2, 2));

      // Double-coiled pale twisted rope hatband around the crown base + knot and frayed hanging tassel on +x
      for (let i = 0; i < 2; i++) {
        const coil = xf(KIT_GEO.Torus((0.168 - i * 0.006) * s, 0.015 * s, 3, 8), 0.005 * s, (0.165 + i * 0.024) * s, 0.008 * s, Math.PI / 2 + 0.06, 0, -0.08 + i * 0.05, 1, 0.95, 1);
        rope.push(uvScale(coil, 5, 1));
      }
      rope.push(xf(sphere(0.024 * s, 4, 3), 0.135 * s, 0.172 * s, 0.088 * s));
      // Two frayed rope ends trailing from the knot across the front-left brim (+x) and hanging down
      rope.push(uvScale(xf(tube(0.012 * s, 0.008 * s, 0.22 * s, 4, true), 0.195 * s, 0.095 * s, 0.125 * s, 0.35, 0, 0.58), 1, 2));
      rope.push(uvScale(xf(tube(0.011 * s, 0.007 * s, 0.19 * s, 4, true), 0.175 * s, 0.088 * s, 0.142 * s, 0.45, 0, 0.42), 1, 2));

      return [
        ...hat.map(geo => ({ slot: o.slot, geo })),
        ...trim.map(geo => ({ slot: o.brimTrim ?? o.rope ?? o.slot, geo })),
        ...rope.map(geo => ({ slot: o.rope ?? o.slot, geo })),
        ...dark.map(geo => ({ slot: o.void ?? o.slot, geo })),
      ];
    },
    // Shadowed upper head inside the hat brim (`o.void`) and a thick, wavy white beard (`o.slot`) tumbling out from
    // beneath the brim shadow over the jaw and throat (head frame, ~110 tris).
    wispBeard(o, M) {
      const r = M.proportions.headR, beard = [];
      // Dark shadowed upper face/head under the wide brim
      const shadowHead = xf(sphere(r * 0.92, 5, 4), 0, r * 0.92, 0.0, 0, 0, 0, 0.95, 1.0, 0.92);
      // Full sculpted central beard volume beneath the brim
      const mass = deform(sphere(r * 0.78, 5, 4), v => {
        if (v.y < 0) { v.x *= 0.85; v.y *= 1.35; v.z += (-v.y) * 0.18; }
        if (v.z < 0) v.z *= 0.45;
      });
      xf(mass, 0, r * 0.32, r * 0.58, 0.12, 0, 0, 1.08, 1.15, 0.85); roughen(mass, 0.008, 107);
      beard.push(uvScale(mass, 2, 2));
      // Wavy cascading beard locks fanning across the front and sides of the chin down onto the upper chest
      for (let i = -3; i <= 3; i++) {
        const u = i / 3, len = (0.21 - Math.abs(u) * 0.045);
        const lock = KIT_GEO.Cone(0.028 * (1 - Math.abs(u) * 0.18), len, 4, 1, true);
        deform(lock, v => {
          const t = (len * 0.5 - v.y) / len;
          v.z += t * t * 0.028; v.x += Math.sin(t * 4 + i) * 0.008;
        });
        xf(lock, u * 0.078, r * 0.18 - len * 0.35 + Math.abs(u) * 0.02, r * 0.78 - u * u * 0.035, Math.PI - 0.18, u * 0.25, -u * 0.12);
        beard.push(uvScale(lock, 1, 2));
      }
      return [
        { slot: o.void ?? o.slot, geo: shadowHead },
        ...beard.map(geo => ({ slot: o.slot, geo })),
      ];
    },
    // Torso dressing for the Toll Wisp (chest frame, ~220 tris): golden-ochre brocade surcoat with a central vertical
    // rust-amber strip and dark side lapels, a draped chestnut-brown shoulder capelet/cowl with a knotted scarf/cravat
    // on the right chest (-x, viewer's left), flared sage-green shoulder caps peeking out under the capelet with gold
    // trim, and a diagonal brown leather baldric strap with metal buckles.
    wispMantle(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW;
      const mantle = [], brocade = [], trim = [], coat = [], ep = [], leather = [], buckle = [], rope = [];

      // 1. Torso brocade surcoat + dark outer coat sides + central vertical amber strip
      const torso = lathe([[0.185, -0.03], [0.20, 0.10], [0.23, 0.26], [0.265, 0.42], [0.24, 0.54]].map(([r, y]) => [r * tw, y]), 8, oz * 1.08);
      brocade.push(uvScale(torso, 2, 1.5));
      const cStripe = xf(new THREE.BoxGeometry(0.062, 0.44, 0.022), 0, 0.20, 0.215 * tw * oz, -0.06, 0, 0);
      trim.push(uvScale(cStripe, 0.6, 2));
      for (const s of [-1, 1]) {
        // Raised amber lapel borders framing the central chest panel
        trim.push(uvScale(xf(new THREE.BoxGeometry(0.022, 0.38, 0.02), s * 0.085 * tw, 0.20, 0.20 * tw * oz, -0.05, s * 0.18, -s * 0.06), 0.4, 2));
        // Dark outer coat side panels flanking the ribs
        coat.push(uvScale(xf(new THREE.BoxGeometry(0.08 * tw, 0.42, 0.22 * tw * oz), s * 0.205 * tw, 0.20, -0.01, 0, 0, -s * 0.08), 1, 1.5));
      }

      // 2. Draped warm-brown shoulder capelet / cowl covering the upper chest, shoulders, and upper back
      const cowl = KIT_GEO.Cylinder(0.155 * tw, 0.345 * tw, 0.27, 9, 2, true);
      deform(cowl, v => {
        const t = (0.135 - v.y) / 0.27;   // 0 at neck, 1 at shoulder hem
        const a = Math.atan2(v.z, v.x);
        v.x *= 1 + t * 0.18;
        v.z *= oz * (1.08 + t * 0.12);
        // Asymmetric V-dip at the front chest and organic wavy hem
        if (v.z > 0 && t > 0.4) v.y -= 0.045 * (v.z / (0.28 * tw)) * t;
        if (t > 0.7) v.y += Math.sin(a * 5 + 0.8) * 0.018;
      });
      xf(cowl, 0, 0.485, -0.005, 0.04, 0, 0); roughen(cowl, 0.006, 109);
      mantle.push(uvScale(cowl, 2.5, 1.2));

      // 3. Knotted brown cloth scarf / cravat on the right collar/chest (-x, viewer's left) with cord tie & 2 hanging tails
      const kx = -0.095 * tw, ky = 0.46, kz = 0.175 * tw * oz;
      mantle.push(uvScale(xf(sphere(0.042, 5, 4), kx, ky, kz, 0, 0, 0, 1.15, 0.95, 0.85), 1, 1));
      rope.push(uvScale(xf(KIT_GEO.Torus(0.038, 0.01, 3, 6), kx, ky + 0.01, kz, 0.3, 0.2, -0.3), 3, 1));
      // Two pointed brown cloth tails hanging down from the knot over the upper right chest
      const tailA = KIT_GEO.Cone(0.048, 0.24, 4, 1, true);
      tailA.scale(1, 1, 0.42); xf(tailA, kx - 0.018, ky - 0.11, kz + 0.012, Math.PI - 0.12, 0.15, -0.14);
      const tailB = KIT_GEO.Cone(0.042, 0.27, 4, 1, true);
      tailB.scale(1, 1, 0.38); xf(tailB, kx + 0.022, ky - 0.13, kz + 0.016, Math.PI - 0.15, -0.1, 0.08);
      mantle.push(uvScale(tailA, 1, 1.5), uvScale(tailB, 1, 1.5));

      // 4. Sage-green / pale-olive shoulder caps peeking out from beneath the brown capelet on both shoulders
      for (const s of [-1, 1]) {
        const cap = KIT_GEO.Cylinder(0.095, 0.132, 0.12, 6, 1, true, s > 0 ? -0.35 : Math.PI - 1.25, 1.6);
        xf(cap, s * 0.255 * tw, 0.43, 0.0, 0, 0, -s * 0.28, 1, 1, 0.92);
        ep.push(uvScale(cap, 1.5, 0.8));
        const rim = KIT_GEO.Torus(0.13, 0.01, 3, 6, 1.55);
        xf(rim, s * 0.27 * tw, 0.375, 0.0, Math.PI / 2, -s * 0.28, s > 0 ? -0.78 : Math.PI - 0.78, 1, 0.92, 1);
        trim.push(uvScale(rim, 3, 1));
      }

      // 5. Diagonal brown leather baldric strap across the chest (+x left shoulder to -x right ribs) with two buckles
      const strap = new THREE.BoxGeometry(0.42 * tw, 0.038, 0.018, 4, 1, 1);
      xf(strap, 0.01 * tw, 0.41, 0, 0, 0, 0.68);
      deform(strap, v => {
        const x = Math.min(0.22 * tw, Math.abs(v.x));
        v.z += Math.sqrt(Math.max(0.005, (0.24 * tw) ** 2 - x * x)) * oz + 0.022;
      });
      leather.push(uvScale(strap, 2, 0.4));
      for (const [bx, by] of [[0.08, 0.46], [-0.04, 0.37]]) {
        const bz = Math.sqrt(Math.max(0.005, (0.24 * tw) ** 2 - (bx * tw) ** 2)) * oz + 0.028;
        buckle.push(xf(new THREE.BoxGeometry(0.028, 0.046, 0.012), bx * tw, by, bz, 0, bx * 0.5, 0.68));
      }

      return [
        ...mantle.map(geo => ({ slot: o.slot, geo })),
        ...brocade.map(geo => ({ slot: o.brocade ?? o.slot, geo })),
        ...trim.map(geo => ({ slot: o.trim ?? o.slot, geo })),
        ...coat.map(geo => ({ slot: o.coat ?? o.slot, geo })),
        ...ep.map(geo => ({ slot: o.epaulette ?? o.slot, geo })),
        ...leather.map(geo => ({ slot: o.leather ?? o.slot, geo })),
        ...buckle.map(geo => ({ slot: o.buckle ?? o.slot, geo })),
        ...rope.map(geo => ({ slot: o.rope ?? o.slot, geo })),
      ];
    },
    // Wide, loose brown sorcerer sleeves (`o.slot`) with crisscross pale X-lacing stitches (`o.lace`) down the outer
    // seam, and on the forearm (`upper: false`) a wide flared bell cuff bordered by a bright golden-ochre embroidered
    // cuff band (`o.trim`) and dark inner sleeve hollow (`o.void`).
    wispSleeve(o) {
      const sd = o.side ?? 1, sleeve = [], lace = [], trim = [], dark = [];
      if (o.upper) {
        const g = lathe([[0.076, 0.03], [0.095, -0.14], [0.112, -0.30]], 6, 0.95);
        roughen(g, 0.004, 111); sleeve.push(uvScale(g, 2, 1.4));
        for (let i = 0; i < 2; i++) {
          const y = -0.11 - i * 0.09, r = 0.096 + i * 0.008;
          for (const s of [-1, 1]) lace.push(xf(new THREE.BoxGeometry(0.008, 0.058, 0.008), sd * r, y, 0.008, s * 0.62, 0, -sd * 0.08));
        }
      } else {
        // Flared bell forearm sleeve from elbow (0.02) down to wrist cuff (-0.31)
        const g = lathe([[0.086, 0.02], [0.102, -0.12], [0.126, -0.24], [0.138, -0.31]], 7, 0.92);
        roughen(g, 0.005, 113); sleeve.push(uvScale(g, 2, 1.5));
        // Golden-ochre embroidered cuff band around the flared wrist
        const cuff = lathe([[0.126, -0.235], [0.141, -0.308]], 7, 0.93);
        trim.push(uvScale(cuff, 3, 0.6));
        // Dark hollow inside the wide cuff mouth
        const mouth = lathe([[0.035, -0.302], [0.132, -0.305]], 6, 0.92);
        dark.push(mouth);
        // Prominent row of 4 crisscross X-lacing stitches running down the outer sleeve seam
        for (let i = 0; i < 4; i++) {
          const y = -0.045 - i * 0.055, r = 0.094 + i * 0.009;
          for (const s of [-1, 1]) lace.push(xf(new THREE.BoxGeometry(0.008, 0.052, 0.008), sd * r, y, 0.01, s * 0.65, 0, -sd * 0.1));
        }
      }
      return [
        ...sleeve.map(geo => ({ slot: o.slot, geo })),
        ...trim.map(geo => ({ slot: o.trim ?? o.slot, geo })),
        ...lace.map(geo => ({ slot: o.lace ?? o.slot, geo })),
        ...dark.map(geo => ({ slot: o.void ?? o.slot, geo })),
      ];
    },
    // Full-length layered sorcerer robe (spin frame, ~250 tris): dark charcoal-olive outer coat skirt with deep folds
    // and frayed under-hem (`o.coat`), broad cream-gold damask brocade front apron (`o.brocade`), wide golden-amber
    // embroidered bottom border and central vertical stripe (`o.trim`), 4-coil twisted pale rope waist girdle (`o.rope`),
    // and an angled brown leather waist belt with metal buckle, hanging strap tongue, and left hip satchel (`o.leather`, `o.buckle`).
    wispRobe(o, M) {
      const tw = M.proportions.torsoW / 0.2, oz = M.proportions.torsoD / M.proportions.torsoW;
      const coat = [], brocade = [], trim = [], rope = [], leather = [], buckle = [];
      const L = o.len ?? 0.83, r0 = (o.top ?? 0.205) * tw, r1 = (o.hem ?? 0.385) * tw, ov = 0.82;
      const foldAt = (a, t) => Math.sin(a * 8 + 0.5) * 0.018 * t;

      // 1. Full-length dark outer coat skirt with vertical pleats and dark frayed under-skirt rim at the bottom
      const outer = lathe([
        [r0, 0.04], [r0 + (r1 - r0) * 0.28, -L * 0.28],
        [r0 + (r1 - r0) * 0.64, -L * 0.62], [r1, -L],
      ], 12, ov);
      deform(outer, v => {
        const a = Math.atan2(v.z, v.x), t = late.clamp01(-v.y / L), f = foldAt(a, t);
        v.x += Math.cos(a) * f; v.z += Math.sin(a) * f;
      });
      coat.push(uvScale(outer, 3.5, 2.2));
      const underHem = lathe([[r1 * 0.96, -L + 0.01], [r1 * 0.99, -L - 0.038]], 10, ov);
      coat.push(uvScale(underHem, 4, 0.4));

      // 2. Broad cream-gold damask brocade front apron spanning the front of the skirt (framed on the sides by the dark coat)
      const span = 1.9, mid = Math.PI / 2;   // CylinderGeometry theta = 0 is +Z, wait: in Three.js CylinderGeometry, theta = 0 is +Z!
      // In Three.js CylinderGeometry(rTop, rBot, height, seg, hSeg, open, thetaStart, thetaLength):
      // x = r * sin(theta), z = r * cos(theta). So theta = 0 is +Z (front)! Front arc is thetaStart = -span/2, thetaLength = span.
      const apronH = L * 0.84;
      const apron = KIT_GEO.Cylinder(r0 + 0.008, r0 + (r1 - r0) * 0.84 + 0.008, apronH, 8, 3, true, -span / 2, span);
      xf(apron, 0, -apronH / 2 + 0.01, 0, 0, 0, 0, 1, 1, ov);
      deform(apron, v => {
        const a = Math.atan2(v.z, v.x), t = late.clamp01(-v.y / L), f = foldAt(a, t);
        v.x += Math.cos(a) * f; v.z += Math.sin(a) * f + 0.004;
      });
      brocade.push(uvScale(apron, 2.2, 2.0));

      // 3. Wide ornate golden-amber bottom border band across the lower front apron + central vertical amber stripe
      const bTop = -apronH + 0.01, bBot = -L - 0.002, bH = bTop - bBot;
      const border = KIT_GEO.Cylinder(r0 + (r1 - r0) * 0.83 + 0.011, r1 + 0.011, bH, 8, 1, true, -span * 0.51, span * 1.02);
      xf(border, 0, (bTop + bBot) / 2, 0, 0, 0, 0, 1, 1, ov);
      deform(border, v => {
        const a = Math.atan2(v.z, v.x), t = late.clamp01(-v.y / L), f = foldAt(a, t);
        v.x += Math.cos(a) * f; v.z += Math.sin(a) * f + 0.005;
      });
      trim.push(uvScale(border, 3, 0.7));

      // Central vertical rust-amber brocade strip bisecting the front skirt from waist to bottom border
      const vStrip = new THREE.PlaneGeometry(0.068, L, 1, 4);
      deform(vStrip, v => {
        const y = -L / 2 + v.y, t = late.clamp01(-y / L), r = (r0 + (r1 - r0) * t) * ov + 0.016;
        v.y = y; v.z = r;
      });
      trim.push(uvScale(vStrip, 0.6, 2.5));

      // 4. Multi-coiled pale twisted rope waist girdle (4 coils) + front-right knot
      for (let i = 0; i < 4; i++) {
        const y = 0.0 + i * 0.025, r = (0.21 + (i % 2) * 0.005) * tw;
        const coil = xf(KIT_GEO.Torus(r, 0.017, 3, 10), 0, y, 0.004, Math.PI / 2 + (i % 2 ? 0.04 : -0.03), 0, i * 0.15, 1, 1, ov * 1.02);
        rope.push(uvScale(coil, 5, 0.8));
      }
      rope.push(uvScale(xf(sphere(0.038, 5, 4), -0.055 * tw, 0.03, r0 * ov + 0.022, 0, 0, 0, 1.15, 1.1, 0.85), 1, 1));

      // 5. Angled brown leather belt below the rope sash, front metal buckle, hanging strap tongue, and left hip satchel (+x)
      const belt = xf(KIT_GEO.Torus(0.218 * tw, 0.016, 3, 10), 0, -0.03, 0.004, Math.PI / 2 + 0.18, 0, -0.18, 1.02, 1, ov * 1.02);
      leather.push(uvScale(belt, 5, 0.8));
      const fz = r0 * ov + 0.018;
      buckle.push(xf(new THREE.BoxGeometry(0.042, 0.036, 0.016), 0.025 * tw, -0.035, fz + 0.008, 0, 0.1, -0.18));
      // Hanging leather strap end with metal chape tip
      leather.push(uvScale(xf(new THREE.BoxGeometry(0.032, 0.19, 0.012), 0.075 * tw, -0.13, fz + 0.006, 0.06, 0.22, -0.06), 0.5, 1));
      buckle.push(xf(new THREE.BoxGeometry(0.034, 0.028, 0.014), 0.082 * tw, -0.22, fz + 0.012, 0.06, 0.22, -0.06));
      // Moulded brown leather pouch/satchel at the left hip (+x, viewer's right)
      const px = 0.225 * tw, py = -0.13, pz = 0.05;
      leather.push(uvScale(xf(new THREE.BoxGeometry(0.065, 0.16, 0.13), px, py, pz, 0.08, 0.25, -0.12), 1, 1));
      leather.push(uvScale(xf(new THREE.BoxGeometry(0.072, 0.065, 0.138), px + 0.004, py + 0.055, pz, 0.08, 0.25, -0.16), 1, 0.6));

      return [
        ...coat.map(geo => ({ slot: o.coat ?? o.slot, geo })),
        ...brocade.map(geo => ({ slot: o.brocade ?? o.slot, geo })),
        ...trim.map(geo => ({ slot: o.trim ?? o.slot, geo })),
        ...rope.map(geo => ({ slot: o.rope ?? o.slot, geo })),
        ...leather.map(geo => ({ slot: o.leather ?? o.slot, geo })),
        ...buckle.map(geo => ({ slot: o.buckle ?? o.slot, geo })),
      ];
    },
    // Long braided rope loops and hanging tassels dangling from the front waist knot (tasselF bone frame, ~44 tris).
    wispTassels(o) {
      const out = [];
      // Two bow loops at the knot
      for (const s of [-1, 1]) {
        out.push(uvScale(xf(KIT_GEO.Torus(0.038, 0.01, 3, 5), s * 0.028, -0.03, 0.008, 0.15, s * 0.25, s * 0.4, 0.75, 1.35, 0.8), 2, 1));
      }
      // Two long hanging braided cords with tasseled ends reaching to knee level
      for (const [dx, len, rz] of [[-0.018, 0.44, 0.04], [0.02, 0.50, -0.03]]) {
        out.push(uvScale(xf(tube(0.012, 0.009, len, 4, true), dx, -len / 2 - 0.01, 0.006, 0.04, 0, rz), 1, 3));
        out.push(uvScale(xf(KIT_GEO.Cone(0.022, 0.075, 4, 1, true), dx - rz * len * 0.5, -len - 0.035, 0.02, 0.05, 0, rz), 1, 1));
      }
      return out.map(geo => ({ slot: o.slot, geo }));
    },
  };


  // ---- weapons: name -> { blade: [geo], grip: [geo], guard: [geo] }, blade pointing +z from the hand --------------
  const KIT_WEAPONS = {
    // The Giant Sentinel's ornate golden/steel halberd (v5.5, after the reference art): a long spiral-fluted golden-brass
    // polearm shaft with an engraved square block and cylindrical ferrule at the butt end, tiered golden socket collars,
    // an ornate golden filigree inner axe mount, a sweeping crescent steel axe blade with a hooked lower beard, a rear
    // fluke spike, and a tall diamond-section top spear point (~162 tris).
    sentinelHalberd() {
      const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => xf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
      // Long golden-brass shaft extending behind the hand (-0.92) to the head socket (1.58)
      const shaft = uvScale(xf(tube(0.028, 0.025, 2.50, 5, true), 0, 0, 0.33, Math.PI / 2, 0, 0), 1, 5);
      // Helical/spiral grip rings along the shaft + ornate square engraved block and cylindrical ferrule at the butt end
      const gripRings = [-0.45, -0.15, 0.18, 0.52, 0.86, 1.18].map((z, i) =>
        xf(KIT_GEO.Torus(0.031, 0.006, 3, 5), 0, 0, z, 0.22 * (i % 2 ? 1 : -1), 0, 0)
      );
      const buttBlock = uvScale(box(0.068, 0.068, 0.14, 0, 0, -0.78), 1, 1);
      const buttRing = xf(tube(0.042, 0.042, 0.028, 5, true), 0, 0, -0.69, Math.PI / 2, 0, 0);
      const buttFerrule = xf(tube(0.024, 0.028, 0.15, 5, true), 0, 0, -0.92, Math.PI / 2, 0, 0);

      // Ornate golden head socket with tiered rings and an engraved filigree inner axe-plate mount
      const socket = uvScale(xf(tube(0.044, 0.034, 0.34, 5, true), 0, 0, 1.48, Math.PI / 2, 0, 0), 1, 1.5);
      const sockRingA = xf(tube(0.052, 0.052, 0.03, 5, true), 0, 0, 1.32, Math.PI / 2, 0, 0);
      const sockRingB = xf(tube(0.050, 0.050, 0.03, 5, true), 0, 0, 1.64, Math.PI / 2, 0, 0);
      const axeMount = uvScale(box(0.026, 0.16, 0.28, 0, -0.09, 1.48), 1, 1);

      // Sweeping crescent axe blade (`blade` slot) with a deep hooked lower beard and curved cutting edge
      const axeProf = [
        [1.18, -0.34, -0.22],
        [1.28, -0.44, -0.15],
        [1.44, -0.48, -0.05],
        [1.60, -0.45, -0.04],
        [1.74, -0.36, -0.08],
        [1.82, -0.22, -0.14],
      ];
      const axe = new THREE.BoxGeometry(0.022, 1, 1, 1, 2, axeProf.length - 1);
      deform(axe, v => {
        const u = Math.min(1, Math.max(0, v.z + 0.5)) * (axeProf.length - 1), i = Math.min(axeProf.length - 2, Math.floor(u)), f = u - i;
        const z = axeProf[i][0] + (axeProf[i + 1][0] - axeProf[i][0]) * f;
        const yBot = axeProf[i][1] + (axeProf[i + 1][1] - axeProf[i][1]) * f;
        const yTop = axeProf[i][2] + (axeProf[i + 1][2] - axeProf[i][2]) * f;
        const ty = v.y + 0.5;   // 0 at outer crescent edge, 1 at inner beard/socket edge
        v.z = z;
        v.y = yBot + (yTop - yBot) * ty;
        v.x *= ty < 0.2 ? 0.18 : ty > 0.85 ? 0.75 : 1.0;
      });
      roughen(axe, 0.002, 131);

      // Rear upward-swept fluke beak (+y) and tall diamond-section top spear spike (+z)
      const fluke = xf(KIT_GEO.Cone(0.028, 0.22, 4, 1, true), 0, 0.13, 1.48, -0.28, Math.PI / 4, 0);
      const spearSpike = xf(KIT_GEO.Cone(0.038, 0.58, 4, 1, true), 0, 0, 1.94, Math.PI / 2, Math.PI / 4, 0);
      spearSpike.scale(0.55, 1.0, 1.0);

      return {
        blade: [uvScale(axe, 0.8, 0.8), fluke, spearSpike],
        grip: [shaft, ...gripRings, buttFerrule],
        guard: [buttBlock, buttRing, socket, sockRingA, sockRingB, axeMount],
      };
    },
    // The Ashen Lancer's giant curved glaive (v5.5, after the reference art): a long dark wooden polearm shaft with a
    // ringed iron butt-cap at the rear, cord bindings and tattered cloth streamers below the socket, and a long
    // sweeping single-edged curved blade with three circular perforations near the base and crusty rust along the spine.
    glaive() {
      const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => xf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
      // Long dark wooden polearm shaft extending well behind the hand (-0.82) to the socket (1.48)
      const shaft = roughen(uvScale(xf(tube(0.025, 0.022, 2.3, 4, true), 0, 0, 0.33, Math.PI / 2, 0, 0), 1, 4), 0.003, 61);
      // Rear iron butt-cap ferrule and two raised collar rings, plus forward socket collar
      const buttCap = xf(tube(0.029, 0.023, 0.16, 4, true), 0, 0, -0.76, Math.PI / 2, 0, 0);
      const buttRingA = xf(tube(0.035, 0.035, 0.02, 4, true), 0, 0, -0.68, Math.PI / 2, 0, 0);
      const buttRingB = xf(tube(0.033, 0.033, 0.02, 4, true), 0, 0, -0.78, Math.PI / 2, 0, 0);
      const socket = xf(tube(0.038, 0.029, 0.22, 4, true), 0, 0, 1.4, Math.PI / 2, 0, 0);
      const sockRing = xf(tube(0.043, 0.043, 0.024, 4, true), 0, 0, 1.31, Math.PI / 2, 0, 0);
      // Cord bindings along the upper shaft and tattered cloth ribbons hanging underneath (-y)
      const wraps = [0.94, 1.16].map((z, i) => xf(tube(0.032, 0.03, 0.12, 4, true), 0, 0, z, Math.PI / 2 + (i % 2) * 0.06, 0, 0));
      const streamerA = deform(new THREE.PlaneGeometry(0.058, 0.36, 1, 1), v => {
        const t = 0.18 - v.y;
        v.z -= t * 0.22; v.x *= 1 - t * 1.25;
      });
      const streamerB = deform(new THREE.PlaneGeometry(0.046, 0.27, 1, 1), v => {
        const t = 0.135 - v.y;
        v.z -= t * 0.16; v.x *= 1 - t * 1.4;
      });
      xf(streamerA, 0.01, -0.16, 1.18, 0.12, 0.15, 0);
      xf(streamerB, -0.01, -0.13, 1.04, 0.08, -0.15, 0);
      // Sweeping single-edged curved glaive blade: wide angled heel at base (z=1.44), curving upward to a sharp point (z=2.62).
      const prof = [
        [1.44, -0.02, 0.018],
        [1.50, -0.115, 0.024],
        [1.76, -0.12, 0.03],
        [2.12, -0.075, 0.045],
        [2.42, 0.015, 0.082],
        [2.62, 0.135, 0.135],
      ];
      const blade = new THREE.BoxGeometry(0.016, 1, 1, 1, 2, prof.length - 1);
      deform(blade, v => {
        const u = late.clamp01(v.z + 0.5) * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(u)), f = u - i;
        const z = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f;
        const yBot = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f;
        const yTop = prof[i][2] + (prof[i + 1][2] - prof[i][2]) * f;
        const ty = v.y + 0.5;   // 0 at cutting edge (bottom), 1 at spine (top)
        v.z = z;
        v.y = yBot + (yTop - yBot) * ty;
        const edgePinch = ty < 0.15 ? 0.18 : ty > 0.85 ? 0.75 : 1.0;
        const tipPinch = u > prof.length - 1.3 ? 0.25 : 1.0;
        v.x *= edgePinch * tipPinch;
      });
      roughen(blade, 0.002, 63);
      // Rough brown rust encrustation along the lower spine and three dark circular perforations in a triangle cluster near the heel
      const rustSpine = roughen(box(0.02, 0.042, 0.54, 0, -0.01, 1.76, -0.05, 0, 0), 0.006, 67);
      const holes = [[1.54, -0.058], [1.61, -0.032], [1.63, -0.078]].map(([z, y]) =>
        box(0.024, 0.024, 0.024, 0, y, z, Math.PI / 4, 0, 0)
      );
      return {
        blade: [uvScale(blade, 0.8, 0.8)],
        rust: [uvScale(rustSpine, 1, 1)],
        hole: holes,
        grip: [shaft],
        guard: [buttCap, buttRingA, buttRingB, socket, sockRing],
        wrap: [...wraps, streamerA, streamerB],
      };
    },
    // A halberd: a long haft, an axe blade with a hooked beak behind and a spike on top.
    halberd() {
      const haft = xf(tube(0.03, 0.03, 2.5, 5), 0, 0, 0.55, Math.PI / 2, 0, 0);
      const axe = plate([[1.4, 0.0], [1.85, -0.02], [1.95, -0.3], [1.72, -0.56], [1.4, -0.4]], 0.035, 0.008);
      const hook = plate([[1.45, 0.02], [1.6, 0.26], [1.5, 0.3], [1.36, 0.1]], 0.03, 0.006);
      for (const g of [axe, hook]) { g.rotateY(-Math.PI / 2); xf(g, 0.017, 0, 0); roughen(g, 0.006, 83); }
      return { grip: [haft], blade: [axe, hook, xf(KIT_GEO.Cone(0.05, 0.5, 4), 0, 0, 2.05, Math.PI / 2, 0, 0)], guard: [xf(tube(0.05, 0.045, 0.14, 5), 0, 0, 1.4, Math.PI / 2, 0, 0)] };
    },
    // A temple bell swung like a maul: crown on the haft, the mouth leading the blow, a lip of iron, a clapper inside.
    bellMaul() {
      const bell = lathe([[0, 0], [0.14, 0.03], [0.22, 0.15], [0.3, 0.35], [0.4, 0.55], [0.5, 0.7], [0.53, 0.76]], 10);
      roughen(bell, 0.012, 91); xf(bell, 0, 0, 1.2, Math.PI / 2, 0, 0);
      const lip = xf(KIT_GEO.Torus(0.53, 0.035, 3, 10), 0, 0, 1.96, 0, 0, 0);
      const clapper = xf(sphere(0.12, 6, 4), 0, 0, 1.75);
      const haft = xf(tube(0.05, 0.05, 1.5, 6), 0, 0, 0.55, Math.PI / 2, 0, 0);
      return { blade: [bell], guard: [lip, clapper], grip: [haft] };
    },
    // A long gnarled walking cane (Margit): a knotted shaft, an iron ferrule at the striking end, a crook at the hand.
    cane() {
      const shaft = roughen(xf(tube(0.03, 0.022, 1.75, 6), 0, 0, 0.62, Math.PI / 2, 0, 0), 0.006, 31);
      const knots = [0.25, 0.7, 1.1].map((z, i) => xf(sphere(0.04, 5, 4), 0, 0, z, 0, 0, 0, 1, 1, 1.5 + i * 0.2));
      const ferrule = xf(KIT_GEO.Cone(0.03, 0.16, 5), 0, 0, 1.56, Math.PI / 2, 0, 0);
      const crook = deform(tube(0.032, 0.03, 0.3, 5), v => { v.z -= v.y * v.y * 2.4; }); xf(crook, 0, 0.05, -0.32, Math.PI / 2, 0, 0);
      return { grip: [shaft, ...knots], blade: [ferrule], guard: [crook] };
    },
    // A heavy two-handed sword: broad blade, long grip.
    greatSword() {
      const blade = plate([[0.1, -0.075], [1.35, -0.072], [1.5, -0.03], [1.58, 0], [1.5, 0.03], [1.35, 0.072], [0.1, 0.075]], 0.035, 0.008);
      blade.rotateY(-Math.PI / 2); blade.translate(0.017, 0, 0); roughen(blade, 0.005, 17);
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.026, 0.03, 0.3, 6), 0, 0, -0.06, Math.PI / 2, 0, 0), 1, 1);
      const guard = deform(tube(0.02, 0.02, 0.5, 5), v => { v.z += v.y * v.y * 1.6; }); xf(guard, 0, 0, 0.1);
      return { blade: [blade], grip: [grip], guard: [guard, xf(sphere(0.045, 5, 4), 0, 0, -0.25)] };
    },
    // The Undead Knight's greatsword: a broad straight blade that swells and hooks upward into a cleaver tip, a
    // straight bar guard with square ends, a long two-hand grip and a square pommel.
    knightGreatsword() {
      const blade = plate([[0.12, -0.075], [1.05, -0.08], [1.38, -0.055], [1.6, 0.03], [1.68, 0.17], [1.56, 0.12], [1.36, 0.095], [1.05, 0.08], [0.12, 0.072]], 0.034, 0.008);
      blade.rotateY(-Math.PI / 2); blade.translate(0.017, 0, 0); roughen(blade, 0.004, 18);
      const ricasso = xf(new THREE.BoxGeometry(0.05, 0.12, 0.08), 0, 0, 0.14);
      const bar = xf(new THREE.BoxGeometry(0.05, 0.4, 0.05), 0, 0, 0.08), ends = [-1, 1].map(s => xf(new THREE.BoxGeometry(0.07, 0.05, 0.08), 0, s * 0.2, 0.08));
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.026, 0.028, 0.42, 6), 0, 0, -0.14, Math.PI / 2, 0, 0), 1, 1);
      const pommel = xf(new THREE.BoxGeometry(0.075, 0.075, 0.06), 0, 0, -0.38), cap = xf(sphere(0.03, 5, 4), 0, 0, -0.42);
      return { blade: [uvScale(blade, 0.6, 0.6)], grip: [grip], guard: [ricasso, bar, ...ends, pommel, cap] };
    },
    // The Shield Warden's greatsword: a long slender straight blade, a wide swept crossguard with parrying rings, a
    // long red-brown leather-wrapped two-handed grip, and a faceted bulbous iron pommel.
    wardenGreatsword() {
      const blade = plate([[0.12, -0.042], [1.45, -0.035], [1.68, -0.015], [1.78, 0], [1.68, 0.015], [1.45, 0.035], [0.12, 0.042]], 0.022, 0.006);
      blade.rotateY(-Math.PI / 2); blade.translate(0.011, 0, 0); roughen(blade, 0.003, 21);
      const ricasso = xf(new THREE.BoxGeometry(0.038, 0.095, 0.14), 0, 0, 0.16);
      const guard = deform(tube(0.018, 0.016, 0.48, 5), v => { v.z += v.y * v.y * 1.4; }); xf(guard, 0, 0, 0.09);
      const FlukeL = xf(KIT_GEO.Cone(0.02, 0.08, 4), 0, 0.16, 0.18, 0.6, 0, -0.4);
      const FlukeR = xf(KIT_GEO.Cone(0.02, 0.08, 4), 0, -0.16, 0.18, -0.6, 0, 0.4);
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.024, 0.027, 0.46, 6), 0, 0, -0.15, Math.PI / 2, 0, 0), 1, 2);
      const ring = xf(KIT_GEO.Torus(0.03, 0.008, 3, 6), 0, 0, -0.14);
      const pommel = xf(lathe([[0, -0.09], [0.048, -0.055], [0.052, -0.02], [0.028, 0.01]], 6), 0, 0, -0.38, Math.PI / 2, 0, 0);
      return { blade: [uvScale(blade, 0.6, 0.6)], grip: [grip], guard: [ricasso, guard, FlukeL, FlukeR, ring, pommel] };
    },
    // A long ash-wood spear, gripped a third of the way up, with a leaf head.
    spear() {
      const shaft = xf(tube(0.022, 0.022, 2.35, 5), 0, 0, 0.45, Math.PI / 2, 0, 0);
      const head = plate([[1.62, -0.02], [1.75, -0.075], [1.97, 0], [1.75, 0.075], [1.62, 0.02]], 0.018, 0.005); head.rotateY(-Math.PI / 2); xf(head, 0.009, 0, 0);
      return { grip: [shaft], blade: [head], guard: [xf(tube(0.034, 0.03, 0.1, 5), 0, 0, 1.62, Math.PI / 2, 0, 0)] };
    },
    // A greataxe: long haft, a broad bearded crescent of iron and a spike on top.
    greatAxe() {
      const haft = xf(tube(0.036, 0.036, 1.75, 5), 0, 0, 0.62, Math.PI / 2, 0, 0);
      const head = plate([[1.05, 0.16], [1.4, 0.18], [1.52, -0.05], [1.56, -0.45], [1.3, -0.52], [1.08, -0.28]], 0.05, 0.01);
      head.rotateY(-Math.PI / 2); xf(head, 0.025, 0, 0); roughen(head, 0.008, 19);
      return { grip: [haft], blade: [head, xf(KIT_GEO.Cone(0.04, 0.2, 4), 0, 0, 1.58, Math.PI / 2, 0, 0)], guard: [xf(tube(0.05, 0.045, 0.12, 5), 0, 0, 1.06, Math.PI / 2, 0, 0)] };
    },
    // The Executioner's greataxe (v5.5, after the reference art): a long gnarled haft wrapped in red-stained bindings
    // with a swollen bone pommel, a massive flared cleaver head with a concave top arch and deep bearded toe, a rear
    // fluke spike, and blood-red cloth ribbons hanging from the socket.
    executionerAxe() {
      const haft = roughen(xf(tube(0.034, 0.028, 1.88, 6), 0, 0, 0.62, Math.PI / 2, 0, 0), 0.005, 91);
      const pommel = roughen(xf(sphere(0.058, 6, 4), 0, -0.01, -0.32, 0, 0, 0, 0.9, 1.1, 1.45), 0.008, 93);
      const wraps = [-0.18, 0.08, 0.35, 0.65, 0.92].map((z, i) => xf(tube(0.038, 0.036, 0.09, 6), 0, 0, z, Math.PI / 2 + (i % 2) * 0.08, 0, 0));
      const head = plate([
        [0.98, -0.04], [1.28, -0.04], [1.48, -0.14], [1.66, -0.34], [1.74, -0.58],
        [1.56, -0.66], [1.28, -0.65], [1.02, -0.58], [0.88, -0.44], [0.94, -0.22],
      ], 0.038, 0.009);
      head.rotateY(-Math.PI / 2); xf(head, 0.019, 0, 0); roughen(head, 0.007, 95);
      const fluke = xf(KIT_GEO.Cone(0.028, 0.28, 4), 0, 0.14, 1.24, -0.45, 0, 0);
      const socket = xf(tube(0.052, 0.046, 0.28, 6), 0, 0, 1.12, Math.PI / 2, 0, 0);
      const tasselA = deform(new THREE.PlaneGeometry(0.065, 0.34, 1, 3), v => { v.z += (0.17 - v.y) * 0.18; v.x *= 1 - (0.17 - v.y) * 1.4; });
      const tasselB = deform(new THREE.PlaneGeometry(0.055, 0.28, 1, 3), v => { v.z -= (0.14 - v.y) * 0.15; v.x *= 1 - (0.14 - v.y) * 1.5; });
      xf(tasselA, 0.02, 0.06, 0.96, 0.35, 0.2, 0); xf(tasselB, -0.02, 0.05, 1.04, -0.25, -0.2, 0);
      return {
        blade: [uvScale(head, 0.55, 0.55), fluke],
        grip: [haft, pommel],
        guard: [socket],
        wrap: [...wraps, tasselA, tasselB],
      };
    },
    // A short bow held upright when aimed: limbs along z, the belly away from the archer (-y), the string at +y.
    bow() {
      const pts = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map(s => new V3(0, 0.17 - 0.22 * (1 - s * s), s * 0.52));
      const limb = KIT_GEO.Tube(new THREE.CatmullRomCurve3(pts), 10, 0.016, 4, false);
      const string = xf(tube(0.004, 0.004, 1.04, 3), 0, 0.17, 0, Math.PI / 2, 0, 0);
      return { limb: [uvScale(limb, 6, 2), xf(tube(0.03, 0.03, 0.14, 5), 0, -0.05, 0, Math.PI / 2, 0, 0)], string: [string] };
    },
    // A thin dueling blade with a cup guard.
    rapier() {
      const blade = plate([[0.12, -0.02], [1.35, -0.013], [1.45, 0], [1.35, 0.013], [0.12, 0.02]], 0.012, 0.004);
      blade.rotateY(-Math.PI / 2); blade.translate(0.006, 0, 0);
      const cup = xf(KIT_GEO.Sphere(0.075, 7, 3, 0, TAU, 0, Math.PI / 2), 0, 0, 0.1, Math.PI / 2, 0, 0);
      const quill = xf(tube(0.011, 0.011, 0.3, 4), 0, 0, 0.1, 0, 0, Math.PI / 2);
      return { blade: [blade], grip: [uvScale(xf(KIT_GEO.Cylinder(0.02, 0.022, 0.2, 5), 0, 0, -0.03, Math.PI / 2, 0, 0), 1, 1)], guard: [cup, quill, xf(sphere(0.03, 5, 4), 0, 0, -0.14)] };
    },
    // A curved, hooked knife: short, quick, cruel.
    curvedKnife() {
      const blade = plate([[0.1, -0.04], [0.6, -0.05], [0.88, -0.03], [1.0, 0.03], [0.74, 0.0], [0.1, 0.04]], 0.016, 0.005);
      blade.rotateY(-Math.PI / 2); blade.translate(0.008, 0, 0);
      deform(blade, v => { v.x += Math.max(0, v.z - 0.1) ** 2 * 0.22; });
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.022, 0.024, 0.2, 5), 0, 0, -0.01, Math.PI / 2, 0, 0), 1, 1);
      return { blade: [blade], grip: [grip], guard: [xf(tube(0.014, 0.014, 0.16, 4), 0, 0, 0.09, 0, 0, Math.PI / 2)] };
    },
    // A broad iron scimitar (the Rogue) widening toward a curved tip.
    scimitar() {
      const bend = v => { v.x += Math.max(0, v.z - 0.1) ** 2 * 0.3; };
      const blade = plate([[0.1, -0.034], [0.5, -0.048], [0.78, -0.074], [0.95, -0.045], [1.02, 0.02], [0.86, 0.036], [0.5, 0.04], [0.1, 0.034]], 0.014, 0.005);
      blade.rotateY(-Math.PI / 2); blade.translate(0.007, 0, 0); deform(blade, bend); roughen(blade, 0.003, 17);
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.021, 0.024, 0.2, 5), 0, 0, -0.01, Math.PI / 2, 0, 0), 1, 1);
      return { blade: [blade], grip: [grip], guard: [xf(tube(0.015, 0.015, 0.14, 4), 0, 0, 0.09, 0, 0, Math.PI / 2), xf(sphere(0.026, 5, 4), 0, 0, -0.12)] };
    },
    // A worn arming sword: straight, leather-wrapped grip, plain crossguard.
    wandererSword() {
      const blade = plate([[0.1, -0.045], [1.0, -0.044], [1.1, -0.022], [1.17, 0.0], [1.1, 0.022], [1.0, 0.044], [0.1, 0.045]], 0.02, 0.006);
      blade.rotateY(-Math.PI / 2); blade.translate(0.01, 0, 0); roughen(blade, 0.003, 9);
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.022, 0.025, 0.22, 6), 0, 0, -0.02, Math.PI / 2, 0, 0), 1, 1);
      const guard = xf(tube(0.017, 0.017, 0.3, 5), 0, 0, 0.09, 0, 0, 0.04);
      return { blade: [blade], grip: [grip], guard: [guard, xf(sphere(0.034, 5, 4), 0, 0, -0.14)] };
    },
    // A notched, bent, rust-eaten sword: long enough to read its swing at a glance.
    ruinedSword() {
      const blade = plate([[0.1, -0.05], [0.55, -0.052], [0.59, -0.04], [0.62, -0.053], [1.0, -0.048], [1.12, -0.012], [1.16, 0.03], [1.02, 0.05],
        [0.68, 0.052], [0.64, 0.04], [0.6, 0.054], [0.1, 0.05]], 0.022, 0.006);
      blade.rotateY(-Math.PI / 2); blade.translate(0.011, 0, 0);
      deform(blade, v => { v.x += Math.max(0, v.z - 0.1) ** 2 * 0.035; }); roughen(blade, 0.004, 4);
      const grip = uvScale(xf(KIT_GEO.Cylinder(0.022, 0.026, 0.22, 6), 0, 0, -0.02, Math.PI / 2, 0, 0), 1, 1);
      const guard = deform(tube(0.017, 0.017, 0.3, 5), v => { v.z += v.y * v.y * 2.4; });
      xf(guard, 0, 0, 0.09);
      return { blade: [blade], grip: [grip], guard: [guard, xf(sphere(0.035, 5, 4), 0, 0, -0.14)] };
    },
  };

  // ---- definitions: `extends` lets a model start from another one -----------------------------------------------------
  // Anything the child lists replaces the parent's entry; `proportions` and `anim` are merged key by key instead.
  const resolved = new Map();
  function resolve(id) {
    if (resolved.has(id)) return resolved.get(id);
    const raw = MODEL_DEFS[id];
    if (!raw) throw new Error(`Unknown model "${id}". Known: ${Object.keys(MODEL_DEFS).join(', ')}.`);
    let M = raw;
    if (raw.extends) {
      const B = resolve(raw.extends);
      M = { ...B, ...raw, proportions: { ...B.proportions, ...raw.proportions }, anim: { ...B.anim, ...raw.anim } };
      if (raw.eyes) M.eyes = { ...B.eyes, ...raw.eyes };
    }
    resolved.set(id, M);
    return M;
  }

  // A variant (MODEL_VARIANTS in js/data/models.js) reworks a resolved model: darker, more worn materials, extra armour
  // parts on the first metal slot it has, brighter eyes, an aura. Opt-in per placement: { enemy, variant: 'elite' }.
  const variantCache = new Map();
  function resolveVariant(id, variant) {
    const base = resolve(id);
    if (!variant) return base;
    const key = id + '|' + variant;
    if (variantCache.has(key)) return variantCache.get(key);
    // (pass 413) a model's own looks: the same figure in other colours, so a crowd of one kind isn't one copied model
    const look = base.looks && base.looks[variant];
    if (look) { const L = { ...base, materials: { ...base.materials, ...look }, variant }; variantCache.set(key, L); return L; }
    const V = MODEL_VARIANTS[variant];
    if (!V) throw new Error(`Unknown model variant "${variant}". Known: ${Object.keys(MODEL_VARIANTS).join(', ')}.`);
    const materials = {};
    for (const [slot, spec] of Object.entries(base.materials)) {
      if ('glow' in spec) { materials[slot] = { ...spec, glow: new THREE.Color(spec.glow).multiplyScalar(V.eyeBoost).getHex() }; continue; }
      const c = new THREE.Color(spec.tint ?? 0xffffff).multiplyScalar(V.darken);
      materials[slot] = { ...spec, tint: c.getHex(), decay: Math.min(1, (spec.decay ?? 0.5) + V.decayAdd) };
    }
    const metal = V.metalSlots.find(s => s in base.materials);
    const parts = metal ? [...base.parts, ...V.parts.map(p => ({ ...p, slot: metal }))] : base.parts;
    const M = { ...base, materials, parts, fit: (base.fit ?? 1) * V.scale, aura: { ...V.aura, color: V.aura.color ?? base.eyes?.color ?? 0xffffff }, variant };
    variantCache.set(key, M);
    return M;
  }

  // ---- the builder ------------------------------------------------------------------------------------------------
  // Parts of one model, grouped for merging: one entry per (bone, slot). Built once per model id.
  // The skeleton of a model: [{ name, parent, at }], parents first. Fixed shape (see the header); extras come from M.bones.
  function boneSpec(M) {
    const sx = M.proportions.shoulderX ?? 0.31, la = limbTweak(M, 'armL').len, ra = limbTweak(M, 'armR').len;
    const spec = [
      { name: 'tip', parent: null, at: [0, 0, 0] }, { name: 'spin', parent: 'tip', at: [0, HIP, 0] }, { name: 'chest', parent: 'spin', at: [0, 0.05, 0] },
      { name: 'neck', parent: 'chest', at: [0, 0.62, 0] }, { name: 'head', parent: 'neck', at: [0, 0.07, 0] },
      { name: 'legL', parent: 'spin', at: [0.15, -0.05, 0] }, { name: 'legR', parent: 'spin', at: [-0.15, -0.05, 0] },
      { name: 'kneeL', parent: 'legL', at: [0, -LEG_SEG, 0] }, { name: 'kneeR', parent: 'legR', at: [0, -LEG_SEG, 0] },
      { name: 'armL', parent: 'chest', at: [sx, 0.55, 0] }, { name: 'armR', parent: 'chest', at: [-sx, 0.55, 0] },
      { name: 'elbowL', parent: 'armL', at: [0, -0.3 * la, 0] }, { name: 'elbowR', parent: 'armR', at: [0, -0.3 * ra, 0] },
      { name: 'weapon', parent: 'elbowR', at: [0, -0.3 * ra, 0] },
    ];
    for (const [name, b] of Object.entries(M.bones || {})) spec.push({ name, parent: b.parent, at: b.at, widen: b.widen === 'chest' });   // (pass 405) `widen: 'chest'`: its pieces broaden with a stature's chest
    return spec;
  }

  // Everything one model is made of, built once per id (and variant) and shared by every body of that type: the
  // parts are moved into the skeleton's rest pose and merged into ONE geometry per material, each vertex bound to
  // the bone its part hangs from. So a body costs a handful of draw calls, however many pieces it has.
  let anatomy = false;
  let geoK = 1;   // the segment multiplier of the model being built (detail.geo, by its budget class)
  // The cache key of a model at the current detail: its segment multiplier (by budget class) and its anatomy.
  const detailOf = id => {
    const g = typeof detail.geo === 'object' ? detail.geo[resolve(id).budget] ?? 1 : detail.geo;
    return { g, sculpted: detail.anatomy ?? (g > 1) };
  };
  const cacheKey = (id, variant, { g, sculpted } = detailOf(id)) => (variant ? id + '|' + variant : id) + '@' + g + (sculpted ? '|anatomy' : '|base');
  function modelParts(id, variant) {
    const d = detailOf(id), ckey = cacheKey(id, variant, d);
    let m = modelCache.get(ckey);
    if (m) return m;
    KIT_GEO.set(d.g); geoK = d.g; anatomy = d.sculpted;
    try { m = buildParts(id, variant, ckey); } finally { KIT_GEO.set(1); geoK = 1; anatomy = false; }
    return m;
  }
  // Cache upkeep: each entry counts the live rigs built from it (`users`). An entry of another detail than the current
  // one (a preset change, the Auto benchmark's trial presets, a test) is dropped, its geometry freed, as soon as no rig
  // uses it: at once on a detail change, else when its last rig is disposed (old bodies keep their detail until they
  // respawn, and a reset disposes them only after the new cast has warmed up). The current detail's entries stay.
  const stale = m => m.ckey !== cacheKey(m.id, m.variant);
  function evict(m) {
    if (modelCache.get(m.ckey) !== m) return;
    modelCache.delete(m.ckey);
    for (const p of m.parts) p.geo.dispose();
    if (m.eyeGeo) m.eyeGeo.dispose();
  }
  function evictStale() { for (const m of [...modelCache.values()]) if (!m.users && stale(m)) evict(m); }
  function release(m) { m.users = Math.max(0, m.users - 1); if (!m.users && stale(m)) evict(m); }
  // (pass 328, opt-in) `stature: { legs, arms, shoulders, head }`: a towering figure on the shared skeleton. Every model is
  // made at the one skeleton (hips at 0.9 m, knees 0.45, the parts and Blender meshes at those heights); a stature remaps
  // its rest pose: the legs `legs` times as long (the feet keep their shape below FOOT_Y; a robe or loincloth on the hips
  // stretches with them, as the same heights do), everything above the hips lifted by what they gained; the arms `arms`
  // times as long from the shoulder (the hand and the weapon kept, carried to the new wrist); the chest broadened to
  // `shoulders` at the shoulders, tapering to `waist` at the waist (the hips and their cloth as narrow); the head `head` times as big (its bone's scale, so eyes and halos
  // follow); `hem` 0-1: how much a coat's skirts on the hips stretch with the legs (1) or ride up with the body (0); `neck` m more neck, the head raised out of the shoulders;
  // `thighs` the thighs' girth at the hip (none from the knee down). The bones sit at the remapped joints, so every key pose, the walk and the grips drive it as before.
  const FOOT_Y = 0.12, STATURE_HEIGHT = new Set(['spin', 'legL', 'legR', 'kneeL', 'kneeR']);
  function statureOf(M, spec) {
    const S = M.stature;
    if (!S) return null;
    const legs = S.legs ?? 1, arms = S.arms ?? 1, shoulders = S.shoulders ?? 1, head = S.head ?? 1, hem = S.hem ?? 1, waist = S.waist ?? 1, neck = S.neck ?? 0, thighs = S.thighs ?? 1;
    const parentOf = Object.fromEntries(spec.map(b => [b.name, b.parent])), old = {};
    for (const b of spec) old[b.name] = new V3(...b.at).add(b.parent ? old[b.parent] : new V3());
    const hip0 = old.legL.y, hipN = hip0 * legs, lift = hipN - hip0, stretch = (hipN - FOOT_Y) / (hip0 - FOOT_Y);
    const fy = y => y < FOOT_Y ? y : y <= hip0 ? FOOT_Y + (y - FOOT_Y) * stretch : y + lift;
    // a bone's group: under the hips and legs (heights remapped), an arm's chain (stretched), or carried rigidly
    const chainOf = n => { for (let b = n; b; b = parentOf[b]) { if (b === 'chest') return 'upper'; if (b === 'spin') return 'height'; } return 'height'; };
    const shY = old.armL.y, chY = old.chest.y;
    const legChain = n => { for (let b = n; b; b = parentOf[b]) if (/^(leg|knee)[LR]$/.test(b)) return true; return false; };
    const wrist = s => old['elbow' + s].clone().add(old['elbow' + s].clone().sub(old['arm' + s]));   // the forearm as long as the upper arm
    const now = {};
    for (const b of spec) {
      const o = old[b.name], n = b.name;
      if (n === 'tip') now[n] = o.clone();
      else if (n === 'armL' || n === 'armR') now[n] = new V3(o.x * shoulders, o.y + lift, o.z);
      else if (n === 'elbowL' || n === 'elbowR') now[n] = old[n].clone().sub(old[parentOf[n]]).multiplyScalar(arms).add(now[parentOf[n]]);
      else if (n === 'weapon') now[n] = old[n].clone().sub(old.elbowR).multiplyScalar(arms).add(now.elbowR);
      else if (/^elbow[LR]$/.test(parentOf[n])) { const p = parentOf[n]; now[n] = o.clone().sub(old[p]).add(now[p]).add(wrist(p.slice(-1)).sub(old[p]).multiplyScalar(arms - 1)); }   // held in a fist (a lantern): carried to the new wrist
      else if (STATURE_HEIGHT.has(n) || chainOf(n) === 'height') now[n] = new V3(o.x, fy(o.y), o.z);
      else now[n] = o.clone().sub(old[parentOf[n]]).add(now[parentOf[n]]);   // carried with its parent
      if (n === 'head') now[n].y += neck;   // a longer neck: the head (and all it carries) raised out of the shoulders
    }
    const v = new V3(), widened = new Set(spec.filter(b => b.widen).map(b => b.name));   // a model's own bone worn as the chest's (a frame on his back)
    // a part's vertices (in the old rest pose's model space) moved to the new one; normals bent with a stretch
    function map(bone, pos, nor) {
      const kind = STATURE_HEIGHT.has(bone) || chainOf(bone) === 'height' ? 'height' : bone === 'chest' || widened.has(bone) ? 'chest' : bone === 'neck' ? 'neck' : /^arm[LR]$/.test(bone) ? 'upperArm' : /^elbow[LR]$/.test(bone) ? 'fore' : 'rigid';
      const d = now[bone].clone().sub(old[bone]);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i); let ky = 1;
        if (kind === 'height' && !legChain(bone)) v.x *= waist;   // the hips and what hangs from them, as narrow as the waist
        if (kind === 'height' && !legChain(bone) && hem < 1) { const y = fy(v.y); if (v.y >= FOOT_Y && v.y <= hip0) ky = 1 + (stretch - 1) * hem; v.y = Math.max(y, v.y + lift) * (1 - hem) + y * hem; }
        else if (kind === 'height') {
          if (v.y >= FOOT_Y && v.y <= hip0) ky = stretch;
          if (thighs !== 1 && /^(leg|knee)[LR]$/.test(bone)) {   // the thigh's mass, full at the hip, none from the knee down
            const t = Math.min(1, Math.max(0, (v.y - old.kneeL.y) / (hip0 - old.kneeL.y))), k = 1 + (thighs - 1) * t * (2 - t), cx = old[bone.startsWith('leg') ? bone : 'leg' + bone.slice(-1)].x;
            v.x = cx + (v.x - cx) * k; v.z *= k;
          }
          v.y = fy(v.y);
        }
        else if (kind === 'chest') { const t = Math.min(1, Math.max(0, (v.y - chY) / (shY - chY))); v.x *= waist + (shoulders - waist) * t * t * (3 - 2 * t); v.y += lift; }
        else if (kind === 'upperArm') { const o = old[bone], dy = v.y - o.y; v.sub(o); if (dy < 0) { v.y *= arms; ky = arms; } v.add(now[bone]); }
        else if (kind === 'fore') {
          const o = old[bone], s = bone.slice(-1), w = wrist(s);
          if (v.y >= w.y) { v.sub(o); v.y *= arms; v.add(now[bone]); ky = arms; }
          else v.add(w.clone().sub(o).multiplyScalar(arms).add(now[bone]).sub(w));   // the hand: carried to the new wrist
        } else if (kind === 'neck') { const t = Math.min(1, Math.max(0, (v.y - old.neck.y) / (old.head.y - old.neck.y + 0.04))); v.add(d); v.y += neck * t; }
        else v.add(d);
        pos.setXYZ(i, v.x, v.y, v.z);
        if (nor && ky !== 1) { v.fromBufferAttribute(nor, i); v.y /= ky; v.normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
      }
    }
    const newSpec = spec.map(b => ({ ...b, at: (b.parent ? now[b.name].clone().sub(now[b.parent]) : now[b.name].clone()).toArray() }));
    return { map, spec: newSpec, fy, head, arms, hipY: now.spin.y, legSeg: now.legL.y / 2 };
  }
  function buildParts(id, variant, ckey) {
    let m;
    const M = resolveVariant(id, variant), groups = new Map();
    limbSides = M.limbSides ?? MS.limbSides;
    // `bind0`: the shared skeleton's rest pose, where every part is made; `bind` (and `spec`): the model's own, a stature's
    const spec0 = boneSpec(M), ST = statureOf(M, spec0), spec = ST ? ST.spec : spec0, index = {}, bind = {}, bind0 = {};
    spec.forEach((b, i) => { index[b.name] = i; const t = new THREE.Matrix4().makeTranslation(...b.at); bind[b.name] = b.parent ? bind[b.parent].clone().multiply(t) : t; });
    spec0.forEach(b => { const t = new THREE.Matrix4().makeTranslation(...b.at); bind0[b.name] = b.parent ? bind0[b.parent].clone().multiply(t) : t; });
    const weaponBox = new THREE.Box3(), wholeBox = new THREE.Box3();   // (pass 139) wholeBox: hidden pieces too, for an edgeTell on a weapon revealed later
    // (pass 118, opt-in) `softJoints: { <bone>: r }`: round that bone's joint (its pivot at rest), a vertex within r m of
    // it is shared with the bone across the joint, half and half at the pivot and nothing at r, on both sides: the body
    // bends there as one piece instead of hinging like a doll's parts (the judge's "moves as rigid parts").
    const soft = M.softJoints || null, parentOf = Object.fromEntries(spec.map(b => [b.name, b.parent]));
    const pivot = soft && Object.fromEntries(spec.map(b => [b.name, new V3().setFromMatrixPosition(bind[b.name])]));
    const fall = t => t >= 1 ? 0 : 0.5 * (1 - t * t * (3 - 2 * t));
    function softWeights(bone, pos, si, sw) {
      const across = [];   // [the other bone, the joint's pivot, r]
      if (soft[bone] && parentOf[bone] && parentOf[bone] !== 'tip') across.push([parentOf[bone], pivot[bone], soft[bone]]);
      for (const c of Object.keys(soft)) if (parentOf[c] === bone) across.push([c, pivot[c], soft[c]]);
      if (!across.length) return;
      const v = new V3(), got = [];
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i); got.length = 0;
        for (const [b, p, r] of across) { const w = fall(v.distanceTo(p) / r); if (w > 0) got.push([b, w]); }
        if (!got.length) continue;
        got.sort((a, b) => b[1] - a[1]); got.length = Math.min(got.length, 3);
        const own = Math.max(0.1, 1 - got.reduce((a, g) => a + g[1], 0)), k = 1 / (own + got.reduce((a, g) => a + g[1], 0));
        sw[i * 4] = own * k;
        got.forEach(([b, w], j) => { si[i * 4 + 1 + j] = index[b]; sw[i * 4 + 1 + j] = w * k; });
      }
    }
    // (pass 239, opt-in) `skirt: { from, to, take, width }`: a long robe on the spin bone moves as cloth over the legs, not
    // as one cone that tips with the hips while the knees break through its front. A spin vertex below `from` (m, at rest)
    // follows the legs more the lower it hangs, `take` of it at the hem's height `to`, the shins below the knees; its side's
    // leg alone, both alike across the middle (`width` m either side of x = 0), so a stride spreads the hem between them.
    const skirt = M.skirt ? (ST ? { ...M.skirt, from: ST.fy(M.skirt.from), to: ST.fy(M.skirt.to) } : M.skirt) : null;
    function skirtWeights(pos, si, sw) {
      const v = new V3(), kneeY = pivot ? pivot.kneeL.y : new V3().setFromMatrixPosition(bind.kneeL).y, got = [];
      const ease = t => t * t * (3 - 2 * t);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (v.y >= skirt.from) continue;
        const d = Math.min(1, (skirt.from - v.y) / (skirt.from - skirt.to)), L = skirt.take * ease(d);
        const sL = ease(Math.min(1, Math.max(0, 0.5 + v.x / (2 * skirt.width)))), k = 0.75 * Math.min(1, Math.max(0, (kneeY - v.y) / (kneeY - skirt.to)));
        // the weights it had (its own bone, and softJoints' share across the waist and hips) keep 1 - L, so there is no
        // seam at `from`; the legs take L, each side's thigh and shin
        got.length = 0;
        const add = (b, w) => { if (!(w > 0)) return; const g = got.find(q => q[0] === b); if (g) g[1] += w; else got.push([b, w]); };
        for (let j = 0; j < 4; j++) add(spec[si[i * 4 + j]].name, sw[i * 4 + j] * (1 - L));
        add('legL', L * sL * (1 - k)); add('kneeL', L * sL * k); add('legR', L * (1 - sL) * (1 - k)); add('kneeR', L * (1 - sL) * k);
        while (got.length > 4) {   // five or more: the least folds into its partner (a shin into its thigh, a thigh into its shin, else the most), never dropped
          got.sort((a, b) => b[1] - a[1]); const [b, w] = got.pop(), side = b.slice(-1);
          const into = /^(leg|knee)[LR]$/.test(b) && got.find(q => q[0] === (b.startsWith('leg') ? 'knee' : 'leg') + side) || got[0];
          into[1] += w;
        }
        const sum = got.reduce((a, g) => a + g[1], 0);
        for (let j = 0; j < 4; j++) { si[i * 4 + j] = j < got.length ? index[got[j][0]] : 0; sw[i * 4 + j] = j < got.length ? got[j][1] / sum : 0; }
      }
    }
    // (pass 357, opt-in) `flaps: { slots, hip, knee }`: a split tabard's flaps, baked on the thighs (legL, legR), drape
    // instead of riding the thigh as a plank. A flap vertex in one of `slots` near the waist goes with the hips (all of
    // it at the hip pivot, none `hip` m under it), and under the knee with its shin (none `knee` m over the knee, all of
    // it `knee` m under), so a raised thigh's flap falls from the knee in front of the shin instead of jutting out.
    const flaps = M.flaps || null;
    function flapWeights(bone, pos, si, sw) {
      const side = bone.slice(-1), hy = new V3().setFromMatrixPosition(bind['leg' + side]).y, ky = new V3().setFromMatrixPosition(bind['knee' + side]).y;
      const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, v = new V3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const shin = ease((ky + flaps.knee - v.y) / (2 * flaps.knee)), hips = ease((v.y - hy + flaps.hip) / flaps.hip) * (1 - shin);
        const got = [[bone, 1 - shin - hips], ['knee' + side, shin], ['spin', hips]].filter(g => g[1] > 1e-4);
        for (let j = 0; j < 4; j++) { si[i * 4 + j] = j < got.length ? index[got[j][0]] : 0; sw[i * 4 + j] = j < got.length ? got[j][1] : 0; }
      }
    }
    // The weapon's pieces merge apart from the body's, even where they share a material slot, so the weapon gets its
    // own material: its wind-up glow and hit flash light the weapon only, never the armour.
    const push = (bone, slot, geo, weapon = false) => {
      // (the glint sits on the weapon that shows: a hidden one, v7.62.0, waits for a phase's `reveal`)
      if (bone === 'weapon') { geo.computeBoundingBox(); wholeBox.union(geo.boundingBox); if (!(M.hidden && M.hidden.includes(slot))) weaponBox.union(geo.boundingBox); }
      geo.applyMatrix4(bind0[bone]);
      if (ST) ST.map(bone, geo.attributes.position, geo.attributes.normal);
      const n = geo.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = index[bone]; sw[i * 4] = 1; }
      if (soft && !weapon) softWeights(bone, geo.attributes.position, si, sw);
      if (skirt && bone === 'spin') skirtWeights(geo.attributes.position, si, sw);
      if (flaps && /^leg[LR]$/.test(bone) && flaps.slots.includes(slot)) flapWeights(bone, geo.attributes.position, si, sw);
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const key = weapon ? 'weapon:' + slot : slot;
      (groups.get(key) || groups.set(key, { slot, weapon, list: [] }).get(key)).list.push(geo);
    };
    for (const p of bodyParts(M)) push(p.bone, p.slot, p.geo);
    // A part with `weapon: true` (v7.58.0, a weapon built in Blender, on the weapon bone) merges with the weapon, as a kit weapon does.
    for (const o of M.parts) for (const g of KIT_PARTS[o.use](o, M, bind0)) { if (g.geo) push(o.bone, g.slot, g.geo, !!o.weapon); else push(o.bone, o.slot, g, !!o.weapon); }
    if (M.weapon) {
      const W = KIT_WEAPONS[M.weapon.use](), k = M.weapon.size;   // `size` (v7.42.0, opt-in): a kit weapon made smaller or larger, from the hand
      for (const key of Object.keys(W)) for (const g of W[key]) push('weapon', M.weapon.slots[key], k ? g.scale(k, k, k) : g, true);
    }
    const parts = []; let tris = 0;
    for (const { slot, weapon, list } of groups.values()) {
      const geo = mergeGeos(list); geo.userData.shared = true;
      geo.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 3.4);   // generous: a swung weapon must not be culled with its body
      parts.push({ slot, weapon, geo }); tris += geo.index.count / 3;
    }
    const budget = MS.triBudget[M.budget] * (variant && !(M.looks && M.looks[variant]) ? 1.25 : 1) * geoK * geoK;   // a stronger variant may carry a quarter more (a look only recolours); Ultra's detail its square
    if (tris > budget && geoK === 1) console.warn(`Model "${id}" has ${Math.round(tris)} triangles; the ${M.budget} budget is ${budget}.`);
    m = { parts, tris: Math.round(tris), meshes: parts.length, spec, stature: ST && { head: ST.head, arms: ST.arms, hipY: ST.hipY, legSeg: ST.legSeg }, weaponBox: weaponBox.isEmpty() ? null : weaponBox, wholeBox: wholeBox.isEmpty() ? null : wholeBox, id, variant, ckey, users: 0, eyeGeo: null, soft: !!soft };
    modelCache.set(ckey, m);
    return m;
  }

  function checkModel(id, M) {   // fail fast: broken references are named at load
    const bad = msg => { throw new Error(`Model "${id}": ${msg}`); };
    for (const slot of Object.values(M.body)) if (slot && !(slot in M.materials)) bad(`body uses material slot "${slot}" that is not defined.`);
    for (const o of M.parts) {
      if (!(o.use in KIT_PARTS)) bad(`unknown part "${o.use}".`);
      if (!(o.slot in M.materials)) bad(`part "${o.use}" uses unknown material slot "${o.slot}".`);
      if (o.bone && !['spin', 'chest', 'neck', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'weapon'].includes(o.bone) && !(M.bones && o.bone in M.bones)) bad(`part "${o.use}" is on unknown bone "${o.bone}".`);
      if ('weapon' in o && !(o.weapon === true && o.bone === 'weapon')) bad(`part "${o.mesh || o.use}": weapon must be true, on the weapon bone.`);
    }
    const known = b => ['spin', 'chest', 'neck', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'weapon'].includes(b) || !!(M.bones && b in M.bones);
    // (pass 315) a model's own bone hangs from a bone named before it, or from the root (`parent: null`: it never moves)
    { const seen = ['tip', 'spin', 'chest', 'neck', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'weapon'];
      for (const [n, b] of Object.entries(M.bones || {})) {
        if (!(b && (b.parent === null || seen.includes(b.parent)) && Array.isArray(b.at) && b.at.length === 3 && b.at.every(Number.isFinite) && (b.widen === undefined || (b.widen === 'chest' && b.parent === 'chest')))) bad(`bone "${n}" needs a parent (a bone before it, or null for the root) and at: [x, y, z]; widen: 'chest' only on a bone hung from the chest.`);
        seen.push(n);
      } }
    if ('breathFrom' in M && !known(M.breathFrom)) bad(`breathFrom names unknown bone "${M.breathFrom}".`);
    for (const H of M.halos || []) if (!(known(H.bone) && Array.isArray(H.at) && H.at.length === 3 && Number.isInteger(H.color) && H.size > 0 && H.opacity > 0 && H.opacity <= 1))
      bad('a halo needs a bone, at [x, y, z], a color, a size above 0 and an opacity in (0, 1].');
    if ('edgeTell' in M) {   // (pass 113) the wind-up tell on the blade's edge, off the body
      const T = M.edgeTell;
      if (!(T && typeof T.slot === 'string' && (M.parts.some(o => o.weapon && o.slot === T.slot) || (M.weapon && Object.values(M.weapon.slots).includes(T.slot))) && typeof T.size === 'number' && T.size > 0 && T.size <= 1.5 && typeof T.along === 'number' && T.along >= 0 && T.along <= 1))
        bad('edgeTell needs slot (a weapon: true part\'s material slot; a hidden one shows once a phase reveals it), size (the halo, m, above 0, up to 1.5) and along (where on the weapon it sits, 0 the hilt to 1 the tip).');
      if (T && M.materials[T.slot] && 'glow' in M.materials[T.slot]) bad(`edgeTell slot "${T.slot}" is a glow (unlit) slot; the wind-up colours a lit one (pass 441).`);
    }
    if ('tellsGrow' in M && !(M.tellsGrow === true && M.tells && Object.keys(M.tells).length))
      bad('tellsGrow must be true, on a model with tells.');   // pass 133; (pass 139) beside an edgeTell too: the weapon's blows grow on its edge, the others on their part
    if ('softJoints' in M && !(M.softJoints && Object.entries(M.softJoints).every(([b, r]) => known(b) && b !== 'weapon' && b !== 'spin' && typeof r === 'number' && r > 0 && r <= 0.5)))
      bad('softJoints maps bones (not the weapon, not spin: the root has no joint above it) to a radius above 0, up to 0.5 m.');   // pass 118
    if ('holdArmL' in M && !(M.holdArmL === true && M.posture && Array.isArray(M.posture.armL)))
      bad('holdArmL is true, with the raised arm in posture.armL.');   // pass 243
    if ('gait' in M && !(M.gait === 'four' && M.posture && Array.isArray(M.posture.armL) && Array.isArray(M.posture.armR)))
      bad("gait is 'four', with the forelegs' stance in posture.armL and posture.armR.");   // pass 257
    if ('weaponFloor' in M && !(M.grip && M.weaponFloor && typeof M.weaponFloor.at === 'number' && M.weaponFloor.at > 0 && typeof M.weaponFloor.r === 'number' && M.weaponFloor.r >= 0))
      bad('weaponFloor needs at (m along the weapon, above 0) and r (m, 0 or more), on a model with a grip.');   // pass 239
    if ('skirt' in M && !(M.skirt && [M.skirt.from, M.skirt.to, M.skirt.take, M.skirt.width].every(n => typeof n === 'number' && Number.isFinite(n)) && M.skirt.from > M.skirt.to && M.skirt.to >= 0 && M.skirt.to < HIP - LEG_SEG - 0.05 && M.skirt.take > 0 && M.skirt.take <= 1 && M.skirt.width > 0))
      bad(`skirt needs from above to (heights in m at rest, to 0 or more and below the knees' ${(HIP - LEG_SEG - 0.05).toFixed(2)}), take in (0, 1] and width above 0.`);   // pass 239
    if ('flaps' in M && !(M.flaps && Array.isArray(M.flaps.slots) && M.flaps.slots.length && M.flaps.slots.every(sl => M.materials[sl] && !('glow' in M.materials[sl]))
      && [M.flaps.hip, M.flaps.knee].every(n => typeof n === 'number' && n > 0 && n <= 0.3)))
      bad('flaps needs slots (textured material slots of the flaps on the thighs) and hip and knee, blend spans in m above 0, up to 0.3.');   // pass 357
    if ('stature' in M && !(M.stature && typeof M.stature === 'object' && Object.keys(M.stature).length && Object.entries(M.stature).every(([k, v]) => ['legs', 'arms', 'shoulders', 'waist', 'head', 'hem', 'neck', 'thighs'].includes(k) && typeof v === 'number' && (k === 'hem' ? v >= 0 && v <= 1 : k === 'neck' ? v >= 0 && v <= 0.3 : v >= 0.7 && v <= 1.6))) || M.gait === 'four' && M.stature)
      bad('stature maps legs, arms, shoulders, waist, thighs and head to a factor from 0.7 to 1.6, hem to 0-1 and neck to 0-0.3 m (not on a four-legged gait).');   // pass 328
    if ('hum' in M && !(M.hum && known(M.hum.bone) && Array.isArray(M.hum.at) && M.hum.at.length === 3 && Number.isInteger(M.hum.color) && M.hum.size > 0))
      bad('hum needs a bone, at [x, y, z], a color and a size above 0.');   // pass 68
    for (const c of M.anim?.cloth || []) if (!known(c.bone)) bad(`anim.cloth names unknown bone "${c.bone}" (a model's own \`bones\` replace the ones it extends).`);
    for (const c of M.anim?.cloth || []) if ('plumb' in c && !(typeof c.plumb === 'number' && c.plumb >= 0 && c.plumb <= 1)) bad('anim.cloth plumb is a share from 0 to 1.');   // pass 143
    for (const h of M.anim?.hang || []) if (!(M.bones && h.bone in M.bones && h.k > 0 && h.damp >= 0 && h.gain >= 0 && (h.level === undefined || (typeof h.level === 'number' && h.level >= 0 && h.level <= 1))))
      bad('anim.hang lists { bone (one of the model bones), k above 0, damp and gain 0 or more, level 0 to 1 if given }.');
    for (const s of M.anim?.spin || []) if (!(M.bones && s.bone in M.bones && ['x', 'y', 'z'].includes(s.axis) && typeof s.speed === 'number' && Number.isFinite(s.speed) && (s.revealMul === undefined || (typeof s.revealMul === 'number' && s.revealMul > 0))))
      bad('anim.spin lists { bone (one of the model bones), axis (x, y or z), speed (rad/s), revealMul? (> 0) }.');
    if ('grip' in M) {   // (pass 53) a two-handed haft on a weapon built in Blender
      const G = M.grip, n = v => typeof v === 'number' && Number.isFinite(v);
      if (!(G && Array.isArray(G.span) && G.span.length === 2 && G.span.every(n) && G.span[0] < G.span[1] && Array.isArray(G.rest) && G.rest.length === 3 && G.rest.every(n) && ['y', 'gap', 'fist'].every(k => !(k in G) || n(G[k])))) bad("grip needs span [from, to] (where the left hand may hold the haft, along it from the fist), rest [pitch, yaw, roll], and optional y (the haft's line off the wrist, in the haft's frame), fist (the fist's middle below the wrist) and gap.");
      else if (('fist' in G && !(G.fist >= 0 && G.fist < 0.2)) || ('gap' in G && !(G.gap >= 0 && G.gap < Math.max(G.span[1], -G.span[0])))) bad('grip.fist must be from 0 to 0.2 and grip.gap at least 0 and less than the far end of span (either side of the fist).');
      if (!M.parts.some(o => o.weapon)) bad('grip needs a weapon built into the figure (weapon: true parts).');
      if ('held' in G && typeof G.held !== 'boolean') bad('grip.held must be true or false (true: the left hand holds the haft at rest too).');   // pass 314
      if (!(M.posture && M.posture.elbowR && M.posture.elbowL)) bad('grip needs posture.elbowR and posture.elbowL (Rig.holdHaft turns the forearms from them every frame).');
    }
    if (M.eyes && 'flare' in M.eyes && !(typeof M.eyes.flare === 'number' && M.eyes.flare > 0 && M.eyes.flare <= 3 && (M.eyes.halo ?? 0.45) > 0)) bad('eyes.flare (how much their halo grows in a wind-up) must be a number above 0, up to 3, on eyes with a halo.');   // pass 303
    if (M.eyes && 'halo' in M.eyes && !(typeof M.eyes.halo === 'number' && M.eyes.halo >= 0 && M.eyes.halo <= 1)) bad('eyes.halo (the glow round the eyes) must be an opacity from 0 to 1.');
    if ('guardArm' in M && !(M.guardArm && typeof M.guardArm === 'object' && Object.keys(M.guardArm).length > 0 && Object.entries(M.guardArm).every(([b, v]) => ['armL', 'elbowL'].includes(b) && Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number' && Math.abs(x) <= Math.PI)))) bad('guardArm sets armL and/or elbowL to [x, y, z] (rad) while the shield is up.');   // (pass 55)
    if ('tells' in M && !(M.tells && typeof M.tells === 'object' && Object.entries(M.tells).every(([n, T]) => n !== 'shield' && T && known(T.bone) && Array.isArray(T.at) && T.at.length === 3 && T.at.every(Number.isFinite) && (!('size' in T) || (typeof T.size === 'number' && T.size >= 0.2 && T.size <= 2))))) bad('tells is { <name>: { bone, at: [x, y, z], size? (0.2 to 2) } }: where on which bone a hit with `tell: <name>` shows its wind-up halo, and how big against the usual (a shield is shieldTell).');   // (pass 72; size pass 77)
    if ('shieldTell' in M && !(M.shieldTell && known(M.shieldTell.bone) && Array.isArray(M.shieldTell.at) && M.shieldTell.at.length === 3 && M.shieldTell.at.every(Number.isFinite))) bad('shieldTell is { bone, at: [x, y, z] }: where on which bone the shield\'s wind-up halo shows.');   // (pass 55)
    if ('weaponRest' in M && !(typeof M.weaponRest === 'number' && M.weaponRest >= -1.6 && M.weaponRest <= 1.6)) bad('weaponRest must be an angle from -1.6 to 1.6.');   // (pass 48) below -0.5 a long haft stands upright, like a crook
    if (M.weapon) {
      if (!(M.weapon.use in KIT_WEAPONS)) bad(`unknown weapon "${M.weapon.use}".`);
      for (const slot of Object.values(M.weapon.slots)) if (!(slot in M.materials)) bad(`weapon uses unknown material slot "${slot}".`);
      if ('size' in M.weapon && !(typeof M.weapon.size === 'number' && M.weapon.size > 0.2 && M.weapon.size <= 3)) bad('weapon size must be a number above 0.2, up to 3.');
      if ('rest' in M.weapon && !(typeof M.weapon.rest === 'number' && M.weapon.rest >= -0.5 && M.weapon.rest <= 1.6)) bad('weapon rest must be an angle from -0.5 to 1.6.');
    }
    for (const [k, v] of Object.entries(M.materials)) if (!('glow' in v) && !(v.tex in late.TEXLIB.defs)) bad(`material "${k}" uses unknown texture "${v.tex}".`);
    for (const [k, v] of Object.entries(M.materials)) if ('burn' in v && !(v.burn === true && 'glow' in v)) bad(`material "${k}": burn must be true, on a glow slot.`);
    if ('marks' in M && !(Array.isArray(M.marks) && M.marks.length > 0 && M.marks.every(sl => M.materials[sl] && 'glow' in M.materials[sl] && !M.materials[sl].burn && !M.materials[sl].storm && M.parts.some(o => o.slot === sl))))
      bad('marks lists glow slots of the figure (not burn or storm), one lit for each attack the boss has learned (see an attack `learns`).');   // (pass 77)
    for (const [k, v] of Object.entries(M.materials)) if ('storm' in v && !(v.storm === true && 'glow' in v && !v.burn)) bad(`material "${k}": storm must be true, on a glow slot that does not burn.`);
    for (const [k, v] of Object.entries(M.materials)) if ('rim' in v && !(typeof v.rim === 'number' && v.rim >= 0 && v.rim <= 2)) bad(`material "${k}": rim must be a number from 0 to 2.`);
    for (const [k, v] of Object.entries(M.materials)) if ('value' in v && !(typeof v.value === 'number' && v.value >= 0.2 && v.value <= 1.5 && !('glow' in v))) bad(`material "${k}": value must be a number from 0.2 to 1.5 (not on a glow).`);   // (pass 324)
    for (const [k, v] of Object.entries(M.materials)) if ('lift' in v && !(typeof v.lift === 'number' && v.lift > 0 && v.lift <= 1 && !('glow' in v))) bad(`material "${k}": lift must be a number above 0, at most 1 (not on a glow).`);
    if ('bladeWidth' in M && !(typeof M.bladeWidth === 'number' && M.bladeWidth >= 1 && M.bladeWidth <= 3)) bad('bladeWidth (the blade drawn broader across, its length kept) must be a number from 1 to 3.');   // (pass 425)
    if ('weaponGlow' in M && !(Number.isInteger(M.weaponGlow) && M.weaponGlow >= 0 && M.weaponGlow <= 0xffffff)) bad('weaponGlow (the blade own light) must be a colour, 0x000000 to 0xffffff.');
    if ('ink' in M && !(M.ink && typeof M.ink.width === 'number' && M.ink.width > 0 && M.ink.width <= 0.05 && Array.isArray(M.ink.slots) && M.ink.slots.length
      && M.ink.slots.every(sl => M.materials[sl] && !('glow' in M.materials[sl])) && (!('color' in M.ink) || (Number.isInteger(M.ink.color) && M.ink.color >= 0 && M.ink.color <= 0xffffff))))
      bad('ink (the figure\'s own ink line) needs a width in m above 0, up to 0.05, and slots: textured material slots of the figure.');   // (pass 324)
    if ('rim' in M && !(typeof M.rim === 'number' && M.rim >= 0 && M.rim <= 3)) bad(`rim (the figure's rim light, times each slot's) must be a number from 0 to 3.`);   // (pass 206)
    if ('front' in M && !(typeof M.front === 'number' && M.front >= 0 && M.front <= 3)) bad(`front (how much of the level's front light, atmosphere.front, the figure takes) must be a number from 0 to 3.`);   // (pass 342)
    if ('rimColor' in M && !(Number.isInteger(M.rimColor) && M.rimColor >= 0 && M.rimColor <= 0xffffff)) bad('rimColor (the figure own rim colour, in place of the level one) must be a colour, 0x000000 to 0xffffff.');   // (pass 353)
    for (const [k, v] of Object.entries(M.materials)) if ('steel' in v && !(v.steel === true && !('glow' in v))) bad(`material "${k}": steel must be true, on a textured slot.`);   // (pass 121)
  }

  function buildModelRig(rig, id, variant) {
    const M = resolveVariant(id, variant);
    checkModel(id, M);
    const built = modelParts(id, variant), rim = M.rim ?? 1, front = M.front ?? 0, rimColor = M.rimColor ?? null, P = M.proportions;
    // This body holds its cache entry until Rig.dispose hands it back (KIT.release).
    built.users++; rig.modelEntry = built;
    rig.dissolve = { value: 0 }; rig.see = { value: 1 };   // (pass 348) the halftone a foe between camera and player is drawn as (seeThrough)   // death: the body breaks up into ash (see addDissolve)
    // Materials: cloned per rig (own flash and fade), sharing the cached textures.
    const mats = {}, weaponMats = {};
    rig.bodyMats = []; rig.mats = []; rig.glows = []; rig.fadeMats = [];
    const makeMat = (spec, blend = false) => {
      let m;
      if ('glow' in spec) m = new THREE.MeshBasicMaterial({ color: new THREE.Color(spec.glow).multiplyScalar(1.6), transparent: true, side: spec.double ? THREE.DoubleSide : THREE.FrontSide });   // (pass 405) `double`: an unlit lining seen from inside (the Bell Warden's black bell mouth)
      else {
        m = late.TEXLIB.material(spec.tex, { tint: spec.tint, decay: spec.decay, size: texSize(spec) }).clone();
        m.side = spec.double ? THREE.DoubleSide : THREE.FrontSide; addDissolve(m, rim * (spec.rim ?? 1), rig.dissolve, front, rimColor); seeThrough(m, rig.see);   // `rim`: a broad sheet seen edge-on would take the whole rim light
        if (typeof late.styleLab !== 'undefined' && late.styleLab.def && late.styleLab.def.body) m.defines = { ...m.defines, ART_BODY: '' };   // (pass 118) the style's body bands (js/style-lab.js)
        if (spec.steel && typeof late.styleLab !== 'undefined' && late.styleLab.def && late.styleLab.def.steel) m.defines = { ...m.defines, ART_STEEL: '' };   // (pass 121) a blade's steel bands and glint
      }
      // (pass 324) `value`: the slot's colour times this, a value step that keeps the texture's hue (a tint gives the
      // hue only, the texture the value), so a figure parts from the ground it stands on
      if (spec.value && m.color) m.color.multiplyScalar(spec.value);
      if (!built.soft && !blend) rigidSkinning(m);   // (pass 118) a model with `softJoints` blends two bones at its joints: full skinning; (pass 357) so do `flaps` slots
      rig.mats.push(m);
      if ('glow' in spec) rig.fadeMats.push(m);   // eyes are plain materials: they fade instead of dissolving
      return m;
    };
    const usedSlots = new Set(built.parts.map(p => p.slot));
    if (M.eyes) usedSlots.add('eye');
    for (const [slot, spec] of Object.entries(M.materials)) {
      if (!usedSlots.has(slot)) continue;   // unused inherited slots need no textures or material clones
      mats[slot] = makeMat(spec, !!(M.flaps && M.flaps.slots.includes(slot)));
      // (pass 253) `lift` 0-1: a piece of kit lit by its own colours that much, so it reads in any light (the young
      // pirate's white pot-lid went grey-brown in the warm arenas); it keeps its own light, so it takes no hit tint
      if (spec.lift) { mats[slot].emissive.setScalar(spec.lift); mats[slot].emissiveMap = mats[slot].map; }
      else if (!('glow' in spec)) rig.bodyMats.push(mats[slot]);   // hit tint: the body, never the weapon
      if (!('glow' in spec) && !spec.lift && mats[slot].map && typeof late.styleLab !== 'undefined' && late.styleLab.def && late.styleLab.def.tintFromSkin) skinTint(mats[slot]);
    }
    // The weapon's own copies of its slots' materials (see modelParts).
    const bakedWeapon = M.parts.filter(o => o.weapon).map(o => o.slot);   // a weapon built in Blender (`weapon: true` parts)
    for (const slot of new Set([...(M.weapon ? Object.values(M.weapon.slots) : []), ...bakedWeapon])) weaponMats[slot] = makeMat(M.materials[slot]);
    // (pass 113) a model's `edgeTell`: the wind-up colours only that slot (the blade's edge), not the haft in his hands
    const mainSlot = M.edgeTell ? M.edgeTell.slot : M.weapon ? M.weapon.slots.blade ?? Object.values(M.weapon.slots)[0] : bakedWeapon[0];
    rig.weaponMat = mainSlot ? weaponMats[mainSlot] : new THREE.MeshStandardMaterial();
    if (!mainSlot) rig.mats.push(rig.weaponMat);
    rig.weaponBase = new THREE.Color(0xffffff);
    if (M.bladeWidth) rig.bladeWidth = M.bladeWidth;   // (pass 425) drawn by js/player-pose.js (the sheath's scale)
    if (M.weaponGlow) rig.weaponGlow = new THREE.Color(M.weaponGlow);   // (pass 253) a blade that keeps a little light of its own, so it never reads black from behind (js/rig.js setFlash)
    // Bones (THREE.Bone, one skeleton per body) and the shared skinned geometry: one mesh per material.
    rig.root = new THREE.Group();
    rig.bones = {}; const list = [];
    for (const b of built.spec) {
      const bone = new THREE.Bone(); bone.position.set(...b.at);
      (b.parent ? rig.bones[b.parent] : rig.root).add(bone); rig.bones[b.name] = bone; list.push(bone);
    }
    for (const n of ['tip', 'spin', 'chest', 'neck', 'head', 'legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowL', 'elbowR', 'weapon']) rig[n] = rig.bones[n];
    rig.root.updateMatrixWorld(true);
    rig.skeleton = new THREE.Skeleton(list);
    // (pass 328) a stature's hips and legs (Rig.reset, crouch, kneel), and its head's size: the bone's scale, set once
    // the skeleton's rest is taken, so the head's mesh, eyes and halos grow about the neck
    if (built.stature) { rig.hipY = built.stature.hipY; rig.legSeg = built.stature.legSeg; if (built.stature.head !== 1) rig.head.scale.setScalar(built.stature.head); }
    for (const p of built.parts) {
      const mesh = new THREE.SkinnedMesh(p.geo, (p.weapon ? weaponMats : mats)[p.slot]);
      rig.root.add(mesh); mesh.bind(rig.skeleton, new THREE.Matrix4());
      mesh.boundingSphere = p.geo.boundingSphere;
      if (!p.weapon) (rig.slotMeshes || (rig.slotMeshes = {}))[p.slot] = mesh;
      else {
        (rig.weaponMeshes || (rig.weaponMeshes = [])).push(mesh);   // hidden by a phase's `conceal: ['weapon']` (js/flame.js)
        (rig.weaponSlotMeshes || (rig.weaponSlotMeshes = {}))[p.slot] = mesh;   // a hidden weapon slot, shown by a `reveal` (v7.62.0)
      }
      if (M.hidden && M.hidden.includes(p.slot)) mesh.visible = false;   // shown later by the boss (js/flame.js, a phase's `reveal`)
      if (!p.weapon && M.materials[p.slot]?.burn) { mesh.visible = false; (rig.burnMeshes || (rig.burnMeshes = [])).push(mesh); }   // (v7.47.0) drawn only while the boss burns (js/finale.js)
      if (M.materials[p.slot]?.storm) { mesh.visible = false; (rig.stormMeshes || (rig.stormMeshes = [])).push(mesh); }   // (pass 48) drawn only in a `storm` phase (js/storm-rend.js)
      const mark = M.marks ? M.marks.indexOf(p.slot) : -1;   // (pass 77) one lit per attack the boss has learned (js/finale.js)
      if (mark >= 0) { mesh.visible = false; const L = rig.markMeshes || (rig.markMeshes = M.marks.map(() => [])); L[mark].push(mesh); }
    }
    // (pass 324, opt-in) `ink`: the figure's own ink line, heavier than the screen's, round the slots it names: a shell of
    // their back faces pushed `width` m out along the normals, flat ink, so the figure parts from the ground behind it
    // in any light (the young pirate's brown coat sank into Corvel's decks and flagstones). Gone as the body dissolves.
    if (M.ink) {
      const ink = new THREE.MeshBasicMaterial({ color: M.ink.color ?? 0x0b0806, side: THREE.BackSide, fog: true }), width = { value: M.ink.width };
      ink.onBeforeCompile = sh => {
        sh.uniforms.uInkWidth = width; sh.uniforms.uDissolve = rig.dissolve;
        sh.vertexShader = 'uniform float uInkWidth;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * uInkWidth;');
        sh.fragmentShader = 'uniform float uDissolve;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (uDissolve > 0.001) discard;');
      };
      ink.customProgramCacheKey = () => 'figureInk';
      if (!built.soft && !M.flaps) rigidSkinning(ink);   // (pass 357) a flap's blended weights need full skinning
      rig.mats.push(ink); rig.inkMeshes = [];
      for (const p of built.parts) {
        if (p.weapon || !M.ink.slots.includes(p.slot) || !rig.slotMeshes[p.slot]?.visible) continue;
        const mesh = new THREE.SkinnedMesh(p.geo, ink);
        rig.root.add(mesh); mesh.bind(rig.skeleton, new THREE.Matrix4());
        mesh.boundingSphere = p.geo.boundingSphere; mesh.castShadow = false; mesh.receiveShadow = false;
        mesh.renderOrder = 2; mesh.userData.ink = true;   // with the body, after js/player-xray.js's twins, which skip it
        rig.inkMeshes.push(mesh);
      }
    }
    // Eyes: tiny emissive points plus a faint halo that reads through fog.
    rig.eyeFlare = null;
    // (pass 328) a light on a forearm (a palm's tell) stays on the hand of a stature's longer forearm
    const onFore = (bone, o) => { if (built.stature && /^elbow[LR]$/.test(bone)) o.position.y *= built.stature.arms; };
    if (M.eyes) {
      const E = M.eyes, em = mats.eye, eg = built.eyeGeo || (built.eyeGeo = sphere(E.size, 5, 3));   // one per model, freed with it
      eg.userData.shared = true;
      for (const s of [-1, 1]) { const e = new THREE.Mesh(eg, em); e.position.set(s * E.spread, E.at[1], E.at[2]); rig.head.add(e); }
      const ho = E.halo ?? 0.45;   // (pass 53) eyes.halo: 0 for a face that has to read as a face, not a lamp
      if (ho > 0) {
        const halo = late.glowSprite(E.color, 1.2, 0.22, ho, 0.6); halo.position.set(0, E.at[1], E.at[2] + 0.02); rig.head.add(halo);
        rig.glows.push({ mat: halo.material, base: ho });
        if (E.flare) rig.eyeFlare = { sprite: halo, base: ho, k: E.flare, s: halo.scale.x };   // (pass 303, opt-in) the halo flares in his wind-ups (Rig.setWarning)
      }
    }
    if (M.embers) rig.embers = late.addWeaponEmbers(rig.weapon, M.embers);   // glow at the weapon head / along its edge
    for (const H of M.halos || []) {   // (v7.58.0, opt-in) a soft light round a lit thing the body carries (a lantern)
      const s = late.glowSprite(H.color, 1.2, H.size, H.opacity, 0.6); s.position.set(...H.at); onFore(H.bone, s); rig.bones[H.bone].add(s);
      rig.glows.push({ mat: s.material, base: H.opacity });
    }
    if (M.hum) {   // (pass 68, opt-in) a glow that swells with the boss's resonance (Enemy.pose sets its opacity); dark at rest
      const s = late.glowSprite(M.hum.color, 1.4, M.hum.size, 0, 0.6); s.position.set(...M.hum.at); onFore(M.hum.bone, s); rig.bones[M.hum.bone].add(s); rig.hum = s.material;
    }
    if (M.breathFrom) rig.breathFrom = rig.bones[M.breathFrom];   // (v7.58.0, opt-in) where a `breath` attack's fire comes from
    rig.fit = M.fit ?? 1;
    if (M.guardArm) rig.guardArm = M.guardArm;   // (pass 55, opt-in) how the shield arm is held while it guards (Enemy.pose)
    if (M.weaponRest != null) rig.weaponRest = M.weaponRest;   // (pass 42, opt-in) the same for a weapon baked into the figure
    if (M.weapon && M.weapon.rest != null) rig.weaponRest = M.weapon.rest;   // (v7.43.0, opt-in) the angle a resting weapon hangs at
    rig.rest = Object.entries(M.posture || {}).map(([b, r]) => [rig.bones[b], r]);
    // (pass 456, Aleix: "weird spin instead of normal animations", Mosshorn's mushroom and crab, Hook Rock's foes) Rig.reset
    // sets the old rig's bones; a model's chest and elbows were set only through its posture, so a figure whose posture
    // left one out kept every frame's key poses, turn lag and walk twist added on top of the last: the chest wound up
    // turn after turn and the whole body tumbled. Every pose bone starts each frame from its rest, named or not.
    for (const b of RESET_TOO) if (rig.bones[b] && !(b in (M.posture || {}))) rig.rest.push([rig.bones[b], [0, 0, 0]]);
    rig.armLRest = M.holdArmL ? M.posture.armL[0] : null;   // (pass 243, opt-in) a raised left arm the walk keeps (Rig.walk)
    rig.foreRest = M.gait === 'four' ? [M.posture.armL[0], M.posture.armR[0]] : null;   // (pass 257, opt-in) forelegs the walk swings about their stance
    if (M.grip) { rig.grip = { y: -0.045, gap: 0.2, fist: 0.06, ...M.grip }; rig.gripWrist = rig.weapon.position.clone(); rig.haftNow = [...M.grip.rest]; rig.gripW = M.grip.held ? 1 : 0; rig.gripZ = 0; rig.haftW = 1; }   // (pass 53, opt-in) a two-handed haft: Rig.holdHaft
    if (M.weaponFloor) rig.weaponFloor = M.weaponFloor;   // (pass 239, opt-in) Rig.keepOffFloor
    rig.warnGlow = late.makeWarnGlow(); rig.weapon.add(rig.warnGlow);
    // (pass 55, opt-in) the wind-up halo on the shield, for hits whose blow is the shield's (`tell: 'shield'`); (pass 72) on
    // any named part of the figure (`tells`: a claw, a foot), for hits whose blow is that part's (`tell: '<name>'`)
    rig.shieldGlow = null; rig.tellGlows = null;
    for (const [n, T] of Object.entries({ ...(M.tells || {}), ...(M.shieldTell ? { shield: M.shieldTell } : {}) })) {
      const g = late.makeWarnGlow(); rig.bones[T.bone].add(g); g.position.set(...T.at); onFore(T.bone, g);
      if (T.size) g.scale.multiplyScalar(T.size);   // (pass 77) a big figure's halo kept to the claw, not the whole body
      g.userData.size = T.size || 1;
      (rig.tellGlows || (rig.tellGlows = {}))[n] = g;
    }
    if (rig.tellGlows && rig.tellGlows.shield) rig.shieldGlow = rig.tellGlows.shield;
    rig.tellsGrow = !!(M.tellsGrow && rig.tellGlows);   // (pass 133, opt-in) a heavy grows the halo on its claw, hoof or antlers instead of warming the body
    // A glint of light that flashes along the weapon as a strike begins (driven by the animator): at the far end of the
    // weapon's own geometry, so every weapon gets one without data.
    const box = built.weaponBox;
    if (box) {
      const len = box.max.z - box.min.z, sprite = late.glowSprite(0xfff2d0, 2.0, 0.5 + 0.18 * len, 0, null);
      sprite.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.min.z + len * 0.78); sprite.visible = false;
      rig.weapon.add(sprite); rig.glint = { sprite, size: 0.5 + 0.18 * len };
      // The blade's line in the weapon's own space, hilt (z0) to tip (z1): Keen Edge's glint runs along it (js/ability-touch.js).
      rig.blade = { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2, z0: box.min.z, z1: box.max.z };
    } else if (M.hidden && built.parts.some(p => p.weapon)) {   // (v7.62.0) a weapon still hidden: the fist glints
      const sprite = late.glowSprite(0xfff2d0, 2.0, 0.5, 0, null); sprite.position.set(0, -0.05, 0.05); sprite.visible = false;
      rig.weapon.add(sprite); rig.glint = { sprite, size: 0.5 };
    }
    // (pass 113, opt-in) `edgeTell`: the wind-up halo small, on the blade's edge, not over the hands and haft; and no
    // whole-body heavy tint (Enemy.pose): nothing covers the boss's pose during a wind-up (VISION; docs/bosses/system.md).
    rig.edgeTell = null;
    const eBox = M.edgeTell && (box || built.wholeBox);   // (pass 139) a weapon hidden until a phase's reveal: its tell waits on its edge
    if (eBox) {
      const T = M.edgeTell, len = eBox.max.z - eBox.min.z;
      rig.warnGlow.position.set((eBox.min.x + eBox.max.x) / 2, (eBox.min.y + eBox.max.y) / 2, eBox.min.z + len * T.along);
      rig.warnGlow.scale.setScalar(T.size); rig.edgeTell = { size: T.size, slot: T.slot };
    }
    if (M.aura) {   // a faint aura marks a stronger variant
      const a = late.glowSprite(M.aura.color, 1.0, M.aura.size, M.aura.opacity, 0.7); a.position.set(0, 0.25, 0); rig.chest.add(a);
      rig.aura = { sprite: a, base: M.aura.opacity };
    }
    if (M.anim) rig.anim = new late.ModelAnimator(rig, M.anim);
    rig.modelInfo = { id, variant: variant ?? null, tris: built.tris, meshes: built.meshes };
  }

  // Prepare the player while menus are up. The selected level's complete cast is built before gameplay;
  // unselected models never compete with starting it. No geometry or texture streaming during play.
  let prewarmGeneration = 0;
  function prewarm() {
    const generation = ++prewarmGeneration;   // a new quality replaces pending work for the old detail
    const jobs = [];
    const ids = [PLAYER_DEF.look.model];
    for (const id of ids) {
      jobs.push(() => {
        const M = resolve(id), built = modelParts(id), slots = new Set(built.parts.map(p => p.slot));
        for (const slot of slots) {
          const spec = M.materials[slot];
          if (!spec.tex) continue;
          const opts = { tint: spec.tint, decay: spec.decay, size: texSize(spec) };
          if (!late.TEXLIB.prefetch(spec.tex, opts)) late.TEXLIB.get(spec.tex, opts);
        }
      });
    }
    const step = () => {
      if (generation !== prewarmGeneration || !jobs.length) return;
      if (typeof late.Game !== 'undefined' && late.Game.mode === 'play') { setTimeout(step, 1500); return; }
      try { jobs.shift()(); } catch (e) { console.warn('prewarm:', e); }
      if (typeof requestIdleCallback === 'function') requestIdleCallback(step, { timeout: 400 }); else setTimeout(step, 40);   // only between frames
    };
    setTimeout(step, 800);
  }

  // Detail of models built from now on: geo/tex multipliers and explicit anatomy. Omitted anatomy retains the old API.
  // opts.prewarm (default true): bake the new detail in the background; opts.evict (default true): drop unused entries of
  // other details now. A temporary detail (the Auto benchmark's trial presets) passes both false: the pending prewarm
  // carries on and nothing current is dropped; what it built goes when its trial rigs are disposed (release).
  const setDetail = (d, { prewarm: warm = true, evict: drop = true } = {}) => {
    const was = JSON.stringify(detail);
    detail = { geo: d.geo ?? 1, tex: d.tex ?? 1, anatomy: d.anatomy };
    if (JSON.stringify(detail) === was) return;
    if (drop) evictStale();
    if (warm) prewarm();
  };
  // The geometry helpers, for parts defined outside the kit (js/kit-premium.js).
  const helpers = { xf, uvScale, hash3, roughen, deform, lathe, limb, shape, plate, sphere, tube, texMeters: MS.texMeters };
  return { buildModelRig, modelParts, resolve, resolveVariant, prewarm, setDetail, evictStale, release, detail: () => detail, parts: KIT_PARTS, weapons: KIT_WEAPONS, cache: modelCache, helpers };
})();
const buildModelRig = KIT.buildModelRig;

late.register({ get DISSOLVE_NOISE() { return DISSOLVE_NOISE; }, get addDissolve() { return addDissolve; }, set addDissolve(v) { addDissolve = v; }, get skinTint() { return skinTint; }, set skinTint(v) { skinTint = v; }, get seeThrough() { return seeThrough; }, set seeThrough(v) { seeThrough = v; }, get rigidSkinning() { return rigidSkinning; }, set rigidSkinning(v) { rigidSkinning = v; }, get RESET_TOO() { return RESET_TOO; }, get KIT_GEO() { return KIT_GEO; }, get KIT() { return KIT; }, get buildModelRig() { return buildModelRig; } });
export { DISSOLVE_NOISE, addDissolve, skinTint, seeThrough, rigidSkinning, RESET_TOO, KIT_GEO, KIT, buildModelRig };

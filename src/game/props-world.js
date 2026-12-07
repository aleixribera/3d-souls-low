// Moved from js/props-world.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { scene } from './scene.js';
import { COLOR_OUT, reducedMotion, seeded, strSeed } from './visuals.js';
import { PROP_LOOKS, buildHouse } from './town.js';
import { late } from './late.js';
// ============================================================================
// The pirate world's props, by id (PLAN S2b): one look per id in PROP_LOOKS (js/town.js), built by `propModel(id)`.
// ============================================================================
// Whatever draws a prop asks for it by id: the menus' scenes (js/data/menu-scenes.js, js/lobby-scene.js), the arena
// kit's barrels (js/arena-kit-view.js) and a room level's props. So a new model for an id (a Blender barrel, S4's ship)
// replaces this look everywhere at once, with no work on the menus (Aleix: "a new player model or a new barrel model
// instantly works in the menu without the agent needing to do anything").
// Pass 228: in the game's look, Bright and Bold (VISION; docs/style/board-1-boardc.jpg): the board's flat cel sea with
// its shallows and foam, its lofted ship, plank pier, far islands and clouds (tools/style-boards/harbour-dress.js, its
// colours tools/style-boards/directions.cjs `boardc`), and the town's own half-timbered houses (js/town.js). Each builds
// in its own space: x across, z forward (a ship's bow), y up from the floor it stands on (a ship's deck, a dock's
// planks). `P` is the piece placing it (its options).
// Shared geometry and materials (`userData.shared`): a stage that goes takes none of them with it. Plain colours, one
// material each, so the stage's merge (visuals mergeStatic) draws each colour of the whole scene in one call.
const propModel = (id, P = {}) => { const g = new THREE.Group(); PROP_LOOKS[id](g, P); g.userData.prop = id; return g; };
// Bright and Bold's colours for the props (tools/style-boards/directions.cjs `boardc`).
const PROP_COLORS = {
  plank: [0x9a6a40, 0x8a5c36, 0x9a6a40, 0xa8764a], gap: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, coil: 0xc8a870,
  hull: 0x5a3220, bulwark: 0x9a3a26, wale: 0xc83a2a, castle: 0x6a3e26, rail: 0xc8a060, port: 0x2a1c14, window: 0xf2c45a, mast: 0x6a4428,
  rope: 0x3a2a1c, sail: 0xf4ecd8, stripe: 0xc83a2a, flag: 0x2a5ab0,
  sea: { shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff },
  land: 0x3e7a52, top: 0x6aa86a, sand: 0xf2d68a, trunk: 0x8a6440, leaf: 0x3f9a3a,
  crate: 0xb5834c, crateEdge: 0x6b4a2c, quay: 0x8a8070, wall: 0xd6cab4,
  town: { plaster: [0xf4ecd8, 0xf2c45a, 0xec9478, 0xa6d49c, 0x7ab8e0], roof: [0xd0402a, 0x2a5aa8, 0xe07a2a, 0x2a9090],
          timber: [0x4a2a18, 0x2a2420, 0x5a3420], patterns: ['ends', 'cross', 'rail'], oriels: 0.3, dormers: 0.4 },
};
(() => {
  const C = PROP_COLORS, mats = new Map(), geos = new Map();
  let shipPlanks = null;
  const mat = (color, extra) => {   // plain and unweathered: flat cel colour
    const key = color + JSON.stringify(extra || {});
    if (!mats.has(key)) { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra }); m.userData.weathered = 'none'; m.userData.shared = true; mats.set(key, m); }
    return mats.get(key);
  };
  const geo = (key, make) => { if (!geos.has(key)) { const g = make(); g.userData.shared = true; geos.set(key, g); } return geos.get(key); };
  const box = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
  const cyl = n => geo(`cyl${n}`, () => new THREE.CylinderGeometry(1, 1, 1, n));
  const cone = n => geo(`cone${n}`, () => new THREE.ConeGeometry(1, 1, n));
  const put = (g, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };
  // A rod from point a to point b, radius r.
  const rod = (g, a, b, r, material, seg = 6) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(cyl(seg), material);
    m.scale.set(r, A.distanceTo(B), r); m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); g.add(m); return m;
  };

  // ---- the ship's hull (the board's loft) ---------------------------------------------------------------------------
  // Half the beam at t (0 the stern, 1 the bow): full amidships, rounding into the bow over its last 38%.
  const halfBeam = (t, beam) => { const b = beam / 2; return t > 0.62 ? b * Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2)) : b * (0.86 + 0.14 * Math.sin(t / 0.62 * Math.PI / 2)); };
  // A lofted hull, stern at +z and bow at -z, `len` long and `beam` wide, `depth` from the gunwale (y 0 amidships,
  // rising by `sheer` at both ends) to the keel. One indexed grid (smooth normals), the stern closed by a fan.
  function hullGeo(len, beam, depth, sheer) {
    const N = 26, M = 16, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, z = len / 2 - t * len, b = Math.max(halfBeam(t, beam), 0.02), top = sheer * ((2 * t - 1) ** 2), deep = depth * (t > 0.8 ? 1 - (t - 0.8) * 1.6 : 1);
      for (let j = 0; j <= M; j++) { const a = -Math.PI / 2 + j / M * Math.PI; pos.push(Math.sin(a) * b, top - deep * Math.pow(Math.cos(a), 0.55), z); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const c0 = pos.length / 3; pos.push(0, sheer * 0.6 - depth * 0.3, len / 2);
    for (let j = 0; j < M; j++) idx.push(c0, j, j + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // The deck: the hull's outline at y 0, `inset` inside it.
  function deckGeo(len, beam, inset) {
    const shape = new THREE.Shape(), N = 26, zAt = t => len / 2 - t * len;
    for (let i = 0; i <= N; i++) { const t = i / N; shape[i ? 'lineTo' : 'moveTo'](Math.max(halfBeam(t, beam) - inset, 0.01), -zAt(t)); }
    for (let i = N; i >= 0; i--) { const t = i / N; shape.lineTo(-Math.max(halfBeam(t, beam) - inset, 0.01), -zAt(t)); }
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
    return g;
  }
  // A sail bellied forward (toward -z here): `w` x `h`, its foot at y 0.
  const sail = (w, h) => geo(`sail${w}x${h}`, () => {
    const g = new THREE.PlaneGeometry(w, h, 10, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w / 2), v = p.getY(i) / (h / 2); p.setZ(i, -1.1 * (1 - u * u) * (1 - 0.4 * v * v)); p.setX(i, p.getX(i) * (0.88 + 0.12 * (v + 1) / 2)); }
    g.translate(0, h / 2, 0); g.computeVertexNormals(); return g;
  });

  // ---- the sea (the board's cel sea) --------------------------------------------------------------------------------
  // Unlit flat colour, as a cel sea is drawn: shallow, mid and deep bands by distance from what stands in it (a hull's
  // ellipse, a quay's or dock's box, wobbled by noise), foam hugging it and a broken second ring, short crescent wave
  // marks out in the open, fading to the fog's colour far out.
  const SEA_VERT = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const SEA_FRAG = `uniform vec3 uShallow, uMid, uDeep, uFoam, uMark, uHorizon;
uniform vec4 uBoxes[4]; uniform vec4 uHulls[2];
uniform vec2 uFade, uBands; uniform float uMarks, uFoamW, uTime;
varying vec3 vW;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
float sdBox(vec2 p, vec4 b) { vec2 d = abs(p - b.xy) - b.zw; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdHull(vec2 p, vec4 s) { vec2 q = (p - s.xy) / s.zw; return (length(q) - 1.0) * min(s.z, s.w); }
float under(float x, float e) { float w = max(fwidth(x) * 0.75, 1e-4); return 1.0 - smoothstep(e - w, e + w, x); }
void main() {
  vec2 p = vW.xz;
  float d = 1e3;
  for (int i = 0; i < 4; i++) d = min(d, sdBox(p, uBoxes[i]));
  for (int i = 0; i < 2; i++) d = min(d, sdHull(p, uHulls[i]));
  float dd = d + (n2(p * 0.16) - 0.5) * 2.2 + (n2(p * 0.6) - 0.5) * 0.6;
  vec3 c = mix(uDeep, uMid, under(dd, uBands.y));
  c = mix(c, uShallow, under(dd, uBands.x));
  float foam = under(dd - (n2(p * 1.3 + vec2(uTime * 0.15, 0.0)) - 0.5) * 0.5, uFoamW);
  float ring = under(abs(dd - uFoamW * 2.8), uFoamW * 0.32) * under(0.55, n2(p * 0.8 + 3.1));
  vec2 q0 = p + vec2(uTime * 0.25, uTime * 0.1);
  vec2 g = q0 / 5.0, id = floor(g), f = fract(g) - 0.5;
  float keep = under(h21(id), uMarks) * (1.0 - under(dd, uFoamW * 3.2));
  vec2 o = (vec2(h21(id + 7.1), h21(id + 3.3)) - 0.5) * 0.45, q = (f - o) * vec2(1.0, 2.8);
  float mark = under(abs(length(q) - 0.2), 0.04) * step(0.04, q.y) * keep;
  c = mix(c, uMark, mark);
  c = mix(c, uFoam, max(foam, ring));
  c = mix(c, uHorizon, smoothstep(uFade.x, uFade.y, distance(p, cameraPosition.xz)));
  gl_FragColor = vec4(c, 1.0);
  ${COLOR_OUT}
}`;
  const FAR = [1e4, 1e4, 0.1, 0.1];   // an unused slot: nothing there
  // The sea: a disc `size` m across (default 360) at the piece's y. `hulls`: up to 2 ellipses [x, z, half x, half z]
  // and `boxes`: up to 4 boxes [x, z, half x, half z] (in the scene's space) that the shallows and foam hug.
  function sea(g, P) {
    const v4 = a => new THREE.Vector4(...a), S = C.sea, list = (L, n) => Array.from({ length: n }, (_, i) => v4((L || [])[i] || FAR));
    const U = {
      uShallow: { value: new THREE.Color(S.shallow) }, uMid: { value: new THREE.Color(S.mid) }, uDeep: { value: new THREE.Color(S.deep) },
      uFoam: { value: new THREE.Color(S.foam) }, uMark: { value: new THREE.Color(S.mark) }, uHorizon: { value: new THREE.Color(0xbfdcf4) },
      uBoxes: { value: list(P.boxes, 4) }, uHulls: { value: list(P.hulls, 2) },
      uFade: { value: new THREE.Vector2(110, 180) }, uBands: { value: new THREE.Vector2(3.5, 13) },
      uMarks: { value: 0.35 }, uFoamW: { value: 0.55 }, uTime: { value: 0 },
    };
    const m = new THREE.Mesh(geo('seaDisc', () => { const d = new THREE.CircleGeometry(1, 64); d.rotateX(-Math.PI / 2); return d; }),
      new THREE.ShaderMaterial({ uniforms: U, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG }));
    const r = (P.size || 360) / 2; m.scale.set(r, 1, r);
    m.onBeforeRender = () => {   // the horizon is the fog's colour; the foam and marks drift (still with reduced motion)
      if (scene.fog) U.uHorizon.value.copy(scene.fog.color);
      if (!reducedMotion()) U.uTime.value = performance.now() / 1000 % 1000;
    };
    g.add(m);
  }

  // ---- clouds (the board's) -----------------------------------------------------------------------------------------
  // A cloud drawn on a canvas: round white puffs over a flat underside, its shade below. One texture per seed, shared.
  const cloudTex = new Map();
  function cloudMaterial(seed) {
    if (cloudTex.has(seed)) return cloudTex.get(seed);
    const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x2 = cv.getContext('2d');
    let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const n = 7, puffs = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), r = 52 + Math.sin(t * Math.PI) * 58 + rnd() * 18;
      puffs.push([70 + t * (W - 140) + (rnd() - 0.5) * 30, H - 46 - r * 0.8 + (rnd() - 0.5) * 10, r]);
    }
    const shape = (dy = 0) => { x2.beginPath(); for (const [x, y, r] of puffs) { x2.moveTo(x + r, y + dy); x2.arc(x, y + dy, r, 0, Math.PI * 2); }
      x2.rect(puffs[0][0], H - 70 + dy, puffs[n - 1][0] - puffs[0][0], 26); };
    x2.fillStyle = '#d6e4f4'; shape(); x2.fill();
    x2.save(); shape(); x2.clip(); x2.fillStyle = '#ffffff'; shape(-22); x2.fill(); x2.restore();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true });
    m.userData.shared = true; cloudTex.set(seed, m);
    return m;
  }

  Object.assign(PROP_LOOKS, {
    // A barrel, 0.8 m tall and 0.4 m round: the arena kit's orange with two dark bands (CONFIG.arenaKit.view).
    barrel(g) {
      const V = CONFIG.arenaKit.view;
      put(g, cyl(14), mat(V.prop), 0, 0.4, 0, 0.4, 0.8, 0.4);
      for (const y of [0.18, 0.6]) put(g, cyl(14), mat(V.band), 0, y, 0, 0.415, 0.1, 0.415);
    },
    crate(g) {   // a 0.9 m crate, its edges framed
      put(g, box(), mat(C.crate), 0, 0.45, 0, 0.9, 0.9, 0.9);
      for (const [x, z, sx, sz] of [[0, 0.455, 0.92, 0.08], [0, -0.455, 0.92, 0.08], [0.455, 0, 0.08, 0.92], [-0.455, 0, 0.08, 0.92]])
        for (const y of [0.04, 0.86]) put(g, box(), mat(C.crateEdge), x, y, z, sx, 0.08, sz);
    },
    // Your ship, 19 m from stern (z -9) to bow (z +10), its deck at y 0 and its waterline 1.4 m below: the board's
    // lofted hull (gunwale 0.9 m over the deck amidships, a red wale, red inside the bulwarks), planked deck, quarterdeck and helm at the stern,
    // two masts with bellied sails, each with a red band, and a blue flag.
    ship(g) {
      const L = 19.4, B = 6.3, z0 = 0.5, hull = new THREE.Group(); hull.position.set(0, 0, z0); hull.rotation.y = Math.PI; g.add(hull);   // the loft's bow at -z: turned to +z
      put(hull, geo('shipHull', () => hullGeo(L, B, 2.9, 0.6)), mat(C.hull), 0, 0.9, 0);   // outside dark wood; inside (the bulwarks round the deck) painted red
      put(hull, geo('shipHull', () => hullGeo(L, B, 2.9, 0.6)), mat(C.bulwark, { side: THREE.BackSide }), 0, 0.9, 0);
      put(hull, geo('shipWale', () => hullGeo(L * 1.004, B * 1.03, 0.42, 0.6)), mat(C.wale), 0, 0.1, 0);
      put(hull, geo('shipCap', () => hullGeo(L * 1.006, B * 1.04, 0.12, 0.6)), mat(C.rail), 0, 0.96, 0);
      put(hull, geo('shipDeck', () => deckGeo(L, B, 0.12)), mat(C.gap), 0, 0, 0);
      // The planks, 0.5 m wide along the ship, each as long as the deck is there.
      const planks = shipPlanks || (shipPlanks = (() => {
        const list = [];
        for (let x = -B / 2 + 0.3, i = 0; x < B / 2 - 0.3; x += 0.56, i++) {
          let a = 1, b = 0;
          for (let k = 0; k <= 200; k++) { const t = k / 200; if (halfBeam(t, B) - 0.2 > Math.abs(x) + 0.25) { a = Math.min(a, t); b = Math.max(b, t); } }
          if (b <= a) continue;
          const za = L / 2 - a * L, zb = L / 2 - b * L, q = new THREE.BoxGeometry(0.5, 0.05, za - zb); q.translate(x, 0.025, (za + zb) / 2);
          q.userData.tint = i % 4; q.userData.shared = true; list.push(q);
        }
        return list;
      })());
      for (const q of planks) put(hull, q, mat(C.plank[q.userData.tint]), 0, 0, 0);
      for (let z = -6; z <= 6; z += 3) for (const sx of [-1, 1]) put(hull, box(), mat(C.port), sx * (halfBeam((L / 2 - z) / L, B) + 0.01), -0.7, z, 0.08, 0.5, 0.7);   // gun ports
      // The quarterdeck at the stern, the helm on it, its rail; windows across its front.
      put(g, box(), mat(C.castle), 0, 0.7, -6.1, 5.0, 1.4, 5.8);
      put(g, box(), mat(C.plank[3]), 0, 1.41, -6.1, 4.8, 0.03, 5.6);
      put(g, box(), mat(C.rail), 0, 1.95, -3.25, 5.0, 0.1, 0.18);
      for (let x = -2.3; x <= 2.31; x += 0.575) put(g, box(), mat(C.rail), x, 1.68, -3.25, 0.1, 0.5, 0.1);
      for (const x of [-1.5, 1.5]) put(g, box(), mat(C.window), x, 0.75, -3.19, 0.8, 0.5, 0.04);
      const helm = new THREE.Group(); helm.position.set(0, 2.5, -4.4); g.add(helm);
      put(helm, geo('wheel', () => new THREE.TorusGeometry(0.55, 0.06, 6, 16)), mat(C.rail), 0, 0, 0);
      for (let k = 0; k < 4; k++) put(helm, box(), mat(C.mast), 0, 0, 0, 1.4, 0.07, 0.07, 0, 0, k * Math.PI / 4);
      put(g, box(), mat(C.mast), 0, 1.95, -4.45, 0.25, 1.1, 0.2);
      // The masts, each with a yard and a bellied sail with a red band, stays to the rails, a flag at the main.
      for (const [z, h, w] of [[1, 15, 8.5], [-3.6, 12, 6.5]]) {
        put(g, cyl(10), mat(C.mast), 0, h / 2, z, 0.26, h, 0.26);
        for (const y of [h - 4.6, 3.9]) put(g, cyl(8), mat(C.mast), 0, y, z + 0.3, 0.12, w + 0.6, 0.12, 0, 0, Math.PI / 2);
        put(g, sail(w, h - 8.5), mat(C.sail, { side: THREE.DoubleSide }), 0, 3.95, z + 0.45);
        put(g, sail(w * 1.005, 1.1), mat(C.stripe, { side: THREE.DoubleSide }), 0, 3.95 + (h - 8.5) * 0.55, z + 0.38);
        for (const s of [1, -1]) rod(g, [0, h - 0.4, z], [s * 2.9, 0.95, z - 0.6], 0.03, mat(C.rope), 4);
      }
      const flag = put(g, geo('flag', () => { const f = new THREE.PlaneGeometry(2.2, 1.3, 6, 1), F = f.attributes.position;
        for (let i = 0; i < F.count; i++) F.setZ(i, Math.sin(F.getX(i) * 1.6) * 0.16); f.translate(1.1, 0, 0); f.computeVertexNormals(); return f; }),
        mat(C.flag, { side: THREE.DoubleSide }), 0, 15.6, 1, 1, 1, 1, 0, -Math.PI / 2, 0);
      flag.userData.flag = true;
      rod(g, [0, 1.6, 10.2], [0, 3.6, 14.2], 0.15, mat(C.mast), 8);   // the bowsprit
      rod(g, [0, 3.6, 14.2], [0, 15, 1], 0.03, mat(C.rope), 4);
    },
    // A dock 4 m wide and `length` m long (default 18), its planks at y 0 (the board's pier): planks in four tints over a
    // dark board that shows in the gaps, piles down into the sea, edge beams, bollards and a coil of rope.
    dock(g, P) {
      const L = P.length || 18, h = L / 2;
      put(g, box(), mat(C.gap), 0, -0.04, 0, 4, 0.07, L);
      for (let x = -1.72, i = 0; x < 1.8; x += 0.56, i++) put(g, box(), mat(C.plank[i % 4]), x, 0.0, 0, 0.5, 0.07, L - 0.04);
      for (let z = -h + 0.4; z <= h - 0.4; z += 2.86) for (const x of [-1.85, 1.85]) put(g, cyl(8), mat(C.pile), x, -1.35, z, 0.22, 2.6, 0.22);
      for (const x of [-1.9, 1.9]) put(g, box(), mat(C.beam), x, -0.3, 0, 0.26, 0.42, L);
      for (const [x, z] of [[-1.6, h - 13], [1.6, h - 0.6]]) { put(g, cyl(10), mat(C.bollard), x, 0.42, z, 0.22, 0.84, 0.22); put(g, cyl(10), mat(C.bollard), x, 0.88, z, 0.28, 0.08, 0.28); }
      put(g, geo('coil', () => new THREE.TorusGeometry(0.42, 0.12, 6, 14)), mat(C.coil), 1.2, 0.12, h - 15.4, 1, 1, 1, Math.PI / 2);
    },
    // A harbour house: the town's own (js/town.js buildHouse), half-timbered plaster over a stone ground floor under a
    // tiled roof, in Bright and Bold's colours. `w` x `d` m (default 6 x 8), `eaves` m high, its ridge along `ridge`
    // ('x' or 'z'), its front (door and windows) facing +z; `seed` picks its colours and framing.
    house(g, P) {
      const w = P.w || 6, d = P.d || 8, H = { rect: [-w / 2, w / 2, -d / 2, d / 2], eaves: P.eaves || 7, ridge: P.ridge || 'x', lit: 0, y: 0 };
      const street = { id: 'menu-street', rect: [-w / 2 - 1, w / 2 + 1, d / 2, d / 2 + 6], lo: 0 };
      buildHouse(g, H, { regions: [street] }, seeded(strSeed(`menu-house:${P.seed || 0}`)), { smoke: [] }, [], C.town);
    },
    // An island far out: a low green dome with a lit crown and a sandy shore, `size` m across (default 30), drawn flat
    // (unlit), the fog hazing it with distance.
    island(g, P) {
      const s = (P.size || 30) / 30, flat = color => { const k = `flat${color}`; if (!mats.has(k)) { const m = new THREE.MeshBasicMaterial({ color }); m.userData.shared = true; mats.set(k, m); } return mats.get(k); };
      const dome = geo('dome', () => new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2));
      put(g, cyl(20), flat(C.sand), 0, 0, 0, 15.5 * s, 0.9, 13 * s);
      put(g, dome, flat(C.land), 0, 0.2, 0, 14 * s, 8 * s, 11 * s);
      put(g, geo('crown', () => new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 3.2)), flat(C.top), -1.5 * s, 0.25, 1.2 * s, 12.4 * s, 7.9 * s, 9.6 * s);
    },
    palm(g) {   // a palm 6 m tall, leaning
      for (let i = 0; i < 4; i++) put(g, cyl(6), mat(C.trunk), 0.25 * i, 0.75 + 1.5 * i, 0, 0.2 - i * 0.025, 1.6, 0.2 - i * 0.025, 0, 0, -0.16);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; put(g, cone(4), mat(C.leaf), 1.1 + Math.sin(a) * 1.1, 5.9, Math.cos(a) * 1.1, 0.5, 2.6, 0.12, Math.cos(a) * 1.3, a, Math.sin(a) * -1.3); }
    },
    sea,
    // Clouds high over the sea: `at` [[x, y, z, width, seed]] in the piece's space.
    clouds(g, P) {
      for (const [x, y, z, w, seed] of P.at || []) { const m = new THREE.Sprite(cloudMaterial(seed)); m.position.set(x, y, z); m.scale.set(w, w / 2, 1); m.renderOrder = -1; g.add(m); }
    },
  });
})();
// A quay: a flat block of stone ground `w` x `d` m, its top at y 0, 2.4 m deep (into the sea).
PROP_LOOKS.quay = (g, P) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(P.w || 40, 2.4, P.d || 12), PROP_LOOKS.quay.mat || (PROP_LOOKS.quay.mat = Object.assign(new THREE.MeshStandardMaterial({ color: PROP_COLORS.quay, roughness: 0.9 }), { userData: { weathered: 'none', shared: true } })));
  m.position.y = -1.2; g.add(m);
};

late.register({ get propModel() { return propModel; }, get PROP_COLORS() { return PROP_COLORS; } });
export { propModel, PROP_COLORS };

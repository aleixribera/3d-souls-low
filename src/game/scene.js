// Moved from js/scene.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { areaBounds, boxHas, clamp, ease, isPoly, lerp, obWorld, rand, rectAnd, turnedBox } from './helpers.js';
import { CONFIG } from './config.js';
import { gateAngle, gateBox, gateEnds, gateLiftsAway, gateWalled, gatedEntries, houseBase, inRegion, makeRegion, rectMinus, terrainFor, trapRoom } from './terrain.js';
import { DEFAULT_ATMOSPHERE, HALL_STYLE } from './data/look.js';
import { settings } from './input.js';
import { late } from './late.js';
// ============================================================================
// 4. Scene setup
// ============================================================================
const canvas = document.getElementById('view');
// The canvas's MSAA cannot change after this, so it follows the graphics setting saved when the page loads.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: (CONFIG.VISUALS.quality[settings.graphics] || CONFIG.VISUALS.quality[CONFIG.VISUALS.defaultQuality]).antialias });
renderer.setPixelRatio(window.devicePixelRatio || 1);   // the screen's own resolution; visuals.resize keeps it so
renderer.getContext().getExtension('KHR_parallel_shader_compile');   // shaders compile side by side (visuals.warmUp)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07060a, 0.022);
const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 200);
const moonLight = new THREE.DirectionalLight(0xffffff, 1);
const ambientLight = new THREE.AmbientLight(0xffffff, 1);
scene.add(moonLight, ambientLight);
function applyAtmosphere(def) {
  const A = { ...DEFAULT_ATMOSPHERE, ...(def.atmosphere || {}) };
  scene.background = new THREE.Color(A.background);
  scene.fog.color.set(A.fog); scene.fog.density = A.fogDensity;
  moonLight.color.set(A.moon.color); moonLight.intensity = A.moon.intensity; moonLight.position.set(...A.moon.position);
  ambientLight.color.set(A.ambient.color); ambientLight.intensity = A.ambient.intensity;
}

const flames = [];   // { group, mesh, light, base, color, seed } flickered every frame
// Lights. In a level with `cull`, a light is only a source: it is collected here instead of joining the
// scene, and a fixed pool of real lights follows the nearest sources each frame (visuals.render), so the
// light count never changes and shaders never recompile. Flicker and pulses still set the sources.
let lightSink = null;
function addLight(group, light) { if (lightSink) lightSink.push(light); else group.add(light); }
const dust = [];     // { group, points, origin, seeds } drifting motes near light sources

const MAT = {
  stone: new THREE.MeshStandardMaterial({ color: 0x3a3836, roughness: 0.95 }),
  edge: new THREE.MeshStandardMaterial({ color: 0x5a5650, roughness: 0.95 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x45413d, roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 1 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0x0c0b0d, roughness: 1 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x3b3a3c, roughness: 0.6, metalness: 0.5 }),
  log: new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 1 }),
  bonfireSword: new THREE.MeshStandardMaterial({ color: 0x55504a, metalness: 0.6, roughness: 0.5 }),
};
const addBox = (group, w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); group.add(m); return m;
};
// Floor with a lighter border strip marking the playable limit, and faint grid seams. Shared by every layout.
function addFloor(G, cx, cz, sizeX, sizeZ, border, grid) {
  addBox(G, sizeX, 0.5, sizeZ, MAT.stone, cx, -0.25, cz);
  const x0 = cx - sizeX / 2, x1 = cx + sizeX / 2, z0 = cz - sizeZ / 2, z1 = cz + sizeZ / 2;
  addBox(G, sizeX, 0.02, border, MAT.edge, cx, 0.01, z1 - border / 2);
  addBox(G, sizeX, 0.02, border, MAT.edge, cx, 0.01, z0 + border / 2);
  addBox(G, border, 0.02, sizeZ - border * 2, MAT.edge, x1 - border / 2, 0.01, cz);
  addBox(G, border, 0.02, sizeZ - border * 2, MAT.edge, x0 + border / 2, 0.01, cz);
  if (CONFIG.VISUALS.cinematic.surface.floorSeams) {
    for (let x = x0 + grid; x < x1 - 0.01; x += grid) addBox(G, 0.06, 0.012, sizeZ - border * 2, MAT.dark, x, 0.006, cz);
    for (let z = z0 + grid; z < z1 - 0.01; z += grid) addBox(G, sizeX - border * 2, 0.012, 0.06, MAT.dark, cx, 0.006, z);
  }
}
function addDust(group, x, y, z, spread, count) {
  const pos = new Float32Array(count * 3), seeds = [];
  for (let i = 0; i < count; i++) seeds.push({ x: rand(-spread, spread), y: rand(-1, 1.6), z: rand(-spread, spread), s: rand(0, 100), v: rand(0.15, 0.4) });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.035, transparent: true, opacity: 0.4, depthWrite: false }));
  group.add(points);
  dust.push({ group, points, origin: { x, y, z }, seeds });
}
function addFlame(group, x, y, z, size, light, color = 0xffa040) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.28 * size, 0.95 * size, 7),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, fog: false }));
  mesh.position.set(x, y, z); group.add(mesh);
  if (light) addLight(group, light);
  flames.push({ group, mesh, light, base: light ? light.intensity : 0, color: light ? light.color.clone() : null, seed: rand(0, 50) });
}
// `fire`: a group of its own for the flame and its glow, so a bonfire that is not lit yet (`litBy`) can hide them.
function addBonfire(group, x, z, intensity, y = 0, fire = group) {
  for (let i = 0; i < 5; i++) {
    const log = addBox(group, 0.14, 0.14, 0.95, MAT.log, x, y + 0.12, z);
    log.rotation.y = i * Math.PI / 2.5; log.rotation.x = 0.25;
  }
  const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.08, 14), MAT.dark);
  ash.position.set(x, y + 0.04, z); group.add(ash);
  addBox(group, 0.05, 1.3, 0.09, MAT.bonfireSword, x, y + 0.7, z).rotation.z = 0.18;
  const light = new THREE.PointLight(0xff8a3c, intensity, 0, 1.0);
  light.position.set(x, y + 1.4, z);
  addLight(group, light);
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 7), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, fog: false }));
  mesh.position.set(x, y + 0.62, z); fire.add(mesh);
  const flame = { group, mesh, light, base: intensity, color: light.color.clone(), seed: rand(0, 50) };
  flames.push(flame);
  addDust(fire, x, y + 1.4, z, 2.2, 16);
  return flame;
}
// Iron portcullis spanning the hall at x; returns the group that lifts.
function buildPortcullis(group, x, width, height) {
  const g = new THREE.Group(); g.position.x = x;
  const barGeo = new THREE.BoxGeometry(0.12, height, 0.12);
  for (let z = -width / 2 + 0.25; z <= width / 2 - 0.2; z += 0.5) {
    const b = new THREE.Mesh(barGeo, MAT.iron); b.position.set(0, height / 2, z); g.add(b);
  }
  const railGeo = new THREE.BoxGeometry(0.14, 0.12, width);
  for (let y = 0.6; y < height; y += 1.1) { const r = new THREE.Mesh(railGeo, MAT.iron); r.position.set(0, y, 0); g.add(r); }
  group.add(g); return g;
}

// Layout builders: each returns { group, gates: [{ id, x, mesh, liftHeight }] } in the order of the level's gated list.
// (pass 500, R5) A boss arena's backdrop (Corvel's harbour, js/levels/corvel.js HARBOUR_BACKDROP): its boxes and its props
// (js/town.js PROP_LOOKS, on flat ground), all outside the rails. Drawing only; nothing here collides.
function buildArenaBackdrop(B, G) {
  const mats = new Map();
  const mat = (c, glow) => {
    const k = `${c}${glow ? 'g' : ''}`;
    if (!mats.has(k)) mats.set(k, glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 }));
    return mats.get(k);
  };
  for (const [x, y, z, w, h, d, c, glow] of B.boxes) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, glow)); m.position.set(x, y + h / 2, z); G.add(m);
  }
  if (B.props) late.buildProps(G, { props: B.props }, { floorY: (x, z, y) => (Number.isFinite(y) ? y : 0) });
}
function buildArena(A) {
  const G = new THREE.Group(), R = A.pillarRing;
  if (A.sea) { const S = buildArenaSea(A, G); if (A.backdrop) buildArenaBackdrop(A.backdrop, G); return S; }
  addFloor(G, 0, 0, A.halfX * 2, A.halfZ * 2, A.border, A.grid);
  if (A.ruins) return buildArenaRuins(A, G);
  const t = A.wallThickness, h = A.wallHeight;
  addBox(G, A.halfX * 2 + t * 2, h, t, MAT.wall, 0, h / 2, A.halfZ + t / 2);
  addBox(G, A.halfX * 2 + t * 2, h, t, MAT.wall, 0, h / 2, -A.halfZ - t / 2);
  addBox(G, t, h, A.halfZ * 2, MAT.wall, A.halfX + t / 2, h / 2, 0);
  addBox(G, t, h, A.halfZ * 2, MAT.wall, -A.halfX - t / 2, h / 2, 0);
  addBox(G, A.outerGround, 0.5, A.outerGround, MAT.dark, 0, -0.3, 0);
  const pillar = (x, z, ph) => {
    addBox(G, R.base, 0.5, R.base, MAT.wall, x, 0.25, z);
    addBox(G, R.size, ph, R.size, MAT.wall, x, ph / 2, z);
    addBox(G, R.base, 0.5, R.base, MAT.wall, x, ph + 0.25, z);
  };
  const px = A.halfX + R.inset, pz = A.halfZ + R.inset;
  for (let x = -px; x <= px + 0.1; x += (px * 2) / 5) { pillar(x, -pz, 8 + Math.abs(x) % 3); pillar(x, pz, 7 + Math.abs(x * 1.7) % 4); }
  for (let z = -pz + 6.6; z < pz - 1; z += 6.6) { pillar(-px, z, 9); pillar(px, z, 6.5 + Math.abs(z) % 3); }
  for (const b of A.bonfires) addBonfire(G, b.x, b.z, A.bonfireLight);
  return { group: G, gates: [] };
}
// (pass 162) The arena drawn from its Blender stones (js/baked/arena-ruins.js, tools/blender/arena_ruins.py): the parapet in 2 m
// lengths with a pier at each corner, the ring of columns round it whole, snapped or broken to a stump (a fallen drum
// beside each stump), all merged into one mesh of the weathered wall material. The same places as the boxes, so the
// parapet stands where the level's collision is; the columns stand outside it. Drawing only.
function buildArenaRuins(A, G) {
  const R = A.pillarRing, t = A.wallThickness, list = [];
  const hx = A.halfX + t / 2, hz = A.halfZ + t / 2;
  for (let x = -A.halfX + 1, k = 0; x < A.halfX; x += 2, k++) for (const s of [-1, 1]) list.push(['wall', x, s * hz, (k & 1) * Math.PI]);
  for (let z = -A.halfZ + 1, k = 0; z < A.halfZ; z += 2, k++) for (const s of [-1, 1]) list.push(['wall', s * hx, z, Math.PI / 2 + (k & 1) * Math.PI]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) list.push(['pier', sx * hx, sz * hz, 0]);
  const KINDS = ['column', 'broken', 'column', 'stump', 'column', 'broken', 'broken', 'column'];
  let n = 0;
  const pillar = (x, z) => {
    const kind = KINDS[n % KINDS.length], j = n++ * 2.39996;   // the golden angle: turns and heights that never line up
    list.push([kind, x, z, Math.sin(j) * 0.12, [1, kind === 'stump' ? 1 : 1 + 0.12 * Math.sin(j * 1.7), 1]]);
    if (kind === 'stump') list.push(['drum', x + Math.sign(x || 1) * 2.1, z + Math.sign(z || 1) * 0.6, 0.6 + j % 1]);
  };
  const px = A.halfX + R.inset, pz = A.halfZ + R.inset;
  for (let x = -px; x <= px + 0.1; x += (px * 2) / 5) { pillar(x, -pz); pillar(x, pz); }
  for (let z = -pz + 6.6; z < pz - 1; z += 6.6) { pillar(-px, z); pillar(px, z); }
  G.add(new THREE.Mesh(bakedMerged(list.map(([k, ...r]) => [`arena:${k}__stone`, ...r])), MAT.wall));
  addBox(G, A.outerGround, 0.5, A.outerGround, MAT.dark, 0, -0.3, 0);
  for (const b of A.bonfires) addBonfire(G, b.x, b.z, A.bonfireLight);
  return { group: G, gates: [] };
}
// (PLAN R5a, pass 495) The arena at sea, the interim look of every Rush and Practice fight (js/levels/arena.js `sea`): a
// wharf's plank deck inside the arena's walls (A.halfX / A.halfZ, so the collision, the bounds and the rush curve are
// unchanged), a rail of posts round it with a gap for the jetty, the piles under the deck, a jetty out into a cel sea
// (three flat bands: deep, a mid shallow ring, a foam line at the wharf's edge), bollards and a coil of rope. Drawing
// only. The materials are shared (never disposed with a stage); each geometry is made once here and reused by its meshes.
const SEA = (() => {
  const shared = m => { m.userData.shared = true; return m; };
  const wood = c => shared(new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 }));
  const flat = (c, k) => shared(new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: k }));
  return { plank: [0x6e4c2c, 0x5d3f25, 0x7a5632, 0x654428].map(wood), dark: wood(0x2a1c12), pile: wood(0x3a2a1c), rope: wood(0xb8a47a),
           deep: flat(0x1b3f58, -1), mid: flat(0x2b5d78, -2), foam: flat(0x8fb8c8, -3) };
})();
function buildArenaSea(A, G) {
  const W = A.halfX * 2, D = A.halfZ * 2, t = A.wallThickness, h = A.wallHeight, SEA_Y = -1.6, GAP = 2.5;
  const at = (geo, mat, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); G.add(m); return m; };
  const flatAt = (w, d, x, z, mat, y) => at(new THREE.PlaneGeometry(w, d), mat, x, y, z, -Math.PI / 2);
  // The deck: a dark bed, the planks across the arena (0.46 m, a gap between), a dark edge board all round.
  at(new THREE.BoxGeometry(W, 0.5, D), SEA.dark, 0, -0.25, 0);
  const plank = new THREE.BoxGeometry(W, 0.02, 0.46);
  for (let z = -A.halfZ + 0.25, i = 0; z < A.halfZ; z += 0.5, i++) at(plank, SEA.plank[i % SEA.plank.length], 0, 0.01, z);
  at(new THREE.BoxGeometry(W, 0.03, 0.3), SEA.dark, 0, 0.02, A.halfZ - 0.15); at(new THREE.BoxGeometry(W, 0.03, 0.3), SEA.dark, 0, 0.02, -A.halfZ + 0.15);
  at(new THREE.BoxGeometry(0.3, 0.03, D), SEA.dark, A.halfX - 0.15, 0.02, 0); at(new THREE.BoxGeometry(0.3, 0.03, D), SEA.dark, -A.halfX + 0.15, 0.02, 0);
  // The sea: a deep plain, a shallow ring round the wharf, a foam line on its edge (flat, cel; no shader).
  flatAt(900, 900, 0, 0, SEA.deep, SEA_Y);
  const B = 14, rx = A.halfX + t / 2, rz = A.halfZ + t / 2;
  flatAt(W + 2 * B, B, 0, A.halfZ + B / 2, SEA.mid, SEA_Y + 0.05); flatAt(W + 2 * B, B, 0, -A.halfZ - B / 2, SEA.mid, SEA_Y + 0.05);
  flatAt(B, D, A.halfX + B / 2, 0, SEA.mid, SEA_Y + 0.05); flatAt(B, D, -A.halfX - B / 2, 0, SEA.mid, SEA_Y + 0.05);
  flatAt(W + 1.2, 0.4, 0, A.halfZ + 0.2, SEA.foam, SEA_Y + 0.1); flatAt(W + 1.2, 0.4, 0, -A.halfZ - 0.2, SEA.foam, SEA_Y + 0.1);
  flatAt(0.4, D + 1.2, A.halfX + 0.2, 0, SEA.foam, SEA_Y + 0.1); flatAt(0.4, D + 1.2, -A.halfX - 0.2, 0, SEA.foam, SEA_Y + 0.1);
  // Piles under the deck's edge, out in the sea, every 4 m.
  const pile = new THREE.CylinderGeometry(0.22, 0.22, -SEA_Y, 6); pile.translate(0, SEA_Y / 2, 0);
  for (let z = -A.halfZ; z <= A.halfZ + 0.1; z += 4) for (const s of [-1, 1]) at(pile, SEA.pile, s * (A.halfX + 0.8), 0, z);
  for (let x = -A.halfX; x <= A.halfX + 0.1; x += 4) for (const s of [-1, 1]) if (s < 0 || Math.abs(x) > GAP + 0.5) at(pile, SEA.pile, x, 0, s * (A.halfZ + 0.8));
  // The rail: posts every 3 m and two rails (at the walls' height and at waist height), open for the jetty on the south side.
  const post = new THREE.BoxGeometry(0.18, h, 0.18);
  const railX = (z, x0, x1) => {   // a run along x at z, from x0 to x1
    for (let x = x0; x <= x1 + 0.01; x += 3) at(post, SEA.dark, x, h / 2, z);
    at(new THREE.BoxGeometry(x1 - x0, 0.1, 0.12), SEA.dark, (x0 + x1) / 2, h - 0.1, z); at(new THREE.BoxGeometry(x1 - x0, 0.08, 0.12), SEA.dark, (x0 + x1) / 2, 0.6, z);
  };
  const railZ = (x, z0, z1) => {   // a run along z at x
    for (let z = z0; z <= z1 + 0.01; z += 3) at(post, SEA.dark, x, h / 2, z);
    at(new THREE.BoxGeometry(0.12, 0.1, z1 - z0), SEA.dark, x, h - 0.1, (z0 + z1) / 2); at(new THREE.BoxGeometry(0.12, 0.08, z1 - z0), SEA.dark, x, 0.6, (z0 + z1) / 2);
  };
  railX(-rz, -rx, rx); railX(rz, -rx, -GAP); railX(rz, GAP, rx);
  railZ(rx, -rz, rz); railZ(-rx, -rz, rz);
  // The jetty out of the gap: planks across it, piles at its sides, bollards and a coil of rope at its end.
  const JL = 13, jw = GAP * 2, jetPlank = new THREE.BoxGeometry(jw, 0.02, 0.46);
  for (let z = A.halfZ + 0.25, i = 0; z < A.halfZ + JL; z += 0.5, i++) at(jetPlank, SEA.plank[i % SEA.plank.length], 0, 0.01, z);
  at(new THREE.BoxGeometry(jw + 0.4, 0.4, 0.3), SEA.dark, 0, -0.2, A.halfZ + JL);
  for (let z = A.halfZ + 3; z < A.halfZ + JL; z += 3) for (const s of [-1, 1]) at(pile, SEA.pile, s * (GAP - 0.3), 0, z);
  const bollard = new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8);
  for (const s of [-1, 1]) at(bollard, SEA.dark, s * (GAP - 0.4), 0.25, A.halfZ + JL - 0.5);
  const coil = new THREE.TorusGeometry(0.34, 0.09, 6, 14); coil.rotateX(Math.PI / 2);
  at(coil, SEA.rope, 1.1, 0.12, A.halfZ + JL - 1.2);
  for (const b of A.bonfires) addBonfire(G, b.x, b.z, A.bonfireLight);
  return { group: G, gates: [] };
}
// Baked meshes placed and merged into one geometry: [name, x, z, yaw, [sx, sy, sz]?] each, standing on y 0.
function bakedMerged(list) {
  const src = {}, M = new THREE.Matrix4(), N = new THREE.Matrix3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  let nv = 0, ni = 0;
  for (const [name] of list) { const g = src[name] || (src[name] = late.bakedGeometry(name)); nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let at = 0, ai = 0;
  for (const [name, x, z, yaw, s = [1, 1, 1]] of list) {
    const g = src[name], P = g.attributes.position, Nn = g.attributes.normal, I = g.index.array;
    M.compose(v.set(x, 0, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(...s)); N.getNormalMatrix(M);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(M); pos[(at + k) * 3] = v.x; pos[(at + k) * 3 + 1] = v.y; pos[(at + k) * 3 + 2] = v.z;
      v.fromBufferAttribute(Nn, k).applyMatrix3(N).normalize(); nor[(at + k) * 3] = v.x; nor[(at + k) * 3 + 1] = v.y; nor[(at + k) * 3 + 2] = v.z;
    }
    for (let k = 0; k < I.length; k++) idx[ai + k] = I[k] + at;
    at += P.count; ai += I.length;
  }
  for (const g of Object.values(src)) g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere();
  return out;
}
function buildHall(L) {
  const S = { ...HALL_STYLE, ...(L.style || {}) };
  const G = new THREE.Group(), gates = [];
  const len = L.length, hz = L.halfZ, wh = L.wallHeight, aw = L.alcoveWidth / 2, ah = S.alcoveHeight;
  addBox(G, len + 2, 0.5, (hz + L.alcoveDepth + 1) * 2, MAT.stone, len / 2, -0.25, 0);   // floor under the alcoves too
  addFloor(G, len / 2, 0, len, hz * 2, S.border, S.grid);
  addBox(G, len, 0.012, 0.06, MAT.dark, len / 2, 0.006, 0);
  // Side walls, broken by alcoves.
  for (const side of [1, -1]) {
    const gaps = L.alcoves.filter(a => a.side === side).map(a => [a.x - aw, a.x + aw]).sort((a, b) => a[0] - b[0]);
    let from = -1;
    for (const [g0, g1] of [...gaps, [len + 1, len + 1]]) {
      if (g0 > from) addBox(G, g0 - from, wh, 1, MAT.wall, (from + g0) / 2, wh / 2, side * (hz + 0.5));
      from = g1;
    }
    for (const [g0, g1] of gaps) {
      const d = L.alcoveDepth;
      addBox(G, g1 - g0 + 2, ah, 1, MAT.wall, (g0 + g1) / 2, ah / 2, side * (hz + d + 0.5));
      addBox(G, 1, ah, d, MAT.wall, g0 - 0.5, ah / 2, side * (hz + d / 2));
      addBox(G, 1, ah, d, MAT.wall, g1 + 0.5, ah / 2, side * (hz + d / 2));
      addBox(G, g1 - g0 + 2, 0.3, d + 1, MAT.ceiling, (g0 + g1) / 2, ah, side * (hz + d / 2));
      addBox(G, g1 - g0, wh - ah, 1, MAT.wall, (g0 + g1) / 2, ah + (wh - ah) / 2, side * (hz + 0.5));
    }
  }
  addBox(G, 1, wh, hz * 2 + 2, MAT.wall, -0.5, wh / 2, 0);
  addBox(G, 1, wh, hz * 2 + 2, MAT.wall, len + 0.5, wh / 2, 0);
  addBox(G, len + 2, 0.5, hz * 2 + 2, MAT.ceiling, len / 2, wh + 0.25, 0);
  // Thin pillars along both walls for rhythm (decorative, no collision).
  const nearGap = x => L.alcoves.some(a => Math.abs(a.x - x) < aw + 1) || L.gated.some(g => Math.abs(g.gateX - x) < 1.5);
  for (let x = S.pillarStart; x < len - 1; x += S.pillarEvery) {
    for (const side of [1, -1]) {
      if (nearGap(x)) continue;
      addBox(G, S.pillarSize, wh, S.pillarSize, MAT.wall, x, wh / 2, side * (hz - 0.25));
      addBox(G, 0.75, 0.3, 0.75, MAT.dark, x, 0.15, side * (hz - 0.25));
      addBox(G, 0.75, 0.3, 0.75, MAT.dark, x, wh - 0.6, side * (hz - 0.25));
    }
  }
  // Gates: lintel in the wall above, portcullis below. Each gate object is built from its zone.
  for (const g of L.gated) {
    addBox(G, 1.2, wh - L.gateHeight, hz * 2, MAT.wall, g.gateX, L.gateHeight + (wh - L.gateHeight) / 2, 0);
    gates.push({ id: g.id, x: g.gateX, mesh: buildPortcullis(G, g.gateX, hz * 2, L.gateHeight),
                 liftHeight: L.gateHeight - CONFIG.level.gateLiftGap });
  }
  // Far end: solid wall with a closed exit gate.
  addBox(G, 0.4, S.exitGate.height + 0.2, S.exitGate.width + 0.6, MAT.ceiling, len - 0.05, (S.exitGate.height + 0.2) / 2, 0);
  buildPortcullis(G, len - 0.3, S.exitGate.width, S.exitGate.height);
  for (const b of L.bonfires) addBonfire(G, b.x, b.z, S.bonfireLight);
  const T = S.torch;
  for (const t of L.torches) {
    const z = t.side * (hz - 0.15);
    addBox(G, 0.12, 0.5, 0.12, MAT.iron, t.x, T.mountHeight, z);
    const light = new THREE.PointLight(T.color, T.intensity, T.range, 1.0);
    light.position.set(t.x, T.lightHeight, t.side * (hz - 0.7));
    addFlame(G, t.x, T.flameHeight, z, T.flameSize, light);
    addDust(G, t.x, T.mountHeight, t.side * (hz - 1.6), 1.6, 10);
  }
  // Freestanding braziers (optional `braziers: [{ x, z }]`): an iron bowl on a stand whose fire lights the hall round it.
  const C = CONFIG.rooms;
  for (const b of L.braziers || []) {
    addBox(G, 0.5, 1.0, 0.5, MAT.iron, b.x, 0.5, b.z);
    addBox(G, 0.8, 0.15, 0.8, MAT.iron, b.x, 1.05, b.z);
    const light = new THREE.PointLight(0xffa050, C.lampLight, C.lampRange, 1.0);
    light.position.set(b.x, 2.2, b.z);
    addFlame(G, b.x, 1.45, b.z, C.brazierSize, light);
  }
  return { group: G, gates };
}
// Room-style levels (js/terrain.js): each room gets its own floor, wall and light colours, at its own height.
// Floors are slabs (with holes for pits), roofed rooms get a ceiling, ramps are a slope or a flight of steps.
// The terrain's solids (walls, rails, ledge faces, lintels, posts, blocks) are drawn where they collide.
// A trap's collapse area is drawn apart from its floor (buildTrapFloor), so that it can drop away.
function buildRooms(L) {
  const G = new THREE.Group(), gates = [], C = CONFIG.rooms, H = CONFIG.height, TR = terrainFor(L);
  const traps = (L.traps || []).map(t => ({ ...t, region: trapRoom(TR, t) }));
  // (pass 419) one material per colour, not per room: two rooms of one stone meeting on a plane (a shared wall, wall tops
  // side by side) drew the same pixels from two materials and flickered (glitch-sweep zfight, Hook Rock's cells)
  const mats = new Map(), matOf = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
  const matsFor = room => {
    const floorKey = `floor|${room.floor ?? ''}|${room.ground ?? ''}`, fresh = !mats.has(floorKey);
    const M = {
      floor: matOf(floorKey, () => new THREE.MeshStandardMaterial({ color: room.floor ?? 0x3a3733, roughness: 0.95 })),
      wall: matOf(`wall|${room.wall ?? ''}`, () => new THREE.MeshStandardMaterial({ color: room.wall ?? 0x4a453e, roughness: 0.9 })),
    };
    // (pass 329) a room's own `ground` (a surface kind: sand, not flagstones) on its floor; the rest weather as stone
    if (fresh && room.ground && typeof late.weather === 'function') late.weather(M.floor, room.ground);
    return M;
  };
  // A box as it collides; a turned one (`ob`, pass 241) turned with it. `grow` widens it, `y0`/`y1` override its band.
  const boxOf = (b, mat, shrinkTop = 0, grow = 0, y0 = b.y0, y1 = b.y1 - shrinkTop) => {
    if (!b.ob) return addBox(G, b.x1 - b.x0 + grow, y1 - y0, b.z1 - b.z0 + grow, mat, (b.x0 + b.x1) / 2, (y0 + y1) / 2, (b.z0 + b.z1) / 2);
    const o = b.ob, m = addBox(G, o.hx * 2 + grow, y1 - y0, o.hz * 2 + grow, mat, o.cx, (y0 + y1) / 2, o.cz);
    m.rotation.y = -Math.atan2(o.s, o.c);
    return m;
  };
  const drawnFloors = [];   // (pass 268) floors drawn so far: [rect, height, lift]
  for (const R of TR.regions) {
    const room = R.src, [x0, x1, z0, z1] = R.rect, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, M = matsFor(room);
    if (R.kind === 'ramp') { if (!room.unseen) buildRamp(G, R, M.floor, L); continue; }
    // drawn on a step of its own, the lowest no floor already drawn on its height that it overlaps stands on (collision keeps R.lo)
    let lift = 0;
    if (!room.unseen) {
      const taken = new Set();
      for (const [r, h, k] of drawnFloors) if (Math.abs(h - R.lo) < 0.005 && r[0] < x1 && r[1] > x0 && r[2] < z1 && r[3] > z0) taken.add(k);
      let k = 0; while (taken.has(k) && k < 2) k++;
      drawnFloors.push([R.rect, R.lo, k]); lift = k * C.floorLift;
    }
    if (R.poly) {   // a shaped room (pass 241): its outline as a slab; pillars, lights and lamps as any room's below
      if (!room.unseen) addPolySlab(G, R.poly, R.lo - H.slab, R.lo + lift, M.floor);
    }
    const y = R.lo, unseen = !!room.unseen, cutOut = [...R.pits, ...traps.filter(t => t.region === R).map(t => t.collapse)];
    // `unseen` (v7.20): a level's scenery (js/scenery.js) draws this room; it keeps its collision and its lights.
    if (!unseen && !R.poly) for (const p of rectMinus(R.rect, cutOut)) boxOf({ x0: p[0], x1: p[1], z0: p[2], z1: p[3], y0: y - H.slab, y1: y + lift }, M.floor);
    if (!unseen && !R.poly) for (const sm of floorSeams(R)) for (const p of rectMinus(sm, cutOut)) boxOf({ x0: p[0], x1: p[1], z0: p[2], z1: p[3], y0: y + lift, y1: y + lift + 0.012 }, MAT.dark);
    if (!unseen) for (const p of R.roof) addBox(G, p[1] - p[0], H.slab, p[3] - p[2], MAT.ceiling, (p[0] + p[1]) / 2, R.top + H.slab / 2, (p[2] + p[3]) / 2);
    if (room.light !== undefined) {
      const light = new THREE.PointLight(room.light, room.dim ? C.dimLight : C.roomLight, Math.max(w, d) * 1.3, 1.0);
      light.position.set(cx, y + Math.min(R.height, L.wallHeight) - 1.5, cz); addLight(G, light);
    }
    for (const [lx, lz] of room.lamps || []) {   // a brazier whose fire lights the room around it
      if (!unseen) { addBox(G, 0.5, 1.0, 0.5, MAT.iron, lx, y + 0.5, lz); addBox(G, 0.8, 0.15, 0.8, MAT.iron, lx, y + 1.05, lz); }
      const light = new THREE.PointLight(new THREE.Color(room.light ?? 0xffa060).lerp(new THREE.Color(0xffa040), 0.5), C.lampLight, C.lampRange, 1.0);
      light.position.set(lx, y + 2.2, lz);
      addFlame(G, lx, y + (room.lampFlame ? room.lampFlame.y : 1.45), lz, room.lampFlame ? room.lampFlame.size : C.brazierSize, light);
    }
    for (const [px, pz, size, tall] of unseen || room.unseenPillars ? [] : room.pillars || []) {   // (pass 423) unseenPillars: a bell's frame draws them (js/bell-view.js)
      const s = size ?? room.pillarSize ?? C.pillarSize, h = tall ?? room.pillarHeight ?? R.height;
      addBox(G, s, h, s, M.wall, px, y + h / 2, pz);
      addBox(G, s + 0.4, 0.4, s + 0.4, MAT.dark, px, y + 0.2, pz);
      addBox(G, s + 0.4, 0.4, s + 0.4, MAT.dark, px, y + h - 0.5, pz);
    }
    for (const [bx, bz] of room.braziers || []) {
      if (!unseen) { addBox(G, 0.5, 1.0, 0.5, MAT.iron, bx, y + 0.5, bz); addBox(G, 0.8, 0.15, 0.8, MAT.iron, bx, y + 1.05, bz); }
      addFlame(G, bx, y + 1.45, bz, C.brazierSize, null, new THREE.Color(room.light ?? 0xffa060).lerp(new THREE.Color(0xffffff), 0.35).getHex());
    }
  }
  // Hide walls only inside a house's vertical band. Cellar walls beneath an elevated house must remain drawn.
  const houses = (L.houses || []).map(H => ({ r: H.rect, base: houseBase(H, TR.regions), top: houseBase(H, TR.regions) + H.eaves + 0.5, own: H.rooms || [],
    box: H.turn ? turnedBox((H.rect[0] + H.rect[1]) / 2, (H.rect[2] + H.rect[3]) / 2, H.turn, (H.rect[1] - H.rect[0]) / 2, (H.rect[3] - H.rect[2]) / 2, 0, 1)
      : { x0: H.rect[0], x1: H.rect[1], z0: H.rect[2], z1: H.rect[3] } }));
  const shown = s => {
    // a turned wall (pass 241): hidden where its middle line runs inside a house in its band (the house's face is the
    // wall). (pass 460) Hidden piece by piece along it, not only whole: a wall that a row of houses covered all but a
    // stretch of stood whole before their fronts, a hair from them (Aurel's z-fight, a bare block in Confetti Key's
    // streets). Its pieces between houses stay; a sliver between two houses' corners goes (a house stands behind it).
    if (s.ob && houses.length && (s.kind === 'wall' || s.kind === 'post' || s.kind === 'lintel')) {
      const o = s.ob, cell = 0.25, n = Math.max(1, Math.round(2 * o.hx / cell)), d = 2 * o.hx / n;
      const housed = t => { const [x, z] = obWorld(o, t, 0); return houses.some(h => s.y0 >= h.base - 0.05 && s.y1 <= h.top && boxHas(h.box, x, z, 0.05)); };
      const runs = [];
      for (let i = 0, r0 = null; i <= n; i++) {
        const open = i < n && !housed(-o.hx + (i + 0.5) * d);
        if (open && r0 === null) r0 = i;
        if (!open && r0 !== null) { runs.push([r0, i]); r0 = null; }
      }
      if (runs.length === 1 && runs[0][0] === 0 && runs[0][1] === n) return [s];
      const turn = Math.atan2(o.s, o.c);
      return runs.filter(([i0, i1]) => (i1 - i0) * d >= 0.6 || i0 === 0 || i1 === n).map(([i0, i1]) => {
        const a = -o.hx + i0 * d, b = -o.hx + i1 * d, [cx, cz] = obWorld(o, (a + b) / 2, 0);
        return { ...s, ...turnedBox(cx, cz, turn, (b - a) / 2, o.hz, s.y0, s.y1) };
      });
    }
    if (!houses.length || s.ob || !(s.kind === 'wall' || s.kind === 'post' || s.kind === 'lintel')) return [s];
    const hiding = houses.filter(h => s.y0 >= h.base && s.y1 <= h.top && !(s.region && h.own.includes(s.region.id))).map(h => h.r);
    return rectMinus([s.x0, s.x1, s.z0, s.z1], hiding).filter(p => p[1] - p[0] > 0.02 && p[3] - p[2] > 0.02)
      .map(p => ({ ...s, x0: p[0], x1: p[1], z0: p[2], z1: p[3] }));
  };
  const rocks = [];   // 'rock' sides (pass 254): drawn as the island's rock below, not as boxes
  for (const whole of TR.solids) {
    if (whole.kind === 'pillar' || whole.kind === 'prop' || whole.kind === 'house') continue;   // pillars above; props, houses: js/town.js
    if (whole.region && whole.region.src.unseen) continue;
    if (whole.block && whole.block.unseen) continue;   // (pass 364) a block another draws (a ship's stern house, js/sea-dress.js)
    if (whole.region && whole.region.src.wallsUnseen && (whole.kind === 'wall' || whole.kind === 'post')) continue;   // (pass 459) its level's pieces draw them (Frostgate's barracks)
    if (whole.rock) { rocks.push(whole); continue; }
    const M = matsFor(whole.region ? whole.region.src : whole.block);
    for (const s of shown(whole)) {
      if (s.kind === 'face') boxOf(s, M.wall, 0.02);   // just under the floor above, so the two never flicker
      else boxOf(s, M.wall, 0, s.kind === 'rail' ? 0.03 : 0);   // (pass 268) a rail a hair proud of the flight's steps whose side it lines (they flickered)
      if (s.kind === 'rail') boxOf(s, MAT.edge, 0, 0.08, s.y1, s.y1 + 0.08);
      // In a town (a level with houses), the walls of open rooms are town walls: a coping along the top.
      if (houses.length && s.kind === 'wall' && s.region && s.region.open)
        boxOf(s, MAT.edge, 0, 0.2, s.y1, s.y1 + 0.22);
    }
  }
  if (rocks.length) buildRockFaces(G, rocks, L);
  // Gates: a lintel above, a portcullis below; the closed portcullis is a solid box across the doorway.
  // Zone gates lift when their zone is won; shortcut gates (`shortcuts`, with `opensFrom`) from their far side;
  // sealed gates (`sealed`) never. A gate with `style: 'barricade'` is a heap of carts, beams and stakes instead
  // (`CONFIG.rooms.barricade.depth` m deep, no lintel): it works the same, but topples away from its zone as it opens.
  const t = L.gateThickness, gh = L.gateHeight;
  for (const z of gatedEntries(L)) {
    const g = z.gate, alongX = g.along === 'x', gy = TR.floorY(g.x, g.z, g.y), wh = gateHeadroom(TR, g.x, g.z, gy);
    const barricade = g.style === 'barricade', th = barricade ? C.barricade.depth : t;
    const clear = !!L.clearGates || (!barricade && !gateWalled(TR, g, gy, gh));   // open on a side: no lintel to hang in the air
    if (!barricade && wh > gh && !clear) addBox(G, alongX ? g.width : 1.2, wh - gh, alongX ? 1.2 : g.width, MAT.wall, g.x, gy + gh + (wh - gh) / 2, g.z).rotation.y = g.along === 'x' || g.along === 'z' ? 0 : Math.PI / 2 - gateAngle(g);
    const mesh = barricade ? late.buildBarricade(G, g.width, gh, th, late.strSeed(z.id)) : buildPortcullis(G, g.x, g.width, gh);
    mesh.position.set(g.x, gy, g.z); mesh.rotation.y = Math.PI / 2 - gateAngle(g);   // its span along the gate's line
    const box = gateBox(g, gy, gh, th);
    // Away from the zone: the side of the gate its trigger is not on, in the gate's own x (rotation.y turns +x to -z).
    let fall = 0;
    if (barricade && z.trigger) {
      const r = isPoly(z.trigger) ? areaBounds(z.trigger) : Array.isArray(z.trigger[0]) ? z.trigger[0] : z.trigger, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2;
      // the side of the gate's line the trigger lies on, in the mesh's own x (its span turned to the gate's line)
      const ga = gateAngle(g), side = -(cx - g.x) * Math.sin(ga) + (cz - g.z) * Math.cos(ga);
      fall = alongX ? -Math.sign(g.z - cz) || 1 : g.along === 'z' ? Math.sign(g.x - cx) || 1 : Math.sign(side) || 1;
    }
    // A portcullis that would stand over the walls beside it once lifted goes out of sight too (`clear`'s lift, pass 167).
    const away = clear || (!barricade && gateLiftsAway(TR, g, gy, gh));
    gates.push({ id: z.id, x: g.x, z: g.z, y: gy, box, mesh, liftHeight: gh - CONFIG.level.gateLiftGap, opensFrom: z.opensFrom || null,
                 style: barricade ? 'barricade' : 'portcullis', fall, clear: away });
  }
  // A zone's way on (`way`, pass 283, docs/story/way-finding.md; Aleix's note 12: "DON'T JUST PLACE A GIANT ARROW"): a
  // fire bowl on a post either side of the street out of it, the one mark every way on carries, so a lit pair reads as
  // "on" from across the fight, as a lit doorway does in the games the doc names. Drawing only: nothing collides.
  for (const z of L.gated) if (z.way) {
    const w = z.way, wy = TR.floorY(w.x, w.z, w.y), W = C.way;
    for (const [bx, bz] of gateEnds(w, Math.max(0.6, w.width / 2 - W.inset))) {
      addBox(G, 0.22, W.post, 0.22, MAT.iron, bx, wy + W.post / 2, bz);
      addBox(G, 0.75, 0.18, 0.75, MAT.iron, bx, wy + W.post + 0.09, bz);
      addFlame(G, bx, wy + W.post + 0.55, bz, W.flame, null, W.color);   // its glow and floor pool come with every flame (js/visuals.js)
    }
  }
  const bonfireFires = [];   // bonfires lit later (`litBy`): their flames, hidden until then (Game.render)
  for (const b of L.bonfires) {
    const fire = b.litBy ? new THREE.Group() : G;
    if (b.litBy) G.add(fire);
    const flame = addBonfire(G, b.x, b.z, HALL_STYLE.bonfireLight, TR.floorY(b.x, b.z, b.y), fire);
    if (b.litBy) bonfireFires.push({ bonfire: b, group: fire, flame, base: flame.base });
  }
  if (L.props) late.buildProps(G, L, TR);   // js/town.js
  const town = { smoke: [] };
  if (L.houses) late.buildHouses(G, L, TR, town);
  const trapFloors = traps.map(tr => buildTrapFloor(G, tr, matsFor(tr.region.src).floor, TR));
  return { group: G, gates, traps: trapFloors, solids: TR.solids, slabs: TR.slabs, terrain: TR, smoke: town.smoke, bonfireFires };
}
// A room's faint floor seams, every 4 m.
function floorSeams(R) {
  if (!CONFIG.VISUALS.cinematic.surface.floorSeams) return [];
  const [x0, x1, z0, z1] = R.rect, seams = [];
  for (let x = x0 + 4; x < x1 - 0.01; x += 4) seams.push([x - 0.03, x + 0.03, z0, z1]);
  for (let z = z0 + 4; z < z1 - 0.01; z += 4) seams.push([x0, x1, z - 0.03, z + 0.03]);
  return seams;
}
// A trap's collapse area: floor pieces of their own (with the room's seams, and the cracks of its warning, hidden until
// then), kept out of the merged level geometry so they can drop away when it springs (placeTrap). Each piece knows
// how far it falls to the floor below, and its `order` (0..1) outward from the trigger: cracks and the drop spread so.
function buildTrapFloor(G, t, mat, TR) {
  const F = CONFIG.fx.trap, H = CONFIG.height, R = t.region, [x0, x1, z0, z1] = t.collapse, y = R.lo, seams = floorSeams(R);
  const nx = Math.max(1, Math.round((x1 - x0) / F.piece)), nz = Math.max(1, Math.round((z1 - z0) / F.piece));
  const tx = (t.trigger[0] + t.trigger[1]) / 2, tz = (t.trigger[2] + t.trigger[3]) / 2;
  const group = new THREE.Group(), pieces = [];
  G.add(group);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const r = [lerp(x0, x1, i / nx), lerp(x0, x1, (i + 1) / nx), lerp(z0, z1, k / nz), lerp(z0, z1, (k + 1) / nz)];
    const cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, w = r[1] - r[0], d = r[3] - r[2];
    const mesh = addBox(group, w, H.slab, d, mat, cx, y - H.slab / 2, cz);
    for (const sm of seams) {
      const q = rectAnd(sm, r);
      if (q) addBox(mesh, q[1] - q[0], 0.012, q[3] - q[2], MAT.dark, (q[0] + q[1]) / 2 - cx, H.slab / 2 + 0.006, (q[2] + q[3]) / 2 - cz);
    }
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x050403, alphaMap: late.CRACK_TEX,
      transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    crack.rotation.set(-Math.PI / 2, 0, rand(0, Math.PI * 2)); crack.position.y = H.slab / 2 + 0.02; mesh.add(crack);
    pieces.push({ mesh, crack, y: y - H.slab / 2, depth: y - TR.floorY(cx, cz, y - H.slab - 0.01), spin: [rand(-1, 1) * F.spin, rand(-1, 1) * F.spin],
                  order: Math.hypot(cx - tx, cz - tz) });
  }
  const far = Math.max(...pieces.map(c => c.order)) || 1;
  for (const c of pieces) c.order /= far;
  return { id: t.id, collapse: t.collapse, trigger: t.trigger, warning: t.warning, y, region: R, group, pieces };
}
// Draw a trap as it stands: whole until it is set off, cracks spreading over it through the warning, then each piece
// drops (one after another, outward) and is gone once it reaches the floor below.
function placeTrap(t) {
  const F = CONFIG.fx.trap, g = CONFIG.gravity;
  const warn = t.state === 'set' ? 0 : t.state === 'warning' && t.warning > 0 ? t.timer / t.warning : 1;
  for (const c of t.pieces) {
    const s = t.state === 'sprung' ? Math.max(0, t.dropTime - c.order * F.dropSpread) : 0, fall = 0.5 * g * s * s;
    c.mesh.visible = fall < c.depth;
    c.mesh.position.y = c.y - fall;
    c.mesh.rotation.set(c.spin[0] * s, 0, c.spin[1] * s);
    c.crack.material.opacity = F.crackOpacity * clamp((warn - c.order * F.crackSpread) / (1 - F.crackSpread), 0, 1);
  }
}
// A gate as it stands (`lift` 0 shut .. 1 open): a portcullis rises; a barricade tips over away from its zone and sinks
// out of sight as it lands.
function placeGate(g) {
  const k = ease(g.lift);
  // `clearGates` levels (v4.3.1), and any gate with no wall at an end (pass 163): no wall over the doorway, and an open
  // portcullis rises right out of sight, so neither hides the fight nor hangs in the air.
  if (g.style !== 'barricade') { g.mesh.position.y = g.y + k * (g.clear ? g.liftHeight * 3 : g.liftHeight); g.mesh.visible = !g.clear || g.lift < 1; return; }
  const B = CONFIG.rooms.barricade;
  g.mesh.rotation.z = -g.fall * k * B.topple;
  g.mesh.position.y = g.y - clamp((g.lift - B.sinkFrom) / (1 - B.sinkFrom), 0, 1) * B.sink;
  g.mesh.visible = g.lift < 1;
}
// Headroom over a gate: the lowest of the regions whose floor it stands on.
function gateHeadroom(TR, x, z, y) {
  const hs = TR.regions.filter(R => inRegion(R, x, z) && Math.abs(R.floorAt(x, z) - y) < 0.05).map(R => R.height);
  return hs.length ? Math.min(...hs) : CONFIG.height.rail;
}
// A region's 'rock' sides (pass 254, js/terrain.js), the island's rock, never built stone (a judge read the first form,
// two smooth faces, as a walled chute): a tall side (over `tall` m) is a face from under the floor to about its top,
// leaning back off the way, with a ledge part way up here and there, its foot wobbling and scree along it, a lip of
// grass behind (the ground rising); a low side is a rim of separate boulders with gaps between, the sky and sea seen
// through. Faces follow the floor along a slope, so a flight's side climbs with it, never in steps. Bands of the level's
// harbour rock colours (else the room's wall colour), a shade darker than the land's, flat-shaded for the cel bands.
// Collision is the side's wall box (js/terrain.js): the drawing never reaches more than `intrude` m over the side's line.
const rockNoise = (() => {
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  return (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  };
})();
function buildRockFaces(G, rocks, L) {
  const C = CONFIG.rooms.rock, HC = (L.harbour && L.harbour.colors) || null;
  const pos = [], colors = [];
  const runs = new Map();   // the pieces of one side, in order along it
  for (const s of rocks) { const k = s.region.id + ':' + s.edge; if (!runs.has(k)) runs.set(k, []); runs.get(k).push(s); }
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) colors.push(k.r, k.g, k.b); };
  const stone = new THREE.IcosahedronGeometry(1, 0).toNonIndexed(), SP = stone.attributes.position;
  // A lump of rock: the stone stretched (w along the side, h up, d out), turned to the side, each corner pushed by noise.
  const lump = (x, y, z, w, h, d, ux, uz, nx, nz, k, seed) => {
    for (let i = 0; i < SP.count; i += 3) {
      const v = [0, 1, 2].map(j => {
        const lx = SP.getX(i + j), ly = SP.getY(i + j), lz = SP.getZ(i + j), m = 0.8 + 0.4 * rockNoise(lx * 1.7 + seed, lz * 1.7 + ly * 1.3);
        const a = lx * w * m, b = Math.max(ly, -0.35) * h * m, c = lz * d * m;   // flat underneath, sunk into the ground
        return [x + ux * a - nx * c, y + b, z + uz * a - nz * c];
      });
      tri(v[0], v[1], v[2], k);
    }
  };
  for (const list of runs.values()) {
    const R = list[0].region, L0 = list[0].line, ux0 = L0.x1 - L0.x0, uz0 = L0.z1 - L0.z0, l0 = Math.hypot(ux0, uz0) || 1, ux = ux0 / l0, uz = uz0 / l0;
    const nx = L0.nx, nz = L0.nz, along = (x, z) => (x - L0.x0) * ux + (z - L0.z0) * uz;
    const spans = list.map(s => { const a = along(s.line.x0, s.line.z0), b = along(s.line.x1, s.line.z1); return [Math.min(a, b), Math.max(a, b), s]; }).sort((p, q) => p[0] - q[0]);
    const merged = [];   // runs of touching pieces
    for (const sp of spans) { const last = merged[merged.length - 1]; if (last && sp[0] - last[1] < 0.05) { last[1] = Math.max(last[1], sp[1]); last[2].push(sp[2]); } else merged.push([sp[0], sp[1], [sp[2]]]); }
    const base = new THREE.Color(HC ? HC.rock : R.src.wall ?? 0xa8804c);
    const band = [base, new THREE.Color(HC ? HC.rock2 : base.clone().multiplyScalar(0.88)), new THREE.Color(HC ? HC.rock3 : base.clone().multiplyScalar(1.08))].map(c => c.clone().multiplyScalar(C.shade));
    const lip = new THREE.Color(HC ? HC.grass : R.src.floor ?? 0x5c9a4c);
    const floor = (x, z) => R.floorAt(x + nx * 0.3, z + nz * 0.3);
    for (const [a0, a1, parts] of merged) {
      const len = a1 - a0, top = parts.reduce((m, s) => Math.max(m, s.y1 - Math.max(floor(s.line.x0, s.line.z0), floor(s.line.x1, s.line.z1))), 0);   // its height over the floor
      if (top <= C.tall) {   // a rim of boulders, gaps between them
        for (let d = a0 + 0.3, i = 0; d < a1 - 0.2; i++) {
          const bx = L0.x0 + ux * d, bz = L0.z0 + uz * d, q = rockNoise(bx * 0.9, bz * 0.9), w = C.boulder * (0.35 + 0.35 * q), h = top * (0.55 + 0.6 * rockNoise(bz * 1.3, bx * 1.3));
          const o = w * 0.9 - C.intrude;   // its middle out past the line: at most `intrude` of it over the way
          lump(bx - nx * o, floor(bx, bz) - 0.1, bz - nz * o, w, h, w * 0.9, ux, uz, nx, nz, band[i % 3], i * 3.1);
          if (q > 0.55) lump(bx + ux * w * 0.6 - nx * (o + w * 0.9), floor(bx, bz) - 0.1, bz + uz * w * 0.6 - nz * (o + w * 0.9), w * 0.6, h * 0.6, w * 0.6, ux, uz, nx, nz, band[(i + 1) % 3], i * 1.7 + 5);   // one behind
          d += w * 1.6 + C.gap * rockNoise(bx * 2.1, bz * 2.1);
        }
        continue;
      }
      const cols = Math.max(1, Math.round(len / C.step)), rows = Math.max(3, Math.round(top / C.row));
      // a column of the face: points from the foot to the crest, then the lip going back
      const column = c => {
        // (pass 404) the two end columns 10 cm in from the run's ends: an end's closing fan stood in the plane of the floor
        // slab's own side there (Mosshorn's shelves: three z-fights of 10-12 m2, tools/glitch-sweep.cjs zfight); 2 and 4 cm met a
        // rail's and its cap's ends, which stand a hair proud
        const ins = Math.min(0.1, len * 0.25), d = c === 0 ? a0 + ins : c === cols ? a1 - ins : a0 + len * c / cols, bx = L0.x0 + ux * d, bz = L0.z0 + uz * d, f = floor(bx, bz);
        const end = c === 0 || c === cols, h = top * (1 - C.ragged / 2 + C.ragged * rockNoise(bx * 0.45, bz * 0.45)) * (end ? 0.8 : 1);
        const shelf = rockNoise(bx * 0.25 + 7, bz * 0.25) > 0.5 ? C.ledge : 0, at = Math.max(2, Math.round(rows * (0.4 + 0.25 * rockNoise(bz * 0.3, bx * 0.3))));   // never at the foot
        const pts = [];
        for (let r = 0; r <= rows; r++) {
          const t = r / rows, y = f - C.foot + (h + C.foot) * t;
          let out = C.lean * h * Math.pow(t, 1.3) + (r > 0 && !end ? C.jag * rockNoise(bx * 0.7 + y * 0.6, bz * 0.7 - y * 0.5) : 0);
          if (r >= at && r > 1) out += shelf;                                                  // a ledge part way up
          if (r <= 1 && !end) out -= C.intrude * rockNoise(bx * 1.3, bz * 1.3 + r);              // the foot wobbles, onto the way a little
          if (r === at && shelf) pts.push([bx - nx * (out - shelf), y - 0.15, bz - nz * (out - shelf)]);   // the ledge's lip, then its back
          pts.push([bx - nx * out, r === at && shelf ? y - 0.15 : y, bz - nz * out]);
        }
        const crest = pts[pts.length - 1];
        pts.push([crest[0] - nx * C.land * 0.5, crest[1] + 0.05, crest[2] - nz * C.land * 0.5]);
        pts.push([crest[0] - nx * C.land, crest[1] - 0.1, crest[2] - nz * C.land]);
        const back = C.land + 1 + (h + C.foot) * C.fall;   // and down the far side to the ground, a ridge, never a shell
        pts.push([crest[0] - nx * back, f - C.foot, crest[2] - nz * back]);
        return pts;
      };
      // every column the same count of points: a column with no ledge repeats one
      const P = []; for (let c = 0; c <= cols; c++) P.push(column(c));
      const n = Math.max(...P.map(p => p.length));
      for (const p of P) while (p.length < n) p.splice(1, 0, p[1].slice());
      const tint = (p, r) => r === n - 2 ? band[1] : r >= n - 4 ? lip : band[Math.floor((p[1] * 0.8 + rockNoise(p[0] * 0.08, p[2] * 0.08) * 2.4) % 3 + 3) % 3];
      for (let c = 0; c < cols; c++) for (let r = 0; r < n - 1; r++) {
        const p = P[c][r], q = P[c + 1][r], qq = P[c + 1][r + 1], pp = P[c][r + 1], k = tint(p, r);
        tri(p, pp, q, k); tri(q, pp, qq, k);
      }
      for (const [c, flip] of [[0, false], [cols, true]]) {   // the two ends, closed: a fan from the foot of the lip
        const Q = P[c], o = Q[Q.length - 1], k = band[1];
        for (let r = 0; r < Q.length - 2; r++) flip ? tri(o, Q[r], Q[r + 1], k) : tri(o, Q[r + 1], Q[r], k);
      }
      for (let d = a0 + 0.5, i = 0; d < a1 - 0.4; d += C.scree, i++) {   // scree along the foot
        const bx = L0.x0 + ux * d, bz = L0.z0 + uz * d, q = rockNoise(bx * 1.9, bz * 1.9);
        if (q < 0.45) continue;
        const w = 0.14 + 0.22 * q, o = C.intrude * 0.6;
        lump(bx + nx * o, floor(bx, bz) - 0.04, bz + nz * o, w, w * 0.7, w, ux, uz, nx, nz, band[(i + 2) % 3], i * 2.3);
      }
    }
  }
  stone.dispose();
  if (!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  mat.userData.weathered = 'rock';   // rock, not dressed stone: js/visuals.js weather() leaves it be (no block lines)
  G.add(new THREE.Mesh(g, mat));
}
// A polygon slab (a shaped room's floor, pass 241): its outline from y0 to y1.
function addPolySlab(G, poly, y0, y1, mat) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
  const m = new THREE.Mesh(g, mat); G.add(m); return m;
}
// A ramp: a sloped slab, or (stairs) a flight of steps; either way it collides as a smooth slope.
// A turned ramp (pass 241) is built unturned about its centre in a group of its own, and the group turned.
function buildRamp(G, R, mat, L) {
  if (R.src.turn) {
    const r = R.src.rect, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, g = new THREE.Group();
    g.position.set(cx, 0, cz); g.rotation.y = -R.src.turn; G.add(g);
    const R0 = makeRegion({ ...R.src, turn: 0, rect: [r[0] - cx, r[1] - cx, r[2] - cz, r[3] - cz] }, 'ramp', { wallHeight: R.height });
    return buildRamp(g, R0, mat);
  }
  const H = CONFIG.height, [x0, x1, z0, z1] = R.rect, ax = R.axis === 'x';
  const a0 = ax ? x0 : z0, a1 = ax ? x1 : z1, len = a1 - a0, width = ax ? z1 - z0 : x1 - x0, mid = ax ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const f = s => ax ? R.floorAt(s) : R.floorAt(0, s), base = R.lo - H.slab;
  const block = (s0, s1, top) => {   // a box across the ramp from s0 to s1 along it, from the base up to `top`
    const h = top - base, c = (s0 + s1) / 2;
    if (h <= 0.02) return;
    if (ax) addBox(G, s1 - s0, h, width, mat, c, base + h / 2, mid); else addBox(G, width, h, s1 - s0, mat, mid, base + h / 2, c);
  };
  if (R.src.stairs) {   // each step reaches the slope's height at its middle, plus half a step
    const n = Math.max(1, Math.round((R.hi - R.lo) / H.stairStep)), run = len / n, half = (R.hi - R.lo) / n / 2;
    // (pass 268) the top step a hair under the floor it climbs to, where the two overlap (they flickered)
    for (let i = 0; i < n; i++) block(a0 + i * run, a0 + (i + 1) * run, Math.min(f(a0 + (i + 0.5) * run) + half, R.hi - CONFIG.rooms.floorLift));
    return;
  }
  const rise = f(a1) - f(a0), slope = Math.hypot(len, rise);
  const m = ax ? addBox(G, slope, H.slab, width, mat, (a0 + a1) / 2, (f(a0) + f(a1)) / 2 - H.slab / 2, mid)
               : addBox(G, width, H.slab, slope, mat, mid, (f(a0) + f(a1)) / 2 - H.slab / 2, (a0 + a1) / 2);
  if (ax) m.rotation.z = Math.atan2(rise, len); else m.rotation.x = -Math.atan2(rise, len);
  // A stepped wedge underneath, so the slope never shows daylight from the side.
  for (let s = a0; s < a1 - 1e-6; s += H.segment) { const s1 = Math.min(a1, s + H.segment); block(s, s1, Math.min(f(s), f(s1)) - H.slab * 0.6); }
}
const BUILDERS = { arena: buildArena, hall: buildHall, rooms: buildRooms };

// The geometry of the current level. Built when the level starts and torn down when another one does.
let stage = null;
// What a stage owns goes with it: geometry, and the materials of its meshes, points, sprites and lines (dust, smoke,
// bonfire embers, flame glows). Kept: the shared MAT set, anything marked `userData.shared` / `realmShared`, and every
// texture (the library's, the weathered stone's and visuals' glow and banner cloth are all shared across stages).
function disposeStageObject(o, keep) {
  if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
  if (!o.material || !(o.isMesh || o.isPoints || o.isSprite || o.isLine)) return;
  for (const m of Array.isArray(o.material) ? o.material : [o.material])
    if (!keep.has(m) && !m.userData.shared && !m.userData.realmShared) retireMaterial(m);
}
// Shader programs outlive the materials that compiled them: each program a retired material used keeps one extra use
// (three.js r160 deletes a program when its use count reaches 0), so the next stage or body made of the same kinds of
// material, or a stage seen again, compiles nothing. Bounded by the number of distinct programs, not by rebuilds.
const keptPrograms = new Set();
function retireMaterial(m) {
  const p = renderer.properties.get(m).currentProgram;
  if (p && !keptPrograms.has(p)) { keptPrograms.add(p); p.usedTimes++; }
  m.dispose();
}
const retiredStages = [];
function flushRetiredStages() {
  const keep = new Set(Object.values(MAT));
  for (const g of retiredStages) g.traverse(o => disposeStageObject(o, keep));
  retiredStages.length = 0;
}
function loadStage(def) {
  if (stage && stage.id === def.id) return stage;
  if (stage) {
    scene.remove(stage.group);
    // Disposed after the next stage's first draw: its materials would otherwise take their shader programs with them,
    // and the new stage (the same kinds of material) would compile them all again in its first frame.
    if (retiredStages.length) flushRetiredStages();   // never drawn in between (a host without drawing): no pile-up
    retiredStages.push(stage.group);
    for (let i = flames.length - 1; i >= 0; i--) if (flames[i].group === stage.group) flames.splice(i, 1);
    for (let i = dust.length - 1; i >= 0; i--) if (dust[i].group === stage.group || dust[i].group.parent === stage.group) dust.splice(i, 1);
  }
  lightSink = def.cull ? [] : null;
  const built = BUILDERS[def.layout](def);
  if (lightSink) {   // culled level: the sources stay out of the scene; a fixed pool of real lights stands in
    built.lightSources = lightSink;
    const localLights = CONFIG.cull.maxLights - Math.max(...Object.values(CONFIG.VISUALS.effectLight.counts));
    built.lightPool = Array.from({ length: localLights }, () => { const l = new THREE.PointLight(0xffffff, 0, 1, 1); built.group.add(l); return l; });
  }
  lightSink = null;
  scene.add(built.group);
  applyAtmosphere(def);
  late.visuals.dressStage(def, built);   // rendering-only dressing and per-level look (section 9b)
  stage = { id: def.id, ...built };
  return stage;
}

late.register({ get canvas() { return canvas; }, get renderer() { return renderer; }, get scene() { return scene; }, get camera() { return camera; }, get moonLight() { return moonLight; }, get ambientLight() { return ambientLight; }, get applyAtmosphere() { return applyAtmosphere; }, set applyAtmosphere(v) { applyAtmosphere = v; }, get flames() { return flames; }, get lightSink() { return lightSink; }, set lightSink(v) { lightSink = v; }, get addLight() { return addLight; }, set addLight(v) { addLight = v; }, get dust() { return dust; }, get MAT() { return MAT; }, get addBox() { return addBox; }, get addFloor() { return addFloor; }, set addFloor(v) { addFloor = v; }, get addDust() { return addDust; }, set addDust(v) { addDust = v; }, get addFlame() { return addFlame; }, set addFlame(v) { addFlame = v; }, get addBonfire() { return addBonfire; }, set addBonfire(v) { addBonfire = v; }, get buildPortcullis() { return buildPortcullis; }, set buildPortcullis(v) { buildPortcullis = v; }, get buildArenaBackdrop() { return buildArenaBackdrop; }, set buildArenaBackdrop(v) { buildArenaBackdrop = v; }, get buildArena() { return buildArena; }, set buildArena(v) { buildArena = v; }, get buildArenaRuins() { return buildArenaRuins; }, set buildArenaRuins(v) { buildArenaRuins = v; }, get SEA() { return SEA; }, get buildArenaSea() { return buildArenaSea; }, set buildArenaSea(v) { buildArenaSea = v; }, get bakedMerged() { return bakedMerged; }, set bakedMerged(v) { bakedMerged = v; }, get buildHall() { return buildHall; }, set buildHall(v) { buildHall = v; }, get buildRooms() { return buildRooms; }, set buildRooms(v) { buildRooms = v; }, get floorSeams() { return floorSeams; }, set floorSeams(v) { floorSeams = v; }, get buildTrapFloor() { return buildTrapFloor; }, set buildTrapFloor(v) { buildTrapFloor = v; }, get placeTrap() { return placeTrap; }, set placeTrap(v) { placeTrap = v; }, get placeGate() { return placeGate; }, set placeGate(v) { placeGate = v; }, get gateHeadroom() { return gateHeadroom; }, set gateHeadroom(v) { gateHeadroom = v; }, get rockNoise() { return rockNoise; }, get buildRockFaces() { return buildRockFaces; }, set buildRockFaces(v) { buildRockFaces = v; }, get addPolySlab() { return addPolySlab; }, set addPolySlab(v) { addPolySlab = v; }, get buildRamp() { return buildRamp; }, set buildRamp(v) { buildRamp = v; }, get BUILDERS() { return BUILDERS; }, get stage() { return stage; }, set stage(v) { stage = v; }, get disposeStageObject() { return disposeStageObject; }, set disposeStageObject(v) { disposeStageObject = v; }, get keptPrograms() { return keptPrograms; }, get retireMaterial() { return retireMaterial; }, set retireMaterial(v) { retireMaterial = v; }, get retiredStages() { return retiredStages; }, get flushRetiredStages() { return flushRetiredStages; }, set flushRetiredStages(v) { flushRetiredStages = v; }, get loadStage() { return loadStage; }, set loadStage(v) { loadStage = v; } });
export { canvas, renderer, scene, camera, moonLight, ambientLight, applyAtmosphere, flames, lightSink, addLight, dust, MAT, addBox, addFloor, addDust, addFlame, addBonfire, buildPortcullis, buildArenaBackdrop, buildArena, buildArenaRuins, SEA, buildArenaSea, bakedMerged, buildHall, buildRooms, floorSeams, buildTrapFloor, placeTrap, placeGate, gateHeadroom, rockNoise, buildRockFaces, addPolySlab, buildRamp, BUILDERS, stage, disposeStageObject, keptPrograms, retireMaterial, retiredStages, flushRetiredStages, loadStage };

// Moved from js/lamp-light-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { ES } from './states.js';
import { events } from './events.js';
import { scene } from './scene.js';
import { lampLight } from './lamp-light.js';
import { groundFx, pooledFx } from './fx.js';
import { VIS, vTime } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Lamp beams drawn (pass 447, Starspire's rule; js/lamp-light.js): drawing only
// ============================================================================
// Each lamp near the player: its pillar and lens (built once per level), its beam as a warm wedge of light on the floor
// (bright at the lens, fading to its reach) and a faint cone through the air; a carried lamp (the Lamplighter's) the
// same from his lantern along his facing. A reflection a light falls on flares gold (a glow rising off it, eased in and
// out), so who can be hurt reads from across the fight; a blow ringing off one in the dark throws a pale ring.
// Reads state only (lampLight's clock, the zones' lamps, the foes' places). Pooled meshes; nothing allocated per frame.
const lampLightView = (() => {
  const C = VIS.lampBeam;
  const vert = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  // the floor's wedge: a unit disc cut to the beam's span round `uB` (a bearing: atan(x, z)), fading out to its rim
  const wedgeFrag = `uniform vec3 uColor; uniform float uB, uW, uA0, uA1; varying vec2 vP;
void main() {
  float d = length(vP); if (d > 1.0) discard;
  float a = atan(vP.x, -vP.y) - uB; a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
  float edge = 1.0 - smoothstep(uW * 0.5 - 0.05, uW * 0.5 + 0.02, abs(a));
  if (edge <= 0.0) discard;
  gl_FragColor = vec4(uColor, edge * mix(uA0, uA1, d) * (1.0 - smoothstep(0.85, 1.0, d)));
}`;
  const coneVert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const coneFrag = `uniform vec3 uColor; uniform float uA0, uA1; varying vec2 vUv;
void main() { float a = mix(uA1, uA0, vUv.y); if (a < 0.004) discard; gl_FragColor = vec4(uColor, a); }`;
  const glowFrag = `uniform vec3 uColor; uniform float uK; varying vec2 vUv;
void main() { float a = (1.0 - vUv.y) * uK; if (a < 0.004) discard; gl_FragColor = vec4(uColor, a); }`;
  const disc = new THREE.PlaneGeometry(2, 2);
  // a cone along +y from its tip (y 0) to its base (y 1), radius 1 at the base: scaled to the beam and turned along it
  const coneGeo = new THREE.CylinderGeometry(1, 0.04, 1, 18, 1, true).translate(0, 0.5, 0);
  const glowGeo = new THREE.CylinderGeometry(1, 0.75, 1, 12, 1, true).translate(0, 0.5, 0);
  const add = (m, order = 2) => { m.visible = false; m.renderOrder = order; m.frustumCulled = false; scene.add(m); pooledFx.push(m); return m; };
  const beams = Array.from({ length: C.pool }, () => {
    const wedge = add(new THREE.Mesh(disc, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: wedgeFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uColor: { value: new THREE.Color(C.color) }, uB: { value: 0 }, uW: { value: 0.5 }, uA0: { value: C.floor[0] }, uA1: { value: C.floor[1] } } })));
    wedge.rotation.x = -Math.PI / 2;
    const cone = add(new THREE.Mesh(coneGeo, new THREE.ShaderMaterial({ vertexShader: coneVert, fragmentShader: coneFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(C.color) }, uA0: { value: C.air[0] }, uA1: { value: C.air[1] } } })), 3);
    return { wedge, cone };
  });
  const flares = Array.from({ length: 16 }, () => add(new THREE.Mesh(glowGeo, new THREE.ShaderMaterial({ vertexShader: coneVert, fragmentShader: glowFrag, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(C.flareColor) }, uK: { value: 0 } } })), 3));
  // the lamps' pillars and lenses, built once per level (simple props: a moonstone shaft, a brass cage, the lens lit)
  let built = null; const props = [];
  const stone = new THREE.MeshLambertMaterial({ color: 0x8a8ca8 });
  const brass = new THREE.MeshLambertMaterial({ color: 0xc89a48 });
  const lensMat = new THREE.MeshBasicMaterial({ color: C.lens });
  const shaftGeo = new THREE.CylinderGeometry(0.55, 0.8, 1, 8).translate(0, 0.5, 0), capGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.3, 8);
  const cageGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.1, 6, 1, true), lensGeo = new THREE.IcosahedronGeometry(0.5, 0), roofGeo = new THREE.ConeGeometry(0.85, 0.8, 6);
  function build(game) {
    for (const m of props) { scene.remove(m); }
    props.length = 0; built = game.zones;
    for (const z of game.zones) for (const L of z.lamps || []) {
      const g = new THREE.Group(), foot = z.floor ?? 0, h = Math.max(1, L.y - foot);
      const shaft = new THREE.Mesh(shaftGeo, stone); shaft.scale.set(1, h - 0.6, 1); shaft.position.y = foot; g.add(shaft);
      const cap = new THREE.Mesh(capGeo, brass); cap.position.y = L.y - 0.55; g.add(cap);
      const cage = new THREE.Mesh(cageGeo, brass); cage.position.y = L.y; g.add(cage);
      const lens = new THREE.Mesh(lensGeo, lensMat); lens.position.y = L.y; lens.scale.setScalar(C.lensSize); g.add(lens);
      const roof = new THREE.Mesh(roofGeo, brass); roof.position.y = L.y + 0.95; g.add(roof);
      g.position.set(L.at[0], 0, L.at[1]); scene.add(g); props.push(g);
    }
  }
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  let n = 0, game = null;
  function draw(x, y, z, b, w, reach, carrier, L) {
    if (n >= beams.length) return;
    const B = beams[n++], floor = carrier ? carrier.y : (L && L.floorY !== undefined ? L.floorY : y - 3);
    const U = B.wedge.material.uniforms; U.uB.value = b; U.uW.value = w;
    B.wedge.scale.set(reach, reach, 1); B.wedge.position.set(x, floor + 0.07, z); B.wedge.visible = true;
    // the air's cone: from the lens out along the bearing, down to the floor at the reach's end
    const ex = x + Math.sin(b) * reach, ez = z + Math.cos(b) * reach, ey = floor + 0.3;
    dir.set(ex - x, ey - y, ez - z); const len = dir.length() || 1; dir.multiplyScalar(1 / len);
    B.cone.position.set(x, y, z); B.cone.quaternion.setFromUnitVectors(UP, dir);
    const r = Math.tan(w / 2) * len; B.cone.scale.set(r, len, r); B.cone.visible = true;
  }
  let last = -1;
  function render(g) {
    game = g; n = 0;
    const p = g.player;
    if (g.kind !== 'level' || !p || typeof lampLight === 'undefined' || !lampLight.on(g)) {
      for (const B of beams) B.wedge.visible = B.cone.visible = false;
      for (const f of flares) f.visible = false;
      if (props.length && g.zones !== built) build({ zones: [] });
      return;
    }
    if (g.zones !== built) {
      build(g);
      for (const q of g.zones) for (const L of q.lamps || []) L.floorY = q.floor ?? 0;   // (view only) the floor its wedge lies on
    }
    lampLight.beams(g, p.x, p.z, C.range, draw);
    for (let i = n; i < beams.length; i++) beams[i].wedge.visible = beams[i].cone.visible = false;
    const now = typeof vTime !== 'undefined' ? vTime.value : 0, dt = last < 0 ? 0 : clamp(now - last, 0, 0.1); last = now;
    const k = 1 - Math.exp(-C.rate * dt);
    let f = 0;
    for (const e of g.enemies) {
      if (!e.def.glass) continue;
      // a carrier flares to a blow from where the player stands (its front); a hidden statue keeps its secret
      const want = e.alive() && e.state !== ES.DORMANT && !e.hiding && Math.hypot(e.x - p.x, e.z - p.z) < C.range && lampLight.lit(e, g, e.def.glass.carry ? p : null) ? 1 : 0;
      e.lampK = (e.lampK || 0) + (want - (e.lampK || 0)) * k;
      if (e.lampK < 0.02 || f >= flares.length) continue;
      const m = flares[f++], r = (e.bodyRadius || 0.6) * 0.9, h = (e.height || 1.8) * 1.15;
      m.material.uniforms.uK.value = C.flare * e.lampK; m.scale.set(r, h, r); m.position.set(e.x, e.y, e.z); m.visible = true;
    }
    for (; f < flares.length; f++) flares[f].visible = false;
  }
  Game.renderHooks.push(render);
  // a blow rang off a reflection in the dark: a pale ring at its feet
  events.on('glassGlance', d => { if (typeof groundFx !== 'undefined') groundFx.ring(d.x, d.z, 1.6, C.glassColor, 0.35, d.y); });
  return { get drawn() { return n; } };
})();

late.register({ get lampLightView() { return lampLightView; } });
export { lampLightView };

// Moved from js/mend-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp, lerp } from './helpers.js';
import { scene } from './scene.js';
import { pooledFx } from './fx.js';
import { VIS } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Mend rings (pass 436, the Wreck Throne's rule; docs/story/wreckthrone-progress.md): drawing only
// ============================================================================
// A foe beaten to nothing that falls mending (Enemy.fallMending: alive, down, its `rise` running) wears a gold ring on the
// floor round it, a clock whose lit arc closes as it mends, and a gold glow rising off its body that brightens as it nears
// standing: who is about to get up reads from across the deck. A foe raising it (js/foe-moves.js `raise`) draws a gold
// thread from itself to the body while it works. Gone when it stands or is finished. It reads state only (mending,
// stateTime, downFor; raiseT and raiseOf for the thread, the host's own), so any level whose foes mend gets it.
// Pooled meshes; nothing allocated per frame; steady, never flashing (the glow only grows).
const mendRings = (() => {
  const C = VIS.mendRing;
  const vert = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const ringFrag = `uniform vec3 uColor; uniform float uOpacity, uW, uLeft; varying vec2 vP;
void main() {
  float d = length(vP), x = (d - (1.0 - uW)) / uW;                      // 0 at the band's inner edge, 1 at its outer
  if (x < -0.2 || x > 1.2) discard;
  float a = atan(vP.x, vP.y) / 6.28318 + 0.5;                            // 0..1 round the ring
  float lit = step(a, uLeft);                                            // the time still to mend, lit; the rest dim
  float band = 1.0 - smoothstep(0.8, 1.2, abs(x * 2.0 - 1.0));
  gl_FragColor = vec4(uColor * (0.6 + 0.6 * lit), band * uOpacity * (0.25 + 0.75 * lit));
}`;
  // the glow: an open cylinder (uv.y 0 at its foot), brightest low, fading up; additive
  const glowVert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const glowFrag = `uniform vec3 uColor; uniform float uK; varying vec2 vUv;
void main() { float a = (1.0 - vUv.y) * (1.0 - vUv.y) * uK; if (a < 0.004) discard; gl_FragColor = vec4(uColor, a); }`;
  const ringGeo = new THREE.PlaneGeometry(2, 2), glowGeo = new THREE.CylinderGeometry(1, 0.7, 1, 14, 1, true).translate(0, 0.5, 0);
  const threadGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const add = m => { m.visible = false; m.renderOrder = 2; m.frustumCulled = false; scene.add(m); pooledFx.push(m); return m; };
  const pool = Array.from({ length: C.pool }, () => {
    const ring = add(new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: ringFrag, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uColor: { value: new THREE.Color(C.color) }, uOpacity: { value: C.opacity }, uW: { value: 0.1 }, uLeft: { value: 1 } } })));
    ring.rotation.x = -Math.PI / 2;
    const glow = add(new THREE.Mesh(glowGeo, new THREE.ShaderMaterial({ vertexShader: glowVert, fragmentShader: glowFrag, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(C.glowColor) }, uK: { value: 0 } } })));   // pale over the sunset deck (additive gold vanished on it)
    return { ring, glow };
  });
  const threads = Array.from({ length: 2 }, () => add(new THREE.Mesh(threadGeo, new THREE.MeshBasicMaterial({ color: C.glowColor, transparent: true, opacity: 0.85, depthWrite: false }))));
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  function render(game) {
    let n = 0, t = 0;
    for (const e of game.enemies) {
      if (t < threads.length && e.raiseT > 0 && e.raiseOf && e.raiseOf.mending && e.alive()) {   // the raiser's thread, lantern height to the body
        const to = e.raiseOf, m = threads[t++], ax = e.x, ay = e.y + e.height * 0.45, az = e.z, bx = to.x, by = to.y + 0.3, bz = to.z;
        dir.set(bx - ax, by - ay, bz - az); const len = dir.length() || 1; dir.multiplyScalar(1 / len);
        m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); m.quaternion.setFromUnitVectors(UP, dir);
        m.scale.set(C.thread, len, C.thread); m.visible = true;
      }
      if (n >= pool.length || !e.mending || !e.alive() || !(e.downFor > 0)) continue;
      const P = pool[n++], r = (e.bodyRadius || 0.6) * (e.def.scale || 1) + C.pad, left = clamp(1 - e.stateTime / e.downFor, 0, 1);
      const U = P.ring.material.uniforms; U.uW.value = C.width / r; U.uLeft.value = left;
      P.ring.scale.set(r, r, 1); P.ring.position.set(e.x, e.y + 0.05, e.z); P.ring.visible = true;
      P.glow.material.uniforms.uK.value = lerp(C.glow[0], C.glow[1], 1 - left);
      P.glow.scale.set(r * C.glowW, C.glowH, r * C.glowW); P.glow.position.set(e.x, e.y, e.z); P.glow.visible = true;
    }
    for (; n < pool.length; n++) pool[n].ring.visible = pool[n].glow.visible = false;
    for (; t < threads.length; t++) threads[t].visible = false;
  }
  Game.renderHooks.push(render);
  return { live: () => pool.filter(P => P.ring.visible).map(P => P.ring.material.uniforms.uLeft.value) };
})();

late.register({ get mendRings() { return mendRings; } });
export { mendRings };

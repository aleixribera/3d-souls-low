// Moved from js/airline-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { events } from './events.js';
import { scene } from './scene.js';
import { airline } from './airline.js';
import { pooledFx, spawnBurst } from './fx.js';
import { VIS, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The air line, drawn (pass 446, Brassdeep's rule, js/airline.js; docs/story/brassdeep-progress.md): drawing only
// ============================================================================
// - The hoses: a thick hose from each line's first body to each of its partners, hanging from their backs and sagging
//   to the boards between them: who is whose reads across a fight. Each line of a fight its own hose colour (`hoses`), so
//   pairs read apart in a crowd.
// - A loose wound: a ring on the floor round the body, its lit arc draining while the wound waits for the partner's
//   blow (strike the partner now); then, as the air comes back, the hose to him runs bright with air (pulses travelling
//   to him) and the ring brightens: his wound is filling back. While it waits, each of his partners wears a full ring in
//   `strike` colour: strike here, now.
// - A wound sealed: a brass burst where the body stands. A body suiting up: a bigger brass burst.
// Steady, never flashing; reducedMotion() stills the travelling pulses (the hose just lights). Nothing allocated per
// frame; the hoses of the zones near the player only.
const airlineView = (() => {
  const C = VIS.airLine, SEG = C.segments, near2 = C.near * C.near;
  const add = m => { m.visible = false; m.frustumCulled = false; scene.add(m); pooledFx.push(m); return m; };
  const segGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  const hoses = Array.from({ length: C.pool }, () => Array.from({ length: SEG }, () => add(new THREE.Mesh(segGeo, new THREE.MeshBasicMaterial({ color: C.hose })))));
  const vert = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const ringFrag = `uniform vec3 uColor; uniform float uOpacity, uW, uLeft; varying vec2 vP;
void main() {
  float d = length(vP), x = (d - (1.0 - uW)) / uW;
  if (x < -0.2 || x > 1.2) discard;
  float a = atan(vP.x, vP.y) / 6.28318 + 0.5, lit = step(a, uLeft);
  float band = 1.0 - smoothstep(0.8, 1.2, abs(x * 2.0 - 1.0));
  gl_FragColor = vec4(uColor * (0.6 + 0.6 * lit), band * uOpacity * (0.25 + 0.75 * lit));
}`;
  const ringGeo = new THREE.PlaneGeometry(2, 2);
  const rings = Array.from({ length: C.pool }, () => {
    const m = add(new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: ringFrag, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uColor: { value: new THREE.Color(C.ring) }, uOpacity: { value: C.opacity }, uW: { value: 0.1 }, uLeft: { value: 1 } } })));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 2;
    return m;
  });
  const hoseCols = (C.hoses || [C.hose]).map(c => new THREE.Color(c)), strikeCol = new THREE.Color(C.strike || C.seal);
  let hoseCol = hoseCols[0];
  const airCol = new THREE.Color(C.air), ringCol = new THREE.Color(C.ring), pumpCol = new THREE.Color(C.pumpRing);
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const pts = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
  const SEAL = { color: C.seal, count: 14, speed: 4 }, SUIT = { color: C.seal, count: 50, speed: 6 }, at = { x: 0, y: 0, z: 0 };
  const burst = (e, B) => { if (typeof spawnBurst !== 'function' || !e) return; at.x = e.x; at.y = (e.y || 0) + (e.height || 1.8) * 0.6; at.z = e.z; spawnBurst(at, B); };
  events.on('airSeal', d => burst(d.body, SEAL));
  events.on('airSuit', d => burst(d.body, SUIT));
  let flow = 0;
  // the hose's back point on a body: behind its shoulders
  const backOf = (e, v) => { const h = (e.height || 1.8) * C.high, s = Math.sin(e.yaw || 0), k = Math.cos(e.yaw || 0), r = (e.bodyRadius || 0.6) * 0.5; return v.set(e.x - s * r, (e.y || 0) + h, e.z - k * r); };
  function hose(i, A, B, toB) {   // toB: air runs to B (0 none, 1 pumping); the segments sag between them
    const segs = hoses[i];
    backOf(A, a); backOf(B, b);
    const span = Math.hypot(b.x - a.x, b.z - a.z), sag = Math.min(Math.min(a.y, b.y) - Math.min(A.y || 0, B.y || 0) - 0.06, span * C.sag);
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG; pts[k].lerpVectors(a, b, t); pts[k].y -= sag * 4 * t * (1 - t);
    }
    for (let k = 0; k < SEG; k++) {
      const m = segs[k]; c.copy(pts[k + 1]).sub(pts[k]); const len = c.length() || 0.01; dir.copy(c).multiplyScalar(1 / len);
      m.position.copy(pts[k]).addScaledVector(c, 0.5); m.quaternion.setFromUnitVectors(UP, dir); m.scale.set(C.width, len + C.width, C.width);
      let g = 0;
      if (toB) g = reducedMotion() ? 0.7 : Math.max(0, Math.sin(((k + 0.5) / SEG) * C.pulses * Math.PI * 2 - flow)) ** 2;
      m.material.color.copy(hoseCol).lerp(airCol, g);
      m.visible = true;
    }
  }
  function render(game) {
    if (typeof airline === 'undefined' || !airline.on(game)) { for (const s of hoses) if (s[0].visible) for (const m of s) m.visible = false; for (const r of rings) r.visible = false; return; }
    const p = game.player, dt = game.renderDt || 0;
    if (!reducedMotion()) flow += dt * C.flow;
    let h = 0, r = 0;
    for (const z of game.zones) {
      if (!z.actors || !z.airLines || !p) continue;
      const lead = z.actors[0]; if (!lead) continue;
      const dx = lead.x - p.x, dz = lead.z - p.z; if (dx * dx + dz * dz > near2) continue;
      let li = 0;
      for (const word in z.airLines) {
        const list = z.airLines[word];
        hoseCol = hoseCols[li++ % hoseCols.length];
        let A = null; for (const e of list) if (e.alive()) { A = e; break; }
        if (!A) continue;
        // one hose a pair, its air running to whichever end is pumping (the hub's own pumping: drawn from the far end)
        const hub = airline.pumping(A);
        for (const B of list) {
          if (B === A || !B.alive() || h >= hoses.length) continue;
          if (hub) hose(h++, B, A, 1); else hose(h++, A, B, airline.pumping(B) ? 1 : 0);
        }
        // a wound waiting on this line: its partners wear the strike ring
        let waiting = null; for (const e of list) if (e.alive() && airline.loose(e) > 0 && !airline.pumping(e)) { waiting = e; break; }
        if (waiting) for (const e of list) {
          if (r >= rings.length || e === waiting || !e.alive() || airline.loose(e) > 0) continue;
          const R = rings[r++], rad = (e.bodyRadius || 0.6) * (e.def.scale || 1) * 0.7 + C.pad, U = R.material.uniforms;
          U.uW.value = C.ringWidth / rad; U.uLeft.value = 1; U.uColor.value.copy(strikeCol); U.uOpacity.value = C.opacity;
          R.scale.set(rad, rad, 1); R.position.set(e.x, (e.y || 0) + 0.05, e.z); R.visible = true;
        }
        for (const e of list) {
          if (r >= rings.length || !e.alive() || !(airline.loose(e) > 0)) continue;
          const R = rings[r++], rad = (e.bodyRadius || 0.6) * (e.def.scale || 1) * 0.7 + C.pad, U = R.material.uniforms, pump = airline.pumping(e);
          U.uW.value = C.ringWidth / rad; U.uLeft.value = pump ? 1 : clamp(airline.clock(e) / Math.max(0.01, game.level.airline.hold), 0, 1);
          U.uColor.value.copy(pump ? pumpCol : ringCol); U.uOpacity.value = pump ? C.pumpOpacity : C.opacity;
          R.scale.set(rad, rad, 1); R.position.set(e.x, (e.y || 0) + 0.05, e.z); R.visible = true;
        }
      }
    }
    for (; h < hoses.length; h++) if (hoses[h][0].visible) for (const m of hoses[h]) m.visible = false;
    for (; r < rings.length; r++) rings[r].visible = false;
  }
  Game.renderHooks.push(render);
  return { live: () => ({ hoses: hoses.filter(s => s[0].visible).length, rings: rings.filter(R => R.visible).length }) };
})();

late.register({ get airlineView() { return airlineView; } });
export { airlineView };

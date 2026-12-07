// Moved from js/load-drop.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { ES } from './states.js';
import { scene } from './scene.js';
import { pooledFx } from './fx.js';
import { VIS, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The dropped load (pass 446, Brassdeep's craneman; drawing only): a bolt hit's `look: 'load'` (js/storm-rend.js draws
// its amber mark on the floor). Through the wind-up a salvage load hangs on its rope high over the mark, swaying a
// little and lowering as the drop nears; at the strike it falls onto the mark and sits there through the strike, then
// is gone. Flat bold colour with an ink shell (the game's cel look). VIS.stormRend.load; nothing allocated per frame.
// ============================================================================
const loadDrop = (() => {
  const C = VIS.stormRend.load, POOL = 6;
  const add = m => { m.visible = false; m.frustumCulled = false; scene.add(m); pooledFx.push(m); return m; };
  // The load: a box, its top lighter than its sides (vertex colours), with an ink shell drawn inside out.
  const box = new THREE.BoxGeometry(C.size, C.size * 0.8, C.size), col = [], top = new THREE.Color(C.top), side = new THREE.Color(C.body);
  const nrm = box.attributes.normal;
  for (let i = 0; i < nrm.count; i++) { const c = nrm.getY(i) > 0.5 ? top : side; col.push(c.r, c.g, c.b); }
  box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const bodyMat = new THREE.MeshBasicMaterial({ vertexColors: true }), inkMat = new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide });
  const ropeGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 5, 1, true); ropeGeo.translate(0, 0.5, 0);
  const ropeMat = new THREE.MeshBasicMaterial({ color: C.rope });
  const loads = Array.from({ length: POOL }, () => {
    const body = add(new THREE.Mesh(box, bodyMat)), ink = new THREE.Mesh(box, inkMat), rope = add(new THREE.Mesh(ropeGeo, ropeMat));
    ink.scale.setScalar(1.08); body.add(ink);
    return { body, rope };
  });
  function render(game) {
    let n = 0;
    for (const e of game.enemies) {
      const B = e.bolt, a = e.alive() ? e.attack : null, h = a && a.hits[e.hitIndex];
      if (!B || !h || !h.bolt || h.bolt.look !== 'load' || B.key !== e.attackNo * 64 + e.hitIndex || n >= POOL) continue;
      let lift;
      if (e.state === ES.WINDUP) {
        const t = clamp(e.stateTime / h.startup, 0, 1);
        lift = C.height * (1 - 0.3 * t);
      } else if (e.state === ES.ACTIVE) lift = C.height * (1 - clamp(e.stateTime / (h.active * 0.6), 0, 1)) ** 2;
      else continue;
      const L = loads[n++], calm = typeof reducedMotion === 'function' && reducedMotion();
      const sway = calm || e.state !== ES.WINDUP ? 0 : C.sway * Math.sin(e.stateTime * 2.4);   // a slow swing, well under 3 Hz
      const y = B.y + C.size * 0.4 + lift;
      L.body.position.set(B.x + sway, y, B.z); L.body.rotation.set(0, e.attackNo * 0.7, sway * 0.15); L.body.visible = true;
      L.rope.position.set(B.x + sway, y + C.size * 0.4, B.z); L.rope.scale.set(1, C.height * 2, 1); L.rope.visible = true;
    }
    for (let i = n; i < POOL; i++) { loads[i].body.visible = false; loads[i].rope.visible = false; }
  }
  Game.renderHooks.push(render);
  return { live: () => loads.filter(L => L.body.visible).length };
})();

late.register({ get loadDrop() { return loadDrop; } });
export { loadDrop };

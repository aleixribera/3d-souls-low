// Moved from js/ring-ropes-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { events } from './events.js';
import { scene } from './scene.js';
import { ringRopes } from './ring-ropes.js';
import { groundFx } from './fx.js';
import { VIS } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The ring's ropes, drawn (pass 444, Bellbrawl's rule, js/ring-ropes.js; docs/story/bellbrawl-progress.md): drawing only
// ============================================================================
// - Every rope of every ring in the level: three strands (white, red, white: the white reads on the red decks) along each rope segment the rule plays on,
//   a post wherever the rope turns or ends.
// - A body meeting the ropes (`ropeBounce`) bows the three strands of that segment out at the point it met them, then
//   they spring back, a ring of dust where it met them: the player sees which rope threw him, and where.
// - A flying body (thrown, or off the ropes) trails dust along the floor every `trail` s: its path reads from across
//   the ring (pass 444's reader: a thrown foe "simply appeared" by the far rope).
// - A thrown foe's drawn body leaves the floor and lies back along its flight (head first the way it flies), easing back
//   down once it lands: the second reader saw the throw "drift and stand like any staggered enemy". Drawing only: the
//   rig's root is tilted and lifted after it is placed, its shadow left on the floor; nothing in the simulation moves.
// Built once per level in two InstancedMeshes (strands in two halves each, so a bow is a V; posts); a bow only rewrites
// the matrices of its own segment. Nothing allocated per frame; nothing flashes.
const ringRopesView = (() => {
  const C = VIS.ringRopes, UP = new THREE.Vector3(0, 1, 0);
  const strandGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true); strandGeo.translate(0, 0.5, 0);
  const postGeo = new THREE.CylinderGeometry(0.85, 1, 1, 8); postGeo.translate(0, 0.5, 0);
  const mat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), ax = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  let built = null;   // { level, strands, posts, segs: [{ ax, az, bx, bz, nx, nz, y, base }], ringAt: Map(zone id -> first seg), bow: Float32Array, at: Float32Array, live }

  function clear() {
    if (!built) return;
    for (const m of [built.strands, built.posts]) if (m) { scene.remove(m); m.material.dispose(); m.dispose(); }   // the geometries are shared
    built = null;
  }
  // one strand half, from a to b
  function half(i, A, B) {
    d.subVectors(B, A); const len = d.length() || 1e-4; d.divideScalar(len);
    q.setFromUnitVectors(UP, d); s.set(C.strand, len, C.strand);
    built.strands.setMatrixAt(i, m4.compose(A, q, s));
  }
  function place(k) {   // segment k's three strands, bowed out by built.bow[k] at built.at[k] along it
    const S = built.segs[k], t = built.at[k], o = built.bow[k];
    for (let h = 0; h < 3; h++) {
      const y = S.y + C.heights[h], mx = S.ax + (S.bx - S.ax) * t + S.nx * o, mz = S.az + (S.bz - S.az) * t + S.nz * o, i = (S.base + h) * 2;
      a.set(S.ax, y, S.az); b.set(mx, y, mz); half(i, a, b);
      a.set(S.bx, y, S.bz); half(i + 1, b, a);
    }
  }
  function build(game) {
    clear();
    const rings = ringRopes.rings(game), segs = [], ringAt = new Map(), posts = [];
    for (const R of rings) {
      ringAt.set(R.zone.id, segs.length);
      for (const g of R.segs) segs.push({ ...g, y: R.y, base: segs.length * 3 });
      // a post at each end of a rope where no next rope carries on straight
      for (const g of R.segs) for (const [x, z, dx, dz] of [[g.ax, g.az, g.bx - g.ax, g.bz - g.az], [g.bx, g.bz, g.ax - g.bx, g.az - g.bz]]) {
        const l = Math.hypot(dx, dz) || 1;
        const on = R.segs.some(h => h !== g && [[h.ax, h.az, h.bx - h.ax, h.bz - h.az], [h.bx, h.bz, h.ax - h.bx, h.az - h.bz]].some(([hx, hz, ex, ez]) =>
          Math.hypot(hx - x, hz - z) < 0.3 && (ex * dx + ez * dz) / (l * (Math.hypot(ex, ez) || 1)) < -C.straight));
        if (!on && !posts.some(p => Math.hypot(p[0] - x, p[1] - z) < 0.5)) posts.push([x, z, R.y]);
      }
    }
    built = { level: game.level, segs, ringAt, bow: new Float32Array(segs.length), at: new Float32Array(segs.length).fill(0.5), live: new Set(), strands: null, posts: null };
    if (!segs.length) return;
    built.strands = new THREE.InstancedMesh(strandGeo, mat(), segs.length * 6);
    for (let k = 0; k < segs.length; k++) {
      place(k);
      for (let h = 0; h < 3; h++) { col.setHex(h === 1 ? C.red : C.white); built.strands.setColorAt((segs[k].base + h) * 2, col); built.strands.setColorAt((segs[k].base + h) * 2 + 1, col); }
    }
    built.posts = new THREE.InstancedMesh(postGeo, mat(), Math.max(1, posts.length));
    col.setHex(C.post);
    posts.forEach(([x, z, y], i) => { a.set(x, y, z); s.set(C.postR, C.postH, C.postR); built.posts.setMatrixAt(i, m4.compose(a, q.identity(), s)); built.posts.setColorAt(i, col); });
    built.posts.count = posts.length;
    for (const m of [built.strands, built.posts]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; scene.add(m); }
  }
  events.on('ropeBounce', e => {
    if (!built || !built.strands || !built.ringAt.has(e.ring)) return;
    const k = built.ringAt.get(e.ring) + e.seg;
    if (k >= built.segs.length) return;
    built.bow[k] = C.bow; built.at[k] = clamp(e.at, 0.08, 0.92); built.live.add(k);
    if (typeof groundFx !== 'undefined') { groundFx.ring(e.x, e.z, C.hitRing, C.white, 0.7, e.y); groundFx.puff(e.x, e.z, C.hitDust, e.y, 1.4); }
  });
  // the trail: a puff under each flying body every C.trail s (Map.forEach with a bound callback: nothing allocated)
  let trailT = 0;
  const trailOne = (F, b) => { groundFx.puff(b.x, b.z, C.trailDust, b.y || 0, 0.5); };
  // the flung pose: body -> { k (0 on the floor .. 1 flying), ax, az (the tilt axis) }
  const flung = new Map();
  function pose(game, F, dt) {
    if (F) for (const [b, f] of F) {
      if (f.self || b === game.player || !b.rig) continue;
      let P = flung.get(b); if (!P) flung.set(b, P = { k: 0, ax: 0, az: 0 });
      const sp = Math.hypot(f.vx, f.vz) || 1; P.ax = f.vz / sp; P.az = -f.vx / sp;   // up x the flight: tilts the head the way it flies
    }
    if (!flung.size) return;
    const e = 1 - Math.exp(-C.ease * dt);
    for (const [b, P] of flung) {
      const R = b.rig.root, on = F && F.has(b) && b.alive();
      P.k += ((on ? 1 : 0) - P.k) * e;
      if (P.k < 0.01 || !R.parent) { R.rotation.x = R.rotation.z = 0; flung.delete(b); continue; }
      const yaw = R.rotation.y;
      qy.setFromAxisAngle(UP, yaw); ax.set(P.ax, 0, P.az);
      R.quaternion.setFromAxisAngle(ax, C.tilt * P.k).multiply(qy);
      R.position.y += C.lift * Math.sin(Math.PI * 0.5 * P.k);
    }
  }
  function render(game) {
    const on = typeof ringRopes !== 'undefined' && ringRopes.on(game);
    if (!on) { if (built) clear(); for (const [b] of flung) if (b.rig) b.rig.root.rotation.x = b.rig.root.rotation.z = 0; flung.clear(); return; }
    if (!built || built.level !== game.level) build(game);
    const F = ringRopes.flying(game);
    pose(game, F, game.renderDt || 0);
    trailT += game.renderDt || 0;
    if (trailT >= C.trail) { trailT = 0; if (F && F.size && typeof groundFx !== 'undefined') F.forEach(trailOne); }
    if (!built.live.size) return;
    const f = Math.exp(-C.spring * (game.renderDt || 0));
    for (const k of built.live) {
      built.bow[k] *= f;
      if (built.bow[k] < 0.01) { built.bow[k] = 0; built.live.delete(k); }
      place(k);
    }
    built.strands.instanceMatrix.needsUpdate = true;
  }
  Game.renderHooks.push(render);
  return { live: () => built ? { strands: built.strands ? built.strands.count : 0, posts: built.posts ? built.posts.count : 0, bowing: built.live.size } : null };
})();

late.register({ get ringRopesView() { return ringRopesView; } });
export { ringRopesView };

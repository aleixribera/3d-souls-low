// Moved from js/gilt-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { events } from './events.js';
import { world } from './world.js';
import { scene } from './scene.js';
import { groundFx, spawnBurst } from './fx.js';
import { reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { gilt } from './gilt.js';
import { late } from './late.js';
// ============================================================================
// The gilt, drawn (pass 433; js/gilt.js): drawing only
// ============================================================================
// Under every body that is gilding, a ring of gold on the ground fills round it as the gilt builds (the warning a player
// reads at the game camera: the ring closing under his own feet), and the body warms to gold; gilded, the ring is whole,
// the body solid gold and its pose held. A shattering throws gold leaf; a `gild` blow lands as a gold ring on the floor.
// The level's `wash` pools drawn: a shallow basin of water with a gilt rim and a spout. Built once per level; each frame
// only moves and tints what is built (no allocation).
const giltView = (() => {
  const GOLD = new THREE.Color(0xffc040), SEGS = 48, POOL = 28;
  const ringGeo = new THREE.RingGeometry(0.78, 1, SEGS, 1);
  const backGeo = new THREE.RingGeometry(0.78, 1, SEGS, 1);
  const rings = Array.from({ length: POOL }, () => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc848, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    const back = new THREE.MeshBasicMaterial({ color: 0x3a2a08, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(ringGeo.clone(), mat), b = new THREE.Mesh(backGeo, back);
    for (const o of [b, m]) { o.rotation.x = -Math.PI / 2; o.visible = false; o.renderOrder = 2; o.frustumCulled = false; scene.add(o); }
    return { m, b, mat };
  });
  const LEAF = { color: 0xffd060, count: 34, speed: 7 }, LEAF_SMALL = { color: 0xffd060, count: 12, speed: 4 };
  let pools = [], poolsOf = null;
  function buildPools(level) {
    for (const P of pools) { scene.remove(P); P.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
    pools = []; poolsOf = level;
    const W = level && level.gilt && level.gilt.wash; if (!W) return;
    for (const w of W) {
      const y = w.y ?? world.floorY(w.x, w.z, 60), g = new THREE.Group(); g.position.set(w.x, Number.isFinite(y) ? y : 0, w.z);
      const water = new THREE.Mesh(new THREE.CircleGeometry(w.r, 40), new THREE.MeshStandardMaterial({ color: 0x2a8aa8, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.9 }));
      water.rotation.x = -Math.PI / 2; water.position.y = 0.06; g.add(water);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(w.r, 0.16, 6, 48), new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.35, metalness: 0.6 }));
      rim.rotation.x = -Math.PI / 2; rim.position.y = 0.1; g.add(rim);
      const tile = new THREE.Mesh(new THREE.RingGeometry(w.r + 0.15, w.r + 0.7, 48), new THREE.MeshStandardMaterial({ color: 0x2a6a9a, roughness: 0.6 }));
      tile.rotation.x = -Math.PI / 2; tile.position.y = 0.03; g.add(tile);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.3, 10), new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.35, metalness: 0.6 }));
      spout.position.y = 0.65; g.add(spout);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfeaf4, transparent: true, opacity: 0.55, depthWrite: false }));
      jet.position.y = 1.55; jet.rotation.x = Math.PI; g.add(jet);
      scene.add(g); pools.push(g);
    }
  }
  function ringOn(R, b, k, gilded, t) {
    const n = Math.max(1, Math.round(SEGS * Math.min(1, k)));
    R.m.geometry.setDrawRange(0, n * 6);
    const s = (b.radius || 0.5) * 1.6 + 0.5, y = (b.y || 0) + 0.06;
    R.m.scale.setScalar(s); R.b.scale.setScalar(s); R.m.position.set(b.x, y + 0.01, b.z); R.b.position.set(b.x, y, b.z);
    R.m.rotation.z = (b.yaw || 0) - Math.PI / 2;
    const pulse = gilded ? 1 : k > 0.7 && !(typeof reducedMotion === "function" && reducedMotion()) ? 0.75 + 0.25 * Math.sin(t * 14) : 0.85;
    R.mat.opacity = 0.95 * pulse;
    R.m.visible = R.b.visible = true;
  }
  function draw(game) {
    if (poolsOf !== (game.level || null)) buildPools(game.level);
    const on = game.kind === 'level' && game.level && game.level.gilt;
    let used = 0;
    if (on) {
      const t = performance.now() / 1000;
      const E = game.enemies || [];
      for (let i = -1; i < E.length; i++) {
        const b = i < 0 ? game.player : E[i];
        if (!b || !b.alive || !b.alive()) continue;
        const k = gilt.of(b), gilded = b.gildedFor > 0;
        if (k < 0.02) continue;
        if (b.rig) b.rig.setTint(GOLD, gilded ? 0.85 : 0.5 * k * k);
        if (used < POOL) ringOn(rings[used++], b, k, gilded, t);
      }
    }
    for (let i = used; i < POOL; i++) rings[i].m.visible = rings[i].b.visible = false;
  }
  events.on('gilt', d => {
    if (d.stage === 'shatter') { spawnBurst({ x: d.x, y: d.y + 1.2, z: d.z }, LEAF); groundFx.ring(d.x, d.z, d.r || 3, 0xffc848, 0.9, d.y); }
    else if (d.stage === 'gilded') spawnBurst({ x: d.x, y: d.y + 0.8, z: d.z }, LEAF_SMALL);
    else if (d.stage === 'burst') { groundFx.ring(d.x, d.z, d.r, 0xffc848, 0.9, d.y); spawnBurst({ x: d.x, y: d.y + 0.4, z: d.z }, LEAF_SMALL); }
  });
  Game.renderHooks.push(draw);
  return { rings: () => rings, pools: () => pools };
})();

late.register({ get giltView() { return giltView; } });
export { giltView };

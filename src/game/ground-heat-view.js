// Moved from js/ground-heat-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { events } from './events.js';
import { world } from './world.js';
import { camera, scene } from './scene.js';
import { pooledFx } from './fx.js';
import { VIS, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { groundHeat } from './ground-heat.js';
import { late } from './late.js';
// ============================================================================
// Ground heat drawn (pass 437; js/ground-heat.js, CONFIG.heat.view): drawing only.
// ============================================================================
// - The flows: each lava channel a hard-edged strip of black cooled crust down the slope, split by glowing cracks,
//   always there and unlike the floor round it, so the ground can be read before it floods; its cracks brighter as the
//   mountain's next beat nears (alone: the beat's clock; with friends: steady). A channel about to flood turns red down
//   its whole length (its row of vents), then burns.
// - A rumble (a flood begins): the camera shakes a little if he is near it.
// - A vent (lit, about to burst): the ring red and full, the glow inside throbbing slower than 3 Hz (reducedMotion():
//   steady), tongues of fire licking up round its edge, brighter as the burst nears.
// - A burst: a column of flame up out of the vent, gone in a moment, and a ring out to its edge.
// - Burning ground: a scorch glow and a ring of flames, as the Captain's fires (js/ground-fire.js), dying at the end.
// Instanced meshes from a pool, nothing allocated per frame.
const groundHeatView = (() => {
  const V = CONFIG.heat.view, POOL = 64, FL = 9, BURSTS = 6, COL = 7;
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new THREE.CanvasTexture(c); };
  const disc = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const tongue = canvasTex(64, 128, g => {
    const r = g.createRadialGradient(32, 108, 1, 32, 96, 40); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0.25)');
    g.fillStyle = r; g.beginPath(); g.moveTo(34, 0); g.bezierCurveTo(40, 40, 58, 80, 46, 112); g.quadraticCurveTo(32, 128, 18, 112); g.bezierCurveTo(6, 84, 26, 50, 34, 0); g.fill();
    g.globalCompositeOperation = 'destination-in'; const u = g.createLinearGradient(0, 0, 0, 128);
    u.addColorStop(0, 'rgba(255,255,255,0)'); u.addColorStop(0.55, 'rgba(255,255,255,0.8)'); u.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = u; g.fillRect(0, 0, 64, 128); });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
  const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2);
  const ringGeo = new THREE.RingGeometry(0.86, 1, 48); ringGeo.rotateX(-Math.PI / 2);
  const flameGeo = new THREE.PlaneGeometry(1, 1); flameGeo.translate(0, 0.5, 0);
  const pool = (geo, mat, n, order) => { const m = new THREE.InstancedMesh(geo, mat, n); const k = new THREE.Color(0, 0, 0);
    for (let i = 0; i < n; i++) m.setColorAt(i, k);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; m.renderOrder = order;
    scene.add(m); if (typeof pooledFx !== 'undefined') pooledFx.push(m); return m; };
  const glows = pool(flat, new THREE.MeshBasicMaterial({ color: 0xffffff, map: disc, polygonOffset: true, polygonOffsetFactor: -3, ...add }), POOL, 2);
  const rings = pool(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, ...add }), POOL, 3);
  const flames = pool(flameGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, map: tongue, side: THREE.DoubleSide, ...add }), POOL * FL + BURSTS * COL, 3);
  const dummy = new THREE.Object3D(), col = new THREE.Color(), lit = new THREE.Color(V.lit), hot = new THREE.Color(V.burst);
  const fire = new THREE.Color(VIS.groundFire.fire), scorch = new THREE.Color(VIS.groundFire.scorch);
  const bursts = Array.from({ length: BURSTS }, () => ({ x: 0, y: 0, z: 0, r: 1, age: Infinity }));
  let nb = 0;
  events.on('heat', d => { if (d.stage !== 'burst') return; const b = bursts[nb++ % BURSTS]; b.x = d.x; b.y = d.y; b.z = d.z; b.r = d.r; b.age = 0; });
  let gi = 0, ri = 0, fi = 0;
  const glow = (x, y, z, r, c, k) => { if (gi >= POOL) return; dummy.position.set(x, y + 0.04, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, 1, r); dummy.updateMatrix();
    glows.setMatrixAt(gi, dummy.matrix); glows.setColorAt(gi++, col.copy(c).multiplyScalar(k)); };
  const ring = (x, y, z, r, c, k) => { if (ri >= POOL) return; dummy.position.set(x, y + 0.05, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, 1, r); dummy.updateMatrix();
    rings.setMatrixAt(ri, dummy.matrix); rings.setColorAt(ri++, col.copy(c).multiplyScalar(k)); };
  const flame = (x, y, z, w, h, c, k) => { if (fi >= flames.count || h <= 0.001) return; dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0); dummy.scale.set(w, h, 1); dummy.updateMatrix();
    flames.setMatrixAt(fi, dummy.matrix); flames.setColorAt(fi++, col.copy(c).multiplyScalar(k)); };
  // The crust: one strip a channel, built when the level changes (nothing allocated per frame).
  // its texture: black crust, a hard edge, jagged cracks of lava along it (drawn once; tiled down the channel's length)
  const crustTex = canvasTex(64, 256, g => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#0c0706'; g.fillRect(0, 0, 64, 256);
    for (let k = 0; k < 60; k++) { g.fillStyle = rnd() < 0.5 ? '#1a0f0c' : '#120a08'; g.fillRect(rnd() * 60, rnd() * 252, 2 + rnd() * 8, 2 + rnd() * 6); }   // cooled plates
    const crack = (x0, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); let x = x0; g.moveTo(x, 0);
      for (let y = 10; y < 246; y += 6 + rnd() * 12) { x = Math.max(8, Math.min(56, x + (rnd() - 0.5) * 18)); g.lineTo(x, y);
        if (rnd() < 0.18) { const bx = x + (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 10); g.lineTo(bx, y + 4 + rnd() * 6); g.moveTo(x, y); } }
      g.lineTo(x0, 256); g.stroke(); };   // ends where it began across: the strip tiles down its length with no seam
    crack(32, 5, '#c8280a'); crack(32, 2, '#ff8a2a'); crack(20, 2, '#a82008'); crack(44, 2, '#a82008');
    g.fillStyle = '#3a1208'; g.fillRect(0, 0, 3, 256); g.fillRect(61, 0, 3, 256); });   // a scorched lip each side
  crustTex.wrapT = THREE.RepeatWrapping;
  const crustMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: crustTex, polygonOffset: true, polygonOffsetFactor: -2, fog: true });
  let crust = null, crustOf = null;
  const crustFor = L => {
    if (crustOf === L) return crust; crustOf = L;
    if (crust) { scene.remove(crust); crust.dispose(); crust = null; }
    const F = (L && L.heat && L.heat.flows) || []; if (!F.length) return null;
    crust = new THREE.InstancedMesh(flat, crustMat, F.length); crust.frustumCulled = false; crust.renderOrder = 1;
    F.forEach(([[x0, z0], [x1, z1]], i) => { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = world.floorY(mx, mz, 99);
      dummy.position.set(mx, (Number.isFinite(y) ? y : 0) + 0.03, mz); dummy.rotation.set(0, Math.atan2(x1 - x0, z1 - z0), 0);
      dummy.scale.set(CONFIG.heat.ring * 0.55, 1, Math.hypot(x1 - x0, z1 - z0) / 2 + CONFIG.heat.ring * 0.3); dummy.updateMatrix(); crust.setMatrixAt(i, dummy.matrix); });
    crustTex.repeat.set(1, Math.max(1, Math.round(Math.max(...F.map(([[x0, z0], [x1, z1]]) => Math.hypot(x1 - x0, z1 - z0))) / 6)));
    scene.add(crust); return crust;
  };
  events.on('heat', d => { if (d.stage !== 'rumble' || !Game.player) return;
    if (Math.hypot(Game.player.x - d.x, Game.player.z - d.z) <= d.r + CONFIG.heat.wake * 0.5) Game.addShake(0.5, 0.12); });
  const finish = (m, n) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };
  function render(game) {
    gi = ri = fi = 0; flames.count = POOL * FL + BURSTS * COL;
    const L = game.level, dt = game.renderDt || CONFIG.step;
    if (game.kind === 'level' && L && L.heat) {
      const calm = typeof reducedMotion === 'function' && reducedMotion(), t = performance.now() / 1000, C = CONFIG.heat;
      const cr = crustFor(L);   // the crust: dim, brighter as the beat nears (eased: it wakes in the last part of the beat)
      if (cr) { const d = groundHeat.due(), k = 0.75 + 0.6 * d * d * d; cr.material.color.setScalar(k); cr.visible = true; }
      for (const v of groundHeat.vents()) {   // lit: red, throbbing (2.2 Hz, under the 3 Hz line), tongues licking up as it nears
        const near = 1 - clamp(v.shake / C.shake, 0, 1), throb = calm ? 0.8 : 0.65 + 0.35 * Math.sin(t * 2.2 * 6.283);
        ring(v.x, v.y, v.z, v.r, lit, 1.1); glow(v.x, v.y, v.z, v.r, lit, (0.5 + 0.5 * near) * throb);
        for (let j = 0; j < FL; j++) { const a = j / FL * 6.283 + v.no, lick = calm ? 1 : 0.8 + 0.2 * Math.sin(t * (8 + j) + j * 1.7);
          flame(v.x + Math.cos(a) * v.r * 0.85, v.y, v.z + Math.sin(a) * v.r * 0.85, 0.45, (0.3 + 0.9 * near) * lick, fire, 0.4 + 0.6 * near); }
      }
      for (const f of groundHeat.patches()) {   // burning ground: as the Captain's fires
        const up = Math.min(1, f.age / 0.3), down = clamp((f.time - f.age) / 0.8, 0, 1), k = up * down;
        if (k <= 0) continue;
        glow(f.x, f.y, f.z, f.r * 1.2, scorch, 0.55 * k);
        for (let j = 0; j < FL; j++) { const a = j / FL * 6.283 + f.no * 0.9, rr = j === 0 ? 0 : f.r * (0.45 + 0.25 * ((j * 7 + f.no) % 3) / 2);
          const lick = calm ? 1 : 0.8 + 0.2 * Math.sin(t * (9 + j) + f.no * 2.3 + j * 1.9);
          flame(f.x + Math.cos(a) * rr, f.y, f.z + Math.sin(a) * rr, 0.5 * f.r * (0.8 + 0.3 * k), 1.1 * f.r * (j === 0 ? 1.15 : 0.6 + 0.12 * ((j + f.no) % 4)) * k * lick, fire, 0.9 * k); }
      }
      for (const b of bursts) {   // the burst: a column of flame up out of the vent, and a ring out to its edge
        if (b.age > 0.7) continue;
        b.age += dt; const k = 1 - b.age / 0.7, rise = Math.min(1, b.age / 0.12);
        ring(b.x, b.y, b.z, b.r * (0.6 + 0.6 * rise), hot, k * 1.2);
        for (let j = 0; j < COL; j++) { const a = j / COL * 6.283, rr = j === 0 ? 0 : b.r * 0.45;
          flame(b.x + Math.cos(a) * rr, b.y, b.z + Math.sin(a) * rr, b.r * (j === 0 ? 0.9 : 0.6), b.r * (j === 0 ? 2.6 : 1.6) * rise * (0.4 + 0.6 * k), hot, k); }
      }
    }
    else if (crust) crust.visible = false;
    finish(glows, gi); finish(rings, ri); finish(flames, fi);
  }
  Game.renderHooks.push(render);
  return { live: () => ({ glows: gi, rings: ri, flames: fi }) };
})();

late.register({ get groundHeatView() { return groundHeatView; } });
export { groundHeatView };

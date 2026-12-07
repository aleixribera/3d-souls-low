// Moved from js/fx.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp, ease, rand } from './helpers.js';
import { CONFIG } from './config.js';
import { camera, dust, scene } from './scene.js';
import { UNIT_BOX } from './rig.js';
import { late } from './late.js';
// ============================================================================
// 9. Particles, dust, markers and debug volumes (tints live on Rig)
// ============================================================================
// Every pooled effect mesh (bursts, ground rings, cracks and dust, the sword trail, the lock marker, blood marks):
// drawn once as a fight or level loads (visuals.warmUp), so no shader compiles the first time one shows.
const pooledFx = [];
const particles = [];
const particleGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
const particleAlpha = new THREE.InstancedBufferAttribute(new Float32Array(CONFIG.fx.particleCount).fill(1), 1).setUsage(THREE.DynamicDrawUsage);
particleGeo.setAttribute('particleAlpha', particleAlpha);
const particleMaterial = new THREE.MeshBasicMaterial({ transparent: true, fog: false });
particleMaterial.onBeforeCompile = shader => {
  shader.vertexShader = 'attribute float particleAlpha; varying float vParticleAlpha;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvParticleAlpha = particleAlpha;');
  shader.fragmentShader = 'varying float vParticleAlpha;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vParticleAlpha;');
};
particleMaterial.customProgramCacheKey = () => 'pooled-burst-opacity';
const particleBatch = new THREE.InstancedMesh(particleGeo, particleMaterial, CONFIG.fx.particleCount);
particleBatch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
particleBatch.setColorAt(0, new THREE.Color());
particleBatch.instanceColor.setUsage(THREE.DynamicDrawUsage);
particleBatch.frustumCulled = false; particleBatch.visible = false;
scene.add(particleBatch); pooledFx.push(particleBatch);
const liveParticles = [];
const particleForward = new THREE.Vector3();
for (let i = 0; i < CONFIG.fx.particleCount; i++) {
  // Keep the same reusable transform/colour interface for bursts and body-dissolve embers.
  const mesh = new THREE.Object3D(); mesh.material = { color: new THREE.Color(), opacity: 1 };
  mesh.visible = false;
  particles.push({ mesh, life: 0, vx: 0, vy: 0, vz: 0 });
}
let particleCursor = 0;
// A preset with effects of its own (Ultra, js/ultra-fx.js) can take the bursts over: when this returns true, none is spawned.
let burstOverride = null;
// burst: { color, count, speed } from CONFIG.fx.bursts
function spawnBurst(pos, burst) {
  if (burstOverride && burstOverride(pos, burst)) return;
  for (let i = 0; i < burst.count; i++) {
    const p = particles[particleCursor++ % particles.length];
    const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = burst.speed * rand(0.35, 1);
    p.vx = Math.cos(a) * r * s; p.vy = u * s + 1.5; p.vz = Math.sin(a) * r * s;
    p.life = CONFIG.fx.particleLife * rand(0.6, 1); p.gm = 1;
    p.mesh.position.set(pos.x, pos.y, pos.z); p.mesh.material.color.set(burst.color); p.mesh.visible = true;
  }
}
function updateParticles(dt) {
  liveParticles.length = 0;
  for (const p of particles) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.mesh.visible = false; continue; }
    p.vy -= CONFIG.fx.particleGravity * (p.gm ?? 1) * dt;
    p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
    p.mesh.rotation.x += dt * 9; p.mesh.rotation.y += dt * 7;
    p.mesh.material.opacity = clamp(p.life / CONFIG.fx.particleLife * 1.6, 0, 1);
    liveParticles.push(p);
  }
  // Preserve transparent back-to-front ordering inside the single submission.
  if (liveParticles.length) {
    camera.getWorldDirection(particleForward);
    for (const p of liveParticles) p.depth = p.mesh.position.dot(particleForward);
    liveParticles.sort((a, b) => b.depth - a.depth);
  }
  for (let i = 0; i < liveParticles.length; i++) {
    const m = liveParticles[i].mesh; m.updateMatrix();
    particleBatch.setMatrixAt(i, m.matrix); particleBatch.setColorAt(i, m.material.color);
    particleAlpha.array[i] = m.material.opacity;
  }
  const n = liveParticles.length;
  particleBatch.count = n; particleBatch.visible = n > 0;
  if (n) for (const [attribute, size] of [[particleBatch.instanceMatrix, 16], [particleBatch.instanceColor, 3], [particleAlpha, 1]]) {
    attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * size); attribute.needsUpdate = true;
  }
}
function updateDust(t) {
  for (const d of dust) {
    const pos = d.points.geometry.attributes.position.array;
    d.seeds.forEach((s, i) => {
      const k = t * s.v + s.s;
      pos[i * 3] = d.origin.x + s.x + Math.sin(k * 0.7) * 0.5;
      pos[i * 3 + 1] = d.origin.y + s.y + Math.sin(k * 0.45) * 0.4;
      pos[i * 3 + 2] = d.origin.z + s.z + Math.cos(k * 0.6) * 0.5;
    });
    d.points.geometry.attributes.position.needsUpdate = true;
  }
}

// Ground pound: shockwave ring, crack decal and dust, all from fixed pools (oldest reused first).
// Flat unlit meshes, no lights or shadows; purely visual.
function makeCrackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  const branch = (x, y, ang, len, w) => {
    if (len < 8 || w < 0.6) return;
    let px = x, py = y;
    g.lineWidth = w; g.beginPath(); g.moveTo(px, py);
    for (let i = 0; i < 4; i++) { ang += rand(-0.45, 0.45); px += Math.cos(ang) * len / 4; py += Math.sin(ang) * len / 4; g.lineTo(px, py); }
    g.stroke();
    branch(px, py, ang + rand(-0.6, 0.6), len * 0.6, w * 0.65);
    if (Math.random() < 0.5) branch(px, py, ang + rand(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1), len * 0.45, w * 0.55);
  };
  for (let i = 0; i < 7; i++) branch(128, 128, i / 7 * Math.PI * 2 + rand(-0.3, 0.3), rand(55, 85), 4);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 9, 0, Math.PI * 2); g.fill();
  return new THREE.CanvasTexture(c);
}
const CRACK_TEX = makeCrackTexture();   // also the cracks spreading over a trap's floor (js/scene.js)
const groundFx = (() => {
  const G = CONFIG.groundPound;
  const flat = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.visible = false; m.renderOrder = 1;
    scene.add(m); pooledFx.push(m); return m;
  };
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48), crackGeo = new THREE.PlaneGeometry(2, 2), crackTex = CRACK_TEX;
  const dustGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const RING_COLOR = 0xe8dcc0;
  const rings = Array.from({ length: G.maxRings }, () => ({ age: Infinity, size: 1, peak: 0.5,
    mesh: flat(ringGeo, new THREE.MeshBasicMaterial({ color: RING_COLOR, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.04) }));
  const cracks = Array.from({ length: G.maxCracks }, () => ({ age: Infinity,
    mesh: flat(crackGeo, new THREE.MeshBasicMaterial({ color: 0x050403, alphaMap: crackTex, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2 }), 0.02) }));
  const dusts = Array.from({ length: G.maxDust }, () => {
    const mesh = new THREE.Mesh(dustGeo, new THREE.MeshBasicMaterial({ color: 0x8c8270, transparent: true, depthWrite: false }));
    mesh.visible = false; scene.add(mesh); pooledFx.push(mesh);
    return { mesh, age: Infinity, vx: 0, vy: 0, vz: 0 };
  });
  const cursor = { ring: 0, crack: 0, dust: 0 };
  const next = (pool, key) => pool[cursor[key]++ % pool.length];   // round-robin = oldest first
  return {
    // A lone ring on the ground (no cracks or dust), e.g. the roll-only warning. `peak`: starting opacity.
    // y: the floor it lies on.
    ring(x, z, size, color, peak, y = 0) {
      const r = next(rings, 'ring'); r.age = 0; r.size = size; r.peak = peak; r.mesh.material.color.setHex(color);
      r.mesh.position.set(x, y + 0.04, z); r.mesh.visible = true;
    },
    spawn(x, z, fx, y = 0) {
      this.ring(x, z, fx.ring, RING_COLOR, 0.5, y);
      const c = next(cracks, 'crack'); c.age = 0; c.mesh.position.set(x, y + 0.02, z);
      c.mesh.scale.set(fx.crack, fx.crack, 1); c.mesh.rotation.z = rand(0, Math.PI * 2); c.mesh.visible = true;
      this.puff(x, z, fx.dust, y, Math.sqrt(fx.ring));
    },
    // n motes of dust kicked up from the floor at y, spreading at `speed`.
    puff(x, z, n, y = 0, speed = 1) {
      for (let i = 0; i < n; i++) {
        const d = next(dusts, 'dust'), a = rand(0, Math.PI * 2), s = rand(0.6, 1.6) * speed;
        d.age = 0; d.vx = Math.cos(a) * s; d.vz = Math.sin(a) * s; d.vy = rand(0.6, 1.5);
        d.mesh.position.set(x + Math.cos(a) * 0.3, y + 0.1, z + Math.sin(a) * 0.3); d.mesh.visible = true;
      }
    },
    update(dt) {
      for (const r of rings) {
        if (!r.mesh.visible) continue;
        r.age += dt; const p = r.age / G.ringTime;
        if (p >= 1) { r.mesh.visible = false; continue; }
        const s = r.size * (0.25 + 0.75 * ease(p) + p * 0.1);
        r.mesh.scale.set(s, s, 1); r.mesh.material.opacity = r.peak * (1 - p) * (1 - p);
      }
      for (const c of cracks) {
        if (!c.mesh.visible) continue;
        c.age += dt;
        if (c.age >= G.crackTime) { c.mesh.visible = false; continue; }
        c.mesh.material.opacity = 0.85 * clamp((G.crackTime - c.age) / G.crackFade, 0, 1);
      }
      for (const d of dusts) {
        if (!d.mesh.visible) continue;
        d.age += dt; const p = d.age / G.dustLife;
        if (p >= 1) { d.mesh.visible = false; continue; }
        const drag = Math.exp(-3 * dt);
        d.vx *= drag; d.vz *= drag; d.vy *= Math.exp(-1.5 * dt);
        d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
        d.mesh.scale.setScalar(1 + p * 1.6); d.mesh.material.opacity = 0.3 * (1 - p);
      }
    },
    clear() { for (const o of [...rings, ...cracks, ...dusts]) o.mesh.visible = false; },
  };
})();

// Weapon trail: a ribbon through the blade's recent base/tip positions, drawn while a swing is active.
function makeSwordTrail(color = 0xfff0d0, opacity = 0.3) {
  const N = 12, pos = new Float32Array(N * 6), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity,
    side: THREE.DoubleSide, depthWrite: false }));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); pooledFx.push(mesh);
  // Blade base/tip pairs, newest first; `free` holds the spare pairs, so a swing allocates nothing.
  const pts = [], free = Array.from({ length: N }, () => [new THREE.Vector3(), new THREE.Vector3()]);
  return {
    mesh,   // the Ultra preset draws its own ribbon and hides this one (js/ultra-fx.js)
    update(active, rig) {
      if (active) {
        rig.weapon.updateWorldMatrix(true, false);   // the blade and what holds it, not the whole rig
        const pair = pts.length >= N ? pts.pop() : free.pop(), m = rig.weapon.matrixWorld;
        pair[0].set(0, 0, 0.25).applyMatrix4(m); pair[1].set(0, 0, 1.2).applyMatrix4(m);
        pts.unshift(pair);
      } else if (pts.length) free.push(pts.pop());   // fade out by shortening
      pts.forEach(([a, b], i) => { pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); });
      geo.attributes.position.needsUpdate = true;
      geo.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
      mesh.visible = pts.length > 1;
    },
    busy() { return pts.length > 0; },
    clear() { free.push(...pts.splice(0)); mesh.visible = false; },
  };
}
const swordTrail = makeSwordTrail();   // the player's


const boxEdges = new THREE.EdgesGeometry(UNIT_BOX);
const makeWire = color => {
  const l = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color, fog: false, depthTest: false }));
  l.visible = false; l.renderOrder = 10; scene.add(l); return l;
};
const debug = { bodies: [], hits: [] };
function updateDebug(game, show, placed) {
  let nb = 0, nh = 0;
  const body = (b, pos) => {
    const w = debug.bodies[nb] || (debug.bodies[nb] = makeWire(0x40ff60)); nb++;
    w.visible = true; w.position.set(pos.x, pos.y + b.height / 2, pos.z); w.scale.set(b.radius * 2, b.height, b.radius * 2);
  };
  const hit = (hb, color) => {
    const w = debug.hits[nh] || (debug.hits[nh] = makeWire(0xffffff)); nh++;
    const c = hb.center();
    w.material.color.set(color); w.visible = true;
    w.position.set(c.x, c.y, c.z); w.rotation.y = hb.owner.yaw; w.scale.set(hb.box.w, hb.box.h, hb.box.d);
  };
  if (show) {
    for (const [b, pos] of placed) if (b.alive() && !b.asleep) body(b, pos);
    if (game.player.hitbox) hit(game.player.hitbox, 0xfff040);
    for (const e of game.enemies) if (e.hitbox) hit(e.hitbox, 0xff3030);
  }
  for (let i = nb; i < debug.bodies.length; i++) debug.bodies[i].visible = false;
  for (let i = nh; i < debug.hits.length; i++) debug.hits[i].visible = false;
}

late.register({ get pooledFx() { return pooledFx; }, get particles() { return particles; }, get particleGeo() { return particleGeo; }, get particleAlpha() { return particleAlpha; }, get particleMaterial() { return particleMaterial; }, get particleBatch() { return particleBatch; }, get liveParticles() { return liveParticles; }, get particleForward() { return particleForward; }, get particleCursor() { return particleCursor; }, set particleCursor(v) { particleCursor = v; }, get burstOverride() { return burstOverride; }, set burstOverride(v) { burstOverride = v; }, get spawnBurst() { return spawnBurst; }, set spawnBurst(v) { spawnBurst = v; }, get updateParticles() { return updateParticles; }, set updateParticles(v) { updateParticles = v; }, get updateDust() { return updateDust; }, set updateDust(v) { updateDust = v; }, get makeCrackTexture() { return makeCrackTexture; }, set makeCrackTexture(v) { makeCrackTexture = v; }, get CRACK_TEX() { return CRACK_TEX; }, get groundFx() { return groundFx; }, get makeSwordTrail() { return makeSwordTrail; }, set makeSwordTrail(v) { makeSwordTrail = v; }, get swordTrail() { return swordTrail; }, get boxEdges() { return boxEdges; }, get makeWire() { return makeWire; }, get debug() { return debug; }, get updateDebug() { return updateDebug; }, set updateDebug(v) { updateDebug = v; } });
export { pooledFx, particles, particleGeo, particleAlpha, particleMaterial, particleBatch, liveParticles, particleForward, particleCursor, burstOverride, spawnBurst, updateParticles, updateDust, makeCrackTexture, CRACK_TEX, groundFx, makeSwordTrail, swordTrail, boxEdges, makeWire, debug, updateDebug };

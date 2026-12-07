// Moved from js/bell-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { world } from './world.js';
import { scene } from './scene.js';
import { spawnBurst } from './fx.js';
import { reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { bells } from './game-level.js';
import { late } from './late.js';
// ============================================================================
// Bells, drawn (pass 391; js/game-level.js bells, CONFIG.bells): drawing only
// ============================================================================
// Each of a level's bells: a bronze bell in a frame of its own (`frame`, pass 423) over its two posts (the level's own pillars), its cloth wrap
// glowing paler and greener a step at a time as it hums; full, the ring it will reach drawn on the ground and the bell
// shaking (the tell); tolled, the wave running out along the ground to the ring, as it hits. Built once per level; each
// frame only moves and tints what is built (no allocation). Its state is bells.view(), alone or from the server's events.
const bellView = (() => {
  const V = CONFIG.bells.view;
  let built = null, parts = [];
  const profile = [[0.05, 1.95], [0.55, 1.9], [0.72, 1.6], [0.78, 1.1], [0.9, 0.6], [1.12, 0.32], [1.1, 0.28]].map(([r, y]) => new THREE.Vector2(r, y));
  const bellGeo = new THREE.LatheGeometry(profile, 20), wrapGeo = new THREE.CylinderGeometry(0.8, 0.86, 0.34, 20, 1, true);
  const ringGeo = new THREE.RingGeometry(0.97, 1, 64), waveGeo = new THREE.RingGeometry(0.84, 1, 64);
  function clear() {
    for (const P of parts) {
      scene.remove(P.g, P.mark, P.wave); P.wrapMat.dispose(); P.markMat.dispose(); P.waveMat.dispose();
      for (const m of P.mats) m.dispose();
      P.g.traverse(o => { if (o.isMesh && o.geometry !== bellGeo && o.geometry !== wrapGeo) o.geometry.dispose(); });
    }
    parts = []; built = null;
  }
  // (pass 423) Each bell's frame, its bell's size and bronze, by the bell's `frame` (CONFIG.bells.frames): a player tells
  // where he is by the bell he fights beside (Hushfall's reader, pass 415: "every bell frame looks alike"). Every frame
  // stands on the two posts the level collides with (x +-1.6 about the bell); only what is drawn over them differs.
  // Each returns the bell's scale, its bronze and the height its rope hangs from.
  const P = 1.6;
  const FRAMES = {
    beam(f) {   // the shore: driftwood posts braced, a plain beam, a sea-green bell
      const w = f.mat(0x5a4a3a); f.posts(w, 0.36, 3.4); f.box(w, 3.8, 0.32, 0.4, 0, 3.3, 0);
      for (const sx of [-1, 1]) f.box(w, 0.14, 1.2, 0.14, sx * 1.15, 2.8, 0, sx * 0.75);
      return { s: 0.9, bronze: 0x4e7a5e, hang: 3.3 };
    },
    torii(f) {   // the gate: round red posts, a red tie beam, a black top beam swept up at its ends
      const red = f.mat(0xa82a1c), ink = f.mat(0x1e1a1c);
      for (const sx of [-1, 1]) { f.cyl(red, 0.2, 0.24, 3.9, sx * P, 1.95, 0); f.cyl(ink, 0.3, 0.3, 0.3, sx * P, 0.15, 0); }
      f.box(red, 4.0, 0.3, 0.3, 0, 3.2, 0); f.box(ink, 4.4, 0.34, 0.5, 0, 3.95, 0);
      for (const sx of [-1, 1]) f.box(ink, 0.9, 0.3, 0.5, sx * 2.45, 4.08, 0, sx * 0.3);
      f.box(red, 0.3, 0.7, 0.24, 0, 3.6, 0);   // the plaque between the beams
      return { s: 1, hang: 3.2 };
    },
    lantern(f) {   // the lantern pillar: the beam runs out past the posts, a paper lantern glowing at each end
      const w = f.mat(0x4e3c2a), paper = f.mat(0xffd8a0, { emissive: 0xffa040, emissiveIntensity: 0.9 }), ink = f.mat(0x2a2020);
      f.posts(w, 0.32, 3.4); f.box(w, 5.4, 0.3, 0.36, 0, 3.3, 0);
      for (const sx of [-1, 1]) { f.box(ink, 0.04, 0.5, 0.04, sx * 2.4, 3.0, 0); f.cyl(paper, 0.28, 0.28, 0.6, sx * 2.4, 2.45, 0, 10); f.cyl(ink, 0.2, 0.2, 0.08, sx * 2.4, 2.8, 0); f.cyl(ink, 0.2, 0.2, 0.08, sx * 2.4, 2.1, 0); }
      return { s: 0.95, hang: 3.3 };
    },
    roof(f) {   // the cells: a little shrine, a gabled roof of red tile over the bell
      const w = f.mat(0x5a3e26), tile = f.mat(0x8a2018), ink = f.mat(0x2a1e18);
      f.posts(w, 0.32, 3.6); f.box(w, 3.8, 0.3, 0.36, 0, 3.35, 0);
      for (const sz of [-1, 1]) f.box(tile, 4.8, 0.14, 1.7, 0, 4.0, sz * 0.7, 0, sz * 0.55);
      f.box(ink, 5.0, 0.18, 0.2, 0, 4.42, 0);
      return { s: 1, hang: 3.35 };
    },
    stone(f) {   // the Belfry Rock: the great bell, under a lintel of stone on two stone piers
      const st = f.mat(0x8a8478, { roughness: 1 }), dark = f.mat(0x5a564e, { roughness: 1 });
      for (const sx of [-1, 1]) { f.box(st, 0.75, 4.6, 0.9, sx * (P + 0.3), 2.3, 0); f.box(dark, 0.95, 0.4, 1.1, sx * (P + 0.3), 0.2, 0); }   // clear of the great bell's rim
      f.box(st, 5.3, 0.7, 1.1, 0, 4.85, 0); f.box(dark, 5.6, 0.2, 1.3, 0, 5.3, 0);
      return { s: 1.3, bronze: 0x6a4e2a, hang: 4.5 };
    },
    aframe(f) {   // the kitchen: smoke-black legs lashed in an A at each side, a ridge pole between
      const w = f.mat(0x2e2420), cord = f.mat(0xc8a870);
      for (const sx of [-1, 1]) { for (const sz of [-1, 1]) f.rod(w, 0.13, [sx * P, 0, sz * 1.1], [sx * P, 3.5, 0]); f.box(cord, 0.3, 0.3, 0.3, sx * P, 3.35, 0); f.rod(w, 0.08, [sx * P, 1.2, -0.75], [sx * P, 1.2, 0.75]); }
      f.posts(w, 0.35, 3.5);   // a king post down each A, where the level's post stands
      f.rod(w, 0.14, [-P - 0.5, 3.45, 0], [P + 0.5, 3.45, 0]);
      return { s: 0.8, bronze: 0x7a5a32, hang: 3.4 };
    },
    strips(f) {   // the sleeping hall: tall thin posts, the bell low on a long rope, prayer strips hung all along the beam
      const w = f.mat(0x4e3c2a), cloth = f.mat(0xece4d2, { side: THREE.DoubleSide }), red = f.mat(0xa83a24, { side: THREE.DoubleSide });
      f.posts(w, 0.35, 4.8); f.box(w, 4.0, 0.26, 0.3, 0, 4.7, 0);
      for (let i = 0; i < 8; i++) { const x = -1.75 + i * 0.5; if (Math.abs(x) < 0.5) continue; f.box(i % 3 ? cloth : red, 0.16, 1.5, 0.02, x, 3.85, 0.18); }
      return { s: 0.9, hang: 4.7 };
    },
    tower(f) {   // the scriptorium: two roofs one over the other, a gilt finial on top
      const w = f.mat(0x3e2c1e), tile = f.mat(0x2e3a44), gold = f.mat(0xd8a840, { roughness: 0.4, metalness: 0.5 });
      f.posts(w, 0.32, 4.6); f.box(w, 3.8, 0.3, 0.36, 0, 3.4, 0);
      for (const [y, W, D] of [[4.1, 4.9, 2.6], [5.0, 3.4, 1.8]]) { f.cyl(tile, 0.01, Math.max(W, D) * 0.62, 0.9, 0, y, 0, 4, Math.PI / 4, [W / Math.max(W, D), 1, D / Math.max(W, D)]); }
      f.cyl(gold, 0.04, 0.12, 0.8, 0, 5.75, 0); f.cyl(gold, 0.14, 0.14, 0.12, 0, 5.5, 0, 8);
      return { s: 1.1, hang: 3.4 };
    },
    iron(f) {   // the first ledge: black iron, an arch over the bell banded in gold
      const iron = f.mat(0x2a282c, { roughness: 0.5, metalness: 0.6 }), gold = f.mat(0xd8a840, { roughness: 0.4, metalness: 0.5 });
      f.posts(iron, 0.35, 3.0);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(P, 0.13, 6, 24, Math.PI), iron); arch.position.y = 3.0; f.g.add(arch);
      for (const sx of [-1, 1]) f.cyl(gold, 0.18, 0.18, 0.14, sx * P, 2.9, 0);
      f.cyl(gold, 0.16, 0.16, 0.2, 0, 4.6, 0, 8);
      return { s: 0.95, bronze: 0x5a6a5e, hang: 4.5 };
    },
    gold(f) {   // the last gate: black posts banded gold, a gilt beam, a gilt sun disc over it
      const ink = f.mat(0x1e1a1c), gold = f.mat(0xd8a840, { roughness: 0.4, metalness: 0.5 });
      f.posts(ink, 0.34, 3.8);
      for (const sx of [-1, 1]) for (const y of [0.4, 2.0, 3.5]) f.box(gold, 0.42, 0.12, 0.42, sx * P, y, 0);
      f.box(gold, 4.2, 0.34, 0.44, 0, 3.75, 0);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20), gold); disc.rotation.x = Math.PI / 2; disc.position.set(0, 4.65, 0); f.g.add(disc);
      return { s: 1.15, bronze: 0xb08a3a, hang: 3.75 };
    },
  };
  function frameKit(g, mats) {
    const add = (geo, mat, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m; };
    return {
      g,
      mat: (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }); mats.push(m); return m; },
      box: (mat, w, h, d, x, y, z, rz = 0, rx = 0) => { const m = add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rz); m.rotation.x = rx; return m; },
      cyl: (mat, rt, rb, h, x, y, z, n = 10, ry = 0, sc = null) => { const geo = new THREE.CylinderGeometry(rt, rb, h, n); if (ry) geo.rotateY(ry); const m = add(geo, mat, x, y, z); if (sc) m.scale.set(...sc); return m; },
      rod: (mat, r, a, b) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), mat);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.position.copy(A).add(B).multiplyScalar(0.5); g.add(m); return m; },
      posts(mat, w, h) { for (const sx of [-1, 1]) this.box(mat, w, h, w, sx * P, h / 2, 0); },
    };
  }
  function build(L) {
    clear(); built = L;
    for (const b of L.bells || []) {
      const y = world.floorY(b.x, b.z, (b.y ?? 60) + 1), g = new THREE.Group(), mats = [];
      const F = (FRAMES[b.frame] || FRAMES.beam)(frameKit(g, mats));
      const bronze = new THREE.MeshStandardMaterial({ color: F.bronze ?? V.bronze, roughness: 0.45, metalness: 0.6 }), wood = new THREE.MeshStandardMaterial({ color: V.timber, roughness: 0.9 });
      mats.push(bronze, wood);
      const wrapMat = new THREE.MeshStandardMaterial({ color: V.wrap, roughness: 0.9, emissive: V.glow, emissiveIntensity: 0, side: THREE.DoubleSide });
      const s = F.s, pivot = 0.43 + 2.67 * s;   // the bell's lip stays 0.43 m up, over the block it stands on, whatever its size
      const swing = new THREE.Group(); swing.position.y = pivot; swing.scale.setScalar(s); g.add(swing);
      const bell = new THREE.Mesh(bellGeo, bronze); bell.position.y = -2.95; swing.add(bell);
      const wrap = new THREE.Mesh(wrapGeo, wrapMat); wrap.position.y = -1.85; swing.add(wrap);
      const rope = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1, 0.08), wood); rope.position.y = -0.5; swing.add(rope);
      if (F.hang > pivot + 0.05) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, F.hang - pivot, 0.07), wood); r.position.y = (F.hang + pivot) / 2; g.add(r); }
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.9), wood); block.position.y = 0.6; g.add(block);   // what it stands on (the level's own post)
      g.position.set(b.x, y, b.z); scene.add(g);
      const flat = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(b.x, y + 0.05, b.z); m.visible = false; m.renderOrder = 2; scene.add(m); return m; };
      const markMat = new THREE.MeshBasicMaterial({ color: V.ring, transparent: true, depthWrite: false, opacity: 0 });
      const waveMat = new THREE.MeshBasicMaterial({ color: V.wave, transparent: true, depthWrite: false, opacity: 0 });
      const mark = flat(ringGeo, markMat), wave = flat(waveGeo, waveMat);
      mark.scale.set(CONFIG.bells.ring, CONFIG.bells.ring, 1);
      parts.push({ id: b.id, g, swing, wrapMat, markMat, waveMat, mark, wave, mats, state: null });
    }
  }
  let t = 0;
  function render(game) {
    const L = game.kind === 'level' ? game.level : null;
    if (L !== built) { if (L && L.bells) build(L); else if (built) clear(); }
    if (!parts.length) return;
    const C = CONFIG.bells, list = bells.view(), still = reducedMotion();
    t += game.renderDt || CONFIG.step;
    for (let i = 0; i < parts.length; i++) {
      const P = parts[i], B = list[i] && list[i].id === P.id ? list[i] : null;
      const hum = B ? B.hum : 0, shake = B ? B.shake : 0, front = B ? B.front : -1;
      const k = shake > 0 ? 1 : hum / C.steps;
      P.wrapMat.emissiveIntensity = 0.9 * k + (shake > 0 ? 0.35 * (0.5 + 0.5 * Math.sin(t * 9)) : 0);
      // the tell: the bell swings harder and harder through the shake (none for reduced motion: the ring and the glow say it)
      const s = shake > 0 && !still ? (1 - shake / C.shake) : 0;
      P.swing.rotation.z = Math.sin(t * 26) * (0.03 + 0.12 * s) * (shake > 0 ? 1 : 0);
      P.mark.visible = shake > 0;   // the tell: a stale full hum online (a wipe mid-shake) draws nothing
      P.markMat.opacity = P.mark.visible ? 0.55 + 0.3 * (0.5 + 0.5 * Math.sin(t * 6)) : 0;
      P.wave.visible = front >= 0;
      if (front >= 0) { const r = Math.max(0.6, front + C.width / 2); P.wave.scale.set(r, r, 1); P.waveMat.opacity = 0.85 * (1 - 0.5 * front / C.ring); }
    }
  }
  Game.renderHooks.push(render);

  // (pass 402) A foe's `backBells` (the Carillon): each bell cut off (Enemy.cut, alone or from the server's frames) is
  // hidden on his back, and a loose bell drops from where it hung: off his back, bouncing on the rock with a clang of
  // sparks, rolling on away from him till it tips over the edge into the sea. A small pool built once; nothing allocated
  // per frame. Read from the foe's state, so a client joining after the cut draws the bell gone without its fall.
  const LOOSE = CONFIG.bells.view.loose, loose = [], at = new THREE.Vector3();
  let looseMat = null;
  function looseBell() {
    if (!looseMat) looseMat = new THREE.MeshStandardMaterial({ color: V.bronze, roughness: 0.45, metalness: 0.6 });
    let L = loose.find(o => !o.m.visible);
    if (!L) { if (loose.length >= LOOSE.pool) L = loose[0]; else { L = { m: new THREE.Mesh(bellGeo, looseMat) }; L.m.visible = false; scene.add(L.m); loose.push(L); } }
    return L;
  }
  function dropBells(game, dt) {
    for (const e of game.enemies) {
      const B = e.def.backBells, R = e.rig;
      if (!B || !R || !R.slotMeshes) continue;
      const n = e.cut ? e.cut.length : 0;
      if (R.bellsCut === n) continue;
      const fresh = R.bellsCut !== undefined && n > R.bellsCut && e.alive();
      R.bellsCut = n;
      for (const b of B.bells) { const m = R.slotMeshes[b.slot]; if (m) m.visible = !e.cut.includes(b.attack); }
      if (!fresh || !R.chest) continue;
      const b = B.bells.find(o => o.attack === e.cut[n - 1]), L = looseBell(), back = e.yaw + Math.PI, sc = (e.def.scale || 1);
      R.chest.getWorldPosition(at);
      const sx = Math.cos(e.yaw), sz = -Math.sin(e.yaw);   // his +x, the side `side` counts toward
      L.m.position.set(at.x + Math.sin(back) * 0.6 * sc + sx * b.side * 0.35 * sc, at.y + (b.side ? 0.2 : 0.8) * sc, at.z + Math.cos(back) * 0.6 * sc + sz * b.side * 0.35 * sc);
      const r = (b.side ? 0.18 : 0.34) * sc * LOOSE.size; L.m.scale.setScalar(r);
      const out = back - b.side * 0.5;   // out behind him toward its own side (his +x lies at a smaller bearing than his back)
      L.vx = Math.sin(out) * LOOSE.speed; L.vz = Math.cos(out) * LOOSE.speed; L.vy = LOOSE.lift; L.spin = (Math.random() < 0.5 ? -1 : 1) * LOOSE.spin;
      L.m.rotation.set(0, 0, 0); L.m.visible = true; L.t = 0;
      spawnBurst({ x: L.m.position.x, y: L.m.position.y, z: L.m.position.z }, CONFIG.fx.bursts.shed);
    }
    const H = game.level && game.level.harbour, sinkY = H && H.sea ? H.sea.y - 1 : LOOSE.sink;   // (pass 423) into the level's sea, however far below
    for (const L of loose) {
      if (!L.m.visible) continue;
      const p = L.m.position; L.t += dt;
      L.vy -= CONFIG.gravity * dt; p.x += L.vx * dt; p.y += L.vy * dt; p.z += L.vz * dt;
      L.m.rotation.z += L.spin * dt; L.m.rotation.x += L.spin * 0.6 * dt;
      const fy = world.floorY(p.x, p.z, p.y + 1);
      if (fy > -50 && p.y < fy && L.vy < 0) {
        p.y = fy;
        if (L.vy < -1.5) { L.vy = -L.vy * LOOSE.bounce; L.vx *= 0.8; L.vz *= 0.8; if (L.vy > 1.5) spawnBurst({ x: p.x, y: p.y, z: p.z }, CONFIG.fx.bursts.shed); }
        else { L.vy = 0; L.vx *= 1 - 0.3 * dt; L.vz *= 1 - 0.3 * dt; }   // rolling on, on toward the edge
      }
      if (p.y < sinkY || L.t > 12) L.m.visible = false;
    }
  }
  Game.renderHooks.push(game => dropBells(game, game.renderDt || CONFIG.step));
  return { parts: () => parts, loose: () => loose };
})();

late.register({ get bellView() { return bellView; } });
export { bellView };

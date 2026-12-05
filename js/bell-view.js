'use strict';
// ============================================================================
// Bells, drawn (pass 391; js/game-level.js bells, CONFIG.bells): drawing only
// ============================================================================
// Each of a level's bells: a bronze bell in a timber beam over its two posts (the level's own pillars), its cloth wrap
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
    for (const P of parts) { scene.remove(P.g, P.mark, P.wave); P.wrapMat.dispose(); P.markMat.dispose(); P.waveMat.dispose(); P.bronze.dispose(); P.wood.dispose(); }
    parts = []; built = null;
  }
  function build(L) {
    clear(); built = L;
    for (const b of L.bells || []) {
      const y = world.floorY(b.x, b.z, (b.y ?? 60) + 1), g = new THREE.Group();
      const bronze = new THREE.MeshStandardMaterial({ color: V.bronze, roughness: 0.45, metalness: 0.6 }), wood = new THREE.MeshStandardMaterial({ color: V.timber, roughness: 0.9 });
      const wrapMat = new THREE.MeshStandardMaterial({ color: V.wrap, roughness: 0.9, emissive: V.glow, emissiveIntensity: 0, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.32, 0.4), wood); beam.position.y = 3.25; g.add(beam);
      const swing = new THREE.Group(); swing.position.y = 3.1; g.add(swing);
      const bell = new THREE.Mesh(bellGeo, bronze); bell.position.y = -2.95; swing.add(bell);
      const wrap = new THREE.Mesh(wrapGeo, wrapMat); wrap.position.y = -1.85; swing.add(wrap);
      const rope = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), wood); rope.position.y = -0.95; swing.add(rope);
      g.position.set(b.x, y, b.z); scene.add(g);
      const flat = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(b.x, y + 0.05, b.z); m.visible = false; m.renderOrder = 2; scene.add(m); return m; };
      const markMat = new THREE.MeshBasicMaterial({ color: V.ring, transparent: true, depthWrite: false, opacity: 0 });
      const waveMat = new THREE.MeshBasicMaterial({ color: V.wave, transparent: true, depthWrite: false, opacity: 0 });
      const mark = flat(ringGeo, markMat), wave = flat(waveGeo, waveMat);
      mark.scale.set(CONFIG.bells.ring, CONFIG.bells.ring, 1);
      parts.push({ id: b.id, g, swing, wrapMat, markMat, waveMat, mark, wave, bronze, wood, state: null });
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
      if (p.y < LOOSE.sink || L.t > 12) L.m.visible = false;
    }
  }
  Game.renderHooks.push(game => dropBells(game, game.renderDt || CONFIG.step));
  return { parts: () => parts, loose: () => loose };
})();

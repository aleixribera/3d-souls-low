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
  return { parts: () => parts };
})();

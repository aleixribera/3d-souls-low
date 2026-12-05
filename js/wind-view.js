'use strict';
// ============================================================================
// The wind, drawn (pass 432; js/wind.js, CONFIG.wind.view): drawing only
// ============================================================================
// A level's windmills (`wind.mills`: [[x, z, tall, yaw?]], standing on stilts out of the sea, their tower on a deck
// `tall` m over the water) turn their caps into the wind and spin their sails: idling in a calm, swinging round to the
// new wind and spinning up through a gust's tell, hard through the gust. Streaks of wind run downwind across the boards
// round the player, faint through the tell and bright in the gust. Pennants on every mill stream downwind. Built once per
// level; each frame moves what is built (no allocation). Its state is wind.view(), alone or from the server's events.
const windView = (() => {
  const V = CONFIG.wind.view;
  let built = null, group = null, mills = [], streaks = null, mats = [], geos = [];
  const seeds = [];
  const mat = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  function clear() {
    if (group) scene.remove(group);
    for (const m of mats) m.dispose(); for (const g of geos) g.dispose();
    mats = []; geos = []; mills = []; streaks = null; group = null; built = null;
  }
  // One windmill: four stilts out of the sea, a plank deck, a tapered white tower, a cap that turns, four lattice sails.
  function mill(L, [x, z, tall, yaw = 0], M) {
    const seaY = L.harbour && L.harbour.sea ? L.harbour.sea.y : -3, g = new THREE.Group(), base = seaY + tall;
    g.position.set(x, 0, z); group.add(g);
    const add = (gm, m, px, py, pz, parent = g) => { const o = new THREE.Mesh(gm, m); o.position.set(px, py, pz); parent.add(o); return o; };
    for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) add(M.stilt, M.pile, sx, (seaY - 2 + base) / 2, sz).scale.y = (base - seaY + 2);
    add(M.deck, M.plank, 0, base, 0);
    const tower = add(M.tower, M.white, 0, base + 4.6, 0); tower.rotation.y = yaw;
    add(M.band, M.trim, 0, base + 0.3, 0);
    const cap = new THREE.Group(); cap.position.set(0, base + 9.2, 0); g.add(cap);
    add(M.cap, M.roof, 0, 0.6, 0, cap);
    const hub = new THREE.Group(); hub.position.set(0, 0.5, 1.9); cap.add(hub);
    add(M.hub, M.trim, 0, 0, 0, hub).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm);
      add(M.spar, M.trim, 0, 3.4, 0.05, arm);
      add(M.sail, M.canvas, 0.55, 3.9, 0.12, arm);
    }
    const pennant = add(M.pennant, M.flag, 0, base + 11.6, 0); pennant.geometry = M.pennant;
    add(M.pole, M.trim, 0, base + 10.9, 0);
    const S = wind.view(), yaw0 = (S ? S.dir : 0) + Math.PI;   // every mill faces the last wind, as real ones would
    mills.push({ cap, hub, pennant, yaw: yaw0 + (Math.random() - 0.5) * 0.3, spin: 0 });
  }
  function build(L) {
    clear(); built = L; group = new THREE.Group(); scene.add(group);
    const M = {
      stilt: geo(new THREE.CylinderGeometry(0.22, 0.26, 1, 7)), deck: geo(new THREE.BoxGeometry(4.6, 0.35, 4.6)),
      tower: geo(new THREE.CylinderGeometry(1.25, 1.9, 9.2, 8)), band: geo(new THREE.CylinderGeometry(1.95, 1.95, 0.35, 8)),
      cap: geo(new THREE.ConeGeometry(1.75, 2.2, 8)), hub: geo(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 8)),
      spar: geo(new THREE.BoxGeometry(0.16, 6.6, 0.16)), sail: geo(new THREE.BoxGeometry(1.0, 5.0, 0.06)),
      pole: geo(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5)), pennant: geo(new THREE.PlaneGeometry(1.8, 0.45).translate(0.9, 0, 0)),
      pile: mat(0x4a3424), plank: mat(0x7a6048), white: mat(0xeef2f4), trim: mat(0x2a3a4a), roof: mat(0xc8402a),
      canvas: mat(0xf6ecd4, { side: THREE.DoubleSide }), flag: mat(0xd83a2a, { side: THREE.DoubleSide }),
    };
    for (const m of L.wind.mills || []) mill(L, m, M);
    // the streaks: tapered dashes on the air round the player (a flat lens and an upright one crossed, so each reads as
    // a streak from above and from the side, never as a line painted on the boards), moved downwind, wrapped round him
    const n = V.streaks, sm = new THREE.MeshBasicMaterial({ color: V.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    mats.push(sm);
    const lens = new THREE.BufferGeometry(), w = V.width / 2;
    lens.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, 0, w, 0.5, 0, 0, 0, 0, -w, -0.5, 0, 0, 0, w, 0, 0.5, 0, 0, 0, -w, 0], 3));
    lens.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    streaks = new THREE.InstancedMesh(geo(lens), sm, n);
    streaks.frustumCulled = false; streaks.renderOrder = 3; group.add(streaks);
    seeds.length = 0;
    for (let i = 0; i < n; i++) seeds.push({ u: Math.random(), v: Math.random() * 2 - 1, y: 0.5 + Math.random() * 3.2, len: V.length[0] + Math.random() * (V.length[1] - V.length[0]) });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let t = 0;
  function render(game) {
    const L = game.kind === 'level' ? game.level : null;
    if (L !== built) { if (L && L.wind) build(L); else if (built) clear(); }
    if (!group) return;
    const S = wind.view(), dt = game.renderDt || CONFIG.step, still = reducedMotion();
    t += dt;
    if (!S) return;
    const tellK = S.phase === 'tell' ? Math.min(1, S.time / Math.max(0.1, S.time + S.left)) : 0, s = S.s || 0;
    // the mills: caps swing round to face the wind (into it: the sails upwind), sails spin up through the tell
    const face = S.phase === 'calm' && !s ? null : S.dir + Math.PI;
    const spin = V.idle + V.sails * Math.max(s, tellK * 0.6);
    for (const Mi of mills) {
      if (face !== null) { let d = face - Mi.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); Mi.yaw += Math.sign(d) * Math.min(Math.abs(d), V.turn * dt); }
      Mi.cap.rotation.y = Mi.yaw;
      if (!still) Mi.hub.rotation.z += spin * dt;
      Mi.pennant.rotation.y = (face !== null ? S.dir : Mi.yaw) - Math.PI / 2;
      Mi.pennant.rotation.x = still ? 0 : Math.sin(t * (4 + 8 * s) + Mi.yaw) * 0.25 * (0.3 + s);
    }
    // the streaks round the player: faint as the tell starts, bright through the gust
    const p = game.player, k = Math.max(s, tellK * 0.45);
    streaks.material.opacity = V.opacity * k;
    streaks.visible = k > 0.01;
    if (!streaks.visible || !p) return;
    const dx = Math.sin(S.dir), dz = Math.cos(S.dir), B = V.box, run = V.speed * (0.5 + s);
    q.setFromAxisAngle(up, S.dir - Math.PI / 2);   // the lens's length (its x) along the wind
    for (let i = 0; i < seeds.length; i++) {
      const D = seeds[i];
      if (!still) D.u = (D.u + run * dt / B) % 1;
      const along = (D.u - 0.5) * B, side = D.v * B * 0.5;
      pos.set(p.x + dx * along + dz * side, p.y + D.y, p.z + dz * along - dx * side);
      sc.set(D.len * (0.6 + 0.4 * k), 1, 1);
      m4.compose(pos, q, sc); streaks.setMatrixAt(i, m4);
    }
    streaks.instanceMatrix.needsUpdate = true;
  }
  Game.renderHooks.push(render);
  return { mills: () => mills, built: () => built };
})();

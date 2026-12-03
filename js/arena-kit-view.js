'use strict';
// ============================================================================
// The arena kit, drawn (PLAN S3; the rules: js/arena-kit.js). Drawing only: it reads world.kit and never changes it.
// ============================================================================
// Shifts: a floor about to burn pulses warning yellow inside an ink frame for its `warn` s (steady under reducedMotion;
// the pulse stays under 3 Hz), then burns hot orange for good. Walls closing in rise out of the floor at the arena's
// edge through their warning, then slide in with world.minX / maxX / halfZ; each slab has an ink shell (cel outline).
// Built once per world (a new fight or level), nothing allocated per frame. The warning and the change each play a
// sound once (the trap's: the same language as a trap's warning and spring).
const arenaKitView = (() => {
  const V = () => CONFIG.arenaKit.view, INK = 0.12;
  let built = null, parts = [], views = [];   // the world drawn, its meshes, and each shift's
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const cube = new THREE.BoxGeometry(1, 1, 1); cube.translate(0, 0.5, 0);
  const mat = (color, extra) => new THREE.MeshBasicMaterial({ color, fog: true, ...extra });
  let mats = null;
  function materials() {
    if (mats) return mats;
    const c = V();
    mats = { ink: mat(c.ink, { polygonOffset: true, polygonOffsetFactor: -2 }),
             warn: mat(c.warn, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
             fire: mat(c.fire, { polygonOffset: true, polygonOffsetFactor: -3 }),
             wall: new THREE.MeshLambertMaterial({ color: c.wall }), shell: mat(c.ink, { side: THREE.BackSide }) };
    return mats;
  }
  function clear() {
    for (const m of parts) scene.remove(m);
    parts = []; views = []; built = null;
  }
  const add = (geo, material, order = 1) => { const m = new THREE.Mesh(geo, material); m.renderOrder = order; m.visible = false; m.frustumCulled = false; scene.add(m); parts.push(m); return m; };
  // One world's meshes: per shift, each floor's ink frame and fill; for a shift that closes the walls, four slabs.
  function build(w) {
    clear(); built = w;
    const M = materials();
    views = w.kit.shifts.map((s, i) => ({
      floors: w.kit.hazards[i].map(h => {
        const [x0, x1, z0, z1] = h.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        const ink = add(flat, M.ink); ink.position.set(cx, h.y + 0.015, cz); ink.scale.set(x1 - x0, 1, z1 - z0);
        const fill = add(flat, M.warn, 2); fill.position.set(cx, h.y + 0.025, cz); fill.scale.set(x1 - x0 - 2 * INK * 3, 1, z1 - z0 - 2 * INK * 3);
        return { ink, fill };
      }),
      walls: s.bounds ? [0, 1, 2, 3].map(() => ({ slab: add(cube, M.wall), shell: add(cube, M.shell) })) : null,
      heard: 0,   // 1: the warning sounded, 2: the change too
    }));
  }
  function sound(id, x, z) { try { if (typeof audio !== 'undefined') audio.play(id, { pos: { x, y: 0.5, z }, vel: 1 }); } catch (e) { /* drawing never breaks the game */ } }
  function placeWall(wall, x, z, sx, sz, h) {
    wall.slab.position.set(x, 0, z); wall.slab.scale.set(sx, h, sz);
    wall.shell.position.set(x, -0.02, z); wall.shell.scale.set(sx + 0.12, h + 0.08, sz + 0.12);
    wall.slab.visible = wall.shell.visible = h > 0.01;
  }
  function render() {
    const w = world, k = w && w.kit;
    if (!k) { if (built) clear(); return; }
    if (built !== w) build(w);
    const M = materials(), calm = typeof reducedMotion === 'function' && reducedMotion(), t = performance.now() / 1000;
    const pulse = calm ? 0.55 : 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 * V().pulse));
    M.warn.opacity = pulse;
    for (let i = 0; i < views.length; i++) {
      const view = views[i], on = i < k.on.length ? k.on[i] : null, live = on === 1;
      if (on === null) view.heard = 0;   // the fight started over (arenaKit.reset): its sounds play again
      for (const f of view.floors) {
        f.ink.visible = f.fill.visible = on !== null;
        f.fill.material = live ? M.fire : M.warn;
      }
      if (on !== null && view.heard < 1) { view.heard = 1; sound('trapWarning', 0, 0); }
      if (live && view.heard < 2) { view.heard = 2; sound('trapSprung', 0, 0); }
      if (!view.walls) continue;
      // the slabs stand at the walls' current place; they rise through the warning
      const T = V().wallT, H = V().wallH, h = on === null ? 0 : live ? H : H * (on + 1), x0 = w.minX, x1 = w.maxX, hz = w.halfZ, span = x1 - x0 + 2 * T;
      placeWall(view.walls[0], x0 - T / 2, 0, T, 2 * hz + 2 * T, h);
      placeWall(view.walls[1], x1 + T / 2, 0, T, 2 * hz + 2 * T, h);
      placeWall(view.walls[2], (x0 + x1) / 2, -hz - T / 2, span, T, h);
      placeWall(view.walls[3], (x0 + x1) / 2, hz + T / 2, span, T, h);
    }
  }
  Game.renderHooks.push(render);
  return { render, clear };
})();

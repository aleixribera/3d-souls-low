'use strict';
// ============================================================================
// The arena kit, drawn (PLAN S3; the rules: js/arena-kit.js). Drawing only: it reads world.kit and never changes it.
// ============================================================================
// Shifts: a floor about to burn pulses warning yellow inside an ink frame for its `warn` s (steady under reducedMotion;
// the pulse stays under 3 Hz), then burns hot orange for good. Walls closing in rise out of the floor at the arena's
// edge through their warning, then slide in with world.minX / maxX / halfZ; each slab has an ink shell (cel outline).
// Built once per world (a new fight or level), nothing allocated per frame. The warning and the change each play a
// sound once (the trap's: the same language as a trap's warning and spring).
// Pass 211: props are barrels (orange, dark bands, an ink shell), pads cyan discs in an ink ring, spike plates dark red
// that pulse warning yellow before their spikes rise, belts dark strips with yellow stripes running with the flow, ropes
// a pale line between two posts with a cyan disc at the end you step on. Each at its floor's `y` (pass 217, a level of rooms).
const arenaKitView = (() => {
  const V = () => CONFIG.arenaKit.view, INK = 0.12;
  let built = null, parts = [], views = [];   // the world drawn, its meshes, and each shift's
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const cube = new THREE.BoxGeometry(1, 1, 1); cube.translate(0, 0.5, 0);
  const disc = new THREE.CircleGeometry(1, 28); disc.rotateX(-Math.PI / 2);
  const barrel = new THREE.CylinderGeometry(1, 1, 1, 14); barrel.translate(0, 0.5, 0);
  const cone = new THREE.ConeGeometry(1, 1, 6); cone.translate(0, 0.5, 0);
  let extras = null;   // pass 211's mechanics, drawn
  const mat = (color, extra) => new THREE.MeshBasicMaterial({ color, fog: true, ...extra });
  let mats = null;
  function materials() {
    if (mats) return mats;
    const c = V();
    mats = { ink: mat(c.ink, { polygonOffset: true, polygonOffsetFactor: -2 }),
             warn: mat(c.warn, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
             fire: mat(c.fire, { polygonOffset: true, polygonOffsetFactor: -3 }),
             wall: new THREE.MeshLambertMaterial({ color: c.wall }), shell: mat(c.ink, { side: THREE.BackSide }),
             prop: new THREE.MeshLambertMaterial({ color: c.prop }), band: mat(c.band), pad: mat(c.pad, { polygonOffset: true, polygonOffsetFactor: -3 }),
             plate: mat(c.plate, { polygonOffset: true, polygonOffsetFactor: -3 }), spike: new THREE.MeshLambertMaterial({ color: c.spike }),
             belt: mat(c.belt, { polygonOffset: true, polygonOffsetFactor: -3 }), stripe: mat(c.stripe, { polygonOffset: true, polygonOffsetFactor: -4 }),
             rope: mat(c.rope), post: new THREE.MeshLambertMaterial({ color: c.post }) };
    return mats;
  }
  function clear() {
    for (const m of parts) scene.remove(m);
    parts = []; views = []; built = null; extras = null;
  }
  const add = (geo, material, order = 1) => { const m = new THREE.Mesh(geo, material); m.renderOrder = order; m.visible = false; m.frustumCulled = false; scene.add(m); parts.push(m); return m; };
  // One world's meshes: per shift, each floor's ink frame and fill; for a shift that closes the walls, four slabs.
  function build(w) {
    clear(); built = w;
    const M = materials();
    buildExtras(w, M);
    views = w.kit.shifts.map((s, i) => ({
      floors: w.kit.hazards[i].map(h => {
        const [x0, x1, z0, z1] = h.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        const ink = add(flat, M.ink); ink.position.set(cx, h.y + 0.015, cz); ink.scale.set(x1 - x0, 1, z1 - z0);
        const fill = add(flat, M.warn, 2); fill.position.set(cx, h.y + 0.025, cz); fill.scale.set(x1 - x0 - 2 * INK * 3, 1, z1 - z0 - 2 * INK * 3);
        return { ink, fill };
      }),
      walls: s.bounds ? [0, 1, 2, 3].map(() => ({ slab: add(cube, M.wall), shell: add(cube, M.shell) })) : null,
      heard: 0,   // 1: the warning sounded, 2: the change too
      // where its sounds play: its first burning floor's middle (a level of rooms is far from the origin), else the arena's
      at: w.kit.hazards[i].length ? w.kit.hazards[i].map(h => [(h.rect[0] + h.rect[1]) / 2, (h.rect[2] + h.rect[3]) / 2])[0] : [0, 0],
    }));
  }
  function sound(id, x, z) { try { if (typeof audio !== 'undefined') audio.play(id, { pos: { x, y: 0.5, z }, vel: 1 }); } catch (e) { /* drawing never breaks the game */ } }
  function placeWall(wall, x, z, sx, sz, h) {
    wall.slab.position.set(x, 0, z); wall.slab.scale.set(sx, h, sz);
    wall.shell.position.set(x, -0.02, z); wall.shell.scale.set(sx + 0.12, h + 0.08, sz + 0.12);
    wall.slab.visible = wall.shell.visible = h > 0.01;
  }
  // Props, pads, spike plates, belts, ropes: built once per world.
  function buildExtras(w, M) {
    const k = w.kit, R = CONFIG.arenaKit.props.r, I = 0.06;
    const props = k.props.map(() => {
      const shell = add(barrel, M.shell), body = add(barrel, M.prop), bands = [0.25, 0.75].map(() => add(barrel, M.band));
      return { shell, body, bands };
    });
    k.pads.forEach(p => {
      const r = CONFIG.arenaKit.pads.r, ink = add(disc, M.ink), fill = add(disc, M.pad, 2);
      const y = p.y ?? 0;
      ink.position.set(p.at[0], y + 0.015, p.at[1]); ink.scale.setScalar(r); fill.position.set(p.at[0], y + 0.025, p.at[1]); fill.scale.setScalar(r - 0.15);
      ink.visible = fill.visible = true;
    });
    const traps = k.spikes.map(t => {
      const [x0, x1, z0, z1] = t.rect, ink = add(flat, M.ink), plate = add(flat, M.plate, 2), spikes = [], y = t.y ?? 0;
      ink.position.set((x0 + x1) / 2, y + 0.015, (z0 + z1) / 2); ink.scale.set(x1 - x0, 1, z1 - z0);
      plate.position.set((x0 + x1) / 2, y + 0.025, (z0 + z1) / 2); plate.scale.set(x1 - x0 - 0.3, 1, z1 - z0 - 0.3);
      ink.visible = plate.visible = true;
      for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.1) for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.1) {
        const c = add(cone, M.spike); c.position.set(x, y, z); c.scale.set(0.28, 1, 0.28); spikes.push(c);
      }
      return { t, plate, spikes };
    });
    const belts = k.belts.map(t => {
      const [x0, x1, z0, z1] = t.rect, ink = add(flat, M.ink), fill = add(flat, M.belt, 2), along = Math.abs(t.flow[0]) >= Math.abs(t.flow[1]), y = t.y ?? 0;
      ink.position.set((x0 + x1) / 2, y + 0.015, (z0 + z1) / 2); ink.scale.set(x1 - x0, 1, z1 - z0);
      fill.position.set((x0 + x1) / 2, y + 0.025, (z0 + z1) / 2); fill.scale.set(x1 - x0 - 0.3, 1, z1 - z0 - 0.3);
      ink.visible = fill.visible = true;
      const len = along ? x1 - x0 : z1 - z0, gap = CONFIG.arenaKit.view.beltStripes, stripes = [];
      for (let i = 0; i < Math.floor(len / gap); i++) {
        const m = add(flat, M.stripe, 3); m.scale.set(along ? 0.35 : x1 - x0 - 0.6, 1, along ? z1 - z0 - 0.6 : 0.35); m.visible = true; stripes.push(m);
      }
      return { t, along, len, gap, stripes, y };
    });
    k.ropes.forEach(r => {
      const dx = r.to[0] - r.from[0], dz = r.to[1] - r.from[1], len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), y = r.y ?? 0;
      for (const [x, z] of [r.from, r.to]) {
        const post = add(cube, M.post), shell = add(cube, M.shell);
        post.position.set(x, y, z); post.scale.set(0.35, r.height + 0.3, 0.35); shell.position.set(x, y - 0.02, z); shell.scale.set(0.45, r.height + 0.38, 0.45);
        post.visible = shell.visible = true;
      }
      const line = add(cube, M.rope); line.position.set(r.from[0] + dx / 2, y + r.height - 0.06, r.from[1] + dz / 2);
      line.rotation.y = yaw; line.scale.set(0.12, 0.12, len); line.visible = true;
      const ink = add(disc, M.ink), fill = add(disc, M.pad, 2), rr = CONFIG.arenaKit.ropes.r;
      ink.position.set(r.from[0], y + 0.015, r.from[1]); ink.scale.setScalar(rr); fill.position.set(r.from[0], y + 0.025, r.from[1]); fill.scale.setScalar(rr - 0.15);
      ink.visible = fill.visible = true;
    });
    extras = { props, traps, belts, R, I };
  }
  function renderExtras(k, M) {
    const X = extras, R = X.R;
    for (let i = 0; i < X.props.length; i++) {
      const p = k.props[i], v = X.props[i], on = !(p.gone > 0), roll = Math.hypot(p.vx, p.vz) > 0.1;
      v.body.visible = v.shell.visible = on; v.body.position.set(p.x, p.y, p.z); v.body.scale.set(R, R * 2, R);
      v.shell.position.set(p.x, p.y - 0.03, p.z); v.shell.scale.set(R + X.I, R * 2 + 0.08, R + X.I);
      for (let j = 0; j < v.bands.length; j++) { const b = v.bands[j]; b.visible = on; b.position.set(p.x, p.y + R * 2 * (j ? 0.68 : 0.2), p.z); b.scale.set(R + 0.02, 0.12, R + 0.02); }
      v.body.rotation.y = roll ? Math.atan2(p.vx, p.vz) : 0;
    }
    for (const v of X.traps) {
      const ph = arenaKit.trapPhase(k, v.t), up = ph === 1;
      v.plate.material = ph !== null && ph < 1 ? M.warn : M.plate;
      for (const c of v.spikes) { c.visible = up; c.scale.y = 0.9; }
      if (ph !== null && ph < 1 && v.heard !== 1) { v.heard = 1; sound('trapWarning', v.t.rect[0], v.t.rect[2]); }
      if (up && v.heard !== 2) { v.heard = 2; sound('trapSprung', v.t.rect[0], v.t.rect[2]); }
      if (ph === null) v.heard = 0;
    }
    for (const v of X.belts) {
      const t = v.t, [x0, x1, z0, z1] = t.rect, speed = v.along ? t.flow[0] : t.flow[1], span = v.stripes.length * v.gap;
      const shift = ((k.time * speed) % span + span) % span;
      for (let i = 0; i < v.stripes.length; i++) {
        const m = v.stripes[i], d = (i * v.gap + shift) % span + (v.len - span) / 2 + v.gap / 2;
        if (v.along) m.position.set(x0 + d, v.y + 0.035, (z0 + z1) / 2); else m.position.set((x0 + x1) / 2, v.y + 0.035, z0 + d);
      }
    }
  }
  function render() {
    const w = world, k = w && w.kit;
    if (!k) { if (built) clear(); return; }
    if (built !== w) build(w);
    renderExtras(k, materials());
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
      if (live && view.heard === 0) view.heard = 2;   // changed with no warning seen (its zone already won): no sound
      if (on !== null && view.heard < 1) { view.heard = 1; sound('trapWarning', view.at[0], view.at[1]); }
      if (live && view.heard < 2) { view.heard = 2; sound('trapSprung', view.at[0], view.at[1]); }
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

'use strict';
// ============================================================================
// The arena kit (PLAN S3, js/arena-kit.js and its drawing js/arena-kit-view.js), in the page
// ============================================================================
// Loaded after tests/suite.js (only with #dev): `await __arena.tests.run('Arena kit')`. The lobby's simulation has its
// own check (tests/arena-kit.cjs); here: a Practice duel in the greybox, the drawing, and a browser following frames.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const STEP = CONFIG.step;
  const steps = (s, each) => { for (let i = 0; i < Math.round(s / STEP); i++) { if (each) each(); Game.update(STEP); } Game.render(1, STEP); };

  test('Arena kit: the greybox duel shifts, burns the player alone and draws it', () => {
    sim.begin();
    const errs = validateData({ visual: true });
    expect.ok(errs.length === 0, `validateData({ visual: true }) failed: ${errs.join('; ')}`);
    Game.startFight('kitShiftsCaptain'); Game.loading = 0; Game.worldWaiting = false;
    const e = Game.enemies[0], p = Game.player, k = world.kit;
    expect.ok(!!k && Game.level.id === 'kit-shifts', 'the duel is fought in the greybox, with its kit');
    const kept = () => { p.maxHp = p.hp = 1e5; };
    steps(0.5, kept);
    expect.ok(k.starts.length === 0 && world.hazards.length === 0, 'nothing shifts above its mark');
    e.hp = e.def.hp * 0.7;
    steps(0.2, kept);
    expect.ok(k.starts.length === 1 && k.on[0] < 0, `the first shift warns (on ${k.on[0]})`);
    // pass 237: a floor about to burn is charred ground with glowing cracks (CONFIG.arenaKit.view.burn), then flames
    const glowing = () => scene.children.filter(m => m.isMesh && !m.isInstancedMesh && m.visible && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.burn.ember && m.material.opacity > 0.3);
    const flames = () => arenaKitView.flames;   // by name: other effects' instanced meshes stay in the scene between tests (CI, v7.262.0)
    expect.ok(glowing().length === 2, `both warned floors glow (${glowing().length})`);
    steps(3, kept);
    expect.ok(world.hazards.length === 2, 'both ends burn after the warning');
    const burning = flames();
    expect.ok(glowing().length === 2 && burning && burning.visible && burning.count >= 20, `the burning floors glow under their flames (${glowing().length}, ${burning ? burning.count : 0} flames)`);
    // Alone (not a level), the kit burns the player: held on the west end, it falls through Player.die and the death sequence.
    p.maxHp = 100; p.hp = 20;
    for (let i = 0; i < 240 && p.alive(); i++) { p.x = p.px = -15; p.z = p.pz = 0; e.x = 14; e.z = 0; Game.update(STEP); }
    expect.ok(!p.alive() && Game.deathOf === p, `the burning floor kills the player held in it (hp ${p.hp.toFixed(1)})`);
    // Back from the death, the fight starts over and so does the arena.
    for (let i = 0; i < Math.round((CONFIG.death.respawnDelay + 0.5) / STEP) && Game.player === p; i++) Game.update(STEP);
    expect.ok(Game.player !== p && world.kit === k && k.starts.length === 0 && world.hazards.length === 0, `a respawn starts the arena over (shifts ${k.starts.length})`);
  });

  test('Arena kit: the walls close in, drawn, and a browser follows the frames', () => {
    sim.begin();
    Game.startFight('kitShiftsCaptain'); Game.loading = 0; Game.worldWaiting = false;
    const p = Game.player, k = world.kit;
    p.maxHp = p.hp = 1e5;
    // A browser online: the server's frames say both shifts started; its own clock carries the walls between frames.
    arenaKit.sync(world, { time: 8, starts: [1, 6] });   // the walls 2 s into their 3 s warning
    expect.ok(k.starts.length === 2 && world.hazards.length === 2, 'a frame starts the shifts it names');
    expect.ok(world.maxX === 18, 'the walls hold through their warning');
    for (let i = 0; i < 300; i++) arenaKit.follow(world, STEP);   // 5 s on: 2 s into their 5 s slide
    expect.ok(world.maxX < 18 && world.maxX > 9, `the walls slide in between frames (${world.maxX.toFixed(2)})`);
    arenaKit.sync(world, { time: 30, starts: [1, 6, 99, NaN] });
    expect.ok(k.starts.length === 2 && world.maxX === 13 && world.halfZ === 8, 'a frame never adds shifts the level lacks; the walls stop at 13 by 8');
    Game.render(1, STEP);
    const walls = scene.children.filter(m => m.isMesh && m.visible && m.geometry && m.geometry.type === 'BoxGeometry' && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.wall);
    expect.ok(walls.length === 4 && walls.every(w => Math.abs(w.position.x) <= 13 + CONFIG.arenaKit.view.wallT && Math.abs(w.position.z) <= 8 + CONFIG.arenaKit.view.wallT),
      `four wall slabs stand at the closed bounds (${walls.map(w => w.position.x.toFixed(1) + ',' + w.position.z.toFixed(1)).join(' ')})`);
    // Aleix, 2026-12-03 ("it is broken"): in the closed arena the camera was pulled in to the kit's walls, a cramped
    // view from inside the player's back. It keeps the boom it has in the open arena and looks over the low walls.
    // the player at the west end, the camera behind them to the west (facing east): past the closed wall, inside the arena's
    const boom = () => { Game.lock = null; Game.cam.yaw = Math.PI / 2; p.x = p.px = -12; p.z = p.pz = 0; p.vx = p.vz = 0; Game.updateCamera(STEP, true); return Math.hypot(Game.cam.pos.x - p.x, Game.cam.pos.z - p.z); };
    const closed = boom();
    arenaKit.reset(world); const open = boom();
    expect.ok(open > 4 && Math.abs(closed - open) < 0.05, `the camera keeps its boom when the walls close (${closed.toFixed(2)} m, open ${open.toFixed(2)} m)`);
    expect.ok(CONFIG.arenaKit.view.wallH < 2, 'the closing walls are low enough to look over');
    // The warning pulse stays steady under reduced motion.
    reducedMotion.force(true);
    try {
      Game.startFight('kitShiftsCaptain'); Game.loading = 0; Game.worldWaiting = false;
      arenaKit.sync(world, { time: 1, starts: [0] }); Game.render(1, STEP);
      const warn = scene.children.find(m => m.isMesh && !m.isInstancedMesh && m.visible && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.burn.ember);
      expect.ok(!!warn, 'the warned floor glows');
      const a = warn.material.opacity; Game.render(1, STEP);
      expect.ok(a === warn.material.opacity, 'reduced motion: the warning does not pulse');
    } finally { reducedMotion.force(null); }
  });
  // Pass 211: mechanics 2-6, each in its greybox duel (js/levels/kit-rooms.js), alone (Game.update) and drawn.
  const kitRoom = id => { sim.begin(); Game.startFight(id); Game.loading = 0; Game.worldWaiting = false; Game.player.maxHp = Game.player.hp = 1e5; return world.kit; };
  const shown = hex => scene.children.filter(m => m.isMesh && m.visible && m.material && m.material.color && m.material.color.getHex() === hex).length;
  const barrels = () => scene.children.filter(m => m.userData.prop === 'barrel' && m.visible).length;   // the 'barrel' prop by id (pass 222)
  test('Arena kit: barrels, pads and ropes carry the player alone, drawn', () => {
    const V = CONFIG.arenaKit.view;
    let k = kitRoom('kitPropsCaptain'); const e = Game.enemies[0], p = Game.player, b = k.props[9];
    Game.render(1, STEP);
    expect.ok(barrels() === 10, `ten barrels are drawn (${barrels()})`);
    const hp = e.hp;
    for (let i = 0; i < 90 && !(b.gone > 0); i++) { e.x = 6; e.z = 0; if (!Math.hypot(b.vx, b.vz)) { p.x = p.px = 12.9; p.z = p.pz = 0; } Game.update(STEP); }
    expect.ok(b.gone > 0 && hp - e.hp >= 60, `the player's kick sends a barrel into him (${(hp - e.hp).toFixed(0)})`);
    Game.render(1, STEP);
    expect.ok(barrels() === 9, 'a broken barrel is not drawn');
    k = kitRoom('kitAirCaptain');
    Game.render(1, STEP);
    expect.ok(shown(V.pad) === 4, `four pads are drawn (${shown(V.pad)})`);
    let top = 0; Game.player.x = Game.player.px = -9; Game.player.z = Game.player.pz = 0;
    steps(1.5, () => { Game.enemies[0].x = 14; Game.enemies[0].z = 10; top = Math.max(top, Game.player.y); });
    expect.ok(top > 3.4, `a pad throws the player up (${top.toFixed(2)} m)`);
    k = kitRoom('kitRopesCaptain');
    Game.player.x = Game.player.px = -12; Game.player.z = Game.player.pz = -7;
    steps(0.8, () => { Game.enemies[0].x = 14; Game.enemies[0].z = 10; });
    expect.ok(arenaKit.riding(world, Game.player) && Game.player.y > 3, `the player rides the rope (y ${Game.player.y.toFixed(2)})`);
    expect.ok(shown(V.rope) === 2 && shown(V.post) === 4, 'two ropes on four posts are drawn');
  });
  test('Arena kit: spikes and belts, drawn; a browser follows the barrels', () => {
    const V = CONFIG.arenaKit.view;
    let k = kitRoom('kitTrapsCaptain');
    const t = k.spikes.find(t => t.id === 'plate-0');   // offset 0: up for 1 s from 0, warning from 3.7
    k.time = 0.5; expect.ok(arenaKit.trapPhase(k, t) === 1, 'up through its first second');
    k.time = 2; expect.ok(arenaKit.trapPhase(k, t) === null, 'down after');
    k.time = 4.1; expect.ok(arenaKit.trapPhase(k, t) < 0, 'warning before the next spring');
    k.time = 0.5; Game.render(1, STEP);
    expect.ok(shown(V.spike) > 0, 'its spikes stand up');
    k = kitRoom('kitBeltsCaptain');
    Game.render(1, STEP);
    expect.ok(shown(V.belt) === 2 && shown(V.stripe) >= 20, `two belts with their stripes are drawn (${shown(V.stripe)})`);
    const p = Game.player; p.x = p.px = -6; p.z = p.pz = 5; const x = p.x;
    steps(1, () => { Game.enemies[0].x = 6; Game.enemies[0].z = 0; });
    expect.ok(p.x - x > 2.5, `the belt carries the player (${(p.x - x).toFixed(2)})`);
    k = kitRoom('kitPropsCaptain');
    arenaKit.sync(world, { time: 3, starts: [], props: k.props.map((q, i) => i === 0 ? [1, 2, 8, 0, 0] : i === 1 ? [0, 0, 0, 0, 4] : [q.x, q.z, 0, 0, 0]) });
    expect.ok(k.props[0].x === 1 && k.props[1].gone === 4, 'a frame places the barrels');
    for (let i = 0; i < 30; i++) arenaKit.follow(world, STEP);
    expect.ok(k.props[0].x > 3.5, `a flying barrel flies on between frames (${k.props[0].x.toFixed(2)})`);
  });
})();

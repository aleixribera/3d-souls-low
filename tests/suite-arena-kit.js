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
    const view = scene.children.filter(m => m.isMesh && m.visible && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.warn);
    expect.ok(view.length === 2, `both warned floors are drawn in the warning colour (${view.length})`);
    steps(3, kept);
    expect.ok(world.hazards.length === 2, 'both ends burn after the warning');
    const fire = scene.children.filter(m => m.isMesh && m.visible && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.fire);
    expect.ok(fire.length === 2, `the burning floors are drawn hot (${fire.length})`);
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
    expect.ok(k.starts.length === 2 && world.maxX === 9 && world.halfZ === 7, 'a frame never adds shifts the level lacks; the walls stop at 9 by 7');
    Game.render(1, STEP);
    const walls = scene.children.filter(m => m.isMesh && m.visible && m.geometry && m.geometry.type === 'BoxGeometry' && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.wall);
    expect.ok(walls.length === 4 && walls.every(w => Math.abs(w.position.x) <= 9 + CONFIG.arenaKit.view.wallT && Math.abs(w.position.z) <= 7 + CONFIG.arenaKit.view.wallT),
      `four wall slabs stand at the closed bounds (${walls.map(w => w.position.x.toFixed(1) + ',' + w.position.z.toFixed(1)).join(' ')})`);
    // The warning pulse stays steady under reduced motion.
    reducedMotion.force(true);
    try {
      Game.startFight('kitShiftsCaptain'); Game.loading = 0; Game.worldWaiting = false;
      arenaKit.sync(world, { time: 1, starts: [0] }); Game.render(1, STEP);
      const warn = scene.children.find(m => m.isMesh && m.visible && m.material && m.material.color && m.material.color.getHex() === CONFIG.arenaKit.view.warn);
      const a = warn.material.opacity; Game.render(1, STEP);
      expect.ok(a === warn.material.opacity, 'reduced motion: the warning does not pulse');
    } finally { reducedMotion.force(null); }
  });
})();

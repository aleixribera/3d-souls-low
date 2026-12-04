'use strict';
// ============================================================================
// Corvel rebuilt big (pass 310, js/levels/corvel-isle.js; docs/level1-rebuild-progress.md), as a Story run
// ============================================================================
// Loaded after tests/suite-corvel.js (only with #dev): `await __arena.tests.run('Corvel isle')`. Fights are settled by
// script, at each spot's place in the level, so the walk's order and its checkpoints are the real ones.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const R = CONFIG.storyRun, keys = [R.saveKey, R.seenKey];
  function aside(fn) {
    const kept = keys.map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } });
    try { for (const k of keys) localStorage.removeItem(k); storyCutscene.forget(); storyRun.load(); sim.begin(); fn(); }
    finally {
      storyRun.end(); storyCutscene.stop();
      keys.forEach((k, i) => { try { if (kept[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, kept[i]); } catch (e) { /* none */ } });
      storyCutscene.forget(); storyRun.load(); $('fade').classList.remove('show');
    }
  }
  const zone = id => Game.zones.find(z => z.id === id);
  function win(id) {
    const z = zone(id), a0 = z.actors[0];
    sim.place(a0.home.x + 1.5, a0.home.z + 1.5, a0.home.y);
    sim.step(2); sim.until(() => !storyCutscene.active, 10);   // a fight's own scene plays as you step in (js/levels/corvel-isle.js intros)
    for (const a of z.actors) { a.hp = 0; a.die(); }
    expect.ok(sim.until(() => z.gate.open, 3) >= 0, `zone ${id}: won once its fighters are down`);
  }
  const die = () => { const p = Game.player; p.hp = 0; p.setState(PS.DEAD); Game.onPlayerDeath(); sim.seconds(CONFIG.death.respawnDelay + 0.2); };

  test('Corvel isle: three checkpoints in order, the last right before Brann; a death goes back to the last one reached', () => aside(() => {
    const L = A.ALL_LEVELS.find(l => l.id === 'corvel-isle');
    storyRun.begin('corvel-isle');
    expect.ok(storyRun.active() && Game.level.id === 'corvel-isle', 'the big island starts as a Story run');
    sim.until(() => !storyCutscene.active, 10); Game.worldWaiting = false;
    const order = L.gated.map(g => g.id), cps = L.gated.filter(g => g.checkpoint).map(g => g.id);
    expect.ok(cps.join() === 'cv-square,cv-elite,cv-dock' && order.indexOf('cv-dock') === order.indexOf('cv-brann') - 1,
      `checkpoints after the town square, the elite and the pier, the last right before Brann (${cps})`);
    const flask = () => Game.player.inventory.flask, reached = [];
    for (const id of order.slice(0, order.indexOf('cv-elite') + 1)) {
      flask().count = 0; Game.player.hp = 1;
      win(id);
      if (cps.includes(id)) {
        reached.push(id);
        expect.ok(storyRun.run.checkpoint === id && flask().count === flask().max && Game.player.hp === Game.player.maxHp, `${id}: the checkpoint, health and flasks full`);
      }
    }
    // Past the elite's checkpoint, into the cliff road's fight, then a death.
    const cliff = zone('cv-cliff'); sim.place(cliff.actors[0].home.x, cliff.actors[0].home.z + 6, cliff.actors[0].home.y); sim.step(30);
    cliff.actors[0].hp = 0; cliff.actors[0].die(); sim.step(10);
    die();
    const p = Game.player, cp = L.gated.find(g => g.id === 'cv-elite').checkpoint;
    expect.near(Math.hypot(p.x - cp.x, p.z - cp.z), 0, 0.3, 'back at the last checkpoint reached (the church square\'s way out)');
    expect.ok(['cv-beach', 'cv-quay', 'cv-market', 'cv-stair-head', 'cv-square', 'cv-elite'].every(id => zone(id).actors.every(a => !a.alive())), 'every foe before it stays dead');
    expect.ok(['cv-cliff', 'cv-fort', 'cv-dock'].every(id => zone(id).actors.length && zone(id).actors.every(a => a.alive())), 'every foe after it stands again, the one killed too');
    for (const id of ['cv-cliff', 'cv-fort', 'cv-dock']) win(id);
    expect.ok(storyRun.run.checkpoint === 'cv-dock', 'the pier\'s checkpoint, at the gangway, before Brann');
    const brann = zone('cv-brann').actors[0];
    expect.ok(brann && brann.alive() && brann.def.id === 'pillagerCaptain' && Math.abs(brann.home.y - 5) < 0.6, 'Brann waits on his own deck');
  }));
})();

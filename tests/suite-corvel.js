'use strict';
// ============================================================================
// Corvel, burning: level 1, the big island (pass 310, js/levels/corvel.js; docs/level1-rebuild-progress.md), as a Story run
// ============================================================================
// Loaded after tests/suite-story-run.js (only with #dev): `await __arena.tests.run('Corvel')`. Each test keeps the
// player's own Story save and seen cutscenes and puts them back after. Fights are settled by script, at each spot's
// place in the level, so the walk's order, its checkpoints, its scenes, the result and the helm are the real ones.
// (pass 310c) The old town (passes 264-306) is retired: its tests are in git history with it.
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
  const L = () => A.ALL_LEVELS.find(l => l.id === 'corvel');
  const zone = id => Game.zones.find(z => z.id === id);
  function start() {
    storyRun.begin('corvel');   // the Story's first island, after level 0 (js/levels/gull-rock.js)
    expect.ok(storyRun.active() && Game.level.id === 'corvel', 'Corvel starts as a Story run');
    sim.until(() => !storyCutscene.active, 10); Game.worldWaiting = false;
  }
  // Every fighter of a zone down, from beside its first one (its own scene plays as you step in), and its gate open.
  function win(id) {
    const z = zone(id), a0 = z.actors[0];
    sim.place(a0.home.x + 1.5, a0.home.z + 1.5, a0.home.y);
    sim.step(2); sim.until(() => !storyCutscene.active, 10);
    for (const a of z.actors) { a.hp = 0; a.die(); }
    expect.ok(sim.until(() => z.gate.open, 3) >= 0, `zone ${id}: won once its fighters are down`);
  }
  const die = () => { const p = Game.player; p.hp = 0; p.setState(PS.DEAD); Game.onPlayerDeath(); sim.seconds(CONFIG.death.respawnDelay + 0.2); };

  test('Corvel: it opens across the bay on his ship at sunset; his crew of three kinds, a first mate, and him', () => aside(() => {
    storyRun.begin('corvel');
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-opening', 'the opening plays');
    expect.ok(Game.level.atmosphere.background === 0xe0a07a && Game.level.bonfires.length === 0, 'a sunset sky, no bonfires');
    const ids = Game.enemies.map(e => e.def.id), kinds = [...new Set(ids)].sort();
    // (pass 426, freeflow) the door Brute went; the Dock Thugs (the crowd) and the Anchor Hauler came
    expect.ok(kinds.join() === ['cvHauler', 'cvThug', 'firstMate', 'harpooner', 'pillagerCaptain', 'powderMonkey'].sort().join() && ids.filter(i => i === 'pillagerCaptain').length === 1,
      `the crowd, three specials, the elite and Brann (${kinds.join(', ')})`);
    expect.ok(L().gated.filter(g => g.id !== 'cv-brann').every(g => g.enemies.length > g.enemies.filter(m => m.enemy !== 'cvThug').length), 'every fight a crowd: thugs round the specials');
    expect.ok(L().gated.every(g => typeof g.why === 'string'), 'every fight placed for a reason');
    sim.until(() => !storyCutscene.active, 10);
    expect.ok(Math.hypot(Game.player.x - L().start.x, Game.player.z - L().start.z) < 3, 'control back on the beach where you land');
  }));

  test('Corvel: Practice plays "Corvel, draft" through the Story frame, and the Story save is never written', () => aside(() => {
    const item = Game.screens().practiceLevels.items.find(i => i.name === 'Corvel, draft');
    expect.ok(item, 'Practice > Play a level lists "Corvel, draft"');
    item.go();
    expect.ok(storyRun.active() && Game.level.id === 'corvel', 'the draft starts Corvel in the Story frame');
    storyCutscene.stop();
    let saved = null; try { saved = localStorage.getItem(R.saveKey); } catch (e) { /* none */ }
    expect.ok(saved === null, 'no Story save written by the draft');
  }));

  // (pass 409) Lanterns are the checkpoints (docs/combat-freeflow.md): two on Corvel, each a full heal. (pass 458) lit by
  // walking up to them once their zone is beaten, never with F.
  const lantern = id => world.bonfires.find(b => b.lantern && b.id === id);
  function light(id) {
    const b = lantern(id); sim.place(b.spawn.x, b.spawn.z, world.floorY(b.spawn.x, b.spawn.z, 40));
    sim.step(2); sim.until(() => !storyCutscene.active, 10);
    sim.step(3); expect.ok(b.lit, `${id}: lit on its own as he walks up to it`);
    sim.until(() => !storyCutscene.active, 10); sim.seconds(CONFIG.rest.time + 0.2); return b;
  }
  test('Corvel: two lanterns, the square and the pier before Brann; lit on their own as he walks up, a full heal; a death goes back to the last one lit', () => aside(() => {
    start();
    const order = L().gated.map(g => g.id), lit = L().gated.filter(g => g.lantern).map(g => g.id);
    expect.ok(lit.join() === 'cv-square,cv-dock' && order.indexOf('cv-dock') === order.indexOf('cv-brann') - 1,
      `lanterns at the town square and the pier, the last right before Brann (${lit})`);
    for (const id of lit) {   // (pass 338) each stands on open floor, out of every fight's ring
      const c = lantern(id).spawn, y = world.floorY(c.x, c.z, 40), q = { x: c.x, z: c.z, px: c.x, pz: c.z, y, py: y, radius: Game.player.radius, height: Game.player.height, grounded: true };
      clampToWorld(q);
      expect.ok(y > world.killY + 0.3 && Math.hypot(q.x - c.x, q.z - c.z) < 0.02, `${id}'s lantern (${c.x}, ${c.z}) stands on open floor`);
      expect.ok(Game.zones.every(z => z.actors.every(a => Math.hypot(a.home.x - c.x, a.home.z - c.z) > 12)), `${id}'s lantern is 12 m from every foe's post`);
    }
    for (const id of order.slice(0, order.indexOf('cv-square') + 1)) win(id);
    Game.player.hp = 1;
    sim.place(Game.player.x, Game.player.z); sim.step(30);
    expect.ok(Game.player.hp === 1, 'nothing refills health between fights');
    light('cv-square');
    expect.ok(storyRun.run.checkpoint === 'cv-square' && Game.player.hp === Game.player.maxHp, "the square's lantern: the checkpoint, health full");
    // Past it, through the elite and into the cliff road's fight, then a death.
    win('cv-elite');
    const cliff = zone('cv-cliff'); sim.place(cliff.actors[0].home.x, cliff.actors[0].home.z + 6, cliff.actors[0].home.y); sim.step(30);
    expect.ok(!storyCutscene.active, 'walking into a fight plays no scene (pass 455, STORY.md "How it is told")');
    cliff.actors[0].hp = 0; cliff.actors[0].die(); sim.step(10);
    die();
    const p = Game.player, cp = lantern('cv-square').spawn;
    expect.near(Math.hypot(p.x - cp.x, p.z - cp.z), 0, 0.3, 'back at the last lantern lit (the town square)');
    expect.ok(p.hp === p.maxHp, 'health full');
    expect.ok(['cv-beach', 'cv-quay', 'cv-market', 'cv-stair-head', 'cv-square'].every(id => zone(id).actors.every(a => !a.alive())), 'every foe before it stays dead');
    expect.ok(['cv-elite', 'cv-cliff', 'cv-fort', 'cv-dock'].every(id => zone(id).actors.length && zone(id).actors.every(a => a.alive())), 'every foe after it stands again, those killed too');
    for (const id of ['cv-elite', 'cv-cliff', 'cv-fort', 'cv-dock']) win(id);
    light('cv-dock');
    expect.ok(storyRun.run.checkpoint === 'cv-dock', "the pier's lantern, at the gangway, before Brann");
    const brann = zone('cv-brann').actors[0];
    expect.ok(brann && brann.alive() && brann.def.id === 'pillagerCaptain' && Math.abs(brann.home.y - 5) < 0.6, 'Brann waits on his own deck');
  }));
  // (pass 457, Aleix's note 6: "Lanterns are easy to miss") walked past, an unlit lantern catches without a stop
  test('Corvel: a lantern catches as he walks past it, not from afar, not with a foe on him', () => aside(() => {
    start();
    const order = L().gated.map(g => g.id);
    for (const id of order.slice(0, order.indexOf('cv-square') + 1)) win(id);
    const b = lantern('cv-square'), R = CONFIG.lantern.pass, out = Math.atan2(b.spawn.x - b.x, b.spawn.z - b.z);
    const at = d => [b.x + Math.sin(out) * d, b.z + Math.cos(out) * d];
    const [fx, fz] = at(R + 3); sim.place(fx, fz, world.floorY(fx, fz, 40)); sim.step(10);
    expect.ok(!b.lit, `${R + 3} m off it stays unlit`);
    Game.player.hp = Math.floor(Game.player.maxHp / 2);
    const [nx, nz] = at(R - 1.5); sim.place(nx, nz, world.floorY(nx, nz, 40)); sim.step(3);
    expect.ok(b.lit && storyRun.run.checkpoint === 'cv-square', 'passing within its reach lights it: the checkpoint');
    expect.ok(Game.player.hp === Game.player.maxHp && Game.player.state === PS.REST, 'health full, and he holds the rest pose as its flare plays (pass 458 review)');
  }));
  // (pass 458, Aleix 2026-12-06: no F on a lantern) its zone's foes alive: walking up to it does not light it, and F does
  // nothing there; beaten, walking up lights it on its own with its scene, once.
  test('Corvel: the first lantern lights on its own once its foes are beaten, its scene plays once, F does nothing', () => aside(() => {
    start();
    const order = L().gated.map(g => g.id);
    for (const id of order.slice(0, order.indexOf('cv-square'))) win(id);
    const b = lantern('cv-square'); sim.place(b.spawn.x, b.spawn.z, world.floorY(b.spawn.x, b.spawn.z, 40)); sim.step(2);
    expect.ok(!b.lit && !Game.canRest(), "its foes alive: it stays unlit, and no prompt shows");
    sim.press('rest'); sim.step(3);
    expect.ok(!b.lit, 'F at it does nothing');
    win('cv-square'); sim.place(b.spawn.x + 0.5, b.spawn.z, world.floorY(b.spawn.x, b.spawn.z, 40)); sim.step(3);
    expect.ok(b.lit, 'its foes beaten: walking up to it lights it on its own');
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-lantern', `its scene plays (${storyCutscene.id})`);
    sim.until(() => !storyCutscene.active, 10); sim.seconds(CONFIG.rest.time + 0.2);
    sim.place(b.spawn.x, b.spawn.z, world.floorY(b.spawn.x, b.spawn.z, 40)); sim.step(3);
    expect.ok(!storyCutscene.active, 'once: a lit lantern plays nothing again');
  }));

  // (pass 421) Walking down the pier stair, his head sank under the landing behind him; it read as a roof over the camera
  // and the camera dropped 2 m into the steps in one step (tools/camera-walk.cjs --level=corvel, step 5404).
  test('Corvel: walking down the pier stair, the camera stays over the landing behind him, never dropping into the steps (pass 421)', () => aside(() => {
    start();
    const p = Game.player, c = Game.cam;
    for (const g of world.gates) g.open = true;
    sim.place(165, -42, 16); Game.setLock(null); Game.retarget = false; p.yaw = -Math.PI / 2; c.yaw = 4.42; Game.mouseHold = 99; Game.updateCamera(0, true);
    let drop = 0, lastY = c.pos.y;
    for (let i = 0; i < 90; i++) {   // down the stair toward -x at a run, the camera's own update each step
      p.x -= 6.6 * CONFIG.step; p.vx = -6.6; p.vz = 0; p.y = world.groundAt(p.x, p.z, p.y + 0.5); p.grounded = true; Game.mouseHold = 99;
      Game.updateCamera(CONFIG.step, false);
      drop = Math.max(drop, lastY - c.pos.y); lastY = c.pos.y;
    }
    expect.below(drop, 0.3, `the camera's height falls at most ${drop.toFixed(2)} m in a step`);
  }));

  // (pass 341) A fresh play saw the fort's foes walk home mid-fight up to 3 times (tools/fresh-play.cjs): their posts
  // stand past their homeLeash from the fort's gate, so a step back out of it sent them home.
  test('Corvel: a fight once started holds: the fort foes stay on a player who backs out of its gate, and go home once he truly leaves', () => aside(() => {
    start();
    const order = L().gated.map(g => g.id);
    for (const id of order.slice(0, order.indexOf('cv-fort'))) win(id);
    const fort = zone('cv-fort'), P = Game.player, at = (x, z) => sim.place(x, z, world.floorY(x, z, 20));
    const keep = s => sim.until(() => { P.hp = P.maxHp; return false; }, s);   // he stands there, unhurt
    at(189, 14); sim.step(2); sim.until(() => !storyCutscene.active, 10); keep(1);
    expect.ok(fort.actors.length === L().gated.find(g => g.id === 'cv-fort').enemies.length && fort.actors.every(a => a.fightingPlayer()), `the fort wakes as you step in (${fort.actors.map(a => a.state)})`);   // (pass 426) its whole crowd
    at(189, 27); keep(4);   // 7 m back out of its gate, onto the cliff road
    expect.ok(fort.actors.every(a => a.fightingPlayer()), `backed out of its gate, its foes stay on you (${fort.actors.map(a => a.state)})`);
    at(189, 50); keep(4);   // 30 m out: gone
    expect.ok(fort.actors.every(a => !a.fightingPlayer()), `30 m out, they give up and walk home (${fort.actors.map(a => a.state)})`);
  }));
  test('Corvel: his entrance on the gangway; Gemini watches him fall; the result; the helm, the chart, the sail out', () => aside(() => {
    start();
    for (const g of L().gated) if (g.id !== 'cv-brann') win(g.id);
    light('cv-dock');
    expect.ok(storyRun.run.checkpoint === 'cv-dock', "the pier's lantern saves");
    sim.place(103, -44, 3);
    sim.move(-1, 0); const walked = sim.until(() => storyCutscene.active, 6) >= 0; sim.move(null);
    expect.ok(walked && storyCutscene.id === 'cv-brann', `his entrance plays as you walk onto the gangway (${Game.player.x.toFixed(1)}, ${Game.player.z.toFixed(1)})`);
    const cap = zone('cv-brann').actors[0];
    sim.until(() => !storyCutscene.active, 8);
    const P = Game.player, then = L().story.cutscenes.find(c => c.id === 'cv-brann').then;
    expect.ok(!cap.offstage && Math.abs(cap.y - 5) < 0.2 && Math.hypot(P.x - then.at[0], P.z - then.at[1]) < 0.3 && Math.abs(P.y - 5) < 0.6,
      `he stands on his deck to fight; you at the gangway's head (${P.x.toFixed(1)}, ${P.y.toFixed(1)}, ${P.z.toFixed(1)})`);
    win('cv-brann');
    expect.ok(sim.until(() => storyCutscene.active, R.resultDelay + 1) >= 0 && storyCutscene.id === 'cv-gemini', 'when he falls, Gemini\'s scene plays');
    // (pass 341) it shows him go down, then glides to her, her name over her
    const fell = cap.stateTime, him = new THREE.Vector3(cap.x, cap.y + 0.8, cap.z); sim.seconds(1.8);
    expect.ok(storyCutscene.shot === 0 && Game.cam.look.distanceTo(him) < 1.5 && cap.stateTime > fell + 0.3 && !cap.alive(),
      `it opens on Brann going down (looking ${Game.cam.look.distanceTo(him).toFixed(1)} m from him, his fall ${fell.toFixed(2)} -> ${cap.stateTime.toFixed(2)} s)`);
    sim.until(() => storyCutscene.shot === 1, 3); sim.seconds(1.7);
    const title = document.querySelector('#storyCut .title'), her = new THREE.Vector3(108, 4.9, -40);
    expect.ok(title.textContent === 'Gemini, the Lightkeeper' && title.classList.contains('on') && Game.cam.look.distanceTo(her) < 1,
      `then it glides to Gemini on the pier, her name over her ("${title.textContent}", looking ${Game.cam.look.distanceTo(her).toFixed(1)} m from her)`);
    expect.ok(Game.enemies.some(e => e.def.id === 'vesper' && e.figure), 'and she stands on the pier');
    sim.until(() => !storyCutscene.active, 12);
    expect.ok(!Game.enemies.some(e => e.figure), 'gone when it ends');
    const end = L().story.cutscenes.find(c => c.id === 'cv-gemini').then;
    expect.ok(Math.hypot(P.x - end.at[0], P.z - end.at[1]) < 0.3 && Math.abs(P.y - 5) < 0.6 && storyGoal.shown, `it leaves you on his deck, the helm's glow lit (${P.x.toFixed(1)}, ${P.z.toFixed(1)})`);
    expect.ok(sim.until(() => storyResult.open, 2) >= 0, 'then the result');
    document.querySelector('#storyResult .ui-primary').click();
    const H = L().story.helm;
    expect.ok(!storyChart.open, 'no chart before the helm');
    sim.place(H.at[0], H.at[1], 5); sim.step(2);
    expect.ok(storyChart.open && storyRun.holding(), 'at the helm the chart opens and the world holds');
    expect.ok(storyChart.text.includes('Mosshorn') && storyChart.text.includes('Hook Rock') && storyChart.text.includes('Hushfall'), `the islands in reach: ${storyChart.text.replace(/\s+/g, ' ')}`);
    document.querySelector('#storyChart .back').click();
    sim.step(5);
    expect.ok(!storyChart.open, 'Not yet closes it, and it stays closed while the player stands at the helm');
    sim.place(H.at[0], H.at[1] - 8, 5); sim.step(2); sim.place(H.at[0], H.at[1], 5); sim.step(2);
    expect.ok(storyChart.open, 'stepping off the helm and back on opens it again');
    storyChart.choose(2);
    const x0 = P.x, z0 = P.z;
    document.querySelector('#storyChart .sail').click();
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-sail', 'Set sail plays the sail out');
    sim.seconds(2.5);
    expect.ok(storyRun.sail && storyRun.sail.offset > 1 && Math.hypot(P.x - x0, P.z - z0) > 1, `she pulls away with the player aboard (offset ${storyRun.sail && storyRun.sail.offset.toFixed(1)})`);
    expect.ok(sim.until(() => Game.level.id === 'story-bell', 12) >= 0, 'then Hushfall, the island chosen, loads');
    expect.ok(storyRun.data.best.corvel, 'Corvel\'s best is kept');
  }));

  // (pass 340, the judges on pass 337: "every foe's health bar sits across his face") What floats over a head (the bar,
  // the lock mark, a foe's tells) stands on the drawn figure's top (overheadY, Rig.drawnTop), over his head and hat, for
  // every foe in the game, bosses too, in groups of a dozen (one test each, so the shards can split them); the tells'
  // foot clears the bar and the lock mark.
  const box = new THREE.Box3(), part = new THREE.Box3();
  const drawnTop = e => {   // the figure as drawn this frame (skinned, posed), weapons, glows and halos left out
    e.rig.root.updateMatrixWorld(true); box.makeEmpty();
    e.rig.root.traverse(o => {
      if (!o.isMesh || o.isSprite || !o.visible || o === e.rig.weapon || (e.rig.weaponMeshes || []).includes(o) || !o.geometry.attributes.position) return;
      for (let w = o.parent; w; w = w.parent) if (w === e.rig.weapon || !w.visible) return;
      const M = [].concat(o.material)[0];
      if (M && (M.blending === THREE.AdditiveBlending || M.depthWrite === false)) return;
      if (o.isSkinnedMesh) { o.computeBoundingBox(); part.copy(o.boundingBox); o.boundingBox = null; }
      else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); part.copy(o.geometry.boundingBox); }
      box.union(part.applyMatrix4(o.matrixWorld));
    });
    return box.isEmpty() ? 0 : box.max.y - e.rig.root.position.y;
  };
  const L1 = ['harpooner', 'cvHauler', 'cvThug', 'powderMonkey', 'firstMate'], others = A.ENEMY_DEFS.map(d => d.id).filter(id => !L1.includes(id));
  const groups = [L1];
  for (let i = 0; i < others.length; i += 12) groups.push(others.slice(i, i + 12));
  groups.forEach((ids, g) => test(`Corvel: foes' bars and tells stand over their drawn heads (${g ? `others ${g}` : 'level 1'})`, () => {
    const C = A.CONFIG;
    Game.startLevel('test-crowd'); sim.begin(); sim.clearEnemies(); sim.place(20, 0);
    const p = Game.player, low = [];
    for (const id of ids) {
      const e = sim.spawn(id, p.x, p.z + 8);
      sim.step(2); Game.render(1, C.step);   // standing in its guard, drawn
      const h = drawnTop(e), bar = overheadY(e) + C.fx.tagGap;
      if (bar < h + 0.05) low.push(`${id}: bar at ${bar.toFixed(2)} m, its figure to ${h.toFixed(2)}`);   // the bar's middle clear of the drawn top
      sim.clearEnemies();
    }
    expect.ok(!low.length, `every foe's bar over its head: ${low.join('; ')}`);
    const gap = C.lock.markerGap + 0.13;   // the lock mark's octahedron reaches 0.13 m over its centre
    expect.ok(C.VISUALS.foeKit.icon.lift > gap && gap > C.fx.tagGap + 0.05, `the stack over a head: bar ${C.fx.tagGap}, lock mark to ${gap}, tells from ${C.VISUALS.foeKit.icon.lift}`);
  }));
})();

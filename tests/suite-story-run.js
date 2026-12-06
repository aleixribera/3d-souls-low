'use strict';
// ============================================================================
// The Story frame (PLAN S2, js/story-run.js) on its greybox (js/levels/story-greybox.js)
// ============================================================================
// Loaded after tests/suite.js (only with #dev): `await __arena.tests.run('Story frame')`. Each test keeps the player's
// own Story save and seen cutscenes and puts them back after.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const R = CONFIG.storyRun, keys = [R.saveKey, R.seenKey];
  // Run `fn` with this device's Story save and seen cutscenes set aside (restored after, whatever happens).
  function aside(fn) {
    const kept = keys.map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } });
    const first = R.first;
    try { R.first = 'story-greybox'; for (const k of keys) localStorage.removeItem(k); storyCutscene.forget(); storyRun.load(); sim.begin(); fn(); }
    finally {
      R.first = first; storyRun.end(); storyCutscene.stop();
      keys.forEach((k, i) => { try { if (kept[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, kept[i]); } catch (e) { /* none */ } });
      storyCutscene.forget(); storyRun.load(); $('fade').classList.remove('show');
    }
  }
  const zone = id => Game.zones.find(z => z.id === id);
  // Every fighter of a zone down, then the steps that open its gate.
  function win(id) {
    const z = zone(id), c = z.trigger;
    sim.place((c[0] + c[1]) / 2, c[2] + 1.5);
    for (const a of z.actors) { a.hp = 0; a.die(); }
    expect.ok(sim.until(() => z.gate.open, 3) >= 0, `zone ${id}: its gate opens once its fighters are down`);
  }
  // A new game on the greybox, its opening cutscene watched to the end.
  function start() {
    storyRun.newGame();
    expect.ok(storyRun.active() && Game.level.id === R.first, `a new game starts ${R.first} as a Story run`);
    expect.ok(storyCutscene.active && storyCutscene.id === 'gb-opening' && !storyCutscene.seenBefore, 'the opening plays, a first viewing');
    sim.until(() => !storyCutscene.active, 10);
    Game.worldWaiting = false;
  }
  const die = () => { const p = Game.player; p.hp = 0; p.setState(PS.DEAD); Game.onPlayerDeath(); sim.seconds(CONFIG.death.respawnDelay + 0.2); };

  // (pass 409, pass 458) Light a zone's lantern as a player does: once its zone is won, walk up to it; it lights by itself (no key).
  const lanternOf = id => world.bonfires.find(b => b.lantern && b.id === id);
  function light(id) {
    const b = lanternOf(id);
    sim.place(b.spawn.x, b.spawn.z); sim.step(3);
    expect.ok(b.lit, `zone ${id}: its lantern lights on its own as he walks up, its foes beaten`);
    sim.until(() => !storyCutscene.active, 10); sim.seconds(CONFIG.rest.time + 0.2);
    return b;
  }

  test('Story frame: a lantern is lit kneeling through its scene; the player moves the frame it ends', () => aside(() => {
    start();
    win('gb-pair');
    const b = lanternOf('gb-pair'), p = Game.player;
    sim.place(b.spawn.x, b.spawn.z); sim.step(3);
    expect.ok(b.lit && storyCutscene.active, 'walking up lights the lantern and its scene plays');
    expect.ok(p.state === PS.REST && !p.isFree(), `the kneel holds during the scene (${p.state})`);
    sim.seconds(1);
    expect.ok(storyCutscene.active && p.state === PS.REST && p.stateTime > 0, `the kneel goes down during the scene (stateTime ${p.stateTime})`);
    sim.until(() => !storyCutscene.active, 10);
    expect.ok(p.state !== PS.REST && p.isFree(), `free the frame the scene ends (${p.state})`);
    sim.step(1);
    expect.ok(p.isFree(), 'and still free a frame on, without waiting out the rest time');
  }));

  test('Story frame: a lit lantern is the checkpoint; a death returns there, health full, the room still won', () => aside(() => {
    start();
    expect.ok(!Game.player.inventory.flask && !Game.player.item('flask').max, 'no flasks (pass 409)');
    const p0 = Game.player;
    p0.hp = p0.maxHp / 2;
    win('gb-pair');
    expect.ok(storyRun.run.checkpoint === null && Game.player.hp <= Game.player.maxHp / 2 + 1, 'winning a room heals nothing and is no checkpoint');
    const b = light('gb-pair');
    expect.ok(Game.player.hp === Game.player.maxHp, 'lighting it fills health');
    expect.ok(storyRun.run.checkpoint === 'gb-pair' && Game.spawn.x === b.spawn.x && Game.spawn.z === b.spawn.z, 'the lantern lit is the checkpoint');
    expect.ok(storyRun.data && storyRun.data.checkpoint === 'gb-pair' && storyRun.data.lit.includes('gb-pair'), 'and it is saved');
    sim.place(60, -10);   // the next room: its foes awake
    const hurt = storyRun.run.damage;
    die();
    const p = Game.player;
    expect.near(Math.hypot(p.x - b.spawn.x, p.z - b.spawn.z), 0, 0.2, 'back at the lantern');
    expect.ok(p.hp === p.maxHp && lanternOf('gb-pair').lit, 'health full, the lantern still lit');
    expect.ok(zone('gb-pair').gate.open && zone('gb-pair').actors.every(a => !a.alive()) && !Game.enemies.some(e => e.zone === 'gb-pair' && e.alive()), 'the won room stays won');
    expect.ok(zone('gb-group').actors.length === 3 && zone('gb-group').actors.every(a => a.alive()), 'the next room stands again');
    expect.above(storyRun.run.damage, hurt + p.maxHp - 1, 'the death counts as damage taken');
    p.hp = p.maxHp / 2;
    win('gb-group');
    expect.ok(storyRun.run.checkpoint === 'gb-pair' && Game.player.hp < Game.player.maxHp, 'the second room won: still the first lantern, no refill');
    light('gb-group');
    expect.ok(storyRun.run.checkpoint === 'gb-group' && Game.player.hp === Game.player.maxHp, 'its own lantern: the checkpoint, health full');
  }));

  test('Story frame: the result ranks time and damage, then a door loads the next level', () => aside(() => {
    const par = { time: 100, damage: 100 }, rank = (t, d) => storyRun.storyRank(t, d, par).rank;
    expect.ok(rank(90, 0) === 'S' && rank(100, 100) === 'S' && rank(300, 300) === 'D', 'S at par, D far past it');
    expect.ok(rank(130, 120) === 'A' && rank(140, 145) === 'B' && rank(165, 170) === 'C', `A, B and C between (${rank(130, 120)}${rank(140, 145)}${rank(165, 170)})`);
    start();
    for (const id of ['gb-pair', 'gb-group']) win(id);
    Game.player.hp -= 30;   // damage taken, as a blow
    sim.step(2);
    // The Captain's hall: its entrance plays the first time the player walks in.
    sim.place(84, 0);
    sim.step(2);
    expect.ok(storyCutscene.active && storyCutscene.id === 'gb-captain', 'the Captain\'s entrance plays on the way in');
    sim.until(() => !storyCutscene.active, 6);
    win('gb-boss');
    const r = storyRun.run;
    expect.ok(r.done && r.result && r.damage >= 30, `the clock stops at the last zone (damage ${r.damage})`);
    const counted = r.damage; Game.player.hp -= 10; sim.step(2);
    expect.ok(r.damage === counted, 'a blow after the last zone falls is not counted');
    expect.ok(sim.until(() => storyResult.open, R.resultDelay + 1) >= 0, 'the result shows after a beat');
    const shown = document.querySelector('#storyResult').innerText;
    expect.ok(shown.includes(storyClock(r.result.time)) && shown.includes(String(Math.round(r.result.damage))) && /^[SABCD]$/.test(document.querySelector('#storyResult .rank').textContent),
      `it shows the time, the damage and the rank ("${shown.replace(/\n/g, ' | ')}")`);
    const t = r.time; sim.seconds(1);
    expect.ok(storyResult.open && r.time === t, 'it holds the world and the clock');
    expect.ok(storyRun.doors.length === 2 && storyRun.doors.every(d => d.panel.material.color.getHex() !== 0xffd9a0), 'the doors stand shut under it');
    Game.pause(false);
    const paused = Game.mode;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true }));
    expect.ok(storyResult.open && !storyRun.run.resultSeen, `pause over it keeps its own keys: Enter goes to the menu, the result stays (${paused} -> ${Game.mode}, open ${storyResult.open}, seen ${storyRun.run.resultSeen})`);
    if (Game.mode !== 'play') Game.resume();
    expect.ok(hud.root.classList.contains('hidden'), 'and the HUD stays hidden under it');
    document.querySelector('#storyResult .ui-primary').click();   // a click or a tap
    expect.ok(!storyResult.open && r.resultSeen, 'Continue closes it');
    expect.ok(storyRun.doors.every(d => d.panel.material.color.getHex() === 0xffd9a0) && storyRun.doors[0].name === 'Bell Warden', 'the doors open, named for the next boss');
    storyRun.quit(); storyRun.resume();
    expect.ok(storyRun.run.resultSeen && storyRun.doors.every(d => d.panel.material.color.getHex() === 0xffd9a0) && !storyResult.open, 'Continue after the result: the doors stand open, no result again');
    // (pass 481, linear Story) the way on is the level's next island, its first door: it loads on its own, no walk to the door
    const door = A.ALL_LEVELS.find(l => l.id === R.first).story.doors[0];
    expect.ok(sim.until(() => Game.level.id === door.to, 3) >= 0, `the way on loads ${door.to} with no walk to the door`);
    expect.ok(storyRun.active() && storyRun.data.level === door.to && storyRun.data.best[R.first], 'as a Story run, saved, the last level\'s best kept');
    expect.ok(storyRun.run.time === 0 && !storyRun.run.done, 'its own clock from zero');
  }));

  // (pass 481, linear Story) the boss falls: the next island starts preloading at once; the result, then the way on loads it
  // straight away, the chart never opens and the player never walks to a door.
  test('Story frame: a boss kill preloads the next island; the way on loads it at once, no chart, no walk back', () => aside(() => {
    const next = A.ALL_LEVELS.find(l => l.id === R.first).story.doors[0].to;
    start();
    for (const id of ['gb-pair', 'gb-group']) win(id);
    sim.place(84, 0); sim.step(2);
    sim.until(() => !storyCutscene.active, 6);
    expect.ok(storyRun.preload === null, 'nothing preloads while the boss stands');
    win('gb-boss');
    expect.ok(storyRun.preload && storyRun.preload.id === next && storyRun.preload.state !== 'used', `the boss's fall starts the next island preloading (${JSON.stringify(storyRun.preload)})`);
    expect.ok(sim.until(() => storyRun.preload.state === 'ready', 5) >= 0, 'the preload runs its chunks to ready');
    let chart = false;
    expect.ok(sim.until(() => { if (storyChart.open) chart = true; return storyResult.open; }, R.resultDelay + 2) >= 0, 'the result shows after a beat');
    expect.ok(!chart, 'no island chart opens under the result');
    document.querySelector('#storyResult .ui-primary').click();
    expect.ok(sim.until(() => { if (storyChart.open) chart = true; return Game.level.id === next; }, 8) >= 0, `the way on loads ${next} by itself`);
    expect.ok(!chart && !storyChart.open, 'the chart never opened: no island choice, no walk back to the helm or doors');
    expect.ok(storyRun.preload.state === 'used' && storyRun.active() && storyRun.data.level === next, 'the preloaded island is the one that loaded');
  }));

  test('Story frame: Continue rebuilds the last checkpoint', () => aside(() => {
    start();
    win('gb-pair'); light('gb-pair');
    sim.seconds(2);
    const { time, damage } = storyRun.run;
    storyRun.quit();
    expect.ok(!storyRun.active() && Game.mode === 'menu', 'Quit to title saves and leaves');
    storyRun.open(Game, 'tests');
    expect.ok(Game.menuItems.map(i => i.name).join(',') === 'Continue,New game,With friends,Back' && /Last lantern/.test(Game.menuItems[0].desc), `the menu: ${Game.menuItems.map(i => i.name)}`);
    storyRun.resume();
    const cp = lanternOf('gb-pair').spawn, p = Game.player;
    expect.ok(storyRun.active() && !storyCutscene.active, 'back in the level, no opening again');
    expect.near(Math.hypot(p.x - cp.x, p.z - cp.z), 0, 0.2, 'at the lantern');
    expect.ok(zone('gb-pair').gate.open && !zone('gb-pair').actors.length && lanternOf('gb-pair').lit && p.hp === p.maxHp, 'its gate open, its foes gone, its lantern lit, health full');
    expect.ok(Math.abs(storyRun.run.time - time) < 0.05 && storyRun.run.damage === damage, 'the clock and the damage carried');
    // (pass 409) a save from before the lanterns (version 2: its checkpoint a zone id, no `lit`) carries on at that lantern
    storyRun.quit();
    { const d = JSON.parse(localStorage.getItem(R.saveKey)); d.v = 2; delete d.lit; localStorage.setItem(R.saveKey, JSON.stringify(d)); }
    storyRun.load();
    expect.ok(storyRun.status === 'ok' && storyRun.data.v === R.saveVersion && storyRun.data.lit.join() === 'gb-pair' && storyRun.data.checkpoint === 'gb-pair',
      `a version 2 save loads, its checkpoint its lantern lit (${storyRun.status}, ${storyRun.data && storyRun.data.lit})`);
    storyRun.open(Game, 'tests');
    Game.menuItems.find(i => i.name === 'New game').go();
    expect.ok(Game.screen === 'storyRunConfirm', 'New game asks before replacing the save');
  }));

  // (pass 270) A zone won past the last checkpoint comes back the same way on a reload as on a death: its fighters at
  // their posts again (before, a reload kept it won from the save while a death brought it back). (pass 409) Its lantern
  // left unlit.
  test('Story frame: a room won without a checkpoint comes back on a reload as on a death', () => {
    {
      aside(() => {
        start();
        win('gb-pair'); light('gb-pair'); win('gb-group');
        expect.ok(storyRun.run.checkpoint === 'gb-pair' && zone('gb-group').gate.open, 'the second room won, its gate open, no checkpoint there');
        storyRun.save();
        expect.ok(JSON.stringify(storyRun.data.zones) === '["gb-pair"]', `the save keeps the zones won as of the checkpoint (${JSON.stringify(storyRun.data.zones)})`);
        die();
        const back = () => zone('gb-group').actors.filter(a => a.alive()).length;
        const afterDeath = back();
        const openAfterDeath = zone('gb-group').gate.open;
        storyRun.quit(); storyRun.resume();
        expect.ok(afterDeath === 3 && back() === 3, `its three fighters back after a death (${afterDeath}) and after a reload (${back()})`);
        expect.ok(openAfterDeath && zone('gb-group').gate.open, `its gate open after both (death ${openAfterDeath}, reload ${zone('gb-group').gate.open})`);
        expect.ok(zone('gb-pair').gate.open && !zone('gb-pair').actors.some(a => a.alive()), 'the room with the checkpoint stays won');
      });
    }
  });

  // (pass 455, STORY.md "How it is told") every scene skippable; a first viewing only on a deliberate skip, so a strike, dodge
  // or jump pressed as it starts never eats it
  test('Story frame: a cutscene holds the world, a first viewing skips only on a deliberate skip, and hands control back at once', () => aside(() => {
    storyRun.newGame();
    const p = Game.player, x0 = p.x, len = storyCutscene.length(A.ALL_LEVELS.find(l => l.id === R.first).story.cutscenes[0]);
    sim.move(1, 0); sim.step(30);
    expect.ok(storyCutscene.active && Math.abs(p.x - x0) < 1e-6, 'the player does not move while it plays');
    for (const a of ['light', 'roll', 'jump']) { sim.press(a); sim.step(1); }
    for (const code of ['Space', 'KeyJ']) {   // a real press, let go (a held key stays held through scenes since 1cdc1331)
      window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true, cancelable: true }));
    }
    expect.ok(storyCutscene.active, 'a first viewing does not skip on a strike, a dodge or a jump');
    expect.ok(document.querySelector('#storyCut').classList.contains('on') && getComputedStyle(document.querySelector('#storyCut .skip')).display !== 'none', 'bars up, the skip cap shown');
    const steps = sim.until(() => !storyCutscene.active, len + 2) + 3;
    expect.near(steps * CONFIG.step, len - 30 * CONFIG.step, 0.1, 'it lasts its shots');
    sim.step(10);
    expect.above(p.x - x0, 0.1, 'control is back at once: it walks in the next steps');
    sim.move(null);
    expect.ok(storyCutscene.seen('gb-opening'), 'watched to the end: seen');
    storyRun.newGame();
    expect.ok(storyCutscene.active && storyCutscene.seenBefore && getComputedStyle(document.querySelector('#storyCut .skip')).display !== 'none', 'the next time it shows the skip cap');
    sim.press('light'); sim.step(1);
    expect.ok(!storyCutscene.active, 'seen before: a strike skips it');
    storyRun.newGame(); storyCutscene.forget(); storyRun.newGame();
    expect.ok(storyCutscene.active && !storyCutscene.seenBefore, 'forgotten: a first viewing again');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true, cancelable: true }));
    expect.ok(!storyCutscene.active && Game.mode === 'play', 'Enter skips even a first viewing, and opens no pause');
    storyRun.newGame();
    sim.press('interact'); sim.step(1);
    expect.ok(storyCutscene.active, 'an interact tapped as a first viewing starts (the F that lit a lantern, twice) plays on');
    sim.step(Math.ceil(CONFIG.storyRun.skipBeat / CONFIG.step) + 1);
    sim.press('interact'); sim.step(1);
    expect.ok(!storyCutscene.active, "after a beat the interact key skips it (a pad's skip)");
    storyRun.newGame();
    document.querySelector('#storyCut .skip').click();
    expect.ok(!storyCutscene.active, 'a click or a tap on Skip ends it too');
  }));
  // (pass 454, docs/combat-freeflow.md "Batman parity": Arkham's movement) Run into low cover: he vaults it; run into a
  // ledge with a floor on it: he climbs it; a wall too high: neither; walk off the ledge: he drops and runs on.
  // No key of their own. Built on open ground by the spawn, taken away after.
  test('Story frame: running into low cover vaults it, into a ledge climbs it, off it drops; a high wall stops him', () => aside(() => {
    start();
    const p = Game.player, x = p.x + 0.5, z = p.z, y = p.y, S = world.solids, R = world.regions, added = [], kinds = [];
    const seen = d => kinds.push(d.kind); events.on('climb', seen);
    const solid = (x0, x1, h) => { const o = { x0, x1, z0: z - 2, z1: z + 2, y0: y, y1: y + h, kind: 'wall' }; S.push(o); added.push([S, o]); return o; };
    const go = (secs) => { sim.place(x, z, y + 0.1); p.yaw = Math.PI / 2; sim.move(1, 0); sim.seconds(secs); sim.move(null); };
    try {
      expect.ok([1, 2, 3, 4, 6].every(d => Math.abs(world.groundAt(x + d, z, y) - y) < 0.05) && !S.some(s => s.x1 > x && s.x0 < x + 7 && s.z1 > z - 2.5 && s.z0 < z + 2.5 && s.y1 > y + 0.4), 'open flat ground ahead of the spawn to build on');
      const wall = solid(x + 1.5, x + 1.8, 0.95);
      go(1.6);
      expect.ok(kinds[0] === 'vault' && p.x > x + 1.8 + p.radius && Math.abs(p.y - y) < 0.1, `waist-high cover: vaulted over (${kinds[0]}, at ${(p.x - x).toFixed(2)} m)`);
      wall.y1 = y + 3; kinds.length = 0;
      go(1.2);
      expect.ok(!kinds.length && p.x < x + 1.5, 'a wall above his head: no move, he stays this side');
      S.splice(S.indexOf(wall), 1);
      const top = y + 1.7, ledge = { rect: [x + 1.5, x + 4, z - 2, z + 2], floorAt: () => top, open: true, pits: [] };
      R.push(ledge); added.push([R, ledge]); solid(x + 1.5, x + 4, 1.7);
      kinds.length = 0; sim.place(x, z, y + 0.1); p.yaw = Math.PI / 2; sim.move(1, 0); sim.until(() => kinds.length && p.state !== PS.CLIMB, 3); sim.move(null); sim.step(5);
      expect.ok(kinds[0] === 'climb' && Math.abs(p.y - top) < 0.1 && p.x > x + 1.5, `a ledge at chest height with a floor on it: climbed onto (${kinds[0]}, y ${(p.y - y).toFixed(2)} m)`);
      sim.move(1, 0); sim.until(() => !p.grounded, 3); sim.until(() => p.grounded, 3); sim.step(2); sim.move(null);
      expect.ok(Math.abs(p.y - y) < 0.1 && p.in('free'), 'walked off its far edge: he drops to the floor and runs on');
    } finally {
      const hs = events.handlers.climb; if (hs) hs.splice(hs.indexOf(seen), 1);
      for (const [arr, o] of added) { const i = arr.indexOf(o); if (i >= 0) arr.splice(i, 1); }
    }
  }));
  // Aleix (2026-12-05): "Maintaining a movement key, showing the cutscene, then resuming, the key should still move the
  // character." A key or a pad's stick held through a scene, and through the pause menu, moves him the moment play is back.
  test('Story frame: a movement key or stick held through a scene or a pause moves the player at once, no re-press', () => aside(() => {
    const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
    const W = ACTIONS.up[0], p = () => Game.player;
    const moved = (label, fn) => { const x = p().x, z = p().z; fn(); sim.step(20); expect.above(Math.hypot(p().x - x, p().z - z), 0.2, label); };
    sim.keyMoves(() => {
      storyRun.newGame();
      key('keydown', W);
      sim.until(() => !storyCutscene.active, 10);
      moved('keyboard: W held through the scene walks at once', () => {});
      Game.pause(false); expect.ok(Game.mode === 'pause', 'the pause menu opens');
      moved('keyboard: W held through the pause walks the moment Resume is pressed', () => Game.resume());
      key('keyup', W);
    });
    // The pad: a fake pad with the left stick pushed, read by the real poll each step.
    const pad = { index: 0, connected: true, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, -1, 0, 0] };
    navigator.getGamepads = () => [pad]; gamepad.neutralRequired = false;
    const poll = () => sim.padPoll();
    try {
      sim.keyMoves(() => {
        storyCutscene.forget(); storyRun.newGame();
        poll();
        while (storyCutscene.active && sim.until(() => !storyCutscene.active, 0.1) < 0) poll();
        moved('pad: the stick held through the scene walks at once', () => { for (let i = 0; i < 3; i++) { poll(); sim.step(); } });
        Game.pause(false);
        moved('pad: the stick held through the pause walks the moment Resume is pressed', () => { Game.resume(); for (let i = 0; i < 3; i++) { poll(); sim.step(); } });
      });
    } finally { delete navigator.getGamepads; gamepad.release(); }
  }));
  // Aleix (2026-12-05): "All camera transitions should move from the player, smoothly, and return to the player, smoothly."
  // Every scene of every Story level, played from the play camera: its first frame is the play camera, it never moves
  // faster than a glide on the way out of play or back in, and the play camera that follows starts where it left off.
  test('Story frame: no scene starts or ends on a cut; the camera glides from the player and back', () => aside(() => {
    const c = Game.cam, P = new THREE.Vector3(), Q = new THREE.Vector3(), cap = 3, turnCap = 6;   // m and degrees per 1/60 s step: a cut jumps further
    const aim = (pos, look) => new THREE.Vector3().subVectors(look, pos).normalize(), turn = (a, b) => THREE.MathUtils.radToDeg(a.angleTo(b));
    for (const L of A.ALL_LEVELS.filter(l => l.story && (l.story.cutscenes || []).length)) {
      Game.startLevel(L.id); sim.begin();
      for (const cut of L.story.cutscenes) {
        storyCutscene.stop();
        if (cut.trigger) {   // where it plays: the player stepping into its trigger
          const t = cut.trigger, r = isPoly(t) ? areaBounds(t) : Array.isArray(t[0]) ? t[0] : t, x = (r[0] + r[1]) / 2, z = (r[2] + r[3]) / 2;
          const fy = world.floorY(x, z, 60);   // (pass 447) a trigger above 60 m (Starspire's gallery): the floor there
          sim.place(x, z, Number.isFinite(fy) ? fy : world.floorY(x, z));
        } else if (cut.lantern) {   // (pass 409) where it plays: at its lantern, lit
          const b = world.bonfires.find(q => q.lantern && q.id === cut.lantern);
          sim.place(b.spawn.x, b.spawn.z, world.floorY(b.spawn.x, b.spawn.z, b.y + 2)); Game.player.yaw = b.spawn.yaw; Game.cam.yaw = b.spawn.yaw;
        } else if (cut.at === 'end' && cut.shots[0].around) {   // (pass 384) where it plays: by the boss it opens on, as he falls
          const zn = Game.zones.find(q => q.id === cut.shots[0].around), h = zn && zn.actors[0] && zn.actors[0].home;
          if (h) sim.place(h.x + 3, h.z, world.floorY(h.x + 3, h.z, (h.y || 0) + 2));
        }
        Game.updateCamera(0, true); P.copy(c.pos); Q.copy(c.look);
        storyCutscene.play(cut);
        expect.ok(c.pos.distanceTo(P) < 0.05 && c.look.distanceTo(Q) < 0.05, `${L.id} ${cut.id}: opens on the play camera (${c.pos.distanceTo(P).toFixed(2)} m)`);
        let worst = 0, where = '', shot = 0, n = 0;
        for (; n < 60 * 120; n++) {
          P.copy(c.pos); Q.copy(c.look);
          const on = storyCutscene.step(CONFIG.step);
          const d = Math.max(c.pos.distanceTo(P), turn(aim(P, Q), aim(c.pos, c.look)) * cap / turnCap);   // where it stands and where it looks (in degrees, scaled to the cap)
          if ((storyCutscene.shot === shot || !on) && d > worst) { worst = d; where = (storyCutscene.gliding ? "the glide back" : `shot ${shot} at ${storyCutscene.shotTime.toFixed(2)} s`) + ` [step ${n}, moved ${c.pos.distanceTo(P).toFixed(2)} m, now shot ${storyCutscene.shot}]`; }
          shot = storyCutscene.shot;   // a cut between two of its own shots is the scene's own (not into or out of play)
          if (!on) break;
        }
        P.copy(c.pos); Q.copy(c.look); Game.updateCamera(CONFIG.step, false);
        const after = Math.max(c.pos.distanceTo(P), turn(aim(P, Q), aim(c.pos, c.look)) * cap / turnCap);
        expect.ok(!storyCutscene.active && worst < cap && after < 0.5, `${L.id} ${cut.id}: no jump on the way in or back (fastest ${worst.toFixed(2)} of ${cap} a step in ${where}; ${after.toFixed(2)} into play; metres, or degrees / 2)`);
      }
    }
  }));
})();

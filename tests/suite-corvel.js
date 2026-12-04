'use strict';
// ============================================================================
// Corvel, burning: the Pillager Captain's level (PLAN S4, js/levels/corvel.js), as a Story run
// ============================================================================
// Loaded after tests/suite-story-run.js (only with #dev): `await __arena.tests.run('Corvel')`. Each test keeps the
// player's own Story save and seen cutscenes and puts them back after. Fights are settled by script; the arena kit's
// mechanics in the town's raised streets (`y`, a zone's own shift), the cutscenes, the result and the doors are real.
// (pass 264) Corvel was redrawn whole on its own ground (a horseshoe bay): every place, point and zone id below is its new one.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const R = CONFIG.storyRun, keys = [R.saveKey, R.seenKey], STEP = CONFIG.step;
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
  // A new game, its opening watched to the end.
  function start() {
    storyRun.begin('corvel');   // the Story's first island, after level 0 (js/levels/gull-rock.js)
    expect.ok(storyRun.active() && Game.level.id === 'corvel', 'Corvel starts as a Story run');
    sim.until(() => !storyCutscene.active, 10);
    Game.worldWaiting = false;
  }
  // Every fighter of a zone down, from inside it, and its gate open.
  function win(id) {
    const z = zone(id), c = isPoly(z.trigger) ? areaBounds(z.trigger) : Array.isArray(z.trigger[0]) ? z.trigger[0] : z.trigger, y = z.actors.length ? z.actors[0].home.y : undefined;
    sim.place((c[0] + c[1]) / 2, (c[2] + c[3]) / 2, y);
    sim.until(() => !storyCutscene.active, 6);
    for (const a of z.actors) { a.hp = 0; a.die(); }
    expect.ok(sim.until(() => z.gate.open, 3) >= 0, `zone ${id}: its gate opens once its fighters are down`);
  }
  const die = () => { const p = Game.player; p.hp = 0; p.setState(PS.DEAD); Game.onPlayerDeath(); sim.seconds(CONFIG.death.respawnDelay + 0.2); };
  const hazard = id => (world.hazards || []).some(h => h.id === id);
  // Keep the zone's foes out of the way while a mechanic is checked.
  const park = id => { for (const a of zone(id).actors) { a.x = a.px = a.home.x; a.z = a.pz = a.home.z; a.vx = a.vz = 0; } };
  // Seconds of play with the player kept alive (the foes fight on; only the mechanic is checked).
  const live = (s, each = () => {}) => { for (let i = 0; i < Math.round(s / STEP); i++) { each(); Game.player.hp = Game.player.maxHp; Game.update(STEP); } };

  test('Corvel: it opens on the Captain in look C, the crew in its streets', () => aside(() => {
    storyRun.begin('corvel');
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-opening', 'the opening plays: he sees you');
    expect.ok(Game.level.atmosphere.background === 0x8ec4f0 && Game.level.bonfires.length === 0, 'a noon sky (look C), no bonfires');
    const ids = Game.enemies.map(e => e.def.id), n = id => ids.filter(i => i === id).length;
    expect.ok(n('torchboy') >= 12 && n('pillagerBrute') === 2 && n('roofRat') >= 3 && n('pillagerCaptain') === 1,
      `his crew holds the town (${n('torchboy')} Torchboys, ${n('pillagerBrute')} Brutes, ${n('roofRat')} Roof Rats) and he waits on the wharf`);
    const cap = Game.enemies.find(e => e.def.id === 'pillagerCaptain'), wharf = L().rooms.find(r => r.id === 'wharf'), on = (b, r) => inPoly(turnedCorners(r.rect, r.turn), b.x, b.z);
    expect.ok(on(cap.home, wharf) && cap.home.y === 3 && wharf.open, `the Captain fights out in the open, on the wharf by the water (${cap.home.x.toFixed(1)}, ${cap.home.z.toFixed(1)})`);
    // Aleix: "don't spam them randomly": no three foes of a zone standing in a line, each on its own reason.
    for (const g of L().gated) {
      const s = g.enemies.map(m => m.spawn);
      const line = s.some((a, i) => s.some((b, j) => j > i && s.some((c, k) => k > j && Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) < 4)));
      expect.ok(!line && typeof g.why === 'string', `zone ${g.id}: its foes placed for a reason, not in a row (${g.why})`);
    }
    expect.ok(!ids.some(i => ['hollow', 'lancer', 'duelist', 'warden', 'knight', 'bowman'].includes(i)), 'none of the old Story\'s foes');
    // Aleix: "On checkpoint before the boss always, and only another one in the middle of the level" (pass 264).
    const cps = L().gated.filter(g => g.checkpoint).map(g => g.id);
    expect.ok(Game.zones.length === 9 && cps.join() === 'cv-ambush,cv-cutting', `nine fights, two checkpoints: mid-level and right before him (${cps.join(', ')})`);
    sim.until(() => !storyCutscene.active, 10);
    expect.ok(Math.hypot(Game.player.x - L().start.x, Game.player.z - L().start.z) < 3 && Game.player.y < 0.5, 'control back at the slip where you land');
    const shape = r => JSON.stringify(r.outline || r.rect);
    expect.ok(!L().rooms.some(r => LEVEL_3.rooms.some(o => shape(o) === shape(r))) && !L().houses.some(h => LEVEL_3.houses.some(o => o.rect.join() === h.rect.join())),
      'none of the Burning Town\'s rooms or houses (Aleix: "just a reskin of the other level")');
    sim.step(2);   // (pass 252) he waits on his own burning ship until his entrance: seen there, never acting
    const ship = L().harbour.ships.find(s => s.id === 'captains');
    expect.ok(cap.offstage && !cap.asleep && Math.hypot(cap.x - ship.at[0], cap.z - ship.at[1]) < 6 && cap.y < 3,
      `after the opening he waits on his burning ship, off the wharf (${cap.x.toFixed(1)}, ${cap.y.toFixed(1)}, ${cap.z.toFixed(1)})`);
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
  test('Corvel: a barrel kicked up the quay strikes a Torchboy; one on the well square\'s floor stays on it', () => aside(() => {
    start();
    const k = world.kit, b = k.props.find(q => q.def.id === 'quay-1'), e = zone('cv-quay').actors[0], p = Game.player, hp = e.hp;
    for (let i = 0; i < 120 && !(b.gone > 0); i++) {
      e.x = e.px = 46; e.z = e.pz = -31; e.vx = e.vz = 0;
      if (!Math.hypot(b.vx, b.vz)) { p.x = p.px = 46; p.z = p.pz = -37.8; }
      p.hp = p.maxHp;
      Game.update(STEP);
    }
    expect.ok(b.gone > 0 && hp - e.hp > 0, `the kicked barrel strikes him (${(hp - e.hp).toFixed(0)})`);
    win('cv-quay'); win('cv-market'); win('cv-rope'); win('cv-ambush');
    const f = k.props.find(q => q.def.id === 'well-1');
    sim.place(34, 82, 8); park('cv-well');
    let flew = false;
    for (let i = 0; i < 120; i++) { if (!Math.hypot(f.vx, f.vz) && !flew) { p.x = p.px = f.x + 0.8; p.z = p.pz = f.z; } p.hp = p.maxHp; flew = flew || Math.hypot(f.vx, f.vz) > 1; park('cv-well'); Game.update(STEP); }
    expect.ok(flew && f.y === 8, `a body on the well square's floor kicks its barrel (y ${f.y})`);
    expect.ok(inPoly(L().rooms.find(r => r.id === 'well-square').outline, f.x, f.z), `and it stays inside the square (${f.x.toFixed(1)}, ${f.z.toFixed(1)})`);
    const low = k.props.find(q => q.def.id === 'quay-2'); low.vx = low.vz = 0; low.gone = 0; low.x = 51; low.z = -38.4;
    sim.place(51, -39.2); p.y = p.py = 8;   // a body far above it passes over
    Game.update(STEP);
    expect.ok(!Math.hypot(low.vx, low.vz), 'a body 8 m above a barrel does not kick it');
  }));

  test('Corvel: the market burns 12 s after you walk in, and stays burnt after a death past it', () => aside(() => {
    start();
    win('cv-quay');
    sim.place(70, 8); park('cv-market');
    const hold = () => park('cv-market');
    live(11, hold); expect.ok(!hazard('market-east') && world.kit.starts.length === 0, 'not yet at 11 s');
    live(1.2, hold); expect.ok(world.kit.starts.length === 1 && !hazard('market-east'), `at 12 s it warns (${world.kit.starts.length})`);
    live(3, hold); expect.ok(hazard('market-east'), 'then the east end burns for good');
    const p = Game.player; sim.place(92, 10); const hp = p.hp; sim.seconds(0.5);
    expect.ok(p.hp < hp, `it burns the player (${(hp - p.hp).toFixed(0)})`);
    win('cv-market'); win('cv-rope');
    die();
    Game.worldWaiting = false;   // the world waits for the player's first move after a respawn
    sim.step(2);
    expect.ok(hazard('market-east') && world.kit.starts.length === 1, `a death later: the won market stays burnt, no warning again (${world.kit.starts.length})`);
  }));

  test('Corvel: each arena\'s camera fits its fight: back over the market, close in the alley, normal once it is won', () => aside(() => {
    start();
    win('cv-quay');
    const c = Game.cam;
    sim.place(70, 8); park('cv-market'); live(3, () => park('cv-market'));
    expect.ok(Math.abs(c.fit - 1.2) < 0.05, `the market pulls the camera back (${c.fit.toFixed(2)})`);
    win('cv-market'); win('cv-rope');
    sim.place(37, 50, 4); park('cv-ambush'); sim.until(() => !storyCutscene.active, 6); live(3, () => park('cv-ambush'));
    expect.ok(Math.abs(c.fit - 0.85) < 0.05, `the alley brings it in (${c.fit.toFixed(2)})`);
    win('cv-ambush'); live(4);
    expect.ok(Math.abs(c.fit - 1) < 0.05, `won, it eases back to the player's own (${c.fit.toFixed(2)})`);
  }));

  test('Corvel: the washing line carries across the well square, on its floor', () => aside(() => {
    start();
    for (const id of ['cv-quay', 'cv-market', 'cv-rope', 'cv-ambush']) win(id);
    const p = Game.player, r = L().ropes[0];
    sim.place(r.from[0], r.from[1], 8); park('cv-well');
    sim.step(3);
    expect.ok(arenaKit.riding(world, p) && p.y > 8 + 3, `the player rides the line above the square (y ${p.y.toFixed(2)})`);
    sim.until(() => !arenaKit.riding(world, p), 6);
    expect.ok(Math.hypot(p.x - r.to[0], p.z - r.to[1]) < 2.5, `and lets go at its far end (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  }));

  test('Corvel: the ambush plays on the way into the alley, a Brute in the cooper\'s yard behind', () => aside(() => {
    start();
    for (const id of ['cv-quay', 'cv-market', 'cv-rope']) win(id);
    // (pass 274) the cue plays where the alley opens on the cooper's yard (js/levels/corvel.js AMBUSH_CUE)
    sim.place(37.5, 55, 4);
    sim.step(2);
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-ambush', 'the ambush scene plays');
    sim.until(() => !storyCutscene.active, 5);
    const brute = zone('cv-ambush').actors.find(a => a.def.id === 'pillagerBrute');
    sim.seconds(1.5);
    expect.ok(brute && brute.alive() && !brute.in('unaware'), 'the Brute is up and coming');
  }));

  test('Corvel: in the cutting on the way down, his rearguard springs off both outcrops onto the road', () => aside(() => {
    start();
    for (const id of ['cv-quay', 'cv-market', 'cv-rope', 'cv-ambush', 'cv-well', 'cv-church', 'cv-loot']) win(id);
    const z = zone('cv-cutting'), a = -1.62, A = d => [139 + Math.cos(a) * d, 78.5 + Math.sin(a) * d];
    expect.ok(z.actors.length === 3 && z.actors.every(e => e.state === ES.LURK && e.y > 15) && new Set(z.actors.map(e => e.x > 138)).size === 2,
      'crouched up on both outcrops');
    sim.place(...A(17), 12);
    sim.move(Math.cos(a), Math.sin(a)); const cue = sim.until(() => storyCutscene.id === 'cv-cutting', 4) >= 0;
    expect.ok(cue, 'the cue plays as you come down to the bend');
    sim.until(() => !storyCutscene.active, 6);
    const down = sim.until(() => { Game.player.hp = Game.player.maxHp; return z.actors.every(e => e.state !== ES.LURK && e.state !== ES.LEAP && Math.abs(e.y - 12) < 0.3); }, 5) >= 0;
    sim.move(null);
    expect.ok(down && z.actors.every(e => e.alive()), `into the bend they spring down onto the road, unhurt (${z.actors.map(e => `${e.state} ${e.y.toFixed(1)} ${e.hp}`).join(', ')})`);
  }));

  test('Corvel: at half the Captain the wharf burns; Gemini watches him fall; the result; the helm, the chart, the sail out', () => aside(() => {
    start();
    for (const id of ['cv-quay', 'cv-market', 'cv-rope', 'cv-ambush', 'cv-well', 'cv-church', 'cv-loot', 'cv-cutting']) win(id);
    expect.ok(storyRun.run.checkpoint === 'cv-cutting' && storyRun.data.checkpoint === 'cv-cutting', 'the checkpoint at the harbour stair\'s head saves');
    // The wharf is laid out square and turned onto the harbour stair's foot (js/levels/corvel.js WF): a square-layout
    // point (stair foot x 206) to where it is now, off the east arm's tip since pass 264.
    const WF = (x, z) => { const a = -1.65, dx = x - 206, dz = z - 62; return [143.805 + dx * Math.cos(a) - dz * Math.sin(a), 17.743 + dx * Math.sin(a) + dz * Math.cos(a)]; };
    const SA = -1.57, stair = d => [143.787 + Math.cos(SA) * d, 39.743 + Math.sin(SA) * d];   // along the harbour stair from its head
    // Down the harbour stair: a floor all the way to the wharf.
    for (const [x, z, y] of [[...stair(2), 11.18], [...stair(12), 7.09], [...WF(208, 62), 3], [...WF(228, 44), 3]])
      expect.ok(Math.abs(world.floorY(x, z, y + 1) - y) < 1.2, `a floor at (${x}, ${z}): ${world.floorY(x, z, y + 1)}`);
    sim.place(...stair(10), 8);
    sim.move(Math.cos(SA), Math.sin(SA)); const walked = sim.until(() => storyCutscene.active, 8) >= 0; sim.move(null);
    expect.ok(walked && storyCutscene.active && storyCutscene.id === 'cv-captain', `his entrance plays as you walk down to the foot of the harbour stair (${Game.player.x.toFixed(1)})`);
    const cap0 = Game.enemies.find(e => e.def.id === 'pillagerCaptain'), seen = { air: false };
    sim.until(() => { if (cap0.state === ES.LEAP && cap0.y > 6) seen.air = true; return !storyCutscene.active; }, 12);
    const wharf = L().rooms.find(r => r.id === 'wharf');
    expect.ok(seen.air && !cap0.offstage && inPoly(turnedCorners(wharf.rect, wharf.turn), cap0.x, cap0.z) && Math.abs(cap0.y - 3) < 0.1 && cap0.state === ES.IDLE,
      `he leaps from his ship onto the wharf and stands there to fight (${cap0.x.toFixed(1)}, ${cap0.y.toFixed(1)}, ${cap0.z.toFixed(1)})`);
    const onto = sim.until(() => { const p = Game.player; p.hp = p.maxHp; const [tx, tz] = WF(216, 60); sim.move(tx - p.x, tz - p.z); return Math.hypot(tx - p.x, tz - p.z) < 0.5; }, 4) >= 0; sim.move(null);
    expect.ok(onto && Math.abs(Game.player.y - 3) < 0.2, `and on onto the wharf's quay (${Game.player.x.toFixed(1)}, ${Game.player.y.toFixed(2)}, ${Game.player.z.toFixed(1)})`);
    const cap = Game.enemies.find(e => e.def.id === 'pillagerCaptain'), shifted = () => world.kit.starts.length;
    const was = shifted();   // the market's and the tower's (both zones won), or the tower's comes on the next step
    sim.place(...WF(216, 50), 3);   // (pass 270) on the quay, clear of its parapet
    for (let i = 0; i < 600 && arenaKit.bossHealth(Game.enemies) > 0.45; i++) { if (cap.state !== ES.PHASE) cap.hp = Math.max(1, cap.hp - cap.def.hp * 0.02); Game.player.hp = Game.player.maxHp; Game.update(STEP); }
    live(3);
    expect.ok(shifted() === 3 && hazard('wharf-middle'), `at half his health the middle of the wharf burns (${arenaKit.bossHealth(Game.enemies).toFixed(2)}, shifts ${was} -> ${shifted()})`);
    win('cv-captain');
    expect.ok(sim.until(() => storyCutscene.active, R.resultDelay + 1) >= 0 && storyCutscene.id === 'cv-gemini', 'when he falls, Gemini\'s scene plays');
    expect.ok(Game.enemies.some(e => e.def.id === 'vesper' && e.figure), 'and she stands in the gate');
    sim.until(() => !storyCutscene.active, 12);
    expect.ok(!Game.enemies.some(e => e.figure), 'gone when it ends');
    const end = L().story.cutscenes.find(c => c.id === 'cv-gemini').then, P = Game.player;
    expect.ok(Math.hypot(P.x - end.at[0], P.z - end.at[1]) < 0.3 && storyGoal.shown, `(pass 283) it leaves you at the gangway's foot, its glow lit (${P.x.toFixed(1)}, ${P.z.toFixed(1)})`);
    expect.ok(sim.until(() => storyResult.open, 2) >= 0, 'then the result');
    document.querySelector('#storyResult .ui-primary').click();
    // Across the wharf, up the gangway: the ship's deck is walkable all the way to her helm.
    const H = L().story.helm;
    for (const [x, z, y] of [[...WF(222, 61), 3], [...WF(222, 65.5), 3], [...WF(222, 69), 3]])
      expect.ok(Math.abs(world.floorY(x, z, y + 1) - y) < 1.2, `a floor at (${x}, ${z}): ${world.floorY(x, z, y + 1)}`);
    expect.ok(!storyChart.open, 'no chart before the helm');
    sim.place(H.at[0], H.at[1], 3); sim.step(2);
    expect.ok(storyChart.open && storyRun.holding(), 'at the helm the chart opens and the world holds');
    expect.ok(storyChart.text.includes('Mosshorn') && storyChart.text.includes('Hook Rock') && storyChart.text.includes('Hushfall'), `the islands in reach: ${storyChart.text.replace(/\s+/g, ' ')}`);
    document.querySelector('#storyChart .back').click();
    sim.step(5);
    expect.ok(!storyChart.open, 'Not yet closes it, and it stays closed while the player stands at the helm');
    sim.place(H.at[0] + 6, H.at[1], 3); sim.step(2); sim.place(H.at[0], H.at[1], 3); sim.step(2);
    expect.ok(storyChart.open, 'stepping off the helm and back on opens it again');
    storyChart.choose(2);
    const x0 = Game.player.x, z0 = Game.player.z;
    document.querySelector('#storyChart .sail').click();
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-sail', 'Set sail plays the sail out');
    sim.seconds(2.5);
    expect.ok(storyRun.sail && storyRun.sail.offset > 1 && Math.hypot(Game.player.x - x0, Game.player.z - z0) > 1, `she pulls away with the player aboard (offset ${storyRun.sail && storyRun.sail.offset.toFixed(1)}, z ${z0.toFixed(1)} -> ${Game.player.z.toFixed(1)})`);
    expect.ok(sim.until(() => Game.level.id === 'story-bell', 12) >= 0, 'then Hushfall, the island chosen, loads');
    expect.ok(storyRun.data.best.corvel, 'Corvel\'s best is kept');
  }));
})();

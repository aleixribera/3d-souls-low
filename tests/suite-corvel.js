'use strict';
// ============================================================================
// Corvel, burning: the Pillager Captain's level (PLAN S4, js/levels/corvel.js), as a Story run
// ============================================================================
// Loaded after tests/suite-story-run.js (only with #dev): `await __arena.tests.run('Corvel')`. Each test keeps the
// player's own Story save and seen cutscenes and puts them back after. Fights are settled by script; the arena kit's
// mechanics in the town's raised streets (`y`, a zone's own shift), the cutscenes, the result and the doors are real.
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
    expect.ok(Game.zones.length === 9 && L().gated.every(g => g.checkpoint), 'nine fights, each a checkpoint');
    sim.until(() => !storyCutscene.active, 10);
    expect.ok(Game.player.x < 10 && Game.player.y < 0.5, 'control back at the lower gate');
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
  test('Corvel: a barrel kicked down the street strikes a Torchboy; one on the fountain\'s floor stays on it', () => aside(() => {
    start();
    const k = world.kit, b = k.props.find(q => q.def.id === 'street-1'), e = zone('cv-street').actors[0], p = Game.player, hp = e.hp;
    for (let i = 0; i < 120 && !(b.gone > 0); i++) {
      e.x = e.px = 37; e.z = e.pz = -2; e.vx = e.vz = 0;
      if (!Math.hypot(b.vx, b.vz)) { p.x = p.px = 29.2; p.z = p.pz = -2; }
      p.hp = p.maxHp;
      Game.update(STEP);
    }
    expect.ok(b.gone > 0 && hp - e.hp > 0, `the kicked barrel strikes him (${(hp - e.hp).toFixed(0)})`);
    win('cv-street'); win('cv-market'); win('cv-roofs'); win('cv-ambush');
    const f = k.props.find(q => q.def.id === 'fountain-1');
    sim.place(7, 52, 8); park('cv-fountain');
    let flew = false;
    for (let i = 0; i < 120; i++) { if (!Math.hypot(f.vx, f.vz) && !flew) { p.x = p.px = f.x - 0.8; p.z = p.pz = f.z; } p.hp = p.maxHp; flew = flew || Math.hypot(f.vx, f.vz) > 1; park('cv-fountain'); Game.update(STEP); }
    expect.ok(flew && f.y === 8, `a body on the fountain's floor kicks its barrel (y ${f.y})`);
    expect.ok(f.x >= 0 && f.x <= 30 && f.z >= 47 && f.z <= 71, `and it stays inside the square (${f.x.toFixed(1)}, ${f.z.toFixed(1)})`);
    const low = k.props.find(q => q.def.id === 'street-2'); low.vx = low.vz = 0; low.gone = 0; low.x = 30; low.z = 2;
    sim.place(29.2, 2); p.y = p.py = 8;   // a body far above it passes over
    Game.update(STEP);
    expect.ok(!Math.hypot(low.vx, low.vz), 'a body 8 m above a barrel does not kick it');
  }));

  test('Corvel: the market burns 12 s after you walk in, and stays burnt after a death past it', () => aside(() => {
    start();
    win('cv-street');
    sim.place(56, -6); park('cv-market');
    const hold = () => park('cv-market');
    live(11, hold); expect.ok(!hazard('market-east') && world.kit.starts.length === 0, 'not yet at 11 s');
    live(1.2, hold); expect.ok(world.kit.starts.length === 1 && !hazard('market-east'), `at 12 s it warns (${world.kit.starts.length})`);
    live(3, hold); expect.ok(hazard('market-east'), 'then the east end burns for good');
    const p = Game.player; sim.place(75, -6); const hp = p.hp; sim.seconds(0.5);
    expect.ok(p.hp < hp, `it burns the player (${(hp - p.hp).toFixed(0)})`);
    win('cv-market'); win('cv-roofs');
    die();
    Game.worldWaiting = false;   // the world waits for the player's first move after a respawn
    sim.step(2);
    expect.ok(hazard('market-east') && world.kit.starts.length === 1, `a death later: the won market stays burnt, no warning again (${world.kit.starts.length})`);
  }));

  test('Corvel: the washing line carries across the fountain square, on its floor', () => aside(() => {
    start();
    for (const id of ['cv-street', 'cv-market', 'cv-roofs', 'cv-ambush']) win(id);
    const p = Game.player, r = L().ropes[0];
    sim.place(r.from[0], r.from[1], 8); park('cv-fountain');
    sim.step(3);
    expect.ok(arenaKit.riding(world, p) && p.y > 8 + 3, `the player rides the line above the square (y ${p.y.toFixed(2)})`);
    sim.until(() => !arenaKit.riding(world, p), 6);
    expect.ok(Math.hypot(p.x - r.to[0], p.z - r.to[1]) < 2.5, `and lets go at its far end (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  }));

  test('Corvel: the ambush plays on the way into the alley, a Brute in the yard behind', () => aside(() => {
    start();
    for (const id of ['cv-street', 'cv-market', 'cv-roofs']) win(id);
    sim.place(21, 25, 4);
    sim.step(2);
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-ambush', 'the ambush scene plays');
    sim.until(() => !storyCutscene.active, 5);
    const brute = zone('cv-ambush').actors.find(a => a.def.id === 'pillagerBrute');
    sim.seconds(1.5);
    expect.ok(brute && brute.alive() && !brute.in('unaware'), 'the Brute is up and coming');
  }));

  test('Corvel: in the cutting on the way down, his rearguard springs off both outcrops onto the road', () => aside(() => {
    start();
    for (const id of ['cv-street', 'cv-market', 'cv-roofs', 'cv-ambush', 'cv-fountain', 'cv-church', 'cv-loot']) win(id);
    const z = zone('cv-cutting'), a = -0.38, A = d => [147 + Math.cos(a) * d, 62.5 + Math.sin(a) * d];
    expect.ok(z.actors.length === 3 && z.actors.every(e => e.state === ES.LURK && e.y > 15) && new Set(z.actors.map(e => e.z > 58)).size === 2,
      'crouched up on both outcrops');
    sim.place(...A(13), 12);
    sim.move(Math.cos(a), Math.sin(a)); const cue = sim.until(() => storyCutscene.id === 'cv-cutting', 4) >= 0;
    expect.ok(cue, 'the cue plays as you come down to the bend');
    sim.until(() => !storyCutscene.active, 6);
    const down = sim.until(() => { Game.player.hp = Game.player.maxHp; return z.actors.every(e => e.state !== ES.LURK && e.state !== ES.LEAP && Math.abs(e.y - 12) < 0.3); }, 5) >= 0;
    sim.move(null);
    expect.ok(down && z.actors.every(e => e.alive()), `into the bend they spring down onto the road, unhurt (${z.actors.map(e => `${e.state} ${e.y.toFixed(1)} ${e.hp}`).join(', ')})`);
  }));

  test('Corvel: at half the Captain the wharf burns; Gemini watches him fall; the result; the helm, the chart, the sail out', () => aside(() => {
    start();
    for (const id of ['cv-street', 'cv-market', 'cv-roofs', 'cv-ambush', 'cv-fountain', 'cv-church', 'cv-loot', 'cv-cutting']) win(id);
    expect.ok(storyRun.run.checkpoint === 'cv-cutting' && storyRun.data.checkpoint === 'cv-cutting', 'every won fight saves');
    // The wharf lies turned off the harbour stair's foot since pass 241 (js/levels/corvel.js WF): an old straight-layout
    // point (stair foot x 206) to where it is now.
    const WF = (x, z) => { const a = -0.3, dx = x - 206, dz = z - 62; return [202.433 + dx * Math.cos(a) - dz * Math.sin(a), 58.947 + dx * Math.sin(a) + dz * Math.cos(a)]; };
    const stair = d => [180.442 + Math.cos(-0.04) * d, 59.827 + Math.sin(-0.04) * d];   // along the harbour stair from its head
    // Down the harbour stair: a floor all the way to the wharf.
    for (const [x, z, y] of [[...stair(2), 11.18], [...stair(12), 7.09], [...WF(208, 62), 3], [...WF(228, 40), 3]])
      expect.ok(Math.abs(world.floorY(x, z, y + 1) - y) < 1.2, `a floor at (${x}, ${z}): ${world.floorY(x, z, y + 1)}`);
    sim.place(...stair(10), 8);
    sim.move(Math.cos(-0.04), Math.sin(-0.04)); const walked = sim.until(() => storyCutscene.active, 8) >= 0; sim.move(null);
    expect.ok(walked && storyCutscene.active && storyCutscene.id === 'cv-captain', `his entrance plays as you walk down to the foot of the harbour stair (${Game.player.x.toFixed(1)})`);
    const cap0 = Game.enemies.find(e => e.def.id === 'pillagerCaptain'), seen = { air: false };
    sim.until(() => { if (cap0.state === ES.LEAP && cap0.y > 6) seen.air = true; return !storyCutscene.active; }, 12);
    const wharf = L().rooms.find(r => r.id === 'wharf');
    expect.ok(seen.air && !cap0.offstage && inPoly(turnedCorners(wharf.rect, wharf.turn), cap0.x, cap0.z) && Math.abs(cap0.y - 3) < 0.1 && cap0.state === ES.IDLE,
      `he leaps from his ship onto the wharf and stands there to fight (${cap0.x.toFixed(1)}, ${cap0.y.toFixed(1)}, ${cap0.z.toFixed(1)})`);
    const onto = sim.until(() => { const p = Game.player; p.hp = p.maxHp; const [tx, tz] = WF(216, 60); sim.move(tx - p.x, tz - p.z); return Math.hypot(tx - p.x, tz - p.z) < 0.5; }, 4) >= 0; sim.move(null);
    expect.ok(onto && Math.abs(Game.player.y - 3) < 0.2, `and on onto the wharf's planking (${Game.player.x.toFixed(1)}, ${Game.player.y.toFixed(2)}, ${Game.player.z.toFixed(1)})`);
    const cap = Game.enemies.find(e => e.def.id === 'pillagerCaptain'), shifted = () => world.kit.starts.length;
    const was = shifted();   // the market's and the tower's (both zones won), or the tower's comes on the next step
    sim.place(...WF(214, 40), 3);
    for (let i = 0; i < 600 && arenaKit.bossHealth(Game.enemies) > 0.45; i++) { if (cap.state !== ES.PHASE) cap.hp = Math.max(1, cap.hp - cap.def.hp * 0.02); Game.player.hp = Game.player.maxHp; Game.update(STEP); }
    live(3);
    expect.ok(shifted() === 3 && hazard('wharf-middle'), `at half his health the middle of the wharf burns (${arenaKit.bossHealth(Game.enemies).toFixed(2)}, shifts ${was} -> ${shifted()})`);
    win('cv-captain');
    expect.ok(sim.until(() => storyCutscene.active, R.resultDelay + 1) >= 0 && storyCutscene.id === 'cv-gemini', 'when he falls, Gemini\'s scene plays');
    expect.ok(Game.enemies.some(e => e.def.id === 'vesper' && e.figure), 'and she stands in the gate');
    sim.until(() => !storyCutscene.active, 8);
    expect.ok(!Game.enemies.some(e => e.figure), 'gone when it ends');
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
    const x0 = Game.player.x;
    document.querySelector('#storyChart .sail').click();
    expect.ok(storyCutscene.active && storyCutscene.id === 'cv-sail', 'Set sail plays the sail out');
    sim.seconds(2.5);
    expect.ok(storyRun.sail && storyRun.sail.offset > 1 && Game.player.x > x0 + 1, `she pulls away with the player aboard (offset ${storyRun.sail && storyRun.sail.offset.toFixed(1)}, x ${x0.toFixed(1)} -> ${Game.player.x.toFixed(1)})`);
    expect.ok(sim.until(() => Game.level.id === 'story-bell', 12) >= 0, 'then Hushfall, the island chosen, loads');
    expect.ok(storyRun.data.best.corvel, 'Corvel\'s best is kept');
  }));
})();

'use strict';
// The open world's simulation (src/ow/sim/world.ts): deterministic given its seed and inputs; the player sails from the
// start to every island and lands; the captain remembers how the last fight ended, through the save. node tests/ow-sim.cjs
const assert = require('node:assert/strict');
const { readData } = require('../tools/bench/ow-data.cjs');

(async () => {
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { World, PS, FS, BTN, OBJ, HEAD } = await import('../src/ow/sim/world.ts');
  const { Bot } = await import('../src/ow/sim/bot.ts');
  const d = loadData(readData());
  const idle = { mx: 0, mz: 0, press: 0, hold: 0 };

  // Deterministic: the same seed and the same bot give the same world, step for step.
  {
    const run = () => {
      const w = new World(d, { seed: 5 }), bot = new Bot(1);
      const I = w.island('thornkey'); w.teleport('thornkey', I.x, I.z); w.spawnCrowd(12, 'thornkey', 2);
      for (let i = 0; i < 1200; i++) { w.tick(bot.think(w)); w.events.length = 0; }
      return w.hash();
    };
    assert.equal(run(), run(), 'same seed, same inputs: same hash');
  }

  // Sailing: board at the start, sail to each island, land there.
  {
    const w = new World(d, { seed: 1 });
    assert.equal(w.p.island.id, 'start', 'the player starts on Firstlight Isle');
    // the HUD's objective: the nearest thing worth doing (on Firstlight Isle, the chest on the beach by the pier); at
    // sea, an island not yet found
    {
      const out = new Float32Array(w.bufferSize()); w.snapshot(out);
      assert.equal(out[32], OBJ.CHEST, 'a new game points at the chest by the pier');
      const o = new World(d, { seed: 1 }); o.sailAt(0, -900, 0); o.tick(idle); o.snapshot(out);
      const D = d.islands[out[35]];
      assert.ok(out[32] === OBJ.SAIL && D && !D.start, `at sea it points at a new island (${out[32]}, ${D && D.id})`);
    }
    // the camera sits ~5 m behind the player: at 10 m from the moored ship it was inside the hull (2026-12-08)
    const shipGap = Math.hypot(w.p.x - w.ship.x, w.p.z - w.ship.z);
    assert.ok(shipGap > 14 && shipGap < d.tuning.ship.boardRange, `the player starts clear of the ship and in boarding range (${shipGap.toFixed(1)} m)`);
    const landed = [];
    const sailTo = id => {
      w.tick({ ...idle, press: BTN.interact });
      assert.equal(w.p.st, PS.SAIL, 'boarded the ship');
      const target = w.islands.find(i => i.id === id);
      for (let i = 0; i < 60 * 240; i++) {
        const I = w.generated(id) ? w.island(id) : target, dx = I.dock.x - w.ship.x, dz = I.dock.z - w.ship.z, dd = Math.hypot(dx, dz);
        const near = w.generated(id) && w.dockNear(w.ship.x, w.ship.z)?.id === id;
        w.tick(near ? { ...idle, press: BTN.interact } : { mx: dx / dd, mz: dz / dd, press: 0, hold: 0 });
        for (const e of w.events) if (e.type === 'land') landed.push(e.island);
        w.events.length = 0;
        if (w.p.st !== PS.SAIL) return i / 60;
      }
      throw new Error(`never reached ${id}`);
    };
    for (const id of ['palmrest', 'thornkey', 'grimhold']) {
      const t = sailTo(id);
      assert.equal(w.p.island.id, id, `landed on ${id} (${t.toFixed(0)} s at sea)`);
      assert.ok(w.save.found.includes(id), `${id} is found`);
      // walk a few steps inland: the island's foes wake round the player
      for (let i = 0; i < 40; i++) w.tick(idle);
      assert.ok(w.active.length > 0, `${id}'s foes wake as the player lands`);
      // back to the ship
      w.p.x = w.ship.x + 3; w.p.z = w.ship.z;
    }
    assert.deepEqual(landed, ['palmrest', 'thornkey', 'grimhold']);
  }

  // The captain remembers: the outcome of a fight lives in the save and changes the next meeting.
  {
    const meet = save => {
      const w = new World(d, { seed: 3, save });
      const I = w.island('grimhold'), fort = I.pois.find(p => p.kind === 'fort');
      w.teleport('grimhold', fort.x + 6, fort.z);
      let greet = null;
      // (a garrison foe who killed the player may have risen to captain too: Skarn's greeting is the one)
      for (let i = 0; i < 120 && !greet; i++) { w.tick(idle); greet = w.events.find(e => e.type === 'captain' && e.id === 'skarn') || null; w.events.length = 0; }
      return { w, greet };
    };
    const a = meet(null);
    assert.ok(a.greet, 'he greets the player');
    assert.equal(a.greet.mood, 'first');
    assert.equal(a.greet.name, d.captains.get('skarn').name);
    // the player falls to him
    a.w.p.hp = 1; a.w.p.iframes = 0;
    for (let i = 0; i < 60 * 60 && a.w.p.st !== PS.DEAD; i++) { a.w.tick(idle); a.w.events.length = 0; }
    assert.equal(a.w.p.st, PS.DEAD, 'the captain and his garrison beat a player who stands still');
    const save1 = JSON.parse(JSON.stringify(a.w.save));
    assert.equal(save1.captains.skarn.last, 'won');
    assert.equal(save1.captains.skarn.level, d.captains.get('skarn').level + 1, 'winning made him stronger');
    const b = meet(save1);
    assert.equal(b.greet.mood, 'stronger', 'he remembers winning');
    assert.equal(b.greet.level, save1.captains.skarn.level);
    // the player beats him
    const cap = b.w.active.find(e => e.captain && e.captain.id === 'skarn');
    const strong = cap.maxHp;
    assert.ok(strong > a.w.pool.find(e => e.captain?.id === 'skarn')?.maxHp - 1, 'a stronger captain has more health');
    cap.hp = 1;
    b.w.p.target = cap; b.w.p.x = cap.x + 1.5; b.w.p.z = cap.z;
    for (let i = 0; i < 60 * 10 && cap.st !== FS.DEAD; i++) { b.w.tick({ mx: -1, mz: 0, press: i % 20 === 0 ? BTN.attack : 0, hold: 0 }); b.w.events.length = 0; b.w.p.hp = b.w.p.maxHp; }
    assert.equal(cap.st, FS.DEAD, 'the player beats him');
    const save2 = JSON.parse(JSON.stringify(b.w.save));
    assert.equal(save2.captains.skarn.last, 'lost');
    assert.equal(save2.captains.skarn.scars, 1, 'a beaten captain is scarred');
    assert.ok(save2.gear.some(g => g.rarity === 'legendary' && g.part === cap.b.parts.weapon), 'a beaten captain drops his weapon, legendary');
    assert.ok(save2.xp > save1.xp, 'beating a captain gives experience');
    const c = meet(save2);
    assert.equal(c.greet.mood, 'scarred', 'he comes back scarred, and says so');
  }
  // Shadow of War's moves (goal 2): a stun opens a flurry that keeps the foe reeling; a foe that is down dies to a
  // ground execution; a combo of `execute.combo` hits readies an Execution without Might; an Execution terrifies cowards.
  {
    const w = new World(d, { seed: 3 }), I = w.island('palmrest');
    w.teleport('palmrest', I.x, I.z);
    const [e, coward] = w.spawnCrowd(2, 'palmrest', 4, 3);
    const T = d.tuning, at = (f, k = 1.6) => { w.p.x = f.x - k; w.p.z = f.z; w.p.yaw = Math.PI / 2; };
    const press = (b, n = 40) => { w.tick({ mx: 1, mz: 0, press: b, hold: 0 }); const ev = []; for (let i = 0; i < n; i++) { ev.push(...w.events); w.events.length = 0; w.tick(idle); } ev.push(...w.events); w.events.length = 0; return ev; };
    for (const f of [e, coward]) { f.maxHp = f.hp = 500; f.b = { ...f.b, guardFront: false, fearMul: 1 }; }
    coward.b = { ...coward.b, fearMul: 100 };
    coward.x = e.x; coward.z = e.z + 3;
    at(e); e.stunBrace = 0; press(BTN.stun, 22);
    assert.equal(e.st, FS.STUN, 'a stun sets him reeling');
    const flurry = []; for (let i = 0; i < T.flurry.hits; i++) { at(e); flurry.push(...press(BTN.attack, 16).filter(v => v.type === 'hit' && v.kind === 'flurry')); }
    assert.equal(flurry.length, T.flurry.hits, 'attacking a stunned foe is a flurry, one blow a press');
    assert.notEqual(e.st, FS.STUN, 'the flurry\'s last blow knocks him clear');
    e.st = FS.DOWN; e.t = 0; e.stunFor = 3; at(e, 1.2);
    assert.ok(press(BTN.attack, 50).some(v => v.type === 'hit' && v.kind === 'ground') && e.st === FS.DEAD, 'a foe that is down dies to a ground execution');
    w.p.combo = T.execute.combo; w.p.comboSpent = 0; w.p.sinceLanded = 0;
    assert.ok(w.executeReady() && !w.might.full, 'a long combo readies an Execution without Might');
    const [v] = w.spawnCrowd(1, 'palmrest', 9, 3); v.maxHp = v.hp = 500; v.x = coward.x + 2; v.z = coward.z; coward.alert = v.alert = true; coward.st = FS.CIRCLE; coward.scared = 0;
    at(v); const ev = press(BTN.execute, 60);
    assert.ok(ev.some(x => x.type === 'hit' && x.kind === 'execute') && v.st === FS.DEAD, 'the Execution kills');
    assert.ok(ev.some(x => x.type === 'fear' && x.slot === coward.slot), 'and terrifies the coward beside him');
  }
  // Skills (goal 3): a level's point buys a node; its effect changes this player's tuning, never the data's; a node
  // waits for the ones before it.
  {
    const w = new World(d, { seed: 2 });
    assert.equal(w.learn('long-flurry'), false, 'no points at level 1');
    w.save.xp = 1e4;
    assert.equal(w.learn('swift-finisher'), false, 'a node waits for the ones before it');
    assert.ok(w.learn('long-flurry') && w.learn('iron-will'), 'points buy nodes');
    assert.equal(w.T.flurry.hits, d.tuning.flurry.hits + 3, 'Long flurry adds three blows');
    assert.equal(w.p.maxHp, d.tuning.player.hp + 40, 'Iron will adds health at once');
    assert.equal(new World(d, { seed: 2, save: w.save }).T.flurry.hits, d.tuning.flurry.hits + 3, 'and the save keeps it');
  }
  // Gear (goal 3): worn parts' perks change the wearer's tuning; worn armour turns a share of each blow.
  {
    const w = new World(d, { seed: 2 });
    w.save.gear.push({ id: 'g1', part: 'armour-helm', rarity: 'fine', perks: ['tough'] });
    assert.ok(w.wear('g1'), 'gear can be worn');
    assert.equal(w.p.maxHp, d.tuning.player.hp + 15, 'a tough helm adds health');
    assert.ok(w.wear('', 'armour') && w.p.maxHp === d.tuning.player.hp, 'and taking it off takes it away');
  }
  // Recruiting (goal 3): a captain beaten low kneels; T recruits him; he fights at the player's side and is gone from
  // his island for good. Every island of a recipe with captains has generated ones, the same from the same seed.
  {
    const w = new World(d, { seed: 4 }), I = w.island('grimhold'), fort = I.pois.find(p => p.kind === 'fort');
    w.teleport('grimhold', fort.x + Math.sin(I.fort.gate) * 9, fort.z + Math.cos(I.fort.gate) * 9);
    for (let i = 0; i < 20; i++) { w.tick(idle); w.events.length = 0; }
    const cap = w.active.find(e => e.captain && e.captain.id === 'skarn');
    cap.hp = cap.maxHp * d.tuning.recruit.below + 4; cap.alert = true; cap.st = FS.CIRCLE;
    const off = cap.radius + 0.9; w.p.x = cap.x - off; w.p.z = cap.z; w.p.yaw = Math.PI / 2; w.p.iframes = 99;
    // (a captain turns every fourth plain strike in a row: tuning.captain.blockAfter, so this takes a little longer)
    const ev = [];
    for (let i = 0; i < 300 && !cap.broken; i++) { w.tick({ mx: 1, mz: 0, press: i % 15 === 0 ? BTN.attack : 0, hold: 0 }); ev.push(...w.events); w.events.length = 0; w.p.x = cap.x - off; w.p.z = cap.z; }
    assert.ok(cap.broken && cap.st === FS.DOWN && cap.hp > 0, 'beaten low, he kneels');
    for (let i = 0; i < 30; i++) { w.tick(idle); ev.push(...w.events); w.events.length = 0; }   // the last blow done
    w.tick({ ...idle, press: BTN.interact }); for (let i = 0; i < 25; i++) { ev.push(...w.events); w.events.length = 0; w.tick(idle); }
    assert.ok(ev.some(e => e.type === 'recruited' && e.id === 'skarn'), 'T recruits him');
    assert.deepEqual(w.save.crew, [{ id: 'skarn', island: 'grimhold' }], 'the save keeps him in the crew');
    assert.equal(w.allies.length, 1, 'he stands at the player\'s side');
    assert.ok(!w.active.some(e => e.captain && e.captain.id === 'skarn'), 'and is gone from his fort');
    const gen = w.island('palmrest').captains;
    assert.ok(gen.length >= 1 && gen.every(c => c.name && d.powers.has(c.strength) && d.powers.has(c.weakness)), 'a recipe with captains generates them, whole');
    assert.deepEqual(new World(d, { seed: 9 }).island('palmrest').captains.map(c => c.name), gen.map(c => c.name), 'the same island gives the same captains');
  }
  // The ship and the rings (goal 4): rough water turns the ship back from a ring until the ring before's boss is
  // beaten and the hull is strong enough; salvage upgrades it. Each outer ring generates its islands from its seed.
  {
    const ring1 = d.islands.filter(i => i.ring === 1), ring2 = d.islands.filter(i => i.ring === 2);
    assert.ok(ring1.length >= 6 && ring2.length >= 6 && ring1.some(i => i.id === 'blackspire'), 'the outer rings have their islands');
    assert.deepEqual(loadData(readData()).islands.map(i => i.name), d.islands.map(i => i.name), 'the same every load');
    const sailOut = w => {
      w.tick({ ...idle, press: BTN.interact });
      const ev = [], I = w.islands.find(i => i.id === 'blackspire'), r = Math.hypot(I.x, I.z);
      w.ship.x = I.x / r * 2800; w.ship.z = I.z / r * 2800;   // open water inside the Shallows, clear of Thornkey
      for (let i = 0; i < 60 * 260 && w.p.st === PS.SAIL; i++) {
        const dx = I.dock.x - w.ship.x, dz = I.dock.z - w.ship.z, dd = Math.hypot(dx, dz);
        const near = w.generated('blackspire') && w.dockNear(w.ship.x, w.ship.z)?.id === 'blackspire';
        w.tick(near ? { ...idle, press: BTN.interact } : { mx: dx / dd, mz: dz / dd, press: 0, hold: 0 });
        ev.push(...w.events); w.events.length = 0;
      }
      return ev;
    };
    let ev = sailOut(new World(d, { seed: 1 }));
    assert.ok(ev.some(e => e.type === 'storm' && e.ring === 1 && e.need === 'boss'), 'the Ash Belt turns the ship back while Skarn stands');
    const save = new World(d, { seed: 1 }).save;
    save.captains.skarn = { meetings: 1, last: 'lost', scars: 1, wins: 0, losses: 1, level: 3 };
    ev = sailOut(new World(d, { seed: 1, save }));
    assert.ok(ev.some(e => e.type === 'storm' && e.need === 'hull'), 'then the hull is too weak');
    const w = new World(d, { seed: 1, save });
    assert.equal(w.upgrade('hull'), false, 'no salvage, no upgrade');
    w.save.salvage = 130;
    assert.ok(w.upgrade('hull') && w.save.salvage === 10 && w.T.ship.hull === 1, 'salvage buys the hull');
    ev = sailOut(w);
    assert.equal(w.p.island.id, 'blackspire', 'and the ship reaches the Ash Belt');
    assert.ok(ev.some(e => e.type === 'ring' && e.ring === 1), 'crossing into it');
    w.save.salvage = 500;
    assert.ok(w.upgrade('crew') && w.T.recruit.ashore === d.tuning.recruit.ashore + 1, 'crew bunks bring one more ashore');
    assert.ok(w.save.salvage < 500 && new World(d, { seed: 1, save: w.save }).T.ship.hull === 1, 'and the save keeps the ship');
  }
  // Co-op (goal 5): a friend joins as a second hero with their own progression; foes turn on whichever hero they
  // notice; the two clear a crowd together; it stays deterministic; everyone aboard lands together.
  {
    const run = () => {
      const w = new World(d, { seed: 6 }), I = w.island('palmrest');
      w.teleport('palmrest', I.x, I.z);
      const g = w.join({ ...w.save, xp: 0, gear: [], trees: { combat: [], will: [], sea: [] }, captains: {}, chests: [], found: [] });
      const crowd = w.spawnCrowd(16, 'palmrest', 4);
      const bots = [new Bot(3), new Bot(4)], ev = [];
      let steps = 0;
      for (; steps < 60 * 120 && crowd.some(e => e.live && e.st !== FS.DEAD && e.alert); steps++) {
        w.h = g; const gi = bots[1].think(w); w.h = w.heroes[0];
        w.tick(bots[0].think(w), [gi]); ev.push(...w.events); w.events.length = 0;
      }
      return { w, g, ev, steps, hash: w.hash() };
    };
    const a = run(), b = run();
    assert.equal(a.hash, b.hash, 'two heroes: same seed, same inputs, same hash');
    assert.ok(a.steps < 60 * 120, `two heroes clear the crowd (${(a.steps / 60).toFixed(0)} s)`);
    assert.ok(a.ev.some(e => e.type === 'hurt' && e.h === 1) || a.ev.some(e => e.type === 'xp' && e.h === 1), 'the friend fights too (their own events)');
    assert.ok(a.g.save.xp > 0 && a.g.save !== a.w.ws, 'and earns their own experience');
    const w = a.w; for (let i = 0; i < 60; i++) w.tick(idle, [idle]);   // both done with their last blows
    w.teleport('palmrest', w.ship.x + 2, w.ship.z); w.heroes[1].p.x = w.ship.x - 2; w.heroes[1].p.z = w.ship.z;
    w.tick({ mx: 0, mz: 0, press: BTN.interact, hold: 0 }, [{ mx: 0, mz: 0, press: BTN.interact, hold: 0 }]);
    assert.ok(w.heroes.every(h => h.p.st === PS.SAIL) && w.helm() === w.heroes[0], 'both board; the host steers ' + w.heroes.map(h => h.p.st + ':' + h.p.queued).join(' ') + ' ' + w.active.filter(e => e.alive() && e.alert).length);
    for (let i = 0; i < 120; i++) w.tick({ mx: 1, mz: 0, press: 0, hold: 0 }, [{ mx: -1, mz: 0, press: 0, hold: 0 }]);
    assert.ok(Math.hypot(w.heroes[1].p.x - w.ship.x, w.heroes[1].p.z - w.ship.z) < 0.01, 'the friend rides along');
  }
  console.log('ow-sim: ok');
})().catch(e => { console.error(e); process.exit(1); });

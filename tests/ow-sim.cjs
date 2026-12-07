'use strict';
// The open world's simulation (src/ow/sim/world.ts): deterministic given its seed and inputs; the player sails from the
// start to every island and lands; the captain remembers how the last fight ended, through the save. node tests/ow-sim.cjs
const assert = require('node:assert/strict');
const { readData } = require('../tools/bench/ow-data.cjs');

(async () => {
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { World, PS, FS, BTN } = await import('../src/ow/sim/world.ts');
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
    assert.equal(w.p.island.id, 'start', 'the player starts on the placeholder raft');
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
      for (let i = 0; i < 120 && !greet; i++) { w.tick(idle); greet = w.events.find(e => e.type === 'captain') || null; w.events.length = 0; }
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
    const cap = b.w.active.find(e => e.captain);
    const strong = b.w.active.find(e => e.captain).maxHp;
    assert.ok(strong > a.w.pool.find(e => e.captain)?.maxHp - 1, 'a stronger captain has more health');
    cap.hp = 1;
    b.w.p.target = cap; b.w.p.x = cap.x + 1.5; b.w.p.z = cap.z;
    for (let i = 0; i < 60 * 10 && cap.st !== FS.DEAD; i++) { b.w.tick({ mx: -1, mz: 0, press: i % 20 === 0 ? BTN.attack : 0, hold: 0 }); b.w.events.length = 0; b.w.p.hp = b.w.p.maxHp; }
    assert.equal(cap.st, FS.DEAD, 'the player beats him');
    const save2 = JSON.parse(JSON.stringify(b.w.save));
    assert.equal(save2.captains.skarn.last, 'lost');
    assert.equal(save2.captains.skarn.scars, 1, 'a beaten captain is scarred');
    assert.ok(save2.xp > save1.xp, 'beating a captain gives experience');
    const c = meet(save2);
    assert.equal(c.greet.mood, 'scarred', 'he comes back scarred, and says so');
  }
  console.log('ow-sim: ok');
})().catch(e => { console.error(e); process.exit(1); });

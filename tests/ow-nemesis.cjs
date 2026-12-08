'use strict';
// The nemesis system (src/ow/sim/nemesis.ts, PLAN milestone 4): a foe who kills the player rises to captain and
// remembers it; a camp whose captain fell raises another while the player sails; an island whose captains are all
// beaten is held by a recruit (no refills, tribute, he meets the player); the bounty grows and sends hunters ashore
// and rival crews; the crew aboard speeds the ship. node tests/ow-nemesis.cjs
const assert = require('node:assert/strict');
const { readData } = require('../tools/bench/ow-data.cjs');

(async () => {
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { World, PS, FS, BTN } = await import('../src/ow/sim/world.ts');
  const { bountyTier } = await import('../src/ow/sim/nemesis.ts');
  const d = loadData(readData()), N = d.nemesis;
  const idle = { mx: 0, mz: 0, press: 0, hold: 0 };
  const drain = w => { const ev = w.events.slice(); w.events.length = 0; return ev; };

  // 1. Killed by a grunt: he rises to captain, wakes again as one and greets the player by his new name.
  let risenSave;
  {
    const w = new World(d, { seed: 4 }), I = w.island('palmrest');
    // a camp with no captain, so a grunt lands the last blow
    const camp = I.pois.find(p => p.kind === 'camp' && !I.foes.some(r => r.camp === p.camp && r.captain) && I.foes.filter(r => r.camp === p.camp).length >= 3);
    w.teleport('palmrest', camp.x + 4, camp.z);
    const ev = [];
    for (let i = 0; i < 60 * 90 && w.p.st !== PS.DEAD; i++) { w.p.iframes = 0; if (w.p.hp > 5) w.p.hp = 5; w.tick(idle); ev.push(...drain(w)); }
    assert.equal(w.p.st, PS.DEAD, 'a player who stands at a camp falls');
    const up = ev.find(e => e.type === 'promoted');
    assert.ok(up && up.why === 'killed' && up.island === 'palmrest', 'the foe who killed him rose to captain');
    assert.ok(w.save.risen.some(r => r.id === up.id), 'and the save keeps him');
    risenSave = JSON.parse(JSON.stringify(w.save));
    // he comes back as that captain: the same id, the name, a captain's health
    const w2 = new World(d, { seed: 4, save: risenSave });
    w2.teleport('palmrest', camp.x + 4, camp.z);
    let greet = null;
    for (let i = 0; i < 240 && !greet; i++) { w2.tick(idle); greet = drain(w2).find(e => e.type === 'captain' && e.id === up.id) || null; }
    assert.ok(greet && greet.name === up.name, `${up.name} greets the player as a captain`);
    const him = w2.active.find(e => e.captain?.id === up.id);
    assert.ok(him && him.maxHp > him.b.hp, 'with a captain\'s health');
  }

  // 2. A captain killed: once the player sails, a camp-mate takes his place.
  {
    const w = new World(d, { seed: 5 }), I = w.island('palmrest');
    const capRec = I.foes.find(r => r.captain && r.camp >= 0 && r.camp < 500);
    w.teleport('palmrest', capRec.x + 3, capRec.z);
    for (let i = 0; i < 30; i++) w.tick(idle);
    const cap = w.active.find(e => e.rec === capRec);
    assert.ok(cap, 'the camp\'s captain is awake');
    cap.hp = 1; cap.broken = true;
    w.p.x = cap.x + 1.5; w.p.z = cap.z;
    for (let i = 0; i < 600 && cap.st !== FS.DEAD; i++) { w.p.hp = w.p.maxHp; w.tick({ mx: -1, mz: 0, press: i % 20 === 0 ? BTN.attack : 0, hold: 0 }); }
    assert.equal(cap.st, FS.DEAD, 'the captain falls');
    assert.ok((w.save.bounty || 0) >= N.bounty.captain, 'and the bounty grows');
    w.p.x = w.ship.x + 2; w.p.z = w.ship.z; w.p.st = PS.FREE;
    drain(w); w.tick({ ...idle, press: BTN.interact });
    const ev = drain(w);
    assert.equal(w.p.st, PS.SAIL, 'aboard');
    const up = ev.find(e => e.type === 'promoted' && e.why === 'succeeded');
    assert.ok(up, 'a camp-mate rose in his place');
    assert.equal(w.save.risen.find(r => r.id === up.id).rec.split(':c')[1].split(':')[0], String(capRec.camp), 'from the same camp');
  }

  // 3. An island whose captains are all beaten is held by a recruit when the player sails: its camps stay empty, it
  //    pays tribute on landing, and its holder meets the player there.
  {
    const w = new World(d, { seed: 6 }), I = w.island('thornkey');
    w.save.crew = [{ id: 'vorga', island: 'blackspire' }];
    for (const r of I.foes) { const k = w.records.indexOf(r); w.recDead[k] = w.step; w.recBeaten[k] = 1; }
    w.teleport('thornkey', w.ship.x, w.ship.z);
    w.ship.x = I.dock.x; w.ship.z = I.dock.z; w.p.x = I.dock.x + 2; w.p.z = I.dock.z; w.p.island = I;
    drain(w); w.tick({ ...idle, press: BTN.interact });
    const ev = drain(w);
    assert.ok(ev.some(e => e.type === 'held' && e.island === 'thornkey' && e.id === 'vorga'), 'Vorga holds Thornkey');
    for (let i = 0; i < 60 * 200; i++) w.tick(idle);   // long past a camp's refill
    const s0 = w.save.salvage || 0;
    w.tick({ ...idle, press: BTN.interact });
    const ev2 = []; for (let i = 0; i < 60; i++) { w.tick(idle); ev2.push(...drain(w)); }
    assert.ok(w.p.st !== PS.SAIL && w.p.island.id === 'thornkey', 'landed again');
    assert.ok(ev2.some(e => e.type === 'tribute') || (w.save.salvage || 0) > s0, 'the held island pays tribute');
    assert.ok(w.allies.some(a => a.captain?.id === 'vorga'), 'its holder meets the player');
    assert.ok(!w.active.some(e => e.alive() && !e.ally && e.island === I && e.rec && e.rec.camp >= 0), 'and its camps stay empty');
  }

  // 4. The bounty: its tiers, hunters ashore when their time comes, a rival crew on landing, the crew at the sails.
  {
    assert.equal(bountyTier(N, 0).name, N.bounty.tiers[0].name);
    const top = N.bounty.tiers[N.bounty.tiers.length - 1];
    assert.equal(bountyTier(N, top.at + 1).name, top.name);
    const w = new World(d, { seed: 8 }), I = w.island('grimhold');
    w.save.bounty = top.at;
    const camp = I.pois.find(p => p.kind === 'dock');
    w.teleport('grimhold', camp.x, camp.z);
    const ev = [];
    for (let i = 0; i < 60 * (top.every + 10); i++) {
      w.p.hp = w.p.maxHp;
      // keep away from any fight so the hunters' clock runs: stand-ins for a player out of the way
      for (const e of w.active) if (!e.ally && e.alert && e.captain?.id?.startsWith('hunter')) { /* they found him */ }
      w.tick(idle); ev.push(...drain(w));
      if (ev.some(e => e.type === 'band' && e.kind === 'hunter')) break;
      for (const e of w.active) if (e.alert && !e.captain?.id?.startsWith('hunter')) { e.alert = false; e.st = FS.HOME; e.calm = 99; }
    }
    const band = ev.find(e => e.type === 'band' && e.kind === 'hunter');
    assert.ok(band && band.n >= top.hunters, `the bounty's hunters come ashore (${band && band.n})`);
    assert.ok(w.active.some(e => e.captain?.id === band.id && e.alert), 'led by a captain of their own');
    // a rival crew on landing
    const w2 = new World(d, { seed: 9 });
    w2.save.bounty = top.at;
    w2.sailAt(w2.island('palmrest').dock.x, w2.island('palmrest').dock.z + 10, 0);
    w2.tick({ ...idle, press: BTN.interact });
    const ev2 = []; for (let i = 0; i < 5; i++) { w2.tick(idle); ev2.push(...drain(w2)); }
    assert.ok(ev2.some(e => e.type === 'band' && e.kind === 'rival'), 'a rival crew is waiting where the player lands');
    // the crew aboard: faster under sail
    const speed = crew => { const v = new World(d, { seed: 2 }); v.save.crew = crew; v.sailAt(0, -800, Math.PI); for (let i = 0; i < 600; i++) v.tick({ mx: 0, mz: -1, press: 0, hold: 0 }); return v.ship.speed; };
    assert.ok(speed([{ id: 'vorga', island: 'blackspire' }, { id: 'skarn', island: 'grimhold' }]) > speed([]) * 1.05, 'the crew works the sails');
  }
  // 5. Death: an Execution ends a captain for good; a plain blow may let him cheat death and come back scarred.
  {
    const Nd = { ...d, nemesis: { ...N, death: { cheat: 1, cheatMax: 2 } } };
    const fight = (kind, dd) => {
      const w = new World(dd, { seed: 12 }), I = w.island('palmrest');
      const capRec = I.foes.find(r => r.captain && r.camp >= 0 && r.camp < 500);
      w.teleport('palmrest', capRec.x + 3, capRec.z);
      for (let i = 0; i < 30; i++) w.tick(idle);
      const cap = w.active.find(e => e.rec === capRec);
      cap.hp = 1; cap.broken = true;
      if (kind === 'execute') { w.p.combo = 20; w.p.x = cap.x + 1.5; w.p.z = cap.z; w.tick({ mx: -1, mz: 0, press: BTN.execute, hold: 0 }); }
      for (let i = 0; i < 600 && cap.st !== FS.DEAD; i++) { w.p.hp = w.p.maxHp; w.p.x = cap.x + 1.5; w.p.z = cap.z; w.tick({ mx: -1, mz: 0, press: i % 20 === 0 ? BTN.attack : 0, hold: 0 }); }
      return { w, id: capRec.captain, k: w.records.indexOf(capRec) };
    };
    const ex = fight('execute', Nd);
    assert.ok(ex.w.save.captains[ex.id].dead, 'an Execution ends a captain for good');
    const cut = fight('strike', Nd);
    const m = cut.w.save.captains[cut.id];
    assert.ok(!m.dead && m.cheated === 1, 'a plain blow: he cheats death');
    // away long enough, he is back, and the objective points at him again
    const w = cut.w; w.teleport('thornkey', w.island('thornkey').x, w.island('thornkey').z);
    for (let i = 0; i < 60 * 160; i++) w.tick(idle);
    const capRec = w.records[cut.k], P = w.island('palmrest');
    w.teleport('palmrest', P.dock.x, P.dock.z); for (let i = 0; i < 10; i++) w.tick(idle);   // lands at the far pier: he is back
    w.teleport('palmrest', capRec.x + 3, capRec.z); drain(w);
    let greet = null; for (let i = 0; i < 240 && !greet; i++) { w.tick(idle); greet = drain(w).find(e => e.type === 'captain' && e.id === cut.id) || null; }
    assert.ok(greet && greet.mood === 'scarred', 'he comes back, scarred, and says so');
  }

  // 6. Duels while the player sails, and betrayal: a recruit turns on the player who killed his blood brother.
  {
    const Nd = { ...d, nemesis: { ...N, duel: { chance: 1, perSail: 1 }, betray: { chance: 1 } } };
    const w = new World(Nd, { seed: 13 }), I = w.island('palmrest');
    const caps = I.captains;
    assert.ok(caps.length >= 1, 'Palmrest has generated captains');
    w.ship.x = I.dock.x; w.ship.z = I.dock.z; w.teleport('palmrest', I.dock.x + 2, I.dock.z);
    w.tick({ ...idle, press: BTN.interact });
    const duel = drain(w).find(e => e.type === 'duel');
    if (caps.length >= 2) {
      assert.ok(duel, 'two captains fought it out while the player sailed');
      assert.ok(w.save.captains[duel.loser].dead && w.save.captains[duel.winner].level > caps.find(c => c.id === duel.winner).level, 'the loser died, the winner rose');
    }
    // betrayal
    const v = new World(Nd, { seed: 14 }), J = v.island('palmrest');
    if (J.captains.length >= 2) {
      const [a, b] = J.captains;
      v.save.crew = [{ id: a.id, island: 'palmrest' }];
      const bRec = J.foes.find(r => r.captain === b.id);
      v.teleport('palmrest', bRec.x + 3, bRec.z);
      for (let i = 0; i < 30; i++) v.tick(idle);
      const be = v.active.find(e => e.rec === bRec);
      be.hp = 1; be.broken = true; v.p.combo = 20; v.p.x = be.x + 1.5; v.p.z = be.z;
      v.tick({ mx: -1, mz: 0, press: BTN.execute, hold: 0 });
      const ev = []; for (let i = 0; i < 120; i++) { v.p.hp = v.p.maxHp; v.tick(idle); ev.push(...drain(v)); }
      assert.ok(ev.some(e => e.type === 'betrayed' && e.id === a.id), `${a.name} turns on the player who killed his blood brother`);
      assert.ok(!v.save.crew.some(c => c.id === a.id), 'and leaves the crew');
    }
  }
  console.log('ow-nemesis: ok');
})().catch(e => { console.error(e); process.exit(1); });

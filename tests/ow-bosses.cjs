'use strict';
// The ring bosses and the sea (PLAN milestone 5, finish-line rows 7 and 8): four rings, each with an overlord drawn
// from the shared library (src/ow/sim/boss.ts: a big body, its parts, attacks and strengths picked by seed, no two ring
// bosses sharing an attack); 50+ islands; the long tail past the last ring, where islands and bosses keep rising; the
// library attacks' leap, volley and war cry. node tests/ow-bosses.cjs
const assert = require('node:assert/strict');
const { readData } = require('../tools/bench/ow-data.cjs');

(async () => {
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { World, PS, FS } = await import('../src/ow/sim/world.ts');
  const { makeBoss } = await import('../src/ow/sim/boss.ts');
  const d = loadData(readData());
  const lib = new Set(d.bosses.attacks.map(a => a.id));

  // 1. Four rings, each with a boss drawn from the library, on an island of the ring; 50+ islands.
  assert.ok(d.rings.length >= 4, 'four rings');
  assert.ok(d.islands.length >= 50, `50+ islands (${d.islands.length})`);
  const seen = new Set();
  d.rings.forEach((g, k) => {
    const C = d.captains.get(g.boss);
    assert.ok(C && C.drawn && C.moves, `ring ${g.id}: a boss drawn from the library`);
    assert.ok(C.scale >= 1.8, `${C.id}: a boss's size (${C.scale})`);
    assert.ok(d.parts.get(C.weapon)?.slot === 'weapon' && d.archetypes.has(C.archetype), `${C.id}: a weapon and archetype from the library`);
    for (const a of C.moves.attacks) {
      assert.ok(lib.has(a.id), `${C.id}/${a.id}: an attack of the library`);
      assert.ok(!seen.has(a.id), `${C.id}/${a.id}: no two ring bosses share an attack`);
      seen.add(a.id);
    }
    const home = d.islands.find(i => i.captain === C.id);
    assert.ok(home && home.ring === k, `${C.id}: his fortress lies in his ring`);
  });
  // the draw is the same every load, and a change to the library reaches him (nothing stored)
  const again = loadData(readData());
  for (const g of d.rings) assert.deepEqual(again.captains.get(g.boss).moves, d.captains.get(g.boss).moves, `${g.boss}: the same draw every load`);
  {
    const files = readData();
    const key = Object.keys(files).find(k => k.endsWith('/bosses.json'));
    const used = d.captains.get('skarn').moves.attacks[0].id;
    files[key].attacks.find(a => a.id === used).hits[0].damage = 99;
    assert.equal(loadData(files).captains.get('skarn').moves.attacks[0].hits[0].damage, 99, 'a library change reaches the boss');
  }

  // 2. A boss wakes at his size, with his drawn attacks, and his entrance holds his first blow.
  {
    const w = new World(d, { seed: 3 }), home = d.islands.find(i => i.captain === 'vorga');
    const I = w.island(home.id), fort = I.pois.find(p => p.kind === 'fort');
    w.teleport(home.id, fort.x + Math.sin(I.fort.gate) * 9, fort.z + Math.cos(I.fort.gate) * 9);
    const ev = [];
    for (let i = 0; i < 30; i++) { w.tick({ mx: 0, mz: 0, press: 0, hold: 0 }); ev.push(...w.events); w.events.length = 0; }
    const B = w.active.find(e => e.captain && e.captain.id === 'vorga');
    assert.ok(B, 'the overlord wakes in his fortress');
    assert.equal(B.b.scale, d.captains.get('vorga').scale, 'at his size');
    assert.equal(B.moves, d.captains.get('vorga').moves, 'with his drawn attacks');
    const build = ev.find(e => e.type === 'build' && e.slot === B.slot);
    assert.ok(build.moves && build.name === 'Vorga Ashmantle', 'the view is told his attacks and name');
    // alerted: an entrance, then he fights
    B.calm = 0; w.p.x = B.x + 6; w.p.z = B.z;
    for (let i = 0; i < 120 && !ev.some(e => e.type === 'captain' && e.id === 'vorga'); i++) { w.tick({ mx: -1, mz: 0, press: 0, hold: 0 }); ev.push(...w.events); w.events.length = 0; }
    const cap = ev.find(e => e.type === 'captain' && e.id === 'vorga');
    assert.ok(cap && /Overlord of The Ash Belt/.test(cap.title), 'his entrance names him overlord of his ring');
  }

  // 3. The library's moves: a war cry calls foes, a volley throws a fan, a leap closes the distance.
  {
    const w = new World(d, { seed: 5 }), home = d.islands.find(i => i.captain === 'skarn');
    const I = w.island(home.id), fort = I.pois.find(p => p.kind === 'fort');
    w.teleport(home.id, fort.x + Math.sin(I.fort.gate) * 9, fort.z + Math.cos(I.fort.gate) * 9);
    for (let i = 0; i < 20; i++) { w.tick({ mx: 0, mz: 0, press: 0, hold: 0 }); w.events.length = 0; }
    const B = w.active.find(e => e.captain && e.captain.id === 'skarn');
    const cry = d.bosses.attacks.find(a => a.summon), volley = d.bosses.attacks.find(a => a.volley > 1), leap = d.bosses.attacks.find(a => a.leap);
    const before = w.active.length;
    B.alert = true; B.tgt = w.h; B.atk = cry; B.hit = 0; B.st = FS.WINDUP; B.t = 99;
    w.tick({ mx: 0, mz: 0, press: 0, hold: 0 });
    assert.equal(w.active.length - before, cry.summon, 'a war cry calls its foes');
    const live = () => w.proj.filter(q => q.live).length, p0 = live();
    w.p.x = B.x + 12; w.p.z = B.z;
    B.atk = volley; B.hit = 0; B.st = FS.WINDUP; B.t = 99;
    w.tick({ mx: 0, mz: 0, press: 0, hold: 0 });
    assert.equal(live() - p0, volley.volley, 'a volley throws a fan');
    const d0 = Math.hypot(B.x - w.p.x, B.z - w.p.z);
    B.atk = leap; B.hit = 0; B.st = FS.WINDUP; B.t = 0;
    for (let i = 0; i < 20; i++) w.tick({ mx: 0, mz: 0, press: 0, hold: 0 });
    assert.ok(d0 - Math.hypot(B.x - w.p.x, B.z - w.p.z) > d.tuning.foe.cooldown[0] * 3, 'a leap closes the gap fast');
  }

  // 4. The long tail: once the last ring's boss is beaten, the ship sails past the last ring and the sea goes on, the
  // same for every world, with bosses rising out there.
  {
    const save = (() => { const w = new World(d, { seed: 1 }); return JSON.parse(JSON.stringify(w.save)); })();
    for (const g of d.rings) save.captains[g.boss] = { meetings: 1, last: 'lost', scars: 1, wins: 0, losses: 1, level: 1 };
    save.ship = { hull: d.progression.ship.hull.length };
    const sail = seed => {
      const w = new World(d, { seed, save }), R = d.rings[d.rings.length - 1].radius, tails = [];
      w.sailAt(0, R - 600, 0);
      for (let i = 0; i < 60 * 240; i++) { w.tick({ mx: 0, mz: 1, press: 0, hold: 0 }); for (const e of w.events) if (e.type === 'tail') tails.push(e.def); w.events.length = 0; }
      return { w, tails, r: Math.hypot(w.ship.x, w.ship.z), R };
    };
    const a = sail(1), b = sail(2);
    assert.ok(a.r > a.R + 3000, `the ship sails on past the last ring (${Math.round(a.r)} m)`);
    assert.ok(a.tails.length >= 3, `islands rise past the last ring (${a.tails.length})`);
    assert.deepEqual(a.tails.map(t => [t.id, t.x, t.z, t.name]), b.tails.map(t => [t.id, t.x, t.z, t.name]), 'the same tail in every world');
    assert.ok(a.tails.every(t => Math.hypot(t.x, t.z) > a.R), 'all of it past the last ring');
    for (const t of a.tails) assert.ok(a.w.island(t.id).radius > 0, `${t.id}: generated`);
    // a tail boss: drawn from the library like any boss, stronger further out
    const near = makeBoss(d, 'tail-boss', 'tail-x', 'stormsea', 77, 12), far = makeBoss(d, 'tail-boss', 'tail-y', 'stormsea', 78, 20);
    assert.ok(near.drawn && near.moves.attacks.every(x => lib.has(x.id)) && near.scale >= 1.8, 'a tail boss is drawn from the library');
    assert.ok(far.level > near.level, 'and they grow');
    // without the last boss beaten, the last ring is still the edge
    const w = new World(d, { seed: 1 });
    w.sailAt(0, a.R - 300, 0);
    for (let i = 0; i < 60 * 30; i++) { w.tick({ mx: 0, mz: 1, press: 0, hold: 0 }); w.events.length = 0; }
    assert.ok(Math.hypot(w.ship.x, w.ship.z) < a.R, 'the sea ends at the last ring until its boss falls');
    void PS;
  }
  // 5. The siege (Shadow of War's warchiefs and bodyguards): each ring's warchiefs are drawn from the library into its
  //    forts; a warchief or overlord keeps bodyguards; the overlord is warded while his warchiefs stand, and the
  //    objective sends the player to them first.
  {
    for (const [k, g] of d.rings.entries()) {
      const wcs = [...d.captains.values()].filter(C => C.rank === 'warchief' && C.id.startsWith(`${g.id}-wc`));
      assert.equal(wcs.length, g.warchiefs || 0, `${g.id}: its warchiefs (${wcs.length})`);
      for (const C of wcs) {
        const I = d.islands.find(i => i.captain === C.id);
        assert.ok(I && I.ring === k, `${C.id}: holds a fort of his ring`);
        assert.ok(C.drawn && C.moves.attacks.every(a => lib.has(a.id)), `${C.id}: drawn from the library`);
        assert.ok(C.scale > 1.3 && C.scale < d.captains.get(g.boss).scale, `${C.id}: bigger than a captain, smaller than his overlord`);
      }
      assert.equal(d.captains.get(g.boss).rank, 'overlord', `${g.boss}: an overlord`);
    }
    const w = new World(d, { seed: 2 }), wc = d.captains.get('ashbelt-wc0'), home = d.islands.find(i => i.captain === wc.id);
    const I = w.island(home.id);
    assert.equal(I.foes.filter(r => r.guard === wc.id).length, d.tuning.siege.guards, 'a warchief keeps his bodyguards');
    assert.deepEqual(w.wardens('vorga'), d.rings.find(g => g.boss === 'vorga') && [...Array(d.rings.find(g => g.boss === 'vorga').warchiefs).keys()].map(n => `ashbelt-wc${n}`), 'all his warchiefs ward the overlord');
    w.ws.captains['ashbelt-wc0'] = { meetings: 1, last: 'lost', scars: 1, wins: 0, losses: 1, level: 1 };
    assert.ok(!w.wardens('vorga').includes('ashbelt-wc0'), 'a beaten warchief wards no more');
    // the overlord's hide: warded while they stand, open once they fall
    const vh = d.islands.find(i => i.captain === 'vorga'), V = w.island(vh.id), fort = V.pois.find(p => p.kind === 'fort');
    w.teleport(vh.id, fort.x + Math.sin(V.fort.gate) * 9, fort.z + Math.cos(V.fort.gate) * 9);
    for (let i = 0; i < 20; i++) { w.tick({ mx: 0, mz: 0, press: 0, hold: 0 }); w.events.length = 0; }
    const B = w.active.find(e => e.captain && e.captain.id === 'vorga');
    assert.ok(B && B.rules, 'the overlord wakes');
    const warded = B.rules.damageTaken;
    const w2 = new World(d, { seed: 2 });
    for (const g of d.rings) for (let n = 0; n < (g.warchiefs || 0); n++) w2.ws.captains[`${g.id}-wc${n}`] = { meetings: 1, last: 'lost', scars: 1, wins: 0, losses: 1, level: 1 };
    w2.teleport(vh.id, fort.x + Math.sin(V.fort.gate) * 9, fort.z + Math.cos(V.fort.gate) * 9);
    for (let i = 0; i < 20; i++) { w2.tick({ mx: 0, mz: 0, press: 0, hold: 0 }); w2.events.length = 0; }
    const B2 = w2.active.find(e => e.captain && e.captain.id === 'vorga');
    assert.ok(warded < B2.rules.damageTaken, `warded while his warchiefs stand (${warded.toFixed(2)} < ${B2.rules.damageTaken.toFixed(2)})`);
    assert.ok(warded >= B2.rules.damageTaken * d.tuning.siege.floor - 1e-9, 'but never past the floor');
    assert.equal(w.ws.captains.vorga?.rank, 'overlord', 'his memory carries his rank');
  }
  console.log('ow-bosses: ok');
})().catch(e => { console.error(e); process.exit(1); });

'use strict';
// The open world's layered data (src/ow/data, docs/open-world/PLAN.md decision 5): the validator catches broken data
// at load; a new island is a new file with no code change; and a change to one part, trait or recipe reaches every foe
// or island that uses it and nothing else, because nothing stores a finished copy. node tests/ow-data.cjs
const assert = require('node:assert/strict');
const { readData } = require('../tools/bench/ow-data.cjs');

(async () => {
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { generateIsland } = await import('../src/ow/sim/island.ts');
  const { buildFoe } = await import('../src/ow/sim/foes.ts');
  const files = readData();
  const clone = () => structuredClone(files);
  const d = loadData(files);
  const key = name => Object.keys(files).find(k => k.endsWith('/' + name));

  // The validator: every reference resolves, and it lists every problem at once.
  {
    const f = clone();
    f[key('parts.json')].parts.find(p => p.id === 'weapon-axe').moveset = 'no-such-moveset';
    f[key('archetypes.json')].archetypes[0].traits.sleepy = 1;
    f[key('recipes/rock-fort.json')].region = 'nowhere';
    assert.throws(() => loadData(f), e => /weapon-axe.*no-such-moveset/.test(e.message) && /unknown trait sleepy/.test(e.message) && /unknown region nowhere/.test(e.message));
  }

  // A new island: one more file, the same code.
  {
    const f = clone();
    f['/data/islands/newisle.json'] = { id: 'newisle', name: 'New Isle', recipe: 'rock-fort', seed: 31337, x: 2400, z: -1800 };
    const d2 = loadData(f), I = generateIsland(d2, d2.islands.find(i => i.id === 'newisle'));
    assert.ok(I.foes.length > 0 && I.pois.some(p => p.kind === 'fort'), 'the new island is generated from its recipe, with foes and a fort');
    assert.deepEqual(generateIsland(d2, d2.islands.find(i => i.id === 'newisle')).foes, I.foes, 'the same seed gives the same island');
  }

  // Every foe of every island, built: the list a change is checked against.
  const roster = data => data.islands.filter(i => !i.placeholder).flatMap(def => {
    const I = generateIsland(data, def);
    return I.foes.map(r => ({ id: r.id, b: buildFoe(data, r.archetype, r.region, r.seed, I.traits) }));
  });
  const before = roster(d);
  assert.ok(before.length > 50, 'the islands hold foes');

  // A part changes: every foe wearing it changes, the rest stay the same.
  {
    const f = clone();
    f[key('parts.json')].parts.find(p => p.id === 'armour-helm').guard = 0.33;
    const after = roster(loadData(f));
    let wearers = 0;
    for (let i = 0; i < before.length; i++) {
      const a = before[i].b, b = after[i].b;
      assert.equal(after[i].id, before[i].id);
      if (a.parts.armour === 'armour-helm') { wearers++; assert.equal(b.guard, Math.min(0.6, a.guard - 0.1 + 0.33), `${before[i].id} wears the helm: its guard follows the part`); }
      else assert.deepEqual(b, a, `${before[i].id} has no helm: unchanged`);
    }
    assert.ok(wearers > 3, 'several foes wear the helm');
  }

  // A trait changes: every foe with it changes, the rest stay the same.
  {
    const f = clone();
    f[key('traits.json')].traits.find(t => t.id === 'brute').hpMul = 3;
    const after = roster(loadData(f));
    let brutes = 0;
    for (let i = 0; i < before.length; i++) {
      const a = before[i].b, b = after[i].b;
      if (a.traits.includes('brute')) { brutes++; assert.ok(b.hp > a.hp * 1.6, `${before[i].id} is a brute: tougher`); assert.deepEqual(b.parts, a.parts); }
      else assert.deepEqual(b, a);
    }
    assert.ok(brutes > 0, 'some foes are brutes');
  }

  // A moveset changes: every foe whose weapon uses it fights with the new one (the weapon decides the moveset).
  {
    const f = clone();
    f[key('parts.json')].parts.find(p => p.id === 'weapon-club').moveset = 'blade';
    const after = roster(loadData(f));
    for (let i = 0; i < before.length; i++) if (before[i].b.parts.weapon === 'weapon-club') assert.equal(after[i].b.moveset, 'blade');
    else assert.equal(after[i].b.moveset, before[i].b.moveset);
  }

  // A recipe changes: every island made from it changes, the others stay the same.
  {
    const f = clone();
    f[key('recipes/green-isle.json')].campsPerKm2 = 30;
    const d2 = loadData(f);
    for (const def of d.islands.filter(i => !i.placeholder)) {
      const a = generateIsland(d, def), b = generateIsland(d2, def);
      if (def.layout) assert.deepEqual(b.pois, a.pois, `${def.id} is hand-made: its places stay where they were laid`);
      else if (def.recipe === 'green-isle') assert.ok(b.pois.filter(p => p.kind === 'camp').length > a.pois.filter(p => p.kind === 'camp').length, `${def.id} gets more camps`);
      else assert.deepEqual(b.pois, a.pois, `${def.id} is another recipe: unchanged`);
    }
  }
  console.log('ow-data: ok');
})().catch(e => { console.error(e); process.exit(1); });

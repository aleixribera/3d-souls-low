'use strict';
// The Open World scaffold (src/world): the floating origin rebases far out and keeps world positions exact; islands
// load ahead of the ship's course and drop only well past (no load-drop flicker along an edge), a few at a time; a
// load the ship sails away from is let go when it lands; the grid finds near items; an instance batch adds, moves,
// removes (swap) and shifts with the origin. node tests/open-world.cjs
const assert = require('node:assert/strict');

(async () => {
  const W = await import('../src/world/index.ts');

  // Floating origin
  {
    const o = new W.FloatingOrigin(1000); const shifts = [];
    o.onRebase((dx, dz) => shifts.push([dx, dz]));
    assert.equal(o.update({ x: 900, z: 0 }), false, 'inside the radius: no rebase');
    assert.equal(o.update({ x: 25012.5, z: -40000 }), true, 'far out: it rebases');
    assert.deepEqual(shifts, [[25000, -40000]], 'onto a round number near the focus, once');
    const local = o.toLocal({ x: 25012.5, z: -40000 });
    assert.deepEqual(local, { x: 12.5, z: 0 }, 'the focus is near the scene origin');
    assert.deepEqual(o.toWorld(local), { x: 25012.5, z: -40000 }, 'and maps back to its exact world position');
  }

  // Streaming
  {
    const loads = [], drops = [], pending = new Map();
    const host = {
      load: island => new Promise(res => { loads.push(island.id); pending.set(island.id, () => res({ id: island.id })); }),
      unload: island => drops.push(island.id),
    };
    const isles = [{ id: 'near', x: 0, z: 1000, radius: 200 }, { id: 'ahead', x: 3000, z: 0, radius: 200 },
      { id: 'behind', x: -3000, z: 0, radius: 200 }, { id: 'side', x: 0, z: -1500, radius: 200 }];
    const s = new W.IslandStreamer(isles, host, { loadAt: 900, lookAhead: 60, dropAt: 1500, parallel: 1 });
    const flush = async id => { pending.get(id)(); pending.delete(id); await new Promise(r => setImmediate(r)); };
    s.update(0, 0);
    assert.deepEqual(loads, ['near'], 'standing: only the island within reach loads, one at a time');
    await flush('near');
    assert.equal(s.state('near'), 'ready', 'it lands');
    // sailing fast toward `ahead`: it loads early (speed x lookAhead), `behind` does not
    s.update(0, 0, 60, 0);
    assert.deepEqual(loads, ['near', 'ahead'], `at speed, the island on the course loads early (${loads})`);
    // turned away before it landed, far from it: dropped; the load that lands later is let go at once
    s.update(-2000, 0, -60, 0);
    await flush('ahead');
    assert.equal(s.state('ahead'), 'far', 'sailed away while it loaded: not kept');
    assert.ok(drops.includes('ahead'), 'and its late scene is unloaded');
    // hysteresis: past loadAt but inside dropAt, a ready island stays
    const t = new W.IslandStreamer([{ id: 'edge', x: 0, z: 0, radius: 100 }], { load: async () => 1, unload: () => drops.push('edge') }, { loadAt: 500, lookAhead: 0, dropAt: 900, parallel: 2 });
    t.update(550, 0); await new Promise(r => setImmediate(r));
    assert.equal(t.state('edge'), 'ready', 'loaded inside loadAt');
    for (const x of [650, 700, 650, 900, 700]) t.update(x, 0);
    assert.equal(t.state('edge'), 'ready', 'sailing along the edge between loadAt and dropAt keeps it');
    t.update(1100, 0);
    assert.equal(t.state('edge'), 'far', 'past dropAt it goes');
    assert.throws(() => new W.IslandStreamer([], host, { loadAt: 10, lookAhead: 0, dropAt: 5, parallel: 1 }), /hysteresis/, 'dropAt must exceed loadAt');
  }

  // Grid
  {
    const g = new W.SpatialGrid(50), found = [];
    g.set(1, 10, 10); g.set(2, 400, 400); g.set(3, -30, 20);
    g.near(0, 0, 60, i => found.push(i));
    assert.deepEqual(found.sort(), [1, 3], 'near finds the close items, not the far one');
    g.set(1, 500, 500); found.length = 0; g.near(0, 0, 60, i => found.push(i));
    assert.deepEqual(found, [3], 'a moved item leaves its old cell');
    g.remove(3); assert.equal(g.size, 2, 'removed (two left)');
  }

  // Instancing
  {
    const THREE = await import('three');
    const b = new W.InstanceBatch(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 2);
    const at = (x, z) => new THREE.Matrix4().makeTranslation(x, 0, z);
    const h = [b.add(at(0, 0)), b.add(at(10, 0)), b.add(at(20, 0))];
    assert.equal(b.count, 3, 'grows past its first capacity');
    b.remove(h[0]);
    assert.equal(b.count, 2, 'removed');
    b.set(h[2], at(99, 0));
    const m = new THREE.Matrix4(), xs = [];
    for (let i = 0; i < b.count; i++) { b.mesh.getMatrixAt(i, m); xs.push(m.elements[12]); }
    assert.deepEqual(xs.sort((a, c) => a - c), [10, 99], 'the swap kept the right copies, and a handle still moves its own');
    b.shift(5, 0); b.commit();
    for (let i = 0; i < b.count; i++) { b.mesh.getMatrixAt(i, m); xs[i] = m.elements[12]; }
    assert.deepEqual(xs.sort((a, c) => a - c), [5, 94], 'an origin shift moves every copy');
    assert.ok(b.mesh.boundingSphere && b.mesh.boundingSphere.radius > 40, 'the culling sphere covers the batch');
  }
  console.log('Open World scaffold: floating origin, streaming ahead with hysteresis, grid, instancing passed.');
})().catch(e => { console.error(e); process.exit(1); });

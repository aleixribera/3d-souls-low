'use strict';
// Way-finding audit (pass 283, docs/story/way-finding.md; Aleix's note 12): for each zone of a Story level, from where the
// player walks into it (the level's start, or the way out of the zone before), can a player standing there see the zone's
// way on (either fire bowl of its `way`, js/scene.js), through the walls, houses, floors and props as the game has them?
// Prints one row a zone: its entrance, the way on, the distance, how many bowls are in sight, and the angle off the
// player's facing as they walk in (the camera's view holds about 35 degrees either side). Exit 1 if any way is hidden
// from its entrance that is not on the level pass's list (WAIT below: the zones only moved geometry can open).
// node tools/way-sight.cjs [corvel|gull-rock ...]
const vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 5 });
const run = code => vm.runInContext(code, ctx);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['corvel'];   // (Gull Rock has no fights since pass 313)
// Hidden from the entrance by the street's own shape: the level pass after pass 278 opens them (docs/story/way-finding.md,
// "For the level pass"). A zone leaves this list when its row reads in sight.
const WAIT = new Set((process.env.WAIT || '').split(',').filter(Boolean));
let bad = 0;
for (const id of ids) {
  const rows = run(`(() => {
    const L = STORY_LEVELS.find(l => l.id === ${JSON.stringify(id)}), T = terrainFor(L);
    world = makeWorld(L, { terrain: T, solids: T.solids, slabs: T.slabs, gates: [], traps: [] });
    const W = CONFIG.rooms.way, body = (x, z, y) => ({ x, z, y: world.floorY(x, z, y ?? 30), height: 2 });
    const mid = w => [w.x, w.z];
    return L.gated.filter(z => z.way).map((z, i, all) => {
      // the entrance: the level's start, or the spot of this zone's ground (on its floor, 1 m or more inside) nearest the
      // way out of the zone before, where a player walking on first stands in it
      const zy = z.floor ?? (z.enemies[0].spawn.y || 0), w = z.way;
      let from = [L.start.x, L.start.z];
      if (i) {
        const p = mid(all[i - 1].way), tri = z.trigger, poly = Array.isArray(tri[0]) ? tri : [[tri[0], tri[2]], [tri[1], tri[2]], [tri[1], tri[3]], [tri[0], tri[3]]];
        const xs = poly.map(q => q[0]), zs = poly.map(q => q[1]);
        let best = Infinity;
        for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.5) for (let q = Math.min(...zs); q <= Math.max(...zs); q += 0.5) {
          if (!inArea(tri, x, q) || polyDist(poly, x, q) < 1 || Math.abs(world.floorY(x, q, zy + 1) - zy) > 0.6) continue;
          const d = Math.hypot(x - p[0], q - p[1]);
          if (d < best) { best = d; from = [x, q]; }
        }
      }
      const fy = world.floorY(from[0], from[1], i ? zy + 1 : 30);
      const eye = { x: from[0], z: from[1], y: fy, height: 2 };
      const wy = world.floorY(w.x, w.z, w.y ?? 30), half = Math.max(0.6, w.width / 2 - W.inset);
      const bowls = gateEnds(w, half).map(([x, z]) => ({ x, z, y: wy + W.post + 0.5 - 2 * 0.75, height: 2 }));
      const seen = bowls.filter(b => !lineBlocked(eye, b, 'all')).length;
      // what stands in the way of each hidden bowl, nearest first: a prop a pass may move; a wall or house the level pass
      const ya = eye.y + 1.5, by = b => b.y + 1.5;
      const hides = bowls.map(b => [...world.solids.filter(q => !q.low).map(q => ({ q, t: segBox3(eye.x, ya, eye.z, b.x - eye.x, by(b) - ya, b.z - eye.z, q) })), ...world.slabs.map(q => ({ q: { ...q, kind: 'floor' }, t: segBox3(eye.x, ya, eye.z, b.x - eye.x, by(b) - ya, b.z - eye.z, q) }))]
        .filter(h => h.t <= 1).sort((p, q) => p.t - q.t).slice(0, 1).map(h => \`\${h.q.kind || 'solid'}@\${(eye.x + (b.x - eye.x) * h.t).toFixed(0)},\${(eye.z + (b.z - eye.z) * h.t).toFixed(0)}\`)[0] || '');
      // the facing as they walk in: from the way before (or the start's own yaw) toward the zone's middle
      const tri = z.trigger, pts = Array.isArray(tri[0]) ? tri : [[tri[0], tri[2]], [tri[1], tri[3]]];
      const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const face = i ? Math.atan2(cx - from[0], cz - from[1]) : L.start.yaw, to = Math.atan2(w.x - from[0], w.z - from[1]);
      const off = Math.abs(Math.atan2(Math.sin(to - face), Math.cos(to - face))) * 180 / Math.PI;
      return { zone: z.id, from: from.map(v => +v.toFixed(1)), way: [+w.x.toFixed(1), +w.z.toFixed(1)], dist: Math.hypot(w.x - from[0], w.z - from[1]), seen, off, hides };
    });
  })()`);
  console.log(`\n${id}: zone, entrance -> way on, distance, bowls in sight (of 2), degrees off the facing walking in`);
  for (const r of rows) {
    const ok = r.seen > 0, wait = WAIT.has(r.zone);
    if (!ok && !wait) bad++;
    console.log(`  ${ok ? 'in sight' : wait ? 'level pass' : 'HIDDEN  '}  ${r.zone.padEnd(12)} (${r.from}) -> (${r.way})  ${r.dist.toFixed(1).padStart(5)} m  ${r.seen}/2  ${r.off.toFixed(0).padStart(3)} deg${r.seen < 2 ? '  hidden by ' + r.hides.filter(Boolean).join(', ') : ''}`);
  }
}
if (bad) { console.log(`\n${bad} way(s) on hidden from their entrance`); process.exit(1); }

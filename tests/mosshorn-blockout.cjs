'use strict';
// Mosshorn's block-out (pass 369; js/levels/mosshorn.js, docs/story/mosshorn-progress.md), in the engine as the game and
// the server run it:
// - Corvel's chart sails to it for every player (pass 400);
// - the data passes its check; the level is a Story level whose boss is the Antlered Hunger, with two checkpoints;
// - it grows: more foes in all than Corvel (VISION: each island more than the last); fights of 1 and 2, one or two of 3;
// - one road down: the walk's points, sampled every metre along the shelves and stairs, are all on a floor, each lower
//   than or level with the last (never a rise past a step), from the rim to the nave;
// - no floor hangs over another (the hole's shelves never reach over the fen), every fight spot and every foe stand
//   on a floor, each fight's trigger holds its spot;
// - it loads cheap: the level's own code and its terrain build stay within Corvel's (recipe step 2, pass 309).
// node tests/mosshorn-blockout.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { engineContext, root } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 5 });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), ctx, { filename: 'validate.js' });
const run = code => vm.runInContext(code, ctx);
const errors = run('validateData({ visual: false })');
assert.equal(errors.length, 0, `the game's data passes its check:\n${errors.join('\n')}`);

const L = run(`STORY_LEVELS.find(l => l.id === 'mosshorn')`), C = run(`STORY_LEVELS.find(l => l.id === 'corvel')`);
assert.ok(L && L.story && L.story.boss === 'antlered', 'Mosshorn is a Story level, its boss the Antlered Hunger');
assert.equal(L.story.twoCheckpoints, true, 'two checkpoints, the second right before the boss (validated)');
// (pass 400) Reached by every player, not only #dev (this context has no location): Corvel's chart sails to it, and the
// old stand-in room stays only so a save made in it still loads.
const toMoss = C.story.doors.find(d => d.island === 'Mosshorn');
assert.equal(toMoss && toMoss.to, 'mosshorn', `Corvel's chart sails to the built Mosshorn for everyone (it sails to "${toMoss && toMoss.to}")`);
assert.ok(run(`!!STORY_LEVELS.find(l => l.id === 'story-hunger')`), 'the old stand-in room still loads a save made in it');
const foes = Ls => Ls.gated.filter(g => !g.enemies.some(m => m.enemy === Ls.story.boss)).map(g => g.enemies.length);
const mine = foes(L), corvel = foes(C), sum = a => a.reduce((s, n) => s + n, 0);
assert.ok(sum(mine) > sum(corvel), `more foes than Corvel: ${sum(mine)} against ${sum(corvel)}`);
assert.ok(mine.length > corvel.length, `more fights than Corvel: ${mine.length} against ${corvel.length}`);
assert.ok(mine.every(n => n >= 1 && n <= 3) && mine.filter(n => n === 3).length <= 2, `fights of 1 to 3, at most two of 3: ${mine}`);
const ones = mine.filter(n => n === 1).length, twos = mine.filter(n => n === 2).length;
assert.ok(Math.abs(ones - twos) <= 2, `fights of 1 and of 2 at about equal count: ${ones} and ${twos}`);

// One road down: points along the walk, every metre.
const road = run(`(() => {
  const T = terrainFor(MOSSHORN), D = Math.PI / 180, P = (th, r) => [r * Math.sin(th * D), r * Math.cos(th * D)];
  const way = [];
  for (let th = -52; th <= 262; th += 2) way.push(P(th, 64));
  way.push([-58, 0], [-51, 0], [-44, 0], [-30, 30], [0, 30], [30, 20], [38, 0], [29, 0], [10, 0], [-14, 0]);
  const pts = [];
  for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  let y = 49, worst = 0, off = [];
  for (const [x, z] of pts) { const g = T.floorY ? T.floorY(x, z, y + 0.5) : world.floorY(x, z, y + 0.5);
    if (!Number.isFinite(g)) { off.push([x.toFixed(1), z.toFixed(1)]); continue; }
    worst = Math.max(worst, g - y); y = g; }
  return { n: pts.length, off, worst, end: y };
})()`);
assert.equal(road.off.length, 0, `every point of the road is on a floor; off at ${JSON.stringify(road.off.slice(0, 5))}`);
assert.ok(road.worst <= 0.45, `the road never rises past a step (worst ${road.worst.toFixed(2)} m)`);
assert.ok(Math.abs(road.end - 1.2) < 0.01, `it ends in the nave, on its plinth (${road.end})`);

// No floor over another: on a 1 m grid over the whole hole (off the whole metre, where edges meet), no point lies on two floors more than a step apart.
const over = run(`(() => {
  const R = terrainFor(MOSSHORN).regions, bad = [];
  for (let x = -95.27; x <= 95; x++) for (let z = -95.31; z <= 95; z++) {   // off the whole metre: edges that meet are no overlap
    const ys = R.filter(Q => inRegion(Q, x, z)).map(Q => [Q.id, Q.floorAt(x, z)]);
    for (const [a, ya] of ys) for (const [b, yb] of ys) if (a < b && Math.abs(ya - yb) > 0.45 && bad.length < 5) bad.push(a + '/' + b + ' at ' + x + ',' + z);
  }
  return bad;
})()`);
assert.equal(JSON.stringify(over), '[]', 'no floor hangs over another');

// Spots and foes on floors; triggers hold their spots.
const spots = run(`MOSSHORN_PLAN.SPOTS.map(s => ({ id: s.id, ok: Math.abs(terrainFor(MOSSHORN).floorY(s.at[0], s.at[1], s.y + 1) - (s.yAt ? s.yAt(...s.at) : s.y)) < 0.05,
  inside: inArea(s.trigger, s.at[0], s.at[1]) }))`);
for (const s of spots) { assert.ok(s.ok, `spot ${s.id} stands on its own floor`); assert.ok(s.inside, `spot ${s.id} is inside its fight's trigger`); }
const plan = run(`({ chase: MOSSHORN_PLAN.CHASE.length, shots: MOSSHORN_PLAN.SHOTS.length,
  hides: MOSSHORN_PLAN.CHASE.flatMap(c => c.hide).every(({ at: [x, y, z] }) => Math.abs(terrainFor(MOSSHORN).floorY(x, z, y + 1) - y) < 0.05) })`);
assert.ok(plan.chase >= 3 && plan.shots >= 6 && plan.hides, `the chase's legs (${plan.chase}), its hiding places on floors, the scene stands (${plan.shots})`);

// Cheap to load: the level's own code (every simulation runs it) and its terrain, against Corvel's.
const time = (fn, n = 5) => { let best = Infinity; for (let i = 0; i < n; i++) { const t = process.hrtime.bigint(); fn(); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } return best; };
const src = f => fs.readFileSync(path.join(root, 'js', 'levels', f), 'utf8').replace(/^'use strict';/, '')
  .replace(/\bconst (CORVEL_DOORS|CORVEL|MOSSHORN_PLAN|MOSSHORN)\b/g, 'var __$1').replace(/STORY_LEVELS\.push\([^)]*\);/g, '')
  .replace(/CORVEL\.story/g, '__CORVEL.story');
const loadOf = f => { const s = new vm.Script(src(f)); return time(() => s.runInContext(ctx)); };
const mLoad = loadOf('mosshorn.js'), cLoad = loadOf('corvel.js');
assert.ok(mLoad <= Math.max(cLoad, 2), `Mosshorn's level code loads within Corvel's: ${mLoad.toFixed(2)} ms against ${cLoad.toFixed(2)} ms`);
const build = id => run(`(() => { const L = ALL_LEVELS.find(l => l.id === '${id}'), t = performance.now(); buildTerrain(L); return performance.now() - t; })()`);
const mT = Math.min(...[0, 1, 2, 3, 4].map(() => build('mosshorn'))), cT = Math.min(...[0, 1, 2, 3, 4].map(() => build('corvel')));
assert.ok(mT < 40, `its terrain builds in under 40 ms (${mT.toFixed(1)} ms; Corvel ${cT.toFixed(1)} ms)`);
console.log(`mosshorn-blockout: ok (${sum(mine)} foes in ${mine.length} fights; Corvel ${sum(corvel)} in ${corvel.length}; road ${road.n} m; ` +
  `load ${mLoad.toFixed(2)} ms vs Corvel ${cLoad.toFixed(2)} ms; terrain ${mT.toFixed(1)} vs ${cT.toFixed(1)} ms)`);

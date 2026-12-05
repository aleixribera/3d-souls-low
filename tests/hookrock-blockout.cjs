'use strict';
// Hook Rock's block-out (pass 370, PLAN S5, docs/story/island-recipe.md step 2), in the engine as the game and the
// server load it:
// - it is behind #dev: a blockout level no door or campaign leads to (the chart's Hook Rock is still the stand-in room);
// - 13 fights and Bertil's yard, 22 foes (more than Mosshorn's 19), fights of 1 and 2 about equal, one of 3;
// - every fight of two or three is a riot: both sides in it (js/levels/hookrock-foes.js `side`);
// - two checkpoints, the second in the zone right before Bertil's; no gates, every zone a lit way;
// - its load stays cheap (recipe step 2): its file's work at load no more than Corvel's, its terrain within twice his.
// node tests/hookrock-blockout.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 5 });
const run = code => vm.runInContext(code, ctx);
const L = run("STORY_LEVELS.find(l => l.id === 'hookrock')");
assert.ok(L && L.story && L.story.boss === 'giant' && !L.blockout, 'hookrock is a Story level for players, Bertil its boss');
// (pass 407) Reached in the road's order: Mosshorn's nave door sails on to it, for every player (this context has no #dev).
const M = run("STORY_LEVELS.find(l => l.id === 'mosshorn')"), out = M.story.doors.find(d => d.id === 'mh-out');
assert.equal(out && out.to, 'hookrock', `Mosshorn's end sails on to Hook Rock (it sails to "${out && out.to}")`);
assert.ok(run("!!STORY_LEVELS.find(l => l.id === 'story-giant')"), 'the old stand-in room still loads a save made in it');

const FOES = run('HOOKROCK_FOES'), KINDS = run('HOOKROCK_KINDS');
const fights = L.gated.filter(g => g.id !== 'hr-bertil');
assert.equal(fights.length, 13, '13 fights before the boss');
assert.equal(L.gated[L.gated.length - 1].id, 'hr-bertil', 'Bertil last');
const sizes = Object.values(FOES).map(F => F.foes.length), total = sizes.reduce((a, b) => a + b, 0);
assert.equal(total, 22, '22 foes (Corvel 15, Mosshorn 19)');
assert.ok(sizes.filter(n => n === 3).length === 1 && Math.abs(sizes.filter(n => n === 1).length - sizes.filter(n => n === 2).length) <= 2, `fight sizes ${sizes}`);
for (const [id, F] of Object.entries(FOES)) {
  for (const f of F.foes) assert.ok(KINDS[f.kind], `${id}: kind ${f.kind} is one of the island's`);
  const z = fights.find(g => g.id === `hr-${id}`);
  assert.ok(z && z.enemies.length === F.foes.length, `${id}: its zone stands its foes`);
  if (F.foes.length < 2 || id === 'light-foot') continue;   // the Turnkey and his Hound hunt together
  const sides = new Set(F.foes.map(f => KINDS[f.kind].side));
  assert.equal(sides.size, 2, `${id}: a riot has both sides in it`);
}
const cps = L.gated.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0);
assert.equal(cps.map(i => L.gated[i].id).join(), 'hr-laundry,hr-landing', 'lanterns (the checkpoints) after the Trusty and before Bertil');
for (const g of L.gated) { assert.ok(!g.gate, `${g.id}: no gate`); assert.ok(g.way, `${g.id}: a lit way on`); }

// Load: the level file's own work, which runs in every simulation a test builds (pass 309), against Corvel's; and its
// terrain, built when the level is played, within twice Corvel's (its shaped floors cost more than Corvel's rects).
const fs = require('node:fs'), path = require('node:path');
const evalCost = file => { const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', file), 'utf8').replace(/^STORY_LEVELS\.push\(.*$/m, '');
  const fn = vm.runInContext(`(() => { ${src} })`, ctx), t = performance.now(); for (let i = 0; i < 20; i++) fn(); return (performance.now() - t) / 20; };
const best = f => Math.min(f(), f(), f());   // the least of three samples: a GC pause under a parallel run isn't the level's cost
const fileHr = best(() => evalCost('hookrock.js')), fileCv = best(() => evalCost('corvel.js'));
const time = id => run(`(() => { const L = ALL_LEVELS.find(l => l.id === '${id}'); terrainFor(L); const t = performance.now();
  for (let i = 0; i < 20; i++) buildTerrain(L); return (performance.now() - t) / 20; })()`);
const hr = best(() => time('hookrock')), cv = best(() => time('corvel'));
console.log(`level file: hookrock ${fileHr.toFixed(2)} ms, corvel ${fileCv.toFixed(2)} ms; terrain build: hookrock ${hr.toFixed(2)} ms, corvel ${cv.toFixed(2)} ms`);
assert.ok(fileHr <= fileCv, `Hook Rock's file (${fileHr.toFixed(2)} ms) costs no more than Corvel's (${fileCv.toFixed(2)} ms) at load`);
assert.ok(hr <= cv * 2 + 2, `Hook Rock's terrain (${hr.toFixed(1)} ms) within twice Corvel's (${cv.toFixed(1)} ms)`);
// (pass 403) A scene a trigger starts sets the player on the floor at its `then.at`, from wherever on the trigger he
// stood: Bertil's entrance starts at the yard stair's foot, 4 m under the yard, and once left him under its floor to
// fall through the island (tools/island-walk.cjs). placeThen's rule: the floor at at[2], else up to a step above him.
{
  const { createSimulation } = require('../server/headless.cjs');
  for (const id of ['hookrock', 'corvel']) {
    const sim = createSimulation({ seed: 7 }), g = n => sim.inspect().Game.update.constructor('return ' + n)();
    sim.start('level', id);
    const world = g('world'), Lv = g(`ALL_LEVELS.find(l => l.id === '${id}')`);
    for (const c of Lv.story.cutscenes.filter(c => c.trigger && c.then && c.then.at)) {
      const T = c.trigger, pts = Array.isArray(T[0]) ? T : [[T[0], T[2]], [T[1], T[2]], [T[1], T[3]], [T[0], T[3]]];
      const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length;
      const at = c.then.at, top = world.floorY(at[0], at[1], 999);
      let checked = 0;
      for (const q of [...pts, [cx, cz]]) {
        const x = q[0] + (cx - q[0]) * 0.1, z = q[1] + (cz - q[1]) * 0.1, y = world.floorY(x, z, 999);
        if (!Number.isFinite(y)) continue;
        checked++;
        const landed = world.floorY(at[0], at[1], at.length > 2 ? at[2] + 0.5 : y + 2);
        assert.ok(Number.isFinite(landed) && Math.abs(landed - top) < 0.05, `${id} ${c.id}: from ${x.toFixed(1)}, ${z.toFixed(1)} (y ${y.toFixed(1)}) the scene sets him at y ${landed}, the floor there is ${top}`);
      }
      assert.ok(checked > 0, `${id} ${c.id}: its trigger stands on a floor`);
    }
  }
}
console.log('hookrock-blockout: ok');

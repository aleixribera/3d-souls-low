'use strict';
// Way-finding in the Story's islands (pass 283, docs/story/way-finding.md; Aleix's notes 12-13), in the engine as the game
// and the server run it:
// - no gate or barricade in Corvel, Gull Rock, Hook Rock (pass 370) or Mosshorn (pass 369): every zone's foes are its roadblock, and every zone has a lit `way` on;
//   but a miniboss (a foe on a boss's model budget) may hold a barricade across the way (pass 456, Aleix: "Miniboss is
//   easily skippable and easy to pass by"), so he can't be walked past;
// - a Story level is won once its boss is down, even with a fight run past (no ship held shut by a skipped street);
// - every scene of theirs ends facing a goal (its glow, js/story-goal.js), and each ends on a boss's fall shows the ship;
// - from each zone's entrance its way on is in sight (tools/way-sight.cjs, exit 0).
// node tests/way-finding.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { engineContext } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 5 });
const run = code => vm.runInContext(code, ctx);
for (const id of ['gull-rock', 'corvel', 'hookrock', 'mosshorn', 'confettikey', 'wreckthrone', 'guststrait', 'bellbrawl']) {   // (pass 370) Hook Rock's block-out, (pass 369) Mosshorn's, (pass 440) Confetti Key's, (pass 436) the Wreck Throne's, (pass 432) Gust Strait's, (pass 444) Bellbrawl's
  const L = run(`STORY_LEVELS.find(l => l.id === '${id}')`);
  for (const z of L.gated) {
    const held = z.enemies.some(m => { const d = run(`ENEMY_BY_ID[${JSON.stringify(m.enemy)}]`), M = d && d.model && run(`MODEL_DEFS[${JSON.stringify(d.model)}]`); return !!(M && M.budget === 'boss'); });
    assert.ok(!z.gate || (held && z.gate.style === 'barricade'), `${id} ${z.id}: no gate, its foes are the roadblock (only a miniboss holds a barricade)`);
    assert.ok(z.way, `${id} ${z.id}: its way on is marked`);
  }
  for (const c of L.story.cutscenes) assert.ok(c.then && c.then.goal, `${id} scene ${c.id}: ends facing a goal`);
  assert.ok(L.story.cutscenes.some(c => c.at === 'end'), `${id}: a scene plays when the boss falls (level 0: when its course is done)`);
  if (L.course) { assert.ok(L.gated.length === 0, `${id}: a course level (pass 313) has no fights, won by its course`); continue; }
  // won by the boss's zone alone
  const won = run(`(() => { const L = STORY_LEVELS.find(l => l.id === '${id}');
    const zones = L.gated.map(g => ({ members: g.enemies, gate: { open: g.enemies.some(m => m.enemy === L.story.boss) } }));
    return [levelWon(L, zones), levelWon(L, zones.map(z => ({ ...z, gate: { open: !z.gate.open } })))]; })()`);
  assert.equal(JSON.stringify(won), "[true,false]", `${id}: won when the boss is down, not before`);
}
execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'way-sight.cjs')], { stdio: 'inherit' });
console.log('way-finding: ok');

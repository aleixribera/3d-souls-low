'use strict';
// Way-finding in the Story's islands (pass 283, docs/story/way-finding.md; Aleix's notes 12-13), in the engine as the game
// and the server run it:
// - no gate or barricade in Corvel, Gull Rock, Hook Rock (pass 370) or Mosshorn (pass 369): every zone's foes are its roadblock, and every zone has a lit `way` on;
//   but a miniboss (a foe on a boss's model budget) may hold a barricade across the way (pass 456, Aleix: "Miniboss is
//   easily skippable and easy to pass by"), so he can't be walked past;
// - a Story level is won once its boss is down, even with a fight run past (no ship held shut by a skipped street);
// - every scene of theirs ends facing a goal (its glow, js/story-goal.js);
// - (pass 455, Aleix: "Don't spam cutscenes everywhere"; STORY.md "How it is told") every built island plays scenes only at
//   the moments that earn one: its opening, the boss's entrance (the scene frames the boss), the boss's fall, the Story's
//   first lantern, the sail. No scene before an ordinary fight, no foe's pan, no second scene of a kind on one island;
//   a level won with no closing scene hands the way on without one (tests/suite-gull-rock.js);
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
  if (L.course) { assert.ok(L.gated.length === 0, `${id}: a course level (pass 313) has no fights, won by its course`); continue; }
  // won by the boss's zone alone
  const won = run(`(() => { const L = STORY_LEVELS.find(l => l.id === '${id}');
    const zones = L.gated.map(g => ({ members: g.enemies, gate: { open: g.enemies.some(m => m.enemy === L.story.boss) } }));
    return [levelWon(L, zones), levelWon(L, zones.map(z => ({ ...z, gate: { open: !z.gate.open } })))]; })()`);
  assert.equal(JSON.stringify(won), "[true,false]", `${id}: won when the boss is down, not before`);
}
// The scenes that earn their place, on every built island (the stand-ins and the tests' greyboxes are `story-*`).
// A boss arena (`*-boss-arena`, passes 500 & 502) sits in STORY_LEVELS only for the lookup: it has no `story`, no `gated`, and no scenes.
const scenes = run(`STORY_LEVELS.filter(L => L.story && !L.id.startsWith('story-')).map(L => {
  const bz = L.gated.find(g => g.enemies.some(m => m.enemy === L.story.boss)), b = bz && bz.enemies.find(m => m.enemy === L.story.boss).spawn;
  return { id: L.id, boss: bz ? bz.id : null, cuts: L.story.cutscenes.map(c => ({ id: c.id, kind: c.at || (c.lantern ? 'lantern' : c.trigger ? 'trigger' : '?'),
    cast: c.cast || null, around: c.shots[0].around || null, toBoss: b && c.then && c.then.goal ? Math.hypot(c.then.goal[0] - b.x, c.then.goal[2] - b.z) : null })) }; })`);
assert.ok(scenes.length >= 14, `every built island is checked (${scenes.length})`);
let lanterns = 0;
for (const L of scenes) {
  const of = k => L.cuts.filter(c => c.kind === k);
  assert.ok(of('start').length <= 1 && of('end').length <= 1 && of('trigger').length <= 1, `${L.id}: one opening, one entrance, one fall at most (${L.cuts.map(c => c.id)})`);
  assert.ok(L.cuts.every(c => ['start', 'end', 'trigger', 'lantern'].includes(c.kind)), `${L.id}: every scene is an opening, an entrance, a fall or a lantern`);
  for (const c of of('trigger')) assert.ok(L.boss && typeof c.toBoss === 'number' && c.toBoss < 10 && (!c.cast || c.cast === L.boss), `${L.id} ${c.id}: a scene in play is the boss's entrance, framing him (${c.toBoss && c.toBoss.toFixed(1)} m), never a crowd's`);
  for (const c of of('end')) assert.ok(c.around === L.boss, `${L.id} ${c.id}: the closing scene opens on the boss's fall`);
  lanterns += of('lantern').length;
}
assert.ok(lanterns <= 1, `only the Story's first lantern gets a scene (${lanterns})`);
execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'way-sight.cjs')], { stdio: 'inherit' });
console.log('way-finding: ok');

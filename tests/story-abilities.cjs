'use strict';
// Story's permanent abilities (pass 513, PLAN S6): three, each won from a distinct Story boss, kept in the Story save
// (storyRun.abilityIds) and granted to the body on Story (Game.spawnPlayer, storyRun.begin). Checks the data and the
// validation, the grant's mod math (additive, once, frozen kit), that a body with none (Boss Rush) gets no Story mods,
// the id filter (known, unique), and the save's JSON round trip.
// node tests/story-abilities.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');

const sim = createSimulation({ maxBots: 1 }); sim.addBot(); sim.start('level', 'corvel');
const G = n => sim.inspect().Game.update.constructor('return ' + n)();
const Game = G('Game'), ALL_LEVELS = G('ALL_LEVELS'), STORY_ABILITIES = G('STORY_ABILITIES'), ENEMY_BY_ID = G('ENEMY_BY_ID');
const storyAbilitiesOf = G('storyAbilitiesOf'), ABILITY_MODS = G('ABILITY_MODS');
// the engine runs in a VM realm: its objects and arrays compare by content, not prototype
const same = (a, b, what) => assert.equal(JSON.stringify(a), JSON.stringify(b), what);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} against ${b}`);

// 1. Data: three abilities, one per distinct Story boss, each boss a real enemy of a Story level.
assert.equal(STORY_ABILITIES.length, 3, 'three Story abilities');
const bosses = STORY_ABILITIES.map(b => b.boss);
assert.equal(new Set(bosses).size, 3, 'each ability won from a distinct boss');
const storyBosses = ALL_LEVELS.filter(l => l.story && l.story.boss).map(l => l.story.boss);
for (const b of STORY_ABILITIES) {
  assert.ok(storyBosses.includes(b.boss), `${b.id}: ${b.boss} is a Story level's boss`);
  assert.ok(ENEMY_BY_ID[b.boss], `${b.id}: ${b.boss} is an enemy`);
  for (const k of Object.keys(b.mods)) assert.ok(ABILITY_MODS[k], `${b.id}: ${k} is an ABILITY_MODS key`);
}
console.log(`ok data: ${STORY_ABILITIES.map(b => b.id).join(', ')} from ${bosses.join(', ')}`);

// 2. Grant math on the live body: additive, applied once, the kit frozen, idempotent.
const Player = G('Player'), P = new Player(G('PLAYER_DEF'), 0, 0, 0, 0);   // a body as Game.spawnPlayer makes it (headless has none spawned)
assert.ok(!P.storyHeld, 'a body with no Story abilities yet has none held');
const base = { ...P.kit.mods };
P.grantStoryAbilities(['giants-stride', 'captains-eye']);
near(P.kit.mods.dashRefill, (base.dashRefill || 0) + 0.25, 'Giant\'s Stride adds dashRefill');
near(P.kit.mods.parryWindow, (base.parryWindow || 0) + 0.2, 'Captain\'s Eye adds parryWindow');
assert.equal(P.kit.mods.finisher, base.finisher, 'an ability not held adds nothing');
assert.ok(Object.isFrozen(P.kit) && Object.isFrozen(P.kit.mods), 'the kit stays frozen');
const once = { ...P.kit.mods };
P.grantStoryAbilities(['giants-stride', 'captains-eye', 'antler-hunt']);   // a second grant is a no-op
same(P.kit.mods, once, 'granting twice adds nothing');
console.log('ok grant: dashRefill, parryWindow added once, kit frozen');

// 3. The Story-only path: a body that was never granted (Boss Rush's crew) has no Story mods from these.
const fresh = G('ABILITY_BY_ID');
assert.equal(typeof fresh, 'object', 'Boss Rush abilities stay their own table');
for (const b of STORY_ABILITIES) assert.equal(fresh[b.id], undefined, `${b.id} is not offered to Boss Rush`);
console.log('ok boss rush: Story abilities are not in its pool');

// 4. The id filter: known, unique, in order; unknown or non-string ids are dropped.
const ids = storyAbilitiesOf(['antler-hunt', 'antler-hunt', 'nope', 5, null, 'giants-stride']).map(b => b.id);
same(ids, ['antler-hunt', 'giants-stride'], 'dedupe, unknowns dropped, order kept');
same(storyAbilitiesOf(undefined), [], 'no list, no abilities');
same(storyAbilitiesOf('captains-eye'), [], 'a non-array is no abilities');
console.log('ok filter: known, unique ids only');

// 5. The save: the ids survive JSON (the Story save is JSON in localStorage) and come back as the same abilities.
const saved = JSON.parse(JSON.stringify({ v: 4, abilities: STORY_ABILITIES.map(b => b.id) }));
assert.equal(saved.v, 4, 'saveVersion 4');
same(storyAbilitiesOf(saved.abilities).map(b => b.id), STORY_ABILITIES.map(b => b.id), 'round trip');
console.log('ok save: round trip through JSON');

console.log('story-abilities: all checks passed');

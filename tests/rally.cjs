'use strict';
// Healing with no magic (pass 409, docs/combat-freeflow.md "Healing, no magic"; CONFIG.rally, Player.rallyStep and
// rallyLanded, js/world.js levelLanterns): no flask anywhere; health a blow took shows as rally, won back by landing
// blows until it drains; the first blow on a stunned boss heals a chunk, once a stun; a Finishing Blow heals a chunk; and
// every Story level's checkpoints are lanterns on a floor, on the way.
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const realm = sim => name => sim.inspect().Game.update.constructor('return ' + name)();

const sim = createSimulation({ seed: 7 }), g = realm(sim);
sim.start('arena', 'ostrey');
const Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), CONFIG = g('CONFIG'), ES = g('ES'), R = CONFIG.rally;
const e = sim.inspect().Game.enemies[0], still = { x: 0, z: 0, has: false };
const body = (ids = []) => { const p = new Player(PLAYER_DEF, e.x, e.z + e.radius + 1, Math.PI, e.y); p.ctl = new Proxy({}, { get: () => () => false }); if (ids.length) p.grantAbilities(ids); return p; };
const step = (p, s) => { for (let t = 0; t < s - 1e-9; t += 1 / 60) p.update(1 / 60, still, [], null); };
const near = (a, b, what, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${what}: ${a} is not ${b}`);

// No flask: none in the inventory, no key for one, no item at all.
assert.equal(PLAYER_DEF.inventory.length, 0, 'no flask in the inventory');
assert.equal(Object.keys(g('ITEMS')).length, 0, 'no item to use');
assert.ok(!/flask:/.test(require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/input.js'), 'utf8')), 'no flask key: E is free');

// Rally: a blow's loss turns grey, held `hold` s, then drains; landing blows win it back, never past it.
{
  const p = body(), M = p.maxHp, light = { attackId: 'light1', riposte: false, heavy: false, charge: 0 };
  p.hp -= 40; step(p, 1 / 60);
  near(p.rally, 40, 'the loss is grey');
  p.rallyLanded(light, e, false);
  near(p.hp, M - 40 + M * R.light, 'a light blow wins back its share');
  near(p.rally, 40 - M * R.light, 'out of the grey');
  p.rallyLanded({ ...light, riposte: true }, e, false);
  near(p.hp, M - 40 + M * (R.light + R.counter), 'a counter wins back more');
  const grey = p.rally;
  step(p, R.hold - 0.5); near(p.rally, grey, 'held a while', 1e-3);
  step(p, 1); assert.ok(p.rally < grey, 'then it drains');
  step(p, 20); assert.equal(p.rally, 0, 'and is gone');
  const hp = p.hp; p.rallyLanded(light, e, false); assert.equal(p.hp, hp, 'nothing grey: nothing won back');
  // a heal from elsewhere fills the grey first: never above the cap
  p.hp = M - 30; step(p, 1 / 60); p.hp = M - 5; step(p, 1 / 60); assert.ok(p.rally <= 5 + 1e-9, 'never past the bar');
}
// Second Wind (was Quick Draught): rally wins back more.
{
  const p = body(['quick-draught']), M = p.maxHp;
  p.hp -= 50; step(p, 1 / 60);
  p.rallyLanded({ attackId: 'light1', riposte: false, heavy: false, charge: 0 }, e, false);
  near(p.hp, M - 50 + M * R.light * (1 + p.kit.mods.rally), 'Second Wind');
}
// A boss's stun: the first blow landed heals a chunk, once a stun.
{
  const p = body(), M = p.maxHp, light = { attackId: 'light1', riposte: false, heavy: false, charge: 0 };
  p.hp = M / 2; step(p, 1 / 60); p.rally = 0;
  e.setState(ES.STAGGER);
  p.rallyLanded(light, e, true); near(p.hp, M / 2 + M * R.opening, 'the opening heals');
  p.rallyLanded(light, e, true); near(p.hp, M / 2 + M * R.opening, 'once a stun');
  e.setState(ES.IDLE); e.setState(ES.STAGGER);
  p.rallyLanded(light, e, true); near(p.hp, M / 2 + 2 * M * R.opening, 'the next stun heals again');
  e.setState(ES.IDLE);
}
// The Finishing Blow heals a chunk.
{
  const p = body(), M = p.maxHp; p.hp = M / 2; step(p, 1 / 60);
  e.hp = e.def.hp; g('finisher').start(p, e);
  for (let i = 0; i < 240 && p.state === g('PS').EXECUTE; i++) p.update(1 / 60, still, [e], null);
  assert.ok(p.hp >= M / 2 + M * CONFIG.finisher.heal - 1e-6, `a Finishing Blow heals ${CONFIG.finisher.heal} of the bar: ${p.hp}`);
  // the reel a survivor falls into is no stun's opening: one heal a takedown, not two
  if (e.alive() && e.state === ES.STAGGER) { const hp = p.hp; p.rally = 0; p.rallyLanded({ attackId: 'light1', riposte: false, heavy: false, charge: 0 }, e, true); assert.equal(p.hp, hp, 'no opening heal after a Finishing Blow'); }
  else assert.fail(`the boss should survive and reel (${e.state}, ${e.hp})`);
}
// Every Story level's checkpoints are lanterns, on a floor, their posts on the way; none a bare checkpoint.
{
  const levels = g('ALL_LEVELS').filter(L => L.story && !L.course);
  let n = 0;
  for (const L of levels) {
    assert.ok(!L.gated.some(z => 'checkpoint' in z), `${L.id}: no bare checkpoint`);
    sim.start('level', L.id); const W = sim.inspect().world, lit = W.bonfires.filter(b => b.lantern);
    assert.equal(lit.length, L.gated.filter(z => z.lantern).length, `${L.id}: a lantern for each`);
    for (const b of lit) {
      assert.ok(Number.isFinite(W.floorY(b.x, b.z, b.y)), `${L.id} ${b.id}: its post on a floor`);
      assert.ok(Math.hypot(b.x - b.spawn.x, b.z - b.spawn.z) < CONFIG.lantern.range, `${L.id} ${b.id}: you wake within reach of it`);
      n++;
    }
  }
  const corvel = levels.find(L => L.id === 'corvel');
  assert.equal(corvel.gated.filter(z => z.lantern).map(z => z.id).join(), 'cv-square,cv-dock', 'Corvel: one in the middle, one before Brann');
  assert.ok(corvel.story.cutscenes.some(c => c.lantern === 'cv-square'), "Corvel's first lantern has its scene");
  assert.ok(corvel.lessons.some(l => l.lesson === 'lantern' && l.when.near === 'cv-square'), 'and its lesson');
  console.log(`Rally: grey held then drained, won back by blows, Second Wind, a stun's opening once, the Finishing Blow's heal; ${n} lanterns on ${levels.length} Story levels.`);
}

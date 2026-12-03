'use strict';
// Story's foe might (pass 266, Aleix: "make all enemies way harder overall, don't touch the boss"): every foe of a Story
// level fights at CONFIG.storyRun.foes on top of its zone's `might`; the level's boss (Brann, a boss; Hob, Gull Rock's
// `story.boss`) at his zone's `might` alone; Boss Rush's crew at 1. Each enemy as the level spawns it (Game.spawnZone).
// node tests/story-foe-might.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} against ${b}`);
for (const lv of ['corvel', 'gull-rock']) {
  const sim = createSimulation({ maxBots: 1 }); sim.addBot(); sim.start('level', lv);
  const G = n => sim.inspect().Game.update.constructor('return ' + n)(), Game = G('Game'), CONFIG = G('CONFIG'), F = CONFIG.storyRun.foes;
  assert.ok(F.damage > 1 && F.pace > 1, 'the foe share makes them harder');
  for (const z of Game.zones) if (!z.spawned) Game.spawnZone(z);
  const L = Game.level;
  let foes = 0, bosses = 0;
  const dispersed = Game.enemies.filter(q => !Game.zones.some(z => z.actors.includes(q)));
  for (const e of dispersed) near(e.damageMul, F.damage, `${lv} a loose ${e.baseDef.id}'s damage`);   // a lookout: the share alone
  for (const e of Game.zones.flatMap(z => z.actors)) {
    const m = L.gated.find(z => z.id === e.zone).might || {}, boss = e.isBoss() || e.baseDef.id === L.story.boss, s = boss ? {} : F;
    const base = e.isBoss() ? { pace: CONFIG.pace.boss, rest: CONFIG.enemy.press.rest, damage: CONFIG.enemy.bossDamage } : { pace: 1, rest: 1, damage: 1 };
    const tag = `${lv} ${e.baseDef.id} in ${e.zone}`;
    near(e.pace, base.pace * (m.pace ?? 1) * (s.pace ?? 1), tag + ' pace');
    near(e.rest, base.rest * (s.rest ?? 1), tag + ' rest');
    near(e.damageMul, base.damage * (m.damage ?? 1) * (s.damage ?? 1), tag + ' damage');
    near(e.health, (m.health ?? 1) * (s.health ?? 1), tag + ' health');
    if (boss) bosses++; else foes++;
  }
  assert.ok(foes > 5 && bosses === 1, `${lv}: ${foes} foes, ${bosses} boss`);
}
// Boss Rush (an arena fight) never meets it.
const sim = createSimulation({ maxBots: 1 }); sim.addBot(); sim.start('arena', 'torchboy');
const e = sim.inspect().Game.enemies[0];
assert.ok(e.pace === 1 && e.rest === 1 && e.damageMul === 1 && e.health === 1, `Boss Rush's Torchboy as written (${e.pace}, ${e.rest}, ${e.damageMul}, ${e.health})`);
console.log('story-foe-might: ok (every Story foe at the share, Brann and Hob at their zones\' might, Boss Rush untouched)');

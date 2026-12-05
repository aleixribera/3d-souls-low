'use strict';
// Story's foe might (pass 266, Aleix: "make all enemies way harder overall, don't touch the boss"): every foe of a Story
// level fights at CONFIG.storyRun.foes on top of its zone's `might`; the level's boss (Brann, a boss; Hob, Gull Rock's
// `story.boss`) at his zone's `might` alone; Boss Rush's crew at 1. Each enemy as the level spawns it (Game.spawnZone).
// Pass 272 (Aleix's notes 3-6): a foe's health and poise floors, the blow cap, the Captain's rest, chain and no fires.
// node tests/story-foe-might.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} against ${b}`);
for (const lv of ['corvel']) {   // (Gull Rock, level 0, has no foes since pass 313: its dummies only)
  const sim = createSimulation({ maxBots: 1 }); sim.addBot(); sim.start('level', lv);
  const G = n => sim.inspect().Game.update.constructor('return ' + n)(), Game = G('Game'), CONFIG = G('CONFIG'), F = CONFIG.storyRun.foes;
  assert.ok(F.damage > 1 && F.pace > 1, 'the foe share makes them harder');
  for (const z of Game.zones) if (!z.spawned) Game.spawnZone(z);
  const L = Game.level, A = G('PLAYER_DEF').moveset.attacks;
  const lights = ['light', 'light2', 'light3', 'light4'].map(id => A[id].hits.reduce((n, h) => n + (h.damage ?? A[id].damage), 0));
  const poises = ['light', 'light2', 'light3', 'light4'].map(id => A[id].poise);
  let foes = 0, bosses = 0;
  const dispersed = Game.enemies.filter(q => !Game.zones.some(z => z.actors.includes(q)));
  for (const e of dispersed) near(e.damageMul, F.damage, `${lv} a loose ${e.baseDef.id}'s damage`);   // a lookout: the share alone
  for (const e of Game.zones.flatMap(z => z.actors)) {
    const m = L.gated.find(z => z.id === e.zone).might || {}, boss = e.isBoss() || e.baseDef.id === L.story.boss, s = boss ? {} : F;
    const base = e.isBoss() ? { pace: CONFIG.pace.boss, rest: CONFIG.enemy.press.rest, damage: CONFIG.enemy.bossDamage } : { pace: 1, rest: 1, damage: 1 };
    const tag = `${lv} ${e.baseDef.id} in ${e.zone}`;
    near(e.pace, base.pace * (m.pace ?? 1) * (s.pace ?? 1), tag + ' pace');
    near(e.rest, base.rest * (m.rest ?? 1) * (s.rest ?? 1), tag + ' rest');
    near(e.damageMul, base.damage * (m.damage ?? 1) * (s.damage ?? 1), tag + ' damage');
    near(e.health, Math.max((m.health ?? 1) * (s.health ?? 1), boss || e.baseDef.crowdFoe ? 0 : F.minHp / e.baseDef.hp), tag + ' health');   // (pass 426) a crowd foe keeps its own small bar
    // (pass 272, Aleix's note 3) no foe dies to fewer than 4 light hits: three lights in a row (the string's heaviest
    // three) leave it standing, and three lights don't stagger it either
    if (!boss) {
      const L3 = [...lights].sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0), P3 = [...poises].sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
      assert.ok(e.def.hp > L3, `${tag}: ${e.def.hp} health dies to three lights (${L3})`);
      if (!e.baseDef.crowdFoe) assert.ok(e.def.poise > P3, `${tag}: ${e.def.poise} poise staggers at three lights (${P3})`);   // (pass 426, freeflow) the crowd flinches: the combo is built on it
    }
    near(e.blowCap, CONFIG.storyRun.blowCap * G('PLAYER_DEF').stats.maxHp, tag + ' blow cap');
    assert.equal(e.fireless, m.fires === false, tag + ' fires');
    if (boss) bosses++; else foes++;
  }
  assert.ok(foes > 5 && bosses === 1, `${lv}: ${foes} foes, ${bosses} boss`);
}
// Boss Rush (an arena fight) never meets it: its Torchboy and its Captain as written, uncapped, his fires burning.
for (const id of ['torchboy', 'pillagerCaptain']) {
  const sim = createSimulation({ maxBots: 1 }); sim.addBot(); sim.start('arena', id);
  const C = sim.inspect().Game.update.constructor('return CONFIG')(), e = sim.inspect().Game.enemies[0], boss = e.isBoss();
  const want = boss ? { pace: C.pace.boss, rest: C.enemy.press.rest, chain: C.enemy.press.chain, damage: C.enemy.bossDamage } : { pace: 1, rest: 1, chain: 1, damage: 1 };
  assert.ok(e.pace === want.pace && e.rest === want.rest && e.chain === want.chain && e.damageMul === want.damage && e.health === 1 && e.blowCap === Infinity
    && !e.fireless && e.def.poise === e.baseDef.poise, `Boss Rush's ${id} as written (${e.pace}, ${e.rest}, ${e.chain}, ${e.damageMul}, ${e.health}, ${e.blowCap}, ${e.fireless})`);
}
console.log('story-foe-might: ok (every Story foe at the share, its health and poise past three lights, every blow capped, Brann at his own might, Boss Rush untouched)');

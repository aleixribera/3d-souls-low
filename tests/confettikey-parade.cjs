'use strict';
// The parade, Confetti Key's rule (pass 440; js/parade.js, docs/story/confettikey-progress.md "The big idea"): a woken
// procession marches along its route whether or not the player fights it; a parader breaks step only for a player on it
// (within its `near`) and walks back into the column once he leaves; whoever reaches the route's end is gone (not killed:
// no death announced), the fight a foe lighter, and stands in Oswin's band on the stage; a band place with nobody passed
// stays empty, and a fight brought back by a death brings its paraders back and takes them out of the band; a bandsman
// cut down in his fight leaves the band for good.
// Through the server's simulation (Enemy.update runs the march wherever the game runs).
// node tests/confettikey-parade.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'confettikey');
const Game = sim.inspect().Game, parade = g('parade'), ES = g('ES'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), events = g('events');
const dt = 1 / 60;
const heard = { paradeStep: [], paradePassed: [], enemyDeath: [] };
for (const k of Object.keys(heard)) events.on(k, q => heard[k].push(q));

// 1. No band yet: Oswin stands alone on his stage.
const stage = Game.zones.find(z => z.id === 'ck-oswin');
assert.ok(stage.members.filter(m => m.band).length >= 4, 'the stage has places for a band');
assert.equal(stage.actors.length, 1, 'with nobody through, Oswin stands alone');

// 2. The avenue's column (the longest), woken with the player standing far off its route: it marches to its arch and is gone.
const zone = Game.zones.find(z => z.id === 'ck-avenue'), foes = Game.enemies.filter(e => e.zone === zone.id);
const route = zone.parade.path, L = route.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - route[i][0], q[1] - route[i][1]), 0);
const p = new Player(PLAYER_DEF, -20, -8, 0, 1); p.hp = p.maxHp = 1e9;
const step = (n, who = p) => { for (let i = 0; i < n; i++) { for (const e of foes) if (e.alive()) { e.huntTime = 0.25; e.update(dt, who); } } };
const start = foes.map(e => [e.x, e.z]);
step(Math.ceil(2 / dt));
assert.equal(heard.paradeStep.length, 1, 'the column starts once, woken');
const moved = foes.map((e, i) => Math.hypot(e.x - start[i][0], e.z - start[i][1]));
assert.ok(moved.every(m => m > zone.parade.pace * 1.2), `every parader marches off, unfought (${moved.map(m => m.toFixed(1)).join(', ')} m in 2 s)`);
// One fought: the player walks onto the last of the column; it breaks step and fights where it is, the rest march on.
const last = foes.reduce((a, e) => (a.paradeS < e.paradeS ? a : e));
p.x = last.x + 1.5; p.z = last.z; const s0 = last.paradeS;
const far = foes.filter(e => Math.hypot(e.x - p.x, e.z - p.z) > zone.parade.near + 3), was = far.map(e => e.paradeS);
step(Math.ceil(3 / dt));
assert.ok(Math.abs(last.paradeS - s0) < 0.01 && last.paradeOn, 'the one the player is on breaks step');
assert.ok(far.length > 0 && far.every((e, i) => e.paradeS > was[i] + zone.parade.pace * 2), `the rest of the column marches on without it (${far.length} beyond his reach)`);
// The player leaves: it walks back into its place and marches again.
p.x = -40; p.z = -30;
step(Math.ceil(3 / dt));
assert.ok(!last.paradeOn && last.paradeS > s0, 'let go, it falls back into step');
step(Math.ceil((L / zone.parade.pace + 10) / dt));
assert.ok(foes.every(e => e.state === ES.GONE && e.paraded), `the whole column reached its arch and is gone (${foes.filter(e => e.state === ES.GONE).length}/${foes.length})`);
assert.equal(heard.paradePassed.length, foes.length, 'each passer announced once');
assert.equal(heard.enemyDeath.length, 0, 'gone, not killed: no death announced');

// 3. A checkpoint keeps them through; the stage's band fills with them.
for (const e of Game.enemies) if (!e.alive() && e.key) Game.cleared.add(e.key);   // a lantern lit (Game.restAtLantern's own step; its HUD is the page's)
assert.ok(foes.every(e => Game.cleared.has(e.key)), 'resting keeps the passed as beaten: their fight does not come back');
const band = parade.band(Game);
assert.equal(band.length, foes.length, `the band: everyone who got through (${band.join(', ')})`);
assert.equal(stage.actors.length, 1, 'nobody on the stage before the player gets there');
assert.ok(stage.bandDue, 'its band is due');
Game.spawnBand(stage);   // the player steps onto the stage (Game.updateLevel, his entering its ground)
assert.ok(!stage.bandDue, 'once');
const players = stage.actors.filter(a => a.def.id !== 'oswin');
assert.equal(players.length, Math.min(foes.length, stage.members.filter(m => m.band).length), 'they stand on the stage beside him');
const ids = foes.map(e => e.def.id), hp = id => g('ENEMY_BY_ID')[id].hp;
assert.ok(players.every(a => ids.includes(a.def.id)) && players[0].def.id === 'ckStilt', `as who they are, the biggest first (${players.map(a => a.def.id).join(', ')})`);
assert.ok(players.slice(1).every((a, i) => hp(a.def.id) <= hp(players[i].def.id)), 'in order of size');
// One cut down on the stage leaves the band for good: the next try meets one fewer.
const felled = players[0]; felled.hp = 0; felled.setState(ES.DEAD); felled.rewarded = true; events.emit('enemyDeath', { enemy: felled });
assert.equal(parade.band(Game).length, foes.length - 1, 'a bandsman killed leaves the band');
const was3 = stage.actors.length; Game.enemies = Game.enemies.filter(e => e.zone !== stage.id); stage.actors = []; Game.spawnZone(stage, []); Game.spawnBand(stage);
assert.equal(stage.actors.length - 1, Math.min(foes.length - 1, stage.members.filter(m => m.band).length), `after a death his band stands again, without the one cut down (${was3 - 1} -> ${stage.actors.length - 1})`);

// 4. A death before they are rested past brings them back and out of the band.
const z2 = Game.zones.find(q => q.id === 'ck-ribbon'), f2 = Game.enemies.filter(e => e.zone === z2.id);
for (let i = 0; i < 60 * 80; i++) for (const e of f2) if (e.alive()) { e.huntTime = 0.25; e.update(dt, p); }
const gone2 = f2.filter(e => e.state === ES.GONE);
assert.equal(gone2.length, f2.length, 'the ribbon column through its arch too');
assert.equal(parade.band(Game).length, foes.length - 1 + f2.length, 'gone, they count in the band before any rest');
Game.enemies = []; for (const z of Game.zones) { z.actors = []; Game.spawnZone(z, []); }   // a death (Game.respawnEnemies' own step; its rigs are the page's)
assert.ok(gone2.every(v => Game.enemies.some(e => e.zone === z2.id && e.key === v.key && e.alive())), 'a death brings their fight back, the passers with it');
assert.equal(parade.band(Game).length, foes.length - 1, 'and takes them out of the band; the rested-past stay in it');
for (const e of Game.enemies.filter(q => q.zone === z2.id)) { e.hp = 0; e.setState(ES.DEAD); }
for (const e of Game.enemies) if (!e.alive() && e.key) Game.cleared.add(e.key);   // killed this time, then a lantern
assert.equal(parade.band(Game).length, foes.length - 1, 'killed after coming back, they never join the band');
console.log(`confettikey-parade: ${foes.length} through the avenue's arch (route ${L.toFixed(0)} m at ${zone.parade.pace} m/s), band ${band.length}, one broke step and fell back in: ok`);

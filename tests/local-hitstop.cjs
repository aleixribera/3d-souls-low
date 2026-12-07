'use strict';
// Pass 523 (BACKLOG game-feel 4): a light blow that lands in solo play pauses only its attacker and the body it struck, for
// at most CONFIG.enemy.lightHitstop s. The world (a bystander's clock, the camera) keeps moving. Heavies, parries, counters,
// finishers and a bot's own world keep the whole-world hit-pause.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'pillagerCaptain');
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), PLAYER_DEF = g('PLAYER_DEF'), Enemy = g('Enemy'), ENEMY_BY_ID = g('ENEMY_BY_ID');
const Hitbox = g('Hitbox'), makeStrike = g('makeStrike'), resolveCombat = g('resolveCombat');
const dt = CONFIG.step;
// The headless Vector3 is a bare stub (no copy); the camera's savePrev needs copy, as the browser's THREE.Vector3 has it.
// The browser's input (keys, holds) is not loaded headless: a quiet source where no key is down and every press is idle.
g('globalThis').input = new Proxy({}, { get: () => () => false });
g('globalThis').gamepad = { move: { x: 0, y: 0 } };
g('projectiles').update = () => {};   // the browser's flying shots: none in this test
const V3 = g('THREE').Vector3.prototype;
Object.assign(V3, {
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
  clone() { return new (this.constructor)().copy(this); },
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
  multiplyScalar(k) { this.x *= k; this.y *= k; this.z *= k; return this; },
  lerp(v, k) { this.x += (v.x - this.x) * k; this.y += (v.y - this.y) * k; this.z += (v.z - this.z) * k; return this; },
  length() { return Math.hypot(this.x, this.y, this.z); },
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); },
});
const G = sim.inspect().Game;
G.worldWaiting = false;   // the arena waits for the first move; this test steps the world itself
// A solo player at the foe's side (the headless arena spawns none): the same Player a spawn makes.
{
  const Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), foe = G.enemies[0];
  G.spawn = { x: foe.x, y: foe.y, z: foe.z + 1, yaw: 0 };
  G.player = new Player(PLAYER_DEF, G.spawn.x, G.spawn.z, 0, foe.y);
}

const light = PLAYER_DEF.moveset.attacks.light, heavy = PLAYER_DEF.moveset.attacks.heavy;   // the first light combo blow; the charged heavy
assert.ok(light && heavy, 'the moveset has a light and a heavy attack');

// Put the player and the struck foe face to face, a bystander a few metres off, and a fresh hitbox on the player.
const BOX = { fwd: 1.2, y: 1, w: 1.5, d: 1.5, h: 2 };
function stage(strike) {
  const p = G.player, t = G.enemies[0];
  t.x = p.x; t.z = p.z + 1.2; t.y = p.y; t.yaw = Math.PI; t.localHit = 0; t.frozen = 0; t.stateTime = 0;
  p.localHit = 0; p.hitbox = new Hitbox(p, BOX, strike);
  G.hitstop = 0;
  return { p, t };
}
// A bystander foe, away from the blow and from every other body.
const bystander = new Enemy(ENEMY_BY_ID.pillagerCaptain, { ...G.level.enemyStart, x: G.player.x + 6, z: G.player.z + 6, y: G.player.y, behavior: 'arena', notice: CONFIG.notice.arena });
G.enemies.push(bystander);

{ // 1. A light blow pauses only the striker and the struck foe; the world and the bystander keep going.
  const { p, t } = stage(makeStrike(light));
  const strike = p.hitbox.payload;
  assert.equal(strike.light, true, 'a light blow is marked light');
  resolveCombat(G);
  assert.equal(G.hitstop, 0, 'a light blow does not hold the whole world');
  assert.ok(t.localHit > 0 && t.localHit <= CONFIG.enemy.lightHitstop + 1e-9, `the struck foe pauses briefly (${t.localHit})`);
  assert.ok(p.localHit > 0 && p.localHit <= CONFIG.enemy.lightHitstop + 1e-9, `the attacker pauses briefly (${p.localHit})`);
  assert.ok(t.localHit < makeStrike(heavy).hitstop, 'the light pause is shorter than a heavy hit-pause');
  const bystanderBefore = bystander.stateTime, tBefore = t.stateTime;
  const frames = Math.ceil(t.localHit / dt);
  for (let i = 0; i < frames; i++) {
    G.hitstop = 0;   // (a stray world pause never hides the check)
    G.update(dt);
  }
  assert.ok(bystander.stateTime > bystanderBefore, 'a bystander keeps its clock through the pause');
  assert.equal(t.stateTime, tBefore, 'the struck foe holds still through its pause');
  assert.equal(t.localHit, 0, 'the pause has run down');
  G.update(dt);
  assert.ok(t.stateTime > tBefore, 'the struck foe moves again once the pause ends');
}

{ // 2. A heavy blow keeps the whole-world pause, and no body is paused locally.
  const { p, t } = stage(makeStrike(heavy));
  assert.equal(p.hitbox.payload.light, false, 'a heavy is not light');
  resolveCombat(G);
  assert.ok(G.hitstop >= p.hitbox.payload.hitstop - 1e-9 && G.hitstop > 0, `a heavy holds the world (${G.hitstop})`);
  assert.equal(t.localHit || 0, 0, 'a heavy pauses no foe locally');
  assert.equal(p.localHit || 0, 0, 'a heavy pauses no attacker locally');
}

{ // 3. A counter (riposte) and a finisher-style hit (explicit hitstop) keep the world pause.
  const counter = makeStrike(light, true);
  assert.equal(counter.light, false, 'a riposte is not light');
  const { t } = stage(counter);
  resolveCombat(G);
  assert.ok(G.hitstop > 0, 'a counter holds the world');
  assert.equal(t.localHit || 0, 0, 'a counter pauses no foe locally');
  const explicit = makeStrike({ ...light, combo: { finisher: true }, hitstop: 0.14 });
  assert.equal(explicit.light, false, 'a finisher string blow is not light');
  stage(explicit);
  resolveCombat(G);
  assert.ok(G.hitstop >= 0.14 - 1e-9, `an explicit hit-pause holds the world (${G.hitstop})`);
}

{ // 4. A bot's own world (no localHits) keeps the world pause for a light blow.
  const { p, t } = stage(makeStrike(light));
  const bot = { player: p, enemies: [t], hitstop: 0 };
  resolveCombat(bot);
  assert.ok(bot.hitstop > 0, 'a bot world holds the whole world on a light blow');
  assert.equal(t.localHit || 0, 0, 'a bot world pauses no foe locally');
}

console.log('local-hitstop: light blows pause only their pair; heavies, counters and finishers keep the world pause');

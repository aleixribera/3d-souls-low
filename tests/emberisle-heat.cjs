'use strict';
// Ground heat, Ember Isle's rule (pass 437; js/ground-heat.js, docs/story/emberisle-progress.md "The one big idea"): in an
// awake fight the ground under a player who stands still warms and lights (a vent), shakes for a heavy blow's tell, then
// bursts: he is hurt and knocked down, and the ground burns after. Stepping out in time cools it and the burst misses;
// the springs never warm; fire-proof foes walk it; the Firekeeper is fed on burning ground (her guard holds, her wounds
// close) and doused in a spring (down, her guard broken). A foe's blow can light the ground (`vent`, `patch`).
// Through the simulation (Game.update steps it alone; js/lobby-sim.js with friends).
// node tests/emberisle-heat.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'emberisle');
const Game = sim.inspect().Game, heat = g('groundHeat'), CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), events = g('events');
const C = CONFIG.heat, L = Game.level, dt = 1 / 60;
const heard = []; events.on('heat', q => heard.push(q.stage));
const zone = Game.zones.find(z => z.id === 'ei-springs'), foes = Game.enemies.filter(e => e.zone === zone.id);
assert.ok(foes.length && foes.every(e => e.def.fireproof), 'the springs fight: fire-proof foes');
const at = foes[0];
const body = (x, z) => { const p = new Player(PLAYER_DEF, x, z, 0, at.y); p.hp = p.maxHp = 1000; p.grounded = true; return p; };
const run = (s, players, after = () => {}) => { for (let t = 0; t < s; t += dt) { heat.step(L, foes, players, dt); after(); } };
// Nothing warms while the foes have not noticed him.
const p = body(at.x + 4, at.z);
heat.reset(); run(C.fill * 2, [p]);
assert.equal(heat.vents().length, 0, 'an unwoken fight: the ground stays cold');
for (const e of foes) e.wake(p);
// Standing still: a vent under him after `fill`, a burst after its shake, he is hurt and knocked down, the ground burns.
heat.reset(); heard.length = 0;
run(C.fill + dt * 2, [p]);
assert.equal(heat.vents().length, 1, 'standing still in a fight lights a vent under him');
const v = heat.vents()[0];
assert.ok(Math.hypot(v.x - p.x, v.z - p.z) < 0.01 && v.r === C.ring, 'under his feet, a vent as wide as the ring');
const hp0 = p.hp, f0 = foes[0], fx = f0.x, fz = f0.z, fh = f0.hp; f0.x = p.x + 0.5; f0.z = p.z;   // a fire-walker in the ring with him
run(C.shake, [p]);
assert.ok(heard.includes('burst') && p.hp < hp0, `it bursts and burns him (${(hp0 - p.hp).toFixed(0)} hp)`);
assert.ok(heat.patches().length >= 1, 'the ground burns after');
assert.equal(f0.hp, fh, 'the fire-walker in the burst: fire-proof, untouched'); f0.x = fx; f0.z = fz;

// Stepping out in time: the vent bursts empty; and moving keeps the ground cold.
heat.reset();
const q = body(at.x + 4, at.z + 3); run(C.fill + dt * 2, [q]);
assert.equal(heat.vents().length, 1, 'a second vent');
const hpq = q.hp; q.x += C.ring + 1; run(C.shake + 0.1, [q]);
assert.equal(q.hp, hpq, 'stepped out of the ring in time: the burst misses');
heat.reset();
const m = body(at.x + 4, at.z - 3); let k = 0;
run(C.fill * 3, [m], () => { if (++k % 20 === 0) m.x += (k % 40 ? 1 : -1) * (C.still + 0.2); });
assert.equal(heat.vents().length, 0, 'moving: the ground never lights');
// A spring never warms.
const S = L.heat.springs[0], sx = S.reduce((a, s) => a + s[0], 0) / S.length, sz = S.reduce((a, s) => a + s[1], 0) / S.length;
assert.ok(heat.inSpring(L, sx, sz), 'the spring is a spring');
heat.reset(); const w = body(sx, sz); run(C.fill * 2, [w]);
assert.equal(heat.vents().length, 0, 'standing in a spring: the ground stays cold');
// The Firekeeper: fed on burning ground (her guard holds), doused in a spring (down, guard off).
const keeper = Game.enemies.find(e => e.def.fireFed);
assert.ok(keeper, 'the Firekeeper is on the island');
heat.reset(); keeper.wake(p);
const kp = [keeper];
heat.step(L, kp, [], dt);   // (the level taken up first: a step on a new level starts it clean)
heat.patch(keeper.x, keeper.y, keeper.z, 2);
keeper.hp = keeper.def.hp / 2; const kh = keeper.hp;
for (let t = 0; t < 1.5; t += dt) heat.step(L, kp, [], dt);
assert.ok(keeper.fed && keeper.hp > kh, `on burning ground she is fed (${kh.toFixed(0)} to ${keeper.hp.toFixed(0)} hp)`);
const G = L.heat.springs.find(o => o.length) , gx = G.reduce((a, s) => a + s[0], 0) / G.length, gz = G.reduce((a, s) => a + s[1], 0) / G.length;
heat.reset(); keeper.x = gx; keeper.z = gz;
heat.step(L, kp, [], dt);
assert.ok(keeper.doused && !keeper.fed && !keeper.guarding(), 'in a spring she is put out: doused, her guard off');
// A foe's blow lights the ground where it lands.
const sprite = Game.enemies.find(e => e.def.id === 'eiSprite'), dive = sprite.def.attacks.find(a => a.hits.some(h => h.vent));
assert.ok(dive, 'the Sprite\'s dive lights the ground');
heat.reset();
heat.step(L, [], [], dt);
sprite.attack = dive; sprite.hitIndex = 0; sprite.attackNo = 1; sprite.state = g('ES').ACTIVE;
heat.step(L, [sprite], [], dt); heat.step(L, [sprite], [], dt);
assert.equal(heat.vents().length, 1, 'once per blow, where it lands');
// ... but never in a spring (the springs never burn, a foe's fire neither).
heat.reset(); heat.step(L, [], [], dt);
sprite.x = sx; sprite.z = sz; sprite.yaw = 0; sprite.attackNo = 2; const box = dive.hits[0].box || dive.box;
const fwd0 = box ? box.fwd : 0; if (box) box.fwd = 0;
heat.step(L, [sprite], [], dt);
if (box) box.fwd = fwd0;
assert.equal(heat.vents().length, 0, "a foe's blow into a spring lights nothing");
// The vents are capped by refusing new ones, never by dropping one (a dropped vent would never send its burst).
heat.reset(); heat.step(L, [], [], dt);
for (let i = 0; i < C.max + 3; i++) heat.vent(at.x + i, at.y, at.z, 1);
assert.ok(heat.vents().length === C.max && heat.vents()[0].x === at.x, 'at the cap the first vents stay and the new ones wait');
// A friend's browser: its own player's warming ring drawn (burn), the vent left to the server.
heat.reset(); heat.step(L, [], [], dt);
const f = body(at.x + 4, at.z + 6);
for (let t = 0; t < C.fill * 1.5; t += dt) heat.burn(dt, f, L, foes);
const wb = heat.warm().get(f.id ?? f);
assert.ok(wb && wb.heat > 0.9 && heat.vents().length === 0, 'with friends: the ring warms under him, no vent of its own');
console.log(`emberisle-heat: vent after ${C.fill} s still, burst after ${C.shake} s (${(hp0 - p.hp).toFixed(0)} hp), springs cold, the Firekeeper fed and doused, the Sprite's dive lights the ground: ok`);

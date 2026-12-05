'use strict';
// Ground heat, Ember Isle's rule (pass 437; js/ground-heat.js, docs/story/emberisle-progress.md "The one big idea"): the
// mountain breathes. While a fight is awake, every beat one lava channel near it floods: a row of vents down it shakes
// for a heavy blow's tell, then bursts (the player hurt and knocked down, a foe that is not fire-proof hurt too) and
// the channel burns after; the next beat floods the next channel. Standing still or not changes nothing: where the
// channel runs does. The springs never burn; fire-proof foes walk it; the Firekeeper is fed on burning ground (her guard
// holds, her wounds close) and doused in a spring (down, her guard broken). A foe's blow can light the ground.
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
const onFlow = (v, f) => { const [[x0, z0], [x1, z1]] = f, dx = x1 - x0, dz = z1 - z0, u = ((v.x - x0) * dx + (v.z - z0) * dz) / (dx * dx + dz * dz);
  return u > -0.01 && u < 1.01 && Math.abs((v.x - x0) * dz - (v.z - z0) * dx) / Math.hypot(dx, dz) < 0.05; };
assert.ok(L.heat.flows.length >= 9, 'channels down every place');
// Nothing floods while the foes have not noticed him.
const p = body(at.x + 4, at.z);
heat.reset(); run(C.beat * 2, [p]);
assert.equal(heat.vents().length, 0, 'an unwoken fight: the mountain quiet');
for (const e of foes) e.wake(p);
// A beat: a row of vents down one channel near the fight, a rumble first; nothing before the beat.
heat.reset(); heard.length = 0;
run(C.beat - 0.1, [p]);
assert.equal(heat.vents().length, 0, 'before the beat: nothing');
run(0.2, [p]);
const row = heat.vents().slice(), near = L.heat.flows.filter(f => row.length && onFlow(row[0], f));
assert.ok(row.length >= 3 && heard[0] === 'rumble', `on the beat a rumble and a row of vents (${row.length})`);
assert.ok(near.length && row.every(v => onFlow(v, near[0])), 'all down one channel');
const mid = [(near[0][0][0] + near[0][1][0]) / 2, (near[0][0][1] + near[0][1][1]) / 2];
assert.ok(Math.hypot(mid[0] - p.x, mid[1] - p.z) <= C.wake, 'a channel near the fight');
// Standing in it: the burst hurts and the channel burns after; a fire-walker in it untouched.
const v = row[Math.floor(row.length / 2)];
p.x = v.x; p.z = v.z; const hp0 = p.hp, f0 = foes[0], fx = f0.x, fz = f0.z, fh = f0.hp; f0.x = v.x + 0.5; f0.z = v.z;
run(C.shake, [p]);
assert.ok(heard.includes('burst') && p.hp < hp0, `it bursts and burns him (${(hp0 - p.hp).toFixed(0)} hp)`);
assert.ok(heat.patches().length >= row.length - 1, 'the channel burns after');
assert.equal(f0.hp, fh, 'the fire-walker in the burst: fire-proof, untouched'); f0.x = fx; f0.z = fz;
// Off the channel in time: the burst misses. The next beat floods the next channel, not the same one.
heat.reset();
const q = body(at.x + 4, at.z + 3); run(C.beat + 0.05, [q]);
const first = heat.vents().slice(), f1 = L.heat.flows.findIndex(f => onFlow(first[0], f));
const w0 = first[0]; q.x = w0.x; q.z = w0.z; const hpq = q.hp;
const fl = L.heat.flows[f1], nx = -(fl[1][1] - fl[0][1]), nz = fl[1][0] - fl[0][0], nk = Math.hypot(nx, nz);
q.x += nx / nk * (C.ring + 1); q.z += nz / nk * (C.ring + 1);
run(C.shake + 0.1, [q]);
assert.equal(q.hp, hpq, 'stepped off the channel in time: the burst misses');
heard.length = 0; for (let t = 0; t < C.beat && !heard.includes('rumble'); t += dt) heat.step(L, foes, [q], dt);
const second = heat.vents().filter(w => !onFlow(w, fl));
assert.ok(second.length >= 3, 'the next beat floods another channel');
// A spring never burns: a flood down every channel lights no vent inside one.
const S = L.heat.springs[0], sx = S.reduce((a, s) => a + s[0], 0) / S.length, sz = S.reduce((a, s) => a + s[1], 0) / S.length;
assert.ok(heat.inSpring(L, sx, sz), 'the spring is a spring');
let crossing = 0;
for (let i = 0; i < L.heat.flows.length; i++) { heat.reset(); heat.step(L, [], [], dt); heat.flood(L, i, 0);
  crossing += heat.vents().length < Math.round(Math.hypot(L.heat.flows[i][1][0] - L.heat.flows[i][0][0], L.heat.flows[i][1][1] - L.heat.flows[i][0][1]) / (C.ring * C.gap)) + 1 ? 1 : 0;
  assert.ok(heat.vents().every(v => !heat.inSpring(L, v.x, v.z)), 'no vent in a spring'); }
console.log(`  ${crossing} channels cross a spring, unlit there`);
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
// A friend's browser: no flood of its own (the server's), the patches burn its own player.
heat.reset(); heat.step(L, [], [], dt);
const f = body(at.x + 4, at.z + 6);
for (let t = 0; t < C.beat * 1.5; t += dt) heat.burn(dt, f);
assert.equal(heat.vents().length, 0, 'with friends: no flood of its own');
console.log(`emberisle-heat: a channel floods every ${C.beat} s (${row.length} vents), burst after ${C.shake} s (${(hp0 - p.hp).toFixed(0)} hp), the next channel after, springs cold, the Firekeeper fed and doused, the Sprite's dive lights the ground: ok`);

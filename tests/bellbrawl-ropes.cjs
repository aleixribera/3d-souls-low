'use strict';
// The ring's ropes, Bellbrawl's rule (pass 444; js/ring-ropes.js, docs/story/bellbrawl-progress.md "The one big idea"): in a
// ring, a throwing blow (the heavy, a heavy-feel finisher, a counter) sends a foe flying; the ropes send him back faster;
// a flying body bowls the foes in its way; a plain blow throws nobody, nor a blow on a heavyweight unless he is stunned;
// the player's dodge into the ropes comes back off them and his next blow throws; the Cannonball backs into the ropes and
// comes off them flying. Held as relations to the level's own `ringRopes`, through the server's simulation, stepping the
// foes and the ropes as Game.update does.
// node tests/bellbrawl-ropes.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 5 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'bellbrawl');
const Game = sim.inspect().Game, ropes = g('ringRopes'), events = g('events'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), ES = g('ES'), PS = g('PS');
const L = Game.level.ringRopes, dt = 1 / 60, M = PLAYER_DEF.moveset;
assert.ok(ropes.on(Game), 'Bellbrawl fights in rings');
assert.ok(Game.zones.filter(z => z.ring).length === Game.zones.length, 'every fight, hers too, in a ring');
const zone = Game.zones.find(z => z.id === 'bb-weighin');
const foes = Game.enemies.filter(e => e.zone === zone.id);
assert.ok(foes.length >= 3, `the weigh-in has its challengers (${foes.length})`);
const R = ropes.rings(Game).find(r => r.zone === zone);
const [x0, x1] = [Math.min(...R.outline.map(p => p[0])), Math.max(...R.outline.map(p => p[0]))];
const cz = R.outline.reduce((s, p) => s + p[1], 0) / R.outline.length, y = zone.floor;
const p = new Player(PLAYER_DEF, 0, cz, 0, y); p.hp = p.maxHp = 1000;
Game.player = p;
const heard = { ropeBounce: [], ropeThrow: [], ropeBowl: [] };
for (const k of Object.keys(heard)) events.on(k, q => heard[k].push(q));
const place = (e, x, z) => { e.x = x; e.z = z; e.y = y; e.kx = e.kz = e.vx = e.vz = 0; e.wake(p); e.cooldown = 99; };
const step = secs => { for (let i = 0; i < Math.ceil(secs / dt); i++) { ropes.update(Game, dt, p); for (const e of foes) if (e.alive()) { e.cooldown = 99; e.update(dt, p); } } };
const hit = (e, attackId, o = {}) => events.emit('strike', { strike: { damage: 1, attackId, ...(o.riposte ? { riposte: true } : {}) }, attacker: p, target: e, at: { x: e.x, y: e.y, z: e.z }, blocked: !!o.blocked });

// A plain blow throws nobody; a blocked heavy neither.
place(foes[0], 0, cz); p.x = -3; p.z = cz;
hit(foes[0], M.ground.light); hit(foes[0], M.ground.heavy, { blocked: true });
assert.equal(heard.ropeThrow.length, 0, 'a light blow, or a heavy a guard turned, throws nobody');
// The heavy throws him east into the ropes; they send him back west, faster, through his friend standing in the middle.
place(foes[1], -1.6, cz + 0.4); place(foes[2], 30, cz);   // the third out of the way
p.x = -4.5; p.z = cz;   // the thrower behind his friend: the foe comes back past him
hit(foes[0], M.ground.heavy);
assert.equal(heard.ropeThrow.length, 1, 'the heavy throws');
const f0 = ropes.flying(Game).get(foes[0]);
assert.ok(f0 && f0.vx > 0, 'thrown away from the player, toward the far rope');
const outSpeed = Math.hypot(f0.vx, f0.vz), hp1 = foes[1].hp;
let back = null;
for (let i = 0; i < 240 && !back; i++) { step(dt); const F = ropes.flying(Game).get(foes[0]); if (F && F.bounced) back = Math.hypot(F.vx, F.vz); }
assert.ok(heard.ropeBounce.length >= 1 && heard.ropeBounce[0].body === foes[0], 'he meets the ropes');
assert.ok(back > outSpeed, `and comes back off them faster (${outSpeed.toFixed(1)} to ${back.toFixed(1)} m/s)`);
assert.ok(foes[0].x < x1 + 0.2, 'the ropes hold him in the ring');
step(1.2);
assert.ok(heard.ropeBowl.some(b => b.victim === foes[1]), 'on his way back he bowls his friend');
assert.ok(foes[1].hp < hp1 || !foes[1].alive(), 'and it costs his friend');
assert.ok(!heard.ropeBowl.some(b => b.victim === p), 'his own thrown foe never bowls the player');

// A heavyweight is thrown only once he reels from the stun.
const heavy = Game.enemies.find(e => e.def.stunToThrow && !e.isBoss());
heavy.x = 0; heavy.z = cz; heavy.y = y; heavy.zone = zone.id; zone.actors.push(heavy); heavy.wake(p);
const n0 = heard.ropeThrow.length;
hit(heavy, M.ground.heavy);
assert.equal(heard.ropeThrow.length, n0, 'a heavy blow alone does not throw the heavyweight');
heavy.setState(ES.STAGGER); heavy.stunFor = 2; heavy.downFor = 0;
hit(heavy, M.ground.heavy);
assert.equal(heard.ropeThrow.length, n0 + 1, 'stunned, he flies');
zone.actors.splice(zone.actors.indexOf(heavy), 1); ropes.flying(Game).delete(heavy);

// The player's dodge into the ropes: he comes back off them, and his next landed blow throws.
p.x = x1 - 2.2; p.z = cz; p.y = y; p.state = PS.IDLE; p.dashes = 3; p.ctl = new Proxy({}, { get: () => () => false });
p.startRoll({ x: 1, z: 0, has: true });
const b0 = heard.ropeBounce.length;
for (let i = 0; i < 40 && heard.ropeBounce.length === b0; i++) { p.update(dt, { x: 1, z: 0, has: true }, [], null); ropes.update(Game, dt, p); }
assert.ok(heard.ropeBounce.length > b0 && heard.ropeBounce[b0].body === p, 'a dodge into the ropes meets them');
assert.ok(Math.sin(p.yaw) < 0, 'and turns back off them, across the ring');
assert.ok(p.offRopes > 0, 'for a moment after, his blows throw');
const c = foes.find(e => e.alive() && !ropes.flying(Game).has(e)) || foes[2];
place(c, p.x - 2, p.z); c.setState(ES.CHASE);
const t0 = heard.ropeThrow.length;
hit(c, M.ground.light);
assert.equal(heard.ropeThrow.length, t0 + 1, 'off the ropes, even a light blow throws');

// The Cannonball backs into the ropes through his wind-up, and comes off them flying.
const bz = Game.zones.find(z => z.id === 'bb-barrel'), cb = Game.enemies.find(e => e.zone === bz.id && e.def.id === 'bbCannonball');
const BR = ropes.rings(Game).find(r => r.zone === bz), ccx = BR.outline.reduce((s, q) => s + q[0], 0) / BR.outline.length, ccz = BR.outline.reduce((s, q) => s + q[1], 0) / BR.outline.length;
cb.x = ccx; cb.z = ccz; cb.y = bz.floor; p.x = ccx - 6; p.z = ccz; p.y = bz.floor; p.state = PS.IDLE; cb.wake(p);
cb.yaw = Math.atan2(p.x - cb.x, p.z - cb.z);
cb.beginAttack(cb.def.attacks.find(a => a.ropeRun));
let flew = false, maxX = cb.x;
for (let i = 0; i < 300; i++) { ropes.update(Game, dt, p); cb.update(dt, p); maxX = Math.max(maxX, cb.x); if (ropes.flying(Game).has(cb)) flew = true; if (flew && cb.state !== ES.ACTIVE) break; }
assert.ok(maxX - ccx > 6, `he backs off to the ropes behind him (${(maxX - ccx).toFixed(1)} m)`);
assert.ok(flew, 'and comes off them flying');
console.log(`bellbrawl-ropes: thrown at ${outSpeed.toFixed(1)}, back at ${back.toFixed(1)} m/s; ${heard.ropeBounce.length} bounces, ${heard.ropeBowl.length} bowled; the Cannonball off the ropes: ok`);

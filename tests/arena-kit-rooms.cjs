'use strict';
// The arena kit's mechanics 2-6 (PLAN S3, js/arena-kit.js; pass 211) in the lobby's simulation, the one Boss Rush online
// and alone runs, each in its greybox duel (js/levels/kit-rooms.js): a barrel kicked into the boss strikes him, a pad
// throws a bot up, spikes strike the boss and a bot once a spring, a belt carries bodies, a rope carries a bot across
// and an air attack drops it; the frame carries the props.
// node tests/arena-kit-rooms.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const net = require('../src/game/net-protocol.js').ArenaNet;

const STEP = 1 / 60;
const sim = createSimulation({ seed: 11 });
sim.addBot();
const begin = duel => {
  sim.start('arena', duel); sim.setPlayers([]);
  const { Game, world, bots } = sim.inspect();
  return { Game, world, boss: Game.enemies[0], body: [...bots.values()][0].body };
};
const run = (seconds, each) => { for (let t = 0; t < seconds; t += STEP) { if (each) each(); sim.setPlayers([]); sim.tick(STEP); } };
const place = (b, x, z) => { b.x = b.px = x; b.z = b.pz = z; };
const still = b => { b.vx = b.vz = 0; };

{ // Barrels: the bot walks into one lined up on the boss; it flies, strikes him and breaks, then comes back.
  const { world, boss, body } = begin('kitPropsCaptain'), k = world.kit, barrel = k.props.find(p => p.def.id === 'barrel-9');   // at (12, 0)
  assert.equal(k.props.length, 10);
  const before = boss.hp;
  let kicked = false, broke = false;
  run(1.5, () => {
    boss.x = 6; boss.z = 0; boss.vx = boss.vz = 0;
    if (!kicked) { place(body, 12.9, 0); body.hp = body.maxHp; }
    kicked = kicked || Math.hypot(barrel.vx, barrel.vz) > 0;
    if (!kicked) return;
    if (barrel.gone > 0) broke = true;
    place(body, 16, 10);
  });
  assert.ok(kicked, 'the barrel is kicked by the body touching it');
  assert.ok(broke, 'it breaks on him');
  assert.ok(before - boss.hp >= 60, `it strikes him (${(before - boss.hp).toFixed(0)})`);
  const frame = sim.frame(false), wire = new net.FrameEncoder().encode(frame, []), back = new net.FrameDecoder().decode(JSON.parse(JSON.stringify(wire)));
  assert.equal(back.frame.kit.props.length, 10, 'the frame carries every barrel');
  assert.ok(back.frame.kit.props[9][4] > 0, 'a broken barrel is gone in the frame');
  run(7, () => place(body, 16, 10));
  assert.equal(barrel.gone, 0); assert.deepEqual([barrel.x, barrel.z], [12, 0], 'it comes back at its place');
}
{ // Pads: a bot stepping on one is thrown about its height up, then lands without falling damage.
  const { boss, body } = begin('kitAirCaptain');
  boss.x = 14; boss.z = 10;
  body.hp = body.maxHp; place(body, -9, 0); still(body);
  let top = 0, hp = body.hp;
  run(2.2, () => { boss.x = 14; boss.z = 10; top = Math.max(top, body.y); });
  assert.ok(top > 3.4 && top < 4.5, `the pad throws it up (${top.toFixed(2)} m)`);
  assert.ok(body.hp >= hp - 1e-6, 'it lands unhurt');
}
{ // Spikes: on its plate the boss takes foeDamage once a spring; a bot on another takes damage once a spring.
  const { world, boss, body } = begin('kitTrapsCaptain'), k = world.kit;
  const pin = () => { boss.x = 0; boss.z = 0; still(boss); place(body, -8, 6); body.maxHp = Math.max(body.maxHp, 1e4); };   // plate-4 (offset 3), plate-6 (offset 3)
  pin(); body.hp = body.maxHp = 1e4;
  const b0 = boss.hp, p0 = body.hp;
  run(4.5, pin);   // one cycle: each plate springs once
  assert.ok(Math.abs((b0 - boss.hp) - 110) < 1, `the spikes strike the boss once (${(b0 - boss.hp).toFixed(1)})`);
  assert.ok(Math.abs((p0 - body.hp) - 20) < 1e-6, `and the bot once (${(p0 - body.hp).toFixed(1)})`);
}
{ // Belts: a bot standing still on the north belt is carried east; the boss on the south one west.
  const { boss, body } = begin('kitBeltsCaptain');
  place(body, -6, 5); still(body); boss.x = 6; boss.z = -5;
  const bx = body.x, ex = boss.x;
  run(1, () => { body.hp = body.maxHp; });
  assert.ok(body.x - bx > 2.5, `the north belt carries the bot east (${(body.x - bx).toFixed(2)})`);
  assert.ok(ex - boss.x > 1, `the south belt carries the boss west (${(ex - boss.x).toFixed(2)})`);
}
{ // Ropes: a bot on an end rides the rope high across; partway it attacks in the air and drops off.
  const { world, boss, body } = begin('kitRopesCaptain'), k = world.kit;
  place(body, -12, -7); still(body); body.hp = body.maxHp;
  run(0.1, () => { boss.x = 14; boss.z = 10; });
  assert.ok(k.riders.has(body), 'stepping on the end starts the ride');
  run(1, () => { boss.x = 14; boss.z = 10; });
  assert.ok(body.y > 3 && body.x > -6 && body.z > -4, `it rides high along the rope (${body.x.toFixed(1)}, ${body.y.toFixed(1)}, ${body.z.toFixed(1)})`);
  run(0.3, () => { boss.x = 14; boss.z = 10; body.ctl.press('light'); });
  assert.ok(!k.riders.has(body), 'an air attack lets go');
  run(1.5, () => { boss.x = 14; boss.z = 10; });
  assert.ok(body.y < 0.01, 'it falls to the floor');
}
console.log('arena kit rooms: barrels, pads, spikes, belts, ropes ok');

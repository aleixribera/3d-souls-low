'use strict';
// The gilt, Aurel's rule (pass 433, js/gilt.js; docs/story/aurel-progress.md "The one idea"): what holds still turns to gold.
//  - A player standing still in a fight gilds and, full, is held (a stagger); striking in place gilds slower; moving
//    sheds it; a dash sheds it all; far from any awake foe, standing never gilds.
//  - The fountains: wading in breaks a gilded hold.
//  - A foe held still (staggered) gilds into a statue; the next blow shatters it for more than its own damage, and the
//    gold leaf knocks down and gilds the foes round it. A boss never gilds.
//  - A `gild` blow (the Mint-Master's Stamp) gilds whatever stands in its ring, his own Hirelings too.
// Through the server's simulation (js/lobby-sim.js runs the same step with friends; Game.update alone).
// node tests/aurel-gilt.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'aurel');
const Game = sim.inspect().Game, gilt = g('gilt'), ES = g('ES'), PS = g('PS'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF');
const L = Game.level, G = L.gilt, dt = 1 / 60;
assert.ok(G, 'Aurel has the gilt');

const foes = id => Game.enemies.filter(e => e.zone === `au-${id}`);
const wake = list => { for (const e of list) e.setState(ES.CHASE); };
const sleep = () => { for (const e of Game.enemies) { e.setState(ES.IDLE); e.gilt = 0; e.gildedFor = 0; e.hp = e.def.hp; } };
const body = (x, z, y) => { const p = new Player(PLAYER_DEF, x, z, 0, y); p.grounded = true; p.vx = 0; p.vz = 0; return p; };
const run = (p, s, list = Game.enemies) => { for (let t = 0; t < s; t += dt) gilt.players(L, [p], list, dt); };

// ---- The player: still in a fight gilds and holds; moving sheds; a dash sheds all; no fight, no gilt
{
  sleep();
  const [a] = foes('quay'); wake([a]);
  const p = body(a.x + 3, a.z, a.y);
  run(p, G.build * 0.5);
  assert.ok(p.gilt > 0.4 && p.gilt < 0.6, `half the build standing still: half gilded (${p.gilt.toFixed(2)})`);
  run(p, G.build * 0.55);
  assert.ok(p.gildedFor > 0 && p.state === PS.STAGGER, 'full: gilded, held in a stagger');
  run(p, G.lock + 0.1);
  assert.ok(!(p.gildedFor > 0) && p.gilt < 0.1, `the hold runs out and the gold falls away (building again from ${p.gilt.toFixed(2)})`);

  const q = body(a.x + 3, a.z, a.y);
  run(q, G.build * 0.6); const at = q.gilt;
  q.vx = 5; run(q, G.shed * 0.3);
  assert.ok(q.gilt < at - 0.2, `moving sheds it (${at.toFixed(2)} -> ${q.gilt.toFixed(2)})`);
  q.vx = 0; run(q, G.build * 0.4); q.setState(PS.ROLL); run(q, dt);
  assert.equal(q.gilt, 0, 'a dash sheds it all');

  const s = body(a.x + 3, a.z, a.y); s.setState(PS.ATTACK);
  const t = body(a.x + 3, a.z, a.y);
  run(s, G.build * 0.5); run(t, G.build * 0.5);
  assert.ok(s.gilt < t.gilt * 0.7, `striking in place gilds slower than standing (${s.gilt.toFixed(2)} vs ${t.gilt.toFixed(2)})`);

  sleep();
  const far = body(a.x + 3, a.z, a.y);
  run(far, G.build * 1.5);
  assert.equal(far.gilt || 0, 0, 'no awake foe near: standing still never gilds (exploring is free)');
}

// ---- The fountains break a gilded hold
{
  sleep();
  const [a] = foes('hollis'); a.setState(ES.CHASE);
  const W = G.wash[1], p = body(W.x + W.r + 1.5, W.z, L.rooms.find(r => r.id === 'court').y);
  a.x = p.x + 4; a.z = p.z; a.y = p.y;   // Hollis close by: a fight on
  run(p, G.build + 0.1, [a]);
  assert.ok(p.gildedFor > 0, 'gilded by Hollis\'s pool');
  p.x = W.x; p.z = W.z; run(p, dt, [a]);
  assert.ok(!(p.gildedFor > 0) && p.gilt === 0 && p.state !== PS.STAGGER, 'one step into the water and the hold breaks');
}

// ---- Foes: held still they gild into statues; a statue shatters, and its leaf takes the foes round it
{
  sleep();
  const crowd = foes('square'), [e, n] = crowd.filter(f => f.def.id === 'auHireling');
  n.x = e.x + 1.5; n.z = e.z; n.y = e.y; n.setState(ES.CHASE);
  e.setState(ES.STAGGER); e.stunFor = 99;
  const rate = e.def.gilt.rate;
  for (let t = 0; t < G.foe / rate + 0.1; t += dt) gilt.step(L, [e, n], [], dt);
  assert.ok(e.gildedFor > 0, `staggered ${(G.foe / rate).toFixed(1)} s: a gilded statue`);
  const hp = e.hp, p = body(e.x + 1.5, e.z + 1, e.y), strike = { damage: 10, knock: 0, poise: 0, attackId: 'x' };
  const res = e.takeHit(strike, p);
  assert.ok(res.shattered, 'the next blow shatters it');
  assert.ok(hp - e.hp > strike.damage, `it takes more than the blow (${(hp - e.hp).toFixed(0)} of ${hp})`);
  assert.ok(n.gilt > 0 || n.gildedFor > 0, 'the gold leaf gilds the foe beside it');
  assert.ok(n.downFor > 0 || n.gildedFor > 0, 'and knocks it down');

  sleep();
  const [boss] = foes('hollis'); boss.setState(ES.STAGGER); boss.stunFor = 99;
  for (let t = 0; t < G.foe * 3; t += dt) gilt.step(L, [boss], [], dt);
  assert.ok(!(boss.gilt > 0) && !(boss.gildedFor > 0), 'Hollis never gilds');
}

// ---- The Stamp: a gild blow gilds what stands in its ring, his own crew and the player
{
  sleep();
  const mint = foes('mint'), m = mint.find(f => f.def.id === 'auMintMaster'), h = mint.find(f => f.def.id === 'auHireling');
  const stamp = m.def.attacks.find(a => a.id === 'mmStamp'), fwd = stamp.box.fwd;
  m.yaw = 0; const x = m.x + Math.sin(m.yaw) * fwd, z = m.z + Math.cos(m.yaw) * fwd;
  h.x = x + 1; h.z = z; h.y = m.y; h.setState(ES.CHASE);
  const p = body(x - 1, z, m.y);
  m.setState(ES.ACTIVE); m.attack = stamp; m.hitIndex = 0;
  gilt.step(L, [m, h], [p], dt);
  assert.ok(p.gildedFor > 0, 'the player in its ring: gilded at once');
  assert.ok(h.gildedFor > 0, 'his own Hireling in its ring: a statue');
  const before = p.gildedFor; gilt.step(L, [m, h], [p], dt);
  assert.ok(p.gildedFor <= before, 'the blow gilds once, not every step it is active');
}
// ---- With friends: a browser's own player gilded by its copy of the server's foe striking (gilt.struck), once a blow;
// a statue taken out of its hold another way is gold no more
{
  sleep();
  const m = foes('mint').find(f => f.def.id === 'auMintMaster'), stamp = m.def.attacks.find(a => a.id === 'mmStamp');
  m.yaw = 0; m.giltStruck = -1;
  const p = body(m.x, m.z + stamp.box.fwd, m.y);
  m.setState(ES.ACTIVE); m.attack = stamp; m.hitIndex = 0;
  gilt.struck(L, [m], [p]);
  assert.ok(p.gildedFor > 0, 'the player in the Stamp ring: gilded by the copy');
  const h = foes('mint').find(f => f.def.id === 'auHireling'); h.setState(ES.STAGGER); h.stunFor = 99;
  for (let t = 0; t < G.foe / h.def.gilt.rate + 0.1; t += dt) gilt.step(L, [h], [], dt);
  assert.ok(h.gildedFor > 0, 'a statue');
  h.setState(ES.CHASE); gilt.step(L, [h], [], dt);   // as a takedown or a toll's knock-down ending leaves it
  assert.ok(!(h.gildedFor > 0) && !(h.gilt > 0), 'out of its hold another way: no longer a statue');
}
console.log('aurel-gilt: ok');

'use strict';
// The bells, Hushfall's weapon (pass 391; docs/islands/hushfall/sheet.md "The bells fight on your side, fairly",
// js/game-level.js bells, CONFIG.bells):
//  - The data: every bell named by its fight; every foe on the road downed by a toll (`toll`), the Warden never.
//  - The hum: blows landed within `fill` m fill it a step each `blows`; blows further off do not; full, it shakes for the
//    whole tell before it tolls; a won fight's bell hums no more.
//  - The toll: a wave out to `ring` m that downs foes (their `toll` s) and the player (CONFIG.bells.down s), no damage to
//    either; anyone past the ring stands; the toll is a noise that wakes a fight in earshot.
//  - Fair: from anywhere inside the ring a dash timed on the wave gets through it, and a run from the bell's foot started a
//    reaction after the shake begins clears it.
//  - With friends: the server's step downs the foes and sends `bell` and `noise` events to the browsers.
// node tests/hushfall-bells.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'hushfall');
const Game = sim.inspect().Game, bells = g('bells'), noise = g('noise'), ES = g('ES'), PS = g('PS'), CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), events = g('events');
const L = Game.level, C = CONFIG.bells, dt = 1 / 60;
const zone = id => Game.zones.find(z => z.id === `hf-${id}`), foes = id => Game.enemies.filter(e => e.zone === `hf-${id}`);
const heard = []; events.on('bell', d => heard.push(d.stage)); const noises = []; events.on('noise', d => noises.push(d.kind));

// ---- The data
assert.ok(L.bells.length >= 10, `Hushfall hangs its bells (${L.bells.length})`);
for (const b of L.bells) assert.ok(Game.zones.some(z => (z.bells || []).includes(b.id)), `${b.id}: a fight fights beside it`);
for (const e of Game.enemies) assert.equal(e.toll > 0, !e.isBoss(), `${e.baseDef.id} in ${e.zone}: a toll downs every foe but the Warden`);
assert.ok(L.noise.toll > L.noise.blow, 'a toll carries further than a blow');

// A body of our own, moved by hand; `hands` press what we say.
let press = null;
const hands = new Proxy({}, { get: (t, k) => k === 'consume' ? a => { if (press === a) { press = null; return true; } return false; } : () => false });
const body = (x, z, y) => { const p = new Player(PLAYER_DEF, x, z, 0, y); p.ctl = hands; return p; };
const fresh = () => {
  bells.reset();
  for (const e of Game.enemies) { e.setState(e.home.state); e.x = e.home.x; e.y = e.home.y; e.z = e.home.z; e.hp = e.def.hp; e.bellHp = undefined; e.grounded = true; }
  for (const z of Game.zones) z.gate.open = false;
};
const B0 = () => bells.view().find(b => b.id === 'cells-1');
const [ux, uz] = (() => { const b = L.bells.find(b => b.id === 'cells-1'), dx = -10 - b.x, dz = 130 - b.z, k = Math.hypot(dx, dz); return [dx / k, dz / k]; })();   // from the bell in over its pillar
const out = (B, d) => [B.x + ux * d, B.z + uz * d];
const step = (players = [], n = 1, mv = null) => { for (let i = 0; i < n; i++) { for (const p of players) p.update(dt, mv ? mv(p) : { x: 0, z: 0, has: false }, [], null); bells.step(L, Game.enemies, players, dt, Game.zones); noise.step(L, Game.enemies, players, dt); } };
// Fill bell `b` to full with blows on foe `e` (moved beside it).
const fill = (B, e, at = 2) => { [e.x, e.z] = out(B, at); e.y = B.y; step(); for (let i = 0; i < C.blows * C.steps; i++) { if (i) step([], 19); e.hp -= 1; step(); } };   // a blow each 20 steps; the last ends it

// ---- The hum
{
  fresh(); step();
  const B = B0(), [e] = foes('cells');
  [e.x, e.z] = out(B, C.fill + 1.5); step();
  for (let i = 0; i < 10; i++) { e.hp -= 1; step([], 20); }
  assert.equal(B.hum, 0, 'blows past its reach leave it still');
  heard.length = 0;
  [e.x, e.z] = out(B, 2); step();
  for (let i = 0; i < C.blows; i++) { e.hp -= 1; step([], 20); }
  assert.equal(B.hum, 1, `${C.blows} blows beside it: a step of hum`);
  for (let i = 0; i < C.blows * (C.steps - 1); i++) { e.hp -= 1; step([], 20); }
  assert.equal(B.hum, C.steps, 'full');
  assert.ok(heard.includes('shake') && B.shake > 0, 'full, it shakes: the tell');
  let t = C.shake - B.shake; while (B.front < 0 && t < 5) { step(); t += dt; }   // from the shake's start
  assert.ok(t >= CONFIG.area.tell - 1e-6 && Math.abs(t - C.shake) < 2 * dt, `it tolls ${t.toFixed(2)} s after the shake starts (a heavy's tell: ${CONFIG.area.tell} s or more)`);
  assert.ok(noises.includes('toll'), 'the toll is a noise');
  fresh(); step(); zone('cells').gate.open = true;
  fill(B0(), foes('cells')[0]);
  assert.equal(B0().hum, 0, 'its fight won, the bell hums no more');
}

// ---- The toll downs foes and the player alike, no damage; past the ring stands
{
  fresh(); step();
  const B = B0(), [a, b] = foes('cells'), near = body(...out(B, 3), B.y), far = body(...out(B, C.ring + 0.3), B.y);   // just past the drawn ring
  step([near, far], 30);
  fill(B, a); [b.x, b.z] = out(B, 4.5); b.y = B.y; b.state = ES.CHASE;
  const hp = [near.hp, a.hp, b.hp];
  let t = 0, downAt = null; while (t < C.shake + C.wave + 0.2) { step([near, far]); t += dt; if (downAt === null && near.state === PS.STAGGER) downAt = t; }
  if (process.env.BDEBUG) console.log({ st: near.state, y: near.y, By: B.y, g: near.grounded, inv: near.invulnerable(), r: near.radius, x: near.x - B.x, z: near.z - B.z, downAt });
  assert.equal(near.downFor, C.down, `the player in the ring is down (${near.state})`);
  assert.ok(a.downFor === a.toll && b.downFor === b.toll && a.state === ES.STAGGER && b.state === ES.STAGGER, 'both foes in the ring are down');
  assert.deepEqual([near.hp, a.hp, b.hp], hp, 'no damage to anyone');
  assert.ok(far.state !== PS.STAGGER, 'past the ring, the player stands');
  for (let i = 0; i < Math.ceil((C.down + 0.1) / dt); i++) { step([near, far]); a.update(dt, near); }
  assert.notEqual(near.state, PS.STAGGER, `up again after ${C.down} s`);
  for (let i = 0; i < Math.ceil((a.toll - C.down) / dt); i++) a.update(dt, near);
  assert.ok(a.state !== ES.STAGGER, `a foe is up again after its ${a.toll} s`);
}

// ---- Fair: a dash on the wave gets through from anywhere in the ring; a run from its foot gets clear
{
  const front = d => C.shake + d / (C.ring / C.wave);   // when the front reaches d m out, from the shake's start
  for (const d of [1.2, 2, 3, 4, 5, 5.8]) {
    fresh(); step();
    const B = B0(), p = body(...out(B, d), B.y);
    step([p], 30);
    fill(B, foes('cells')[0], 2.5);
    let t = 0;
    // the dash starts as the front comes within 1.5 m of the player, toward the bell (through the wave)
    while (t < C.shake + C.wave + 0.5) {
      if (press === null && p.state !== PS.ROLL && t >= front(d) - 1.5 / (C.ring / C.wave) && t < front(d)) press = 'roll';
      step([p], 1, () => p.state === PS.ROLL || press ? { x: -ux, z: -uz, has: true } : { x: 0, z: 0, has: false }); t += dt;
      if (p.state === PS.STAGGER) break;
    }
    assert.notEqual(p.state, PS.STAGGER, `a dash on the wave at ${d} m gets through`);
  }
  fresh(); step();
  const B = B0(), p = body(...out(B, 1.4), B.y); step([p], 30);
  fill(B, foes('cells')[0], 2.5);
  let t = 0, down = false;
  while (t < C.shake + C.wave + 0.3) { step([p], 1, () => t >= CONFIG.area.locked ? { x: ux, z: uz, has: true } : { x: 0, z: 0, has: false }); t += dt; down = down || p.state === PS.STAGGER; }
  assert.ok(!down, `a walk from the bell's foot, a reaction late, gets clear (at ${Math.hypot(B.x - p.x, B.z - p.z).toFixed(1)} m)`);
}

// ---- The toll wakes a fight in earshot
{
  fresh(); step();
  const B = B0(); for (const e of foes('lantern')) e.setState(e.home.state);
  const d = Math.min(...foes('lantern').map(e => Math.hypot(e.x - B.x, e.z - B.z)));
  const p = body(...out(B, C.ring + 2), B.y);   // a noise wakes foes toward a player
  fill(B, foes('cells')[0]);
  step([p], Math.ceil((C.shake + 0.1) / dt));
  assert.ok(d < L.noise.toll && foes('lantern').some(e => !noise.unaware(e)), `the lantern pillar's fight (${d.toFixed(0)} m off) hears the toll`);
}

// ---- With friends: the server's step downs foes and sends the bell and its noise to the browsers
{
  fresh(); sim.tick(dt); sim.frame();
  const B = B0(), [a] = foes('cells');
  [a.x, a.z] = out(B, 2); a.y = B.y; a.state = ES.CHASE; a.grounded = true;
  const sent = [];
  for (let i = 0; i < C.blows * C.steps; i++) { a.hp -= 1; for (let j = 0; j < 20; j++) { sim.tick(dt); sent.push(...sim.frame().events); } }
  for (let i = 0; i < 90; i++) { sim.tick(dt); sent.push(...sim.frame().events); }
  const kinds = sent.map(d => d.type === 'bell' ? 'bell:' + d.stage : d.type === 'noise' ? 'noise:' + d.kind : null).filter(Boolean);
  assert.ok(kinds.includes('bell:shake') && kinds.includes('bell:toll'), `the browsers are told of its shake and toll (${[...new Set(kinds)]})`);
  assert.ok(kinds.includes('noise:toll'), 'and shown its noise');
}
console.log(`hushfall-bells: ${L.bells.length} bells; tell ${C.shake} s, ring ${C.ring} m, down ${C.down} s (foes ${Game.enemies.find(e => e.toll).toll} s): ok`);

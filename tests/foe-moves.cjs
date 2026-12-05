'use strict';
// Foe movement as data (pass 374, PLAN S5; js/foe-moves.js): each building block of a def's `moves` does what its line
// says, on the lab foes of js/data/test-enemies.js, in the shared simulation (the server's too). And none of them steps
// a foe outward from the player (VISION note 12).
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: +(process.env.SEED || 374) });
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const PLAYER_DEF = g('PLAYER_DEF'), ES = g('ES'), Enemy = g('Enemy'), ENEMY_BY_ID = g('ENEMY_BY_ID'), crowd = g('crowd'), Player = g('Player'), angDiff = g('angDiff');
sim.start('arena', 'labDart');   // the arena's floor and walls
const DT = 1 / 60, H = Math.hypot;

// One fight: foes of `id` at `at` [[x, z], ...], the player standing at the arena's middle facing +z. Runs `secs` s,
// calling `each(t, foes, player)` every step. Returns the foes and the player.
function fight(id, at, secs, each = () => {}, { notice = 30 } = {}) {
  const P = new Player(PLAYER_DEF, 0, 0, 0);
  const foes = at.map(([x, z]) => { const e = new Enemy(ENEMY_BY_ID[id], { x, y: 0, z, yaw: Math.atan2(-x, -z), behavior: 'arena', notice }); return e; });
  crowd.reset(); crowd.enemies = foes; crowd.forLevel = null;
  for (let t = 0; t < secs; t += DT) {
    for (const e of foes) e.update(DT, P);
    each(t, foes, P);
  }
  return { foes, P };
}
const speed = e => H(e.vx, e.vz);
const outward = (e, P) => { const dx = e.x - P.x, dz = e.z - P.z, d = H(dx, dz) || 1; return (e.vx * dx + e.vz * dz) / d; };
const moving = e => e.state === ES.CHASE && e.kx === 0 && e.kz === 0 && Math.abs(e.kx) + Math.abs(e.kz) < 1e-3;
let worstOut = { v: 0, who: '' };
const note12 = (e, P) => { if (moving(e) && e.stateTime > 0.3) { const o = outward(e, P); if (o > worstOut.v) worstOut = { v: o, who: e.def.id }; if (process.env.DBG && o > 0.5) console.log(e.def.id, o.toFixed(2), e.stateTime.toFixed(2), e.dartLeft, e.dartRest, e.playerDist.toFixed(2), e.stepIn, e.backingOff); } };

// ---- dart: fast bursts, to both sides ----
{
  let top = 0, flips = 0, lastSide = 0;
  fight('labDart', [[0, 9]], 8, (t, [e], P) => {
    note12(e, P); top = Math.max(top, speed(e));
    const a = Math.atan2(e.x - P.x, e.z - P.z), side = Math.sign(e.vx * Math.cos(a) - e.vz * Math.sin(a));
    if (speed(e) > 5 && side && side !== lastSide) { if (lastSide) flips++; lastSide = side; }
  });
  assert.ok(top >= 8, `dart: bursts near its 9 m/s (top ${top.toFixed(1)})`);
  assert.ok(flips >= 3, `dart: side to side (${flips} changes of side in 8 s)`);
}
// ---- sidestep: moves only sideways to its own body, and still strikes ----
{
  let n = 0, side = 0, struck = false;
  fight('labSidestep', [[0, 8]], 10, (t, [e], P) => {
    note12(e, P);
    if (e.state === ES.WINDUP) struck = true;
    if (e.state !== ES.CHASE || speed(e) < 2 || !e.crabbing) return;   // crabbing (not squared up to strike)
    n++; if (Math.abs(Math.sin(e.yaw) * e.vx + Math.cos(e.yaw) * e.vz) / speed(e) < 0.4) side++;
  });
  assert.ok(n > 60 && side / n >= 0.85, `sidestep: its body square to its way (${side}/${n} steps sideways)`);
  assert.ok(struck, 'sidestep: it stops dead and strikes');
}
// ---- circle: orbits, turning back now and then ----
{
  let swept = 0, prev = null, turns = 0, lastDir = 0;
  fight('labCircle', [[0, 6]], 10, (t, [e], P) => {
    note12(e, P);
    const a = Math.atan2(e.x - P.x, e.z - P.z);
    if (prev !== null && e.state === ES.CHASE) { const d = angDiff(a, prev); swept += Math.abs(d); const s = Math.sign(d); if (Math.abs(d) > 1e-3 && s !== lastDir) { if (lastDir) turns++; lastDir = s; } }
    prev = a;
  });
  assert.ok(swept > Math.PI, `circle: goes round the player (${swept.toFixed(1)} rad)`);
  assert.ok(turns >= 1, `circle: turns back (${turns})`);
}
// ---- stalk: slow in, then a rush ----
{
  let slow = 0, slowN = 0, fast = 0;
  fight('labStalk', [[0, 10]], 10, (t, [e], P) => {
    note12(e, P);
    if (e.state !== ES.CHASE) return;
    if (e.stepIn) fast = Math.max(fast, speed(e)); else if (e.playerDist > 3) { slow = Math.max(slow, speed(e)); slowN++; }
  });
  const S = ENEMY_BY_ID.labStalk.speed;
  assert.ok(slowN > 30 && slow <= S * 0.5, `stalk: creeps in at under half its speed (${slow.toFixed(2)} of ${S})`);
  assert.ok(fast >= S * 1.5, `stalk: rushes as it steps in (${fast.toFixed(2)})`);
}
// ---- still + hide still: part of the place until near, never a step ----
{
  const P = new Player(PLAYER_DEF, 0, 0, 0), e = new Enemy(ENEMY_BY_ID.labStill, { x: 0, y: 0, z: 6, yaw: Math.PI, behavior: 'arena', notice: 30 });
  crowd.reset(); crowd.enemies = [e];
  for (let t = 0; t < 2; t += DT) e.update(DT, P);
  assert.ok(e.hiding && e.state === ES.IDLE && !e.awake(), 'still: hidden, not a target, while the player is 6 m off');
  assert.equal(e.wake(P), false, 'still: no alert stirs it');
  P.z = 2.5;   // 3.5 m off: outside its 3 m
  for (let t = 0; t < 0.5; t += DT) e.update(DT, P);
  assert.ok(e.hiding, 'still: 3.5 m off, outside its 3 m, it stays hidden');
  P.z = 4.5;   // 1.5 m: in its reach
  let struck = false, moved = 0;
  for (let t = 0; t < 8; t += DT) { e.update(DT, P); if (e.state === ES.WINDUP) struck = true; moved = Math.max(moved, H(e.x, e.z - 6)); }
  assert.ok(!e.hiding && e.awake(), 'still: the player near, it turns to fight');
  assert.ok(moved < 0.05, `still: never a step (moved ${moved.toFixed(3)} m)`);
  assert.ok(struck, 'still: it strikes where it stands');
}
// ---- hide buried: unseen and untouchable, bursts up near ----
{
  const P = new Player(PLAYER_DEF, 0, 0, 0), e = new Enemy(ENEMY_BY_ID.labBuried, { x: 0, y: 0, z: 8, yaw: Math.PI, behavior: 'arena', notice: 30 });
  crowd.reset(); crowd.enemies = [e];
  for (let t = 0; t < 2; t += DT) e.update(DT, P);
  assert.ok(e.state === ES.DORMANT && e.invulnerable() && !e.awake() && g('FoeMoves').buried(e), 'buried: under the floor, untouchable, while the player is 8 m off');
  P.z = 4.5; P.y = 6;   // near, but on a walkway above: no fight to be had
  for (let t = 0; t < 0.5; t += DT) e.update(DT, P);
  assert.ok(e.hiding && e.state === ES.DORMANT, 'buried: a player near but out of reach above does not bring it out');
  P.y = 0;
  e.update(DT, P);
  assert.equal(e.state, ES.RISE, 'buried: the player near, it bursts up');
  assert.ok(!e.invulnerable(), 'buried: out of the floor, it can be hit');
  for (let t = 0; t < 0.7; t += DT) e.update(DT, P);
  assert.equal(e.state, ES.CHASE, 'buried: up within its rise (0.6 s) and fighting');
}
// ---- pounce: springs across the gap and lands in reach ----
{
  let leapt = false, landed = null;
  fight('labPounce', [[0, 7]], 5, (t, [e], P) => {
    if (e.state === ES.LEAP) leapt = true;
    else if (leapt && landed === null) landed = e.playerDist;
  });
  assert.ok(leapt, 'pounce: it leaps from 7 m');
  assert.ok(landed !== null && landed <= ENEMY_BY_ID.labPounce.attacks[0].range + 0.6, `pounce: lands in its reach (${landed && landed.toFixed(2)} m)`);
}
// ---- flank: works round to the player's back ----
{
  const { foes: [e], P } = fight('labFlank', [[0.5, 5]], 8, (t, [e], P) => note12(e, P));
  const behind = Math.abs(angDiff(Math.atan2(e.x - P.x, e.z - P.z), P.yaw + Math.PI));
  assert.ok(behind < 0.8, `flank: ends behind the player (${behind.toFixed(2)} rad off)`);
}
// ---- pack: two of a kind take opposite sides ----
{
  let sum = 0, n = 0;   // how far apart round the player they stand, on average over the last 4 s
  fight('labPack', [[-1, 6], [1, 6.5]], 9, (t, [a, b], P) => {
    note12(a, P); note12(b, P);
    if (t > 5) { sum += Math.abs(angDiff(Math.atan2(a.x - P.x, a.z - P.z), Math.atan2(b.x - P.x, b.z - P.z))); n++; }
  });
  assert.ok(sum / n > 2, `pack: on opposite sides of the player (${(sum / n).toFixed(2)} rad apart on average; started 0.3)`);
}
// ---- a still foe placed on a patrol stands; a pounce's flag never outlives its leap ----
{
  const e = new Enemy(ENEMY_BY_ID.labStill, { x: 0, y: 0, z: 6, yaw: 0, behavior: 'patrol', path: [0, 3], notice: 30 });
  assert.equal(e.state, ES.IDLE, 'still: a patrol placement stands instead');
  const f = new Enemy(ENEMY_BY_ID.labPounce, { x: 0, y: 0, z: 6, yaw: 0, behavior: 'arena', notice: 30 });
  f.pouncing = true; f.setState(ES.LEAP); f.setState(ES.STAGGER);
  assert.equal(f.pouncing, false, 'pounce: knocked out of its leap, the pounce is over');
}
// ---- note 12: no block steps a foe outward ----
assert.ok(worstOut.v < 0.5, `note 12: no foe moved outward faster than 0.5 m/s holding (${worstOut.v.toFixed(2)} m/s, ${worstOut.who})`);

// ---- the data check names a bad block ----
{
  const validateData = g('validateData'), d = ENEMY_BY_ID.labDart, was = d.moves;
  d.moves = { approach: { style: 'zigzag' } };
  const errs = validateData({ visual: false });
  d.moves = was;
  assert.ok(errs.some(m => m.includes('labDart') && m.includes('approach.style')), 'validate: an unknown style is named');
}
console.log('foe-moves: ok');

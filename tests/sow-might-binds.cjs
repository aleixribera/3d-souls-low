'use strict';
// Shadow of War combat, pass 531: the default binds on keyboard and mouse and on a controller, the Might meter
// (built by landed blows, counters, perfect dodges and blows taken; drained after a wait; spent whole by the
// Execution (F) or the Might Blast (G)), and the gates on both. docs/ and CONFIG.might (js/config.js) hold the numbers.
// node tests/sow-might-binds.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 531 });
sim.start('arena', 'hollow', Array(3).fill('hollow'));
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), PS = g('PS'), ES = g('ES');
// The binds live in js/input.js and js/gamepad.js, browser scripts the headless simulation does not load: their
// table literals are read from the source and evaluated here, so the test checks the shipped table itself.
function literal(file, decl, end) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
  const at = src.indexOf(decl); assert.ok(at >= 0, `${file} declares ${decl}`);
  const stop = src.indexOf(end, at) + end.length;
  const name = decl.split(' ')[1];
  return new Function(`${src.slice(at, stop)}\nreturn ${name};`)();
}
const DEFAULT_ACTIONS = literal('input.js', 'const DEFAULT_ACTIONS = ', '\n});');
const PAD_CHORDS = literal('gamepad.js', 'const PAD_CHORDS = ', '};');
const Game = sim.inspect().Game, dt = CONFIG.step, M = CONFIG.might;
const still = foe => { foe.update = () => {}; foe.step = () => {}; };

// 1. The binds: the Shadow of War layout on keyboard and mouse, and on a controller (PS names; the pad's glyphs follow).
{
  const want = {
    attack: ['KeyJ', 'Mouse0', 'PadX', 'TouchLight'],          // light attack: J, LMB, Square
    counter: ['KeyL', 'Mouse2', 'PadY', 'TouchBlock'],         // counter (parry): L, RMB, Triangle
    dodge: ['Space', 'PadA', 'TouchDodge'],                    // dodge: Space, Cross
    stun: ['KeyE', 'PadB'],                                    // stun: E, Circle
    execute: ['KeyF', 'PadY+PadB'],                            // Execution: F, Triangle + Circle
    blast: ['KeyG', 'PadX+PadA'],                              // Might Blast: G, Square + Cross
    groundExec: ['Shift+KeyJ', 'Shift+Mouse0', 'PadRT+PadX'],  // ground Execution: Shift + J or LMB, R2 + Square
    interact: ['KeyT', 'PadRB', 'TouchInteract'],              // interact: T, R1
    jump: ['KeyQ', 'TouchJump'],                               // jump: Q (SoW has no jump key on the pad)
  };
  for (const [action, codes] of Object.entries(want)) assert.deepEqual(DEFAULT_ACTIONS[action], codes, `default ${action}`);
  // Each key or button is bound to one action only (a clash would make a press ambiguous).
  const seen = new Map();
  for (const [action, codes] of Object.entries(DEFAULT_ACTIONS)) for (const c of codes) {
    if (c.includes('+')) continue;   // a chord shares its buttons with the single binds beside it
    assert.ok(!seen.has(c) || seen.get(c) === action, `${c} is bound to one action (${seen.get(c)}, ${action})`);
    seen.set(c, action);
  }
  // Gamepad chords: each is two buttons, and each button is also a single bind of the table.
  assert.deepEqual(PAD_CHORDS['PadY+PadB'], ['PadY', 'PadB'], 'Execution chord: Triangle + Circle');
  assert.deepEqual(PAD_CHORDS['PadX+PadA'], ['PadX', 'PadA'], 'Might Blast chord: Square + Cross');
  assert.deepEqual(PAD_CHORDS['PadRT+PadX'], ['PadRT', 'PadX'], 'ground Execution chord: R2 + Square');
  assert.ok(CONFIG.gamepad.chordWindow > 0 && CONFIG.gamepad.chordWindow <= 0.5, 'the chord window is short');
}

// 2. The Might meter: it is built by the four sources, drained after the wait, and bounded.
const p = new Player(PLAYER_DEF, 0, 0, 0);
assert.equal(p.might, 0, 'Might starts empty');
assert.equal(p.mightFull(), false);
p.gainMight(M.strike); assert.equal(p.might, M.strike, 'a landed blow adds its share');
p.gainMight(M.counter); p.gainMight(M.dodge); p.gainMight(M.hurt);
assert.equal(p.might, M.strike + M.counter + M.dodge + M.hurt, 'counters, perfect dodges and blows taken add theirs');
p.gainMight(1000); assert.equal(p.might, M.max, 'Might is capped at the max');
assert.equal(p.mightFull(), true, 'full at the max');
p.might = 0; p.mightIdle = 0;

// It drains only after decayWait seconds with no gain, at decay per second.
p.gainMight(50); p.mightStep(0); const h = p.might;
for (let t = 0; t < M.decayWait - 0.1; t += dt) { p.mightStep(dt); }
assert.equal(p.might, h, 'no drain while the wait runs');
for (let t = 0; t < 1; t += dt) p.mightStep(dt);
assert.ok(p.might < h, `drains after the wait (${h} -> ${p.might.toFixed(2)})`);
p.gainMight(1); assert.equal(p.mightIdle, 0, 'a gain resets the wait');

// 3. Spending: the Execution takes a foe down only with Might full and spends the meter whole.
sim.start('arena', 'hollow', Array(3).fill('hollow'));
const foes = Game.enemies; foes.forEach(still);
const q = new Player(PLAYER_DEF, 0, 0, 0);
const foe = foes[0]; foe.x = 0; foe.z = 2; foe.y = q.y;
const pressed = new Set();
q.ctl = { consume: a => pressed.delete(a), isHeld: () => false, peek: a => pressed.has(a) };
q.might = M.max - 1;
pressed.add('execute'); q.update(dt, { x: 0, z: 1, has: true }, foes, null);
assert.notEqual(q.state, PS.EXECUTE, 'Execution refused below full Might');
assert.equal(q.might, M.max - 1, 'the meter is kept when refused');
q.might = M.max;
assert.equal(q.takedownReady(), true, 'full: the Execution is ready');

// 4. The Might Blast: refused below full; at full it stuns the foes in its radius, spends the meter and leaves far foes alone.
{
  const near = foes[1], far = foes[2];
  near.x = q.x + 2; near.z = q.z; near.y = q.y; far.x = q.x + M.blastRadius + 20; far.z = q.z; far.y = q.y;
  near.hp = near.def.hp; far.hp = far.def.hp;
  q.might = M.max - 1;
  assert.equal(q.mightBlast(foes), false, 'the Might Blast is refused below full');
  assert.equal(q.might, M.max - 1, 'a refused blast keeps the meter');
  q.might = M.max;
  assert.equal(q.mightBlast(foes), true, 'full: the blast fires');
  assert.equal(q.might, 0, 'the blast spends the whole meter');
  assert.ok(near.hp < near.def.hp, `a foe in the radius is hurt (${near.hp}/${near.def.hp})`);
  assert.equal(far.hp, far.def.hp, 'a foe past the radius is not hurt');
}

// 5. Takedown spends the meter; a death empties it.
{
  q.might = M.max; q.combo = 3;
  q.takedown(foes[0]);
  assert.equal(q.might, 0, 'the takedown spends the meter');
  assert.equal(q.takedownReady(), false, 'and the next takedown waits for a refill');
  q.might = 40; q.hp = 0; q.die();
  assert.equal(q.might, 0, 'a death empties the meter');
}

console.log('sow-might-binds: ok');

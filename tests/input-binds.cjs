'use strict';
// The bind table (src/systems/input/binds.ts): every device on the named actions, keys a player changes swap over,
// a spare key a slot takes leaves its old action, and nothing binds a key the game keeps. node tests/input-binds.cjs
const assert = require('node:assert/strict');

(async () => {
  const B = await import('../src/systems/input/binds.ts');
  const live = keys => B.resolveBindings(keys, {});
  const d = live(null);
  for (const a of ['attack', 'counter', 'dodge', 'jump', 'stun', 'execute', 'blast', 'interact', 'ability1', 'recenter'])
    assert.ok(d[a].some(B.isKeyCode), `the keyboard alone presses ${a}`);
  for (const a of ['attack', 'counter', 'dodge', 'stun', 'execute', 'blast', 'interact', 'recenter'])
    assert.ok(d[a].some(B.isPadCode), `a controller presses ${a}`);
  assert.ok(d.attack.includes('Mouse0') && d.counter.includes('Mouse2'), 'the mouse attacks and counters');
  assert.equal(d.light, d.attack, 'an older name shares its action\'s list');
  for (const a of ['heavy', 'block']) assert.ok(!d[a].some(c => B.isKeyCode(c) || B.isPadCode(c)), `${a} is retired from every device`);

  const keys = {};
  assert.ok(B.bindKey(keys, 'light', 'KeyK'));
  assert.deepEqual(keys, { light: 'KeyK' });
  assert.ok(live(keys).attack.includes('KeyK') && !live(keys).attack.includes('KeyJ'), 'the slot\'s key moves');
  assert.ok(B.bindKey(keys, 'roll', 'KeyK'));
  assert.deepEqual(keys, { roll: 'KeyK', light: 'Space' }, 'a key another slot holds swaps over');
  assert.ok(B.bindKey(keys, 'light', 'KeyJ') && B.bindKey(keys, 'roll', 'Space'));
  assert.deepEqual(keys, {}, 'keys back at their defaults are forgotten');
  assert.ok(B.bindKey(keys, 'up', 'ArrowDown'));
  assert.ok(!live(keys).down.includes('ArrowDown'), 'a spare key a slot took leaves the action it was a spare for');
  for (const k of ['Escape', 'F1', 'Enter', 'ControlLeft', 'Mouse0', 'PadA', 'KeyR'])
    assert.equal(B.bindKey({}, 'light', k), false, `${k} is never bound`);
  assert.equal(B.bindKey({}, 'nope', 'KeyK'), false, 'no such slot');
  console.log('input-binds: every device on the actions, swaps, spares and kept keys passed.');
})().catch(e => { console.error(e); process.exit(1); });

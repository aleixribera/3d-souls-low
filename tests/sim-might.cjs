'use strict';
// Might (src/sim/combat/might.ts, Shadow of War): it fills on gains, says when it filled, waits, then drains; a full
// meter is spent whole, a part-full one not at all. node tests/sim-might.cjs
const assert = require('node:assert/strict');

(async () => {
  const { MightMeter } = await import('../src/sim/index.ts');
  const T = { max: 100, decayWait: 2, decay: 10 };
  const m = new MightMeter(() => T);
  assert.equal(m.gain(0), null, 'no gain from nothing');
  assert.equal(m.gain(-5), null, 'nor from a negative');
  assert.deepEqual(m.gain(60), { value: 60, filled: false }, 'a gain rises');
  assert.equal(m.spend(), false, 'part-full: nothing to spend');
  assert.equal(m.value, 60, 'and nothing spent');
  assert.deepEqual(m.gain(60), { value: 100, filled: true }, 'capped at max, and it says it filled');
  assert.equal(m.gain(5).filled, false, 'already full: not filled again');
  for (let i = 0; i < 60; i++) m.step(1 / 60);
  assert.equal(m.value, 100, 'it waits before draining');
  for (let i = 0; i < 120; i++) m.step(1 / 60);
  assert.ok(m.value < 100 && m.value > 85, `then drains (${m.value.toFixed(1)})`);
  assert.equal(m.full, false, 'drained below max: not full');
  m.gain(50); assert.equal(m.spend(), true, 'full again: spent');
  assert.equal(m.value, 0, 'spent whole');
  T.max = 10; m.gain(10); assert.ok(m.full, 'the tuning is read live');
  console.log('Might: gains, fills, waits, drains, spends whole passed.');
})().catch(e => { console.error(e); process.exit(1); });

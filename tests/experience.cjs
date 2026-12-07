'use strict';
// Persistence and input recovery fixtures. No browser or additional packages required.
const assert = require('node:assert/strict');
const plain = value => JSON.parse(JSON.stringify(value));

// src/game/input.js as the game loads it, a fresh copy for each stored value (the saved settings are read at load).
let copies = 0;
async function options(raw, denied = false) {
  globalThis.localStorage = { getItem() { if (denied) throw new Error('Storage denied'); return raw; }, setItem() {} };
  const m = await import(`../src/game/input.js?copy=${++copies}`);
  return { settings: plain(m.settings) };
}

(async () => {
const defaults = (await options(null)).settings;
assert.equal(defaults.volume, 5);
assert.equal((await options('{"volume":8}')).settings.volume, 5, 'the former volume of 8 is lowered to 5');
assert.equal((await options('{"volume":3}')).settings.volume, 3, 'other saved volume choices remain intact');
assert.equal((await options('{"v":2,"volume":8}')).settings.volume, 8, 'the migration runs once: a later choice of 8 stays');
assert.ok(!('hitboxes' in defaults) && !('fps' in defaults) && !('screenShake' in defaults));
for (const raw of ['null', '[]', '9', '"text"', '{broken']) assert.deepEqual((await options(raw)).settings, defaults);
assert.deepEqual((await options(null, true)).settings, defaults, 'refused storage keeps usable defaults');
assert.equal(defaults.practiceFight, 1, "Practice's Speed starts at the base pace");
assert.equal((await options('{"practiceFight":10}')).settings.practiceFight, 10, "a saved Speed from the list stays");
for (const f of [7, '10', -1, null]) assert.equal((await options(JSON.stringify({ practiceFight: f }))).settings.practiceFight, 1, `a Speed off the list (${f}) falls back to 1`);
const corrupt = (await options(JSON.stringify({ sensitivity: 'fast', hudScale: null, volume: {}, invert: 'false',
  fps: 1, hitboxes: [], graphics: 'constructor', cameraMotion: null, screenShake: 'off', unknown: 'ignored' }))).settings;
assert.deepEqual(corrupt, defaults, 'incorrect types and unknown keys cannot poison options');
const saved = (await options(JSON.stringify({ sensitivity: 99, hudScale: 0.01, volume: -5, invert: true,
  graphics: 'bare', cameraMotion: false, screenShake: false, fps: true, hitboxes: true }))).settings;
assert.deepEqual(saved, { ...defaults, sensitivity: 10, hudScale: 0.7, volume: 0, invert: true,
  graphics: 'bare', cameraMotion: 0 });   // (pass 526) a saved false is the slider's 0%
// One preset since pass 411 (Aleix, 2026-12-05): a saved Ultra or Auto, like Low and High before them, plays Normal.
for (const old of ['low', 'high', 'auto', 'ultra']) assert.equal((await options(JSON.stringify({ graphics: old }))).settings.graphics, 'normal', `a saved ${old} becomes Normal`);
for (const cameraMotion of [true, false]) for (const screenShake of [true, false]) {
  assert.equal((await options(JSON.stringify({ cameraMotion, screenShake }))).settings.cameraMotion, cameraMotion && screenShake ? 100 : 0,
    'either disabled legacy camera effect keeps the combined setting off');
}
assert.equal((await options('{"screenShake":false}')).settings.cameraMotion, 0);
assert.deepEqual((await options('{"fps":false,"hitboxes":false}')).settings, defaults, 'retired visibility preferences are ignored');
assert.equal((await options('{"sensitivity":1e999,"volume":1e999,"hudScale":1e999}')).settings.volume, defaults.volume);
assert.equal((await options('{"hudScale":1.26}')).settings.hudScale, 1.3);

// The controller is suspended with the page: no polling, nothing held, no stale direction.
globalThis.localStorage = { getItem() { return null; }, setItem() {} };
const { late } = await import('../src/game/late.js');
const { input } = await import('../src/game/input.js');
const { gamepad } = await import('../src/game/gamepad.js');
late.register({ Game: { mode: 'play' } });
input.down('PadRB'); gamepad.down.add('PadRB');
gamepad.move = { x: 1, y: 0 }; gamepad.menuDir = 'down'; gamepad.flickArmed = false;
input.suspended = true;
gamepad.read = () => { throw new Error('A suspended page must not poll the controller'); };
gamepad.poll(1 / 60);
assert.deepEqual([...input.held], []);
assert.deepEqual(plain(gamepad.move), { x: 0, y: 0 });
assert.equal(gamepad.menuDir, null);
assert.equal(gamepad.flickArmed, true);

console.log('Experience: settings recovery, controller suspension passed.');
})().catch(e => { console.error(e); process.exit(1); });

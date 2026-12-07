'use strict';
// Persistence and input recovery fixtures. No browser or additional packages required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = file => require('./classic.cjs').classic(path.join(root, file));
const plain = value => JSON.parse(JSON.stringify(value));

function options(raw, denied = false) {
  const context = vm.createContext({
    CONFIG: { input: { buffer: 0.2 }, practice: { fights: [1, 5, 10] }, VISUALS: { defaultQuality: 'normal', quality: { normal: {}, bare: {} } } },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    localStorage: { getItem() { if (denied) throw new Error('Storage denied'); return raw; } },
    performance: { now: () => 1000 }, events: { emit() {} },
  });
  vm.runInContext(source('src/game/data/actions.js'), context);
  vm.runInContext(source('src/game/input.js'), context);
  return { context, settings: plain(vm.runInContext('settings', context)) };
}
const defaults = options(null).settings;
assert.equal(defaults.volume, 5);
assert.equal(options('{"volume":8}').settings.volume, 5, 'the former volume of 8 is lowered to 5');
assert.equal(options('{"volume":3}').settings.volume, 3, 'other saved volume choices remain intact');
assert.equal(options('{"v":2,"volume":8}').settings.volume, 8, 'the migration runs once: a later choice of 8 stays');
assert.ok(!('hitboxes' in defaults) && !('fps' in defaults) && !('screenShake' in defaults));
for (const raw of ['null', '[]', '9', '"text"', '{broken']) assert.deepEqual(options(raw).settings, defaults);
assert.deepEqual(options(null, true).settings, defaults, 'refused storage keeps usable defaults');
assert.equal(defaults.practiceFight, 1, "Practice's Speed starts at the base pace");
assert.equal(options('{"practiceFight":10}').settings.practiceFight, 10, "a saved Speed from the list stays");
for (const f of [7, '10', -1, null]) assert.equal(options(JSON.stringify({ practiceFight: f })).settings.practiceFight, 1, `a Speed off the list (${f}) falls back to 1`);
const corrupt = options(JSON.stringify({ sensitivity: 'fast', hudScale: null, volume: {}, invert: 'false',
  fps: 1, hitboxes: [], graphics: 'constructor', cameraMotion: null, screenShake: 'off', unknown: 'ignored' })).settings;
assert.deepEqual(corrupt, defaults, 'incorrect types and unknown keys cannot poison options');
const saved = options(JSON.stringify({ sensitivity: 99, hudScale: 0.01, volume: -5, invert: true,
  graphics: 'bare', cameraMotion: false, screenShake: false, fps: true, hitboxes: true })).settings;
assert.deepEqual(saved, { ...defaults, sensitivity: 10, hudScale: 0.7, volume: 0, invert: true,
  graphics: 'bare', cameraMotion: 0 });   // (pass 526) a saved false is the slider's 0%
// One preset since pass 411 (Aleix, 2026-12-05): a saved Ultra or Auto, like Low and High before them, plays Normal.
for (const old of ['low', 'high', 'auto', 'ultra']) assert.equal(options(JSON.stringify({ graphics: old })).settings.graphics, 'normal', `a saved ${old} becomes Normal`);
for (const cameraMotion of [true, false]) for (const screenShake of [true, false]) {
  assert.equal(options(JSON.stringify({ cameraMotion, screenShake })).settings.cameraMotion, cameraMotion && screenShake ? 100 : 0,
    'either disabled legacy camera effect keeps the combined setting off');
}
assert.equal(options('{"screenShake":false}').settings.cameraMotion, 0);
assert.deepEqual(options('{"fps":false,"hitboxes":false}').settings, defaults, 'retired visibility preferences are ignored');
assert.equal(options('{"sensitivity":1e999,"volume":1e999,"hudScale":1e999}').settings.volume, defaults.volume);
assert.equal(options('{"hudScale":1.26}').settings.hudScale, 1.3);

const { context } = options(null);
vm.runInContext(`
  const Game = { mode: 'play' };
  CONFIG.gamepad = { deadzone: 0.2 };
  const navigator = {};
`, context);
vm.runInContext(source('src/game/gamepad.js'), context);
vm.runInContext(`
  input.down('PadRB'); gamepad.down.add('PadRB');
  gamepad.move = { x: 1, y: 0 }; gamepad.menuDir = 'down'; gamepad.flickArmed = false;
  input.suspended = true;
  gamepad.read = () => { throw new Error('A suspended page must not poll the controller'); };
  gamepad.poll(1 / 60);
`, context);
assert.deepEqual(plain(vm.runInContext('[...input.held]', context)), []);
assert.deepEqual(plain(vm.runInContext('gamepad.move', context)), { x: 0, y: 0 });
assert.equal(vm.runInContext('gamepad.menuDir', context), null);
assert.equal(vm.runInContext('gamepad.flickArmed', context), true);

console.log('Experience: settings recovery, controller suspension passed.');

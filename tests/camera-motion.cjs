'use strict';
// Camera motion as a 0-100% slider (js/game-menus.js Options, js/input.js `cameraMotion`). Runs the shipped scripts in a
// sandbox with stubs for the browser: js/config.js, js/input.js (the saved setting) and js/visuals.js (reducedMotion).
// The camera itself never shakes (src/systems/camera, Aleix 2026-12-07); the slider scales the finisher's camera moves
// and the screen flashes through reducedMotion(). node tests/camera-motion.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = file => require('./classic.cjs').classic(path.join(root, file));

// js/input.js alone: the saved settings as the game reads them (as tests/experience.cjs loads it).
function input(raw) {
  const context = vm.createContext({
    CONFIG: { input: { buffer: 0.2 }, practice: { fights: [1, 5, 10] }, VISUALS: { defaultQuality: 'normal', quality: { normal: {}, bare: {} } } },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    localStorage: { getItem() { return raw; } },
    performance: { now: () => 1000 }, events: { emit() {} },
  });
  vm.runInContext(source('src/game/data/actions.js'), context);
  vm.runInContext(source('src/game/input.js'), context);
  return context;
}
const saved = raw => vm.runInContext('settings.cameraMotion', input(raw));

// 1. Saved booleans migrate to the percentage: true is full (100), false is off (0). Numbers stay as a percentage.
assert.equal(saved(JSON.stringify({ cameraMotion: true })), 100, 'saved true becomes 100%');
assert.equal(saved(JSON.stringify({ cameraMotion: false })), 0, 'saved false becomes 0%');
assert.equal(saved(JSON.stringify({ cameraMotion: 40 })), 40, 'a saved percentage stays');
assert.equal(saved(JSON.stringify({ cameraMotion: 250 })), 100, 'above 100 clamps to full');
assert.equal(saved(JSON.stringify({ cameraMotion: -5 })), 0, 'below 0 clamps to off');
assert.equal(saved(JSON.stringify({ cameraMotion: 'loud' })), 100, 'a junk value falls back to the default (full)');
assert.equal(saved(JSON.stringify({ cameraMotion: false, screenShake: false })), 0, 'a saved false stays off');
assert.equal(saved(JSON.stringify({ cameraMotion: true, screenShake: false })), 0, 'the former screen shake Off still wins');
assert.equal(saved(null), 100, 'no saved settings: full motion, as before');
assert.equal(saved(JSON.stringify({ cameraMotion: 30.4 })), 30, 'a fraction rounds to a whole percent');
{
  const ctx = input(JSON.stringify({ cameraMotion: 50 }));
  assert.equal(vm.runInContext('cameraScale()', ctx), 0.5, 'cameraScale: 50% is 0.5');
  vm.runInContext('settings.cameraMotion = false', ctx);
  assert.equal(vm.runInContext('cameraScale()', ctx), 0, 'cameraScale: a boolean false (an old in-memory value) is 0');
  vm.runInContext('settings.cameraMotion = true', ctx);
  assert.equal(vm.runInContext('cameraScale()', ctx), 1, 'cameraScale: a boolean true is 1');
}

// 2: reducedMotion() at each setting.
function world(percent, { reduced = false } = {}) {
  const config = vm.createContext({ console });
  vm.runInContext(source('src/game/config.js'), config);
  const context = vm.createContext({
    CONFIG: vm.runInContext('CONFIG', config), clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    localStorage: { getItem() { return JSON.stringify({ cameraMotion: percent }); } },
    performance: { now: () => 1000 }, events: { emit() {}, on() {} }, matchMedia: undefined,
  });
  vm.runInContext(source('src/game/data/actions.js'), context);
  vm.runInContext(source('src/game/input.js'), context);
  // reducedMotion (js/visuals.js): the real function, pulled out of the file and run here.
  const v = source('src/game/visuals.js'), start = v.indexOf('const reducedMotion = (() => {'), end = v.indexOf('})();', start) + 5;
  vm.runInContext(v.slice(start, end), context);
  if (reduced) vm.runInContext('reducedMotion.force(true)', context);
  return { context };
}

assert.ok(vm.runInContext('reducedMotion()', world(100, { reduced: true }).context) === true, 'reducedMotion() is true when forced');
assert.ok(vm.runInContext('reducedMotion()', world(100).context) === false, 'reducedMotion() is false at full with no OS request');
assert.ok(vm.runInContext('reducedMotion()', world(0).context) === true, 'reducedMotion() is true at 0% (the option is off)');

console.log('camera-motion: ok');

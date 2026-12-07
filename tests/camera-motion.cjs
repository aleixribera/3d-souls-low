'use strict';
// Camera motion as a 0-100% slider (src/game/game-menus.js Options, src/game/input.js `cameraMotion`): the real input
// module (the saved setting) and src/game/visuals.js's reducedMotion, with a stub localStorage.
// The camera itself never shakes (src/systems/camera, Aleix 2026-12-07); the slider scales the finisher's camera moves
// and the screen flashes through reducedMotion(). node tests/camera-motion.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

// src/game/input.js as the game loads it, a fresh copy for each stored value (the saved settings are read at load).
let copies = 0;
async function input(raw) {
  globalThis.localStorage = { getItem() { return raw; }, setItem() {} };
  return import(`../src/game/input.js?copy=${++copies}`);
}

(async () => {
const saved = async raw => (await input(raw)).settings.cameraMotion;

// 1. Saved booleans migrate to the percentage: true is full (100), false is off (0). Numbers stay as a percentage.
assert.equal(await saved(JSON.stringify({ cameraMotion: true })), 100, 'saved true becomes 100%');
assert.equal(await saved(JSON.stringify({ cameraMotion: false })), 0, 'saved false becomes 0%');
assert.equal(await saved(JSON.stringify({ cameraMotion: 40 })), 40, 'a saved percentage stays');
assert.equal(await saved(JSON.stringify({ cameraMotion: 250 })), 100, 'above 100 clamps to full');
assert.equal(await saved(JSON.stringify({ cameraMotion: -5 })), 0, 'below 0 clamps to off');
assert.equal(await saved(JSON.stringify({ cameraMotion: 'loud' })), 100, 'a junk value falls back to the default (full)');
assert.equal(await saved(JSON.stringify({ cameraMotion: false, screenShake: false })), 0, 'a saved false stays off');
assert.equal(await saved(JSON.stringify({ cameraMotion: true, screenShake: false })), 0, 'the former screen shake Off still wins');
assert.equal(await saved(null), 100, 'no saved settings: full motion, as before');
assert.equal(await saved(JSON.stringify({ cameraMotion: 30.4 })), 30, 'a fraction rounds to a whole percent');
{
  const m = await input(JSON.stringify({ cameraMotion: 50 }));
  assert.equal(m.cameraScale(), 0.5, 'cameraScale: 50% is 0.5');
  m.settings.cameraMotion = false;
  assert.equal(m.cameraScale(), 0, 'cameraScale: a boolean false (an old in-memory value) is 0');
  m.settings.cameraMotion = true;
  assert.equal(m.cameraScale(), 1, 'cameraScale: a boolean true is 1');
}

// 2: reducedMotion() at each setting: the real function, pulled out of src/game/visuals.js (a module that builds the
// scene) and run on the real input module's cameraScale.
const visuals = fs.readFileSync(path.join(root, 'src', 'game', 'visuals.js'), 'utf8');
const start = visuals.indexOf('const reducedMotion = (() => {'), end = visuals.indexOf('})();', start) + 5;
async function reducedMotion(percent, { reduced = false } = {}) {
  const m = await input(JSON.stringify({ cameraMotion: percent }));
  const fn = new Function('cameraScale', 'matchMedia', `${visuals.slice(start, end)}\nreturn reducedMotion;`)(m.cameraScale, undefined);
  if (reduced) fn.force(true);
  return fn();
}

assert.ok(await reducedMotion(100, { reduced: true }) === true, 'reducedMotion() is true when forced');
assert.ok(await reducedMotion(100) === false, 'reducedMotion() is false at full with no OS request');
assert.ok(await reducedMotion(0) === true, 'reducedMotion() is true at 0% (the option is off)');

console.log('camera-motion: ok');
})().catch(e => { console.error(e); process.exit(1); });

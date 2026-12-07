'use strict';
// Camera motion as a 0-100% slider (js/game-menus.js Options, js/input.js `cameraMotion`). Runs the shipped scripts in a
// sandbox with stubs for the browser: js/config.js, js/input.js (the saved setting), js/visuals.js (reducedMotion) and
// js/camera-feel.js (the springs drawn on the camera). node tests/camera-motion.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = file => fs.readFileSync(path.join(root, file), 'utf8');

// js/input.js alone: the saved settings as the game reads them (as tests/experience.cjs loads it).
function input(raw) {
  const context = vm.createContext({
    CONFIG: { input: { buffer: 0.2 }, practice: { fights: [1, 5, 10] }, VISUALS: { defaultQuality: 'normal', quality: { normal: {}, bare: {} } } },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    localStorage: { getItem() { return raw; } },
    performance: { now: () => 1000 }, events: { emit() {} },
  });
  vm.runInContext(source('js/data/actions.js'), context);
  vm.runInContext(source('js/input.js'), context);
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

// 2 and 3: the camera-feel offsets at each setting, and reducedMotion().
function world(percent, { reduced = false } = {}) {
  const config = vm.createContext({ console });
  vm.runInContext(source('js/config.js'), config);
  const hooks = [], handlers = {};
  // A THREE.Vector3 stand-in: the camera's frame is the world's (applyQuaternion is the identity).
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    applyQuaternion() { return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  }
  const vec = (x, y, z) => new Vec3(x, y, z);
  const context = vm.createContext({
    CONFIG: vm.runInContext('CONFIG', config), clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    localStorage: { getItem() { return JSON.stringify({ cameraMotion: percent }); } },
    performance: { now: () => 1000 }, events: { emit() {}, on: (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); } },
    THREE: { Vector3: Vec3 },
    camera: { position: vec(), quaternion: {}, rotation: { z: 0 }, fov: 50, updateProjectionMatrix() {}, updateMatrixWorld() {},
      rotateZ(a) { this.rotation.z += a; } },
    Game: { renderHooks: hooks, renderDt: 1 / 60, player: null, cam: { fovAdd: 0 } },
    matchMedia: undefined,
  });
  vm.runInContext(source('js/data/actions.js'), context);
  vm.runInContext(source('js/input.js'), context);
  // reducedMotion (js/visuals.js): the real function, pulled out of the file and run here.
  const v = source('js/visuals.js'), start = v.indexOf('const reducedMotion = (() => {'), end = v.indexOf('})();', start) + 5;
  vm.runInContext(v.slice(start, end), context);
  if (reduced) vm.runInContext('reducedMotion.force(true)', context);
  vm.runInContext(source('js/camera-feel.js'), context);
  const fire = (name, d) => (handlers[name] || []).forEach(fn => fn(d));   // the game's events (js/events.js)
  // One drawn frame: the camera at its base spot, the springs run, and what they drew.
  const frame = () => {
    context.camera.position = vec(); context.camera.rotation = { z: 0 }; context.camera.fov = 50;
    hooks[0](context.Game);
    return { x: context.camera.position.x, y: context.camera.position.y, z: context.camera.position.z,
      roll: context.camera.rotation.z, fov: context.camera.fov };
  };
  // A fixed sequence of kicks (a posture break and a parry), then 40 frames: the same every time.
  const run = () => {
    fire('postureBreak', {}); fire('parry', { player: null });
    const out = [];
    for (let i = 0; i < 40; i++) out.push(frame());
    return out;
  };
  return { context, run, state: () => vm.runInContext('cameraFeel.state()', context) };
}

const base = { x: 0, y: 0, z: 0, roll: 0, fov: 50 };
const full = world(100).run(), half = world(50).run(), off = world(0).run();
assert.ok(full.some(f => Math.abs(f.fov - 50) > 0.01), 'full motion moves the view (the sequence is not empty)');
assert.ok(full.some(f => Math.abs(f.z) > 1e-6), 'full motion pushes the view in (the parry)');

// 0%: exactly zero motion on every frame (the camera stays where the game put it).
for (const f of off) assert.deepEqual(f, base, '0% draws no motion at all');

// 50% is exactly half of full on every frame and every axis (the springs are linear).
for (let i = 0; i < full.length; i++) {
  for (const k of ['x', 'y', 'z', 'roll']) assert.ok(Math.abs(half[i][k] - full[i][k] * 0.5) < 1e-12, `50% ${k} is half of full (frame ${i})`);
  assert.ok(Math.abs(half[i].fov - (50 + (full[i].fov - 50) * 0.5)) < 1e-12, `50% fov widening is half of full (frame ${i})`);
}

// Changing the setting mid-motion is smooth: the same springs, drawn at the new share.
{
  const w = world(100), first = w.run();
  vm.runInContext('settings.cameraMotion = 50', w.context);
  const after = w.run();   // a second kick sequence drawn at the new 50% share
  assert.ok(after.every(f => Math.abs(f.fov - 50) <= Math.abs(first[0].fov - 50) * 2 + 1e-9), 'a 50% share draws no more than full would');
  assert.ok(Object.values(w.state()).every(Number.isFinite), 'the springs stay finite across a change');
}

// reducedMotion() forces the motion to zero, even at full.
const forcedOff = world(100, { reduced: true }).run();
for (const f of forcedOff) assert.deepEqual(f, base, 'reduced motion draws no motion at 100%');
assert.ok(vm.runInContext('reducedMotion()', world(100, { reduced: true }).context) === true, 'reducedMotion() is true when forced');
assert.ok(vm.runInContext('reducedMotion()', world(100).context) === false, 'reducedMotion() is false at full with no OS request');
assert.ok(vm.runInContext('reducedMotion()', world(0).context) === true, 'reducedMotion() is true at 0% (the option is off)');

console.log('camera-motion: ok');

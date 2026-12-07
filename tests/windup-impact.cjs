'use strict';
// Pass 521: a foe's wind-up is heard as it is raised (js/audio.js, the attackStart listener), and a struck body squashes
// and springs back along the blow (js/impact.js squashPop / stepPops): subtler on a boss, off under reduced motion, its
// own base scale restored exactly. The browser-only files are loaded into the simulation's realm with stubs for what the
// headless server lacks (no WebGL, no AudioContext, no document): only their logic runs here.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'hollow');
const realm = sim.inspect().Game.update.constructor;
const events = realm('return events')();
const root = path.resolve(__dirname, '..');
// Runs a browser file in the realm with the given stub globals and returns what it exposes.
const load = (file, names, values, expose) => realm(...names, fs.readFileSync(path.join(root, file), 'utf8') + `\nreturn ${expose};`)(...values);

let calm = false;
const reducedMotion = Object.assign(() => calm, { force: v => { calm = v === null || v === undefined ? false : !!v; } });
const impactFx = load('js/impact.js', ['visuals', 'reducedMotion', 'makeSwordTrail'],
  [{ quality: () => ({ combatFx: true }) }, reducedMotion, () => null], 'impactFx');
const audioMod = load('js/audio.js', ['visuals', 'reducedMotion', 'document', 'window', 'requestAnimationFrame'],
  [{ quality: () => ({}) }, reducedMotion, { addEventListener() {}, hidden: false }, { addEventListener() {} }, () => 0],
  '({ audio, WINDUP, registerAudioListeners })');
audioMod.registerAudioListeners();
const { audio, WINDUP } = audioMod;
const e = sim.inspect().Game.duel;
assert.ok(e, 'a foe to test on');
// The headless server draws nothing, so the foe gets a stand-in rig: a root whose scale is a plain object with set().
const scaleVec = (x, y, z) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } });
e.rig = { root: { scale: scaleVec(1.1, 1.4, 1.1) } };

{ // 1. The wind-up cue: one per foe, pitched higher and harder for red than for blue, none for a roll-only wind-up.
  const calls = [], real = audio.play;
  audio.play = (id, o) => { calls.push({ id, o }); return true; };
  try {
    const blue = { signal: 'blue', damage: 20, hits: [] }, red = { signal: 'red', damage: 20, hits: [] };
    events.emit('attackStart', { enemy: e, attack: blue });
    assert.equal(calls.length, 1, 'a blue wind-up gives one cue');
    assert.equal(calls[0].id, WINDUP.sound);
    events.emit('attackStart', { enemy: e, attack: blue });
    assert.equal(calls.length, 1, 'the same foe is not cued again inside the gap (a crowd does not clip)');
    events.emit('attackStart', { enemy: { ...e }, attack: red });
    assert.equal(calls.length, 2, 'a different foe is cued');
    assert.ok(calls[1].o.pitch > calls[0].o.pitch, `red sounds higher than blue (${calls[1].o.pitch} against ${calls[0].o.pitch})`);
    assert.ok(calls[1].o.vel > calls[0].o.vel, 'and harder');
    events.emit('attackStart', { enemy: { ...e }, attack: { rollOnly: true, signal: 'red' } });
    assert.equal(calls.length, 2, 'a roll-only wind-up keeps its own cue (perilous), so this adds none');
  } finally { audio.play = real; }
}

{ // 2. The squash pop: it stretches along the blow, springs back, and the base scale is restored exactly.
  const root3 = e.rig.root, base = [root3.scale.x, root3.scale.y, root3.scale.z];
  const scale = () => [root3.scale.x, root3.scale.y, root3.scale.z];
  const from = { x: e.x, z: e.z - 2 }, t0 = 100;
  impactFx.squashPop(e, from, 1, t0);
  assert.equal(impactFx.pops.length, 1, 'one pop for the struck body');
  impactFx.squashPop(e, from, 1, t0 + 0.01);
  assert.equal(impactFx.pops.length, 1, 'a second hit on the same body restarts its pop, not a second one');
  impactFx.stepPops(t0 + 0.02);
  assert.ok(scale().some((v, i) => Math.abs(v - base[i]) > 1e-6), 'the body is visibly squashed or stretched');
  impactFx.stepPops(t0 + 0.5);
  assert.equal(impactFx.pops.length, 0, 'the pop ends once its time is up');
  assert.deepEqual(scale(), base, 'and the base scale is restored exactly');

  // A boss keeps its weight: the same blow pops it less.
  impactFx.squashPop(e, from, 1, t0 + 1);
  const regA = impactFx.pops[0].a;
  impactFx.stepPops(t0 + 2);
  e.isBoss = () => true;
  try {
    impactFx.squashPop(e, from, 1, t0 + 3);
    const bossA = impactFx.pops[0].a;
    impactFx.stepPops(t0 + 4);
    assert.ok(bossA > 0 && bossA < regA, `a boss pops less (${bossA} against ${regA})`);
  } finally { delete e.isBoss; }

  // Reduced motion: no pop starts, and a live pop is let go at once with the base restored.
  reducedMotion.force(true);
  impactFx.squashPop(e, from, 1, t0 + 5);
  assert.equal(impactFx.pops.length, 0, 'reduced motion starts no pop');
  reducedMotion.force(false);
  impactFx.squashPop(e, from, 1, t0 + 5);
  assert.equal(impactFx.pops.length, 1, 'a pop starts again once reduced motion is off');
  reducedMotion.force(true);
  impactFx.stepPops(t0 + 5.01);
  assert.equal(impactFx.pops.length, 0, 'reduced motion ends a live pop');
  assert.deepEqual(scale(), base, 'and the base scale is restored');
  reducedMotion.force(null);
}

console.log('Windup impact: a wind-up cue per foe (red higher than blue), and a squash pop that springs back, subtler on a boss, off under reduced motion.');

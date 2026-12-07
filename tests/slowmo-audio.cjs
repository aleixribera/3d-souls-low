'use strict';
// Pass 522: sound follows slow motion (js/audio.js slowMo: a low-pass on the whole mix, open at full speed, closing to
// ~1.8 kHz at half speed, and back again), and a boss's phase change plays a sting (js/audio.js, the bossPhase listener)
// without touching the music track (js/music.js, checked by tests/music-one-song.cjs). The browser files run in the
// simulation's realm with the stubs they need; only their logic runs here.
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
const load = (file, names, values, expose) => realm(...names, fs.readFileSync(path.join(root, file), 'utf8') + `\nreturn ${expose};`)(...values);

const audioMod = load('js/audio.js', ['visuals', 'reducedMotion', 'document', 'window', 'requestAnimationFrame'],
  [{ quality: () => ({}) }, Object.assign(() => false, { force() {} }), { addEventListener() {}, hidden: false }, { addEventListener() {} }, () => 0],
  '({ audio, SLOWMO, slowMoHz, registerAudioListeners })');
audioMod.registerAudioListeners();
const { audio, SLOWMO, slowMoHz } = audioMod;
const Game = sim.inspect().Game;
const e = Game.duel;
assert.ok(e, 'a foe to test on');

// A stand-in for the low-pass: records every cutoff sent to it, the way the Web Audio AudioParam is driven.
const makeFilter = () => {
  const sent = [];
  return { sent, frequency: { value: SLOWMO.open, setTargetAtTime(v, t, tc) { sent.push({ v, t, tc }); this.value = v; } } };
};

{ // 1. The curve: open at full speed (and at 0.99), 1800 Hz at half speed or below, smooth and falling in between.
  assert.equal(slowMoHz(1), SLOWMO.open, 'full speed is open');
  assert.equal(slowMoHz(0.99), SLOWMO.open, 'at 0.99 it is open (bypassed)');
  assert.ok(Math.abs(slowMoHz(0.5) - SLOWMO.low) < 1e-6, 'half speed closes to the low cutoff');
  assert.ok(Math.abs(slowMoHz(0.2) - SLOWMO.low) < 1e-6, 'slower than half stays at the low cutoff');
  let prev = Infinity;
  for (let s = 0.99; s >= 0.5 - 1e-9; s -= 0.01) {
    const hz = slowMoHz(s);
    assert.ok(hz <= prev + 1e-9, `the cutoff only falls as speed falls (at ${s.toFixed(2)})`);
    assert.ok(hz >= SLOWMO.low - 1e-6 && hz <= SLOWMO.open + 1e-6, 'the cutoff stays in range');
    prev = hz;
  }
  assert.ok(slowMoHz(0.75) > SLOWMO.low && slowMoHz(0.75) < SLOWMO.open, 'a mid speed is a mid cutoff');
}

{ // 2. slowMo drives the filter: a dip when time slows, one update per change (no spam), and a full restore at 1.
  const f = makeFilter();
  audio.slow_f = f; audio.slowHz = SLOWMO.open;
  try {
    Game.timeScale = 0.5; audio.slowMo(1);
    assert.equal(f.sent.length, 1, 'slowing sends one cutoff');
    assert.equal(f.sent[0].v, SLOWMO.low, 'half speed sends the low cutoff');
    assert.equal(f.sent[0].tc, SLOWMO.time, 'it glides over the configured time constant');
    audio.slowMo(1.016); audio.slowMo(1.03);
    assert.equal(f.sent.length, 1, 'the same speed again sends nothing (no per-frame updates)');

    Game.timeScale = 1; audio.slowMo(2);
    assert.equal(f.sent.length, 2, 'returning to full speed sends one update');
    assert.equal(f.sent[1].v, SLOWMO.open, 'full speed restores the clear cutoff');
    audio.slowMo(2.02);
    assert.equal(f.sent.length, 2, 'staying at full speed sends nothing more');

    Game.timeScale = 0.8; audio.slowMo(3);
    const mid = f.sent[f.sent.length - 1].v;
    assert.ok(mid > SLOWMO.low && mid < SLOWMO.open, 'a mild slow gives a mid cutoff');
    Game.timeScale = 1; audio.slowMo(3.5);
    assert.equal(f.frequency.value, SLOWMO.open, 'it ends fully open');
  } finally { Game.timeScale = 1; audio.slow_f = null; audio.slowHz = SLOWMO.open; }
}

{ // 3. A perfect dodge's beat (js/dodge-moment.js) slows the mix too, though Game.timeScale stays 1.
  const f = makeFilter();
  audio.slow_f = f; audio.slowHz = SLOWMO.open;
  realm('globalThis.dodgeMoment = { active: true };return 0')();
  try {
    Game.timeScale = 1;
    audio.slowMo(1);
    assert.equal(f.sent.length, 1, 'the dodge beat sends a cutoff');
    assert.equal(f.sent[0].v, slowMoHz(realm('return CONFIG.dodgeMoment.slow || 1')()), 'it uses the dodge beat\'s slow factor');
    assert.ok(f.sent[0].v < SLOWMO.open, 'the beat closes the filter');
    realm('globalThis.dodgeMoment = { active: false }; return 0')();
    audio.slowMo(1.2);
    assert.equal(f.sent[f.sent.length - 1].v, SLOWMO.open, 'when the beat ends the mix opens again');
  } finally { realm('delete globalThis.dodgeMoment; return 0')(); Game.timeScale = 1; audio.slow_f = null; audio.slowHz = SLOWMO.open; }
}

{ // 4. Guard: no filter (no Web Audio, or the tests' stubs) is a no-op, and tick runs without one.
  audio.slow_f = null;
  Game.timeScale = 0.5;
  assert.doesNotThrow(() => audio.slowMo(1));
  const realCtx = audio.ctx, fp = [audio.applyFoot, audio.sweep, audio.watchWorld];
  audio.ctx = { state: 'running', currentTime: 1 };
  audio.applyFoot = audio.sweep = audio.watchWorld = () => {};
  try {
    assert.doesNotThrow(() => audio.tick(1000), 'a tick with no filter does not throw');
    const f = makeFilter();
    audio.slow_f = f; audio.slowHz = SLOWMO.open;
    audio.tick(1016);
    assert.equal(f.sent.length, 1, 'a running tick follows the slow motion');
    audio.ctx = { state: 'suspended', currentTime: 2 };
    audio.tick(2000);
    assert.equal(f.sent.length, 1, 'a suspended context leaves the filter alone');
  } finally {
    audio.ctx = realCtx; [audio.applyFoot, audio.sweep, audio.watchWorld] = fp;
    audio.slow_f = null; audio.slowHz = SLOWMO.open; Game.timeScale = 1;
  }
}

{ // 5. The boss's phase change: a sting of sounds that exist, placed on the boss. It plays no music (js/music.js is untouched; tests/music-one-song.cjs holds the track rule).
  const calls = [], real = audio.play;
  audio.play = (id, o) => { calls.push({ id, o }); return true; };
  try {
    events.emit('bossPhase', { enemy: e, from: 1, to: 2 });
    assert.ok(calls.length >= 1, 'a phase change plays a sting');
    for (const c of calls) {
      assert.ok(realm('return AUDIO')().sounds[c.id], `"${c.id}" is a sound that exists`);
      assert.ok(c.o && c.o.pos, 'the sting is placed on the boss');
    }
    assert.ok(calls.some(c => c.id === 'perilous'), 'the sting uses the danger cue');
  } finally { audio.play = real; }
}
console.log('slowmo-audio: ok');

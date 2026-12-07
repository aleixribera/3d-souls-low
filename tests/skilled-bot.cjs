'use strict';
// The skilled stand-in (tools/skilled-bot.cjs, pass 525): it applies its human-scale calibration to the simulation's own
// knobs, and stays a stronger player than the default bot without the infallible pass-189 fit. node tests/skilled-bot.cjs
const assert = require('node:assert/strict');
const { skilled, FIT } = require('../tools/skilled-bot.cjs');

// A stand-in for the simulation's globals: the same shapes as js/config.js and js/data/bots.js, with the defaults.
function fakeGlobals() {
  const store = {
    BOT_MOODS: {
      patient: { gap: null, spacing: [0.8, 1.3], goIn: [0.15, 0.32], patience: 1.3, greed: 0.4, reset: 1.2, heal: 0.05, slip: 0.3 },
      bold: { gap: 0.8, spacing: [0.25, 0.6], goIn: [0.05, 0.15], patience: 0.7, greed: 0.95, reset: 0.8, heal: -0.05, slip: 0.5 },
    },
    BOT_PROFILES: [
      { id: 'quill', aggression: 0.7, parry: 0.55, greed: 0.5, patience: 3 },
      { id: 'maren', aggression: 0.9, parry: 0.3, greed: 0.7, patience: 2 },
    ],
    CONFIG: { bot: { notice: [0.1, 0.26], parryLead: [0.02, 0.07], rollLead: [0.05, 0.12], parryChanceScale: 0.1,
      cancelDeflect: false, spacing: 2.2, tempo: { comboBase: 0.12, comboAggression: 0.45, punishCombo: 0.9 } } },
  };
  return name => store[name];
}

const g = fakeGlobals();
skilled(g);
const B = g('CONFIG').bot;

// Reaction: a human-scale delay, slower than the default bot's notice, and a fresh array (not FIT's own).
assert.deepEqual(B.notice, FIT.reaction);
assert.ok(B.notice[0] >= 0.15 && B.notice[1] <= 0.4, 'reaction stays in the human range (0.15-0.4 s)');
assert.notEqual(B.notice, FIT.reaction, 'the sim gets a copy of the calibration, not FIT itself');

// Timing error: parry and roll presses spread more than the default bot's.
assert.deepEqual(B.parryLead, FIT.parryLead);
assert.deepEqual(B.rollLead, FIT.rollLead);
assert.ok(B.parryLead[1] - B.parryLead[0] > 0.07 - 0.02, 'parry timing spreads more than the default');
assert.ok(B.rollLead[1] - B.rollLead[0] > 0.12 - 0.05, 'roll timing spreads more than the default');

// Parry and aggression: a skilled player misses some parry windows and does not press every opening.
for (const p of g('BOT_PROFILES')) {
  assert.ok(p.parry < 1, `${p.id}: a skilled player misses some parry windows (parry ${p.parry})`);
  assert.ok(p.aggression < 1, `${p.id}: aggression eased`);
  assert.equal(p.patience, FIT.profile.patience);
}

// Mood slip: scaled by FIT.slip from the mood's own value, so a person slips a meaningful share of the time.
const moods = g('BOT_MOODS');
assert.ok(Math.abs(moods.patient.slip - 0.3 * FIT.slip) < 1e-12, 'slip scales from the mood value');
assert.ok(Math.abs(moods.bold.slip - 0.5 * FIT.slip) < 1e-12, 'slip scales from the mood value');
assert.ok(FIT.slip > 0.25, 'more slips than the pass-189 fit (0.25)');

// Shares the calibration with the fit's other settings, and keeps the deflect-cancel a practised player does.
assert.equal(B.cancelDeflect, true);
assert.equal(B.tempo.comboBase, FIT.tempo.comboBase);
assert.equal(B.tempo.punishCombo, 0.9, 'tempo keys the fit does not set are kept');

// Stronger than the default, still not infallible: the human-scale numbers sit between the default and pass-189 values.
assert.ok(FIT.profile.parry > 0.3 && FIT.profile.parry < 1, 'parry between the weakest profile and the pass-189 fit');
assert.ok(FIT.reaction[0] > 0.1, 'slower to read a wind-up than the default bot');

// The bot's own config is set, not compounded: a second apply leaves it the same. (BOT_MOODS slip is multiplicative, and
// the tools apply the stand-in once per simulation, on fresh globals.)
const once = JSON.stringify(g('CONFIG').bot);
skilled(g);
assert.equal(JSON.stringify(g('CONFIG').bot), once, 'the config is the same after a second apply');

console.log('skilled-bot: ok');

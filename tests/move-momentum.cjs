'use strict';
// Arkham's momentum on foot (pass 454, docs/combat-freeflow.md "Batman parity", movement): held in the headless
// simulation with tools/move-trace.cjs's numbers.
// 1. A push turned back against a run plants and pivots: he never slides backwards while facing the new way, and he
//    runs off the other way at full pace.
// 2. A quarter turn at a run arcs and keeps most of the run's speed.
// 3. A run let go stops in a short slide, not a freeze and not an ice-skate.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const out = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, '..', 'tools', 'move-trace.cjs')], { env: { ...process.env, JSON: '1' } }).toString());

assert.equal(out.turn180.backSlide, 0, `a reversal slides backwards facing the new way for ${out.turn180.backSlide} s`);
assert.ok(out.turn180.endSpeed >= out.start.runSpeed * 0.95, `after a reversal he runs on (${out.turn180.endSpeed} m/s)`);
assert.ok(out.turn90.minSpeed >= out.start.walkSpeed, `a quarter turn keeps the run's pace above a walk (lowest ${out.turn90.minSpeed} m/s)`);
assert.ok(out.stop.slide > 0.2 && out.stop.slide < 1.5, `a run's stop slides a short way (${out.stop.slide} m)`);
console.log('move-momentum: ok', JSON.stringify({ turn180: out.turn180, turn90: out.turn90, stop: out.stop }));

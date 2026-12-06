'use strict';
// Shadow of War camera feel, the static half (docs/combat-freeflow.md "Calm in combat"): js/camera-feel.js draws every
// frame, and its springs must stay allocation-free (CONFIG rule 9: drawing allocates nothing per frame in hot paths).
// The render hook and the direction helper it calls may not build an array or object per frame. node tests/camera-calm.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'camera-feel.js'), 'utf8');

// The helper returns nothing: it writes the shared scratch `lc`, read by every caller.
const helper = src.match(/const local = \(dx, dz\) => \{[^\n]*\};/);
assert.ok(helper, 'local() is a one-line helper writing to the scratch');
assert.ok(!/return \[/.test(helper[0]), 'local() must not return a fresh array');
assert.ok(/const lc = \{ x: 0, z: 0 \};/.test(src), 'one scratch vector, made once at load');

// Nothing destructures a call's result (the per-frame allocation this pass removed).
const destructured = src.split('\n').filter(l => /const \[[^\]]+\] = /.test(l));
assert.deepEqual(destructured, [], 'no array destructuring in camera-feel.js');

// The render hook builds no literal arrays or objects each frame.
const hook = src.slice(src.indexOf('Game.renderHooks.unshift'), src.indexOf('return { state:'));
const literals = hook.split('\n').filter(l => /=\s*\[|=\s*\{\s*[a-z]+:/.test(l) && !/^\s*\/\//.test(l));
assert.deepEqual(literals, [], 'the render hook allocates no array or object literal per frame');

console.log('camera-calm: ok');

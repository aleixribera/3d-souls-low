// tools/pre-push.cjs: a push to main is refused while main's CI is red two runs running, unless it is the fix.
'use strict';
const assert = require('node:assert');
const { decide, NOTES } = require('../tools/pre-push.cjs');

const run = (conclusion, title = 'v7.1.0: x', status = 'completed', failedJob) =>
  ({ status, conclusion, displayTitle: title, url: 'u', databaseId: 1, failedJob });
const feature = [{ subject: 'Corvel: Brann on the wharf', code: true }];
const fix = [{ subject: 'Fix red CI: the Lessons test lets Gull Rock teach', code: true }];
const log = [{ subject: 'Log pass 237', code: false }];

assert.strictEqual(decide([run('success'), run('failure')], feature).block, false, 'green newest passes');
assert.strictEqual(decide([run('', 'Log', 'in_progress'), run('success')], feature).block, false, 'runs in flight are ignored');

const one = decide([run('failure'), run('success')], feature);
assert.strictEqual(one.block, false, 'one red run only warns');
assert.ok(one.warn && /rerun/.test(one.text), 'and says how to rerun a flake');

const two = [run('failure', 'Log pass 236'), run('cancelled'), run('failure', 'v7.258.0: Corvel'), run('success')];
const refused = decide(two, feature);
assert.strictEqual(refused.block, true, 'two red in a row (a cancelled one between) refuses');
assert.ok(/failed 2 runs running, since "v7.258.0: Corvel"/.test(refused.text), refused.text);

// An in-flight run with a failed job is red already (coach 260: v7.272.0-v7.273.0 went out while the reds ran).
const early = [run('', 'v7.272.0', 'in_progress', true), run('failure', 'v7.271.0'), run('success')];
assert.strictEqual(decide(early, feature).block, true, 'a failed job in flight counts as red');
assert.strictEqual(decide([run('', 'v7.272.0', 'in_progress', false), run('failure'), run('success')], feature).block, false,
  'a run in flight with no failed job is not counted');

assert.strictEqual(decide(two, fix).block, false, 'the fix itself passes');
assert.strictEqual(decide(two, [...fix, ...log]).block, false, 'the fix with its notes passes');
assert.strictEqual(decide(two, log).block, true, 'notes alone are only checked with a tag (main skips them)');
assert.strictEqual(decide(two, [...fix, ...feature]).block, true, 'a feature riding on the fix is refused');
assert.strictEqual(decide(two, [...fix, { subject: 'v7.275.0: Brann', code: true }]).block, true, 'a release commit on the fix is refused');
assert.strictEqual(decide(two, fix, {}, true).block, true, 'a release tag on red is refused');
assert.strictEqual(decide(two, [{ subject: "State: pass 252, S4 met; main's red CI fixed", code: true }]).block, true,
  'a subject that only mentions red CI is not the fix');
const inFlight = decide([run('', 'Fix red CI: x', 'queued'), ...two], feature);
assert.strictEqual(inFlight.block, true, 'a fix in flight does not let other work through');
assert.ok(/gh run watch/.test(inFlight.text), 'and says to wait for it');
assert.strictEqual(decide(two, feature, { ARENA_PUSH_ON_RED: '1' }).block, false, 'the override passes');

for (const f of ['STATE.md', '.claude/iterate.md', 'docs/passes.csv', 'docs/rejected.csv']) assert.ok(NOTES.test(f), f);
for (const f of ['src/game/config.js', 'tests/x.cjs', 'docs/bosses/x.png', '.github/workflows/ci.yaml']) assert.ok(!NOTES.test(f), f);
console.log('pre-push: ok');

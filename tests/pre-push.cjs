// tools/pre-push.cjs: a push to main is refused while main's CI is red two runs running, unless it is the fix.
'use strict';
const assert = require('node:assert');
const { decide, NOTES } = require('../tools/pre-push.cjs');

const run = (conclusion, title = 'v7.1.0: x', status = 'completed') =>
  ({ status, conclusion, displayTitle: title, url: 'u', databaseId: 1 });

assert.strictEqual(decide([run('success'), run('failure')], []).block, false, 'green newest passes');
assert.strictEqual(decide([run('', 'Log', 'in_progress'), run('success')], []).block, false, 'runs in flight are ignored');

const one = decide([run('failure'), run('success')], []);
assert.strictEqual(one.block, false, 'one red run only warns');
assert.ok(one.warn && /rerun/.test(one.text), 'and says how to rerun a flake');

const two = [run('failure', 'Log pass 236'), run('cancelled'), run('failure', 'v7.258.0: Corvel'), run('success')];
const refused = decide(two, ['Corvel: Brann on the wharf']);
assert.strictEqual(refused.block, true, 'two red in a row (a cancelled one between) refuses');
assert.ok(/failed 2 runs running, since "v7.258.0: Corvel"/.test(refused.text), refused.text);

assert.strictEqual(decide(two, ["Main's red CI (pass 237): the Lessons test"]).block, false, 'the fix itself passes');
assert.strictEqual(decide([run('', "Main's red CI: x", 'queued'), ...two], ['other work']).block, false, 'a fix in flight passes');
const logged = { ...run('', 'Log pass 237', 'in_progress'), subjects: ['Log pass 237', "Main's red CI (pass 237): x"] };
assert.strictEqual(decide([logged, ...two], []).block, false, 'a fix under a log commit in flight passes');
assert.strictEqual(decide(two, [], { ARENA_PUSH_ON_RED: '1' }).block, false, 'the override passes');

for (const f of ['STATE.md', '.claude/iterate.md', 'docs/passes.csv', 'docs/rejected.csv']) assert.ok(NOTES.test(f), f);
for (const f of ['js/config.js', 'tests/x.cjs', 'docs/bosses/x.png', '.github/workflows/ci.yaml']) assert.ok(!NOTES.test(f), f);
console.log('pre-push: ok');

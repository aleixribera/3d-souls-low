'use strict';
// What an island's level script costs at load, against Corvel's: level code runs in every simulation a test builds
// (AGENTS.md "Test time budget"; pass 309: Corvel's house fitting was 80% of each one), so an island's own load-time
// work stays in Corvel's class. Shared by the *-blockout tests.
//
// Measured so that noise cannot fail it (pass 449: "Hushfall builds in 31.8 ms, Corvel in 28.2 ms" went red on a shared
// CI runner with nothing changed, two single wall-clock timings set against each other):
// - each script is compiled once and only its run is timed (the work a simulation repeats);
// - the two are timed in turns, many short batches each, and each keeps its least batch: noise (a GC pause, a busy
//   neighbour on the runner) only ever adds time, so the least is the script's own cost, and turns give both the same
//   quiet moments;
// - the bound is a margin over Corvel's, wider than same-code runs spread (`node tests/level-cost.cjs` prints every
//   island's ratio), and far narrower than real work added at load: Corvel's old fitting cost several times its
//   script.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const MARGIN = 1.5;   // an island may cost up to this many Corvels (same-code runs of an island near Corvel's cost spread by under a fifth)

// The level file as a function in the context: its top-level consts local to the call, its push into the Story left out.
function levelScript(ctx, file) {
  const src = require('./classic.cjs').classic(path.join(__dirname, '..', 'src', 'game', 'levels', file)).replace(/^STORY_LEVELS\.push\(.*$/m, '');
  return vm.runInContext(`(function () {\n${src}\n})`, ctx, { filename: file });
}

// The least time (ms) of one call of each function, timed in turns.
function leastTimes(fns, { rounds = 20, reps = 3 } = {}) {
  for (const fn of fns) fn();   // warm: first-call compilation is not the level's cost
  const best = fns.map(() => Infinity);
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < fns.length; i++) {
      const t = process.hrtime.bigint();
      for (let k = 0; k < reps; k++) fns[i]();
      best[i] = Math.min(best[i], Number(process.hrtime.bigint() - t) / 1e6 / reps);
    }
  }
  return best;
}

// { mine, corvel, ratio, ok, line } for js/levels/<file> against js/levels/corvel.js.
function levelCost(ctx, file, label) {
  const [mine, corvel] = leastTimes([levelScript(ctx, file), levelScript(ctx, 'corvel.js')]);
  const ratio = mine / corvel;
  return { mine, corvel, ratio, ok: ratio <= MARGIN,
    line: `${label} loads in ${mine.toFixed(2)} ms, Corvel in ${corvel.toFixed(2)} ms (${ratio.toFixed(2)}x; at most ${MARGIN}x)` };
}

module.exports = { levelScript, leastTimes, levelCost, MARGIN };

// node tests/level-cost.cjs [rounds]: every island's ratio, several times over, to see the spread.
if (require.main === module) {
  const { engineContext } = require('../server/headless.cjs');
  const ctx = engineContext(), n = Number(process.argv[2]) || 5;
  const files = fs.readdirSync(path.join(__dirname, '..', 'src', 'game', 'levels')).filter(f => /^[a-z]+\.js$/.test(f) && f !== 'corvel.js'
    && /^STORY_LEVELS\.push\(/m.test(require('./classic.cjs').classic(path.join(__dirname, '..', 'src', 'game', 'levels', f))));
  for (const f of files) {
    const cs = Array.from({ length: n }, () => levelCost(ctx, f, f)), rs = cs.map(c => c.ratio);
    console.log(`${f.padEnd(16)} ${rs.map(r => r.toFixed(2)).join(' ')}  (spread ${(Math.max(...rs) / Math.min(...rs)).toFixed(2)}; ${cs[0].mine.toFixed(2)} ms, Corvel ${cs[0].corvel.toFixed(2)} ms)`);
  }
}

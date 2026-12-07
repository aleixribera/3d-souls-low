'use strict';
// The headless bench (no GPU, about a minute): the numbers every goal reports against, in one JSON.
//   node tools/bench/sim-bench.cjs [--out file] [--save]   prints the numbers and their change against the baseline
// --save writes them as the new baseline (docs/perf/sim-baseline.json): a commit that moves them says why.
// What it measures, all seeded (the same code gives the same numbers):
//   hash        tools/sim-replay-hash.cjs: four seeded 40 s fights, every state hashed. Moves when any behaviour moves.
//   story       tools/story-curve.cjs: every Story boss, TRIALS fights each, the new-player bot and the skilled bot:
//               wins and fight time per boss (PLAN balance: a boss 45-90 s).
//   rush        tools/rush-curve.cjs runs: whole Boss Rush runs, the new-player bot: the median fight reached
//               (PLAN balance: a new player 4-6).
// Frame time is not here: it needs a real GPU (tools/perf-bench.cjs on the Fedora laptop).
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const baselineFile = path.join(root, 'docs/perf/sim-baseline.json');
const LEVELS = 'corvel,mosshorn,hookrock,hushfall,emberisle,frostgate,guststrait,starspire,brassdeep,confettikey,bellbrawl,aurel,stormhold';
const TRIALS = 8, RUNS = 12;
const run = (file, a, env = {}) => execFileSync(process.execPath, [path.join(root, file), ...a],
  { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 64 << 20 });

const story = env => {
  const rows = {};
  for (const line of run('tools/story-curve.cjs', [String(TRIALS)], { LEVEL: LEVELS, ...env }).split('\n')) {
    const m = /^\s*\d+\s+(\S+)\s+wins\s+(\d+)\/(\d+).*?\btime (\d+)s/.exec(line);
    if (m) rows[m[1]] = { winRate: +(m[2] / m[3]).toFixed(2), time: +m[4] };
  }
  return rows;
};
const t0 = Date.now();
const now = {
  hash: run('tools/sim-replay-hash.cjs', []).trim().split(/\s+/).pop(),
  story: { newPlayer: story({}), skilled: story({ SKILLED: '1' }) },
  rush: (() => {
    const m = /reached: median (\d+)\s+mean ([\d.]+)/.exec(run('tools/rush-curve.cjs', ['runs', String(RUNS)]));
    return { medianReached: +m[1], meanReached: +m[2] };
  })(),
};
const s = Object.values(now.story.newPlayer);
now.summary = {
  newPlayerWinRate: +(s.reduce((a, r) => a + r.winRate, 0) / s.length).toFixed(2),
  bossTimeMedian: s.map(r => r.time).sort((a, b) => a - b)[s.length >> 1],
  bossesOver90s: s.filter(r => r.time > 90).length,
  rushMedianReached: now.rush.medianReached,
};
console.log(`sim-bench in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log(JSON.stringify(now.summary), 'hash', now.hash);

if (fs.existsSync(baselineFile)) {
  const was = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  console.log(now.hash === was.hash ? 'hash: unchanged' : `hash: CHANGED (was ${was.hash}): behaviour moved, say why in the commit`);
  for (const [k, v] of Object.entries(now.summary)) if (was.summary[k] !== v) console.log(`  ${k}: ${was.summary[k]} -> ${v}`);
}
if (opt('out')) fs.writeFileSync(opt('out'), JSON.stringify(now, null, 1) + '\n');
if (args.includes('--save')) { fs.writeFileSync(baselineFile, JSON.stringify(now, null, 1) + '\n'); console.log('saved', path.relative(root, baselineFile)); }

'use strict';
// How many headless game browsers a machine sustains (pass 377, PLAN "Tests stay short": "the laptop holding all it
// can"). For each count N it starts N copies of one in-page check at once (tests/solo-browser.cjs "<filter>", each its
// own browser and page, as N passes would) and times them: throughput is checks finished per minute. The count to use is
// the last N whose throughput still rose by 10% or more over the one before, with no run failing.
// Usage (on the laptop): remote-test "node tools/laptop-browsers.cjs [--counts 1,2,4,6,8] [--filter '<name>']"
// Prints a table and writes .scratch/laptop-browsers.json.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const counts = opt('--counts', '1,2,4,6,8').split(',').map(Number);
const filter = opt('--filter', 'Menus: the title and Story menu');
// --frames <shots.json>: the work is tools/frames.cjs on that list instead (a level load and its frames, drawing).
const frames = opt('--frames', null);
const root = path.join(__dirname, '..');

let k = 0;
const one = () => new Promise(resolve => {
  const t0 = Date.now();
  const work = frames ? [path.join(root, 'tools', 'frames.cjs'), frames, '--out', path.join(root, '.scratch', `laptop-browsers-${k++}`)] : [path.join(root, 'tests', 'solo-browser.cjs'), filter];
  const c = spawn(process.execPath, work, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ARENA_WARM: '0' } });
  let out = ''; c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
  c.on('exit', code => resolve({ ok: code === 0, s: (Date.now() - t0) / 1000, tail: out.trim().split('\n').slice(-2).join(' | ') }));
});
const free = () => os.freemem() / 2 ** 30;

(async () => {
  const rows = [];
  console.log(`${os.hostname()}: ${os.cpus().length} threads, ${(os.totalmem() / 2 ** 30).toFixed(0)} GB, load ${os.loadavg().map(l => l.toFixed(1)).join(' ')}; ${frames ? `frames ${frames}` : `filter "${filter}"`}`);
  await one();   // a first run to warm the disk cache, not counted
  for (const n of counts) {
    let lowest = free(); const t = setInterval(() => { lowest = Math.min(lowest, free()); }, 500);
    const t0 = Date.now();
    const runs = await Promise.all(Array.from({ length: n }, one));
    clearInterval(t);
    const wall = (Date.now() - t0) / 1000, ok = runs.filter(r => r.ok).length;
    const row = { n, wall: +wall.toFixed(1), each: +(runs.reduce((a, r) => a + r.s, 0) / n).toFixed(1), perMin: +(ok / wall * 60).toFixed(1), failed: n - ok, minFreeGB: +lowest.toFixed(1), load: +os.loadavg()[0].toFixed(1) };
    rows.push(row);
    console.log(`N=${n}: ${row.wall} s wall, ${row.each} s each, ${row.perMin} checks/min, ${row.failed} failed, ${row.minFreeGB} GB free at least, load ${row.load}`);
    for (const r of runs.filter(r => !r.ok)) console.log(`  failed: ${r.tail}`);
  }
  let best = rows[0];
  for (const r of rows.slice(1)) if (!r.failed && r.perMin >= best.perMin * 1.1) best = r;
  console.log(`sustained: ${best.n} browsers (${best.perMin} checks/min)`);
  fs.mkdirSync(path.join(root, '.scratch'), { recursive: true });
  fs.writeFileSync(path.join(root, '.scratch', frames ? 'laptop-browsers-frames.json' : 'laptop-browsers.json'), JSON.stringify({ host: os.hostname(), filter: frames || filter, rows, sustained: best.n }, null, 2));
})();

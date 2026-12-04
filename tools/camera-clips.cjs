'use strict';
// The camera's proof (pass 304, Aleix: "The camera must keep showing the player and enemies clearly, even when tight,
// visual proof, videos"): the camera walk on both Story islands (its counts), then four clips of real motion at the
// game camera, to docs/scorecard/now/camera-<name>-<tag>.mp4: a 3-foe fight in Corvel's tightest street, going down
// Corvel's harbour stair, a corner turned in lock-on (the market steps' head onto the rope walk), and Gull Rock's
// tight cliff path. A clip starts where the walk first comes within 1.5 m of `a` and runs `n` steps (the walk's path
// is planned on the level, so the steps move when the streets do).
// Usage: node tools/camera-clips.cjs --tag=before|after [--only=stairs,corner-lockon]
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), tag = (process.argv.find(a => a.startsWith('--tag=')) || '--tag=now').slice(6);
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const CLIPS = [
  { name: 'tight-fight', args: ['--level=corvel', '--fight=cv-ambush', '--secs=20'] },
  { name: 'stairs', level: 'corvel', a: [143.8, 40], n: 480 },
  { name: 'corner-lockon', level: 'corvel', a: [79, 30], n: 480, args: ['--lock'] },
  { name: 'gull-tight', level: 'gull-rock', a: [70, 21.5], n: 480 },
];
const walk = args => { const t = Date.now(); let o = '';
  try { o = execFileSync('node', ['tools/camera-walk.cjs', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); }
  catch (e) { o = e.stdout || ''; }
  console.log(`$ camera-walk ${args.join(' ')} (${((Date.now() - t) / 1000).toFixed(0)} s)\n` + o.split('\n').filter(l => /totals|^ok|FAIL|walked|jerk|^  (hidden|cut|off|veiled|turn|small|jump|stair) x|steps \d+-|clip /.test(l)).join('\n'));
};
const ats = {};
for (const level of ['corvel', 'gull-rock']) {
  if (only.length && !CLIPS.some(c => only.includes(c.name) && c.level === level)) continue;
  walk([`--level=${level}`, '--no-shots']);
  ats[level] = JSON.parse(fs.readFileSync(path.join(root, '.scratch', `camera-walk-${level}.json`), 'utf8')).ats;
}
for (const c of CLIPS) {
  if (only.length && !only.includes(c.name)) continue;
  const args = [...(c.args || []), `--clip=${c.name}`, `--tag=${tag}`];
  if (c.a) {
    const s = ats[c.level].findIndex(q => Math.hypot(q[0] - c.a[0], q[1] - c.a[1]) < 1.5);
    if (s < 0) { console.log(`clip ${c.name}: the walk never came near ${c.a}`); continue; }
    args.push(`--level=${c.level}`, `--from=${s}`, `--to=${s + c.n}`);
  }
  walk(args);
}

'use strict';
// Stills of one blow from a feel-compare run, lined up on its first wind-up frame (pass 312b: a sheet cut by video time
// started one build mid-swing, and the judges read it as "no wind-up"). It finds the nth start of `attack` in the run's
// frames, maps frame time to video time through the first scripted press (feel-compare's SCRIPT), and cuts `n` frames
// from `lead` s before the blow over `span` s, cropped around the middle of the picture, in one row.
// Usage: node tools/blow-strip.cjs <run prefix> <attack id> <out.jpg> [nth = 1] [span = 0.8] [n = 10] [after = 0 s of run]
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const [prefix, attack, out, nth = '1', span = '0.8', n = '10', after = '0'] = process.argv.slice(2);
if (!prefix || !attack || !out) { console.error('usage: node tools/blow-strip.cjs <run prefix> <attack id> <out.jpg> [nth] [span] [n] [after]'); process.exit(2); }
const F = JSON.parse(fs.readFileSync(prefix + '.json', 'utf8'));
// The first J press was scripted at 900 ms after the keys began; the video starts where the keys began.
const firstJ = F.keys.find(([, k]) => k === 'KeyJ'), offset = firstJ ? firstJ[0] - 900 : 0;
let count = 0, at = null;
for (let i = 1; i < F.frames.length; i++) {
  const f = F.frames[i], prev = F.frames[i - 1];
  if (f[0] < +after * 1000) continue;
  if (f[1] === 'attack' && f[2] === attack && (prev[1] !== 'attack' || prev[2] !== attack) && ++count === +nth) { at = f[0]; break; }
}
if (at === null) { console.error(`no start ${nth} of ${attack} after ${after} s`); process.exit(1); }
const lead = 0.06, t = Math.max(0, (at - offset) / 1000 - lead), fps = +n / +span;
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', t.toFixed(3), '-t', span, '-i', prefix + '.mp4',
  '-vf', `fps=${fps.toFixed(3)},crop=560:460:360:150,scale=320:-1,tile=${n}x1`, '-frames:v', '1', out]);
console.log(`${attack} #${nth} starts at ${(at / 1000).toFixed(2)} s (video ${t.toFixed(2)} s) -> ${out}`);

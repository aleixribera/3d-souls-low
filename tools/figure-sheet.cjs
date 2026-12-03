'use strict';
// A figure beside a finished reference, unlabelled, for the fresh judges who decide whether it looks sculpted and
// finished (VISION "Exceptional models") before anyone is shown it (coach 225: Aleix rejected pass 221's player
// block-outs, "low-poly shape, flat surfaces, perfectly round polygons", and no check had compared them with a finished
// figure; three judges picking among directions pick the best of what's there, not whether any is good enough).
// Both images are cropped to the same height, put side by side in a random order and, by default, turned grey so
// the judges compare form, not colour or render style. Writes <stem>-blind.jpg next to the figure and the key
// (which side is which) to <stem>-blind.key.txt; prints the sheet, the key file and the judges' question.
// Usage: node tools/figure-sheet.cjs <figure.png> <reference.png> [--colour]
// The reference: a finished figure from a shipped game in the plan's style (bright cel-shaded action games, never
// One Piece's own), framed like the figure (full body, front three-quarter), one figure per image.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const args = process.argv.slice(2);
const colour = args.includes('--colour');
const [figure, reference] = args.filter((a) => !a.startsWith('--'));
if (!figure || !reference) { console.error('usage: node tools/figure-sheet.cjs <figure.png> <reference.png> [--colour]'); process.exit(2); }
for (const f of [figure, reference]) if (!fs.existsSync(f)) { console.error(`no such file: ${f}`); process.exit(2); }

const figureLeft = Math.random() < 0.5;
const [left, right] = figureLeft ? [figure, reference] : [reference, figure];
const stem = path.join(path.dirname(figure), path.basename(figure, path.extname(figure)));
const out = stem + '-blind.jpg', key = stem + '-blind.key.txt';
const each = `scale=-2:900${colour ? '' : ',format=gray'}`;
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', left, '-i', right, '-filter_complex',
  `[0:v]${each}[a];[1:v]${each}[b];[a][b]hstack=inputs=2,format=yuvj420p`, '-frames:v', '1', '-q:v', '3', out], { stdio: 'inherit' });
fs.writeFileSync(key, `A (left): ${figureLeft ? 'figure' : 'reference'} ${left}\nB (right): ${figureLeft ? 'reference' : 'figure'} ${right}\n`);
console.log(out);
console.log(`key (never shown to the judges): ${key}`);
console.log('Judges (three fresh subagents in one message, this sheet only, 2 of 3 decide): "Two game characters side by'
  + ' side, A left and B right. For each: does it look like a finished, sculpted figure from a shipped game (smooth'
  + ' organic forms, real anatomy, clothing with weight and folds), or unfinished (low-poly facets, flat slabs, perfect'
  + ' primitive shapes such as spheres, tubes and discs, stiff or doll-like anatomy)? One line each, naming the single'
  + ' biggest giveaway of any that looks unfinished. Last line: VERDICT: PASS if both look finished, else VERDICT: FAIL."'
  + ' A FAIL that names only the reference is a bad reference: pick another.');

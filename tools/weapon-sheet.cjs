#!/usr/bin/env node
'use strict';
// The weapon check as one picture (pass 243, PLAN S4b: "how they are held, how the character interacts with them",
// Aleix): every attack of a boss filmed from the side by tools/anim-strip.cjs, `frames` frames each (zoom 2: the camera half as far), one row per attack,
// stacked into one JPEG (ffmpeg on PATH) for the weapon judges. Rows in the order the boss's file defines its
// attacks (the lit copies made by code are not rows).
//   node tools/browser-lock.cjs run <pass> -- node tools/weapon-sheet.cjs <bossId> <out.jpg> [frames=7]
// VIEW=other films from his other side (tools/anim-strip.cjs). One headless Edge per attack, one at a time.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const [bossId, out, frames = '7'] = process.argv.slice(2);   // anim-strip wraps past 7 a row
if (!bossId || !out) { console.error('usage: node tools/weapon-sheet.cjs <bossId> <out.jpg> [frames=7]'); process.exit(2); }
// the boss's attack ids, read from its data file without a browser
const root = path.join(__dirname, '..'), dirs = [path.join(root, 'src', 'game', 'data', 'bosses'), path.join(root, 'src', 'game', 'data')];   // (pass 248) a foe's file too (corvel-crew.js)
const file = dirs.flatMap(d => fs.readdirSync(d).filter(f => f.endsWith('.js')).map(f => path.join(d, f))).find(f => fs.readFileSync(f, 'utf8').includes(`id: '${bossId}'`));
if (!file) { console.error(`no boss file names id '${bossId}'`); process.exit(2); }
// every attack the file defines, in its order (ATTACK ids: each `id:` but the boss's own); ATTACKS=<a,b> picks some
const attacks = process.env.ATTACKS ? process.env.ATTACKS.split(',') : [...new Set([...fs.readFileSync(file, 'utf8').matchAll(/\bid: '(\w+)'/g)].map(m => m[1]))].filter(id => id !== bossId);
const tmp = path.join(root, '.scratch', 'weapon-sheet'); fs.mkdirSync(tmp, { recursive: true });
const rows = [];
for (const [i, id] of attacks.entries()) {
  const row = path.join(tmp, `${process.env.VIEW || 'side'}-${i}-${id}.jpg`);
  // an id that is not this boss's attack (another boss in the same file, or its attacks) fails in anim-strip: skipped
  try { execFileSync(process.execPath, [path.join(__dirname, 'anim-strip.cjs'), `boss:${id}@${bossId}`, row, frames, '2', '2'], { stdio: ['ignore', 'ignore', 'ignore'], env: { ...process.env, TILE: process.env.TILE || '320x240' } }); }
  catch { console.log(`skipped ${id}: not an attack of ${bossId}`); continue; }
  rows.push(row); console.log(`row ${rows.length}: ${id}`);
}
if (rows.length < 2) { console.error(`only ${rows.length} attack(s) filmed`); process.exit(1); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...rows.flatMap(r => ['-i', r]), '-filter_complex', `${rows.map((_, i) => `[${i}:v]`).join('')}vstack=inputs=${rows.length}`, '-q:v', '4', out]);
console.log(out);

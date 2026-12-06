'use strict';
// Lanterns from the approach (pass 457, Aleix's note 6 of 2026-12-05 night: "Lanterns are easy to miss"): one frame per
// lantern, taken where a fresh play's walk first came within sight of it (tools/fresh-play.cjs --pass-by records it,
// `from` in .scratch/sense/<id>/lanterns-<id>.json, written by tools/foe-sense.cjs), the player facing it, unlit. A lantern
// that reads as a warm point down the way passes; one lost against its place is the fix.
// Usage: node tools/lantern-frames.cjs [<level id> ...] [--out <dir>]   (default: every island with a sense record;
// out docs/scorecard/now/lanterns). Runs tools/frames.cjs once, all shots in one page.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const args = process.argv.slice(2), oi = args.indexOf('--out');
const out = oi >= 0 ? args[oi + 1] : path.join(__dirname, '..', 'docs', 'scorecard', 'now', 'lanterns');
const ids = args.filter((a, i) => !a.startsWith('-') && i !== oi + 1);
const root = path.join(__dirname, '..', '.scratch', 'sense');
const shots = [];
for (const id of ids.length ? ids : fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, `lanterns-${d}.json`)))) {
  let rec; try { rec = JSON.parse(fs.readFileSync(path.join(root, id, `lanterns-${id}.json`), 'utf8')); } catch { console.log(`${id}: no record (run tools/foe-sense.cjs ${id})`); continue; }
  for (const l of rec.lanterns) {
    const f = l.near && l.near.from;
    if (!f) { console.log(`${id} ${l.id}: the walk never came near it`); continue; }
    const yaw = Math.atan2(l.post[0] - f[0], l.post[1] - f[1]);
    shots.push({ name: `${id}-${l.id}`, level: id, at: [f[0], f[1], f[2], +yaw.toFixed(3)],
      // the lantern unlit as the walk found it; the foes held still, so the frame is the place
      eval: `for (const b of world.bonfires) if (b.lantern) b.lit = false; for (const e of Game.enemies) { e.vx = e.vz = 0; }`, wait: 900 });
  }
}
if (!shots.length) { console.log('no lanterns to frame'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const list = path.join(root, 'lantern-shots.json');
fs.writeFileSync(list, JSON.stringify({ size: 'full', shots }, null, 1));
const r = spawnSync(process.execPath, [path.join(__dirname, 'frames.cjs'), list, '--out', out], { stdio: 'inherit' });
process.exit(r.status ?? 1);

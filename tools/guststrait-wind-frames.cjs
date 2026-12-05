'use strict';
// Gust Strait's wind seen mid-fight (pass 445; docs/story/guststrait-progress.md "Next" 1): at each named fight place,
// the player walks in, the foes close on him, and the frame is taken from the game camera in each phase of the wind:
// a calm (the last wind faint), the tell (the gust coming: flags lifting, the dial filling amber), the gust (flags
// streaming, bodies braced, streaks bright), and the tell with the nearest foe stunned (the chevrons: where he will fly).
// The player is kept alive between shots (his bar refilled); the fight runs as played.
//   node tools/browser-lock.cjs run <n> -- node tools/guststrait-wind-frames.cjs [spot,spot,...] [--out <dir>] [--phases calm,tell,gust,stun]
// Default out: docs/islands/guststrait/wind/fights/. Through the warm browser when one is up (tools/frames.cjs).
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const spots = (args.find((a, i) => !a.startsWith('--') && !['--out', '--phases'].includes(args[i - 1])) || 'tollgate,lock-1,mill-2,tollhouse').split(',');
const phases = (opt('--phases') || 'calm,tell,gust,stun').split(',');
const out = path.resolve(opt('--out') || path.join(__dirname, '..', 'docs', 'islands', 'guststrait', 'wind', 'fights'));

// In the page: stand in the spot 5 m in from where the player comes, facing its centre, the wind's direction set
// across the place, and its foes awake.
const stand = id => `{ const L = Game.level, S = L.spots.find(s => s.id === ${JSON.stringify(id)}), p = Game.player;
  const k = Math.hypot(S.at[0] - S.from[0], S.at[1] - S.from[1]), ux = (S.at[0] - S.from[0]) / k, uz = (S.at[1] - S.from[1]) / k;
  const x = S.from[0] + ux * 7, z = S.from[1] + uz * 7, fy = world.floorY(x, z, S.y + 1);
  p.x = p.px = x; p.z = p.pz = z; p.y = p.py = fy; p.yaw = p.pyaw = Math.atan2(ux, uz); p.vx = p.vz = 0; p.hp = p.maxHp;
  Game.cam.yaw = p.yaw; Game.updateCamera(0, true); }`;
// The wind put in a phase: `dir` a bearing across the fight (from the player's right to his left), `into` how far into it.
const phase = (ph, into) => `{ const S = wind.view(), p = Game.player; if (!S) throw new Error('no wind');
  S.phase = ${JSON.stringify(ph)}; S.dir = p.yaw - Math.PI / 2 + 0.35;
  const span = ${ph === 'gust' ? 4.2 : ph === 'tell' ? 'CONFIG.wind.tell' : 9}; S.length = span; S.time = span * ${into}; S.left = span - S.time; p.hp = p.maxHp; }`;
const stun = `{ const p = Game.player; let best = null, bd = 1e9;
  for (const e of Game.enemies) { if (!e.alive() || e.isBoss() || e.state === ES.IDLE) continue;   // a foe in the fight, in front of him
    const d = Math.hypot(e.x - p.x, e.z - p.z), ahead = ((e.x - p.x) * Math.sin(p.yaw) + (e.z - p.z) * Math.cos(p.yaw)) / (d || 1);
    if (ahead > 0.3 && d < bd) { bd = d; best = e; } }
  if (best) { best.setState(ES.STAGGER); best.stateTime = 0; } }`;
const shots = [];
for (const id of spots) {
  let first = true;
  for (const ph of phases) {
    const code = (first ? stand(id) + '\n' : '') + (ph === 'stun' ? phase('tell', 0.55) + '\n' + stun : phase(ph, ph === 'tell' ? 0.65 : 0.45));
    shots.push({ name: `wf-${id}-${ph}`, level: 'guststrait', eval: code, wait: first ? 2400 : ph === 'stun' ? 250 : 900 });
    first = false;
  }
}
fs.mkdirSync(out, { recursive: true });
const list = path.join(out, 'shots.json');
fs.writeFileSync(list, JSON.stringify({ size: 'full', shots }, null, 1));
const r = spawnSync(process.execPath, [path.join(__dirname, 'frames.cjs'), list, '--out', out], { stdio: 'inherit' });
fs.rmSync(list, { force: true });
process.exit(r.status ?? 1);

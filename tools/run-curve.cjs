'use strict';
// The run's speed over time (pass 326, Aleix: "the run mechanic is kind of broken, doesn't feel nice"): the player
// driven headless through the moves a newcomer makes, one speed sample a step, written as JSON and an SVG chart.
//   node tools/run-curve.cjs [out dir]   (default .scratch/run-curve)
// Scenarios: a walk from rest held on; a keyboard key swapped (one empty frame); a light tilt; a dash out of a run; a
// jump out of a run; walking toward a foe; a stop. Each prints its numbers: the biggest speed jump in one step above
// walking pace (a gear change), when run speed is reached, and what the move cost the run.
const fs = require('node:fs'), path = require('node:path');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'pillagerCaptain');
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF');
const dt = CONFIG.step, W = CONFIG.player.walkSpeed, R = CONFIG.player.run.speed;
const hands = (pressed, held) => ({ consume: a => pressed.delete(a), isHeld: a => held.includes(a), peek: a => pressed.has(a) });
const FWD = { x: 0, z: 1, has: true }, NONE = { x: 0, z: 0, has: false };
// Keys as Game.moveInput reads them (camera facing +z: right is -x), eased by steerKeys where the build has it.
const steer = g("typeof steerKeys === 'function' ? steerKeys : null"), keyState = { a: null, idle: 0 };
const keys = (ix, iy) => {
  let x = ix, y = iy;
  if (steer) { const k = steer(keyState, ix, iy, dt); if (!k) return NONE; x = k.x; y = k.y; }
  if (!x && !y) return NONE;
  const l = Math.hypot(x, y); return { x: -x / l, z: y / l, has: true };
};
const WD = t => (t < 1 ? keys(0, 1) : t < 2 ? keys(1, 1) : keys(1, 0));   // W, then W+D at 1 s, then D at 2 s

// script(i, t, p, ctl) -> the move vector this step; ctl.press(a) / ctl.hold(a) for buttons.
function run(name, secs, script, foes = () => [], z0 = -12) {   // from the arena's back edge: 25 m of floor ahead
  const pressed = new Set(), held = [];
  const p = new Player(PLAYER_DEF, 0, z0, 0); p.ctl = hands(pressed, held);
  const ctl = { press: a => pressed.add(a), hold: a => { if (!held.includes(a)) held.push(a); }, free: a => { const k = held.indexOf(a); if (k >= 0) held.splice(k, 1); } };
  const out = [];
  for (let i = 0; i < Math.round(secs / dt); i++) {
    const t = i * dt, mv = script(i, t, p, ctl);
    p.savePrev(); p.update(dt, mv, foes(p), null);
    if (p.y < 0) { p.y = 0; p.vy = 0; p.grounded = true; }
    out.push({ t: +(t + dt).toFixed(4), v: +Math.hypot(p.vx, p.vz).toFixed(3), yaw: +(-p.yaw * 180 / Math.PI).toFixed(1), heading: mv.has ? +(Math.atan2(-mv.x, mv.z) * 180 / Math.PI).toFixed(1) : null, state: p.state, mv: mv.has ? +Math.hypot(mv.x, mv.z).toFixed(2) : 0 });
  }
  return { name, samples: out };
}
// A foe standing `at` m ahead of the start, awake.
function foeAt(at) {
  const e = sim.inspect().Game.enemies[0]; e.x = 0; e.z = at; e.update = () => {}; e.in = () => false;
  return () => [e];
}

const S = [
  run('walk held from rest', 3, () => FWD),
  run('key swap at 2 s (one empty frame)', 4, i => (i === 120 ? NONE : i > 120 ? { x: 1, z: 0, has: true } : FWD)),
  run('light tilt (0.6)', 3, () => ({ x: 0, z: 0.6, has: true })),
  run('full push, tilt eased to 0.6 at 2 s', 4, (i, t) => (t < 2 ? FWD : { x: 0, z: 0.6, has: true })),
  run('dash out of a run at 2 s', 4, (i, t, p, c) => { if (i === 120) c.press('roll'); return FWD; }),
  run('jump out of a run at 2 s', 4, (i, t, p, c) => { if (i === 120) c.press('jump'); return FWD; }),
  run('dash held from rest', 2, (i, t, p, c) => { c.hold('roll'); if (i === 0) c.press('roll'); return FWD; }),
  run('walk toward a foe 24 m off', 4, () => FWD, foeAt(12)),
  run('stop after a run', 3, (i, t) => (t < 2 ? FWD : NONE)),
  run('keys: W, W+D at 1 s, D at 2 s', 3, (i, t) => WD(t)),
];

const rows = S.map(({ name, samples }) => {
  let jump = 0, reach = null, prev = 0;
  for (const s of samples) {
    if (s.state === 'walk' || s.state === 'idle') { if (prev > W - 0.05 && s.v > prev) jump = Math.max(jump, s.v - prev); }
    if (reach === null && s.v >= R - 0.05) reach = s.t;
    prev = s.v;
  }
  const at = t => (samples.find(s => s.t >= t - 1e-6) || samples[samples.length - 1]).v;
  return { name, biggestStepUpAboveWalk: +jump.toFixed(3), runReachedAt: reach, v1: at(1), v2: at(2), v2_5: at(2.5), v3: at(3), end: samples[samples.length - 1].v };
});
console.table(rows);

const dir = path.resolve(process.argv[2] || '.scratch/run-curve');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'run-curve.json'), JSON.stringify({ walk: W, run: R, rows, scenarios: S }, null, 1));
// The chart: one small panel per scenario, speed (m/s) over time (s), walk and run speeds dashed.
const PW = 300, PH = 150, cols = 3, pad = 28, vmax = 14;
const panels = S.map(({ name, samples }, k) => {
  const ox = (k % cols) * (PW + pad) + pad, oy = Math.floor(k / cols) * (PH + pad + 16) + pad + 16, T = samples[samples.length - 1].t;
  const X = t => ox + t / T * PW, Y = v => oy + PH - Math.min(v, vmax) / vmax * PH;
  const pts = samples.map(s => `${X(s.t).toFixed(1)},${Y(s.v).toFixed(1)}`).join(' ');
  return `<text x="${ox}" y="${oy - 5}" font-size="12">${name}</text>
<rect x="${ox}" y="${oy}" width="${PW}" height="${PH}" fill="#fafafa" stroke="#999"/>
<line x1="${ox}" x2="${ox + PW}" y1="${Y(W)}" y2="${Y(W)}" stroke="#4a8" stroke-dasharray="4 3"/>
<line x1="${ox}" x2="${ox + PW}" y1="${Y(R)}" y2="${Y(R)}" stroke="#c63" stroke-dasharray="4 3"/>
${[1, 2, 3, 4].filter(t => t < T).map(t => `<line x1="${X(t)}" x2="${X(t)}" y1="${oy}" y2="${oy + PH}" stroke="#ddd"/><text x="${X(t) - 4}" y="${oy + PH + 12}" font-size="10">${t}s</text>`).join('')}
<polyline points="${pts}" fill="none" stroke="#123" stroke-width="1.6"/>`;
});
{ // the keys' facing (deg right of ahead) and the input's heading, one more panel
  const { samples } = S[S.length - 1], k = S.length, ox = (k % cols) * (PW + pad) + pad, oy = Math.floor(k / cols) * (PH + pad + 16) + pad + 16, T = samples[samples.length - 1].t;
  const X = t => ox + t / T * PW, Y = d => oy + PH - d / 100 * PH;
  const line = (f, col, w) => `<polyline points="${samples.filter(s => s[f] !== null).map(s => `${X(s.t).toFixed(1)},${Y(s[f]).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
  panels.push(`<text x="${ox}" y="${oy - 5}" font-size="12">keys W, W+D, D: facing (black), input heading (blue), 0-100 deg</text>
<rect x="${ox}" y="${oy}" width="${PW}" height="${PH}" fill="#fafafa" stroke="#999"/>
${[45, 90].map(d => `<line x1="${ox}" x2="${ox + PW}" y1="${Y(d)}" y2="${Y(d)}" stroke="#ddd"/><text x="${ox + PW - 22}" y="${Y(d) - 2}" font-size="10">${d}</text>`).join('')}
${line('heading', '#36c', 1.2)}${line('yaw', '#123', 1.6)}`);
}
const rowsN = Math.ceil((S.length + 1) / cols);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * (PW + pad) + pad}" height="${rowsN * (PH + pad + 16) + pad + 20}" font-family="sans-serif">
<rect width="100%" height="100%" fill="#fff"/>
<text x="${pad}" y="16" font-size="12">${process.env.RUN_CURVE_LABEL || ''} speed m/s over s; green dashed walk ${W}, orange dashed run ${R}, 0 to ${vmax} m/s</text>
${panels.join('\n')}
</svg>`;
fs.writeFileSync(path.join(dir, 'run-curve.svg'), svg);
console.log('wrote', path.join(dir, 'run-curve.svg'));

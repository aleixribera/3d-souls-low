'use strict';
// How the body moves, in numbers (pass 454, docs/combat-freeflow.md "Batman parity": Arkham's momentum). One player on
// open ground in the headless simulation, stepped at CONFIG.step with fixed pushes, measures: setting off (time to walk
// and run pace), stopping from a run (time and slide), a quarter turn and a reversal at a run (time, the lowest speed,
// how wide the arc), and the dodge (its travel and time). Prints a table; JSON=1 prints it as JSON.
// Usage: node tools/move-trace.cjs
require('../tests/low-priority.cjs');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'pillagerCaptain');
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), PS = g('PS');
const dt = CONFIG.step, C = CONFIG.player;
const hands = (pressed, held = []) => ({ consume: a => pressed.delete(a), isHeld: a => held.includes(a), peek: a => pressed.has(a) });
const sp = p => Math.hypot(p.vx, p.vz);
const fresh = () => { const p = new Player(PLAYER_DEF, 0, 0, 0); p.ctl = hands(new Set()); return p; };
const step = (p, mv) => { p.savePrev(); p.update(dt, mv, [], null); };
const push = a => ({ x: Math.sin(a), z: Math.cos(a), has: true });
const none = { x: 0, z: 0, has: false };
const runUp = p => { for (let i = 0; i < 90; i++) step(p, push(0)); };
const r2 = v => Math.round(v * 100) / 100;
const out = {};

{ // setting off
  const p = fresh(); let tWalk = null, tRun = null;
  for (let i = 1; i <= 120; i++) { step(p, push(0)); const s = sp(p);
    if (tWalk === null && s >= C.walkSpeed * 0.95) tWalk = i * dt; if (tRun === null && s >= C.run.speed * 0.95) tRun = i * dt; }
  out.start = { toWalk: r2(tWalk), toRun: r2(tRun), runSpeed: C.run.speed, walkSpeed: C.walkSpeed };
}
{ // stopping from a run
  const p = fresh(); runUp(p); const z0 = p.z; let t = null;
  for (let i = 1; i <= 120; i++) { step(p, none); if (t === null && sp(p) < 0.05) { t = i * dt; break; } }
  out.stop = { time: r2(t), slide: r2(p.z - z0) };
}
for (const [name, a] of [['turn90', Math.PI / 2], ['turn180', Math.PI]]) {   // a turn at a run
  const p = fresh(); runUp(p); const x0 = p.x, z0 = p.z; let min = Infinity, t = null, maxAlong = 0, maxSide = 0, back = 0;
  for (let i = 1; i <= 120; i++) {
    step(p, push(a)); min = Math.min(min, sp(p)); maxAlong = Math.max(maxAlong, p.z - z0); maxSide = Math.max(maxSide, Math.abs(p.x - x0));
    if (p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw) < -0.5) back += dt;   // sliding backwards while facing the new way
    const dir = Math.atan2(p.vx, p.vz);
    if (t === null && sp(p) > 1 && Math.abs(Math.atan2(Math.sin(dir - a), Math.cos(dir - a))) < 0.1 && sp(p) >= C.walkSpeed * 0.9) t = i * dt;
  }
  out[name] = { time: r2(t), minSpeed: r2(min), overshoot: r2(maxAlong), backSlide: r2(back), endSpeed: r2(sp(p)), state: p.state };
}
{ // the dodge from still and from a run
  for (const [name, run] of [['dodgeStill', false], ['dodgeRun', true]]) {
    const p = fresh(); if (run) runUp(p); const z0 = p.z; p.ctl = hands(new Set(['roll']));
    let t = 0; step(p, run ? push(0) : push(0)); t += dt;
    while (p.state === PS.ROLL && t < 2) { step(p, run ? push(0) : none); t += dt; }
    out[name] = { time: r2(t), travel: r2(p.z - z0) };
  }
}
if (process.env.JSON) console.log(JSON.stringify(out));
else for (const [k, v] of Object.entries(out)) console.log(k.padEnd(11), Object.entries(v).map(([a, b]) => `${a} ${b}`).join(', '));
process.exit(0);

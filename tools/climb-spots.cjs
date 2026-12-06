'use strict';
// Where a level's context moves are (pass 454, CONFIG.player.climb): every spot on a grid over the level's floors,
// pushed eight ways, asks Player.climbProbe what a run into the solid there would do. Prints the counts and the first
// spots of each kind, so a run can be scripted at them (tools/frames.cjs) and a level change that adds or loses them is seen.
// node tools/climb-spots.cjs [levelId=corvel] [step m=1]
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation(), g = name => sim.inspect().Game.update.constructor('return ' + name)();
const id = process.argv[2] || 'corvel', step = +(process.argv[3] || 1);
const ALL_LEVELS = g('ALL_LEVELS'), terrainFor = g('terrainFor'), makeWorld = g('makeWorld'), Player = g('Player');
const L = ALL_LEVELS.find(l => l.id === id);
if (!L) { console.error(`no level ${id}`); process.exit(1); }
const T = terrainFor(L), W = makeWorld(L, { terrain: T, solids: T.solids, slabs: T.slabs, gates: [], traps: [] });   // gates open: every way
sim.inspect().Game.update.constructor('w', 'world = w')(W);
const body = Object.create(Player.prototype);
const D = g('PLAYER_DEF'); Object.assign(body, { radius: D.radius, height: g('BODY_HEIGHT') * D.look.scale, x: 0, y: 0, z: 0 });   // the player's own body
const out = { vault: [], climb: [] };
let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
for (const R of W.regions) { x0 = Math.min(x0, R.rect[0]); x1 = Math.max(x1, R.rect[1]); z0 = Math.min(z0, R.rect[2]); z1 = Math.max(z1, R.rect[3]); }
for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) {
  const y = W.groundAt(x, z, 999);
  if (!Number.isFinite(y)) continue;
  body.x = x; body.z = z; body.y = y;
  if (!body.standsAt(x, y, z)) continue;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, c = body.climbProbe(Math.sin(a), Math.cos(a));
    const hit = c && W.solids.find(s => c.kind === 'vault' && Math.abs((s.bodyTop ?? s.y1) - c.top) < 1e-6 && x + Math.sin(a) * 0.6 >= s.x0 - 0.1 && x + Math.sin(a) * 0.6 <= s.x1 + 0.1 && z + Math.cos(a) * 0.6 >= s.z0 - 0.1 && z + Math.cos(a) * 0.6 <= s.z1 + 0.1);
    if (c) out[c.kind].push({ over: hit ? `${hit.kind} ${+(c.top - y).toFixed(2)} m` : `${+(c.top - y).toFixed(2)} m`, x: +x.toFixed(1), y: +y.toFixed(2), z: +z.toFixed(1), yaw: +a.toFixed(2), to: [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)] });
  }
}
console.log(JSON.stringify({ level: id, vaults: out.vault.length, climbs: out.climb.length, vault: out.vault.slice(0, 40), climb: out.climb.slice(0, 8) }));

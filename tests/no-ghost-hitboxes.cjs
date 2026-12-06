'use strict';
// No ghost hitboxes (pass 463, owner bug 2026-12-06: "on some levels the enemies leave behind hidden hitboxes that don't
// let the player walk"). A fallen foe is a corpse the living give way to (pass 453, js/combat.js separatePair). But its
// death fade ends with the body hidden (js/enemy.js pose: root.visible = stateTime < deathFade), and the corpse stays in
// the foe list in state DEAD for the rest of the level, so the invisible body went on shoving the player off the spot.
// Every enemy type (each level's foes are drawn from these defs) is checked through its death, its fade and after:
//   - a fresh corpse (inside its fade) still gives the living way, as drawn;
//   - a corpse whose fade has ended (hidden) never pushes the player, however long it lies there;
//   - a foe that has gone (GONE: a parade's band, a retreating boss) never pushes the player either.
// Usage: node tests/no-ghost-hitboxes.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 463 });
const G = n => sim.inspect().Game.update.constructor('return ' + n)();
const ES = G('ES'), CONFIG = G('CONFIG'), Enemy = G('Enemy'), Player = G('Player'), ENEMY_BY_ID = G('ENEMY_BY_ID'), PLAYER_DEF = G('PLAYER_DEF');
const separatePair = G('separatePair');
// A flat open arena for the separation to clamp against (the engine's clampToWorld reads the level's world).
sim.inspect().Game.update.constructor('world = { minX: -60, maxX: 60, minZ: -60, maxZ: 60, halfZ: 60, gates: [], gateThickness: 0.5, solids: null, killY: -99, groundAt: () => 0 };')();
const FRAMES = 60;   // a second of the living and the corpse meeting, every frame

// A corpse `age` s into its state, the player standing on its body (a shove would move him).
function setup(id, state, age) {
  const e = new Enemy(ENEMY_BY_ID[id], { x: 0, y: 0, z: 0, yaw: 0, behavior: 'gated' });
  e.hp = 0; e.setState(state); e.stateTime = age;
  const p = new Player(PLAYER_DEF, 0.05, 0.05, 0, 0);
  return { e, p, x: p.x, z: p.z };
}
function meet(e, p) { for (let i = 0; i < FRAMES; i++) separatePair(p, e, 0.85); }

const fade = def => def.deathFade || CONFIG.enemy.deathFade;
const problems = [];
for (const id of Object.keys(ENEMY_BY_ID)) {
  const def = ENEMY_BY_ID[id];
  try {
    // (a) inside the fade the corpse is drawn, and it still gives way to the living
    { const { e, p, x, z } = setup(id, ES.DEAD, fade(def) * 0.5); meet(e, p);
      assert.ok(Math.hypot(p.x - x, p.z - z) > 0.05, 'a drawn corpse moves the living clear of it'); }
    // (b) once the fade has hidden it, it blocks nobody: the player stands where he stood
    { const { e, p, x, z } = setup(id, ES.DEAD, fade(def) + 0.01); meet(e, p);
      assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-9, `a hidden corpse moved the player ${Math.hypot(p.x - x, p.z - z).toFixed(3)} m`); }
    // (c) a foe that has gone never blocks
    { const { e, p, x, z } = setup(id, ES.GONE, 0); meet(e, p);
      assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-9, 'a gone foe moved the player'); }
  } catch (err) { problems.push(`${id}: ${err.message}`); }
}
assert.deepEqual(problems, [], `ghost hitboxes (${problems.length}):\n- ${problems.join('\n- ')}`);
console.log(`no-ghost-hitboxes: ${Object.keys(ENEMY_BY_ID).length} enemy types: a drawn corpse gives way, a hidden or gone one never blocks`);

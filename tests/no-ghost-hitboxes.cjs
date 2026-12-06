'use strict';
// No ghost hitboxes (pass 463, owner bug 2026-12-06: "on some levels the enemies leave behind hidden hitboxes that don't
// let the player walk"). A foe blocks the living (js/combat.js separatePair) only while it is drawn, and Enemy.solidBody()
// is that rule. Checked here:
//   - a fresh corpse (inside its death fade) still gives the living way, as drawn;
//   - a corpse whose fade has ended (hidden) never pushes the player, however long it lies there;
//   - a foe that has gone (GONE: a parade's band, a retreating boss) never pushes the player;
//   - a culled foe (asleep, not drawn: js/game.js sleeps) and a buried foe (under the floor, FoeMoves.buried; drawn hidden
//     by js/game.js) never push the player, and a foe that is up again blocks as before;
//   - every state's solidBody() matches what pose() draws (root.visible), so a state that is drawn always blocks;
//   - every Story level: every foe killed and past its death fade, nothing blocks the player standing at any foe's spot.
// Usage: node tests/no-ghost-hitboxes.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 463 });
const G = n => sim.inspect().Game.update.constructor('return ' + n)();
const ES = G('ES'), CONFIG = G('CONFIG'), Enemy = G('Enemy'), Player = G('Player'), ENEMY_BY_ID = G('ENEMY_BY_ID'), PLAYER_DEF = G('PLAYER_DEF');
const separatePair = G('separatePair'), separateBodies = G('separateBodies'), FoeMoves = G('FoeMoves'), ALL_LEVELS = G('ALL_LEVELS');
// A flat open arena for the separation to clamp against (the engine's clampToWorld reads the level's world).
const flatWorld = half => sim.inspect().Game.update.constructor(`world = { minX: -${half}, maxX: ${half}, minZ: -${half}, maxZ: ${half}, halfZ: ${half}, gates: [], gateThickness: 0.5, solids: null, killY: -99, groundAt: () => 0 };`)();
flatWorld(60);
const FRAMES = 60;   // a second of the living and the corpse meeting, every frame
const fade = def => def.deathFade || CONFIG.enemy.deathFade;
const dist = p => Math.hypot(p.x - p.start.x, p.z - p.start.z);   // how far he was shoved from where he stood

function foe(id, state, age, at = { x: 0, y: 0, z: 0 }) {
  const e = new Enemy(ENEMY_BY_ID[id], { x: at.x, y: at.y, z: at.z, yaw: 0, behavior: 'gated' });
  e.hp = state === ES.DEAD || state === ES.GONE ? 0 : e.hp;
  e.setState(state); e.stateTime = age;
  return e;
}
// The player standing on a spot (a shove would move him).
function player(x, y, z) { const p = new Player(PLAYER_DEF, 0, 0, 0, 0); p.x = x; p.y = y; p.z = z; p.start = { x, z }; return p; }
function meet(e, p) { for (let i = 0; i < FRAMES; i++) separatePair(p, e, 0.85); }

const problems = [];
const check = (label, fn) => { try { fn(); } catch (err) { problems.push(`${label}: ${err.message}`); } };

// (1) per enemy type: the corpse, the gone foe, the culled and the buried foe
for (const id of Object.keys(ENEMY_BY_ID)) {
  const def = ENEMY_BY_ID[id];
  check(`${id} drawn corpse`, () => {
    const e = foe(id, ES.DEAD, fade(def) * 0.5), p = player(0.05, 0, 0.05); meet(e, p);
    assert.ok(dist(p) > 0.05, 'a drawn corpse moves the living clear of it');
  });
  check(`${id} hidden corpse`, () => {
    const e = foe(id, ES.DEAD, fade(def) + 0.01), p = player(0.05, 0, 0.05); meet(e, p);
    assert.ok(dist(p) < 1e-9, `a hidden corpse moved the player ${dist(p).toFixed(3)} m`);
  });
  check(`${id} gone foe`, () => {
    const e = foe(id, ES.GONE, 0), p = player(0.05, 0, 0.05); meet(e, p);
    assert.ok(dist(p) < 1e-9, 'a gone foe moved the player');
  });
  check(`${id} culled foe`, () => {
    const e = foe(id, ES.IDLE, 0); e.asleep = true; const p = player(0.05, 0, 0.05); meet(e, p);
    assert.ok(dist(p) < 1e-9, 'a culled (not drawn) foe moved the player');
    e.asleep = false; const q = player(0.05, 0, 0.05); meet(e, q);
    assert.ok(dist(q) > 0.05, 'a culled foe that is awake again blocks as before');
  });
  if (def.moves && def.moves.hide && def.moves.hide.as === 'buried') check(`${id} buried foe`, () => {
    const e = foe(id, ES.DORMANT, 0); e.hiding = true; const p = player(0.05, 0, 0.05);
    assert.ok(FoeMoves.buried(e), 'a buried foe under the floor is recognised as buried');
    assert.equal(e.solidBody(), false, 'a buried foe is not solid');
    meet(e, p);
    assert.ok(dist(p) < 1e-9, 'a buried foe moved the player');
    e.hiding = false; e.setState(ES.RISE); const q = player(0.05, 0, 0.05); meet(e, q);   // out of the floor: it blocks again
    assert.ok(dist(q) > 0.05, 'a risen foe blocks as before');
  });
}

// (2) every state: pose() hides a foe only in GONE and DEAD (its fade), so solidBody() must be true for every other state
// (a drawn state always blocks). Headless has no scene rig to pose, so this reads js/enemy.js: any new `root.visible = <hide>`
// in pose() fails here until solidBody() learns that state too.
const states = Object.keys(ES).map(k => [k, ES[k]]);
const enemySrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'enemy.js'), 'utf8').split('\n');
const hides = enemySrc.filter(l => /case ES\.\w+:.*root\.visible\s*=/.test(l) && !/root\.visible\s*=\s*true/.test(l)).map(l => l.match(/case ES\.(\w+)/)[1]);
check('pose hides only GONE and DEAD', () => assert.deepEqual(hides.sort(), ['DEAD', 'GONE'], `pose hides ${hides.join(', ')}; solidBody must know them`));
for (const id of Object.keys(ENEMY_BY_ID)) {
  for (const [name, st] of states) {
    check(`${id} state ${name}`, () => {
      const e = foe(id, st, st === ES.DEAD ? fade(ENEMY_BY_ID[id]) + 0.01 : 0.5);
      const drawn = st !== ES.GONE && !(st === ES.DEAD && e.stateTime >= fade(e.def)) && !FoeMoves.buried(e);
      assert.equal(e.solidBody(), drawn, `state ${name}: drawn ${drawn}, solid ${e.solidBody()}`);
    });
  }
}

// (3) every Story level: every foe killed and past its death fade, nothing blocks the player at its spot
const flat = 1e4; flatWorld(flat);
let spots = 0, control = false;
for (const L of ALL_LEVELS) {
  const list = (L.gated || []).flatMap(z => (z.enemies || []).map(m => ({ id: m.enemy, at: { x: m.spawn.x, y: m.spawn.y ?? 0, z: m.spawn.z } })));
  if (!list.length) continue;
  const dead = list.map(m => foe(m.id, ES.DEAD, 0, m.at));
  for (const e of dead) { e.stateTime = fade(e.def) + 0.01; }
  if (!control) {   // the check can fail: a fresh corpse at a spot does push the player
    const c = foe(list[0].id, ES.DEAD, 0, list[0].at), p = player(list[0].at.x, list[0].at.y, list[0].at.z);
    for (let i = 0; i < FRAMES; i++) separatePair(p, c, 0.85);
    assert.ok(dist(p) > 0.05, 'control: a fresh corpse should push');
    control = true;
  }
  for (const m of list) {
    spots++;
    const p = player(m.at.x, m.at.y, m.at.z), x = p.x, z = p.z;
    for (let i = 0; i < 5; i++) separateBodies(p, dead);
    check(`${L.id} foe ${m.id} at (${m.at.x}, ${m.at.z})`, () => assert.ok(dist(p) < 1e-9, `a corpse at this spot moved the player ${dist(p).toFixed(3)} m`));
  }
}
assert.ok(control && spots > 0, 'the level sweep covered no foe spots');
flatWorld(60);

assert.deepEqual(problems, [], `ghost hitboxes (${problems.length}):\n- ${problems.join('\n- ')}`);
console.log(`no-ghost-hitboxes: ${Object.keys(ENEMY_BY_ID).length} enemy types, ${states.length} states each, ${spots} level foe spots: a drawn body gives way, a hidden one never blocks`);

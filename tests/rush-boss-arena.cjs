'use strict';
// A boss's own boss arena (PLAN R5, passes 500, 502, 504 and 509): Boss Rush (alone and online) and Practice fight each of
// fourteen bosses on its island's arena (RUSH.arenas, js/data/rush.js): the Pillager Captain on Corvel's harbour, the Bell
// Warden, Old Ostrey, the Kindling Tree and Oswin on their islands, (pass 504) Aurel, Hook Rock, Mosshorn, Brassdeep and the
// Wreck Throne's Varn, and (pass 509) Bellbrawl's Ringer, Frostgate's Kings Blade, Starspire's Vesper and Stormhold's
// Agathe. Every other boss keeps the sea wharf (ARENA). All are
// the same bounds, so the rush curve holds. The data passes the server's validation, duelArena resolves each arena, every
// backdrop stays outside the combat ring, and a headless lobby simulation starts and steps each fight on its arena.
// node tests/rush-boss-arena.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'combat-arena-3d.html'), 'utf8');
const files = [...html.match(/const GAME_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
const engine = new Set(['config.js', 'net-protocol.js', 'helpers.js', 'terrain.js', 'states.js', 'registries.js', 'events.js', 'world.js', 'character.js', 'player.js', 'enemy.js', 'crowd.js', 'combat.js', 'finisher.js', 'abilities.js', 'bot-navigation.js', 'bot.js', 'game.js', 'game-menus.js', 'game-view.js', 'game-level.js', 'attack-anim.js']);
const V = vm.createContext(vm.constants.DONT_CONTEXTIFY);
Object.assign(V, { console, performance, THREE: { Vector3: class { constructor() { this.x = this.y = this.z = 0; } } }, THREE_ADDONS: {}, Rig: class { dispose() {} },
  location: { hash: '' }, window: { addEventListener() {} }, projectiles: { fire() {} }, bindLabel: () => '' });
for (const f of files.filter(f => engine.has(f) || f.startsWith('data/') || f.startsWith('levels/'))) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), V, { filename: f });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), V, { filename: 'validate.js' });
const G = vm.runInContext('({ ENEMY_BY_ID, RUSH, ARENA, ALL_LEVELS, duelArena, validateData })', V);

// The data passes the server's validation (the RUSH.arenas check included).
assert.deepEqual([...G.validateData({ visual: false })], [], 'the data passes the server\'s validation');

// The fourteen boss arenas: each boss fights on its own island's arena, on the sea wharf's bounds.
const ARENAS = [
  ['pillagerCaptain', 'corvel-boss-arena'],
  ['bellWarden', 'hushfall-boss-arena'],
  ['ostrey', 'guststrait-boss-arena'],
  ['kindlingTree', 'emberisle-boss-arena'],
  ['oswin', 'confettikey-boss-arena'],
  ['hollis', 'aurel-boss-arena'],
  ['giant', 'hookrock-boss-arena'],
  ['antlered', 'mosshorn-boss-arena'],
  ['hale', 'brassdeep-boss-arena'],
  ['varn', 'wreckthrone-boss-arena'],
  ['ringer', 'bellbrawl-boss-arena'],
  ['kingsBlade', 'frostgate-boss-arena'],
  ['vesper', 'starspire-boss-arena'],
  ['agathe', 'stormhold-boss-arena'],
];
assert.equal(ARENAS.length, 14, 'fourteen boss arenas');
assert.deepEqual(Object.keys(G.RUSH.arenas).sort(), ARENAS.map(([id]) => id).sort(), 'RUSH.arenas lists exactly the fourteen boss arenas');
// The combat ring, and the walls' thickness: a backdrop box must stay clear of both (its footprint, or its centre for a prop).
const RING = { x0: -18.9, x1: 18.9, z0: -13.9, z1: 13.9 };
const outside = (x0, x1, z0, z1) => x1 <= RING.x0 || x0 >= RING.x1 || z1 <= RING.z0 || z0 >= RING.z1;
for (const [bossId, arenaId] of ARENAS) {
  const boss = G.ENEMY_BY_ID[bossId];
  const arena = G.duelArena(boss);
  assert.equal(arena.id, arenaId, `${bossId} fights on ${arenaId}`);
  assert.equal(arena.layout, 'arena');
  assert.equal(arena.halfX, G.ARENA.halfX); assert.equal(arena.halfZ, G.ARENA.halfZ);
  assert.equal(arena.halfX, 18); assert.equal(arena.halfZ, 13);
  assert.ok(G.ALL_LEVELS.some(l => l.id === arenaId), `${arenaId} is in the level list`);
  assert.ok(arena.atmosphere && arena.atmosphere.background, `${arenaId} has its island's sky`);
  assert.ok(arena.backdrop && arena.backdrop.boxes.length > 0, `${arenaId} has a backdrop`);
  for (const [x, y, z, w, h, d, c] of arena.backdrop.boxes) {
    assert.ok(outside(x - w / 2, x + w / 2, z - d / 2, z + d / 2), `${arenaId}: a box at (${x}, ${z}) stands clear of the ring`);
    assert.ok(Number.isFinite(y) && h > 0 && Number.isFinite(c), `${arenaId}: a box has a base, a height and a colour`);
  }
  for (const p of arena.backdrop.props) assert.ok(outside(p.x - 1, p.x + 1, p.z - 1, p.z + 1), `${arenaId}: a prop at (${p.x}, ${p.z}) stands clear of the ring`);
}

// Another boss, with no entry in RUSH.arenas, falls back to the sea wharf.
// (a boss with its own `arena`, a test room, is not one of these)
const bossIds = Object.values(G.ENEMY_BY_ID).filter(d => d.phases && !d.arena && !G.RUSH.arenas[d.id]).map(d => d.id);
assert.ok(bossIds.length > 0, 'there is a boss without its own arena');
for (const id of bossIds) assert.equal(G.duelArena(G.ENEMY_BY_ID[id]), G.ARENA, `${id} fights on the sea wharf`);

// A headless lobby simulation starts a fight on each boss's arena and steps it cleanly.
const { createSimulation } = require('../server/headless.cjs');
const STEP = 1 / 60;
for (const [bossId, arenaId] of ARENAS) {
  const sim = createSimulation({ seed: 11 });
  sim.addBot();
  sim.start('arena', bossId); sim.setPlayers([]);
  const { Game, world } = sim.inspect();
  assert.equal(Game.level.id, arenaId, `the simulated ${bossId} fight is on ${arenaId}`);
  assert.equal(world.maxX, 18); assert.equal(world.halfZ, 13, 'the simulated arena is on the sea wharf bounds');
  assert.ok(Game.enemies.length > 0, `${bossId} is on the field`);
  for (let t = 0; t < 3; t += STEP) { sim.setPlayers([]); sim.tick(STEP); }
  assert.ok(Game.enemies.some(e => e.def && e.def.id === bossId), `the fight is ${bossId}'s`);
  assert.ok(Number.isFinite(Game.enemies[0].x) && Number.isFinite(Game.enemies[0].z), `${bossId} has a place after the steps`);
}
console.log('rush-boss-arena: ok');

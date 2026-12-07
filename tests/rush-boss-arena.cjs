'use strict';
// A boss's own boss arena (PLAN R5, pass 500): Boss Rush (alone and online) and Practice fight the Pillager Captain on
// Corvel's harbour (RUSH.arenas, js/levels/corvel.js); every other boss keeps the sea wharf (ARENA). Both are the same
// bounds, so the rush curve holds. The data passes the server's validation, duelArena resolves the arenas, and a headless
// lobby simulation starts and steps a Captain fight on Corvel's arena.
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

// The Captain's arena is Corvel's, on the sea wharf's bounds; the rush curve is the same there.
const captain = G.duelArena(G.ENEMY_BY_ID.pillagerCaptain);
assert.equal(captain.id, 'corvel-boss-arena', 'the Captain fights on Corvel\'s boss arena');
assert.equal(captain.layout, 'arena');
assert.equal(captain.halfX, G.ARENA.halfX); assert.equal(captain.halfZ, G.ARENA.halfZ);
assert.equal(captain.halfX, 18); assert.equal(captain.halfZ, 13);
assert.ok(G.ALL_LEVELS.some(l => l.id === 'corvel-boss-arena'), 'Corvel\'s boss arena is in the level list');

// Another boss, with no entry in RUSH.arenas, falls back to the sea wharf.
const bossIds = Object.keys(G.RUSH.health).filter(id => id !== 'pillagerCaptain' && !G.RUSH.arenas[id]);
assert.ok(bossIds.length > 0, 'there is a boss without its own arena');
for (const id of bossIds) assert.equal(G.duelArena(G.ENEMY_BY_ID[id]), G.ARENA, `${id} fights on the sea wharf`);

// A headless lobby simulation starts a Captain fight on Corvel's arena and steps it cleanly.
const { createSimulation } = require('../server/headless.cjs');
const STEP = 1 / 60;
const sim = createSimulation({ seed: 11 });
sim.addBot();
sim.start('arena', 'pillagerCaptain'); sim.setPlayers([]);
const { Game, world } = sim.inspect();
assert.equal(Game.level.id, 'corvel-boss-arena', 'the simulated Captain fight is on Corvel\'s boss arena');
assert.equal(world.maxX, 18); assert.equal(world.halfZ, 13, 'the simulated arena is on the sea wharf bounds');
assert.ok(Game.enemies.length > 0, 'the Captain is on the field');
for (let t = 0; t < 3; t += STEP) { sim.setPlayers([]); sim.tick(STEP); }
assert.ok(Game.enemies.some(e => e.def && e.def.id === 'pillagerCaptain'), 'the fight is the Captain\'s');
assert.ok(Number.isFinite(Game.enemies[0].x) && Number.isFinite(Game.enemies[0].z), 'the Captain has a place after the steps');
console.log('rush-boss-arena: ok');

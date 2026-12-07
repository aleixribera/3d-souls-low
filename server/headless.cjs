'use strict';
// TESTS ONLY (quarantined with the legacy js/): the engine's classic scripts in a node:vm context per simulation, so
// the old node tests can evaluate any expression in it (vm.runInContext). The server itself runs server/engine.mjs,
// a native ES module of the same files, with no VM.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const files = require('../js/game-files.json').game;
const net = require('../js/net-protocol.js');
const scripts = files.filter(net.engineScript);
// Ignore text/visual-only definitions in the compatibility fingerprint? No: clients and
// server must run exactly the same release, including every level and balance edit.
// A file GAME_FILES names but the tree lacks fails every simulation test at once, in a fraction of a second (pass 156: a
// test run read the page's list while a pass had added a file to it and not yet written the file). Said plainly.
const missing = [...files, ...net.hostFiles].filter(f => !fs.existsSync(path.join(root, 'js', f)));
if (missing.length) throw new Error(`js/game-files.json (or net-protocol's hostFiles) names js/${missing.join(', js/')}, which is not on disk: the tree is mid-edit, or the list is wrong.`);
const hash = crypto.createHash('sha256');
for (const f of [...files, ...net.hostFiles]) hash.update(f).update(fs.readFileSync(path.join(root, 'js', f)));
const build = hash.digest('hex').slice(0, 24);

// Each file is read and compiled once per process; every simulation runs the same compiled script in its own VM
// (bot-behavior builds ~150 simulations: the node group's slowest file, coach 255).
const compiled = new Map();
function run(file, context) {
  let script = compiled.get(file);
  if (!script) compiled.set(file, script = new vm.Script(fs.readFileSync(path.join(root, 'js', file), 'utf8'), { filename: file }));
  return script.runInContext(context);
}

class Vector3 { constructor() { this.x = this.y = this.z = 0; } }
class Rig { dispose() {} }
// The data check runs once per process, on the first simulation: the same validateData the browser runs at load,
// without its drawing half (models, looks, stage builders). Broken data stops the server with the readable list.
let validated = false;
function validate(context) {
  if (validated) return;
  run('validate.js', context);
  const errors = vm.runInContext('validateData({ visual: false })', context);
  if (errors.length) throw new Error(`Game data check failed (${errors.length}):\n- ${errors.join('\n- ')}`);
  validated = true;
}
// `seed` (tests): a seeded Math.random inside this simulation, so bot fights replay the same way. `maxBots` (tools):
// more bots than the lobby allows, for a four-body party of bots.
function createSimulation({ seed, maxBots } = {}) {
  const context = engineContext({ seed, maxBots });
  validate(context);
  run('lobby-sim.js', context);
  return context.host;
}
// The engine's scripts loaded in a VM of their own, nothing started (tests of the engine's parts: tests/arena-kit-shapes.cjs).
function engineContext({ seed, maxBots } = {}) {
  // An ordinary isolated VM global avoids Node's contextified-property proxy
  // on every shared helper call in terrain, collision and AI hot loops.
  const context = vm.createContext(vm.constants.DONT_CONTEXTIFY);
  Object.assign(context, {
    console, performance, THREE: { Vector3 }, THREE_ADDONS: {}, Rig, ArenaSim: require('../src/sim/index.ts'),
    location: { hash: '' }, window: { addEventListener() {} },
    projectiles: { fire() {} },
    bindLabel: () => '',   // lesson cards name keys; the server never shows them
    SIM_MAX_BOTS: Number.isInteger(maxBots) ? maxBots : null,
  });
  // Keep hot numeric operations in the VM's lexical scope. Repeated built-in
  // lookups through a contextified global are much slower than normal scripts.
  vm.runInContext('const Math = globalThis.Math, Number = globalThis.Number;', context);
  if (Number.isInteger(seed)) vm.runInContext(`{ let s = ${seed} >>> 0; Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }`, context);
  for (const file of scripts) run(file, context);
  return context;
}
module.exports = { createSimulation, engineContext, build, root };

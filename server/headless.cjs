'use strict';
// The engine for Node tests: server/engine.mjs's factory (src/game/engine.js), one fresh copy per call.
//   createSimulation(opts)  the lobby's simulation (`host`)
//   engineContext(opts)     a node:vm context whose globals are the engine's names, live (src/game/late.js), for tests
//                           that read and poke the engine by name: vm.runInContext('ALL_LEVELS.length', ctx)
const vm = require('node:vm');
const { createEngine, createSimulation, build, root } = require('./engine.mjs');

/** Puts every name of `late` on `target` as a live getter/setter (the engine's old shared global scope). */
function expose(late, target) {
  for (const name of Object.getOwnPropertyNames(late)) {
    if (name === 'register') continue;
    Object.defineProperty(target, name, { configurable: true, enumerable: true, get: () => late[name], set: v => { late[name] = v; } });
  }
  return target;
}

function engineContext(options = {}) {
  const engine = createEngine(options);
  const context = vm.createContext({ console, performance });
  expose(engine.late, context);
  Object.defineProperties(context, { host: { value: engine.host }, ArenaLobby: { value: engine.ArenaLobby }, late: { value: engine.late } });
  return context;
}

let one = null;
/** One engine context for the whole test process, for tests that only read the game's data. */
const shared = () => (one ??= engineContext());

module.exports = { createSimulation, createEngine, engineContext, shared, expose, build, root };

// The game's simulation for the server and the tests: src/game/engine.js bundled into a factory (server/engine-bundle.mjs),
// one fresh copy of every engine module per createEngine() call, so each lobby (and each test) has its own state.
// The factory file is cached by the sources' hash, rebuilt (in a child process, so this stays synchronous) when they
// change; a production image without src/ uses the one the Docker build wrote (server/engine.built.mjs, beside the
// server's node_modules, where its `three` import resolves).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { root, sourceHash } from './engine-bundle.mjs';

const require = createRequire(import.meta.url);
export { root };
const shipped = path.join(root, 'server', 'engine.built.mjs');
// a checkout builds from its sources; the production image has only the factory the Docker build wrote
const fromSource = fs.existsSync(path.join(root, 'src', 'game', 'engine.js'));
/** The release's build id: client and server must run the same game files (the page gets it in a meta tag). */
export const build = fromSource ? sourceHash() : fs.readFileSync(shipped + '.build', 'utf8').trim();

let factory = null;
function load() {
  if (factory) return factory;
  let file = shipped;
  if (fromSource) {
    const dir = path.join(root, 'node_modules', '.cache', 'combat-arena-engine');   // inside the repo: it imports three
    // keyed by the game's sources and by how they are bundled (the bundler script, rolldown's version)
    const how = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'server', 'engine-bundle.mjs')))
      .update(require('rolldown/package.json').version).digest('hex').slice(0, 8);
    file = path.join(dir, `engine-${build}-${how}.mjs`);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(dir, { recursive: true });
      for (const old of fs.readdirSync(dir)) if (/^engine-[0-9a-f-]+\.(c?js|mjs)(\.build)?$/.test(old)) { try { if (Date.now() - fs.statSync(path.join(dir, old)).mtimeMs > 864e5) fs.unlinkSync(path.join(dir, old)); } catch {} }
      execFileSync(process.execPath, [path.join(root, 'server', 'engine-bundle.mjs'), file], { stdio: ['ignore', 'ignore', 'inherit'] });
    }
  }
  factory = require(file).default;   // require(esm): synchronous, so createServer stays synchronous
  return factory;
}

const seeded = seed => {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

let validated = false;
/** A fresh engine: { late (every engine name, live), host (the lobby's simulation), ArenaLobby }. `seed`: a seeded
 *  Math.random inside it. `maxBots`: more bots than a lobby allows. */
export function createEngine({ seed, maxBots } = {}) {
  const M = Number.isInteger(seed) ? Object.assign(Object.create(Math), { random: seeded(seed) }) : Math;
  const scope = { SIM_MAX_BOTS: Number.isInteger(maxBots) ? maxBots : null };
  const engine = load()({ scope, Math: M });
  if (!validated) {
    const errors = engine.late.validateData({ visual: false });
    if (errors.length) throw new Error(`Game data check failed (${errors.length}):\n- ${errors.join('\n- ')}`);
    validated = true;
  }
  return engine;
}

/** A fresh simulation (the lobby's `host`). */
export function createSimulation(options = {}) { return createEngine(options).host; }

# Combat Arena 3D

A Souls-like in the browser that Aleix plays with his friends, in a pirate world of islands. What the game is:
`VISION.md` (Aleix's words; it wins over this file). What comes next: `PLAN.md`. The story: `STORY.md`. This file is
the engineering guide, written by agents: change it whenever the code changes.

Two modes: **Story** (the 15 islands, linear) and **Boss Rush / Practice** (solo and online).

## Architecture

Every file is an ES module under `src/`.
The new core is typed TypeScript; the old game's code, moved as it was, lives in `src/game/` and shrinks as its parts
are rebuilt into the core.

- **Toolchain**: Vite + TypeScript (strict, `erasableSyntaxOnly`: Node runs the `.ts` files as they are) + Three.js
  from npm. `src/main.ts` is the page's entry (`combat-arena-3d.html`): it loads the baked packs, then imports the game.
- **`src/`, the new core** (typed, tested):
  - `src/sim/`: simulation rules shared by every host: pure, no DOM, no Three, no module-level state (so one copy serves
    any number of simulations, and the sim can move into a Worker). Today, in `src/sim/combat/`:
    the Might meter, a blow's reach (`hitbox.ts`), what it carries (`strike.ts`), the counter window and the perfect
    dodge (`counter.ts`), the blue and red signs (`signs.ts`), the stun (`stun.ts`), the Finishing Blow's cracks, damage, steps and sequence timing (`finisher.ts`), freeflow's move picker (`freeflow.ts`), who a blow goes to (`targets.ts`), rally and regeneration (`health.ts`), body separation (`bodies.ts`), an attack's phases and poise (`timeline.ts`), the resolve order of a step's blows and the hit-pauses (`resolve.ts`). The player's state names and groups
(the transition-safe data, `src/sim/player/states.ts`: which states exist and their group; the old game's
`states.js` re-exports it and builds the Sets) and the shared body physics (`src/sim/player/physics.ts`: the one integrator, walls and the brink,
under a player's step and a foe's alike). A foe's rules (`src/sim/enemy/`: its attacks and their choice, where it stands and moves while holding, its guard,
    bars, clocks, stepping in, sight, what a landed blow does, state timers and wind-up moves, searching and walking home,
    punishing and breaking off) and Boss Rush's climb (`src/sim/rush.ts`); each slice keeps
    `node tools/sim-replay-hash.cjs` (seeded fights, hashed) the same as the commit before. And the crowd
    (`src/sim/crowd.ts`: places round the player, attack turns), one instance per simulation. The old game's player, enemy and combat call these.
  - `src/systems/input/binds.ts`: the bind table: every device (keyboard alone, keyboard and mouse, controller with
    its chords, touch) on the named actions; a player's saved keys resolve and swap here, pure.
  - `src/systems/camera/rig.ts`: the Shadow of War camera: springs, no shake, crowd widening, a boss kept under the
    boss bar, crane over walls and never inside one, follow, settle and way-on turns. Pure, tested headless.
  - `src/systems/music/`: the music state machine (`director.ts`: one song per level, a miniboss lifts it, the boss
    song only for the active boss fight) and its Web Audio player (`player.ts`: crossfades, the lift's drums).
  - `src/world/`: engine parts for bigger worlds: floating origin, streaming with hysteresis, spatial grid,
    instancing (`tests/world-engine.cjs`). Nothing uses them yet.
  - `src/legacy/`: the bridges between the old game's `Game` and the new systems.
- **`src/game/`, the old game as modules** (plain JS, moved from `js/` by `tools/migrate/to-modules.mjs`):
  - each file imports what it uses from the files before it. A name used before its file loads (a cycle), or written
    from another file, goes through `late` (`src/game/late.js`): each module registers its names there at its end, and
    `late.X` reads the live value. Untangling a `late.X` into a plain import is part of rebuilding that part.
  - `index.js` is the whole page's game in load order; `engine.js` the simulation alone (no view), which the server
    and Boss Rush alone run; `dev.js` the dev tools.
  - `enemy.ts`, `player.ts`, `abilities.ts` and `bot.ts` are typed TypeScript (strict; their shapes in `*-types.ts`;
    `allowJs` lets them import the old modules). Adding types must not change what runs: `node tools/emit-same.cjs
    <commit> <files>` proves it.
  - `enemy.ts` is a foe's simulation (it calls the rules in `src/sim/enemy/`); `enemy-view.js` draws it (pose, idle
    layer, tints) and reads it only.
  - No new features here: a change either rebuilds a part into the typed core or is a seam for that. Its rules hold
    while it lives (below).
- **Server** (`server/`, native ESM, Node 22.18+): `index.mjs` serves the built page (`dist/`) and runs the lobbies.
  The shared simulation is `src/game/engine.js` bundled into a factory by `server/engine-bundle.mjs` (one fresh copy
  of every module per lobby; cached in `node_modules/.cache` by the sources' hash, `server/engine.built.mjs` in the image).
  `server/engine.mjs`: `createEngine()` / `createSimulation()`. In dev (`npm run serve`) the page comes from Vite.
- **Boss Rush alone** is the lobby's own run in a hidden frame (`alone.html`, `src/alone-frame.ts`: the engine in its
  own realm), so alone and online are one code path.
- **Assets**: `assets/` is copied into the build. Music: `assets/music/`, made with ACE-Step by
  `tools/music/make-music.py`. Blender models: `tools/blender/<name>.py` (`blender -b --factory-startup -P
  tools/blender/run_asset.py -- <stem> --export`), packed by `node tools/pack-baked.cjs <stem>` into binary packs
  `assets/baked/<stem>.bin` plus their index `src/game/baked/index.js` (format: `tools/baked-format.cjs`). The page
  fetches the packs the boot and title build from (`src/game/baked/boot.js`) before the game starts and streams the
  rest behind the title; `Game.loadingFirst` holds a level's card until they are in (`src/game/baked/packs.js`). A new
  model built while the game loads or on the title: `node tools/baked-moments.cjs --write`. Test and `#dev` pages
  load every pack first (`?lazy` keeps the players' order).
- **Production build**: the page and `alone.html` share chunks; `vite.config.mts` keeps the modules' run order
  (`strictExecutionOrder`). `tests/built-browser.cjs` boots the built page (after `npm run build`).

## Rules that keep it working

1. Content is data: enemies, bosses, attacks, levels and story text are plain objects in `src/game/data/` and `src/game/levels/`.
   Engine code never names a specific one; a new mechanic is a field content opts into. `src/game/validate.js` checks all
   data at load; a new field gets a check.
2. Simulation code (`src/sim`, the legacy engine) runs at a fixed 1/60 s step, owns all game state, and is deterministic
   given its seed. Rendering, camera, HUD, music and audio only read it and listen to its events.
3. Reference things by string id, never by array index, in saves and network frames too.
4. Multiplayer: the server owns the shared enemies; each client owns its own player's movement, health and defence; the
   server range- and rate-checks every claim. A change to the run reaches online and alone through `src/game/lobby-host.js`.
5. Every storage access is wrapped in try/catch. A change to the save format bumps `CONFIG.story.saveVersion`.
6. Hot paths (drawing, the sim step, the camera) allocate nothing per frame. Screen flashes stay under 3 Hz and follow
   `reducedMotion()`. The camera never shakes.
7. An ability's card text is only its trigger and its effect, in the fewest plain words (`src/game/validate.js` caps it).

## Run and test

- `npm install` once. `npm run dev` (page alone, Vite), `npm run serve` (page + lobby), `npm run build` (to `dist/`),
  `npm run typecheck`. Production: `node server/index.mjs` (serves `dist/`), or the Docker image.
- `#dev` in the URL adds the dev tools and the in-page test suites.
- Tests (run only what covers your change; CI runs everything on every push to main):
  - `node tests/<name>.cjs`: one Node test. New-core tests: `camera-rig`, `sim-might`, `sim-combat`, `sim-crowd`, `sim-enemy`, `sim-physics`, `input-binds`, `world-engine`,
    `music-one-song`.
  - `node tests/run-all.cjs <names...>`: several at once; `--group node` for the Node group.
  - `node tests/solo-browser.cjs "<filter>"`: in-page tests by name (`a|b` for either), headless Edge.
  - Engine names in a Node test: `require('../server/headless.cjs').shared()` (or `engineContext()` for a fresh one)
    gives every `late` name as a property; a running simulation's `sim.inspect().fn(...params, body)` compiles a
    function that sees them. Baked meshes: `tests/baked-data.cjs`. An old test that runs one file's text in a VM of its
    own reads it through `tests/classic.cjs`.
- Headless bench (about a minute, no GPU): `node tools/bench/sim-bench.cjs` prints the sim hash, every Story boss's
  bot wins and fight time, and Boss Rush's median fight reached, against `docs/perf/sim-baseline.json`. A commit that
  moves them says why; `--save` writes the new baseline.
- Performance: `tools/perf-bench.cjs` on the Fedora laptop (`remote-test`, inside `~/laptop-test/headless-display`
  with `tools/perf-headed.sh`); results in `docs/perf/`.

## Bench budget

Aleix, 2026-12-08: "the benchmarks and all are taking too many PC resources, reduce them considerably, make them way
cheaper and faster to run, and maybe run far less of them". So:
- **Where:** benches and test runs happen in the cloud container or CI only, never on Aleix's computers (no Remote
  Control session or device shell to run a bench, a test suite or a build). The laptop perf run (row 15) is the one
  exception, and only when it is what the pass is about.
- **While working:** run only the tests the change touches (`node tests/<name>.cjs`); CI runs the rest on the PR. The
  headless bench (`tools/bench/sim-bench.cjs`) takes about a minute: once when a change could move it, not per edit.
- **Once per release at most:** a browser run for the fresh review. Never two browser runs at once, never a 10-minute
  run unless the pass needs it.

## Release

1. `node tools/release.cjs "<title>" "<text>" ["Co-Authored-By: ..."]` bumps `VERSION` (`src/game/config.js`), both
   `package.json` files and locks, and the players' changelog entry, commits and tags.
2. `git push --atomic origin HEAD:main v<version>`. CI tests that commit; `.github/workflows/container.yaml` builds the
   image, waits for green, and publishes `ghcr.io/aleixribera/3d-souls-low`. The homelab pulls it when the lobby is
   empty (`docs/container-updates.md`).

# Combat Arena 3D

A Souls-like in the browser that Aleix plays with his friends, in a pirate world of islands. What the game is:
`VISION.md` (Aleix's words; it wins over this file). What comes next: `PLAN.md`. The story: `STORY.md`. This file is
the engineering guide, written by agents: change it whenever the code changes.

Three modes: **Story** (the 15 islands, linear), **Boss Rush / Practice** (solo and online), **Open World** (one
streamed sea, scaffolded in `src/world`).

## Architecture

The game is mid-way through a strangler migration (`CONTINUE-rebuild.md` while it lasts): new code is TypeScript in
`src/`; the old game in `js/` is quarantined and shrinks as its parts move.

- **Toolchain**: Vite + TypeScript (strict, `erasableSyntaxOnly`: Node runs the `.ts` files as they are) + Three.js
  from npm. `src/main.ts` is the page's entry (`combat-arena-3d.html`).
- **`src/`, the new core** (ES modules, typed, tested):
  - `src/sim/`: simulation rules shared by every host: pure, no DOM, no Three, no module-level state (so one copy serves
    any number of simulations, and the sim can move into a Worker). The legacy engine reads it as the global `ArenaSim`.
    Today: the Might meter. Combat rules move here next.
  - `src/systems/camera/rig.ts`: the Shadow of War camera: springs, no shake, crowd widening, a boss kept under the
    boss bar, crane over walls and never inside one, follow, settle and way-on turns. Pure, tested headless.
  - `src/systems/music/`: the music state machine (`director.ts`: one song per level, a miniboss lifts it, the boss
    song only for the active boss fight) and its Web Audio player (`player.ts`: crossfades, the lift's drums).
  - `src/world/`: Open World parts: floating origin, island streaming with hysteresis, spatial grid, instancing.
  - `src/legacy/`: the bridges: they turn the legacy `Game` into the new systems' inputs and write the results back.
    Only bridges may touch legacy globals.
- **`js/`, the legacy game (quarantined)**: classic scripts sharing one global scope, bundled in the order of
  `js/game-files.json` by `tools/vite/legacy.mts` (one bundle, with a source map back to each file). No new features
  here: a change either moves code into `src/` or is a seam for that. Its rules still hold while it lives (below).
- **Server** (`server/`, native ESM, Node 22.18+): `index.mjs` serves the built page (`dist/`) and runs the lobbies.
  The shared simulation is the legacy engine files wrapped as a factory module by `server/engine.mjs` (one fresh copy
  per lobby), with `ArenaSim` passed in. In dev (`npm run serve`) the page comes from Vite middleware.
  `server/headless.cjs` (node:vm) remains only for old tests.
- **Boss Rush alone** is the lobby's own run in a hidden frame of the page (`js/alone.js`), so alone and online are one
  code path.
- **Assets**: `assets/` is copied into the build. Music: `assets/music/`, made with ACE-Step by
  `tools/music/make-music.py`. Blender models: `tools/blender/<name>.py` (`blender -b --factory-startup -P
  tools/blender/run_asset.py -- <stem> --export`), packed by `node tools/pack-baked.cjs <stem>` into `js/baked/`
  (still inside the legacy bundle; streaming them as binary files is next).

## Rules that keep it working

1. Content is data: enemies, bosses, attacks, levels and story text are plain objects in `js/data/` and `js/levels/`.
   Engine code never names a specific one; a new mechanic is a field content opts into. `js/validate.js` checks all
   data at load; a new field gets a check.
2. Simulation code (`src/sim`, the legacy engine) runs at a fixed 1/60 s step, owns all game state, and is deterministic
   given its seed. Rendering, camera, HUD, music and audio only read it and listen to its events.
3. Reference things by string id, never by array index, in saves and network frames too.
4. Multiplayer: the server owns the shared enemies; each client owns its own player's movement, health and defence; the
   server range- and rate-checks every claim. A change to the run reaches online and alone through `js/lobby-host.js`.
5. Every storage access is wrapped in try/catch. A change to the save format bumps `CONFIG.story.saveVersion`.
6. Hot paths (drawing, the sim step, the camera) allocate nothing per frame. Screen flashes stay under 3 Hz and follow
   `reducedMotion()`. The camera never shakes.
7. An ability's card text is only its trigger and its effect, in the fewest plain words (`js/validate.js` caps it).

## Run and test

- `npm install` once. `npm run dev` (page alone, Vite), `npm run serve` (page + lobby), `npm run build` (to `dist/`),
  `npm run typecheck`. Production: `node server/index.mjs` (serves `dist/`), or the Docker image.
- `#dev` in the URL adds the dev tools and the in-page test suites.
- Tests (run only what covers your change; CI runs everything on every push to main):
  - `node tests/<name>.cjs`: one Node test. New-core tests: `camera-rig`, `sim-might`, `open-world`, `music-one-song`.
  - `node tests/run-all.cjs <names...>`: several at once; `--group node` for the Node group.
  - `node tests/solo-browser.cjs "<filter>"`: in-page tests by name (`a|b` for either), headless Edge.
- Performance: `tools/perf-bench.cjs` on the Fedora laptop (`remote-test`, inside `~/laptop-test/headless-display`
  with `tools/perf-headed.sh`); results in `docs/perf/`.

## Release

1. `node tools/release.cjs "<title>" "<text>" ["Co-Authored-By: ..."]` bumps `VERSION` (`js/config.js`), both
   `package.json` files and locks, and the players' changelog entry, commits and tags.
2. `git push --atomic origin HEAD:main v<version>`. CI tests that commit; `.github/workflows/container.yaml` builds the
   image, waits for green, and publishes `ghcr.io/aleixribera/3d-souls-low`. The homelab pulls it when the lobby is
   empty (`docs/container-updates.md`).

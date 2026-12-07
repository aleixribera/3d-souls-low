# CONTINUE: rebuild 3d-souls-low on Vite + TypeScript + Three r187 (3 modes: Story, Boss Rush, Open World)
Updated 2026-12-07 22:10 by Claude (Main rebuild session). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
Aleix's goal (2026-12-07): move the game onto a clean Vite + TS + Three r170+ architecture ready for 3 modes
(Story: 15 islands linear; Boss Rush/Practice solo + online; Open World: scaffold of a seamless streamed sea).
Keep VISION.md, the world, 15 islands, 14 bosses, all music, online Boss Rush. New from first principles: combat
(exact Shadow of War binds/mechanics), camera (SoW orbit, no shake, no wall boom collapse), music (state machine:
1 song per level, miniboss lift, boss song only during the boss fight, lamps SFX only, crossfades).
Done: typecheck, vite build, docker build, node + browser + multiplayer tests green; the real game played (Story,
Rush solo + online, menus) with a clean console; Fedora laptop (`remote-test`) loads < 3 s and holds 60 fps on Normal;
AGENTS.md rewritten; main releasable.

## Approach (strangler, main stays releasable at every step)
- `src/` = the new TS core (modules). `js/` = the legacy game, QUARANTINED: no new features there, only seams.
- Stage 1: Vite toolchain. `js/game-files.json` lists legacy files; `tools/vite/legacy.ts` concatenates them into
  one classic bundle (`legacy/game.js`, `legacy/engine.js` for the Boss Rush-alone frame), `src/main.ts` loads Three
  from npm (r187) and then the bundle. Server becomes ESM and runs the engine as a native factory module
  (no VM); `server/headless.cjs` stays only for the old tests. Baked meshes become binary files fetched lazily.
- Stage 2: music state machine in TS (`src/systems/music`) replacing js/music.js.
- Stage 3: SoW camera in TS replacing the legacy camera.
- Stage 4: SoW combat core in TS (shared by page and server).
- Stage 5: Open World scaffold (floating origin, island streaming, instancing).
- Stage 6: docs (AGENTS.md), perf on laptop, release.

## Rules (never break)
- VISION.md wins. Tests and the page URL `combat-arena-3d.html` keep working at each commit.
- Headless browsers only on this PC; at most two at once; close them after.
- Leave untracked `.scratch_edit151.py`, `.scratch_door.log`, `docs/story/islands-sheet.jpg` alone.
- The Loop is paused (STATE.md); the old CONTINUE.md is the loop's, not this task's.

## Done
- Stage 1: Vite 8 + TS 7 + Three r187 from npm. `vite.config.mts`, `tools/vite/legacy.mts` (bundles js/ with a line
  source map), `tools/vite/assets.mts`, `src/main.ts`. `js/game-files.json` is the legacy load order (tests and tools
  read it). Server is ESM (`server/index.mjs`; `index.cjs` a shim); it runs the engine as a factory module built by
  `server/engine.mjs` (one fresh copy per simulation), Vite middleware in dev, `dist/` in production. Dockerfile is
  multi-stage (build, then runtime). Three r187 fix in `js/visuals.js` updateVisible. Tests reach sim globals with
  `sim.inspect().fn(...)` (js/lobby-sim.js).
- Stage 2: music in `src/systems/music` (director = pure state machine, player = Web Audio decks), bridged by
  `src/legacy/music-bridge.ts` (window.music keeps the old API). js/music.js deleted.
- Stage 3: camera in `src/systems/camera/rig.ts` (pure, springs; crowd widening, boss kept under the boss bar by
  pull/look-up/lift solved on the real geometry, wall crane with a floor on the boom, follow/settle/way-on/sights),
  bridged by `src/legacy/camera-bridge.ts`. No screen shake; js/camera-feel.js and the old camera code deleted.
  Tests: `node tests/camera-rig.cjs`, in-page "amera|Keys|Gull|boss" all green.

- Pushed to main: 2d396744 (stages 1-3 + src/sim with Might), 6b9b402d (World hints fix), 37d81ba2 (src/world,
  AGENTS.md), 2c77b72d (CI fixes; camera looks ahead along its swing for walls; a lock turns the view behind the player).
- Online Boss Rush checked in real browsers (tests/multiplayer-browser.cjs, all its parts passed).
- Docker image built and served on the laptop (podman via remote-test): page, main bundle, /healthz 200; /js/ 404.
- Open World scaffold: `src/world` (floating origin, island streaming with hysteresis, spatial grid, instance batch),
  `node tests/open-world.cjs`.
- AGENTS.md rewritten for the new architecture.
- Laptop perf (Normal, 1920x1080, `.scratch/perf/rebuild-stage3.json`): cold load to first frame 1.5-2.3 s
  (3.1-3.4 s throttled), big area 60 fps (1% low 58.8), title 58.4 avg with hitches, showcase 59.5 avg with one
  250 ms texture-upload hitch.


## Stage 7 (Aleix 2026-12-07: "Move everything into the new system. Combat, loading, everything... Don't start building the open world.")
Plan, in order (each step leaves main green):
1. Modules: `tools/migrate/to-modules.mjs` turns every js/ classic script into an ES module under `src/game/`
   (same relative paths). Backward references become static imports (true dependencies, so load order holds);
   forward references (cycles) and engine-to-view references go through `src/game/late.js`, a registry of live
   getters/setters each module fills when it loads (`late.X` marks a cycle or a seam to cut later). The engine graph
   (what the server runs) then contains only engine files, checked by the bundler. Analysis tools:
   `tools/migrate/report.mjs` (no forward refs at load, 3 cross-file writes: world, particleCursor,
   burstOverride), `tools/migrate/engine-seams.mjs` (view names the engine reaches).
2. Server engine = a rolldown bundle of the engine entry wrapped as a factory (per lobby), replacing the concat.
   Tests: dev pages expose module names on window (getters/setters, `#dev` only) so suites keep working;
   `server/headless.cjs` evaluates through the same registry.
3. Loading: `js/baked/*.js` become binary assets fetched when a level needs them.
4. Rebuild combat (SoW) and enemies as typed, instance-based TS in `src/sim` (Simulation object, no singletons),
   moving tests along; legacy player/enemy/combat files deleted as they are replaced.
5. Rendering, HUD, menus typed as they are touched; js/ deleted.

- Stage 7 steps 1-3 (modules, engine factory, binary packs): js/ is gone. Every legacy file is an ES module under
  src/game/ (tools/migrate/to-modules.mjs; regenerate from the old tree with
  `git archive <commit-before> js | tar -x -C .scratch/oldtree` then `node tools/migrate/to-modules.mjs --from
  .scratch/oldtree/js`). Cycles go through src/game/late.js. Server engine = rolldown bundle of src/game/engine.js as
  a factory (server/engine-bundle.mjs; image: server/engine.built.mjs). Baked meshes are binary packs
  (assets/baked/*.bin, index src/game/baked/index.js) fetched by src/main.ts before the game imports. Boss Rush alone
  frame = alone.html + src/alone-frame.ts. Node tests moved (tests/classic.cjs for the old text-in-a-VM ones,
  tests/baked-data.cjs for meshes); node group 145/145. Docker image on the laptop passes tests/container-smoke.cjs
  (the factory sits beside server/node_modules so `three` resolves; /alone.html is served).
- Lazy packs: the page fetches only the boot/title packs (src/game/baked/boot.js, from tools/baked-moments.cjs), the
  rest behind the title; Game.loadingFirst and the Tutorial wait for them. Laptop cold load to first frame ~1.3 s,
  throttled ~1.85 s (was 3.1-3.4 s): docs/perf/rebuild-stage7-lazy-packs.json. The production build needed
  rolldown strictExecutionOrder (shared chunks with alone.html ran before the levels pushed themselves);
  tests/built-browser.cjs guards it in CI.

## Next
- Combat into `src/sim/combat/`, one rule at a time, each with a Node test (tests/sim-combat.cjs), the src/game
  player/enemy calling it. Done: Might, Hitbox, makeStrike, counter window + perfect dodge timing, freeflow picker, target picks (findEnemies, zipTarget, autoAim), rally + regeneration, body separation, attack phases + poise (PHASE/POISE now live in src/sim), the crowd as a typed instance (src/sim/crowd.ts), the bind table (src/systems/input/binds.ts), the Might Blast's and the Execution's reach, the stun
  (stun.ts), the Finishing Blow's rules (finisher.ts), the attack signs and parry rules (signs.ts).
  Left in combat: the abilities' flurry and other powers (src/game/abilities.js) stay legacy until enemies are typed.
  Enemies, slice by slice into src/sim/enemy/ (tests/sim-enemy.cjs): done: attack chances, reach, the pick, area shapes,
  the attack choice, reactions, break-off/punish answer (attacks.ts), Boss Rush pace/par/bar shares (src/sim/rush.ts),
  holding distance, holding ground, the fan-out steer, movement while holding (spacing.ts), armour, shield, beat
  (guard.ts), phase defs and bar shares (phases.ts), per-step clocks (clocks.ts), stepping in (approach.ts), sight
  (sight.ts), a landed blow's resonance, wounds and reaction (hit.ts), state timers and the wind-up's moves (states.ts),
  a hit's strike (attacks.ts hitStrike), SEARCH/RETURN (roam.ts), punish/break-off/regroup (answer.ts); the foe's
  drawing split out to src/game/enemy-view.js. Next: the Enemy class itself as a typed instance (its fields typed, the
  world reached through one host object instead of `late.X`); beginAttack/strike/makeHitbox are glue between typed
  rules and events and move with it.
  Guard for every slice: `node tools/sim-replay-hash.cjs` here and on the commit before (git worktree add <dir> <commit>,
  link node_modules into it with mklink /J) must print the same hash.
- Released v7.332.0 (2026-12-07); main pushed through a6711976.
- Player slices done: defence (src/sim/combat/defence.ts), the run and pivot (src/sim/player/move.ts), the actions in
  time (src/sim/player/actions.ts). Enemy, Player, abilities and bots are typed TypeScript now (emit unchanged, proven by tools/emit-same.cjs).
  Left, by Aleix's scope (2026-12-07): nothing in combat and foes; the page, menus and visual effects stay as they are.
  Then enemies/bosses as typed instances. Replace `late.X` uses with imports
  as parts are rebuilt. tools/body-check.cjs and tools/signal-map.cjs now read the bundled engine; the old tests that still
  run single files as plain scripts (tests/classic.cjs users: input.js, gamepad.js, config.js, combat.js...) need moving
  to server/headless.cjs before those files import from src/sim at module level.
- Showcase and title hitches on the laptop: the 250 ms texture upload in the showcase (pre-upload textures at load).
- Dead CONFIG keys of the old camera (camera.follow.settle/wall, camera.group.tight, lock.clear) once
  src/game/validate.js no longer checks them.
- The node group takes about 2 min on this PC against its 60 s budget (it did before stage 7 too: bot/weekly/revive
  each ~15-19 s both before and after).
- Open World stays a scaffold (Aleix: don't build it yet).

## How to run and measure
- `npm run dev` (Vite), `npm run build`, `npm run typecheck`, `npm run serve` (lobby + game).
- Tests: `npm run test:node`, `node tests/solo-browser.cjs "<filter>"`, `node tests/run-all.cjs <name>`.

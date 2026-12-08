# Open World: the plan

The game's main event from now on: one huge streamed sea of islands. Its combat and systems take their mechanics from
Middle-earth: Shadow of War, and its world takes its spirit from One Piece. The world reads like No Man's Sky: most
islands come from a seed and a recipe. Agreed with Aleix in a grilling on 2026-12-07. His answers are quoted, and they
bind like `VISION.md`.

**Mechanics and feel only.** Nothing is copied from either game: no names, characters, art, music or story. The
characters, islands, look and story are this game's own.

## Decisions

1. **Built from scratch, in the typed core** (Aleix: "ignore all things from the boss rush and story mode when building
   the open world ... we don't want the already built features leaking onto a fresh open world, but some things can be
   salvaged to start, build everything ... with a massive world in mind").
   - New code goes in `src/ow/` (or `src/sim`, `src/world` and `src/systems` where it is shared). Story, Boss Rush and
     Practice stay as they are (old JS in `src/game/`). They are test beds for foes and bosses, kept green by CI but
     not polished ("they are byproducts ... places for me to test"). They may borrow new systems from the open world.
   - The old code is not ported to TypeScript.
   - **Salvaged after review, never copied blindly:** the combat rules in `src/sim/combat` (Might, counter, stun,
     finisher, freeflow, targets, timeline), `src/sim/crowd.ts`, the camera rig, the input binds, the music director
     and `src/world` (origin, streaming, grid, instancing). Nothing from `src/game/`.
2. **Engine:** the browser, Three.js, Vite and TypeScript strict. The simulation runs in a Worker at a fixed 1/60 s step
   and is deterministic given its seed. Rendering uses instancing for crowds and props, with WebGPU where the browser
   has it and WebGL as the fallback. **60 fps on Normal on the Fedora laptop is a hard floor.**
3. **Scale to design for from day one:** a sea of about 16 × 16 km holding 50+ islands, streamed so that only what is
   near is loaded. About 300 foes fully simulated near the player, and thousands more as cheap records far away.
4. **Co-op ready, single-player first.** The simulation can run on the server like today's lobby, so friends can join
   later without a rewrite. Online play is a goal of its own after the first slice.
5. **Everything is layered data; change once, everything updates** (Aleix: "future instructions should be able to
   change the system easily, and all enemies should automatically get the new changes made. For everything, not just
   enemies"). Every thing in the world comes from **archetype → region variant → instance (a seed)**. Nothing stores a
   finished copy, so a change to the skeleton, a weapon's moveset, a trait or a recipe reaches every foe, island and
   prop the next time it is generated. A validator checks all data at load.
6. **Modular characters** (Aleix: "each enemy the same kind of skeleton, and then different armor pieces/weapons/outfits
   on top ... way cooler for an open world"). There is one shared humanoid skeleton and animation set:
   - **Parts:** body, outfit, armour and weapon parts on top, tinted, scaled and mixed at runtime.
   - **Moveset and behaviour:** the weapon decides the moveset. Traits decide the behaviour (brute, coward, shield,
     sniper, berserker, ...).
   - **Captains:** a captain is the same build plus a name, a memory of the player, and strengths and weaknesses.
   - **Big creatures and bosses:** sea monsters and big bosses get skeletons of their own.
   - **Making parts:** they are made by Blender scripts (`tools/blender/`) and baked into packs with today's pipeline.
     A new region adds a handful of parts, not new characters.
7. **Procedural islands** (Aleix: "with only changing some parameters should we be able to create a new island ... think
   more of like a No Man's Sky type of world"). A generator takes a seed and a recipe (biome, culture, size, danger,
   and the pools of parts, traits and modifiers to use). From these it builds the coastline, terrain, town layout,
   props, foe rosters and outfits.
   - **Modifiers:** a wide pool of island modifiers and special things, each island drawing a few (1 to 3 or more,
     the generator's call). Aleix: "don't try to force that each island must feel unique".
   - **Hand-made islands:** a few (the starter island and a handful more), later, layered on the same systems.
8. **Not empty or soulless, without obsessing:** something worth stopping for every 30 to 60 s of walking (a camp, a
   landmark, a captain, a chest, an event). The bench counts this. The fresh reviewer judges frames of new islands.

## Progression (Claude's design, Aleix: "figure out how it should work")

Long, layered, all of it data on the same archetype → variant → instance system, so numbers and content can change
without code.

- **Level and skill trees.** Experience from fights, captains, discoveries and events raises the player's level. Each
  level gives a point for three trees:
  - **Combat:** counters, executions, combo moves.
  - **Will:** Might, special moves, crowd control.
  - **Sea and traversal:** sailing, climbing, vaulting.

  Skills unlock moves, not just numbers, as in the reference.
- **Gear from the same parts as foes.** Weapons and outfit pieces drop from foes and captains, with rarities and perks.
  The player wears the same modular parts the foes do, so every new part is both a foe's look and loot. A legendary
  captain's weapon is a legendary drop.
- **Captains and the crew.** Captains rise, fall, remember and come back, the way the reference's nemesis system works.
  A beaten captain can be killed, or broken and recruited. Recruited captains join the crew: they fight beside the
  player, man the ship, and run an island they hold.
- **The ship.** Hull, sails, cannons and crew slots are upgraded with what the world gives. A better ship reaches
  rougher waters.
- **Danger rings.** Danger rises with distance from the start, as the sea's rings. Each ring has its regions, recipes,
  part pools and boss. A ring's boss opens the way into the next ring.
- **Bounty.** The player's notoriety grows with what they do. A higher bounty sends stronger hunters and rival crews
  after the player, and the world reacts to it.
- **The long tail.** The sea is generated past the last ring for as long as anyone plays. Legendary captains and
  bosses keep rising there.


## Answers of 2026-12-08 (Aleix, on decision cards and in the thread)

These bind like the decisions above.

- **The Open World is the game.** The finish line is about it alone. Story, Boss Rush and Practice stay as test beds,
  kept green in CI and never polished.
- **Who judges feel and look:** the bench plus a fresh reviewer (below). Aleix plays only when he wants; his notes
  outrank both and steer the next pass, but nothing ever waits for him. Aleix: "a playable build is never a stopping
  point" (2026-12-08, via the coordinator: "this will stop when 'oh I have a playable version, let me stop and give it
  to aleix.'").
- **The sea:** four rings, each with its own boss, 50+ islands in all inside the 16 km sea. Past the fourth boss the
  sea keeps generating for ever (the long tail).
- **Phone:** the Open World is fully playable on the phone (touch, landscape, installed from the home screen) as part of
  the finish line, as `VISION.md` asks.
- **Story and music:** a light story, no plot to follow. Each ring boss and named captain gets a short, skippable
  entrance. Each ring has its own song and each boss its own, with smooth crossfades (the one-song rule of `VISION.md`
  applied to rings).
- **After the finish line:** "Continue polishing, but with way higher standards, auto apply the new standards and
  continue without waiting for me, don't change the game's vision, just the quality standard for every single feature
  in the game."

## Goals 1 to 6: done

All six first goals are on main and live (v7.337.0): the foundation slice, Shadow of War combat parity, progression's
first layer, the ship and three rings, co-op, and the hand-made Firstlight Isle and Blackspire. What each holds:
`progress.md`. The look and fight-feel overhauls (v7.335 to v7.337) followed. None of this means the game is good:
Aleix, 2026-12-07: "The current state of the game is terrible", and 2026-12-08: "the game is still a long way from
where we want it to be, but the idea is there".

## The finish line

The game is finished when every row of [`finish-line.md`](finish-line.md) reads **Met** on the live build, each with
the output of its check from the current version. The rows come from `VISION.md` and this plan; a row is met only by
its check, never by an agent's say-so. Then the bar rises (below) and work goes on.

## Milestones, in order

Each is a run of passes, not a single pass. A later milestone can start while an earlier one is still being polished;
the order is the default when nothing else ranks higher.

1. **The measuring kit.** `tools/bench/ow-ten.cjs`: the first ten minutes of a new game, played by the test bot from
   the title (headless, seeded, a few minutes), writing JSON and a contact sheet of frames and short clips: time to the
   first fight, the longest stretch with nothing to do, fights won and lost, deaths, the camera's worst blocked moment,
   console errors, load times, and frame times on the laptop when it is reachable. `tools/finish-line.cjs` runs every
   automated check in `finish-line.md` and prints the table. The fresh reviewer's brief lives in
   `docs/open-world/reviewer.md`.
2. **The first ten minutes are good.** Firstlight Isle, the first crowd, the first captain and the first sail: what a
   friend sees first, brought to the bar before anything wide.
3. **Combat and foes at the bar.** The full Shadow of War kit on keyboard alone, keyboard and mouse, and controller;
   every attack signed; foes that fight in ways of their own; captains with strengths, weaknesses and memory.
4. **The nemesis and the crew.** Captains rise, fall, get promoted and come back; recruited captains fight, man the
   ship and hold an island; the bounty sends hunters and rival crews.
5. **Four rings and their bosses.** The Deep's boss and a fourth ring; 50+ islands; each boss a big new Blender model
   with its own moveset and entrance; the long tail past the last ring.
6. **Music and the light story.** A song per ring and per boss with crossfades; short, skippable entrances.
7. **Phone.** Touch controls, landscape, home-screen install, the same feel and 60 fps on a mid phone.
8. **The whole game at the bar.** Every row of `finish-line.md` Met. Then the bar rises.

## How each pass is chosen

A pass is one focused change, about one to four hours, that ends live. Before a pass starts:

1. **Measure.** Run `ow-ten.cjs` and `finish-line.cjs` on the current main, and the fresh reviewer on its frames and
   clips.
2. **List the problems** from three sources, newest first: Aleix's playtest notes (`playtest-log.md`), the rows that
   are not Met, and the reviewer's findings.
3. **Rank them.** Aleix's open notes first. Then by how much of the first ten minutes a problem spoils, then how many
   finish-line rows it blocks, then cost. A weak foundation is fixed or rebuilt before anything is built on it.
4. **Write the reason** in `progress.md` before starting: "Pass N: <problem>, because <evidence>; done when <check>".
5. **Do it, check it, release it** (`AGENTS.md`, Release), and update the preview link. "Published" means live and
   reachable, not merged.
6. **Record:** the numbers before and after, the rows it moved, and any note it closed.

Passes that touch different files may run side by side in separate threads.

## The fresh reviewer

A reviewer agent that did not build what it reviews. It gets `VISION.md`, this plan, `finish-line.md` and the bench's
frames, clips and numbers, never the builder's notes. It grades each row it can see as Met, Close or Fails, and names
the worst three problems with the frame that shows each. Its brief is `reviewer.md`. A row that depends on feel or
look is Met only when two reviews in a row give it Met.

## What keeps the work going

- **A pass ends by starting the next one.** The last step of every pass is steps 1 to 4 above for the next. No pass
  ends on a report alone.
- **Nothing waits on Aleix.** A playable build is never a stop. His notes arrive when he plays; they go into
  `playtest-log.md` and rank first in the next pick.
- **Blocked is not stopped.** When a pass is blocked (the laptop unreachable, a check that needs a human), it says why
  in `progress.md`, takes the next problem on the list, and comes back later.
- **A check that falls short** is understood before it is retried.
- **At the finish line the bar rises.** Every row of `finish-line.md` gets a stricter target that keeps the vision as
  it is (for example tighter fight-time bands, higher reviewer grades, more islands at the density target), written
  down with its reason as the next level of the table, and the passes go on. Aleix: "Continue polishing, but with way
  higher standards, auto apply the new standards and continue without waiting for me, don't change the game's vision,
  just the quality standard for every single feature in the game."

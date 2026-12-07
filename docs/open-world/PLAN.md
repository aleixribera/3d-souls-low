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
   landmark, a captain, a chest, an event). The bench counts this. Aleix judges frames of new islands.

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

## Goals, in order

Each goal runs on a throwaway branch. A second pass distills its real wins into a small PR. Each goal ends on a
playable build that Aleix plays for about 10 minutes and answers yes or no on the feel. Nothing that touches feel
merges without that.

1. **The foundation slice** (`docs/open-world/goal-1.md`), 15 to 25 hours, likely 2 or 3 runs.
2. **Shadow of War combat parity** on the open world's player and foes: the moveset, counters, executions, stun and
   flurry, vaulting, crowds and captains' reactions. The bench's bot fights are its numbers.
3. **Progression, first layer:** levels, the three trees, gear drops from parts, recruiting captains.
4. **The ship and the rings:** sailing upgrades, the second ring and its boss.
5. **Co-op:** friends join a world.
6. **Hand-made core islands:** the starter island and a few more.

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
   - **Big creatures and bosses:** a boss is a draw from the library (`src/ow/sim/boss.ts`, `data/bosses.json`): the
     humanoid skeleton at a boss's size, parts from the big pools, attacks from the shared boss attack library and more
     strengths. Only a sea monster a humanoid cannot carry gets a skeleton of its own, and then joins the library.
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
- **Controller first, on PC:** a PS4 or Xbox pad plays everything with Shadow of War's layout and prompts for the pad in
  use; keyboard and mouse as Shadow of War's PC keys. No phone (Aleix, 2026-12-08; the touch code stays, switched off).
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

## Quality before breadth (standing rule, 2026-12-08)

Aleix, 2026-12-08, after the first day of passes: the work went wide before it was good (four rings, warchiefs and
sieges while the reviewer graded feel, look and camera Fails and the hero was drawn as legs). So:

- **Feel, look, camera and beating the bar come first.** These are the foundation rows of `finish-line.md` (4, 11, 12
  and 21). Until all four are Met, breadth is frozen: no new rings, islands, bosses, captain ranks, nemesis events,
  progression or gear. A pass takes a foundation row, an open note of Aleix's, or a bug players hit.
  `tools/finish-line.cjs` prints the freeze and the next pass under "## Next pass"; follow it.
- **The bar.** The Open World's combat was built fresh so that it comes out better than the old one; it must prove it.
  The fresh reviewer gets an Open World fight and a Story fight unlabelled, side by side, and picks the better one with
  Shadow of War in mind (`reviewer.md`). Row 21 is Met when the Open World wins in two reviews running. The old combat
  is the bar to beat, never code to copy (decision 1 stands).
- **The library's bar.** A part, prop or biome joins the library only when a frame of it in the game, next to the best
  models, looks finished. The generator multiplies whatever is in the library, slab tents included.
- **Screenshots for Aleix.** A release that carries foundation work puts a before and after contact sheet in
  `docs/open-world/shots/` (`<version>-before.jpg`, `<version>-after.jpg`, from the release's page run), shown in its
  PR description. Screenshots, not video (Aleix).
- **One pass at a time.** A pass does not start while another Open World pass's PR is open: finish, merge or close it
  first. At most one release a day, unless it fixes a bug players hit.

## Shadow of War parity (standing rule, 2026-12-08)

Aleix, 2026-12-08: "the goal is to make this game as close to Shadow of War with a One Piece style and world", and
"not standalone bosses, each future island and stuff gets built procedurally, we can have a massive library of
clothing, armor, weapons, attacks, enemy sizes models, abilities, and bosses just grab some to be a cool new boss,
without needing to write a new one". So:

- **Before designing any system, check how Shadow of War does it and follow that** unless `VISION.md` says otherwise.
  Mechanics only: no names, characters, art or story.
- **Nothing is standalone.** A boss, a captain, an island or a piece of loot is drawn from the shared library (parts,
  weapons and their movesets, attacks, abilities, traits, strengths and weaknesses, body sizes) by seed and recipe. A
  new boss is a new draw with a bigger size and more abilities, never new code. A big creature gets a skeleton of its
  own only where a humanoid cannot carry it (decision 6), and then joins the library too.

How each Shadow of War system maps here (the audit of 2026-12-08; a gap is work for the milestone named):

| Shadow of War | Here | Gap, milestone |
|---|---|---|
| Freeflow melee: strike, counter, dodge and vault, stun and flurry, executions, Might, ground execution | Built (goal 2), the bench's parity check | Per-device test, feel (3) |
| Ranged and focus: a bow with slowed time, headshots, detonating fires and barrels | Not built | The pirate's pistol with slowed aim (3) |
| Skill tree: each skill unlocks a move, and each move has upgrades of which one is chosen | Three trees of nodes | Upgrade choices on each skill (3) |
| Gear: rarities, perks, sets with set bonuses, gems, legendary gear from captains | Rarities, perks, legendary captain weapons | Sets and gems (3) |
| The Nemesis army: captains with strengths, weaknesses, fears and immunities, who remember, cheat death and come back scarred | Strengths, weaknesses, memory, scars | Fears and immunities as power kinds, a cheated death showing a changed look (3, 4) |
| Hierarchy: captains, warchiefs with bodyguards, an overlord per region in his fortress | Captains, drawn warchiefs (2 or 3 a ring) with bodyguards, a drawn overlord per ring | Promotion of captains into warchief seats (4) |
| Promotions: killing the player, succession, duels and feuds between captains, ambushes on the player, betrayal | Killing the player, succession, ambushes by patrols | Duels and feuds while the player is away, a captain's ambush, a follower's betrayal (4) |
| Followers: dominated captains fight beside the player, as bodyguards, hold garrisons, can betray | Recruits fight, man the ship, hold an island | Bodyguard summons, betrayal (4) |
| Fortress sieges: break the warchiefs, siege the overlord's fortress, assign an overlord of your own | Captain forts; warchiefs ward the overlord until they fall; ring bosses gate rings | The ring boss is the overlord fought after his warchiefs and a siege; the player names a follower overlord (5) |
| Region bosses are overlords and warchiefs drawn from the system, few authored bosses | Two authored captains (Skarn, Vorga) | Every ring boss a draw from the library with a boss size and more abilities (5) |
| Mounts and big beasts | Not built | Sea beasts and island beasts to ride, later (after 8) |
| Traversal: climbing and vaulting everywhere | Vault over foes | Climbing and ledges (3) |
| Collectibles and missions on the map | Chests, landmarks, patrols, islands to find | Enough per island (9) |

The bounty and the ship are the One Piece world's own and stay.

## Milestones, in order

Each is a run of passes, not a single pass. A later milestone can start while an earlier one is still being polished;
the order is the default when nothing else ranks higher. While breadth is frozen ("Quality before breadth"), only
milestones 2 and 3's feel, look and camera work goes ahead; the rest waits.

1. **The measuring kit.** `tools/bench/ow-ten.cjs`: the first ten minutes of a new game, played by the test bot from
   the title (headless, seeded, a few minutes), writing JSON and a contact sheet of frames and short clips: time to the
   first fight, the longest stretch with nothing to do, fights won and lost, deaths, the camera's worst blocked moment,
   console errors, load times, and frame times on the laptop when it is reachable. `tools/finish-line.cjs` runs every
   automated check in `finish-line.md` and prints the table. The fresh reviewer's brief lives in
   `docs/open-world/reviewer.md`.
2. **The first ten minutes are good.** Firstlight Isle, the first crowd, the first captain and the first sail: what a
   friend sees first, brought to the bar before anything wide.
3. **Combat and foes at the bar.** The full Shadow of War kit on keyboard alone, keyboard and mouse, and controller;
   every attack signed; foes that fight in ways of their own; captains with strengths, weaknesses, fears, immunities
   and memory; the pistol with slowed aim; skills with chosen upgrades; gear sets and gems; climbing.
4. **The nemesis and the crew.** Captains rise, fall, get promoted and come back (cheating death, scarred); duels,
   feuds, ambushes and betrayal; warchiefs with bodyguards; recruited captains fight, guard, man the ship and hold an
   island; the bounty sends hunters and rival crews.
5. **Four rings and their overlords.** The Deep's and a fourth ring; 50+ islands; each ring's boss is its overlord,
   drawn from the library like any captain (a boss size, more abilities, a fortress and warchiefs), fought after a
   siege; the long tail past the last ring. First pass done (pass 3 in `progress.md`): four rings, 54 islands, the
   four overlords drawn from the library with an entrance, the long tail with bosses rising in it. Pass 7: warchiefs
   drawn per ring, bodyguards, and the overlord warded until his warchiefs fall. Naming a follower overlord is next.
6. **Music and the light story.** A song per ring and per boss with crossfades; short, skippable entrances.
7. **Controller first.** PS4 and Xbox pads with Shadow of War's layout, button prompts and menus for the pad in use,
   rumble; keyboard and mouse as Shadow of War's PC keys. (Was the phone, dropped 2026-12-08.)
8. **The whole game at the bar.** Every row of `finish-line.md` Met. Then the bar rises.

## How each pass is chosen

A pass is one focused change, about one to four hours, that ends live. Before a pass starts:

1. **Measure.** Run `ow-ten.cjs` and `finish-line.cjs` (cheap, no browser) on the current main. The page run and the
   fresh reviewer come once per release, not per pass, and only in the cloud container (`AGENTS.md`, Bench budget).
   Check `gh pr list` first: if another Open World pass's PR is open, finish, merge or close it before starting.
2. **List the problems** from three sources, newest first: Aleix's playtest notes (`playtest-log.md`), the rows that
   are not Met, and the reviewer's findings.
3. **Rank them.** Take the row `finish-line.cjs` names under "## Next pass": Aleix's open notes first, then, while
   breadth is frozen, the foundation rows. Within a row, by how much of the first ten minutes a problem spoils, then
   cost. A weak foundation is fixed or rebuilt before anything is built on it.
4. **Write the reason** in `progress.md` before starting: "Pass N: <problem>, because <evidence>; follows Shadow of
   War's <system> (its row in the parity map, and how that game does it); done when <check>". A pass that departs from
   Shadow of War says why (the vision's words, or the One Piece world).
5. **Do it, check it, release it** (`AGENTS.md`, Release; at most one release a day unless it fixes a bug players hit),
   and update the preview link. "Published" means live and reachable, not merged. A release with foundation work puts
   its before and after contact sheets in its PR.
6. **Record:** the numbers before and after, the rows it moved, and any note it closed.

One pass at a time ("Quality before breadth").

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

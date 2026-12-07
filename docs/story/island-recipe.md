# How to build an island

PLAN S5's recipe (pass 365), distilled from what built Corvel (passes 300-364). It says **how** to build an island,
never **what**: "future islands can be bigger, smaller, different shapes, each one will have its own unique things,
not just a reskin" (Aleix). VISION and PLAN win over this file. Every rule carries its reason and its check; a rule
that stops changing what a pass does gets cut.

An island is one pass per step below unless a step is small. Each step lands proven before the next starts. Steps 8
(music) and the boss's model (S4b) are passes of their own.

## 1. The sheet: boss render, style board, map, foe kit

- **Start from the boss as the game draws it now**, never the old simple sheets (removed in pass 373,
  `docs/clean-slate.md`). Why: "the bosses underwent a rework, and they don't look like the older simpler models
  anymore" (Aleix, 2026-12-05). Check: `BOSS=<id> ENEMY=<id> node tools/browser-lock.cjs run <n> -- node tools/scorecard-frames.cjs
  docs/islands/<island>/boss fights windup` and `node tools/model-lab-shot.cjs <modelId> <out.png>` are in the island's
  folder, and the palette, shapes, foes and arena are drawn from them. If the boss has no reworked model yet, S4b's model
  comes first.
- **One hook the island is built around**, from the boss's own idea (Mosshorn: the boss learns you all the way down).
  Why: a level designed apart from its boss reads as a reskin. Check: `sheet.md` opens with the hook in two sentences.
- **Names what it does that no island before it did:** a way to move, a foe idea, a place shape, a miniboss trick
  (PLAN S5), and differs from every built island in direction (across, up, down, out to sea), light, size and outline,
  how its fights start, its ground. Check: a "New here" list and a "Not <island>" line each; a fresh reader given every
  earlier island's frames fails it if it reads as a reskin.
- **It grows:** more fights and foes than the island before it (or the tier before it). The game is linear: one road,
  no loops or shortcuts back ("it just confuses, this is now a linear game"). Check: the sheet's numbers beside the
  last island's; the map shows one road.
- **Files:** `docs/islands/<id>/sheet.md`, `style-board.jpg` (a fight at the game camera, palette, silhouettes) and
  `map.jpg` (route top-down and side view), from `tools/island-boards/` (`board.py` in Blender, `compose.py`). The
  boards draw stand-ins (`lib.py`); the boss's stand-in must match the step's render, not memory.
- **Critique before build:** one fresh critic gets every built island's sheet and the new one (prompt below); the
  sheet is revised on its finds and shown to the loop in the report. Why: pass 322's sheets got their real look (not
  cute, every special foe 2.3 m+) only on the critic's review.

**Tier 2 slots in here.** Mosshorn and Hook Rock have step 1 from pass 322 (before the 2026-12-05 rules); Hushfall has
none and starts at the top. Before their block-out, each sheet takes this delta:
- **Hook Rock leans on Bertil's old look:** its board's stand-in wears a navy greatcoat and the palette is set against
  "warders' navy", but pass 358's model wears a slate coat, a rust apron and a fur hump. Re-render him, then re-check
  the palette and the warders against him.
- **Mosshorn's** Hunger stand-in follows pass 288's rework in words, but it is still a stand-in: re-render and compare.
- **Neither has a mover** (a foe whose threat is its movement: fast, side to side) nor notes a second miniboss; their
  foe kits predate "foes hold their ground". Fit each kit to step 3.
- Mosshorn plans three checkpoints: fit to step 6 or write a `Call:`.

## 2. The block-out

- **Whole and walkable, landing to boss, before any model or dressing.** Why: Corvel's rebuild (pass 310) laid the
  whole island first, and every later pass placed into it. Build it as Corvel is built: the level in
  `js/levels/<id>.js`, its foes in `js/levels/<id>-foes.js` keyed by spot ids, a fight-spot table (spot, at, y, clear
  radius, place, foes) in `docs/story/<id>-progress.md`. Check: `node tools/corvel-plan.cjs <id>` draws the plan.
- **Organic, sized for a fight:** places at their own angles, a winding way, no bare symmetric box or circle, ways
  wide enough for the camera (Corvel: 14-20 m; note 15 "most of the streets are too small"). Check: a judge on the
  plan (prompt below).
- **Foes are the roadblocks, the way reads from the place,** each zone with a lit `way`, no gate, no giant arrow.
  Check: the island added to `tests/way-finding.cjs`.
- **Walks short or with something on them** ("the walks are too long"). Check: `fresh-play`'s `quiet` seconds.
- **Load stays cheap.** Level code runs in every simulation a test builds (pass 309: Corvel's house fitting was 80%
  of each, the node group 2.3 -> 1.1 min). Check: time a headless `engineContext()` build with the level, before and
  after, logged in the progress doc; no more than Corvel's on the same machine. No test held this for Corvel: the
  block-out pass adds one.
- **Make the tools see the island.** `camera-walk`, `glitch-sweep`, `story-curve` and `fresh-play` read any level
  from its data (pass 366, below). The rest (`player-contrast-check`, `foe-fade-frames`, `scene-glide`,
  `corvel-frames`, `isle-fps`, `flash-meter`) still carry Corvel's or Gull Rock's ways and places in tables. Check:
  each runs with `--level=<id>` (or reads the spots from the level, as `brightness-check` does) in this pass, not
  when a later step needs it.

### The level tools: how to run them (pass 366)

They take `--level=<id>` (or `--level <id>`) and read everything from `js/levels/<file>.js` through
`tools/level-way.cjs`: the fights (`gated`, in order), checkpoints, scenes, helm and boss (`story.boss`). Nothing
in a tool names an island. Two optional fields, both validated at load:
- `walk: [[x, z], ...]` or `[x, z, floor y]` on the level: the way across, as a player walks it. Without it, the
  way is the start, then each fight's way in and its first foe's post, then the helm. Add one when that misses a
  stair, a corner or a loop worth walking (Corvel walks each stair down and back up).
- `approach: [x, z, facing]` on a zone: where `camera-walk --fight` and `glitch-sweep fights` put the player. Without
  it, 12 m from its first foe toward the way out of the fight before, facing him. Give one where that point lands
  somewhere wrong (Brann's: on the gangway, not the pier).
- `ground: { room, from, gap, way }` on a zone: the arena `glitch-sweep roam --zone=<zone>` walks for real, rail by
  rail and corner by corner (Brann's deck). Give one to every boss arena.

Browsers through `node tools/browser-lock.cjs run <pass> -- <cmd>` (or `remote-test --pull docs/scorecard/now <cmd>`):
- `node tools/camera-walk.cjs --level=<id> [--phone] [--fight=<zone> --secs=25] [--at=<step>,... --tag=before]`:
  walks the way with the game's own camera; exit 1 on a hidden player, a near-plane cut, a snap. Frames
  `docs/scorecard/now/camwalk-<id>-*.jpg`; `--fight` checks the camera keeps player and foes readable in one fight.
- `node tools/glitch-sweep.cjs [walk] [zfight] [fights] --level=<id>`: camera inside geometry along the way
  (each fight's way in, or `walk` on a level without fights), z-fighting, figures pressed into each other in each
  fight (the boss's entrance, a boss a scene casts, left out). Exit 1 over `BARS`; `.scratch/glitch-sweep.json`.
  `--zone=<zone>` (its level found from the data) fights only that zone, entrance included; with `roam` and a
  `ground`, the player walks its arena: falls, rails, posts, air under the feet, stuck.
- `node tools/fresh-play.cjs --level=<id>`: a draft of the island from its start, walked (A* on its floor) and
  fought by the test bot to its boss's fall and the result: stuck, falls, fight sizes, quiet stretches, a forced death
  at the first checkpoint, text overlaps, console. Frames `fresh-*.jpg` and `fresh-play.txt` in `OUT` (default
  `docs/scorecard/now`). With no `--level`: the new save, Gull Rock's tutorial, Set sail, Corvel.

Node only (no browser):
- `CLIMB=1 node tools/story-curve.cjs 8 --level=<id>`: every fight in order, then the boss, with the new player's
  bot: health each fight takes, the climb's checks, the boss's blows. Without `CLIMB`, the boss alone; `FOES=1` the
  foes alone. Several levels: `--level=gull-rock,corvel`.

## 3. Foes

- **Wildly different, each type with a combat of its own** that the player reads and answers, never the boss recipe
  of more health and attacks. Under freeflow (`docs/combat-freeflow.md`): a few special types, tough, and a weaker
  crowd type of the island's own; how many kinds is the island's call (VISION). Why: VISION (2026-12-05, "really go wild"). Check: each mechanic in the island's
  `tests/foe-mechanics.cjs` part, its movement in the foe behaviour data (how it moves, closes in, flanks, leaps,
  hides, swarms; PLAN S5) rather than in engine code, and its stills from `tools/foe-kit-frames.cjs` at the game camera, the tell, the
  answer and the outcome as separate rows (Cut 331: one strip read both ways).
- **How a foe moves is data** (pass 374, `js/foe-moves.js`; its header has every field): a def opts into blocks under
  `moves`, checked by `js/validate.js`; no engine code names a foe. Pick per type, mix freely:
  - `approach`: `walk` (default), `stalk { speed, burst }` (creeps, then rushes), `dart { speed, time, rest, side }`
    (bursts in a zig-zag: the mover), `sidestep { speed }` (a crab: only sideways, squares up to strike), `circle
    { speed, flip }` (orbits), `still` (never a step: give its attacks `lunge: 0`);
  - `pounce { min, max, chance, rest }`: springs across the gap and strikes as it lands;
  - `flank { at, weight }`: works round to the player's side (`at: PI / 2`) or back (`PI`);
  - `pack { weight }`: its own kind spread evenly round the player (two take opposite sides);
  - `hide { as, near, rise }`: `buried` (unseen, untouchable, bursts up: mud bursters) or `still` (part of the place,
    no alert stirs it: a Capman, praying monks) until the player is within `near` m or strikes it.
  No block steps a foe outward from the player (note 12). Example: `moves: { approach: { style: 'dart', speed: 9,
  time: 0.25, rest: [0.35, 0.8], side: 0.85 }, flank: { at: Math.PI / 2, weight: 0.6 } }`. Corvel's Powder Monkey (pass 386, `js/data/corvel-officers.js`) is these numbers with a front guard: its film is `docs/story/foes/foe-powderMonkey.mp4`.
  Check: try the blocks on their lab foes first (`labDart` .. `labPack` in `js/data/test-enemies.js`, Practice's
  "Duel: Lab: ..."), `node tests/foe-moves.cjs`, and film yours with `node tools/foe-moves-frames.cjs <out> <block>`
  (clip and strip per block; the lab's are in `docs/foe-moves/`). Not data yet, so a new field (rule 1) when an island needs it: climbing walls and
  dropping (Hook Rock's Bolter), riots (foes fighting each other), two-body foes (the Chain Gang), noise waking
  (Hushfall), a buried foe that travels under the floor (the Kindling Tree's `burrow` is an attack's, not a walk).
- **At least one mover:** a foe whose threat is its movement, not its health ("crazy movement, fast, side to side").
  Check: named in the sheet; its frames show it.
- **Foes hold their ground** with attacks, blocks and parries, never by stepping just out of reach (note 12). Check:
  a scripted fight per type: no back-off out of reach more than once per 10 s (a ranged foe keeping its distance and
  a dash on its tell excepted).
- **Timings** (`docs/combat-freeflow.md "Kept from the Souls rework"`): a quick attack's wind-up short but always readable, a heavy one clearly
  longer, a breather after each, tuned by play. Nothing hurts
  unseen. Each mark over a foe is explained where it first shows, or cut (note 6).
- **Fight sizes:** the island's call under freeflow: crowds around a few specials, sized by the place and the fight
  (the old "1 or 2 at once" rule is gone, 2026-12-05). Each foe stands where the place explains it and hides no other in a scene shot (note 7). Check: `fresh-play`'s fight sizes; a frame per shot.
- **Foes notice as people would** (Aleix's note 5, 2026-12-05 night): every foe sees ahead and hears a run, a fight's
  blows and a friend's cry (the Story default, `CONFIG.noise.story`; an island's own `noise` replaces it); none waits
  idle while a friend is hit nearby, none appears out of nothing in view. Check: `node tools/foe-sense.cjs <id>` (late,
  idle, popped), driven to none; each event names the foe and where.
- **The weapon check** on every new foe: grip, angle through the swing, the hit where the weapon is. Check:
  `node tools/weapon-probe.cjs <id>` and `tools/weapon-sheet.cjs`; `tools/door-probe.cjs <id>` for reach into the player.
- **The model:** Blender from the closest finished figure; built with
  `blender -b --factory-startup -P tools/blender/run_asset.py -- <stem> --export`, packed by
  `node tools/pack-baked.cjs <stem>` (registered in its `FILES` and in `GAME_FILES`), with a `tests/<stem>-mesh.cjs`
  of its invariants and triangle budget. Why: pass 337's Brute broke CI over its budget.

## 4. The miniboss (one, some islands two)

- **Its own idea, not a big foe** (Aleix liked Odo's boosting: "keep exploring new ideas"), placed mid-level with a set
  piece where the place calls for one. Check: `LEVEL=<id> CLIMB=1 node tools/story-curve.cjs`: its toll sits between
  the foes' and the boss's, and no fight is a pushover next to the boss (pass 349 found two duels at 8-12%).

## 5. The boss arena, sized to the boss

- **As big as the boss and its fight call for**, from a cramped room to a volcano; no two arenas the same size.
  Check: the plan shows its size beside the other islands'.
- **The boss reads big:** clearly towering over the player at the game camera, hitboxes and reach scaled with him.
- **Story tunes with multipliers, never the boss's stats** (Rush shares them). Check: `tools/rush-curve.cjs bosses`
  unchanged after any boss change (pass 353's size moved Rush 47/48 -> 44/48); `story-curve`: early bosses take a few tries, later ones more.
- **The camera fits the arena:** `camera-walk --fight=<zone>` keeps boss and player on screen; `glitch-sweep fights`
  clean; rails and props carry camera boxes at their drawn height (pass 343's rope rail).

## 6. Checkpoints

- **Lanterns** (VISION, `docs/combat-freeflow.md`): always one right before the boss, the rest where a death would
  cost too much walking (usually one mid-level, more on a big island); lit on its own once its foes are beaten and you walk up to it (pass 458: no key), the only full refill (no heals);
  foes before it stay dead, foes after it return. Why: VISION. Check: `tests/story-checkpoints.cjs`; `fresh-play`'s `respawn`. If a
  death costs a walk long enough to feel like a chore (pass 338 found one), shorten the stretch first.
- **Each lantern on the way** (note 6, 2026-12-05 night: "easy to miss and sometimes on weird places"): beside the line
  every player walks between two fights, at a place that explains a lamp (a camp, a gate, a shrine, a landing), its glow
  seen from the approach. Check: `fresh-play --pass-by` (part of `tools/foe-sense.cjs`) lights every lantern without
  walking to one; a missed one is listed with where the walk came closest.

## 7. Camera shots and glides

- **The camera turns itself** on the keyboard alone (the mouse or a right stick may turn it, then it eases back;
  `docs/combat-freeflow.md` Inputs): behind where the player runs, straight when he runs
  sideways, facing the way on within 2 s of a cleared fight, no shake. The kit does this; an island adds nothing that
  needs a key. Check: `camera-walk --level=<id>`: hidden, cut, jump and stair counts at or under Corvel's.
- **Every shot glides out from the player and back to him, no cut,** short and skippable, ending facing the goal.
  Check: `tools/scene-glide.cjs` on the island's scenes; camera proof is a video, not stills (Aleix).
- **Tight places keep player and foes in view.** Check: `foe-fade-frames` setups in the island's tightest fights.

## 8. Music (its own pass)

Not the island's pass (Aleix: "don't overload one subagent with the entire island"). Once the island lands, the loop
starts `Track: Music`. Check: `node tests/music-islands.cjs` fails until it does.

## 9. Fresh-play and the judges

**PLAN S4's check, per island:** `fresh-play` start to finish, keyboard, mouse, pad and touch, console clean; the weapon check on
every foe and the boss; nothing blown to white (`brightness-check`); no flicker, z-fighting or camera cut
(`glitch-sweep zfight`, `camera-walk`); player contrast 25+ (`player-contrast-check`); flashes under 3 Hz
(`flash-meter`); `story-curve` in band; 60 fps on Normal on the laptop (`remote-test node tools/isle-fps.cjs`). No popup.
Then one fresh reader on the whole island, then a push to Aleix's phone to play it (he never gates).

**Judges:** scripts first, judges only on what a script can't measure. Run them through `tools/judge-round.cjs`
(`start` freezes the bar, three fresh judges, 2 of 3, a BLOCKING gap fails; `recheck` with one judge on the named gaps
only, twice at most, then ship and log the rest in `BACKLOG.md`). Stills judge only what stills can (size, contrast, a
figure against its arena); feel is Aleix's; camera is on video. A judge fails only what a player notices at the game
camera. Before and after: same framing, blind, shuffled. Prompts that worked:

- Sheet critic: "These are the sheets of every built island, then a new one. Name what in the new one a player would
  call a reskin of an earlier island, and what in it nobody would remember a day later."
- Plan: "From this top-down plan: does any place read as a bare symmetric box, or a row of the same rooms? Does the
  way wind?"
- A foe's mechanic, per row of tell, answer, outcome: "From these frames at the game camera, what must the player do,
  and when?" Passes when the judge names the answer.
- Boss and arena: "Does the boss read against this arena, and is it the look in the style board?"
- Fresh reader: `node tools/clip-sheet.cjs <clip.mp4> --look docs/islands/<id>/style-board.jpg`, asked "what would a
  player complain about, against this look?" (with the look, readers named 3 of Aleix's notes each; without, 1).

## 10. The fail list: what cost Corvel's passes most

- **Model tweaks plateau at 5/10.** No second look pass on a boss got past 5 (Warden, Ostrey, Bertil, Agathe); Brann
  took 8 passes. What moved scores was light, value and framing (342: a front light and eye glow, 6/6/6; 355: mask,
  palette and a shot on the face). Rule: one model pass, then light and framing, then cut. A judge's 5 isn't Aleix's
  verdict ("I really like Berthil!" at 5/10).
- **Stale tests.** A look, scale, colour or tuning change broke tests reading old values (303, 320, 333, 337's
  budget, 359's player's blue): 13 of the 19 "Fix red CI" commits since 2026-12-04. Rule: before pushing, run every test that names what
  you changed (`grep -l <id> tests/`) and its mesh test.
- **Flaky CI timing.** `reconnect-browser` timed out on five releases, until pass 352 found two pages sharing one GPU
  process. Rule: one browser per player; a time limit about 1.5x the test's real CI time.
- **Load time with no test** (step 2): pass 309 found an 80% cost by chance.
- **Checks CI never runs regress unseen.** `story-curve CLIMB` drifted until pass 349. Rule: a pass that touches foes
  or the boss runs it.
- **Judges' noise.** Votes flipped 3/3 to 0/3 on the same gaps (242, 243) and wobble a point (346, 349). Rule: a frozen
  bar; a move within one point is noise; recheck named gaps only; replace a flat judge rather than fix against it.
- **Camera and look break each other.** Camera work failed Corvel's tests twice (304, 310c). Rule: camera changes
  run `camera-walk` and the level's in-page tests together.
- **Corvel-only tools.** Each tool's table was extended late, one pass at a time. Rule: step 2 does them all.

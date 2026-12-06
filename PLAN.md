# Plan

The order of work under `VISION.md`, from Main's grillings with Aleix on 2026-12-03. The loop reads it every pass and doesn't edit it: cuts and finds go to `BACKLOG.md`.

## How the work runs (Aleix, 2026-12-03)

- **Three tracks side by side:** Boss Rush (R), Story (S) and Speed (P), each taking its own items in order. Passes
  run at once as many as make sense on separate files, sharing the browser slots; the Fedora laptop
  is open for testing. A track waits on another only where an item says so.
- **Usage stop** (Aleix, 2026-12-06: "This loop pauses at 95% usage, and then it only runs the passes I say, for
  example small fixes"): at 95% of the plan's usage the loop starts no pass of its own; only ones Aleix asks for.
- **Fast passes** ("cut the time to 1/10th"; "there was a lot of bloat"): a pass is as short as its work allows. One test and one frame while working; judges,
  readers and 1x plays once per item, at its end, with the diff review; scripted plays at `ARENA_FAST`. Passes whose files don't overlap run at once, browsers over the PC's two slots and the laptop; a
  pass ships on its own checks and never waits on CI (a red CI goes first). Check: minutes per item met.
- **Tests stay short** (Aleix: "the game just gets stuck on long tests"): CI under 8 min,
  the node group under 60 s, any one check a pass runs under 2 min, waits on CI or a lock count. A
  check over its budget is cut down in the pass that sees it; each coach run names the slowest, the next free slot
  shortens one. Browser checks fast: one warm browser per pass, frames batched, the laptop holding all it can.
- **Nothing waits on Aleix:** "if I find something I will tell you". Taste picks are the judges', each with a
  `Call:` line; what he finds when he plays comes in first in line. The level-1 gate is open (2026-12-05: "WE ARE
  READY TO START WORKING ON THE OTHER LEVELS"); his notes' shared fixes land in the kit every island uses.
- **A more organic world** ("a bit more organic world", yet "some squared things are fine, like a normal town"):
  any outline at any angle; the way across an island winds; props break up square places; each boss's arena sized to it ("don't be afraid to have larger arenas for
  the bosses, or smaller"), the camera fitted. Check: no top-down map shows a bare symmetric box or circle; arena sizes vary.
- **Weapons behave** (Aleix): a weapon check on every new or changed figure at the game
  camera: grip, swing angle, the hit where the weapon is.
- **The story is a starting point** ("allow it to deviate"), its island list a draft (VISION).
- **No stop point:** a track out of items tells Main, which runs the review at once; the next pass takes the plan it writes.
- **Judges** ("refine the judges"; still-frame judges passed a game Aleix quit after 10 s):
  - Feel and look in play are Aleix's, on a few screenshots that show exactly what changed, one moment before and
    after, same framing (2026-12-04: "The clips are pretty useless honestly, I prefer a small number of screenshots
    showing what changed 100%"), except the camera: "visual proof, videos". He vetoes as he plays. Stills judges judge only what stills can:
    text size and contrast, a boss or foe reading against its arena, a figure beside a reference.
  - A judge fails only what a player would notice at the game's camera (Aleix: "maybe they are too strict for the
    wrong things which don't end up mattering anyways"): side strips, close-ups and the model lab never fail a step.
  - A check or pick a judge decides gets three fresh judges in one message, 2 of 3; a fail names the gap and its fix,
    the same pass fixes them, one fresh judge re-checks only those, twice at most, then it ships and the rest goes to
    `BACKLOG.md` ("the whole redo of the pass is what the judges are adding"). A block-out or one attack first.
  - Once per finished item, one fresh reader names the worst thing in the whole level or run (five additions that
    each passed their own check made Swarm worse).
  - A full panel each review (Main): 19 fixed frames (`docs/scorecard/panel/2026-12-04.md`) beside **The Wind Waker HD, Hi-Fi Rush, Zenless Zone Zero and Genshin Impact**
    (never One Piece's own games), asked "which would you rather play?".

## Now

Done: P, P1, S1-S3, S4a, S4c, S7, R1-R4, Auto-lit lanterns, Music all islands+bosses (v7.316.0).
**BUG (first): Invisible enemy hitboxes blocking walk** (Aleix, 2026-12-06: "On some levels, the enemies leave behind
hidden hitboxes that don't let the player walk"): audit every Story level's enemy death/corpse/cleanup/barricade
colliders, fix root cause, and keep a permanent fail-before/pass-after test.
**First: Shadow of War combat & camera pass + Out-of-combat regen** (Aleix, 2026-12-06: "I want you to do another full
combat and camera pass, getting closer to Middle Earth Shadow of War. You have full control over what stays and what
drops. Remember, some established systems might be wrong, and reworking them is fine." + "natural health regeneration
for the player after a while outside combat"): rework any combat/camera system fighting Shadow of War feel and add
natural health regen after a while out of combat. Check: blind parity judge + `camera-walk.cjs` + out-of-combat regen
in-page test + `story-curve`/`rush-curve` clean across built levels and Rush.
**Starspire balance & lingering light beams** (Aleix, 2026-12-06: "The level starspire is extremely hard, make the light
beams give that effect to the enemies for a short while after it is gone"): keep Starspire's light-beam effect active on
foes briefly after the beam leaves, and retune Starspire so it is challenging but fair. Check: in-page beam-linger test
+ `story-curve.cjs --level=starspire` + `fresh-play.cjs --level=starspire`.
**Then every island fully built** (Aleix, 2026-12-05: "We need all islands fully built by tomorrow"): all of S5
at once as far as files and machines allow: places, foes, boss model (S4b), music, scenes, door.

### Story track

**S4. The Captain's island, built to the bar.** Released as "Corvel, finished" (v7.307.0); now rebuilt on
freeflow (`docs/combat-freeflow.md`, its order), which replaces the old combat notes (2026-12-04 notes 11-13, 15:
their goals carry over: combat feel, crowds, a camera that keeps player and foes in view in tight streets). Aleix's
third play's open notes too (`docs/story/aleix-play-2026-12-05.md`). Rush gets the same, its balance held
(`tools/rush-curve.cjs`). Check:
- the tutorial and Corvel played start to finish on keyboard alone, mouse, pad and touch, console clean, frames; the
  weapon check on him and every foe; no white blowout, flicker, z-fighting or camera cut (`tools/camera-walk.cjs`);
- a fresh new-player reader finishes the tutorial unhelped and then zips, counters blue, dodges red and lands a
  takedown unprompted in Corvel's first crowd;
- `tools/story-curve.cjs` in band: the Captain's stats untouched, a new player wins in a few tries, the climb smooth; no
  flasks, lanterns before the boss and mid-level; 60 fps on Normal on the laptop;
- then the popup on Aleix's PC that stays until he closes it ("Corvel is ready: freeflow"), raised outside the app's
  sandbox by a one-off scheduled task (as `../rl-maps/tools/install_shortcut.ps1`), and a push to his phone.

**S4p. Polish, never idle** (Aleix, 2026-12-05: "a lot to optimize and polish, a lot of menus, transitions, game
encounters, and the island itself ... Don't let it stop working."): after S4's popup, free slots polish the island,
its encounters, transitions, then menus (speed on P1), worst first by a fresh reader, each fix with its check.

**S4b. The other 13 bosses' new models** (9 to go; each before its island), past the old simple sheet (Aleix, 2026-12-05: "the bosses underwent a rework"), in Blender, through every
attack, the weapon check, big; its attacks show its island, a moveset of its own (no re-skin rule, 2026-12-05); bot numbers refit; Rush takes each.

**S5. The other 13 islands** (now). Recipe: `docs/story/island-recipe.md`: how to build, never what ("bigger, smaller,
different shapes ... not just a reskin"); slate cleaned, tools island-wide, and foe behaviour data-driven (done: 365,
366, 374). Build islands fast, as many at once as don't overlap, tier 2 first, each built around its boss's reworked
model. Each island's plan, before building, names its one big idea, changing how it plays, not looks (Aleix, 2026-12-05):
Mosshorn a chase, the stag hunting you and learning; Hook Rock a riot to turn on both sides;
Hushfall a silence where noise draws foes. No two islands share it. A fresh reader given every earlier island's frames fails it if it reads as a reskin or the idea doesn't change play. Its foes each fight their own
way; personalized 1-per-level + 1-per-boss music lands with it (VISION, enforced by `tests/music-islands.cjs`); through
S4's check; then a push to Aleix's phone (he never gates). Boss tries rise island by island.

**S6. Story's abilities:** 2 or 3, permanent, each won from a boss. Check: `story-curve` with and without.

### Boss Rush track

**R5a. An arena at sea for every boss, now** (the panel, 5 of 5: Rush's dusk ruins are the game's worst
frames). Until a boss's island lands, every Rush and Practice
fight is on one interim arena in the picked look, darkened as Aleix asked (2026-12-04, VISION "Bright"): a deck or a
wharf from S3's kit, not a box, sized for the biggest boss. Check: `node tools/scorecard-frames.cjs` fights for three
bosses there; three judges, 2 of 3, on "does the boss read against this arena, and is it the look in look.jpg";
`rush-curve` unchanged; a fight alone and online (two browsers).

**R5. The world reaches Rush.** As S4, S4b and S5 ship, Rush gets each boss's new model and its island arena,
mechanics included, alone and online; Gemini's arena; the lobby on your ship's deck (S2b). Check per boss: a Rush
fight in its arena alone and online, frames, the weapon check.

**R6. The playtest, then the freeze** (after the last new boss reaches Rush). Fresh readers play 3 Rush runs as a skilled
player and 2 as a newcomer; a second round fixes what they show.

### Speed track

**P1. Fast, smooth, locked** (done, v7.311.0; kept on every release). Measured on the Fedora laptop (`remote-test`),
logged in `docs/speed.md`: every load under 3 s, no frame over 25 ms across menus/Story/Rush, 60 fps held (1% lows
57+) on Normal at 100% scale.

## Balance targets (Aleix, 2026-11-21)

- **Rush median fight reached:** a new player 4-6; skilled with no good kit 12-15; skilled with two or more
  legendaries 25-30, under 5% past 40. Difficulty depends only on how far the run has got, never on team size.
- **Fights:** a boss 45-90 s, a pair under 2 min. A full-health player falls to 3-4 clean boss hits early, 2 late.
- **Attacking pays:** a counter about 2-3x a light hit; counters and Finishing Blows about a third of a skilled
  player's damage. Rarities: a common +10-15% felt over a fight, a rare noticed every fight, a legendary takes over the
  fight when it fires. Card odds 3% legendary; crates 70/25/5; starter set 6/4/2.
- **Windows stay** (dash 0.3 s, deflect about 0.35 s).

## Scorecard rows

What a 5 means (`SCORECARD.md`); judged as "Judges" says:
- **Boss:** a judge can't tell our boss frames from a reference game's on readability and spectacle.
- **Feel:** Aleix's, as he plays (anime action, sharp poses, weight on hits, counters landing clean); no judge scores it.
- **Look:** islands and pirates in Aleix's picked look, consistent across player, boss and island in one frame.
- **Levels:** a fresh reader plays a level and wants another go for the rank.
- **Speed:** P1's check met on the Fedora laptop: locked 60 fps, no stutter, fast loads, the whole game.
- **Crates:** a crate opening a judge would watch twice.
- **Menus:** the title, Story menu, loadout panel and lobby pass the design-audit rule book at desktop and phone
  width, and show the game as it is today.

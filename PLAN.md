# Plan

The order of work under `VISION.md`, from the director's grillings with Aleix on 2026-12-03. The loop reads it every pass and doesn't edit it: cuts and finds go to `BACKLOG.md`.

## How the work runs (Aleix, 2026-12-03)

- **Two tracks side by side:** Boss Rush (R) and Story (S), each taking its own items in order. Story runs up to four passes at once on
  separate files ("We can make it finish faster"), sharing the two browser slots; Rush one. A track waits on the other
  only where an item says so.
- **No usage limit:** "I will stop it when I want".
- **Fast passes** ("Passes take about 50 minutes ... cut the time to 1/10th"; then "I know some steps can't really be
  that faster, but there was a lot of bloat"): measured per item met, 136 min and $36 today (coach 249, passes
  226-243), toward a tenth. A pass is as short as its work allows (coach 249's floor: the model's own 17.5 min, a
  Blender build 15-20, a judged play at 1x 12). It proves its change with the one test and frame that cover it;
  judges, readers, clips and 1x plays run once per item, at its end, all at once with the diff review; checks no
  judge watches play at `ARENA_FAST`; nothing re-run unchanged; few large turns, no rereading. Check: minutes per item
  met over the last 10 items.
- **Nothing waits on Aleix but one gate:** "if I find something I will tell you". Taste picks are the judges' (below), each with a `Call:` line in the commit; what he finds when he plays
  comes in as bugs, first in line.
- **The one gate** ("after the first island is playable, I play it, and only then, after I give my opinion, it moves
  to different islands"): S5 waits for his opinion on the Captain's island (S4), the template the other 13 copy, with
  no time limit; everything else goes on.
- **The world changed** ("a bit less castle/souls and more pirate/one piece"): islands and pirates, the Souls
  gameplay without the Souls look (`VISION.md` "The world").
- **The look: Bright and Bold** (Aleix: "I am decided"): look C carried out to sea for the whole game and its
  presentation (`docs/style/board-1-boardc.jpg`; settings `tools/style-boards/directions.cjs` `boardc`).
- **A more organic world** ("a bit more organic world"; his notes on squares, rows and size in VISION's Levels): today
  rooms, land and Rush's arena are axis boxes in a line (`rect`, `halfX/halfZ`). The level kit takes any outline at
  any angle for floor, walls, rails, land and collision; the way across an island winds and turns; a square place may
  stay square, with streets off it at uneven places, unlike sides, props breaking it up. Each boss's arena is sized to
  it, from a cramped room to a huge crater ("don't be afraid to have larger arenas for the bosses, or smaller
  arenas"), the camera fitted to each. Corvel's draft, Gull Rock and later arenas use it, Rush's in R5. Check: no
  top-down map shows a bare symmetric box or circle, or a row of same-facing places; arena sizes vary.
- **AAA where it counts** (Aleix: "top tier production, AAA quality (not graphics, gameplay and mechanics wise)"): a
  check passes on how a fight, foe, boss or level plays and moves; the graphics stay simple (cel, baked light, cheap).
- **Weapons behave** ("Weapons play a big role for enemies, make them behave correctly"): every new or changed foe and boss gets a weapon check
  on a clip at the game's camera: the grip, the angle through the swing, the hit where the weapon is.
- **The loop's story is a starting point** ("if the loop thinks there are better ways, allow it to deviate"): the premise, the order, names and places change when the
  building shows something better, with a `Call:` line.
- **No stop point:** a track out of items runs `souls-weekly-review` at once; the next pass takes the plan it writes.
- **Balance is the loop's** (Aleix, 2026-11-20): every number is a starting point, changed with evidence in the commit.
- **Judges** ("refine the judges"; still-frame judges passed a game Aleix quit after 10 s):
  - Feel and look in play are judged on 10-15 s clips, never on stills; a taste pick on frames of each option.  - Stills judge only what stills can: text size and contrast, a boss or foe reading against its arena.
  - A judge fails only what a player would notice in play, at the game's camera (Aleix: "maybe they are too strict for
    the wrong things which don't end up mattering anyways"): side strips, close-ups and the model lab are for the
    builder, never a reason to fail (two mantles failed on side views alone).
  - A fail doesn't end the pass ("the whole redo of the pass is what the judges are adding"): each FAIL names the
    gap and its fix; the same pass fixes the named gaps and one fresh judge re-checks only those, twice at most, then
    it ships and what's left goes to `BACKLOG.md`. A new pass only for a rebuild. A block-out, turnaround or one
    attack is judged before the rest is built on it.
  - A check or pick a judge decides gets three fresh judges in one message, each ending `VERDICT: PASS` or
    `VERDICT: FAIL` (or naming its pick); it passes on 2 of 3. The clip or frames go in the report.  - Once per finished item, one fresh reader plays a whole level or run at phone size and names the worst thing in it: the
    whole, not the feature (five additions that each passed their own check made Swarm worse).
  - One full panel a week, by the reviewer, with new references: bright, bold cel-shaded action games (never One
    Piece's own games: its look is off limits), asking "which would you rather play?", not likeness.

## Now

Done: P, S1, S2, S2b, S3, S4a, S4c, R1-R4; S4 under way.

### Story track

**S4. The Captain's island, built to the bar.** First, the island sketched whole ("a coherent island
sketch first, and places the encounters in coherent places"): a top-down map and a fly-over of its shape, landmarks and
the way across it, each fight where it belongs. Then a playable draft ("a simpler working level with all the systems and layout in place, grayboxes,
and the color and style from the island"): the whole island end to end in greybox
shapes, in Corvel's colours and Bright and Bold: every fight and its mechanics, the ambush, the Captain's fight, checkpoints and flasks, the result, the ship at the dock. Once it follows "A more organic world", playable on the live game from Practice ("Corvel, draft"); a clip and how to reach it sent to him with a phone push. The build goes on over it,
every S4 pass keeping it playable; nothing waits on his reply, and what he says is fixed first. Then: Corvel as a harbour town (Aleix: "like pirate town from blox
fruits"): its burning streets kept, with docks, the sea and his ship burning in the harbour. His new model; the young
pirate's model (Rush's player too); his crew fitted to the island; his entrance and an ambush; fights combining S3's
mechanics; his arena out in the open ("better suited for an open space, maybe a dock, a market"), foes placed with
thought ("don't spam them randomly"); the result; your ship at the dock in place of doors (the helm, a chart of the islands in reach,
a short sailing scene). The old Story leaves the menu (old saves dropped, a changelog line). Check:
- played start to finish with keyboard and touch, console clean, frames and a clip; the weapon check on him and every
  foe;
- `tools/story-curve.cjs` refit: a new player beats the Captain in 2-4 tries, a skilled one in 1-2; foes down only the
  careless; 60 fps on Normal;
- three fresh judges and one reader on the clip;
- then a popup on Aleix's PC that stays until he closes it ("The Captain's island is ready to play"), raised outside the
  app's sandbox by a one-off scheduled task (as `..\rl-maps\tools\install_shortcut.ps1`),
  a push to his phone, and five names for the game on title frames sent with it; "awaiting Aleix: play the Captain's
  island and give his opinion (S5 waits on it)" in `STATE.md`. While S5 waits: S4b, S7, then S3's polish (ship
  decks and rigging join the kit).

**S4b. The other 13 bosses' new models** (while the gate waits), each from the sheet, in Blender, seen standing and
through every attack, the weapon check; its attacks show its island ("give each boss attacks that represent the island"):
each old attack re-skinned (look, name, effects; timings and hitboxes kept) where it can be, a new one where it can't
("try to just re-skin old attacks if possible"); its bot numbers refit. Rush takes each as it lands.

**S5. The other 13 islands** (after Aleix's opinion on S4; "I hope the next levels that get built are faster"). S4's
last pass writes `docs/story/island-recipe.md`: the steps, tools, judge prompts and fails that built Corvel, so no
island relearns them. Then two islands at once from it, in `STORY.md`'s order, each with one boss, sketched whole
first, built around its look, its foes each with a combat of their own ("unique enemies with unique combat", as the
Captain's crew: panic, trample, flee), each through S4's check (no popup); hours per island set against S4's. Boss
tries for a new player rise from 2-4 early to 3-6 late, a skilled one's from 1-2 to 2-3.

**S6. Story's abilities:** 2 or 3, hand-crafted and permanent, each won from a boss, placed where the order needs
them. Check: a clip each; `story-curve` with and without.

**S7. Friends in Story** from its menu, as the player's crew on one ship, through the lobby's simulation; nothing
changes when they join. Check: two browsers clear a level together; the server checks their claims.

### Boss Rush track

Rush is polished, then frozen: after R6, only bug fixes and the world reaching it (R5).

**R5. The world reaches Rush** (Aleix: "each boss with its own cool arena"; the pirate world). As S4, S4b and S5 ship,
Rush gets the young pirate, each boss's new model, and its island arena, mechanics included, alone and online;
Gemini's arena; the lobby on your ship's deck (S2b). Check per boss: a Rush fight in its arena alone and online (two
browsers), frames, the weapon check. Waits on S4.

**R6. The playtest, then the freeze** (after the last new boss reaches Rush). Fresh readers play 3 solo Rush runs as a
skilled player and 2 as a newcomer (the bots' runs beside them, `tools/rush-curve.cjs`); a second round fixes what they
show against the targets below. Also: land PR #15 (speed) when the Fedora laptop is back.

## Later, not now

- A crew mode: a bigger-scale game with a crew, after the main story (Aleix: "let's not think about that now").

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
- **Boss:** a blind judge can't tell our boss clip from a reference game's on readability and spectacle.
- **Feel:** on a fight clip: anime action, sharp poses, weight on hits, counters landing clean.
- **Look:** islands and pirates in Aleix's picked look, consistent across player, boss and island in one frame.
- **Levels:** a fresh reader plays a level and wants another go for the rank.
- **Speed:** 60 fps on Normal at 100% render scale on integrated graphics, every effect on.
- **Crates:** a crate opening a judge would watch twice.
- **Menus:** the title, Story menu, loadout panel and lobby pass the design-audit rule book at desktop and phone
  width, and show the game as it is today.

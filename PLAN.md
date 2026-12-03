# Plan

The order of work under `VISION.md`, from the director's two grillings with Aleix on 2026-12-03 (the second: the
pirate world). The loop reads it every pass and doesn't edit it: cuts and finds go to `BACKLOG.md`. Older plans: git
history (`git show f9473c2:PLAN.md`).

## How the work runs (Aleix, 2026-12-03)

- **Two tracks side by side:** Boss Rush (R) and Story (S), each taking its own items in order. Story may run several
  passes at once on separate files; Rush one. A track waits on the other only where an
  item says so.
- **No usage limit:** "remove the restrictions, I will stop it when I want".
- **Nothing waits on Aleix but one gate:** "I am not going to be involved in the creation of the thing live ... if I find
  something I will tell you." Taste picks are the judges' (below), each with a `Call:` line in the commit; what he finds when he plays
  comes in as bugs, first in line.
- **The one gate** ("Yes, gate it"): S5 waits for him to play the Captain's island (S4), as it is the template the
  other 13 copy; everything else goes on. If he hasn't played it 48 hours after S4's popup, S5 starts on the judges'
  word, and what he finds later comes in as bugs.
- **The world changed** ("a bit less castle/souls and more pirate/one piece"): islands and pirates, the Souls
  gameplay without the Souls look (`VISION.md` "The world"). Story work so far (`STORY.md`, the crew of pass 212,
  Corvel's rooms of pass 217) is reused where it fits the new world and reworked where it doesn't.
- **The look: Bright and Bold** (Aleix: "1. Bright and Bold, no need to do more tests, I am decided, pass everything
  to the loop and let's start everything!"): look C carried out to sea, `docs/style/board-1-boardc.jpg`, its settings
  `tools/style-boards/directions.cjs` (`boardc`), its harbour `tools/style-boards/harbour-dress.js`. The whole game and
  its presentation move to it; all that waited on the pick starts now.
- **AAA where it counts** (Aleix: "top tier production, AAA quality (not graphics, gameplay and mechanics wise)"): a
  check passes on how a fight, foe, boss or level plays and moves; the graphics stay simple (cel, baked light, cheap).
- **Weapons behave** ("Weapons play a big role for enemies, make them behave correctly, I've had issues with weapon
  animation before"; Agathe's hook, `.claude/feedback.md`): every new or changed foe and boss gets a weapon check, a
  clip at the game's camera and a side strip of every attack (`tools/anim-strip.cjs`): the grip, the angle all
  through the swing, the hit where the weapon is.
- **The loop's story is a starting point** ("if the loop thinks there are better ways, allow it to deviate ... as the
  game gets built, some decisions might make more sense"): the premise, the order, names and places change when the
  building shows something better, with a `Call:` line. References are the loop's pick too ("let it choose the best").
- **No stop point:** a track out of items runs `souls-weekly-review` at once; the next pass takes the plan it writes.
- **Balance is the loop's** (Aleix, 2026-11-20): every number is a starting point, changed with evidence in the commit.
- **Judges** ("refine the judges"; still-frame judges passed a Swarm Survivors minute Aleix quit after 10 s):
  - Feel and look in play are judged on 10-15 s clips, never on stills; a taste pick on frames of each option.
  - Stills judge only what stills can: text size and contrast, a boss or foe reading against its arena.
  - A check or pick a judge decides gets three fresh judges in one message, each ending `VERDICT: PASS` or
    `VERDICT: FAIL` (or naming its pick); it passes on 2 of 3. The clip or frames go in the report.
  - Once per release, one fresh reader plays a whole level or run at phone size and names the worst thing in it: the
    whole, not the feature (five additions that each passed their own check made Swarm worse).
  - One full panel a week, by the reviewer, with new references: bright, bold cel-shaded action games (never One
    Piece's own games: its look is off limits), asking "which would you rather play?", not likeness.

## Now

Done: P, S1, S2 (the Story frame), S3 (the arena kit; grab-and-throw, rooftops and swinging ropes cut to stand-ins),
R1-R4. S4 begun: the Captain's crew (pass 212), Corvel's rooms switched off (217).

### Story track

The old Story is a failed draft: read it for what to avoid, reuse only sound code.

**S2b. Fresh menus: bright, simple, alive** ("make both menus way better and simple", then "a fresh new menu? Bright,
reflects what the game is about"). It owns the title, the Rush lobby and the Story menu; the HUD stays. Aims: the
menus show the pirate world (Story: your ship in harbour; Rush: its deck); the scene is live, drawn from the game's
own models and props by id, so "a new player model or a new barrel model instantly works in the menu without the agent
needing to do anything"; one main action per menu, big and obvious; four visible choices at most, the rest behind
one; the two menus mirror each other; one party panel for friends in both; the title's Story and Boss Rush each open
their own menu, Back returns. Its look: Bright and Bold. Check: a test swaps a model and the menu draws the new one; frames of both at desktop
and phone width; the full design-audit; a fresh reader starts a Story with a friend and a Rush run alone, each in one
try; title, menu, play, pause, back by keys, touch and pad.

**S4a. The world sheet, before more of S4.** `STORY.md` rewritten to the pirate world: the young pirate, the 14
bosses' new looks, their islands and crews. Per boss: who they are now (any size: "a human-size boss also works"),
the island built around their look and its style (coherent inside, varied from the next), a palette, references the
loop chooses (bright cel-shaded island games, never One Piece's own); 2-3 directions as Blender figures on frames, sculpted, never primitive stacks (VISION "Exceptional models"),
three fresh judges pick. Then one image per boss and one for the player: the picked look with a one-line description
in the image. Send all 15 to Aleix (files from the loop chat, and a phone push); nothing waits on his reply, and what
he says is fixed first. Check: the 15 images; the judges' picks in the report.

**S4. The Captain's island, built to the bar.** Corvel as a harbour town (Aleix: "like pirate town from blox
fruits"): its burning streets kept, with docks, the sea and his ship burning in the harbour. His new model; the young
pirate's model (Rush's player too); his crew fitted to the island; his entrance and an ambush; rooms combining S3's
mechanics; his arena; the result; your ship at the dock in place of doors (the helm, a chart of the islands in reach,
a short sailing scene). The old Story leaves the menu (old saves dropped, a changelog line). Check:
- played start to finish with keyboard and touch, console clean, frames and a clip; the weapon check on him and every
  foe;
- `tools/story-curve.cjs` refit: a new player beats the Captain in 2-4 tries, a skilled one in 1-2; foes down only the
  careless; 60 fps on Normal;
- three fresh judges and one reader on the clip;
- then a popup on Aleix's PC that stays until he closes it ("The Captain's island is ready to play"), raised through a
  one-off scheduled task outside the app's sandbox (as `..\rl-maps\tools\install_shortcut.ps1`),
  a push to his phone, and five names for the game on title frames sent with it; "awaiting Aleix: play the Captain's
  island (S5 waits until <S4's time + 48 h>)" in `STATE.md`. While S5 waits: S4b, S4c, S7, then S3's polish (ship
  decks and rigging join the kit).

**S4b. The other 13 bosses' new models** (while the gate waits), each from the sheet, in Blender, seen standing and
through every attack, the weapon check; its attacks show its island ("give each boss attacks that represent the island"):
each old attack re-skinned (look, name, effects; timings and hitboxes kept) where it can be, a new one where it can't
("try to just re-skin old attacks if possible"); its bot numbers refit. Rush takes each as it lands.

**S4c. Level 0, the tutorial island** (Aleix: "make it quick", with "the option to skip it in-game, and jump straight
into the first real level"). The player's home island, 3-5 minutes: each move taught where it's needed against comic
foes, a sparring partner to end, Corvel burning across the water, your boat. It replaces the Long Hall's lessons. Check: a fresh reader who has never played clears it in one go and names every move; the skip lands
in Corvel.

**S5. The other 13 islands** (after Aleix plays S4, or 48 hours after its popup), one boss each, built around its
look, its foes each with a combat of their own ("unique enemies with unique combat", as the Captain's crew: panic,
trample, flee), in `STORY.md`'s order, each through S4's check (no popup). What Aleix says about S4 is fixed in S4 first. Boss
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
show against the targets below. Aleix's and his friends' replays, whenever they come (`node tools/replays.cjs`), are
bugs first in line. Also: land PR #15 (speed) when the Fedora laptop is back.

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

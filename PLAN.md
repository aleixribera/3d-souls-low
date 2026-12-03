# Plan

The order of work under `VISION.md`, from the director's grilling with Aleix on 2026-12-03. The loop reads it every
pass and doesn't edit it: cuts and finds go to `BACKLOG.md`, asks to "Needs Aleix" in `STATE.md`. Older plans: git
history (the last, `git show f9473c2:PLAN.md`).

## How the work runs (Aleix, 2026-12-03)

- **Two tracks side by side:** Boss Rush (R) and Story (S), each taking its own items in order. Story may run several
  passes at once on separate files ("let it use what it needs"); Rush one. A track waits on the other only where an
  item says so. Item P comes first.
- **No usage limit** for this game, this week or later: "remove the restrictions, I will stop it when I want".
- **Reviews mid-week:** when a track reaches its stop or runs out of items, the loop chat runs the review at once
  (`souls-weekly-review`), as Swarm Survivors does, and the next pass takes the plan it writes.
- **Balance is the loop's** (Aleix, 2026-11-20): every number is a starting point, changed with evidence in the commit.
- **Judges** (Aleix: "refine the judges"; what failed in Swarm Survivors, where still-frame judges passed a first
  minute 3 of 3 that Aleix quit after 10 seconds):
  - Feel and look in play are Aleix's: judged on a 10-15 s clip in the pass's report, never on stills.
  - Stills judge only what stills can: text size and contrast, a boss or foe reading against its arena.
  - A check a judge decides gets three fresh judges in one message, each ending `VERDICT: PASS` or `VERDICT: FAIL`;
    it passes on 2 of 3.
  - Once per release, one fresh reader plays a whole level or run at phone size and names the worst thing in it: the
    whole, not the feature (five additions that each passed their own check made Swarm worse).
  - One full panel a week, by the reviewer, with new references: bright, bold cel-shaded action games (never One
    Piece's own games: its look is off limits), asking "which would you rather play?", not likeness.

## Now

**P. Process** (one pass, first). The loop file: tracks (each pass in its own git worktree off `main`, rebased before
it pushes, its track named in its brief); no usage limit; mid-week reviews; the judges above (the panel lineup in the
loop file goes; the reviewer picks the new references); `STORY.md` is the Story track's to write (Aleix delegated the
story, 2026-12-03); stop point: Story stops at S4 for Aleix, Rush at R6. Check: the loop file says so; caps pass.

### Story track

The old Story (chapters 1-14, its foes, Ysolde, Finn, bonfires, its four abilities) is a failed draft. Read it for
what to avoid; reuse code only where it's sound. Aleix liked the Burning Town's look.

**S1. The new Story on paper, for Aleix to pick** (a taste ask: the S4 build waits for his word).
(a) Style frames: the Pillager Captain's level in 3 looks, from today's dark cel to clearly bright and bold, the same
views. (b) A storyboard of that level: the Captain's first scene, the rooms and their mechanics, an ambush, his
arena, the result screen, the doors to the next bosses. (c) `STORY.md` rewritten: the 14 villains (Hale and Harrow
are one), their places and personalities, which key ones are met early and how, the order the loop chose and why
(test orders with the bots: the Captain first, harder level by level). Check: frames and storyboard in `docs/story/`,
shown in the report, the popup (S4) raised with "Pick a look for the Story"; Aleix's pick in `.claude/feedback.md`.

**S2. The Story frame** (doesn't wait on the look). Story's menu (continue, new, friends: one screen, simple); a
checkpoint that saves at every cleared room or group; at most 2 flasks, refilled there; the result screen (time,
damage taken, S-D rank); the doors at a level's end that pick the next boss; the cutscene player (short, a moving
camera, skippable after its first viewing, control back at once). Check: a greybox test level, keyboard and touch: a
death returns you to the last cleared room with flasks full, the result ranks, a door loads the next level; in-page
tests; frames at desktop and phone width; the menu passes the design-audit rule book.

**S2b. Both mode menus, way better and simpler** (Aleix, 2026-12-03: "a dedicated story mode menu, like we have the
boss rush menu", then "make both menus way better and simple"; the game's UI look, type and colours stay). Today the
lobby shows 2 modes, a line, Start, a party list and 6 footer links; S2's Story menu is "Begin" on black. This item
owns the title, the Boss Rush lobby and the Story menu (R4 keeps only the HUD and the run intro).
- Aims: one main action per menu, big and obvious; the scene behind does the work (the player standing in that mode's
  world); four visible choices at most, the rest behind one; the two menus mirror each other; friends join in the
  same party panel in both; the title's Story and Boss Rush each open their own menu, Back returns.
- First (a taste ask): 3 directions on frames of both menus, each naming the real games' menus it learned from,
  shown in the report with the popup (S4) "Pick the menus"; the build waits for Aleix's pick.
Check: frames of both menus at desktop and phone width; the full design-audit; a fresh reader who has never seen the
game starts a Story with a friend and a Rush run alone, each in one try; the path title, menu, play, pause, back to
the menu by keys, touch and pad.

**S3. The arena kit** (doesn't wait on the look). The mechanics that keep coming back, each a field a level opts into:
arenas that change mid-fight, things to grab, kick or throw, rooftops and fighting in the air (with any player move it
needs, on touch too), traps that hurt foes too, moving ground, ropes. Each runs in the shared simulation, so Boss Rush
online and Story with friends get it. Check: a greybox room per mechanic, a clip of a fight using each, in the report.

**S4. The Pillager Captain's level, built to the bar**, in Aleix's picked look. Its foes made for this combat (new
ones, some absurd; each a Blender model), his entrance and an ambush, rooms that combine several of S3's mechanics,
his own arena, the result and the doors. The old Story leaves the menu (old saves dropped, a changelog line). Check:
- played start to finish with keyboard and touch, console clean, frames and a clip;
- `tools/story-curve.cjs` refit to it: a new player beats the Captain in 2-4 tries, a skilled one in 1-2; foes down
  only the careless; 60 fps on Normal;
- three fresh judges and one reader on the clip;
- then a popup on Aleix's PC that stays until he closes it ("The Captain's level is ready: open the game and play
  Story"), raised through a one-off scheduled task outside the app's sandbox (as
  `C:\Users\Aleix\Documents\CLAUDE\rl-maps\tools\install_shortcut.ps1`), and a push to his phone;
  "awaiting Aleix: play the Captain's level" in `STATE.md`. The Story track stops here.

### Boss Rush track

Rush is polished, then frozen: only bug fixes and R5's arenas after R6 (Aleix, 2026-12-03).

**R1. Feel, judged by Aleix.** The judges' gap in three reviews, and four passes moved no still: at the game's camera
the player reads as a small brown blob, every hit the same white arc and star. Make the player read at distance
(silhouette, contrast, size, a lean and follow-through) and each hit land its own way (by attack and weapon). Check: a
before/after clip of a real Rush fight in the report; Aleix's word marks it done; until then "awaiting Aleix", and
the track goes on.

**R2. Fair to the player.** A client never learns its boss's pace (`session.pace` unused): the parry lead shrinks to
0.072 s at fight 40. A refused ability spends its charge. A blow on a teammate while the target perfect-dodged gives
the boss the long recovery. Check: a test each that fails before and passes after.

**R3. What a run shows.** The blessings you hold, visible during a fight; where a Weekly run placed, on its end screen;
a mid-week release doesn't change that week's run; two players' summons of one kind stand apart. Check: tests;
frames at desktop and phone width.

**R4. Rush's screens follow Aleix's rules.** No eyebrow label on the HUD ("CONTROLS"; the menus' are S2b's); the
run intro in the one type system; ground area marks in a colour of their own, away from the parry tell's red. Check:
the design-audit rule book on each screen touched, desktop and phone.

**R5. Each boss in its own arena** (Aleix: "each boss with its own cool arena"). As S4 and later levels ship, Rush
fights that boss in its Story arena, mechanics included, alone and online; Gemini's arena; the bosses' colours follow
Aleix's picked look. Check per arena: a Rush fight there alone and online (two browsers), frames. Waits on S4.

**R6. Aleix's playtest, then the freeze.** Aleix's 3 solo Rush runs and a friend new to the genre's 2, recorded
(`node tools/replays.cjs`); a second round fixes what they show against the targets below. Until then "awaiting
Aleix's playtest". Also: land the speed branch (draft PR #15) once the Fedora laptop is back.

## Next, after Aleix plays S4

- **S5. The other 13 levels**, one boss each, in S1's order, each through S4's check. Boss tries for a new player rise
  from 2-4 early to 3-6 late, a skilled one's from 1-2 to 2-3.
- **S6. Story's abilities:** 2 or 3, hand-crafted and permanent, each won from a boss, placed where the order needs
  them. Check: a clip each; `story-curve` with and without.
- **S7. Friends in Story** from its menu, through the lobby's simulation; nothing changes when they join. Check: two
  browsers clear a level together; the server checks their claims.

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
- **Feel:** Aleix, on a fight clip: anime action, sharp poses, weight on hits, counters landing clean.
- **Look:** the picked style, consistent across player, boss and arena in one frame.
- **Levels:** a fresh reader plays a level and wants another go for the rank; Aleix's word on S4.
- **Speed:** 60 fps on Normal at 100% render scale on integrated graphics, every effect on.
- **Crates:** a crate opening a judge would watch twice.
- **Menus:** the Story menu, loadout panel and lobby pass the design-audit rule book at desktop and phone width.

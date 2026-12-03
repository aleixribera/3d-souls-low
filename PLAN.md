# Plan

The order of work under `VISION.md`, from the director's grilling with Aleix on 2026-12-03. The loop reads it every
pass and doesn't edit it: cuts and finds go to `BACKLOG.md`. Older plans: git history (the last before this grilling,
`git show f9473c2:PLAN.md`).

## How the work runs (Aleix, 2026-12-03)

- **Two tracks side by side:** Boss Rush (R) and Story (S), each taking its own items in order. Story may run several
  passes at once on separate files ("let it use what it needs"); Rush one. A track waits on the other only where an
  item says so.
- **No usage limit** for this game, this week or later: "remove the restrictions, I will stop it when I want".
- **Nothing waits on Aleix but one gate:** "I am not going to be involved in the creation of the thing live, I will
  occasionally play the game myself at a random time, boot the story/boss rush, and if I find something I will tell
  you." Taste picks and feel are decided by judges (below), each with a `Call:` line in the commit; what he finds when
  he plays comes in as bugs, first in line. His picks so far stand: look C for the Story, the blue cape rejected.
- **The one gate** (Aleix, 2026-12-03, "Yes, gate it"): S5 waits for him to play the Captain's level (S4), as it is the
  template the other 13 copy; everything else goes on. If he hasn't played it 48 hours after S4's popup, S5 starts on
  the judges' word, and what he finds later comes in as bugs.
- **No stop point:** when a track runs out of items, the loop chat runs the review at once (`souls-weekly-review`), as
  Swarm Survivors does, and the next pass takes the plan it writes.
- **Balance is the loop's** (Aleix, 2026-11-20): every number is a starting point, changed with evidence in the commit.
- **Judges** (Aleix: "refine the judges"; what failed in Swarm Survivors, where still-frame judges passed a first
  minute 3 of 3 that Aleix quit after 10 seconds):
  - Feel and look in play are judged on 10-15 s clips, never on stills; a taste pick on frames of each option.
  - Stills judge only what stills can: text size and contrast, a boss or foe reading against its arena.
  - A check or pick a judge decides gets three fresh judges in one message, each ending `VERDICT: PASS` or
    `VERDICT: FAIL` (or naming its pick); it passes on 2 of 3. The clip or frames go in the report.
  - Once per release, one fresh reader plays a whole level or run at phone size and names the worst thing in it: the
    whole, not the feature (five additions that each passed their own check made Swarm worse).
  - One full panel a week, by the reviewer, with new references: bright, bold cel-shaded action games (never One
    Piece's own games: its look is off limits), asking "which would you rather play?", not likeness.

## Now

Done: P (the loop file), S1 (look C, `STORY.md`), S2 (the Story frame), R2 (fair to the player).

### Story track

The old Story (chapters 1-14, its foes, Ysolde, Finn, bonfires, its four abilities) is a failed draft. Read it for
what to avoid; reuse code only where it's sound. Aleix liked the Burning Town's look.

**S2b. Both mode menus, way better and simpler** (Aleix, 2026-12-03: "a dedicated story mode menu, like we have the
boss rush menu", then "make both menus way better and simple"; the game's UI look, type and colours stay). Today the
lobby shows 2 modes, a line, Start, a party list and 6 footer links; S2's Story menu is "Begin" on black. This item
owns the title, the Boss Rush lobby and the Story menu (R4 keeps only the HUD and the run intro).
- Aims: one main action per menu, big and obvious; the scene behind does the work (the player standing in that mode's
  world); four visible choices at most, the rest behind one; the two menus mirror each other; friends join in the
  same party panel in both; the title's Story and Boss Rush each open their own menu, Back returns.
- First, 3 directions on frames of both menus, each naming the real games' menus it learned from; three fresh judges
  pick one; then build it.
Check: frames of both menus at desktop and phone width; the full design-audit; a fresh reader who has never seen the
game starts a Story with a friend and a Rush run alone, each in one try; the path title, menu, play, pause, back to
the menu by keys, touch and pad.

**S3. The arena kit.** The mechanics that keep coming back, each a field a level opts into: arenas that change
mid-fight, things to grab, kick or throw, rooftops and fighting in the air (with any player move it needs, on touch
too), traps that hurt foes too, moving ground, ropes. Each runs in the shared simulation, so Boss Rush online and
Story with friends get it. Check: a greybox room per mechanic, a clip of a fight using each, in the report.

**S4. The Pillager Captain's level, built to the bar**, in look C. Its foes made for this combat (new ones, some
absurd; each a Blender model), his entrance and an ambush, rooms that combine several of S3's mechanics, his own arena,
the result and the doors. The old Story leaves the menu (old saves dropped, a changelog line). Check:
- played start to finish with keyboard and touch, console clean, frames and a clip;
- `tools/story-curve.cjs` refit to it: a new player beats the Captain in 2-4 tries, a skilled one in 1-2; foes down
  only the careless; 60 fps on Normal;
- three fresh judges and one reader on the clip;
- then a popup on Aleix's PC that stays until he closes it ("The Captain's level is ready to play"), raised through a
  one-off scheduled task outside the app's sandbox (as `C:\Users\Aleix\Documents\CLAUDE\rl-maps\tools\install_shortcut.ps1`),
  and a push to his phone; "awaiting Aleix: play the Captain's level (S5 waits until <S4's time + 48 h>)" in
  `STATE.md`. While S5 waits, the Story track takes S7 on the Captain's level, then S3's polish.

**S5. The other 13 levels** (after Aleix plays S4, or 48 hours after its popup), one boss each, in `STORY.md`'s
order, each through S4's check (no popup). What Aleix says about S4 is fixed in S4 first. Boss tries for a
new player rise from 2-4 early to 3-6 late, a skilled one's from 1-2 to 2-3.

**S6. Story's abilities:** 2 or 3, hand-crafted and permanent, each won from a boss, placed where the order needs
them. Check: a clip each; `story-curve` with and without.

**S7. Friends in Story** from its menu, through the lobby's simulation; nothing changes when they join. Check: two
browsers clear a level together; the server checks their claims.

### Boss Rush track

Rush is polished, then frozen: after R6, only bug fixes and R5's arenas (Aleix, 2026-12-03).

**R1. Feel.** The judges' gap in three reviews, and four passes moved no still: at the game's camera the player reads
as a small brown blob, every hit the same white arc and star. Make the player read at distance (silhouette, contrast,
size, a lean and follow-through) and each hit land its own way (by attack and weapon). Check: a before/after clip of
the same real Rush fight; three fresh judges pick the after, 2 of 3.

**R3. What a run shows.** The blessings you hold, visible during a fight; where a Weekly run placed, on its end screen;
a mid-week release doesn't change that week's run; two players' summons of one kind stand apart. Check: tests;
frames at desktop and phone width.

**R4. Rush's screens follow Aleix's rules.** No eyebrow label on the HUD ("CONTROLS"; the menus' are S2b's); the
run intro in the one type system; ground area marks in a colour of their own, away from the parry tell's red. Check:
the design-audit rule book on each screen touched, desktop and phone.

**R5. Each boss in its own arena** (Aleix: "each boss with its own cool arena"). As S4 and later levels ship, Rush
fights that boss in its Story arena, mechanics included, alone and online; Gemini's arena; the bosses' colours follow
look C. Check per arena: a Rush fight there alone and online (two browsers), frames. Waits on S4.

**R6. The playtest, then the freeze.** Fresh readers play 3 solo Rush runs as a skilled player and 2 as a newcomer
(the bots' runs beside them, `tools/rush-curve.cjs`); a second round fixes what they show against the targets below.
Aleix's and his friends' replays, whenever they come (`node tools/replays.cjs`), are bugs first in line. Also: land
the speed branch (draft PR #15) when the Fedora laptop is back online.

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
- **Look:** look C, consistent across player, boss and arena in one frame.
- **Levels:** a fresh reader plays a level and wants another go for the rank.
- **Speed:** 60 fps on Normal at 100% render scale on integrated graphics, every effect on.
- **Crates:** a crate opening a judge would watch twice.
- **Menus:** the Story menu, loadout panel and lobby pass the design-audit rule book at desktop and phone width.

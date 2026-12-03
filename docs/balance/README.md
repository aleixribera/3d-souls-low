# Balance pass (PLAN "Last")

Two passes: 173 and 174 (the last). Every number here comes from the bots (`tools/rush-curve.cjs`,
`tools/story-curve.cjs`: Node, headless), not from play. Next: Aleix's playtest (below). Pass 168's notes:
`docs/scorecard/now/rush-curve.md`.

## Harder foes, 4 heals, two checkpoints (pass 266, Aleix 2026-12-03)

Aleix played Corvel: the foes "are flies", the Captain too much on 2 heals. Asked: "4 heals", "one checkpoint before the
boss always, and only another one in the middle", "make all enemies way harder overall, don't touch the boss".

- `CONFIG.storyRun.flasks` 2 -> 4, refilled at each checkpoint.
- `CONFIG.storyRun.foes` `{ damage: 2, pace: 1.25, rest: 1.4, health: 1.25 }`: every foe of a Story level but its boss
  (a boss def or placement, or the level's `story.boss`: Brann, Hob), on top of its zone's `might` (`storyFoeMight`,
  `js/game-level.js`; `rest` is new in `Enemy.setMight`: idle gaps run that much faster). Boss Rush never meets it.
- The crew: Torchboy hp 55 -> 65, speed 3.8 -> 4.2, cooldown [0.7, 1.5] -> [0.35, 0.9]; Roof Rat cooldown [0.9, 1.8] ->
  [0.6, 1.3] (`js/data/corvel-crew.js`). The story-wide share alone left Torchboy fights near 0-5% of a bar lost while
  the Brute's fights already downed half the time: the Torchboys needed it in their own def.
- Gull Rock's `gentle` 0.5 / 0.8 -> 0.9 / 0.9 damage / pace (times the story-wide share). Two checkpoints: the
  village (mid-way) and the headland (before Hob); `story.twoCheckpoints` makes `js/validate.js` hold it.
- Brann untouched, as the level spawns him, before = after: pace 1.35, rest 1.3, chain 1.4, damage x2.25, health x1.3,
  hp 2340 (every enemy of both levels spawned through `Game.spawnZone`). Hob too (0.85, 0.5, 336).
  `tests/story-foe-might.cjs` holds it: Story foes at the share, Brann and Hob at their zones' might, Rush at 1.

`LEVEL=<corvel|gull-rock> [SKILLED=1] [FOES=1] JOBS=6 node tools/story-curve.cjs <n>`; before ran with
`CONF='{"storyRun":{"flasks":2}}'` (the old flasks; the foe share was 1). `lost`: health lost a fight, a share of a bar.
Each group fights at once, all awake, in the arena (harsher than the level). 8 trials a fight (6 in the sweep).

| | before: falls, lost a fight | after: falls, lost a fight |
|---|---|---|
| Corvel foes, default bot | 1/64 (church 1/8); 1-25%, five fights 1-5% | 6/64 (ambush 3/8, church 2/8, cutting 1/8); 6-57%, 0.75 a walk |
| Corvel foes, skilled | 0/64; 0-20% | 2/64 (ambush 2/8); 1-49%, 0.25 a walk |
| Gull Rock foes, default bot | 0/32; 0-3% | 0/32; 6-14% (Hob 3%) |
| Gull Rock foes, skilled | 0/32; 0-3% | 0/32; 0-7% |
| Brann, default bot (24) | 11/24, 2.2 tries (2 flasks) | 10/24, 2.4 tries (4 flasks): in 2-4 |
| Brann, skilled (24) | 16/24, 1.5 tries | 16/24, 1.5 tries: in 1-2 |

Sweep on Corvel, default bot, 6 a fight (falls; walk): share 2 / 1.2 / 1.3 / 1.2 alone 7/48, 1.17 (ambush 3/6, church
4/6, Torchboys 0-18% lost); 2.5 / 1.3 / 1.5 / 1.4 alone 7/48 (Torchboys 2-27%); 3 / 1.35 / 1.6 / 1.5 alone 10/48, 1.67;
the pick (with the crew's defs) 5/48, 0.83; 1.7 / 1.2 / 1.4 / 1.2 with a quicker Torchboy 8/48, 1.33.
In the real page (`ARENA_FAST=8 node tools/gull-rock-play.cjs desktop`): the bot following the cards wins all four
Gull Rock fights with 0 deaths. Watch: the bots almost never drink (0.0-0.4 a fight) because they wait for a window a
group never leaves, so 4 flasks barely move Brann's numbers; a person drinks, so falls here run high for one who heals.

## Corvel's story-curve refit (pass 256, PLAN S4)

PLAN S4's check: on Corvel a new player beats the Captain in 2-4 tries (wins 25-50%), a skilled one in 1-2 (50%+), and
the foes take down only the careless (the bands of "Story's ordinary foes" below: the default bot falls in at most 1 in 3
of any fight, the skilled one in at most 1 in 5 and under 0.1 a walk). Measured after Brann's giant (243), his crew (248)
and the town's new hill (250), from origin/main at v7.273.0:
`LEVEL=corvel [SKILLED=1] [FOES=1] JOBS=6 node tools/story-curve.cjs <n>`; Rush's Brann:
`ONLY=pillagerCaptain [SKILLED=1] node tools/rush-curve.cjs bosses`.

| Corvel | trials | result | band |
|---|---|---|---|
| Brann, default bot | 16, then 48 | 6/16 (38%), 20/48 (42%): 2.4 tries | 2-4 tries: in |
| Brann, skilled | 16, then 48 | 11/16 (69%), 31/48 (65%): 1.5 tries | 1-2 tries: in |
| foes, default bot | 8 a fight, 7 fights | 1/56 falls (the church 1/8), 0.13 a walk | at most 1 in 3 a fight: in |
| foes, skilled | 8 a fight | 0/56, 0.00 a walk | at most 1 in 5, under 0.1 a walk: in |
| Rush Brann, default / skilled | 6 each | 6/6 in 42 s / 6/6 in 31 s | unchanged (nothing it reads changed) |

Before = after: every number sits inside its band, so nothing was tuned (the pass's other change, the Roof Rat's sling,
is drawing only: model, pose and a wind-up ribbon; his timings and hitboxes are as they were). At 48 trials the spread is
about 7 points, so 42% and 65% are inside their bands by more than the noise. Watch: the foes never make either bot drink
(0.0 of 2 flasks a fight); the check's bands cap falls but has no "careless" stand-in to show they do take one down.

## The skilled bot fitted to Aleix (pass 189, PLAN Now 6)

Aleix's solo Rush run on v7.225.0 (replay `2026-11-21-0b8b4eaf55`, 22 fights won, median about 36 s) replayed fight by
fight, as he fought it (his kit, the recorded pace, blows and health): `SKILLED=1 node tools/rush-curve.cjs replay
<run.ndjson> 4` (fetch it with `ssh homelab "curl -s http://127.0.0.1:3082/api/runs/<id>/stream" > run.ndjson`).

| a minute, his wins | deflects | counters | Finishing Blows | hits | bot time / his |
|---|---|---|---|---|---|
| Aleix | 6.9 | 8.3 | 2.1 | 53 | |
| pass 174's skilled bot | 2.0 | 4.8 | 1.2 | 30 | 1.62 (3 of 22 fights within 20%) |
| fitted (`tools/skilled-bot.cjs`) | 6.6 | 8.5 | 2.3 | 39 | 1.08 (15 of 22; 12 of 16 bosses) |

The fit: it deflects every blow it can, stays close between strings, chains its lights, and a planned deflect cuts its
own swing's recovery short (`CONFIG.bot.cancelDeflect`, only the fitted bot). Off by more than 20%: the warm-up's
Antlered and Pillager Captain (one fight each, 1.6x) and Vesper (1.55x). SKILLED in `tools/story-curve.cjs` is this bot
too, so Story's SKILLED numbers below are the old bot's.

With the fitted bot on today's game (2 fights a boss, 20 runs):

| | target | measured |
|---|---|---|
| fight 6, no kit (`bosses 2 6`) | 45-90 s | 53 s (27 of 30 won) |
| fight 6, his kit (`KIT=<his picks>`) | 45-90 s | 45 s (29 of 30) |
| Rush median, skilled, no kit | 12-15 | 13 (3-41) |

## A grown kit grows the bars (pass 191, PLAN Now 6)

With the fitted bot, fights with a grown kit ran under 45 s past fight 10 (his: about 36 s), as only the bosses' blows grew
with the kit. Now each boss's bars grow too: x (1 + `CONFIG.endless.mightHealth` x the party's might) (`rushBars`,
`js/lobby-sim.js`; sent to every browser in `session.health`), and the par with them (`rushPar`). Sweep, 30 runs each,
`SKILLED=1 KIT=strong node tools/rush-curve.cjs runs 30`, with `ENDLESS='{"mightHealth":x}'`:

| mightHealth | win time, fights 5-10 / 11-15 / 16-20 / 21+ | median | at the 40-fight cap |
|---|---|---|---|
| 0 (before) | 46 / 44 / 38 / 32 s | 30 | |
| 0.4 | 54 / 56 / 53 / 48 s | 31 | 3 of 30 |
| **0.6 (kept)** | 58 / 62 / 59 / 56 s | 26 | 0 of 30 |
| 0.8 | 61 / 68 / 68 / 64 s | 22 | 2 of 30 |
| 0.7, mightBlows 0.15 | 59 / 65 / 64 / 60 s | 30 | 2 of 30 |
| 0.6, mightBlows 0.2 (60 runs) | 57 / 63 / 61 / 56 s | 26 | 9 of 60 (15%) |

At 0.6, the plan's checks (fitted bot):

| | target | measured |
|---|---|---|
| fight 6, no kit (`bosses 2 6`) | 45-90 s | 53 s (27 of 30 won) |
| fight 6, his kit | 45-90 s | 51 s (29 of 30) |
| fight 12, his kit (`bosses 2 12`) | 45-90 s | 52 s (was 43 s) |
| strong kit, fights 5-10 / 11-15 / 16-20 / 21+ (60 runs) | 45-90 s | 57 / 63 / 61 / 57 s |
| Rush median, new player (default bot), 60 runs | 4-6 | 4 (1-10) |
| Rush median, skilled, no kit, 60 runs | 12-15 | 13 (1-41) |
| Rush median, skilled, strong kit, 60 runs | 25-30, under 5% past 40 | 23 (1-41), 1 of 60 at the cap: pass 174's stand-in kept |

The strong kit's median and its share at the cap pull against each other (mightBlows 0.2 gives 26 but 15% at the cap),
as in pass 174: the cap bound wins.

## The bars grow gradually (pass 192, Aleix: "fairly gradual and not very noticeable")

Pass 191's bars jumped with each pick: a legendary grew them 8-10% from one fight to the next, and a strong kit's boss
had 1.8x its bars by fight 20 (the bar's length never changes, so what shows is how little each hit takes). Now the
growth moves toward the same goal at most `CONFIG.endless.mightStep` (0.03) a fight and never past `mightCap` (1.35)
(`rushGrowth`, `js/lobby-sim.js`; the server keeps it across a run's fights). Some of the toughness moved to the blows:
`mightBlows` 0.25 -> 0.35.

The strong kit's bars, fight by fight (pass 191 -> now): fight 4 (a legendary) +10.1% -> +2.8%; fight 9 +8.6% -> +2.5%;
fight 13 +7.5% -> +1.5%; fight 20 x1.79 -> x1.35. Largest step 10.1% -> 3.0%.

| | target | pass 191 | now |
|---|---|---|---|
| strong kit, fights 5-10 / 11-15 / 16-20 / 21+ (60 runs) | 45-90 s | 57 / 63 / 61 / 57 s | 54 / 55 / 50 / 41 s |
| Rush median, skilled, strong kit, 60 runs | 25-30, under 5% at the cap | 23, 1 of 60 | 25, 3 of 60 (5%) |
| fight 6, his kit | 45-90 s | 51 s | 48 s (28 of 30) |
| fight 12, his kit | 45-90 s | 52 s | 50 s (30 of 30) |
| no kit (fight 6, medians) | | 53 s; new 4, skilled 13 | unchanged: no kit, no growth |

Aleix's words win over the 45-90 s target past fight 20 with a strong kit (41 s): longer bars there would be the very
growth he asked to keep small. Sweep, 30 runs, strong kit at mightStep 0.03 / cap 1.35: mightBlows 0.25 median 31 and
4 of 30 at the cap, 0.3 33 and 5, 0.35 30 and 1; cap 1.5 31 and 7. 60 runs: 0.35 25 and 3, 0.4 22 and 5.

## A strong kit's long runs end (pass 193, the backlog cut of pass 174)

The strong kit's median and its share at the 40-fight cap pulled against each other through one knob (`mightBlows`).
Now a second one acts only late: past `CONFIG.endless.mightLateFrom` (25) fights won, the kit's share of the blows
grows `mightLate` (0.15) more each fight (`rushBlows(might, won)`, `js/lobby-sim.js`; the server sends it in
`session.blows`). Fights before 25 are untouched by it, so the median can rise while the tail is cut; `mightBlows`
0.35 -> 0.25. No kit, no change. Sweep, 60 runs each (same seeds), `SKILLED=1 KIT=strong node tools/rush-curve.cjs runs 60`:

| mightBlows, mightLate (from 25) | median | at the cap |
|---|---|---|
| 0.35, 0 (before) | 25 | 3 of 60 |
| 0.35, 0.05 | 25 | 1 |
| 0.3, 0.08 | 26 | 0 |
| 0.3, 0.05 from 20 | 26 | 1 |
| 0.28, 0.12 | 27 | 1 |
| 0.28, 0.2 | 27 | 0 |
| **0.25, 0.15 (kept)** | 28 | 1 |

Kept, at 120 runs: median 28 (1-41), 1 of 120 at the cap: the plan's 25-30, under 5%, met. Win times by fights
54 / 55 / 50 / 40 s (5-10 / 11-15 / 16-20 / 21+). His kit: fight 6 49 s (29 of 30), fight 12 50 s (30 of 30).

## The Bell Warden's opening (pass 194, the backlog cut of pass 174)

Pass 174's bot fell to the Warden's opening sweeps in half its fights at fight 6. The bot fitted to Aleix's replay
(pass 189) falls in 9% of them (field 6%), but the early falls are still his: 6 of 11 before 25 s, the sweep the most
damage (26 a fight) and the last blow of 6. Bronze Sweep damage 34 -> 26 (Story and Practice too), and his Boss Rush
share `RUSH.health.bellWarden` 0.75 -> 0.85 (his fight ran 42 s, under 45-90). `SKILLED=1 BY=2 ONLY=bellWarden node
tools/rush-curve.cjs bosses 120 6` (BY now prints each fall's time):

| | falls | first falls | win time |
|---|---|---|---|
| before | 11 of 120 | 14 15 19 19 19 21 23 s | 42 s |
| sweep 26 | 11 | 19 23 24 26 30 s | 42 s |
| share 0.85 | 15 | 14 15 19 19 19 s | 46 s |
| sweep 28, share 0.85 | 13 | 19 23 24 26 32 s | 46 s |
| **sweep 26, share 0.85 (kept)** | 11 | 19 23 24 26 32 s | 46 s |

Agathe, pass 174's other miss (98 s), runs 63 s with today's bot: no change. Story's Warden (chapter 4, 40 fights):
default bot 26 -> 24 wins, skilled 33 -> 33 (inside the noise). Whole runs, skilled, 60: strong kit median 29 (was 28), no kit 14
(was 13).

## Story's ordinary foes (pass 196, the backlog cut of pass 174)

"Foes kill only the careless" (PLAN "Story"), now measured: `FOES=1 [SKILLED=1] JOBS=5 node tools/story-curve.cjs 24`
fights every gated fight without a boss (55 of them, chapters 1-14), its whole group at once in the arena, all awake
from the start (harsher than the level, where some sleep or come later), as strong as the chapter's foes, with the
flasks found before the chapter, at full health. Loose (`dispersed`) foes are not fought. A fall is the bot going down.

The check: the skilled bot falls in at most 1 in 5 tries of any one fight and under 0.1 times a chapter's walk; the
default bot (a friend new to the genre, who rarely drinks: 0.0-0.5 flasks a fight) in at most 1 in 3 of any one fight.
The sampling noise is about 10 points at 24 tries (the courtyard read 33% and 46% on two seeds).

| 24 tries each fight | default bot: falls | worst fight | skilled: falls | worst fight |
|---|---|---|---|---|
| before | 5-7% (0.22-0.28 a walk) | Ember Root's grafting hollow 63-67%, the Tower's courtyard 33-46% | 2% (0.10 a walk) | 21% |
| **after (kept)** | 7%, 0.28 a walk, worst walk 0.50 | 33% (Saltgrave's ward, Aurel's court) | 1%, 0.06 a walk | 13% |

Two groups were walls: the grafting hollow (three Rootbound and an elite knight, 1776 hp) and the courtyard (five
foes at chapter 4). Each lost one foe: a Rootbound (63% -> 17-29%) and a lancer (46% -> 8% of 48). No knob changed:
`CONFIG.story.road.foes` holds.

## Where it stands (pass 174)

| The plan's check | Target | Measured | |
|---|---|---|---|
| Rush median, new player (default bot), 60 runs | 4-6 | 6 (1-11) | met |
| Rush median, skilled, no kit, 60 runs | 12-15 | 12 (5-26) | met |
| Rush median, skilled, strong kit, 60 runs | 25-30, under 5% past 40 | 24 (5-41), 4 of 60 past 40 (7%) | cut; met in pass 193 (28, 1 of 120) |
| One boss fight, skilled, fight 6 (`bosses 2 6`) | 45-90 s | 72 s; per boss 46-98 s | met but Agathe (98 s) |
| Pressing every opening kills faster than waiting to deflect | faster | 65 s against 72 s | met |
| Counters and Finishing Blows, skilled | about a third | 31% (16% + 15%) | met |
| Each legendary's share | 10-20% of a mid-run bar when it fires | below | met for the four weak ones |
| Crate odds over the whole pool | 70/25/5, a legendary by crate 3, gaps at most 10 | `tests/crates.cjs` (pass 173) | met |
| Story, new player (default bot), 13 chapter bosses x 8 | 2-4 tries | 48% won (about 2 tries) | met |
| Story, skilled | 1-2 tries | 84% won (about 1.2 tries) | met |

The dash (0.3 s) and deflect (~0.35 s) windows are untouched.

## What changed (pass 174)

| Knob | Was | Now | Where |
|---|---|---|---|
| The bot takes an open counter | only within sword reach, when its whole swing fit before the next blow | from 80% of the flash step's range, when its blow lands first (a landed counter ends the string) | `js/bot.js`, `CONFIG.bot.counterReach` |
| Bosses' blows in Boss Rush | x1.25 | x1.25 x (1 + 0.25 x the party's might): no kit, no change | `CONFIG.endless.mightBlows`, `setRushFight` |
| Swift par after the warm-up | 100 s | 80 s | `CONFIG.swift.late` |
| Ember Twin | 12 s, 0.55 of each blow | 20 s, 0.75 | `js/data/abilities.js` |
| Thunder God Step | 30 a cut | 120 | `js/data/abilities.js` |
| Shade Host | 6 s, 0.35 | 8 s, 0.6 | `js/data/abilities.js` |
| Story road, bosses | health 0.75-1, blows 0.85-1.1 | health 0.9-1.1, blows 1.25-1.6 | `CONFIG.story.road` |
| Saltgrave's pair; Ember Root's tree | 0.65 health, 0.8 blows; the road's | 0.75, 0.9; blows 1.25 | `js/data/story.js` `might` |
| Camera shake from a player's blow | by its damage | by its damage / 1.9 (a light cut stays steady) | `CONFIG.fx.strikeShake.player` |

Why the bot: it opened 4.8 counters a minute and landed 1.8 (`SPLIT=1` now also counts deflects, openings, counters,
dodges, dashes and drinks a minute). A skilled player takes those openings; the bot let them go because it waited
until the whole counter fit before the boss's next blow, though a landed counter ends the string. Now it lands 4.2 a
minute. That alone brought fight 6 from 92 s to 72 s, counters and Finishing Blows from 15% to 31%, and the skilled
median from 10 to 12, without a game number changed. The default bot (more slips) gained less: 5 to 6.

Why `mightBlows`: with the bot taking its counters, the strong kit reached the 40-fight cap in 38 runs of 60 (median
41). "The curve rises to meet them" (PLAN): a boss hits harder by a quarter for each point of might the party holds
(`kitMight`: a common 0.03 a level, a rare 0.06, a legendary 0.18; the strong kit holds 0.7 by fight 10, 1.35 by 20).
24-run sweep: 0.2 gave a median of 27 with 17% past 40, 0.3 gave 24 with 4%, 0.5 gave 16. Online, the session carries
the multiplier (`session.blows`), so every browser's bosses strike as hard as the server's.

## Fights, skilled, fight 6 (`SKILLED=1 SPLIT=1 node tools/rush-curve.cjs bosses 2 6`)

| | win time | plain | counter | Finishing Blow | counters a minute |
|---|---|---|---|---|---|
| pass 173 end | 92 s (26 of 30 won) | 85% | 9% | 6% | 1.8 |
| counter 3x, reel 0.6, Finishing Blow 14 (tried, not kept) | 87 s (24 of 30) | 79% | 11% | 10% | 2.2 |
| pass 174 | 72 s (25 of 30) | 69% | 16% | 15% | 4.2 |

Per boss (pass 174): Hale and Harrow 49 s, Ostrey 56, Kindling Tree 60, Giant 61, Hollis 71, King's Blade 77,
Antlered 79, Ringer 79, Pillager Captain 83, Vesper 84, Oswin 86, Agathe 98; Varn won 0 of 2. The Bell Warden beats
the bot at 29 s in 2 of 2 at this seed (2 of 4 over four): its opening sweeps (`BY=2`: wardenSweep#0). The counter's
worth (2.75 lights) and the Finishing Blow (~8% of a bar) stay as pass 173 left them: raising them moved the shares
less than the bot taking its openings did.

Pressing against waiting (fight 6, skilled, every boss, 2 fights each): `BOT='{"aggression":1,"greed":1,"patience":1}'`
wins in 65 s (22 of 30 won), `BOT='{"aggression":0.1,"greed":0,"patience":3}'` in 72 s (29 of 30). Pressing kills
faster and falls more.

## Rush medians, 60 runs each

| Player | target | pass 173 | pass 174 | range | past 40 |
|---|---|---|---|---|---|
| new (default bot) | 4-6 | 5 | 6 | 1-11 | 0 |
| skilled, no kit | 12-15 | 10 | 12 | 5-26 | 0 |
| skilled, strong kit | 25-30, under 5% past 40 | 27 | 24 | 5-41 | 4 of 60 (7%) |

Mid-run fights (skilled, no kit): 44 s (fights 1-4), 80 s (5-10), 82 s (11-15), 66 s (16-20). The default bot is swift
(under par) in a third of its fights after the warm-up (0.38); the skilled one in two thirds or more.

## Legendaries (each alone, skilled, fight 10: Agathe, Giant, Hollis, Varn, 2 fights each)

Its share of the fight's damage:

| Legendary | pass 173 | pass 174 | note |
|---|---|---|---|
| Ember Twin | 3% | 1% at its old numbers | the skilled bot drinks 0.1 flasks a minute; one drink now calls 20 s at 0.75 of every blow, about 17% of a mid-run bar (was 8%) |
| Thunder God Step | 6% | 11% | |
| Shade Host | 7% | 15% | |
| Hundred Suns | 8% | 12% | unchanged: the bot lands more Finishing Blows |
| Meteor Fall (for scale) | 26% | 21% | |

The rest were 14-26% in pass 173. Storm King reads 0 (the bot never holds a full charge); Blood Moon, Fourfold and
Time Rift deal no damage of their own.

## Story (`node tools/story-curve.cjs 8`; `SKILLED=1` is new)

Each chapter boss alone, 8 tries, at its chapter's place on the road with its flasks:

| | pass 173's game | pass 174, new | pass 174, skilled |
|---|---|---|---|
| all 13 | 73% won (1.4 tries) | 48% (2.1 tries) | 84% (1.2 tries) |
| hardest | Ostrey 25% | Hale and Harrow 13% at 1.05 blows (58% of 12 at the kept 0.9) | Oswin 63% |
| easiest | five at 100% | Pillager Captain 100% (chapter 3) | five at 100% |

## Cut (pass 174), in `BACKLOG.md`

- The strong kit: median 24 and 7% past 40 at `mightBlows` 0.25 (target 25-30, under 5%). One multiplier trades the
  two: 0.2 gave a median of 27 with 17% past 40 (24 runs). Meeting both wants blows (or pace) that grow later in a
  run for a strong kit, not only with its might.
- The Bell Warden's opening sweeps beat the skilled bot in half its fights at fight 6.
- Agathe runs 98 s at fight 6 (target 45-90).
- Story foes ("they kill only the careless") were not measured: measured in pass 196 (above).

## Playtest (next: awaiting Aleix)

Aleix plays 3 solo Rush runs; a friend new to the genre plays 2 solo Rush runs and one Story chapter boss; all
recorded (the replays: `node tools/replays.cjs`). A second round fixes what those runs show against these targets.

## Pass 173 (1 of 2): what changed

| Knob | Was | Now | Where |
|---|---|---|---|
| Every player blow | light 16, heavy 36, ... | x1.9 (light 30, heavy 68) | `js/data/player.js` |
| Counter | 16 x 2.25 = 36 (2.25 lights) | 30 x 2.75 = 82 (2.75 lights) | `js/data/player.js` `counter` |
| Finishing Blow on a boss | bossMul 20 (480, ~15% of a bar) | bossMul 11 (264, ~8%) | `CONFIG.finisher.damage` |
| Boss blows | x1 | x1.25 (`Enemy.damageMul`) | `CONFIG.enemy.bossDamage` |
| Rush pace rise | 0.165, warm to 0.85 | 0.2, warm from 0.9 | `CONFIG.pace` |
| Endless settle | 0.7 / 0.8 / 0.9 | none | `CONFIG.endless.settle` |
| Crates | pure 70/25/5 draw | a legendary by crate 3, then at most 10 apart | `CRATES.pity`, `js/progress.js` |

## Pass 173: the check, item by item

1. **`rush-curve.cjs runs` with `KIT=strong`**: works (pass 168 fixed `js/combat.js`); 60 runs below.
2. **Attacking pays.** Skilled bot, fight 6, every boss (`SKILLED=1 node tools/rush-curve.cjs bosses 2 6`):

   | | win time | plain | counter | Finishing Blow |
   |---|---|---|---|---|
   | before | 136 s | 74% | 6% | 20% |
   | after, before `bossDamage` | 79 s | 80% | | 20% together |
   | after, final | 92 s (26 of 30 won) | 85% | 9% | 6% |

   A counter is 2.75 lights. Two fights per boss: the 79 -> 92 s step is inside this sample's noise. A bot that presses (`BOT='{"aggression":1,"greed":1,"patience":1}'`) wins in 78 s, one
   that waits for openings in 98 s: pressing kills faster. Counters plus Finishing Blow are ~20-25% of a fight, not
   yet "about a third".
3. **Fight length 45-90 s.** Fight 6, skilled, final config: 92 s on average, per boss 55-119 s; Vesper 119,
   Agathe 114, Hollis 111, Oswin 111, Ringer 106, Antlered 100 are over (the Bell Warden killed the bot twice). In whole runs the bot's win time is 50 s (fights 1-4), ~103 s (5-10), ~115 s (11-15) for a
   skilled bot without kit and 85-97 s with the strong kit. Aleix's own replays (`node tools/replays.cjs --days 30`)
   are 2-2.5x quicker than the skilled bot, so his fights land at ~30-50 s.
4. **Rush medians, 60 runs each** (`node tools/rush-curve.cjs runs 60`, `SKILLED=1`, `KIT=strong`):

   | Player | target | median | range | past 40 |
   |---|---|---|---|---|
   | new (default bot) | 4-6 | 5 | 1-14 | 0 |
   | skilled, no kit | 12-15 | **10** | 1-24 | 0 |
   | skilled, strong kit | 25-30 | 27 | 1-41 | 3 of 60 (5%) |

   Skilled without kit is short: 16 of 60 runs fall by fight 6 (three at fight 1). Raising boss damage hurts the new
   player and the skilled one together; lowering it lifts the new player past 6 (24-run sweep: bossDamage 1.2 gave
   7/12/24, 1.3 gave 6/11/22, 1.25 with warm to 1.0 gave 6/12/30). Noise at 24 runs was +-2 on the skilled median.
5. **Legendary shares** (each legendary alone, skilled, fight 10, four bosses; its share of the damage):
   meteor-fall 26%, phoenix-dive 22, thunder-call 21, frozen-lotus 21, cataclysm / tempest / great-wave 20,
   heavens-lance / sky-blade / ash-legion 18, gale-crescent / black-star / severance / colossus 17,
   thousand-blades 15, pyre 14, world-of-ink 11, hundred-suns 8, shade-host 7, thunder-god-step 6, ember-twin 3.
   Storm-king reads 0 (the bot never holds a full charge); blood-moon, fourfold and time-rift deal no damage of their
   own. Measured before `bossDamage`, which does not touch them.
6. **Crate odds**: `tests/crates.cjs` over 200 fresh collections: the first legendary in crates 1-3, the longest gap
   10, the first 20 crates 63% common / 24% rare / 13% legendary (the pity lifts the early legendary share above 5%;
   the long-run draw is still 70/25/5). Starter shares unchanged (6/4/2).

## Tools

`tools/rush-curve.cjs` splits a fight's boss damage by source (`SPLIT=1` per boss; TOTAL line always) and takes
trial overrides without editing code: `HITS=1.5`, `FINISHER='{"bossMul":12}'`, `ENEMY='{"bossDamage":1.2}'`,
`BOTCFG='{...}'`, `BOT='{...}'`, `WARM='{...}'`. `SKILLED=1` now also deflects at its profile's rate
(`CONFIG.bot.parryChanceScale` 1).
Pass 174 adds `COUNTER=`, `PARRY=` and the per-minute counts to `SPLIT=1`, and `SKILLED=1` to `tools/story-curve.cjs`.

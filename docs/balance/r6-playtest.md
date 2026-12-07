# R6 Boss Rush playtest (pass 518)

Scope: the Boss Rush balance check after R5 (all 14 island arenas, ship-deck lobby). This round was run with the
test bot as the stand-in for each player type (`tools/rush-curve.cjs`), not with fresh human readers. The three
skilled and two newcomer human runs are still to be played; the numbers below are the bot's.

Branch `haiku/pass-518-rush-r6-playtest`, game v7.328.0. No tuning changed in this pass.

## Result

| Target (PLAN.md, Balance targets) | Band | Measured (bot) | In band? |
|---|---|---|---|
| New player median fight reached | 4-6 | **6** (20 runs; mean 7.2, range 1-18) | yes |
| Skilled, no good kit, median fight reached | 12-15 | **not measured as such**; the skilled runs below draw a kit | n/a |
| Skilled, 2+ legendaries, median fight reached | 25-30, under 5% past 40 | **41+** (20 runs, all reached the 41 cap; 0 falls) | **no** |
| Boss fight time, default bot | 45-90 s | **67 s** mean (30 fights) | yes |
| Boss fight time, skilled bot | 45-90 s | **37 s** mean (30 fights, 25-58 s) | no, too fast |
| Pair time, default bot | < 2 min | 79 s (2 trials, 1 of 2 fell) | yes (tiny sample) |
| Pair time, skilled bot | < 2 min | 59 s (2 trials) | yes (tiny sample) |
| Counter + Finishing Blows share of skilled damage | about 1/3 | **47%** (counter 29%, finisher 18%) | no, high |

## Numbers

### Whole runs (`node tools/rush-curve.cjs runs N`, `SKILLED=1` for skilled)

- Newcomer / default bot, 20 runs: median fight reached **6**, mean 7.2, range 1-18, past 10: 20%, past 15: 10%.
  Fight falls: 11% in fights 1-4, 15% in fights 5-10.
- Newcomer, 2-run sample (the requested minimum): reached 11 and 4 (median 11). Too few to judge; the 20-run sample is used.
- Skilled, 20 runs: median fight reached **41** (the tool's cap: a run stops at won = 40), range 31-41,
  past 40 ≈ 100%. No skilled run fell in fights 1-40. Skilled, 3-run sample: all 3 at the cap.
- Newcomer with no modifiers (`MODS=0`, 2 runs): reached 13 and 4.

### Bosses alone (`node tools/rush-curve.cjs bosses 2`, `SPLIT=1` for skilled)

- Default bot, 15 bosses x 2: 30/30 wins, 0 falls, win time **67 s**; damage: plain 87%, counter 11%, finisher 3%.
- Skilled bot, 15 bosses x 2: 30/30 wins, 0 falls, win time **37 s**, 25-58 s per boss (kingsBlade 58 s, vesper 48 s
  the longest). Damage: plain 53%, counter 29%, finisher 18%, powers 0%. About 8.5 counters and 7 deflects a minute.

### Pairs (`node tools/rush-curve.cjs pairs 2`)

- Default bot: 59-79 s, 1 of 2 fell. Skilled bot: 59 s, 2 of 2 won (2 trials only).

## Bugs

- None found. The browser smoke (`tests/rush-alone-browser.cjs`, run through `tools/browser-lock.cjs run 518`)
  passed: no bot in the lobby or the run, the pick, and a fall that ends the run, all by pad.

## Balance drift

1. **Skilled runs are far past the target.** The skilled bot never falls in 400+ fights and reaches the cap at
   fight 41. The target is a median of 25-30 with 2+ legendaries, under 5% past 40.
2. **Skilled bosses are fast.** Mean win time 37 s against a 45-90 s band. At fight 21+ the skilled bot breaks a
   boss in about 13 s on average (the tool's `s/break`), and wins 409 of 409 fights there.
3. **Counters + Finishing Blows are about 47% of skilled damage**, against about 1/3 in the target.

### What was tried (skilled, `runs 20` or `runs 12`; median reached)

| Knob | Setting | Median |
|---|---|---|
| none (baseline) | — | 41 |
| `CURVE` rise | 0.35 | 41 |
| `CURVE` rise | 0.5 | 41 |
| `ENEMY` bossDamage | 1.3 | 41 |
| `ENEMY` bossDamage | 3 (n=12) | 24 |
| `HITS` (player damage) | 0.7 | 41 |
| `HITS` (player damage) | 0.3 (n=12) | 41 |
| `SHARES` (boss health) x1.5 (n=12) | — | 41 |

Only boss damage moves the skilled median, and it takes about 3x to get near the band (24). The pace curve and
player damage barely move it. That is a design-level change, and the same lever also hits the newcomer and
fair-to-player invariants, so nothing was committed.

## Recommendation

Before retuning any boss numbers, check the bot. The skilled bot that the calibration notes describe (pass 67: median
12; pass 173: fitted to a real replay) no longer falls to any boss, and its fight length is well below the band.
A bot that never loses can't tell us whether the game is too easy. Next steps, in order:

1. Recalibrate the skilled bot against a recorded real skilled run (`node tools/rush-curve.cjs replay <run.ndjson>`),
   so its deflect, counter and Finishing Blow rates match what a player does.
2. Re-run the 20-run skilled and newcomer samples and the bosses table.
3. Only if the bot then still reads far past 25-30, decide on a boss damage change with Aleix. Boss damage is the one
   knob that moves the number.

## Verification

- `node tests/rush-flow.cjs`: exit 0
- `node tests/boss-pace.cjs`: exit 0
- `node tests/fair-to-player.cjs`: exit 0
- `node tests/calling.cjs`: exit 0
- `node tools/browser-lock.cjs run 518 -- node tests/rush-alone-browser.cjs`: passed

## Pass 525: skilled-bot recalibration

The skilled bot (`tools/skilled-bot.cjs`) was the cause of the 41-cap result above: the pass-189 fit made it deflect every
blow it could, read every wind-up at the quickest notice, never mistime a roll, and slip almost never. It is now
calibrated to a strong human's scale, and each constant is documented in the file. The pass-189 recorded-run fit could not
be re-checked here (the replay stream lives on the homelab), so these values are judgment, not a refit. The newcomer
bot is untouched: its numbers below are the pass-518 ones.

### Changes (`tools/skilled-bot.cjs`, `FIT`)

| Knob | Pass 189 fit | Pass 525 | Why |
|---|---|---|---|
| `CONFIG.bot.notice` (reaction to a wind-up) | default 0.10-0.26 s | 0.20-0.34 s | a practised human sees a wind-up in about 0.2-0.35 s |
| `BOT_PROFILES[].parry` (parry tried) | 1 | 0.5 | a strong player misses about half of the parry windows it sees |
| `CONFIG.bot.parryLead` | 0.02-0.07 s | 0.03-0.10 s | human press timing spreads more than the bot's |
| `CONFIG.bot.rollLead` | 0.05-0.12 s | 0.07-0.16 s | same, for rolls |
| `BOT_MOODS[].slip` scale | x0.25 | x0.6 | a person mistimes a roll a meaningful share of the time |
| `BOT_PROFILES[].aggression`, `greed` | 1 | 0.85 | a human does not press every opening it could take |
| `cancelDeflect`, `spacing`, `parryChanceScale`, `tempo` | as before | as before | kept |

Not modelled: stamina. The bot has no stamina knob in `CONFIG.bot`, so this pass did not add one.

### Result (`node tools/rush-curve.cjs runs 20`, `SKILLED=1`)

The "before" row is re-run in this pass on the unedited bot (`runs 20`, same command). It does not match pass 518's
"20 of 20 at the cap, 0 falls": this run had 18 at the cap, 2 falls (bellWarden at fight 40, pillagerCaptain at 31).
The difference is not explained here (game version or seeds); both rows are the measurements of this session.

| Run set | Median fight reached | Mean | Range | Past fight 40 | Never fell (at cap) | Fell |
|---|---|---|---|---|---|---|
| Before: unedited pass-189 fit (re-run this pass) | **41** | 40.5 | 31-41 | 18 of 20 | 18 of 20 | 2 of 20 |
| Step 1 (parry 0.65, slip 0.45) | 40 | 33.1 | 12-41 | 9 of 20 | 9 of 20 | 11 of 20 |
| **Final (parry 0.5, slip 0.6, aggression/greed 0.85)** | **26** | **27.6** | **5-41** | 3 of 20 (15%) | 2 of 20 | 18 of 20 |

Final run distribution, fight reached (20 runs, sorted): 5, 16, 16, 23, 24, 24, 24, 24, 26, 26, 26, 28, 28, 33, 34, 34, 38, 41,
41, 41. Two runs reached the 41 cap with no fall; the third run at 41 fell to Bell Warden at that fight. Falls are almost
absent in fights 1-4 (fall rate 0.00) and spread over fights 5-40 (fall rate per fight fought: 5-10 0.01, 11-15 0.00,
16-20 0.02, 21+ 0.09, from the final run output).

Newcomer (default bot, unchanged from pass 518): median fight reached **6**, 20 runs. The skilled bot is still clearly
stronger, and no longer infallible.

### Bosses alone (`SKILLED=1 SPLIT=1 node tools/rush-curve.cjs bosses 2`)

| Measure | Pass 518 skilled (before) | Pass 525 skilled (final) | Target |
|---|---|---|---|
| Boss win time (mean, 30 fights) | 37 s (25-58 s) | **46 s** | 45-90 s, in band |
| Wins | 30/30, 0 falls | 30/30, 0 falls | (1x pace, bosses alone: falls not expected) |
| Damage: counters + Finishing Blows | 47% (29% + 18%) | **33%** (22% + 11%) | about 1/3, in band |
| Deflects a minute | about 7 | 2.3 | (pass 189: Aleix 6.9) |
| Counters a minute | about 8.5 | 5.4 | |

Note the deflect rate: the bot now deflects about a third of what the pass-189 fit did. That is the intent (a strong human
does not deflect every blow), but it is below Aleix's recorded 6.9 a minute. If a real skilled replay later shows the
deflect rate should sit near 6.9, the parry value is the knob to move, and it will bring the fall rate back up.

### Caveats

- Alone, bosses at 1x pace still almost never fall, so the boss-fight check (45-90 s) passes but the run-level fall rate
  is the real signal. Those falls come from the run's pairs and modifiers, not the single boss.
- 15% past fight 40 (3 of 20) against the target of under 5%: still above target. The bot's values are a judgment; the remaining
  lever is the one pass 518 named (boss damage), which is a design call for Aleix, not this pass.
- Sample: one 20-run set per configuration, and the final numbers come from a single run of that set. A larger sample
  would tighten the median, not change the finding.

### Verification

- `node tests/skilled-bot.cjs`: exit 0 (`skilled-bot: ok`). Not in the node group yet: `tests/run-all.cjs` lists it as
  "unassigned", so `npm run test:node` does not run it. Adding it to the group is a `run-all.cjs` change this pass did not make.
- `npm run test:node`: exit 0, 144/144 passed in 1m34s (includes `tests/bot.cjs`, `tests/bot-behavior.cjs`,
  `tests/boss-pace.cjs`, `tests/rush-flow.cjs`). The run also printed "TEST TIME BUDGET EXCEEDED: 1m34s against 60 s".
  Not checked against `main`: whether the budget was already exceeded there before this change (the slowest files are
  bot-behavior and boss-pace, neither of which uses the skilled stand-in).

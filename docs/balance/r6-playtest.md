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

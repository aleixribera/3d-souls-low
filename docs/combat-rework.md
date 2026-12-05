# CONTINUE: the combat rework (Track: Combat)
Updated 2026-12-05 by pass 331. If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means

Aleix, 2026-12-04: "I don't like how fast the combat system is. Rework the entire combat system to make it make sense
... you have full authority." Grilling: slower, committed attacks; readable wind-ups on both sides; fewer, heavier hits;
Elden Ring weight; an Elden Ring base plus a timed deflect that breaks posture; no stamina bar ("figure out a way to make
the attacks committing enough to feel weight and make the player question their actions"). Then, the same night: "Make
combat responsive though, don't force the player to a slow locked recovery, and allow input queuing, so if they
desperately want to block/dash after an attack they can."

Done means: every blow (the player's and the foes') has a readable wind-up, committed strike frames and a recovery that
matters; repeated attacks are punished; defence is always reachable through the buffer, at a cost; blind judges pick the
new combat as weightier and more deliberate; Boss Rush stays in its band (`tools/rush-curve.cjs`).

## Rules (never break)

- Content is data, tuning in `CONFIG` (AGENTS.md rules 1-3). Online: the server checks claims (rule 7).
- Dash 0.36 s with 0.3 s i-frames and the deflect window (about 0.35 s) stay (PLAN "Windows stay").
- Responsive: no locked recovery; a queued dash or deflect always fires at the earliest cancel point (Aleix).
- Repeated attacks are punished, foes are not dumb (Aleix, pass 282).

## The audit: what was wrong (origin/main before pass 308)

1. **A blow cost nothing.** `js/player.js:198` `cancellable()`: a dash or deflect cut any blow from its
   follow-through on, so a swing was 0.28 s of commitment and then free. Nothing made a player question a swing.
2. **The light string was a blur.** `js/data/player.js:47-62`: wind-ups of 0.2-0.24 s, recoveries 0.22-0.3 s, and the
   next blow chains at the start of recovery: a hit every 0.38 s, four lights plus a finisher in about 2 s.
3. **The string let go into the run early.** `js/config.js:169` `momentum.flowOut: 0.3` and `flowSteer: 4.5`: with
   movement held, 70% of a light's recovery was skipped and the swing steered freely, so blows had no plant.
4. **A whiff cost the same as a hit.** No difference anywhere in `js/player.js` between a blow that met someone and one
   that cut air.
5. **Foes never punished a recovery.** `js/enemy.js:844` `chooseAttack` waits out the foe's cooldown whatever the
   player is doing; the only answer to swinging was the mash rule (`CONFIG.enemy.mash`, 3 blows in a row).
6. **Bosses were sped up to keep up.** `js/config.js:301` `enemy.press { rest: 1.3, chain: 1.4 }` (pass 90/96) ran
   every boss's idle gaps and follow-ups faster to answer the fast moveset: the pace of the whole duel was set by the
   player's speed.
7. **Deflect was not queued.** `pressDeflect` only read the press in the frame it was allowed (plus the 0.2 s input
   buffer, `CONFIG.input.buffer`); the dash had the 0.4 s action buffer, the deflect did not.
8. **Hit reactions are thin.** The player flinches for `hurtTime` 0.34 s (`js/config.js:175`) and only `heavy` foe
   blows stagger; a light blow in the player's wind-up cancels it (`isCommitted`, `js/player.js:169`: only the active
   frames hold). Foes: `applyPoise` (`js/character.js:40`) flinches on every blow until poise breaks; bosses never
   flinch (`js/enemy.js:1360`). No guard clang reads differently from a hit except the mash turn.
9. **Deflect reward is indirect.** A deflect opens a counter only on the string's last blow (`CONFIG.parry`); posture is
   the two-crack Finishing Blow (`CONFIG.finisher.cracks`), so a run of deflects does not itself break a foe.
10. **Dash spam is free.** 3 charges refilling every 1.3 s (`js/config.js:156`), a perfect dodge opens a counter: a
    dash costs nothing a player would weigh.

## Target design

**Commitment without stamina** (`CONFIG.player.commit`):
- *Feint:* the first 25% of a wind-up can be taken back into a dash or deflect. After that the blow is thrown.
- *Committed:* strike and follow-through can't be cancelled.
- *Recovery:* free from its start (`cancelFrom: 0`), Elden Ring-like. A dash or deflect pressed during the swing is
  queued (0.4 s buffer) and fires at that first frame: desperate defence always works.
- *The cost of bailing:* dashing or guarding out of a recovery loses the string and an open counter; a bail-out dash
  spends half a charge more (`bailCost: 0.5`).
- *Whiff:* a blow that touched no one runs its follow-through and recovery 1.3x as long (`whiffMul`).
- *Punished:* foes answer a blow's follow-through or recovery at once with their quickest attack in reach
  (`CONFIG.enemy.punish`: 60% a foe, 40% a boss, once per blow, crowd turns respected).

**Pace** (s; wind-up / active / follow / recovery, then the old):

| Move | New | Old |
|---|---|---|
| Light 1 | 0.34 / 0.10 / 0.14 / 0.42, 42 dmg | 0.20 / 0.08 / 0.10 / 0.22, 30 |
| Light 2 | 0.30 / 0.10 / 0.14 / 0.46, 42 | 0.18 / 0.08 / 0.10 / 0.22, 30 |
| Light 3 | 0.38 / 0.11 / 0.16 / 0.52, 46 | 0.24 / 0.09 / 0.12 / 0.24, 30 |
| Light 4 | 0.40 / 0.11 / 0.16 / 0.66, 56 | 0.24 / 0.09 / 0.12 / 0.30, 38 |
| Finishers 1-4 | wind-up 0.40-0.52, recovery 0.56-0.72, 72-124 | 0.26-0.34, 0.36-0.48, 57-106 |
| Heavy | 0.56 / 0.14 / 0.22 / 0.60, 80 | 0.40 / 0.13 / 0.20 / 0.44, 68 |
| Dash light / heavy | 0.20 / 0.45 rec, 46; 0.32 / 0.62 rec, 76 | 0.12 / 0.28, 42; 0.22 / 0.42, 65 |
| Counter | unchanged timing (the reward stays quick), 42 base | 30 |

A string hits every ~0.58 s (was 0.38); damage per blow is ~1.4x, so damage per second is a little lower and each hit
counts more. Foe targets (given to passes 303, 306, 311): quick attack wind-up 0.45-0.6 s, recovery 0.6-0.8; heavy
wind-up 0.9-1.3 s, recovery 1.0-1.4; cooldown 1.2-2.0 s; follow-up wind-ups 0.35 s or more.

**Dash:** windows unchanged; the cost lives in charges (bail-out cost now; later maybe 2 charges, refill 1.6 s).

**Deflect:** window unchanged (`CONFIG.parry`). Target reward: each deflect fills the foe's posture; a full bar opens the
Finishing Blow (replacing "counters crack the guard" with "deflects and counters crack it"); a deflect of the last blow
of a string still opens the counter.

**Hit reactions:** player flinch 0.45 s for heavy-tier blows, a light foe blow in the player's wind-up still interrupts it
(trading is a choice); heavy charged wind-ups get hyper-armour past the feint. Foes: a guard clang (spark, no flinch,
shove) when a blow meets a guard or is turned; a stagger only at broken poise; knockback scales with the blow's tier.

## Done

- Pass 308: the audit and the design above; the player's moveset at the new pace (`js/data/player.js`), commitment
  (`CONFIG.player.commit`, `Player.cancellable`, `bufferInputs` queues a deflect, `bail`), the whiff, the string's later
  flow-out (`momentum.flowOut` 0.8, `flowSteer` 3), foes punishing a recovery (`Enemy.punish`, `quickestReaching`,
  `CONFIG.enemy.punish`), the bot's `commit` reads the cancel point. Tests updated on purpose (each says why):
  suite "pass 308 commitment", "input buffer", "Momentum", "player: 1.2x health" (damage 80/42).

- Pass 308's proof:
  - `feel-compare` (laptop, Pillager Captain, the same 24 presses): blows thrown 14 -> 10; hit-pause total 688 -> 974 ms;
    press-to-body median 11 -> 165 ms and 3 presses dropped (was 1): the script's presses come every 0.25 s, written for the
    old pace, so most now wait in the buffer for the cancel point. A press from free still shows at once.
    Stills, before left and after right: `docs/combat-rework/308-still-*.jpg`; sheets `308-before-sheet.jpg`, `308-after-sheet.jpg`.
  - Three blind judges, `combat-weight-308` ("which feels weightier and more deliberate"): all three picked this pass, 2/3
    PASS (met). The one FAIL named the dash strike hidden under flashes and a camera swoop at contact; shared POLISH:
    the lights still read as small flicks at the game camera (no held pose before the strike), the heavy's charge ring is
    louder than the blow, long gaps between blows can read as dead time.
  - `rush-curve bosses 24`: 308/360 won (pass 305: 326/360), falls 0.14 (0.10), wins in 52 s (55 s): harder, as foes
    now punish; fights stay in the 45-90 s band. `rush-flow` passes.
  - Diff review: 3 finds, all fixed (a punish key kept across blows of the same move; the roll spent before the turn and
    crowd checks; the bail cost charged on a free dash).

- Pass 312 + 312b (merged): the light's wind-up snaps into the coil and holds it (`EASE.coil`,
  `ANIM_SETTINGS.playerEase`). The counter's flash step runs to the foe's flank and stops beside it (`flashStep.side` 0.3,
  `past` 0.2, `min` 2), not through its middle. Where the counter lands: a spark on the foe's skin toward the striker
  (`js/counter-fx.js`), a flinch that twists its chest and snaps its head (`CONFIG.fx.counterRecoil`), a dim body tint
  (`counterTint`). The guard crack's tint and flare are small, and the counter's camera kicks are halved. A string
  deflected to its last blow cracks the guard, solo and online (`Simulation.parry`, once a blow); `CONFIG.finisher.cracks`
  is 3, so two whole exchanges break a guard (was three counters). Hit reactions: a heavy-tier blow (heavy, finisher,
  charged, jump heavy) that leaves a foe's poise whole reels it 1.8x its flinch and pushes it back
  (`CONFIG.enemy.react`, `tests/hit-reactions.cjs`). Tools: `feel-compare` `HUMAN=1`; `tools/blow-strip.cjs` cuts one blow's
  stills lined up on its first wind-up frame.
- Proof:
  - At a person's pace (`HUMAN=1`), every press from free or from a recovery shows in 5-26 ms (median 19). Only presses
    out of a stagger or early in a swing wait.
  - `rush-curve bosses 24` (312): 305/360, falls 0.15, wins in 53 s, in band. 312b changes only foes and drawing.
  - Judges `combat-weight-312b` (stills lined up on the wind-up): all three picked the new build in both images. On the
    light, 2 of 3 said it meets the bar (a held wind-up, a spark on the boss). WEIGHT failed on the counter: the counter has
    no held wind-up (it is quick by design, the reward), and its first frames are washed out by the dodge's glow. That part
    is cut to BACKLOG.
  - Diff review (312): 4 finds, all fixed.
  - Stills: `docs/combat-rework/312b-counter-after-top-before-bottom.jpg`, `312b-light-before-top-after-bottom.jpg`.

- Pass 316: the clang and the foes' armour.
  - The clang: a blow a guard turns (a shield, a mashed foe's turn, a boss's counter stance) bounces off. The swing ends
    into its recovery at once, the string is lost (no chain out of it), the player is pushed back with the sword arm thrown
    up (`Player.rebound`, `CONFIG.player.rebound`, `ANIM_SETTINGS.rebound`, hitstop 0.09). A dash or deflect still comes out
    at once. The foe's side: no flesh flash, a small rock (`Enemy.clang`). Hot orange sparks, more for the player's own
    blade (`js/ultra-fx.js`; the low-quality burst too). Online the client asks the shield the server's way
    (`Enemy.shieldTurns`), and a turn only the server saw (a mashed foe) bounces the swing when its event arrives (`js/net-view.js`).
  - Armour: past `CONFIG.enemy.armour.from` (0.3) of a foe's wind-up, through its strike and through all of a string's
    later blows, a light blow lands its damage but neither flinches nor staggers it and leaves its poise alone. A
    heavy-tier blow that breaks poise staggers it, in the strike too. Earlier in the wind-up, a light flinches it out
    of the swing, so hitting first wins. The player's heavy-tier wind-ups past the feint (or a held charge) hold through
    a light hit the same way (`Player.isCommitted`). The mash turn no longer fires while the foe's own swing is out.
  - Proof:
    - Tests: `tests/foe-armour.cjs`, plus in-page `pass 316 clang` and `pass 316 armour`. `pass 95 counter` hardened
      (`e.punish` stubbed; a random punish roll hung on the draws).
    - Stills: `docs/combat-rework/316-clang-before-top-after-bottom.jpg` and `316-cut-top-clang-bottom.jpg` (both from
      `tools/clang-frames.cjs clang|cut|armour`), and `316-armour-before-top-after-bottom.jpg`. On the armour sheet one
      light looks alike in both builds; the difference shows over a string.
    - Judges `clang-316`: 2 of 3 picked the new build, 1 of 3 PASS. Their shared gap was "not thrown back; the bounce
      reads as follow-through". The fix was a bigger push, a longer bounce and the arm flung back. A fresh judge on the
      recheck passed both gaps. Still thin: the body gives little ground, and the arm sells the recoil.
    - `rush-curve bosses 24`: 313/360, falls 0.13, wins in 48 s (312: 305/360). In band.
    - Diff review: 6 finds, all fixed. They were the client's shield guess, the mash turn online, armour on a string's
      later blows, armour banking a stagger, a shield cutting a sweep short, and counter and bounce order.

- Pass 319: posture from deflects, the clang's step, the bosses' pace.
  - Posture: every deflected blow fills `CONFIG.finisher.deflect` (0.35) of a crack and the string's last blow a whole
    one (`deflectPosture`, `js/finisher.js`). It runs solo (`resolveCombat`) and on the server (`Simulation.parry`, once
    a blow however many players claim it, earlier blows of the attack kept). The share rides the frames (`posture`) and
    shows as the next crack opening part way and growing (`guardStrain`, `js/finisher-fx.js`, `crack.strain`), with a
    soft crack sound. Counters still crack, so "deflects and counters crack" now holds.
  - The clang: push 11 (was 8), and the rear leg, knee and hips step back under it (`ANIM_SETTINGS.rebound.step`...).
  - Bosses: `CONFIG.enemy.press` 1.15 / 1.25 (was 1.3 / 1.4).
  - The counter: the dodge's copies are dimmer (0.55) and clear 4x as fast once the counter swings (`counterFade`).
  - Proof:
    - Tests: `tests/deflect-posture.cjs` (shares, last blow, plain deflects alone crack, frames, late claims, dummies);
      in-page "pass 316|Finishing Blow|perfect dodge|counter|deflect" 39/39; `counters`, `multiplayer` pass.
    - `rush-curve bosses 24`: 312/360, falls 0.13, wins in 49 s (316: 313/360). In band. The bot deflects 0.2 a minute,
      so posture barely moves its numbers.
    - Stills (`tools/clang-frames.cjs clang|counter|posture`, before top, after bottom):
      `docs/combat-rework/319-posture-before-top-after-bottom.jpg`, `319-clang-...`, `319-counter-...`.
    - Judges: posture 3 of 3 picked the new build, 1 of 3 PASS ("a thin crack that reads as an ember"); the crack was
      made bigger (`strain` 0.55 + 0.45 a share) and a fresh judge on the recheck passed it. Clang: 2 of 3 picked the
      new build, 0 of 3 PASS ("the player barely moves back"). Counter: not judged, the stills look alike.
    - Diff review: 4 finds, all fixed (late claims of earlier blows, a strain hiding a cracked foe's cracks, a flare on
      joining mid-fight, a showcase foe keeping its posture).

- Pass 327: level 1's foes do more than hit (`tests/foe-mechanics.cjs`, frames `tools/foe-kit-frames.cjs`).
  - Brute (`guard.bash`): blows clang off the door; 3 in a run (each within 2 s) earn Shield Bash (0.6 s tell, a
    stagger, 1.5 s recovery). Through the string he holds behind the door (no step-in, no recovery punish).
  - Harpooner (a hit's `hook`): Harpoon Line from 3.5-8.5 m (0.85 s tell) hauls you in for 1.2 s into his jab; a dash
    cuts it (`Player.hookStep`); deflect or guard the throw. The client's own body, online too.
  - Odo (`rally`, an `open` attack): All Hands! (0.9 s tell, a ring) rallies his crewmate 7 s (rests 1.6x, swings
    armoured); a blow in its wind-up breaks it. The elite is Odo + a Harpooner; the square is one Harpooner.
  - Proof: `fight-turns corvel-foes 8` fights of 1/2/3 lose 14/39/45% (pass 311 18/42/52; main before 19/57/83); the
    masher falls 15/16 in pairs (7/16). `rush-curve bosses 24` 312/360, falls 0.13, 49 s. Diff review: 4 finds, fixed.
  - Judges (plain prompt, sheet `docs/combat-rework/327-sheet.jpg`): 1 of 3 PASS. All saw the door and the shout as
    more than a hit; all three: "no frame shows the answer working", every tell the same red glow, the line reads as a
    poke and the rallied crewmate shows nothing.

- Pass 331 (327's pass 2): each mechanic gets a mark that reads at the camera (`js/foe-kit-fx.js`, `VIS.foeKit`; sounds in
  `js/audio.js`). Door: a pip over the Brute per clanged blow, three red with the bash's wind-up and a steel ring. Line: a
  thick rope and an iron barb; a dash splits it, the ends whip apart and drop, a white star where it parts. Rally: orange
  chevrons swell over Odo in the tell, a beam to the crewmate, which wears the chevrons, an orange glow and a ring; a
  blow in the tell bursts his chevrons in two. Frames `docs/combat-rework/331-sheet.jpg` (bash parried and punished).
  - Judges: BASH 3/3, ROPE 3/3, RALLY 0/3 (the break did not read); fixed (shattered halves, crewmate in shot) and
    rechecked twice: the shatter passes, but one row showing the break then a later landed rally reads as the shout going
    through. Cut (pass 331) in `BACKLOG.md`. Diff review: 3 finds, fixed (a per-frame closure, the rope redrawn after a
    cut, the validate check's guards).

## Faults in the whole loop (pass 316's fresh look)

1. Fixed (316): a foe's wind-up never flinched from a light, but the third light broke its poise mid-swing. No rule a
   player could read.
2. Fixed (316): a mashed foe "blocked" a blow while its own sword was mid-swing.
3. Fixed (316): the player's heavy, the slowest move, was broken by any light hit in its wind-up. The foes'
   committed swings held; the player's never did.
4. Fixed (316): a blow on a shield played its whole follow-through and chained the string as if it had landed.
5. Open: dashes are nearly free (3 charges, refill 1.3 s). Dodging everything stays the safe answer (Next 5).
6. Fixed (319): every deflect builds posture.
7. Fixed (319): bosses press at 1.15 / 1.25.
8. Open: the counter's first frames are washed out. Pass 319 found the wash is not the dodge's copies (dimmed, no
   change in the stills) but the foe's whole body filling gold at contact, plus the hit's star flare: chase those.
9. Open: the clang's push-back is still small at the camera (319's step back and push 11: judges 0 of 3). Check whether
   the attack's own motion overwrites the knock (`kx`) through the recovery before pushing harder.

## Next

1. Done by pass 331 except the rally's break in one strip (`BACKLOG.md` Cut). Judges' polish left: the line reads as a
   stiff bar (a sag or braid), the parry's gold fill washes the Brute's reel out (fault 8).
2. The counter's first frames: the foe's gold fill at contact (fault 8).
3. The clang's ground given (fault 9).
4. Cut the light string to three blows (needs `js/data/sparring.js` light4 lesson, `js/strike-fx-2.js` STAB, Ember Lick's
   trigger and tests `blade-commons`, `rare-triggers`, `story-foe-might` moved first).
5. Dash cost (fault 5): consider 2 charges / 1.6 s refill.

## How to run and measure

- Fast checks: `remote-test -- node tests/run-all.cjs combat-feel mash-answer counters fair-to-player bot rush-flow
  attack-turns story-foe-might rare-triggers counter-target fair-attacks`.
- In-page: `node tools/browser-lock.cjs run <pass> -- node tests/solo-browser.cjs "commitment|input buffer|Momentum|pass 316"`; Node `tests/foe-armour.cjs`, `tests/deflect-posture.cjs`.
- Stills of one exchange lined up on contact: `node tools/clang-frames.cjs clang|cut|armour|counter|posture <outDir>` (posture: `AT=0,2,6,12,24`) (copy it into an old checkout for the before).
- Feel: `remote-test --pull .scratch/feel-x -- node tools/feel-compare.cjs . .scratch/feel-x/x pillagerCaptain`, then
  `node tools/feel-compare.cjs --summarise <a.json> <b.json>`.
- Balance: `remote-test -- node tools/rush-curve.cjs bosses 24` (pass 305: 326/360 won).

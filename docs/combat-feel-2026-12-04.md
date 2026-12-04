# Why the combat felt jankier than when it had stamina (Aleix's note 18, pass 282)

Aleix, 2026-12-04: "The combat feels more janky now than what it used to feel, back when we had stamina, investigate
why the combat feels worse to play today." Later the same day: "Sekiro is a good example to follow right?" So the
reference for feel is Sekiro: inputs respond at once, with a short buffer and clean cancels into deflect and dodge;
every hit has weight; the player is never stuck in a long recovery.

## How it was measured

- **The last build with stamina** is v7.108.0 (pass 84, 2026-11-14). v7.109.0 "A new way to fight" removed it
  (`js/data/changelog.js`). That old tree is served as it was, next to today's.
- **The same fight, the same keys:** `node tools/feel-compare.cjs <tree> <out> pillagerCaptain` starts a Practice
  fight against the Pillager Captain (the one boss both builds have). It puts the player 7 m from him, facing him,
  and plays one fixed list of presses at real time: lock on, a light string on the move, a sidestep dash with a
  strike out of it, a string ended by a heavy, a dash back, a held heavy, a deflect, mashing, another dash strike,
  then four dashes to travel. It films the fight at the game camera and measures every drawn frame. All runs were on
  the Fedora laptop at 60 fps (`remote-test`).
  - Old tree: `git worktree add --detach <dir> v7.108.0`.
  - Old against new on one run: `remote-test --pull feel-out -- node tools/feel-compare.cjs <old> feel-out/old pillagerCaptain`.
- **What it reports:**
  - each press's time until the body shows it, and the presses that did nothing;
  - `dashCuts`: a dash's end dropping speed by more than 2 m/s in one frame;
  - `hops`: blows in contact where the body moves away from the foe;
  - jolts, the blade's pops against the body, the facing's snaps, and the camera's turn;
  - the hit-pause.

## Then, now, and what Sekiro does

| | v7.108.0 (stamina) | Today, before this pass | Sekiro | Pass 282 |
|---|---|---|---|---|
| Presses that did nothing (of 24) | 5-8 (out of stamina: deflect, mashing, a dash all refused) | 1-5 (only while flinching) | none, except while staggered | unchanged |
| Press to the body showing it, median | 111-266 ms | 18-58 ms | about a frame | unchanged |
| Input buffer | one slot, 0.4 s before the action is allowed, latest press wins | the same | short and forgiving, latest press wins | unchanged |
| Light string | 3 hits, each 0.8 s (wind-up 0.3 s) | 4 hits plus a finisher at any point, each 0.6 s (wind-up 0.2 s) | about 0.4-0.5 s a swing, chained in the follow-through | unchanged (attacks are not the gap) |
| Cancels | none: a roll waited for the recovery | dash or deflect cuts a blow once it is out | deflect and dodge cancel recovery | unchanged |
| Dash | 0.62 s roll at 9.2 m/s, ends at 2 m/s then keeps 30% | 0.36 s dash at 13.5 m/s, ends at 5.1 m/s, then cut to 35% (1.8 m/s) in one frame, below walking pace with movement held | a step that flows straight into the run | **the end keeps its speed; the run or the stop takes it from there** |
| Dash ends dropping over 2 m/s in a frame | 0 | 4-6 a fight | none | 0-1 |
| A blow begun in contact | stood its ground | the striker is pushed back 2-2.5 m/s for the first 0.12 s of each swing as the blow's lean grows in (pass 268's fix for figures drawn inside foes) | the swing stops at the foe | tried, then taken out: with no push back a light masher kept foes flinching and was never hit (`tests/attack-turns.cjs`, 0% health lost). Still open |
| Hit-pause on a light | 0.07, 0.07, 0.08 | 0.06, 0.06, 0.07, thrust 0.08 | short, with sparks and a clang | **back to 0.07, 0.07, 0.08, thrust 0.09** |
| Blending between moves | none: poses snapped | `Rig.settle` blends each move into the next over 0.05-0.18 s | blended | unchanged |
| Movement inside blows | a fixed lunge | lunge plus the run's momentum carried in; the light string steers and flows out into the run | committed, with small steering | unchanged |
| Camera | tight behind the player, low | further and higher, the lock-on stands off the player-boss line (pass 188) and swings off a boss that covers the player (pass 227); the player is small on screen and often half-hidden by a big boss | close, over the shoulder, the target framed | not this pass: pass 278 owns the camera |
| Frame rate (this PC, headless) | 107-125 fps | 47-75 fps on the same fight | locked 60 | not this pass: the Speed track (pass 277) |

## What made it feel worse

1. **The dash stopped dead at its end.** Every dash dropped from about 5 m/s to 1.8 m/s in one frame, slower than
   walking even with movement held. Then the body had to speed up again. The old roll ended slow and never jolted.
   This is the clearest mechanical jolt the measures found (`dashCuts` 0 then, 4-6 now). It is also half of note 10
   ("they cut you short").
2. **A blow in contact stepped back.** Since pass 268 (2026-12-03), a body leaning into a move keeps further off what
   is in front of it. A swing begun touching a foe grew that gap over its first 0.12 s, and the player took 85% of the
   push. Each swing in contact slid the striker back at 2-2.5 m/s, which reads as a shove at the moment of striking.
   The old build had no such rule.
   **Not fixed:** the first fix (the lean only stopping the closing) let a masher stand in contact and keep every
   foe flinching, so foes never got a turn at him (CI red, reverted the same night). A fix must keep a masher hit,
   e.g. ease the lean in over the follow-through instead of the wind-up.
3. **Hits landed lighter.** The light string's hit-pause had come down from 0.07-0.08 s to 0.06-0.07 s. One of the
   three judges named it ("A's impact on the boss is lighter ... a short pause on contact").
4. **Not the player's combat, but seen beside it:**
   - the camera sits further and higher, and a big boss covers the small player (pass 278's);
   - today's game draws at about half the old one's frame rate on this PC (the Speed track's).
   Both make the same moves read rougher, and they are left to their owners.

What did **not** get worse: responsiveness. Today shows a press in 18-58 ms against the old 111-266 ms. It drops
almost nothing, where the old build refused 5-8 of 24 presses for stamina. The three blind judges of round 1
(below) all preferred today's combat for exactly that reason, and named the old build's "out of stamina" freezes and
long knockdowns.

## The check

Three fresh judges, blind, on the two fights as frame sheets at 12 fps (`node tools/judge-round.cjs`, check
`combat-feel-282`): "Clip A's player combat feels at least as good as clip B's" (A was today's).
- Round 1, today before the fix: FEEL 3/3, met.
- Their POLISH notes:
  - the dash strike's crouched recovery holds a few frames;
  - the light string's arcs are small at the game camera;
  - hits want a short pause on contact (taken: item 3 above).

## Balance and checks after the fix

- **Boss Rush unchanged.** `tools/rush-curve.cjs bosses 24`, every boss 24 fights each:
  - before: 326/360 won, falls 0.09, wins in 54 s;
  - after: 325/360 won, falls 0.10, wins in 55 s.
- **The same fight after the fix** (`feel-compare`): `dashCuts` 1, `hops` 0, a press shown in 20 ms median.
- **Tests:**
  - `tests/combat-feel.cjs` fails before the fix (3.9 m/s lost in one step at a dash's end) and passes after;
  - `bot`, `counters`, `fair-to-player`, `rush-flow`;
  - the in-page tests "dash", "dodge" and "Bodies kept apart".
- **Call:** pass 268's in-page test wanted a blow begun inside a foe pushed out by its whole lean, 0.3 m. It now
  only stops the closing. A blow from contact may draw its lean up to 0.3 m into the foe; the dash keeps 268's
  stand-off.
  - Override: if Aleix sees the blade or arm sink into foes at contact, the lean goes back, eased in over the
    follow-through instead of the wind-up.
- **Diff review:** 2 finds, both fixed.
  - The radius overlap was counted twice in the new rule.
  - Rush bots never saved their step start (`js/lobby-sim.js` now calls `savePrev`).

## Mashing answered (Aleix, the same night)

Aleix, on the red `attack-turns` test: "Repeated attacks should be punished, enemies should not be dumb in the sense
that they just let themselves get cooked." Every foe now answers a mashed string the way bosses did (pass 85), sooner:
`CONFIG.enemy.mash.foeHits` (3) blows within 1 s of each other land; the next from its front is turned like a guarded
blow (the clang is the tell) and the foe answers at once with its quickest attack. A pause, a heavy, a counter or a
blow from behind still lands. `tools/story-curve.cjs CLIMB=1 LEVEL=gull-rock,corvel`: the masher loses more (Hob 64% to
100%, the ambush 77% to 99%), the patient bot is unchanged (8-59% a fight). Three Torchboys die in two blows each, so
`attack-turns`' masher still reads 10% there. `tests/mash-answer.cjs`.

## Movement and note 10 (built, pass 282)

Aleix: "the player walk is exactly the same as when the game was just boxes"; note 10: dashing to travel cuts you short.
- **A run:** dash held while moving runs at 6.8 m/s (walk 4.3); a dash pressed with no charge left runs on instead of
  doing nothing, and the press stays live, so a charge back within the input buffer still dashes. The run gives no
  i-frames and ends on any attack, a flinch or letting go (half a second after the key). Rush bots never hold dash:
  `rush-curve bosses 24` 325/360, as before.
- **Feet planted:** the walk cycle advances by distance, a step as long as the legs' swing reaches
  (`Player.gaitRate`, `CONFIG.player.gait`); it was a fixed rate, so the feet skated at a run. The run's pose
  (`playerGait`, `js/player-pose.js`) lifts the knees, bobs, twists, leans forward and trails the blade.
- **Turns:** `turnRate` 14 to 11 rad/s, a turn back takes about 0.3 s instead of snapping.
- **Check:** `feel-compare` with `MOVE=1` (walk and stop, turn and sidesteps, dash held to run, dash tapped), old v7.108.0
  against today, three blind judges (`combat-move-282`): FEEL 3/3, met. The old camera shows the player tiny, so the
  bar it sets is low. Their shared notes, for the next pass:
  - the run still reads only a little faster than the walk at the game camera: more lean and arm swing;
  - the stop settles straight into idle, with no braking step;
  - the turn has no visible lean or planted foot;
  - a held dash shows the dodge's blue burst before the run.

## Files

- `tools/feel-compare.cjs`: the scripted fight and its measures (`MOVE=1`: the movement script). `--summarise <json>...` re-reads earlier runs.
- `tests/combat-feel.cjs`: the dash's end keeps its speed; a blow begun in contact is not pushed back; bodies inside
  each other are still parted.
- `js/config.js` `CONFIG.player.rollExitKeep`, `js/combat.js` `separatePair`, `js/player.js` `leanStops`,
  `js/data/player.js` the light string's `hitstop`.

## Movement, pass 2 (pass 305)

- **The run reads as a run:** a longer stride (`gait.runSwing`), the chest pitched forward (`gait.runLean`), knees
  driven, the free arm pumping, the body lifting off each push (`playerGait`).
- **Stops and starts:** letting go at pace plants the lead foot, sinks the hips and rocks the chest back, deeper from a
  run (`brakePose`, `gait.brake`); setting off from still sinks and leans into a push off the back foot (`pushPose`).
- **Turns bank into the curve,** the head leading (`gait.bank`). `Rig.weightLean`'s turn lean leaned out of the turn
  (a sign); it now leans in, for foes too.
- **A blow begun in contact no longer steps back** (`blowLean`, `js/combat.js`): a blow's lean only stops the striker
  closing, measured from where the step began; stepped in from further off it still stands off by its whole lean.
  `tests/combat-feel.cjs` fails before (-2.13 m/s) and passes after. The masher is still hit: `attack-turns`' masher
  fight now gives the Torchboys four times the health and pools three seeds (they died in two blows, so the old single
  fight read 10%, 0%, 0% across seeds: the kill race, not the answer); after the fix 50%, 30%, 30%.
- **Locked-on movement follows the screen** (Aleix: "a weird camera/movement combo ... makes every single aspect of the
  game frustrating"): up went along the player-target line while the lock-on camera stands 0.55 rad off it, so every
  press went 31-35 degrees off the screen (a lock-on probe on the laptop; 0 after). Up is now the camera's view;
  left and right stay square to the line so a strafe still circles the target (35 degrees off the screen's right).
  Putting the camera on the line is the camera's own work (pass 304).
- **Judges:** three blind judges, old main against this pass on `feel-compare MOVE=1` (walk and stop, turn back, run and
  turn, stop from a run): all three preferred this pass on all four pairs. Their shared gap, the run barely different
  from the walk from behind, was then pushed further (lean 0.55, arm pump, bounce); one fresh judge: the new run reads
  clearly as a run (YES), its gap the arms flailing out sideways (narrowed after).
- Rush: `rush-curve bosses 24` 326/360 (282's 325/360).

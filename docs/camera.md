# The play camera (pass 325)

Aleix's notes, 2026-12-05:
- "Combat camera feels weird, it keeps going sideways"
- "overall camera smoothness, no harsh movements"
- "the distance, zoom, height, angle, copy famous games"
- "WASD movement feels too wrong, because the camera also moves to where the player is running"
- "the game is meant to be played with 2 hands on the keyboard"

## Reference numbers

Published numbers are thin. These were found in pass 325's web search. The fan wikis and mod pages refused automated reads, so some come from search excerpts.

| Game | What | Value | Source | Confidence |
|---|---|---|---|---|
| Elden Ring | default FOV | 48 deg vertical (about 76 horizontal at 16:9) | nexusmods.com/eldenring/mods/325; brgeeks.com/adjust-fov-elden-ring | medium-high |
| Elden Ring | LockCamParam defaults | camDistTarget 4.0 m, camFovY 43 deg, chrOrgOffset_Y 1.42 (look point height) | dasaav-dsv.github.io/libER, LOCK_CAM_PARAM_ST | medium (paramdef defaults, not shipped rows) |
| Elden Ring | LockCamParam | lockRotXShiftRatio 0.6 (lock pitch follows the target's height part way), rotRangeMinX -40 deg | same | medium |
| Dark Souls 3 | FOV | 43 is what the FOV-fix mod resets to (maybe the mod's value) | nexusmods.com/darksouls3/mods/10 | low |
| Dark Souls (1) | lock chase rates | 0.4 (XZ) and 0.3 (Y) per frame at 30 fps, so the turn follows closely with soft lag | gist.github.com/Meowmaritus/cba4bd018cc76d07a96eb9c4c2a59f49 | medium, other game |
| Sekiro | FOV | 70 (axis not stated) | dsogaming.com, the Sekiro FOV mod news | low |
| God of War 2018 | lock and assists | lock-on added late; the camera keeps targets in view during sideways moves (strafe assist) | a third-party summary of the GDC 2019 camera talk | medium-low |
| Lies of P | FOV and distance | not found | | |

What they share:
- the camera is close, about 2.3 player heights behind (4 m for a 1.75 m body);
- the FOV is narrow, 43 to 48 deg vertical;
- the camera aims at chest or shoulder height (1.42 m);
- when locked on, the camera turns with the player-to-target line, with a soft lag and no dead zone;
- the lock's pitch follows a tall target part of the way, so the view looks up at a big boss rather than climbing over it.

## Before and after

| | Before | After | Why |
|---|---|---|---|
| FOV (vertical) | 55 | 50 | Toward Elden Ring's 48. Kept a little wider because a 5 m boss must fit at our distances. |
| Distance (`zoom.default`) | 4.6 m | 4.2 m | Elden Ring is 4.0 m. Together with the FOV, the player is about 20% larger on screen. |
| Height (`zoom.heightRatio`) | 0.5 | 0.45 | A little lower. 0.42 hid the player behind Brann's deck edge on the camera walk. |
| Lock: off the line (`lock.side`) | 0.55 rad (31 deg) | 0.15 rad (9 deg) | The 31 deg rest was the "going sideways". A little is kept: Aleix did not want a straight camera. |
| Lock: shoulder and height | none | a 0.9 m sideways slide, and the camera 0.08 higher (a share of its distance) | Keeps player and target apart on screen without turning the view off the line. |
| Lock: turn | slack 0.12 rad dead zone, then exponential | critically damped spring (6/s) that also carries the orbit's own turn rate, capped at 4 rad/s and 14 rad/s² | No dead zone to stick and slip, no lag while circling, no jumps in speed. |
| Lock taken, switched or let go | aim, distance and pitch jumped to the new target | each springs at 7/s | A switch glides. |
| Tall target | camera raised 0.05 per m over 2 m | view tilts up 0.04 per m, at most 0.12 | The low "look up at it" framing. |
| Shake | a random jump every frame | a smooth 7 Hz tremor at 0.6 of the strength, easing out; none with reduced motion | |
| Keys: auto swing | swings toward any run, sideways included | only a run within 0.95 rad of the view (forward or diagonal), after 0.8 s, at 0.45 rad/s | |
| Keys: camera keys | none | U and O turn the camera (up to 1.9 rad/s, eased in and out), I brings it behind the player | |

## Keyboard design

Both hands are on the keyboard:
- Left hand: WASD, Shift, Space, Q, E, Tab.
- Right hand: J, K, L to attack, and U, I, O just above them for the camera.

This follows Dark Souls 1 on PC, which had the camera on the right hand's IJKL. Here J, K and L are taken by the attacks, so the camera keys sit one row up.

Movement stays camera-relative, but a held direction keeps the view it was pressed in (pass 305). Turning the camera with U or O makes the run take the new view as it turns, so W with O steers.

The automatic swing is slow and late. A swerve never spins the world, and a long straight run still ends with the camera behind the player. Strafing with A or D and backing up with S never swing it. The pad keeps the old gentle swing toward a run away from the camera.

Locked on, the lock frames the fight and the camera keys do nothing.

## How it's measured

Run `node tools/lock-camera.cjs`, on the laptop with `remote-test`. It does the following on Corvel's market:
1. Holds D, A and S unlocked for 3 s each, and measures how far the camera turned.
2. Locks on and strafes right 4 s, then left 4 s.
3. Switches target and strafes 3 s.
4. Lets go of the lock.

It measures the drawn camera's drift off the player-target line, its angular jerk (the change in turn per step) and its positional jerk (the change in speed per step).

The bars:

| Measure | Bar |
|---|---|
| held keys | 5 deg |
| drift mean | 15 deg |
| drift max | 22 deg |
| angular jerk | 0.6 deg/step |
| positional jerk | 0.3 m/step |

`--clip=<tag>` records the run and `--frames=<tag>` takes the four framing frames: explore, duel, pair and boss. `tools/camera-walk.cjs` checks tight streets and fights.

## Pass 325's numbers

These were taken on the laptop, before (main at 8de026a) and after.

`tools/lock-camera.cjs`:

| Measure | Before | After |
|---|---|---|
| A held 3 s | 86 deg | 0 deg |
| D held 3 s | 86 deg | 0 deg |
| S held 3 s | 124 deg | 0 deg |
| drift off the line in a locked strafe: mean | 18.8 deg | 13.1 deg |
| drift: p95 | 39.0 deg | 20.0 deg |
| drift: max | 39.1 deg | 21.1 deg |
| angular jerk, max | 1.16 deg/step | 0.53 deg/step |
| positional jerk, max | 0.88 m/step | 0.29 m/step |

On the rebased main (the new Corvel, stand-in foes), with the unlocked lean and the wall swing also eased, the drift mean is 13.8 deg, the max 19.6 deg, the angular jerk max 0.31 deg/step and the positional jerk max 0.24 m/step.

The remaining positional peak comes from the walk after the lock is let go, and it has not been tracked down.

`tools/camera-walk.cjs --level=corvel` (the whole island):

| Measure | Before | After (heightRatio 0.42) |
|---|---|---|
| camera jerk p99 | 0.227 m/step | 0.021 m/step |
| camera jerk max | 2.4 m/step | 1.07 m/step |
| view-turn change p99 | 0.62 deg/step | 0.4 deg/step |
| view-turn change max | 22.8 deg/step | 17.5 deg/step |
| jump finds | 13 | 5 |
| stair finds | 97 | 6 |
| cut finds | 5 | 2 |
| hidden finds | 4 | 10 (9 at 0.45) |

Most of the hidden finds were on Brann's gangway: 8 steps, about 0.13 s. The shipped height is 0.45, but it barely changed the count (9). The gangway is the next tight spot to fix.

Three blind judges looked at sheets of the clip and the four framings, asking which camera feels better in a fight: 3 of 3 picked the new one. All three named the same weakness. Close in, and against a big boss, the player's body sometimes covers the target, and the top of a 4 m boss reaches the frame edge. That is the next camera work.

Clips are in `docs/scorecard/now/`: `lock-camera-before.mp4` and `lock-camera-after.mp4`. Framings are `framing-<moment>-<before|after>.jpg` in the same folder.

No reference game frames were downloaded. Downloading them needs Aleix's OK, so the judges compared against the numbers above and the games' known feel.

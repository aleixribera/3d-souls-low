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
| Keys: auto swing | swings toward any run, sideways included | only a run within 0.95 rad of the view (forward or diagonal), after 0.8 s, at 0.45 rad/s | Replaced in pass 361: the camera now follows every run (see "The rule now"). |
| Keys: camera keys | none | U and O turn the camera (up to 1.9 rad/s, eased in and out), I brings it behind the player | |

## Keyboard design

Both hands are on the keyboard:
- Left hand: WASD, Shift, Space, Q, E, Tab.
- Right hand: J, K, L to attack, and U, I, O just above them for the camera.

This follows Dark Souls 1 on PC, which had the camera on the right hand's IJKL. Here J, K and L are taken by the attacks, so the camera keys sit one row up.

Movement stays camera-relative, but a held direction keeps the view it was pressed in (pass 305). Turning the camera with U or O makes the run take the new view as it turns, so W with O steers.

Pass 361 replaced the automatic swing of passes 325, 335 and 343 (A, D and S held never turned the camera). See "The rule now" below.

Locked on, the lock frames the fight and the camera keys do nothing.

## The rule now (pass 361)

Aleix, third play of Corvel (2026-12-05): "I keep walking in the opposite direction of the camera and it doesn't move",
"I am running laterally, and the camera doesn't straighten up", "The mouse is meant to never be used, so the player will
never rotate the camera by themselves", "After clearing a zone, it always gets stuck looking backwards", and small
left-right taps on a straight run cause "this whole shaking". `VISION.md`: the camera turns itself, smoothly, to sit
behind where he runs, straightens up when he runs sideways, faces the way on after a fight, and never shakes.

- **Unlocked, the camera follows every run** (`Game.followRun`, `CONFIG.camera.follow`), as Elden Ring's and Zelda's
  free cameras do. It aims at the run's heading smoothed over 0.45 s, turns at up to 1.5 rad/s (full from 0.8 rad off,
  nothing inside 0.06), its turn speed springing at 6/s and capped at 3.5 rad/s2, and eased in over a run's first
  0.5 s. Running straight back at it, it keeps the side it began turning on. All devices alike: keys, pad, touch.
- **The run is not bent by it.** A held direction keeps the view it was pressed in (pass 305), so S or D held runs
  straight on while the camera comes round behind; the next key takes the new view.
- **No whip:** a tap of S from standing turns it about 3 deg. Standing still, the smoothed heading settles back on the view.
- **No shaking:** the aim's lead into the run is eased (`leadRate` 2.5/s); it used to follow the velocity at once, so
  every tap swung the aim sideways.
- **After a won fight, or a scene with a goal: a soft hold** (`Game.faceWay`, from the zone's gate opening in
  `js/game-level.js` and from a scene's `then.goal` in `js/story-cutscene.js`; Aleix: "after fights/events, the camera
  should stay kind of locked to the point of interest or direction forward ... once the player moves that way, unlock
  its subtle lock"). The camera turns to the way on (up to 2.6 rad/s) and holds there while he stands or turns; held
  keys take the view while it turns, so forward alone walks on. It lets go into the follow once he has run toward it
  for 0.5 s, or elsewhere for 1.5 s, or at once on a lock on a living foe, U, O, I or the mouse. Both turns are near
  critical damping (rate / full about respond / 4); the first try overshot 21 deg.
- **Locked on is unchanged** (passes 325 and 335): the follow rests while a lock frames the fight.
- U, O and I still work; the mouse and the right stick hold the follow off for a moment, as before.

`node tools/camera-follow.cjs [--clip=<tag>]` (open ground in Corvel's market, unlocked, the game's own input):

| Check | Bar | Before (main e28271cd) | After |
|---|---|---|---|
| S held 3 s: view off behind the run | 30 deg | 180 | 4.0 |
| D held 3 s: view off behind the run | 30 deg | 71.9 | 2.8 |
| S tapped 0.2 s: most the view turns | 10 deg | 1.6 | 2.9 |
| W 6 s with D/A taps: view yaw reversals (player's facing) | no more, gap >= 0.8 of his | 8 (8) | 8 (8) |
| the same: mean size of a view swing | | 10.9 deg | 3.7 deg |
| the same: camera sideways reversals (player's) | no more | 7 (7) | 8 (8) |
| each Corvel zone won, camera looking straight back: view on the way on | 30 deg within 2 s | stays looking back | 1.25 s, 1.6 deg at 2 s, all 10 |
| then W alone held 3 s walks toward the way on | | | all 10 |

Clips: `docs/scorecard/now/camera-follow-before.mp4` and `-after.mp4` (S held, D held, S tapped),
`camera-taps-before.mp4` and `-after.mp4` (the straight run with taps; the held keys are written bottom left), and
`camera-won-after.mp4` (the market won with the camera looking back: it turns to the stair, holds, then W walks up it).

`tools/lock-camera.cjs` no longer fails on the held-key turn (it reports it; those phases are a free run into the
market's wall now). Locked, nothing changed: drift mean 13.81 and max 19.56 deg (pass 343: 13.8, 19.6), cover 0.003,
0.067 and 0 (pass 335: the same).

Every built level and Boss Rush (the VISION rule for shared systems):

| Where | Check | Before | After |
|---|---|---|---|
| Gull Rock yard | `camera-follow --level=gull-rock`: S, D held; S tap | | 4.1 and 0.7 deg off behind; tap 2.9 deg |
| Gull Rock | the taps run (it leaves the yard down the jetty into the ship's sail) | | yaw reversals 7 (player 8), gap 27 steps against a 28 bar: fails by one step at the sail |
| Gull Rock | `camera-walk --level=gull-rock`: jerk p99, max; jump finds | 0.032, 0.092 m/step; 2 | 0.015, 0.067; 1 |
| Corvel | `camera-walk --level=corvel`: view-turn change p99, max | 0.17, 19.9 deg/step | 0.08, 16.0 |
| Corvel | the same: camera jerk p99, max | 0.006, 1.15 m/step | 0.013, 2.24 |
| Corvel | the same: hidden, cut, jump, stair finds | 3, 5, 7, 0 | 8, 10, 5, 4 |
| Boss Rush, Pillager Captain, 14 s, bot (`rush-clip` PROBE, laptop) | locked share, occluded, camera too close | 1, 0, 0 | 1, 0, 0 (`camera-rush-before.jpg`, `-after.jpg`) |

**Open (pass 361):** on Corvel's walk the follow now swings the camera behind a sideways run on the pier's stone stair
(x 137 to 166, z -42) and at the beach wall (24, -60): 5 more hidden and 5 more cut steps there, 4 stair jolts, and a
2.24 m/step snap. The proximity soft hold ("when the player gets close" to a point of interest) is not built.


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

## Pass 335: the foe kept clear close in

- **Close in, the foe clear of the player** (`lockClear` in `js/game-view.js`, `CONFIG.lock.clear`): while locked on, the camera works out whether the foe's chest would sit under the player's head on screen. If it would, the camera slides further out to the side, up to 1.1 m, and then rises, up to 1.2 m. God of War and Elden Ring do the same: the player low and to one side, the foe beside his shoulder. The framing springs carry the change, and from about 4 m out nothing changes.
- `tools/lock-camera.cjs` measures `cover`: the share of the locked foe's body, hips to head, that the player's own drawn figure hides. It casts rays at 15 points, against his meshes. It adds a close orbit (a foe 2.4 m off), a big orbit (Brann 4.5 m off) and a `close` frame. `--base` turns the clearance off, for a before on the same build.

| `lock-camera` (PC, same build) | `--base` | pass 335 |
|---|---|---|
| cover, close orbit (mean share hidden) | 0.217 | 0.067 |
| cover, `close` frame | 0.13 | 0 |
| cover, 4 m strafes, Brann 4.5 m | 0.003, 0 | 0.003, 0 |
| A, D and S held 3 s | 0, 0, 0 deg | 0, 0, 0 deg |
| angular jerk max (pass 325's phases) | 0.309 | 0.309 |
| positional jerk max (pass 325's phases) | 0.245 | 0.245 |

Three fresh blind judges each picked the pass 335 `close` frame (3 of 3): "the foe's head, chest and sword arm are clear". The duel, pair and boss frames are the same picture in both versions, because the clearance does not reach 4 m.

All three named the same gap: the framing spot at (70, 6) has the market's low stone wall behind the player. It fills the bottom third of the frame and cuts him off at the knees. That is the next camera item.

**Not done:** Corvel's pier stair (pass 329, frame `camwalk-corvel-5740-before.jpg`). Walking up it, the run is sideways to the camera, and a sideways run never swings the camera (pass 325). Its boom is held at 0.21 of its length, so the camera sits on his back. Every boom test from his head fits whole (a probe of `boomFit` and `boomShare` there reads 1). The shortening comes from somewhere else in `placeBoom` and has not been found.

**Not done:** Brann's gangway. The walk still finds the same 6 hidden steps there. Walking up it, the camera stands beside the run, south of the gangway, because a sideways run never swings it (pass 325). The thing between the camera and his chest is the gangway's drawn rope rail. A probe found it at y 5.07 to 5.25, above its collision box, which tops out at 4.9. A lift over low solids on the camera-to-chest line, tried in this pass, left those 6 as they were (the drawn rail stands above the box it tests), so it was taken out. The likely fixes: let a long sideways run swing the camera slowly, or give the rail's box its drawn height.

## Pass 343: the pier stair, rails, and scene glides

- **The pier stair, found.** `boomShare` also tests the boom from where the player will be in 0.35 s. It tested it from his head height now, but up a stair the floor there is higher, so that boom started inside the steps. It read 0.15 every few steps; the boom springs in fast and out slowly, so it stayed near 0.21. Now the look-ahead boom starts from the head height at that point. On `tools/camera-walk.cjs --level=corvel`, stair finds went from 6 to 0, the camera jerk p99 from 0.021 to 0.006 m/step, and the view-turn p99 from 0.39 to 0.17 deg/step. The other counts stayed the same: hidden 9, cut 5, jump 5.
- **Rails count for the camera** (`boomFit`, `CONFIG.camera.railTop` 0.3 m, the drawn rail over its box, no margin). The camera still looks over a rail from above. It no longer stands below one, beside a gangway or a stair, with the rail between it and the player. In pass 338's fresh play, Brann's scene began like that, with the rail filling the screen (`docs/camera-343/brann-start-before.jpg`).
- **Glides kept clear** (`js/story-cutscene.js` `clearGlide`). The glide in and the glide back ride a boom from an anchor that slides between the player's head and the shot camera. The boom eases in fast and out slowly, never passes the hard margin, and lands exactly on the play camera. `tools/scene-glide.cjs` plays all six Corvel scenes the way play starts them, with `--yaw` turning the play camera off the walk. Before and after: no step inside a box, through a drawn surface or with the near plane cutting geometry. Glide jerk is unchanged, at most 0.014 m/step.
- `tools/lock-camera.cjs` (laptop): A, D and S held turned the camera 0, 0 and 0 deg. Pass 325's phases: angular jerk max 0.309, positional 0.245, both the same as pass 335.

**Still open:**
- Gangway: the walk's 7 hidden steps up it remain. They are hidden by a merged stone mesh, and the collision boom reads clear.
- Gemini's start: the play camera stands behind the brazier on Brann's deck, which has no collision box (`docs/camera-343/gemini-start-after.jpg`).
- Fades for foes between the camera and the player.
- The market's low wall.

Fresh-play runs are not the same twice (the bot fights differently), so before and after frames of one beat show different moments.

## Pass 345: a foe between the camera and the player thins

- **The fade** (`js/foe-fade.js`, `CONFIG.camera.see`): each drawn frame, a foe whose body (an upright cylinder, 0.25 m wider)
  crosses the line from the camera to the player's chest or head thins to 0.3, eased at 9/s. Its materials turn
  transparent and stop writing depth, so the screen's ink draws no lines inside it; its own ink shell hides. The locked
  foe and bosses stay whole (pass 218's rule; the player's silhouette shows through them). In a scene the line runs to the
  shot's aim. Both programs compile behind the loading screen (`visuals.hooks.warm`); nothing is allocated per frame.
- Tried and dropped: a screen-door dither (the depth ink inked every hole: the body went black); a ghost that still wrote
  depth (inner ink lines, "like an x-ray"); thinning a foe in front of the locked one (3 of 3 blind judges picked the
  whole pair: "a muddy see-through smear").
- `node tools/foe-fade-frames.cjs [--base] [--tag=]`: fixed setups on the cliff road and in the fort, foes placed and
  held, frames to `docs/camera-345/fade-<setup>-<tag>.jpg`; `--base` turns the thinning off on the same build.
- Judges on `fade-fort-behind` (before A, after B, blind): 2 of 3 picked the fade. All three named the same gap: the
  see-through foe reads as a muddy double exposure over the player.
- The camera itself is unchanged in this pass, so pass 343's walk, glide and `lock-camera` numbers stand.

**Still open (cut, `BACKLOG.md`):**
- Gangway: the walk's 6 hidden steps (6567-6572) have the camera at (98.4, 5.3, -48.2), over the water south of the
  gangway, boom 1, with no solid near; the ray hits a level-wide merged mesh (`#3b3a3c`, the island's dark stone) 1.3 m
  from the camera. Next: find which drawn stone that is (split it, or give it a camera box).
- Gemini's start: a stern-house box (the ship's drawn house, `js/sea-dress.js` ship()) was tried as a prop solid, but
  `tools/scene-glide.cjs` from the deck by the stern did not reproduce pass 338's frame, so it was left out unproven.
- The market's low wall.

## Pass 348: the foe between camera and player, drawn as a pale halftone

- **The look** (`js/bodykit.js` `seeThrough`, `js/foe-fade.js`, `CONFIG.camera.see`): a foe on the line from the camera to
  the player's chest or head is drawn as a pale grey-blue screen of dots (`amount` 0.12 of the screen kept, on a 4 px
  grid) with its edge in the same flat ink (set after the style's shading, so no band, glow or hit tint changes it), writing no depth and drawn after every solid body. The player keeps his own colours and the
  screen's black ink line, so he is the strongest shape there. One program for whole and thinned (a uniform), so a
  thinned foe compiles nothing; the depth pre-passes (`js/ultra-post.js`, `js/style-lab.js`) skip it, so no ink lines
  are drawn inside it on Ultra either.
- Tried, by frames (`node tools/foe-fade-frames.cjs --see='{...}'`): dots in the foe's own colours (5 px, 0.45) read as a
  coarse double exposure; dark ink dots with a dark rim drew the foe's inner edges as a black scribble over the player
  (round 1: CLEAN 1/3, READABLE 0/3); the player's see-through twin in his own colours, the foe kept solid, left him a
  dark lump on the foe's back.
- Judges on `docs/camera-348/fade-fort-behind-after.jpg` (`tools/judge-round.cjs`, check `foe-fade-348`), round 2:
  CLEAN 2/3, READABLE 3/3. Their polish notes: faint inner lines remain (the rim is drawn where each part turns away),
  the foe has no single outer outline, a lit glove or shield stays bright.
- Before: `docs/camera-348/fade-fort-behind-before.jpg` (pass 345's see-through). Ultra: `fade-fort-behind-ultra.jpg`.
- In-page test: `Foe halftone`.
- Known, not fixed: the foe writes no depth, so its own far parts (the back arm) draw over its near ones; their edges
  are the faint inner lines the judges saw. A depth-only draw of the foe first would fix it (a second draw per thinned foe).
- **Brann's gangway, found.** The "merged dark stone" was `MAT.iron`: the dock's way marker (a fire bowl on a post either
  side of the way on, drawing only, pass 283) stood on the gangway itself, its south bowl between the camera over the
  water and the player. Moved to the pier's end, wide of the gangway (`js/levels/corvel.js` dock `way`, x 101, width 13).
  A camera box for every way post was tried first: the player walks through the posts, so the boom snapped in as he
  stepped clear of one (market jump, beach cuts 5 to 11); dropped.
- `tools/camera-walk.cjs --level=corvel` (it now prints where a hidden ray hit), before and after: hidden 9 to 4 (the
  gangway's post 6 to 0), cut 5 and 5, jump 7 and 7, stair 0 and 0. The camera code is unchanged, so pass 343's
  `lock-camera` numbers (A, D, S held 0 deg; jerk 0.309 and 0.245) stand.
- Left: 2 hidden steps at the gangway's head (Brann's deck edge, `#c89a3a`), 2 on the beach (24, -60, a wall);
  Gemini's start behind the brazier and the market's low wall were not reached.

## A tall boss kept whole (pass 381)

At fight range the lock framed a boss by its `height` alone, so a figure drawn taller than that (the Bell Warden's bell
and frame, 1.54x his height; antlers, hats, crowns) went up behind the boss bar: Boss Rush hid the Warden's head and
bell in 60 of 60 samples. Now each boss carries `frameTop` (its drawn top as a share of its height, measured by
`node tools/boss-framing.cjs practice`, which prints `tall`), and `Game.lockTop` (js/game-view.js) keeps that top under
`CONFIG.lock.top.room` of the screen's upper half and the player's feet above `feet` of its lower half: the view tilts up
first, then pulls back (at most `pull` m; never past a wall that holds the boom short; a Finishing Blow's shot wins).
Before and after on every boss in Practice, Corvel's Brann in his level, and the Warden in Boss Rush alone and online:
`docs/bosses/bell-381/framing-before.json`, `framing-after.json`, `framing-rush-after.json` (Rush: hidden 0-16 of 60,
was 56-60). Test: in-page `lock-on camera: a tall boss stays whole`.

## Pass 392: sights, the boat after the helm scene, the taps run

- **Sights** (`Game.nearSight`, a level's `sights: [{ id, x, z, r }]`, `CONFIG.camera.follow.sight`; Aleix: "Kind of lock
  the camera into that when the player gets close, just like games do it, and then, once the player moves that way, unlock
  its subtle lock"). Stopped 0.4 s within a sight's `r`, out of a fight and unlocked, the camera turns to it (up to
  1.1 rad/s) and holds while he stands; the next key takes that view, so W walks to it; 0.8 s walking toward it (or away)
  lets go. Nearest wins; each holds once until he is 1.3 r away. Gull Rock: her gangway (r 7) and her wheel (r 6); Corvel:
  Brann's gangway foot (r 14) and her wheel (r 8). Never while he runs: the first try turned it mid-run toward Gull Rock's
  gangway, a tap took that view, and he ran up it with the boom crushed on his back.
  `node tools/sight-hold.cjs --level=<id> [--clip=<tag>]` checks each sight from 0.6 r off, the camera looking straight
  away: Gull Rock gangway faces it in 3.2 s, helm 3.8 s, no overshoot, held, W lets go in 0.9 and 1.6 s.
  Clips: `docs/scorecard/now/camera-sight-gull-rock-gangway-after.mp4`, `-helm-after.mp4`.
- **After "Take the helm" the camera faces the boat.** Fresh-play showed it facing the yard: the course ends locked on a
  straw dummy, so the lock framed the dummy and dropped the hold. A scene whose goal lies more than
  `CONFIG.storyRun.goalLock` (3 m) from the locked foe now lets the lock go (`js/story-cutscene.js` placeThen). Test:
  Gull Rock's "the course done" (locks a dummy first; camera within 0.2 rad of the helm a second on).
- **Gull Rock's taps run** (W 6 s with D/A taps): camera yaw reversals 7 at a 27-step gap against a 28 bar (the player's
  35 x 0.8). Not the sail: the follow chased each tap's small heading change. Its dead zone is now 0.1 rad (was 0.06)
  and a run under 1.5 m/s (a slide along a rail) counts as standing: gap 30, passes. Corvel's taps and the back/side/tap
  bars still pass (back 5.6, side 1.6 deg off behind at Gull Rock).
- **A free turn gives way to walls** (`Game.wallYield`, `follow.wall`): the follow slows where the boom 0.4 rad on fits
  under 0.8 of its length and less than here, and stops by 0.4 (walls, ledges, roofs and gates; props never stop it).
- **Up a stair from him, the camera climbs** (`CONFIG.camera.boom.uphill` 0.7, placeBoom): the pier stair's finds were
  the follow turning the camera round behind him on the stair, where at its plain height the steps between hid him
  (boom 1, the drawn stair mesh on the line). It now keeps 0.7 of the rise from his floor to its own over him.

`tools/camera-walk.cjs` (this PC, same walk, main d8b73520 before):

| Level | Measure | Before | After |
|---|---|---|---|
| Corvel | hidden, cut, jump, stair finds | 7, 10, 5, 4 | 4, 2, 7, 3 |
| Corvel | camera jerk p99, max (m/step) | 0.013, 2.244 | 0.012, 1.151 |
| Corvel | view-turn change p99, max (deg/step) | 0.08, 15.74 | 0.08, 15.98 |
| Gull Rock | hidden, cut, jump, stair; jerk max | 0, 0, 1, 0; 0.067 | the same |

The pier stair's 5 hidden and 8 cut steps are gone. Left: the beach corner at (24.4, -60) (the walk threads round the
wall's end, the boom crushed to 0.02 there: 2 hidden, 2 cut, 2 jumps, all on main before 361 too), the gangway's head (1
hidden, Brann's deck edge), and small jumps (jerk 0.07 to 0.19 m/step; none over 1 m). The 1.15 m/step max is the walk's
step through a scene cut.

`tools/camera-follow.cjs`: Gull Rock all pass (was: taps failed); Corvel all pass. Lock-on is untouched (the follow
and sights rest while locked); Boss Rush (`tools/boss-framing.cjs alone online`, Bell Warden): hidden 14, 1, 3, 7 of 60
against pass 381's 8, 0, 0, 16 (the bot fights differently each run).

Frames: `docs/camera-392/helm-way-before.jpg` and `-after.jpg` (fresh-play, play again after "Take the helm": the yard
before, the boat after); `docs/camera-392/sight-gangway-sheet.jpg` (stopped on the jetty facing away, held on the
gangway, then W walks up it).

## Pass 406: the camera settles behind where he faces (Aleix's note 13)

- Standing (`CONFIG.camera.follow.settle`, `Game.followRun`): after a run, a turn on the spot or a blow that turned him,
  the camera turns behind his facing at once (no pause after the run's own turn, so no stop-start), at up to 2.4 rad/s,
  keeping its side near 180 degrees. A camera key (U, O, I) disarms it until he moves or turns; a way-on or sight hold
  wins (`Game.sightDue`: it waits for a sight about to hold), and a hold that runs out leaves the view where it held.
- A foe winding up or striking at him within 4 m (`Game.swingAtPlayer`; a tutorial dummy's blow) is turned to instead,
  set 0.6 rad off his shoulder so his body never hides it, and held 2.5 s past its last swing (no swing back between blows).
- `tools/camera-follow.cjs` (`--before`: the settle off), laptop: S tapped 0.2 s (a turn on the spot, 123 deg off at the
  release): never within 20 deg before -> within 20 deg in 1.08 s, no overshoot, no reversal; D held 1 s then still (33
  deg off): never -> 0.22 s (Gull Rock), 0.33 s (Corvel). Back, side, tap whip (3.6 deg), taps and Corvel's way-on all ok.
- Not worse: camera-walk finds (hidden, cut, jump, stair) before/after: Gull Rock 0,0,1,0 / same; Corvel 4,2,5,3 /
  4,2,3,4; Mosshorn 0,0,0,4 / same; Hook Rock 0 / 0; Hushfall hidden 6 / 6. lock-camera ok; sight-hold Gull Rock ok;
  sight-hold Corvel fails the same before and after ("helm: no floor near it": the tool's spots predate Corvel's
  rebuild). Boss Rush framing desktop fails before too (online 14/60 hidden before, 10/60 after; locked, unchanged code).
- Tutorial (`tools/fresh-play.cjs --tutorial --unlocked`, a frame per task ready and done,
  `docs/camera-406/tutorial-tasks-*.jpg`): a fresh reader named 1 hard task with the plain settle (dodge: the swinging
  dummy behind the camera), 4 when turned straight at the attacker (his body hid it), 2 now: block (the first swing
  starts before the view has turned) and switch (the two dummies stand in one line, far off).

## Pass 412: the freeflow camera (docs/combat-freeflow.md "Camera")

- **A fight frames itself** (`Game.frameFight`, `CONFIG.camera.group`): the foes fighting the player within 10 m,
  unlocked, own the camera's turn; the follow and the settle rest ("never chases the player's facing"). It turns only
  to bring a foe past 0.75 of the half width back in (a crowd too wide: centred on it), measured from where the camera
  really hangs (behind the player, looking at the aim). One foe: it comes round behind the player facing him, to within
  `duelDead` (0.22 rad) of the line. Its turn speed eases (`turnEase` 3/s) toward 2x the shift, at most 1.1 rad/s.
- **A crowd widens it:** three or more foes (two weigh 0.6, eased at 1.2/s): the aim goes 0.4 of the way to their
  middle, the boom 1.6 m further back and as far as fits them all (at most 6 m), the view 0.12 higher; the lean toward
  the nearest foe gives way to it.
- **A boss** keeps the lock's framing (pass 325's line, 335's clearance, 381's `frameTop`); pass 408 takes the lock
  keys out, so only a boss is ever framed that way.
- **The sidestep** (`Game.moveInput`, `CONFIG.camera.sidestep`): A or D (alone or with W or S; a stick pushed across
  from rest) is a sidestep for its first 0.7 s: he keeps his facing (`mv.side`, Player's walk), the follow holds, the
  aim leads nowhere and is smoothed at the camera's own rate (eased between rates), so the view keeps its heading.
  Held longer it is a run: he turns, the follow eases in from nothing and swings the camera round. A stick turned
  across while it already pushes is a turn, not a sidestep.
- **Keys:** U and O are gone from the camera (`keyLook`); I (pad R3) still swings it behind. The mouse and the right
  stick (`mouseLook`, `stickLook`) turn it and hold the automatic camera off `CONFIG.mouse.holdTime` s, after which the
  follow or the fight framing eases back in.
- Checks: `tools/camera-follow.cjs` (new phases `sidetap`, `sidehold`), `tools/crowd-camera.cjs` (a 7-foe crowd and
  the Bell Warden, clips (now pass 421's: `docs/scorecard/now/camera-crowd-421.mp4`, `camera-boss-421.mp4`)), in-page `camera frames a
  crowd wide` and `Keys:`.
- Measured (pass 412): `camera-follow --level=gull-rock --no-sidestep` against after: A tapped 0.25 s turned the view
  86.9 deg (the settle swung it behind his new facing) -> 2.0 deg, his facing 79.5 -> 0; A held, its first 0.7 s
  44 -> 0.6 deg, then the swing to 90 deg. Corvel: tap 2.0, hold 0.5 then 81 deg at up to 74 deg/s. Note 13 kept:
  S tap settles within 20 deg in 1.08 s, D held 1 s then still in 0.8 s, no overshoot or reversal (both levels).
  Gull Rock's yard walls snap the boom on a held sideways run before and after (806 / 939 deg/s peak): not the sidestep.
- `crowd-camera --clip=412`: 7 foes, the camera 9.9 m off him (close: 4.2), 87% of the crowd on screen on average
  (every foe at once 48-99% of steps, with the bot's path), its turn 267 deg while his facing turned 2726 deg; Bell
  Warden framed all 600 steps, his top and the player's feet in frame 98-100%; no cut (0.09 deg/step). Open: a foe that
  circles close behind the camera still leaves the frame for a moment.
- camera-walk (hidden, cut, jump, stair) main -> after: Gull Rock 0,0,1,0 -> 0,0,0,0; Corvel 6,2,1,1 (main after pass
  404) -> 6,2,1,1; Hook Rock 0 -> 0; Hushfall hidden 6 -> 6; Mosshorn 0,0,0,4 -> 0. boss-framing: practice all ok,
  online desktop and phone ok, alone desktop ok; alone phone 13/60 hidden (the lock's code is unchanged; it failed
  before too, pass 406's notes).

## Pass 421: the foe behind the camera, and the pier stair

- **The circler, measured.** `crowd-camera` now counts every blow by when it opens (wind-up to active): `blind` if its
  striker is off screen then, `windOff` the share of its wind-up spent off screen. New phases: Corvel's own crowd (Dock
  Thugs all round him, the bot fighting them) and scripted circlers: he stands still against one foe or three while one
  more walks round him from his side to behind him and swings there (Hollow Soldiers, Dock Thugs whose red Tackle runs
  in from a few metres, quick Rogues; each way round, at rings from close to beside the camera). Every phase starts from
  one seeded random (`--seed`), so a before and an after play the same fight.
- On main the circlers were already kept: after the first second's settle, no foe off screen in any of the 11 runs, and
  no blind blow (offSteps 0, blind 0, before and after). In the bot's fights: 0 blind of 2-5 in the Hollows' crowd and
  0 of 21-43 in the Dock Thugs', with one exception in an unseeded run: the bot backed into the market's wall, the boom
  crushed to 2.9 m, and a thug 1.2 m beside the camera opened a blow off screen. That one is open (BACKLOG).
- Two tries changed nothing measurable and went: framing each foe where its walk would be half a second on (offSteps 0
  either way, and the camera swung further), and never centring a too-wide crowd with a foe winding up outside (no
  scripted crowd, even one ringing him round his right and his back, ever left that foe out: the boom's pull fits it).
- **A near cut in the crowd, gone.** A Dock Thug (tall enough for `clearView`) crossing the boom's line flipped its push
  from one side to the other, and the swing's speed jumped: the thugs' fight read 0.357 deg/step against the 0.3 bar.
  The swing's change is now capped (`clear.accel`): at 8 the same seeded fight read 0.156; at 5 (kept: the smoother, and
  the Corvel walk's counts the same at both) 0.108 at 1280x720 and 0.105 at a phone's 844x390, every circler off screen 0
  steps and blind 0 at both widths (frames `docs/scorecard/now/camera-circler-421.jpg`, `-phone.jpg`: a Dock Thug's red
  Tackle winding up from behind him, in frame).
- **The pier stair.** Walking down it, his head sank below the landing behind him, `ceilingAt` (searched from his head)
  read the landing as a roof over the camera, and the camera dropped 2.1 m into the steps in one step (step 5404: hidden
  2, stair jolt 1, offset jerk 2.78 m/step). A floor the camera already stands over, in clear sight of him, is now its
  floor (`placeBoom`; never on a snap; the floor under it is found from its own height too). Frames
  `camwalk-corvel-5404-before421.jpg` / `-after421.jpg`; in-page `Corvel: walking down the pier stair`. camera-walk Corvel: hidden 6 -> 4, cut 2 -> 2, jump 1 -> 1, stair 1 -> 0, offset jerk max 2.78 ->
  1.17, view turn max 21.75 -> 14.33. What is left is the beach wall at the start (24, -60: his back to it, boom 0) and
  one step at 94, -44 (a drawn plank with no collision). Gull Rock, Hook Rock, Hushfall, Mosshorn: 0 finds (laptop).
- Note 13 kept: `camera-follow` ok on Corvel and Gull Rock (settle behind his facing, sidestep, taps); the input-schemes
  smoke's mouse and pad rest and glide back ok (laptop).

## Pass 429: tight spots (a crowd backing him into a wall)

- **Measured.** `crowd-camera` has tight spots now (`TIGHT`: Corvel's quay wall and rail, the market's wall and a market
  corner, a Hauler with Dock Thugs at each). Phases: `tight` (the bot fights them there), `pinned` (he stands with his
  back to the wall and the gang comes at him: the same fight before and after, since nothing of his changes it) and
  circlers at each spot. Each blow records whether it opened off screen, with its wind-up cut by a wall or a body
  (`veil`, chest and head rays), or seen too late. The bot's fights proved too noisy to compare (bot paths follow the
  camera); `pinned` is the measure.
- **Why it failed.** Backed to a wall, the boom fits only a metre or so, the camera stands at his shoulder, and a 60
  degree frame from there holds what is in front of him and little else: a Hauler a step to one side of the camera
  winds up unseen. The old turn (`frameFight`) turned by bearings from the player, which at that range say nothing
  about the camera's frame, and `clearView` pushed the camera along the wall away from the crowd.
- **What changed** (`js/game-view.js`, config `camera.group.tight`):
  - `tightFrame`: when the boom is crushed in a fight, the camera tries headings either side of its own, scores each by
    how much boom fits there and which fighting foes would be in that frame (one winding up or striking counts more),
    and turns toward the best, eased in and out, its speed and its change capped like the clear swing's. While it
    works, `frameFight`'s turn and `clearView`'s push give way to it. Off in the open: the boom is long there.
  - The look-down cap: crushed and high, the camera looked at his feet; now its aim moves ahead along the heading so
    the frame never tips below a set angle in a fight.
  - The frame widens in a fight while the camera stands close to him (`fovAdd`, eased), and the sim camera (`viewCam`,
    which the foes' `sees` and the turn picker read) widens with the drawn one.
  - The way-hold (`wayOn`, after the beach fight) drops in a fight. It was meant to drop on lock-on, which freeflow
    never has, and it kept pulling the view into the wall.
- **Result**, `crowd-camera --only=pinned`, seeds 777 and 101, four spots, 20 s each (origin/main -> this pass):
  foes in frame 0.67 -> 0.93 of the time; camera within 2 m of him 0.46 -> 0.05; blows opened unseen 12 of 55 -> 3 of
  63; worst turn change 0.11 -> 0.14 deg/step (bar 0.3). Frames `docs/scorecard/now/camera-pinned-<spot>-429.jpg`,
  `-429-phone.jpg`, before `-main429.jpg`.
- **Open fights as before** (laptop, seed 777, main -> this pass): Hollows' crowd foes seen 0.82 -> 0.91, Dock Thugs'
  0.95 -> 0.92 (bot fights: noise), the 11 circlers 0 blind both, the Bell Warden framed 599 of 600 both and whole 1 ->
  0.96, worst turn change the same (0.10 / 0.16 / 0.22). `camera-follow` Corvel and Gull Rock ok (note 13), the
  input-schemes smoke ok, the camera in-page tests 22 of 22.
- **Review fixes:** the way-hold drop asks the foes as they are now (last step's count still held the foe that just
  died, and dropped the hold `faceWay` had just set); the mouse or stick stops the tight turn at once; a snap and a
  lock clear it; the frame's width in the sim reads `CONFIG.camera.fov` plus `fovAdd`, never the drawn camera's feel
  kicks; the widening needs a crushed boom (a short zoom, a cramped zone's view, a Finishing Blow's push-in stay as
  they were); `crowd-camera` no longer counts a step at rest as a hit-pause, so a turn starting from rest is measured.
- **Tried and dropped:** a wall-yield in `frameFight` (held the camera crushed longer), turning by bearings from the
  camera with a strike weight (more crushed time, more blind blows), a wider search or a heavier strike weight (inside
  the noise). On the beach wall: a shoulder offset at a wall's end, a margin on the boom at the start, a pivot clamp:
  each made the walk's count the same or worse.
- **Open:** the market corner's Hauler, its wind-up opening a step beside the camera or seen late, before it has turned (1 to 2 of
  about 7 there); a thug at the quay wall striking from right beside the camera (1 in 63). The beach wall at Corvel's
  start (24, -60) still hides him on `camera-walk`: the walk passes a hand's width from the wall's slanted end and the
  boom has to turn half a right angle in about half a second; this pass's changes are fight-only, so the walk's counts
  are the same (hidden 4, cut 2, jump 1). The fix likely sits in the level's corner or the walk's path.

## Pass 450: the whole boss in view, by hand too

- **The bug** (Aleix on v7.309.0, "Boss not visible when playing", `docs/story/aleix-shots/2026-12-05-brann-offscreen.webp`):
  Brann close in front, his legs on screen, his head and weapon behind the boss bar. Freeflow frames a boss by itself
  (the lock), and a look by hand (`handLook`: the mouse or the stick) lets that frame go for the rest of the fight. The
  free camera then framed only the player, and pass 381's framing (`lockTop`: tilt, then pull back) never ran. A tall
  window (his was 661 x 951) made it worse.
- **What changed** (`js/game-view.js`): unlocked, the nearest boss fighting him (`frameBoss`) still gets `lockTop`'s
  tilt and pull-back through the framing springs, weighted by how squarely the view faces him (behind the camera, none).
  The framing's top is now the higher of `frameTop` and the boss's drawn weapon now (`weaponTop`: each weapon mesh's few
  farthest bind-pose points carried through its bones), plus `CONFIG.lock.top.weapon` (held toward the camera, a weapon
  stands nearer than the body the framing measures). Ostrey's, Agathe's, Vesper's and Brann's weapons stood over the bar
  even locked.
- **Measured** (`tools/boss-framing.cjs practice level`, every boss, three ranges, desktop, phone and a tall 660 x 950
  window; `HAND=1` lets the frame go by hand; the weapon now counts, and a fail is any range):
  by hand 28 of 144 rows clear -> 144; locked 117 -> 144. Brann in Corvel by hand, close, tall window: top -345 px (behind
  the bar), weapon -615 -> top 105, weapon 105. Frames `docs/scorecard/now/framing-corvel-{desktop,phone,tall}-hand-450.jpg`,
  before `framing-corvel-tall-hand-before450.jpg`.
- Review fixes: the free camera's boss is one the lock could take (awake, no closed gate between), and the weapon counts
  for bosses only.
- In-page `boss camera: let go by a look of the mouse` fails on the old camera, passes now.

## Pass 450: calm in combat

- **What Aleix saw**: "Camera when on combat still moves crazily sometimes". Two causes: the drawn camera stopped and started at a hit-pause, and it swung off ordinary foes while he attacked or rolled.
- **Hit-pause**: the camera updates through a hit-pause (`js/game.js`, `js/boss-battle.js`), as it already did online. Before, the render kept lerping from the old place while the camera stood still, so it stopped and started.
- **Boss only swings it**: in a fight, clearView swings the camera for a boss's body only. An ordinary foe taller than the clear height no longer pushes it off. A wall swings it slower in a fight than when he is free.
- **Thin things on the boom**: in a fight or on a lock, a solid the boom passes clean through in a short run is ignored, so a crane leg no longer cuts the camera in a step. A post between him and the camera still counts while the camera is in front of it.
- **Calm measure**: `tools/crowd-camera.cjs` logs the drawn camera per step (view turn, place move, and how each changes from one step to the next) and lists the worst moments with what he was doing. Its bars are judged against the recorded fights, not against a feeling.
- **Not calm yet**: a vault roll on the quay rail (the boom snaps when a thin solid's run crosses the limit: a 4.6 m cut), zip attacks (the camera follows a lunge at once), and a boss landing. Listed in BACKLOG as `Cut (pass 450)`.
- **Thin ramp (pass 462)**: the thin-solid rule in boomFit is continuous, not a switch. A run through a solid of `thin` m or less is let be, one of `thin * 1.5` m or more counts in full, and between the two its share eases in. This removes the 4.6 m boom cut at the old threshold. Call: a thin solid's pass-through is ramped, not switched (js/game-view.js boomFit).
- **Wall-cut follow cap (pass 462)**: only in a frame where the boom is cut by a wall (`hard < 1`), the drawn camera follows at most `cutRate` (9 m/s) toward the new place. Ordinary jumps are not capped. Call: a wall cut moves the drawn camera at most 9 m/s (js/game-view.js placeBoom, CONFIG.camera.boom.cutRate).
- **Gangway gap (pass 462)**. Call: Corvel's ship (`SHIP.gangGap` in js/levels/corvel.js) cuts her wale and gunwale cap at her local z -3.4..3.4 (the gangway, world z -47..-41), so the trim no longer hides the player at (94.2, 4.9, -44). Opt-in per ship: other boarded ships (Gull Rock's sloop, Frostgate's frigate) keep whole bands. `camera-walk --level=corvel`: 0 hidden, 0 jump, exit 0.
- **Still open (pass 462)**: `tools/crowd-camera.cjs --seed=777` fails. Unseen blows in tight spots (market wall: cvThug off; market corner: cvHauler late, rogue off/late). "Not calm" moments: 3 m camera jump on a roll at the quay rail (the boom's pivot in `placeBoom`, not a snap: snaps are load and cutscene only), 5 m on the market-wall roll in an earlier run, and per-step move jerk of 0.1 m in zip attacks and hurt. Run-to-run variance is large (the failing rows change between runs). Not yet fixed.

# Speed: PLAN P1 on the Fedora laptop

PLAN P1 (Aleix, 2026-12-04): every load under 3 s, a first visit's title too; no frame over 25 ms in a scripted run
through the menus, a Story level and a Rush fight; 60 fps held with 1% lows of 57 or better; Normal, 100% render
scale, every effect on. Measured by the tour (`tools/perf-bench.cjs --only tour`, `docs/perf/README.md` "The tour"):

    remote-test --pull .scratch/perf -- bash tools/perf-headed.sh --label <name> --only tour,shots --quality normal --spikes --gate

Headed on the laptop's own screen (Intel RPL-P iGPU, 1920x1080, vsync, Chrome's ANGLE on OpenGL ES), so a frame is a
presented frame: 16.7 ms when on time, 33 ms for one missed refresh. `--gate` exits 5 when P1 is missed, so a release
can run it. One row per screen per build; the newest build first.

## The machine's floor

The tour first draws a blank full-screen WebGL page for 30 s. It drops 2-6 frames to 33-50 ms on its own (1% low
43-53), most on a 10 s beat that every game screen shows too (corvel 8.7 / 18.7 / 28.7 s; rush 19.8 / 29.8 / 39.8 s).
The game cannot remove those, so the gate counts a screen's frames over 25 ms against the blank page's rate in the same
run, and its 1% low against 57 or the blank page's, if lower. Candidates on the machine (root, Aleix's): the panel's
self refresh (`i915.enable_psr=0` on the kernel line), and Firefox left open during runs.

## Pass 451: the first key's sound, a level's first sight, and Corvel's crowds

**The menus' first key** (`remote-test -- bash tools/bench/first-key.sh --runs 3`: the title on the laptop's screen,
a browser of its own each run, ArrowDown pressed, every frame for 2 s with each part of the sound's start timed). The
slow part was not the graph (3-10 ms) but the browser opening its audio output for the first sound context: 42-52 ms,
inside the key's handler. Once any `<audio>` has loaded, the output is open and the context costs 2-4 ms.
- `js/music.js` `music.prepare()`: the title's track loads on its slot at page load, so the output opens then, where no
  frame is timed (a load the player sits through anyway). Its Web Audio wiring waits for the context (`slot()` wires it
  at its first `start()`).
- `js/audio.js` `unlockSoon()` (the page's key, click and touch listeners; `unlock()` stays whole for the tools): the
  context made and resumed in the handler, where every browser counts the gesture (Safari's only there), the graph built
  in a task just after the next frame.

| first key, frames over 25 ms per run | runs |
|---|---|
| before (all in the handler, no track ahead) | 2 / 1 / 1 (33-67 ms) |
| graph deferred alone (`--noprep`) | 1 / 1 / 1 (33 ms) |
| now (context in the handler, graph after a frame, title track ahead) | 1 / 0 / 0 (33 ms, run 1: the graph 9 ms after a frame) |

**A level's first sight** (P1 item 1, pass 2). Pass 424's long first frame in Corvel (116-300 ms) did not come back in
this pass's runs: with the tour's new `--still S` (the stretch starts standing, the world waiting for the player as
after any load), the frames as the loading screen lifts were never over 33 ms in 3 of 3 runs. What is left of a
"first frame" is the world's first steps when the walk starts at once (67-83 ms, 3 of 3 runs without `--still`) and,
in Gull Rock, the screen lifting two frames after the build (83, 100, 67 ms in its first 0.3 s, `p1-451-1`). So the
loading screen now also waits for the level's frames to settle (`CONFIG.loading.settle`: a few frames in a row on time,
held for at most a moment): the first full-size draws land under the card. Two more causes, both measured:
- An opaque loading screen let Chrome's compositor skip the canvas, then show the level's first frames at once as it
  lifted (100-465 ms). At opacity 0.999 nothing shows through and the worst first frame was 60 ms in 3 of 3 runs.
- The hold counted 33-40 ms frames as calm and lifted on them (Gull Rock's 35 ms first frame in `gr3`). It now waits
  for frames at the refresh, and Gull Rock's first frames were on time in every run after (`gr4`, `gr5`, `p451d-f`).

**Corvel's crowds: the walk is over budget again (next for P1).** Pass 424 measured Corvel with 16 foes alive; pass 426's
crowds (v7.308.0) made it 58. On the same tour Corvel now misses 61-87 refreshes in 30 s (plain runs `c451-*`,
`p1-451-1`; 3 in `p1-424`), from the start view on, and its load is 2.8-4.5 s (2.5 in `p1-424`), past P1's 3 s.
- `--gpuparts` now also gives each variant's main-thread ms in the draw (the 5th number). At the start view: GPU 15.6 ms
  a frame, 14.0 with every foe left out; the draw's CPU 6.7 ms, 6.3 without foes (`g451s`). At 8 s in: GPU 14.6 ms,
  foes 0 (out of view). So the frame sits at the GPU's limit and the crowd's share on screen is about 1.6 ms of it; the
  profiles' 25-30 ms in `WebGLRenderer.render` are the main thread blocked on that GPU (native `(program)` time), not
  three.js's own work.
- Found: the level's opening (its cutscene, then the world waiting for the first move) never ran the foes' sleep check,
  so all 58 foes were drawn (about 1340 calls against about 500) until the player moved. `Game.settleSleep()` now
  settles it at reset, respawn and while the world waits: same foes hidden as after the first step of play. The one
  look change is that one: in the shots tool's Corvel view a far foe on the ship's deck is hidden from the first frame
  instead of from the first step (block 14.2 against main's 8.6, under the 15 limit; every other shot identical).
- The harbour's shore field is built edge by edge (byte-identical, `tests/shore-field.cjs`): Corvel 576 -> 101 ms of
  its load on the PC. The warm-up now draws every mesh unculled once, so nothing first uploads in play.

**The menus' 1% low is the laptop's, not the menus'.** The menus' scene draws every other frame
(`CONFIG.VISUALS.lobbyScene.fps`). On the laptop's Wayland a frame that draws nothing paces the next one late: a blank
page drawing every other frame (`blank-webgl-half`) gets the menus' 1% low (40.3 against 40.5) with an idle main thread
and an empty GPU, and the menus with their scene off or at the full rate stay near 41-44. The tour now measures that
page and gates the menus against it. The menus' rare 34-37 ms frames at the start of the walk, and Rush's 217 ms first
frame, were the bench's own: starting the CPU sampler stalls the page a moment (the profile had no samples there). The
bench now lets it start first; neither came back.

**What is left: single missed refreshes at chance.** With the above, three full runs (`p451d`, `p451e`, `p451f`) show
no screen missing on its own cost: each stretch has 0 or 1 frame of 33 ms in 30 s, at random times, the main thread
idle, no new program or texture, on different screens each run (p451d: the islands clean; p451e: 9 of 16 with one).
The blank page drops the same way in some runs (0-1 in these). The gate already let one such frame pass as chance; its
1% low now leaves it out too, or one frame alone set a 30 s stretch under 57.

## Pass 424: Corvel's stalls were the GPU's shading; Gull Rock's was the HUD's first paint

Two new tools on the laptop (both `remote-test --pull .scratch/perf -- bash tools/perf-headed.sh --only tour --screens <s> ...`):
- `--gputrace`: a Chromium trace of every process over each play stretch (GPU process, compositor), and per slow frame
  what ran there (`.scratch/perf/<label>-<screen>-gpu.json`, events in `.events.json.gz`).
- `--gpuparts S --unlocked`: the tour's walk for S s, then the GPU's own time per frame (timer queries round the draw)
  with each part of the scene left out in turn, and the level's lit materials drawn with one shader change each.

What the trace showed:
- **Unlocked, the 4 Hz beat is the driver's queue, not a stall:** the page runs frames ahead until Mesa blocks in
  `eglMakeCurrent` for 55-85 ms while the GPU catches up. Every screen does it unlocked (Gull Rock too), so pass 418's
  unlocked beat says only "GPU-bound". With vsync, Corvel's 33 ms frames had both CPU threads half idle (rAF 10 ms, GPU
  process 4-6 ms): the GPU itself, at 16-18 ms a frame.
- **Where Corvel's GPU frame went** (`--gpuparts 14`, median ms, plain 16.1-18.6): the post alone 4.3-5.6; every foe 1;
  the level's 119 lit (Standard) meshes 8 (drawn flat or depth-only: same as hidden, so it is their shading, not
  raster). Their shader, one change at a time: the 3 pooled point lights, all at intensity 0, skipped -4; the stone's
  three-sided read skipping sides of weight 0 -2.5; one-sided stone (a look change) -1.6; no relief -1; no baked light 0.
- **Gull Rock's 6.8 s frame** was the GPU process flushing the browser's first raster of the HUD (107 ms in
  `RasterDecoderImpl::DoEndRasterCHROMIUM::Flush`), not the 3D view: the glide back already draws the game camera's
  view. Shown through the opening, the HUD moved the stall to the frame it first showed; at opacity 0 it was never
  painted and the stall stayed.

Shipped (both exact: the same sum, fewer terms):
- Point lights at zero skip their shading (`js/baked-light.js`); lights are never hidden, so no program changes.
- The stone's three-sided read skips a side of weight 0, read with the coordinates' own slopes (`js/visuals.js`).
- The HUD is painted under each level's loading screen, above it at opacity 0.001, until the screen lifts (`js/hud.js`,
  `#hud.warming`).
- `tools/bench/hold-laptop.sh`: the bench holds the laptop by waiting on every busy slot at once (one at a time let
  other passes' jobs take freed slots: a 1-minute run waited 30 min).

P1's tour, vsync, `p1-424` (same command as `p1-418`): frames over 25 ms / 1% low / worst ms.

| screen | p1-418 | p1-424 |
|---|---|---|
| blank WebGL page (floor) | 4 / 48.8 / 33 | 3 / 48.2 / 50 |
| menus | 1 / 47.9 / 33 | 3 / 39.9 / 33 |
| Gull Rock, 30 s | 3 / 38.4 / 100 | 3 / 51.1 / 33 |
| Corvel, 30 s | 31 / 22.0 / 233 | 3 / 32.6 / 233 |
| Corvel's Captain, 30 s | 5 / 44.8 / 50 | 3 / 51.1 / 33 |
| Boss Rush fight alone, 40 s | 4 / 51.1 / 33 | 4 / 51.1 / 33 |

Loads: first visit 1124 ms, title again 857, Gull Rock 1317, Corvel 2467, Rush 1243.

- Corvel's walk now misses only the machine's 10 s beat (13.6, 23.6 s). Its one long frame is the first in play (233 ms
  here, 300 in `p1-424a`, none in `p1-424b`): pass 301's "first sight of the town", the GPU process busy in WebGL
  commands for 116 ms (`gt6` trace). Next for P1.
- Menus' 3 frames are the first key's (42-226 ms into the stretch: `audio.init`, "Where the frames go" 4).
- Gull Rock's 33 ms frames at 5.7 and 6.8 s: one missed refresh each where it was 100-183 ms.
- Look: `--only shots --quality normal`, old shaders against new (`--baseline`): Corvel, Gull Rock, a King's Blade fight
  and both showcase views within the limits (mean 1.6-2.7, edge jitter only); the test town's one block over sits
  behind the tutorial panel on the moving smoke sky.

## Pass 418: what Corvel's frame costs, and two cuts

Each part of Corvel's frame cut on its own (`remote-test --pull .scratch/perf -- bash tools/bench/part-cost.sh`: the
tour's 30 s Corvel walk, headed, no vsync, the laptop held; avg fps, which is the GPU's throughput when it is the limit,
and draw calls). Four plain runs of the same batch read 60.4-60.7 fps, 877 calls.

| cut | Corvel avg fps | calls | verdict |
|---|---|---|---|
| none | 60.4-60.7 | 877 | |
| all post (light pass, ink, bloom, grade) | 82.8 | 563 | the post is 4.4 ms of the frame |
| the light pass (AO, scattering, its pre-pass) | 71.9 | 578 | 2.6 ms; AO alone 60.7, scattering alone 60.9: the pre-pass is the cost |
| bloom / ink / reflections / glows / 4 lights / 1 cloud layer / half the trees / the sea | 56-63 | | inside noise: kept |
| every foe / foes past 35 m / past 60 m | 67.8 / 66.0 / 60.5 | 641 / 686 / 685 | foes 35-60 m away are most of it, and are seen (30 px tall) |
| Ultra's AO (half size, 16 samples) | 56.9 | | out: 1 ms |
| weathered stone reflects the level | 57.5 | | out: 0.9 ms |

Shipped (main 3ed32388 + this pass; `sd` runs, old = the pre-pass and every foe whole):
- **The light pass reads the scene's own depth** (`js/ultra-post.js` `sceneDepthMat`): its depth and normals come from
  the scene render's depth texture (normals from the depth's slope), not a second draw of the scene. 63.2-63.7 fps
  against 59.4-60.3, 584 calls against 877. A blind reader saw the same look in six views (`.scratch` frames, floor
  colour equal to one level in 255).
- **Far foes drop their ink shell** past 30 m (`CONFIG.VISUALS.farFoes`): +1.4 fps (59.3-59.9 to 60.7-61.3). Hiding
  them past 80 or 120 m gave +2.3 more but they would pop at 15-25 px tall: off (`hide: 0`).
- The moon's real-time shadow map is gone from the code (no preset drew it since pass 411).

P1's tour, vsync (`p1-418`, same command as `p1-411`): frames over 25 ms / 1% low / worst ms.

| screen | p1-411 | p1-418 |
|---|---|---|
| blank WebGL page (floor) | 6 / 42.2 / 50 | 4 / 48.8 / 33 |
| menus | 1 / 51.1 / 33 | 1 / 47.9 / 33 |
| Gull Rock, 30 s | 4 / 34.7 / 167 | 3 / 38.4 / 100 |
| Corvel, 30 s | 68 / 20.0 / 233 | 31 / 22.0 / 233 |
| Corvel's Captain, 30 s | 3 / 48.8 / 50 | 5 / 44.8 / 50 |
| Boss Rush fight alone, 40 s | 4 / 51.1 / 33 | 4 / 51.1 / 33 |

Loads: first visit 1227 ms, title again 868, Gull Rock 1217, Corvel 2442, Rush 1309.

- **Corvel still misses.** Unlocked, its frames come in a steady beat: about 5 frames a second of 60-150 ms, every
  250 ms, from 4 s into the walk, in every variant (fewer with no post at all), never on this PC's GPU (138 fps, 3
  over 25 ms). No program, texture or script in them: the GPU or its driver. Next: a GPU trace of that beat.
- **Gull Rock's 6.8 s frame** is the opening scene's end, not the card: with the card hidden it stayed (100-117 ms).
  Its script half is gone: reading `offsetWidth` to restart the card's animation laid out the whole page mid-frame
  (24-30 ms in `course.js`), now `getAnimations()` restarts it (`js/lessons.js`, `js/hud.js`), and the HUD hides with
  `visibility` so it is laid out before it shows. What is left (55 ms idle, 21-27 ms drawing) is the GPU's first
  sight of the game camera's view after the scene: next, draw that view once during the opening.

## Pass 411: one preset, Normal, and what each Ultra effect costs

Aleix, 2026-12-05: "Make normal the only quality preset available, and it should run at a locked 60 fps on the laptop."
Ultra, Auto and the preset choice are gone. What each of Ultra's effects costs on Normal, measured on the laptop
(`remote-test --pull .scratch/perf -- bash tools/bench/effect-cost.sh`: the tour's Corvel walk and Rush fight, headed
full screen with no vsync, each effect merged into Normal on its own; avg fps and the median frame in ms; one batch,
the laptop held for it). Two plain runs of the same build read Corvel 52.6-60.9 fps and Rush 83.8-94.1: a change inside
that spread is noise.

| Ultra's effect | Corvel | Rush fight | verdict |
|---|---|---|---|
| none (Normal as it was) | 60.9 / 13.3 | 94.1 / 5.7 | |
| moon shadow map, 2048 | 48.4 / 16.4 | 71.5 / 6.6 | out: 2.7 ms a frame |
| 4x MSAA instead of FXAA | 34.1 / 19.3 | 46.3 / 7.9 | out: 11 ms in Corvel |
| model detail and anatomy | 61.5 / 12.9 | 94.7 / 5.2 | kept |
| full effect budget (sparks, ribbons, light) | 60.5 / 13.2 | 96.9 / 5.4 | kept |
| AO at half size, 16 samples | 57.1 / 13.1 | 86.0 / 5.0 | not yet: inside noise, but both screens lower |
| 5 cloud layers, Ultra mist, 4 scattering lights | 60.7 / 13.2 | 94.5 / 5.3 | kept |
| 8 lights | 61.2 / 13.1 | 98.6 / 5.4 | kept |
| weathered stone reflects the level | 56.8 / 12.9 | 91.7 / 5.2 | not yet: as AO |
| every tree (density 1) | 60.7 / 13.3 | 96.3 / 5.4 | kept |

Free with no measure needed: Severance's split at Ultra's 6 px, 7 afterimages a dash. Normal, unlocked, already reads
Corvel at about 60 fps on average: the town is over budget before any effect is added (below).

P1's tour on the new Normal (`npm run test:speed`, run `p1-411`, headed with vsync, the laptop held; main 1be13cf1 + this
pass). Loads, ms from the choice to control: first visit's title 1224, title again 830, Gull Rock 1191, Corvel 2606,
Rush 1259, all under 3 s. Screens: frames over 25 ms / 1% low / worst ms / met:

| screen | p1-411 | P1 |
|---|---|---|
| blank WebGL page (floor) | 6 / 42.2 / 50 | |
| menus (Story, Back, Boss Rush, Leave, twice) | 1 / 51.1 / 33 | yes |
| Gull Rock, 30 s | 4 / 34.7 / 167 | no: one frame |
| Corvel, 30 s | 68 / 20.0 / 233 | no |
| Corvel's Captain, 30 s | 3 / 48.8 / 50 | yes |
| Boss Rush fight alone, 40 s | 4 / 51.1 / 33 | yes |

- **Corvel is the worst** and GPU-bound: the main thread is idle in its long frames, 17-18 ms a frame for the whole walk
  (unlocked: about 60 fps, so any frame a little long is a missed refresh). It draws 800-1200 calls a frame: 17 foes
  in view out to 267 m, 17-24 skinned parts each (343 skinned draws), every one drawn though most are a few pixels tall.
  Frame time barely moves with the calls (1193 calls 17.6 ms, 785 calls 17.2 ms), so the pixels cost more than the
  calls: next, measure the post passes (AO, scattering, the ink pass) and the water and trees on Corvel alone.
- **Gull Rock at 6.8 s**: one 167 ms frame as the course's card shows (`course.js` draw, a program compiled, the main
  thread idle 74 ms of it): pass 301's lesson-card frame, still there.
- **Corvel's first frames in play** (233 and 50 ms in the first 0.1 s): the first sight of the town, as pass 301 found.

## Straight to the title (pass 301)

Aleix, 2026-12-04: "the starting showcase animation can be removed, straight menu, super fast load". A launch on a new
version used to show "Press any key", wait for the whole page to load, then play the 30 s showcase before the title.
Now the page opens on the title; the title's Tutorial still plays the showcase.

Page open to a usable title (`node tools/menu-time.cjs --runs 3`: not #dev, not taken for an automated browser, so a
real launch's showcase and gate count; the gate is pressed at once). Median of 3, ms, headless Chromium on the laptop
(`remote-test`, load 6-11 from other passes), and headless Edge on this PC under the browser lock:

| open | laptop, main 0d04ea37 | laptop, showcase off | PC, main | PC, showcase off |
|---|---|---|---|---|
| first visit (empty storage) | 36850 | 5687 | 50135 | 2965 |
| second open | 3480 | 5239 | 3828 | 2724 |

The second open is the same before and after (no showcase on a version already seen); its spread is the laptop's load.
What is left before the title is script loading, one file after another on main; PR #15 downloads them all at once.

## Pass 301: PR #15 on main b1eb09f8, three runs each

Gull Rock, 30 s from its start (frames over 25 ms / 1% low / worst; the bench's own dt):

| run | main b1eb09f8 | PR #15 | PR #15 + xray warmed |
|---|---|---|---|
| gull-rock | 8 / 34.8 / 117 | 10-11 / 23 / 217 | 14 / 18.9 / 267 |
| new shader programs in play | 1 (6.6 s) | 1 (6.8 s) | 0 |
| whole tour, frames over 25 ms | 97 | 54-57 | 128 (Corvel 107: load 3.5 from another pass) |

- **The 7 s program was the player's see-through twins** (`js/player-xray.js`, `--programs`: `MeshBasicMaterial |
  SkinnedMesh{noDepth,xray}`), made at the first drawn frame, after warm-up; compiled the first time the opening scene
  ended. Now made in `Game.reset` before `visuals.warmUp`: 0 programs compiled in play. The bonfire arrow of a REST
  card (`js/lessons.js`) is made at level start too, for the same reason.
- **The 7.4 s frame stays** (150-267 ms): the first lesson card shows (`restartAnim`), the main thread idle 60-150 ms
  of it, no program, no upload. Next look: the card's entry animation (it animates `box-shadow`, a repaint a frame) and
  what the compositor does with a new HUD layer.
- **PR #15's first frame in play** (166-217 ms against main's 17): `--programs` now also logs each frame's texture and
  buffer uploads for the first 3 s (`gl` in the json). Next look there.

## Pass 277: PR #15 merged onto today's main

Loads, ms from the choice to control (the title: from opening the page to its first frame; a first visit has an empty
cache and no saved settings):

| load | main 004f3e7 | main 41e0c80 | PR #15 on main |
|---|---|---|---|
| first visit, title | 5144 | 1978 | 969-1923 |
| title again | 2943 | 1699 | 839-1649 |
| Gull Rock | 2819 | 2957 | 1245-1484 |
| Corvel | 1241 | 1251 | 1154-1174 |
| Boss Rush, Start to the fight | 1233 | 1243 | 1227-1271 |

PR #15's loads are the range over its four runs. Screens: frames over 25 ms / 1% low fps / worst frame (main 004f3e7;
PR #15 on it with the laptop to itself, run `br-x`; main's run predates the laptop lock):

| screen | main | PR #15 | P1 |
|---|---|---|---|
| blank WebGL page (floor) | 3 / 46.7 / 50 | 2 / 50 / 50 | |
| menus (Story, Back, Boss Rush, Leave, twice) | 1 / 51.1 / 33 | 1 / 51.1 / 33 | yes |
| Gull Rock, 30 s from its start | 11 / 29.1 / 117 | 13 / 21.2 / 217 | no |
| Corvel, 30 s from its start | 37 / 29.2 / 50 | 16 / 30.9 / 50 | no |
| Corvel's Captain, 30 s | 0 / 59.5 / 17 | 3 / 51.1 / 33 | yes |
| Boss Rush fight alone, 40 s | 3 / 53 / 33 | 4 / 51.1 / 33 | yes |

The old gauntlet (old Story levels, a four-player Rush fight, the showcase), whole run: main 41e0c80 1% low 31.1,
0.1% low 6.6, worst 450 ms; PR #15 on main 41.5 / 21.8 / 100 ms. Its visual check passes against main's own shots
(mean 1.4-2.7, worst block under 8; limits 4 and 15).

## Where the frames go, largest first

0. **Another pass's tests on the laptop.** Runs that shared it (a bot test, a camera walk) read Gull Rock and Rush at
   30 fps for whole stretches (265-412 frames over 25 ms) with the main thread idle; alone, the same build reads 4.
   `tools/perf-headed.sh` now holds every other test slot for the run, and each screen logs the load average.
1. **Gull Rock's first second in play** (183-267 ms, then 33 ms frames): no script runs in it (the CPU profile is
   empty), so it is the GPU's first sight of the island (uploads, or a program compiled on first draw past warm-up).
2. **Gull Rock at 6 s**: 117-150 ms, `getProgramInfoLog` 28 ms: a shader compiled in play, as a lesson card shows
   (`lessons.js restartAnim` in the same frame). Warm-up misses that program.
3. **Corvel's last seconds** (27-29 s): a run of 33 ms frames as the walk reaches the market, main thread idle.
4. **The first key in the menus**: the sound's first context opening the audio output; gone in pass 451 (above).
5. The machine's 10 s beat (above).

## Calls

- Call: the loading screen lifts after a few frames in a row at the refresh (`CONFIG.loading.settle.frame` just over one
  60 Hz frame, capped by `max`); at the looser value it lifted on 33-40 ms frames. Override: a slower screen than 60 Hz
  waits the cap on every load.
- Call: the menus are gated against a blank page drawing every other frame, as their scene does; the full-rate page
  measures what no menu does. Override: the menus' scene drawn every frame.
- Call: the 1% low leaves out the frames over 25 ms the gate already passes as chance. Aleix approved merging on
  this gate (2026-12-06: "Merge as it is").

- Call: the gate counts frames over 25 ms beyond the blank page's own rate, and a 1% low of 57 or the blank page's;
  the blank page alone drops 2-6 frames in 30 s (1% low 43-53), so P1's raw "no frame over 25 ms, 1% low 57" can't pass
  on this laptop whatever the game does. Override: fix the machine (PSR, nothing else open) and the raw targets apply.

## Not landed yet (pass 277)

PR #15 is merged with today's main on its branch (`claude/affectionate-sanderson-86ac0c`), its own CI green on
41e0c80; it waits on main's red CI (a Corvel ambush test, not this branch) and on Gull Rock's first second, which is
worse with it (worst 183-267 ms against main's 117). Next: find that frame (GPU-side: no script runs), then land.

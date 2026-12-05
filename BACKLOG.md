# Backlog

The loop's cuts and finds (`.claude/iterate.md`); the order of work is `PLAN.md`. Older lines: `git show 7b3dcc37:BACKLOG.md`
(the 2026-12-04 review's cuts).

## Story (S4's polish)
- Cut (pass 385): clean slate's last: Story's four (S6 replaces), `hollow`/`rogue` (~60 tests' foes).
- Found (pass 401): riot reach stops at a rival's body: wider bodies stop riot blows; Laundry riot v Trusty never landed.
- Found (pass 337, polish): the Harpooner's red facings smear at the game camera; skins one red-brown in town light.
- Found (pass 350, fresh play, `docs/scorecard/now/fresh-*.jpg`): a speaker can show as dots in his own scene (beach
  Harpooner, `fresh-21`); Odo talks under dots behind his Harpooner (`fresh-35`, framing). A death in the market fight sends you back to the beach (its checkpoint is at its way out).
- Find (pass 321): `js/textures.js` bake keeps a texture's brightness, takes only the tint's hue: dark tints on pale
  textures draw light (Old Hob's beard on `abbeyLinen` skin-orange). Move to dark bases (`ashSoot`, `rotSkin`).
- Open (pass 278, camera): Corvel's house fronts, balconies and trim are drawn past their collision boxes, so the camera
  ends up behind or inside them (market steps 79,22-31; church square 77,12,92; harbour stair 144,7,27). Fix: the
  camera collides with those, or the boxes grow. Small snaps (0.1-0.6 m/step) remain where the hard wall clamp trims
  the eased boom at a prop's corner. Not yet done: `--fight` and `--lock` runs, and the 4 before/after clips
  (`--clip`) Aleix asked for. Street widths: `docs/story/camera.md`.
- Found (pass 284, brightness judges): Gull Rock's gold sand is still the brightest thing on screen; small foes at
  mid range low in contrast on the floors; deeper sand read hazy (276), so it needs another route than colour.
- Found (pass 273, several-foes clip): foes waiting their turn read as standing, the circling hard to see; the last
  foe hangs back a beat.
- Open (pass 270, Corvel pass 2, clip reader): Torchboys small and doll-like; a red figure in mid-air over the ship;
  fire-floor cracks read as a broken texture; flat yellow slab and red panel by the wharf and street
  (`corvel-frame-wharf/street.jpg`); deck and helm bare; outcrops flat.
- Open (pass 268, `node tools/glitch-sweep.cjs --level=corvel`): Corvel 33 z-fight pairs (land at 145,2.9,0; coping at
  35.6,10,35; house walls on shared planes).
- Found (pass 315): straw dummies judged 7/10; gap: the pale straw has faint cel bands against the sand-yellow yard
  (`MODEL_DEFS.strawDummy`; a darker straw value or a warmer floor under them).
- Find (pass 237): the flames are soft teardrop sprites, no ink or light bands, no smoke. Pass 231's judges: Brann's sea
  leans on one cyan ring; an anchor on a chain, a wave crest, a second hook pull.
- Stand-in (pass 217): Corvel's set pieces are kit stand-ins (burning floors for the falling house and bell tower, the
  Brute walks out of the yard, pitch jars are kicked barrels): the real ones with S3's polish.
- Found (pass 226): Corvel online needs its zone `shifts` started by people (`arenaKit.dueAt` counts only bots), the
  Torchboy's fire reaching online players; cutscenes skipped online.
- Open (pass 259, the young pirate): the blade a thin dark stroke against the floor in the backhand's wind-up.

## S4b (boss models)
- Aldric (294): judge picks new over old 6/10; left: blank face at the game camera, purple too bright, no phone frame (rush-clip 390x844 timed out), heavy blows sink the blade into the floor (`weapon-probe`).
- King's Blade (pass 291; 7/10 over 269, 3/10 vs Elden Ring): the mask a pale blank at the camera (brighter eye glow, darker visor); small and slim (keep man-sized: wider pauldron and cape).
- Hale and Harrow (pass 299): 4/10, size fixed; open: Harrow's mixed colours, Saltgrave move names, no duo move, `weapon-probe hale`.
- Ostrey (pass 317): judge 6/10; a boxy, short-legged body (squat, not towering), and the Gate Drop's and Slam's wind-ups hold the anchor out of the game camera's frame. Longer legs in `tools/blender/ostrey.py`, poses re-framed.
- Kindling Tree (pass 295, 6/10 vs Elden Ring): face above the game camera; bigger eye glow, lower face.
- Cut (pass 378): note 11's animations, 6/6/6, stance 1/3: cutlass hidden in front, thrust lost in its flash, guard blade short.
- Cut (pass 403): Hook Rock sweep 0 pressed: parried foes' figures 1.1-1.5 m into the player's blow (past the 1 m reel cap), 0-34 a run.
- Cut (pass 358): Big Bertil's look, 5/5/5 vs Elden Ring: "a chunky toy" (barrel torso, short legs, mitten hands, round pauldrons). Next: a lean hunched torso, knuckled fists, angular pauldrons, a flared coat skirt; a darker key tell.
- Open: King's Blade (269) red parry tell read as fire, rime whitens him.
- Brann (judges 344): at fight distance the hook side still reads as a pale blob (pauldron and hook, the brightest
  thing on him) and the bill hand as a red block; try a darker pauldron and a bigger glove.
## Combat and online
- Camera (343): Brann's deck brazier needs a box (`docs/camera.md`).
- Cut (pass 331): Odo's broken rally: judge the break and the landed rally as separate rows (`tools/foe-kit-frames.cjs rally`).
- Found (pass 211, 217): spikes strike with no flinch (`loseHp`); a kicked barrel stops at a room seam and passes
  through solids; kit blows give no damage credit online.

- Found (2026-12-05, game-feel guides from the gamedev-skills and threejs-game-skills packs, checked against the code;
  the combat rework may have chosen some on purpose, so measure with `tools/feel-compare.cjs` first):
  1. Enemy wind-ups make no sound: `attackStart` reaches only the HUD (`js/hud.js`); swings sound at ACTIVE
     (`js/audio.js` attackPhase). A short rising cue on the wind-up, pitched by size, so new players learn timing by ear.
  2. Struck bodies barely react, bosses not at all (`js/impact.js` jitter only): a drawing-only squash pop on the rig
     (about 1.06/0.94 over 0.15 s along the blow), bigger for heavy blows.
  3. Screen shake is a fresh random offset each frame, the strongest wins (`js/game.js` shake, `js/game-view.js`):
     trauma (events add, decays) with shake = trauma squared, from summed sines, biased along the blow.
  4. Light blows pause the whole world 0.07-0.11 s (`js/data/player.js`, `js/game.js`); guides say 0.04-0.06 s and
     only attacker and target frozen (Boss Rush already freezes per body, `js/lobby-sim.js`).
  5. Sound ignores slow motion (`js/dodge-moment.js`, `js/kill-moment.js`): drop pitch and close the mix low-pass a
     little while they run.
  6. Camera motion is on or off (`js/input.js` cameraMotion): a 0-100 % slider, so new players turn it down, not off.
  7. Music: the island and boss tracks are in (`js/music.js`); next, a sting on `bossPhase` and a layer that rises
     with the fight (low health, posture break).

## Menus
- Deferred (pass 228's design-audit, `docs/design-audit/2026-12-03b.md`): F07 (Tutorial buried in More), F08 (which
  mode plays with friends), F11 (Story's Begin says nothing), F16, F17, type scale F20, F22; the lobby's mode stepper
  has no label.
- Agathe (297): a hook-pull grab as her signature (the gaff catches you and hauls you in), her storm phase's look
  (only thin seams change).
- Cut (pass 360): Agathe's look 5/5/5 (was 4). Left: the coat a stiff tube from the front (no hunch at the game camera), block
  hands, the gaff read only by its glow (a bigger dark iron hook), the hat hiding her face in Hook and Haul's low sweep (the pose).
- Ringer (pass 298): her phone-width Rush clip timed out on the laptop (SIZE=390x844 rush-clip); recheck she reads at phone width.
- Hollis (pass 293): the judge's gap (5/10): his mask reads as a white blob under the turban at the game camera (a darker,
  smaller turban or a glow in the hollows), and the kaftan is flat saturated blue (a darker, worn brocade); phone-width check not run.
- Oswin (296): a firework volley at range (the Royal Salute, rockets in a fan) was cut: a projectile counts as unparried
  and crowned he'd pass a quarter. His model is 16.6k triangles (budget 14k). Weapon probe: the slam poses still sink
  the sceptre's head into the floor, as the axe's did. Judge's gap: thin cylinder body, reads part jester.
- Cut (pass 312b): the counter's readable first frames (the dodge's glow and the foe's tint wash them out; `docs/combat-rework.md`).

- Later, not now: a crew mode, after the main story (Aleix: "let's not think about that now").
- Cut (pass 332): skeleton bosses tall, 6/10 (Warden 5, Ostrey 4-5); gap: Warden's thin chest, Ostrey's square shoulders.
- `stature` (js/bodykit.js, 328) off: Aldric, Castellans, Hollis, Kindling Tree, Oswin, Ringer, Gemini (not King's Blade, Hunger: by design).
- Camera, left by 348: Gemini's start (stern house), market low wall, gangway head 2 hidden steps, halftone inner lines (`docs/camera.md`).
- Found (pass 347): a Brute's door swing still passes through a Harpooner beside him (glitch-sweep `foeInside`, dock, noisy 6-64 a run).
- Cut (pass 353): Brann scary 4/4/4: wind-ups one pose, Cleave sideways, cuts unseen, Leap on camera.
- Cut (pass 379): Hunger 4-leg moves: 0/3 "ape".
- After freeflow: Hunger parried press (404: `reel` 1: 0); swing smear.
- Found (pass 395): a `posture` with no `chest` lets the chest drift (the Echo folded double); hrTurnkey too.
- Cut (pass 405): Hushfall whole-island checks. fresh-play stalls after hf-hall (wakes at landing, then walks to hf-shore forever); camera-walk hidden 6 (as since 371); fresh reader vs Gull Rock/Corvel/Mosshorn not run. Polish: Echo's blank face, dog's simple face, Warden's mitt hands.
- After freeflow (407): boss tries at 64 fights: Brann 1.1, Hunger 1.5 (400's 4.0: 8 fights' noise), Bertil 3.0. Retune then.
- Cut (pass 407): Hook Rock's door (`wip/pass-407`). fresh-play stalls after riot foes leash (gallery, gale: flung 20 m/s, Bolters stuck in `return`); Hushfall's 405 stall alike: maybe fresh-play's.

# Backlog

The loop's cuts and finds (`.claude/iterate.md`); the order of work is `PLAN.md`. Older lines: `git show 7b3dcc37:BACKLOG.md`
(the 2026-12-04 review cut what two reviews passed over, the old Story's and old bosses' finds, and Rush's Aldric finds,
which R5a and R5 replace).

## Story (S4's polish)
- Found (pass 337, polish): the Harpooner's red facings read as smears at the game camera; skins go one red-brown in
  the town's light.
- Found (pass 350, fresh play all ok, `docs/scorecard/now/fresh-*.jpg`): a fight's speaker can show as dots in his own
  scene (beach Harpooner, `fresh-21`); Odo's Harpooner stands in front of him, so Odo talks under dots (`fresh-35`,
  framing). A death in the market fight sends you back to the beach (its checkpoint is at its way out).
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
- Aldric (294): judge 2 picks the new over the old 6/10 (4 vs 3); left: his face reads blank at the game camera (a stronger mask or glow), the purple still too bright, the phone-width frame (rush-clip SIZE=390x844 timed out twice), heavy blows sink the blade into the floor (`weapon-probe`, a `weaponFloor`).
- King's Blade (pass 291, mask, steel, night navy; judge: over 269 7/10, the burned champion still scarier 8/10, 3/10 vs Elden Ring): the mask reads as a pale blank at the camera (brighter eye glow, a darker mask or helm visor), small and slim (STORY keeps him man-sized: wider pauldron and cape instead).
- Hale and Harrow (pass 299): the judge's 4/10 fix was size only (now 2.05x); still open: Harrow's mixed colours (judge: one dark scheme), the moves keep their Saltgrave names, no new combined duo move, `weapon-probe hale` at the new scale.
- Ostrey (pass 317): judge 6/10; giveaways: a boxy, short-legged body (reads squat, not towering), and the Gate Drop's and Slam's wind-ups hold the anchor out of the game camera's frame. Longer legs in `tools/blender/ostrey.py`, poses re-framed.
- Kindling Tree (pass 295, charred and burning, judge picked it 8/10 but 6/10 against Elden Ring): its face (eye coals, maw) sits above the game camera and does not read; bigger, brighter eye glow and a lower face, and more wind-up frames on the final sheet (it shows 2 of 4).
- Cut (pass 320): the Bell Warden to 6/10 vs Elden Ring. Pass 320 reached 5/10. Giveaway: short squat legs (pass 332 shaped them, Warden 5/5/5); next, tattered robe mass below the waist.
- Gemini (pass 300, the Lightkeeper; judge picked her 8/10 but 5/10 against Elden Ring): she reads as a robed mage at the camera; try scale 2.4+ (weapon-probe floor sinks grow), wings or an extra arm of light for an asymmetric silhouette, a trailing hem.
- Big Bertil (pass 289, grinning rusted helm, hunched; judge picked it over 261 but 4/10 vs Elden Ring): taller, broader upper body (a bigger hump and pauldron), the phone width unchecked (rush-clip SIZE=390x844 times out on the card picker), front frame after the pauldron.
- Open: King's Blade (269) red parry tell read as fire, rime whitens him; Hunger (257) forelegs apelike head-on, steep back.
- Brann (judges 344): at fight distance the hook side still reads as a pale blob (pauldron and hook, the brightest
  thing on him) and the bill hand as a red block; try a darker pauldron and a bigger glove.
## Combat and online
- Camera (343): Brann's deck brazier needs a box (`docs/camera.md`).
- Found (pass 351, Speed): CI reconnect-browser 5 -> 7+ min since 347, joiner load ~140 s (limit 10).
- Cut (pass 331): Odo's broken rally read in one strip. The shatter and the crewmate in shot pass; a row showing the break then a later landed rally read as "the shout went through" (`tools/foe-kit-frames.cjs rally`): judge the break and the landed rally as separate rows.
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
  (only thin seams change), and the judge's gap: grime bands on the oilskin, her hands bigger at the game camera.
- Ringer (pass 298): her phone-width Rush clip timed out on the laptop (SIZE=390x844 rush-clip); recheck she reads at phone width.
- Hollis (pass 293): the judge's gap (5/10): his mask reads as a white blob under the turban at the game camera (a darker,
  smaller turban or a glow in the hollows), and the kaftan is flat saturated blue (a darker, worn brocade); phone-width check not run.
- Oswin (296): a firework volley at range (the Royal Salute, rockets in a fan) was cut: a projectile counts as unparried
  and crowned he'd pass a quarter. His model is 16.6k triangles (budget 14k). Weapon probe: the slam poses still sink
  the sceptre's head into the floor, as the axe's did. Judge's gap: thin cylinder body, reads part jester.
- Cut (pass 312b): the counter's readable first frames (the dodge's glow and the foe's tint wash them out; `docs/combat-rework.md`).

- Later, not now: a crew mode, after the main story (Aleix: "let's not think about that now").
- Cut (pass 332): skeleton bosses tall, 6/10 (Warden 5, Ostrey 4-5); gap: Warden's thin chest, Ostrey's square shoulders.
- `stature` (js/bodykit.js, pass 328) not yet on: Agathe, Aldric, Castellans, Bertil, Hollis, Kindling Tree, Oswin, Ringer, Gemini (King's Blade man-sized on purpose; Antlered Hunger four-legged).
- Camera, left by 348: Gemini's start (stern house), market low wall, gangway head 2 hidden steps, halftone inner lines (`docs/camera.md`).
- Found (pass 347): a Brute's door swing still passes through a Harpooner beside him (glitch-sweep `foeInside`, dock, noisy 6-64 a run).
- Cut (pass 349): Brann scary 6/6/7: not threatening (warm-lit, small), leap apex under the boss bar.

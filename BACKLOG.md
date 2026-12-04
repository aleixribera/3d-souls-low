# Backlog

The loop's cuts and finds (`.claude/iterate.md`); the order of work is `PLAN.md`. Older lines: `git show 7b3dcc37:BACKLOG.md`
(the 2026-12-04 review cut what two reviews passed over, the old Story's and old bosses' finds, and Rush's Aldric finds,
which R5a and R5 replace).

## Story (S4's polish)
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
- Found (pass 313): Gull Rock's straw dummies are the old primitive training figure (boxes in straw colours). Wants a
  Blender straw dummy (post, sack body, crossbar arms, wooden blade) on the swing rig; `strawDummy` in `js/levels/gull-rock.js`.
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
- Ostrey (pass 292): no `docs/bosses/ostrey-final.mp4` (browsers jammed; laptop ffmpeg lacks libx264): `OPENING=ostrey node tools/rush-clip.cjs`. Judge's gap: reads as a uniformed NPC at a distance: bigger bar and outline.
- Kindling Tree (pass 295, charred and burning, judge picked it 8/10 but 6/10 against Elden Ring): its face (eye coals, maw) sits above the game camera and does not read; bigger, brighter eye glow and a lower face, and more wind-up frames on the final sheet (it shows 2 of 4).
- Bell Warden (pass 290, the Hushfall bronze monk shipped; judge picked it over the old warden 6/10 but 4/10 against Elden Ring): hunch him harder and bigger at the game camera, a face that reads from 8 m (bigger socket glow, a fanged or skull-like mask), wear and grime on robe and striker; the robe reads maroon/olive in the tower light.
- Gemini (pass 300, the Lightkeeper; judge picked her 8/10 but 5/10 against Elden Ring): she reads as a robed mage at the camera; try scale 2.4+ (weapon-probe floor sinks grow), wings or an extra arm of light for an asymmetric silhouette, a trailing hem.
- Big Bertil (pass 289, grinning rusted helm, hunched; judge picked it over 261 but 4/10 vs Elden Ring): taller, broader upper body (a bigger hump and pauldron), the phone width unchecked (rush-clip SIZE=390x844 times out on the card picker), front frame after the pauldron.
- Open: King's Blade (269) red parry tell read as fire, rime whitens him; Hunger (257) forelegs apelike head-on, steep back.
- Brann (303, judge 5/10 vs Margit bar, was 3): no readable face/eyes under the hat brim at the game camera (lift the
  brim's front in `brann.py`, bigger ember eyes); palette near the player's orange.

## Combat and online
- Found (pass 262): `tools/touch-check.cjs practice` fails a different step each run (the boss moves between the frame
  read and the tap): pause the boss, or retry the step.
- Found (pass 211, 217): spikes strike with no flinch (`loseHp`); a kicked barrel stops at a room seam and passes
  through solids; kit blows give no damage credit online.
- Other games' names left in code (pass 176): Margit, Malenia, `destined`, Black Blade, Tarnished, Mohg, Morgott and
  others, mostly comments and old tests; clear, then add to `docs/old-names.txt`.

## Menus
- Find (267, `tools/menu-perf.cjs --profile`): a fresh browser's first lobby open drops a 100 ms frame; first press 46
  ms in `audio.init` (P1's).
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
- Cut (pass 311): the Harpooner's figure. A blind judge twice: 4/10, "a stick-figure mannequin" (the duelist frame recoloured). Needs a Blender crewman like the Brute (`tools/blender/`), spear in both hands; also Odo's axe held one-handed at the haft's end (6/10).
- Cut (pass 312b): the counter's readable first frames (no held pose; the dodge's glow and the foe's tint wash them out); judges 0/3 on it, 3/3 preferred the new build (`docs/combat-rework.md`).

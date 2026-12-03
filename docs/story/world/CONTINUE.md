# CONTINUE: S4a sculpted direction figures for the player and the 14 bosses
Updated 2026-12-03 13:40 by pass 221 (Claude). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
PLAN S4a: 2-3 directions per character (the young pirate + the 14 bosses of `STORY.md`), as Blender figures on frames
that meet VISION "Exceptional models": sculpted and finished, smooth organic forms, real anatomy (hands, tapered limbs
with muscle masses, wrists, knees, calves, a head with a jaw), clothing with weight and folds; never facets, flat slabs,
capsule limbs or primitive shapes. Proof: a fresh reviewer passes at least 4 of 6 figures per sheet against that bar.
Colour waits on Aleix's style pick (PLAN "The look is Aleix's pick"); so do the direction picks and the 15 images.

## Rules (never break)
- Work on branch `wip/pass-221` (or a pass worktree off it: `node tools/pass-worktree.cjs add <n> origin/wip/pass-221`).
- Neutral greys by role only until the style is in `VISION.md`. No judges on look; a quality reviewer on form is fine.
- Headless Blender only, small renders. Never edit the main checkout.

## Done
- `STORY.md` (on main, 92de240): every character's who/island/crew/fight/directions.
- `tools/blender/world_figures.py`: metaball anatomy (fused, smoothed), lofted coats with folds, revolved hats and
  shields, lofted blades; player A/B/C and Captain A/B/C. `python tools/world_sheet.py` lays them out in
  `docs/story/world/blockouts/`.
- A fresh reviewer (pass 221) failed all six: smooth now, but "blown-up capsules and tubes, like balloon animals":
  sausage limbs with no elbow/knee/calf, balloon upper arms, wire-ring hands, skin-tight clothes, coats as rigid planes,
  torus belts. Captain B (head, beard, hat, coat silhouette) came closest. Its one fix: one continuous body with
  anatomy (shoulder, bicep, elbow, forearm, wrist taper, real fingers, calf, knee), clothing laid over it with folds
  and drape. It also judged the game's own reference models (wanderer, knight) below the bar.

## Next
1. Body: replace `figure()`'s ball chains with muscle masses as oriented ellipsoids along each bone (deltoid, bicep,
   tricep, forearm flexor near the elbow tapering to a thin wrist, quad, knee cap, calf high and inner, thin ankle),
   then voxel remesh + smooth for one continuous skin. Hands: palm block + 4 separate jointed fingers + thumb.
2. Clothes: cloth as offset shells of the body with fold displacement (sine + noise along gravity, bunching at
   elbows, knees, waist, under the belt) instead of tight clay; belts and sashes as flattened swept bands, not tori.
3. Coats: drape with deep vertical folds and a hem that swings; lapels as thick folded cloth.
4. Re-run the reviewer on player and Captain; at 4 of 6 per sheet, go on to the 13 other bosses in `STORY.md` order.
5. A scale figure that isn't a mannequin (the finished young pirate, once it passes).

## How to run and measure
- `blender -b --factory-startup -P tools/blender/world_figures.py -- [--only player,captain] [--size 360x480]`
  (seconds per subject), then `python tools/world_sheet.py` -> `docs/story/world/blockouts/<nn>-<subject>.png`.
- Reviewer brief: the two sheets + `tools/blender/out/previews/wanderer.png` (build it with
  `blender -b --factory-startup -P tools/blender/run_asset.py -- wanderer` if missing), Aleix's quote from VISION
  "Exceptional models", PASS/FAIL per figure with the biggest giveaway, `VERDICT:` line.

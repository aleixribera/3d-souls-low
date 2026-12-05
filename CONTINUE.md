# CONTINUE: figure kit bodies that pass the blind figure judge (pass 452, Track: Bosses, S4b)
Updated 2026-12-06 00:50 by pass 452 (parked by Aleix's pause). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
The shared figure kit (`tools/blender/figure_kit.py`) builds bodies a blind judge reads as a finished game character
(waist and chest planes, tapering limbs, layered cloth, believable proportions), fixed at the kit, not per boss.
Done: Oswin rebuilt through it passes his figure judge (most of three fresh judges call him finished beside the
reference), his weapon probe and in-page tests still pass; King's Blade rebuilt the same way to show it carries over;
`docs/bosses/figure-method.md` says what made the difference (already written, section "What made the difference").

## Rules (never break)
- Work in a pass worktree (`node tools/pass-worktree.cjs add <n> origin/wip/pass-452`), never the main checkout.
- Blender one build at a time through the Blender lock (command below); browsers through `node tools/browser-lock.cjs run <n> -- <cmd>`;
  past the PC's two slots, the laptop (`remote-test --pull <dir> "<cmd>"`). Headless only. Kill only your own PIDs.
- Never release or tag. No numbers as rules in docs; taste calls get a `Call:` line in the commit.
- Files owned: tools/blender/figure_kit.py, figure_render.py, oswin.py, kings_blade.py, js/baked/oswin.js and
  kings-blade.js, js/data/bosses/oswin.js and kings-blade.js, tests/oswin-mesh.cjs, tests/kings-blade-mesh.cjs, docs/bosses/.
  tools/anim-strip.cjs got one small change (VIEW=figure steps back for a stature).

## Done (on this branch, not on main)
- Kit: `section_loft` + new `torso()` (shaped sections, real waist, chest plane, blades, `belly`); thighs run up into the
  pelvis (no flat stump); rounder deltoid. `figure_render.py` takes `STATURE=legs=..,head=..,neck=..`.
- Oswin: stature (long legs, bigger head), narrower shoulders (`shoulderX` 0.34 with `SX`/`sw`), frock skirts to above the
  knee with a `skirt` cloth rule, dark plum breeches with a gold stripe (Call: the pale ones read as bare legs), puffs
  replaced by fitted sleeves and a shoulder roll, smaller epaulettes and ruff, magenta plastron and a sash knot (layers),
  head keeps its triangles, darker mask with painted brows, fuller moustache, contrapposto posture (hips and shoulders
  turned, fist on hip). Mesh test passes (13,762 triangles).
- King's Blade: domino mask with his own nose, mouth, jaw and moustache; stature; narrower shoulders; contrapposto PST.
  Mesh and reskin tests pass.
- Node tests passed: startup body-check boss-pages fair-attacks oswin-mesh kings-blade-mesh kings-blade-reskin pose-via
  attack-turns strike-shapes.
- Judges (reference `.scratch/p435/ref-ggst.png` in the main checkout, a Guilty Gear Strive figure), all 0/3 so far:
  Oswin r1 face first then body; r2 face, slab shoulders (puffs); r3 body slab, coat rigid panels, stiff pose;
  King's Blade r1 featureless face; r2 face flat, slab shoulders, stiff. Frames: `docs/bosses/oswin-452/`,
  `docs/bosses/kings-blade-452/`. The newest Oswin frame (`figure-r4.jpg`, plastron + posture) is not judged yet.

## Next
1. Judge `docs/bosses/oswin-452/figure-r4.jpg`: `node tools/figure-sheet.cjs docs/bosses/oswin-452/figure-r4.jpg <ref>`,
   three fresh subagents with the prompt it prints. Fix the one giveaway, rebuild, reshoot, repeat.
2. Retake and judge King's Blade with its new posture and smaller shoulder seam (exported, not yet shot).
3. Likely next levers: more layer edges on the coats (lapels, pocket flaps, back vent), deeper sleeve creases, the
   mantle narrower at its hem (it stands out like boards), an open left hand instead of a fist.
4. Once a judge passes (or at the step's second pass, cut by the skill's rule): weapon probe for both
   (`node tools/browser-lock.cjs run <n> -- node tools/weapon-probe.cjs oswin` and `kingsBlade`), in-page tests
   (`node tests/solo-browser.cjs "Oswin|Blade|model|fair"`), Rush alone, one review subagent on the diff, then merge to main.

## How to run and measure
- Build a still (under a minute): `STATURE=legs=1.3,head=1.15,neck=0.03 BROWSER_LOCK=C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/.scratch/blender.lock BROWSER_SLOTS=2 node tools/browser-lock.cjs run <n> -- blender -b --factory-startup -P tools/blender/figure_render.py -- oswin out.png 25 1100`
- Export: same lock prefix, `blender -b --factory-startup -P tools/blender/run_asset.py -- oswin --export`, then
  `node tools/pack-baked.cjs oswin` and `node tests/oswin-mesh.cjs` (King's Blade: `kings_blade`, `kings-blade`).
- Game frame: `node tools/browser-lock.cjs run <n> -- bash -c "STYLE=cel VIEW=figure TILE=900x1200 node tools/anim-strip.cjs boss:grandMarch out.jpg 1 1 1 900 1200"` (King's Blade: `boss:oathGuard`).

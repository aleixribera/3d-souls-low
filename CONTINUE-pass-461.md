# CONTINUE: figure kit bodies that pass the blind figure judge (pass 461, Track: Bosses, S4b; carries on pass 452)
Updated 2026-12-07 by pass 511 (Haiku worker, branch haiku/pass-511-s4b-oswin-kings-blade): round 2 done (kit anatomy fixes, boss face/collar/hem fixes, re-rendered, re-exported, re-packed, checks run, blind sheets regenerated); blind judges not yet re-run (Loop). Do not delete this file until they pass.

## Pass 511 round 2 (judges FAILED round 1 on shared kit anatomy; fixes below, judges to re-run)
- figure_kit.py: neck() slimmer, defined column (r .036/.03 h, SCM cords thinner); torso waist/chest/shoulder-top slimmer;
  drape() default n 11 depth .016 and hem() n 11 amp .014 (finer, shallower folds); arm forearm swell and biceps/triceps
  thinner, tapered cone wrist replacing the blob; leg shin tapers to thin ankle, calf thinner; grip_hand: knuckle ellipsoid,
  slimmer tapering fingers; boot(): pad .005h, slimmer ankle, rounded heel and ball.
- oswin.py: softer grin (ellipsoid .3/.34/.15, sub .024), smaller dark mouth and teeth row.
- kings_blade.py: coat hem n 12 amp .05 tear .035 (was amp .08 tear .07); slimmer standing collar (r .1/.086).
- Renders: `docs/bosses/oswin-511/oswin-{25,90,180}.png`, `docs/bosses/kings-blade-511/kings-blade-{25,90,180}.png`.
  The bare doll renders (`doll-*.png`) are from round 1, not re-rendered.
- Exported and packed: oswin.js 50 pieces 13756 tris; kings-blade.js 41 pieces 13672 tris.
- Checks: oswin-mesh, kings-blade-mesh, kings-blade-reskin, body-check, startup (all exit 0).
- Blind sheets regenerated: `oswin-25-blind.jpg`, `kings-blade-25-blind.jpg`; game frames regenerated (grandMarch, oathGuard).

## Pass 511 (renders, tuning, export; judges still to run)
- Tuning: Oswin's mantle padding tightened (`oswin.py` crow rows, rx*1.06+.03, ry*1.18+.035): it hugged the shoulders
  instead of standing off the back. King's Blade's cape tightened the same way (`kings_blade.py`, rx*1.1+.03, ry*1.18+.03).
  The King's Blade's shield pauldron is kept as the design's big lame pauldron.
- Exported and packed: js/baked/oswin.js (50 pieces, 13758 tris), js/baked/kings-blade.js (41 pieces, 13676 tris).
- Renders (figure_render.py, 900 px; dressed at YAWS 25/90/180, bare doll at 25/90):
  - Oswin doll: `docs/bosses/oswin-511/doll-25.png`, `doll-90.png`
  - Oswin dressed: `docs/bosses/oswin-511/oswin-25.png`, `oswin-90.png`, `oswin-180.png`
  - King's Blade doll: `docs/bosses/kings-blade-511/doll-25.png`, `doll-90.png`
  - King's Blade dressed: `docs/bosses/kings-blade-511/kings-blade-25.png`, `kings-blade-90.png`, `kings-blade-180.png`
- Game frames (anim-strip, STYLE=cel VIEW=figure 900x1200): `docs/bosses/oswin-511/game.jpg` (boss:grandMarch),
  `docs/bosses/kings-blade-511/game.jpg` (boss:oathGuard).
- Blind-judge sheets (figure-sheet.cjs vs `.scratch/p435/ref-ggst.png`; judges not run here):
  - Oswin: `docs/bosses/oswin-511/oswin-25-blind.jpg` (key `oswin-25-blind.key.txt`, never shown to judges)
  - King's Blade: `docs/bosses/kings-blade-511/kings-blade-25-blind.jpg` (key `kings-blade-25-blind.key.txt`)
- Checks run: oswin-mesh, kings-blade-mesh, kings-blade-reskin, body-check, startup (required chain, exit 0);
  fair-attacks, pose-via, attack-turns, strike-shapes (exit 0); weapon-probe oswin and kingsBlade (exit 0);
  solo-browser "Oswin|Blade|model|fair" 7/7 passed.
- Next: Loop runs the 1-turn blind judges on both sheets. The bare doll's back is still flat in the side view (not
  reworked this pass). If a judge FAILs on a giveaway, fix it in the kit or the boss script, re-render, re-export.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
The shared figure kit (`tools/blender/figure_kit.py`) builds bodies a blind judge reads as a finished game character,
fixed at the kit, not per boss, using the video's method (docs/bosses/figure-method.md "Body first, then each item
alone"). Done: Oswin rebuilt through it passes his figure judge (most of three fresh judges call him finished beside
the reference), his weapon probe, mesh test and in-page tests pass; the King's Blade rebuilt the same way; merged to
main; figure-method.md says what made the difference; branches wip/pass-452 and wip/pass-461 deleted.

## Rules (never break)
- Work in a pass worktree (`node tools/pass-worktree.cjs add <n> origin/wip/pass-461`), never the main checkout.
- Blender through the Blender lock (command below); browsers through `node tools/browser-lock.cjs run <n> -- <cmd>`.
  The Fedora laptop only when the loop allows it. Headless only. Kill only your own PIDs.
- Never release or tag. No numbers as rules in docs; taste calls get a `Call:` line in the commit.
- Files owned: tools/blender/figure_kit.py, figure_render.py, figure_mannequin.py, oswin.py, kings_blade.py,
  js/baked/oswin.js and kings-blade.js, js/data/bosses/oswin.js and kings-blade.js, tests/oswin-mesh.cjs,
  tests/kings-blade-mesh.cjs, docs/bosses/, tools/anim-strip.cjs (VIEW=figure only).

## Done
- Pass 452 (on this branch): torso of shaped sections, stature, layers, half masks, contrapposto (judges 0/3 each).
- Pass 461: watched the video, its note is in figure-method.md ("Body first, then each item alone").
- Tools: `FIGURE_BODY=1` before `figure_render.py -- <stem>` builds the boss's bare body (`FK.doll`, called in oswin.py
  and kings_blade.py right after their Body) and stops; `YAWS=25,90,180` renders several sides (<out>-<yaw>.png).
- Found: the bare doll was the weakest piece (column torso, no waist, horn deltoids, tube limbs). Cause of tube limbs:
  every muscle belly ran nearly the bone's whole length. Fixed in the kit (shorter bellies placed where muscles sit,
  a round deltoid cap, narrower shoulder top so the traps slope, thinner knee and ankle) - NOT YET RENDERED.
  Round 1 (proportions only) rendered: `.scratch/p461/d1.jpg` in the worktree, V torso better.
- Oswin: narrower shoulders (SX .30, js shoulderX .3), chest .13 / waist .072 / hips .088, belly .3 (BELLY), skirts now
  `FK.skirt` (fitted over hips and thighs), mantle fitted to the shoulders and hanging behind, free arm posture relaxed
  (armL [0.12,0,0.2], elbowL -0.5: the fist-on-hip stood out level). None of this rendered or exported yet.
- King's Blade: SX .31 (js .31), chest .135 waist .076, skirt via `FK.skirt` (flare .13). Not rendered or exported.
- Baseline game frame (old bake): `.scratch/p461/game/g0.jpg` in the worktree (scratch, not committed).

## Next
1. Render the doll: `YAWS=25,90 FIGURE_BODY=1 STATURE=legs=1.3,head=1.15,neck=0.03 <blender lock> blender -b --factory-startup -P tools/blender/figure_render.py -- oswin .scratch/p461/d2.png 25 900`. Fix the body until it reads as a body (V torso, waist, sloping traps, bellied limbs, knee and calf from the side).
2. Optionally judge the doll alone: `node tools/figure-sheet.cjs <doll png> C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/.scratch/p435/ref-ggst.png`, three fresh judges.
3. Render Oswin dressed (same command without FIGURE_BODY, YAWS=25,90,180), check each item hugs the body from every side; then export, pack, mesh test, game frame, three judges. Fix the one giveaway, repeat.
4. Same for the King's Blade (`kings_blade`, `boss:oathGuard`, STATURE=legs=1.25,head=1.1,neck=0.05).
5. Weapon probes (`node tools/weapon-probe.cjs oswin` / `kingsBlade`), in-page tests (`node tests/solo-browser.cjs "Oswin|Blade|model|fair"`), node tests (startup body-check boss-pages fair-attacks oswin-mesh kings-blade-mesh kings-blade-reskin pose-via attack-turns strike-shapes), one review subagent, merge to main; update figure-method.md "What made the difference"; delete wip/pass-452 and wip/pass-461.

## How to run and measure
- Blender lock prefix: `BROWSER_LOCK=C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/.scratch/blender.lock BROWSER_SLOTS=2 node tools/browser-lock.cjs run <n> -- `
- Export: lock prefix + `blender -b --factory-startup -P tools/blender/run_asset.py -- oswin --export`, then `node tools/pack-baked.cjs oswin`, `node tests/oswin-mesh.cjs` (King's Blade: `kings_blade`, `kings-blade`).
- Game frame: `node tools/browser-lock.cjs run <n> -- bash -c "STYLE=cel VIEW=figure TILE=900x1200 node tools/anim-strip.cjs boss:grandMarch out.jpg 1 1 1 900 1200"`.
- Judge reference: `C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/.scratch/p435/ref-ggst.png`.

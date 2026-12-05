# CONTINUE: Starspire (pass 447, S5): from built to proven playable
Updated 2026-12-06 00:50 by pass 447 (Claude). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
Starspire (the Story's last island, Gemini's lighthouse above the clouds) playable: fresh-play from shore to Gemini's
fall with nothing stuck; camera walk and glitch sweep clean; a fresh reader says it is not a reskin and the idea changes
play. The idea: "only the light is real" (docs/story/starspire-progress.md): glass foes take blows only inside a lamp's
beam.

## Rules (never break)
- Own files only: js/levels/starspire*.js, js/data/starspire*, js/lamp-light*.js, docs/story/starspire-*,
  docs/islands/starspire/, tools/blender/ss_*.py, tools/starspire-foe-frames.cjs. Shared files: small additive edits.
- Don't touch Gemini's model or moves (enemy id vesper), or js/data/music.js.
- Exactly two lanterns (Aleix: one before the boss, one in the middle; js/validate.js enforces it).
- Numbers by testing, each with a Call line in the progress doc's log. Browser runs on the laptop (`remote-test --pull`)
  or through `tools/browser-lock.cjs` here; headless only.

## Done
- On main (up to a8be777a): block-out (11 fights, 75 foes), the light (js/lamp-light.js, view, enemy.js glance, online
  prediction and server slack), four Blender foes, places (lighthouse, observatory, arches, statues, prisms), night look,
  door from Stormhold. Review fixes (8 found, all fixed). Reader: RESKIN no, CHANGES PLAY yes. Camera walk clean
  (docs/islands/starspire/play/ss-cam.txt). Red-CI fixes (vesper test, cut placement, hiding-foe duel).
- On this branch only (aba1b9c8): breach lighter (no statue, 6), crown 15. Unproven by fresh-play.

## Next
1. Fresh-play: `remote-test --pull docs/islands/starspire/play "OUT=docs/islands/starspire/play node tools/fresh-play.cjs --level=starspire --no-death > docs/islands/starspire/play/fresh.txt 2>&1"`.
   Last run (before aba1b9c8): jetty 39 s, shrine 72 s, cloud stair and ledge settled by script at 150 s, then a death
   at the breach sent the bot to the shore (the first lantern is at the orrery, fight 6). If it still loops, ease the
   first five fights further (fewer Flickers at the cloud stair, longer beams there), never a third lantern.
2. When it reaches Gemini's fall: merge this branch to main (`git push origin HEAD:main`), log the run in the progress
   doc.
3. Glitch sweep fight overlap is open (a foe pressed into the player a few frames; moves run to run):
   `node tools/glitch-sweep.cjs fights --level=starspire`.
4. STATE.md "Now": replace the parked line with the result.

## How to run and measure
- Fast checks: `node tests/starspire-blockout.cjs`, `node tests/starspire-light.cjs`, `node tests/vesper.cjs`.
- Frames: `remote-test --pull docs/islands/starspire/foes node tools/starspire-foe-frames.cjs`;
  walk: `node tools/island-walk.cjs starspire --out=docs/islands/starspire/blockout`.
- Camera: `node tools/camera-walk.cjs --level=starspire`.

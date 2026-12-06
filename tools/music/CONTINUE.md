# CONTINUE: music pass 443 (each new island its own looping track, a boss track where the boss deserves one)
Updated 2026-12-06 by pass 443 batch 7 (Haiku worker, branch haiku/pass-443-b7). If this was updated in the last hour, someone may be on it: ask before taking over.

How to use this file (for any agent or person):
1. Read it all, then carry on from "Next". You need nothing else: not the old chat, not a transcript.
2. After each finished unit of work, update "Done" and "Next" and the Updated line.
3. If you stop unfinished, make sure this file is current, so the next one loses nothing.
4. When the whole task is done: delete this file, delete its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## Goal / done means
- `node tests/music-islands.cjs` passes: every built island the Story reaches names its own track.
- `python tools/music/listen.py` reads each new loop clean (no clipping, seam under 9 dB, not a near-copy).
- `node tools/music-check.cjs` hears every island and boss track in the running game.
- Then merged to main (`git push origin HEAD:main`; with main's CI red from others, `ARENA_PUSH_ON_RED=1`).
- Lasting rule (Aleix, 2026-12-06, VISION.md + PLAN.md): one personalized exploration song per built level (epic,
  suspenseful or calm, matching that island) AND one more epic, more rhythmic boss song per boss. Never shared or optional.
  Once every built level and boss has its own unique track, tighten `tests/music-islands.cjs` to enforce 1 unique track
  per built level AND 1 unique track per boss (not before: it would fail CI while tracks are still being made).

## Rules (never break)
- Files owned: `assets/music/`, `tools/music/tracks.json`, `js/data/music.js` (and the island loop in
  `tools/music-check.cjs`). Never touch level files. Never release or tag.
- ACE-Step runs single-threaded on this PC's GPU, approved by Main 2026-12-06 (the earlier midnight pause was stale).
  No sound may play on the PC; browsers headless only, or on the laptop (`remote-test --pull .scratch/music-check node tools/music-check.cjs`).
- Each track must sound like its own place: caption from the island's look, big idea, boss and mood
  (`docs/story/<island>-progress.md`, STORY.md, `docs/islands/<id>/`).

## Done
- On main (0a15643e): Wreck Throne (`island-wreck-throne.mp3`, seed 8102) and Aldric (`boss-aldric.mp3`, 8202),
  heard in the game by music-check; music-check walks every island in `MUSIC.bossLevels`.
- On main: captions in `tools/music/tracks.json` for frostgate/boss-kingsblade, emberisle/boss-kindling,
  confettikey/boss-oswin, stormhold/boss-agathe, aurel/boss-hollis, guststrait/boss-ostrey, bellbrawl/boss-ringer,
  brassdeep/boss-hale.
- On this branch (haiku/pass-443), made, listen-clean (listen.py) and named in `js/data/music.js`:
  - Stormhold (`island-stormhold.mp3`, seed 8901, seam 1.2 dB), heard by music-check as `stormhold` and `boss-agathe`.
  - Mother Agathe (`boss-mother-agathe.mp3`, seed 9001, seam 0.3 dB), heard by music-check.
  - Ember Isle (`island-ember-isle.mp3`, seed 8501, seam 7.9 dB; nearest boss-hunger 2.12), heard by music-check.
  - The Kindling Tree (`boss-kindling-tree.mp3`, seed 8601, seam 5.3 dB; nearest carillon 1.86), wired as
    `bossLevels.emberisle`, heard by music-check as `boss-kindling`.
  - Frostgate (`island-frostgate.mp3`, seed 8301, seam 1.9 dB; nearest raid 1.90), wired as `levels.frostgate`.
    NOT yet heard in the game: music-check only walks bossLevels and Gull Rock's loop, so frostgate's level track is
    checked by listen.py and tests/music-islands.cjs only. Hear it on the laptop, or extend music-check to walk levels.
- On this branch (haiku/pass-443-b2), made, listen-clean and named in `js/data/music.js`:
  - Frostgate's boss, The King's Blade (`boss-kingsblade.mp3`, seed 8401, 96.6 s, seam 4.9 dB, clip 0, nearest
    hookrock 1.18). Wired as `bossLevels.frostgate`. (File renamed from tracks.json's old `boss-kings-blade.mp3`.)
  - Confetti Key (`island-confetti-key.mp3`, seed 8701, seam -3.6 dB, clip 0, nearest emberisle 1.50). Wired as
    `levels.confettikey`. Not heard in the game yet: music-check walks bossLevels and Gull Rock only.
  - Frostgate's level track is still not heard by music-check (same reason). Hear both on the laptop, or extend
    music-check to walk levels.
- On this branch (haiku/pass-443-b3), made, listen-clean and named in `js/data/music.js`:
  - Confetti Key's boss, Oswin the Carnival King (`boss-oswin.mp3`, seed 8801, 95.1 s, seam -3.6 dB, clip 0, nearest
    raid 2.20). Wired as `bossLevels.confettikey`. Heard by music-check (`boss-oswin`, next to the awake Oswin).
    Confetti Key now has its level track and its boss track.
  - Aurel's exploration track (`island-aurel.mp3`, seed 9101, 85.3 s, seam 0.6 dB, clip 0, nearest boss-warden 1.19).
    Wired as `levels.aurel`. NOT yet heard in the game: music-check walks bossLevels and Gull Rock only.
- On this branch (haiku/pass-443-b4), made, listen-clean and named in `js/data/music.js`:
  - Aurel's boss, Hollis the Gilded Governor (`boss-hollis.mp3`, seed 9201, 96.6 s, seam 1.4 dB, clip 0, nearest
    boss-aldric 1.63). Wired as `bossLevels.aurel`. Heard by music-check (`aurel` then `boss-hollis`, next to the awake Hollis).
  - Gust Strait's exploration track (`island-gust-strait.mp3`, seed 9301, 86.7 s, seam 0.9 dB, clip 0, nearest
    trusty 1.82). Wired as `levels.guststrait`. NOT yet heard in the game: music-check walks bossLevels and Gull Rock only.
  - Gust Strait's boss, Old Ostrey the Harbourmaster (`boss-ostrey.mp3`, seed 9401, 99.0 s, seam 0.3 dB, clip 0,
    nearest mosshorn 2.42). Wired as `bossLevels.guststrait`. Heard by music-check (`guststrait` then `boss-ostrey`).
  - Bellbrawl's exploration track (`island-bellbrawl.mp3`, seed 9501, 88.0 s, seam 0.4 dB, clip 0, nearest
    confettikey 1.41). Wired as `levels.bellbrawl`. NOT yet heard in the game: music-check walks bossLevels and Gull Rock only.
  - `node tests/music-islands.cjs` still FAILS, by design of the queue: 2 built islands have no track yet:
    brassdeep, starspire.
- On this branch (haiku/pass-443-b6), made, listen-clean and named in `js/data/music.js`:
  - Bellbrawl's boss, The Ringer (`boss-ringer.mp3`, seed 9601, 93.9 s, seam -7.4 dB, clip 0, nearest
    bellbrawl 1.57). Wired as `bossLevels.bellbrawl`. Heard by music-check (`bellbrawl` then `boss-ringer`).
  - Brassdeep's exploration track (`island-brassdeep.mp3`, seed 9701, 87.2 s, seam 2.9 dB, clip 0, nearest
    carillon 1.98). Wired as `levels.brassdeep`. NOT yet heard in the game: music-check walks bossLevels and Gull Rock only.
  - `node tests/music-islands.cjs` now lists only `starspire` as missing (brassdeep is no longer missing).
  - Checks: `node tests/run-all.cjs startup` passes; `node tools/browser-lock.cjs run 443 -- node tools/music-check.cjs`
    passes (headless; every bossLevels entry plays, incl. boss-ringer).
- On this branch (haiku/pass-443-b7), made, listen-clean and named in `js/data/music.js`:
  - Brassdeep's boss, Hale & Harrow (`boss-hale-harrow.mp3`, seed 9801, 99.2 s, seam 3.2 dB, clip 0, nearest
    mosshorn 1.76). Wired as `bossLevels.brassdeep`. Heard by music-check (`brassdeep` then `boss-hale`).
  - Starspire's exploration track (`island-starspire.mp3`, seed 9903, 82.8 s, seam 8.4 dB, clip 0, nearest
    wreckthrone 1.34). Wired as `levels.starspire`. Seeds tried: 9901 (seam 15.1 dB, FAIL), 9902 (seam 1.0 dB but
    nearest wreckthrone 0.69, too close to Wreck Throne), 9903 picked. Seam 8.4 is just under the 9 dB gate.
    NOT yet heard in the game: music-check walks bossLevels only, and starspire has no boss entry until boss-gemini
    lands. Hear it on the laptop, or extend music-check to walk `levels` (batch 8 can do that with Gemini).
  - `node tests/music-islands.cjs` PASSES: all 15 built islands name their own track.
  - Checks: `node tests/run-all.cjs startup` passes; `node tests/music-islands.cjs` passes (exit 0);
    `node tools/browser-lock.cjs run 443 -- node tools/music-check.cjs` passes (headless; `boss-hale` plays after `brassdeep`).

## Next
Only one track is left in the queue: Gemini, the Lightkeeper (Starspire's boss, STORY.md 14).
1. Write Gemini's caption into tools/music/tracks.json as `boss-gemini` (file `boss-gemini.mp3`, seed 10001, a boss
   song: epic, more rhythmic; the look and one big idea from docs/story/starspire-progress.md: a lighthouse lamp,
   prisms and reflections, an eclipse). Keep the JSON formatting (2-space indent) as it is.
2. Generate: `uv run --project C:/Users/Aleix/Documents/CLAUDE/ace-step python -u tools/music/make-music.py boss-gemini --takes 1 --ace C:/Users/Aleix/Documents/CLAUDE/ace-step`
   (~10 min). If the seam is over 9 dB or it clips, `--takes 2` and pick the cleaner one.
3. Cut: `uv run --project C:/Users/Aleix/Documents/CLAUDE/ace-step python -u tools/music/make-music.py --pick boss-gemini=<seed>`,
   then `uv run --project C:/Users/Aleix/Documents/CLAUDE/ace-step python -I tools/music/listen.py boss-gemini`.
4. Wire `boss-gemini` into `js/data/music.js` (`tracks`, and `bossLevels.starspire`).
5. Hear it: music-check walks `bossLevels` only, so Starspire's level track (`levels.starspire`) is still not heard in the
   game. Extend the loop in `tools/music-check.cjs` to check `MUSIC.levels` too, then run
   `node tools/browser-lock.cjs run 443 -- node tools/music-check.cjs` (headless only; or `remote-test --pull .scratch/music-check node tools/music-check.cjs`).
6. Tighten `tests/music-islands.cjs` to enforce 1 unique track per built level AND 1 unique track per boss (per the
   Goal above). Check `node tests/music-islands.cjs` and `node tests/run-all.cjs startup` pass.
7. Then the final steps from the Goal: delete this file and its line in C:\Users\Aleix\Documents\CLAUDE\CONTINUE.md, and report.

## How to run and measure
- See Next. listen.py columns: s, LUFS, LRA, true peak, clipped samples, quiet share, brightness, onsets/s, bpm,
  head dB, seam dB, nearest track (distance; under ~1 is close).

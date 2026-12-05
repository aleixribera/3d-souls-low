# CONTINUE: music pass 443 (each new island its own looping track, a boss track where the boss deserves one)
Updated 2026-12-06 00:55 by pass 443 (Claude). If this was updated in the last hour, someone may be on it: ask before taking over.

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

## Rules (never break)
- Files owned: `assets/music/`, `tools/music/tracks.json`, `js/data/music.js` (and the island loop in
  `tools/music-check.cjs`). Never touch level files. Never release or tag.
- ACE-Step only when Aleix's PC is free (he said: not the full PC until midnight; paused for the night 2026-12-06).
  No sound may play on the PC; browsers headless only, or on the laptop (`remote-test --pull .scratch/music-check node tools/music-check.cjs`).
- Each track must sound like its own place: caption from the island's look, big idea, boss and mood
  (`docs/story/<island>-progress.md`, STORY.md, `docs/islands/<id>/`).

## Done
- On main (0a15643e): Wreck Throne (`island-wreck-throne.mp3`, seed 8102) and Aldric (`boss-aldric.mp3`, 8202),
  heard in the game by music-check; music-check walks every island in `MUSIC.bossLevels`.
- On main: captions in `tools/music/tracks.json` for frostgate/boss-kingsblade, emberisle/boss-kindling,
  confettikey/boss-oswin, stormhold/boss-agathe, aurel/boss-hollis, guststrait/boss-ostrey, bellbrawl/boss-ringer,
  brassdeep/boss-hale.
- On this branch (wip/pass-443), made and listen-clean but NOT yet heard by music-check:
  Stormhold (8901, seam 1.2 dB), Mother Agathe (9001, seam 0.3), Ember Isle (8501, seam 7.9; nearest boss-hunger 2.28),
  named in `js/data/music.js`.

## Next
1. Generate the rest (one take each; a boss take runs ~9 min, an island ~6 min on this GPU when VRAM is shared):
   `uv run --project C:/Users/Aleix/Documents/CLAUDE/ace-step python -u tools/music/make-music.py boss-kindling frostgate boss-kingsblade confettikey boss-oswin aurel boss-hollis guststrait boss-ostrey bellbrawl boss-ringer brassdeep boss-hale --takes 1 --ace C:/Users/Aleix/Documents/CLAUDE/ace-step`
   Takes land in `.scratch/music/<id>-<seed>.wav`.
2. Starspire is now built and has no track: write its caption (and its boss's, Gemini the Lightkeeper, STORY.md 14)
   into tracks.json first, new seeds (9901, 10001), and add it to the run.
3. Cut each take: `python tools/music/make-music.py --pick <id>=<seed>`, then `python tools/music/listen.py <id>`.
   A seam over 9 dB or clipping: make another take (`--takes 2`, it tries seed and seed+1) and pick the cleaner.
4. Name each in `js/data/music.js` (`tracks`, `levels`, `bossLevels`); level ids: frostgate, emberisle (boss
   kindlingTree), confettikey, aurel, guststrait, bellbrawl, brassdeep, starspire.
5. `node tests/music-islands.cjs`, then music-check on the laptop; merge to main; update STATE.md "Now" line 443.

## How to run and measure
- See Next. listen.py columns: s, LUFS, LRA, true peak, clipped samples, quiet share, brightness, onsets/s, bpm,
  head dB, seam dB, nearest track (distance; under ~1 is close).

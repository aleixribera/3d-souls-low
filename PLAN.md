# Plan

The order of work under `VISION.md`, from Aleix's grillings on 2026-12-03 and his notes since.

## Standing goals (Aleix, 2026-12-03)

- **A more organic world:** any outline/angle; winding routes; props break up square places; boss arenas sized to each
  boss, camera fitted. Check: no top-down map shows a bare symmetric box or circle; arena sizes vary.
- **Weapons behave** (Aleix): a weapon check on every new or changed figure at the game
  camera: grip, swing angle, the hit where the weapon is.
- **The story is a starting point** ("allow it to deviate"), its island list a draft (VISION).
- **Feel and look:** judged by the bench and a fresh reviewer; Aleix's notes, when he plays, steer and rank first
  (`docs/open-world/PLAN.md`).

## Now

**The Open World is the game** (Aleix, 2026-12-07 grilling; 2026-12-08: "Open World is the game"): a mode built from
scratch in the typed core, with Shadow of War's mechanics in a One Piece spirit and procedural islands. Its plan,
milestones and how passes are picked: `docs/open-world/PLAN.md`; its finish line: `docs/open-world/finish-line.md`.
Story, Boss Rush and Practice stay as test beds for foes and bosses, kept green but not polished.

**Everything below is the old modes' backlog, paused.** It is kept as a record and is not worked on unless a test bed
breaks. Its "#1" labels date from before the Open World and no longer rank anything.

Done: P, P1, S1-S3, S4a, S4c, S7, R1-R5, S6 (v7.328), Auto-lanterns, Music 1/level+boss + crossfades (v7.321), Linear Story + no scorecard (v7.321), Enemy draw 200 m + Miniboss bar + Slow-drip regen + Boss blue/red signs + Lantern kneel (v7.320), Corvel CLEAR + SoW HUD (v7.323), Windup/squash/hitstop/slowmo audio + Camera slider (v7.330-331).
**#1 BUG (urgent): Music randomly switches to boss track mid-level & miniboss rhythm missing** (Aleix, 2026-12-07:
"The music is broken, it changes tracks randomly to the boss fight in the middle of levels, and not a single miniboss
had a different music or different rhythm, really make sure the music logic is built well."): audit EVERY caller and
state condition driving `Music` (`js/music.js`, `js/game.js`, `js/story-run.js`, `js/boss-battle.js`, `js/enemy.js`)
end-to-end so: (a) boss track plays ONLY when the actual level boss is actively engaged in the boss fight (never mid-
level from spawned/distant bosses, minibosses, or wrong flags); (b) every miniboss fight audibly shifts into a clear
exciting/suspenseful rhythm variation of the level's own song (and returns smoothly after); (c) lamps/normal fights
never interrupt or reset the level song. Check: real in-page playthrough test walking spawn -> normal fight -> miniboss
fight -> boss arena across Story levels (fail before fix, pass after) + `music-one-song.cjs` + `music-check.cjs`.
**#1 PRIORITY — Middle-earth: Shadow of War systems & feel in our pirate world** (Aleix, 2026-12-07: "Let's make this
game's combat exactly like Middle Earth Shadow of War. Same keybinds, same attacks and special attacks, same mechanics."
+ "Make the game progressively more similar to Middle Earth Shadow of War with the One Piece world with each pass.
Everything, you can change all systems built, but keep the direction we have right now, the world, the levels, but you
can change anything you want about the game feel and systems to make it more Middle Earth."):
1. **Keybinds & Might meter:** exact SoW PC + controller keybinds (`LMB` strike, `RMB` counter, `Space` dodge/vault/run,
   `E` stun, `F` Execution, `G` AoE Might Blast, `Shift+LMB` Ground Execution; keep `J`/`L` KB aliases) + visible Might
   bar built by hits/counters/dodges and spent on `F` or `G` (replacing old combo-only takedown lock).
2. **Attacks & special attacks:** `E` Stun -> `LMB` rapid Flurry ending in knockdown; `F` Execution (cinematic finisher,
   heavy chunk on bosses/minibosses); `G` AoE Might Blast (shockwave stun/knockback); `Shift+LMB` Ground Execution on
   downed foes; timed Perfect/Fatal Counter & multi-counter on `RMB`; vault-over stun/flank on `Space`.
3. **Tutorial, HUD & balance:** update tutorial island, controls panel, and HUD prompts to teach exact SoW keybinds and
   specials; verify `story-curve`, `rush-curve`, `input-schemes-browser`, and multiplayer Boss Rush stay clean.
4. **Progressive Shadow of War feel (keep world & built levels, freely rework any system):** traversal/parkour
   fluidity (sprint-vault, drop-strikes, ledge flow), enemy combat reactions (knockdowns, stagger, fear/break on brutal
   executions, captain/miniboss intros & weaknesses), weapon/hit weight, camera flow, HUD & audio polish.
**Then every island fully built** (Aleix, 2026-12-05: "We need all islands fully built by tomorrow"): all of S5
at once as far as files and machines allow: places, foes, boss model (S4b), music, scenes, door.

### Story track

**S4. The Captain's island, built to the bar.** Rebuilt on freeflow (`docs/combat-freeflow.md`) + Aleix's third play
notes (`docs/story/aleix-play-2026-12-05.md`); Rush gets the same, balance held (`tools/rush-curve.cjs`). Check:
- the tutorial and Corvel played start to finish on keyboard alone, mouse, pad and touch, console clean, frames; the
  weapon check on him and every foe; no white blowout, flicker, z-fighting or camera cut (`tools/camera-walk.cjs`);
- a fresh new-player reader finishes the tutorial unhelped and then zips, counters blue, dodges red and lands a
  takedown unprompted in Corvel's first crowd;
- `tools/story-curve.cjs` in band: the Captain's stats untouched, a new player wins in a few tries, the climb smooth; no
  flasks, lanterns before the boss and mid-level; 60 fps on Normal on the laptop;

**S4p. Polish** (Aleix, 2026-12-05): after S4, polish Corvel, encounters, transitions and menus, worst first, each
fix with its check.

**S4b. The other 13 bosses' new models** (9 to go; each before its island), past the old simple sheet (Aleix, 2026-12-05: "the bosses underwent a rework"), in Blender, through every
attack, the weapon check, big; its attacks show its island, a moveset of its own (no re-skin rule, 2026-12-05); bot numbers refit; Rush takes each.

**S5. The other 13 islands** (now). Recipe: `docs/story/island-recipe.md`: how to build, never what ("bigger, smaller,
different shapes ... not just a reskin"); slate cleaned, tools island-wide, and foe behaviour data-driven (done: 365,
366, 374). Build islands fast, as many at once as don't overlap, tier 2 first, each built around its boss's reworked
model. Each island's plan, before building, names its one big idea, changing how it plays, not looks (Aleix, 2026-12-05):
Mosshorn a chase, the stag hunting you and learning; Hook Rock a riot to turn on both sides;
Hushfall a silence where noise draws foes. No two islands share it. A fresh reader given every earlier island's frames fails it if it reads as a reskin or the idea doesn't change play. Its foes each fight their own
way; personalized 1-per-level + 1-per-boss music lands with it (VISION, enforced by `tests/music-islands.cjs`); through
S4's check. Boss tries rise island by island.

**S6. Story's abilities:** 2 or 3, permanent, each won from a boss. Check: `story-curve` with and without.

### Boss Rush track

**R5a. An arena at sea for every boss, now** (the panel, 5 of 5: Rush's dusk ruins are the game's worst
frames). Until a boss's island lands, every Rush and Practice
fight is on one interim arena in the picked look, darkened as Aleix asked (2026-12-04, VISION "Bright"): a deck or a
wharf from S3's kit, not a box, sized for the biggest boss. Check: `node tools/scorecard-frames.cjs` fights for three
bosses there; the boss reads against this arena, in the look of look.jpg;
`rush-curve` unchanged; a fight alone and online (two browsers).

**R5. The world reaches Rush.** As S4, S4b and S5 ship, Rush gets each boss's new model and its island arena,
mechanics included, alone and online; Gemini's arena; the lobby on your ship's deck (S2b). Check per boss: a Rush
fight in its arena alone and online, frames, the weapon check.

**R6. The playtest, then the freeze** (after the last new boss reaches Rush). Rush runs played as a skilled player and
as a newcomer; a second round fixes what they show.

### Speed track

**P1. Fast, smooth, locked** (done, v7.311.0; kept on every release). Measured on the Fedora laptop (`remote-test`),
logged in `docs/speed.md`: every load under 3 s, no frame over 25 ms across menus/Story/Rush, 60 fps held (1% lows
57+) on Normal at 100% scale.

## Balance targets (Aleix, 2026-11-21)

- **Rush median fight reached:** a new player 4-6; skilled with no good kit 12-15; skilled with two or more
  legendaries 25-30, under 5% past 40. Difficulty depends only on how far the run has got, never on team size.
- **Fights:** a boss 45-90 s, a pair under 2 min. A full-health player falls to 3-4 clean boss hits early, 2 late.
- **Attacking pays:** a counter about 2-3x a light hit; counters and Finishing Blows about a third of a skilled
  player's damage. Rarities: a common +10-15% felt over a fight, a rare noticed every fight, a legendary takes over the
  fight when it fires. Card odds 3% legendary; crates 70/25/5; starter set 6/4/2.
- **Windows stay** (dash 0.3 s, deflect about 0.35 s).

## Quality bar

- **Boss:** our boss frames hold up beside a reference game's on readability and spectacle.
- **Feel:** Aleix's, as he plays (anime action, sharp poses, weight on hits, counters landing clean).
- **Look:** islands and pirates in Aleix's picked look, consistent across player, boss and island in one frame.
- **Levels:** a player finishes a level and wants another go.
- **Speed:** P1's check met on the Fedora laptop: locked 60 fps, no stutter, fast loads, the whole game.
- **Crates:** a crate opening worth watching twice.
- **Menus:** the title, Story menu, loadout panel and lobby pass the design-audit rule book at desktop and phone
  width, and show the game as it is today.

# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- 382 (Broken): CI green (run 47514318938).
- 361 (Camera, notes 1-3): met (`docs/camera.md`). Open: walk hidden 3->8, cut 5->10; proximity hold.
- 385 (Story, S5 clean slate, 2 of 2): met: old foes, ending, companions out; Story's four cut (`docs/clean-slate.md`).
- 378 (Combat, note 11, 2 of 2): guard out front, overhead lifted, run arm swings; judges 6/6/6, stance and thrust cut (BACKLOG).
- S5 block-outs, #dev (`docs/story/<island>-progress.md`): 370 Hook Rock met (383 foes: apart 3/3, sweep clean; finished 0/3 cut); Hushfall 371, 388 noise met;
  369 Mosshorn met; 389 its chase (1 of 2) met: the Hunger hunts between fights; a cap lit per escape (`js/story-chase.js`).
- 362 (Story): notes 4-6 met. Open: camera faced away from the boat after its scene (fresh-play).
- 337/340 (Story): level 1 foes met 6/7/7.
- 294 (Bosses): Aldric reworked, awaits Aleix.
- 358, 360 (Bosses): Bertil, Agathe cut (BACKLOG).
- Story: S1-S3, S7 met; S4 under way; S5 recipe met (365); S5 tools (366); foe moves met (374).
- Notes 12-13 part (283): no gates, ways lit, scenes glide back to the goal's glow, ship scene after each boss
  (`tests/way-finding.cjs`); open: reader 7/13, the squares (`docs/story/way-finding.md`).
- Notes 18, 10, mashing (282); movement 2 (305, `docs/combat-feel-2026-12-04.md`).
- Combat: 319, 325, 326, 327, 331 unreleased; 331 foe marks: bash 3/3, rope 3/3, rally break cut.
- 364 (Story, notes 7, 8, 12): met (`docs/story/deck-364/`).
- 386 (Story, note 9): met, Powder Monkey at stair-head and fort; rails unjumpable (`railGuard`).
- Pass 329 (Story): groups tuned; next `docs/level1-rebuild-progress.md`. Broken: `corvel-foe-figures` (334 Brute tris).
- S4 left: notes 11-13, 15; judges; popup. UI style met (323).
- 381 (Bosses, Warden 2 of 2): on main with 376; lock camera frames tall bosses whole (`frameTop`); look 5/5/5: cut.
- S4b: Antlered Hunger (288; 375 met to the sheet; 379 four legs, moves cut), Bertil (289, 358), King's Blade (291, BACKLOG). 9 to go.
- Judge won: Agathe, Ringer, Tree, Gemini, Ostrey, Hollis, Oswin, Castellans, Bertil
- Speed: P1 2/2 (301); open Gull Rock first frame, card; 377 warm browser
- Rush waits on S4, then restarts at R5a; bug fixes only until then.

## Works

- Glitch sweep, camera walk, fresh-play, story-curve: `--level=<id>` (366).
- Weapon check (239): `tools/weapon-probe.cjs <bossId>`.
- Boss animation (pass 111): `via` in-between keys and `POSE_LIBRARY` (`js/data/pose-library.js`), checked by
  `tests/pose-via.cjs`; `tools/motion/` (clip to MediaPipe landmarks to rig fit to via keys); boss strips
  `node tools/anim-strip.cjs boss:<attackId>`; judge prompt `docs/bosses/judge-prompt.txt`.
- Baked figures (`js/baked/*.js`, triangle counts in each `docs/<name>-model-*.md`): wanderer, Hollow Soldier, Ashen
  Lancer, Rogue, Undead Knight, Pale Duelist, Shield Warden, Rampart Bowman, Toll Wisp, Executioner, Shover,
  Antlered Hunger, Gargoyle, Empty Sentinel, Pillager Captain, Bell Warden, Giant Skeleton, Aldric (`burn: true`),
  his crew (`tests/corvel-crew.cjs`). Checked by
  the in-page `model` filter, `Shover`, `Bowman`, `Wisp`, `Ultra performance` and
  validation at load.
- Skilled bot (189): `tools/skilled-bot.cjs`, `rush-curve.cjs replay`.
- A kit grows the bosses' bars a step a fight (191, 192), its blows late in a run (193): `CONFIG.endless.might*`, `rushGrowth`, `rushBlows`; `tests/rush-flow.cjs`.
- Fair to the player (pass 209): `windupRate` parry lead, `pressRefused`, `landedOn`; `tests/fair-to-player.cjs`.
- What a run shows (213): `#pHeld`, weekly `placeOf`/`pin`, `spread`; `tests/run-shows.cjs`, in-page `held abilities`
- Pace: `CONFIG.pace`, `CONFIG.enemy.press`/`bossDamage`, `rushPace`; `tests/boss-pace.cjs`, `rush-flow.cjs`;
  `tools/rush-curve.cjs bosses|runs|pairs` (`SKILLED=1`, `KIT=`, `SPLIT=1`; header);
  `CONFIG.endless.mightBlows`; `tools/story-curve.cjs` (`SKILLED=1`, `FOES=1`). Balance: `docs/balance/README.md`.
- Bosses fight the group (v7.35.0): `CONFIG.aggro`, `bossTarget`; `tests/boss-attention.cjs`.
- Menus (216, 222, 267): `MENU_SCENES` by id; in-page `Menus:`; `tools/menu-path.cjs`, `menu-frames`, `menu-perf`.
- Boss Rush (pass 65-73): `calling`, `offerAbilities`, `RUSH`, `CONFIG.endless`, `rushHealth`, `pickHold`
  (`js/lobby-sim.js`); `tests/calling.cjs`, `calling-browser.cjs`, `rush-alone-browser.cjs` (CI smoke since pass 184). Weekly: `tests/weekly.cjs`.
- Old Story (30-82, off the title 262): in-page `Story`, `Church`, `Story road:`.
- Replays (104): `server/replays.cjs`, viewer `js/replay.js` (tailnet door, homelab :3083); `tools/replays.cjs`; `tests/server-replays.cjs`.
- Abilities and crates (pass 107, v7.162.0): `js/data/crates.js`, `js/progress.js` (save `v` 2), `js/crate-screen.js`;
  `tests/crates.cjs`. Plain commons' touches (pass 109): `js/ability-touch.js`; in-page `plain commons`. Blade commons (pass 112): `js/common-fx.js`; `tests/blade-commons.cjs`, in-page `blade commons`. Guard commons (114, 117): `tests/guard-commons.cjs`, `mirror-shard.cjs`.
- The Finishing Blow (pass 100-103, `js/finisher.js`, `js/finisher-fx.js`): the 3rd counter; its look ink (pass 171,
  Aleix's pick, `ANIM_SETTINGS.finisherFx`); in-page `its look`.
- Summons (141-147): `js/summon-*.js`; `tests/summons-{one,two,three}.cjs`, in-page `summons`; clips `tools/ability-clips.cjs summons|summons2|summons3`, `tools/summon-closeups.cjs`.
- Legendaries I, II (151, 154): `tests/legendaries-{one,two}.cjs`, in-page `legendaries one|two`, clips `legends1|2`.
- Ultimates I-III (156-158): `tests/ultimates-{one,two,three}.cjs`, in-page `ultimates`, clips `ults1|2|3`.
- Art style: cel by default (pass 155), `?style=classic|dark|paint`; `js/style-lab.js`, `sceneDepth` on Normal
  (`tools/style-cost.cjs`); `tests/style-browser.cjs`; frames `tools/now-frames.cjs cel`.
- Story frame (207): `js/story-run.js`, `js/levels/story-greybox.js`; in-page `Story frame`, `tools/story-frame-check.cjs`;
  online (226): `story-together.cjs` in tests/ and tools/.
- Arena kit (S3): `js/arena-kit.js`, rooms `js/levels/kit-*.js`; `tests/arena-kit*.cjs`, in-page `Arena kit`;
  `tools/kit-clip.cjs`, `tools/kit-play.cjs`. Corvel (217, 229): in-page `Corvel`, `tools/corvel-{play,views,plan}.cjs`.
- The player seen through what covers them (pass 218): `js/player-xray.js`, `ANIM_SETTINGS.xray`; swing weight `swingCarry`;
  in-page `Player seen through`, `swing leans`; `tools/xray-check.cjs`. `bodyRadius` (219).
- Mid-exchange fight frames (pass 187): `tools/scorecard-frames.cjs fights` (bot-driven, frozen on a clash); the
  player's smear `CONFIG.VISUALS.ultra.trails.playerSmear`, in-page `player's blows`.
- Effects off the boss (pass 185): `tools/bloom-check.cjs [bossId]`; in-page `never cover his body`.
- Body check: `tools/body-check.cjs`, `tests/body-check.cjs`. Camera (227): `CONFIG.camera.clear`,
  in-page `camera keeps`; hurt edge `tools/hurt-frame.cjs`.
- Phone (177-181, none in CI): `tools/touch-check.cjs`, `phone-screens.cjs`, `phone-shell.cjs`, `device-report-check.cjs`;
  `tests/server-devices.cjs`.
- Controls panel and FPS counter (pass 183): `CONFIG.hud.controlsTipsFights`, `settings.fpsCounter`; in-page
  `controls panel`; `tools/controls-panel-check.cjs` (not in CI).
- Fighting stance (pass 182): `ANIM_SETTINGS.stance`, `stancePose` (`js/player-pose.js`), player `poseScale`; in-page
  `fighting stance`; strip `node tools/anim-strip.cjs fight <out.jpg> 14 2 1.8`.

## Broken

- Release (318): fixed; a green main CI run publishes a version players lack (container.yaml catch-up). Flaky once: reconnect-browser "menu recovery".
- Corvel glitch sweep: the Harpooner pressed into the player, `overlap` 41-92 a run, bar 0 (386).
- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568). Flaky once: `revive` (164).

## Needs Aleix

- Nothing (2026-12-04 review: the Fedora laptop answers over `uni-laptop`; the iPhone check is no longer a plan item).

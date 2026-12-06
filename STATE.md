# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- 462 (Shadow of War combat & camera): part 1 landed (450 + thin ramp + wall-cut cap; 26/26 camera suite). Next: Corvel gangway gunwale gap (`js/sea-dress.js`), crowd pull-back (`crowd-camera`), then combat rework + parity judge + curves.
- Shipped v7.311-v7.314: P1 (451), combat/night (453, 456, 458), vault/climb (454), scenes (455), auto-lit lanterns & foe sense (457), Frostgate/Wreck Throne places (459), 9 island/boss tracks (443) + calmer combat camera (462 part 1).
- 460 (places 2: Confetti Key, Aurel): parked on `wip/pass-460`.
- 447 (S5 Starspire): parked on `wip/pass-447`.
- 452 (S4b figure kit, 1 of 2): parked on `wip/pass-452` (its CONTINUE.md); check: Oswin's figure judge; 0/3 so far.
- 443 (Music, 1/level + 1/boss): 11 tracks landed (Stormhold, Mother Agathe, Ember Isle, Kindling Tree, Frostgate, King's Blade, Confetti Key, Oswin, Aurel, Hollis, Gust Strait); 3 islands + bosses left (`tools/music/CONTINUE.md`), then tighten `tests/music-islands.cjs`.
- 461 (figure kit, video): parked on wip/pass-461; unrendered.
- 444 (S5 Bellbrawl): playable (ring ropes); not a reskin. Open: rings too big for fights, music.
- 446 (S5 Brassdeep): playable (air line); not a reskin. Open: overlap, music.
- 441 (S5 Stormhold): playable (storm's mark); not a reskin. Open: sweep overlap, music, places.
- 440 (S5 Confetti Key): playable (the parade). Open: houses (460), music.
- 437 (S5 Ember Isle): playable (the flood); fresh-play clean; not a reskin. Open: overlap, crowds, music.
- 436 (S5 Wreck Throne): playable; fresh-play clean; places met (459). Open: music.
- 433 (S5 Aurel): playable. Open: zfight (460).
- 431 (S5 Frostgate): playable (drill); fresh-play clean; places met (459). Open: call wrap, music.
- 432+445 (S5 Gust Strait): met; open: music.
- 422+430 (Freeflow tutorial, Corvel proof): part. Judge played (`tools/judge-play.cjs`): TUTORIAL, VERBS, FUN pass; CLEAR waits on 462 crowd camera.
- 415+423+427 (S5 Hushfall): to the Warden; places cut (427): basalt tops, column cliffs, red huts; reader FAIL, no sea drop (BACKLOG).
- 378 (Combat, note 11): judges 6/6/6; stance/thrust cut (BACKLOG).
- Story: S1-S3, S7 met; S4 under way; S5 recipe met (365); S5 tools (366); foe moves met (374).
- Notes 12-13 part (283): no gates, ways lit, goal glow (`tests/way-finding.cjs`); open: reader 7/13, squares.
- 426 (Corvel foes): Thug crowds, Hauler WALL fixed, FUN pass (430).
- S4 left: notes 11-13, 15; judges; popup. UI style met (323).
- S4b: Antlered Hunger (288, 375, 379), Bertil (289, 358), King's Blade (442), Ostrey (435 `wip/pass-435`), Hollis (439 FAIL), Oswin (448). 8 to go.
- 451 (Speed P1): met (v7.311.0, Aleix: merge as it is).
- Rush: waits on S4, then R5a.

## Works

- Glitch sweep, camera walk, fresh-play, story-curve: `--level=<id>` (366).
- Weapon check (239): `tools/weapon-probe.cjs <bossId>`.
- Boss animation (pass 111): `via` in-between keys and `POSE_LIBRARY` (`js/data/pose-library.js`), checked by
  `tests/pose-via.cjs`; `tools/motion/` (clip to MediaPipe landmarks to rig fit to via keys); boss strips
  `node tools/anim-strip.cjs boss:<attackId>`; judge prompt `docs/bosses/judge-prompt.txt`.
- Baked figures (`js/baked/*.js`, triangle counts in each `docs/<name>-model-*.md`): wanderer, Hollow Soldier, Ashen
  Lancer, Rogue, Undead Knight, Pale Duelist, Shield Warden, Rampart Bowman, Toll Wisp, Executioner, Shover,
  Antlered Hunger, Gargoyle, Empty Sentinel, Pillager Captain, Bell Warden, Giant Skeleton, Aldric (`burn: true`),
  his crew (`tests/corvel-crew.cjs`). Checked in-page (`model`, `Shover`, `Bowman`, `Wisp`) and at load.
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
- Controls panel, FPS counter (183): `CONFIG.hud.controlsTipsFights`, `settings.fpsCounter`; `tools/controls-panel-check.cjs`.
- Fighting stance (182): `ANIM_SETTINGS.stance`, `stancePose`, `poseScale`; strip `node tools/anim-strip.cjs fight <out.jpg> 14 2 1.8`.

## Broken

- Flaky once: reconnect-browser "menu recovery".
- Hook Rock sweep: `overlap` 5 (Bolter parried reel), bar 0 (393).
- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568).

## Needs Aleix

- Nothing.

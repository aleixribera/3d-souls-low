# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- Story track: S1-S3, S7 met; S4 under way (Gull Rock, then Corvel).
- S4 done: island sketched, draft playable; Brann on an open wharf, foes with a `why` (234); floors burn (237);
  kit any angle (241); Brann's giant model (243, v7.267.0);
  the young pirate (246), re-cut (253), to scale, lid to the foe (259, v7.282.0); crew re-sculpted (248, v7.273.0);
  Rat's sling; story curve in band (256); entrance, ambush, sail (252, 3/3, v7.275.0); old Story off,
  full play keys+touch (262, v7.280.0); darker (263, v7.281.0; 276: Corvel exp. 0.6, HUD 2-3:1, `brightness-check`); foes harder, 4 heals (266, v7.283.0)
- Corvel pass 2 (270, v7.289.0): shops, uneven well square, stall fights, quay+pier; judges met; clip rest: BACKLOG.
- Aleix's play notes (`docs/story/aleix-play-2026-12-04.md`): 1-6 met (272, v7.291.0; story-curve `CLIMB=1`);
  9, 16, 19 met (274, v7.292.0); 7-8 met (273, v7.293.0: turns, Tab round the screen, edge marks; judges 3/3);
  17 met (279, v7.294.0: level 0 `practise`, Hob `onlyFinisher`; bot learns all 9 fight cards, fresh reader 8/8).
- Note 1 climb back in check with turns (281, v7.295.0): market and Gull Rock pairs harder; `CLIMB=1` and `MASH=1` ok.
- S4 left: notes 10-15, 18; Gull Rock dune, landing (BACKLOG); judges; popup. Glitch sweep met (268, v7.288.0).
- S4b: Brann re-skinned (231, 3/3). Bell Warden monk cut (239, `wip/pass-239`, BACKLOG); bronze warden stays.
  Antlered Hunger (257, v7.278.0, 3/3). Big Bertil (261, v7.284.0; boss bar on a plate). King's Blade (269,
  v7.287.0; island 0/3 on kept tells: BACKLOG). 9 to go.
- Menu stalls (267, pass 1 of 2, v7.286.0): switches 10-40 ms; open: first lobby frame, `audio.init` (BACKLOG).
- Rush track stopped at R5 (pass 219): R5 waits on S4, R6 after it; bug fixes only.
- PLAN Now 4 (the phone): awaiting Aleix on his iPhone; then `node tools/devices.cjs` (60 fps on Normal).

## Works

- Glitch sweep (268): `tools/glitch-sweep.cjs`.
- Weapon check (239): `weaponFloor`; `node tools/weapon-probe.cjs <bossId>`.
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
- Old Story (30-82, off the title 262): Practice, Test Grounds; in-page `Story`, `Church`, `Story road:`.
- Replays (104): `server/replays.cjs` (REPLAY_DIR, 60 days, starred kept), viewer `js/replay.js` behind the tailnet-only door
  (REPLAY_PORT, homelab :3083), list `replays/`; notes `node tools/replays.cjs`; `tests/server-replays.cjs`.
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
- Touch controls (pass 177): `js/touch.js`; `tools/touch-check.cjs [practice|rush]` (not in CI). Every screen by
  touch and a pad on the phone (pass 178): `tools/phone-screens.cjs [menus|crate|story|lobby|pad]` (not in CI).
  Installable shell (pass 179): `js/app-shell.js`, `tools/phone-shell.cjs` (not in CI).
  Device reports (pass 181): `js/device-report.js`, `server/devices.cjs`, `tools/devices.cjs`; `tests/server-devices.cjs`, `tools/device-report-check.cjs` (not in CI).
- Controls panel and FPS counter (pass 183): `CONFIG.hud.controlsTipsFights`, `settings.fpsCounter`; in-page
  `controls panel`; `tools/controls-panel-check.cjs` (not in CI).
- Fighting stance (pass 182): `ANIM_SETTINGS.stance`, `stancePose` (`js/player-pose.js`), player `poseScale`; in-page
  `fighting stance`; strip `node tools/anim-strip.cjs fight <out.jpg> 14 2 1.8`.

## Broken

- CI green (281 fixed 291-293's red: a stale alley ambush test; reconnect-browser's slow socket close). v7.291-293 never published; v7.295.0 carries them.
- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568). Flaky once: `revive` (164). Both Rush smoke flakes hardened (271).

## Needs Aleix

- Nothing (2026-12-04 review: the Fedora laptop answers over `uni-laptop`; the iPhone check is no longer a plan item).

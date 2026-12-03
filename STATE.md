# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- Story track: S1-S3, S7 met; S4 under way, its draft playable (Practice > Play a level > Corvel, draft).
- Pass 234 (Story, v7.259.0, S4 pass 1 of Aleix's notes): Brann on an open wharf by your ship; every foe at what it loots
  (`why` per zone, on `corvel-sketch-map.jpg`); smoke light. 237: floors burn as fire (3/3), his fight opens on him. S4 left: 232's crew as models (Brann done), the bot beating Brann
  (settled in 300 s), story-curve refit, judges, popup, old Story off; then S5 waits on Aleix's opinion of it (no time limit).
- 241 (S4, 1/2): kit any angle; judges 0/3, next Fountain-Church line.
- Pass 238 (v7.263.0): S4c met (2 of 2): cards go with their fight; COUNTER/FINISHING BLOW taught; mast fixed.
- S4b: Brann re-skinned (231, 3/3). Bell Warden monk cut (pass 239, 2 of 2: judges look 0/3, weapon 1/3, island
  0/3; work on `wip/pass-239`, BACKLOG); the bronze warden stays, his bell on the floor (v7.264.0). 12 to go.
- Pass 243 (v7.267.0): S4 Brann's model met (2/2): look 3/3, weapon 2/3, island 3/3; `tools/weapon-sheet.cjs`.
- Rush track stopped at R5 (pass 219): R5 waits on S4, R6 after it; bug fixes only.
- PLAN Now 2 (speed branch, PR #15) waits on the Fedora laptop (offline, needs its display).
- PLAN Now 4 (the phone): awaiting Aleix on his iPhone; then `node tools/devices.cjs` (60 fps on Normal).

## Works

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
- A kit grows the bosses' bars, a step a fight (pass 191, 192), and its blows late in a run (193): `CONFIG.endless.mightHealth`/`mightStep`/`mightCap`/`mightLate`, `rushGrowth`, `rushBlows`; `tests/rush-flow.cjs`.
- Fair to the player (pass 209): `windupRate` parry lead, `pressRefused`, `landedOn`; `tests/fair-to-player.cjs`.
- What a run shows (213): `#pHeld`, weekly `placeOf`/`pin`, `spread`; `tests/run-shows.cjs`, in-page `held abilities`
- Pace: `CONFIG.pace`, `CONFIG.enemy.press`/`bossDamage`, `rushPace`; `tests/boss-pace.cjs`, `rush-flow.cjs`;
  `tools/rush-curve.cjs bosses|runs|pairs` (`SKILLED=1`, `KIT=`, `SPLIT=1`; header);
  `CONFIG.endless.mightBlows`; `tools/story-curve.cjs` (`SKILLED=1`, `FOES=1`). Balance: `docs/balance/README.md`.
- Bosses fight the group (v7.35.0): `CONFIG.aggro`, `bossTarget`; `tests/boss-attention.cjs`.
- Menus (216, 222): `MENU_SCENES` by id, `propModel`; in-page `Menus:`, `tools/menu-path.cjs`, `menu-frames.cjs`.
- Menus (pass 51, v7.72.0): title style everywhere, `optionsItems`, `pauseFacts`, `#runSummary`, Controls (`controlRows`); in-page `Menus:`.
- Boss Rush (pass 65-73): `calling`, `offerAbilities`, `RUSH`, `CONFIG.endless`, `rushHealth`, `pickHold`
  (`js/lobby-sim.js`); `tests/calling.cjs`, `calling-browser.cjs`, `rush-alone-browser.cjs` (CI smoke since pass 184). Weekly: `tests/weekly.cjs`.
- Old Story (pass 30-82): `js/finale.js`, `CONFIG.story.road`; in-page `Story`, `Church`, `Story moments:`, `Story road:`.
- Replays (104): `server/replays.cjs` (REPLAY_DIR, 60 days, starred kept), viewer `js/replay.js` behind the tailnet-only door
  (REPLAY_PORT, homelab :3083), list `replays/`; notes `node tools/replays.cjs`; `tests/server-replays.cjs`.
- Abilities and crates (pass 107, v7.162.0): `js/data/crates.js`, `js/progress.js` (save `v` 2), `js/crate-screen.js`;
  `tests/crates.cjs`. Plain commons' touches (pass 109): `js/ability-touch.js`; in-page `plain commons`. Blade commons (pass 112): `js/common-fx.js`; `tests/blade-commons.cjs`, in-page `blade commons`. Guard commons (114, 117): `tests/guard-commons.cjs`, `mirror-shard.cjs`.
- The Finishing Blow (pass 100-103, `js/finisher.js`, `js/finisher-fx.js`): the 3rd counter; its look ink (pass 171,
  Aleix's pick, `ANIM_SETTINGS.finisherFx`); in-page `its look`.
- Summons (141-147): `js/summon-beasts.js` (hound, fox), `summon-lantern.js`, `summon-figures.js` (archer, ronin, puppet), `summon-birds.js`, `summon-crows.js`, `summon-brutes.js` (bear, mantis), `summon-coil.js`; `tests/summons-{one,two,three}.cjs`, in-page `summons`; clips `tools/ability-clips.cjs summons|summons2|summons3`, `tools/summon-closeups.cjs`.
- Legendaries I, II (151, 154): `tests/legendaries-{one,two}.cjs`, in-page `legendaries one|two`, clips `legends1|2`.
- Ultimates I-III (156-158): `tests/ultimates-{one,two,three}.cjs`, in-page `ultimates`, clips `ults1|2|3`.
- Art style: cel by default (pass 155), `?style=classic|dark|paint`; `js/style-lab.js`, `sceneDepth` on Normal
  (`tools/style-cost.cjs`); `tests/style-browser.cjs`; frames `tools/now-frames.cjs cel`.
- Story frame (207): `js/story-run.js`, `js/levels/story-greybox.js`; in-page `Story frame`, `tools/story-frame-check.cjs`;
  online (226): `story-together.cjs` in tests/ and tools/.
- Arena kit (S3): `js/arena-kit.js`, rooms `js/levels/kit-*.js`; `tests/arena-kit*.cjs`, in-page `Arena kit`;
  `tools/kit-clip.cjs`, `tools/kit-play.cjs`. Corvel (217, 229): in-page `Corvel`, `tools/corvel-{play,views,sketch}.cjs`.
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

- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568). `tests/revive.cjs` flaky once (pass 164).

## Needs Aleix

- Turn on the Fedora laptop (`uni-laptop`), docked at home with its screen free: offline since about 2026-11-27, and
  PLAN Now 2's gauntlet runs headed on its display (`remote-test` says "unreachable"; ssh to both addresses times out).
- Play the game on your iPhone from the home screen (Share, Add to Home Screen) for a few minutes of fights: the
  phone's numbers then reach the server (`node tools/devices.cjs`) and PLAN Now 4 can close against the speed line.

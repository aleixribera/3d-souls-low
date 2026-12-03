# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- Story track: S1-S3 met. S4 stopped for the new direction (pass 217): Corvel off the title (Test Grounds only).
  Left: 3 judges + reader on `corvel-clip.mp4`, popup, gate.
- Pass 218 (Rush): R1, pass 3 (the boss hid the player). Check: before/after Rush clip, judges 3 of 3: met (v7.250.0).
- Rush track: R1-R4 met; R5 waits on S4. Next: R5, or Aldric's board-like cape (`BACKLOG.md`).
- Pass 216 (Story): S2b, pass 1. Direction A (3/3) built: title, Rush lobby, Story menu (v7.251.0); audit 8/27
  fixed (`docs/design-audit/2026-12-03.md`). Pass 2: audit rest, fresh reader, keys/touch/pad path.
- PLAN Now 2 (speed branch, PR #15) waits on the Fedora laptop (offline; its gauntlet needs its display).
- PLAN Now 4 (the phone): awaiting Aleix on his iPhone: play from the home screen, then `node tools/devices.cjs`
  shows his numbers against the speed line (60 fps on Normal).

## Works

- Boss animation (pass 111): `via` in-between keys and `POSE_LIBRARY` (`js/data/pose-library.js`), checked by
  `tests/pose-via.cjs`; `tools/motion/` (clip to MediaPipe landmarks to rig fit to via keys); boss strips
  `node tools/anim-strip.cjs boss:<attackId>`; judge prompt `docs/bosses/judge-prompt.txt`.
- Baked figures (`js/baked/*.js`, triangle counts in each `docs/<name>-model-*.md`): wanderer, Hollow Soldier, Ashen
  Lancer, Rogue, Undead Knight, Pale Duelist, Shield Warden, Rampart Bowman, Toll Wisp, Executioner, Shover,
  Antlered Hunger, Gargoyle, Empty Sentinel, Pillager Captain, Bell Warden, Giant Skeleton, Aldric (`burn: true`),
  his crew (`tests/corvel-crew.cjs`). Checked by
  the in-page `model` filter, `Shover`, `Bowman`, `Wisp`, `Ultra performance` and
  validation at load.
- Skilled bot fitted to Aleix's replay (pass 189): `tools/skilled-bot.cjs`, `rush-curve.cjs replay <run.ndjson>`.
- A kit grows the bosses' bars, a step a fight (pass 191, 192), and its blows late in a run (193): `CONFIG.endless.mightHealth`/`mightStep`/`mightCap`/`mightLate`, `rushGrowth`, `rushBlows`; `tests/rush-flow.cjs`.
- Fair to the player (pass 209): `windupRate` parry lead, `pressRefused`, `landedOn`; `tests/fair-to-player.cjs`.
- What a run shows (213): `#pHeld`, weekly `placeOf`/`pin`, `spread`; `tests/run-shows.cjs`, in-page `held abilities`
- Pace: `CONFIG.pace`, `CONFIG.enemy.press`/`bossDamage`, `rushPace`; `tests/boss-pace.cjs`, `rush-flow.cjs`;
  `tools/rush-curve.cjs bosses|runs|pairs` (`SKILLED=1`, `KIT=`, `SPLIT=1`, overrides in its header);
  `CONFIG.endless.mightBlows`; `tools/story-curve.cjs` (`SKILLED=1`, `FOES=1`). Balance: `docs/balance/README.md`.
- Bosses fight the group (v7.35.0): `CONFIG.aggro`, `bossTarget`; `tests/boss-attention.cjs`.
- Mode menus (pass 216): layout `mode`, `lobbyScene`, `#lobbyMoreSheet`; `tools/menu-frames.cjs`.
- Menus (pass 51, v7.72.0): title style everywhere, `optionsItems`, `pauseFacts`, `#runSummary`, Controls (`controlRows`); in-page `Menus:`.
- Boss Rush (pass 65-73): `calling`, `offerAbilities`, `RUSH`, `CONFIG.endless`, `rushHealth`, `pickHold`
  (`js/lobby-sim.js`); `tests/calling.cjs`, `calling-browser.cjs`, `rush-alone-browser.cjs` (CI smoke since pass 184). Weekly: `tests/weekly.cjs`.
- The end of Act I (v7.36.0): `LORE.ending`, `showEnding` (`js/finale.js`), `LEVEL_5.next`, `goesOn`, `resume`;
  in-page `Story`, `Church`; `docs/scorecard/act1-*.jpg`.
- The story's ending (pass 30, 82): `LORE.endings`, `tellEnding` (`js/finale.js`); in-page `Story moments:`, `Still Mere:`.
- Story's road (pass 79): `CONFIG.story.road`, `might`, `roadMight`/`roadFlasks`, `flaskFinds` (save `finds`);
  in-page `Story road:`, `Story: a flask`; `tools/story-curve.cjs`.
- Replays (pass 104): `server/replays.cjs` (REPLAY_DIR, 60 days, starred kept, ~12 MB/h), viewer `js/replay.js` behind the tailnet-only door
  (REPLAY_PORT, homelab :3083), list `replays/`; notes `node tools/replays.cjs`; `tests/server-replays.cjs`.
- Abilities and crates (pass 107, v7.162.0): `js/data/crates.js`, `js/progress.js` (save `v` 2), `js/crate-screen.js`;
  `tests/crates.cjs`. Plain commons' touches (pass 109): `js/ability-touch.js`; in-page `plain commons`. Blade commons (pass 112): `js/common-fx.js`; `tests/blade-commons.cjs`, in-page `blade commons`. Guard commons (114, 117): `tests/guard-commons.cjs`, `mirror-shard.cjs`.
- The Finishing Blow (pass 100-103, `js/finisher.js`, `js/finisher-fx.js`): the 3rd counter; its look ink (pass 171,
  Aleix's pick, `ANIM_SETTINGS.finisherFx`); in-page `its look`.
- Summons (pass 141-147): `js/summon-beasts.js` (hound, fox), `summon-lantern.js`, `summon-figures.js` (archer, ronin, puppet), `summon-birds.js`, `summon-crows.js`, `summon-brutes.js` (bear, mantis), `summon-coil.js`; `tests/summons-{one,two,three}.cjs`, in-page `summons`; clips `tools/ability-clips.cjs summons|summons2|summons3`, side views `tools/summon-closeups.cjs`.
- Legendaries I, II (151, 154): `tests/legendaries-{one,two}.cjs`, in-page `legendaries one|two`, clips `legends1|2`.
- Ultimates I-III (156-158): `tests/ultimates-{one,two,three}.cjs`, in-page `ultimates`, clips `ults1|2|3`.
- Art style: cel by default (pass 155), `?style=classic|dark|paint`; `js/style-lab.js`, `sceneDepth` on Normal
  (`tools/style-cost.cjs`); `tests/style-browser.cjs`; frames `tools/now-frames.cjs cel`.
- Story frame (pass 207): `js/story-run.js`, greybox `js/levels/story-greybox.js` (Test Grounds until
  `CONFIG.storyRun.onTitle`, S4); in-page `Story frame`, `tools/story-frame-check.cjs` (not in CI).
- Arena kit (S3): `js/arena-kit.js`, rooms `js/levels/kit-*.js`; `tests/arena-kit*.cjs`, in-page `Arena kit`;
  `tools/kit-clip.cjs`, `tools/kit-play.cjs`. Rooms levels and Corvel (217): in-page `Corvel`, `tools/corvel-play.cjs`.
- The player seen through what covers them (pass 218): `js/player-xray.js`, `ANIM_SETTINGS.xray`; swing weight `swingCarry`;
  in-page `Player seen through`, `swing leans`; `tools/xray-check.cjs`.
- Mid-exchange fight frames (pass 187): `tools/scorecard-frames.cjs fights` (bot-driven, frozen on a clash); the
  player's smear `CONFIG.VISUALS.ultra.trails.playerSmear`, in-page `player's blows`.
- Effects off the boss (pass 185): `tools/bloom-check.cjs [bossId]`; in-page `never cover his body`.
- Body check: `tools/body-check.cjs [bossId]`; `tests/body-check.cjs`.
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
- Fight the reworked bosses in Practice (all 14, the Pillager Captain to the Bell Warden) and say what feels off or
  unfair; each one's calls are in its commits, each "awaiting Aleix" until then.

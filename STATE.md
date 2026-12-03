# State

The iterate loop's working note (`.claude/iterate.md`). Cap: 8,000 characters.

## Now
- Resumed by Aleix, 2026-12-03: stop point is the four backlog `Cut` steps (`.claude/iterate.md`).
- Pass 196 (backlog cut 3 of 4: Story's ordinary foes, 1 of 1). Check: `FOES=1 [SKILLED=1] JOBS=5 node
  tools/story-curve.cjs 24` (new) has the skilled bot falling in at most 1 in 5 of any gated fight and under 0.1 a
  chapter's walk, the default bot in at most 1 in 3: 13% / 0.06 and 33%, after the grafting hollow lost a Rootbound and the
  courtyard a lancer (v7.242.0; `docs/balance/README.md`). Next: cut 4, pass 188's Feel 3+, then the pause line.
- PLAN Now 2 (speed branch, PR #15) waits on the Fedora laptop (offline; its gauntlet needs its display).
- PLAN Now 4 (the phone): awaiting Aleix on his iPhone: play from the home screen, then `node tools/devices.cjs`
  shows his numbers against the speed line (60 fps on Normal).
- Awaiting Aleix's playtest (PLAN "Last"): 3 solo Rush runs by Aleix, a newcomer's 2 runs and a Story boss, recorded.

## Works

- Boss animation (pass 111): `via` in-between keys and `POSE_LIBRARY` (`js/data/pose-library.js`), checked by
  `tests/pose-via.cjs`; `tools/motion/` (clip to MediaPipe landmarks to rig fit to via keys); boss strips
  `node tools/anim-strip.cjs boss:<attackId>`; judge prompt `docs/bosses/judge-prompt.txt`.
- Baked figures (`js/baked/*.js`, triangle counts in each `docs/<name>-model-*.md`): wanderer, Hollow Soldier, Ashen
  Lancer, Rogue, Undead Knight, Pale Duelist, Shield Warden, Rampart Bowman, Toll Wisp,
  Executioner, Shover, Antlered Hunger, Gargoyle (`tail`, `wingL`/`wingR`), Empty Sentinel, Pillager Captain, Bell Warden (`weapon.rest`), Giant Skeleton (`carve()`), Aldric (`burn: true` glow slots drawn only while the boss burns, `js/finale.js`). Checked by
  the in-page `model` filter, `Shover`, `Bowman`, `Wisp`, `Ultra performance` and
  validation at load.
- Skilled bot fitted to Aleix's replay (pass 189): `tools/skilled-bot.cjs`, `rush-curve.cjs replay <run.ndjson>`.
- A kit grows the bosses' bars, a step a fight (pass 191, 192), and its blows late in a run (193): `CONFIG.endless.mightHealth`/`mightStep`/`mightCap`/`mightLate`, `rushGrowth`, `rushBlows`; `tests/rush-flow.cjs`.
- Pace: `CONFIG.pace`, `CONFIG.enemy.press`/`bossDamage`, `rushPace`; `tests/boss-pace.cjs`, `rush-flow.cjs`;
  `tools/rush-curve.cjs bosses|runs|pairs` (`SKILLED=1`, `KIT=`, `SPLIT=1`, overrides in its header);
  `CONFIG.endless.mightBlows`; `tools/story-curve.cjs` (`SKILLED=1`, `FOES=1`). Balance: `docs/balance/README.md`.
- Bosses fight the group (v7.35.0): `CONFIG.aggro`, `bossTarget`; `tests/boss-attention.cjs`.
- Menus (pass 51, v7.72.0): title style everywhere, `optionsItems`, `pauseFacts`, `#runSummary`, Controls (`controlRows`); in-page `Menus:`.
- Boss Rush (pass 65-73): `calling`, `offerAbilities`, `RUSH`, `CONFIG.endless`, `rushHealth`, `pickHold`
  (`js/lobby-sim.js`); `tests/calling.cjs`, `calling-browser.cjs`, `rush-alone-browser.cjs` (CI smoke since pass 184). Weekly: `tests/weekly.cjs`.
- The end of Act I (v7.36.0): `LORE.ending`, `showEnding` (`js/finale.js`), `LEVEL_5.next`, `goesOn`, `resume`;
  in-page `Story`, `Church`; `docs/scorecard/act1-*.jpg`.
- Chapters 7-14 (v7.38.0-v7.51.0, rough): `js/levels/windward-moor.js`, `saltgrave.js`, `night-gaol.js`, `aurel.js`,
  `aurel-in-ash.js`, `torn-abbey.js`, `ember-root.js`, `still-mere.js`; bosses in `js/data/bosses/` (`castellans.js`:
  the opt-in `alone` phase; `kindling-tree.js`: `holyLight`); baked `weapon: true` parts, `anim.hang`, `halos`, `breathFrom`. In-page filters by chapter name (`Moor`, `Saltgrave`, `Night Gaol`,
  `Aurel`, `Aurel in Ash`, `Torn Abbey`, `Ember Root`, `Still Mere`). A material's `tint` sets hue only. A phase's `opener` must be in its own `attacks` (validated since v7.51.0).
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
- Lock-on camera off the line (pass 188): `CONFIG.lock.side`/`sideFlip`, in-page `lock-on camera`.
- Mid-exchange fight frames (pass 187): `tools/scorecard-frames.cjs fights` (bot-driven, frozen on a clash); the
  player's smear `CONFIG.VISUALS.ultra.trails.playerSmear`, in-page `player's blows`.
- Effects off the boss (pass 185): `tools/bloom-check.cjs [bossId]`; in-page `never cover his body`. Tally (186): `damage tally`.
- Body check (retro 130): `tools/body-check.cjs [bossId]`; `tests/body-check.cjs` holds every boss with a page.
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

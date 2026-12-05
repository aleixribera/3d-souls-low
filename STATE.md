# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- Pass 321 (Story): Corvel foes' faces, pass 1 of 2: judge 4/5/3 (Harp/Brute/Odo); next: Odo's head, Harp size, door clips.
- Pass 294 (Bosses): Aldric reworked; awaiting Aleix.
- Pass 317 (Bosses): Ostrey rework 2 met (6/10), v7.302.0.
- Pass 320 (Bosses): Bell Warden 2 at 5/10, cut.
- Pass 313 (Story): tutorial met: Gull Rock a yard, 13 steps on dummies (`js/course.js`). 315: straw dummies.
- Story track: S1-S3, S7 met; S4 under way (Gull Rock, then Corvel).
- S4 done: island, wharf, Brann, the pirate, crew, curve, ambush, full play, darker, foes harder.
- Aleix's notes (`docs/story/aleix-play-2026-12-04.md`): 1-6 met (272, v7.291.0; story-curve `CLIMB=1`);
  9, 16, 19 met (274, v7.292.0); 7-8 met (273, v7.293.0: turns, Tab round the screen, edge marks; judges 3/3);
  17 met (279; level 0 rebuilt as a course since 313).
- Notes 12-13 part (283): no gates, ways lit, scenes glide back to the goal's glow, ship scene after each boss
  (`tests/way-finding.cjs`); open: reader 7/13, the squares (`docs/story/way-finding.md`).
- Notes 18, 10, mashing (282); movement 2 (305, `docs/combat-feel-2026-12-04.md`).
- Combat: 308-316 shipped; 319 on main, unreleased (deflect posture met); next and faults: `docs/combat-rework.md`.
- Pass 310c (Story): the big island is Corvel (old town retired); scenes glide in and out; bot run all ok;
  camera hidden 3, cut 5, stair 97. 304 dropped. Next: `docs/level1-rebuild-progress.md`.
- S4 left: notes 11-13, 15; judges; popup. UI style met (323).
- S4b: Brann 2 (303): giant, Boarding Leap, judge 5/10.
  Antlered Hunger redone (288). Big Bertil (289: helm, key thrust). King's Blade (291, BACKLOG). 9 to go.
- Bosses judge won: Agathe, Ringer, Tree, Gemini, Ostrey, Hollis, Oswin, Castellans, Bertil.
- Speed (301): P1 2/2. Open: Gull Rock first frame, card (`docs/speed.md`). Node tests (309): 138 -> ~66 s, budget 60.
- Rush stopped at R5 (219): waits on S4, R6 after; bug fixes only.
- Phone (Now 4): awaits Aleix's iPhone.

## Works

- Glitch sweep (268): `tools/glitch-sweep.cjs`. Camera walk (278): `tools/camera-walk.cjs`.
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

- Release (318): red releases (11 of 14, v7.286-v7.300) were their commits' red CI: others' breaks pushed on red, the counter test's punish roll (shard 4), the reconnect blink. Both tests fixed; a green main CI run now publishes a version players lack (container.yaml catch-up). v7.301-v7.303 live by 00:48 (tag to players 14-16 min, their own CI). Flaky once: reconnect-browser "menu recovery" (friend dropped, local 1 of 3).
- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568). Flaky once: `revive` (164). Both Rush smoke flakes hardened (271).

## Needs Aleix

- Nothing (2026-12-04 review: the Fedora laptop answers over `uni-laptop`; the iPhone check is no longer a plan item).

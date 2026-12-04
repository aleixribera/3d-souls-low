# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- Pass 294 (Bosses): Aldric on `wip/pass-294` (CI red).
- Story track: S1-S3, S7 met; S4 under way (Gull Rock, then Corvel).
- S4 done: island, wharf, Brann, the pirate, crew, curve, ambush, full play, darker, foes harder (234-266; git log).
- Corvel pass 2 (270, v7.289.0): shops, well square, stalls, quay+pier; judges met; rest: BACKLOG.
- Aleix's notes (`docs/story/aleix-play-2026-12-04.md`): 1-6 met (272, v7.291.0; story-curve `CLIMB=1`);
  9, 16, 19 met (274, v7.292.0); 7-8 met (273, v7.293.0: turns, Tab round the screen, edge marks; judges 3/3);
  17 met (279, v7.294.0: level 0 `practise`; bot learns all 9 fight cards, reader 8/8).
- Note 1 climb back in check with turns (281, v7.295.0): market and Gull Rock pairs harder; `CLIMB=1` and `MASH=1` ok.
- Notes 12-13 part (283): no gates, ways lit, scenes glide back to the goal's glow, ship scene after each boss
  (`tests/way-finding.cjs`); open: reader 7/13, the squares (`docs/story/way-finding.md`).
- Notes 18, 10, movement, mashing (282); movement 2 (305: run pose, brake, banked turns, no strafe spiral, locked up =
  screen up; judges 3/3, `docs/combat-feel-2026-12-04.md`); counter to the deflected foe (305). Next: foes react.
- Camera 14-15 (278 met Gull Rock; 304 held on `wip/pass-304` at the cap, unverified: drawn-house camera boxes,
  3 stairs 7 m, lock glide; Corvel before 194 hidden / 44 cut; next steps in its commit message).
- S4 left: notes 11-13, 15; Gull Rock dune, landing (BACKLOG); judges; popup.
- S4b: Brann rework 2 (303): giant, Boarding Leap, judge 3 to 5/10. Bell Warden monk (290).
  Antlered Hunger redone (288). Big Bertil (289: helm, key thrust). King's Blade (291, BACKLOG). 9 to go.
- Bosses judge won: Agathe 297, Ringer 298, Kindling Tree 295, Gemini 300, Ostrey 292, Hollis 293, Oswin 296, Hale+Harrow 299, Bertil 289.
- Speed (277): P1 pass 1/2, check `perf-bench --only tour --gate` (`docs/speed.md`). PR #15 held: main red, Gull
  Rock's first frame.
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

- CI RED (302, 22:39): original-names (`bell-warden.js:25`), reconnect-browser, in-page Oswin, Saltgrave twins (passes 290, 299).
- Release (302, 1 of 2): v7.297.0 went live 1.5 min after CI (image staged in parallel, homelab 1-min poll). Check: a version-only release live <5 min once main is green (`docs/container-updates.md`).
- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568). Flaky once: `revive` (164). Both Rush smoke flakes hardened (271).

## Needs Aleix

- Nothing (2026-12-04 review: the Fedora laptop answers over `uni-laptop`; the iPhone check is no longer a plan item).

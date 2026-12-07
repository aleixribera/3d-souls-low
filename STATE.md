# State

Working note (`.claude/iterate.md`). Cap 8,000.

## Now
- Shipped v7.311-v7.329: P1, SoW combat/camera (462-491), 1 song/level (483/487), linear Story/no scorecard (481/484), variety/foreshadowing (479/482), miniboss/lanterns/HUD (475-480/494), Rush R5a/R5 all 14 arenas & deck lobby (495-514), S6 Story abilities (513/516), Stormhold `0/0/0` (517), Confetti Key 130 carnival houses + Aurel 0 cam jumps (515, v7.329.0 `f78163c1`).
- On `main` (CI running — **cut `v7.330.0` once green!**):
  - Pass 518 (`d213f599`, Rush R6): `docs/balance/r6-playtest.md` — newcomer bot in band (6, 67s); skilled bot hits 41 cap 20/20 (needs replay recalibration).
  - Pass 521 (`b89c43b4`): enemy wind-up audio cues (`attackStart`) + struck-body squash pop (`js/impact.js`) + `tests/windup-impact.cjs`.
  - Pass 522 (`82befe03`): slow-mo master low-pass (`this.slow_f`) + `bossPhase` sting (music untouched) + `tests/slowmo-audio.cjs`.
  - Pass 520 (`fcd14cce`): Corvel z-fight pier stair footing & causeway (`js/levels/corvel.js`, `28 -> 25`, walk/cam 0).
- Next: cut `v7.330.0` on green CI; Story/Combat polish (`BACKLOG.md` game-feel: directional trauma shake, light-blow local hitstop, camera motion slider; or 1-island z-fight passes); Rush R6 skilled-bot recalibration.
- 447+470+472+473 (Starspire): 76 foes, sweep 0/0/0, `fresh-play` 0.
- 452/461/511 (S4b figure kit): parked `wip/pass-511` (2 Haiku rounds improved `figure_kit.py` + `oswin.py` + `kings_blade.py`, all mesh/body tests pass, but blind judges still FAIL procedural primitives vs GGST reference — rethink method before another round).
- 443 (Music): met (`music-islands`, `music-one-song`).
- S5 islands: Bellbrawl (444+466), Brassdeep (446+467), Stormhold (441+469+472+517, sweep 0/0/0 met), Confetti Key (440+460+515, 130 carnival houses merged, residual 11 minor zfight), Ember Isle (437+468+489+493, fights overlap 0/0 met), Wreck Throne (436+459), Aurel (433+460+515, camera 0 jumps, residual 12 minor zfight), Frostgate (431+459+486+497), Gust Strait (432+445 met), Hushfall (415+423+427, reader FAIL, BACKLOG).
- 422+430+491+494 (Freeflow tutorial/Corvel): TUTORIAL/VERBS/FUN/CLEAR PASS; Shadow of War parity PASS; HUD left-lane gap fixed (494).
- Story: S1-S3, S6, S7 met; S4 under way (notes 11-13, 15, judges, popup; UI style 323); S5 recipe/tools/foe moves met (365/366/374).
- S4b: Antlered Hunger, Bertil, King's Blade, Ostrey (`wip/pass-435`), Hollis (FAIL), Oswin (448). 8 to go.
- Rush: R5a met (495, 3/3 blind judge PASS, v7.324.0); R5 met (500-509, 514, v7.326-v7.328); next R6 (playtest, once S4b bosses finish or early pass). Speed P1: met (v7.311.0).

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
- Not in CI: `lobby-polish-browser` (flaky), `experience-browser` (320x568).

## Needs Aleix

- Nothing.

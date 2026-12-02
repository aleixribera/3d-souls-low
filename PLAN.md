# Plan

The order of work under `VISION.md`, written by the director from the grilling with Aleix on 2026-11-20. The loop
reads it every pass and doesn't edit it: cuts and finds go to `BACKLOG.md`, asks to "Needs Aleix" in `STATE.md`. Older plans: git history.

## How the work runs

- **One pass at a time**, "Now" in order (review 2026-12-02); two tracks only if a plan says so again.
- The bar is the vision's: AAA feel, runs on a toaster, anime action against fair, cunning bosses.
- **Balance is the loop's** (Aleix, 2026-11-20: "current numbers are not final"): every number in the game and in
  this plan (damage, health, timings, windows, odds, the starter set's counts, the difficulty curve) is a starting
  point. A pass may change one its step needs, with evidence in the commit; the full retune is the last item,
  to the targets Aleix set there.
- Work done outside the loop (other tools, other models) is a draft like any other: the loop reads it into `STATE.md`
  and judges it like its own. Nothing reaches players without green CI.

## Now

Review 2026-12-02 (`reports/2026-12-02.md`), in this order. Done before it: items 1-8, every "Later" item and the
"Last" balance pass's bot half (passes 104-174); their text is in git history. Item 9 (below) never started: the stop
point skipped it.

1. **Process.** (a) Write `SCORECARD.md` (it was never re-created) from this review's panel: Boss 2, Feel 2, Look 4,
   evidence `reports/2026-12-02.md`; Speed, Crates and Menus unjudged. (b) The loop file names the panel's fixed lineup,
   `.scratch/panel-2026-12-02/raw` (4 reference frames, never committed; ours retaken by
   `BOSS=<id> node tools/scorecard-frames.cjs docs/scorecard/now fights`), so every panel is comparable.
   Check: both files say so; the caps hook passes.
2. **Land the speed branch** (draft PR #15, `claude/affectionate-sanderson-86ac0c`, 10 days old): 1% low 25 to 46 on
   the laptop's iGPU, no visual change. Merge main into it, rerun its gauntlet and visual check on the laptop
   (`remote-test`), merge, release. Check: gauntlet 1% low 40+ with exit 0 on the merged commit; CI green; live-check
   shows players on it.
3. **The Elden Ring names leave** (VISION rule, 2026-11-13): `js/data/bosses/godfrey.js`, `godrick.js`, `radagon.js`,
   `maliketh.js`, `crucible-knight.js` still load as move sources ("Godfrey, First Elden Lord"), with
   `js/blackblade.js` and `js/data/move-sources.js`. Delete what nothing fights; rename what something borrows.
   Check: `grep -riE "godfrey|godrick|radagon|maliketh|crucible|elden" js tests combat-arena-3d.html` finds only
   changelog history; the tests that named them pass.
4. **Item 9, the phone**, the weakest part of the game: no touch input exists (`js/input.js`). One slice a pass, each
   by its own check from item 9: (a) touch controls in Practice and Boss Rush alone; (b) Story, the lobby online,
   the loadout panel, crates and every menu at phone landscape, design-audit rule book; (c) installable: manifest,
   icon, `black-translucent` + `viewport-fit=cover`, a portrait "turn your phone" screen (iOS ignores orientation lock
   and its full screen is broken on 26.1+ and 27.2, `reports/research-2026-12-02.md`: lay the HUD out by
   `visualViewport`, and shoot it with a forced 40 px top strip); (d) the phone's device report (fps, preset, errors,
   iOS version, insets) to the home server. Then "awaiting Aleix on his iPhone" in `STATE.md`.
5. **Feel, the judges' gap** (5 of 5 judges, both reviews): the player stands upright and idle, centred, with the
   camera straight behind; the controls panel and FPS counter sit on screen. (a) The player's combat stance and strike
   key poses read as anime: lowered, leaning, sharp holds (`js/player-pose.js`), judged on clips beside the
   reference clips; (b) the controls panel steps aside after the first two fights and the FPS counter shows only in
   `#dev` or by an option; (c) the Pillager Captain's swing bloom whites out his whole body (3 of 5 judges): his
   effect never covers him (VISION); (d) a long boss name runs into the damage tally ("Corve" and "-1080" overlap).
   Check: the same panel (item 1's lineup), fight frames taken mid-exchange in real play, Feel median 3+; a clip of a
   fight for Aleix, since stills can't judge feel.
6. **Rush fights are too short for a real player.** Aleix's run on v7.225.0 (replays, 2026-11-21): 22 fights won,
   18-64 s, median about 36 s, against the 45-90 s target; the bots read 72 s at fight 6 (`docs/balance/README.md`).
   Fit the skilled bot to his replays (deflects and counters a minute, fight times on the same bosses) before tuning,
   then tune boss health or pace so the fitted bot lands 45-90 s. Check: the fitted bot's per-boss times within 20% of
   his on the bosses both fought; then its fight-6 median 45-90 s and the three Rush medians still inside their targets.

## Track 1: bosses, then the phone

Done: the art style (cel, Aleix's pick, default since v7.205.0), the boss creation system (pass 111 on) and the whole
roster through it, Gemini last (pass 153); bosses await Aleix's fight. Their text: git history. A new boss follows the
system: a one-page design, Blender model, animation (free tools; paid only with Aleix's yes), effects that never cover
a wind-up, a blind judge against reference-game clips, Aleix's fight last.

### 9. Fully playable on the phone, from the same link (Aleix, 2026-11-21)

"Make it feel and play good." Every mode on the phone, landscape only: Story, Boss Rush online in the same lobby as PC
players, Boss Rush alone, Practice, crates, the loadout panel and every menu.
- **Controls** (mobile action-game standard): a floating stick on the left half; a right thumb cluster with light,
  heavy, dodge and deflect, the four ability keys in an arc; drag the right half for the camera; tap a foe to lock
  on. The same lock-on and aim help the PC has, the same windows and damage. A gamepad paired to the phone works.
- **Installable app:** the home-screen launch (manifest, icon, splash) is full screen with no browser bar, respects
  the notch and home bar, keeps audio working, and a first phone visit shows an "Add to Home Screen" hint.
- **Speed:** 60 fps on Normal on Aleix's iPhone 15 Pro; 60 fps on Low on a 2021 mid-range Android, 30 at worst on
  older. Render scale 100% of CSS pixels, sharpness capped at 2x (VISION).
- **Real-device numbers:** live debugging an iPhone needs a Mac, so the game, on a phone, sends frame rate, the
  preset and errors to the home server while it plays; the loop reads them like replays. Emulation (Playwright WebKit
  and Chromium at iPhone and Android sizes, touch on) covers the rest.
Check: every mode played through in emulation with touch only (frames in `docs/scorecard/now/phone-*`, the console
clean); the design-audit rule book passes the touch HUD and menus at phone landscape; a gamepad works; then Aleix
plays on his iPhone from the home screen, and his device's numbers in the server meet the speed line. Until he has,
"awaiting Aleix" in `STATE.md`.

## Track 2: abilities and crates (Aleix, 2026-11-20)

Done: item 7 (crates unlock abilities, the starter set, the loadout panel; pass 107) and item 8 (the ability pool, batch
by batch, passes 109-159). Their text: git history. A new ability follows `design/abilities/STYLE.md`; card text is
trigger and effect only (AGENTS.md rule 10).

## Later, in brief

Done, passes 161-172 (kept for what each meant): Boss Rush alone shown only when the lobby can't be reached,
or through a hidden button, the lobby the default (VISION, 2026-11-21); the style carried to enemies and levels; Story chapters 7 to
14 out of rough form; the showcase's finale as the Finishing Blow (`js/showcase.js`); the Boss Rush curve as settled
(no wall, ever: slowly harder every fight); the Finishing Blow's look (judge's last gaps in `STATE.md`).


### Last: one balance pass for the whole game (Aleix, 2026-11-21)

Once every ability is built, the roster reworked, the player finished and the style set; until then passes tune only
what their own step needs. Scope: every number that changes play (player stats and damage, bosses and enemies, the
Rush run, abilities, card and crate odds), not what the vision fixes nor anything only drawn.
- **Alone:** tuned for one player, nothing changes when friends join (VISION). The bots set the targets
  (`tools/rush-curve.cjs`, `bot-fights.cjs`, `story-curve.cjs`); replays and Aleix's play confirm. First fix
  `rush-curve.cjs runs` with `KIT=strong` (crashes on `payload`, 2026-11-21).
- **Rush, median fight reached:** a new player (the unskilled bot) 4-6; skilled with no good kit 12-15; skilled with
  two or more legendaries 25-30, under 5% past 40. On 2026-11-21: 5, 8, unmeasured; Aleix alone reached 27-29.
- **Story:** a new player beats a chapter boss in 2-4 tries, a skilled one in 1-2; foes kill only the careless.
- **Fights:** one boss 45-90 s, a pair under 2 min. A full-health player falls to 3-4 clean boss hits early in a run,
  2 late: combos kill, single hits don't. Full health and flasks each fight. The first death ends a solo run; only an
  ability may give a second life.
- **Attacking pays.** Today it is a wait-to-deflect game: the Finishing Blow (about 14% of a bar) dwarfs plain hits
  (0.5-1%) (Aleix). Plain hits rise, the Finishing Blow comes down, a counter is about 2-3x a light hit; counters and
  Finishing Blows make about a third of a skilled player's damage.
- **Rarities:** a common is a stat felt over a fight (+10-15%); a rare a technique noticed every fight; a legendary is
  OP and noticeable: it takes over the fight when it fires (10-20% of a mid-run boss's bar), two make a run feel broken
  in a fun way, and the curve rises to meet them (pass 73's nerf overturned). In a great kit late in a run, abilities
  deal about half the damage.
- **Odds:** cards keep 3% legendary and Crowned's guarantee. Crates 70/25/5, a legendary within the first 3 crates and
  never more than 10 apart. Starter set 6/4/2.
- **Windows stay** (dash 0.3 s, deflect about 0.35 s); the counter's reel may grow to about 0.6 s. Movement and attack
  speed up to +15% where a judge reads the clips as more anime; bosses keep up through the curve, never narrower windows.
- **Then:** Aleix plays 3 solo Rush runs, a friend new to the genre 2 solo runs and a Story chapter boss, all recorded;
  a second round fixes what those runs show against these targets.
Check, written to `docs/balance/`: the three Rush medians inside their targets (60 runs each); `bot-fights` fight times
inside 45-90 s; a bot pressing every opening kills faster than one that only waits to deflect; each legendary's share
of a mid-run fight's damage; the crate odds tested over the whole pool; then "awaiting Aleix's playtest" in `STATE.md`.
## Scorecard rows

What a 5 means, for the judge (`SCORECARD.md`):
- **Boss:** a blind judge can't tell our boss clip from a reference game's on combat readability and spectacle.
- **Feel:** a fight clip reads as anime action: sharp poses, weight on hits, counters landing clean.
- **Look:** the chosen style, consistent across player, boss and arena in one frame.
- **Speed:** 60 fps on Normal at 100% render scale on integrated graphics, every effect on.
- **Crates:** a crate opening a judge would watch twice.
- **Menus:** the loadout panel and lobby pass the design-audit rule book at desktop and phone width.

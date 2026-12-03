# Backlog

The loop's cuts and finds (`.claude/iterate.md`); the order of work is `PLAN.md`. Cut to the 2026-11-20 plan by the
review (`reports/2026-11-20.md`): every boss is rebuilt through the boss system (PLAN 5-6), the art style is chosen
anew (PLAN 4) and crates unlock abilities (PLAN 7), so each old boss's, model's and crate's leftovers went. Git keeps
them (`git show 88f1abd:BACKLOG.md`). Promoted into the 2026-12-03 plan (R2-R4): the pace, refund and dodge bugs, the
run's blessings, Weekly and summons lines, the eyebrow labels, the run intro and the area marks' colour.

## Combat and online (bugs and finds)
- Open (pass 253, the young pirate, after 2 re-checks; `docs/scorecard/now/pirate-states-game.jpg`, game camera;
  `node tools/anim-strip.cjs states` prints each state's lid and blade share in view): the lid hidden in the backhand
  and the stab (light2, light4: 15-20%); the backhand still reads as a stiff side-on curve; the blade a thin dark
  line in the parry and finisher (`weaponGlow`); the swing trails' white flare covers the blade (strike fx).
- Find (pass 231, its six judges): Brann's sea leans on one cyan ring and foam; they asked for harbour objects (an anchor on a
  chain, a rolling wave crest, wet patches that stay like his fires) and a second hook pull. The opaque drop streaks
  (`ultraFx.drops`) drew nothing in a side strip (live, 300 of them): worth a look before blood relies on them.
- Find (pass 237, 3/3 judges passed the new burning floors on `corvel-view-fire-*.jpg`): their one shared find, the flames are
  soft teardrop sprites with no ink or light bands, like stock particles beside the inked world; also no smoke over a patch.
- Found (pass 217): in a level of rooms a kicked barrel stays inside its one room rect: it stops at the seam to the next open room and passes through solids inside it (the fountain). Collide it with the world's solids instead.
- Stand-in (pass 217, S4): Corvel's set pieces are kit stand-ins: the house falling across the market and the bell tower are burning floors (`shifts` on a zone), the Brute walks out of the yard (no wall breaks), pitch jars are kicked barrels, no throw. The real ones when S3's polish comes.
- Found (pass 226, S7): Story online is proven on the greybox; Corvel online still needs its zone `shifts` started by people
  (`arenaKit.dueAt` counts only `own` bodies, the bots, on the server), the Torchboy's fire reaching online players (217), its
  traps and barrels in frames; cutscenes are skipped online (the world can't hold for one player).
- Find (pass 211, fresh readers of the kit clips): spikes strike a player with no flinch (`loseHp`, not a hit); barrels and rope
  posts can stand in front of the camera; barrels drawn without interpolation; kit blows give no damage credit online.

- Find (pass 197): a body drive under every player swing showed on close strips, not to the panel (Feel 2 from
  all 5). Pass 202 took the read at distance; still open: motion blur in the swings.
- Other games' names left in code after pass 176 (PLAN Now 3 cleared Godfrey, Godrick, Radagon, Maliketh, Crucible,
  Elden): Margit (26 lines), Malenia (10), Destined Death and `destined` (36, an opt-in nobody uses since pass 176, as
  is `sphere`), Black Blade (`js/blackblade.js`), Tarnished, Mohg, Morgott, Erdtree, Leyndell; mostly comments and old
  tests' "no old names" regexes. Clear one, then add it to `docs/old-names.txt` (`tests/original-names.cjs`).
- Dead references to posture and executions since the Finishing Blow (pass 100): `camera-feel.js`, `animator.js`
  (ES.BROKEN), `lessons.js`, `data/lessons.js`, `levels/long-hall.js` (the lessons `stance` and `execute` wait on
  events that never come), `rig.js`, `world-hints.js`, `tests/onboarding.cjs` (PLAN 3).
- Server claim gaps (harmless among friends): flask use (`useItem`) is not checked; a parry claim during a gilt echo
  is not rejected; a bolt inside a parryable attack is checked with `canParryAttack`, not `canParryHit`.
- 92 of 197 boss attacks can't be deflected (area hits, leaps); PLAN 5's "`noParry` on a quarter at most" applies
  per boss as each is rebuilt (per-hit `noParry` exists).
- `startFight('dummy')` under `Game.manualClock` turns positions to NaN (no `speed`, starts in chase).
- A test that empties `Game.enemies` without `sim.clearEnemies()` leaves figures for later tests; a runner check
  would catch it.
- Flaky: `abilities` Node check (`tests/abilities.cjs:572`, run 43632565109); `lobby-polish-browser` preset switch.

## Story
- Open (pass 257, S4b Hunger): forelegs apelike head-on; steep back; faint ribs; Hind Kick hooves under the rump;
  antlers cover the boss bar up close; old meshes in snow-church.js.
- Open (pass 252, S4 Corvel, judges): the cutting's outcrops read as flat boxes; haze and bloom wash cutscenes, sail
  and subtitles; deck, helm and gangplank bare and flat; a mast behind Brann as he stands. Pass 250's: no view from
  the terrace down to the fountain, one lane straight, a blank wall behind the church square.
- Open (pass 254, S4 Gull Rock layout, re-checks spent; cliff path and places met): the dune track reads straight at
  the camera (a way piece is straight; its bend is at the join, out of view): wants a curved way piece in the kit. The
  landing's camera crowded by the upper flight's rock and the rim's boulders.
- Cut (pass 239): S4b's Bell Warden as the Hushfall monk, two passes (236, 239), judges round 4: look 0/3, weapon 1/3,
  island 0/3. The old bronze warden stays live. On `wip/pass-239`: the
  monk, a robe skinned to the legs (`skirt`), the `hush` element and
  paper prayer slips (`js/ultra-boss.js`). Judges' gaps: in crouches the robe bunches into a lumpy sack with knee
  shapes, the body a bean with the head sunk in; the yoke crosses his head in lunges (Sweep and Return); blows burst on
  the floor while the striker is overhead or behind him (sweeps, Upswing); slips read as stone rubble, nothing says
  silence. Try: a monk built for the camera (neck, shoulders, a hem that flares), the yoke smaller and lower, effects
  at the striker's head, a shush pose.
- Find (pass 232): the world cards' weak spots, each named by one judge of three: blotchy cel bands on the big coats
  (Bertil, Ostrey, Oswin, Agathe, Hale), Hollis's melted sash, Aldric's slab sash end, the Ringer's chain as loose
  rings, the King's Blade's blank face. Fix in the in-game model swap (S4b).

## Boss Rush

- The Boss Rush curve (PLAN "Later"): fights run 68-160 s at 1x; one swift-kill par for every boss
  (`CONFIG.swift.late`) favours quick bosses: a par from each boss's own health would even it. Bots never hold a heavy
  to full charge, so charge abilities are unmeasured by `tools/rush-curve.cjs`.
- Crowned fights: no own final phase, no arena change; modifiers are pace-only.

## Speed

- Touch devices go straight to Low at native resolution: untested on a phone; next lever a cheaper Low material.
- High on weak GPUs: flame glows and light pools are the other steady cost; fewer, tighter quads.

## Clean-up

- Kit parts no model uses (kit-identity.js, kit-premium.js, bodykit.js): `quiver`, `archerHarness`, `cowl`,
  `wispHat` and the rest listed in `git show 88f1abd:BACKLOG.md`.
- Opt-in mechanics no content uses: `lifesteal`, hazard floors, flame `breath`.
- Hollis's mantle (pass 143, `bars-1`): from the side camera it still fills the frame for a beat after the Pavane's first
  cut and through Ravenous's turns, his back turned; the game camera sees him. A shorter or split mantle on the model.
- Oswin's mantle (pass 145): it still turns as one board through the Royal Progress's turn from the side camera; a
  split mantle, as Hollis's. Pass 146 (`bars-1`): the same through Empty Reign's wind-up and after the Sworn Fist.
- Deferred from item 8 batch 1 (pass 109): Iron Blood veins, Quick Draught smear, the level-IV streak, card hover
  loops (design/abilities/BUILD-ORDER.md).
- Pass 148's `bars-1` round (Agathe's) saw two older bosses' wind-ups covered: the Regent's Feast washes his whole body
  red and then a fire burst whites it out; the castellans' Hewing opens on a white flash over the body. Check against
  Oswin's fix (pass 146, `js/effect-lighting.js`).
- Cut (pass 223): the player still reads as sinking into Aldric up close (pass 223's reader, rush-clip-phone-sheet.jpg;
  two passes on it). The figure gap in `tools/rush-clip.cjs PROBE=` (`overlap`, `overBone`) puts 5-17% of frames under 0,
  run to run, mostly his arms in blows and his striding knee while the bot hugs him at bodyRadius; 1.2 m did not move it
  past the noise. Try: his hold distance never inside body contact, or separation from his drawn figure. The round
  dust reads flat grey (the new look's). Other bosses' `bodyRadius`: `OPENING=<id>`.
- Found (pass 227's reader, rush-clip-phone-sheet.jpg, Aldric at phone size): his pose reads squashed into a low
  crouch on spindly legs (0:04, 0:11); a white flash washes out both fighters (0:09, 0:13); the player stretched at an
  odd diagonal (0:03, a roll?); an orange burst over his name and bar (0:14); the overlap above (0:19).
- Found (pass 228's reader): the Rush lobby's background is black right after the name screen; touch shows keyboard
  keys in world hints over foes (lesson cards fixed, pass 233).
- Found (pass 238's reader, gull-rock-run-sheet.jpg + cards-sheet.jpg, PASS): a palm trunk between camera and player in
  the first BLOCK fight, under a white flash; the MOVE card faint over the cove's fog; "The barricade falls" over cards.
  The FINISHING BLOW card did not show in the bot's run. The Long Hall still teaches STANCE/EXECUTE (and Sunken Keep
  SHIELDS), which nothing can complete since the Finishing Blow: gone with the old Story (S4).
- Deferred (pass 228's design-audit, docs/design-audit/2026-12-03b.md): copy and onboarding F07 (Tutorial buried in
  More), F08 (which mode plays with friends), F11 (Story's Begin says nothing), F16 (Play in private), F17 ("Crowned");
  type scale F20, F22. Judges: the lobby's ‹ › mode stepper has no label.

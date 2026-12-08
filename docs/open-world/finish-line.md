# The finish line (level 1)

The Open World is finished at this level when every row reads **Met** on the live build, each with its check's output
from the current version. Rows come from `VISION.md` and `PLAN.md` (its "Shadow of War parity" map); their quotes bind. A row is met only by its check.
`node tools/finish-line.cjs` runs the automated ones and prints this table (to be built in milestone 1). A row marked
"reviewer" needs two fresh reviews in a row grading it Met (`reviewer.md`). Rows 4, 11, 12 and 21 are the foundation:
until all four are Met, breadth is frozen (PLAN, "Quality before breadth").

When every row is Met, write level 2 below it: the same rows with stricter targets, the vision unchanged, each with its
reason, and keep going (Aleix, 2026-12-08: "Continue polishing, but with way higher standards ...").

State on 2026-12-08, v7.337.0. "No check" means the check does not exist yet.

| # | Row | Check | State |
|---|---|---|---|
| 1 | **The first ten minutes:** a new game reaches its first fight within 60 s, never 60 s with nothing to do, no death that feels unfair, console clean | `ow-ten.cjs` numbers + reviewer on its clips | No check |
| 2 | **Combat kit:** every move of the Shadow of War kit (`VISION.md`, "exact combat & keybinds") on keyboard alone, keyboard and mouse, and controller | ow-bench parity + an input test per device | Partly: parity ok, no per-device test |
| 3 | **Fair but challenging:** every foe and boss attack shows a blue or red sign; a skilled bot wins every crowd, a new-player bot wins most crowds and some captains; boss fights 45 to 90 s | ow-bench bot fights | Met (pass 4): every ring boss 63 to 79 s for the skilled bot |
| 4 | **Combat feel and look:** anime action, sharp poses, weight on hits, counters land clean, weapons behave | reviewer on fight clips | No check |
| 5 | **Foes:** foes fight in ways of their own per trait and region, never just more health; captains with name, strengths, weaknesses, fears, immunities and memory, as Shadow of War's | reviewer + ow-sim | Partly |
| 6 | **Nemesis and crew:** Shadow of War's nemesis: captains rise, get promoted, duel and feud, ambush, cheat death and come back scarred; warchiefs with bodyguards; followers fight, guard, can betray, man the ship and hold an island; the bounty sends hunters and rival crews | ow-sim tests | Not met: no promotions, holding or bounty |
| 7 | **The sea:** four rings, each with its own boss; 50+ islands; the long tail past the last ring | ow-bench generation | Met (pass 4): 4 rings each with an overlord, 54 islands, the long tail |
| 8 | **Bosses:** each ring's boss is its overlord, drawn from the shared library like any captain (a boss size, more abilities, no attack set of his own written for him), fought in his fortress after his warchiefs and a siege, with a skippable entrance | reviewer + the weapon check | Partly (pass 7): the four overlords drawn from the library with an entrance, warded by drawn warchiefs with bodyguards; the reviewer has not judged them |
| 9 | **Not empty:** something worth stopping for every 30 to 60 s of walking on every island | ow-bench density | Met on the first three islands; others unchecked |
| 10 | **Progression:** levels and three trees whose skills unlock moves, each with chosen upgrades; gear from parts, with sets and gems; ship upgrades open the rings | ow-sim + ow-data | Partly: built, not judged |
| 11 | **Look:** Bright and Bold cel-shaded, one style across player, foes and islands; sculpted figures, never crude | reviewer on frames | No check |
| 12 | **Camera:** never cut off or inside a wall, no cuts, no shake, frames the crowd | `ow-ten.cjs` camera numbers + reviewer | No check |
| 13 | **Music and story:** a song per ring and per boss, crossfades, no abrupt cuts; entrances short and skippable | a music test + reviewer | Not met: no music |
| 14 | **Co-op:** up to four friends join a world; nothing gets harder because more joined | `ow-coop` + ow-sim | Met |
| 15 | **Speed:** 60 fps on Normal on the Fedora laptop, 1% lows 57+ (or the blank page's floor), every load under 3 s, no stutter | `tools/perf-headed.sh --only ow` | Close: the fort fight 1% low 54.2 against a floor of 55.9 |
| 16 | **Controller first:** a PS4 or Xbox pad plays everything with Shadow of War's layout; every prompt and the menu follow the pad in use (Xbox or PlayStation names); keyboard and mouse as Shadow of War's PC keys | `tests/ow-input.cjs` + reviewer | Partly: pad play, prompts, menu and rumble built; no per-device test yet |
| 17 | **UI:** plain English, clear HUD, menus that pass the design-audit rules at desktop widths and with a pad | design audit | No check |
| 18 | **Health of the code:** typecheck, the Node group, smoke tests green; Story, Boss Rush and Practice green in CI | CI | Met |
| 19 | **Aleix's notes:** every note in `playtest-log.md` closed with evidence | the log | Open: one general note |
| 20 | **Live:** the latest release is live on the homelab and the preview link | the version shown at the play link | Met (v7.337.0) |
| 21 | **Beats the bar:** an Open World fight beats a Story fight in the fresh reviewer's blind side-by-side, with Shadow of War in mind (PLAN, "Quality before breadth") | reviewer, two reviews running | Not met: not graded yet |

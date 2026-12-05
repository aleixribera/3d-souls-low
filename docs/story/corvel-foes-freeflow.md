# Corvel's foes under freeflow (pass 413)

What every Corvel foe kind becomes under freeflow (`docs/combat-freeflow.md`, "Corvel's foes, reworked"; Aleix,
2026-12-05: "Make sure the enemies in Corvel get reworked too, especially the door shield, I hate that enemy"). Every
kind is redone, not re-tuned: its role, its moves, its signals, its place in a crowd. The retune pass (PLAN Now item 2,
after freeflow's core: zip 408, healing 409, inputs 410, camera 412) builds the changes to the old kinds and places
everyone in the fights below. Like everything we write, a reference: play may move the numbers, never the goals.

## Rules every Corvel foe follows

- **Blue** (counter it, L): the head sign as the blow winds up. **Red** (dodge it, Shift; a low red also jumped, Space).
  Every blow is one or the other, and wound up at least 0.45 s (`tests/corvel-kinds.cjs` holds the new kinds to it).
- **No walls.** No foe carries a guard the player has to chip at: shields, doors and front guards go. Tough foes are
  opened in a moment by one of the three verbs, never by many blows:
  - **stun** (E, any time): a crowd foe drops dazed; a special staggers at once (Odo: see his line);
  - **counter** (L on blue): the foe reels, open for a string of strikes;
  - **vault** (Shift toward a foe): over him to his back.
- **His back is open.** The old "Off My Deck!" blows that punished going round a foe go: the vault is a verb now, and a
  foe that punishes it teaches the player not to use it. Specials turn slowly enough that a vault buys strikes.
- **Every red is followed by an opening:** the recovery after a dodged red is the special's window, longer than after a
  blue.
- **Crowd foes hit small** (6-9), the specials hard (15-30). The player rarely dies to the crowd alone; a flow broken by
  many small hits hurts.
- **Flasks are gone:** the Harpooner's "No Drinking on Deck!" (it answered a drink) goes with them.

## The kinds

| Kind | Role | Blue (counter) | Red (dodge / jump) | Stun | Counter | Vault | Per fight |
|---|---|---|---|---|---|---|---|
| Dock Thug (new) | crowd | Pin Swing, Pin Jab | Tackle (dodge, or vault him as he comes) | dazed 1.5 s: the takedown's easy mark | reels 1.5 s, down in the strikes after | over him, into the next foe | 3-7 |
| Anchor Hauler (new, the door Brute's replacement) | special | Anchor Swing, Shoulder Barge | Anchor Sweep (low: jump), Drop Anchor (dodge or vault) | staggers at once, 1.6 s | down 2.6 s | his back, a long slow turn | 0-2 |
| Harpooner | special, reach | Jab, Jab Again, Harpoon Charge | Reel In (low hook: jump), Harpoon Line (thrown: dodge, or zip to him while he hauls) | dazed 1.5 s | the haft knocked down, 2 s | inside his reach: he is weak up close | 0-2 |
| Powder Monkey | special, mover | Match Jab, Dart In | Powder Flash (fire where it bursts: dodge out), Powder Keg (new, a lit keg rolled at you: dodge) | his powder horn bursts round him: he and the thugs beside him reel | singed, he runs 2 s | n/a (small): zip catches him mid-dart | 0-1 |
| First Mate Odo | elite (one fight) | Chop, Chop Again, Cut the Rigging (third cut held) | Hard to Port! (low turn: jump), Boarding Leap (dodge or vault), String Him Up! (grab: dodge) | staggers only once his bar is a third down (an elite, adjusted); before, the stun only stops a cut | reels 1.8 s | to his back: he turns faster than the Hauler | 1 |

### Dock Thug (crowd, new)

One of Brann's dock hands turned looter. The island's own crowd foe ("each island has its own crowd foe that fits
it (dock thugs, prisoners, novices), quick to beat, still a finished model"). Stocky, a grown bruiser over the player and under the Harpooner (1.4x, 2.85 m):
Brann's red-and-white jersey, his gold sash, a black watch cap, a fat belaying pin off the ship's rail
(`tools/blender/cv_thug.py`, `MODEL_DEFS.cvThug`). Three looks so a crowd isn't one copied model: the red-and-white
jersey, `navy` (navy stripes, a red cap) and `faded` (a cream jersey, red stripes): a placement's `variant`.
- 45 health: four or five strikes, a counter and two, or one takedown. Waits his turn (1.4-2.6 s between swings), and
  thugs fighting together spread round the player (`moves.pack`), so a crowd's blows come from all sides, one at a time.
- The fodder the combo is built on: the zip carries the player from thug to thug, and the special's throw downs several.

### Anchor Hauler (special, new): the door Brute's replacement

The Brute with the plank door goes as he is: he was a wall the player hit for ages. The Hauler is the same weight on
the island (the big man of Brann's crew) with nothing to hit through: a giant with a ship's anchor, no shield, his
front open. Shaved head under Brann's red kerchief, a ginger beard in two brass-ringed plaits, the anchor's chain slung
across his bare chest (`tools/blender/cv_hauler.py`, `MODEL_DEFS.cvHauler`).
- **He is never a wall.** 240 health and no guard; crowd strikes don't stagger him (poise 200), so he keeps coming
  through a combo, but every verb opens him at once: the stun staggers him, a counter puts him down 2.6 s, a vault puts
  the player at his back and he turns slowly (1.8 rad/s).
- **Anchor Swing** (blue, 0.75 s): round from his right, waist high. Counter it.
- **Shoulder Barge** (blue, 0.9 s, from 4 m and more): head down, he runs at you; any thug in his way is bowled over
  (`trample`). Counter it, and his own barge has already knocked his crew down: the crowd's payoff.
- **Anchor Sweep** (red, 1.0 s, low): the anchor coiled low behind him, then flung flat through your shins. Jump it;
  it bowls over thugs too, so a jump over it in a crowd clears the ring.
- **Drop Anchor** (red, 1.2 s): hoisted overhead, then down flukes first into the planks; dodge or vault. The flukes
  bite and he stands there hauling it free for 2.2 s: the fight's big opening, front or back.
- Per fight: one, two at most, among thugs. Never the only foe after his first meeting.

### Harpooner (special, reach)

Keeps his kit's shape, redone: blue on every haft blow (Jab, its late second, the Charge), red on the hook (Reel In:
jump the low hook; its old parried chop folds into the reel's recovery) and the thrown Line (dodge it; caught, the zip
to him cuts it while he hauls). His Off My Deck! (the butt at his back) and No Drinking on Deck! go. Close in he is
weak: inside his reach his jab is slow to turn, so the zip in is his answer.

### Powder Monkey (special, mover)

Keeps his darting (`moves.approach dart`, flank). His slow match no longer guards his front (a guard is a small wall):
he is caught by the zip mid-dart instead. Blue Match Jab and Dart In; red Powder Flash (fire where it bursts) and a new
Powder Keg, a lit keg rolled at the player's feet: dodge, and the keg bursts among whatever thugs stand behind you.
The stun knocks his powder horn: it bursts round him and staggers the thugs beside him.

### First Mate Odo (elite)

Fought once, at the church, with a crowd now: "All Hands!" rallies the thugs round him (his `rally`, onto every crew
foe in range, not one Harpooner). His kit stays (blue cuts, red turn, leap and grab); the one adjustment for an elite:
the stun staggers him only once his bar is a third down, before that it only stops the cut he is in. His Off My Deck!
goes with the others.

### Kinds Corvel no longer fields

- **The door Brute** (`doorBrute`, `pillagerBrute`): out of Corvel. Old Hob (Gull Rock) and the crew yard still wear the
  plain door Brute; the retune pass swaps Old Hob for a Hauler too, so no fight in the Story has a door shield.
- **Torchboy and Roof Rat** (`js/data/corvel-crew.js`): not in Corvel's fights since pass 311; parked.
- **Captain Brann** (the boss): bosses follow freeflow "adjusted": weapon glows only, no head sign. His own pass.

## Corvel's fights, as the retune pass places them

Crowd fights of 5-10 (VISION): a few specials, more thugs round them. 9 fights, about 60 foes where pass 386 had 15.

| Spot | Who | Count |
|---|---|---|
| beach | 5 thugs, a Harpooner | 6 |
| quay | the Hauler's first meeting: a Hauler, 4 thugs | 5 |
| market | a Harpooner, a Hauler, 5 thugs | 7 |
| stair-head | the Powder Monkey's first meeting: he and 4 thugs | 5 |
| square | 2 Harpooners, 5 thugs | 7 |
| elite | Odo, a Harpooner, 4 thugs (his rally) | 6 |
| cliff | 2 Haulers, 4 thugs | 6 |
| fort | a Hauler, a Harpooner, the Powder Monkey, 6 thugs | 9 |
| dock | a Harpooner, a Hauler, the Powder Monkey, 7 thugs | 10 |

## As built (pass 426)

Placed in `js/levels/corvel-foes.js`, the door Brute out of Corvel. What play moved from the plan above:
- **The Thug's bar:** 120, not 45. The player's strikes do 42-56, so 45 died to one; 120 (x1.25 in Story) is four
  strikes, as the plan meant and as Aleix's note 3 holds (`tests/story-foe-might.cjs`). His hits 5-7 (x1.3 in Story).
  `crowdFoe: true` skips the Story's floor on a foe's bar and poise (`js/game-level.js` levelMight), so he flinches.
- **Each kind's stun** is its def's `stun` (`Enemy.stunned`): the Hauler `{ time }`, Odo `{ after: 0.67 }` (above two
  thirds of his bar the stun only stops his cut), the Powder Monkey `{ burst }` (his crew within range reel too).
- **Powder Keg -> Powder Trail:** a line of ground fire toward you (the island's own fire, no new prop). Red: dodge out.
- **The Harpooner** 260 to 200 health, his charge 26 to 20: in a crowd a third of a bar was too much. **Odo** 820 to 700.
- **The Hauler** 240 to 150 health: three judges failed him as a wall ("still standing after two and a half minutes"); one
  opening (a counter, the stuck anchor, the stun) now nearly ends him.
- **Counts** as the table, but the market 6, the fort 8 and the dock 9: the default bot ran out of time at the fort at 9, and one foe more hid a special from the way in
  (`tests/corvel-placement.cjs`: a thug never stands before a special; thugs may stand behind thugs).
- **The climb** (`LEVEL=corvel ONLY=corvel FOES=1 node tools/story-curve.cjs 24`, the default bot, which neither stuns
  nor zips): falls 0% on the beach and quay, rising to the fort and dock (about a sixth to a third), the Captain about a
  half; each fight's toll under his.

## Where things are

- Data: `js/data/corvel-kinds.js` (the Dock Thug and the Anchor Hauler), `js/data/corvel-officers.js` (the Harpooner,
  Odo, the Powder Monkey, reworked), placed in `js/levels/corvel-foes.js`; checks `tests/foe-mechanics.cjs`.
- Models: `tools/blender/cv_thug.py`, `tools/blender/cv_hauler.py` (on `hookrock_kit.py`), packed into
  `js/baked/corvel-kinds.js` (`node tools/pack-baked.cjs corvel-kinds`); checks `node tests/corvel-kinds.cjs`.
- Frames: `node tools/corvel-kinds-frames.cjs` (the line-up and a crowd in Corvel's market,
  `docs/scorecard/now/corvel-kinds-*.jpg`, and the Hauler's storyboard frames); `python tools/corvel-kinds-board.py`
  captions them into `docs/story/foes/hauler-board.jpg`.
- Judges (pass 413): see the commit and `docs/story/foes/hauler-judges.txt`.

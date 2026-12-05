# The Pillager Captain, Torch of Corvel

The first boss through the system (`system.md`). Data: `js/data/bosses/pillager-captain.js`; model:
`tools/blender/brann.py` (pass 242: the world card's Captain Brann, `docs/story/world/01-captain.png`, at 1.6x: a red coat
over a barrel belly, a black tricorn and beard with lit fuses, a hook for a left hand; the bill's reach in the world kept;
the old black-plate figure, `tools/blender/captain.py`, is in git history). Status: design and animation pipeline done (pass 111); the cel model (pass 118: black plate, flared pauldrons, soft joints; pass 121: the bill in banded steel, a smear on every swing). Pass 132: every follow-through carries the body on past the strike (`tools/body-check.cjs`, none flagged). Awaiting Aleix.

**Pass 287, the boss rework** (Aleix, 2026-12-04: "scary like the old elden ring bosses"): the card's raider made a
warlord. A hunched giant under a torn tricorn pulled low (posture: chest .2, head down, eyes up), two ember eyes deep
under a scarred brow, a grin of yellow teeth in a black beard braided to his chest with lit fuses; a battered black-iron
cuirass under a long crimson greatcoat torn into strips at the shins; a spiked iron pauldron on his hook side with a
strap of Corvel's stolen bells across his chest, a ragged black mantle on the other; an iron bracer and a barbed hook;
a cleaver notched like a saw, Corvel's gold star lashed under it. New: **String Him Up!**, his signature grab, and the
third cut of Cut the Rigging is delayed. Heavier idle and walk, a giant's fall.

**Pass 303:** a hunched giant (scale 2.25, 2.2x the young pirate; the bill's world reach and every box kept), an oxblood
coat under a torn black cape, shaped arms, ember eyes that flare in his wind-ups (`eyes.flare`); the Keelhaul (a third
low line beside the Wheel and the Hook) gave way to the Boarding Leap. Fresh blind judge: 3/10 to 5/10 (twice); gap:
no readable face or eyes under the hat at the game camera.

## Idea

The Ashbound's commander, the king's own soldier who burned Corvel and holds its square (STORY.md, the Ashbound). He
burns what he takes. **Fighting him is about distance he decides:** his bill reaches further than your sword, its hook
pulls you in to where he wants you, and once lit he fills his own court with fire, so the floor you can stand on
shrinks. You win by taking the space back: rolling through the reach, parrying the cuts, stepping out of the flames.

## Silhouette

A broad, tall soldier (1.45x) with a cloak, and a bill longer than he is: the long haft and the cleaver-and-hook head
read from any distance and tell you where his reach ends. Cel style: flat bold blacks of the armour, the bill's edge the
only bright metal, the rags under the head the one warm colour until they burn.

## Moveset (11 attacks; 4 strings)

| Attack | Tell (his own pose) | Answer | Punishes |
| --- | --- | --- | --- |
| Harpoon Charge (Dashing Thrust) | haft levelled at the hip, drawn back | parry | backing off |
| Cut the Rigging (Three Cuts) | (pass 349) turned to his left, weight back, the bill drawn out level past his left shoulder | parry each | mashing |
| Drop Anchor! (Overhead Cleave) | (pass 349) bill raised high off his right shoulder, clear of the hat, held | roll | greed after a combo |
| Reel In (the Hook, then the Chop) | bill laid out low on his right, hook toward you | roll the hook; parry the chop | standing at mid range |
| Hard to Port! (the Reaping Wheel) | wound right round, back half to you | roll, then roll or jump the low return | circling him |
| Boarding Leap! (pass 303, replaces Keelhaul) | sunk in a deep crouch, bill heaved behind his head, from 4.5 m+ | roll late | backing off |
| String Him Up! (the Gaff, signature) | bill planted upright, hook drawn back low on his left, body wound after it | roll (a grab: struggle to cut it short) | standing at arm's length |
| Off My Deck! (Haft Back) | haft gripped short, a look over his shoulder | step away | standing behind him |
| No Drinking on Deck! (thrust, punish) | the thrust, sooner | don't drink in his sight | healing |
| Torch the Harbour! (Kindling, lit opener) | bill raised to the sky, rags catching | jump or roll the ring | standing close at the change |
| Fire Ship (the Firebrand, lit) | bill swung back low on his right, burning | roll the sweep; parry the thrust | rolling forward |

Strings, every one broken by a counter (PLAN item 3): **Three Cuts into Haft Back** (if you got behind him);
**the Hook into the Chop** (the drag decides where the chop lands); **the Reaping Wheel**, out and back low; **the
Firebrand**, sweep then thrust through the flames. Unparryable: the Wheel and Kindling (2 of 10), plus the Cleave
(roll only).

## Signature moments

- **String Him Up!** (pass 287): the hook takes you, he hoists you up before his face laughing, and flings you.
- **Cold: the Hook.** The one boss that pulls you in instead of knocking you away; every player remembers the first
  drag.
- **Lit: Kindling.** At half his strength he raises the bill to the sky, the rags catch, and he drives it into the
  floor: a ring of fire runs out and fires stand round him.

## Phase two

The bill burns and the fight's rule changes: wherever the burning bill lands, fire stays on the floor and burns
(`fire` on the hit). The cuts, the Cleave and the Boarding Leap leave fire (Burn the Rigging, Red-Hot Anchor, Boarding Ablaze);
the Firebrand is new. He comes closer and keeps
coming (approach 0.75, kite 0.05): the court gets smaller every exchange.

## Effects

Big on impact (the Cleave's crack and dust, the Furrow's line of broken floor), on Kindling and on the phase change
(the `revealBurst`). **Found by round 0 of the judge:** during the Cleave's wind-up the whole body is tinted orange
(the heavy tell) and a blue glow covers his hands and the haft; both hide the pose the player reads. Pass 113: the tell is on
the bill's edge (`edgeTell`); his body keeps its own colour.

## Animation

Key poses per hit in the data file. The Cleave's wind-up uses the pose library's `haftOverheadRaise` (captured from a
halberd drill: the hips and chest wind back first and the head drops as the arms rise). Pass 113: the strike has
in-between keys (a last deeper arch before release; the chest and hips drive down first while the arms trail, then
whip through) and the follow-through carries his weight past the blow before the wrench. Next: the same capture for
the Three Cuts' heave.

**Pass 346** (Track: Bosses, his fight at the slower pace): measured with `tools/boss-fight-log.cjs` (16 bot fights, a
new and a skilled player at Corvel's might) and seen at the game camera on his deck (`tools/brann-tells.cjs`).
- Fixed: Cut the Rigging was 43% of his starts and came up to 8 times running (`noRepeat: 2`, chance .6: now at most
  2 running); the bill sank 0.3-0.43 m into the deck in the Cleave, the Leap and Kindling (`tools/weapon-probe.cjs`:
  now 0.1 for one step of the Cleave's bite, 0 elsewhere); the Cleave and the Leap hold the world .22 s on a hit and
  shake harder; a higher anchor raise and a wider first cut.
- Fair: no hit through a deflect, no drink cut short, his longest reel 1.4 s, idle in reach 27% (the slower pace).
  Story win rate 28/32 (pass 329: 14/16). Boss Rush 47/48 before and after.
- Judges (sheets `brann-346-before.jpg`, `brann-346-after.jpg`; scary and readable): after 6/5/5, before 5/5/6. Not met.
  All three: from behind the player, the Cleave's raise and Cut the Rigging's wind-up read alike, the bill hidden behind
  his hat and the player's body covering his middle; the Leap is the one that reads (airborne against the sky).
- Tried and dropped: his Story zone's pace 1.6 to 1.25 (longer punish windows) took the bot's wins to 62/64.

**Pass 349** (Track: Bosses, pass 2 of "scary, readable, fair"): his three dangerous wind-ups are three shapes from the
game camera (`docs/bosses/brann-349-before.jpg`, `-after.jpg`; `tools/brann-tells.cjs`, `ONLY=2` for one moment).
- Drop Anchor!: the bill raised high and wide off his right shoulder, its blade clear of the hat (was straight up behind it).
- Cut the Rigging: opens turned to his left on bent knees, weight back, the bill drawn out level at his shoulder past his
  left side with its red parry glint; the first cut now rises across to his right shoulder, the second comes back down.
- Boarding Leap!: in the air the bill is held level across over his head (it had the Cleave's raise).
- Both the Cleave and the Cuts wind up on the `coil` ease: into the pose fast, then held, so the peak stands still to read.
  Timings, boxes and damage are unchanged: the bot fights the same (Story 28/32, Rush 47/48, the fight log identical to
  main's).
- Judges (scary and readable, 2 of 3 at 7): 6/6/7, then rechecks 6 and 5. Not met; cut. No judge now mixes up the Cleave
  and the Cuts. Left: he does not look threatening (lit the warm orange of the deck and sky, 1.3-1.5x the player on
  screen), the leap's apex sits under the boss bar, the Cuts' opener held out to the side rather than pulled back.

**Pass 353** (Track: Bosses, the cut step "Brann is threatening on screen"; `docs/bosses/brann-353-before.jpg`, `-after.jpg`):
- Bigger: scale 2.05 to 2.5; every box, range, lunge, pull, grab point, fire place and body radius x 2.5/2.05 (`SIZE`, `G`,
  `grow` in the data); the Leap lands 2.4 m short. Weapon probe as before (the Cleave's bite 0.12 m, scaled).
- Apart from his sunset: his own cold rim (`rimColor: 0xa8c8ff`, a new model field, rim 1.8), more of the cool front
  light (1.4), the coat and waistcoat darker (`value` .7, .8). Player contrast check: all ok.
- The lock-on camera frames a leaping foe for the top of its arc (`CONFIG.lock.leapFrame`, `leapDist`): the Leap no
  longer rises under the boss bar.
- `tools/brann-tells.cjs` stepped past the Cleave's peak on a busy PC (its peak, hit and follow were all taken in his
  recovery, judged as "no wind-up" in round 0): the peak and the hit now go at a twentieth.
- Fair: Story 28/32 before and after; Rush 47/48 to 44/48; fight log 15/16 both, the Wheel lands 32% (was 7%: its
  wider ring), health lost 116% (95%).
- Judges (scary and readable, 7+): 4/4/4, not met; all three prefer the after (before 3/4/3). Left in BACKLOG.

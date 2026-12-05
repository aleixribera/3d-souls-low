# The Antlered Hunger

The fifth boss through the system (`system.md`; PLAN item 6, the roster in the order players meet them). Data:
`js/data/bosses/antlered-hunger.js` (boss id `antlered`, model `antleredHunger`); model: `tools/blender/hunger.py` (pass 257;
`antlered_beast.py` was the old hunched beast, still packed in `js/baked/snow-church.js`).
Pass 257 (PLAN S4b): the world card's moss stag of Mosshorn (STORY.md 2), sculpted in its stance on four legs, a bare
skull with yellow eyes, ribs down each flank, a moss mantle, a red and a blue pirate hat on its long antlers; it walks as
a trot (`gait: 'four'`). Its attacks re-skinned for the jungle (names and `moss` effects; timings and hitboxes kept,
`tests/hunger-reskin.cjs`): the Moss Rake, the Hat Rack, the Root Stamp, the Thicket Charge, the Bellow, the Canopy Drop;
its learned moves light glowing mushrooms on the antlers.
Status: pass 132, the moveset audit (below), and every follow-through carries it on past the strike
(`tools/body-check.cjs`: 11 hits flagged before, none after). Pass 133: the parries and a name of its own (below), and
its cel look's first step: a heavy wind-up grows the halo on what strikes instead of washing its hide orange
(`tellsGrow`). Pass 135: its cel look (a thin ribbon on its claws instead of a pale disc over its body), in-between
keys on every plain move, and the `bars-1` judge round (below). Awaiting Aleix.

Pass 288 (the boss rework, Aleix 2026-12-04: "used to be so cool and scary, now it looks chopped"): the model rebuilt from
what made the old beast scary (`antlered_beast.py`: a mass of quills, a skull with deep sockets, long claws, a crown of
tines) on the card's stag. A high hunched withers under a near-black matted mane of quill-locks (down the neck crest, a
ragged ruff under the throat, along the spine to the tail), a starved barrel with grooves between its ribs and bare rib
bone through the hide, bony hips and pin bones, gaunt knobbly legs, three long hooked talons on each forefoot, a spur on
each hock; a long bare skull with heavy brows, amber eyes burning deep in the sockets and its jaw hung open on its fangs
over a red maw; a crown of two gnarled antlers with seven tines each (brow tines forward over the face), moss hanging off
them, the two hats speared on tines. Same rig, posture, slots for the old poses, so every attack, timing and hitbox is
unchanged (`tests/hunger-reskin.cjs`); 14000 triangles. Old and new: `docs/bosses/antlered-hunger-final.jpg`.

Pass 375 (S4b, to Mosshorn's sheet, `docs/islands/mosshorn/`): built for the game camera. Bold near-black quills (26 long
spikes over the withers, 13 down the neck crest, 9 on the rump) in place of the fuzz of locks; the bare skull 1.32x with
bigger yellow eyes; a heavier shoulder and forearm on each foreleg, longer talons, a deeper brisket carried high, a heavier
ham; a lime moss mantle over the withers and moss wrapped round the antler beams; bigger hats. Rust hide, near-black quills,
yellow eyes, lime moss (the sheet's palette). Same rig, slots and poses: timings and hitboxes unchanged (`hunger-reskin`);
13972 triangles (`hunger-mesh`). Three judges at the game camera, 2 of 3: READ 2/3, SHEET 2/3, FINISHED 3/3, met. Evidence:
`docs/bosses/hunger-375/` (Rush and Practice frames, model lab, strips, weapon probe, rush curve, bot fights).

Pass 379 (S4b, pass 2 of the sheet): on four legs. Its posture pitches the barrel level (chest 1.17), the forelegs stand
as straight columns set wide, re-sculpted standing (`hunger.py` FOUR; the barrel and skull keep pass 288's sculpt, carried
in from the hunch), the neck and skull turned back up; idle `none` (`sway` lifted a foreleg). Every key pose that bends it
forward is lifted back to the hunch's exact pose (the block after the key poses), so blows and claws land where they did
(`tools/weapon-probe.cjs antlered 0.4`: floors within 0.2 m of before); the rears (rake, pound, roar, pounce, chop) now
rise off four legs. The judge's gaps: the legs the hide's leather without grime streaks (`shank`), the jaw shut to a snarl
with a dark slit maw, narrow yellow eyes under slanted brows, smaller stiff hats, a quill fringe down each ham. Judges at the
game camera 0/3 (it still reads as an ape in its attacks: hand-like claws, upright rears); a blind A/B against pass 375
picked this build on menace, face and hats. The four-legged moveset is `Cut (pass 379)` in BACKLOG. Before and after:
`docs/bosses/hunger-379/` (`tools/pose-sheet.cjs antleredHunger <out.jpg>`: the whole moveset from one browser).

## Moveset audit (pass 132): restyle, plus three parries and a name

Against the system's bars (`system.md` section 0), with Aleix's word that some bosses need a rework, not a restyle:
- **8 to 12 attacks of its own: meets.** 8 moves made for it in pass 77 (its own `hunger*` key poses, no move sources),
  each with a learned form (6) that comes once you escape the plain one: 14 in all.
- **3 or 4 combos: meets.** The Claw Rake and the Starving Frenzy, and every learned form is a string made to catch
  the way you got out (the held third rake, the hook back, the second fall, the turn, the wheel, the second leap).
  Before it has learned anything, the stalking half has only the Rake: the learning is the string-maker, by design.
- **One or two signature moments a phase: meets.** Stalking: its antlers lighting, one collar for each move it learns,
  and all going dark on a Finishing Blow. Starving: the Roar and the Fall.
- **`noParry` on a quarter at most: missed in pass 132 (5 of 8: the Hammerfall, the Antler Charge, the Hind Kick, the Roar, the
  Fall; 9 of 14 with the learned forms); met in pass 133 (2 of 8).** Its claws, antlers and hooves are its weapons, and the fight's answer is
  "press it, parry it, break it", yet most of it can only be rolled. Pass 133: the Rearing Pound (both fists), the Antler
  Charge (the antlers) and the Hind Kick (the hooves) take a parry, with every blow of their learned forms but the
  floor ring; the Roar and the Fall stay roll only. A kick behind it is parried from behind (`parryTiming` measures an
  attack's reach either way).
- **A real phase two: meets.** It roars, comes faster and closer, leaps on you from afar (distance stops being safe)
  and tears at you four times running; it keeps learning.
- **Every wind-up its own: meets; one name was not.** Each tell is its own beast's pose, but "Hammerfall" was the Bell
  Warden's "The Hammerfall" (VISION: no two bosses share attacks). Pass 133: the Rearing Pound.
- **The body check: met now.** 11 of 27 hits stopped dead on the strike (the rear-up's pound, the kick, the roar, the
  landing); pass 132 carries each on.

So it keeps its moves and its rule; the work was three parries and a name (pass 133), then the look, the animation and the judge.

## Idea

The hunger the Ember left behind, gone back over the mountains to the Seven's first church to wear a starving stag
(STORY.md, part one, chapter 6). It never tries the same thing twice over, because the hunger learned that from a king.
**Fighting it is a race:** every move of its own you escape, it learns, and comes again changed to catch you the way you
got out; the longer you only dodge, the more of you it knows. Press it, parry it, break its guard, and it forgets.

## Silhouette

A starving stag grown huge (2.3x), up on two legs or down on its fists: a skull for a face under a wide rack of antlers,
quills along its back, long clawed forelimbs. From 20 m: the antlers, and the ember collars lit round them.

## Moveset (14 attacks; 8 strings)

| Attack | Tell (its own pose) | Answer | Punishes |
| --- | --- | --- | --- |
| Moss Rake | rearing back, the right claw high beside its skull, body turned right; then the left | parry, parry | standing in reach |
| Moss Rake, Learned | the Rake, then both claws drawn back low and wide; held | parry three | rolling after the second |
| Hat Rack | the skull dipped low to its left, antlers raking the floor | parry or roll | standing at its side |
| Hat Rack, Learned | the Hook, then the skull dipped to its right | parry or roll, twice | rolling the way the hook went |
| Root Stamp | up on its hind legs, both claws high, the skull looking down; held | parry or roll | greed after a string |
| Root Stamp, Learned | the rear again, a stride on; the floor jumps round it | parry or roll, then jump or roll | rolling only once |
| Thicket Charge | its head down, the right fist pawing back along the floor | parry, step aside or roll | keeping your distance |
| Thicket Charge, Learned | past you it turns on its haunches | parry, step aside or roll, twice | stopping after the first |
| Hind Kick | its weight on its fists, hind legs drawn up, the skull looking back between its forelegs | parry or roll | standing behind it |
| Hind Kick, Learned | the kick, then the right claw thrown out wide | parry or roll, or be out of reach | staying behind it |
| The Bellow (starving opener) | its skull thrown back, its arms flung wide | jump or roll | standing anywhere near at the change |
| Canopy Drop (starving) | crouched on its haunches, both fists flung up as it springs | roll, then jump or roll the floor | keeping your distance |
| Canopy Drop, Learned (starving) | the pounce again | roll, roll, then the floor | rolling only once |
| Starving Frenzy (starving) | rakes right, left, right, then the right claw straight up over its skull | parry three, roll the chop | mashing |

Strings, every one broken by a counter (PLAN item 3): the Claw Rake, the Starving Frenzy, and the six learned forms.

## Signature moments

- **Stalking:** an ember collar lights round its antlers for each move it learns, skull out to the tips, and embers
  stream off them through a learned move's wind-up; a Finishing Blow puts them all out at once.
- **Starving:** the Roar, a ring of force through the floor; the Fall, over the pillars and down on you.

## Phase two

At half its health it roars and starves: it comes faster and closer (`gorge`), leaps on you from afar, and tears at you
four times running. What it has learned stays learned.

## Effects

The ember collars and their embers (`marks`, `js/finale.js`); impacts on the pound, the landings and the roar (each hit's
`impact`); the wind-up's glow on what strikes (the model's `tells`: a claw, the antlers or a hind foot), grown through
a heavy's wind-up there and never washed over its hide (`tellsGrow`, pass 133: it has no weapon for an `edgeTell`).

## Animation

Key poses per hit (`hunger*` in the data file), its learned forms built from the plain ones; pass 132 carries every
follow-through on past the strike (`followOn`, `js/data/pose-library.js`). Pass 135, in-between keys (`via`) on the
rake (and so the frenzy's rakes), the hook, the pound, the charge, the kick and the frenzy's chop: the shoulders and
chest turn first and the claw trails bent, then whips through; the fist scrapes the floor twice before a charge; after
a floor blow the hips keep sinking. Strips: `docs/scorecard/now/hunger-rake.jpg`, `hunger-pound.jpg`, `hunger-kick.jpg`;
clip `hunger-cel.mp4` (the rake twice, game camera, cel).

## The judge (pass 135, `bars-1`)

Its Rake, Rearing Pound and Hind Kick among the Captain's overhead, the Warden's Hammerfall, the Giant's Slam and
Aldric's Gaol Sweep, unlabelled. No wind-up shared with another boss. Its own three opened on the same crouch with a lit
claw (frames 0-1), and the kick's body read as a heap of quills: fixed, each now shows its own shape within the first
fifth of its wind-up (the claw up and the body turned; up off its fists; the skull dropped between its forelegs and the
hind legs drawn up). Rechecked in the strips. Left for Aleix: its black quill mane swallows the limbs in some poses (a
lighter quill texture did not show through the ink lines in cel).

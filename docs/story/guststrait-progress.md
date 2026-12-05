# Gust Strait: plan and progress (Old Ostrey's island)

The toll town (STORY.md villain 6): a town of windmills on stilts across a windy strait, locks and toll gates on
every canal, Old Ostrey keeping the great lock gate. Built by pass 432 from nothing (PLAN "Now" 3, S5;
`docs/story/island-recipe.md`). This file is the plan, the build's log and the fight-spot table.

## The one big idea: the wind

**The strait's wind blows in gusts, and a gust carries every body downwind.** Before each gust the windmills swing
round to the new wind and their sails spin up, and streaks run across the boards: you see where it will blow from
before it blows. In a gust, running into it is a crawl; with it at your back your zips and dodges carry further.
A foe stunned or knocked in a gust is flung downwind, and over an open edge he is gone into the canal. The wind
never carries you off an edge: it only pushes you about. So every fight is read by where the wind will blow next:
put the foes between you and the water downwind, and land the stun as the gust arrives.

It changes how the island plays, not how it looks: where you stand in a fight and when you strike are set by the
wind. The other built islands' ideas don't touch it:
- **Not Mosshorn's chase** (a hunter that learns you): here nothing hunts you; the place itself moves the fight.
- **Not Hook Rock's riot** (foes fight each other): here no foe hurts another; the wind takes them, and you aim it.
- **Not Hushfall's silence** (noise wakes foes): here every fight is open, loud and in daylight; what matters is
  where you stand, not how quietly you come.
- **Not Frostgate** (pass 431, built beside this one): whatever its idea, a moving wind that throws foes into the
  water is this island's alone; the reader at the end checks the two side by side if Frostgate has landed.

**Built around its boss.** Old Ostrey is a porter who bars the way: the island is his toll road, every fight held
at a toll gate or a lock, and his arena is the great lock gate STORY names, a long walk across the strait between
two lock chambers, open water on both sides, the wind changing across it. Ostrey himself is too heavy for the wind
(a boss is never flung); the wind moves you round him, and his shove (Shoulder the Gate) carries you far downwind
in a gust. His model and moves stay as they are (a Bosses pass may rework him).

**Call:** the wind, not the tolls, is the idea. A toll that charges the player (health, time) only gates the way;
the wind changes every fight's choices. The tolls stay as the places (toll gates, locks, toll clerks).
Override: a reader who plays a fight and never once uses the wind on a foe; then the gusts are too rare or too weak.

## What this island does first

- **The place fights on both sides:** a gust pushes you and the foes alike; no island before moves the bodies.
- **Ring-outs:** foes leave a fight by going into the water, not only by falling to blows.
- **A foe that rides the wind** (the mover), **a foe the wind topples** (tall, on stilts), **a crowd that flies**
  (light clerks), **a miniboss who calls the wind** (he aims a gust at you; get past him as he calls it and his own
  gust takes him).
- **Across, low and level:** the road runs side to side over the strait, lock wall to lock wall, never far above the
  water. Hushfall climbs; Mosshorn goes down; Corvel crosses a town on stone; Gust Strait crosses water on boards.
- **Light:** a bright, cold, windy noon, blue and white, sails and flags moving everywhere (Hushfall is dawn fog,
  Mosshorn dark green, Hook Rock wet slate, Corvel a burning sunset).

## Foes (each fights its own way; behaviour as data)

- **Toll Clerk**, the crowd: a small clerk with a ledger and a rubber stamp; quick, light, many. The wind throws him
  furthest. Stamp (blue: counter), Ledger Swat (blue), and a tackle that is red (dodge).
- **Stiltman**, the special: a customs man on tall stilts with a long boathook, reaching over the crowd. Tall, so he
  catches the wind: a stun or knock in a gust topples him far and long. His sweep at your legs is red (jump or dodge).
- **Kite Runner**, the mover: a runner with a sail on his back who rides the gusts, darting side to side and coming
  fastest with the wind behind him. Little health; his threat is his movement.
- **The Weathervane**, the miniboss: the customs captain, a great vane on his back and a horn. He calls the gust: as
  he blows the horn the wind turns to blow from him at you. Dodge past him as he calls it and his own gust carries
  him; a stun then throws him into the lock.

Every attack signals blue or red (`js/validate.js` refuses one without). Freeflow verbs on all of them: zip, counter,
dodge, stun, combo, takedown.

## The road (block-out)

One road across the strait, winding from the west shore to the great lock: boardwalk to toll gate to lock wall to
stilt platform, each place at its own angle, the canals between them open water. The fights grow: crowds of clerks
around one or two specials early, more at once later, the Weathervane at the middle with a lantern after him, then
the hardest stretch to the great lock gate with a lantern right before Ostrey. More foes than Hushfall. Numbers
are picked by testing and written below with `Call:` lines.

## Fight spots

(filled by the block-out)

## Log

- **Pass 432, the plan** (this file).

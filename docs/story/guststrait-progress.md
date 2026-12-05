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

The road west to east (`js/levels/guststrait.js` PLACES, foes in `js/levels/guststrait-foes.js`); plan:
`docs/islands/guststrait/blockout/guststrait-plan.jpg`. Every place's open side is a low kerb (`railLets: 'foes'`):
it holds the player, a loose foe goes over it. The walkways between are railed and guarded for everyone.

| Spot | Place | Who | Lantern |
|---|---|---|---|
| quay | stone quay, the shore | 3 clerks at the toll booth | |
| tollgate | plank deck | a Stiltman over the gate, 3 clerks | |
| mill-1 | mill deck | a Kite Runner, 3 clerks | |
| lock-1 | first lock wall, chambers both sides | a Stiltman, 4 clerks | |
| weigh | weigh-house deck | 2 Stiltmen, 3 clerks | |
| vane | customs square (stone) | the Weathervane alone | after him |
| mill-2 | mill row deck | 2 Kite Runners, 3 clerks | |
| lock-2 | second lock wall | a Stiltman, a Kite Runner, 3 clerks | |
| tollhouse | toll house deck | a Stiltman, a Runner, 5 clerks | |
| gatewalk | the last boards | 2 Stiltmen, a Runner, 2 clerks | right before Ostrey |
| ostrey | the great lock gate, water both sides | Old Ostrey | |

Call: 44 foes in 10 fights, more at once in the east half than the west, a crowd of clerks round one or two specials.
Gust Strait is tier 3 with Frostgate (STORY.md); it has more than every tier 2 island (Hushfall 25) and fewer than
Frostgate (56), which is its tier mate, not the island before it in difficulty. Override: a fresh-play where a fight
drags on, or one that ends before the wind has blown once.

Call: the wind (`wind` on the level) a calm of a handful of seconds between gusts, a gust long enough for a stun to
land in it and the foe to fly; the player takes a share of the push (CONFIG.wind.player), so walking into a gust is a
crawl and never a stop (validate refuses a push that would stop a walk). Override: a reader who never uses the wind
on a foe (gusts too rare or weak), or one who loses fights to it.

Call: tries 4-7, tier 3 as Frostgate. Override: `CLIMB=1 node tools/story-curve.cjs 8 --level=guststrait`.

## Door

Frostgate's end door (`fg-door`, pass 431's island, same tier) sails here; Gust Strait's own end door (`gs-door`)
sails on to the Wreck Throne (tier 4), as pass 436 asked of the tier-3 islands that land after it.

## Next

1. The wind in the world, loud enough to read without the dial (pass 445's reader: the flags and bodies did not read
   as changing calm to gust in stills; the dial and streaks carried it): flags and sails visibly limp vs streaming,
   a stronger brace, a foe seen sliding; then cut the dial if the world alone reads. The chevrons under a loose foe
   did not show in the stun frames (count 4 drawn, not seen): find why.
2. Fight tuning after the freeflow core (glitch sweep `overlap` only: parried clerks, Ostrey's wind-ups), and
   `CLIMB=1 node tools/story-curve.cjs 8 --level=guststrait`.
3. The sword trail is drawn from the pose before the wind's lean (js/game.js runs it before the render hooks): in a
   full gust it trails off the blade; move the lean into the pose step if it shows.

## Log

- **Pass 432, the plan** (this file).
- **Pass 432, the build.** The wind (`js/wind.js`, `js/wind-view.js`; online through lobby-sim's events), kerbs that
  let foes over (`railLets`), the block-out (11 places, 24 windmills on stilts), the four foes as Blender figures
  (`tools/blender/gs_*.py` on `gs_kit.py`, `js/baked/guststrait-foes.js`), Frostgate's door, the tests
  (`tests/guststrait-blockout.cjs`, `-wind.cjs`, `-foe-figures.cjs`). Fine fight tuning left for later.
  Proven: `tools/island-walk.cjs guststrait` shore to Ostrey (`docs/islands/guststrait/blockout/`); `tools/island-door.cjs
  --from=frostgate --door=fg-door` (`docs/islands/guststrait/door/`); `tools/fresh-play.cjs --level=guststrait` to his
  fall, every fight won by the bot but Ostrey (3 deaths, then settled past 150 s: the bot does not beat him yet;
  `docs/islands/guststrait/fresh/`); a gust told, blowing, a clerk knocked over the kerb into the water
  (`docs/islands/guststrait/wind/wind-sheet.jpg`).
  Fixed on the way: the wind and a step together could cross a brink (each was checked alone); a walkway's open end
  ran past a place's kerb at a slanting join (now railed there); the review's four (the kerb let any foe and the boss
  over: now only a loose foe; a restart kept the old gust; a joiner mid-gust missed it: the state is sent each second;
  foes drifted while the world slowed at a death); the gate walk's lantern stood on the walked line and hid the player;
  the great lock's side walls ran into its end walls (their tops fought); the gate walk's way fires stood at the great
  lock walkway's mouth and hid him (now wider apart). Camera walk (`tools/camera-walk.cjs --level=guststrait`): ok.
  Glitch sweep (`node tools/glitch-sweep.cjs --level=guststrait`): nothing inside, fell, stuck or off; FAIL on
  `overlap` only: the player's cuts into a parried clerk or Stiltman (quay 23, lock-2 21 frames) and Ostrey's own
  wind-ups (38, his model: pass 435's). For the fight-tuning pass.
- **Pass 432, the readers.** Two fresh readers given every earlier island's frames: not a reskin (sunlit planks, mills,
  open water: no earlier island is that), but the idea does not show in real fights yet. Their points, for the next pass:
  - the wind cannot be read in a fight frame: streaks show only through a gust (a third of the time), no mill is in
    view in most fights, and the push on the player is not seen;
  - the stone places (quay, locks, customs square) read as Hushfall's flat grey courts: they want their own look
    (lock gates, bollards, chamber water below);
  - the clerks read as generic guards and the Stiltman and Kite Runner are not told apart at fight distance (their
    stilts and sail want to be bigger, or their colours apart).
- **Pass 445, the wind read in fights** (Next 1-3). Seen from the game camera mid-fight
  (`node tools/guststrait-wind-frames.cjs <spots>`: each fight in a calm, the tell, the gust, and a foe stunned in the
  tell; `docs/islands/guststrait/wind/fights/`):
  - flags on tall poles at each place's far kerb (`wind.flags`), ahead of whoever walks in: slack with the last wind in
    a calm, lifting and swinging round through the tell, streaming flat in the gust;
  - the streaks never stop (faint in a calm, brighter through the tell) and are comets now, blunt head downwind, so a
    still shows which way it blows;
  - bodies brace into a gust (the player and every foe on his feet lean into it; a loose foe bent away with it);
  - chevrons run on the boards from a loose foe downwind through the tell and the gust: where he will fly;
  - a wind dial under the player's bars: the vane points downwind as the camera sees it, its gilt ring fills toward
    the next gust, amber through the tell, white and running out through the gust.
  The stone places their own look: red clinker brick, white coping, black bollards on every stone lip, lock gates
  hung across both chambers at each lock end with white balance beams, toll booths on the lock walls and the shore
  (`tools/blender/gs_places.py`, `js/baked/guststrait-places.js`, `tests/gs-places-mesh.cjs`). The foes apart: clerks
  in white-topped customs caps, the Stiltman taller (stature legs 1.6, the most a stature takes) in a sea-green coat on
  red stilts, the Kite Runner's sail yellow.
  Call: flags rather than more mills (a mill is too big to stand at every place; a flag is the read sailors use).
  Override: a reader who still cannot say where the wind blows from a fight frame.
  Call: the dial is the one HUD piece; the rest is in the world. Override: a reader who reads the wind from the
  world alone, then the dial can go.
- **Pass 445, the checks.** Fresh reader (every earlier island's fight frames beside Gust Strait's): CHANGES PLAY yes,
  RESKIN no; it named the dial, the comet streaks and the bare kerbs over water as the read, and five foe kinds told
  apart (blue clerks and white red-caps alike in a crowd). Its worst: the world (flags, bodies) does not change enough
  between calm and gust in a still (Next 1). `tools/fresh-play.cjs --level=guststrait`: shore to Ostrey's fall, nothing
  stuck, 4 deaths, console clean (`docs/islands/guststrait/fresh/`). Camera walk: every count at its bar. Glitch sweep:
  only `overlap` over its bar (fight tuning), zfight 2 within it.
